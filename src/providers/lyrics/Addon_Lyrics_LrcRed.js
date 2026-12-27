import { createRuntimeDebugLogger, writeRuntimeDebug } from "#ivlyrics/spicetify/runtimeDebug.mjs";
import { readTrackIdentityService } from "../../core/trackIdentity.mjs";
/**
 * ================================================================================
 * lrc.red Lyrics Provider Addon
 * ================================================================================
 *
 * 이 파일은 lrc.red(https://lrc.red) 가사 데이터베이스에서
 * 가사를 검색하고 가져오는 Spicetify 애드온입니다.
 *
 * 【주요 기능】
 * - lrc.red 검색 API를 통한 구조화 검색(제목 + 가수)
 * - ISRC 기반 가사 상세 조회 및 TTML/LRC 가사 파싱
 * - 단어 수준 타이밍을 활용한 노래방/싱크/일반 가사 지원
 * - 네트워크 오류 시 자동 재시도 및 폴백
 *
 * 【검색 전략】
 * - /search.json?q={title} {artist} 검색 후 후보 매칭
 * - 제목/아티스트 유사도와 duration 기반으로 최적 후보 선택
 * - /s/{isrc}.ttml 우선 파싱, 실패 시 /s/{isrc}.lrc 폴백
 *
 * @addon-type lyrics        - 가사 제공자 타입의 애드온
 * @id lrcred               - 고유 식별자
 * @name lrc.red            - 표시 이름
 * @version 1.0.0           - 버전 정보
 * @author default          - 제작자
 * @default-enabled true    - 기본 활성화 (Open Lyrics 다음 2순위)
 * @supports karaoke: true  - 단어 수준 노래방 모드 지원
 * @supports synced: true   - 시간 동기화된 가사 지원
 * @supports unsynced: true - 시간 동기화 없는 일반 가사 지원
 */

import { getRuntimeService } from "../../spicetify/runtimeServices.mjs";
import { createAttributedLyricsResult } from "./createAttributedLyricsResult.mjs";
import { renderLyricsAttributionSettings } from "./renderLyricsAttributionSettings.mjs";
import { createProviderText } from "../providerText.mjs";
import { readLyricsAddonManager, registerLyricsAddon } from "./lyricsAddonRegistration.mjs";
import { readLyricsTextParser } from "./lyricsParserRuntime.mjs";
import { getMountedLyricsPage } from "../../spicetify/lyricsPageEffects.mjs";
import { createLrcRedSearchHitScorer } from "./lrcRedSearchMatch.mjs";
import { createLrcRedWordSyncQueue } from "./lrcRedWordSyncQueue.mjs";
import { createLrcRedTimingDelivery } from "./lrcRedTimingDelivery.mjs";
import { getPlaybackPositionService, isPlaybackLyricsTargetCurrent } from "../../core/playbackPositionService.mjs";
import { readSettingsPersistence } from "../../core/settingsRuntime.mjs";
import { isNothingFoundStatus } from "./lyricsProviderTypes.mjs";
import {
    hasSameLrcRedLyrics as sameLyricsLines,
    normalizeLrcRedIsrc as normalizeIsrc,
    withParsedLrcRedLyrics as withParsedLyrics,
} from "./lrcRedWordTiming.mjs";

