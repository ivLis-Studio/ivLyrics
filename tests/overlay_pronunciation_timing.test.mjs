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
	return { add: createOverlayPronunciationTiming({ readApi: () => api }).apply, requests };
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
	const part = (text, units) => ({ text, syllables: [syllable(text, units[0].startTime, 500)], phoneticUnits: units });
	const [line] = payload([{
		startTime: 0, originalText: "a (b)",
		vocals: { lead: part("a", [syllable("에이", 0, 500)]), background: [part("b", [syllable("비", 200, 500)])] },
	}], 0, visibility);
	assert.equal(line.pronUnits, undefined);
	assert.deepEqual(line.vocals.lead.pronUnits, [syllable("에이", 0, 500)]);
	assert.deepEqual(line.vocals.background[0].pronUnits, [syllable("비", 200, 500)]);
});

test("missing pronunciation ends follow the original syllables, including an empty reading and a lone lead", async () => {
	const { add } = load();
	const lyrics = lines();
	const row = lyrics[0];
	row.syllables = [syllable("忘", 1000, null), syllable("れ", 1400), syllable("て", 1600)];
	add(trackInfo, lyrics, context, visibility);
	await tick();
	const [sent] = payload(add(trackInfo, lyrics, context, visibility), -100, visibility);
	assert.deepEqual(plain(sent.pronUnits), [syllable("와스", 900, 1300), syllable("레", 1300, 1500), syllable("테", 1500, 1900)]);
	const lead = { syllables: row.syllables, phoneticUnits: [syllable("와스", 1000, 1000), syllable("레테", 1600, 1600)] };
	const [solo, duet] = payload([
		{ endTime: 2000, vocals: { lead: { syllables: row.syllables } }, phoneticUnits: lead.phoneticUnits },
		{ endTime: 2000, vocals: { lead, background: [lead] } },
	], -100, visibility);
	for (const part of [solo, duet.vocals.lead, duet.vocals.background[0]]) {
		assert.deepEqual(part.pronUnits, [syllable("와스", 900, 1300), syllable("레테", 1500, 1900)]);
	}
});

test("an untimed syllable must not light up at the beginning of the song", async () => {
	const { add } = load();
	const lyrics = lines();
	lyrics[0].syllables[1].startTime = null;
	add(trackInfo, lyrics, context, visibility);
	await tick();
	const [sent] = payload(add(trackInfo, lyrics, context, visibility), 0, visibility);
	assert.equal(sent.pronUnits, undefined, "leave incomplete timing to the receiver");
	assert.deepEqual(plain(sent.syllables).map(unit => unit.text), ["忘", "て"]);
});

test("only the voice missing a start falls back, even when a real syllable starts at zero", async () => {
	const { add } = load();
	const lead = { text: "忘れて", phonetic: "와스레테", syllables: lines()[0].syllables };
	const background = { text: "ABC", phonetic: "에이비", syllables: [
		syllable("A", 0, 1200), syllable("B", null, 1500), syllable("C", 1500, 1900),
	] };
	const lyrics = [{ startTime: 0, endTime: 2000, vocals: { lead, background: [background] } }];
	add(trackInfo, lyrics, context, visibility);
	await tick();
	const [sent] = payload(add(trackInfo, lyrics, context, visibility), 0, visibility);
	assert.deepEqual(plain(sent.vocals.lead.pronUnits), [
		syllable("와스", 1000, 1400), syllable("레", 1400, 1600), syllable("테", 1600, 2000),
	]);
	assert.equal(sent.vocals.background[0].pronUnits, undefined);
	assert.deepEqual(plain(sent.vocals.background[0].syllables).map(unit => unit.text), ["A", "C"]);
});

test("a new track or notation releases obsolete alignment even while the new lyrics are streaming", async () => {
	for (const [next, changes] of [[{ uri: "spotify:track:next" }, {}], [trackInfo, { pronunciationNotation: "ipa" }]]) {
		const { add, requests } = load();
		const lyrics = lines();
		add(trackInfo, lyrics, context, visibility);
		add(next, lyrics, { ...context, ...changes, presentationComplete: false }, visibility);
		await tick();
		assert.equal(requests.length, 0);
	}
});
