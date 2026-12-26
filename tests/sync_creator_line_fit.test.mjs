import assert from "node:assert/strict";
import test from "node:test";
import { useSyncCreatorLineFit } from "#ivlyrics/features/sync/syncCreatorLineFit.mjs";

function createFit(getResizeObserver) {
	const refs = [];
	let ref = 0;
	const react = {
		useRef: initial => (refs[ref++] ??= { current: initial }),
		useCallback: callback => callback,
	};
	return () => { ref = 0; return useSyncCreatorLineFit({ react, getResizeObserver }); };
}
const createLine = (width, available) => ({ offsetWidth: width, style: { transform: "" }, parentElement: { clientWidth: available } });

test("a line wider than the stage is scaled to its width and a short line is left alone", () => {
	const attach = createFit(() => undefined);
	const long = createLine(1600, 800);
	attach()(long);
	assert.equal(long.style.transform, "scale(0.5)");
	const short = createLine(500, 800);
	attach()(short);
	assert.equal(short.style.transform, "");
	const hidden = createLine(500, 0);
	attach()(hidden);
	assert.equal(hidden.style.transform, "");
	attach()(null);
});

test("the scale follows the stage and the line, and the previous observer is released", () => {
	const observers = [];
	class ResizeObserver {
		constructor(callback) { this.callback = callback; this.targets = []; this.active = true; observers.push(this); }
		observe(target) { this.targets.push(target); }
		disconnect() { this.active = false; }
	}
	const attach = createFit(() => ResizeObserver);
	const line = createLine(1200, 1200);
	attach()(line);
	assert.deepEqual(observers[0].targets, [line.parentElement, line]);
	assert.equal(line.style.transform, "");
	line.parentElement.clientWidth = 900;
	observers[0].callback();
	assert.equal(line.style.transform, "scale(0.75)");
	line.offsetWidth = 600;
	observers[0].callback();
	assert.equal(line.style.transform, "");
	attach()(createLine(100, 900));
	assert.deepEqual(observers.map(observer => observer.active), [false, true]);
	attach()(null);
	assert.equal(observers[1].active, false);
});
