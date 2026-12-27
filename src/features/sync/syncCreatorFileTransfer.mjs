import { trackIdentity } from '../../core/trackIdentity.mjs';
import { LocalKaraokeSyncError, prepareLocalKaraokeSyncExport } from '../../lyrics/localKaraokeSync.mjs';
import {
	SYNC_CREATOR_SOURCE_ADDON_ID, doesSyncCreatorLrclibSourceMatchShape, getSyncCreatorLrclibTextShape,
	hasExactSyncCreatorLineShape, isCompleteSyncCreatorLrclibSource,
} from './lrclibSyncSource.mjs';
import { createSyncCreatorLyricDocument } from './syncCreatorLyricText.mjs';
import { sanitizeSyncCreatorLastCharEnds } from './timingValidation.mjs';

export const canExportSyncCreatorForLocalTrack = trackIdentity.isSpotifyTrackUri;

export function exportSyncCreatorFileForLocalTrack({ syncData, track, lyrics, timing, files, toast, translate, isDraftCurrent }) {
	if (!canExportSyncCreatorForLocalTrack(track.uri)) return;
	return exportSyncCreatorFile({
		syncData, track, lyrics, timing, files, toast, translate, isDraftCurrent,
		prepareDocument: document => prepareLocalKaraokeSyncExport(document, lyrics.text, track.durationMs),
		formatError: error => {
			if (!(error instanceof LocalKaraokeSyncError)) return error?.message;
			const key = `syncCreator.localTrackExportErrors.${error.code}`;
			const message = translate(key);
			return message && message !== key ? message : 'Could not verify complete karaoke timing for this Spotify track.';
		},
	});
}

export async function exportSyncCreatorFile({
	syncData, track, lyrics, timing, saveWork, files, toast, translate, isDraftCurrent = () => true,
	prepareDocument = document => document, formatError = error => error?.message,
}) {
	if (!isDraftCurrent()) return;
	if (!syncData?.lines || syncData.lines.length === 0) {
		toast.error(translate('syncCreator.noSyncData') || 'No sync data to export');
		return;
	}

	try {
		const expanded = timing.attachSource(sanitizeSyncCreatorLastCharEnds(timing.materialize(syncData)));
		timing.validate(expanded);
		const encoded = prepareDocument(timing.compact(expanded, lyrics.chars, lyrics.language || undefined));
		const contents = JSON.stringify(encoded, null, 2);
		const baseName = [track.title, track.artist].map(value => String(value || '').trim()).filter(Boolean).join('-');
		const fallbackName = track.id ? `sync-${track.id}` : 'ivLyrics-sync';
		const fileName = `${files.sanitizeFileName(baseName, fallbackName)}.json`;
		const saveTarget = await files.requestSaveFileTarget(fileName, {
			description: 'ivLyrics Sync Data',
			mimeType: 'application/json',
			extensions: ['.json'],
		});
		if (saveTarget.canceled) return;

		const blob = new Blob([contents], { type: 'application/json' });
		await files.saveBlobAs(blob, fileName, saveTarget);
		if (saveWork && isDraftCurrent()) {
			try {
				await saveWork(JSON.parse(contents));
			} catch (error) {
				console.warn('[SyncDataCreator] Could not checkpoint the exported snapshot:', error);
			}
		}
		toast.success(translate('syncCreator.exportSuccess') || 'Exported sync data');
	} catch (error) {
		console.error('[SyncDataCreator] Export error:', error);
		toast.error(formatError(error) || translate('syncCreator.submitError'));
	}
}

export function createSyncCreatorImportPicker({ captureDraftOwnership, isEditorOpen }) {
	let active = null;

	function cancel() {
		const previous = active;
		active = null;
		previous?.releaseInput();
		previous?.controller.abort();
	}

	function open(options) {
		if (!isEditorOpen()) return;
		const ownsDraft = captureDraftOwnership();
		cancel();

		const { createInput, ...transfer } = options;
		const input = createInput();
		const controller = new AbortController();
		const releaseInput = () => {
			input.onchange = null;
			input.oncancel = null;
		};
		const request = { controller, releaseInput };
		active = request;
		const isCurrent = () => active === request && isEditorOpen() && ownsDraft();

		input.type = 'file';
		input.accept = '.json';
		input.oncancel = () => {
			if (active === request) cancel();
		};
		input.onchange = async event => {
			releaseInput();
			try {
				const file = event.target.files?.[0];
				if (file && isCurrent()) {
					await importSyncCreatorFile(file, { ...transfer, isCurrent, signal: controller.signal });
				}
			} finally {
				if (active === request) active = null;
			}
		};
		input.click();
	}

	return { open, cancel };
}

