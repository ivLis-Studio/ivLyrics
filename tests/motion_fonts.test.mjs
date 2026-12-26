import assert from "node:assert/strict";
import test from "node:test";
import { motionType } from "#ivlyrics/features/motion/MotionLyricsType.mjs";
import { createStage } from "#ivlyrics/features/motion/motionStage.mjs";

// The faces of the motion view: when they are asked for, and what a face that arrives late changes.

const settle = async () => { for (let turn = 0; turn < 12; turn += 1) await Promise.resolve(); };

/** A document whose stylesheet links get the event `answer` names, like Chrome: a failed link keeps an empty sheet. */
const createDocument = (answer = () => "load") => {
	const links = [];
	const requested = [];
	const loaded = [];
	const settleLink = (link, event) => {
		link.sheet = {};
		link.dispatchEvent(new Event(event));
	};
	return {
		requested,
		links,
		loaded,
		settleLink,
		fonts: Object.assign(new EventTarget(), { load: async (font, text) => { loaded.push([font, text]); return []; } }),
		getElementById: (id) => links.find((link) => link.id === id) || null,
		createElement: (tag) => tag === "canvas"
			? { getContext: () => ({ font: "", measureText: (text) => ({ width: text.length * 50 }) }) }
			: Object.assign(new EventTarget(), { sheet: null, remove() { links.splice(links.indexOf(this), 1); } }),
		head: {
			appendChild(link) {
				links.push(link);
				requested.push(link.id);
				const event = answer(link);
				if (event) queueMicrotask(() => settleLink(link, event));
			},
		},
	};
};

/** Enough of React to run one component: state, memos, and effects after each render. */
const mount = (component, props) => {
	const slots = [];
	let cursor = 0;
	let effects = [];
	let stale = true;
	const changed = (slot, deps) => !slot || !deps || deps.some((value, index) => !Object.is(value, slot.deps[index]));
	const useMemo = (make, deps) => {
		const index = cursor++;
		if (changed(slots[index], deps)) slots[index] = { value: make(), deps };
		return slots[index].value;
	};
	const useEffect = (run, deps) => {
		const index = cursor++;
		const slot = slots[index];
		if (!changed(slot, deps)) return;
		slots[index] = { deps };
		effects.push(() => {
			slot?.leave?.();
			slots[index].leave = run();
		});
	};
	const react = {
		memo: (inner) => inner,
		createElement: (type, attributes) => {
			if (attributes?.ref) attributes.ref.current ||= { getBoundingClientRect: () => ({ width: 1280, height: 800 }) };
			return null;
		},
		useMemo,
		useEffect,
		useLayoutEffect: useEffect,
		useRef: (value) => useMemo(() => ({ current: value }), []),
		useState: (initial) => {
			const index = cursor++;
			slots[index] ??= { value: initial };
			return [slots[index].value, (next) => {
				const value = typeof next === "function" ? next(slots[index].value) : next;
				stale ||= !Object.is(value, slots[index].value);
				slots[index].value = value;
			}];
		},
	};
	const render = component(react);
	return async () => {
		await settle();
		while (stale) {
			stale = false;
			cursor = 0;
			render(props);
			for (const effect of effects.splice(0)) effect();
			await settle();
		}
	};
};

const lyrics = [["Every", "road", "will", "lead", "me", "back"], ["to", "you"]].map((words, line) => ({
	startTime: 1000 + line * 4000,
	originalText: words.join(" "),
	syllables: words.map((text, index) => ({ text, startTime: 1000 + line * 4000 + index * 400, endTime: 1400 + line * 4000 + index * 400 })),
}));

test("only the edit's own faces set it again when they arrive late", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const document = createDocument();
	const plans = [];
	const update = mount((react) => createStage(react, {
		browser: { document, setTimeout, clearTimeout },
		translate: () => "",
		detectLanguage: () => "en",
		createEngine: () => ({ setPlan: (plan) => { if (plan) plans.push(plan); }, setLyrics() {}, setPulses() {}, setPlaying() {}, destroy() {} }),
	}), { lyrics, trackUri: "spotify:track:late", aiEnabled: false });
	await update();
	assert.ok(plans.length > 0, "the song is staged");

	const arrive = async (...families) => {
		const before = plans.length;
		document.fonts.dispatchEvent(Object.assign(new Event("loadingdone"), families.length ? { fontfaces: families.map((family) => ({ family })) } : {}));
		await update();
		return plans.length - before;
	};
	assert.equal(await arrive('"Noto Sans KR"'), 0, "a piece of the translation's font leaves the edit alone");
	assert.equal(await arrive("Noto Sans KR", "Noto Serif KR"), 0);
	assert.equal(await arrive('"Noto Sans KR"', '"Anton"'), 1, "its own display face is measured again");
	assert.equal(await arrive("Pretendard Variable"), 1, "so is the face it falls back to");
	assert.equal(await arrive(), 1, "an event without the list of faces may be about any of them");
});

const needsOf = (spec) => new Map([[spec.key, { spec, sample: "가나다" }]]);

test("a face whose stylesheet failed is asked for again by the next song", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	let online = false;
	const document = createDocument(() => (online ? "load" : "error"));
	const needs = needsOf(motionType.fontSpec("ko", "impact"));
	assert.equal(await motionType.ensureFonts(document, needs), false);
	assert.equal(document.links.length, 0, "the failed link leaves the page");
	assert.equal(document.loaded.length, 0);

	online = true;
	assert.equal(await motionType.ensureFonts(document, needs), true);
	assert.equal(document.requested.length, 2);
	assert.deepEqual(document.loaded, [['normal 400 64px "Black Han Sans"', "가나다"]]);
	assert.equal(await motionType.ensureFonts(document, needs), true);
	assert.equal(document.requested.length, 2, "one stylesheet serves every song after that");
});

test("a stylesheet that comes after the wait loads the characters of the next song", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const document = createDocument(() => "");
	const needs = needsOf(motionType.fontSpec("ko", "round"));
	const first = motionType.ensureFonts(document, needs);
	t.mock.timers.tick(3200);
	assert.equal(await first, false, "the song starts without it");
	document.settleLink(document.links[0], "load");

	assert.equal(await motionType.ensureFonts(document, needs), true);
	assert.deepEqual(document.loaded, [['normal 400 64px "Jua"', "가나다"]]);
	assert.equal(document.requested.length, 1);
});
