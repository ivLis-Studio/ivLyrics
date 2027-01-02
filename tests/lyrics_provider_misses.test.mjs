import { isSettingsBackupKey } from "../src/core/settingsBackupPolicy.mjs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import vm from "node:vm";
import { buildSync } from "esbuild";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const song = {
    uri: "spotify:track:AAAAAAAAAAAAAAAAAAAAAA", title: "Fixture Song", artist: "Fixture Artist",
    album: "Fixture Album", duration: 180000, isrc: "USAAA2600001",
};
const trackId = song.uri.split(":")[2];
const otherSong = { ...song, uri: "spotify:track:BBBBBBBBBBBBBBBBBBBBBB", title: "Other Song", isrc: "USAAA2600002" };
const OWN_SERVER = "https://lyrics.example.test";
const DEFAULT_PROVIDERS = ["lrclib", "lrcred", "lyricsplus", "open-lyrics", "spotify"];

// The shipped service, provider manager and built-in providers in their startup order.
const startupFiles = [
    ...["Lrclib", "LrcRed", "LyricsPlus", "Unison", "OpenLyrics", "Spotify"].map(name => "providers/lyrics/Addon_Lyrics_" + name + ".js"),
    "providers/lyrics/LyricsAddonManager.js", "lyrics/LyricsService.js",
];
const startup = new vm.Script(buildSync({
    stdin: {
        contents: startupFiles.map((file, index) => "import start" + index + " from " + JSON.stringify("./" + file) + ";").join("\n")
            + startupFiles.map((_, index) => "start" + index + "();").join("\n"),
        resolveDir: fileURLToPath(new URL("../src", import.meta.url)),
    },
    bundle: true, format: "iife", platform: "browser", write: false,
}).outputFiles[0].text);

const notFound = () => Response.json({ error: "not found" }, { status: 404 });
// How each source says that it has no lyrics. The encoded services are told apart by their queries.
const misses = {
    "lrclib search": () => Response.json([]),
    "lrclib server": url => url.pathname.endsWith("/search") ? Response.json([]) : notFound(),
    "lrc.red recording": notFound,
    "lrc.red search": () => Response.json({ hits: [], next: null }),
    "lyricsplus mirror": notFound,
    "unison lookup": () => Response.json({ success: false, error: "Lyrics not found", code: "NOT_FOUND" }, { status: 404 }),
    "open-lyrics catalog": () => Response.json({ resultCount: 0, results: [] }),
    "open-lyrics search": () => Response.json([]),
    "open-lyrics server": notFound,
    "spotify track": () => ({ status: 404 }),
};
function getSource(url) {
    if (url.host === "cors-proxy.spicetify.app") return getSource(new URL(url.href.slice(url.origin.length + 1)));
    if (url.host === "lrclib.net") return "lrclib search";
    if (url.origin === OWN_SERVER) return "lrclib server";
    if (url.host === "lrc.red") return url.pathname === "/search.json" ? "lrc.red search" : "lrc.red recording";
    if (url.host === "unison.boidu.dev") return "unison lookup";
    if (url.pathname === "/v2/lyrics/get") return "lyricsplus mirror";
    if (url.searchParams.has("term")) return "open-lyrics catalog";
    if (url.searchParams.has("isrc")) return "open-lyrics server";
    return "open-lyrics search";
}
const getProvider = source => source.split(" ")[0].replace("lrc.red", "lrcred");

// The community syncs: an index of the songs that have one, and the syncs themselves.
function answerSyncRequest(url, indexed = {}) {
    if (url.pathname.endsWith("/manifest.json")) return Response.json({
        schema: 1, format: "provider-map", deltas: [], current: { url: "data/current.json", sha256: "current" },
        base: { url: "data/base.json", sha256: "base", count: Object.values(indexed).flat().length, distinctIsrc: Object.values(indexed).flat().length },
    });
    if (url.pathname.endsWith("/base.json")) return Response.json({ schema: 1, type: "base", format: "provider-map", items: indexed });
    if (url.pathname.endsWith("/current.json")) return Response.json({ schema: 1, type: "delta-current", format: "provider-map-delta", add: {}, remove: {} });
    return notFound();
}

