import assert from "node:assert/strict";
import test from "node:test";
import {
	SyncCreatorLoopBar, SyncInsightPlayhead, formatSyncLoopTime, useSyncCreatorTimingInsights,
} from "#ivlyrics/features/sync/syncCreatorTimingInsights.mjs";
import { readSyncCreatorSource } from "./fixtures/legacy-page-source.mjs";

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

// Runs the editor's own wiring of the seek bar, loop controls and timeline on the hook's result.
const renderEditorTools = (() => {
	const source = readSyncCreatorSource();
	// The properties from `start` to the end of the call that holds them.
	const section = (start, following) => {
		const from = source.indexOf(start);
		const to = source.lastIndexOf("})", source.indexOf(following, from));
		assert.ok(from >= 0 && to > from, start);
		return source.slice(from, to);
	};
	const wiring = `({
		${section("renderProgressBar: () =>", "renderSyncCreatorLrclibCandidates({")}
		${section("windowRange:", "showRightRail &&")}
	})`;
	const given = {
		SyncCreatorLoopBar, formatSyncLoopTime, s: {}, lyricsText: "abc", trackDurationMs: 60000,
		syncInsightText: (i18n, key, fallback) => fallback,
	};
	const build = new Function("scope", `with (scope) return ${wiring};`);
	const collect = (node, matches) => [
		...(matches(node) ? [node] : []), ...(node?.props?.children || []).flatMap(child => collect(child, matches)),
	];
	return (timingInsights) => {
		const { react } = createHooks();
		// Values that do not affect the ranges read as undefined.
		const view = build(new Proxy({ ...given, react, timingInsights }, { has: (target, key) => key in target || !(key in globalThis) }));
		const bar = view.renderProgressBar();
		const output = bar.type(bar.props);
		const [area] = collect(output, node => String(node?.props?.style?.left).endsWith("%"));
		const [start, width] = [area.props.style.left, area.props.style.width].map(value => parseFloat(value) * 60000 / 100);
		return {
			area: { start: Math.round(start), end: Math.round(start + width) },
			times: collect(view.loopControls, node => node?.type === "span")[0].props.children.join(""),
			window: view.windowRange,
			toggle: collect(view.loopControls, node => node?.props?.["aria-pressed"] !== undefined)[0].props.onClick,
			edges: collect(output, node => node?.props?.role === "slider"),
			reset: collect(view.loopControls, node => node?.type === "button" && node.props.children.includes("Reset to line"))[0]?.props.onClick,
		};
	};
})();
const firstLine = { area: { start: 9000, end: 12400 }, times: "0:09.0 – 0:12.4" };
const secondLine = { area: { start: 15000, end: 20400 }, times: "0:15.0 – 0:20.4" };

test("the timeline follows a preview while the loop area and its times stay on the current line", (t) => {
	const editor = createEditor(t);
	const check = (options, line) => {
		editor.render(options);
		const { area, times, window } = renderEditorTools(editor.render(options));
		assert.deepEqual({ area, times }, line);
		return window;
	};
	assert.deepEqual(check({ lineIndex: 0 }, firstLine), firstLine.area);
	editor.playAt(100);
	assert.equal(check({ lineIndex: 0 }, firstLine).start, 0, "during the intro");
	// The timeline keeps its zoom when it follows the next, longer line.
	editor.playAt(16000);
	const next = check({ lineIndex: 1 }, secondLine);
	assert.equal(next.end - next.start, 3400);
	editor.playAt(30000);
	const after = check({ lineIndex: 1 }, secondLine);
	assert.ok(after.start <= 30000 && after.end > 30000);
	assert.deepEqual(check({ lineIndex: 1, mode: "idle" }, secondLine), after, "stopping leaves the timeline where it is");
});

