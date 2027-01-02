import assert from "node:assert/strict";
import test from "node:test";
import { createSyncCreatorLastCharEnd } from "#ivlyrics/features/sync/syncCreatorLastCharEnd.mjs";
import { useSyncCreatorLineWorkspace } from "#ivlyrics/features/sync/syncCreatorLineWorkspace.mjs";
import { shiftSyncCreatorSelectedTiming } from "#ivlyrics/features/sync/syncCreatorOffsetTiming.mjs";
import {
	buildSyncInsightModel, getSyncInsightCurrentView, updateSyncInsightEditTarget,
} from "#ivlyrics/features/sync/syncCreatorTimingInsights.mjs";
import { createSyncCreatorLyricDocument } from "#ivlyrics/features/sync/syncCreatorLyricText.mjs";
import { createSyncCreatorParallelEditing } from "#ivlyrics/features/sync/parallelTiming.mjs";
import { createSyncCreatorValidation } from "#ivlyrics/features/sync/timingValidation.mjs";
import {
	createSyncCreatorVocalLayout, joinRemovedSyncCreatorSplits, materializeSyncCreatorVocalDrafts,
} from "#ivlyrics/features/sync/syncCreatorVocalLayout.mjs";
import { createSyncCreatorVocalStyles } from "#ivlyrics/features/sync/syncCreatorVocalStyles.mjs";
import { createSyncDataRenderer } from "#ivlyrics/lyrics/createSyncDataRenderer.mjs";

// A held end belongs to the last character, so changing how a line is split must not lose it.

const styles = createSyncCreatorVocalStyles({ getSpeakerColors: () => ({}), getActiveColor: () => "", translate: key => key });
const { getSyncCreatorSyncDataValidationError } = createSyncCreatorValidation({
	prepareSyncCreatorWorkSnapshot: data => data, getSyncCreatorStyleRangeSpeakerMeta: styles.getSyncCreatorStyleRangeSpeakerMeta,
	normalizeSyncCreatorKind: styles.normalizeSyncCreatorKind,
});
const projectSyncCreatorUnitLayout = (_, target) => target;
const parallelEditing = createSyncCreatorParallelEditing({ getSyncCreatorSyncDataValidationError, projectSyncCreatorUnitLayout });
const vocalLayout = createSyncCreatorVocalLayout({
	getCodec: () => null, getSyncCreatorWordRanges: () => [], editingVersion: 5, ...styles,
	resolveSyncCreatorParallelTemplateParts: parallelEditing.resolveSyncCreatorParallelTemplateParts, projectSyncCreatorUnitLayout,
});

const applySplits = (line, splits, { text = "ABCDEF", preview = false } = {}) => {
	const lyricDocument = createSyncCreatorLyricDocument(text);
	const manualParallelSplitDrafts = splits ? { 0: splits } : {};
	const syncData = { version: 5, lines: [line] };
	const { getMergedLineIndexesForStart, getParallelTemplateForLineData } = useSyncCreatorLineWorkspace({
		react: { useMemo: build => build(), useCallback: callback => callback, useEffect() {} },
		lyricDocument, lyricsText: text, syncData, currentLineIndex: 0,
		drafts: {
			mergedLineDrafts: {}, lineMetaDrafts: {}, lineStyleDrafts: {}, parallelPartMetaDrafts: {}, manualParallelSplitDrafts,
			parentheticalLayoutDrafts: {},
		},
		vocalSelection: {
			multiVocalMode: true, activeParallelPartId: "", pendingParallelNavigationRef: { current: null },
			setActiveParallelPartId() {}, setPendingParentheticalLayoutDecision() {},
		},
		readVisualSettings: () => ({}), vocalLayout, vocalStyles: styles,
	});
	return materializeSyncCreatorVocalDrafts(syncData, { preview }, {
		editingVersion: 5, lyricDocument, getMergedLineIndexesForStart, getParallelTemplateForLineData,
		manualParallelSplitDrafts, ...vocalLayout, ...parallelEditing,
	}).lines[0];
};
const whole = { start: 0, end: 5, chars: [1, 1.2, 1.4, 2, 2.2, 2.4], granularity: "character", speaker: "NORMAL", kind: "vocal", lastCharEnd: 6 };
const voice = (id, start, end, chars, extra = {}) => ({
	id, role: id === "a" ? "lead" : "background", ranges: [{ start, end }], join: [], chars, granularity: "character", speaker: "NORMAL", kind: "vocal", ...extra,
});
const { lastCharEnd: _, ...unheld } = whole;
const split = (parts, extra = {}) => ({ ...unheld, ...extra, parallel: { layout: "stack", manualSplitPoints: [3], parts } });
const heldEnds = line => line.parallel ? line.parallel.parts.map(part => part.lastCharEnd ?? null) : [line.lastCharEnd ?? null];
const pageEnd = (line, text = "ABCDEF") => createSyncDataRenderer().applySyncDataToLyrics([{ text }], { syncData: { lines: [line] } })[0].endTime;