function createStorage(values = new Map()) {
    return {
        values,
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => { values.set(key, String(value)); },
        removeItem: key => { values.delete(key); },
        key: index => [...values.keys()][index] ?? null,
        get length() { return values.size; },
    };
}

function startApp({ storage = createStorage(), clock = { now: Date.UTC(2027, 0, 1) }, version = "8.0.14" } = {}) {
    const requests = [];
    const app = { storage, clock, requests, answers: {} };
    const answer = async (source, url) => {
        requests.push(source);
        return (app.answers[source] ?? misses[source])(url);
    };
    class ClockDate extends Date {
        constructor(...args) { super(...(args.length ? args : [clock.now])); }
        static now() { return clock.now; }
    }
    const createSurface = () => {
        const target = new EventTarget();
        return Object.fromEntries(["addEventListener", "removeEventListener", "dispatchEvent"].map(name => [name, target[name].bind(target)]));
    };
    let spotifyHost;
    const builder = Object.fromEntries(["withPath", "withEndpointIdentifier", "withQueryParameters"].map(name => [name, () => builder]));
    builder.withHost = host => { spotifyHost = host; return builder; };
    builder.send = async () => spotifyHost.includes("/metadata/") ? { status: 503 } : answer("spotify track");
    const window = {
        ...createSurface(), ivLyricsVersion: version, localStorage: storage,
        SpotifyDataHelper: { extractSpotifyData: () => null },
        setTimeout, clearTimeout,
        fetch: async input => {
            const url = new URL(String(input));
            if (/(^|\.)(ivl\.is|ivlis\.kr)$/.test(url.host)) return (app.answers.sync ?? answerSyncRequest)(url);
            if (url.host.endsWith(".spotify.com")) return new Response("", { status: 503 });
            return answer(getSource(url), url);
        },
    };
    window.Spicetify = {
        Config: { version: "test" }, Platform: { RequestBuilder: { build: () => builder }, Session: {} },
        LocalStorage: { get: storage.getItem, set: storage.setItem },
        Player: { ...createSurface(), data: null, isPlaying: () => false, getProgress: () => 0, getDuration: () => 0 },
    };
    storage.setItem("ivLyrics:overlay-enabled", "false");
    // Short waits end at once. Deadlines and background jobs must not keep the test running.
    const wait = (callback, delay) => delay > 1000 ? setTimeout(callback, delay).unref() : setTimeout(callback, 0);
    startup.runInNewContext({
        window, document: { ...createSurface(), hidden: false, visibilityState: "visible" }, localStorage: storage,
        Spicetify: window.Spicetify, Date: ClockDate, atob, btoa, crypto, performance: { now: () => clock.now },
        setTimeout: wait, clearTimeout, setInterval: () => 0, clearInterval() {}, queueMicrotask,
        URL, URLSearchParams, Headers, AbortController, AbortSignal, Event, CustomEvent, Blob, TextEncoder,
        console: { log() {}, info() {}, warn() {}, error() {} },
        fetch: window.fetch,
    });
    app.window = window;
    app.service = window.LyricsService;
    app.manager = window.LyricsAddonManager;
    app.play = async (info = song, { providerId = null, signal } = {}) => {
        requests.length = 0;
        const result = await app.service.getLyricsFromProviders(info, [], 1, providerId, { signal });
        return { error: result.error ?? null, provider: result.provider ?? null, asked: [...new Set(requests.map(getProvider))].sort(), requests: [...requests] };
    };
    return app;
}

const lrclibRecord = {
    id: 1, trackName: song.title, artistName: song.artist, albumName: song.album, duration: 180, instrumental: false,
    plainLyrics: "First line\nSecond line", syncedLyrics: "[00:01.00]First line\n[00:02.00]Second line",
};

