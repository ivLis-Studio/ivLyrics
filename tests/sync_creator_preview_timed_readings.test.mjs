import assert from "node:assert/strict";
import test from "node:test";
import { buildSyncCreatorTimedReadingUnits as build, estimateSyncCreatorPrimaryReadingWidth } from "#ivlyrics/features/sync/syncCreatorPreviewReadings.mjs";
import { buildSyncCreatorPreviewLines } from "#ivlyrics/features/sync/syncCreatorPreviewLines.mjs";

// The live preview fills a timed reading row (phonetic + phoneticUnits) for
// every timed line, so readings follow playback like the lyrics do.

const joined = result => result.phoneticUnits.map(unit => unit.text).join("");
const lineMetadata = {
	getMergedLineIndexesForStart: index => [index],
	normalizeSpeaker: () => "", normalizeKind: () => "", normalizeStyleRanges: () => [],
	defaultSpeaker: "", defaultKind: "vocal",
};

test("a word unit spans its characters and unread kana keeps its own timing", () => {
	const result = build(Array.from("虚構の"), [1000, 1400, 1800], [1400, 1800, 2500], new Map(), [{ start: 0, end: 1, pronunciation: "kyokou" }]);
	assert.deepEqual(result.phoneticUnits, [
		{ text: "kyokou ", startTime: 1000, endTime: 1800 },
		{ text: "の", startTime: 1800, endTime: 2500 },
	]);
	assert.equal(joined(result), result.phonetic);
});

test("per-character readings group small kana with the previous character", () => {
	const result = build(Array.from("虚構しょ"), [0, 300, 600, 700], [300, 600, 700, 1000], new Map([[0, "kyo"], [1, "ko"], [2, "shi"]]), []);
	assert.deepEqual(result.phoneticUnits.map(unit => [unit.text, unit.startTime, unit.endTime]), [["kyo ", 0, 300], ["ko ", 300, 600], ["shi", 600, 1000]]);
	assert.equal(joined(result), result.phonetic);
});

test("untimed characters stay pending and empty readings produce no row", () => {
	const chars = Array.from("虚構の");
	const result = build(chars, [1000, null, undefined], [1400, null, null], new Map([[0, "kyo"], [1, "ko"]]), []);
	assert.deepEqual(result.phoneticUnits.map(unit => [unit.text, unit.startTime, unit.endTime]), [["kyo ", 1000, 1400], ["ko ", Infinity, Infinity], ["の", Infinity, Infinity]]);
	assert.equal(joined(result), result.phonetic);
	assert.equal(build(chars, [], [], new Map(), []), null);
	assert.equal(build(chars, [0], [1], new Map([[0, "  "]]), []), null);
});

test("every timed preview line carries its reading row", () => {
	const lyricsLines = ["虚構の", "心"];
	const lines = buildSyncCreatorPreviewLines({
		lyricsLines, lineCharOffsets: [0, 3], ...lineMetadata,
		syncBody: { lines: [{ start: 0, chars: [1, 1.4, 1.8] }, { start: 3, chars: [3] }] },
		characterPronunciations: { lines: [
			{ index: 0, chars: [{ i: 0, char: "虚", pronunciation: "kyo" }, { i: 1, char: "構", pronunciation: "ko" }, { i: 2, char: "の" }] },
			{ index: 1, chars: [{ i: 0, char: "心", pronunciation: "shin" }] },
		] },
	});
	assert.equal(lines[0].phonetic, "kyo ko の");
	assert.deepEqual(lines[0].phoneticUnits.map(unit => [unit.startTime, unit.endTime]), [[1000, 1400], [1400, 1800], [1800, 3000]]);
	assert.equal(lines[1].phonetic, "shin");

	const plain = buildSyncCreatorPreviewLines({
		lyricsLines, lineCharOffsets: [0, 3], ...lineMetadata,
		syncBody: { lines: [{ start: 0, chars: [1, null, null] }] },
	});
	assert.equal(plain[0].phonetic, undefined);
	assert.equal(plain[1].startTime, Infinity);
});

test("each vocal part gets its own timed reading row", () => {
	const lines = buildSyncCreatorPreviewLines({
		lyricsLines: ["虚構心"], lineCharOffsets: [0], ...lineMetadata,
		syncBody: { lines: [{ start: 0, chars: [1, 1.5, 2], parallel: { parts: [
			{ id: "a", role: "lead", ranges: [{ start: 0, end: 1 }], chars: [1, 1.5] },
			{ id: "b", role: "background", ranges: [{ start: 2, end: 2 }], chars: [2] },
		] } }] },
		characterPronunciations: { lines: [{ index: 0, chars: [{ i: 0, pronunciation: "kyo" }, { i: 1, pronunciation: "ko" }, { i: 2, pronunciation: "shin" }] }] },
	});
	assert.equal(lines[0].vocals.lead.phonetic, "kyo ko");
	assert.equal(lines[0].vocals.background[0].phonetic, "shin");
	assert.equal(lines[0].vocals.lead.phoneticUnits[1].startTime, 1500);
});

test("primary reading cells reserve a full em for Hangul and kana", () => {
	assert.equal(estimateSyncCreatorPrimaryReadingWidth("코쿠"), 56);
	assert.equal(estimateSyncCreatorPrimaryReadingWidth("きょう"), 80);
	assert.equal(estimateSyncCreatorPrimaryReadingWidth("kyo"), 49);
	assert.equal(estimateSyncCreatorPrimaryReadingWidth(null), 0);
});
