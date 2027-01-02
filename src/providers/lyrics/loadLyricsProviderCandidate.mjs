import {
    LYRICS_TYPES, SYNC_DATA_RENDERER_VERSION, hasLyricsContent,
    inferKaraokeGranularity, applyKaraokeGranularity, filterProviderCandidateResult,
} from "./lyricsProviderTypes.mjs";
import { canApplyLrcRedWordTiming, normalizeLrcRedIsrc } from "./lrcRedWordTiming.mjs";
import { withPlayableLrclibRows } from "./lrclibPlayableRows.mjs";
import { createLyricsProviderTimingEnrichment } from "./enrichLyricsProviderTiming.mjs";
import { readMarketplaceLyricsCacheRevision } from "../../features/marketplace/marketplaceRuntime.mjs";

const CORRECTED_TIMING_WAIT_MS = 3000;

// Entries of 8.0.13 do not say when their sync was published. They are newer
// than this renderer and so hold every correction from before its release.
const RENDERER_RELEASED_AT = Date.parse(SYNC_DATA_RENDERER_VERSION.slice(0, 10)) / 1000;

export function createLyricsProviderCandidateLoader({
    readLyricsService, readSyncDataService, readPseudoKaraoke,
    normalizeProviderInstrumentalBreaks, readAddonDebug, debug,
}) {
    const { refreshContributorIdentity, applyRegisteredTiming, applyPseudoTiming } =
        createLyricsProviderTimingEnrichment({ readLyricsService, readSyncDataService, readPseudoKaraoke });

    // Corrections that were looked up in this session, whether or not they fit.
    const checkedCorrections = new Set();

    // Cached lyrics hold the rows of the sync they were timed with, so a
    // corrected sync needs the provider's own lines again. If these are slow,
    // the cached timing plays now and the corrected one at a later start.
    async function loadCorrectedTiming(load) {
        let timer;
        const deadline = new Promise(resolve => { timer = setTimeout(resolve, CORRECTED_TIMING_WAIT_MS, null); });
        try {
            const candidate = await Promise.race([load().catch(() => null), deadline]);
            return candidate?.result?.syncDataApplied ? candidate : null;
        } finally {
            clearTimeout(timer);
        }
    }

    // Fetches a provider result, preferring a still-valid cache entry over a
    // fresh provider.getLyrics() call. Mirrors the original try/finally: the
    // AddonDebug timing span always closes, cache-lookup failures are swallowed
    // with a warning, and debug logs fire in the same order. Returns the raw
    // result plus whether it came from cache and whether the provider was hit.
    async function resolveProviderResult(provider, info, lyricsCacheId, marketplaceRevision, debugTiming, { isCurrent, signal, trackIsrc }) {
        let result = null;
        let cacheHit = false;
        let providerFetched = false;

        try {
            // A file-backed provider restores its source identity before cache
            // comparison, so a previous online result cannot hide a local DB.
            const prepared = await provider.prepareLyricsLookup?.(info);
            if (isCurrent() && lyricsCacheId && readLyricsService()?.getCachedLyrics) {
                try {
                    // Cache repair may have already read this exact key, including a miss.
                    const cached = prepared?.cacheId === lyricsCacheId && Object.hasOwn(prepared, 'cachedLyrics')
                        ? prepared.cachedLyrics
                        : await readLyricsService().getCachedLyrics(lyricsCacheId, provider.id);
                    const isProviderCacheCurrent = cached && (!provider.cacheVersion || cached.cacheVersion === provider.cacheVersion)
                        && (cached.marketplaceLyricsRevision ?? null) === marketplaceRevision;
                    const isSyncDataRendererCurrent = !cached?.syncDataApplied
                        || cached.syncDataRendererVersion === SYNC_DATA_RENDERER_VERSION;
                    if (isProviderCacheCurrent && isSyncDataRendererCurrent) {
                        result = cached;
                        cacheHit = true;
                        debug(`[LyricsAddonManager] Cache hit for ${provider.id}`);
                    } else if (isProviderCacheCurrent && !isSyncDataRendererCurrent) {
                        debug(`[LyricsAddonManager] Sync-data renderer cache mismatch for ${provider.id}, refetching...`);
                    } else if (cached) {
                        debug(`[LyricsAddonManager] Cache version mismatch for ${provider.id}, refetching...`);
                    }
                } catch (error) {
                    console.warn(`[LyricsAddonManager] Cache lookup failed for ${provider.id}:`, error);
                }
            }

            if (!result && isCurrent()) {
                let options = provider.supportsAbortSignal && signal ? { signal } : undefined;
                // An empty answer also saves the provider a second metadata lookup.
                if (provider.acceptsTrackIsrc) options = { ...options, trackIsrc: trackIsrc || '' };
                result = await (options ? provider.getLyrics(info, options) : provider.getLyrics(info));
                providerFetched = true;
            }
        } finally {
            if (debugTiming) {
                readAddonDebug().timeEnd('lyrics', `provider:${provider.id}`);
            }
        }

        return { result, cacheHit, providerFetched };
    }

    return async function loadProviderCandidate(provider, info, context, typeSettings, isPseudoKaraokeResult) {
        const {
            lyricsCacheId: playbackCacheId, trackId, trackIsrc, isCurrent = () => true, signal, correctsTiming = false,
        } = context;
        // The editor must neither reuse playback-only mirror/local lyrics
        // nor replace those playback results with its official source.
        const lyricsCacheId = info?.lrclibOfficialOnly && provider.id === 'lrclib' ? null : playbackCacheId;
        const allowCharacter = typeSettings[LYRICS_TYPES.CHARACTER];
        const allowWord = typeSettings[LYRICS_TYPES.WORD];
        const allowKaraoke = allowCharacter || allowWord;
        const allowSynced = typeSettings[LYRICS_TYPES.SYNCED];
        const allowUnsynced = typeSettings[LYRICS_TYPES.UNSYNCED];

        if (!allowKaraoke && !allowSynced && !allowUnsynced) {
            debug(`[LyricsAddonManager] All lyrics types disabled for ${provider.id}, skipping`);
            return null;
        }

        debug(`[LyricsAddonManager] Trying provider: ${provider.id}`);
        debug(`[LyricsAddonManager] User settings for ${provider.id}: character=${allowCharacter}, word=${allowWord}, synced=${allowSynced}, unsynced=${allowUnsynced}`);

        const addonDebug = readAddonDebug();
        const debugTiming = addonDebug?.isEnabled();
        if (debugTiming) addonDebug.time('lyrics', `provider:${provider.id}`);

        const marketplaceRevision = readMarketplaceLyricsCacheRevision(provider);
        const fetched = await resolveProviderResult(
            provider, info, correctsTiming ? null : lyricsCacheId, marketplaceRevision, debugTiming,
            { isCurrent, signal, trackIsrc: trackId && trackIsrc },
        );
        if (!isCurrent()) return null;
        let result = fetched.result;
        const { cacheHit, providerFetched } = fetched;

        const isForSong = !result?.uri || result.uri === info.uri;
        if (!result || result.error || !isForSong) {
            debug(`[LyricsAddonManager] Provider ${provider.id} returned error:`, result?.error);
            return result?.notFound === true && isForSong ? { notFound: true } : null;
        }

        const normalizedInstrumentalBreaks = normalizeProviderInstrumentalBreaks(result, info);
        // Timing services can mutate the result object. The cache and add-on
        // retain ownership of the value they handed us.
        result = { ...normalizedInstrumentalBreaks.result };
        const timingContext = { trackId, trackIsrc, isCurrent };

        const hasRedactedContributors = cacheHit && result.syncDataApplied
            && Array.isArray(result.contributors)
            && result.contributors.some(item => item?.identityRedacted === true);
        if (hasRedactedContributors) {
            const updatedAt = await refreshContributorIdentity(result, provider.id, info, timingContext);
            if (!isCurrent()) return null;
            const correction = JSON.stringify([provider.id, lyricsCacheId, updatedAt]);
            const isCorrected = result.syncDataUpdatedAt === undefined
                ? updatedAt >= RENDERER_RELEASED_AT
                : updatedAt !== result.syncDataUpdatedAt;
            if (allowCharacter && updatedAt && isCorrected && !checkedCorrections.has(correction)) {
                checkedCorrections.add(correction);
                const corrected = await loadCorrectedTiming(() => loadProviderCandidate(
                    provider, info, { ...context, correctsTiming: true }, typeSettings, isPseudoKaraokeResult,
                ));
                if (!isCurrent()) {
                    checkedCorrections.delete(correction);
                    return null;
                }
                if (corrected) return corrected;
            }
        }

        result = applyKaraokeGranularity(result);
        const resultHasKaraoke = hasLyricsContent(result.karaoke);
        const resultKaraokeGranularity = resultHasKaraoke
            ? inferKaraokeGranularity(result)
            : '';
        const resultHasCharacterKaraoke = resultHasKaraoke
            && resultKaraokeGranularity === LYRICS_TYPES.CHARACTER;
        const resultHasSynced = hasLyricsContent(result.synced);
        const resultHasUnsynced = hasLyricsContent(result.unsynced);
        const needsCharacterKaraoke = allowCharacter && (
            !resultHasCharacterKaraoke
            || isPseudoKaraokeResult(result)
        );
        const hasBaseLyrics = resultHasSynced || resultHasUnsynced;
        const shouldApplyRegisteredSyncData = needsCharacterKaraoke && hasBaseLyrics;

        debug(`[LyricsAddonManager] Got lyrics from: ${provider.id}`, {
            hasKaraoke: resultHasKaraoke,
            hasSynced: resultHasSynced,
            hasUnsynced: resultHasUnsynced,
            provider: result.provider
        });
        console.info('[ivLyrics sync-data]', 'LyricsAddonManager:sync-check', {
            providerId: provider.id,
            resultProvider: result.provider || null,
            shouldApplyRegisteredSyncData,
            allowCharacter,
            allowWord,
            hasKaraoke: resultHasKaraoke,
            karaokeGranularity: resultKaraokeGranularity || null,
            hasSynced: resultHasSynced,
            hasUnsynced: resultHasUnsynced,
            needsCharacterKaraoke,
            hasBaseLyrics,
            isrc: trackIsrc || null,
            hasSyncDataService: !!readSyncDataService()?.getSyncData
        });

        const syncDataAppliedThisCall = shouldApplyRegisteredSyncData
            && await applyRegisteredTiming(result, provider.id, info, timingContext, resultHasSynced);
        if (!isCurrent()) return null;

        const pseudoKaraokeChanged = allowKaraoke && await applyPseudoTiming(result, info, isCurrent);
        if (!isCurrent()) return null;

        // Sync-data and pseudo-karaoke can rebuild line objects after the
        // provider result was normalized. Normalize once more at the final
        // boundary so every provider and lyric type keeps the same marker.
        const finalInstrumentalBreaks = normalizeProviderInstrumentalBreaks(result, info);
        result = applyKaraokeGranularity(finalInstrumentalBreaks.result);
        const instrumentalBreaksNormalized = normalizedInstrumentalBreaks.changed
            || finalInstrumentalBreaks.changed;

        const {
            finalResult,
            finalKaraokeGranularity,
            hasKaraoke,
            hasCharacterKaraoke,
            hasWordKaraoke,
            hasSynced,
            hasUnsynced,
            isPseudoKaraoke
        } = filterProviderCandidateResult(
            result,
            { allowKaraoke, allowCharacter, allowWord, allowSynced, allowUnsynced },
            isPseudoKaraokeResult
        );

        debug(`[LyricsAddonManager] After filtering for ${provider.id}:`, {
            hasKaraoke,
            karaokeGranularity: hasKaraoke ? finalKaraokeGranularity : null,
            hasSynced,
            hasUnsynced,
            isPseudoKaraoke
        });

        const shouldUpdateCache = (!cacheHit && providerFetched)
            || syncDataAppliedThisCall
            || pseudoKaraokeChanged
            || instrumentalBreaksNormalized;
        if (
            (hasKaraoke || hasSynced || hasUnsynced)
            && lyricsCacheId
            && readLyricsService()?.cacheLyrics
            && !result.skipCache
            && shouldUpdateCache
            && (!correctsTiming || result.syncDataApplied)
            && isCurrent()
        ) {
            const cachePayload = { ...result };
            if (marketplaceRevision !== null) cachePayload.marketplaceLyricsRevision = marketplaceRevision;
            if (cachePayload.syncDataApplied) {
                cachePayload.syncDataRendererVersion = SYNC_DATA_RENDERER_VERSION;
            }
            delete cachePayload.skipCache;
            const service = readLyricsService();
            if (provider.id === 'lrcred' && service.updateCachedLyrics && !cachePayload.syncDataApplied
                && (!cachePayload.karaoke?.length || isPseudoKaraokeResult(cachePayload))) {
                // A provider lookup can finish its sync-data checks after the
                // background job has already saved real word timings.
                service.updateCachedLyrics(lyricsCacheId, provider.id, current => {
                    if (!isCurrent()) return null;
                    const keepTiming = current?.cacheVersion === cachePayload.cacheVersion
                        && normalizeLrcRedIsrc(current?.lrcred?.isrc)
                        && current.karaoke?.length && !current.error
                        && (current.syncDataApplied
                            ? current.syncDataRendererVersion === SYNC_DATA_RENDERER_VERSION
                            : !isPseudoKaraokeResult(current))
                        && canApplyLrcRedWordTiming(cachePayload, current, isPseudoKaraokeResult);
                    return keepTiming ? null : cachePayload;
                });
            } else {
                service.cacheLyrics(lyricsCacheId, provider.id, cachePayload, isCurrent);
            }
        }

        const showsLrclibRows = provider.id === 'lrclib' && !info?.lrclibOfficialOnly
            && hasSynced && !hasKaraoke && !finalResult.syncDataApplied;
        return {
            provider,
            cacheHit,
            result: showsLrclibRows
                ? normalizeProviderInstrumentalBreaks(withPlayableLrclibRows(finalResult), info).result
                : finalResult,
            hasKaraoke,
            hasCharacterKaraoke,
            hasWordKaraoke,
            hasSynced,
            hasUnsynced,
            isPseudoKaraoke
        };
    };
}