test("splitting, splitting again and rejoining a line keeps its held end", () => {
	const voices = split([voice("a", 0, 2, [1, 1.2, 1.4]), voice("b", 3, 5, [2, 2.2, 2.4], { lastCharEnd: 6 })]);
	for (const preview of [false, true]) {
		assert.deepEqual(heldEnds(applySplits(whole, [3], { preview })), [null, 6], "the last voice takes the line's held end");
		assert.deepEqual(heldEnds(applySplits(voices, [2], { preview })), [null, 6], "a moved split");
		assert.deepEqual(heldEnds(applySplits(voices, [3, 5], { preview })), [null, null, 6], "a second split");
		assert.deepEqual(heldEnds(applySplits(voices, [], { preview })), [6], "a removed split");
	}
	for (const splits of [[3], [2], [3, 5], []]) assert.equal(pageEnd(applySplits(voices, splits)), 6000);
	assert.equal(pageEnd(applySplits(whole, [3])), 6000);
});

test("an earlier voice's held end does not move to another character", () => {
	const voices = split([voice("a", 0, 2, [1, 1.2, 1.4], { lastCharEnd: 1.9 }), voice("b", 3, 5, [2, 2.2, 2.4])]);
	assert.deepEqual(heldEnds(applySplits(voices, null)), [1.9, null]);
	assert.deepEqual(heldEnds(applySplits(voices, [3, 5])), [1.9, null, null]);
	assert.deepEqual(heldEnds(applySplits(voices, [2])), [null, null]);
	assert.deepEqual(heldEnds(applySplits(voices, [])), [null]);
});

test("a line split at its brackets keeps the held end on its last sung character", () => {
	const text = "oh (yeah)";
	const chars = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8];
	const end = [...text.replaceAll(" ", "")].length - 1;
	const line = { ...whole, end, chars: chars.slice(0, end + 1), lastCharEnd: 6 };
	const result = applySplits(line, null, { text });
	assert.equal(result.parallel.parts.length, 2);
	assert.deepEqual(heldEnds(result), [null, 6]);
});

test("a held end set on a rejoined line with overlapping voices reaches the lyrics page", () => {
	let data = { version: 5, lines: [split([voice("a", 0, 2, [3, 3.2, 3.4]), voice("b", 3, 5, [2, 2.2, 2.4])], { chars: [3, 3.2, 3.4, 3.4, 3.4, 3.4] })] };
	const controls = () => createSyncCreatorLastCharEnd({
		currentExistingLineData: data.lines[0], currentLineStart: 0, activeParallelPart: null,
		getSyncCreatorRejoinedLineChars: parallelEditing.getSyncCreatorRejoinedLineChars, canStartOperation: () => true,
		claimSessionForLocalEditing() {}, setSyncData: update => { data = update(data); }, toast: { error: assert.fail }, i18n: { t: key => key },
	});
	controls().setCurrentLastCharEnd(8);
	assert.deepEqual(controls().getCurrentLastCharEndInfo(), { lastTime: 2.4, value: 8 });
	assert.deepEqual(heldEnds(applySplits(data.lines[0], [])), [null, 8]);
	assert.equal(applySplits(data.lines[0], [], { preview: true }).lastCharEnd, 8);
	controls().setCurrentLastCharEnd(null);
	assert.equal(controls().getCurrentLastCharEndInfo().value, null);
});

