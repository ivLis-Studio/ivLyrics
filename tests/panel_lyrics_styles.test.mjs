import assert from "node:assert/strict";
import test from "node:test";
import { createPanelLyricsStyles } from "#ivlyrics/lyrics/panelLyricsStyles.mjs";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";

function render(settings = {}) {
	const nodes = [], inline = {};
	const styles = createPanelLyricsStyles({
		document: {
			getElementById: id => nodes.find(node => node.id === id) ?? null,
			createElement: () => ({}),
			head: { appendChild: node => nodes.push(node) },
			documentElement: { style: { setProperty: (name, value) => { inline[name] = value; } } },
		},
		readSetting: (key, fallback) => settings[key.replace("ivLyrics:visual:panel-lyrics-", "")] ?? fallback,
		activeBodyClass: "active", transitionDurationMs: 280, supportsLinearEasing: false, applySpeakerColors() {}, debug() {},
	});
	styles.injectStyles();
	styles.updateCSSVariables();
	return { css: nodes.find(node => node.textContent).textContent, inline };
}

test("font and size settings cannot add rules to the stylesheet of the window", () => {
	const escape = "} .Root__top-container { display: none; } :root { --x: 1 /*";
	const rules = render().css.split("{").length;
	for (const name of ["font-family", "original-font", "phonetic-font", "translation-font", "width", "original-size", "phonetic-size",
		"translation-size", "original-outline-width", "original-outline-color", "translation-outline-color"]) {
		const { css, inline } = render({ [name]: "2" + escape, "original-outline-width": name.endsWith("color") ? 2 : undefined });
		assert.equal(css.split("{").length, rules, name);
		assert.equal(css.split("/*").length, render().css.split("/*").length, name);
		assert.doesNotMatch(Object.values(inline).join(), /[{};]/, name);
	}
});

test("ordinary font lists and sizes reach the stylesheet unchanged", () => {
	const font = "'Noto Sans KR', \"Zen Maru Gothic\", Arial";
	const { css } = render({ "original-font": font, "original-size": 31, "original-outline-width": 2, "original-outline-color": "rgba(1, 2, 3, 0.5)" });
	assert.ok(css.includes(`--ivlyrics-panel-original-font: ${font}, 'Pretendard Variable', Pretendard,`));
	assert.ok(css.includes("--ivlyrics-panel-original-size: 31px;"));
	assert.match(css, /--ivlyrics-panel-original-outline-shadow: [^;]*rgba\(1, 2, 3, 0\.5\)/);
});

test("each line of a lyric finds its own base direction, so punctuation ends it", () => {
	const plaintext = (css, selector) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].some(([, selectors, body]) =>
		selectors.split(",").some(name => name.trim() === selector) && /unicode-bidi:\s*plaintext/.test(body));
	const panel = render().css;
	for (const kind of ["text", "phonetic", "translation"]) assert.ok(plaintext(panel, ".ivlyrics-panel-line-" + kind), kind);
	const page = readPcStylesheet().replace(/\/\*[\s\S]*?\*\//g, "");
	for (const kind of ["phonetic", "translation"]) assert.ok(plaintext(page, ".lyrics-lyricsContainer-LyricsLine-" + kind), kind);
});
