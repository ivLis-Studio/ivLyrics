import assert from "node:assert/strict";
import test from "node:test";
import {
	SyncCreatorLoopBar, renderSyncCreatorHealthPanel, renderSyncCreatorTimingPanel, useSyncCreatorTimingInsights,
} from "#ivlyrics/features/sync/syncCreatorTimingInsights.mjs";
import { bindSyncCreatorRecordingShortcuts } from "#ivlyrics/features/sync/syncCreatorRecordingShortcuts.mjs";
import { createSyncCreatorShortcutSettings } from "#ivlyrics/features/sync/syncCreatorShortcutSettings.mjs";
import { createSyncCreatorParallelEditing } from "#ivlyrics/features/sync/parallelTiming.mjs";
import { createSyncCreatorEditHistory } from "#ivlyrics/features/sync/syncCreatorEditHistory.mjs";
import { sanitizeSyncCreatorLastCharEnds } from "#ivlyrics/features/sync/timingValidation.mjs";
import syncDataCodec from "#ivlyrics/features/sync/SyncDataCodec.mjs";

// Drives the real hook and strip: preview keeps moving the current line while
// a handle is held, and the edit must only ever reach the line it started on.

const createHooks = ({ effects = null } = {}) => {
	const slots = [];
	let cursor = 0;
	const changed = (slot, deps) => !slot.deps || !deps || deps.some((value, index) => !Object.is(slot.deps[index], value));
	const useMemo = (build, deps) => {
		const slot = slots[cursor++] ??= {};
		if (changed(slot, deps)) Object.assign(slot, { deps, value: build() });
		return slot.value;
	};
	const useEffect = (setup, deps) => {
		const slot = slots[cursor++] ??= {};
		if (changed(slot, deps)) effects?.push(() => { slot.leave?.(); slot.deps = deps; slot.leave = setup(); });
	};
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
			useMemo,
			useCallback: (callback, deps) => useMemo(() => callback, deps),
			useEffect, useLayoutEffect: useEffect,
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

// The page around the strip and a dragged element, which the editor's Escape handler also listens to.
const createPage = () => {
	const listeners = {};
	const page = {
		listeners, activeElement: null,
		addEventListener: (type, listener) => { listeners[type] = listener; },
		removeEventListener: (type, listener) => { if (listeners[type] === listener) delete listeners[type]; },
	};
	page.defaultView = page;
	return page;
};

const timingHelpers = {
	...createSyncCreatorParallelEditing({ getSyncCreatorSyncDataValidationError: () => null, projectSyncCreatorUnitLayout: (_, target) => target }),
	mergeSyncCreatorParallelTemplate: template => template,
};

const createEditor = (lines, parallelParts = null, lyricsLines = ["abc", "def"]) => {
	const lyricDocument = {
		lyricsLines, lineChars: lyricsLines.map(line => [...line]), lineCharOffsets: [0, lyricsLines[0].length], lineIndexByStart: new Map([[0, 0], [lyricsLines[0].length, 1]]),
	};
	const hooks = createHooks();
	const effects = [];
	const stripHooks = createHooks({ effects });
	const page = createPage();
	const editor = { data: { lines }, parts: parallelParts, seeks: [], page, watchBlocks: blocks => blocks };
	editor.render = ({ lineIndex = 0, mode = "preview", windowRange = null } = {}) => {
		hooks.begin();
		const activeParallelPart = editor.parts?.[0] || null;
		const insights = useSyncCreatorTimingInsights({
			react: hooks.react, i18n: null, syncData: editor.data, lyricDocument, findMergedOwnerLineIndex: () => -1,
			currentLineIndex: lineIndex, activeParallelPartId: activeParallelPart?.id || "", playbackTimeline: [], mode,
			getPlayer: () => null, trackUri: "spotify:track:test", durationMs: 9000, goToLine() {}, canStartOperation: () => true,
			editing: {
				setSyncData: update => { editor.data = update(editor.data); },
				claimSessionForLocalEditing() {}, resetCurrentSyncInput() {},
				currentLineStart: lineIndex * 3, currentParallelTemplate: editor.parts && { parts: editor.parts }, activeParallelPart, timingHelpers,
			},
			pronunciation: null, parallelParts: editor.parts,
		});
		const panel = renderSyncCreatorTimingPanel({
			react: hooks.react, i18n: null, styles: {}, lyricsText: "abc\ndef", view: insights.view, edit: insights.edit, seekTo: ms => editor.seeks.push(ms),
			model: insights.model, windowRange,
		});
		const strip = collect(panel, node => typeof node.type === "function" && node.props.blocks)[0];
		stripHooks.begin();
		const output = strip.type({ ...strip.props, blocks: editor.watchBlocks(strip.props.blocks), react: stripHooks.react });
		const handles = collect(output, node => node.props?.role === "slider");
		output.props.ref.current = {
			getBoundingClientRect: () => ({ left: 0, width: 1000 }), contains: node => Boolean(node?.inStrip), ownerDocument: page,
			querySelector: selector => {
				const handle = handles.find(node => selector === `[data-syllable="${node.props["data-syllable"]}"]`);
				return handle && {
					key: handle.key, inStrip: true, getAttribute: name => handle.props[name],
					focus() { page.activeElement = this; handle.props.onFocus(); }, blur() { page.activeElement = null; handle.props.onBlur(); },
				};
			},
		};
		effects.splice(0).forEach(run => run());
		return {
			panel, insights, view: insights.view, handles,
			syllables: collect(output, node => node.type === "button" && Number.isInteger(node.key)),
			background: output,
		};
	};
	return editor;
};

const startDrag = (handle, element = {}, modifiers = {}) => {
	const listeners = {};
	handle.props.onPointerDown({
		preventDefault() {}, stopPropagation() {}, clientX: 500, pointerId: 1, ...modifiers,
		button: 0,
		currentTarget: {
			setPointerCapture() {}, removeEventListener() {},
			addEventListener(type, listener, { signal } = {}) {
				listeners[type] = event => { if (!signal?.aborted) listener(event); };
			},
			...element,
		},
	});
	return listeners;
};
const makeLines = () => [{ start: 0, end: 2, chars: [1, 1.5, 2] }, { start: 3, end: 5, chars: [3, 3.5, 4] }];
const handleByKey = (view, key) => view.handles.find(handle => handle.key === key);

test("pressing Shift during a drag goes on from where the syllable is", () => {
	const editor = createEditor(makeLines());
	const rendered = editor.render();
	const secondsPerPixel = (rendered.view.windowEnd - rendered.view.windowStart) / 1000;
	const drag = startDrag(handleByKey(rendered, "start-1"));
	drag.pointermove({ buttons: 1, clientX: 600, shiftKey: false });
	drag.pointermove({ buttons: 1, clientX: 600, shiftKey: true });
	drag.pointermove({ buttons: 1, clientX: 604, shiftKey: true });
	drag.pointerup({});
	assert.equal(editor.data.lines[0].chars[1], +(1.5 + (100 + 4 / 4) * secondsPerPixel).toFixed(3));
});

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

test("Escape gives up a drag and does not reach the editor, which would close", () => {
	const editor = createEditor(makeLines());
	const page = createPage();
	const drag = startDrag(handleByKey(editor.render(), "start-1"), { ownerDocument: page, isConnected: true });
	drag.pointermove({ buttons: 1, clientX: 560, shiftKey: false });
	const claimed = [];
	const press = key => page.listeners.keydown({ key, preventDefault: () => claimed.push(key), stopPropagation() {} });
	press("a");
	press("Escape");
	drag.pointerup({});
	assert.deepEqual(claimed, ["Escape"]);
	assert.deepEqual(editor.data.lines, makeLines());
});

test("a captured syllable drag gets one fresh Escape before preview or exit", () => {
	const editor = createEditor(makeLines());
	const page = Object.assign(new EventTarget(), { defaultView: new EventTarget() });
	let captured = false, preview = true;
	page.addEventListener("keydown", event => {
		if (!event.defaultPrevented && !event.isComposing && !event.repeat) preview = false;
	}, true);
	const drag = startDrag(handleByKey(editor.render(), "start-1"), {
		ownerDocument: page, isConnected: true,
		setPointerCapture() { captured = true; },
		hasPointerCapture: () => captured,
		releasePointerCapture() { captured = false; },
	});
	drag.pointermove({ buttons: 1, clientX: 560, shiftKey: false });
	const escape = options => {
		const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape", ...options });
		page.defaultView.dispatchEvent(event);
		if (!event.cancelBubble) page.dispatchEvent(event);
		return event.defaultPrevented;
	};
	assert.equal(escape({ isComposing: true }), false);
	assert.equal(escape({ repeat: true }), false);
	assert.equal(captured, true);
	assert.equal(escape(), true);
	assert.equal(captured, false);
	assert.equal(preview, true);
	drag.pointerup({});
	assert.deepEqual(editor.data.lines, makeLines());
});

test("scrubbing the audio graph seeks a few times per second and ends where it is released", (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const editor = createEditor(makeLines());
	const { panel, view } = editor.render();
	const lane = collect(panel, node => typeof node.type === "function" && "trackUri" in node.props)[0];
	const scrub = startDrag(lane, { getBoundingClientRect: () => ({ left: 0, width: 1000 }) });
	for (let clientX = 501; clientX <= 560; clientX++) {
		scrub.pointermove({ buttons: 1, clientX });
		t.mock.timers.tick(10);
	}
	scrub.pointermove({ buttons: 1, clientX: 700 });
	scrub.pointerup({});
	t.mock.timers.tick(1000);
	assert.ok(editor.seeks.length >= 5 && editor.seeks.length <= 7, editor.seeks.length + " seeks in 0.6 seconds");
	const timeAt = ratio => Math.round((view.windowStart + ratio * (view.windowEnd - view.windowStart)) * 1000);
	assert.deepEqual([editor.seeks[0], editor.seeks.at(-1)].map(Math.round), [timeAt(0.5), timeAt(0.7)]);
});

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

const pressKey = (handle, key, modifiers = {}) => {
	let consumed = 0;
	handle.props.onKeyDown({ key, ...modifiers, preventDefault() { consumed++; }, stopPropagation() {} });
	return consumed === 1;
};

test("focused strip handles move their timing from the keyboard", () => {
	const editor = createEditor(makeLines());
	const times = () => editor.data.lines[0].chars;
	const press = (key, name, modifiers) => pressKey(handleByKey(editor.render(), key), name, modifiers);
	assert.equal(handleByKey(editor.render(), "start-1").props.tabIndex, 0);

	assert.ok(press("start-1", "ArrowRight"));
	assert.deepEqual(times(), [1, 1.51, 2]);
	assert.ok(press("start-1", "ArrowLeft", { shiftKey: true }));
	assert.deepEqual(times(), [1, 1.509, 2]);
	assert.ok(press("start-1", "PageUp"));
	assert.deepEqual(times(), [1, 1.609, 2]);

	assert.ok(press("end", "ArrowUp"));
	const end = editor.data.lines[0].lastCharEnd;
	assert.ok(press("end", "ArrowDown"));
	assert.equal(+(end - editor.data.lines[0].lastCharEnd).toFixed(3), 0.01);

	// Unrelated keys and modified arrows still reach the editor's shortcuts.
	const before = structuredClone(editor.data);
	assert.equal(press("start-1", "z"), false);
	assert.equal(press("start-1", "ArrowRight", { ctrlKey: true }), false);
	assert.deepEqual(editor.data, before);
});

test("a syllable pushed against its neighbour stays a separate syllable", () => {
	for (const [key, name, clientX] of [["start-1", "PageDown", -5000], ["start-1", "PageUp", 5000]]) {
		const dragged = createEditor(makeLines());
		const drag = startDrag(handleByKey(dragged.render(), key));
		drag.pointermove({ buttons: 1, clientX, shiftKey: false });
		drag.pointerup({});
		assert.ok(handleByKey(dragged.render(), "start-2"), "every syllable keeps its handle after a drag");

		const typed = createEditor(makeLines());
		for (let count = 0; count < 12; count++) pressKey(handleByKey(typed.render(), key), name);
		assert.ok(handleByKey(typed.render(), "start-2"), "every syllable keeps its handle after key presses");
	}
});

test("a pointer drag gives focus back so arrow keys keep changing lines", () => {
	const editor = createEditor(makeLines());
	let blurred = 0;
	const drag = startDrag(handleByKey(editor.render(), "start-1"), { blur: () => { blurred++; } });
	drag.pointerup({});
	assert.equal(blurred, 1);
});

// Four syllables in the first line, so a selection can leave some of them out.
const makeLongLine = (extra = {}) => [{ start: 0, end: 3, chars: [1, 1.5, 2, 2.5], ...extra }];
const createLongEditor = (extra) => createEditor(makeLongLine(extra), null, ["abcd", "ef"]);
const times = editor => editor.data.lines[0].chars;
const click = (node, modifiers = {}) => node.props.onClick({
	detail: 1, clientX: 0, ...modifiers, stopPropagation() {}, target: { closest: () => null },
	currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 1000 }) },
});
const pick = (editor, index, modifiers) => click(editor.render().syllables[index], modifiers);
const selected = editor => editor.render().syllables.flatMap((node, index) => node.props["aria-pressed"] ? [index] : []);
const focused = editor => editor.page.activeElement?.key ?? null;
const secondsPerPixel = ({ view }) => (view.windowEnd - view.windowStart) / 1000;

