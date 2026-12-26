import assert from "node:assert/strict";
import test from "node:test";
import codec from "#ivlyrics/features/sync/SyncDataCodec.mjs";
import { createSyncDataService } from "#ivlyrics/lyrics/createSyncDataService.mjs";

// Sync data is stored per ISRC, and editions that share one can differ in length.
// FantasticYouth's 青ノ栞歌 is 208 s as a single and 212.377 s on the album, with the
// same first and last sung lines in both: the extra time is after the singing.
const rows = ["想像よりも 速い鼓動", "足音もつられて 速くなる", "「ああ、これ夏の匂いだよね」"];
const starts = [14.565, 16.84, 180.83];
const recordedMs = 208_000;

function syncBody() {
    let start = 0;
    return {
        version: 5,
        trackDurationMs: recordedMs,
        lines: rows.map((text, row) => {
            const length = Array.from(text).length;
            const line = {
                start, end: start + length - 1, granularity: "character", lastCharEnd: starts[row] + length * 0.2 + 1,
                chars: Array.from({ length }, (_, index) => Number((starts[row] + index * 0.2).toFixed(3))),
            };
            if (row === 2) {
                line.parallel = { layout: "stack", parts: [
                    { id: "lead", role: "lead", ranges: [{ start, end: start + 5 }], join: [], chars: line.chars.slice(0, 6) },
                    { id: "back", role: "background", ranges: [{ start: start + 6, end: line.end }], join: [], chars: line.chars.slice(6) },
                ] };
            }
            start += length;
            return line;
        }),
    };
}

function play(durationMs, body = syncBody()) {
    const player = { data: { item: { duration: { milliseconds: durationMs } } }, getDuration: () => durationMs };
    const service = createSyncDataService({
        extractTrackId: () => null, getPlayer: () => player, getSpotifyTrackData: () => null, getStorage: () => null,
        getCodec: () => codec, request: () => assert.fail("No request is needed"), schedule() {}, now: () => 0,
        reportWarning: (...args) => assert.fail(args.join(" ")), debug() {}, log() {},
    });
    return JSON.parse(JSON.stringify(service.applySyncDataToLyrics(
        rows.map(text => ({ text })), { provider: "lrclib", syncData: body },
        { durationMs, trackInfo: { durationMs }, result: { provider: "lrclib", durationMs } },
    )));
}

test("an edition of another length plays sync data at the recorded times", () => {
    const recorded = play(recordedMs);
    assert.deepEqual(recorded.map(line => line.startTime), starts.map(value => Math.round(value * 1000)));
    assert.equal(recorded[2].vocals.background[0].syllables[0].startTime, 182030);
    for (const durationMs of [212_377, 203_623, 303_000]) {
        assert.deepEqual(play(durationMs), recorded, `track length ${durationMs}`);
        assert.deepEqual(play(durationMs, codec.encode(syncBody())), play(recordedMs, codec.encode(syncBody())), `v6, ${durationMs}`);
    }
});
