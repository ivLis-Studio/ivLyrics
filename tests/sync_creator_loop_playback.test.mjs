import assert from "node:assert/strict";
import test from "node:test";
import {
	SyncCreatorLoopBar, SyncInsightPlayhead, formatSyncLoopTime, useSyncCreatorTimingInsights,
} from "#ivlyrics/features/sync/syncCreatorTimingInsights.mjs";

// Runs the real hook with working effects and hand-driven timers.
const createHooks = () => {
	const slots = [];
	let cursor = 0;
	let pending = [];
	const changed = (left, right) => !left || !right || left.some((value, index) => !Object.is(value, right[index]));
	const memo = (build, deps) => {
		const slot = slots[cursor] ??= {};
		cursor++;
		if (changed(slot.deps, deps)) Object.assign(slot, { deps, value: build() });
		return slot.value;
	};
	const hooks = { updates: 0 };
	hooks.react = {
		createElement: (type, props, ...children) => ({ type, props: { ...props, children: children.flat(Infinity) } }),
		useRef: value => (slots[cursor] ??= { current: value }, slots[cursor++]),
		useState: value => {
			const slot = slots[cursor] ??= { value };
			cursor++;
			return [slot.value, next => {
				const result = typeof next === "function" ? next(slot.value) : next;
				if (!Object.is(result, slot.value)) hooks.updates++;
				slot.value = result;
			}];
		},
		useMemo: memo,
		useCallback: (callback, deps) => memo(() => callback, deps),
		useEffect: (effect, deps) => {
			const slot = slots[cursor] ??= {};
			cursor++;
			if (changed(slot.deps, deps)) pending.push(() => { slot.cleanup?.(); slot.deps = deps; slot.cleanup = effect(); });
		},
	};
	hooks.render = (run) => {
		cursor = 0;
		pending = [];
		const result = run();
		pending.forEach(apply => apply());
		return result;
	};
	return hooks;
};

const lines = [{ start: 0, end: 2, chars: [10, 10.5, 11], lastCharEnd: 12 }, { start: 3, end: 5, chars: [16, 17, 18], lastCharEnd: 20 }];
const lyricsLines = ["abc", "def"];
const lyricDocument = {
	lyricsLines, lineChars: lyricsLines.map(line => [...line]), lineCharOffsets: [0, 3], lineIndexByStart: new Map([[0, 0], [3, 1]]),
};
const createEditor = (t, { durationMs = 60000 } = {}) => {
	const timers = new Set();
	let clock = 10000;
	t.mock.method(globalThis, "setInterval", callback => { const timer = { callback }; timers.add(timer); return timer; });
	t.mock.method(globalThis, "clearInterval", timer => { timers.delete(timer); });
	t.mock.method(performance, "now", () => clock);
	const hooks = createHooks();
	const seeks = [];
	const editor = { seeks, hooks, position: 0 };
	const player = { getProgress: () => editor.position, isPlaying: () => true, seek: ms => { seeks.push(ms); editor.position = ms; } };
	const getPlayer = () => player;
	const goToLine = () => {};
	const canStartOperation = () => true;
	const syncData = { lines };
	const findMergedOwnerLineIndex = () => -1;
	const playbackTimeline = [];
	editor.render = ({ lineIndex = 0, mode = "preview" } = {}) => hooks.render(() => useSyncCreatorTimingInsights({
		react: hooks.react, i18n: null, syncData, lyricDocument, findMergedOwnerLineIndex, currentLineIndex: lineIndex,
		activeParallelPartId: "", playbackTimeline, mode, getPlayer, trackUri: "spotify:track:test", durationMs,
		goToLine, canStartOperation, editing: null, pronunciation: null,
	}));
	editor.playAt = (position) => {
		editor.position = position;
		clock += 1000;
		[...timers].forEach(timer => timer.callback());
	};
	return editor;
};

test("turning the loop on after a preview loops the line, not the window playback scrolled to", (t) => {
	const editor = createEditor(t);
	const lineLoop = editor.render({ lineIndex: 1 }).loop.range;
	assert.ok(lineLoop.start < 16000 && lineLoop.end >= 20000);
	editor.playAt(30000);
	assert.notDeepEqual(editor.render({ lineIndex: 1 }).loop.range, lineLoop, "the preview window follows playback");
	editor.render({ lineIndex: 1, mode: "idle" }).loop.toggleLoop();
	const { loop } = editor.render({ lineIndex: 1, mode: "idle" });
	assert.deepEqual(loop.range, lineLoop);
	assert.deepEqual(editor.seeks, [lineLoop.start]);
});

test("a window the user set is still what the loop plays", (t) => {
	const editor = createEditor(t);
	editor.render({ lineIndex: 1, mode: "idle" }).loop.setLoopRange(17000, 18500);
	editor.render({ lineIndex: 1, mode: "idle" }).loop.toggleLoop();
	assert.deepEqual(editor.render({ lineIndex: 1, mode: "idle" }).loop.range, { start: 17000, end: 18500 });
});

