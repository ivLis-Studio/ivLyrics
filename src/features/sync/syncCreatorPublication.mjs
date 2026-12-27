import { normalizeSyncDataIsrc } from "../../lyrics/syncDataIdentity.mjs";
import { isCompleteSyncCreatorLrclibSource } from './lrclibSyncSource.mjs';
import { hasPublishedSyncLines, prepareSyncCreatorPublishedSync, requestSyncCreatorPublishedSync } from './syncCreatorLoadedSource.mjs';
import { createSyncCreatorSubmissionData, inspectSyncCreatorSubmission } from './syncCreatorSubmission.mjs';
import {
	getSyncCreatorSubmitErrorMessage, isSyncCreatorLrclibSourceRejection, sendSyncCreatorSubmission,
} from './syncCreatorSubmissionTransport.mjs';
import { sanitizeSyncCreatorLastCharEnds } from './timingValidation.mjs';
import { finishSyncCreatorPublication, restoreSyncCreatorPublishedSession } from './syncCreatorSessionReplacement.mjs';

// A submission sends the state at the click. Moving to another line or saving
// a checkpoint changes nothing in it and must not cancel it.
export function captureSyncCreatorWork(workRef, ownsSource) {
	const work = workRef.current;
	return () => ownsSource() && work.every((value, index) => value === workRef.current[index]);
}

export function createSyncCreatorPublicationRunner({ isEditorOpen, captureDraftOwnership }) {
	let pending = false;
	return async function runPublication(operation, canContinue = () => true) {
		if (pending || !isEditorOpen()) return;
		pending = true;
		try {
			const ownsDraft = captureDraftOwnership();
			return await operation(() => isEditorOpen() && ownsDraft() && canContinue());
		} finally {
			pending = false;
		}
	};
}

export function createSyncCreatorPublicationActions({
	runPublication, track, canEdit, isRecording, hasHeldInput, lyrics, syncData, hasUnsubmittedSync,
	timing, vocals, draft, published, layout, editor, isEditorOpen, dialog, transport, clearPublishedCaches,
}) {
	const { text } = lyrics;
	const isProviderCurrent = () => track.getProvider() === track.provider;
	const canStillSubmit = () => isProviderCurrent() && !hasHeldInput();
	return {
		revert: () => runPublication(isDraftCurrent => revertSyncCreatorEdits({
			track, canEdit, recording: isRecording, lyricsText: text,
			hasLocalWork: hasUnsubmittedSync || Boolean(syncData?.lines?.length),
			readBaseline: published.readBaseline,
			getSyncService: transport.getSyncService, timing: { getCodec: timing.getCodec, sanitize: timing.sanitize },
			dialog: { ...dialog, setBusy: dialog.setReverting },
			isDraftCurrent,
			onReverted: data => restoreSyncCreatorPublishedSession(data, {
				isEditorOpen, isDraftCurrent, draft, layout, editor, updatePublishedBaseline: published.updateBaseline,
			}),
		})),
		submit: () => runPublication(isDraftCurrent => {
			const ownsSource = draft.captureSourceOwnership();
			const isSourceCurrent = () => ownsSource() && isProviderCurrent();
			return submitSyncCreatorEdits({
				track, canEdit, syncData, lyrics, timing, vocals, transport,
				dialog: { ...dialog, setBusy: dialog.setSubmitting },
				isDraftCurrent, isSourceCurrent,
				onPublished: (isrc, data, provider) => finishSyncCreatorPublication(isrc, data, {
					clearPublishedCaches: resolvedIsrc => clearPublishedCaches(resolvedIsrc, provider),
					isDraftCurrent, isEditorOpen, draft, editor, isSourceCurrent,
					updatePublishedBaseline: published.updateBaseline,
				}),
			});
		}, canStillSubmit),
	};
}

