import assert from "node:assert/strict";
import test from "node:test";
import { createUpdateBanner } from "../src/features/updates/UpdateBanner.mjs";
import { setAppUpdateInfo } from "../src/features/updates/updateDialogState.mjs";

class Element {
    constructor(name, children = []) { Object.assign(this, { name, children, hidden: false }); }
    contains(node) { return node === this || this.children.some(child => child.contains(node)); }
    focus() { this.document.activeElement = this; }
    getBoundingClientRect() { return { left: 100, top: 100, width: 400, height: 200 }; }
    getAttribute() { return null; }
    querySelectorAll() { return this.children; }
}

function openUpdateDialog() {
    const close = new Element("close"), notes = new Element("notes"), update = new Element("update");
    const dialog = new Element("dialog", [close, notes, update]);
    const pageButton = new Element("page button"), searchField = new Element("settings search");
    const settings = new Element("settings", [searchField]);
    const body = new Element("body", [pageButton, dialog, settings]);
    const document = Object.assign(new EventTarget(), {
        body, activeElement: pageButton,
        contains: node => body.contains(node),
        elementFromPoint: () => h.front,
    });
    for (const node of [body, pageButton, dialog, close, notes, update, settings, searchField]) node.document = document;
    const frames = [], effects = [];
    const host = Object.assign(new EventTarget(), {
        CustomEvent, HTMLElement: Element,
        requestAnimationFrame: callback => frames.push(callback), cancelAnimationFrame() {},
    });
    const react = {
        useRef: current => ({ current }), useState: initial => [initial()],
        useLayoutEffect() {}, useEffect: effect => effects.push(effect),
        createElement(type, props) {
            if (props?.ref) props.ref.current = dialog;
            return { type, props };
        },
    };
    const h = { document, dialog, close, pageButton, searchField, settings, front: dialog, dismissed: [] };
    setAppUpdateInfo(host, { available: true, currentVersion: "8.0.12", latestVersion: "8.0.13", releaseUrl: "https://example.test/" });
    const element = createUpdateBanner({
        react, host, document, readSetting: () => null, translate: key => key,
        ensureReactDOM: () => null, dismissUpdate: version => h.dismissed.push(version),
    })();
    h.mount = () => {
        element.type(element.props);
        const cleanUp = effects.shift()();
        for (const frame of frames.splice(0)) frame();
        h.unmount = () => { body.children.splice(body.children.indexOf(dialog), 1); cleanUp(); };
    };
    h.press = key => {
        const event = Object.assign(new Event("keydown", { cancelable: true }), { key, shiftKey: false });
        document.dispatchEvent(event);
        return event;
    };
    return h;
}

test("the update dialog takes the keyboard, closes with Escape and gives the focus back", () => {
    const h = openUpdateDialog();
    h.mount();
    assert.equal(h.document.activeElement, h.dialog);
    h.press("Tab");
    assert.equal(h.document.activeElement, h.close);
    h.press("Escape");
    assert.deepEqual(h.dismissed, ["8.0.13"]);
    // React removes the dialog before it runs the effect cleanup.
    h.document.activeElement = h.document.body;
    h.unmount();
    assert.equal(h.document.activeElement, h.pageButton);
});

test("an update found behind Settings leaves the keyboard there and cannot be dismissed unseen", () => {
    const h = openUpdateDialog();
    h.front = h.settings;
    h.searchField.focus();
    h.mount();
    assert.equal(h.document.activeElement, h.searchField);
    for (const key of ["Tab", "Escape"]) assert.equal(h.press(key).defaultPrevented, false);
    assert.equal(h.document.activeElement, h.searchField);
    assert.deepEqual(h.dismissed, []);

    // Settings close and return the focus to the page. The dialog is visible now.
    h.front = h.dialog;
    h.pageButton.focus();
    h.press("Tab");
    assert.equal(h.document.activeElement, h.close);
    h.press("Escape");
    assert.deepEqual(h.dismissed, ["8.0.13"]);
});

test("an update withdrawn behind Settings does not take the focus out of them", () => {
    const h = openUpdateDialog();
    h.front = h.settings;
    h.mount();
    h.searchField.focus();
    h.unmount();
    assert.equal(h.document.activeElement, h.searchField);
});