test("a song that no provider has lyrics for is looked up once, also after a restart", async () => {
    const app = startApp();
    const first = await app.play();
    assert.equal(first.error, "No lyrics found");
    assert.deepEqual(first.asked, DEFAULT_PROVIDERS);
    for (let plays = 0; plays < 2; plays++) {
        app.clock.now += 4 * MINUTE;
        assert.deepEqual(await app.play(), { error: "No lyrics found", provider: null, asked: [], requests: [] });
    }
    assert.deepEqual((await app.play(otherSong)).asked, DEFAULT_PROVIDERS, "another song is still looked up");

    const restarted = startApp({ storage: app.storage, clock: app.clock });
    assert.deepEqual((await restarted.play()).requests, []);

    // Somebody registered the lyrics in the meantime. They appear without any action.
    restarted.answers["lrclib search"] = () => Response.json([lrclibRecord]);
    restarted.clock.now += 30 * MINUTE;
    const found = await restarted.play();
    assert.equal(found.provider, "lrclib");
    assert.deepEqual(found.asked, DEFAULT_PROVIDERS);
});

test("a song is looked up less often the longer it has no lyrics, but at least once a day", async () => {
    const app = startApp();
    const start = app.clock.now;
    const hours = [];
    for (let minutes = 0; minutes <= 4 * 24 * 60; minutes += 15) {
        app.clock.now = start + minutes * MINUTE;
        if ((await app.play()).requests.length) hours.push(minutes / 60);
    }
    assert.deepEqual(hours, [0, 0.5, 1, 2, 4, 8, 16, 32, 56, 80]);
});

async function useOwnServer(app) {
    await app.manager.builtInProvidersReady;
    app.manager.setAddonSetting("lrclib", "custom_api_endpoint", OWN_SERVER + "/api");
    await app.manager.getAddon("lrclib").init();
}

const failures = {
    "HTTP 429": () => new Response("", { status: 429 }),
    "HTTP 403": () => new Response("", { status: 403 }),
    "HTTP 500": () => new Response("", { status: 500 }),
    "a network error": () => { throw new TypeError("Failed to fetch"); },
    "a timeout": () => { throw new DOMException("The operation timed out.", "TimeoutError"); },
    "a page of the local network": () => new Response("<html><body>Sign in</body></html>"),
};
for (const source of Object.keys(misses)) {
    test("a failure of " + source + " does not mean that the song has no lyrics", async t => {
        for (const [name, fail] of Object.entries(failures)) await t.test(name, async () => {
            const app = startApp();
            const provider = getProvider(source);
            if (provider === "unison") app.manager.setProviderEnabled(provider, true);
            if (source === "lrclib server") await useOwnServer(app);
            app.answers[source] = fail;
            assert.equal((await app.play()).error, "No lyrics found");

            // Some providers leave a host alone for a moment after a failure.
            app.clock.now += MINUTE;
            assert.deepEqual((await app.play()).asked, [provider], "only the provider that failed is asked again");
            delete app.answers[source];
            app.clock.now += MINUTE;
            assert.deepEqual((await app.play()).asked, [provider]);
            assert.deepEqual((await app.play()).asked, [], "its answer completes the others");
        });
    });
}

test("a provider that finds the song but fails to load its lyrics is asked again", async () => {
    const recording = file => url => url.pathname.endsWith(".json")
        ? Response.json({ isrc: song.isrc, title: song.title, artist: song.artist }) : file(url);
    const catalog = () => Response.json({ results: [{ trackId: 1, trackName: song.title, artistName: song.artist, collectionName: song.album }] });
    for (const [answers, asked] of [
        [{ "lrc.red recording": recording(notFound) }, []],
        [{ "lrc.red recording": recording(() => new Response("", { status: 500 })) }, ["lrcred"]],
        [{ "lrc.red recording": recording(url => url.pathname.endsWith(".ttml") ? new Response("not XML") : notFound()) }, ["lrcred"]],
        [{ "open-lyrics catalog": catalog, "open-lyrics search": url => url.searchParams.has("id") ? notFound() : Response.json([]) }, []],
        [{ "open-lyrics catalog": catalog, "open-lyrics search": url => url.searchParams.has("id") ? new Response("", { status: 502 }) : Response.json([]) }, ["open-lyrics"]],
        [{ "spotify track": () => ({ status: 200, body: { lyrics: { lines: [] } } }) }, []],
        [{ "spotify track": () => ({ status: 200, body: {} }) }, ["spotify"]],
        [{ "open-lyrics server": () => new Response("", { status: 400 }), "lrc.red recording": () => new Response("", { status: 422 }) }, []],
    ]) {
        const app = startApp();
        Object.assign(app.answers, answers);
        assert.equal((await app.play()).error, "No lyrics found");
        assert.deepEqual((await app.play()).asked, asked);
    }
});