export async function submitSyncCreatorEdits({
	track, canEdit, syncData, lyrics, vocals, timing, transport, dialog, isDraftCurrent, onPublished,
	isSourceCurrent = isDraftCurrent,
}) {
	const { toast, translate, confirm, setBusy } = dialog;
	if (!canEdit || !isDraftCurrent()) return;
	if (!syncData?.lines || syncData.lines.length === 0) {
		toast.error(translate('syncCreator.noSyncData'));
		return;
	}
	let busy = false;
	try {
		const { materialize, attachSource, validate, compact } = timing;
		const materialized = sanitizeSyncCreatorLastCharEnds(materialize(syncData));
		const { multiVocalMode, coverage, metadata } = vocals;
		const result = inspectSyncCreatorSubmission({
			...coverage, syncData: materialized, lyricsLines: lyrics.lines,
			lineCharOffsets: lyrics.offsets, multiVocalMode,
		});
		if (result.issue) {
			const { key, lineNumber, fallback } = result.issue;
			toast.error(translate(key, { line: lineNumber }) || fallback);
			return;
		}
		if (result.incomplete && !confirm(translate('syncCreator.incompleteConfirm'))) return;

		const { id, title, artist, album, info, durationMs } = track;
		const provider = track.provider || track.getProvider?.();
		let expanded = attachSource(createSyncCreatorSubmissionData(materialized, {
			...metadata, multiVocalMode, trackDurationMs: durationMs,
		}));
		const resolveSource = provider === 'lrclib' && transport.resolveLrclibSource;
		if (provider === 'lrclib' && !resolveSource && !isCompleteSyncCreatorLrclibSource(expanded?.source)) {
			toast.error(translate('syncCreator.lrclibIdInvalid') || 'Enter a valid LRCLIB ID.');
			return;
		}
		validate(expanded);
		const encode = snapshot => compact(snapshot, lyrics.chars, lyrics.language || undefined);
		let encoded = encode(expanded);
		busy = true;
		setBusy(true);
		const sourceMismatch = () => toast.error(translate('syncCreator.lrclibSubmitMismatch'));
		const verifySource = async (source, rejectedSource) => {
			const verified = await resolveSource({ source, rejectedSource, lyricsText: lyrics.text, track, isDraftCurrent });
			if (!isDraftCurrent()) return null;
			if (!verified) {
				sourceMismatch();
				return null;
			}
			if (verified.lrclibId !== String(source?.lrclibId || '') && !confirm(translate('syncCreator.lrclibSubmitUseMatch', {
				id: verified.lrclibId, title: verified.trackName, artist: verified.artistName,
				album: verified.albumName, duration: verified.duration,
			}))) return null;
			return verified;
		};
		if (resolveSource) {
			const source = await verifySource(expanded.source || track.lrclibSource);
			if (!source) return;
			expanded = { ...expanded, source };
			encoded = encode(expanded);
		}
		const isrc = track.isrc
			|| await transport.getSyncService()?.resolveTrackIsrc?.(id, { ...info, title, artist, album })
			|| '';
		if (!isDraftCurrent()) return;
		if (!isrc) {
			toast.error(translate('syncCreator.isrcMissing'));
			return;
		}

		const send = async syncData => {
			try {
				return await sendSyncCreatorSubmission({
					...transport, isDraftCurrent,
					saveWork: data => transport.saveWork(data, isrc),
					syncData,
					trackId: id, provider, isrc, title, artist, album, durationMs, translate,
				});
			} catch (error) {
				if (!resolveSource || !isSyncCreatorLrclibSourceRejection(error)) throw error;
				return error;
			}
		};
		let submission = await send(encoded);
		if (resolveSource && isSyncCreatorLrclibSourceRejection(submission) && isDraftCurrent()) {
			const source = await verifySource(expanded.source, expanded.source);
			if (!source) return;
			expanded = { ...expanded, source };
			submission = await send(encode(expanded));
		}
		if (!submission.submitted) {
			if (!submission.cancelled && isSourceCurrent()) {
				if (resolveSource && isSyncCreatorLrclibSourceRejection(submission)) sourceMismatch();
				else toast.error(submission.message);
			}
			return;
		}
		try {
			// The server has it, whatever was edited in the meantime.
			if (isSourceCurrent()) toast.success(translate('syncCreator.submitSuccess'));
			await onPublished(isrc, expanded, provider);
		} catch (error) {
			console.warn('[SyncDataCreator] Failed to refresh local state after publishing:', error);
		}
	} catch (error) {
		console.error('[SyncDataCreator] Submit error:', error);
		if (isSourceCurrent()) toast.error(getSyncCreatorSubmitErrorMessage(error, translate));
	} finally {
		if (busy) setBusy(false);
	}
}

