import { normalizeDurationMilliseconds, selectBestCandidate } from "./openLyricsTrackMatch.mjs";
import { hasLostKoreanSpacing, parseOpenResponse, selectBestLyricsPayloadCandidate } from "./openLyricsRemoteResponse.mjs";
import { isNothingFoundStatus } from "./lyricsProviderTypes.mjs";

// How long the other services may still answer after one sent Korean lyrics without spaces.
const SPACING_WAIT_MS = 5000;
// The primary lookup has the most exact timing, but rarely answers first.
const PRIMARY_WAIT_MS = 1500;

const hasWordTiming = candidate => Boolean(candidate?.parsed?.karaoke?.length);
const isTimed = candidate => hasWordTiming(candidate) || Boolean(candidate?.parsed?.synced?.length);

export function parseJinaReaderBody(text) {
    const raw = String(text || '');
    const marker = 'Markdown Content:';
    const markerIndex = raw.indexOf(marker);
    let content = markerIndex >= 0
        ? raw.slice(markerIndex + marker.length).trim()
        : raw.trim();
    content = content
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
    try {
        return JSON.parse(content);
    } catch (_error) {
        return null;
    }
}

export function createOpenLyricsFetch({ endpoints, request, timeoutMs, parsePayload, readSyncDataService, skipsUnspacedKorean = () => true }) {
    const catalogSearchHost = new URL(endpoints.catalogSearch).hostname;

    async function fetchJson(url, parentSignal = null) {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
        const abortFromParent = () => {
            // A transport may never settle after cancellation.
            clearTimeout(timer);
            controller?.abort();
        };
        if (parentSignal?.aborted) abortFromParent();
        else parentSignal?.addEventListener?.('abort', abortFromParent, { once: true });
        try {
            try {
                const response = await request(url.toString(), {
                    headers: { Accept: 'application/json' },
                    credentials: 'omit',
                    signal: controller?.signal
                });
                const body = await response.json().catch(() => null);
                return { response, body, transport: 'direct' };
            } catch (error) {
                if (controller?.signal?.aborted || url.hostname !== catalogSearchHost) throw error;
                const response = await request(`${endpoints.readerPrefix}${url.toString()}`, {
                    headers: { Accept: 'text/plain' },
                    credentials: 'omit',
                    signal: controller?.signal
                });
                const body = parseJinaReaderBody(await response.text());
                return { response, body, transport: 'jina-reader' };
            }
        } finally {
            if (timer) clearTimeout(timer);
            parentSignal?.removeEventListener?.('abort', abortFromParent);
        }
    }

    function buildSearchTerm(info) {
        return [info?.title, info?.artist].map(value => String(value || '').trim()).filter(Boolean).join(' ');
    }

    // An answer without the expected rows is a failure, unless it says that there are none.
    async function fetchRows(url, signal, readRows, onFailure) {
        const { response, body } = await fetchJson(url, signal);
        const rows = response.ok ? readRows(body) : null;
        if (!Array.isArray(rows) && !isNothingFoundStatus(response.status)) onFailure();
        return { rows: Array.isArray(rows) ? rows : [], body };
    }

    async function fetchStructuredCandidate(info, signal, onFailure) {
        const searchUrl = new URL(endpoints.providerSearch);
        searchUrl.searchParams.set('q', buildSearchTerm(info));
        const search = await fetchRows(searchUrl, signal, body => body, onFailure);
        const candidates = search.rows.map(item => ({
            id: String(item?.hash || ''),
            title: item?.title || '',
            artist: item?.artist || '',
            album: item?.album || '',
            durationSeconds: Number(item?.duration || 0),
            raw: item
        }));
        const match = selectBestCandidate(candidates, info);
        if (!match) return null;

        // The non-word response still includes normalized syllable timings and the original
        // source text. That reference is needed to restore omitted zero-duration whitespace.
        for (const wordTiming of [false, true]) {
            const lyricsUrl = new URL(endpoints.providerLyrics);
            lyricsUrl.searchParams.set('id', match.candidate.id);
            lyricsUrl.searchParams.set('word', String(wordTiming));
            lyricsUrl.searchParams.set('v', '2');
            const lyrics = await fetchRows(lyricsUrl, signal, body => body?.lyrics, onFailure);
            if (lyrics.rows.length > 0) {
                return {
                    source: 'structured_api',
                    payload: lyrics.body,
                    match
                };
            }
        }
        return null;
    }

    async function fetchCatalogCandidate(info, signal, onFailure) {
        const searchUrl = new URL(endpoints.catalogSearch);
        searchUrl.searchParams.set('term', buildSearchTerm(info));
        searchUrl.searchParams.set('entity', 'song');
        searchUrl.searchParams.set('limit', '25');
        const search = await fetchRows(searchUrl, signal, body => body?.results, onFailure);
        const candidates = search.rows.map(item => ({
            id: String(item?.trackId || ''),
            title: item?.trackName || '',
            artist: item?.artistName || '',
            album: item?.collectionName || '',
            durationSeconds: Number(item?.trackTimeMillis || 0) / 1000,
            raw: item
        }));
        const match = selectBestCandidate(candidates, info);
        if (!match) return null;

        const lyricsUrl = new URL(endpoints.catalogLyrics);
        lyricsUrl.searchParams.set('id', match.candidate.id);
        lyricsUrl.searchParams.set('v', '2');
        const lyrics = await fetchRows(lyricsUrl, signal, body => body?.lyrics, onFailure);
        if (lyrics.rows.length === 0) return null;
        return {
            source: 'catalog_api',
            payload: lyrics.body,
            match
        };
    }

    // onBest tells the best lyrics so far, in case the other search takes too long.
    async function fetchPrimaryLyrics(info, signal, onFailure, isUsable, onBest) {
        const durationMs = normalizeDurationMilliseconds(info);
        let best = null;
        const attempts = await Promise.allSettled([
            fetchCatalogCandidate(info, signal, onFailure),
            fetchStructuredCandidate(info, signal, onFailure)
        ].map(async search => {
            const candidate = await search;
            if (!candidate) return;
            const parsed = parsePayload(candidate.payload, durationMs, info);
            if (!isUsable(parsed)) return;
            best = selectBestLyricsPayloadCandidate([best, { ...candidate, parsed }].filter(Boolean));
            onBest(best);
        }));
        if (attempts.some(attempt => attempt.status === 'rejected')) onFailure();
        if (!best) {
            const timeout = attempts.find(attempt => (
                attempt.status === 'rejected'
                && (attempt.reason?.name === 'AbortError' || attempt.reason?.name === 'TimeoutError')
            ));
            if (timeout && attempts.every(attempt => attempt.status === 'rejected')) throw timeout.reason;
        }
        return best;
    }

    function normalizeIsrc(value) {
        const isrc = String(value || '').replace(/[\s-]/g, '').toUpperCase();
        return /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc) ? isrc : '';
    }

    async function resolveIsrc(info) {
        const service = readSyncDataService();
        const trackId = String(info?.uri || '').match(/^spotify:track:([A-Za-z0-9]{22})$/)?.[1];
        const known = normalizeIsrc(info?.isrc || info?.external_ids?.isrc || info?.externalIds?.isrc
            || service?.getTrackIsrc?.(trackId, info));
        return known || normalizeIsrc(await service?.resolveTrackIsrc?.(trackId, info));
    }

    async function fetchRemoteLyrics(source, isrcPromise, info, signal, onFailure, isUsable) {
        const isrc = await isrcPromise;
        if (!isrc || signal?.aborted) return null;
        const url = new URL(source === 'server-a' ? endpoints.aggregateOne : endpoints.aggregateTwo);
        url.searchParams.set('isrc', isrc);
        const { response, body } = await fetchJson(url, signal);
        const lyrics = source === 'server-a' ? body?.primary ?? body?.tracks : body?.lines ?? body?.plain;
        if (!isNothingFoundStatus(response.status) && (!response.ok || body?.error || lyrics == null)) onFailure();
        if (!response.ok) return null;
        const returnedIsrc = normalizeIsrc(body?.metadata?.isrc || body?.track?.isrc);
        if (returnedIsrc && returnedIsrc !== isrc) return null;
        return parseOpenResponse(body, source, normalizeDurationMilliseconds(info), isUsable);
    }

    // onFailure tells that a source did not answer, so finding nothing is not final.
    async function fetchBestLyrics(info, parentSignal = null, onFailure = () => {}) {
        const controller = new AbortController();
        const abort = () => controller.abort();
        if (parentSignal?.aborted) abort();
        else parentSignal?.addEventListener('abort', abort, { once: true });
        const skipsUnspaced = skipsUnspacedKorean();
        const isrc = resolveIsrc(info).catch(() => '');
        try {
            return await new Promise(resolve => {
                let remaining = 3, settled = false, isPrimaryPending = true;
                let primary = null, held = null, heldTimer = null, spacingTimer = null;
                const readBest = () => {
                    // Untimed primary lyrics do not replace timed ones.
                    if (!primary || (isTimed(held) && !isTimed(primary))) return held;
                    // The search that is still missing may be the one with word timing.
                    return isPrimaryPending && hasWordTiming(held) && !hasWordTiming(primary) ? held : primary;
                };
                const settle = candidate => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(heldTimer);
                    clearTimeout(spacingTimer);
                    resolve(candidate);
                    controller.abort();
                };
                // Checked before the best lyrics are chosen, so that skipped ones cannot displace others.
                const isUsable = parsed => {
                    if (!skipsUnspaced || !hasLostKoreanSpacing(parsed)) return true;
                    // The services cut off here may have had lyrics.
                    if (!settled) spacingTimer ??= setTimeout(() => { onFailure(); settle(readBest()); }, SPACING_WAIT_MS);
                    return false;
                };
                const finish = (candidate, isPrimary = false) => {
                    remaining--;
                    if (settled) return;
                    if (isPrimary) isPrimaryPending = false;
                    else held = selectBestLyricsPayloadCandidate([held, candidate].filter(Boolean));
                    if (remaining === 0 || controller.signal.aborted || (readBest() && !isPrimaryPending)) {
                        settle(readBest());
                    } else if (held) {
                        heldTimer ??= setTimeout(() => settle(readBest()), PRIMARY_WAIT_MS);
                    }
                };
                // Resolve even when an ISRC lookup or a transport ignores cancellation.
                controller.signal.addEventListener('abort', () => finish(null), { once: true });
                const tasks = [
                    fetchPrimaryLyrics(info, controller.signal, onFailure, isUsable, best => { primary = best; }),
                    fetchRemoteLyrics('server-a', isrc, info, controller.signal, onFailure, isUsable),
                    fetchRemoteLyrics('server-b', isrc, info, controller.signal, onFailure, isUsable)
                ];
                tasks.forEach((task, index) => task.then(answer => finish(answer, index === 0), () => {
                    onFailure();
                    finish(null, index === 0);
                }));
                if (controller.signal.aborted) finish(null);
            });
        } finally {
            controller.abort();
            parentSignal?.removeEventListener('abort', abort);
        }
    }

    return { fetchBestLyrics };
}