test("Ctrl or Cmd click picks syllables one by one, and Shift click picks everything in between", () => {
	const editor = createLongEditor();
	pick(editor, 0, { ctrlKey: true });
	pick(editor, 2, { metaKey: true });
	assert.deepEqual(selected(editor), [0, 2]);
	pick(editor, 0, { ctrlKey: true });
	assert.deepEqual(selected(editor), [2]);

	const range = createLongEditor();
	pick(range, 3, { shiftKey: true });
	pick(range, 1, { shiftKey: true });
	assert.deepEqual(selected(range), [1, 2, 3]);
	pick(range, 2, { shiftKey: true });
	assert.deepEqual(selected(range), [2, 3], "a second Shift click measures from the same syllable");
	assert.deepEqual([editor.seeks, range.seeks], [[], []], "picking does not move playback");
});

test("a click on the start handle of a narrow syllable picks it too", () => {
	const editor = createLongEditor();
	click(handleByKey(editor.render(), "start-1"), { ctrlKey: true });
	assert.deepEqual(selected(editor), [1]);
	click(handleByKey(editor.render(), "start-2"));
	assert.deepEqual(selected(editor), [1]);
});

test("a plain click outside the selection clears it, and one inside keeps it", () => {
	const editor = createLongEditor();
	pick(editor, 0, { ctrlKey: true });
	pick(editor, 1, { ctrlKey: true });
	pick(editor, 1);
	assert.deepEqual(selected(editor), [0, 1]);
	pick(editor, 3);
	assert.deepEqual(selected(editor), []);
	pick(editor, 0, { ctrlKey: true });
	click(editor.render().background);
	assert.deepEqual(selected(editor), []);
	assert.equal(editor.seeks.length, 3, "every plain click still seeks");
});

