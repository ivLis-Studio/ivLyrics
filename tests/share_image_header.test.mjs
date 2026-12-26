import assert from "node:assert/strict";
import test from "node:test";
import { drawHeader } from "#ivlyrics/features/share/shareImageArtwork.mjs";
import { DEFAULT_SETTINGS, PRESETS } from "#ivlyrics/features/share/shareImagePresets.mjs";

const title = "Piano Sonata No. 14 in C-Sharp Minor, Op. 27 No. 2: I. Adagio sostenuto (Remastered)";
const artist = "A Pianist, Another Pianist, The Orchestra of a Large City, The Other Orchestra of the Same City";

/** Records where text lands, each letter half as wide as the font is high. */
const createContext = () => {
  const texts = [];
  return new Proxy({ texts, fillText(text, x, y, maxWidth = Infinity) {
    const width = Math.min(text.length * Number.parseFloat(this.font.match(/([\d.]+)px/)[1]) / 2, maxWidth);
    const left = this.textAlign === "center" ? x - width / 2 : x;
    texts.push({ text, left, right: left + width });
  } }, { get: (target, key) => key in target ? target[key] : () => {} });
};

test("a long title and artist stay on the image in every template, with and without the cover", () => {
  const width = 800;
  for (const [name, preset] of Object.entries(PRESETS)) {
    for (const showCover of [true, false]) {
      const settings = { ...DEFAULT_SETTINGS, ...preset.settings, showCover, showTrackInfo: true };
      const context = createContext();
      drawHeader(context, settings, showCover ? {} : null, title, artist, width, settings.padding, "sans-serif");
      assert.deepEqual(context.texts.map(({ text }) => text), [title, artist], name);
      for (const { left, right } of context.texts) {
        assert.ok(left >= settings.padding && right <= width - settings.padding, name + (showCover ? " with cover " : " ") + left + " to " + right);
      }
    }
  }
});
