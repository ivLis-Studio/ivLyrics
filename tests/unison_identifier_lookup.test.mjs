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
async function lookUp(info, replies, resolveTrackIsrc, { signal, DOMParser } = {}) {
    const requests = [];
    const window = { LyricsAddonManager: { register() {} }, ...(resolveTrackIsrc && { SyncDataService: { resolveTrackIsrc } }) };
    const context = vm.createContext({
        window, URL, AbortController, setTimeout, clearTimeout, DOMParser, console: { warn() {} },
        async fetch(input) {
            requests.push(Object.fromEntries(new URL(input).searchParams));
            const { status, body } = replies[Math.min(requests.length, replies.length) - 1];
            return { ok: status === 200, status, json: async () => body };
        },
    });
    vm.runInContext(source, context, { filename: "Addon_Lyrics_Unison.js" });
    return { requests, result: await window.UnisonLyricsAddon.getLyrics(info, { signal }) };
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

    const offline = () => { throw new Error("offline"); };
    for (const resolver of [undefined, async () => "", async () => offline(), offline]) {
        const { requests, result } = await lookUp(track, [found("isrc")], resolver);
        assert.equal(requests[0].spotify, TRACK_ID);
        assert.equal("isrc" in requests[0], false);
        assert.equal(result.error, null);
    }
});

test("a local file is asked by name alone", async () => {
    const asked = [];
    const local = { ...track, uri: "spotify:local:Singer:Album:Fixture:120" };
    for (const info of [local, { ...local, isrc: ISRC }]) {
        const { requests } = await lookUp(info, [miss], id => asked.push(id));
        assert.deepEqual(asked, []);
        assert.deepEqual(requests[0], { song: "Fixture", artist: "Singer", duration: "120", album: "Album" });
    }
});

test("cancelling during identifier resolution starts no request and records no miss", async () => {
    const controller = new AbortController();
    const { requests, result } = await lookUp(track, [miss], async () => {
        controller.abort();
        return ISRC;
    }, { signal: controller.signal });
    assert.deepEqual(requests, []);
    assert.equal(result.notFound, undefined);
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

test("the Spotify ID appears only on the first artist and album combination", async () => {
    const artist = "Singer feat. Guest";
    const { requests } = await lookUp({ ...track, artist }, [pending, miss]);
    assert.deepEqual(requests, [
        { spotify: TRACK_ID, song: "Fixture", artist, duration: "120", album: "Album" },
        { song: "Fixture", artist: "Singer", duration: "120", album: "Album" },
        { song: "Fixture", artist, duration: "120" },
        { song: "Fixture", artist: "Singer", duration: "120" },
        { song: "Fixture", artist },
        { song: "Fixture", artist: "Singer" },
    ]);
    const minimal = await lookUp({ ...track, album: "", duration: 0 }, [miss]);
    assert.deepEqual(minimal.requests, [{ spotify: TRACK_ID, song: "Fixture", artist: "Singer" }]);
});

test("a linked video is used only after every search by name", async () => {
    const info = { ...track, isrc: ISRC };
    const named = await lookUp(info, [found("linked_video"), found("song_artist", { id: 2 })]);
    assert.equal(named.result.unison.id, 2);

    const linked = await lookUp(info, [found("linked_video"), miss]);
    assert.equal(linked.requests.length, 3);
    assert.equal(linked.result.unison.matchedBy, "linked_video");
    assert.equal(linked.result.synced.length, 1);

    const mismatched = await lookUp(info, [found("linked_video"), miss, found("song_artist")]);
    assert.equal(mismatched.result.unison.matchedBy, "linked_video");
});

test("a linked video with lyrics after the end of the track is another release", async () => {
    const lyrics = "[00:10.00]Fixture lyric\n[02:05.00]After the end";
    const linked = await lookUp({ ...track, isrc: ISRC }, [found("linked_video", { lyrics }), miss]);
    assert.equal(linked.result.synced, null);
    assert.equal(linked.result.notFound, true);

    const exact = await lookUp({ ...track, isrc: ISRC }, [found("isrc", { lyrics })]);
    assert.equal(exact.result.synced.length, 2);
});

test("the search rounds the duration, and milliseconds stay milliseconds", async () => {
    const exact = await lookUp({ ...track, duration: 120850 }, [found("isrc")]);
    assert.equal(exact.requests[0].duration, "121");
    assert.equal(exact.result.synced[0].endTime, 120850);
    // The lyric starts at ten seconds, after the end of this one.
    const short = await lookUp({ ...track, durationMs: 7000 }, [found("linked_video"), miss]);
    assert.equal(short.requests[0].duration, "7");
    assert.equal(short.result.notFound, true);
});

test("a linked TTML line can start on time but end after the track", async () => {
    let end;
    const paragraph = {
        localName: "p", textContent: "Last line", attributes: [],
        getAttribute: key => ({ begin: "119s", end })[key],
    };
    class DOMParser {
        parseFromString() {
            return { getElementsByTagName: tag => tag === "*" ? [paragraph] : [] };
        }
    }
    const reply = found("linked_video", { format: "ttml", lyrics: "<tt/>" });
    const lookUpEnding = async value => { end = value; return (await lookUp(track, [reply, miss], undefined, { DOMParser })).result; };
    assert.equal((await lookUpEnding("123s")).notFound, true);
    // The same song can be up to two seconds longer in another release.
    assert.equal((await lookUpEnding("121.5s")).synced.length, 1);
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
