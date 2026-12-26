import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSyncCreatorLrclibSubmissionSource } from '#ivlyrics/features/sync/syncCreatorLrclibSubmissionSource.mjs';
import { buildLrclibSyncSource, getLrclibRecordVariantForSource } from '#ivlyrics/features/sync/syncCreatorLrclibLyrics.mjs';
import { createLrclibCandidateSearch } from '#ivlyrics/providers/lyrics/createLrclibCandidateSearch.mjs';
import { createLrclibTrackMatcher } from '#ivlyrics/providers/lyrics/createLrclibTrackMatcher.mjs';

const oldText = Array.from({ length: 28 }, (_, index) => `Line ${index + 1} (hey)`).join('\n');
const updatedText = `${oldText}\n${Array(8).fill('New line').join('\n')}`;
const metadata = { trackName: 'Тик так', artistName: 'LIL KRYSTALLL', albumName: 'NO LABEL', duration: 104 };
const track = { title: metadata.trackName, artist: metadata.artistName, album: metadata.albumName, durationMs: 104100 };
const original = { ...metadata, id: 7092751, plainLyrics: oldText };
const updated = { ...original, plainLyrics: updatedText };
const duplicate = { ...original, id: 37711740, albumName: 'unnamed' };
const source = buildLrclibSyncSource(original);

function lookup({ rows = [original, duplicate], records = [updated, duplicate], ...options } = {}) {
	const gets = [];
	const searches = [];
	const signals = [];
	const verify = () => resolveSyncCreatorLrclibSubmissionSource({
		source, track, lyricsText: oldText, isDraftCurrent: () => true,
		async getLrclibRecord(id, signal) {
			gets.push(id);
			signals.push(signal);
			return records.find(record => String(record.id) === id);
		},
		async searchLrclibRecords(query, signal) {
			searches.push(query);
			signals.push(signal);
			return rows;
		},
		...options,
	});
	return { gets, searches, signals, verify };
}

test('an updated original and duplicate search rows resolve to the verified exact 28-line source', async () => {
	const h = lookup({ rows: [original, duplicate, duplicate] });
	assert.deepEqual(await h.verify(), buildLrclibSyncSource(duplicate));
	assert.deepEqual(h.gets, ['7092751', '37711740']);
	assert.deepEqual(h.searches, ['Тик так LIL KRYSTALLL']);
});

test('a search match is insufficient when the fresh record text or metadata differs', async () => {
	for (const change of [
		{ plainLyrics: oldText.replace('hey', 'bye') },
		{ plainLyrics: oldText.replace('1 (hey)\nLine 2', '2 (hey)\nLine 1') },
		{ plainLyrics: oldText.replace(' (hey)\n', '\n(hey) ') },
		{ trackName: 'Different song' },
		{ artistName: 'Different artist' },
		{ duration: 124 },
		{ duration: 0 },
	]) {
		const h = lookup({ records: [updated, { ...duplicate, ...change }] });
		assert.equal(await h.verify(), null, JSON.stringify(change));
		assert.deepEqual(h.gets, ['7092751', '37711740']);
	}
});

test('the official variant matching the editor is chosen on its existing ID before searching', async () => {
	const syncedLyrics = oldText.split('\n').map(line => `[00:01.00]${line}`).join('\n');
	const h = lookup({ records: [{ ...updated, syncedLyrics }] });
	assert.equal((await h.verify()).preferredLyricsSource, 'synced');
	assert.deepEqual(h.gets, ['7092751']);
	assert.deepEqual(h.searches, []);
});

test('the original ID and exact lyrics still submit with localized or unavailable Spotify metadata', async () => {
	for (const metadata of [
		{ title: 'Tik Tak', artist: 'Lil Krystall', durationMs: 0 },
		{},
	]) {
		const h = lookup({ records: [original], track: metadata });
		assert.deepEqual(await h.verify(), source);
		assert.deepEqual(h.gets, ['7092751']);
		assert.deepEqual(h.searches, []);
	}
});

test('alternative lookups share one deadline and stop after three distinct IDs', async () => {
	const rows = Array.from({ length: 12 }, (_, index) => ({ ...duplicate, id: 100 + index }));
	const wrongMetadata = { ...duplicate, artistName: 'Unrelated artist' };
	const h = lookup({ rows: [wrongMetadata, rows[0], ...rows], records: [updated, ...rows.map(record => ({
		...record, plainLyrics: updatedText,
	}))] });
	assert.equal(await h.verify(), null);
	assert.deepEqual(h.gets, ['7092751', '100', '101', '102']);
	assert.ok(h.signals[0] instanceof AbortSignal);
	assert.equal(new Set(h.signals).size, 1);
});

test('a rejected official variant is excluded from the next lookup', async () => {
	const h = lookup({ records: [original, duplicate], rejectedSource: source });
	assert.equal((await h.verify()).lrclibId, '37711740');
});

test('a retired editor cannot continue searching after the first LRCLIB request', async () => {
	let current = true;
	const h = lookup({
		isDraftCurrent: () => current,
		async getLrclibRecord() { current = false; return updated; },
	});
	assert.equal(await h.verify(), null);
	assert.deepEqual(h.searches, []);
});

test('the ranked authoring picker drops stale published ID and line-count preferences', async () => {
	const rankings = [];
	const matcher = createLrclibTrackMatcher();
	const search = createLrclibCandidateSearch({
		matcher,
		parseLrclibTrackMetadata: () => ({ title: track.title, artist: track.artist, trackDurationSec: 104 }),
		resolveLrclibTrackContext: async () => ({ syncDataSource: source, syncDataLineCharCounts: source.lineCharCounts }),
		search: {
			createLrclibSearchFlowRunner(options) {
				rankings.push(options);
				return async () => ({ rankedCandidates: [duplicate, updated], resolvedSearch: { searchLabel: 'structured' } });
			},
			async selectLrclibCandidate({ primarySearchFlow }) {
				return { body: duplicate, selectedFlow: primarySearchFlow };
			},
		},
		fetchLrclibCandidateById: async () => updated,
		decorateDirectCandidate: record => record,
	});
	const result = await search.searchCandidates({}, { matchSourceVariant: getLrclibRecordVariantForSource });
	assert.equal(result.candidates.find(row => row.candidateKey === result.selectedCandidateKey).id, 37711740);
	assert.equal(rankings[0].syncDataSource, null);
	assert.equal(rankings[0].syncDataLineCharCounts, null);
});