export default function initializeLrcRedLyricsAddon() {

    const API_BASE = 'https://lrc.red';
    const CACHE_VERSION = '2026-12-16-lrcred-ttml-3';
    const ATTRIBUTION = 'Lyrics from lrc.red (https://lrc.red).';
    const REQUEST_TIMEOUT_MS = 15000;
    const SYNC_TIMEOUT_MS = 75000;
    const CLIENT_ID = 'ivLyrics (+https://github.com/ivLis-Studio/ivLyrics; mailto:me@ivl.is)';

    const lyricsText = createProviderText(() => getRuntimeService("I18n", window), 'settings.lyricsProviders.');

    const ADDON_INFO = {
        id: 'lrcred',
        name: 'lrc.red',
        author: 'default',
        version: '1.0.0',
        cacheVersion: CACHE_VERSION,
        description: {
            ko: 'lrc.red 가사 데이터베이스를 사용하는 읽기 전용 제공자',
            en: 'Read-only provider backed by the lrc.red lyrics database',
            ja: 'lrc.redの歌詞データベースを使用する読み取り専用プロバイダー',
            'zh-CN': '基于 lrc.red 歌词数据库的只读提供商',
            'zh-TW': '採用 lrc.red 歌詞資料庫的唯讀供應商',
            hi: 'lrc.red गीत डेटाबेस पर आधारित रीड-ओनली प्रदाता',
            es: 'Proveedor de solo lectura basado en la base de datos de letras de lrc.red',
            fr: 'Fournisseur en lecture seule reposant sur la base de données de paroles lrc.red',
            ar: 'موفّر للقراءة فقط يعتمد على قاعدة بيانات كلمات الأغاني من lrc.red',
            fa: 'ارائه‌دهنده فقط‌خواندنی مبتنی بر پایگاه داده متن آهنگ lrc.red',
            de: 'Schreibgeschützter Anbieter auf Basis der lrc.red Songtext-Datenbank',
            ru: 'Провайдер только для чтения на базе базы данных текстов песен lrc.red',
            sv: 'Skrivskyddad leverantör som bygger på lrc.reds låttextdatabas',
            pt: 'Provedor somente leitura baseado no banco de dados de letras do lrc.red',
            bn: 'lrc.red গান ডেটাবেস-ভিত্তিক শুধু-পঠনযোগ্য প্রদানকারী',
            cs: 'Poskytovatel pouze pro čtení založený na databázi textů písní lrc.red',
            it: 'Provider di sola lettura basato sul database di testi di lrc.red',
            th: 'ผู้ให้บริการแบบอ่านอย่างเดียวที่ใช้ฐานข้อมูลเนื้อเพลงของ lrc.red',
            vi: 'Nhà cung cấp chỉ đọc dựa trên cơ sở dữ liệu lời bài hát của lrc.red',
            id: 'Penyedia hanya-baca berbasis database lirik lrc.red',
            ms: 'Penyedia baca sahaja yang disokong oleh pangkalan data lirik lrc.red',
            tr: 'lrc.red şarkı sözü veritabanını kullanan salt okunur sağlayıcı'
        },
        supports: {
            karaoke: true,
            karaokeCharacter: true,
            karaokeWord: true,
            synced: true,
            unsynced: true
        },
        supportsLocalTracks: true,
        // getLyrics(info, { signal }) stops its lookup chain once the manager
        // retires the request (track change, provider settings change).
        supportsAbortSignal: true,
        defaultEnabled: true,
        icon: 'M2 11a9 9 0 1 0 9-9 9 9 0 0 0-9 9m-1 0h18V7H1zm12-4a1 1 0 1 1 2 0v5h1.586l-2.293-2.293a1 1 0 0 1 1.414-1.414l4 4a1 1 0 0 1 0 1.414l-4 4a1 1 0 0 1-1.414-1.414L11.586 13H11v-5z'
    };

    // ================================================================================
    // Helpers
    // ================================================================================

    // Consume the body while both the deadline and the track's abort listener
    // are still active. Fetch resolves as soon as the headers arrive.
    const fetchWithTimeout = async (url, { signal, ...init }, timeoutMs, read) => {
        signal?.throwIfAborted();
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        // A retired lookup aborts the request in flight, and every later
        // request of the same lookup fails before it reaches the network.
        const abort = () => controller.abort();
        if (signal?.aborted) abort();
        else signal?.addEventListener?.('abort', abort, { once: true });
        try {
            const response = await fetch(url, {
                ...init,
                signal: controller.signal,
                headers: {
                    'Accept': 'application/json, application/ttml+xml, text/plain, */*',
                    // The sync route does not implement OPTIONS. Keep its
                    // bodyless POST a simple CORS request; identify all reads.
                    ...(init.method === 'POST' ? {} : { 'X-Client-ID': CLIENT_ID }),
                    ...init.headers,
                },
            });
            return await read(response);
        } catch (error) {
            // Body readers can surface a generic network error on abort.
            controller.signal.throwIfAborted();
            throw error;
        } finally {
            clearTimeout(timeoutId);
            signal?.removeEventListener?.('abort', abort);
        }
    };

    const normalizeDurationSeconds = (info) => {
        const duration = Number(info?.durationMs ?? info?.duration_ms ?? info?.duration ?? 0);
        if (!Number.isFinite(duration) || duration <= 0) return 0;
        return duration > 10000 ? Math.round(duration / 1000) : Math.round(duration);
    };

    // lrc.red's search is literal: a title containing phrases such as
    // "Taylor's Version" or "(From The Vault)" can return zero hits even when
    // the song exists. Retry with progressively simpler queries.
    const stripTitleDecorations = (title) => String(title || '')
        .replace(/\s*[([][^)\]]*[)\]]/g, ' ')
        .replace(/\s+-\s+.*$/, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const buildSearchQueries = (title, artist) => {
        const baseTitle = stripTitleDecorations(title) || title;
        const queries = [];
        const push = (value) => {
            const query = String(value || '').replace(/\s+/g, ' ').trim();
            if (query && !queries.includes(query)) queries.push(query);
        };
        push(`${title} ${artist}`);
        push(title);
        push(`${baseTitle} ${artist}`);
        push(baseTitle);
        return queries;
    };

    const resolveIsrcFromInfo = (info) => {
        const candidates = [
            info?.isrc,
            info?.external_ids?.isrc,
            info?.externalIds?.isrc,
            info?.external_id?.isrc,
            info?.metadata?.isrc,
            info?.metadata?.external_ids?.isrc,
            info?.track?.isrc,
            info?.track?.external_ids?.isrc,
            info?.track?.externalIds?.isrc,
            info?.track?.metadata?.isrc,
            info?.item?.external_ids?.isrc,
            info?.item?.metadata?.isrc,
        ];
        for (const candidate of candidates) {
            const isrc = normalizeIsrc(candidate);
            if (isrc) return isrc;
        }
        return '';
    };

    const resolveTrackIsrc = async (info) => {
        // Player metadata can belong to a different song during prefetch or
        // a local-file lookup. The shared resolver guards that track identity.
        const direct = resolveIsrcFromInfo(info);
        if (direct) return direct;

        const trackId = String(info?.trackId || '').trim()
            || getRuntimeService("LyricsService", window)?.extractTrackId?.(info?.uri)
            || readTrackIdentityService(window)?.extractTrackId?.(info?.uri)
            || '';
        const syncDataService = getRuntimeService("SyncDataService", window);
        if (!trackId || typeof syncDataService?.resolveTrackIsrc !== 'function') return '';

        try {
            return normalizeIsrc(await syncDataService.resolveTrackIsrc(trackId, info));
        } catch {
            return '';
        }
    };

    // ================================================================================
    // lrc.red API
    // ================================================================================

    let readRetryAt = 0;
    const readsPaused = () => Date.now() < readRetryAt;
    const stopLookup = error => readsPaused() || error?.name === 'AbortError' || error?.name === 'TimeoutError';
    const readResource = async (path, signal, format, fresh = false) => {
        if (readsPaused()) throw new Error('lrc.red temporarily unavailable');
        return fetchWithTimeout(API_BASE + path, fresh ? { cache: 'no-store', signal } : { signal },
            REQUEST_TIMEOUT_MS, response => {
                if (response.status === 429 || response.status === 503) {
                    const header = response.headers?.get?.('Retry-After')?.trim();
                    const now = Date.now();
                    const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - now;
                    readRetryAt = Math.max(readRetryAt, now + (Number.isFinite(delay) && delay > 0 ? delay : 30000));
                }
                if (!response.ok) {
                    response.body?.cancel?.()?.catch?.(() => {});
                    throw Object.assign(new Error(`lrc.red request failed (${response.status})`), { status: response.status });
                }
                return format === 'json' ? response.json() : response.text();
            });
    };
    const searchTracks = (query, signal) => readResource(`/search.json?q=${encodeURIComponent(query)}`, signal, 'json');
    const getTrackByIsrc = (isrc, signal) => readResource(`/s/${encodeURIComponent(isrc)}.json`, signal, 'json');
    const getTtmlLyrics = (isrc, fresh, signal) => readResource(
        `/s/${encodeURIComponent(isrc)}.ttml${fresh ? `?t=${Date.now()}` : ''}`, signal, 'text', fresh
    );
    const getLrcLyrics = (isrc, fresh, signal) => readResource(`/s/${encodeURIComponent(isrc)}.lrc`, signal, 'text', fresh);

    // ================================================================================
    // Lyrics parsers (shared with the Unison addon)
    // ================================================================================

    const getSharedLyricsParser = () => readLyricsTextParser(window);

    const parseTtmlLyrics = (ttml, durationMs) => {
        const parser = getSharedLyricsParser();
        if (typeof parser?.parseTtmlLyrics !== 'function') {
            throw new Error('Shared TTML parser unavailable');
        }
        return parser.parseTtmlLyrics(ttml, durationMs);
    };

    const parseLrcLyrics = (lrc, durationMs) => {
        const parser = getSharedLyricsParser();
        if (typeof parser?.parseLrcLyrics !== 'function') {
            throw new Error('Shared LRC parser unavailable');
        }
        return parser.parseLrcLyrics(lrc, durationMs);
    };

    // lrc.red's LRC carries word timing as enhanced tags such as
    // "<00:35.91>". The shared LRC parser only consumes "[mm:ss.xx]" line
    // stamps, so unstripped tags would render as literal lyric text.
    const stripEnhancedLrcTags = (lrc) => String(lrc || '')
        .replace(/<(?:\d{1,3}:)?\d{1,2}:\d{1,2}(?:[.:]\d{1,3})?>/g, '');

    const normalizeParsedLyrics = (parsed) => {
        const karaoke = Array.isArray(parsed?.karaoke) ? parsed.karaoke : [];
        const synced = Array.isArray(parsed?.synced) ? parsed.synced : [];
        const unsynced = Array.isArray(parsed?.unsynced) && parsed.unsynced.length
            ? parsed.unsynced
            : synced.map(line => ({ text: line.text }));
        return { karaoke, synced, unsynced };
    };

    // Use the same validation and LRC fallback for initial reads and cached
    // lines. Only an actual timed response can authorize a generation.
    const readLyrics = async (isrc, durationMs, fresh, signal, onFailure = () => {}) => {
        try {
            const ttml = await getTtmlLyrics(isrc, fresh, signal);
            const parsed = normalizeParsedLyrics(parseTtmlLyrics(ttml, durationMs));
            if (parsed.karaoke.length || parsed.synced.length || parsed.unsynced.length) return parsed;
        } catch (error) {
            if (stopLookup(error)) throw error;
            onFailure(error);
            writeRuntimeDebug(window, '[lrc.red Lyrics Addon] TTML failed, trying LRC', { isrc, error: error.message });
        }
        try {
            const lrc = await getLrcLyrics(isrc, fresh, signal);
            return normalizeParsedLyrics(parseLrcLyrics(stripEnhancedLrcTags(lrc), durationMs));
        } catch (error) {
            if (stopLookup(error)) throw error;
            onFailure(error);
            return null;
        }
    };

    const wordSyncEnabled = () => {
        const manager = readLyricsAddonManager(window);
        if (manager?.isProviderEnabled?.('lrcred') === false) return false;
        const legacy = manager?.getAddonSetting?.('lrcred', 'enable_karaoke', true) !== false;
        return manager?.getAddonSetting?.('lrcred', 'enable_word', legacy) !== false;
    };
    const cacheIdFor = info => getRuntimeService("LyricsService", window)?.extractTrackId?.(info?.uri)
        || readTrackIdentityService(window)?.extractTrackId?.(info?.uri)
        || (info?.uri ? `local-uri:${info.uri}` : '');
    const captureCacheRevision = (uri) => {
        const readRevision = () => getRuntimeService("LyricsService", window)?.getLyricsRequestRevision?.(uri);
        const revision = readRevision();
        return () => readRevision() === revision;
    };

    const isKaraokeEnabled = () => {
        const key = 'ivLyrics:visual:karaoke-mode-enabled';
        const value = getRuntimeService("CONFIG", window)?.visual?.['karaoke-mode-enabled']
            ?? readSettingsPersistence(window)?.getItem?.(key)
            ?? window.Spicetify?.LocalStorage?.get?.(key)
            ?? window.localStorage?.getItem?.(key);
        return value !== false && value !== 'false';
    };
    const deliverUpgrade = createLrcRedTimingDelivery({
        isEnabled: wordSyncEnabled,
        isKaraokeEnabled,
        isCurrentPlayback(uri) {
            const snapshot = getPlaybackPositionService(window)?.getPlayerPlaybackSnapshot?.();
            const playerUri = typeof Spicetify !== 'undefined' ? Spicetify.Player?.data?.item?.uri : null;
            return !!(snapshot?.uri || playerUri) && isPlaybackLyricsTargetCurrent(snapshot, playerUri, uri);
        },
        getPage: () => getMountedLyricsPage(window),
        getService: () => getRuntimeService("LyricsService", window),
        getPageCache: () => getRuntimeService("CACHE", window),
        isPseudoSource: source => getRuntimeService("PseudoKaraokeService", window)?.isPseudoSource?.(source),
        getCacheId: cacheIdFor,
        wait: delay => new Promise(resolve => setTimeout(resolve, delay)),
    });

    const wordSync = createLrcRedWordSyncQueue({
        isEnabled: wordSyncEnabled,
        shouldNotify: isKaraokeEnabled,
        readsPaused,
        getFreshLyrics: (isrc, durationMs) => readLyrics(isrc, durationMs, true),
        requestSync: (isrc, read) => fetchWithTimeout(
            `${API_BASE}/s/${encodeURIComponent(isrc)}/sync`,
            { method: 'POST' }, SYNC_TIMEOUT_MS, read,
        ),
        publishWordSyncStatus: (job, uri, phase) => {
            readLyricsAddonManager(window)?.emit?.('lyrics:word-sync:status', {
                uri, requestId: job.id, phase,
            });
        },
        deliverUpgrade,
        debug: createRuntimeDebugLogger(window),
    });

    // ================================================================================
    // Addon
    // ================================================================================

    const LrcRedLyricsAddon = {
        ...ADDON_INFO,

        // Only the manager may authorize generation after every enabled
        // provider has failed to supply real karaoke lyrics.
        requestWordSync(info, result, { isCurrent = () => true, fromCache = false } = {}) {
            const cacheIsCurrent = captureCacheRevision(info.uri);
            wordSync.queueWordSync(info, result, normalizeDurationSeconds(info) * 1000, fromCache,
                () => isCurrent() && cacheIsCurrent());
        },

        getWordSyncStatuses: wordSync.getWordSyncStatuses,

        async prepareLyricsLookup(info) {
            if (!wordSyncEnabled()) return;
            const cacheId = cacheIdFor(info);
            if (!cacheId) return;
            const service = getRuntimeService("LyricsService", window);
            const cacheIsCurrent = captureCacheRevision(info.uri);
            const cached = await service?.getCachedLyrics?.(cacheId, 'lrcred');
            if (!cacheIsCurrent()) return;
            const prepared = { cacheId, cachedLyrics: cached };
            if (!cached || cached.cacheVersion !== CACHE_VERSION) return prepared;
            const isrc = normalizeIsrc(cached.lrcred?.isrc);
            const ready = wordSync.readWordLyrics(isrc);
            const canRestore = result => result?.provider === 'lrcred' && result.cacheVersion === CACHE_VERSION && !result.error
                && !result.karaoke?.length && !result.syncDataApplied
                && normalizeIsrc(result.lrcred?.isrc) === isrc && sameLyricsLines(result, ready);
            if (!ready || !canRestore(cached)) return prepared;
            // A repair can race a community edit. Let the loader read the
            // winning record after this transaction, never the old snapshot.
            await service.updateCachedLyrics?.(cacheId, 'lrcred', current => (
                cacheIsCurrent() && wordSyncEnabled() && canRestore(current)
                    ? { ...withParsedLyrics(current, ready), karaokeGranularity: 'word' } : null
            ));
        },

        getSettingsUI() {
            const React = Spicetify.React;
            return function LrcRedLyricsSettings() {
                return renderLyricsAttributionSettings(React, {
                    className: 'lrcred-settings',
                    title: 'lrc.red',
                    attribution: lyricsText('attribution', ATTRIBUTION, { source: 'lrc.red' }),
                    link: { href: 'https://lrc.red', text: 'lrc.red' }
                });
            };
        },

        async getLyrics(info, { signal } = {}) {
            const result = createAttributedLyricsResult(info, ADDON_INFO, ATTRIBUTION);

            const title = String(info?.title || '').trim();
            const artist = String(info?.artist || '').trim();
            if (!title || !artist) {
                result.error = 'Missing track metadata';
                return result;
            }

            if (readsPaused()) return { ...result, error: 'lrc.red temporarily unavailable' };
            const durationSeconds = normalizeDurationSeconds(info);
            let hasFailed = false;
            const noteFailure = error => { hasFailed ||= !isNothingFoundStatus(error.status); };

            try {
                writeRuntimeDebug(window, '[lrc.red Lyrics Addon] Searching', { title, artist });

                let bestHit = null;
                let bestScore = -1;

                const resolvedIsrc = signal?.aborted ? '' : await resolveTrackIsrc(info);
                if (signal?.aborted) {
                    result.error = 'No lyrics';
                    return result;
                }
                if (resolvedIsrc) {
                    try {
                        const trackData = await getTrackByIsrc(resolvedIsrc, signal);
                        if (trackData && (trackData.title || trackData.isrc)) {
                            bestHit = {
                                isrc: trackData.isrc || resolvedIsrc,
                                title: trackData.title || title,
                                artist: trackData.artist || artist,
                                album: trackData.album || null,
                                duration: trackData.duration ?? null,
                            };
                            writeRuntimeDebug(window, '[lrc.red Lyrics Addon] ISRC match', { isrc: resolvedIsrc });
                        }
                    } catch (isrcError) {
                        if (stopLookup(isrcError)) throw isrcError;
                        noteFailure(isrcError);
                        writeRuntimeDebug(window, '[lrc.red Lyrics Addon] ISRC lookup failed, falling back to search', {
                            isrc: resolvedIsrc,
                            error: isrcError.message,
                        });
                    }
                }

                if (!bestHit) {
                    let scoreHit;
                    for (const query of buildSearchQueries(title, artist)) {
                        if (signal?.aborted) break;
                        const data = await searchTracks(query, signal).catch(error => {
                            if (stopLookup(error)) throw error;
                            return null;
                        });
                        if (signal?.aborted) break;
                        const hits = data?.hits;
                        hasFailed ||= !Array.isArray(hits);
                        if (!Array.isArray(hits) || !hits.length) continue;
                        scoreHit ??= createLrcRedSearchHitScorer(info, durationSeconds);
                        for (const hit of hits) {
                            const score = scoreHit(hit);
                            if (score !== null && score > bestScore) {
                                bestScore = score;
                                bestHit = { ...hit, isrc: normalizeIsrc(hit.isrc) };
                            }
                        }
                        if (bestHit) {
                            writeRuntimeDebug(window, '[lrc.red Lyrics Addon] Search hit', { query, hits: data.hits.length });
                            break;
                        }
                    }
                }

                if (!bestHit) {
                    result.error = 'No lyrics';
                    result.notFound = !hasFailed && !signal?.aborted;
                    return result;
                }

                const isrc = bestHit.isrc;
                if (!isrc) {
                    result.error = 'No lyrics';
                    return result;
                }

                writeRuntimeDebug(window, '[lrc.red Lyrics Addon] Selected hit', {
                    isrc,
                    title: bestHit.title,
                    artist: bestHit.artist,
                    score: bestScore,
                    duration: bestHit.duration,
                });

                let parsed = await readLyrics(isrc, durationSeconds * 1000, wordSyncEnabled(), signal, noteFailure);
                if (!parsed) return { ...result, error: 'No lyrics', notFound: !hasFailed };

                const ready = wordSync.readWordLyrics(isrc);
                if (ready && sameLyricsLines(parsed, ready)) parsed = ready;
                result.lrcred = {
                    id: isrc,
                    isrc,
                    title: bestHit.title,
                    artist: bestHit.artist,
                    album: bestHit.album || null,
                    duration: bestHit.duration ?? null,
                    sourceUrl: `https://lrc.red/s/${isrc}`,
                };
                const finalResult = withParsedLyrics(result, parsed);

                writeRuntimeDebug(window, '[lrc.red Lyrics Addon] Loaded lyrics', {
                    isrc,
                    karaokeLines: finalResult.karaoke?.length || 0,
                    syncedLines: finalResult.synced?.length || 0,
                    unsyncedLines: finalResult.unsynced?.length || 0,
                });
                return finalResult;
            } catch (error) {
                if (signal?.aborted) return { ...result, error: 'No lyrics' };
                const timedOut = error?.name === 'AbortError';
                result.error = timedOut ? 'Request timed out' : (error?.message || 'Request error');
                console.warn('[lrc.red Lyrics Addon] Failed to load lyrics:', error);
                return result;
            }
        },
    };

    window.LrcRedLyricsAddon = LrcRedLyricsAddon;
    registerLyricsAddon(LrcRedLyricsAddon, window);
    writeRuntimeDebug(window, '[lrc.red Lyrics Addon] Module loaded');
}
