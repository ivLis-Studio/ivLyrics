import { resolveLyricSourceLanguage } from "../../lyrics/lyricPresentationIdentity.mjs";
import { createPronunciationTimingClient } from "../../lyrics/createPronunciationTimingClient.mjs";
import { getPronunciationTimingContextKey, isEstimatedPronunciationTiming } from "../../lyrics/pronunciationTimingSource.mjs";

/**
 * Puts the pronunciation's karaoke timing on the lines sent to the overlay
 * ("phoneticUnits"), while synced pronunciation is on. The lyrics page does
 * not have to be open. With both page display options off, only saved
 * timing is used.
 */
export function createOverlayPronunciationTiming({ readApi }) {
    const client = createPronunciationTimingClient(readApi, "overlay");

    const apply = (trackInfo, lyrics, context, visibility) => {
        const api = readApi();
        if (!api?.isSyncedEnabled?.() || !visibility.pronunciation || !context || !lyrics.length
            || isEstimatedPronunciationTiming(context.karaokeSource)) {
            client.release();
            return lyrics;
        }

        const timingContext = {
            sourceLang: resolveLyricSourceLanguage(
                trackInfo.languageOverride,
                context.playbackPreferences?.configuredSourceLanguage,
                () => context.detectedLanguage
            ) || "auto",
            targetLang: context.translationTargetLanguage || "",
            notation: context.pronunciationNotation || "",
        };
        // Release old timing even while the new pronunciation is streaming.
        client.releaseUnless(trackInfo.uri, getPronunciationTimingContextKey(timingContext));
        // A failed translation does not hold back finished pronunciation.
        if (context.presentationComplete !== false || context.pronunciationComplete === true) {
            client.ensure({
                trackUri: trackInfo.uri, lines: lyrics, karaokeSource: context.karaokeSource,
                allowCacheOnly: true, ...timingContext,
            });
        }
        const timed = client.read(trackInfo.uri, lyrics, timingContext);
        return timed ? api.applyFillToLines(lyrics, { timed }) : lyrics;
    };

    return { apply, release: client.release };
}
