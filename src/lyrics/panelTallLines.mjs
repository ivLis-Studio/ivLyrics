import { VOCAL_STACK_CENTER_THRESHOLD } from "./panelVocalLayout.mjs";

// A line that is taller than the box of the panel. Its text gets smaller until
// all of it fits. What is still too tall at the smallest size moves up step by
// step while it is sung, so its end, usually the translation, comes into view.

// The box fades out at both edges. Within this share of it, text stays readable.
const READABLE_SHARE = 0.9;
const TEXT_SIZES = [0.95, 0.9, 0.85, 0.8, 0.75, 0.7];
const TEXT_SIZE_PROPERTY = "--ivlyrics-panel-line-text-size";
const MOVE_STEP_PX = 24;

const getReadableHeight = (wrapper) => wrapper.clientHeight * READABLE_SHARE;

// The panel already follows the singer from row to row in a large duet.
const followsVocalRows = (cell) => (
    Number(cell.querySelector('[data-panel-vocal-row-count]')?.getAttribute('data-panel-vocal-row-count')) >= VOCAL_STACK_CENTER_THRESHOLD
);

export function createPanelLineFitting() {
    const fitted = new WeakMap();

    return function fitPanelLines(wrapper) {
        const readable = getReadableHeight(wrapper);
        const width = wrapper.clientWidth;
        if (!(readable > 0)) return;

        const changed = Array.from(wrapper.querySelectorAll('.ivlyrics-panel-line-cell')).filter((cell) => {
            const last = fitted.get(cell);
            const height = cell.offsetHeight;
            return last
                ? last.height !== height || last.readable !== readable || last.width !== width
                : height > readable && !followsVocalRows(cell);
        });
        if (!changed.length) return;

        // New text, another font or another panel size: start from the full text size again.
        for (const cell of changed) {
            cell.style.removeProperty(TEXT_SIZE_PROPERTY);
            fitted.delete(cell);
        }
        // Lines still too tall take the next size together, so the panel is laid out once per size.
        const resized = new Set();
        let tall = changed;
        for (const size of TEXT_SIZES) {
            tall = tall.filter((cell) => cell.offsetHeight > readable && !followsVocalRows(cell));
            for (const cell of tall) {
                cell.style.setProperty(TEXT_SIZE_PROPERTY, size);
                resized.add(cell);
            }
        }
        for (const cell of resized) fitted.set(cell, { height: cell.offsetHeight, readable, width });
    };
}

export const getPanelLineStep = (steps, progress) => Math.min(steps, Math.floor(progress * (steps + 1)));

// Where the middle of the box lies in a line, from the top of the line. A line
// that fits is centered. A taller one starts with its first row and ends with
// its last one, in the given number of steps.
export function getPanelLineCenter(cell, wrapper, progress) {
    const readable = getReadableHeight(wrapper);
    const overflow = cell.offsetHeight - readable;
    if (!(readable > 0 && overflow > 0) || followsVocalRows(cell)) return { center: cell.offsetHeight / 2, steps: 0 };
    const steps = Math.ceil(overflow / MOVE_STEP_PX);
    return { center: readable / 2 + overflow * getPanelLineStep(steps, progress) / steps, steps };
}
