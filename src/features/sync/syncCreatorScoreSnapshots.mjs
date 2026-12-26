import { encodeSyncCreatorWorkSnapshot } from "./syncSnapshot.mjs";
import { sanitizeSyncCreatorLastCharEnds } from "./timingValidation.mjs";

export function buildSyncCreatorScoreSnapshot(data, {
	editingVersion, trackDurationMs, lyricsFullTextChars, lyricsLanguage,
	prepareSyncCreatorWorkSnapshot, clipSyncCreatorSyncDataToLineBounds,
	attachSelectedLrclibSource, compactSyncCreatorSyncData,
}) {
	const raw = sanitizeSyncCreatorLastCharEnds(clipSyncCreatorSyncDataToLineBounds(
		prepareSyncCreatorWorkSnapshot(data || { version: editingVersion, lines: [] })
	));
	const expanded = attachSelectedLrclibSource(raw);
	if (!expanded) return null;
	try {
		return compactSyncCreatorSyncData({
			...expanded, ...(trackDurationMs > 0 ? { trackDurationMs } : {})
		}, lyricsFullTextChars, lyricsLanguage || undefined);
	} catch (error) {
		// Work credit is optional. The editor stays open for a state that the
		// v6 format cannot hold.
		console.warn('[SyncDataCreator] The current state has no work snapshot:', error);
		return null;
	}
}

export function repairSyncCreatorScoreSnapshot(data, {
	prepareSyncCreatorWorkSnapshot, clipSyncCreatorSyncDataToLineBounds, assertValidSyncCreatorSyncData, readSyncCreatorCodec,
}) {
	try {
		const repaired = sanitizeSyncCreatorLastCharEnds(clipSyncCreatorSyncDataToLineBounds(prepareSyncCreatorWorkSnapshot(data)));
		assertValidSyncCreatorSyncData(repaired);
		// Keep the historical source and body. Current layout drafts and the
		// current song's source must never be projected onto queued work.
		const codec = readSyncCreatorCodec();
		return codec.encode(encodeSyncCreatorWorkSnapshot(repaired, codec.decode(data)));
	} catch (_) {
		return null;
	}
}

export function buildSyncCreatorImportedScoreWork(data, target, { editingVersion, trackDurationMs, compactSyncCreatorSyncData }) {
	const source = target.lrclibSource;
	const track = trackDurationMs > 0 ? { trackDurationMs } : {};
	const compact = (body) => compactSyncCreatorSyncData({ ...body, ...track, source }, target.lyricsChars);
	return {
		snapshot: compact(data),
		baseline: compact(target.publishedBaseline || { version: editingVersion, lines: [] }),
	};
}
