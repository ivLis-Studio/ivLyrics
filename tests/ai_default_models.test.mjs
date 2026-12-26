import { readAiProviderFixture } from "./fixtures/ai-provider.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { renderAiDefaultModelOptions } from "#ivlyrics/providers/ai/aiProviderSettings.mjs";

const providers = [
	["Addon_AI_Claude.js", "claude-sonnet-5-5", "claude-sonnet-4-20250514"],
	["Addon_AI_Groq.js", "openai/gpt-oss-120b", "llama-3.3-70b-versatile"],
	["Addon_AI_OpenRouter.js", "~anthropic/claude-sonnet-latest", "anthropic/claude-3.5-sonnet"],
];

for (const [file, currentDefault, retiredDefault] of providers) {
	test(`${file} requests a model that its provider still offers`, async () => {
		const settings = new Map([["api-keys", "key"]]);
		const requested = [];
		let addon;
		vm.runInNewContext(readAiProviderFixture(file), {
			window: {
				I18n: { t: key => key },
				AIAddonManager: {
					register(value) { addon = value; }, getProviderRequestAttempts: () => 1,
					getAddonSetting: (_id, key, fallback) => settings.get(key) ?? fallback, setAddonSetting() {},
				},
				async ivLyricsFetch(_url, options) {
					requested.push(JSON.parse(options.body).model);
					return Response.json({
						stop_reason: "end_turn", content: [{ type: "text", text: "안녕" }],
						choices: [{ message: { content: "안녕" }, finish_reason: "stop" }],
					});
				},
			},
			console, URL, setTimeout, clearTimeout, TextDecoder,
		});
		const translate = () => addon.translateLyrics({ text: "hello", lang: "ko", wantSmartPhonetic: false, translationPrompt: "Translate" });
		for (const saved of [null, retiredDefault, "chosen/model"]) {
			settings.set("model", saved);
			await translate();
		}
		assert.deepEqual(requested, [currentDefault, currentDefault, "chosen/model"]);
	});
}

test("the model list shows a saved model that the provider no longer lists", () => {
	const React = { createElement: (type, props, name) => [props.value, name] };
	const options = selectedModel => renderAiDefaultModelOptions(React, {
		aiText: key => key, loading: false, hasApiKey: true, selectedModel, models: [{ id: "a", name: "Model A" }, { id: "b", name: "Model B" }],
	});
	const listed = [["a", "Model A"], ["b", "Model B"]];
	assert.deepEqual(options("b"), listed);
	assert.deepEqual(options(""), listed);
	assert.deepEqual(options("gone"), [["gone", "gone"], ...listed]);
});
