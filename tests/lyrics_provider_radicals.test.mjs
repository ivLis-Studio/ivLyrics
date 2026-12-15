import assert from "node:assert/strict";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { createLyricsProviderLookup, createLyricsProviderRequests } from "#ivlyrics/lyrics/lyricsProviderRequests.mjs";
import { foldLyricRadicals, foldLyricsResultRadicals } from "#ivlyrics/lyrics/lyricRadicals.mjs";
import { createLyricsPresentationStore } from "#ivlyrics/lyrics/lyricsPresentationStore.mjs";
import { createSyncDataRenderer } from "#ivlyrics/lyrics/createSyncDataRenderer.mjs";
import { importLocalKaraokeSync, prepareLocalKaraokeSyncExport } from "#ivlyrics/lyrics/localKaraokeSync.mjs";
import { createLrclibResults } from "#ivlyrics/providers/lyrics/createLrclibResults.mjs";
import { createLyricsProviderTimingEnrichment } from "#ivlyrics/providers/lyrics/enrichLyricsProviderTiming.mjs";
import { buildLrclibSyncSource, extractLyricsText } from "#ivlyrics/features/sync/syncCreatorLrclibLyrics.mjs";
import { getSyncCreatorLrclibTextShape } from "#ivlyrics/features/sync/lrclibSyncSource.mjs";
import { getSyncCreatorSourceLineStarts } from "#ivlyrics/features/sync/syncCreatorPlaybackTimeline.mjs";
import syncCodec from "#ivlyrics/features/sync/SyncDataCodec.mjs";

const RADICAL_FOOT = "\u2F9C"; // ⾜, shown like 足
const FOOT = "足";
const RADICAL_SUN = "\u2F47"; // ⽇, shown like 日
const TRACK = "spotify:track:1";

function createLookup(getLyrics) {
    const store = createLyricsPresentationStore({
        getPresentationKey: () => "key", preserveAuxiliaryLyrics: lyrics => ({ lyrics }), onPublish() {},
    });
    const manager = { getLyrics };
    const service = { getLyricsSnapshot: uri => store.get(uri), publishLyricsSnapshot: update => store.publish(update) };
    service.getLyricsFromProviders = createLyricsProviderLookup({}, createLyricsProviderRequests(() => manager));
    return { service, store };
}

test("radical code points in lyric text become unified ideographs without changing length", () => {
    const line = { text: `還る切符が${RADICAL_FOOT}りない`, startTime: 1000 };
    const { synced: [folded] } = foldLyricsResultRadicals({ synced: [line] });
    assert.equal(folded.text, `還る切符が${FOOT}りない`);
    assert.equal(folded.text.length, 9);
    assert.equal(folded.startTime, 1000);
    assert.equal(folded.sourceText, line.text, "sync offsets and fingerprints keep the provider text");
    assert.equal(line.text, `還る切符が${RADICAL_FOOT}りない`, "the provider row is not changed");
});

test("karaoke syllables, vocal parts and originalText are folded, other strings are left alone", () => {
    const part = () => ({ text: RADICAL_FOOT, syllables: [{ text: RADICAL_FOOT }] });
    const result = {
        provider: `p${RADICAL_FOOT}`,
        karaoke: [{ originalText: RADICAL_FOOT, syllables: [{ text: RADICAL_FOOT }], vocals: { lead: part(), background: [part()] } }],
        // A row whose spaces were restored already keeps its timed text.
        unsynced: [{ text: `a ${RADICAL_FOOT}`, sourceText: `a${RADICAL_FOOT}` }],
    };
    const folded = foldLyricsResultRadicals(result);
    assert.equal(folded.karaoke[0].originalText, FOOT);
    assert.equal(folded.karaoke[0].syllables[0].text, FOOT);
    const foldedPart = { text: FOOT, syllables: [{ text: FOOT }] };
    assert.deepEqual(folded.karaoke[0].vocals, { lead: foldedPart, background: [foldedPart] });
    assert.equal(folded.karaoke[0].sourceText, undefined, "karaoke rows are not sync sources");
    assert.deepEqual(folded.unsynced, [{ text: `a ${FOOT}`, sourceText: `a${RADICAL_FOOT}` }]);
    assert.equal(folded.provider, `p${RADICAL_FOOT}`);
    assert.equal(result.karaoke[0].vocals.background[0].syllables[0].text, RADICAL_FOOT);
});

test("ordinary kanji and full-width text are not rewritten", () => {
    assert.equal(foldLyricRadicals(`${FOOT}ＡＢＣ`), `${FOOT}ＡＢＣ`);
    const result = { synced: [{ text: `${FOOT}ＡＢＣ` }] };
    assert.equal(foldLyricsResultRadicals(result), result);
});

