import assert from "node:assert/strict";
import test from "node:test";
import { bindSyncCreatorRecordingShortcuts } from "#ivlyrics/features/sync/syncCreatorRecordingShortcuts.mjs";
import { renderSyncCreatorDialogs, useSyncCreatorExitConfirm } from "#ivlyrics/features/sync/syncCreatorDialogs.mjs";

const createExit = () => {
	let open = false;
	const exit = { closed: 0 };
	exit.render = () => useSyncCreatorExitConfirm({
		react: { useState: () => [open, value => { open = value; }], useCallback: callback => callback },
		closeEditor: async () => { exit.closed++; },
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