test("turning the loop on after a preview loops the line, not the window playback scrolled to", (t) => {
	const editor = createEditor(t);
	editor.render({ lineIndex: 1 });
	editor.playAt(30000);
	editor.render({ lineIndex: 1, mode: "idle" }).loop.toggleLoop();
	const looping = editor.render({ lineIndex: 1, mode: "idle" });
	const { area, times, window } = renderEditorTools(looping);
	assert.deepEqual({ area, times }, secondLine);
	assert.deepEqual([looping.loop.range, window], [secondLine.area, secondLine.area]);
	assert.deepEqual(editor.seeks, [15000]);
});

test("a pending preview scroll cannot replace the marked range when the loop button is clicked", (t) => {
	const editor = createEditor(t);
	const render = () => renderEditorTools(editor.render({ lineIndex: 1 }));
	const shown = render();
	assert.equal(shown.edges.length, 0);
	// The timer has queued a new window, but the click reaches the button before the next render.
	editor.playAt(30000);
	shown.toggle();
	const enabled = render();
	assert.deepEqual([enabled.area, enabled.times, enabled.window], [shown.area, shown.times, shown.area]);
	assert.deepEqual(editor.seeks, [15000]);
	enabled.edges[0].props.onKeyDown({ key: "ArrowRight", preventDefault() {}, stopPropagation() {} });
	const adjusted = render();
	assert.deepEqual(adjusted.area, { start: 15100, end: 20400 });
	assert.equal(adjusted.times, "0:15.1 – 0:20.4");
	editor.playAt(20400);
	assert.deepEqual(editor.seeks, [15000, 15100]);
});

test("a preview tick on either side of the click preserves a user-selected loop", (t) => {
	for (const tickFirst of [true, false]) {
		const editor = createEditor(t);
		const render = () => editor.render({ lineIndex: 1 });
		render().loop.setLoopRange(17000, 18500);
		const chosen = renderEditorTools(render());
		if (tickFirst) editor.playAt(18500);
		chosen.toggle();
		if (!tickFirst) editor.playAt(18500);
		const enabled = renderEditorTools(render());
		assert.deepEqual([enabled.area, enabled.times], [chosen.area, chosen.times]);
		assert.deepEqual(editor.seeks, [17000]);
	}
});

test("turning the loop off stops a final tick from seeking before the timer is removed", (t) => {
	const editor = createEditor(t);
	editor.position = 20000;
	const render = () => renderEditorTools(editor.render({ lineIndex: 1 }));
	render().toggle();
	render().toggle();
	editor.playAt(20400);
	assert.deepEqual(editor.seeks, []);
	const off = render();
	assert.equal(off.edges.length, 0);
	assert.deepEqual(off.area, secondLine.area);
});

test("a window the user set after a preview is still what the loop plays", (t) => {
	const editor = createEditor(t);
	editor.render({ lineIndex: 1 });
	editor.playAt(30000);
	editor.render({ lineIndex: 1, mode: "idle" }).loop.setLoopRange(17000, 18500);
	const range = { start: 17000, end: 18500 };
	const chosen = editor.render({ lineIndex: 1, mode: "idle" });
	assert.deepEqual(renderEditorTools(chosen).area, range);
	chosen.loop.toggleLoop();
	assert.deepEqual(editor.render({ lineIndex: 1, mode: "idle" }).loop.range, range);
	assert.deepEqual(editor.seeks, [17000]);
});

test("the timeline can be put back on the line after playback moved it, also when the user zoomed it first", (t) => {
	for (const zoom of [false, true]) {
		const editor = createEditor(t);
		editor.render({ lineIndex: 1 });
		if (zoom) editor.render({ lineIndex: 1 }).loop.setLoopRange(16000, 16800);
		editor.playAt(30000);
		const moved = renderEditorTools(editor.render({ lineIndex: 1, mode: "idle" }));
		assert.equal(moved.window.end - moved.window.start, zoom ? 800 : 5400);
		moved.reset();
		const { window, reset } = renderEditorTools(editor.render({ lineIndex: 1, mode: "idle" }));
		assert.deepEqual([window, reset], [secondLine.area, undefined]);
	}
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
