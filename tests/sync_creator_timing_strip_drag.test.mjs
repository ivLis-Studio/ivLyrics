import assert from "node:assert/strict";
import test from "node:test";
import { renderSyncCreatorTimingPanel, useSyncCreatorTimingInsights } from "#ivlyrics/features/sync/syncCreatorTimingInsights.mjs";

// Drives the real hook and strip: preview keeps moving the current line while
// a handle is held, and the edit must only ever reach the line it started on.

const createHooks = () => {
	const slots = [];
	let cursor = 0;
	return {
		begin: () => { cursor = 0; },
		react: {
			Fragment: "fragment",
			createElement: (type, props, ...children) => ({ type, key: props?.key, props: { ...props, children: children.flat(Infinity) } }),
			useRef: value => (slots[cursor] ??= { current: value }, slots[cursor++]),
			useState: value => {
				const slot = slots[cursor] ??= { value };
				cursor++;
				return [slot.value, next => { slot.value = typeof next === "function" ? next(slot.value) : next; }];
			},
			useMemo: build => (cursor++, build()),
			useCallback: callback => (cursor++, callback),
			useEffect: () => { cursor++; },
		},
	};
};

const collect = (node, matches, found = []) => {
	if (Array.isArray(node)) node.forEach(child => collect(child, matches, found));
	else if (node && typeof node === "object") {
		if (matches(node)) found.push(node);
		collect(node.props?.children, matches, found);
	}
	return found;
};

const createEditor = (lines, parallelParts = null) => {
	const lyricsLines = ["abc", "def"];
	const lyricDocument = {
		lyricsLines, lineChars: lyricsLines.map(line => [...line]), lineCharOffsets: [0, 3], lineIndexByStart: new Map([[0, 0], [3, 1]]),
	};
	const hooks = createHooks();
	const stripHooks = createHooks();
	const editor = { data: { lines } };
	editor.render = ({ lineIndex = 0, mode = "preview" } = {}) => {
		hooks.begin();
		const activeParallelPart = parallelParts?.[0] || null;
		const insights = useSyncCreatorTimingInsights({
			react: hooks.react, i18n: null, syncData: editor.data, lyricDocument, findMergedOwnerLineIndex: () => -1,
			currentLineIndex: lineIndex, activeParallelPartId: activeParallelPart?.id || "", playbackTimeline: [], mode,
			getPlayer: () => null, trackUri: "spotify:track:test", durationMs: 9000, goToLine() {}, canStartOperation: () => true,
			editing: {
				setSyncData: update => { editor.data = update(editor.data); },
				claimSessionForLocalEditing() {}, resetCurrentSyncInput() {},
				currentLineStart: lineIndex * 3, currentParallelTemplate: null, activeParallelPart, timingHelpers: {},
			},
			pronunciation: null, parallelParts,
		});
		const panel = renderSyncCreatorTimingPanel({
			react: hooks.react, i18n: null, styles: {}, lyricsText: "abc\ndef", view: insights.view, edit: insights.edit, seekTo() {},
		});
		const strip = collect(panel, node => typeof node.type === "function" && node.props.blocks)[0];
		stripHooks.begin();
		const output = strip.type(strip.props);
		output.props.ref.current = { getBoundingClientRect: () => ({ left: 0, width: 1000 }) };
		return { panel, handles: collect(output, node => node.props?.role === "slider") };
	};
	return editor;
};

const startDrag = handle => {
	const listeners = {};
	handle.props.onPointerDown({
		preventDefault() {}, stopPropagation() {}, clientX: 500, pointerId: 1,
		currentTarget: { setPointerCapture() {}, addEventListener: (type, listener) => { listeners[type] = listener; }, removeEventListener() {} },
	});
	return listeners;
};
const makeLines = () => [{ start: 0, end: 2, chars: [1, 1.5, 2] }, { start: 3, end: 5, chars: [3, 3.5, 4] }];
const handleByKey = (view, key) => view.handles.find(handle => handle.key === key);

test("a finished drag edits the line it started on", () => {
	const editor = createEditor(makeLines());
	const drag = startDrag(handleByKey(editor.render(), "start-1"));
	drag.pointermove({ buttons: 1, clientX: 560, shiftKey: false });
	drag.pointerup({});
	assert.deepEqual(editor.data.lines.map(line => line.chars), [[1, 1.68, 2], [3, 3.5, 4]]);
});

for (const [key, clientX] of [["start-1", 560], ["end", 900]]) {
	test(`a ${key} drag is dropped when playback moves to another line`, () => {
		const editor = createEditor(makeLines());
		const drag = startDrag(handleByKey(editor.render(), key));
		drag.pointermove({ buttons: 1, clientX, shiftKey: false });
		editor.render({ lineIndex: 1 });
		drag.pointerup({});
		assert.deepEqual(editor.data.lines, makeLines());
	});
}

test("a drag is dropped when recording starts", () => {
	const editor = createEditor(makeLines());
	const drag = startDrag(handleByKey(editor.render(), "start-1"));
	drag.pointermove({ buttons: 1, clientX: 560, shiftKey: false });
	editor.render({ mode: "record" });
	drag.pointerup({});
	assert.deepEqual(editor.data.lines, makeLines());
});

test("only vocal parts with their own timing offer an end handle", () => {
	const parts = [{ id: "a", ranges: [{ start: 0, end: 1 }] }, { id: "b", ranges: [{ start: 2, end: 2 }] }];
	const borrowed = createEditor(makeLines(), parts).render();
	assert.ok(handleByKey(borrowed, "start-0"));
	assert.equal(handleByKey(borrowed, "end"), undefined);

	const [line, next] = makeLines();
	const saved = { ...line, parallel: { parts: [{ ...parts[0], chars: [1, 1.5] }, { ...parts[1], chars: [2] }] } };
	assert.ok(handleByKey(createEditor([saved, next], parts).render(), "end"));
});
