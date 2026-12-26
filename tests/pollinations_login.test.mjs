import assert from "node:assert/strict";
import test from "node:test";
import { createPollinationsConnection } from "#ivlyrics/providers/ai/createPollinationsConnection.mjs";

test("a Pollinations login survives a lost connection and server errors while it waits", async () => {
	const answers = [
		() => { throw new TypeError("Failed to fetch"); },
		() => new Response("<html>Bad gateway", { status: 502 }),
		() => Response.json({ error: { message: "Too many requests" } }, { status: 429 }),
		() => Response.json({ error: "authorization_pending" }, { status: 400 }),
		() => Response.json({ error: "slow_down" }, { status: 400 }),
		() => Response.json({ access_token: "token" }),
		() => Response.json({ error: "access_denied" }, { status: 400 }),
		() => Response.json({ error: "expired_token", error_description: "The code has expired" }, { status: 400 }),
	];
	const { pollDeviceToken } = createPollinationsConnection({
		baseUrl: "https://example.test", getSetting: () => "", setSetting() {}, getAiRequest: () => async () => answers.shift()(),
	});
	const poll = () => pollDeviceToken("device");
	assert.deepEqual(await poll(), { pending: true });
	assert.deepEqual(await poll(), { pending: true, slowDown: true });
	assert.deepEqual(await poll(), { pending: true, slowDown: true });
	assert.deepEqual(await poll(), { pending: true, slowDown: false });
	assert.deepEqual(await poll(), { pending: true, slowDown: true });
	assert.deepEqual(await poll(), { access_token: "token" });
	await assert.rejects(poll(), /access_denied/);
	await assert.rejects(poll(), /The code has expired/);
});