// No saved document holds more than this. Cleaning a damaged or crafted file
// beyond it could block the page for minutes.
const MAX_IMPORT_LINES = 5000;
const MAX_IMPORT_LINE_CHARS = 2000;
const exceedsDocumentLimits = lines => lines.length > MAX_IMPORT_LINES || lines.some(line => (
	Number(line?.end) - Number(line?.start) >= MAX_IMPORT_LINE_CHARS || line?.styleRanges?.length > MAX_IMPORT_LINE_CHARS
));

async function importSyncCreatorFile(file, {
	lyricsText, currentSource, timing, prepareLrclibSource, applyImport, confirmOtherLyrics, toast, translate, isCurrent, signal,
}) {
	let committing = false;
	try {
		const contents = await file.text();
		if (!isCurrent()) return;
		let data = null;
		try { data = JSON.parse(contents); } catch { /* reported as an invalid file below */ }
		if (!Array.isArray(data?.lines) || exceedsDocumentLimits(data.lines)) throw new Error(translate('syncCreator.invalidFile') || 'Invalid sync data format');

		const prepared = await prepareSyncCreatorFileImport(data, {
			lyricsText, currentSource, timing, prepareLrclibSource, confirmOtherLyrics, isCurrent, signal,
		});
		if (!prepared || !isCurrent()) return;
		committing = true;
		applyImport(prepared.data, prepared.target);
		toast.success(translate('syncCreator.importSuccess') || 'Imported sync data');
	} catch (error) {
		if (!committing && !isCurrent()) return;
		console.error('[SyncDataCreator] Import error:', error);
		toast.error((translate('syncCreator.importError') || 'Import failed') + ': ' + error.message);
	}
}

// Saved rows cover whole lyric rows. A merged row ends with a later one.
function coversWholeLyricRows(lines, lineCharCounts) {
	const starts = new Set();
	const ends = new Set();
	let position = 0;
	for (const count of lineCharCounts) {
		starts.add(position);
		position += count;
		ends.add(position - 1);
	}
	return lines.every(line => starts.has(line.start) && ends.has(line.end));
}

async function prepareSyncCreatorFileImport(data, {
	lyricsText, currentSource, timing, prepareLrclibSource, confirmOtherLyrics, isCurrent, signal,
}) {
	let target = currentSource;
	const source = data.source;
	const currentShape = getSyncCreatorLrclibTextShape(lyricsText);
	let lrclibSource;
	if (isCompleteSyncCreatorLrclibSource(source)
		&& !hasExactSyncCreatorLineShape(source.lineCharCounts, currentShape.lineCharCounts)) {
		// Validate the file before loading its exact text.
		timing.validate(timing.sanitize(data));
		const loaded = await prepareLrclibSource(source, isCurrent, signal);
		if (!loaded || !isCurrent()) return null;
		target = {
			...loaded, lrclibSource: loaded.lrclibSource || source,
			provider: SYNC_CREATOR_SOURCE_ADDON_ID, addonId: SYNC_CREATOR_SOURCE_ADDON_ID,
		};
		lrclibSource = target.lrclibSource;
	} else {
		// A local positional import can fit the current rows without vouching
		// for its file's LRCLIB ID. Submission verifies the editor's text anew.
		lrclibSource = [source, currentSource.lrclibSource].find(candidate =>
			doesSyncCreatorLrclibSourceMatchShape(candidate, currentShape)
		) || null;
		target = { ...currentSource, lrclibSource };
	}
	const sanitized = timing.sanitize(data, target.lyricsChars);
	timing.validate(sanitized);
	// Older exports do not name their lyrics. Only their rows can tell.
	// The editor counts spaces around a row, which the LRCLIB shape leaves out.
	const fitsRows = () => [
		currentShape.lineCharCounts, createSyncCreatorLyricDocument(lyricsText).lineChars.map(chars => chars.length),
	].some(counts => coversWholeLyricRows(sanitized.lines, counts));
	if (!isCompleteSyncCreatorLrclibSource(source) && !fitsRows() && !confirmOtherLyrics()) return null;
	const imported = { ...sanitized };
	if (lrclibSource) imported.source = lrclibSource;
	else delete imported.source;
	return { data: imported, target };
}
