import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";

// style.css stays loaded on every Spotify page once the lyrics page was open.
const css = readPcStylesheet().replace(/\/\*[\s\S]*?\*\//g, "").replace(/@(?:-webkit-)?keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
const selectors = [...css.matchAll(/([^{};]+)\{/g)]
    .map(([, text]) => text.trim())
    .filter((text) => !text.startsWith("@"))
    .flatMap((text) => text.split(/,(?![^(]*\))/))
    .map((text) => text.trim());

test("no rule matches the elements of Spotify, a theme or another extension by a common name", () => {
    assert.ok(selectors.length > 2000);
    const common = /^(?:\.(?:container|row|hide|show|hidden|active|title|button|modal|overlay|main-[\w-]+)|[a-z][a-z0-9]*|\*)(?::{1,2}[\w-]+)*$/;
    // A selector is common when every part of it is.
    const found = selectors.filter((selector) => selector.split(/[\s>+~]+/).every((part) => common.test(part)));
    assert.deepEqual(found, [".main-content-view"], "the parent of the page in older Spotify versions");
});

test("the shared names still work inside the lyrics view", () => {
    assert.match(css, /:where\(\.lyrics-lyricsContainer-LyricsContainer\) \.hidden \{\s*display: none !important;/);
    assert.match(css, /:where\(\[class\*="lyrics-"\], \[class\*="ivl-"\]\) ruby rt \{/);
});