// Six syllables of half a second, with a held end.
const createSixEditor = () => createEditor([{ start: 0, end: 5, chars: [1, 1.5, 2, 2.5, 3, 3.5], lastCharEnd: 4 }], null, ["abcdef", "gh"]);
const lengths = editor => [...times(editor).slice(1), editor.data.lines[0].lastCharEnd].map((end, index) => +(end - times(editor)[index]).toFixed(3));

test("dragging a picked syllable keeps the length of all picked ones, and the syllables beside them make up for it", () => {
	for (const grab of ["body", "handle"]) {
		const editor = createSixEditor();
		pick(editor, 1, { ctrlKey: true });
		pick(editor, 2, { ctrlKey: true });
		const rendered = editor.render();
		const drag = startDrag(grab === "body" ? rendered.syllables[2] : handleByKey(rendered, "start-1"));
		drag.pointermove({ buttons: 1, clientX: 510, shiftKey: false });
		drag.pointermove({ buttons: 1, clientX: 550, shiftKey: false });
		drag.pointerup({});
		const moved = 50 * secondsPerPixel(rendered);
		assert.deepEqual(lengths(editor), [+(0.5 + moved).toFixed(3), 0.5, 0.5, +(0.5 - moved).toFixed(3), 0.5, 0.5], grab);
		assert.deepEqual([times(editor)[0], times(editor)[4]], [1, 3], "the rest of the line stays");
		assert.deepEqual(selected(editor), [1, 2], "the selection can be moved again");
	}
});

