import assert from "node:assert/strict";
import test from "node:test";
import { bindSyncCreatorRecordingShortcuts } from "#ivlyrics/features/sync/syncCreatorRecordingShortcuts.mjs";
import { renderSyncCreatorDialogs, useSyncCreatorExitConfirm } from "#ivlyrics/features/sync/syncCreatorDialogs.mjs";
import { createSyncCreatorOverlay } from "#ivlyrics/features/sync/syncCreatorOverlay.mjs";
import { createDomHarness } from "./fixtures/playbar_harness.mjs";
import { createLockedEditor, renderLockedEditorDialogs } from "./sync_creator_lock_harness.mjs";

const createExit = () => {
	let open = false;
	const exit = { closed: 0 };
	exit.render = () => useSyncCreatorExitConfirm({
		react: { useState: () => [open, value => { open = value; }], useCallback: callback => callback, useRef: current => ({ current }) },
		document: {}, canStartOperation: () => true, stopRecordingInput() {}, closeEditor: async () => { exit.closed++; },
	});
	return exit;
};
const buttons = node => Array.isArray(node) ? node.flatMap(buttons) : !node?.type ? [] : [...node.type === "button" ? [node] : [], ...buttons(node.children)];
const renderButtons = exitConfirm => buttons(renderSyncCreatorDialogs({
	react: { Fragment: "fragment", createElement: (type, props, ...children) => ({ type, props: props || {}, children }) },
	i18n: { t: key => key }, styles: {}, bulkSpeaker: {}, pronunciationConsent: {}, exitConfirm,
}));

test("Escape asks before the editor closes, and Cancel keeps it open", async () => {
	const exit = createExit();
	assert.deepEqual(renderButtons(exit.render()), []);
	await exit.render().request();
	assert.equal(exit.closed, 0);
	const [stay, leave] = renderButtons(exit.render());
	assert.equal(stay.props.autoFocus, true, "a stray Enter keeps the editor open");
	assert.ok(leave);
	stay.props.onClick();
	assert.equal(exit.render().open, false);
	assert.equal(exit.closed, 0);
});

test("confirming closes the editor once and removes the question", async () => {
	const exit = createExit();
	await exit.render().request();
	renderButtons(exit.render())[1].props.onClick();
	assert.equal(exit.closed, 1);
	assert.equal(exit.render().open, false, "an editor that stays open for unsaved work shows no stale question");
});

test("Enter on a dialog button does not record the line behind it", () => {
	const listeners = {};
	let read = 0;
	const dispose = bindSyncCreatorRecordingShortcuts({
		eventTarget: { addEventListener: (type, listener) => { listeners[type] = listener; }, removeEventListener() {} },
		getRecordingContext: () => { read++; return null; }, keyboardDragRef: { current: null }, cancelInterval() {},
	});
	const press = target => listeners.keydown({ key: "Enter", code: "Enter", target, preventDefault: assert.fail, stopPropagation: assert.fail, stopImmediatePropagation: assert.fail });
	press({ tagName: "BUTTON", closest: selector => (selector.includes('[aria-modal="true"]') ? {} : null) });
	assert.equal(read, 0);
	press({ tagName: "BUTTON", closest: () => null });
	assert.equal(read, 1);
	dispose();
});