const lookUpEnglishTitle = app => request => {
    app.window.Spicetify.GraphQL = { Definitions: { lookupEntity: {} }, Request: request };
};
// What LRCLIB needs besides its search. A community sync names the record that holds the lyrics.
const lrclibSources = {
    "the index of community syncs": app => ({
        block() { app.answers.sync = () => new Response("", { status: 503 }); }, unblock() { app.answers.sync = answerSyncRequest; },
    }),
    "the community sync of the song": app => ({
        block() {
            app.answers.sync = url => url.pathname.endsWith("/sync-data") ? new Response("", { status: 503 })
                : answerSyncRequest(url, { lrclib: [song.isrc] });
        },
        unblock() { app.answers.sync = answerSyncRequest; },
    }),
    "the English title of the song": app => ({
        block() { lookUpEnglishTitle(app)(async () => { throw new TypeError("Failed to fetch"); }); },
        unblock() { lookUpEnglishTitle(app)(async () => ({ data: { lookup: [] } })); },
    }),
    "the local database": app => {
        const show = phase => { app.window.IvLyricsLocalLrclib = { getState: () => ({ phase, available: false }), getCacheVersion: () => "" }; };
        return { block: () => show("opening"), unblock: () => show("empty") };
    },
};
for (const [name, control] of Object.entries(lrclibSources)) {
    test("LRCLIB has not answered as long as it cannot read " + name, async () => {
        const app = startApp();
        const { block, unblock } = control(app);
        block();
        await app.play();
        assert.deepEqual((await app.play()).asked, ["lrclib"]);
        unblock();
        app.clock.now += 5 * MINUTE;
        await app.play();
        assert.deepEqual((await app.play()).asked, []);
    });
}

test("lyrics appear as soon as the provider that failed has them, and the song is then like any other", async () => {
    const app = startApp();
    app.answers["lrclib search"] = failures["HTTP 500"];
    await app.play();
    app.clock.now += MINUTE;
    app.answers["lrclib search"] = () => Response.json([lrclibRecord]);
    const found = await app.play();
    assert.deepEqual([found.provider, found.asked], ["lrclib", ["lrclib"]]);
    assert.deepEqual((await app.play()).asked, DEFAULT_PROVIDERS);
});

const isStored = (app, text) => [...app.storage.values.values()].some(value => value.includes(text));

function startUnison() {
    const app = startApp();
    app.manager.setProviderEnabled("unison", true);
    const queries = [];
    app.answers["unison lookup"] = url => { queries.push(url.searchParams); return misses["unison lookup"](); };
    return { app, queries, play: (info = song, signal) => app.play(info, { providerId: "unison", signal }) };
}

test("Unison uses the manager's ISRC lookup once, even when it found no ISRC", async () => {
    const { app, queries, play } = startUnison();
    const resolved = [];
    app.window.SyncDataService.resolveTrackIsrc = async id => { resolved.push(id); return ""; };
    await play({ ...song, isrc: "" });
    assert.deepEqual(resolved, [trackId]);
    assert.equal(queries[0].get("spotify"), trackId);
    assert.equal(queries.length, 3);
});

test("Unison ignores the previous song during prefetch and while player fields are switching", async () => {
    const { app, queries, play } = startUnison();
    const previous = { uri: otherSong.uri, metadata: { isrc: otherSong.isrc } };
    for (const item of [previous, { uri: song.uri }]) {
        app.window.Spicetify.Player.data = { item, track: previous };
        queries.length = 0;
        await play({ ...song, isrc: "" });
        assert.equal(queries[0].get("isrc"), null);
        assert.equal(queries[0].get("spotify"), trackId);
        assert.equal(isStored(app, trackId), false);
    }
    app.window.Spicetify.Player.data.item.metadata = { isrc: song.isrc };
    queries.length = 0;
    await play({ ...song, isrc: "" });
    assert.equal(queries[0].get("isrc"), song.isrc);
});