test("syllables picked apart from each other all keep their length", () => {
	const editor = createSixEditor();
	pick(editor, 0, { ctrlKey: true });
	pick(editor, 3, { ctrlKey: true });
	pressKey(handleByKey(editor.render(), "start-3"), "PageUp");
	assert.deepEqual(times(editor), [1.1, 1.6, 2, 2.6, 3.1, 3.5]);
	assert.deepEqual(lengths(editor), [0.5, 0.4, 0.6, 0.5, 0.4, 0.5]);
});

test("every selection keeps its lengths for every key, also in the saved format", () => {
	const keys = [
		["ArrowRight", false, 0.01], ["ArrowLeft", false, -0.01], ["ArrowRight", true, 0.001], ["ArrowLeft", true, -0.001], ["PageUp", false, 0.1], ["PageDown", false, -0.1],
	];
	const starts = [1, 1.5, 2, 2.5, 3, 3.5];
	for (let mask = 1; mask < 1 << starts.length; mask++) {
		const isPicked = index => Boolean(mask >> index & 1);
		for (const [key, shiftKey, delta] of keys) {
			const editor = createSixEditor();
			starts.forEach((_, index) => { if (isPicked(index)) pick(editor, index, { ctrlKey: true }); });
			assert.ok(pressKey(handleByKey(editor.render(), focused(editor)), key, { shiftKey }));
			const shift = (time, moves) => +(time + (moves ? delta : 0)).toFixed(3);
			const expected = [starts.map((time, index) => shift(time, isPicked(index) || isPicked(index - 1))), shift(4, isPicked(5))];
			for (const { lines: [line] } of [editor.data, syncDataCodec.decode(syncDataCodec.encode({ version: 5, lines: editor.data.lines }))]) {
				assert.deepEqual([line.chars, line.lastCharEnd], expected, `${mask} ${key} ${shiftKey}`);
			}
		}
	}
});

test("a move stops when a syllable beside the selection has no room left", () => {
	for (const [clientX, expected] of [[5000, [1, 1.997, 2.497, 2.5]], [-5000, [1, 1.003, 1.503, 2.5]]]) {
		const editor = createLongEditor();
		pick(editor, 1, { ctrlKey: true });
		const drag = startDrag(handleByKey(editor.render(), "start-1"));
		drag.pointermove({ buttons: 1, clientX, shiftKey: false });
		drag.pointerup({});
		assert.deepEqual(times(editor), expected);
	}
});

test("a last syllable that only makes room keeps its held end", () => {
	const editor = createSixEditor();
	pick(editor, 4, { ctrlKey: true });
	pressKey(handleByKey(editor.render(), "start-4"), "PageUp");
	assert.deepEqual(lengths(editor), [0.5, 0.5, 0.5, 0.6, 0.5, 0.4]);
	assert.equal(editor.data.lines[0].lastCharEnd, 4);
});

test("a handle outside the selection moves only its own syllable", () => {
	const editor = createLongEditor();
	pick(editor, 0, { ctrlKey: true });
	pick(editor, 1, { ctrlKey: true });
	assert.deepEqual(selected(editor), [0, 1]);
	pressKey(handleByKey(editor.render(), "start-3"), "ArrowRight");
	assert.deepEqual(times(editor), [1, 1.5, 2, 2.51]);
});

test("a move that goes as far as the held end does not push it", () => {
	for (const [key, picks] of [["start-2", [2]], ["start-3", []]]) {
		const moved = [];
		for (let step = 0; step < 50; step++) {
			const end = +(2.9 + step / 1000).toFixed(3);
			const editor = createLongEditor({ lastCharEnd: end });
			for (const index of picks) pick(editor, index, { ctrlKey: true });
			const drag = startDrag(handleByKey(editor.render(), key));
			drag.pointermove({ buttons: 1, clientX: 5000, shiftKey: false });
			drag.pointerup({});
			if (editor.data.lines[0].lastCharEnd !== end) moved.push(end);
			assert.ok(times(editor).at(-1) < end);
		}
		assert.deepEqual(moved, [], key);
	}
});

test("a picked last syllable takes its held end along", () => {
	const editor = createLongEditor({ lastCharEnd: 3 });
	pick(editor, 0, { shiftKey: true });
	pick(editor, 3, { shiftKey: true });
	pressKey(handleByKey(editor.render(), "start-0"), "ArrowRight");
	assert.deepEqual([times(editor), editor.data.lines[0].lastCharEnd], [[1.01, 1.51, 2.01, 2.51], 3.01]);
});