// The shipped overlay, close request, key listeners and dialogs over one recorded line.
async function mountEditor(t) {
	const h = createLockedEditor();
	const { document, window, CustomEvent } = createDomHarness();
	const history = [], warnings = [], cleanups = [];
	const cleanup = () => cleanups.splice(0).forEach(dispose => dispose?.());
	t.after(() => { cleanup(); h.dispose(); });
	let open = false, saves = 0, unmounts = 0;
	const refs = [];
	let cursor;
	const react = {
		Component: class {},
		Fragment: "fragment",
		createElement(type, props, ...children) {
			if (typeof type === "function") return { props };
			const node = document.createElement(type);
			node.props = props || {};
			if (props?.["aria-modal"]) node.setAttribute("aria-modal", "true");
			node.append(...children.filter(child => child?.nodeType));
			return node;
		},
		useState: () => [open, next => { open = next; }],
		useRef: current => refs[cursor++] ??= { current },
		useMemo: build => build(),
		useCallback: fn => fn,
		useEffect: effect => cleanups.push(effect()),
	};
	window.confirm = message => { warnings.push(message); return false; };
	window.SyncDataService = h.context.window.SyncDataService;
	const noop = () => {};
	Object.assign(h.context, {
		react, document, window, useLayoutEffect: react.useEffect, s: {},
		playbackTimeline: [], positionStore: {}, SyncCreatorLivePreviewClock: noop, readLyricRenderer: () => ({}),
		currentParallelPartReadingMaps: [], currentLineCharacterPronunciationMap: null, currentLineRenderedPronunciationUnits: [],
		showCharacterPronunciations: false, characterPronunciations: null, getSyncCreatorFuriganaMap: noop, furiganaRevision: 0,
		flushDraftBeforeClose: async () => { saves++; return true; },
		previousNavigableLineIndex: 0, nextNavigableLineIndex: 2,
		manualPreviewExitRef: {}, pendingParallelNavigationRef: {}, historyListRef: {},
		sessionHistory: [], sessionHistoryCursorId: "", moveHistoryCursor: step => history.push(step),
		pendingMultiVocalDecision: null, resolveMultiVocalDecision: noop,
		pendingParentheticalLayoutDecision: null, resolveParentheticalLayoutDecision: noop,
		showBulkCustomSpeakerDialog: false, bulkCustomSpeakerColor: "", bulkCustomSpeakerFallback: "",
		setBulkCustomSpeakerColor: noop, setBulkCustomSpeakerFallback: noop, applyBulkCustomSpeaker: noop,
		setShowBulkCustomSpeakerDialog: value => { h.context.showBulkCustomSpeakerDialog = value; },
		showCharacterPronunciationConsent: false, confirmCharacterPronunciationConsent: noop,
		cancelCharacterPronunciationConsent: () => { h.context.showCharacterPronunciationConsent = false; },
	});
	const show = createSyncCreatorOverlay({
		react, host: window, document, getEditor: () => function Editor() {},
		readReactDom: () => ({
			render: node => Object.assign(h.context, node.props),
			unmountComponentAtNode: () => { cleanup(); unmounts++; },
		}),
		readUtils: () => ({ extractTrackId: () => "track", requireDiscordAuth: async () => {} }),
		translate: key => key, notifyError: assert.fail,
	});
	await show({ uri: "spotify:track:track" });
	const overlay = document.getElementById("ivLyrics-sync-creator-overlay");
	const input = overlay.appendChild(document.createElement("input"));
	let tree;
	function render() {
		cursor = 0;
		cleanup();
		if (tree?.contains(document.activeElement)) document.body.focus();
		tree?.remove();
		tree = overlay.appendChild(renderLockedEditorDialogs(h.context));
		const buttons = tree.querySelectorAll("button");
		buttons.find(b => b.props.autoFocus)?.focus();
		return buttons;
	}
	function press(key, options) {
		const event = new CustomEvent("keydown", { key, target: document.activeElement, ...options });
		window.dispatchEvent(event);
		h.keydownListener()(event);
		// The dialog captures Escape before the overlay's bubbling listener.
		for (const { callback } of [...document.listeners.get("keydown")].sort((a, b) => b.capture - a.capture)) {
			if (!event.immediatePropagationStopped) callback(event);
		}
		return event;
	}
	render();
	return { h, document, input, render, press, history, warnings,
		escape() { press("Escape"); return render(); },
		get saves() { return saves; }, get unmounts() { return unmounts; },
	};
}

