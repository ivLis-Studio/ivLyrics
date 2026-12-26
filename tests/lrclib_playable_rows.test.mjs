import assert from "node:assert/strict";
import test from "node:test";
import { createLrclibResults } from "#ivlyrics/providers/lyrics/createLrclibResults.mjs";
import { createLyricsProviderCandidateLoader } from "#ivlyrics/providers/lyrics/loadLyricsProviderCandidate.mjs";
import { createProviderInstrumentalBreakNormalizer } from "#ivlyrics/providers/lyrics/normalizeProviderInstrumentalBreaks.mjs";

const INFO = { uri: "spotify:track:AAAAAAAAAAAAAAAAAAAAAA", duration: 60_000 };
const rows = lines => lines.map(({ startTime, text }) => [startTime, text]);

async function load(syncedLyrics, { info = INFO, getSyncData = async () => null } = {}) {
	const cache = [];
	const syncRows = [];
	const loadCandidate = createLyricsProviderCandidateLoader({
		readLyricsService: () => ({
			getCachedLyrics: async () => null,
			cacheLyrics: async (_track, _provider, value) => { cache.push(structuredClone(value)); },
		}),
		readSyncDataService: () => ({
			getSyncData,
			applySyncDataToLyrics: lyrics => {
				syncRows.push(...rows(lyrics));
				return [{ text: "Timed", startTime: 0, endTime: 1000, syllables: [{ text: "Timed", startTime: 0, endTime: 1000 }] }];
			},
		}),
		readPseudoKaraoke: () => null,
		normalizeProviderInstrumentalBreaks: createProviderInstrumentalBreakNormalizer(() => null),
		readAddonDebug: () => null,
		debug() {},
	});
	const results = createLrclibResults({ matcher: {}, debug() {} });
	const provider = { id: "lrclib", async getLyrics() {
		const result = { uri: INFO.uri, provider: "lrclib" };
		results.applyCandidateLyricsToResult(result, { id: 1, duration: 60, syncedLyrics });
		return result;
	} };
	const context = { lyricsCacheId: "track", trackId: "track", trackIsrc: "USAAA2600001" };
	const types = { character: true, word: true, synced: true, unsynced: true };
	const { result } = await loadCandidate(provider, info, context, types, () => false);
	return { result, cached: cache[0], syncRows };
}

test("an LRCLIB line with several times is shown at each of them", async () => {
	const { result } = await load("[00:10.00]Verse one\n[00:20.00][00:50.00] Chorus\n[00:30.00][00:55.00]\n[00:40.00]Verse two");
	assert.deepEqual(rows(result.synced), [
		[10_000, "Verse one"], [20_000, "Chorus"], [30_000, ""], [40_000, "Verse two"], [50_000, "Chorus"], [55_000, ""],
	]);
	assert.deepEqual(result.unsynced.map(row => row.text), ["Verse one", "Chorus", "", "Verse two"]);

	const breaks = await load("[00:20.00][00:40.00]♪\n[00:30.00]Line");
	assert.deepEqual(breaks.result.synced.map(({ startTime, endTime, text }) => [startTime, endTime, text]),
		[[20_000, 30_000, "♪"], [30_000, undefined, "Line"], [40_000, 60_000, "♪"]]);
});

test("LRCLIB rows with word times or out of order are shown as lyrics", async () => {
	const { result } = await load("[00:20.00] <00:20.00> Second <00:20.50> line\n[00:10.00]<00:10.00>君<00:10.20>の<00:10.40>名");
	assert.deepEqual(rows(result.synced), [[10_000, "君の名"], [20_000, "Second line"]]);
	const brackets = "[00:10.00][Chorus] a <3 b\n[00:20.00]10:30 (x2)";
	assert.deepEqual(rows((await load(brackets)).result.synced), [[10_000, "[Chorus] a <3 b"], [20_000, "10:30 (x2)"]]);
});

test("the cache and community sync keep the rows that LRCLIB stores", async () => {
	const lyrics = "[00:10.00][00:50.00]Chorus\n[00:30.00]Verse";
	const stored = [[10_000, "[00:50.00]Chorus"], [30_000, "Verse"]];
	assert.deepEqual(rows((await load(lyrics)).cached.synced), stored);
	assert.deepEqual(rows((await load(lyrics, { info: { ...INFO, lrclibOfficialOnly: true } })).result.synced), stored);

	const synced = await load(lyrics, { getSyncData: async () => ({ syncData: { version: 6 } }) });
	assert.deepEqual(synced.syncRows, stored);
	assert.equal(synced.result.karaoke[0].text, "Timed");
});

test("times cannot multiply an LRCLIB entry beyond what the app can hold", async () => {
	for (const lyrics of ["[00:01.00]".repeat(5001) + "a", "[00:01.00]".repeat(600) + "a".repeat(1000)]) {
		assert.equal((await load(lyrics)).result.synced.length, 1);
	}
});
