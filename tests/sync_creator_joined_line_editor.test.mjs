import assert from "node:assert/strict";
import test from "node:test";
import codec from "#ivlyrics/features/sync/SyncDataCodec.mjs";
import { createSyncDataCreator } from "#ivlyrics/features/sync/SyncDataCreator.js";
import { createSyncDataRenderer } from "#ivlyrics/lyrics/createSyncDataRenderer.mjs";

// Mounts the whole editor on a published song and clicks its real buttons, so
// these tests also cover how the timing panel is connected to the split editor.

const createNode = () => ({
	isConnected: true, style: { setProperty() {}, removeProperty() {} }, dataset: {}, scrollLeft: 0, clientWidth: 800, scrollWidth: 800,
	classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
	addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false,
	getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 40, right: 800, bottom: 40 }), focus() {}, blur() {}, scrollTo() {},
});
const createRuntime = () => {
	const slots = [];
	let cursor = 0;
	let effects = [];
	const runtime = { dirty: true };
	const changed = (left, right) => !left || !right || left.length !== right.length || left.some((value, index) => !Object.is(value, right[index]));
	const slot = initial => (slots[cursor] ??= initial(), slots[cursor++]);
	const memo = (build, deps) => {
		const entry = slot(() => ({}));
		if (changed(entry.deps, deps)) Object.assign(entry, { value: build(), deps });
		return entry.value;
	};
	const effect = (run, deps) => {
		const entry = slot(() => ({}));
		if (changed(entry.deps, deps)) effects.push(() => { entry.cleanup?.(); entry.deps = deps; entry.cleanup = run(); });
	};
	runtime.react = {
		Fragment: "fragment",
		Component: class {},
		createElement: (type, props, ...children) => ({ type, props: { ...props, children: children.flat(Infinity) } }),
		useState: (initial) => {
			const entry = slot(() => {
				const created = { value: typeof initial === "function" ? initial() : initial };
				created.set = (next) => {
					const value = typeof next === "function" ? next(created.value) : next;
					if (!Object.is(value, created.value)) runtime.dirty = true;
					created.value = value;
				};
				return created;
			});
			return [entry.value, entry.set];
		},
		useRef: value => slot(() => ({ current: value })),
		useMemo: memo,
		useCallback: (callback, deps) => memo(() => callback, deps),
		useEffect: effect,
		useLayoutEffect: effect,
		useSyncExternalStore: (subscribe, read) => { slot(() => ({})); return read(); },
	};
	runtime.render = (component, props) => {
		for (let pass = 0; runtime.dirty; pass++) {
			assert.ok(pass < 50, "the editor settles");
			runtime.dirty = false;
			cursor = 0;
			effects = [];
			runtime.tree = component(props);
			runtime.tree.props.ref.current ??= createNode();
			effects.forEach(run => run());
		}
		return runtime.tree;
	};
	return runtime;
};
const collect = (node, matches, found = []) => {
	if (Array.isArray(node)) node.forEach(child => collect(child, matches, found));
	else if (node && typeof node === "object") {
		if (matches(node)) found.push(node);
		collect(node.props?.children, matches, found);
	}
	return found;
};

