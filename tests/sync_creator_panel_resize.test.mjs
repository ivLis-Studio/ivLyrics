import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	getSyncCreatorRailLayout, measureSyncCreatorPanelMinWidth, useSyncCreatorRailResize, useSyncCreatorTimingPanelResize,
} from "#ivlyrics/features/sync/syncCreatorPanelResize.mjs";

const SOURCE_KEY = "ivLyrics:syncCreator:source-rail-width";
const INSPECTOR_KEY = "ivLyrics:syncCreator:inspector-rail-width";
const TIMING_KEY = "ivLyrics:syncCreator:timing-panel-height";
const COLLAPSED_KEY = "ivLyrics:syncCreator:timing-panel-collapsed";

const mount = (hook, props, stored = {}) => {
	const storage = new Map(Object.entries(stored));
	const slots = [];
	let cursor = 0;
	const react = {
		useRef: value => (slots[cursor] ??= { current: value }, slots[cursor++]),
		useState: value => {
			const slot = slots[cursor] ??= { value: typeof value === "function" ? value() : value };
			cursor++;
			return [slot.value, next => { slot.value = typeof next === "function" ? next(slot.value) : next; }];
		},
		useEffect: () => {},
	};
	const getStorage = () => ({
		getItem: key => storage.get(key) ?? null,
		setItem: (key, value) => storage.set(key, value),
		removeItem: key => storage.delete(key),
	});
	return {
		storage,
		render: () => { cursor = 0; return hook({ react, getStorage, getResizeObserver: () => undefined, ...props }); },
	};
};
const pointer = (x, y = 0) => ({
	button: 0, pointerId: 1, clientX: x, clientY: y, preventDefault() {},
	currentTarget: { setPointerCapture() {}, blur() {} },
});
const key = name => ({ key: name, preventDefault() {}, stopPropagation() {} });

test("a narrow window shrinks the inspector before the source panel and keeps the editor usable", () => {
	assert.deepEqual(getSyncCreatorRailLayout(260, 340, 1600, true), { source: 260, inspector: 340, sourceMax: 460, inspectorMax: 500 });
	const narrow = getSyncCreatorRailLayout(300, 400, 978, true);
	assert.deepEqual([narrow.source, narrow.inspector], [300, 300]);
	const tiny = getSyncCreatorRailLayout(460, 500, 700, true);
	assert.deepEqual([tiny.source, tiny.inspector], [190, 250]);
	assert.equal(getSyncCreatorRailLayout(300, 400, 1600, false).inspector, 0);
});

test("a panel is never narrower than its contents, even when a smaller size was saved", () => {
	const mins = { source: 244, inspector: 280, center: 400 };
	const saved = getSyncCreatorRailLayout(190, 250, 1600, true, mins);
	assert.deepEqual([saved.source, saved.inspector], [244, 280]);
	const narrow = getSyncCreatorRailLayout(460, 500, 900, true, mins);
	assert.deepEqual([narrow.source, narrow.inspector], [244, 280]);

	const element = (scrollWidth, clientWidth) => ({ scrollWidth, clientWidth, style: { width: "" }, children: [] });
	const limits = { min: 190, max: 460 };
	const panel = element(181, 181);
	assert.equal(measureSyncCreatorPanelMinWidth(panel, limits), 190);
	// The inspector's scrolling part clips its own contents, so the panel itself reports no overflow.
	panel.children = [element(221, 181)];
	assert.equal(measureSyncCreatorPanelMinWidth(panel, limits), 244);
	assert.equal(panel.style.width, "");
	panel.children = [element(2000, 181)];
	assert.equal(measureSyncCreatorPanelMinWidth(panel, limits), 460);
});

test("side panels resize in opposite directions, stop at their limits and are remembered", () => {
	const rails = mount(useSyncCreatorRailResize, { showInspector: true });
	const drag = (side, distance) => {
		rails.render().getHandleProps(side).onPointerDown(pointer(500));
		rails.render().getHandleProps(side).onPointerMove(pointer(500 + distance));
		rails.render().getHandleProps(side).onPointerUp(pointer(500 + distance));
	};
	drag("source", 40);
	drag("inspector", 40);
	assert.equal(rails.render().gridTemplateColumns, "300px 9px minmax(0, 1fr) 9px 300px");
	assert.deepEqual([rails.storage.get(SOURCE_KEY), rails.storage.get(INSPECTOR_KEY)], ["300", "300"]);
	drag("source", -999);
	assert.equal(rails.storage.get(SOURCE_KEY), "190");
	const reopened = mount(useSyncCreatorRailResize, { showInspector: false }, Object.fromEntries(rails.storage));
	assert.equal(reopened.render().gridTemplateColumns, "190px 9px minmax(0, 1fr)");
	reopened.render().getHandleProps("source").onKeyDown(key("ArrowRight"));
	assert.deepEqual([reopened.storage.get(SOURCE_KEY), reopened.storage.get(INSPECTOR_KEY)], ["214", "300"]);
});

