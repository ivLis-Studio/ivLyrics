import { SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC } from './timingValidation.mjs';

const SYNC_DATA_URL = 'https://lyrics.api.ivl.is/lyrics/sync-data';
const SYNC_DATA_REQUEST_VERSION = '20260701';
const SYNC_CREATOR_WORK_TIMEOUT_MS = 30_000;

// 20.016 + 60 falls just short of 80.016 in seconds. Trim only such uploads,
// before computing patches and hashes, so drafts and files keep the exact end.
export function prepareSyncCreatorUpload(data) {
    if (data?.version !== 6) return data;
    const limit = SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC;
    const lastMark = (timing) => {
        const tail = timing.runs?.at(-1)?.timing ?? timing;
        return (tail.deltaMs || []).reduce((time, delta) => time + delta, tail.startMs);
    };
    const adjust = (target) => {
        const key = target.derivedTiming ? 'derivedTiming' : 'timing';
        const timing = target[key];
        if (timing?.endMs === undefined) return target;
        // A derived line has full, ordered coverage by its parts.
        const lastMs = target.derivedTiming
            ? Math.max(...target.parallel.parts.map(part => lastMark(part.timing))) : lastMark(timing);
        if (timing.endMs - lastMs !== limit * 1000 || timing.endMs / 1000 <= lastMs / 1000 + limit) return target;
        return { ...target, [key]: { ...timing, endMs: timing.endMs - 1 } };
    };
    const lines = data.lines.map(line => {
        const next = adjust(line);
        if (!line.parallel) return next;
        return { ...next, parallel: { ...line.parallel, parts: line.parallel.parts.map(adjust) } };
    });
    return { ...data, lines };
}

function isSyncCreatorLrclibSourceRejection(error) {
    return error?.status === 400 && (error.code === 'LRCLIB_SOURCE_MISMATCH'
        || /^(?:The lyric source has changed or its line boundaries do not match LRCLIB|The LRCLIB source does not contain supported lyrics)/.test(error.message || ''));
}

function getSyncCreatorSubmitErrorMessage(error, translate) {
    // HTTP failures can themselves mention a network timeout upstream.
    if (Number.isInteger(error?.status)) return error.message || translate('syncCreator.submitError');
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
        return translate('syncCreator.submitTimeoutError');
    }
    if (error?.name === 'NetworkError'
        || /failed to fetch|fetch failed|network request failed|networkerror|load failed/i.test(error?.message || '')) {
        return translate('syncCreator.submitNetworkError');
    }
    return error?.message || translate('syncCreator.submitError');
}

function readHttpError(response, result, translate) {
    return result?.error || result?.message || translate('syncCreator.submitServerError', { status: response.status });
}

async function requestSyncCreatorWork(payload, {
    fetch,
    getHeaders,
    translate,
    schedule,
    cancel,
    createAbortController = () => new AbortController(),
}) {
    const controller = createAbortController();
    // Allow the server's bounded LRCLIB verification retries to finish.
    const timeout = schedule(() => controller.abort(), SYNC_CREATOR_WORK_TIMEOUT_MS);
    try {
        const response = await fetch(`${SYNC_DATA_URL}/work`, {
            method: 'POST',
            signal: controller.signal,
            headers: getHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) {
            const failure = new Error(readHttpError(response, result, translate));
            failure.status = response.status;
            failure.code = result?.code;
            throw failure;
        }
        return result;
    } finally {
        cancel(timeout);
    }
}

async function sendSyncCreatorSubmission({
    syncData,
    trackId,
    provider,
    isrc,
    title,
    artist,
    album,
    durationMs,
    account,
    requireAuth,
    saveWork,
    getSyncService,
    fetch,
    getHeaders,
    translate,
    isDraftCurrent = () => true,
}) {
    const authOperation = {};
    const session = account?.captureAccountSession?.();
    const assertAccountCurrent = () => {
        if (session && !account.isAccountSessionCurrent(session)) {
            throw new Error(translate('syncCreator.loginRequired'));
        }
    };
    await requireAuth(authOperation);
    if (!isDraftCurrent()) return { cancelled: true };
    assertAccountCurrent();
    syncData = prepareSyncCreatorUpload(syncData);
    const workMetadata = await saveWork(syncData);
    if (!isDraftCurrent()) return { cancelled: true };
    assertAccountCurrent();
    const metadata = { ...workMetadata, isrc, title, artist, album, ...(durationMs > 0 ? { durationMs } : {}) };
    const service = getSyncService();
    if (service?.submitSyncData) {
        const submitted = await service.submitSyncData(trackId, provider, syncData, metadata, {
            account, authOperation, isDraftCurrent,
        });
        if (!submitted && !isDraftCurrent()) return { cancelled: true };
        return submitted ? { submitted: true } : { submitted: false, message: translate('syncCreator.submitError') };
    }

    const response = await fetch(SYNC_DATA_URL, {
        method: 'POST',
        headers: getHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
            isrc,
            'request-version': SYNC_DATA_REQUEST_VERSION,
            provider,
            syncData,
            ...metadata,
            ...(trackId ? { trackId } : {}),
        }),
    });
    if (response.ok) return { submitted: true };
    const result = await response.json().catch(() => null);
    return { submitted: false, message: readHttpError(response, result, translate), status: response.status, code: result?.code };
}

export { getSyncCreatorSubmitErrorMessage, isSyncCreatorLrclibSourceRejection, requestSyncCreatorWork, sendSyncCreatorSubmission };
