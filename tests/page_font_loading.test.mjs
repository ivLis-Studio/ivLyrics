import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { loadPageFonts } from "../src/spicetify/pageStartup.mjs";

function createDocument() {
    const links = [];
    return {
        links,
        head: { appendChild: (link) => links.push(link) },
        createElement: (tag) => ({ tag }),
        getElementById: (id) => links.find((link) => link.id === id) ?? null,
    };
}

// Spotify loads style.css like its own page styles: the page opens on the load event of the
// <link>. An import delays that event, and a failed one turns it into an error that closes the page.
test("the stylesheet loads without waiting for another server", () => {
    assert.doesNotMatch(readPcStylesheet(), /@import/);
});

test("the page loads the stylesheet's font once, next to the chosen fonts", () => {
    const document = createDocument();
    const settings = { "font-family": "Pretendard Variable, Roboto", "original-font-family": "'Roboto'" };
    loadPageFonts(document, settings);
    loadPageFonts(document, settings);
    assert.deepEqual(document.links.map(({ tag, rel, href }) => [tag, rel, new URL(href).host]), [
        ["link", "stylesheet", "cdn.jsdelivr.net"],
        ["link", "stylesheet", "fonts.googleapis.com"],
    ]);
    assert.match(document.links[0].href, /pretendardvariable\.min\.css$/);
});

test("the font is loaded when no font is set", () => {
    const document = createDocument();
    loadPageFonts(document, {});
    assert.equal(document.links.length, 1);
    assert.match(document.links[0].href, /pretendard/);
});
