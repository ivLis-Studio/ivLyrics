import assert from "node:assert/strict";
import test from "node:test";
import { buildSyncCreatorPreviewPlayback, useSyncCreatorLivePreview } from "#ivlyrics/features/sync/syncCreatorLivePreview.mjs";
import { buildSyncCreatorPreviewLines } from "#ivlyrics/features/sync/syncCreatorPreviewLines.mjs";
import { createSyncDataRenderer } from "#ivlyrics/lyrics/createSyncDataRenderer.mjs";
import { createLyricInterludeTiming } from "#ivlyrics/lyrics/lyricInterludeTiming.mjs";
import { prepareSyncedLinePlaybackWindows } from "#ivlyrics/lyrics/lyricPlaybackTimeline.mjs";

// The preview must end lines, voices and syllables exactly like the lyrics page.

const rows = ["ABC", "DEFG"];
const first = { start: 0, end: 2, chars: [1, 1.2, 1.4] };
const last = { start: 3, end: 6, chars: [10, 10.2, 10.4, 10.6] };
const duet = (lead = {}, echo = {}, line = {}) => ({ ...last, ...line, parallel: { layout: "stack", parts: [
	{ id: "a", role: "lead", ranges: [{ start: 3, end: 4 }], join: [], chars: [10, 10.2], ...lead },
	{ id: "b", role: "background", ranges: [{ start: 5, end: 6 }], join: [], chars: [10.4, 10.6], ...echo },
] } });
const lineMetadata = {
	normalizeSpeaker: speaker => speaker || "", normalizeKind: kind => kind || "", normalizeStyleRanges: () => [],
	defaultSpeaker: "", defaultKind: "vocal",
};
const preview = (lines, options = {}) => buildSyncCreatorPreviewLines({
	lyricsLines: rows, lineCharOffsets: [0, 3], syncBody: { lines },
	getMergedLineIndexesForStart: index => [index], ...lineMetadata, ...options,
});
const page = lines => createSyncDataRenderer().applySyncDataToLyrics(rows.map(text => ({ text })), { syncData: { lines } });
const timing = ({ startTime, endTime, syllables, vocals }) => ({
	startTime, endTime, voices: vocals ? [vocals.lead, ...vocals.background].map(voice => voice.syllables) : [syllables],
});

test("finished lines end exactly like the lyrics page", () => {
	const cases = {
		"natural ends": [first, last],
		"held middle line": [{ ...first, lastCharEnd: 6 }, last],
		"held final line": [first, { ...last, lastCharEnd: 15 }],
		"short final line": [first, { ...last, lastCharEnd: 10.7 }],
		"line timing": [first, { ...last, granularity: "line", chars: [10, 10, 10, 10] }],
		"held line timing": [first, { ...last, granularity: "line", chars: [10, 10, 10, 10], lastCharEnd: 16 }],
		"word timing": [first, { ...last, granularity: "word", chars: [10, 10, 10.5, 10.5] }],
		"held word timing": [first, { ...last, granularity: "word", chars: [10, 10, 10.5, 10.5], lastCharEnd: 14 }],
		"two voices": [first, duet()],
		"held lead": [first, duet({ lastCharEnd: 14 })],
		"held echo": [first, duet({}, { lastCharEnd: 14 })],
		"overlapping next line": [{ ...first, chars: [1, 5, 11] }, last],
		"next line on the last character": [{ ...first, chars: [9, 9.5, 10] }, last],
		"repeated times": [first, { ...last, chars: [10, 10, 10, 10.6] }],
	};
	for (const [name, lines] of Object.entries(cases)) {
		assert.deepEqual(preview(lines).map(timing), page(lines).map(timing), name);
	}
});

test("unfinished and rejoined drafts keep their own times and still honour a held end", () => {
	const [, partial] = preview([first, { ...last, chars: [10, 10.2, null, null] }]);
	assert.deepEqual(partial.syllables.map(syllable => syllable.text), ["D", "E"]);
	const [, rejoined] = preview([first, { ...last, chars: [11, 11.2, 10, 10.2], lastCharEnd: 13 }]);
	assert.deepEqual(rejoined.syllables.map(syllable => syllable.startTime), [11000, 11200, 10000, 10200]);
	assert.equal(rejoined.syllables.at(-1).endTime, 13000);
	const [, voice] = preview([first, duet({ lastCharEnd: 14 }, { chars: [10.4, null] })]);
	assert.equal(voice.vocals.lead.syllables.at(-1).endTime, 14000, "one finished voice holds before the other is recorded");
});

test("the reading row ends with the held last character", () => {
	const characterPronunciations = { lines: [{ index: 1, chars: [0, 1, 2, 3].map(i => ({ i, pronunciation: "defg"[i] })) }] };
	const [, held] = preview([first, { ...last, lastCharEnd: 15 }], { characterPronunciations });
	assert.equal(held.phoneticUnits.at(-1).endTime, 15000);
	const [, voices] = preview([first, duet({ lastCharEnd: 14 })], { characterPronunciations });
	assert.equal(voices.vocals.lead.phoneticUnits.at(-1).endTime, 14000);
});

