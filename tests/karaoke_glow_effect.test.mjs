import { createKaraokeHarnessFactory } from "./fixtures/karaoke-page-modules.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { KaraokeWordTiming } from "../src/lyrics/karaokeWordTiming.mjs";
import { getLyricsTypographyStyleVariables } from "../src/lyrics/lyricsTypography.mjs";

const css = readPcStylesheet().replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({ selectors: selectors.trim(), body }));

// The production renderer with the React doubles of the render cache test.
const harnessUrl = new URL("./karaoke_static_render_cache.test.mjs", import.meta.url);
const fixture = readFileSync(harnessUrl, "utf8");
const harnessSource = fixture.slice(fixture.indexOf("const currentSource ="), fixture.indexOf("test('vocal presence"))
	.replaceAll("import.meta.url", JSON.stringify(harnessUrl.href));
const { createHarness, makeLine } = createKaraokeHarnessFactory("assert", "execFileSync", "readFileSync", "vm", "KaraokeWordTiming",
	harnessSource + "\nreturn { createHarness, makeLine };")(assert, execFileSync, readFileSync, vm, KaraokeWordTiming);

const nodes = (tree, name) => Array.isArray(tree) ? tree.flatMap((child) => nodes(child, name))
	: tree && typeof tree === "object" ? [...(tree.props?.className?.split(" ").includes(name) ? [tree] : []), ...nodes(tree.children, name)] : [];
const copies = (tree) => nodes(tree, "lyrics-karaoke-glyph-fill").map(({ props }) => props["data-glow-text"]).filter((text) => text !== undefined);
const render = (line, locale = "en") => createHarness(undefined, { locale }).render(line, 1500);

// Drawn again in every frame, the shadows of one glowing line kept a processor core busy.
test("the glow breathes by fading copies of the letters, which are drawn once", () => {
	const start = css.indexOf("@keyframes ivlyrics-kind-glow {");
	const steps = [...css.slice(start, css.indexOf("\n}", start)).matchAll(/\{([^{}]*)\}/g)].map(([, body]) => body);
	assert.ok(steps.length >= 2);
	for (const step of steps) assert.match(step, /^\s*opacity: [^;]+;\s*$/);

	const breathing = rules.findIndex(({ body }) => body.includes("ivlyrics-kind-glow "));
	assert.match(rules[breathing].body, /will-change: opacity;/);
	const copy = " .lyrics-karaoke-glyph-fill[data-glow-text]::after";
	for (const selector of rules[breathing].selectors.split(",")) assert.ok(selector.trim().endsWith(copy), selector);

	// The rule that holds it in a paused song has to win.
	const weight = (selector) => (selector.replace(/:where\(:not\([^)]*\)\)/g, "").match(/[.[]/g) || []).length;
	const pause = rules.findIndex(({ selectors, body }) => selectors.endsWith(copy) && /animation-play-state: paused;/.test(body));
	assert.ok(pause > breathing);
	const paused = rules[pause].selectors.split(/,(?![^(]*\))/).at(-1);
	for (const selector of rules[breathing].selectors.split(",")) assert.ok(weight(selector) <= weight(paused), selector);
});

test("the sync editor, which draws no shadows, still shows a glow", () => {
	const editor = rules.find(({ body }) => body.includes("ivlyrics-kind-glow-brightness "));
	for (const place of [".ivlyrics-sync-stage-effect-preview", ".ivlyrics-sync-stage-part", ".ivlyrics-sync-kind-preview", ".lyrics-karaoke-char.ivlyrics-karaoke-range-style.glow"]) {
		assert.ok(editor.selectors.includes(place), place);
	}
});

test("only the letters of a glowing line have copies", () => {
	const line = makeLine("Hold the light");
	assert.deepEqual(copies(render(line)), []);
	assert.deepEqual(copies(render({ ...line, kind: "pulse" })), []);
	assert.equal(copies(render({ ...line, kind: "glow" })).join(""), "Holdthelight", "a space has nothing to show");
	// Connected scripts are drawn as whole words.
	const arabic = makeLine("مرحبا بالعالم");
	assert.deepEqual(copies(render(arabic, "ar")), []);
	assert.deepEqual(copies(render({ ...arabic, kind: "glow" }, "ar")), ["مرحبا", "بالعالم"]);
});

test("a glowing range inside another line has copies as well", () => {
	const line = makeLine("Hold the light", 1, true);
	for (const syllable of line.syllables) syllable.styleKind = "glow";
	assert.equal(copies(render(line)).join(""), "Holdthelight");
});

test("the outline of a text does not cover the sung part of a glowing line", () => {
	const glow = rules.filter(({ selectors, body }) => /\.glow\b/.test(selectors) && /text-shadow:\s*0 0 /.test(body));
	assert.equal(glow.length, 2);
	for (const { body } of glow) assert.doesNotMatch(body, /outline/);
});

test("only a glowing line in the colour of a singer is brightened by a filter", () => {
	const row = (line) => nodes(render(line), "lyrics-karaoke-line")[0].props.className.split(" ");
	const line = makeLine("Hold the light");
	assert.ok(!row({ ...line, kind: "glow", speaker: "" }).includes("has-colored-glow"));
	assert.ok(!row({ ...line, kind: "pulse", speaker: "MALE 1" }).includes("has-colored-glow"));
	assert.ok(row({ ...line, kind: "glow", speaker: "MALE 1" }).includes("has-colored-glow"));
	const [filtered] = rules.filter(({ selectors, body }) => /\.glow\b[^,]*\.lyrics-karaoke-line/.test(selectors) && body.includes("brightness("));
	for (const selector of filtered.selectors.split(",")) assert.ok(selector.trim().endsWith(".has-colored-glow"), selector);
});

test("the filter of a coloured glowing line includes the configured text shadow", () => {
	const settings = { "text-shadow-enabled": true, "text-shadow-blur": 4, "text-shadow-opacity": 50, "text-shadow-color": "#000000" };
	const on = getLyricsTypographyStyleVariables(settings);
	assert.match(on["--lyrics-row-drop-shadow"], /^drop-shadow\(0 0 4px /);
	assert.equal(on["--lyrics-row-drop-shadow"], on["--lyrics-text-drop-shadow"]);
	// "none" next to another filter would make the browser drop both.
	assert.ok(!("--lyrics-row-drop-shadow" in getLyricsTypographyStyleVariables({ ...settings, "text-shadow-enabled": false })));
	assert.match(css, /brightness\([^;]*\) var\(--lyrics-row-drop-shadow,\);/);
});