const openEditor = async (t, lyricsLines, lines, { compact = false, progress = 0 } = {}) => {
	const storage = { getItem: () => null, setItem() {}, removeItem() {} };
	const document = { ...createNode(), body: createNode(), documentElement: createNode(), visibilityState: "visible", createElement: createNode };
	const IntersectionObserver = class { observe() {} disconnect() {} };
	for (const [name, value] of Object.entries({
		document, localStorage: storage, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, IntersectionObserver,
	})) {
		const previous = Object.getOwnPropertyDescriptor(globalThis, name);
		Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
		t.after(() => (previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]));
	}
	// Nothing here waits for playback or an autosave, and there is no draft database.
	for (const timer of ["setTimeout", "setInterval"]) t.mock.method(globalThis, timer, () => 0);
	t.mock.method(console, "warn", () => {});
	const host = { ...createNode(), localStorage: storage, document, requestAnimationFrame: () => 0, getComputedStyle: () => ({ getPropertyValue: () => "" }) };
	const runtime = createRuntime();
	const syncData = compact ? codec.encode({ version: 5, lines }) : { version: 5, lines };
	const seeks = [];
	let file;
	const uri = "spotify:track:0000000000000000000001";
	const player = {
		data: { item: { uri } }, getProgress: () => progress, getDuration: () => 60000, isPlaying: () => false,
		addEventListener() {}, removeEventListener() {}, play() {}, seek(ms) { seeks.push(ms); },
	};
	const { SyncDataCreator } = createSyncDataCreator({
		react: runtime.react, host, spicetify: { Player: player }, i18n: { t: key => key },
		utils: {
			extractTrackId: value => value.split(":")[2], sanitizeFileName: name => name,
			requestSaveFileTarget: async () => ({}), saveBlobAs: async blob => { file = JSON.parse(await blob.text()); },
		},
		toast: { success() {}, error: assert.fail }, speakerColors: {}, readVisualSettings: () => ({}), readLyricRenderer: () => null,
		services: {
			readSyncCreatorCodec: () => codec, readSyncCreatorSyncService: () => ({ getSyncData: async () => ({ syncData: structuredClone(syncData) }) }),
			getLyricsService: () => null, getLrclibTransport: () => null, getStoragePersistence: () => null, getSyncCreatorFuriganaConverter: () => null,
			getSyncCreatorPronunciationAiManager: () => null, getWordSegmenter: () => null, getSpotifyTrackData: () => null, debugSyncCreatorSource() {},
			getSyncCreatorLyricsAddonManager: () => ({ getLyricsFrom: async () => ({ provider: "test", unsynced: lyricsLines.map(text => ({ text })) }) }),
		},
	});
	const settle = async () => {
		for (let turn = 0; turn < 20; turn++) {
			runtime.render(SyncDataCreator, { trackInfo: { uri, name: "Song", artist: "Artist", duration: 60000 }, onClose() {} });
			await new Promise(resolve => { setImmediate(resolve); });
		}
	};
	const find = matches => collect(runtime.tree, matches);
	const strips = () => find(node => typeof node.type === "function" && Array.isArray(node.props.blocks));
	const button = label => find(node => node.type === "button" && node.props.children[0] === label)[0].props;
	const editor = {
		seeks, button,
		rows: () => strips().map(({ props }) => props.blocks.map(block => `${block.text}@${block.time}`).join(" ")),
		active: () => strips().find(strip => strip.props.editable)?.props,
		loop: () => find(node => "onRangeMove" in node.props)[0].props.range,
		health: () => JSON.stringify(find(node => node.props.className?.includes("sync-creator-health-section"))),
		async act(run) { await run(); await settle(); },
		click: label => editor.act(() => button(label).onClick()),
		async export() {
			file = null;
			await editor.click("syncCreator.export");
			assert.equal(file.version, 6);
			return codec.decode(file);
		},
		clickSplit: point => editor.act(() => find(node => node.props.title === "syncCreator.splitHere")[point - 1]
			.props.onClick({ preventDefault() {}, stopPropagation() {} })),
		selectRow: label => editor.act(() => find(node => node.props.title === `Edit vocal part ${label}`)[0].props.onClick()),
		press: (index, key = "PageUp") => editor.act(() => {
			const strip = strips().find(node => node.props.editable);
			const tree = strip.type({ ...strip.props, react: createRuntime().react });
			const handles = collect(tree, node => node.props.role === "slider");
			handles.at(index).props.onKeyDown({ key, preventDefault() {}, stopPropagation() {} });
		}),
	};
	await settle();
	return editor;
};
const vocal = (id, start, end, chars, extra = {}) => ({
	id, role: id === "a" ? "lead" : "background", ranges: [{ start, end }], join: [], granularity: "character", speaker: "NORMAL", kind: "vocal",
	...(chars ? { chars } : {}), ...extra,
});
const splitLine = (start, chars, manualSplitPoints, parts) => ({
	start, end: start + chars.length - 1, chars, granularity: "line", speaker: "NORMAL", kind: "vocal", parallel: { layout: "stack", manualSplitPoints, parts },
});

