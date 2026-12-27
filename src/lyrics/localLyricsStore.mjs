import { applyKaraokeGranularity } from "../providers/lyrics/lyricsProviderTypes.mjs";
import { createKaraokeRow, readTimedWords } from "./lyricFileFormats.mjs";
import { withoutWhitespace } from "./lyricsWhitespace.mjs";

export const LOCAL_LYRICS_STORAGE_KEY = "ivLyrics:local-lyrics";
export const LOCAL_LYRICS_UPDATED_EVENT = "ivLyrics:local-lyrics-updated";

// Word-timed files imported up to 8.0.13 were saved as { word, time } lists,
// which no view can draw. A word can still hold the times that stood before it
// in the file, so the line is put together and read again. Lines without word
// times had also lost their text.
function restoreKaraokeRow({ karaokeGranularity, ...row }, syncedRow) {
  if (!Array.isArray(row.text)) return row;
  const { startTime } = row;
  let endTime = startTime;
  const content = row.text.map(({ word, time }) => {
    endTime += time;
    const end = Math.max(0, Math.round(endTime));
    return `${word}<${Math.floor(end / 60000)}:${end % 60000 / 1000}>`;
  }).join("");
  const words = readTimedWords(content, [startTime]);
  const wordText = words.map(word => word.text).join("");
  const text = syncedRow?.startTime === startTime ? syncedRow.text : wordText || "♪";
  const isComplete = withoutWhitespace(wordText) === withoutWhitespace(text);
  return {
    ...row,
    ...createKaraokeRow(
      isComplete ? { text: wordText, startTime, words, lineTime: startTime } : { text, startTime, words: [] },
      Math.max(startTime + 1, endTime),
    ),
  };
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