test("a press on a picked syllable that hardly moves is still a click", () => {
	const editor = createLongEditor();
	pick(editor, 1, { ctrlKey: true });
	const drag = startDrag(editor.render().syllables[1]);
	drag.pointermove({ buttons: 1, clientX: 502, shiftKey: false });
	drag.pointerup({});
	pick(editor, 1);
	assert.deepEqual(times(editor), [1, 1.5, 2, 2.5]);
	assert.equal(editor.seeks.length, 1);

	const moved = startDrag(editor.render().syllables[1]);
	moved.pointermove({ buttons: 1, clientX: 520, shiftKey: false });
	moved.pointermove({ buttons: 1, clientX: 540, shiftKey: false });
	moved.pointerup({});
	pick(editor, 1);
	assert.equal(editor.seeks.length, 1, "the click that ends a drag does not seek");
});

test("a drag counts from where the press began, and back there it changes nothing", () => {
	for (const [grab, modifiers, ratio] of [["body", {}, 1], ["body", { shiftKey: true }, 1 / 4], ["start-3", { shiftKey: true }, 1 / 4]]) {
		const editor = createEditor([{ start: 0, end: 3, chars: [1, 1.5, 2, 2.5], lastCharEnd: 4 }], null, ["abcd", "ef"]);
		if (grab === "body") pick(editor, 3, { ctrlKey: true });
		const press = () => {
			const rendered = editor.render();
			return [rendered, startDrag(grab === "body" ? rendered.syllables[3] : handleByKey(rendered, grab), {}, modifiers)];
		};
		const [, returned] = press();
		for (const clientX of [508, 500]) returned.pointermove({ buttons: 1, shiftKey: false, ...modifiers, clientX });
		returned.pointerup({});
		if (grab === "body") pick(editor, 3);
		assert.deepEqual([times(editor), editor.seeks], [[1, 1.5, 2, 2.5], []]);

		// A quick drag can arrive as a single event.
		const [rendered, drag] = press();
		drag.pointermove({ buttons: 1, shiftKey: false, ...modifiers, clientX: 600 });
		drag.pointerup({});
		assert.equal(times(editor)[3], +(2.5 + 100 * ratio * secondsPerPixel(rendered)).toFixed(3), grab);
	}
});

test("a drag is dropped when an undo replaces the line under it", () => {
	const undone = { start: 0, end: 5, chars: [1, 1.997, 2, 2.5, 3, 3.5], lastCharEnd: 4 };
	for (const [key, picks] of [["start-0", [0, 3]], ["start-3", []], ["end", []]]) {
		// The release can also come before the undone line is on screen.
		for (const isShown of [true, false]) {
			const editor = createSixEditor();
			for (const index of picks) pick(editor, index, { ctrlKey: true });
			const drag = startDrag(handleByKey(editor.render(), key));
			drag.pointermove({ buttons: 1, clientX: 525, shiftKey: false });
			editor.data = { lines: [undone] };
			if (isShown) {
				const shown = editor.render().handles.map(handle => handle.props["aria-valuenow"]);
				assert.deepEqual(shown, [1000, 1997, 2000, 2500, 3000, 3500, 4000], "the undone line is shown as it is");
				drag.pointermove({ buttons: 1, clientX: 530, shiftKey: false });
			}
			drag.pointerup({});
			assert.deepEqual(editor.data.lines, [undone], `${key} ${isShown}`);
		}
	}
});

test("redoing an edit while still holding the pointer cannot revive a drag", () => {
	for (const key of ["start-0", "end"]) {
		const editor = createSixEditor();
		const before = editor.data;
		const history = createSyncCreatorEditHistory();
		const previous = structuredClone(before);
		previous.lines[0].chars[0] = 0.9;
		previous.lines[0].lastCharEnd = 4.5;
		history.track("draft", [previous], [0, ""]);
		history.track("draft", [before], [0, ""]);
		pick(editor, 0, { ctrlKey: true });
		const drag = startDrag(handleByKey(editor.render(), key));
		drag.pointermove({ buttons: 1, clientX: 525, shiftKey: false });
		for (const direction of [-1, 1]) {
			assert.ok(history.step(direction, ({ work }) => {
				editor.data = work[0];
				editor.render();
			}));
		}
		drag.pointermove({ buttons: 1, clientX: 535, shiftKey: false });
		const shown = handleByKey(editor.render(), key).props["aria-valuenow"];
		drag.pointerup({});
		assert.equal(editor.data, before, key);
		assert.equal(shown, key === "end" ? 4000 : 1000, key);
	}
});