test("a line whose split is clicked away is shown and edited as a whole", async (t) => {
	const editor = await openEditor(t, ["ABCD"], [
		splitLine(0, [11, 11.25, 11.6, 11.85], [2], [vocal("a", 0, 1, [11, 11.25]), vocal("b", 2, 3, [11.6, 11.85], { lastCharEnd: 13 })]),
	]);
	assert.deepEqual(editor.rows(), ["A@11 B@11.25", "C@11.6 D@11.85"]);
	await editor.clickSplit(2);
	assert.deepEqual(editor.rows(), ["A@11 B@11.25 C@11.6 D@11.85"]);
	await editor.press(2);
	await editor.press(-1);
	assert.deepEqual(editor.rows(), ["A@11 B@11.25 C@11.7 D@11.85"]);
	assert.equal(editor.active().blocks.at(-1).end, 13.1);
	await editor.clickSplit(2);
	assert.deepEqual(editor.rows(), ["A@11 B@11.25", "C@11.7 D@11.85"]);
});

test("a joined line whose second half is sung first still starts there", async (t) => {
	const editor = await openEditor(t, ["XY", "ABCD"], [
		{ start: 0, end: 1, chars: [9.9, 10], granularity: "character", speaker: "NORMAL", kind: "vocal" },
		splitLine(2, [11, 11.25, 11.25, 11.25], [2], [vocal("a", 2, 3, [11, 11.25]), vocal("b", 4, 5, [9.5, 9.75])]),
	]);
	await editor.click("›");
	const expectRealStart = () => {
		assert.equal(editor.loop().start, 8500, "the loop plays the first syllable");
		assert.match(editor.health(), /Starts 400ms before line 1 starts/);
	};
	expectRealStart();
	await editor.clickSplit(2);
	assert.deepEqual(editor.rows(), ["A@11 BCD@11.25"]);
	expectRealStart();
	const saved = (await editor.export()).lines[1];
	assert.deepEqual(saved.parallel.parts.map(part => part.chars), [[11, 11.25], [9.5, 9.75]]);
	await editor.click("syncCreator.previewMode");
	await editor.click("syncCreator.firstLine");
	assert.equal(editor.seeks.at(-1), 9500);
});

test("joining a vocal that is not recorded yet does not make it look timed", async (t) => {
	const editor = await openEditor(t, ["ABCD"], [splitLine(0, [11, 11.25, 11.25, 11.25], [2], [vocal("a", 0, 1, [11, 11.25]), vocal("b", 2, 3)])]);
	await editor.clickSplit(2);
	assert.match(editor.health(), /\[b\] Vocal part not synced/);
	assert.deepEqual(editor.rows(), ["A@11 B@11.25"]);
	assert.equal(editor.active(), undefined, "an end set here would land on B");
});

test("End now waits for the last vocal of a joined line to be recorded", async (t) => {
	const editor = await openEditor(t, ["ABCD"], [splitLine(0, [11, 11.25, 11.25, 11.25], [2], [vocal("a", 0, 1, [11, 11.25]), vocal("b", 2, 3)])], { progress: 15000 });
	assert.equal(editor.button("syncCreator.lastCharEnd.markNow").disabled, false, "A B can be held while it is its own row");
	await editor.clickSplit(2);
	assert.equal(editor.button("syncCreator.lastCharEnd.markNow").disabled, true);
	const before = await editor.export();
	// The keyboard shortcut runs the same action without a disabled button in the way.
	await editor.click("syncCreator.lastCharEnd.markNow");
	assert.deepEqual(await editor.export(), before);
});

