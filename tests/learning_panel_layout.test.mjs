import assert from "node:assert/strict";
import test from "node:test";
import { injectLearningModeStyles } from "../src/features/learning/studyStyles.mjs";

let css = "";
injectLearningModeStyles({
    getElementById: () => null,
    createElement: () => ({ set textContent(value) { css = value; } }),
    head: { appendChild() {} },
});
const [wide, narrow] = css.split("@media (max-width: 860px) {");
const rule = (source, selector) => source.split(selector + " {").at(-1).split("}")[0];

test("the learning panel's controls can be scrolled into view in a low window", () => {
    assert.match(rule(wide, "\n.ivlyrics-study-rail"), /overflow-y: auto;/);
});

test("the lesson keeps a readable height below the tabs in a narrow window", () => {
    assert.match(narrow, /grid-template-rows: max-content minmax\(min\(420px, 100%\), 1fr\);/);
    assert.match(narrow, /grid-template-columns: minmax\(0, 1fr\);/, "the tab row must not widen the panel");
    assert.match(narrow, /overflow: hidden auto;/);
});
