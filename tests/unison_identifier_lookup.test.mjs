import { bundleInitializer } from "./fixtures/initializer-bundle.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";

const source = bundleInitializer(new URL("../src/providers/lyrics/Addon_Lyrics_Unison.js", import.meta.url));
const ISRC = "JPAAA2600001";
const TRACK_ID = "AAAAAAAAAAAAAAAAAAAAAA";
// Spotify shows an English title. Unison has the song under its Japanese one.
const track = { uri: `spotify:track:${TRACK_ID}`, title: "Fixture", artist: "Singer", album: "Album", duration: 120000 };

const found = (matchedBy, extra = {}) => ({ status: 200, body: { success: true, data: {
    id: 1, song: "テスト", artist: "歌手", format: "lrc", lyrics: "[00:10.00]Fixture lyric", matchedBy, ...extra,
} } });
const miss = { status: 404, body: { success: false, error: "Lyrics not found", code: "NOT_FOUND" } };
const pending = { status: 503, body: { success: false, error: "Still matching this track", code: "LOOKUP_PENDING" } };

// Answers each request with the next reply, and the last reply from then on.
async function lookUp(info, replies, resolveTrackIsrc) {
    const requests = [];
    const window = { LyricsAddonManager: { register() {} }, ...(resolveTrackIsrc && { SyncDataService: { resolveTrackIsrc } }) };
    const context = vm.createContext({
        window, URL, AbortController, setTimeout, clearTimeout, console: { warn() {} },
        async fetch(input) {
            requests.push(Object.fromEntries(new URL(input).searchParams));
            const { status, body } = replies[Math.min(requests.length, replies.length) - 1];
            return { ok: status === 200, status, json: async () => body };
        },
    });
    vm.runInContext(source, context, { filename: "Addon_Lyrics_Unison.js" });
    return { requests, result: await window.UnisonLyricsAddon.getLyrics(info) };
}

test("the first request asks by ISRC and by name, and finds a song with another title", async () => {
    const { requests, result } = await lookUp({ ...track, isrc: "jp-aaa-26-00001" }, [found("isrc")]);
    assert.deepEqual(requests, [{ isrc: ISRC, song: "Fixture", artist: "Singer", duration: "120", album: "Album" }]);
    assert.equal(result.synced[0].text, "Fixture lyric");
    assert.equal(result.unison.matchedBy, "isrc");
});

test("the ISRC comes from the shared resolver, and the Spotify ID stands in when there is none", async () => {
    const asked = [];
    const resolved = await lookUp(track, [found("isrc")], async id => { asked.push(id); return ISRC; });
    assert.deepEqual(asked, [TRACK_ID]);
    assert.equal(resolved.requests[0].isrc, ISRC);
    assert.equal("spotify" in resolved.requests[0], false);

    for (const resolver of [undefined, async () => "", async () => { throw new Error("offline"); }]) {
        const { requests, result } = await lookUp(track, [found("isrc")], resolver);
        assert.equal(requests[0].spotify, TRACK_ID);
        assert.equal("isrc" in requests[0], false);
        assert.equal(result.error, null);
    }
});

test("a local file is asked by name alone", async () => {
    const asked = [];
    const { requests } = await lookUp({ ...track, uri: "spotify:local:Singer:Album:Fixture:120" }, [miss], id => asked.push(id));
    assert.deepEqual(asked, []);
    assert.deepEqual(requests[0], { song: "Fixture", artist: "Singer", duration: "120", album: "Album" });
});

test("an unknown identifier adds no request to the search by name", async () => {
    const { requests, result } = await lookUp({ ...track, isrc: ISRC }, [miss]);
    assert.deepEqual(requests, [
        { isrc: ISRC, song: "Fixture", artist: "Singer", duration: "120", album: "Album" },
        { song: "Fixture", artist: "Singer", duration: "120" },
        { song: "Fixture", artist: "Singer" },
    ]);
    assert.equal(result.notFound, true);
});

test("a linked video is used only after every search by name", async () => {
    const info = { ...track, isrc: ISRC };
    const named = await lookUp(info, [found("linked_video"), found("song_artist", { id: 2 })]);
    assert.equal(named.result.unison.id, 2);

    const linked = await lookUp(info, [found("linked_video"), miss]);
    assert.equal(linked.requests.length, 3);
    assert.equal(linked.result.unison.matchedBy, "linked_video");
    assert.equal(linked.result.synced.length, 1);
});

test("a linked video with lyrics after the end of the track is another release", async () => {
    const lyrics = "[00:10.00]Fixture lyric\n[02:05.00]After the end";
    const linked = await lookUp({ ...track, isrc: ISRC }, [found("linked_video", { lyrics }), miss]);
    assert.equal(linked.result.synced, null);
    assert.equal(linked.result.notFound, true);

    const exact = await lookUp({ ...track, isrc: ISRC }, [found("isrc", { lyrics })]);
    assert.equal(exact.result.synced.length, 2);
});

test("a pending Spotify ID does not stop the search by name or count as a song without lyrics", async () => {
    const named = await lookUp(track, [pending, found("song_artist")]);
    assert.equal(named.result.error, null);

    const { requests, result } = await lookUp(track, [pending, miss]);
    assert.equal(requests.length, 3);
    assert.equal(result.error, "Still matching this track");
    assert.equal(result.notFound, undefined);
});

test("any other failure still ends the lookup", async () => {
    const limited = { status: 429, body: { success: false, error: "Slow down", code: "RATE_LIMITED" } };
    const { requests, result } = await lookUp({ ...track, isrc: ISRC }, [limited]);
    assert.equal(requests.length, 1);
    assert.equal(result.error, "Slow down");
    assert.equal(result.notFound, undefined);
});
