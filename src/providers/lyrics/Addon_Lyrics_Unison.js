/**
 * Unison Lyrics Provider Addon
 * Read-only integration for https://unison.boidu.dev.
 *
 * @addon-type lyrics
 * @id unison
 * @name Unison
 * @version 1.1.0
 * @author default
 * @default-enabled false
 * @supports karaoke: true
 * @supports synced: true
 * @supports unsynced: true
 */

import { writeRuntimeDebug } from "#ivlyrics/spicetify/runtimeDebug.mjs";
import { trackIdentity } from "../../core/trackIdentity.mjs";
import { firstNormalizedSyncDataIsrc } from "../../lyrics/syncDataIdentity.mjs";
import { registerLyricsAddon } from "./lyricsAddonRegistration.mjs";
import { getRuntimeService, publishRuntimeService } from "../../spicetify/runtimeServices.mjs";
import { createAttributedLyricsResult } from "./createAttributedLyricsResult.mjs";
import { renderLyricsAttributionSettings } from "./renderLyricsAttributionSettings.mjs";
import { createProviderText } from "../providerText.mjs";
import {
    parseTimeMs,
    parseTtmlLyrics,
    groupParallelVocalLines,
    parseLrcLyrics,
    parsePlainLyrics,
    stripBackgroundVocalParentheses
} from "./lyricsTextParsers.mjs";

