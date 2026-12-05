import {
  getLyricDisplayModes, getLyricLanguageMode, matchesLyricPresentation, readLyricPlaybackPreferences, resolveLyricSourceLanguage,
} from "./lyricPresentationIdentity.mjs";
import { emptyLyricsState } from "./pageLyricsLoadState.mjs";
import { retainLrcRedWordTiming } from "../providers/lyrics/lrcRedWordTiming.mjs";

const { currentLyrics: _display, ...emptyRawLyrics } = emptyLyricsState;

function readSnapshotDisplay({
  snapshot, lyrics, modeKey, visual, trackLanguageOverride,
  detectLanguage, getTargetLanguage, getPronunciationNotation, getTranslationStyle, getSourceText,
}) {
  if (!snapshot?.displayLyrics || snapshot.presentationComplete !== true || snapshot.lyricsType !== modeKey) return null;

  const language = resolveLyricSourceLanguage(
    trackLanguageOverride, visual["translate:detect-language-override"], () => detectLanguage(lyrics),
  );
  const [displayMode1, displayMode2] = getLyricDisplayModes(visual, getLyricLanguageMode(language));
  return matchesLyricPresentation(snapshot, {
    lyricsType: modeKey, displayMode1, displayMode2, detectedLanguage: language,
    playbackPreferences: readLyricPlaybackPreferences(key => visual[key], trackLanguageOverride),
    getTargetLanguage, getPronunciationNotation, getTranslationStyle,
    getSourceText: () => getSourceText(lyrics),
  }) ? snapshot.displayLyrics : null;
}

function isInstrumentalResult(result) {
  if (result.error) return false;
  if (typeof result.isInstrumental === "boolean") return result.isInstrumental;
  if (result.provider !== "lrclib") return false;

  // Older LRCLIB cache entries have only the add-on's generated placeholder.
  const modes = [result.karaoke, result.synced, result.unsynced]
    .filter(lines => Array.isArray(lines) && lines.length > 0);
  return modes.length > 0 && modes.every(lines =>
    lines.length === 1 && lines[0]?.text === "♪ Instrumental ♪"
  );
}

export function createPageLyricsLoadPresentation({
  getVisualSettings, getModeKey, detectLanguage, getTargetLanguage,
  getPronunciationNotation, getTranslationStyle, getSourceText,
}) {
  return function prepare(page, {
    info, mode, refresh, requestSeq, trackLyricsProviderOverride, trackLanguageOverride,
    sharedSnapshot, resolved, latestSnapshot,
  }) {
    const { result, isCached, reusesSharedSnapshot } = resolved;
    const { currentLyrics: _display, ...source } = retainLrcRedWordTiming(result, latestSnapshot?.rawResult);
    const isInstrumental = isInstrumentalResult(source);
    const rawResult = {
      ...emptyRawLyrics,
      provider: "",
      contributors: null,
      ...source,
      ...(isInstrumental ? emptyRawLyrics : null),
      isInstrumental,
      trackLyricsProviderOverride,
      trackBackgroundOverride: page.trackBackgroundOverride,
      lyricsRequestSeq: requestSeq,
      isLoading: false,
      isCached,
    };
    const { lockedMode, explicitMode } = page.state;
    let selectedMode = mode;
    if (mode === -1) {
      if (page.isModeAvailable(lockedMode, rawResult)) selectedMode = lockedMode;
      else if (page.isModeAvailable(explicitMode, rawResult)) selectedMode = explicitMode;
      else selectedMode = page.getAutomaticMode(rawResult);
    }
    const lyrics = page.resolveLyricsForMode(rawResult, selectedMode);
    const hasLyrics = Array.isArray(lyrics) && lyrics.length > 0;
    const display = reusesSharedSnapshot && hasLyrics && readSnapshotDisplay({
      snapshot: sharedSnapshot,
      lyrics, modeKey: getModeKey(selectedMode), visual: getVisualSettings(), trackLanguageOverride,
      detectLanguage, getTargetLanguage, getPronunciationNotation, getTranslationStyle, getSourceText,
    });
    let languagePatch = {};
    if (rawResult.uri !== page.state.uri || refresh) {
      const timedOrPlainLyrics = rawResult.synced || rawResult.unsynced;
      languagePatch = { language: timedOrPlainLyrics ? detectLanguage(timedOrPlainLyrics) : null };
    }

    return {
      rawResult,
      hasLyrics,
      languagePatch,
      reusedDisplay: !!display,
      patch: {
        currentLyrics: display || lyrics || [],
        lyricsStatus: hasLyrics ? "ready" : "empty",
        lyricsDisplayUri: info.uri,
      },
    };
  };
}