test("every radical in both blocks folds to exactly one BMP ideograph or stays as it is", () => {
    for (let codePoint = 0x2E80; codePoint <= 0x2FDF; codePoint++) {
        const char = String.fromCodePoint(codePoint);
        const folded = foldLyricRadicals(char);
        assert.equal(folded.length, 1, codePoint.toString(16));
        assert.ok(folded === char || /\p{Unified_Ideograph}/u.test(folded), codePoint.toString(16));
    }
});

test("provider lookup folds radicals before every surface reads the result", async () => {
    const provided = { uri: TRACK, provider: "x", synced: [{ text: RADICAL_FOOT, startTime: 0 }] };
    const { service, store } = createLookup(async () => provided);
    const result = await service.getLyricsFromProviders({ uri: TRACK });
    assert.equal(result.synced[0].text, FOOT);
    assert.equal(store.get(TRACK).rawResult, result, "the published snapshot holds the folded rows");
    assert.equal(provided.synced[0].text, RADICAL_FOOT, "the provider and its cache keep their text");
});

test("a repeated lookup keeps the presentation published for lyrics with radicals", async () => {
    const { service, store } = createLookup(async () => ({ uri: TRACK, provider: "x", synced: [{ text: RADICAL_FOOT, startTime: 0 }] }));
    await service.getLyricsFromProviders({ uri: TRACK });
    store.publish({ trackUri: TRACK, displayLyrics: [{ text: FOOT, text2: "foot" }] });
    await service.getLyricsFromProviders({ uri: TRACK });
    assert.deepEqual(store.get(TRACK).displayLyrics, [{ text: FOOT, text2: "foot" }]);
});

test("provider lookup passes through a null result", async () => {
    const { service } = createLookup(async () => null);
    assert.equal(await service.getLyricsFromProviders({ uri: TRACK }), null);
});

// An LRCLIB record with two radicals. Community syncs fingerprint this text.
const RECORD = {
    id: 424242, trackName: "Fixture", artistName: "Fixture", duration: 30,
    syncedLyrics: `[00:01.00]還る切符が${RADICAL_FOOT}りない\n[00:05.00]${RADICAL_SUN}が暮れる`,
    plainLyrics: `還る切符が${RADICAL_FOOT}りない\n${RADICAL_SUN}が暮れる`,
};
const RAW_ROWS = [`還る切符が${RADICAL_FOOT}りない`, `${RADICAL_SUN}が暮れる`];
const SHOWN_ROWS = ["還る切符が足りない", "日が暮れる"];
// The same record with a space that the timed text lost.
const SPACED_RECORD = {
    id: 424243, trackName: "Fixture", artistName: "Fixture", duration: 30,
    syncedLyrics: `[00:01.00]還る切符が${RADICAL_FOOT}りない夜明けまで`,
    plainLyrics: `還る切符が${RADICAL_FOOT}りない 夜明けまで`,
};
const SPACED_ROW = "還る切符が足りない 夜明けまで";

const lrclibResults = createLrclibResults({ matcher: {}, debug: () => {} });
const parse = (record) => {
    const result = { provider: "lrclib" };
    assert.ok(lrclibResults.applyCandidateLyricsToResult(result, record));
    return result;
};
const times = (count, from, step = 0.1) => Array.from({ length: count }, (_, index) => from + index * step);
const toMs = values => values.map(value => Math.round(value * 1000));
const texts = syllables => syllables.map(syllable => syllable.text);
const CHAR_LINES = [{ start: 0, end: 8, chars: times(9, 1) }, { start: 9, end: 13, chars: times(5, 5) }];

// Applies a sync made in the Sync Creator from the record through the
// provider timing enrichment. Fails on any fingerprint mismatch, including
// the LRCLIB fallback for a changed record.
async function play(result, record, lines) {
    const mismatches = [];
    const renderer = createSyncDataRenderer({ debug: message => { if (/fingerprint/i.test(message)) mismatches.push(message); } });
    const syncData = { provider: "lrclib", syncData: { version: 5, source: buildLrclibSyncSource(record), lines } };
    const timing = createLyricsProviderTimingEnrichment({
        readSyncDataService: () => ({ ...renderer, getSyncData: async () => syncData }),
    });
    const applied = await timing.applyRegisteredTiming(result, "lrclib", {}, { trackId: "fixture", isCurrent: () => true }, true);
    assert.deepEqual(mismatches, []);
    return applied ? result : null;
}
// The rows the provider returns, and the folded copy every surface reads,
// after a round trip through storage as a cache would keep it.
const providerAndShownResults = record => [parse(record), structuredClone(foldLyricsResultRadicals(parse(record)))];

