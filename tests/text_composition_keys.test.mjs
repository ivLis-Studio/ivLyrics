import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { createSettingsFontControls } from "../src/features/settings/settingsFontControls.mjs";
import { createSettingsPresetsPanel } from "../src/features/settings/settingsPresetsPanel.mjs";
import { bundleFixtureImports } from "./fixtures/legacy-page-source.mjs";
import { createDomHarness } from "./fixtures/playbar_harness.mjs";

// Japanese and Chinese input accept a word with Enter. Korean input on macOS
// sends that Enter twice: once for the word and once for the field.
const composing = [
  { key: "Enter", nativeEvent: { key: "Enter", isComposing: true } },
  { key: "Enter", keyCode: 229, nativeEvent: { key: "Enter", keyCode: 229 } },
];
const enter = { key: "Enter", keyCode: 13, nativeEvent: { key: "Enter", keyCode: 13, isComposing: false } };

const createElement = (type, props, ...children) => ({ type, props: { ...props, children } });
const elements = (node) => Array.isArray(node) ? node.flatMap(elements)
  : node && typeof node === "object" && "type" in node ? [node, ...elements(node.props.children)] : [];
const inputOf = (tree) => elements(tree).find((node) => node.type === "input").props;
const createReact = (readState = (initial) => initial) => ({
  createElement, Component: class {}, Fragment: "fragment",
  useState: (initial) => [readState(typeof initial === "function" ? initial() : initial), () => {}],
  useRef: (current) => ({ current }), useMemo: (compute) => compute(), useCallback: (callback) => callback,
  useEffect() {}, useLayoutEffect() {},
});

test("accepting a composed word does not save a preset", () => {
  const saved = [];
  const Panel = createSettingsPresetsPanel({
    react: createReact((value) => value === "" ? "歌詞" : value),
    store: {
      createSettingsPresetId: () => "id", loadSettingsPresets: () => [], captureSettingsPresetValues: () => ({}),
      saveSettingsPresets: (presets) => { saved.push(presets.map((preset) => preset.name)); return presets; },
      applySettingsPresetValues() {},
    },
    translate: () => "", confirm: () => true, notifyError: assert.fail, notifySuccess() {}, reloadSettings: assert.fail,
    formatSettingsPresetDate: String,
  });
  const { onKeyDown } = inputOf(Panel());
  composing.forEach((event) => onKeyDown(event));
  assert.deepEqual(saved, []);
  onKeyDown(enter);
  assert.deepEqual(saved, [["歌詞"]]);
});

test("accepting a composed word keeps the font field open", () => {
  const { SettingsFontPicker } = createSettingsFontControls({
    react: createReact((value) => value === false ? true : value),
    translate: () => "", getSettingsText: (_key, fallback) => fallback, SettingsUiIcon() {}, isSettingChanged: () => false,
  });
  const { onKeyDown } = inputOf(SettingsFontPicker({ value: "", label: "Font" }));
  const calls = [];
  const press = (event) => onKeyDown({ ...event, preventDefault: () => calls.push("prevent"), currentTarget: { blur: () => calls.push("blur") } });
  composing.forEach(press);
  assert.deepEqual(calls, []);
  press(enter);
  assert.deepEqual(calls, ["prevent", "blur"]);
});

test("accepting a composed word does not search LRCLIB for a half-typed name", () => {
  const { window, document, context } = createDomHarness();
  const createDomElement = document.createElement;
  document.createElement = (tag) => Object.assign(createDomElement(tag), { dataset: {}, style: {} });
  Object.assign(context, { localStorage: { getItem: () => null }, AbortController });
  let dialog;
  window.Spicetify = { ReactDOM: { render: (node) => { dialog = node; }, unmountComponentAtNode() {} } };
  vm.runInContext(bundleFixtureImports(
    'import { createLocalLyricsSearchDialog } from "#ivlyrics/app/toolbar/localLyricsSearchDialog.mjs";\nwindow.createDialog = createLocalLyricsSearchDialog;',
    "localLyricsSearchComposition",
  ), context);
  const searches = [];
  window.createDialog({
    react: createReact(), getOptionsText: (_key, fallback) => fallback, translate: () => "", notifyError: assert.fail,
    readLyricsManager: () => ({ getAddon: () => ({
      async searchCandidatesByQuery(query) { searches.push(query); return { candidates: [] }; },
    }) }),
  })({ trackInfo: { title: "夜に" }, onApplyLocalLyrics: assert.fail });
  const { onKeyDown } = inputOf(dialog.type(dialog.props));
  composing.forEach((event) => onKeyDown({ ...event, preventDefault() {} }));
  assert.deepEqual(searches, []);
  onKeyDown({ ...enter, preventDefault() {} });
  assert.deepEqual(searches, ["夜に"]);
});