test("End now still holds a recorded last vocal when an earlier one is empty", async (t) => {
	const editor = await openEditor(t, ["ABCD"], [splitLine(0, [11, 11, 11, 11.25], [2], [vocal("a", 0, 1), vocal("b", 2, 3, [11, 11.25])])], { progress: 15000 });
	await editor.clickSplit(2);
	await editor.click("syncCreator.lastCharEnd.markNow");
	await editor.clickSplit(2);
	await editor.selectRow("2");
	assert.equal(editor.active().blocks.at(-1).text, "D");
	assert.equal(editor.active().blocks.at(-1).end, 15);
});

test("removing or adding one of several splits keeps every vocal's marks in the panel", async (t) => {
	const editor = await openEditor(t, ["ABCDEF"], [
		splitLine(0, [1, 1.2, 1.5, 2.1, 2.2, 2.4], [2, 4], [
			vocal("a", 0, 1, [1, 1.2]), vocal("b", 2, 3, [1.5, 2.1]), vocal("c", 4, 5, [2.2, 2.4], { lastCharEnd: 6 }),
		]),
	]);
	await editor.clickSplit(4);
	assert.deepEqual(editor.rows(), ["A@1 B@1.2", "C@1.5 D@2.1 E@2.2 F@2.4"]);
	await editor.selectRow("2");
	assert.equal(editor.active().canSetEnd, false);
	assert.equal(editor.active().blocks.at(-1).end, 6);
	await editor.press(3);
	assert.deepEqual(editor.rows(), ["A@1 B@1.2", "C@1.5 D@2.1 E@2.2 F@2.5"]);
	assert.equal(editor.active().blocks.at(-1).end, 6, "the held end stays where it was");
	await editor.clickSplit(5);
	assert.deepEqual(editor.rows(), ["A@1 B@1.2", "C@1.5 D@2.1 E@2.2", "F@2.5"]);
});

test("a vocal never shows the marks another vocal with the same id had before", async (t) => {
	const editor = await openEditor(t, ["oh(yeah)baby"], [
		splitLine(0, [1, 1.1, 1.1, 1.3, 1.4, 1.5, 1.6, 1.6, 5, 5.1, 5.2, 5.3], [8], [
			vocal("a", 0, 7, [1, 1.1, 1.1, 1.3, 1.4, 1.5, 1.6, 1.6]), vocal("b", 8, 11, [5, 5.1, 5.2, 5.3]),
		]),
	]);
	await editor.clickSplit(8);
	assert.deepEqual(editor.rows(), ["o@1 h@1.1 b@5 a@5.1 b@5.2 y@5.3", "y@1.3 e@1.4 a@1.5 h@1.6"]);
});

test("the longest held vocal determines the loop end even when the starts are ordered", async (t) => {
	const editor = await openEditor(t, ["ABCD", "XY"], [
		splitLine(0, [11, 11.25, 11.6, 11.85], [2], [
			vocal("a", 0, 1, [11, 11.25], { lastCharEnd: 19 }), vocal("b", 2, 3, [11.6, 11.85], { lastCharEnd: 14 }),
		]),
		{ start: 4, end: 5, chars: [18.5, 19], granularity: "character", speaker: "NORMAL", kind: "vocal" },
	]);
	await editor.clickSplit(2);
	assert.equal(editor.loop().end, 19400);
	assert.match(editor.health(), /Overlaps line 1 by 500ms/);
	assert.equal(editor.active().blocks.at(-1).end, 14, "the handle still edits D");
});

test("a recording after an empty vocal stays visible when joined", async (t) => {
	const editor = await openEditor(t, ["ABCD"], [splitLine(0, [11, 11, 11, 11.25], [2], [vocal("a", 0, 1), vocal("b", 2, 3, [11, 11.25])])]);
	await editor.clickSplit(2);
	assert.match(editor.health(), /\[a\] Vocal part not synced/);
	assert.deepEqual(editor.rows(), ["C@11 D@11.25"]);
	assert.equal(editor.active(), undefined);
});