// Ids of vocal parts are positions, and a split that is not recorded yet is not in the sync data.
test("a drag and its selection are dropped when undoing a split leaves the part's id on other characters", () => {
	const chars = [1, 1.5, 2, 2.5, 3, 3.5];
	const split = (...starts) => starts.map((start, index) => {
		const end = (starts[index + 1] ?? chars.length) - 1;
		return { id: "abc"[index], ranges: [{ start, end }], chars: chars.slice(start, end + 1) };
	});
	const editor = createEditor([{ start: 0, end: 5, chars, lastCharEnd: 4 }], split(0, 2, 4), ["abcdef", "gh"]);
	const before = editor.data;
	pick(editor, 0, { ctrlKey: true });
	pick(editor, 1, { ctrlKey: true });
	const drag = startDrag(editor.render().syllables[0]);
	drag.pointermove({ buttons: 1, clientX: 800, shiftKey: false });
	editor.parts = split(0, 4);
	const stamps = () => editor.render().handles.map(handle => handle.props["aria-valuenow"]);
	assert.deepEqual(stamps(), [1000, 1500, 2000, 2500]);
	assert.deepEqual([selected(editor), focused(editor)], [[], null]);
	drag.pointerup({});
	pick(editor, 0);
	assert.deepEqual([editor.data, editor.seeks, focused(editor)], [before, [], null], "the click that ends the drag does nothing either");

	// Redo can also restore the exact same range before the pointer is released.
	pick(editor, 0, { ctrlKey: true });
	const pending = startDrag(editor.render().syllables[0]);
	editor.parts = split(0, 2, 4);
	editor.render();
	editor.parts = split(0, 4);
	editor.render();
	pending.pointermove({ buttons: 1, clientX: 525, shiftKey: false });
	pending.pointerup({});
	pick(editor, 0);
	assert.deepEqual([editor.data, editor.seeks, focused(editor)], [before, [], null]);

	// The first edit writes the split into the line, and the selection stays on the same characters.
	pick(editor, 1, { ctrlKey: true });
	for (const expected of [[1, 1.51, 2.01, 2.5], [1, 1.52, 2.02, 2.5]]) {
		pressKey(handleByKey(editor.render(), "start-1"), "ArrowRight");
		assert.deepEqual([editor.data.lines[0].parallel.parts[0].chars, selected(editor)], [expected, [1]]);
		editor.parts = editor.data.lines[0].parallel.parts;
	}
});

test("a drag goes on when the timeline scrolls or zooms, and stores what it shows", () => {
	const editor = createLongEditor({ lastCharEnd: 3 });
	pick(editor, 1, { ctrlKey: true });
	const drag = startDrag(handleByKey(editor.render({ windowRange: { start: 0, end: 4000 } }), "start-1"));
	drag.pointermove({ buttons: 1, clientX: 525, shiftKey: false });
	for (const windowRange of [{ start: 500, end: 4500 }, { start: 1000, end: 2000 }, { start: 5000, end: 9000 }]) {
		assert.equal(handleByKey(editor.render({ windowRange }), "start-1").props["aria-valuenow"], 1600);
	}
	drag.pointermove({ buttons: 1, clientX: 550, shiftKey: false });
	assert.equal(handleByKey(editor.render(), "start-1").props["aria-valuenow"], 1700);
	drag.pointerup({});
	assert.deepEqual(times(editor), [1, 1.7, 2.2, 2.5]);
});

test("a drag goes on when only another line changes", () => {
	const editor = createEditor(makeLines());
	const drag = startDrag(handleByKey(editor.render(), "start-1"));
	drag.pointermove({ buttons: 1, clientX: 560, shiftKey: false });
	editor.data = { lines: [editor.data.lines[0], { start: 3, end: 5, chars: [3.1, 3.6, 4.1] }] };
	editor.render();
	drag.pointerup({});
	assert.deepEqual(editor.data.lines.map(line => line.chars), [[1, 1.68, 2], [3.1, 3.6, 4.1]]);
});

test("the work for a selection grows with the line, not with its square", () => {
	for (const step of [1, 3]) {
		const countReads = (length) => {
			const text = "a".repeat(length);
			const editor = createEditor([{ start: 0, end: length - 1, chars: Array.from(text, (_, index) => 1 + index / 10) }], null, [text, "b"]);
			for (let index = 0; index < length; index += step) pick(editor, index, { ctrlKey: true });
			let reads = 0;
			editor.watchBlocks = blocks => new Proxy(blocks, { get: (target, name) => (reads += /^\d+$/.test(String(name)), target[name]) });
			assert.equal(selected(editor).length, length / step);
			return reads;
		};
		assert.ok(countReads(120) < countReads(60) * 3, `every ${step}`);
	}
});

test("arrow keys move the selection", () => {
	const editor = createLongEditor();
	pick(editor, 1, { ctrlKey: true });
	pick(editor, 2, { ctrlKey: true });
	const press = (name, modifiers) => pressKey(handleByKey(editor.render(), "start-1"), name, modifiers);
	assert.ok(press("ArrowLeft"));
	assert.ok(press("ArrowLeft", { shiftKey: true }));
	assert.deepEqual(times(editor), [1, 1.489, 1.989, 2.489]);
});

const pressPage = (editor, key) => {
	let claimed = false;
	editor.render();
	editor.page.listeners.keydown?.({ key, preventDefault: () => { claimed = true; }, stopPropagation() {} });
	return claimed;
};
const pointAt = (editor, target, modifiers = {}) => {
	editor.render();
	editor.page.listeners.pointerdown?.({ target: { closest: () => null, ...target }, ...modifiers });
};

test("Escape clears the selection wherever the focus is, and the next one is left to the editor", () => {
	const editor = createLongEditor();
	assert.equal(pressPage(editor, "Escape"), false);
	pick(editor, 1, { ctrlKey: true });
	assert.equal(pressPage(editor, "a"), false);
	assert.equal(pressPage(editor, "Escape"), true);
	assert.deepEqual(selected(editor), []);
	assert.equal(pressPage(editor, "Escape"), false);
});

