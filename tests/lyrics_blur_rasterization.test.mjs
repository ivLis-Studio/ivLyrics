import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { createLyricsBackgroundStyles } from "#ivlyrics/lyrics/lyricsBackgroundStyles.mjs";
import { renderLyricsStaticBackground } from "#ivlyrics/lyrics/lyricsPageFullscreenView.mjs";

const css = readPcStylesheet();

// The selector of the rule whose declarations contain index.
function selectorAt(index) {
    const open = css.lastIndexOf("{", index);
    const start = Math.max(css.lastIndexOf("}", open - 1), css.lastIndexOf("{", open - 1)) + 1;
    return css.slice(start, open).replace(/\s+/g, " ").trim();
}

const react = { createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat().filter(Boolean) }) };
const { computeLyricsBackgroundStyle } = createLyricsBackgroundStyles({
    getVisualSettings: () => ({ "background-brightness": 60, "album-bg-blur": 20 }),
    isColorLight: () => false,
    getTrackArtwork: () => "https://i.scdn.co/image/artwork",
});
const coverStyle = computeLyricsBackgroundStyle({
    isSyncCreatorActive: false, isFADMode: false, effectiveBackgroundMode: "gradient-background",
    dynamicColors: null, colors: {},
});
const renderBackground = (options) => renderLyricsStaticBackground({
    react, shouldRenderStaticBackground: true, isSyncCreatorActive: false, effectiveBackgroundMode: "gradient-background",
    motionUsesTrackBackground: false, backgroundStyle: coverStyle, ...options,
});

// The compositor applies the filter of a layer again in every frame. The blur
// of an element inside a layer belongs to the picture of the layer instead,
// which is drawn once.
test("the artwork background rasterizes its blur once", () => {
    assert.equal(coverStyle.filter, "brightness(0.6) blur(20px)");
    const layer = renderBackground();
    assert.equal(layer.props.id, "ivLyrics-gradient-background");
    assert.equal(layer.props.style, undefined);
    const [picture] = layer.children;
    assert.equal(picture.props.className, "ivlyrics-still-background");
    assert.equal(picture.props.style, coverStyle);
    for (const property of ["willChange", "transform", "WebkitTransform", "backfaceVisibility", "WebkitBackfaceVisibility"]) {
        assert.equal(coverStyle[property], undefined, property + " would make a layer of the picture");
    }
    const rule = /^\.ivlyrics-still-background \{([^}]*)\}/m.exec(css);
    assert.ok(rule);
    assert.doesNotMatch(rule[1], /will-change|transform:|backface-visibility/);
});

test("a background that moves keeps its picture on the moving layer", () => {
    for (const options of [{ effectiveBackgroundMode: "blur-gradient-background" }, { motionUsesTrackBackground: true }]) {
        const layer = renderBackground(options);
        assert.equal(layer.props.style, coverStyle);
        assert.ok(layer.children.every(({ props }) => props.className !== "ivlyrics-still-background"));
    }
    assert.equal(renderBackground({ shouldRenderStaticBackground: false }), false);
});

test("fade blur is painted by each row's children, not by the moving row", () => {
    const uses = [...css.matchAll(/blur\(calc\(var\(--blur-index/g)];
    assert.equal(uses.length, 1);
    const childOfInactiveRow = / > \.lyrics-lyricsContainer-LyricsLine:not\(\.lyrics-lyricsContainer-LyricsLine-active\) > \*$/;
    for (const use of uses) assert.match(selectorAt(use.index), childOfInactiveRow);
    // Only the direct children read the row index; it still does not reach glyphs.
    const rule = /\.blur-enabled \.lyrics-lyricsContainer-SyncedLyrics\s+> \.lyrics-lyricsContainer-LyricsLine:not\(\.lyrics-lyricsContainer-LyricsLine-active\) > \* \{([^}]*)\}/.exec(css);
    assert.ok(rule);
    assert.match(rule[1], /--blur-index: inherit;/);
    assert.match(css, /@property --blur-index \{\s*syntax: "\*";\s*inherits: false;/);
});

test("browsing removes the fade blur from every line", () => {
    const rule = /\.blur-enabled \.lyrics-lyricsContainer-SyncedLyricsPage\.scrolling-active \.lyrics-lyricsContainer-SyncedLyrics\s+> \.lyrics-lyricsContainer-LyricsLine:not\(\.lyrics-lyricsContainer-LyricsLine-active\) > \* \{([^}]*)\}/.exec(css);
    assert.ok(rule);
    assert.equal(rule[1].trim(), "filter: none;");
});
