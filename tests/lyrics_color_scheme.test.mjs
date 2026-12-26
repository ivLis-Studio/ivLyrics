import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { isColorLight } from "#ivlyrics/core/colorLightness.mjs";
import { createLyricsColorScheme } from "#ivlyrics/lyrics/lyricsColorScheme.mjs";

const DARK_TEXT = "#121212", LIGHT_TEXT = "#ffffff";
function setup(main, solid = "#1e3a8a") {
	const view = { main, solid, reads: 0 };
	const getSchemeOverride = createLyricsColorScheme({
		readMainColor: () => { view.reads++; return view.main; },
		readSolidColor: () => view.solid,
		isColorLight,
	});
	view.text = (backgroundMode, albumColor, trackUri = "a") =>
		getSchemeOverride({ backgroundMode, albumColor, trackUri })["--spice-text"] ?? "scheme";
	view.surfaceText = (backgroundMode) => getSchemeOverride({ backgroundMode })["--iv-dark-surface-text"] ?? "inherited";
	return view;
}

test("a dark scheme keeps its own colours on every dark background", () => {
	const view = setup("#121212");
	for (const mode of ["none", "gradient-background", "blur-gradient-background", "video-background", "solid-background"]) {
		assert.equal(view.text(mode), "scheme", mode);
	}
	assert.equal(view.text("colorful", "rgb(20, 40, 80)"), "scheme");
});

test("a light scheme gets light text on the darkened album cover, gradient and video", () => {
	const view = setup("#fafafa");
	for (const mode of ["gradient-background", "blur-gradient-background", "video-background"]) {
		assert.equal(view.text(mode), LIGHT_TEXT, mode);
	}
	assert.equal(view.text("none"), "scheme", "without a background the scheme's own page is behind the text");
});

test("titles and controls follow the brightness of a single colour, like the lyrics", () => {
	assert.equal(setup("#fafafa", "#1e3a8a").text("solid-background"), LIGHT_TEXT);
	assert.equal(setup("#fafafa", "#ffffff").text("solid-background"), "scheme");
	assert.equal(setup("#121212", "#ffffff").text("solid-background"), DARK_TEXT);
	assert.equal(setup("#121212").text("colorful", "rgb(240, 230, 210)"), DARK_TEXT);
	assert.equal(setup("#fafafa").text("colorful", undefined), "scheme", "the album colour is not known yet");
});

test("the playlist menu and the next song keep light text on their dark surface", () => {
	assert.equal(setup("#121212").surfaceText("gradient-background"), "inherited");
	assert.equal(setup("#fafafa").surfaceText("gradient-background"), "inherited", "the text around them is light too");
	assert.equal(setup("#121212", "#ffffff").surfaceText("solid-background"), LIGHT_TEXT);
	assert.equal(setup("#fafafa", "#ffffff").surfaceText("solid-background"), LIGHT_TEXT);
	assert.equal(setup("#fafafa").surfaceText("none"), LIGHT_TEXT);
	assert.match(readPcStylesheet(), /\.fullscreen-next-track,\s+\.fullscreen-playlist-popover \{\s+--spice-text: var\(--iv-dark-surface-text, inherit\);\s+--spice-subtext: var\(--iv-dark-surface-subtext, inherit\);/);
});

test("the install button and links of the marketplace take the text colour of the page", () => {
	const styles = readPcStylesheet();
	for (const selector of [".ivlyrics-marketplace-btn-install", ".ivlyrics-marketplace-md a"]) {
		const [rule] = styles.slice(styles.indexOf("\n" + selector + " {")).split("}");
		assert.match(rule, /[^-]color: (?:var\(--spice-text\)|rgba\(var\(--spice-rgb-text\), [\d.]+\));/, selector);
		assert.doesNotMatch(rule, /#fff|255, 255, 255|248, 250, 252/, selector);
	}
});

test("the scheme is read once per song", () => {
	const view = setup("#fafafa");
	for (let index = 0; index < 5; index++) view.text("gradient-background");
	assert.equal(view.reads, 1);
	view.main = "#121212";
	assert.equal(view.text("gradient-background", undefined, "b"), "scheme");
	assert.equal(view.reads, 2);
});