test("Escape opens the mounted editor's question and restores the previous focus on cancel", async t => {
	const editor = await mountEditor(t);
	const { input, document } = editor;
	for (const action of ["Escape", "button", "backdrop"]) {
		input.focus();
		assert.equal(editor.escape().length, 2);
		editor.press("Escape", { repeat: true });
		editor.press("Escape", { isComposing: true });
		editor.press("Escape", { defaultPrevented: true });
		const [stay, leave] = editor.render();
		assert.ok(stay && leave);
		assert.equal(document.activeElement, stay);
		if (action === "Escape") editor.press("Escape");
		if (action === "button") stay.props.onClick();
		if (action === "backdrop") {
			const dialog = document.querySelector('[aria-modal="true"]');
			dialog.props.onClick({ target: dialog, currentTarget: dialog });
		}
		assert.equal(editor.render().length, 0);
		assert.ok(document.activeElement === input, action);
		assert.equal(editor.saves, 0);
		assert.equal(editor.unmounts, 0);
	}
	const [, leave] = editor.escape();
	await leave.props.onClick();
	assert.equal(editor.saves, 1);
	assert.equal(editor.unmounts, 1);
	assert.equal(document.listeners.get("keydown").length, 0);
});

test("a request that arrives while the question is open keeps the place to return to", async t => {
	const editor = await mountEditor(t);
	editor.input.focus();
	const [stay] = editor.escape();
	// The overlay hears Escape itself until the dialog's own listener is attached.
	const overlay = editor.document.listeners.get("keydown").find(({ capture }) => !capture);
	overlay.callback({ key: "Escape", preventDefault() {}, stopPropagation() {} });
	stay.props.onClick();
	editor.render();
	assert.ok(editor.document.activeElement === editor.input);
});

test("Tab stays on the two exit choices", async t => {
	const editor = await mountEditor(t);
	const [stay, leave] = editor.escape();
	const dialog = editor.document.querySelector('[aria-modal="true"]');
	assert.equal(dialog.props.tabIndex, -1, "a click on the text focuses the dialog instead of the page");
	for (const [from, shiftKey, expected] of [[stay, true, leave], [leave, false, stay], [dialog, true, leave], [dialog, false, stay]]) {
		from.focus();
		const event = { key: "Tab", currentTarget: dialog, target: from, shiftKey, preventDefault() { this.defaultPrevented = true; } };
		dialog.props.onKeyDown(event);
		assert.ok(event.defaultPrevented);
		assert.equal(editor.document.activeElement, expected);
	}
});

test("a question blocks recording and seeking even after focus leaves its buttons", async t => {
	const editor = await mountEditor(t);
	const { h, document } = editor;
	const calls = [];
	Object.assign(h.context.Spicetify.Player, { seek: () => calls.push("seek"), togglePlay: () => calls.push("play") });
	h.press("ArrowRight", 5);
	const before = h.input();
	h.context.localStorage.getItem = key => key.endsWith("char-forward-alt-key") ? "ctrl+v" : null;
	editor.escape();
	document.body.focus();
	for (const key of ["ArrowRight", " ", "z", "x", "Backspace", "Enter"]) editor.press(key);
	editor.press("v", { ctrlKey: true });
	assert.deepEqual(h.input(), before);
	assert.deepEqual(calls, []);
	assert.equal(h.advances, 0);
	editor.escape();
	assert.ok(editor.press("v", { ctrlKey: true }).defaultPrevented, "the configured key works again");
	editor.press("Enter");
	assert.equal(h.advances, 1);
});

test("the question suspends undo, redo and line navigation until dismissed", async t => {
	const editor = await mountEditor(t);
	const { h, history, document } = editor;
	h.context.mode = "idle";
	editor.escape();
	editor.press("z", { metaKey: true });
	document.body.focus();
	editor.press("y", { ctrlKey: true });
	editor.press("ArrowDown");
	assert.deepEqual({ history, line: h.context.currentLineIndex }, { history: [], line: 1 });
	editor.escape();
	editor.press("z", { ctrlKey: true });
	editor.press("ArrowDown");
	assert.deepEqual(history, [-1]);
	assert.equal(h.context.currentLineIndex, 2);
});

test("a key held into the question stops recording", async t => {
	const editor = await mountEditor(t);
	const { h } = editor;
	h.press("/", 18);
	assert.equal(h.intervals.size, 1);
	const marks = h.input();
	editor.escape();
	assert.equal(h.intervals.size, 0);
	h.press("/", 20, { repeat: true });
	h.release("/");
	assert.deepEqual(h.input(), marks);
	assert.equal(h.advances, 0);
	editor.escape();
	editor.press("Enter");
	assert.equal(h.advances, 1, "the marks made before the question still finish the line");
});