const setWindow = (t, size) => {
	for (const [name, value] of Object.entries(size)) globalThis[name] = value;
	t.after(() => { for (const name of Object.keys(size)) delete globalThis[name]; });
};

test("side panels start narrower in a smaller window, and only a chosen width is saved", (t) => {
	const columns = { 1280: [260, 340], 1200: [220, 280], 960: [205, 250] };
	for (const [innerWidth, [source, inspector]] of Object.entries(columns)) {
		setWindow(t, { innerWidth: Number(innerWidth) });
		const rails = mount(useSyncCreatorRailResize, { showInspector: true });
		assert.equal(rails.render().gridTemplateColumns, source + "px 9px minmax(0, 1fr) 9px " + inspector + "px");
		rails.render().getHandleProps("source").onKeyDown(key("ArrowRight"));
		assert.deepEqual([...rails.storage], [[SOURCE_KEY, String(source + 24)]]);
	}
});

test("the timing panel starts folded in a low window and remembers what the user chose", (t) => {
	setWindow(t, { innerHeight: 800 });
	const low = mount(useSyncCreatorTimingPanelResize, {});
	assert.equal(low.render().collapsed, true);
	low.render().toggleCollapsed();
	assert.equal(low.render().collapsed, false);
	assert.equal(mount(useSyncCreatorTimingPanelResize, {}, Object.fromEntries(low.storage)).render().collapsed, false);

	setWindow(t, { innerHeight: 1000 });
	assert.equal(mount(useSyncCreatorTimingPanelResize, {}).render().collapsed, false);
	assert.equal(mount(useSyncCreatorTimingPanelResize, {}, { [COLLAPSED_KEY]: "true" }).render().collapsed, true);
});

test("an interrupted drag restores the previous widths and saves nothing", () => {
	const rails = mount(useSyncCreatorRailResize, { showInspector: true });
	const before = rails.render().gridTemplateColumns;
	rails.render().getHandleProps("source").onPointerDown(pointer(500));
	rails.render().getHandleProps("source").onPointerMove(pointer(560));
	assert.notEqual(rails.render().gridTemplateColumns, before);
	rails.render().getHandleProps("source").onPointerCancel(pointer(560));
	assert.equal(rails.render().gridTemplateColumns, before);
	assert.equal(rails.storage.size, 0);
});

test("the timing panel grows upward, leaves room for the lyrics and resets on double-click", () => {
	const timing = mount(useSyncCreatorTimingPanelResize, {});
	const attach = () => {
		const panel = timing.render();
		const stage = { getBoundingClientRect: () => ({ height: 400 }) };
		panel.panelRef.current = {
			getBoundingClientRect: () => ({ height: timing.render().height ?? 200 }),
			querySelector: () => ({ style: { minHeight: "" }, getBoundingClientRect: () => ({ height: 186 }) }),
			parentElement: { querySelector: () => stage },
		};
		return panel;
	};
	assert.equal(attach().height, null);
	timing.render().handleProps.onPointerDown(pointer(0, 500));
	timing.render().handleProps.onPointerMove(pointer(0, 440));
	assert.equal(timing.render().height, 260);
	timing.render().handleProps.onPointerMove(pointer(0, 0));
	assert.equal(timing.render().height, 440);
	timing.render().handleProps.onPointerUp(pointer(0, 0));
	assert.equal(timing.storage.get(TIMING_KEY), "440");
	timing.render().handleProps.onKeyDown(key("ArrowDown"));
	assert.equal(timing.storage.get(TIMING_KEY), "416");
	timing.render().handleProps.onPointerDown(pointer(0, 0));
	timing.render().handleProps.onPointerMove(pointer(0, 900));
	timing.render().handleProps.onPointerUp(pointer(0, 900));
	assert.equal(timing.storage.get(TIMING_KEY), "196", "stops at the content height");
	timing.render().handleProps.onDoubleClick();
	assert.equal(timing.render().height, null);
	assert.equal(timing.storage.has(TIMING_KEY), false);
});

test("unusable stored sizes fall back to the defaults", () => {
	const rails = mount(useSyncCreatorRailResize, { showInspector: true }, { [SOURCE_KEY]: "oops", [INSPECTOR_KEY]: "9999" });
	assert.equal(rails.render().gridTemplateColumns.startsWith("260px"), true);
	assert.equal(rails.render().getHandleProps("inspector")["aria-valuenow"] <= 500, true);
	assert.equal(mount(useSyncCreatorTimingPanelResize, {}, { [TIMING_KEY]: "12" }).render().height, null);
});

test("the editor column scrolls when a small window cannot hold the lyrics area at its minimum height", () => {
	const css = readFileSync(new URL("../src/styles/sync-creator-workspace.css", import.meta.url), "utf8");
	assert.match(css, /\.sync-creator-editor-column > \.sync-creator-stage \{\s*min-height: 160px !important;/);
	assert.match(css, /\.sync-creator-editor-column \{\s*overflow-y: auto !important;/);
});
