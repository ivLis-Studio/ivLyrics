import assert from "node:assert/strict";
import test from "node:test";
import {
    getSameLanguageCacheFields, matchesSameLanguageCache, planSameLanguageTranslation,
} from "../src/providers/ai/sameLanguageLyrics.mjs";
import { requestLyricsTranslation } from "../src/providers/ai/translationRequests.mjs";
import { buildLyricsTranslationPrompt } from "../src/providers/ai/aiTranslationPrompts.mjs";

const SONG = [
    "눈을 감으면 네가 보여",
    "I can't stop thinking about you",
    "오늘 밤 baby come closer, 내게 와",
    "",
    "Oh yeah / 너와 나",
    "Dance with me / 이 밤 hold me tight",
    "♪",
];
const params = { text: SONG.join("\n"), lang: "ko", sourceLang: "ko" };

function createManager(addons) {
    const prompts = [];
    return {
        prompts,
        getEnabledProvidersFor: () => addons,
        getTranslationStyle: () => "natural",
        buildLyricsTranslationPrompt(options) {
            prompts.push(options);
            return buildLyricsTranslationPrompt(options, () => "natural");
        },
        emit() {},
        _t: (_key, fallback) => fallback,
        _callProvider: (addon, method, request) => addon[method](request),
        async _runProviderFallback(providers, _method, _type, run) {
            let failure;
            for (const addon of providers) {
                try { return await run(addon); } catch (error) { failure = error; }
            }
            throw failure;
        },
    };
}
const request = (manager, values) => requestLyricsTranslation(manager, values, { getAddonDebug: () => null, debug() {} });
const addon = (id, { plain = false, fail = false } = {}) => ({
    id, translatesPlainText: plain, received: [],
    async translateLyrics({ text, onLine }) {
        this.received.push(text);
        const translation = text.split("\n").map(line => `<${line}>`);
        translation.forEach((line, index) => onLine?.(index, line, { provider: id }));
        if (fail) throw new Error("offline");
        return { translation };
    },
});

test("a prompted provider receives whole foreign-bearing lines and results keep their positions", async () => {
    const provider = addon("prompted");
    const manager = createManager([provider]);
    const streamed = [];
    const { translation } = await request(manager, { ...params, onLine: (index, text) => { streamed[index] = text; } });
    assert.deepEqual(provider.received, [[SONG[1], SONG[2], SONG[5]].join("\n")]);
    const expected = SONG.map((line, index) => [1, 2, 5].includes(index) ? `<${line}>` : line);
    assert.deepEqual(translation, expected);
    for (const index of [1, 2, 5]) assert.equal(streamed[index], expected[index]);
    assert.equal(Object.keys(streamed).length, 3);
    assert.equal(manager.prompts[0].foreignPartsOnly, true);
    assert.match(buildLyricsTranslationPrompt(manager.prompts[0]).systemPrompt, /MIXED-LANGUAGE LYRICS/);
});

test("a plain-text provider receives only foreign phrases of mixed lines", async () => {
    const provider = addon("plain", { plain: true });
    const streamed = [];
    const { translation } = await request(createManager([provider]), {
        ...params, onLine: (index, text) => { streamed[index] = text; },
    });
    assert.deepEqual(provider.received, [[SONG[1], "baby come closer", "Dance with me", "hold me tight"].join("\n")]);
    assert.equal(translation[2], "오늘 밤 <baby come closer>, 내게 와");
    assert.equal(translation[5], "<Dance with me> / 이 밤 <hold me tight>");
    assert.equal(streamed[5], translation[5]);
    assert.equal(translation.length, SONG.length);
});

test("falling back between provider kinds plans each request separately", async () => {
    const providers = [addon("plain", { plain: true, fail: true }), addon("prompted")];
    const { translation } = await request(createManager(providers), params);
    assert.equal(providers[0].received[0].split("\n").length, 4);
    assert.equal(providers[1].received[0].split("\n").length, 3);
    assert.equal(translation[2], `<${SONG[2]}>`);
});

test("a song without foreign words is returned without calling a provider", async () => {
    const provider = addon("prompted");
    const text = "너를 사랑해\nOh oh yeah\nLa la la";
    assert.deepEqual(await request(createManager([provider]), { ...params, text }), { translation: text.split("\n") });
    assert.deepEqual(provider.received, []);
});

test("only Korean songs translated into Korean are planned", () => {
    const pairs = [
        { sourceLang: "en" }, { sourceLang: "auto" }, { sourceLang: "en", lang: "en" },
        { sourceLang: "ja", lang: "ja" }, { sourceLang: "zh-hans", lang: "zh-CN" }, { sourceLang: "ru", lang: "ru" },
    ];
    for (const pair of pairs) assert.equal(planSameLanguageTranslation({ ...params, ...pair }), null);
    assert.ok(planSameLanguageTranslation({ ...params, sourceLang: "ko-KR", lang: "ko_KR" }));
    // Japanese lines in a Korean song are foreign too.
    assert.equal(planSameLanguageTranslation({ ...params, text: "君が好き\n너를 사랑해" }).text, "君が好き");
});

test("earlier same-language results are regenerated while edits and other pairs stay cached", () => {
    assert.equal(matchesSameLanguageCache({}, "ko", "ko"), false);
    assert.equal(matchesSameLanguageCache(getSameLanguageCacheFields("ko", "ko"), "ko", "ko"), true);
    assert.equal(matchesSameLanguageCache({ userEdited: true }, "ko", "ko"), true);
    assert.equal(matchesSameLanguageCache({}, "en", "ko"), true);
    assert.deepEqual(getSameLanguageCacheFields("en", "ko"), {});
    assert.equal(matchesSameLanguageCache({}, "ja", "ja"), true);
});
