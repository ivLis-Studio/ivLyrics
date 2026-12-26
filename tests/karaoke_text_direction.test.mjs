import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { getKaraokeDirectionRuns, getKaraokeTextDirection } from "../src/lyrics/karaokeTextDirection.mjs";
import { createKaraokeTextRenderer } from "../src/lyrics/karaokeTextRenderer.mjs";
import { KaraokeWordTiming } from "../src/lyrics/karaokeWordTiming.mjs";
import { createPanelLyricLineStyles } from "../src/lyrics/panelLyricLineStyles.mjs";
import { createPanelLyricLines } from "../src/lyrics/panelLyricLines.mjs";

const ARABIC = "يا ليل يا عين";
const HEBREW = "כל הלילה";
const cut = (text) => Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), ({ segment }, index) =>
  ({ text: segment, char: segment, startTime: index * 100, endTime: index * 100 + 100 }));
const react = {
  memo: (component) => component, useMemo: (compute) => compute(), useRef: (current) => ({ current }), useEffect() {}, useLayoutEffect() {},
  createElement: (type, props, ...children) => typeof type === "function" ? type({ ...props, children }) : { type, props: { ...props }, children },
};

// Reads a line as [direction, ...parts]. Words that the browser must keep on
// one row are arrays without a direction.
const readParts = (children) => children.flat(Infinity).filter(Boolean).map((node) => {
  const name = node.props.className ?? "";
  if (/text-run-(segment|space)/.test(name)) return node.props["data-outline-text"] ?? node.children.flat(Infinity).join("");
  return [...(node.props.dir ? [node.props.dir] : []), ...readParts(node.children)];
});

const { buildKaraokeTextRunElements, shouldPreferKaraokeWhitespaceWrap } = createKaraokeTextRenderer({
  react, getKaraokeKindClassParts: () => [], getKaraokeInlineSpeakerClass: () => "", getKaraokeSpeakerStyle: () => ({}),
  splitKaraokeGraphemes: Array.from, buildSharedWordSegments: KaraokeWordTiming.buildTimedSegments, applyKaraokeFillCorrectionCurve: Number,
  motion: { getKaraokeBounceValues: () => ({ active: false, offsetY: 0, scale: 1, glow: 0 }) },
});
const readPage = (text) => [getKaraokeTextDirection(text), ...readParts(buildKaraokeTextRunElements(
  cut(text), 0, false, false, getKaraokeTextDirection(text), false, true, null, null, new Map(), false, null, null, shouldPreferKaraokeWhitespaceWrap(text),
))];

const PanelLine = createPanelLyricLines({
  react, host: new EventTarget(), readPlaybackPosition: () => 0,
  lineStyles: createPanelLyricLineStyles({
    react, getVisualSetting: (_key, fallback) => fallback, isPanelMotionReduced: () => false, getSpeakerColors: () => null,
  }),
  getVocalRowsFromLine: () => [], getInterludeInfo: () => ({ isInterlude: false }), buildSharedWordSegments: KaraokeWordTiming.buildTimedSegments,
});
const readPanel = (text) => {
  const line = PanelLine({ line: { text, syllables: cut(text) }, isActive: true }).children[0];
  return [line.props.dir, ...readParts(line.children)];
};

test("right-to-left lines keep their reading order, so their first words are on the first row", () => {
  const expected = ["rtl", "يا", " ", "ليل", " ", "يا", " ", "عين"];
  assert.deepEqual(readPage(ARABIC), expected);
  assert.deepEqual(readPanel(ARABIC), expected);
  const styles = readPcStylesheet();
  assert.match(styles, /\.lyrics-karaoke-line\.is-text-run \{[^}]*unicode-bidi: isolate;/, "plaintext would ignore the direction of the line");
  assert.match(styles, /\.lyrics-karaoke-line\.is-rtl \{\s*direction: rtl;/);
});

test("phrases in the other direction keep their own word order", () => {
  for (const read of [readPage, readPanel]) {
    assert.deepEqual(read("يا ليل my baby love يا عين حبيبي"), [
      "rtl", "يا", " ", "ليل", " ", ["ltr", "my", " ", "baby", " ", "love"], " ", "يا", " ", "عين", " ", "حبيبي",
    ]);
    assert.deepEqual(read("I will always say يا ليل to you"), [
      "ltr", "I", " ", "will", " ", "always", " ", "say", " ", ["rtl", "يا", " ", "ليل"], " ", "to", " ", "you",
    ]);
  }
});

test("a number stays in one piece and follows the letters before it", () => {
  for (const read of [readPage, readPanel]) {
    assert.deepEqual(read("سنة 1998 يا ليل"), ["rtl", "سنة", " ", "1998", " ", "يا", " ", "ليل"]);
    assert.deepEqual(read("يا ليل room 24 يا"), ["rtl", "يا", " ", "ليل", " ", ["ltr", "room", " ", "24"], " ", "يا"]);
  }
  const segments = (text) => KaraokeWordTiming.buildTimedSegments(cut(text)).filter(({ type }) => type === "text").map(({ text: part }) => part);
  assert.deepEqual(segments("ב 12:30, 7"), ["ב", "12:30", ",", "7"]);
  assert.deepEqual(segments("작은 24"), ["작", "은", "2", "4"], "other lines keep one unit per character");
  const [first] = getKaraokeDirectionRuns([{ text: "99" }, { text: " " }, { text: "כל" }], "rtl");
  assert.deepEqual(first, { start: 0, end: 3, direction: null });
});

test("letters of one word stay on one row in scripts that mark words with spaces", () => {
  const hebrew = ["rtl", ["כ", "ל"], " ", ["ה", "ל", "י", "ל", "ה"]];
  assert.deepEqual(readPage(HEBREW), hebrew);
  assert.deepEqual(readPanel(HEBREW), hebrew);
  for (const text of ["तुम्हारे बिना ज़िंदगी", "উন্মাদ ভালোবাসা", "கண்களில் நான்"]) {
    const words = readPage(text).slice(1).filter((part) => part !== " ").map((part) => [part].flat().join(""));
    assert.deepEqual(words, text.split(" "));
  }
  const thai = readPage("สวัสดี ที่รัก").slice(1);
  assert.ok(thai.length > 3 && thai.every((part) => typeof part === "string"), "Thai puts no space between words and may break inside a group");
});
