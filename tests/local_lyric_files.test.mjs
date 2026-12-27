import assert from "node:assert/strict";
import test from "node:test";
import { parseLocalLyrics } from "#ivlyrics/lyrics/lyricFileFormats.mjs";
import { createLocalLyricsStore, LOCAL_LYRICS_STORAGE_KEY } from "#ivlyrics/lyrics/localLyricsStore.mjs";

const DURATION = 20_000;
const parse = text => parseLocalLyrics(text, () => DURATION);
const rows = lyrics => lyrics.map(({ text, startTime }) => [text, startTime]);
const syllables = row => row.syllables.map(({ text, startTime, endTime }) => [text, startTime, endTime]);

test("word times of an LRC file become karaoke rows that the renderers can draw", () => {
	const files = [
		"[00:01.00] <00:01.00> Hello <00:01.50> big <00:02.00> world <00:03.00>\n[00:09.00]No word times",
		"[00:01.00]Hello <00:01.50>big <00:02.00>world <00:03.00>\n[00:09.00]No word times",
	];
	for (const file of files) {
		const { synced, unsynced, karaoke } = parse(file);
		assert.deepEqual(rows(synced), [["Hello big world", 1000], ["No word times", 9000]]);
		assert.deepEqual(unsynced.map(row => row.text), ["Hello big world", "No word times"]);
		assert.deepEqual(rows(karaoke), rows(synced));
		assert.deepEqual(syllables(karaoke[0]), [["Hello ", 1000, 1500], ["big ", 1500, 2000], ["world", 2000, 3000]]);
		assert.equal(karaoke[0].endTime, 3000);
		assert.deepEqual(syllables(karaoke[1]), [["No word times", 9000, DURATION]]);
	}

	const characters = parse("[00:01.00]<00:01.00>君<00:01.20>の<00:01.40>名\n[00:04.00]♪").karaoke[0];
	assert.equal(characters.text, "君の名");
	assert.deepEqual(syllables(characters), [["君", 1000, 1200], ["の", 1200, 1400], ["名", 1400, 4000]]);
});

test("a line with several times is shown at each of them", () => {
	const plain = parse("[00:01.00]Verse one\n[00:04.00][00:12.00]Chorus\n[00:08.00]Verse two");
	const inOrder = [["Verse one", 1000], ["Chorus", 4000], ["Verse two", 8000], ["Chorus", 12_000]];
	assert.deepEqual(rows(plain.synced), inOrder);
	assert.deepEqual(plain.unsynced.map(row => row.text), inOrder.map(([text]) => text));
	assert.equal(plain.karaoke, null);

	const timed = parse("[00:04.00][00:12.00]<00:04.00>Cho<00:04.50>rus<00:05.00>");
	assert.deepEqual(timed.karaoke.map(syllables), [
		[["Cho", 4000, 4500], ["rus", 4500, 5000]],
		[["Cho", 12_000, 12_500], ["rus", 12_500, 13_000]],
	]);
	assert.deepEqual(rows(parse("[00:09.00]Last\n[00:01.00]First").synced), [["First", 1000], ["Last", 9000]]);
	assert.deepEqual(parse("Title\n[00:04.00][00:12.00]Chorus\n(clap)\n[00:08.00]Verse\nWritten by").unsynced.map(row => row.text),
		["Title", "Chorus", "(clap)", "Verse", "Written by", "Chorus"]);

	// The latest time often comes first, while the words are timed for the earliest one.
	assert.deepEqual(parse("[00:12.00][00:04.00]<00:04.00>Cho<00:04.50>rus<00:05.00>").karaoke, timed.karaoke);
});

test("words are drawn one after another, whatever their times say", () => {
	const [back, early] = parse("[00:04.00]<00:04.00>a <00:03.00>b <00:05.00>c<00:06.00>\n[00:08.00]<00:07.00>d <00:07.50>e<00:09.00>").karaoke;
	assert.deepEqual(syllables(back), [["a ", 4000, 4001], ["b ", 4000, 5000], ["c", 5000, 6000]]);
	assert.deepEqual(syllables(early), [["d ", 8000, 8001], ["e", 8000, 9000]]);

	// The last line stays on screen for a moment when the length of the song does not say more.
	for (const [duration, start] of [[Number.NaN, "00:01.00"], [DURATION, "00:21.00"]]) {
		const row = parseLocalLyrics(`[${start}]<${start}>Open end`, () => duration).karaoke[0];
		assert.equal(row.endTime - row.startTime, 4000);
	}
});

test("word-timed lines keep the full-width spaces of Japanese lyrics", () => {
	const { synced, karaoke } = parse("[00:01.00]<00:01.00>君が　<00:02.00>好き<00:03.00>　だよ <00:04.00> ね<00:05.00>");
	assert.equal(synced[0].text, "君が　好き　だよ ね");
	assert.deepEqual(karaoke[0].syllables.map(syllable => syllable.text), ["君が　", "好き　", "だよ ", "ね"]);
});

test("a title line, a year or an impossible time does not cost a file its timing", () => {
	const { synced, unsynced } = parse("My Song - Artist\n[2024]\n[99999999999999999999:00.00]Broken\n[00:01.00]One\n[00:02.00]");
	assert.deepEqual(rows(synced), [["One", 1000], ["♪", 2000]]);
	assert.deepEqual(unsynced.map(row => row.text), ["My Song - Artist", "[2024]", "[99999999999999999999:00.00]Broken", "One", "♪"]);
	assert.equal(parse("One\nTwo").synced, null);
});

