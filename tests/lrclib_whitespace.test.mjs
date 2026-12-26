import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createLrclibResults } from '#ivlyrics/providers/lyrics/createLrclibResults.mjs';
import { parseLyricsfileKaraoke } from '#ivlyrics/providers/lyrics/lrclibLyricsfile.mjs';
import { buildLrclibSyncSource } from '#ivlyrics/providers/lyrics/lrclibSourceMatching.mjs';
import { createLyricsProviderTimingEnrichment } from '#ivlyrics/providers/lyrics/enrichLyricsProviderTiming.mjs';
import { createSyncDataRenderer } from '#ivlyrics/lyrics/createSyncDataRenderer.mjs';
import { createCommunityLyricsSync } from '#ivlyrics/lyrics/createCommunityLyricsSync.mjs';
import { createProviderInstrumentalBreakNormalizer } from '#ivlyrics/providers/lyrics/normalizeProviderInstrumentalBreaks.mjs';

const candidate = JSON.parse(readFileSync(new URL('./fixtures/lrclib-41290393.json', import.meta.url)));
const expected = candidate.plainLyrics.split('\n');
// The timed rows as LRCLIB stores them, without spaces. Saved sync offsets index these.
const rawRows = candidate.syncedLyrics.split('\n').map(text => text.slice(text.indexOf(']') + 1));
const verseStart = rawRows[0].length;
const verseEnd = verseStart + rawRows[1].length - 1;
const introLine = { start: 0, end: verseStart - 1, chars: Array.from(rawRows[0], (_, i) => 1 + i / 10) };
const verseChars = Array.from(rawRows[1], (_, i) => 10 + i / 10);
const toMs = times => times.map(time => Math.round(time * 1000));
const results = createLrclibResults({ matcher: {}, debug: () => {} });
const renderer = createSyncDataRenderer();
const parse = (record) => {
    const result = { provider: 'lrclib' };
    assert.ok(results.applyCandidateLyricsToResult(result, record));
    return result;
};
const play = async (verseLine, body = { version: 5, source: buildLrclibSyncSource(candidate) }) => {
    const syncData = { provider: 'lrclib', syncData: { ...body, lines: [introLine, verseLine] } };
    const timing = createLyricsProviderTimingEnrichment({
        readSyncDataService: () => ({ ...renderer, getSyncData: async () => syncData }),
    });
    const result = parse(candidate);
    assert.ok(await timing.applyRegisteredTiming(result, 'lrclib', {}, {
        trackId: 'fixture', isCurrent: () => true,
    }, true));
    return result;
};
const texts = syllables => syllables.map(syllable => syllable.text);

test('LRCLIB 41290393 restores the lyricsfile word gaps without changing word timing', () => {
    const [intro, verse] = parseLyricsfileKaraoke(candidate.lyricsfile);
    assert.equal(intro.syllables.map(word => word.text).join(''), expected[0]);
    assert.equal(verse.syllables.map(word => word.text).join(''), expected[1]);
    assert.deepEqual(verse.syllables.map(({ startTime, endTime }) => [startTime, endTime]), [
        [9180, 10080], [10080, 10240], [10240, 10360], [10360, 10840], [10840, 11120],
        [11120, 11320], [11320, 11580], [11580, 11840], [11840, 12080], [12080, 12300], [12300, 13150],
    ]);
});

test('LRCLIB 41290393 shows spaced rows and keeps the timed text as their sync source', () => {
    for (const record of [{ ...candidate, plainLyrics: null }, { ...candidate, lyricsfile: null }, candidate]) {
        const result = parse(record);
        assert.deepEqual(result.synced.map(line => [line.text, line.sourceText, line.startTime]),
            [[expected[0], rawRows[0], 0], [expected[1], rawRows[1], 9180]]);
        assert.deepEqual(result.unsynced, expected.map((text, index) => ({ text, sourceText: rawRows[index] })));
        assert.deepEqual(result.lrclibSource, buildLrclibSyncSource(candidate));
        assert.deepEqual(result.lrclibSource.lineCharCounts, [15, 40]);
    }
});

