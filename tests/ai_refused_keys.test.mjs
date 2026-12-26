import assert from "node:assert/strict";
import test from "node:test";
import initializeClaudeAddon from "../src/providers/ai/Addon_AI_Claude.js";
import initializeGeminiAddon from "../src/providers/ai/Addon_AI_Gemini.js";
import initializeGroqAddon from "../src/providers/ai/Addon_AI_Groq.js";
import initializeOpenRouterAddon from "../src/providers/ai/Addon_AI_OpenRouter.js";
import initializePollinationsAddon from "../src/providers/ai/Addon_AI_Pollinations.js";

const providers = { Claude: initializeClaudeAddon, Gemini: initializeGeminiAddon, Groq: initializeGroqAddon,
	OpenRouter: initializeOpenRouterAddon, Pollinations: initializePollinationsAddon };

for (const [name, initialize] of Object.entries(providers)) {
	test(`${name} says why its keys were refused`, async () => {
		let addon, respond;
		const settings = new Map([["api-keys", ["first", "second"]], ["model", "fixture-model"]]);
		initialize({
			getManager: () => ({ getAddonSetting: (_id, key, fallback) => settings.get(key) ?? fallback, getProviderRequestAttempts: () => 1 }),
			getAiRequest: () => async () => respond(), registerAiAddon: value => { addon = value; }, debug() {},
		});
		const translate = extra => addon.translateLyrics({ text: "Line", translationPrompt: "Translate", ...extra });
		for (const extra of [{}, { onLine() {}, onStreamReset() {} }]) {
			respond = () => Response.json({ error: { message: "Quota used up until tomorrow" } }, { status: 429 });
			await assert.rejects(translate(extra), { message: /^\[.+\] Quota used up until tomorrow$/, status: 429 });
			respond = () => new Response("<html>", { status: 403 });
			await assert.rejects(translate(extra), { message: /^\[.+\] HTTP 403$/, status: 403 });
		}
	});
}