test("a time inside a lyric does not turn plain lyrics into timed ones", () => {
	const plain = parse("One\r\nMeet me at [12:30]\r\nTwo");
	assert.deepEqual([plain.synced, plain.karaoke, plain.unsynced.map(row => row.text)], [null, null, ["One", "Meet me at [12:30]", "Two"]]);
	assert.deepEqual(rows(parse("[00:01.00]Meet me at [12:30]").synced), [["Meet me at [12:30]", 1000]]);
});

test("the fraction of a time may follow a dot, a comma or a colon", () => {
	for (const separator of [".", ",", ":"]) {
		const time = "00:12" + separator + "25";
		const { synced, karaoke } = parse(`[${time}]<${time}>One <00:13${separator}5>two<00:14${separator}125>`);
		assert.deepEqual(rows(synced), [["One two", 12_250]], separator);
		assert.deepEqual(syllables(karaoke[0]), [["One ", 12_250, 13_500], ["two", 13_500, 14_125]], separator);
	}
	assert.deepEqual(rows(parse("[1:05]One").synced), [["One", 65_000]]);
});

test("the offset tag moves lines and words, and a positive value shows them earlier", () => {
	const file = offset => `[ti:Song]\r\n[offset:${offset}]\r\n[00:01.00][00:11.00]<00:01.00>One <00:01.50>two<00:02.00>\r\n[00:06.00]Three`;
	for (const [offset, moved] of [["+500", -500], ["500", -500], [" -250 ", 250], ["0", 0], ["soon", 0]]) {
		const { synced, karaoke } = parse(file(offset));
		assert.deepEqual(rows(synced), [["One two", 1000 + moved], ["Three", 6000 + moved], ["One two", 11_000 + moved]], offset);
		assert.deepEqual(syllables(karaoke[2]), [["One ", 11_000 + moved, 11_500 + moved], ["two", 11_500 + moved, 12_000 + moved]], offset);
	}
	const early = parse(file(1600)).karaoke[0];
	assert.deepEqual([early.startTime, syllables(early)], [0, [["One ", 0, 1], ["two", 0, 400]]]);
});

test("a small file cannot stand for more lyrics than the app can hold", () => {
	assert.throws(() => parse("[00:01.00]".repeat(20_001) + "a"), /too many lyrics/);
	assert.throws(() => parse("[00:01.00]".repeat(2000) + "a".repeat(1000)), /too many lyrics/);
	assert.throws(() => parse("a\n".repeat(20_001)), /too many lyrics/);
	assert.equal(parse("a\n".repeat(20_000)).unsynced.length, 20_000);
	// Looking for the offset tag must not go through all blank lines again for each of them.
	const start = performance.now();
	parse("\n".repeat(100 * 1024) + "a");
	assert.ok(performance.now() - start < 1000);
});

test("word-timed files saved by an earlier version are drawn again", () => {
	const saved = {
		provider: "local", karaokeGranularity: "character",
		synced: [
			{ text: "Hello  big  world", startTime: 1000 }, { text: "No word times", startTime: 9000 },
			{ text: "Next line", startTime: 59_000 }, { text: "君が好き", startTime: 80_000 }, { text: "♪", startTime: 90_000 },
		],
		karaoke: [
			{ text: [{ word: "Hello ", time: 500 }, { word: "big ", time: 500 }, { word: "world ", time: 1000 }], startTime: 1000, karaokeGranularity: "character" },
			{ text: [{ word: "times", time: 11_000 }], startTime: 9000, karaokeGranularity: "character" },
			// A time in front of a word, the usual form, was saved as part of the word.
			{ text: [{ word: "<00:59.00>Next ", time: 1000.0000000000073 }, { word: "line", time: 1000 }], startTime: 59_000 },
			{ text: [{ word: "<01:20.00>君<01:20.50>が<01:21.00>好き", time: 2000 }], startTime: 80_000 },
			{ text: [], startTime: 90_000 },
		],
	};
	const current = { synced: [{ text: "Row", startTime: 0 }], karaoke: [{ text: "Row", startTime: 0, endTime: 1, syllables: [] }] };
	const stored = JSON.stringify({ saved, current });
	const store = createLocalLyricsStore({ readStorage: () => ({ getItem: key => key === LOCAL_LYRICS_STORAGE_KEY ? stored : null }) });

	const { karaoke, karaokeGranularity, synced } = store.get("saved");
	assert.equal(karaokeGranularity, "word");
	assert.deepEqual(synced, saved.synced);
	assert.deepEqual(rows(karaoke), [["Hello big world", 1000], ...rows(saved.synced).slice(1)]);
	assert.deepEqual(syllables(karaoke[0]), [["Hello ", 1000, 1500], ["big ", 1500, 2000], ["world", 2000, 3000]]);
	assert.deepEqual(syllables(karaoke[1]), [["No word times", 9000, DURATION]]);
	assert.deepEqual(syllables(karaoke[2]), [["Next ", 59_000, 60_000], ["line", 60_000, 61_000]]);
	assert.deepEqual(syllables(karaoke[3]), [["君", 80_000, 80_500], ["が", 80_500, 81_000], ["好き", 81_000, 82_000]]);
	assert.deepEqual(syllables(karaoke[4]), [["♪", 90_000, 90_001]]);
	assert.deepEqual(store.get("current"), current);
	assert.equal(store.get("missing"), null);
});
