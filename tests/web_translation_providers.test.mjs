import assert from "node:assert/strict";
import test from "node:test";
import initializeBingTranslate from "../src/providers/ai/Addon_AI_BingTranslate.js";
import initializeGoogleTranslate from "../src/providers/ai/Addon_AI_GoogleTranslate.js";
import { createWebTranslationTransport } from "../src/providers/ai/webTranslationTransport.mjs";

const providers = {
    "bing-translate": { initialize: initializeBingTranslate, limit: 1000, maxLines: 25, target: "zh-Hant" },
    "google-translate": { initialize: initializeGoogleTranslate, limit: 3500, maxLines: 40, target: "zh-TW" },
};
const bingSession = (number, key = Date.now(), expiry = 60000) =>
    new Response(`<div data-iid="fixture"></div><script>IG:"fixture"; params_AbusePreventionHelper = [${key},"fixture-${number}",${expiry}]</script>`);
const bingOutput = text => Response.json([{ translations: [{ text }] }]);
const googleOutput = text => Response.json([[[text]]]);

function fixture(id, { getSession = bingSession, output = text => text, onTranslation, getManager } = {}) {
    const calls = [];
    const storage = new Map([["spicetify:corsProxyTemplate", "https://proxy.example.invalid/{url}"]]);
    const host = {
        localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
        async fetch(url, options) {
            if (id === "bing-translate") {
                assert.equal(options.headers["X-User-Agent"], "ivLyrics-Spicetify/1");
                if (options.method === "POST") {
                    assert.match(new URL(url).search, /^\?isVertical=1&IG=fixture&IID=fixture&SFX=\d+$/);
                }
            }
            if (options.method === "GET") {
                calls.push({ method: "GET" });
                return getSession(calls.filter(call => call.method === "GET").length);
            }
            const params = new URLSearchParams(options.body);
            const text = params.get("q") ?? params.get("text");
            const target = params.get("tl") ?? params.get("to");
            calls.push({ method: "POST", text, target, token: params.get("token") });
            if (onTranslation) return onTranslation(text, params.get("token"));
            const translated = output(text);
            return id === "bing-translate" ? bingOutput(translated) : googleOutput(translated);
        },
    };
    let addon;
    providers[id].initialize({ host, getManager, debug() {}, registerAiAddon: value => { addon = value; } });
    return { addon, calls, posts: () => calls.filter(call => call.method === "POST") };
}

