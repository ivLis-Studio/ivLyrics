import { bundleInitializer } from "./fixtures/initializer-bundle.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { createOverlayPronunciationTiming } from "../src/features/overlay/overlayPronunciationTiming.mjs";
import { createOverlayLyricPayload } from "../src/features/overlay/overlayLyricPayload.mjs";

const source = bundleInitializer(new URL("../src/lyrics/PronunciationFirst.js", import.meta.url));
const plain = (value) => JSON.parse(JSON.stringify(value));
const syllable = (text, startTime, endTime) => ({ text, startTime, endTime });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const trackInfo = { uri: "spotify:track:overlay" };
const context = { detectedLanguage: "ja", translationTargetLanguage: "ko", pronunciationNotation: "translation", presentationComplete: true };
const visibility = { pronunciation: true, translation: true };
const lines = () => [{
	startTime: 1000, endTime: 2000, originalText: "忘れて", phoneticText: "와스레테",
	syllables: [syllable("忘", 1000, 1400), syllable("れ", 1400, 1600), syllable("て", 1600, 2000)],
}];
const payload = createOverlayLyricPayload({
	findDistinctSupplement: (values, original) => values.find((value) => value && value !== original) || null,
	readLineSupplement: () => "",
});

// Timing is requested only when the lyrics page itself shows pronunciation,
// the same rule translation follows. These defaults have both page displays off.
const load = ({ synced = true, first = true, fill = false } = {}) => {
	const requests = [];
	const window = {
		CONFIG: { visual: { "pronunciation-first": first, "pronunciation-karaoke-fill": fill, "synced-pronunciation": synced } },
		dispatchEvent: () => {},
		AIAddonManager: {
			generateTimedPronunciation: async (request) => {
				requests.push(request);
				return new Map([[0, ["와스", "레", "테"]]]);
			},
		},
		LyricsService: {
			extractTrackId: (uri) => String(uri).split(":").pop(),
			getWordSupplements: async () => null,
			cacheWordSupplements: async () => true,
		},
	};
	vm.runInContext(source, vm.createContext({
		window,
		CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
		localStorage: { getItem: () => null, setItem: () => {} },
		console: { warn: () => {}, log: () => {} },
		AbortController,
		setTimeout,
	}));
	const api = window.ivLyricsPronunciationFirst;
	return { add: createOverlayPronunciationTiming({ readApi: () => api }), requests };
};

test("the overlay gets AI pronunciation timing with the lyric offset applied", async () => {
	const { add, requests } = load();
	const lyrics = lines();
	add(trackInfo, lyrics, context, visibility);
	await tick();
	await tick();
	const [line] = payload(add(trackInfo, lyrics, context, visibility), 100, visibility);
	assert.equal(requests.length, 1);
	assert.deepEqual(plain(line.pronUnits), [syllable("와스", 1100, 1500), syllable("레", 1500, 1700), syllable("테", 1700, 2100)]);
	assert.equal(lyrics[0].phoneticUnits, undefined, "the page's lines are not changed");
});

test("nothing is requested or sent without synced, shown and finished pronunciation", async () => {
	for (const [options, changes, shown] of [
		[{ synced: false }, {}, visibility],
		[{ first: false, fill: false }, {}, visibility],
		[{}, {}, { pronunciation: false, translation: true }],
		[{}, { presentationComplete: false }, visibility],
		[{}, { karaokeSource: "line-timing-pseudo" }, visibility],
	]) {
		const { add, requests } = load(options);
		const lyrics = lines();
		assert.equal(add(trackInfo, lyrics, { ...context, ...changes }, shown), lyrics);
		await tick();
		assert.equal(requests.length, 0);
	}
});

test("background voices carry their own units", () => {
	const part = (text, units) => ({ text, syllables: [syllable(text, 0, 500)], phoneticUnits: units });
	const [line] = payload([{
		startTime: 0, originalText: "a (b)",
		vocals: { lead: part("a", [syllable("에이", 0, 500)]), background: [part("b", [syllable("비", 200, 500)])] },
	}], 0, visibility);
	assert.equal(line.pronUnits, undefined);
	assert.deepEqual(line.vocals.lead.pronUnits, [syllable("에이", 0, 500)]);
	assert.deepEqual(line.vocals.background[0].pronUnits, [syllable("비", 200, 500)]);
});
