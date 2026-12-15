import assert from "node:assert/strict";
import test from "node:test";
import { createPronunciationPresentation } from "#ivlyrics/lyrics/createPronunciationPresentation.mjs";
import { createPronunciationRenderHarness, findByClass, makeJapaneseLine } from "./fixtures/karaoke-pronunciation-render.mjs";

const phonetic = "lyrics-lyricsContainer-LyricsLine-phonetic";
const translation = "lyrics-lyricsContainer-LyricsLine-translation";
const reading = "lyrics-karaoke-word-reading";
const gloss = "lyrics-karaoke-word-gloss";
const fill = "lyrics-phonetic-fill-unit--active";

async function renderSettled(harness, props) {
  harness.render(props);
  await harness.settle();
  return harness.render(props);
}

function setup(t) {
  const harness = createPronunciationRenderHarness();
  t.after(() => harness.dispose());
  return harness;
}

for (const surface of ["page", "fullscreen", "vinyl"]) {
  test(`Japanese ${surface} omits pronunciation only while word readings are rendered`, async t => {
    const h = setup(t);
    const props = { line: makeJapaneseLine(), surface };
    const pending = h.render(props);
    assert.equal(findByClass(pending, fill).length, 1, "show the fill while readings load");
    const loaded = await renderSettled(h, props);
    assert.deepEqual(findByClass(loaded, reading).map(node => node.children[0]), ["omoi", "mo", "shinai", "karu", "i", "kotoba"]);
    assert.equal(findByClass(loaded, gloss).length, 6);
    assert.match(JSON.stringify(loaded), /"type":"rt"/, "furigana stays mounted");
    assert.equal(findByClass(loaded, phonetic).length, 0);
    assert.equal(findByClass(loaded, translation).length, 1);

    h.settings.readingMode = null;
    const glossOnly = h.render({ ...props, settingsRevision: 1 });
    assert.equal(findByClass(glossOnly, reading).length, 0);
    assert.equal(findByClass(glossOnly, gloss).length, 6);
    assert.equal(findByClass(glossOnly, fill).length, 1, "restore fill in the same render");
  });
}

for (const surface of ["page", "fullscreen", "vinyl"]) {
  test(`each ${surface} vocal keeps its own pronunciation and fill`, async t => {
    const h = setup(t);
    const line = makeJapaneseLine();
    const lead = { ...line, phonetic: line.phoneticText, translation: line.text2 };
    const backing = makeJapaneseLine(["おも"], "omo");
    // Both voices are singing at the probe position.
    backing.endTime = backing.syllables[0].endTime = backing.phoneticUnits[0].endTime = 1600;
    const background = { ...backing, phonetic: backing.phoneticText, translation: "Heavy" };
    const tree = await renderSettled(h, { line: { ...line, vocals: { lead, background: [background] } }, surface });
    const rows = findByClass(tree, "lyrics-karaoke-part");
    assert.equal(rows.length, 2);
    for (const row of rows) {
      const wrapper = row.children[0];
      assert.equal(wrapper.props.className, "lyrics-vocal-main");
      assert.equal(wrapper.props["data-karaoke-vocal-row-index"], undefined);
      assert.equal(wrapper.children.length, 1);
      assert.equal(findByClass(wrapper, "lyrics-karaoke-line").length, 1);
    }
    assert.equal(findByClass(rows[0], reading).length, 6);
    assert.equal(findByClass(rows[0], phonetic).length, 0);
    assert.equal(findByClass(rows[1], reading).length, 0);
    assert.equal(findByClass(rows[1], phonetic).length, 1);
    assert.equal(findByClass(rows[1], fill).length, 1);
    assert.equal(findByClass(tree, translation).length, 2);
  });
}

test("text-run character readings keep available pronunciation fill", async t => {
  const h = setup(t);
  const joiningScriptLine = makeJapaneseLine(["مرحبا", "思い"]);
  const charReadings = new Map([[0, "mar"]]);
  const textRun = await renderSettled(h, { line: joiningScriptLine, charReadings });
  assert.equal(findByClass(textRun, "is-text-run").length, 1);
  assert.equal(findByClass(textRun, "has-char-readings").length, 1);
  assert.equal(findByClass(textRun, "has-word-stack-readings").length, 0);
  assert.equal(findByClass(textRun, reading).length, 0);
  assert.equal(findByClass(textRun, fill).length, 1);

});

test("word karaoke without annotations and character karaoke keep pronunciation fill", async t => {
  const h = setup(t);
  h.settings.readings = false;
  h.settings.glosses = false;
  const line = makeJapaneseLine();
  for (const karaokeRenderGranularity of ["word", "character"]) {
    const tree = await renderSettled(h, { line, karaokeRenderGranularity });
    assert.equal(findByClass(tree, reading).length, 0);
    assert.equal(findByClass(tree, fill).length, 1);
  }
});

test("pronunciation-first keeps its original-text subtitle without word readings", async t => {
  const h = setup(t);
  const source = makeJapaneseLine();
  const [line] = createPronunciationPresentation().applyToLines([source], { karaoke: true });
  const tree = await renderSettled(h, { line });
  assert.equal(line.pronunciationFirst, true);
  assert.equal(findByClass(tree, reading).length, 0);
  assert.equal(findByClass(tree, phonetic)[0]?.props.dangerouslySetInnerHTML?.__html, source.text);
});

test("a partial word reading replaces a plain pronunciation row for that line only", async t => {
  const h = setup(t);
  const line = makeJapaneseLine(["思い", "未知"]);
  delete line.phoneticUnits;
  const props = { line };
  assert.equal(findByClass(h.render(props), phonetic).length, 1);
  const loaded = await renderSettled(h, props);
  assert.equal(findByClass(loaded, reading).length, 1);
  assert.equal(findByClass(loaded, phonetic).length, 0);
});
