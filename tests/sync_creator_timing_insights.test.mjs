import assert from "node:assert/strict";
import test from "node:test";
import {
	applySyncInsightDragPreview, buildSyncInsightBlocks, buildSyncInsightModel, buildSyncInsightReadingMap,
	collectSyncHealthIssues, getSyncInsightCurrentView, getSyncInsightDragBounds, getSyncLoopAutoRange,
	updateSyncInsightEditTarget,
} from "#ivlyrics/features/sync/syncCreatorTimingInsights.mjs";
import { shiftSyncCreatorSelectedTiming } from "#ivlyrics/features/sync/syncCreatorOffsetTiming.mjs";

const makeDocument = lyricsLines => {
	const lineChars = lyricsLines.map(line => Array.from(line));
	const lineCharOffsets = [];
	let offset = 0;
	for (const chars of lineChars) {
		lineCharOffsets.push(offset);
		offset += chars.length;
	}
	return { lyricsLines, lineChars, lineCharOffsets, lineIndexByStart: new Map(lineCharOffsets.map((start, index) => [start, index])) };
};

// A word stamped 1 ms per character merges; a 20 ms tap is short; a 3 s gap is long.
const wordBlocks = buildSyncInsightBlocks([1, 1.001, 1.002, 1.003, 1.5, 1.52, 4.6], ["t", "h", "e", " ", "가", "나", "다"], 5);

test("timing blocks merge word stamps and flag short and long syllables", () => {
	assert.deepEqual(wordBlocks.map(block => block.text), ["the", "가", "나", "다"]);
	assert.deepEqual(wordBlocks.map(block => block.flag), [null, "short", "long", null]);

	const open = buildSyncInsightBlocks([1, 4], ["a", "b"], null);
	assert.equal(open[0].flag, "long");
	assert.equal(open[1].flag, "open");
});

test("letters are judged by their word, because most of them are sung in less than 40 ms", () => {
	const text = Array.from("say it");
	const spread = buildSyncInsightBlocks([1, 1.03, 1.06, 1.09, 1.2, 1.23], text, 1.5);
	assert.equal(spread.length, 5);
	assert.deepEqual(spread.map(block => block.flag), [null, null, null, null, null]);

	const letters = { lines: [{ start: 0, end: 5, chars: [1, 1.01, 1.02, 1.03, 1.035, 1.045], lastCharEnd: 2 }] };
	const document = makeDocument(["say it"]);
	const [issue, ...others] = collectSyncHealthIssues(buildSyncInsightModel(letters, document), document, () => -1, null);
	assert.match(issue.message, /^1 syllable\(s\) under 40ms \(“say” 35ms\)$/);
	assert.deepEqual(others, []);
});

test("one mark for a line or word unit is one block, spaces included", () => {
	const document = makeDocument(["we run (far)"]);
	const line = { start: 0, end: 11, granularity: "line", chars: Array(12).fill(4) };
	const words = { ...line, granularity: "word", chars: [4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6] };
	for (const [row, texts] of [[line, ["we run (far)"]], [words, ["we", "run (", "far)"]]]) {
		const model = buildSyncInsightModel({ lines: [row] }, document);
		const { blocks } = getSyncInsightCurrentView({ model, lineIndex: 0, activePartId: "", playbackTimeline: [] });
		assert.deepEqual(blocks.map(block => block.text), texts);
		assert.deepEqual([blocks[0].firstIndex, blocks.at(-1).lastIndex], [0, 11]);
		assert.deepEqual(collectSyncHealthIssues(model, document, () => -1, null), []);
	}
});

test("a space stamped with the next word joins that word, not the previous one", () => {
	const blocks = buildSyncInsightBlocks([55.6, 55.8, 56.3, 56.301, 56.7], ["虚", "像", " ", "虚", "心"], null);
	assert.deepEqual(blocks.map(block => block.text), ["虚", "像", "虚", "心"]);
	assert.deepEqual([blocks[2].firstIndex, blocks[2].lastIndex], [2, 3]);
	assert.equal(+blocks[1].duration.toFixed(3), 0.501);
});