const fillEnd = line => line?.endTime ?? null;
const createPrimitives = (trackDuration = 60000) => ({
	LyricsLineBlock: "line", IdlingIndicator: "prelude",
	buildSyncedLinePlaybackWindows: (lines, isKara) => prepareSyncedLinePlaybackWindows(lines, isKara, fillEnd, fillEnd),
	...createLyricInterludeTiming({
		readTrackDuration: () => trackDuration, readLineFillEndTime: fillEnd, readAutoBreakEnabled: () => true,
	}),
});
const find = (node, type) => {
	if (Array.isArray(node)) return node.flatMap(child => find(child, type));
	if (!node || typeof node !== "object") return [];
	return [...(node.type === type ? [node] : []), ...find(node.children, type)];
};
const renderPreview = (lines, { lyricsLines = rows, lineCharOffsets = [0, 3], merged = index => [index], trackDuration } = {}) => {
	const liveClock = { getPosition: () => 0 };
	const primitives = createPrimitives(trackDuration);
	const { renderLivePreviewOverlay } = useSyncCreatorLivePreview({
		react: {
			Component: class {}, createElement: (type, props, ...children) => ({ type, props, children }),
			useMemo: compute => compute(), useRef: current => ({ current }), useEffect: () => {},
		},
		mode: "preview", setMode: () => {}, syncData: { lines }, lyricsLines, lineCharOffsets,
		getMergedLineIndexesForStart: merged, materializeSyncCreatorParallelDrafts: data => data, lineMetadata,
		playbackTimeline: lines.map(line => ({ startTime: line.chars[0] * 1000, lineIndex: lineCharOffsets.indexOf(line.start) })),
		currentLineIndex: 0, positionStore: { get: () => 0 }, SyncCreatorLivePreviewClock: "clock",
		getLiveClock: () => liveClock, currentLineChars: [], getRenderer: () => primitives,
		getVisualSettings: () => ({}), translate: key => key,
		getDocument: () => ({ addEventListener() {}, removeEventListener() {}, querySelector: () => null }),
	});
	const overlayAt = renderLivePreviewOverlay().props.render;
	return position => find(overlayAt(position), "line").map(node => node.props);
};

test("the final line finishes like the lyrics page instead of staying lit", () => {
	const at = renderPreview([first, { ...last, lastCharEnd: 15 }], { trackDuration: 16000 });
	const [singing] = at(14900);
	assert.match(singing.className, /LyricsLine-active/);
	assert.ok(singing.isActive && singing.liveClock);
	const [settling] = at(15100);
	assert.doesNotMatch(settling.className, /LyricsLine-active/);
	assert.match(settling.className, /LyricsLine-complete/);
	const [done] = at(15900);
	assert.equal(done.isActive, false);
	assert.equal(done.liveClock, undefined);
	assert.equal(done.position, 15900, "a finished row is pinned past its last character");
	assert.equal(at(17000)[0].position, 15900);
});

test("a line waiting for the next one stays lit but stops following the clock", () => {
	const [waiting] = renderPreview([{ ...first, lastCharEnd: 9 }, last])(9950);
	assert.match(waiting.className, /LyricsLine-active LyricsLine-complete|LyricsLine-active.*LyricsLine-complete/);
	assert.equal(waiting.isActive, false);
	assert.equal(waiting.isCurrentLine, true);
});

test("instrumental breaks wait for held voices and skip merged continuations", () => {
	const at = renderPreview([{ ...first, lastCharEnd: 6 }, last]);
	assert.equal(at(8400)[0].line.isVirtualTrailingInterlude, undefined);
	const [dots] = at(8600);
	assert.equal(dots.line.isVirtualTrailingInterlude, true, "the break starts 2.5 seconds after the held end");
	assert.match(dots.className, /LyricsLine-active/);

	const mergedLines = preview([{ start: 0, end: 3, chars: [1, 1.2, 1.4, 1.6] }, { ...last, start: 4, end: 7 }], {
		lyricsLines: ["AB", "CD", "DEFG"], lineCharOffsets: [0, 2, 4],
		getMergedLineIndexesForStart: index => (index === 0 ? [0, 1] : [index]),
	});
	const playback = buildSyncCreatorPreviewPlayback(mergedLines, createPrimitives());
	assert.equal(playback.get(mergedLines[0]).nextLine, mergedLines[2]);
	assert.equal(playback.get(mergedLines[2]).lineCount, 2);

	const overlapping = preview([{ ...first, lastCharEnd: 14 }, last]);
	assert.equal(buildSyncCreatorPreviewPlayback(overlapping, createPrimitives()).get(overlapping[1]).precedingFillEndTime, 14000);
});