// The timing strip as the editor builds it, for a line whose last split was removed.
const stripBlocks = (line, splits = []) => {
	const displayed = joinRemovedSyncCreatorSplits({ version: 5, lines: [line] }, splits ? { 0: splits } : {}, (data, options) => ({
		...data, lines: data.lines.map(entry => applySplits(entry, splits, options)),
	}));
	const model = buildSyncInsightModel(displayed, createSyncCreatorLyricDocument("ABCDEF"));
	return { targets: model.byLine.get(0).targets, view: getSyncInsightCurrentView({ model, lineIndex: 0, activePartId: "", playbackTimeline: [] }) };
};
const savedVoices = () => split([voice("a", 0, 2, [1, 1.2, 1.4]), voice("b", 3, 5, [2, 2.2, 2.4], { lastCharEnd: 6 })]);

test("the timing strip shows the whole line again after its split is removed", () => {
	for (const [line, splits] of [
		[savedVoices(), []],
		[{ ...savedVoices(), parallel: { ...savedVoices().parallel, manualSplitPoints: [] } }, null],
	]) {
		const { targets, view } = stripBlocks(line, splits);
		assert.equal(targets.length, 1);
		assert.equal(view.targetId, "", "the row can be edited as a whole line");
		assert.deepEqual(view.blocks.map(block => `${block.text}@${block.time}`), ["A@1", "B@1.2", "C@1.4", "D@2", "E@2.2", "F@2.4"]);
		assert.equal(view.blocks.at(-1).end, 6);
	}
	assert.equal(stripBlocks(savedVoices(), [3]).targets.length, 2, "a line that is still split keeps its vocals");
	const overlapping = split([voice("a", 0, 2, [3, 3.2, 3.4]), voice("b", 3, 5, [2, 2.2, 2.4])]);
	const times = stripBlocks(overlapping).targets[0].times;
	assert.deepEqual(times, [...times].sort((left, right) => left - right));
});

test("moving a syllable or the end of a rejoined line is kept", () => {
	const move = (line, start, end, deltaMs) => shiftSyncCreatorSelectedTiming({ version: 5, lines: [line] }, {
		deltaMs, selectionRange: { start, end }, currentLineStart: 0, currentParallelTemplate: null, activeParallelPart: null,
	}, { ...vocalLayout, ...parallelEditing }).lines[0];
	const overlapping = split([voice("a", 0, 2, [3, 3.2, 3.4]), voice("b", 3, 5, [2, 2.2, 2.4])]);
	const bounded = move(overlapping, 0, 5, -2500);
	assert.deepEqual(bounded.parallel.parts.map(part => part.chars), [[1, 1.2, 1.4], [0, 0.2, 0.4]],
		"the earliest stored voice bounds the whole selection");

	const moved = move(savedVoices(), 2, 4, 100);
	assert.deepEqual(applySplits(moved, []).chars, [1, 1.2, 1.5, 2.1, 2.3, 2.4]);
	assert.deepEqual(moved.parallel.parts.map(part => part.chars), [[1, 1.2, 1.5], [2.1, 2.3, 2.4]]);
	assert.deepEqual(heldEnds(applySplits(move(savedVoices(), 5, 5, 100), [])), [6.1]);

	const unison = split([voice("a", 0, 5, whole.chars), voice("b", 3, 5, [2.1, 2.3, 2.5])]);
	assert.deepEqual(move(unison, 3, 3, 50).parallel.parts.map(part => part.chars), [[1, 1.2, 1.4, 2.05, 2.2, 2.4], [2.1, 2.3, 2.5]]);

	const ended = updateSyncInsightEditTarget({ lines: [savedVoices()] }, 0, null, target => ({ ...target, lastCharEnd: 7 })).lines[0];
	assert.equal(stripBlocks(ended).view.blocks.at(-1).end, 7);
});
