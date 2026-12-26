import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { createPanelLyricsStyles } from "../src/lyrics/panelLyricsStyles.mjs";

let panelCss = "";
createPanelLyricsStyles({
	document: {
		getElementById: () => null, head: { appendChild() {} },
		createElement: () => ({ set textContent(value) { panelCss = value; } }),
	},
	readSetting: (key, fallback) => fallback, activeBodyClass: "active", transitionDurationMs: 1,
	supportsLinearEasing: true, applySpeakerColors() {}, debug() {},
}).injectStyles();

// The colour shapes drift for as long as the view is open, so they are the
// largest motion of the interface. Their own rules have a weight of two classes
// and restart the animation, so the pause needs more classes or a later place.
const classes = (selector) => selector.match(/\.[\w-]+/g).length;
for (const [name, css, animated, setting, system] of [
	["lyrics page", readPcStylesheet(), ".color-gradient-bg .blob-6",
		".lyrics-lyricsContainer-LyricsContainer.motion-reduced .color-gradient-bg .gradient-blob",
		".lyrics-lyricsContainer-LyricsContainer .color-gradient-bg .gradient-blob"],
	["Now Playing panel", panelCss, ".ivlyrics-panel-bg-blob.blob-6",
		".ivlyrics-panel-lyrics-section.motion-reduced .ivlyrics-panel-bg-blob",
		".ivlyrics-panel-bg-gradient .ivlyrics-panel-bg-blob"],
]) {
	test("the background of the " + name + " stands still with reduced motion", () => {
		for (const selector of [setting, system]) {
			const at = css.indexOf(selector + " {");
			assert.match(css.slice(at).split("}")[0], /animation-play-state: paused;/, selector);
			assert.ok(classes(selector) > classes(animated) || at > css.indexOf(animated + " {"), selector + " wins");
		}
		assert.match(css.slice(0, css.indexOf(system + " {")), /@media \(prefers-reduced-motion: reduce\) \{[^@]*$/);
	});
}
