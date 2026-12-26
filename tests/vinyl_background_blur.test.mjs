import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";

const source = readFileSync(new URL("../src/features/player/VinylPlayerMode.js", import.meta.url), "utf8");

// backdrop-filter: blur(0px) looks like no filter, but the compositor still copies the whole
// window for it on every frame the record turns.
test("the LP view has a backdrop filter only when a background blur is set", () => {
    const rule = /\.fullscreen-vinyl-overlay\.is-presentation-vinyl \{([^}]*)\}/.exec(readPcStylesheet())[1];
    assert.match(rule, /backdrop-filter: var\(--iv-vinyl-background-filter, none\);/);
    assert.doesNotMatch(rule, /blur\(/);
    const expression = /"--iv-vinyl-background-filter": (.+)/.exec(source)[1];
    const filter = new Function("backgroundBlur", "return " + expression);
    assert.equal(filter(0), "none");
    assert.equal(filter(12), "blur(12px)");
});