export async function revertSyncCreatorEdits({
	track, canEdit, recording, lyricsText, hasLocalWork, readBaseline, getSyncService, timing, dialog,
	isDraftCurrent, onReverted,
}) {
	const { toast, translate, confirm, setBusy } = dialog;
	if (!canEdit || !isDraftCurrent()) return;
	if (recording()) {
		toast.error(translate('syncCreator.historyStopRecording') || '기록을 멈춘 뒤 작업 내역을 복원하세요.');
		return;
	}
	if (!lyricsText || !lyricsText.trim()) {
		toast.error(translate('syncCreator.noLyrics') || 'No lyrics loaded');
		return;
	}
	if (hasLocalWork && !confirm(translate('syncCreator.revertConfirm') || 'Discard local sync edits and reload the published sync?')) return;

	setBusy(true);
	try {
		const { id, isrc, title, artist, album } = track;
		const provider = track.provider || track.getProvider?.() || null;
		let publishedBody = null;
		let lookupFailed = false;
		const service = getSyncService();
		if (service && id) {
			try {
				const existing = await requestSyncCreatorPublishedSync(service, id, provider, { isrc, title, artist, album });
				if (existing?.syncData?.lines) publishedBody = existing.syncData;
			} catch (error) {
				lookupFailed = true;
				console.warn('[SyncDataCreator] Failed to reload the published sync data:', error);
			}
		}

		if (!isDraftCurrent()) return;
		publishedBody ||= readBaseline();
		if (!hasPublishedSyncLines(publishedBody)) {
			toast.error(translate(lookupFailed ? 'syncCreator.publishedLoadError' : 'syncCreator.noPublishedSync'));
			return;
		}
		const restored = prepareSyncCreatorPublishedSync(publishedBody, lyricsText, timing);
		if (!restored) throw new Error(translate('syncCreator.revertMismatch') || 'Published sync does not match the current lyrics.');
		if (await onReverted(restored)) {
			toast.success(translate('syncCreator.reverted') || 'Reloaded the published sync.');
		}
	} catch (error) {
		console.error('[SyncDataCreator] Failed to revert to the published sync:', error);
		if (isDraftCurrent()) toast.error(error?.message || translate('syncCreator.submitError'));
	} finally {
		setBusy(false);
	}
}

export async function clearSyncCreatorPublishedCaches(resolvedIsrc, {
	trackId, trackUri = trackId ? `spotify:track:${trackId}` : null, trackIsrc, provider,
	readSyncCreatorSyncService, getLyricsService, invalidatePageCache, dispatchSyncDataUpdated, warn = console.warn,
}) {
	const cacheIsrc = normalizeSyncDataIsrc(resolvedIsrc) || trackIsrc;
	const clearCache = async (name, clear) => {
		try {
			await clear();
		} catch (error) {
			warn(`[SyncDataCreator] Failed to clear the ${name} cache after sync-data submit:`, error);
		}
	};
	if (cacheIsrc || trackId) {
		await clearCache('published sync', () => readSyncCreatorSyncService()?.clearCache?.(
			cacheIsrc || trackId, cacheIsrc ? { isrc: cacheIsrc } : {},
		));
	}
	if (trackUri) {
		await clearCache('shared lyrics', () => getLyricsService()?.clearLyricsSnapshot?.(trackUri));
	}
	if (trackId) {
		await clearCache('persistent lyrics', () => getLyricsService()?.clearTrackCache?.(trackId));
	}
	if (trackUri) {
		await clearCache('page lyrics', () => invalidatePageCache?.(trackUri));
	}
	dispatchSyncDataUpdated({ isrc: cacheIsrc || null, trackId, trackUri, provider });
}