test("Unison retries an incomplete lookup but remembers a complete miss", async () => {
    const { app, play } = startUnison();
    const controller = new AbortController();
    app.answers["unison lookup"] = () => ({
        status: 404,
        json() { controller.abort(); return Promise.resolve({ success: false, code: "NOT_FOUND" }); },
    });
    assert.equal((await play(song, controller.signal)).error, "Lyrics request superseded");
    for (const status of [503, 429, 404]) {
        app.answers["unison lookup"] = () => new Response("Bad gateway", { status });
        assert.equal((await play()).requests.length, 1);
    }
    delete app.answers["unison lookup"];
    assert.equal((await play()).requests.length, 3);
    assert.deepEqual((await play()).requests, []);
});

test("a song with lyrics is looked up as before and stores nothing", async () => {
    const app = startApp();
    app.answers["lrclib search"] = () => Response.json([lrclibRecord]);
    const first = await app.play();
    assert.equal(first.provider, "lrclib");
    assert.deepEqual(first.asked, DEFAULT_PROVIDERS);
    assert.deepEqual(await app.play(), first);
    assert.equal(isStored(app, trackId), false);
});

test("a lookup that was cut short or could not identify the song is repeated", async () => {
    const app = startApp();
    const skipped = new AbortController();
    const waiting = Promise.withResolvers();
    app.answers["spotify track"] = () => waiting.promise;
    const lookup = app.play(song, { signal: skipped.signal });
    while (!app.requests.includes("spotify track")) await new Promise(setImmediate);
    skipped.abort();
    await lookup;
    waiting.resolve({ status: 404 });
    delete app.answers["spotify track"];
    assert.deepEqual((await app.play()).asked, DEFAULT_PROVIDERS);

    // Spotify did not return the ISRC, which most providers search by.
    const { isrc, ...unidentified } = otherSong;
    for (let plays = 0; plays < 2; plays++) assert.ok((await app.play(unidentified)).requests.length > 0);

    // A local file never has one.
    const localFile = { ...unidentified, uri: "spotify:local:Artist:Album:Title:180" };
    assert.ok((await app.play(localFile)).requests.length > 0);
    assert.deepEqual((await app.play(localFile)).requests, []);
    const untitled = { ...localFile, uri: "spotify:local:::Recording:180", artist: "" };
    await app.play(untitled);
    assert.equal(isStored(app, localFile.uri), true);
    assert.equal(isStored(app, untitled.uri), false);
});

test("the overlay and the page share an answer unless the overlay had too little to ask with", async () => {
    const { album, isrc, ...overlaySong } = song;
    const app = startApp();
    await app.play();
    assert.deepEqual((await app.play(overlaySong)).asked, []);
    assert.deepEqual((await app.play()).asked, []);

    const overlayFirst = startApp();
    await overlayFirst.play({ ...overlaySong, isrc });
    assert.deepEqual((await overlayFirst.play(overlaySong)).asked, []);
    assert.deepEqual((await overlayFirst.play()).asked, DEFAULT_PROVIDERS, "the page knows the album");
    for (const info of [overlaySong, song]) assert.deepEqual((await overlayFirst.play(info)).asked, []);
});

for (const [name, act, isForOneSong] of [
    ["reloading the lyrics or choosing another provider for the song", app => app.service.clearLyricsSnapshot(song.uri), true],
    ["clearing the cache of the song or publishing a sync for it", app => app.service.clearTrackCache(trackId), true],
    ["clearing the cache", app => app.service.clearAllCache()],
    ["switching a provider on", app => app.manager.setProviderEnabled("unison", true)],
    ["switching a provider off", app => app.manager.setProviderEnabled("unison", false)],
    ["changing the provider order", app => app.manager.setProviderOrder(["spotify", "lrclib"])],
    ["changing the lyric types of a provider", app => app.manager.setAddonSetting("lrclib", "enable_word", false)],
    ["changing what is preferred", app => app.manager.setPreferLyricsTypeOverProviderOrderEnabled(false)],
    ["installing, updating or removing an add-on", app => app.service.refreshLyricsProviderSelection()],
]) {
    test("the providers are asked at once after " + name, async () => {
        const app = startApp();
        await app.play();
        await app.play(otherSong);
        await act(app);
        // The answers are gone for good, even if Spotify closes now.
        const restarted = startApp({ storage: createStorage(new Map(app.storage.values)), clock: app.clock });
        for (const current of [app, restarted]) {
            const { asked } = await current.play();
            for (const id of DEFAULT_PROVIDERS) assert.ok(asked.includes(id), id);
            assert.equal((await current.play(otherSong)).asked.length === 0, isForOneSong === true);
        }
    });
}