test("Escape cancels a pending lyric drag and preserves the marks made before it", async t => {
	const editor = await mountEditor(t);
	const { h } = editor;
	h.press("ArrowRight", 18);
	const marks = h.input(), saved = h.times();
	h.pointerStart(20, { button: 0, clientX: 2, clientY: 0 });
	assert.ok(h.context.isDragging);
	editor.escape();
	h.pointerEvent("mouseup", 22, { button: 0, clientX: 5, clientY: 0 });
	assert.deepEqual(h.times(), saved);
	assert.deepEqual(h.input(), marks);
	assert.equal(h.advances, 0);
	assert.equal(h.context.isDragging, false);
});

test("a finger lifted after cancelling the question cannot finish a previous drag", async t => {
	const editor = await mountEditor(t);
	const { h } = editor;
	const saved = h.times();
	const touches = clientX => ({ changedTouches: [{ identifier: 3, clientX, clientY: 0 }] });
	h.pointerStart(20, touches(0));
	assert.ok(h.context.isDragging);
	editor.escape();
	editor.escape();
	h.pointerEvent("touchend", 22, touches(5));
	assert.deepEqual(h.times(), saved);
	assert.equal(h.advances, 0);
});

test("Escape ignores a pending close initiated outside the question", async t => {
	const editor = await mountEditor(t);
	const save = Promise.withResolvers();
	editor.h.context.flushDraftBeforeClose = () => save.promise;
	const closing = editor.h.context.closeEditor();
	assert.equal(editor.escape().length, 0);
	save.resolve(true);
	await closing;
	assert.equal(editor.unmounts, 1);
});

test("another Escape cannot reopen the question while a draft is saving", async t => {
	const editor = await mountEditor(t);
	const save = Promise.withResolvers();
	editor.h.context.flushDraftBeforeClose = () => save.promise;
	editor.input.focus();
	const [, leave] = editor.escape();
	const closing = leave.props.onClick();
	assert.equal(editor.render().length, 0);
	assert.ok(editor.document.activeElement !== editor.input, "a held Enter must not reach the editor that is closing");
	assert.equal(editor.escape().length, 0);
	save.resolve(false);
	await closing;
	assert.deepEqual(editor.warnings, ["syncCreator.closeUnsavedConfirm"]);
	assert.ok(editor.document.activeElement === editor.input, "declining discard restores focus too");
	assert.equal(editor.render().length, 0);
	assert.equal(editor.escape().length, 2);
});

test("holding Enter on Cancel cannot finish a line or activate the button that regains focus", async t => {
	const editor = await mountEditor(t);
	const { h } = editor;
	h.press("ArrowRight", 18);
	const marks = h.input();
	const button = editor.input.parentNode.appendChild(editor.document.createElement("button"));
	button.focus();
	const [stay] = editor.escape();
	if (!editor.press("Enter").defaultPrevented) stay.props.onClick();
	assert.equal(editor.render().length, 0);
	assert.ok(editor.document.activeElement === button);
	const repeated = editor.press("Enter", { repeat: true });
	assert.deepEqual(h.input(), marks);
	assert.equal(h.advances, 0);
	assert.ok(repeated.defaultPrevented);
	editor.press("Enter");
	assert.equal(h.advances, 1);
});

test("the exit question keeps pending vocal choices in the tree", async t => {
	const editor = await mountEditor(t);
	editor.h.context.pendingMultiVocalDecision = { preview: "A (B)" };
	assert.equal(editor.render().length, 2);
	assert.equal(editor.escape().length, 4);
	assert.equal(editor.escape().length, 2);
});