test("folded LRCLIB rows keep their timed text with radicals as the sync source", () => {
    const shown = foldLyricsResultRadicals(parse(RECORD));
    assert.deepEqual(shown.synced.map(({ text, sourceText, startTime }) => [text, sourceText, startTime]),
        [[SHOWN_ROWS[0], RAW_ROWS[0], 1000], [SHOWN_ROWS[1], RAW_ROWS[1], 5000]]);
    assert.deepEqual(shown.unsynced, SHOWN_ROWS.map((text, index) => ({ text, sourceText: RAW_ROWS[index] })));
    assert.deepEqual(shown.lrclibSource, parse(RECORD).lrclibSource);
});

test("a character sync made on LRCLIB text with radicals shows folded text from provider rows and from folded rows", async () => {
    for (const result of providerAndShownResults(RECORD)) {
        assert.ok(await play(result, RECORD, CHAR_LINES));
        assert.deepEqual(result.karaoke.map(line => line.text), SHOWN_ROWS);
        assert.deepEqual(result.karaoke.map(line => texts(line.syllables)), SHOWN_ROWS.map(row => Array.from(row)));
        assert.deepEqual(result.karaoke.map(line => line.syllables.map(syllable => syllable.startTime)),
            CHAR_LINES.map(line => toMs(line.chars)));
        assert.deepEqual(result.synced.map(line => line.text), SHOWN_ROWS);
    }
});

test("a cached copy of the looked-up rows takes a sync that arrives later", async () => {
    const { service } = createLookup(async () => ({ uri: TRACK, ...parse(RECORD) }));
    const cached = structuredClone(await service.getLyricsFromProviders({ uri: TRACK }));
    assert.equal(cached.karaoke, undefined);
    assert.ok(await play(cached, RECORD, CHAR_LINES));
    const fromProvider = await play(parse(RECORD), RECORD, CHAR_LINES);
    assert.deepEqual(cached.karaoke, fromProvider.karaoke);
    assert.deepEqual(cached.karaoke.map(line => line.text), SHOWN_ROWS);
});

test("word timing on LRCLIB text with radicals collapses into folded words at unchanged times", async () => {
    const lines = [
        { start: 0, end: 8, granularity: "word", chars: [1, 1, 1.2, 1.2, 1.2, 1.5, 1.5, 1.5, 1.5] },
        { start: 9, end: 13, granularity: "word", chars: [5, 5, 5.3, 5.3, 5.3] },
    ];
    for (const result of providerAndShownResults(RECORD)) {
        assert.ok(await play(result, RECORD, lines));
        assert.deepEqual(result.karaoke.map(line => line.syllables.map(({ text, startTime }) => [text, startTime])), [
            [["還る", 1000], ["切符が", 1200], ["足りない", 1500]],
            [["日が", 5000], ["暮れる", 5300]],
        ]);
    }
});

test("parallel and grouped vocal parts show folded radicals", async () => {
    const lead = { id: "a", role: "lead", ranges: [{ start: 9, end: 13 }], chars: times(5, 5) };
    const background = { id: "b", role: "background", ranges: [{ start: 9, end: 10 }], chars: times(2, 5.05) };
    for (const result of providerAndShownResults(RECORD)) {
        assert.ok(await play(result, RECORD, [CHAR_LINES[0], { ...CHAR_LINES[1], parallel: { parts: [lead, background] } }]));
        const { vocals } = result.karaoke[1];
        assert.equal(result.karaoke[1].text, SHOWN_ROWS[1]);
        assert.deepEqual([vocals.lead.text, ...vocals.background.map(part => part.text)], [SHOWN_ROWS[1], "日が"]);
        assert.deepEqual(texts(vocals.background[0].syllables), ["日", "が"]);
        assert.deepEqual(vocals.background[0].syllables.map(syllable => syllable.startTime), toMs(background.chars));
    }
    for (const result of providerAndShownResults(RECORD)) {
        assert.ok(await play(result, RECORD, [CHAR_LINES[0], { ...CHAR_LINES[1], parallel: { manualSplitPoints: [2], parts: [lead] } }]));
        const { vocals } = result.karaoke[1];
        assert.deepEqual([vocals.lead.text, ...vocals.background.map(part => part.text)], ["日が", "暮れる"]);
    }
    for (const result of providerAndShownResults(RECORD)) {
        const joined = { manualSplitPoints: [], parts: [
            { ...lead, ranges: [{ start: 9, end: 10 }], chars: times(2, 5) },
            { ...background, ranges: [{ start: 11, end: 13 }], chars: times(3, 5.2) },
        ] };
        assert.ok(await play(result, RECORD, [CHAR_LINES[0], { ...CHAR_LINES[1], parallel: joined }]));
        assert.equal(result.karaoke[1].vocals, undefined);
        assert.equal(result.karaoke[1].text, SHOWN_ROWS[1]);
        assert.deepEqual(texts(result.karaoke[1].syllables), Array.from(SHOWN_ROWS[1]));
    }
});

