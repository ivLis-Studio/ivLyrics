import assert from "node:assert/strict";
import test from "node:test";
import { createLyricsPageRenderer } from "../src/lyrics/createLyricsPageRenderer.mjs";
import { createLyricsUnavailableView } from "../src/lyrics/lyricsUnavailableView.mjs";
import { createPageLyricsLoadPresentation } from "../src/lyrics/pageLyricsLoadPresentation.mjs";
import { buildLyricsLoadingState } from "../src/lyrics/pageLyricsLoadState.mjs";

const react = {
  Fragment: Symbol("Fragment"),
  createElement: (type, props, ...children) => ({ type, props, children }),
  memo: component => component,
};
const translate = key => key;
const { LyricsUnavailableView } = createLyricsUnavailableView({ react, translate });
const renderPage = createLyricsPageRenderer({
  react, LyricsUnavailableView, getMarketplacePage: () => null,
  CreditFooter: Symbol("CreditFooter"), UnsyncedLyricsPage: Symbol("UnsyncedLyricsPage"),
});
const prepare = createPageLyricsLoadPresentation({ detectLanguage: () => "en" });
const uri = "spotify:track:instrumental";
const prepareResult = result => prepare({
  state: { uri },
  resolveLyricsForMode: raw => raw.unsynced,
}, { info: { uri }, mode: 2, resolved: { result } });

test("positive provider metadata or an exact legacy LRCLIB marker identifies a fully instrumental track", () => {
  const marker = { text: "♪ Instrumental ♪" };
  const positive = prepareResult({ uri, isInstrumental: true, unsynced: [marker] });
  const legacy = prepareResult({ uri, provider: "lrclib", unsynced: [marker] });
  for (const presentation of [positive, legacy]) {
    assert.equal(presentation.rawResult.isInstrumental, true);
    assert.equal(presentation.rawResult.error, undefined);
    assert.equal(presentation.hasLyrics, false);
    assert.deepEqual(presentation.patch.currentLyrics, []);
  }
  for (const result of [
    { uri, error: "No lyrics found" },
    { uri, error: "Network error", isInstrumental: true },
    { uri, provider: "local", unsynced: [marker] },
    { uri, provider: "lrclib", unsynced: [{ text: "I was instrumental" }] },
    { uri, provider: "lrclib", unsynced: [marker, { text: "Now we sing" }] },
  ]) {
    const presentation = prepareResult(result);
    assert.equal(presentation.rawResult.isInstrumental, false);
    assert.equal(presentation.rawResult.unsynced, result.unsynced ?? null);
    assert.equal(presentation.rawResult.error, result.error);
  }
  assert.equal(buildLyricsLoadingState({ info: { uri } }).isInstrumental, false);
});

test("the empty lyrics surface distinguishes an instrumental visual from ordinary unavailability", () => {
  function renderUnavailable(props) {
    const [element] = renderPage(props).children;
    assert.equal(element.type, LyricsUnavailableView);
    return element.type(element.props);
  }
  const instrumentalKey = "settingsAdvanced.instrumentalTrack.title";
  const message = view => view.children[0].children[0];
  const animationLabel = view => message(view).type(message(view).props).props["aria-label"];

  assert.equal(renderUnavailable({ instrumentalTrackVisual: "hidden" }), null);
  assert.equal(message(renderUnavailable({ instrumentalTrackVisual: "label" })), instrumentalKey);
  assert.equal(animationLabel(renderUnavailable({ instrumentalTrackVisual: "wave" })), instrumentalKey);
  assert.equal(animationLabel(renderUnavailable({})), "messages.noLyrics");
  assert.equal(message(renderUnavailable({ instrumentalTrackVisual: "hidden", isLoading: true })).type, "svg");
});