test('saved LRCLIB fingerprints and legacy character ranges render spaced text at unchanged times', async () => {
    const verseLine = { start: verseStart, end: verseEnd, chars: verseChars };
    for (const body of [{ version: 5, source: buildLrclibSyncSource(candidate) }, { version: 2 }]) {
        const result = await play(verseLine, body);
        assert.deepEqual(result.karaoke.map(line => line.text), expected);
        assert.deepEqual(result.synced.map(line => line.text), expected);
        assert.deepEqual(result.karaoke.map(line => line.syllables.map(char => char.startTime)),
            [toMs(introLine.chars), toMs(verseChars)]);
        const verse = texts(result.karaoke[1].syllables);
        assert.equal(verse.length, rawRows[1].length, 'one unit per timed source character');
        assert.deepEqual(verse.slice(5, 9), ["'", 's ', 'o', 'n '], 'the gap follows the last character of its word');
        assert.equal(verse.at(-1), '?', 'no gap after the last character');
    }
});

test('the legacy community sync path renders the same spaced lines', async () => {
    const syncData = { provider: 'lrclib', syncData: { version: 5, source: buildLrclibSyncSource(candidate),
        lines: [introLine, { start: verseStart, end: verseEnd, chars: verseChars }] } };
    const community = createCommunityLyricsSync({
        syncDataService: { ...renderer, normalizeSyncDataIsrc: value => value || '', getSyncData: async () => syncData },
        extractTrackId: () => 'fixture',
        getSpotifyTrackData: () => null,
        request: () => assert.fail('Use the sync data service'),
        reportWarning: (...args) => assert.fail(args.join(' ')),
    });
    const result = await community.applyIvLyricsSyncData({ ...parse(candidate), uri: 'spotify:track:fixture', isrc: 'USFIX0000001' });
    assert.equal(result.syncDataApplied, true);
    assert.deepEqual(result.karaoke.map(line => line.text), expected);
    assert.deepEqual(result.synced.map(line => line.text), expected);
});

test('word timing keeps each restored space at the end of its word', async () => {
    const words = parseLyricsfileKaraoke(candidate.lyricsfile)[1].syllables;
    const wordTimes = words.flatMap(word => Array.from(word.text.trim(), () => word.startTime / 1000));
    assert.equal(wordTimes.length, rawRows[1].length);
    const result = await play({ start: verseStart, end: verseEnd, granularity: 'word', chars: wordTimes });
    assert.deepEqual(result.karaoke[1].syllables.map(({ text, startTime }) => [text, startTime]),
        words.map(({ text, startTime }) => [text, startTime]));
    assert.equal(result.karaoke[1].text, expected[1]);

    const line = await play({ start: verseStart, end: verseEnd, granularity: 'line', chars: verseChars.map(() => 10) });
    assert.deepEqual(texts(line.karaoke[1].syllables), [expected[1]]);
});

test('parallel vocal parts show restored spaces inside ranges and none at range edges', async () => {
    const backgroundChars = Array.from({ length: 12 }, (_, i) => 10.5 + i / 10);
    const result = await play({ start: verseStart, end: verseEnd, chars: verseChars, parallel: { parts: [
        { id: 'a', role: 'lead', ranges: [{ start: verseStart, end: verseEnd }], chars: verseChars },
        // "Satan's" and "ride?", joined by the part's own space.
        { id: 'b', role: 'background', ranges: [{ start: verseStart, end: verseStart + 6 }, { start: verseStart + 35, end: verseEnd }],
            join: [1], chars: backgroundChars },
        // "onour" ends inside a word, so no gap follows its last character.
        { id: 'c', role: 'background', ranges: [{ start: verseStart + 7, end: verseStart + 11 }], chars: [11, 11.1, 11.2, 11.3, 11.4] },
    ] } });
    const verse = result.karaoke[1];
    assert.equal(verse.text, expected[1]);
    assert.equal(verse.vocals.lead.text, expected[1]);
    assert.deepEqual(toMs(verseChars), verse.vocals.lead.syllables.map(char => char.startTime));
    assert.deepEqual(verse.vocals.background.map(part => part.text), ["Satan's ride?", 'on our']);
    assert.deepEqual(texts(verse.vocals.background[0].syllables),
        ['S', 'a', 't', 'a', 'n', "'", 's', ' ', 'r', 'i', 'd', 'e', '?']);
    assert.deepEqual(verse.vocals.background[0].syllables.filter(char => char.text !== ' ').map(char => char.startTime),
        toMs(backgroundChars));
    assert.deepEqual(texts(verse.vocals.background[1].syllables), ['o', 'n ', 'o', 'u', 'r']);
});