export default function initializeUnisonLyricsAddon() {

    const API_BASE = 'https://unison.boidu.dev';
    const CACHE_VERSION = '2027-01-03-unison-6';
    const ATTRIBUTION = 'Lyrics from Unison (https://unison.boidu.dev).';

    const lyricsText = createProviderText(() => getRuntimeService("I18n", window), 'settings.lyricsProviders.');

    const REQUEST_TIMEOUT_MS = 10000;

    const ADDON_INFO = {
        id: 'unison',
        name: 'Unison',
        author: 'default',
        version: '1.1.0',
        cacheVersion: CACHE_VERSION,
        description: {
            ko: 'Unison 커뮤니티 가사 API를 사용하는 읽기 전용 제공자',
            en: 'Read-only provider backed by the Unison community lyrics API',
            ja: 'Unisonコミュニティ歌詞APIを使用する読み取り専用プロバイダー',
            'zh-CN': '基于 Unison 社区歌词 API 的只读提供商',
            'zh-TW': '採用 Unison 社群歌詞 API 的唯讀供應商',
            hi: 'Unison कम्युनिटी लिरिक्स API पर आधारित रीड-ओनली प्रदाता',
            es: 'Proveedor de solo lectura basado en la API comunitaria de letras de Unison',
            fr: 'Fournisseur en lecture seule reposant sur l’API communautaire de paroles Unison',
            ar: 'موفّر للقراءة فقط يعتمد على واجهة API المجتمعية لكلمات الأغاني من Unison',
            fa: 'ارائه‌دهنده فقط‌خواندنی مبتنی بر API متن ترانه جامعه Unison',
            de: 'Schreibgeschützter Anbieter auf Basis der Community-Songtext-API von Unison',
            ru: 'Провайдер только для чтения на базе API текстов песен сообщества Unison',
            sv: 'Skrivskyddad leverantör som bygger på Unisons community-API för låttexter',
            pt: 'Provedor somente leitura baseado na API comunitária de letras do Unison',
            bn: 'Unison কমিউনিটি লিরিক্স API-ভিত্তিক শুধু-পঠনযোগ্য প্রদানকারী',
            cs: 'Poskytovatel pouze pro čtení založený na komunitním API textů písní Unison',
            it: 'Provider di sola lettura basato sull’API della community di Unison per i testi',
            th: 'ผู้ให้บริการแบบอ่านอย่างเดียวที่ใช้ API เนื้อเพลงจากชุมชน Unison',
            vi: 'Nhà cung cấp chỉ đọc dựa trên API lời bài hát cộng đồng Unison',
            id: 'Penyedia hanya-baca berbasis API lirik komunitas Unison',
            ms: 'Penyedia baca sahaja yang disokong oleh API lirik komuniti Unison',
            tr: 'Unison topluluk şarkı sözü API’sini kullanan salt okunur sağlayıcı'
        },
        supports: {
            karaoke: true,
            karaokeCharacter: true,
            karaokeWord: true,
            synced: true,
            unsynced: true
        },
        supportsLocalTracks: true,
        acceptsTrackIsrc: true,
        // getLyrics(info, { signal }) stops its request ladder once the
        // manager retires the lookup (track change, provider settings change).
        supportsAbortSignal: true,
        defaultEnabled: false,
        icon: 'M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9zm-2 16a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm8-6a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'
    };

    function normalizeDurationMs(info) {
        const milliseconds = info?.durationMs ?? info?.duration_ms;
        const duration = Number(milliseconds ?? info?.duration);
        if (!Number.isFinite(duration) || duration <= 0) return 0;
        return milliseconds == null && duration <= 10000 ? Math.round(duration * 1000) : Math.round(duration);
    }

    function getArtistCandidates(artistInput) {
        const artist = String(artistInput || '').trim();
        if (!artist) return [];
        const primary = artist
            .split(/\s*(?:,|;|\bfeat\.?\b|\bfeaturing\b|\s&\s)\s*/i)[0]
            ?.trim();
        return Array.from(new Set([artist, primary].filter(Boolean)));
    }

    function normalizeMetadata(value) {
        return String(value || '')
            .normalize('NFKC')
            .toLocaleLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, ' ')
            .trim();
    }

    function isExactMetadataMatch(data, info) {
        const expectedTitle = normalizeMetadata(info?.title);
        const actualTitle = normalizeMetadata(data?.song);
        if (!expectedTitle || actualTitle !== expectedTitle) return false;

        const actualArtist = normalizeMetadata(data?.artist);
        return getArtistCandidates(info?.artist)
            .map(normalizeMetadata)
            .filter(Boolean)
            .includes(actualArtist);
    }

    // Titles differ between Spotify and Unison, so an identifier finds songs the
    // names cannot. Unison turns a Spotify ID into an ISRC itself, which is only
    // worth its extra lookup when ivLyrics does not know the ISRC.
    async function addIdentifier(url, info, trackIsrc) {
        if (trackIdentity.isLocalTrackUri(info?.uri)) return;
        const trackId = trackIdentity.extractTrackId(info?.uri);
        let isrc = firstNormalizedSyncDataIsrc(info?.isrc, info?.external_ids?.isrc, info?.externalIds?.isrc, trackIsrc);
        // Direct callers may bypass the manager's ISRC lookup.
        if (!isrc && trackId && trackIsrc === undefined) {
            try {
                const service = getRuntimeService("SyncDataService", window);
                isrc = firstNormalizedSyncDataIsrc(await service?.resolveTrackIsrc?.(trackId, info));
            } catch {
                // The Spotify ID still works when metadata is unavailable.
            }
        }
        if (isrc) url.searchParams.set('isrc', isrc);
        else if (trackId) url.searchParams.set('spotify', trackId);
    }

    function buildLyricsUrl(info, includeAlbum = true, artistOverride = null, includeDuration = true) {
        const url = new URL(`${API_BASE}/lyrics`);
        url.searchParams.set('song', String(info?.title || '').trim());
        url.searchParams.set('artist', String(artistOverride || info?.artist || '').trim());

        const durationSeconds = Math.round(normalizeDurationMs(info) / 1000);
        if (includeDuration && durationSeconds > 0) url.searchParams.set('duration', String(durationSeconds));
        const album = String(info?.album || '').trim();
        if (includeAlbum && album && album !== 'undefined') url.searchParams.set('album', album);
        return url;
    }

    async function fetchJson(url, signal) {
        signal?.throwIfAborted();
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;
        const abort = () => controller?.abort();
        signal?.addEventListener?.('abort', abort, { once: true });
        try {
            const response = await fetch(url.toString(), {
                headers: { Accept: 'application/json' },
                signal: controller?.signal
            });
            const body = await response.json().catch(() => null);
            controller?.signal.throwIfAborted();
            return { response, body };
        } finally {
            if (timer) clearTimeout(timer);
            signal?.removeEventListener?.('abort', abort);
        }
    }

    async function fetchLyricsData(info, signal, trackIsrc) {
        signal?.throwIfAborted();
        const album = String(info?.album || '').trim();
        const artistCandidates = getArtistCandidates(info?.artist);
        const requests = [];
        function addRequests(includeAlbum, includeDuration) {
            for (const artist of artistCandidates) {
                requests.push({
                    url: buildLyricsUrl(info, includeAlbum, artist, includeDuration),
                    exactMetadataRequired: !includeDuration
                });
            }
        }
        if (album && album !== 'undefined') addRequests(true, true);
        addRequests(false, true);
        if (requests[0]?.url.searchParams.has('duration')) addRequests(false, false);
        // Unison tries the identifier before the names, so the first request covers both.
        if (requests.length) await addIdentifier(requests[0].url, info, trackIsrc);

        let linkedVideo = null;
        let pendingError = null;
        for (const request of requests) {
            const { response, body } = await fetchJson(request.url, signal);
            if (response.ok && body?.success !== false && body?.data?.lyrics) {
                // Lyrics of a linked video can follow another release, so a match by name goes first.
                if (body.data.matchedBy === 'linked_video') {
                    linkedVideo ||= body.data;
                    continue;
                }
                if (!request.exactMetadataRequired || isExactMetadataMatch(body.data, info)) {
                    return body.data;
                }
                continue;
            }
            if (response.status === 404 && body?.success === false && (!body.code || body.code === 'NOT_FOUND')) continue;
            const error = new Error(body?.error || `Unison request failed (${response.status})`);
            // Unison is still looking up the Spotify ID. The names can answer without it.
            if (response.status !== 503 || body?.code !== 'LOOKUP_PENDING') throw error;
            pendingError = error;
        }
        if (linkedVideo) return linkedVideo;
        // Not an answer yet, so the song must not be remembered as one without lyrics.
        if (pendingError) throw pendingError;
        return null;
    }

    function parseResponseLyrics(data, durationMs) {
        const format = String(data?.format || '').toLowerCase();
        if (format === 'ttml') return parseTtmlLyrics(data.lyrics, durationMs);
        if (format === 'lrc') return parseLrcLyrics(data.lyrics, durationMs);
        if (format === 'plain') return parsePlainLyrics(data.lyrics);
        throw new Error(`Unsupported Unison lyrics format: ${format || 'unknown'}`);
    }

    // Releases that Unison takes for the same song are up to two seconds apart.
    function runsPastTrackEnd(parsed, durationMs) {
        return durationMs > 0 && parsed.synced?.some(line => line.endTime > durationMs + 2000);
    }

    const UnisonLyricsAddon = {
        ...ADDON_INFO,

        async init() {
            writeRuntimeDebug(window, `[Unison Lyrics Addon] Initialized (v${ADDON_INFO.version})`);
        },

        getSettingsUI() {
            const React = Spicetify.React;
            return function UnisonLyricsSettings() {
                return renderLyricsAttributionSettings(React, {
                    className: 'unison-settings',
                    title: 'Unison',
                    attribution: lyricsText('attribution', ATTRIBUTION, { source: 'Unison (https://unison.boidu.dev)' }),
                    link: { href: 'https://github.com/better-lyrics/unison', text: 'github.com/better-lyrics/unison' }
                });
            };
        },

        async getLyrics(info, { signal, trackIsrc } = {}) {
            const result = createAttributedLyricsResult(info, ADDON_INFO, ATTRIBUTION, { skipCache: true });

            const title = String(info?.title || '').trim();
            const artist = String(info?.artist || '').trim();
            if (!title || !artist) {
                result.error = 'Missing track metadata';
                return result;
            }

            try {
                const data = await fetchLyricsData(info, signal, trackIsrc);
                signal?.throwIfAborted();
                const durationMs = normalizeDurationMs(info);
                const parsed = data && parseResponseLyrics(data, durationMs);
                if (!data || (data.matchedBy === 'linked_video' && runsPastTrackEnd(parsed, durationMs))) {
                    result.error = 'No lyrics';
                    result.notFound = true;
                    return result;
                }

                result.karaoke = parsed.karaoke?.length ? parsed.karaoke : null;
                result.synced = parsed.synced?.length ? parsed.synced : null;
                result.unsynced = parsed.unsynced?.length ? parsed.unsynced : null;
                if (result.karaoke) result.karaokeSource = 'unison';
                result.unison = {
                    id: data.id ?? null,
                    videoId: data.videoId || null,
                    matchedBy: data.matchedBy || null,
                    format: data.format || null,
                    syncType: data.syncType || null,
                    language: data.language || null,
                    score: data.score ?? null,
                    effectiveScore: data.effectiveScore ?? null,
                    voteCount: data.voteCount ?? null,
                    confidence: data.confidence || null,
                    sourceUrl: data.id ? `${API_BASE}/lyrics/${data.id}` : API_BASE
                };

                if (!result.karaoke && !result.synced && !result.unsynced) {
                    result.error = 'No usable lyrics';
                }

                writeRuntimeDebug(window, '[Unison Lyrics Addon] Loaded lyrics', {
                    id: result.unison.id,
                    format: result.unison.format,
                    syncType: result.unison.syncType,
                    karaokeLines: result.karaoke?.length || 0,
                    syncedLines: result.synced?.length || 0,
                    unsyncedLines: result.unsynced?.length || 0
                });
                return result;
            } catch (error) {
                const timedOut = error?.name === 'AbortError';
                result.error = timedOut ? 'Request timed out' : (error?.message || 'Request error');
                // A retired lookup is expected and its result is discarded.
                if (!signal?.aborted) console.warn('[Unison Lyrics Addon] Failed to load lyrics:', error);
                return result;
            }
        }
    };

    window.UnisonLyricsAddon = UnisonLyricsAddon;
    const sharedLyricsParser = Object.freeze({
        parseTimeMs,
        parseTtmlLyrics,
        groupParallelVocalLines,
        parseLrcLyrics,
        parsePlainLyrics,
        stripBackgroundVocalParentheses,
        buildLyricsUrl,
        fetchLyricsData
    });
    publishRuntimeService("ivLyricsLyricsParser", sharedLyricsParser, window);
    window.__ivLyricsUnisonDebug = sharedLyricsParser;

    registerLyricsAddon(UnisonLyricsAddon, window);
    writeRuntimeDebug(window, '[Unison Lyrics Addon] Module loaded');
}