const lyricDocument = makeDocument(["ab", "cd", "ef", "gh", "ij"]);
const model = buildSyncInsightModel({ lines: [
	{ start: 0, end: 1, chars: [1, 1.5], lastCharEnd: 3 },
	{ start: 2, end: 3, chars: [2.5, 2.9] },
	{ start: 6, end: 7, chars: [10, 10.2] },
	{ start: 8, end: 9, granularity: "word", timing: [[1, 20]] },
] }, lyricDocument);

test("health issues report overlaps, unsynced lines and open ends", () => {
	const issues = collectSyncHealthIssues(model, lyricDocument, () => -1, null);
	assert.ok(issues.some(issue => issue.lineIndex === 1 && issue.severity === "warn" && /Overlaps line 1 by 500ms/.test(issue.message)));
	assert.ok(issues.some(issue => issue.lineIndex === 2 && /Not synced/.test(issue.message)));
	assert.ok(issues.some(issue => issue.lineIndex === 3 && /holds 9.80s/.test(issue.message)));
	assert.ok(!issues.some(issue => issue.lineIndex === 4));
});

test("current view measures gaps and anchors unsynced lines on the playback timeline", () => {
	const view = getSyncInsightCurrentView({ model, lineIndex: 1, activePartId: "", playbackTimeline: [] });
	assert.equal(view.gapBefore.toFixed(2), "-0.50");
	assert.equal(view.prev.lineIndex, 0);
	assert.equal(view.next.lineIndex, 3);

	const unsynced = getSyncInsightCurrentView({ model, lineIndex: 2, activePartId: "", playbackTimeline: [{ lineIndex: 2, startTime: 6000 }] });
	assert.equal(unsynced.windowStart, 5);
});

test("loop range covers the line with a lead-in and tail", () => {
	assert.deepEqual(getSyncLoopAutoRange(model, 0, [], 200000), { start: 0, end: 3400 });
	assert.deepEqual(
		getSyncLoopAutoRange(model, 2, [{ lineIndex: 2, startTime: 6000 }, { lineIndex: 3, startTime: 10000 }], 200000),
		{ start: 5000, end: 10400 },
	);
});

test("drag bounds stop at the neighbouring stamps and the preview moves the previous end", () => {
	const bounds = getSyncInsightDragBounds(wordBlocks, { kind: "start", index: 1 });
	assert.equal(+(bounds.base + bounds.lower).toFixed(3), 1.006);
	assert.equal(+(bounds.base + bounds.upper).toFixed(3), 1.517);

	const preview = applySyncInsightDragPreview(wordBlocks, { kind: "start", index: 1, base: 1.5, delta: -0.2 });
	assert.equal(+preview[1].time.toFixed(3), 1.3);
	assert.equal(+preview[0].end.toFixed(3), 1.3);

	assert.equal(getSyncInsightDragBounds(wordBlocks, { kind: "end", index: 3 }).base, 5);
});

test("moving the last syllable keeps the held line end", () => {
	const data = { lines: [{ start: 0, end: 1, chars: [1, 1.5], lastCharEnd: 3 }] };
	const shifted = shiftSyncCreatorSelectedTiming(data, {
		deltaMs: -300, selectionRange: { start: 1, end: 1 }, currentLineStart: 0, currentParallelTemplate: null, activeParallelPart: null,
	}, {});
	assert.deepEqual(shifted.lines[0].chars, [1, 1.2]);
	// The shared shift helper drags the end along; the timing strip restores it.
	assert.equal(shifted.lines[0].lastCharEnd, 2.7);
	const restored = updateSyncInsightEditTarget(shifted, 0, null, (target, times) => (
		3 > times[times.length - 1] + 1e-3 ? { ...target, lastCharEnd: 3 } : target
	));
	assert.equal(restored.lines[0].lastCharEnd, 3);
});