test('grouped vocal parts split at a restored space and rejoin across one', async () => {
    const split = await play({ start: verseStart, end: verseEnd, chars: verseChars, parallel: { manualSplitPoints: [7], parts: [
        { id: 'a', role: 'lead', ranges: [{ start: verseStart, end: verseEnd }], chars: verseChars },
    ] } });
    assert.deepEqual([split.karaoke[1].vocals.lead, ...split.karaoke[1].vocals.background].map(part => part.text),
        ["Satan's", expected[1].slice("Satan's ".length)]);
    assert.deepEqual([split.karaoke[1].vocals.lead, ...split.karaoke[1].vocals.background]
        .flatMap(part => part.syllables.map(char => char.startTime)), toMs(verseChars));

    const joined = await play({ start: verseStart, end: verseEnd, chars: verseChars, parallel: { manualSplitPoints: [], parts: [
        { id: 'a', role: 'lead', ranges: [{ start: verseStart, end: verseStart + 16 }], chars: verseChars.slice(0, 17) },
        { id: 'b', role: 'background', ranges: [{ start: verseStart + 17, end: verseEnd }], chars: verseChars.slice(17) },
    ] } });
    const line = joined.karaoke[1];
    assert.equal(line.vocals, undefined);
    assert.equal(line.text, expected[1]);
    assert.equal(texts(line.syllables).join(''), expected[1]);
    assert.deepEqual(line.syllables.filter(char => char.text.trim()).map(char => char.startTime), toMs(verseChars));
});

test('lyricsfile repairs only missing whitespace and preserves punctuation, CJK and token boundaries', () => {
    const cases = [
        ['Ah,  cheers!', ['Ah, ', 'cheers', '!'], ['Ah,  ', 'cheers', '!']],
        ['Go,  go!', ['Go,', ' go', '!'], ['Go,', '  go', '!']],
        ['two  words', ['twowords'], ['two  words']],
        ['two words', ['two  ', 'words'], ['two  ', 'words']],
        ['Hi😀\u00a0there', ['Hi😀', 'there'], ['Hi😀\u00a0', 'there']],
        ['你好，世界😀', ['你', '好', '，', '世界', '😀'], ['你', '好', '，', '世界', '😀']],
        ['Other words', ['Other', 'word!'], ['Other', 'word!']],
    ];
    for (const [reference, tokens, expectedTokens] of cases) {
        const yaml = `version: "1.0"\nmetadata:\n  duration_ms: 2000\nlines:\n- text: ${JSON.stringify(reference)}\n  start_ms: 0\n  words:\n`
            + tokens.map((word, i) => `  - text: ${JSON.stringify(word)}\n    start_ms: ${i * 100}\n`).join('');
        assert.deepEqual(parseLyricsfileKaraoke(yaml)[0].syllables.map(word => word.text), expectedTokens);
    }
});

test('plain fallback skips empty timed rows and mismatched lyrics', () => {
    const result = parse({
        syncedLyrics: '[00:01.00]Go,go!\n[00:02.00]\n[00:03.00]你好世界\n[00:04.00]Otherword!\n[00:05.00]twowords',
        plainLyrics: 'Go,  go!\n你好世界\nOther word?\nunrelated extra row\ntwo words',
    });
    assert.deepEqual(result.synced.map(line => line.text), ['Go,  go!', '', '你好世界', 'Otherword!', 'two words']);
});

test('timestamped lyricsfile text takes precedence for each repeated line even without word timing', () => {
    const result = parse({
        syncedLyrics: '[00:01.00]abc\n[00:02.00]abc',
        plainLyrics: 'a b c\na b c',
        lyricsfile: 'version: "1.0"\nmetadata:\n  duration_ms: 3000\nlines:\n'
            + '- text: a bc\n  start_ms: 1000\n- text: ab  c\n  start_ms: 2000\n',
    });
    assert.deepEqual(result.synced.map(line => line.text), ['a bc', 'ab  c']);
    assert.deepEqual(result.unsynced, [{ text: 'a bc', sourceText: 'abc' }, { text: 'ab  c', sourceText: 'abc' }]);
});

test('an instrumental marker row keeps the marker as its sync source text', () => {
    const result = parse({ syncedLyrics: '[00:01.00]♪♪\n[00:02.00]twoWords', plainLyrics: '♪ ♪\ntwo Words' });
    const { result: normalized } = createProviderInstrumentalBreakNormalizer(() => null)(result);
    assert.deepEqual(normalized.synced.map(({ text, sourceText }) => [text, sourceText]),
        [['♪', '♪'], ['two Words', 'twoWords']]);
});