test("a row that lost a space and has a radical shows both repairs at unchanged times", async () => {
    const shown = foldLyricsResultRadicals(parse(SPACED_RECORD));
    assert.deepEqual(shown.synced.map(({ text, sourceText }) => [text, sourceText]),
        [[SPACED_ROW, `還る切符が${RADICAL_FOOT}りない夜明けまで`]]);
    const chars = times(14, 1);
    for (const result of providerAndShownResults(SPACED_RECORD)) {
        assert.ok(await play(result, SPACED_RECORD, [{ start: 0, end: 13, chars }]));
        const [line] = result.karaoke;
        assert.equal(line.text, SPACED_ROW);
        assert.deepEqual(texts(line.syllables).slice(5, 10), [FOOT, "り", "な", "い ", "夜"], "the gap ends its word");
        assert.deepEqual(line.syllables.map(syllable => syllable.startTime), toMs(chars));
    }
    const words = [1, 1, 1.2, 1.2, 1.2, 1.5, 1.5, 1.5, 1.5, 2, 2, 2, 2, 2];
    for (const result of providerAndShownResults(SPACED_RECORD)) {
        assert.ok(await play(result, SPACED_RECORD, [{ start: 0, end: 13, granularity: "word", chars: words }]));
        assert.deepEqual(texts(result.karaoke[0].syllables), ["還る", "切符が", "足りない ", "夜明けまで"]);
    }
    for (const result of providerAndShownResults(SPACED_RECORD)) {
        const parts = [
            { id: "a", role: "lead", ranges: [{ start: 0, end: 13 }], chars },
            { id: "b", role: "background", ranges: [{ start: 5, end: 10 }], chars: times(6, 1.55) },
        ];
        assert.ok(await play(result, SPACED_RECORD, [{ start: 0, end: 13, chars, parallel: { parts } }]));
        const { vocals } = result.karaoke[0];
        assert.deepEqual([vocals.lead.text, ...vocals.background.map(part => part.text)], [SPACED_ROW, "足りない 夜明"]);
    }
});

test("the Sync Creator reads the provider text of folded and spaced rows", () => {
    for (const record of [RECORD, SPACED_RECORD]) {
        const rows = foldLyricsResultRadicals(parse(record)).synced;
        const text = extractLyricsText(rows);
        assert.equal(text, record.syncedLyrics.split("\n").map(line => line.slice(line.indexOf("]") + 1)).join("\n"));
        const source = buildLrclibSyncSource(record);
        assert.deepEqual(getSyncCreatorLrclibTextShape(text),
            { lyricsFingerprint: source.lyricsFingerprint, lineCharCounts: source.lineCharCounts });
        assert.deepEqual(getSyncCreatorSourceLineStarts(text.split("\n"), rows), rows.map(row => row.startTime),
            "the editor keeps the LRCLIB line marks of these rows");
    }
});

test("the server accepts the source the Sync Creator builds from LRCLIB text with radicals", {
    skip: !process.env.SYNC_CREATOR_BACKEND_ROOT,
}, async () => {
    const backendUrl = pathToFileURL(`${process.env.SYNC_CREATOR_BACKEND_ROOT}/src/utils/sync_score_source.js`).href;
    const { getCanonicalSource } = await import(backendUrl);
    for (const record of [RECORD, SPACED_RECORD]) {
        const source = buildLrclibSyncSource(record);
        const canonical = getCanonicalSource(source.preferredLyricsSource, record);
        assert.equal(source.lyricsFingerprint, canonical.lyricsFingerprint);
        assert.deepEqual(source.lineCharCounts, canonical.lineCharCounts);
    }
});

test("a local karaoke file made on text with radicals verifies against the saved rows and shows folded text", () => {
    const portable = prepareLocalKaraokeSyncExport(syncCodec.encode({ version: 5, lines: CHAR_LINES }), RAW_ROWS.join("\n"), 215000);
    const saved = { synced: RAW_ROWS.map((text, index) => ({ text, startTime: index * 4000 })) };
    const karaoke = importLocalKaraokeSync(portable, saved, 215000);
    assert.deepEqual(karaoke.map(line => line.text), SHOWN_ROWS);
    assert.deepEqual(karaoke.map(line => texts(line.syllables)), SHOWN_ROWS.map(row => Array.from(row)));
});

