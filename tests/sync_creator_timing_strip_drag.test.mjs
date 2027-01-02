import assert from "node:assert/strict";
import test from "node:test";
import {
	SyncCreatorLoopBar, renderSyncCreatorHealthPanel, renderSyncCreatorTimingPanel, useSyncCreatorTimingInsights,
} from "#ivlyrics/features/sync/syncCreatorTimingInsights.mjs";
import { bindSyncCreatorRecordingShortcuts } from "#ivlyrics/features/sync/syncCreatorRecordingShortcuts.mjs";
import { createSyncCreatorShortcutSettings } from "#ivlyrics/features/sync/syncCreatorShortcutSettings.mjs";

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
	const editor = { data: { lines }, seeks: [] };
	editor.render = ({ lineIndex = 0, mode = "preview", windowRange = null } = {}) => {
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
			react: hooks.react, i18n: null, styles: {}, lyricsText: "abc\ndef", view: insights.view, edit: insights.edit, seekTo: ms => editor.seeks.push(ms),
			model: insights.model, windowRange,
		});
		const strip = collect(panel, node => typeof node.type === "function" && node.props.blocks)[0];
		stripHooks.begin();
		const output = strip.type(strip.props);
		output.props.ref.current = { getBoundingClientRect: () => ({ left: 0, width: 1000 }) };
		return { panel, insights, view: insights.view, handles: collect(output, node => node.props?.role === "slider") };
	};
	return editor;
};

const startDrag = (handle, element = {}) => {
	const listeners = {};
	handle.props.onPointerDown({
		preventDefault() {}, stopPropagation() {}, clientX: 500, pointerId: 1,
		button: 0,
		currentTarget: { setPointerCapture() {}, addEventListener: (type, listener) => { listeners[type] = listener; }, removeEventListener() {}, ...element },
	});
	return listeners;
};
// The page around a dragged element, which the editor's Escape handler also listens to.
const createPage = () => {
	const listeners = {};
	return { listeners, addEventListener: (type, listener) => { listeners[type] = listener; } };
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
