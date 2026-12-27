import { LRUCache } from "../core/LRUCache.mjs";

// Settings backups and the cloud copy take every key that starts with "ivLyrics:".
const STORAGE_KEY = "ivlyrics-songs-without-lyrics";
const SONG_LIMIT = 300;
const MIN_KEEP_MS = 30 * 60 * 1000;
const MAX_KEEP_MS = 24 * 60 * 60 * 1000;

// Remembers which providers had no lyrics for a song. A new release often gets its
// lyrics within hours, an old song hardly ever does. The answers therefore count for
// as long as the song is known to be without lyrics, but at least half an hour and
// at most a day.
export function createLyricsProviderMisses({ readStorage, appVersion, now = Date.now }) {
    const songs = new LRUCache(SONG_LIMIT);
    try {
        const saved = JSON.parse(readStorage().getItem(STORAGE_KEY));
        // Another version of the app can recognise lyrics that this answer missed.
        if (saved?.appVersion === appVersion) {
            for (const [song, entry] of saved.songs) songs.set(song, entry);
        }
    } catch { /* The songs are looked up again. */ }

    function save() {
        try {
            readStorage().setItem(STORAGE_KEY, JSON.stringify({ appVersion, songs: [...songs.cache] }));
        } catch { /* Applies to this session only. */ }
    }

    function read(song) {
        const entry = songs.get(song);
        if (!entry) return null;
        const age = now() - entry.askedAt;
        const keepMs = Math.min(Math.max(entry.askedAt - entry.since, MIN_KEEP_MS), MAX_KEEP_MS);
        return age >= 0 && age < keepMs ? entry.providers : null;
    }

    return {
        // The providers that need not be asked, each with the version that answered.
        read,
        remember(song, providers) {
            const known = read(song);
            const entry = songs.get(song);
            songs.set(song, known
                ? { ...entry, providers: { ...known, ...providers } }
                : { since: entry?.since ?? now(), askedAt: now(), providers });
            save();
        },
        forget(song) {
            if (songs.delete(song)) save();
        },
        clear() {
            if (songs.size === 0) return;
            songs.clear();
            save();
        },
    };
}