for (const [id, { limit, maxLines, target }] of Object.entries(providers)) {
    test(`${id}: preserves protected lines, blank indices, and simultaneous vocals when paragraphs merge`, async () => {
        const { addon, posts } = fixture(id, {
            output: text => text.includes("\n") || text === "Lead / Echo" ? "Merged paragraph" : `T(${text})`,
        });
        const streamed = [];
        const translation = await addon.translateLyrics({
            text: "[Verse]\r\nHello\r\n\r\nLead / Echo\r\n♪\r\n(Backing)\r\nLast",
            lang: "zh_TW",
            onLine: (...args) => streamed.push(args),
        });
        const expected = ["[Verse]", "T(Hello)", "", "T(Lead) / T(Echo)", "♪", "(T(Backing))", "T(Last)"];
        assert.deepEqual(translation, { translation: expected });
        assert.deepEqual(streamed, expected.map((line, index) => [index, line, { provider: id, final: true }]));
        assert.ok(posts().every(call => call.target === target));
        assert.ok(posts().every(call => !/\[Verse\]|♪|\(Backing\)|\n\n| \/ /.test(call.text)));
    });

    test(id + ": translates wrapped vocals while keeping punctuation and the streamed line order", async () => {
        const { addon, posts } = fixture(id, { output: text => text.toUpperCase() });
        const lines = [...Array(maxLines - 1).fill("line"), "lead / (echo)", " （ soft ） ", "(a / b)", "(♪)", "[Verse / Chorus]"];
        const streamed = [];
        const result = await addon.translateLyrics({ text: lines.join("\n"), onLine: (index, line) => streamed.push([index, line]) });
        const expected = [...Array(maxLines - 1).fill("LINE"), "LEAD / (ECHO)", " （ SOFT ） ", "(A / B)", "(♪)", "[Verse / Chorus]"];
        assert.deepEqual(result.translation, expected);
        assert.deepEqual(streamed, expected.map((line, index) => [index, line]));
        assert.deepEqual(posts().map(({ text }) => text.split("\n")), [[...Array(maxLines - 1).fill("line"), "lead"], ["echo", "soft", "a", "b"]]);
    });

    test(id + ": reads the retry setting for each request and stops after the configured attempts", async t => {
        t.mock.timers.enable({ apis: ["setTimeout"] });
        let retries = 0;
        const { addon, posts } = fixture(id, {
            getManager: () => ({ getProviderRequestAttempts: () => retries + 1 }),
            onTranslation: () => new Response("", { status: 503 }),
        });
        await assert.rejects(addon.testConnection(), /503/);
        assert.equal(posts().length, 1);
        retries = 5;
        const failed = assert.rejects(addon.testConnection(), /503/);
        for (let attempt = 1; attempt <= retries; attempt++) {
            await new Promise(resolve => setImmediate(resolve));
            assert.equal(posts().length, attempt + 1);
            t.mock.timers.tick(400 * attempt);
        }
        await failed;
        assert.equal(posts().length, 7);
    });

    test(id + ": does not retry rate limits or HTML challenges", async () => {
        for (const status of [429, 200]) {
            const { addon, posts } = fixture(id, {
                onTranslation: () => new Response("<html>captcha</html>", { status }),
            });
            await assert.rejects(addon.testConnection());
            assert.equal(posts().length, 1);
        }
    });

    test(id + ": rejects empty translation responses before splitting the batch", async () => {
        const { addon, posts } = fixture(id, {
            onTranslation: () => id === "bing-translate" ? bingOutput(" \n ") : Response.json([[]]),
        });
        await assert.rejects(addon.translateLyrics({ text: Array(40).fill("hello").join("\n") }), /translation response/i);
        assert.equal(posts().length, 1);
        await assert.rejects(addon.translateMetadata({ title: "Title", artist: "Artist" }), /translation response/i);
        assert.equal(posts().length, 2);
    });

    test(id + ": repairs a missing final translation in lyrics and metadata", async () => {
        const { addon } = fixture(id, { output: text => text.includes("\n") ? "First\n" : text.toUpperCase() });
        assert.deepEqual((await addon.translateLyrics({ text: "one\ntwo" })).translation, ["ONE", "TWO"]);
        assert.deepEqual((await addon.translateMetadata({ title: "Title", artist: "Artist" })).translated,
            { title: "TITLE", artist: "ARTIST" });
    });

    test(`${id}: bounds requests for long lyrics without splitting a Unicode pair or output line`, async () => {
        const { addon, posts } = fixture(id);
        const song = [...Array.from({ length: 81 }, (_, i) => `row ${i}`), "x".repeat(limit - 1) + "😀end"];
        const { translation } = await addon.translateLyrics({ text: song.join("\n") });
        assert.equal(translation.length, song.length);
        assert.deepEqual(translation.slice(0, -1), song.slice(0, -1));
        assert.equal(translation.at(-1).replace(" ", ""), song.at(-1));
        assert.equal(posts().length, Math.ceil(81 / maxLines) + 2);
        assert.ok(posts().every(({ text }) => text.length <= limit && text.split("\n").length <= maxLines && text.isWellFormed()));
    });

    test(`${id}: retains the translation-only settings and metadata output contract`, async () => {
        const { addon, posts } = fixture(id, { output: text => text.includes("\n") ? "Merged" : `T(${text})` });
        assert.equal(addon.id, id);
        assert.equal(addon.supports.pronunciation, false);
        assert.equal(addon.getSettingsUI(), null);
        assert.deepEqual(await addon.translateLyrics({ text: "♪\n\n[Intro]" }), { translation: ["♪", "", "[Intro]"] });
        await assert.rejects(addon.translateLyrics({ text: "line", wantSmartPhonetic: true }), /Pronunciation generation is not supported/);
        assert.equal(posts().length, 0);
        assert.deepEqual(await addon.translateMetadata({ title: " Title ", artist: " Artist ", lang: "en-GB" }), {
            translated: { title: "T(Title)", artist: "T(Artist)" },
            romanized: { title: "Title", artist: "Artist" },
        });
        assert.deepEqual(posts().map(call => call.text), ["Title\nArtist", "Title", "Artist"]);
        assert.ok(posts().every(call => call.target === "en"));
        assert.equal(await addon.testConnection(), true);
    });
}

test("Google rejects malformed segments instead of dropping text or coercing non-string values", async () => {
    for (const malformed of [null, "word", {}, [], [123], [false], [null], [{}], [["word"]], [""]]) {
        const { addon, posts } = fixture("google-translate", {
            onTranslation: () => Response.json([[["first"], malformed, ["last"]]]),
        });
        await assert.rejects(addon.translateLyrics({ text: "one line" }), /Invalid translation segment/);
        assert.equal(posts().length, 1);
    }
    const { addon } = fixture("google-translate", {
        onTranslation: () => Response.json([[["one"], [" "], ["line\n"], ["two"]]]),
    });
    assert.deepEqual((await addon.translateLyrics({ text: "one line\ntwo" })).translation, ["one line", "two"]);
});

test("Bing coalesces session fetches and ignores a rejected response from an older session", async () => {
    let resolveOldRejection;
    const heldRejection = new Promise(resolve => { resolveOldRejection = resolve; });
    let bothInProgress;
    const firstRequestsArrived = new Promise(resolve => { bothInProgress = resolve; });
    const { addon, calls, posts } = fixture("bing-translate", {
        onTranslation(text, token) {
            if (token !== "fixture-1") return bingOutput(text.toUpperCase());
            if (text === "late") {
                bothInProgress();
                return heldRejection;
            }
            return Response.json({ StatusCode: 401 });
        },
    });
    const first = addon.translateLyrics({ text: "first" });
    const second = addon.translateLyrics({ text: "late" });
    await firstRequestsArrived;
    assert.deepEqual(await first, { translation: ["FIRST"] });
    resolveOldRejection(Response.json({ StatusCode: 401 }, { status: 401 }));
    assert.deepEqual(await second, { translation: ["LATE"] });
    assert.equal(calls.filter(call => call.method === "GET").length, 2);
    assert.deepEqual(posts().map(call => call.token), ["fixture-1", "fixture-1", "fixture-2", "fixture-2"]);
});