test("a provider is asked again after its own version or settings changed, and a new one joins", async () => {
    const app = startApp();
    await app.play();
    await useOwnServer(app);
    assert.deepEqual((await app.play()).asked, ["lrclib"]);

    let answer = { error: "No lyrics" }, calls = 0;
    app.manager.register({
        id: "fixture", name: "Fixture", author: "fixture", description: "Synthetic provider", version: "1.0.0",
        supports: { karaoke: false, synced: true, unsynced: true },
        async getLyrics({ uri }) { calls++; return { uri, ...answer }; },
    });
    // Only an add-on that says so has really looked.
    for (let plays = 1; plays <= 2; plays++) {
        assert.deepEqual((await app.play()).asked, []);
        assert.equal(calls, plays);
    }
    answer = { error: "No lyrics", notFound: true };
    for (let plays = 0; plays < 2; plays++) await app.play();
    assert.equal(calls, 3);
});

test("a lookup with one provider answers for that provider only", async () => {
    const app = startApp();
    assert.deepEqual((await app.play(song, { providerId: "lrclib" })).asked, ["lrclib"]);
    assert.deepEqual((await app.play(song, { providerId: "lrclib" })).asked, []);
    assert.deepEqual((await app.play()).asked, DEFAULT_PROVIDERS.filter(id => id !== "lrclib"));
    assert.deepEqual((await app.play()).asked, []);
});

test("listeners of the provider manager still see a lookup that needs no request", async () => {
    const app = startApp();
    await app.play();
    const events = [];
    for (const name of ["lyrics:fetch:start", "lyrics:fetch:error", "lyrics:provider:attempt", "lyrics:search:progress"]) {
        app.manager.on(name, detail => events.push([name, detail.uri, detail.reason]));
    }
    await app.play();
    assert.deepEqual(events, [["lyrics:fetch:start", song.uri, undefined], ["lyrics:fetch:error", song.uri, "not_found"]]);
});

test("the memory of songs without lyrics stays small, local and optional", async () => {
    const { createLyricsProviderMisses } = await import("../src/lyrics/lyricsProviderMisses.mjs");
    const storage = createStorage();
    const clock = { now: Date.UTC(2027, 0, 1) };
    const open = (options = {}) => createLyricsProviderMisses({ readStorage: () => storage, appVersion: "8.0.14", now: () => clock.now, ...options });
    const providers = Object.fromEntries(DEFAULT_PROVIDERS.map(id => [id, "2026-12-16-version-" + id]));
    const misses = open();
    misses.forget("unknown");
    misses.clear();
    assert.equal(storage.values.size, 0, "nothing is written before a song is remembered");
    for (let index = 0; index < 2000; index++) misses.remember("song-" + index, providers);
    const [[key, value]] = storage.values;
    assert.equal(storage.values.size, 1);
    assert.ok(value.length < 100_000, value.length + " characters");
    assert.equal(isSettingsBackupKey(key), false, "neither a settings backup nor the cloud contains it");
    assert.equal(misses.read("song-0"), null);
    assert.deepEqual(open().read("song-1999"), providers);

    // Another version can find what this one missed. A clock that was set back proves nothing.
    assert.equal(open({ appVersion: "8.0.15" }).read("song-1999"), null);
    clock.now -= HOUR;
    assert.equal(open().read("song-1999"), null);

    storage.values.set(key, "{broken");
    assert.equal(open().read("song-1999"), null);
    const full = open({ readStorage: () => { throw new DOMException("Full", "QuotaExceededError"); } });
    full.remember("song", providers);
    assert.deepEqual(full.read("song"), providers);
});
