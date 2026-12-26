import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { createNoticeSystem } from "../src/app/NoticeSystem.js";
import { readSetupWizardFixture } from "./fixtures/legacy-page-source.mjs";
import { createDomHarness } from "./fixtures/playbar_harness.mjs";

// React 19 no longer has ReactDOM.render. Spotify decides which React is there.
const renderers = (log) => ({
  "render only": { render: (node, container) => log.push([container, node]), unmountComponentAtNode: () => log.push("unmount") },
  "createRoot only": { createRoot: (container) => ({ render: (node) => log.push([container, node]), unmount: () => log.push("unmount") }) },
});
const createElement = (type, props) => ({ type, props });

for (const name of Object.keys(renderers([]))) {
  test("a notice opens and closes with a client that has " + name, async () => {
    const { window, document } = createDomHarness();
    const log = [];
    const system = createNoticeSystem({
      host: window, document, spicetify: { React: { createElement } }, i18n: { t: (key) => key },
      readVersion: () => "8.0.0", getPersistence: () => null, getStorage: () => ({ getItem: () => null, setItem() {} }),
      getReactDOM: () => renderers(log)[name],
      request: async () => ({ ok: true, json: async () => ({ notices: [{ date: "2026-12-26", title: "Title", content: "Text" }] }) }),
    });
    await system.showNoticeIfNeeded();
    const [[container, node]] = log;
    assert.equal(container, document.getElementById("ivLyrics-notice-container"));
    assert.equal(node.props.notices.length, 1);
    node.props.onClose();
    assert.equal(log[1], "unmount");
    assert.equal(document.getElementById("ivLyrics-notice-container"), null);
  });

  test("the setup window opens and closes with a client that has " + name, () => {
    const { window, document, context } = createDomHarness();
    const createDomElement = document.createElement;
    document.createElement = (tag) => Object.assign(createDomElement(tag), { dataset: {}, style: {} });
    const log = [];
    const languages = [];
    Object.assign(context, {
      AbortController, CONFIG: { visual: {} }, localStorage: { getItem: () => null }, StorageManager: { getItem: () => null },
      I18n: { t: (key) => key, getCurrentLanguage: () => "ko", setLanguage: (language) => languages.push(language) },
      react: { createElement, useState: (value) => [value, () => {}] }, reactDOM: renderers(log)[name],
    });
    vm.runInContext(readSetupWizardFixture() + "\nglobalThis.openWizard = openSetupWizard;", context);
    context.openWizard();
    const [[shell, node]] = log;
    assert.ok(document.getElementById("ivLyrics-setup-wizard-overlay").contains(shell));
    window.matchMedia = () => ({ matches: true });
    node.props.onDismiss();
    assert.equal(log[1], "unmount");
    assert.equal(document.getElementById("ivLyrics-setup-wizard-overlay"), null);
    assert.deepEqual(languages, ["ko"], "a language that was only tried out is undone");
  });
}
