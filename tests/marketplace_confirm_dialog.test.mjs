import assert from "node:assert/strict";
import test from "node:test";
import { createMarketplaceDialogs } from "#ivlyrics/features/marketplace/marketplaceDialogs.mjs";

test("Enter confirms unless a button of the dialog has the focus", () => {
	const effects = [], answers = [], refs = [];
	const react = {
		memo: component => component, useCallback: callback => callback, useEffect: effect => effects.push(effect),
		useState: value => [value, () => {}],
		useRef: value => { refs.push({ current: value }); return refs.at(-1); },
		createElement: (type, props, ...children) => ({ type, props, children }),
	};
	const host = new EventTarget();
	const { ConfirmModal } = createMarketplaceDialogs({ react, host, i18n: { t: key => key } });
	const dialog = ConfirmModal({ message: "", onConfirm: () => answers.push("confirm"), onCancel: () => answers.push("cancel") }).children[0];
	const cancelButton = {}, buttonBehind = {};
	dialog.props.ref.current = { contains: target => target === cancelButton };
	effects.forEach(effect => effect());

	const press = (key, target, repeat = false) => {
		const event = Object.assign(new Event("keydown", { cancelable: true }), { key, repeat });
		Object.defineProperty(event, "target", { value: target });
		host.dispatchEvent(event);
		return [answers.splice(0).join(), event.defaultPrevented];
	};
	assert.deepEqual(press("Enter", cancelButton), ["", false], "the button is pressed by the browser");
	assert.deepEqual(press("Enter", buttonBehind), ["confirm", true], "the button that opened the dialog is not pressed again");
	assert.deepEqual(press("Enter", buttonBehind, true), ["", true]);
	assert.deepEqual(press("Escape", cancelButton), ["cancel", false]);
});
