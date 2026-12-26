import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { createSettingsModalCss } from "../src/features/settings/SettingsStyles.js";

// Spotify sets <html dir="rtl"> in Arabic, Hebrew and other right-to-left languages.
const css = readPcStylesheet() + createSettingsModalCss("ivLyrics");
const directions = css.replace(/\/\*[\s\S]*?\*\//g, "").split("}").flatMap(rule => {
    const [selectors, body = ""] = rule.split("{").slice(-2);
    const value = /(?:^|[\s;])direction:\s*(ltr|rtl)/.exec(body)?.[1];
    return value ? [[selectors.split(/[,\s()]+/), value]] : [];
});
const directionOf = name => directions.findLast(([names]) => names.includes(name))?.[1];

test("the fullscreen columns keep the sides the lyrics region is measured for", () => {
    const main = /\n\.lyrics-lyricsContainer-LyricsContainer\.fullscreen-active \{([^}]*)\}/.exec(css)[1];
    assert.match(main, /\bdirection: ltr;/);
    assert.match(css, /\.fullscreen-active\.layout-reversed \{\s*direction: rtl;\s*\}/);
    assert.match(css, /:root:dir\(rtl\) \.lyrics-lyricsContainer-LyricsContainer\.fullscreen-active:not\(\.layout-reversed\)>\* \{\s*direction: rtl;/);
});

test("controls that are measured from the left are laid out from the left", () => {
    for (const name of [
        ".fullscreen-player-controls", ".fullscreen-progress-standalone", ".fullscreen-lyrics-progress",
        ".fullscreen-tv-controls", ".fullscreen-tv-progress",
        ".ivl-tb-offset-quick", ".ivl-tb-range", ".settings-seg", ".settings-range", ".settings-scrub",
    ]) assert.equal(directionOf(name), "ltr", name);
});
