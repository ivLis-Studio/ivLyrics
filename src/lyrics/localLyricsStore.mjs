import { applyKaraokeGranularity } from "../providers/lyrics/lyricsProviderTypes.mjs";
import { withoutWhitespace } from "./lyricsWhitespace.mjs";

export const LOCAL_LYRICS_STORAGE_KEY = "ivLyrics:local-lyrics";
export const LOCAL_LYRICS_UPDATED_EVENT = "ivLyrics:local-lyrics-updated";

// Word-timed files imported up to 8.0.13 were saved as { word, time } lists,
// which no view can draw. Lines without word times had also lost their text.
function restoreKaraokeRow({ karaokeGranularity, ...row }, syncedRow) {
  if (!Array.isArray(row.text)) return row;
  let endTime = row.startTime;
  const syllables = row.text.map(({ word, time }) => {
    const startTime = endTime;
    endTime += Math.max(1, time);
    return { text: word, startTime, endTime };
  });
  endTime = Math.max(endTime, row.startTime + 1);
  const words = syllables.map(syllable => syllable.text).join("").trimEnd();
  const text = syncedRow?.startTime === row.startTime ? syncedRow.text : words;
  return withoutWhitespace(words) === withoutWhitespace(text)
    ? { ...row, text: words, endTime, syllables }
    : { ...row, text, endTime, syllables: [{ text, startTime: row.startTime, endTime }] };
}

function restoreKaraoke(lyrics) {
  if (!Array.isArray(lyrics?.karaoke) || !lyrics.karaoke.some(row => Array.isArray(row?.text))) return lyrics;
  return applyKaraokeGranularity({
    ...lyrics,
    karaokeGranularity: null,
    karaoke: lyrics.karaoke.map((row, index) => restoreKaraokeRow(row, lyrics.synced?.[index])),
  });
}

export function createLocalLyricsStore({ readStorage, onReadError }) {
  function readAll() {
    try {
      const store = JSON.parse(readStorage().getItem(LOCAL_LYRICS_STORAGE_KEY) || "{}");
      return store && typeof store === "object" ? store : {};
    } catch (error) {
      onReadError?.(error);
      return {};
    }
  }

  function get(uri) {
    return uri ? restoreKaraoke(readAll()[uri]) || null : null;
  }

  function write(uri, lyrics) {
    const store = readAll();
    store[uri] = lyrics;
    readStorage().setItem(LOCAL_LYRICS_STORAGE_KEY, JSON.stringify(store));
  }

  function remove(uri) {
    const store = readAll();
    delete store[uri];
    readStorage().setItem(LOCAL_LYRICS_STORAGE_KEY, JSON.stringify(store));
  }

  return { readAll, get, has: (uri) => !!get(uri), write, remove };
}