test("Bing stops retrying when each issued token is already expired", async () => {
    const { addon, calls, posts } = fixture("bing-translate", { getSession: number => bingSession(number, Date.now() - 60000, 1) });
    await assert.rejects(addon.testConnection(), /Translator token already expired/);
    assert.equal(calls.filter(call => call.method === "GET").length, 2);
    assert.equal(posts().length, 0);
});

test("Bing surfaces a CAPTCHA or a rate limit immediately", async () => {
    for (const [payload, status, message] of [
        [{ ShowCaptcha: true, StatusCode: 401 }, 200, /captcha/],
        [{ showCaptcha: true, statusCode: 403 }, 200, /captcha/],
        [{ statusCode: 429 }, 200, /limit exceeded/],
        [{}, 403, /403/],
        [{ StatusCode: 401 }, 429, /limit exceeded/],
    ]) {
        const { addon, calls } = fixture("bing-translate", { onTranslation: () => Response.json(payload, { status }) });
        await assert.rejects(addon.testConnection(), message);
        assert.deepEqual(calls.map(call => call.method), ["GET", "POST"]);
    }
});

test("Google: English lines are translated when Korean lines surround them", async () => {
    // The service leaves a request alone once it contains Korean.
    const { addon, posts } = fixture("google-translate", {
        output: text => /\p{Script=Hangul}/u.test(text) ? text : text.replace(/^.+$/gmu, "T($&)"),
    });
    const streamed = [];
    const { translation } = await addon.translateLyrics({
        text: "Like this\n창문에 비친\nStay / 내게 와\n\n(Come back)\n이 밤이 지나면",
        lang: "ko-KR",
        onLine: (index, line) => { streamed[index] = line; },
    });
    const expected = ["T(Like this)", "창문에 비친", "T(Stay) / 내게 와", "", "(T(Come back))", "이 밤이 지나면"];
    assert.deepEqual(translation, expected);
    assert.deepEqual(streamed, expected);
    assert.deepEqual(posts().map(call => call.text), ["Like this\nStay\nCome back", "창문에 비친\n내게 와\n이 밤이 지나면"]);
});

test("Google: Latin-script lines get their own request for every target language", async () => {
    for (const [lang, native] of [["ko", "君が好き"], ["ja", "君が好き"], ["zh-CN", "我爱你"], ["ru", "Я люблю тебя"], ["en", "사랑해"]]) {
        const { addon, posts } = fixture("google-translate");
        const { translation } = await addon.translateLyrics({ text: `${native}\nLike this\n${native} baby\n1, 2, 3`, lang });
        assert.deepEqual(posts().map(call => call.text), ["Like this\n1, 2, 3", `${native}\n${native} baby`]);
        assert.deepEqual(translation, [native, "Like this", `${native} baby`, "1, 2, 3"]);
    }
});

test("Google: lyrics in one script stay in one request", async () => {
    for (const text of ["Like this\nTe quiero, bébé", "사랑해\n너를"]) {
        const { addon, posts } = fixture("google-translate");
        await addon.translateLyrics({ text, lang: "ja" });
        assert.deepEqual(posts().map(call => call.text), [text]);
    }
});

test("Bing: lines in different scripts share a request", async () => {
    const { addon, posts } = fixture("bing-translate");
    await addon.translateLyrics({ text: "Like this\n창문에 비친", lang: "ko" });
    assert.deepEqual(posts().map(call => call.text), ["Like this\n창문에 비친"]);
});

test("Bing refreshes a rejected session at most once, within the retry budget", async () => {
    for (const attempts of [1, 6]) {
        const { addon, calls } = fixture("bing-translate", {
            getManager: () => ({ getProviderRequestAttempts: () => attempts }),
            onTranslation: () => Response.json({ statusCode: 403 }),
        });
        await assert.rejects(addon.testConnection(), /token was rejected/);
        assert.deepEqual(calls.map(call => call.method), attempts === 1 ? ["GET", "POST"] : ["GET", "POST", "GET", "POST"]);
    }
});

test("transport deadline remains active while the response body is being read", async () => {
    let signal;
    const transport = createWebTranslationTransport({
        name: "Fixture",
        timeoutMs: 10,
        async fetch(_url, options) {
            signal = options.signal;
            return {
                text: () => new Promise((_, reject) => {
                    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
                }),
            };
        },
    });
    await assert.rejects(transport.read("https://example.invalid", {}, response => response.text()), {
        message: "[Fixture] Request timed out", retryable: true,
    });
    assert.equal(signal.aborted, true);
});
