import assert from "node:assert/strict";
import test from "node:test";
import {
  captureKeyboardShortcut, formatKeyboardShortcut, getKeyboardShortcutChord, parseKeyboardShortcut,
} from "../src/core/keyboardShortcut.mjs";

const press = (key, modifiers) => getKeyboardShortcutChord({ key, code: "", ...modifiers });

test("shortcuts work while Korean input is on", () => {
  const typed = "ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ₩";
  assert.deepEqual(Array.from(typed, key => press(key)).join(""), "qwertyuiopasdfghjklzxcvbnm`");
  assert.equal(press("ㄲ", { shiftKey: true }), press("R", { shiftKey: true }));
  assert.equal(press("ㅖ", { shiftKey: true }), "shift+p");
  assert.equal(press("가"), "가", "a finished syllable is no key");
});

test("a shortcut that was saved with Korean input on keeps its key", () => {
  assert.deepEqual(parseKeyboardShortcut("ㅊ"), [press("c")]);
  assert.deepEqual(parseKeyboardShortcut("shift+ㅆ"), [press("ㅆ", { shiftKey: true })]);
  assert.deepEqual(formatKeyboardShortcut("ㅊ"), ["C"]);
  assert.equal(captureKeyboardShortcut({ key: "ㅊ", code: "KeyC" }), "c");
});
