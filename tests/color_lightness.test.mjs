import assert from "node:assert/strict";
import test from "node:test";
import { isColorLight } from "#ivlyrics/core/colorLightness.mjs";
import { createLyricsBackgroundStyles } from "#ivlyrics/lyrics/lyricsBackgroundStyles.mjs";
import { getLyricsPageRenderStyles } from "#ivlyrics/lyrics/lyricsPageRenderState.mjs";

test("light and dark colors are told apart in every notation the app stores", () => {
	for (const color of ["#ffffff", "#FFF8E1", "#fff", "rgb(255, 248, 225)", "rgba(240, 240, 240, 0.5)"]) assert.equal(isColorLight(color), true, color);
	for (const color of ["#000000", "#1e3a8a", "#12f", "rgb(30, 58, 138)", "", undefined]) assert.equal(isColorLight(color), false, color);
});

test("a solid background of any color keeps the lyrics page and readable text", () => {
	const textOn = color => createLyricsBackgroundStyles({ isColorLight, getVisualSettings: () => ({ "solid-background-color": color }) })
		.computeBaseLyricsStyleVariables({ effectiveBackgroundMode: "solid-background", colors: {} })["--lyrics-color-active"];
	assert.equal(textOn("#ffffff"), "black");
	assert.equal(textOn("#fff8e1"), "black");
	assert.equal(textOn("#1e3a8a"), "white");
});

test("a light colour that the video covers leaves the lyrics light", () => {
	const visual = { "solid-background-color": "#e6c85a", "background-brightness": 100 };
	const styles = createLyricsBackgroundStyles({ isColorLight, getVisualSettings: () => visual });
	for (const effectiveBackgroundMode of ["solid-background", "colorful"]) {
		const textOn = shouldUseVideoBackground => getLyricsPageRenderStyles({
			visual, state: { colors: { background: "rgb(230, 200, 90)" } }, effectiveBackgroundMode, shouldUseVideoBackground,
			...styles, shouldReduceMotion: () => false,
		}).styleVariables;
		assert.equal(textOn(false)["--lyrics-color-active"], "black", effectiveBackgroundMode);
		assert.equal(textOn(true)["--lyrics-color-active"], "white", effectiveBackgroundMode);
		assert.equal(textOn(true)["--lyrics-color-inactive"], "rgba(255, 255, 255, 0.4)", effectiveBackgroundMode);
	}
});
