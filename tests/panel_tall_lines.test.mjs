import assert from "node:assert/strict";
import test from "node:test";
import { createPanelStackLayout } from "../src/lyrics/panelStackLayout.mjs";

const TEXT_SIZE = "--ivlyrics-panel-line-text-size";
const STACK_Y = "--ivlyrics-panel-stack-y";

const createStyle = () => {
    const values = new Map();
    return {
        writes: 0,
        setProperty(name, value) { this.writes++; values.set(name, String(value)); },
        removeProperty(name) { values.delete(name); },
        getPropertyValue: (name) => values.get(name) ?? "",
    };
};

// The panel's box shows 276px. A line has the given height at its full text size.
function mountPanel(heights, { current = 0, rowCount = 0 } = {}) {
    const listeners = new Map();
    const frames = [];
    const refs = [];
    const box = { height: 276, width: 308 };
    let cursor = 0;
    let progress = 0;
    const cells = heights.map((height, index) => {
        const style = createStyle();
        return {
            fullHeight: height, style,
            get offsetHeight() { return Math.round(this.fullHeight * Number(style.getPropertyValue(TEXT_SIZE) || 1)); },
            get offsetTop() { return cells.slice(0, index).reduce((top, cell) => top + cell.offsetHeight + 10, 0); },
            querySelector: (selector) => rowCount && selector === "[data-panel-vocal-row-count]"
                ? { getAttribute: () => String(rowCount) } : null,
            querySelectorAll: () => [],
        };
    });
    const stack = { style: createStyle() };
    const wrapper = {
        get clientHeight() { return box.height; },
        get clientWidth() { return box.width; },
        querySelector: (selector) => selector.endsWith("lines-stack") ? stack
            : selector.endsWith(".visual-anchor") ? cells[current] : null,
        querySelectorAll: () => cells,
    };
    const react = {
        useRef: (value) => refs[cursor++] ??= { current: value },
        useLayoutEffect: (effect) => { effect(); },
        useEffect: (effect) => { effect(); },
    };
    const host = {
        addEventListener: (name, listener) => listeners.set(name, listener),
        removeEventListener() {},
    };
    globalThis.requestAnimationFrame = (callback) => frames.push(callback);
    globalThis.cancelAnimationFrame = () => {};
    const usePanelStackLayout = createPanelStackLayout({ react, host, document: {} });
    const lyrics = heights.map(() => ({}));
    const render = () => {
        cursor = 0;
        usePanelStackLayout({
            initialLyrics: lyrics, scrollRef: { current: wrapper }, lyrics, reducePanelMotion: false,
            readLineProgress: () => progress,
        });
        runFrames();
    };
    const runFrames = () => { while (frames.length) frames.shift()(); };
    render();
    return {
        box, cells, render, stackWrites: () => stack.style.writes,
        sing(next) { progress = next; listeners.get("ivlyrics-panel-time-update")?.(); runFrames(); },
        // Distance of the first and the last row of the current line from the edges of the box.
        edges() {
            const top = Number.parseInt(stack.style.getPropertyValue(STACK_Y), 10) + cells[current].offsetTop;
            return { top, bottom: box.height - top - cells[current].offsetHeight };
        },
    };
}

const textSize = (cell) => Number(cell.style.getPropertyValue(TEXT_SIZE) || 1);

test("a line that fits the panel keeps its size and stays centered while it is sung", () => {
    const panel = mountPanel([68, 108, 248], { current: 1 });
    assert.ok(panel.cells.every((cell) => cell.style.writes === 0));
    const writes = panel.stackWrites();
    for (const progress of [0.2, 0.6, 1]) panel.sing(progress);
    assert.deepEqual(panel.edges(), { top: 84, bottom: 84 });
    assert.equal(panel.stackWrites(), writes);
});

test("a line that is too tall for the panel gets smaller until all of it is visible", () => {
    const panel = mountPanel([108, 290], { current: 1 });
    assert.equal(textSize(panel.cells[0]), 1);
    assert.equal(textSize(panel.cells[1]), 0.85, "the largest text that fits");
    const { top, bottom } = panel.edges();
    assert.ok(top >= 13 && bottom >= 13, "both ends lie where the box is not faded out");

    // A wider panel wraps the text into fewer rows.
    panel.box.width = 420;
    panel.cells[1].fullHeight = 220;
    panel.render();
    assert.equal(textSize(panel.cells[1]), 1);
});

test("the end of an extremely long line comes into view while it is sung", () => {
    const panel = mountPanel([108, 640], { current: 1 });
    assert.equal(textSize(panel.cells[1]), 0.7, "text never gets smaller than this");
    assert.ok(panel.edges().top >= 13, "its beginning is visible at first");
    const tops = [];
    for (let progress = 0; progress <= 1; progress += 0.05) {
        panel.sing(progress);
        tops.push(panel.edges().top);
    }
    panel.sing(1);
    assert.ok(tops.every((top, index) => index === 0 || (top <= tops[index - 1] && tops[index - 1] - top <= 25)), "it moves up in small steps");
    assert.ok(panel.edges().bottom >= 13, "its end is visible at last");
});

test("a large duet keeps its text size, because the panel follows it from row to row", () => {
    const panel = mountPanel([108, 420], { current: 1, rowCount: 5 });
    assert.equal(textSize(panel.cells[1]), 1);
    assert.deepEqual(panel.edges(), { top: -72, bottom: -72 });
});