test("the handle of a picked syllable has the focus only while something is picked", () => {
	const ways = {
		"picked again": editor => pick(editor, 1, { ctrlKey: true }),
		"a press on the timeline": editor => pointAt(editor, { inStrip: true }),
		"a press outside": editor => pointAt(editor, { inStrip: false }),
		Escape: editor => pressPage(editor, "Escape"),
	};
	for (const [name, clear] of Object.entries(ways)) {
		const editor = createLongEditor();
		pick(editor, 1, { ctrlKey: true });
		pick(editor, 2, { ctrlKey: true });
		assert.equal(focused(editor), "start-2");
		pick(editor, 2, { ctrlKey: true });
		assert.equal(focused(editor), "start-1", "what is still picked can be moved with the arrow keys");
		clear(editor);
		assert.deepEqual([selected(editor), focused(editor)], [[], null], name);
	}
});

test("a press anywhere else clears the selection", () => {
	const editor = createLongEditor();
	const picked = { inStrip: true, closest: selector => (selector === "[data-picked]" ? {} : null) };
	pick(editor, 1, { ctrlKey: true });
	pointAt(editor, picked);
	pointAt(editor, { inStrip: true }, { ctrlKey: true });
	assert.deepEqual(selected(editor), [1], "a press on the selection, or one that adds to it, keeps it");
	pointAt(editor, { inStrip: false }, { ctrlKey: true });
	assert.deepEqual(selected(editor), []);
	pick(editor, 1, { ctrlKey: true });
	pointAt(editor, { inStrip: true });
	assert.deepEqual(selected(editor), []);
});

test("a selection belongs to the line it was made on and is off while recording", () => {
	const editor = createEditor(makeLines());
	pick(editor, 1, { ctrlKey: true });
	const pressed = view => view.syllables.filter(node => node.props["aria-pressed"]).length;
	assert.equal(pressed(editor.render()), 1);
	assert.equal(pressed(editor.render({ lineIndex: 1 })), 0);
	assert.equal(pressed(editor.render({ mode: "record" })), 0);
});

const renderLoopBar = (hooks, props) => {
	hooks.begin();
	const bar = SyncCreatorLoopBar({
		react: hooks.react, i18n: null, Bar: "bar", positionStore: null, durationMs: 9000, barStyle: {}, fillStyle: {},
		onSeek() {}, active: true, range: { start: 1000, end: 4000 }, onRangeChange() {}, onRangeMove() {}, ...props,
	});
	bar.props.ref.current = { getBoundingClientRect: () => ({ left: 0, width: 900 }) };
	const [start, end] = collect(bar, node => node.props?.role === "slider");
	return { bar, start, end, body: collect(bar, node => node.props?.title === "Drag to move window, drag edges to resize")[0] };
};

test("loop edges move from the keyboard, except while recording", () => {
	const changes = [];
	const onRangeChange = (...change) => changes.push(change);
	const { start, end } = renderLoopBar(createHooks(), { onRangeChange });
	assert.deepEqual([start.props.tabIndex, end.props.tabIndex], [0, 0]);
	assert.ok(pressKey(start, "ArrowRight"));
	assert.ok(pressKey(end, "ArrowLeft", { shiftKey: true }));
	assert.ok(pressKey(end, "PageUp"));
	assert.deepEqual(changes, [["start", 1100], ["end", 3990], ["end", 5000]]);

	const recording = renderLoopBar(createHooks(), { onRangeChange, keyboardEnabled: false });
	assert.equal(recording.start.props.tabIndex, -1);
	assert.equal(pressKey(recording.start, "ArrowRight"), false);
	assert.equal(changes.length, 3);
});

test("a loop drag writes to the line on screen after playback moves on", () => {
	const hooks = createHooks();
	const written = [];
	const drag = startDrag(renderLoopBar(hooks, { onRangeChange: () => written.push("first line") }).start);
	renderLoopBar(hooks, { onRangeChange: () => written.push("second line") });
	drag.pointermove({ buttons: 1, clientX: 200 });
	assert.deepEqual(written, ["second line"]);
});

test("the first click inside the loop window seeks after an edge drag", () => {
	let seeks = 0;
	const { bar, start, body } = renderLoopBar(createHooks(), { onSeek: () => { seeks++; } });
	const edge = startDrag(start);
	edge.pointermove({ buttons: 1, clientX: 200 });
	edge.pointerup({});
	startDrag(body).pointerup({});
	bar.props.onClick({});
	assert.equal(seeks, 1);
});

test("the seek bar has no loop handles in the way while the loop is off", () => {
	let seeks = 0;
	const { bar, start, body } = renderLoopBar(createHooks(), { enabled: false, active: false, onSeek: () => { seeks++; } });
	assert.deepEqual([start, body], [undefined, undefined]);
	bar.props.onPointerDown({});
	bar.props.onClick({});
	assert.equal(seeks, 1);
});

test("the loop area stays marked while the loop is off, without taking clicks", () => {
	const off = { enabled: false, active: false };
	const findMarker = bar => collect(bar, node => node.props?.style?.left === `${1000 / 9000 * 100}%`)[0];
	const marker = findMarker(renderLoopBar(createHooks(), off).bar);
	assert.ok(marker);
	assert.equal(marker.props.style.width, `${4000 / 9000 * 100 - 1000 / 9000 * 100}%`);
	assert.equal(marker.props.style.pointerEvents, "none");
	assert.deepEqual([marker.props.onPointerDown, marker.props.title, marker.props.children], [undefined, undefined, []]);
	assert.equal(findMarker(renderLoopBar(createHooks(), { ...off, range: null }).bar), undefined);
});

