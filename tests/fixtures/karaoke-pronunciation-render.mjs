import { createLyricsRenderer } from "#ivlyrics/lyrics/Pages.js";
import { createVinylActiveLyricRenderer } from "#ivlyrics/features/player/createVinylActiveLyricRenderer.mjs";
import { createWordSupplementService } from "#ivlyrics/lyrics/createWordSupplementService.mjs";
import { registerWordSupplementService } from "#ivlyrics/lyrics/wordSupplementRuntime.mjs";
import { lyricsWordSegmenter } from "#ivlyrics/lyrics/LyricsWordSegmenter.js";
import { registerLyricFuriganaConverter } from "#ivlyrics/lyrics/lyricsTextRuntime.mjs";

const element = (type, props, ...children) => ({ type, props: props ?? {}, children });

export function createPronunciationRenderHarness() {
  const slotsByPath = new Map();
  const effects = [];
  let slots;
  let cursor;
  const unchanged = (before, after) =>
    before && after && before.length === after.length && after.every((value, index) => Object.is(value, before[index]));
  const react = {
    Fragment: Symbol("Fragment"),
    PureComponent: class {},

    createElement: element,
    memo: component => component,
    useMemo(build, deps) {
      const index = cursor++;
      if (!unchanged(slots[index]?.deps, deps)) slots[index] = { value: build(), deps };
      return slots[index].value;
    },
    useRef(initial) { return slots[cursor++] ??= { current: initial }; },
    useState(initial) {
      const state = (slots[cursor++] ??= { value: typeof initial === "function" ? initial() : initial });
      return [state.value, update => { state.value = typeof update === "function" ? update(state.value) : update; }];
    },
    useEffect(build, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (unchanged(previous?.deps, deps)) return;
      const effect = slots[index] = { deps };
      effects.push(() => { previous?.cleanup?.(); effect.cleanup = build(); });
    },
  };
  react.useCallback = (callback, deps) => react.useMemo(() => callback, deps);
  react.useLayoutEffect = react.useEffect;


  const settings = { readingMode: "gemini_romaji", readings: true, glosses: true };
  const reading = new Map([
    ["思い", "omoi"], ["も", "mo"], ["しない", "shinai"], ["軽", "karu"], ["い", "i"], ["言葉", "kotoba"],
  ]);
  const gloss = new Map([
    ["思い", "thinking"], ["も", "even"], ["しない", "do not"], ["軽", "light"], ["い", "[adjective]"], ["言葉", "words"],
  ]);
  registerWordSupplementService({
    getSourceLanguage: () => "ja",
    resolveSourceLanguage: () => "ja",
    isSuitableSourceLanguage: lang => lang === "ja",
    getWordUnits: createWordSupplementService({}).getWordUnits,
    getLineKey: line => String(line.startTime),
    resolveReadingMode: () => settings.readingMode,
    isGlossModeActive: () => settings.glosses,
    isAiCoolingDown: () => true,
    getWordReadings: async units => units.map(unit => settings.readings ? reading.get(unit.surface) ?? "" : ""),
    getWordGlosses: async units => units.map(unit => gloss.get(unit.surface) ?? ""),
  });
  const window = { Utils: { getDetectedLanguage: () => "ja" }, addEventListener() {}, removeEventListener() {} };
  const document = { addEventListener() {}, removeEventListener() {} };
  registerLyricFuriganaConverter(window, { isAvailable: () => true });
  const config = { visual: { "furigana-enabled": true } };
  const spicetify = { Player: { getProgress: () => 1350 } };
  const utils = {
    applyFuriganaIfEnabled: text => text.replace("思", "<ruby>思<rt>おも</rt></ruby>"),
    formatLyricLineToCopy: text => text,
    getTrackSyncOffset: () => 0,
  };
  const { lyricRendererPrimitives } = createLyricsRenderer({
    react, window, document, spicetify, config, i18n: { t: key => key },
    localStorage: { getItem: () => null },
    getUtils: () => utils,
    services: {
      getWordSegmenter: () => lyricsWordSegmenter,
      getLyricsService: () => null,
      getSpeakerColors: () => null,
      readPlayerTrackUri: () => "spotify:track:fixture",
      publishCompatibility() {},
      reportWordStackDebug() {},
    },
  });
  const { LyricsLineBlock } = lyricRendererPrimitives;
  const Vinyl = createVinylActiveLyricRenderer({
    react, primitives: lyricRendererPrimitives, browser: window,
    getVisualSettings: () => config.visual, isFuriganaReady: () => true, getLyricsLocale: () => "ja",
  });

  const resolve = (node, path = "root") => {
    if (Array.isArray(node)) return node.flatMap((child, index) => resolve(child, path + "." + index));
    if (node == null || typeof node === "boolean") return [];
    if (typeof node !== "object") return [node];
    const { type, props, children } = node;
    if (typeof type === "function") {
      const componentPath = path + ":" + type.name + ":" + (props.key ?? "");
      if (!slotsByPath.has(componentPath)) slotsByPath.set(componentPath, []);
      slots = slotsByPath.get(componentPath);
      cursor = 0;
      return resolve(type({ ...props, children: children.length === 1 ? children[0] : children }), componentPath);
    }
    const renderedChildren = resolve(children, path);
    return type === react.Fragment ? renderedChildren : [{ type, props, children: renderedChildren }];
  };

  return {
    settings,
    dispose() {
      for (const slots of slotsByPath.values()) for (const slot of slots) slot?.cleanup?.();
      registerWordSupplementService(null);
    },
    render({ line, surface = "page", ...overrides }) {
      const className = "lyrics-lyricsContainer-LyricsLine lyrics-lyricsContainer-LyricsLine-active";
      const common = { isKara: true, karaokeRenderGranularity: "word" };
      const target = surface === "vinyl"
        ? element("div", { className: "fullscreen-vinyl-overlay" },
          element("div", { className: "fullscreen-vinyl-active-lyric" },
            element(Vinyl, { ...common, lyrics: [line], positionOverride: 1350, ...overrides })))
        : element("div", { className: "lyrics-lyricsContainer-LyricsContainer" + (surface === "fullscreen" ? " fullscreen-active fullscreen-page-ui" : "") },
          element("div", { className: "lyrics-lyricsContainer-SyncedLyricsPage is-karaoke" },
            element("div", { className: "lyrics-lyricsContainer-SyncedLyrics" },
              element(LyricsLineBlock, {
                ...common, className, mainText: line.text, line, subText: line.phoneticText, subText2: line.text2,
                position: 1350, isActive: true, ...overrides,
              }))));
      return resolve(target)[0];
    },
    async settle() {
      effects.splice(0).forEach(effect => effect());
      await Promise.resolve();
    },
  };
}

export function makeJapaneseLine(words = ["思い", "も", "しない", "軽", "い", "言葉"], phoneticText = "omoimo shinai ke i kotoba") {
  const syllables = words.map((text, index) => ({ text, startTime: 1000 + index * 300, endTime: 1300 + index * 300 }));
  return {
    startTime: 1000, endTime: syllables.at(-1).endTime, karaokeGranularity: "word",
    text: words.join(""), phoneticText, text2: "Words I never expected, so light", syllables,
    phoneticUnits: [{ text: phoneticText, startTime: 1000, endTime: syllables.at(-1).endTime }],
  };
}

export function findByClass(tree, className) {
  if (!tree || typeof tree !== "object") return [];
  return [
    ...(tree.props.className?.split(" ").includes(className) ? [tree] : []),
    ...tree.children.flatMap(child => findByClass(child, className)),
  ];
}