test("recordings around an empty vocal stay visible even when sung in reverse order", async (t) => {
	const editor = await openEditor(t, ["ABCDEF"], [
		splitLine(0, [15, 15.25, 15.25, 15.25, 15.25, 15.25], [2, 4], [
			vocal("a", 0, 1, [15, 15.25]), vocal("b", 2, 3), vocal("c", 4, 5, [9, 9.25]),
		]),
	]);
	await editor.clickSplit(4);
	assert.deepEqual(editor.rows(), ["A@15 B@15.25", "E@9 F@9.25"]);
	await editor.selectRow("2");
	assert.equal(editor.active(), undefined);
	await editor.clickSplit(5);
	assert.deepEqual(editor.rows(), ["A@15 B@15.25", "E@9", "F@9.25"]);
	await editor.clickSplit(5);
	await editor.clickSplit(2);
	assert.deepEqual(editor.rows(), ["A@15 B@15.25 E@9 F@9.25"]);
	assert.match(editor.health(), /\[b\] Vocal part not synced/);
	assert.equal(editor.active(), undefined);
});

test("joining only the first two vocals orders the strip without moving the recording", async (t) => {
	const editor = await openEditor(t, ["ABCDEF"], [
		splitLine(0, [11, 11.25, 11.25, 11.25, 12, 12.25], [2, 4], [
			vocal("a", 0, 1, [11, 11.25]), vocal("b", 2, 3, [9.5, 9.75]), vocal("c", 4, 5, [12, 12.25]),
		]),
	]);
	await editor.clickSplit(2);
	assert.deepEqual(editor.rows(), ["A@11 BCD@11.25", "E@12 F@12.25"]);
	assert.equal(editor.loop().start, 8500);
	await editor.clickSplit(2);
	assert.equal(editor.rows()[1], "C@9.5 D@9.75");
});

test("a full row beside a concurrent vocal remains editable after joining", async (t) => {
	const editor = await openEditor(t, ["ABCD"], [
		splitLine(0, [11, 11.25, 11.5, 11.75], [], [
			vocal("a", 0, 3, [11, 11.25, 11.5, 11.75]), vocal("b", 0, 3, [11.1, 11.35, 11.6, 11.85]),
		]),
	]);
	await editor.clickSplit(2);
	await editor.clickSplit(2);
	assert.ok(editor.active());
	await editor.press(1);
	assert.deepEqual(editor.rows(), ["A@11 B@11.35 C@11.5 D@11.75", "A@11.1 B@11.35 C@11.6 D@11.85"]);
});

test("a single stored vocal still edits the parent used by the lyrics renderer", async (t) => {
	const line = splitLine(0, [11, 11.25, 11.5, 11.75], undefined, [vocal("a", 0, 3, [10, 10.25, 10.5, 10.75])]);
	const editor = await openEditor(t, ["ABCD"], [{ ...line, granularity: "character", lastCharEnd: 14 }], { compact: true });
	await editor.press(-1);
	await editor.press(2);
	const syncData = await editor.export();
	assert.deepEqual(syncData.lines[0].chars, [11, 11.25, 11.6, 11.75]);
	assert.deepEqual(syncData.lines[0].parallel.parts[0].chars, [10, 10.25, 10.5, 10.75]);
	assert.equal(syncData.lines[0].lastCharEnd, 14.1);
	assert.equal(createSyncDataRenderer().applySyncDataToLyrics([{ text: "ABCD" }], { syncData })[0].endTime, 14100);
});

test("a joined edit cannot restore a hold beyond the recorded tail's limit", async (t) => {
	const editor = await openEditor(t, ["ABCD"], [
		splitLine(0, [21, 21.25, 21.25, 21.25], [2], [
			vocal("a", 0, 1, [21, 21.25]), vocal("b", 2, 3, [20, 20.116], { lastCharEnd: 80.016 }),
		]),
	]);
	await editor.clickSplit(2);
	await editor.press(1, "PageDown");
	assert.equal(editor.active().blocks.at(-1).end, 80.016, "the recorded hold is exactly 60 seconds");
	await editor.press(1, "PageDown");
	const tail = (await editor.export()).lines[0].parallel.parts[1];
	assert.deepEqual(tail.chars, [19.8, 19.916]);
	assert.equal(tail.lastCharEnd, 79.916);
});