test("a loop that reaches the end of the song restarts before the editor rewinds the song", (t) => {
	const editor = createEditor(t, { durationMs: 20100 });
	editor.position = 16000;
	editor.render({ lineIndex: 1, mode: "idle" }).loop.toggleLoop();
	const { range } = editor.render({ lineIndex: 1, mode: "idle" }).loop;
	assert.equal(range.end, 20100);
	// The track keeper seeks to 0:00 during the last 250 ms.
	editor.playAt(20100 - 300);
	assert.deepEqual(editor.seeks, [range.start]);
});

test("a window resting at the end of the song does not redraw the editor again and again", (t) => {
	const editor = createEditor(t, { durationMs: 20100 });
	editor.render({ lineIndex: 1 });
	editor.playAt(20050);
	editor.render({ lineIndex: 1 });
	const { updates } = editor.hooks;
	editor.playAt(20060);
	editor.playAt(20070);
	assert.equal(editor.hooks.updates, updates);
});

test("loop times round up to the next minute", () => {
	assert.deepEqual([0, 59940, 59960, 61000, 119999].map(formatSyncLoopTime), ["0:00.0", "0:59.9", "1:00.0", "1:01.0", "2:00.0"]);
});

test("only the main button drags a loop edge", () => {
	const hooks = createHooks();
	const changes = [];
	const bar = hooks.render(() => SyncCreatorLoopBar({
		react: hooks.react, i18n: null, Bar: "bar", positionStore: null, durationMs: 9000, barStyle: {}, fillStyle: {}, onSeek() {},
		active: true, range: { start: 1000, end: 4000 }, onRangeChange: (...change) => changes.push(change),
	}));
	bar.props.ref.current = { getBoundingClientRect: () => ({ left: 0, width: 900 }) };
	const find = node => node?.props?.role === "slider" ? [node] : (node?.props?.children || []).flatMap(find);
	const [edge] = find(bar);
	for (const button of [2, 0]) {
		const listeners = {};
		edge.props.onPointerDown({
			button, clientX: 100, pointerId: 1, preventDefault() {}, stopPropagation() {},
			currentTarget: { setPointerCapture() {}, addEventListener: (type, listener) => { listeners[type] = listener; }, removeEventListener() {} },
		});
		listeners.pointermove?.({ buttons: button === 2 ? 2 : 1, clientX: 200 });
	}
	assert.deepEqual(changes, [["start", 2000]]);
});

test("the playhead runs on its own while the song plays and is corrected by the checks", (t) => {
	let check = null;
	let clock = 50000;
	t.mock.method(globalThis, "setInterval", callback => { check = callback; });
	t.mock.method(globalThis, "clearInterval", () => {});
	t.mock.method(performance, "now", () => clock);
	const player = { position: 12000, playing: true, getProgress: () => player.position, isPlaying: () => player.playing };
	const getPlayer = () => player;
	// Like a browser: a start time makes the animation run, and pausing takes it away.
	const starts = [];
	let animation = null;
	const node = { style: {}, animate: (keyframes, { duration }) => {
		let start = null;
		animation = {
			duration, currentTime: 0, isCanceled: false, cancel: () => { animation.isCanceled = true; }, pause: () => { start = null; },
			get startTime() { return start; }, set startTime(value) { start = value; starts.push(value); },
			get playState() { return start === null ? "paused" : clock - start >= duration ? "finished" : "running"; },
		};
		return animation;
	} };
	const hooks = createHooks();
	const render = (windowStart, windowEnd) => hooks.render(() => {
		const element = SyncInsightPlayhead({ react: hooks.react, getPlayer, windowStart, windowEnd });
		element.props.ref.current = node;
	});
	const advance = (ms, seekTo = null) => {
		clock += ms;
		player.position = seekTo ?? player.position + ms;
		check();
	};

	render(10, 20);
	assert.deepEqual([animation.duration, node.style.visibility, starts], [10000, "visible", [48000]]);
	advance(100);
	advance(350);
	assert.equal(starts.length, 1, "nothing to correct, however late the check runs");
	advance(100, 17000);
	assert.equal(clock - animation.startTime, 7000, "a seek");
	player.playing = false;
	advance(100, 17010);
	assert.deepEqual([animation.playState, animation.currentTime], ["paused", 7010]);
	player.playing = true;
	advance(100);
	assert.equal(clock - animation.startTime, 7110);
	advance(2890);
	assert.equal(node.style.visibility, "hidden", "past the end of the window");
	const previous = animation;
	render(30, 40);
	assert.deepEqual([previous.isCanceled, node.style.visibility, animation.playState], [true, "hidden", "paused"]);
});
