import { LRUCache } from "../../core/LRUCache.mjs";

const ANSWER_MAX_AGE_MS = 30 * 60 * 1000;
const ANSWER_LIMIT = 50;

// Keep client identity and version headers consistent between playback and prefetch.
export function createYouTubeVideoLookupRequest({ trackIsrc, trackId, spotifyData, clientVersion, shouldBypassCache }) {
    const youtubeApiUrl = new URL('https://ivlis.kr/ivLyrics/openvideo/youtube');
    youtubeApiUrl.searchParams.set('isrc', trackIsrc);
    youtubeApiUrl.searchParams.set('trackId', trackId);
    youtubeApiUrl.searchParams.set('useCommunity', 'true');
    youtubeApiUrl.searchParams.set('client', 'ivLyrics');
    youtubeApiUrl.searchParams.set('clientVersion', clientVersion);
    youtubeApiUrl.searchParams.set('requestVersion', '2');

    if (spotifyData?.name) {
        youtubeApiUrl.searchParams.set('trackName', spotifyData.name);
        if (spotifyData.artists?.length) {
            youtubeApiUrl.searchParams.set('trackArtists', spotifyData.artists.join(', '));
        }
        if (spotifyData.album || spotifyData.albumName) {
            youtubeApiUrl.searchParams.set('album', spotifyData.album || spotifyData.albumName);
        }
    }
    if (shouldBypassCache?.(trackIsrc)) {
        youtubeApiUrl.searchParams.set('bypassCache', '1');
    }
    return {
        url: youtubeApiUrl.toString(),
        headers: {
            "X-ivLyrics-Client": "ivLyrics",
            "X-ivLyrics-Request-Version": "2",
            "X-ivLyrics-Client-Version": clientVersion,
        },
    };
}

export function createYouTubeVideoLookup(request, { now = Date.now } = {}) {
    const pending = new Map();
    // Only a video that is played gets stored. Without this memory, preloading
    // and every play of a song without a usable video asked again, and the
    // server searches several sites anew for a song it has no video for.
    const answers = new LRUCache(ANSWER_LIMIT);

    function fetchVideoLookup(url, { headers, signal, cacheRevision = 0 } = {}) {
        if (signal?.aborted) return Promise.reject(signal.reason);

        // A fresh lookup must not join a request that was sent before a clear.
        const key = JSON.stringify([url, cacheRevision]);
        const answer = answers.get(key);
        if (answer && now() - answer.receivedAt < ANSWER_MAX_AGE_MS) return Promise.resolve(answer.result);

        let lookup = pending.get(key);
        if (!lookup) {
            const controller = new AbortController();
            lookup = { controller, consumers: 0, promise: null };
            lookup.promise = Promise.resolve().then(async () => {
                controller.signal.throwIfAborted();
                const response = await request(url, { cache: "no-store", headers, signal: controller.signal });
                const result = {
                    data: await response.json(),
                    isDecoy: response.headers?.get("X-ivLyrics-Decoy") === "1",
                };
                if (!result.isDecoy && (response.ok || response.status === 404)) {
                    answers.set(key, { result, receivedAt: now() });
                }
                return result;
            }).finally(() => {
                if (pending.get(key) === lookup) pending.delete(key);
            });
            pending.set(key, lookup);
        }

        lookup.consumers++;
        return new Promise((resolve, reject) => {
            let listening = true;
            const release = () => {
                if (!listening) return false;
                listening = false;
                signal?.removeEventListener("abort", onAbort);
                lookup.consumers--;
                if (lookup.consumers === 0 && pending.get(key) === lookup) {
                    pending.delete(key);
                    lookup.controller.abort();
                }
                return true;
            };
            const onAbort = () => {
                if (release()) reject(signal.reason);
            };
            signal?.addEventListener("abort", onAbort, { once: true });
            lookup.promise.then(value => {
                if (release()) resolve(value);
            }, error => {
                if (release()) reject(error);
            });
        });
    }

    // A video the listener registers or votes on can change the next answer.
    fetchVideoLookup.forgetAnswers = () => answers.clear();
    return fetchVideoLookup;
}