test("setting an end on a vocal part only touches that part", () => {
	const data = { lines: [{ start: 0, end: 3, chars: [1, 2, 3, 4], parallel: { parts: [
		{ id: "a", ranges: [{ start: 0, end: 1 }], chars: [1, 2] },
		{ id: "b", ranges: [{ start: 2, end: 3 }], chars: [3, 4] },
	] } }] };
	const next = updateSyncInsightEditTarget(data, 0, { id: "b", ranges: [{ start: 2, end: 3 }] }, target => ({ ...target, lastCharEnd: 5 }));
	assert.equal(next.lines[0].parallel.parts[1].lastCharEnd, 5);
	assert.equal(next.lines[0].parallel.parts[0].lastCharEnd, undefined);
});

test("strip readings use per-character readings and let word units override them", () => {
	const readingDocument = makeDocument(["天秤の横"]);
	const characterPronunciations = { lines: [{
		index: 0,
		chars: [{ i: 0, pronunciation: "ten" }, { i: 1, pronunciation: "bin" }, { i: 2 }, { i: 3, pronunciation: "yo" }],
		units: [{ start: 3, end: 3, pronunciation: "yoko" }],
	}] };
	const readings = buildSyncInsightReadingMap(characterPronunciations, readingDocument, 0, () => -1);
	assert.deepEqual([...readings.entries()], [[0, "ten"], [1, "bin"], [3, "yoko"]]);

	const readingModel = buildSyncInsightModel({ lines: [{ start: 0, end: 3, chars: [1, 1.5, 2, 2.5] }] }, readingDocument);
	const view = getSyncInsightCurrentView({ model: readingModel, lineIndex: 0, activePartId: "", playbackTimeline: [], readings });
	assert.deepEqual(view.blocks.map(block => [block.text, block.reading]), [["天", "ten"], ["秤", "bin"], ["の", undefined], ["横", "yoko"]]);
});

test("vocal parts get one row each and borrow the line's times until they have their own", () => {
	const partDocument = makeDocument(["abcd"]);
	const parts = [
		{ id: "p1", role: "lead", ranges: [{ start: 0, end: 1 }] },
		{ id: "p2", role: "background", ranges: [{ start: 2, end: 3 }] },
	];
	const borrowedModel = buildSyncInsightModel({ lines: [{ start: 0, end: 3, chars: [1, 2, 1.5, 2.5] }] }, partDocument);
	const view = getSyncInsightCurrentView({ model: borrowedModel, lineIndex: 0, activePartId: "p2", playbackTimeline: [], parallelParts: parts });
	assert.equal(view.rows.length, 2);
	assert.deepEqual(
		view.rows.map(row => [row.label, row.active, row.blocks.map(block => `${block.text}@${block.time}`)]),
		[["1", false, ["a@1", "b@2"]], ["2", true, ["c@1.5", "d@2.5"]]],
	);
	assert.equal(view.targetId, "p2");
	// The active row drives editing; the shared axis covers both parts.
	assert.deepEqual(view.blocks.map(block => block.text), ["c", "d"]);
	assert.ok(view.windowStart <= 0.5 && view.windowEnd >= 3);

	const savedModel = buildSyncInsightModel({ lines: [{ start: 0, end: 3, chars: [1, 2, 3, 4], parallel: { parts: [
		{ id: "p1", ranges: [{ start: 0, end: 1 }], chars: [1, 2] },
		{ id: "p2", ranges: [{ start: 2, end: 3 }], chars: [1.2, 1.8] },
	] } }] }, partDocument);
	const savedView = getSyncInsightCurrentView({ model: savedModel, lineIndex: 0, activePartId: "p1", playbackTimeline: [], parallelParts: parts });
	assert.deepEqual(savedView.rows[1].blocks.map(block => block.time), [1.2, 1.8]);
});
