import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";

const css = readPcStylesheet().replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({ selectors: selectors.trim(), body }));

// An endless effect keeps the renderer and the graphics process busy for as long as a song is paused.
test("every endless text effect stops while playback is paused", () => {
	const pause = rules.findIndex(({ selectors, body }) =>
		selectors.includes(".playback-paused .lyrics-karaoke-line.is-effect-live") && /animation-play-state: paused;/.test(body));
	assert.ok(pause > 0);
	const { selectors } = rules[pause];
	const effects = rules.flatMap(({ selectors, body }, index) => /animation: ivlyrics-kind-[\w-]+ .*infinite/.test(body)
		? selectors.split(",").map((selector) => ({ index, target: selector.trim().split(/\s+/).at(-1) })) : []);
	assert.ok(effects.length > 30);
	for (const { index, target } of effects) {
		assert.ok(index < pause, "the pause rule has the same weight, so it has to come last");
		const name = target.includes(".is-effect-live") ? ".lyrics-karaoke-line" : /^\.[\w-]+/.exec(target)[0];
		assert.ok(selectors.includes(name), name);
	}
});