test("the loop shortcut toggles once per press and yields to an existing binding", () => {
	const stored = {};
	const listeners = {};
	let toggles = 0;
	let mode = "idle";
	const dispose = bindSyncCreatorRecordingShortcuts({
		eventTarget: { addEventListener: (type, listener) => { listeners[type] = listener; }, removeEventListener() {} },
		getRecordingContext: () => ({ mode }), isPointerRecording: () => false, getPlayer: () => null,
		settings: createSyncCreatorShortcutSettings({ readStoredSetting: key => stored[key], readVisualSetting: () => null }),
		keyboardDragRef: { current: null }, scheduleInterval() {}, cancelInterval() {}, editLastCharacterEnd() {},
		toggleLoop: () => { toggles++; },
	});
	const press = repeat => listeners.keydown({ key: "l", code: "KeyL", repeat, target: {}, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} });
	press(false);
	press(true);
	press(true);
	assert.equal(toggles, 1);
	mode = "record";
	press(false);
	assert.equal(toggles, 1, "a slip from a recording key leaves the loop alone");
	mode = "idle";
	stored["sync-creator-char-forward-key"] = "l";
	press(false);
	assert.equal(toggles, 1);
	dispose();
});

test("a clicked button in the timing tools does not keep Enter from the recorder", () => {
	const editor = createEditor(makeLines());
	const { panel, insights } = editor.render();
	const health = renderSyncCreatorHealthPanel({
		react: createHooks().react, i18n: null, styles: {}, lyricsText: "abc\ndef", issues: insights.issues, currentLineIndex: 0,
		collapsed: false, setCollapsed() {}, onSelect() {},
	});
	for (const section of [panel, health]) {
		let blurred = 0;
		const target = { closest: selector => (selector === "button" ? { blur: () => { blurred++; } } : null) };
		section.props.onClickCapture({ detail: 0, target });
		assert.equal(blurred, 0, "a button used from the keyboard keeps the focus");
		section.props.onClickCapture({ detail: 1, target });
		assert.equal(blurred, 1);
	}
});

test("a long window shows the syllables of the edited line only", () => {
	const editor = createEditor(makeLines());
	const otherBlocks = end => collect(editor.render({ windowRange: { start: 0, end } }).panel, node => node.props.otherBlocks)[0].props.otherBlocks;
	assert.deepEqual(otherBlocks(8000).map(({ lineIndex, block }) => [lineIndex, block.text]), [[1, "d"], [1, "e"], [1, "f"]]);
	assert.deepEqual(otherBlocks(240000), []);
});

test("a folded timing panel keeps its title and loads no audio analysis", () => {
	const editor = createEditor(makeLines());
	let toggled = 0;
	const render = collapsed => {
		const { insights } = editor.render();
		const panel = renderSyncCreatorTimingPanel({
			react: createHooks().react, i18n: null, styles: {}, lyricsText: "abc\ndef", view: insights.view, model: insights.model, seekTo() {},
			resize: { panelRef: {}, height: 300, handleProps: {}, collapsed, toggleCollapsed: () => { toggled++; } },
		});
		return {
			title: collect(panel, node => node.type === "button" && "aria-expanded" in node.props)[0],
			parts: collect(panel, node => typeof node.type === "function").length, handles: collect(panel, node => node.props.role === "separator").length,
		};
	};
	const open = render(false);
	assert.ok(open.parts > 0);
	assert.deepEqual([open.title.props["aria-expanded"], open.handles], [true, 1]);
	const folded = render(true);
	assert.deepEqual([folded.title.props["aria-expanded"], folded.handles, folded.parts], [false, 0, 0]);
	folded.title.props.onClick();
	assert.equal(toggled, 1);
});

test("moving the penultimate syllable respects the next note's maximum hold", () => {
	const editor = createEditor([{ start: 0, end: 5, chars: [1, 1.5, 2, 2.5, 3, 3.5], lastCharEnd: 63.45 }], null, ["abcdef", "gh"]);
	pick(editor, 4, { ctrlKey: true });
	pressKey(handleByKey(editor.render(), "start-4"), "PageDown");
	assert.deepEqual(times(editor), [1, 1.5, 2, 2.5, 2.95, 3.45]);
	assert.equal(editor.data.lines[0].lastCharEnd, 63.45);
});

// 20.016 + 60 is less than 80.016, and 1.105 + 60 is less than 4.105 + 57.
test("a hold of exactly the maximum length survives saving", () => {
	const editor = createLongEditor({ chars: [17, 18, 19, 20.05], lastCharEnd: 80.016 });
	pick(editor, 1, { ctrlKey: true });
	pick(editor, 2, { ctrlKey: true });
	pressKey(handleByKey(editor.render(), "start-2"), "PageDown");
	assert.deepEqual(times(editor), [17, 17.966, 18.966, 20.016]);
	assert.equal(sanitizeSyncCreatorLastCharEnds(editor.data).lines[0].lastCharEnd, 80.016);

	const held = createLongEditor({ chars: [0.1, 0.4, 0.7, 1.105], lastCharEnd: 4.105 });
	const drag = startDrag(handleByKey(held.render(), "end"));
	drag.pointermove({ buttons: 1, clientX: 100000, shiftKey: false });
	drag.pointerup({});
	assert.equal(sanitizeSyncCreatorLastCharEnds(held.data).lines[0].lastCharEnd, 61.105);
});
