import assert from "node:assert/strict";
import test from "node:test";
import { createSettingsModalCss } from "../src/features/settings/SettingsStyles.js";

const css = createSettingsModalCss("ivLyrics");
const switches = "#ivLyrics-config-container :is(.settings-view-switch, .setting-row-right > .settings-seg)";

// German "Normaler Modus" and Russian "Выразительный" are wider than their equal share.
test("a settings switch widens for a label that does not fit its share", () => {
	assert.ok(css.includes("\n" + switches + " { min-width: max-content; }"));
	assert.ok(css.indexOf(switches) > css.indexOf(".settings-seg { --count: 2;"), "after the shared rule");
	assert.match(css, /\.settings-view-switch \{ margin-top: 14px; max-width: 480px; \}/, "short labels keep the size");
});

test("in a narrow settings window the switch still fits", () => {
	const narrow = css.split("@container settings-content (max-width: 620px) {")[1];
	assert.ok(narrow.trim().startsWith(switches + " { min-width: 0; }"));
});
