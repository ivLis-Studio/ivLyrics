import assert from "node:assert/strict";
import test from "node:test";
import { createLyricsFullscreenController } from "#ivlyrics/features/fullscreen/lyricsFullscreenController.mjs";
import { closeFullscreenLayer, useFullscreenEscape } from "#ivlyrics/features/fullscreen/fullscreenEscape.mjs";

function openFullscreen(presentation) {
    const document = new EventTarget();
    const state = { isFullscreen: false };
    // Class names of what is on screen besides the fullscreen page.
    const shown = new Set();
    Object.assign(document, {
        body: { append() {} },
        createElement: () => ({ style: { setProperty() {} }, remove() {} }),
        getElementById: () => null,
        querySelector: selector => selector.split(", ").some(part => [...shown].some(name => part.startsWith(name))) || null,
    });
    const controller = createLyricsFullscreenController({
        document, readVisual: () => ({}), readState: () => state, writeLayout() {},
        setState: patch => Object.assign(state, patch),
        readRememberedPresentation: () => presentation, rememberPresentation: value => value, normalizePresentation: value => value,
        onClosed() {}, scheduleTimer: () => 1, cancelTimer() {},
    });
    controller.toggle();
    return {
        document, shown,
        press(options) {
            const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape", ...options });
            document.dispatchEvent(event);
            return { handled: event.defaultPrevented, view: state.isFullscreen ? state.fullscreenPresentation : "page" };
        },
    };
}

/** Runs the hook like React: again after each change of what is open. */
function mountLayer(document, close) {
    const refs = [];
    let leave;
    let last;
    return open => useFullscreenEscape({
        useRef: value => refs[0] ??= { current: value },
        useEffect: effect => {
            if (open === last) return;
            last = open;
            leave?.();
            leave = effect();
        },
    }, document, open, close);
}

test("Escape closes an open menu or view before it leaves the LP view and fullscreen", () => {
    const { document, press } = openFullscreen("vinyl");
    const closed = [];
    const research = mountLayer(document, () => { closed.push("research"); research(false); });
    const menu = mountLayer(document, () => { closed.push("menu"); menu(false); });
    menu(true);
    assert.deepEqual(press(), { handled: true, view: "vinyl" });
    research(true);
    assert.deepEqual(press(), { handled: true, view: "vinyl" });
    assert.deepEqual(closed, ["menu", "research"]);
    assert.equal(closeFullscreenLayer(document), false, "nothing else is open");

    assert.deepEqual(press(), { handled: true, view: "standard" });
    menu(true);
    assert.deepEqual(press({ repeat: true }), { handled: true, view: "standard" }, "a held key closes nothing more");
    assert.deepEqual(closed, ["menu", "research"]);
    assert.deepEqual(press(), { handled: true, view: "standard" });
    assert.deepEqual(press(), { handled: true, view: "page" });
});

test("Escape is left to a dialog that closes itself", () => {
    const { shown, press } = openFullscreen("standard");
    for (const dialog of [
        ".ivlyrics-fluent-overlay", ".ivlyrics-settings-overlay", ".community-video-overlay", ".lyrics-creator-profile-overlay",
        ".notice-modal-overlay", ".ivlyrics-marketplace-confirm-overlay", ".confirm-dialog-overlay", ".ivlyrics-study-panel:focus-within",
    ]) {
        shown.add(dialog);
        assert.deepEqual(press(), { handled: false, view: "standard" }, dialog);
        shown.delete(dialog);
    }
    assert.deepEqual(press(), { handled: true, view: "page" });
});
