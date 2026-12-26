import assert from "node:assert/strict";
import test from "node:test";
import { createWordSupplementBatcher } from "#ivlyrics/lyrics/createWordSupplementBatcher.mjs";

const PAUSE_MS = 120_000;
const flush = async () => { for (let turn = 0; turn < 20; turn++) await new Promise(setImmediate); };

function setup(t, run) {
	t.mock.timers.enable({ apis: ["Date"] });
	const timers = [], requests = [], loading = [];
	const batcher = createWordSupplementBatcher({
		getGeneration: () => 1, emit: (_name, { active }) => loading.push(active), logger: { warn() {} },
		schedule: callback => timers.push(callback), cancelTimer() {},
	});
	const request = (lines, song = "song") => lines.map(line => batcher.enqueueWordBatch({
		kind: "gloss", batchKey: song, trackId: song, words: [line], lineText: line, generation: 1, isWanted: () => true,
		run: async words => { requests.push(words.length); return run(words); },
	}));
	const settle = async () => {
		for (let round = 0; round < 6; round++) {
			timers.splice(0).forEach(callback => callback());
			await flush();
		}
	};
	return { batcher, requests, loading, request, settle };
}
const song = Array.from({ length: 40 }, (_, index) => "line " + index);

test("a provider that is down gets a few requests per pause instead of one per line", async t => {
	const h = setup(t, () => { throw new Error("HTTP 429"); });
	const answers = h.request(song);
	await h.settle();
	assert.deepEqual(h.requests, [40, 1, 1, 1]);
	assert.deepEqual(await Promise.all(answers), song.map(() => null));
	assert.equal(h.loading.at(-1), false);

	t.mock.timers.tick(PAUSE_MS);
	h.requests.length = 0;
	const later = h.request(song);
	await h.settle();
	assert.deepEqual(await Promise.all(later), song.map(() => null));
	assert.equal(h.batcher.isAiCoolingDown(), true, "the pause repeats while the provider keeps failing");
	assert.deepEqual(h.requests, [40, 1, 1, 1]);
});

test("a malformed answer for a whole song is still repaired line by line", async t => {
	const h = setup(t, words => words.length > 1 ? ["too", "few"] : words.map(word => word.toUpperCase()));
	const answers = h.request(song);
	await h.settle();
	assert.deepEqual(await Promise.all(answers), song.map(line => [line.toUpperCase()]));
	assert.equal(h.requests.length, 41);
	assert.equal(h.batcher.getAiStatus().failures, 0);
});

test("changing the song during the first repairs sends nothing for the other lines", async t => {
	const release = Promise.withResolvers();
	const h = setup(t, words => words.length > 1 ? null : release.promise);
	const answers = h.request(song);
	await h.settle();
	h.batcher.clear("song");
	release.resolve(["late"]);
	await h.settle();
	assert.deepEqual(h.requests, [40, 1, 1, 1]);
	assert.deepEqual(await Promise.all(answers), song.map(() => null));
});