test("a late pronunciation prompt waits for the exit question", async t => {
	const editor = await mountEditor(t);
	editor.escape();
	editor.h.context.showCharacterPronunciationConsent = true;
	assert.equal(editor.render().length, 2);
	assert.ok(editor.document.querySelector('[aria-modal="true"]'));
	assert.equal(editor.escape().length, 2);
	assert.equal(editor.document.querySelector('[aria-modal="true"]'), null);
	assert.equal(editor.escape().length, 0);
});

test("Escape dismisses only the top prompt before leaving the preview", async t => {
	const editor = await mountEditor(t);
	const { context } = editor.h;
	context.mode = "preview";
	context.showBulkCustomSpeakerDialog = true;
	context.showCharacterPronunciationConsent = true;
	assert.equal(editor.render().length, 4);
	assert.equal(editor.escape().length, 2);
	assert.equal(context.showCharacterPronunciationConsent, false);
	assert.equal(context.showBulkCustomSpeakerDialog, true);
	assert.equal(context.mode, "preview");
	assert.equal(editor.escape().length, 0);
	assert.equal(context.mode, "preview");
	assert.equal(editor.escape().length, 0);
	assert.equal(context.mode, "idle");
	assert.equal(editor.escape().length, 2);
	assert.equal(editor.saves, 0);
});

test("preview leaves held, composed and already consumed Escape alone", async t => {
	const editor = await mountEditor(t);
	editor.h.context.mode = "preview";
	editor.render();
	for (const options of [{ repeat: true }, { isComposing: true }, { keyCode: 229 }, { defaultPrevented: true }]) {
		editor.press("Escape", options);
		assert.equal(editor.h.context.mode, "preview", JSON.stringify(options));
		assert.equal(editor.render().length, 0);
	}
});

test("Escape asks above a required parenthetical choice without answering it", async t => {
	const editor = await mountEditor(t);
	const { context } = editor.h;
	context.mode = "preview";
	context.pendingParentheticalLayoutDecision = { original: "A (B) (C)" };
	context.resolveParentheticalLayoutDecision = assert.fail;
	assert.equal(editor.render().length, 2);
	assert.equal(editor.escape().length, 4);
	assert.equal(editor.escape().length, 2);
	assert.equal(context.mode, "preview");
	assert.equal(editor.saves, 0);
});

test("a new mouse or touch press behind the question cannot start a recording", async t => {
	const editor = await mountEditor(t);
	const { h } = editor;
	h.press("ArrowRight", 18);
	const marks = h.input();
	editor.escape();
	const point = { clientX: 2, clientY: 0 };
	for (const press of [{ button: 0, ...point }, { changedTouches: [{ identifier: 3, ...point }] }]) {
		h.pointerStart(20, press);
		assert.equal(h.context.isDragging, false);
		assert.deepEqual(h.input(), marks);
	}
});

test("a cancelled right drag cannot lock a character when the context menu arrives on release", async t => {
	const editor = await mountEditor(t);
	const { h } = editor;
	h.press("ArrowRight", 18);
	const marks = h.input();
	h.pointerStart(20, { button: 2, clientX: 1, clientY: 0 });
	editor.escape();
	editor.escape();
	h.pointerEvent("mouseup", 21, { button: 2, clientX: 4, clientY: 0 });
	h.contextMenu(4);
	assert.deepEqual(h.input(), marks);
	assert.equal(h.context.getActiveRecordingLockRange(), null);
});

test("an automatic close after submit retires a question opened during submission", async t => {
	const editor = await mountEditor(t);
	const { context, api } = editor.h;
	const save = Promise.withResolvers(), saving = Promise.withResolvers();
	context.mode = "idle";
	context.provider = context.providerRef.current = "spotify";
	context.trackIsrc = "USFIX1234567";
	context.flushDraftBeforeClose = () => { saving.resolve(); return save.promise; };
	editor.input.focus();
	editor.render();
	const submitted = api.handleSubmit();
	assert.equal(editor.escape().length, 2);
	await saving.promise;
	assert.equal(editor.render().length, 0);
	assert.equal(editor.escape().length, 0);
	save.resolve(false);
	await submitted;
	assert.equal(editor.unmounts, 0);
	assert.equal(editor.warnings.length, 1);
	assert.ok(editor.document.activeElement === editor.input);
});
