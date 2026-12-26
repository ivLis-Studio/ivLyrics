import assert from "node:assert/strict";
import test from "node:test";
import { isColorLight } from "#ivlyrics/core/colorLightness.mjs";
import { createLyricsBackgroundStyles } from "#ivlyrics/lyrics/lyricsBackgroundStyles.mjs";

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
