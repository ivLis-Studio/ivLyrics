import assert from "node:assert/strict";
import test from "node:test";
import { createLyricsProviderLookup, foldRadicalsInLyrics } from "../src/lyrics/lyricsProviderRequests.mjs";

const RADICAL_FOOT = "⾜";
const FOOT = "足";

test("radical code points in lyric text become unified ideographs without changing length", () => {
    const line = { text: `還る切符が${RADICAL_FOOT}りない`, startTime: 1000 };
    foldRadicalsInLyrics([line]);
    assert.equal(line.text, `還る切符が${FOOT}りない`);
    assert.equal(line.text.length, 9);
    assert.equal(line.startTime, 1000);
});

test("karaoke syllables and originalText are folded, other strings are left alone", () => {
    const result = {
        provider: `p${RADICAL_FOOT}`,
        karaoke: [{ originalText: RADICAL_FOOT, syllables: [{ text: RADICAL_FOOT }] }],
    };
    foldRadicalsInLyrics(result);
    assert.equal(result.karaoke[0].originalText, FOOT);
    assert.equal(result.karaoke[0].syllables[0].text, FOOT);
    assert.equal(result.provider, `p${RADICAL_FOOT}`);
});

test("ordinary kanji and full-width text are not rewritten", () => {
    const line = { text: `${FOOT}ＡＢＣ` };
    foldRadicalsInLyrics(line);
    assert.equal(line.text, `${FOOT}ＡＢＣ`);
});

test("provider lookup folds radicals in the resolved result", async () => {
    const requests = {
        getRevision: () => 0,
        request: async () => ({ provider: "x", synced: [{ text: RADICAL_FOOT, startTime: 0 }] }),
    };
    const lookup = createLyricsProviderLookup({}, requests);
    const result = await lookup.call({}, { uri: "spotify:track:1" });
    assert.equal(result.synced[0].text, FOOT);
});

test("provider lookup passes through a null result", async () => {
    const lookup = createLyricsProviderLookup({}, { getRevision: () => 0, request: async () => null });
    assert.equal(await lookup.call({}, { uri: "spotify:track:1" }), null);
});
