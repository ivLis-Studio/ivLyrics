import { createLrclibTrackMatcher } from '../../providers/lyrics/createLrclibTrackMatcher.mjs';
import {
	isCompleteSyncCreatorLrclibSource, normalizeSyncCreatorLrclibId, normalizeSyncCreatorLrclibText,
} from './lrclibSyncSource.mjs';
import { buildLrclibSyncSource, getLrclibRecordVariantText } from './syncCreatorLrclibLyrics.mjs';

const { normalize, splitArtists } = createLrclibTrackMatcher();
const normalizeMetadata = value => typeof value === 'string' ? normalize(value) : '';
const LRCLIB_SOURCE_LOOKUP_TIMEOUT_MS = 20_000;
const MAX_ALTERNATIVE_LOOKUPS = 3;

export async function resolveSyncCreatorLrclibSubmissionSource({
	source, rejectedSource, lyricsText, track, getLrclibRecord, searchLrclibRecords, isDraftCurrent,
}) {
	const originalId = normalizeSyncCreatorLrclibId(source?.lrclibId);
	const text = normalizeSyncCreatorLrclibText(lyricsText);
	if (!text || !isDraftCurrent()) return null;
	const signal = AbortSignal.timeout(LRCLIB_SOURCE_LOOKUP_TIMEOUT_MS);

	const matchingVariant = (record, id) => [...new Set([source?.preferredLyricsSource, 'synced', 'plain'])].find(variant => (
		!(id === rejectedSource?.lrclibId && variant === rejectedSource.preferredLyricsSource)
		&& normalizeSyncCreatorLrclibText(getLrclibRecordVariantText(record, variant)) === text
	));
	const verify = async (id, suitable = () => true) => {
		signal.throwIfAborted();
		let record;
		try {
			record = await getLrclibRecord(id, signal);
		} catch (error) {
			signal.throwIfAborted();
			if (error?.status === 404) return null;
			throw error;
		}
		if (!isDraftCurrent() || normalizeSyncCreatorLrclibId(record?.id) !== id || !suitable(record)) return null;
		const variant = matchingVariant(record, id);
		const verified = variant && buildLrclibSyncSource({ ...record, preferredLyricsSource: variant });
		return isCompleteSyncCreatorLrclibSource(verified) ? verified : null;
	};

	if (originalId) {
		const verified = await verify(originalId);
		if (verified || !isDraftCurrent()) return verified;
	}
	const title = normalizeMetadata(track.title);
	const primaryArtist = splitArtists(track.artist)[0];
	const artist = normalizeMetadata(primaryArtist);
	const album = normalizeMetadata(track.album);
	const duration = Number(track.durationMs) / 1000;
	if (!title || !artist || !Number.isFinite(duration) || duration <= 0) return null;
	const suitable = record => (
		normalizeMetadata(record?.trackName || record?.name) === title
		&& normalizeMetadata(splitArtists(record?.artistName)[0]) === artist
		&& Number(record?.duration) > 0 && Math.abs(Number(record.duration) - duration) <= 3
	);
	signal.throwIfAborted();
	let records;
	try {
		records = await searchLrclibRecords(`${track.title} ${primaryArtist}`, signal);
	} catch (error) {
		signal.throwIfAborted();
		throw error;
	}
	if (!isDraftCurrent()) return null;
	if (!Array.isArray(records)) throw new Error('Invalid LRCLIB search response.');
	const candidates = records.filter(record => {
		const id = normalizeSyncCreatorLrclibId(record?.id);
		return id && id !== originalId && suitable(record) && matchingVariant(record, id);
	});
	const albumMatches = record => Boolean(album && normalizeMetadata(record.albumName) === album);
	candidates.sort((a, b) => Number(albumMatches(b)) - Number(albumMatches(a))
		|| Math.abs(Number(a.duration) - duration) - Math.abs(Number(b.duration) - duration));

	// Search rows can be stale or duplicated. Only the current record by ID
	// can authorize a submission, and the caller confirms any change of ID.
	const candidateIds = [...new Set(candidates.map(record => normalizeSyncCreatorLrclibId(record.id)))];
	for (const id of candidateIds.slice(0, MAX_ALTERNATIVE_LOOKUPS)) {
		const verified = await verify(id, suitable);
		if (verified || !isDraftCurrent()) return verified;
	}
	return null;
}
