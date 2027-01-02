import { resolveLyricSourceLanguage } from "../../lyrics/lyricPresentationIdentity.mjs";
import { createPronunciationTimingClient } from "../../lyrics/createPronunciationTimingClient.mjs";
import { isEstimatedPronunciationTiming } from "../../lyrics/pronunciationTimingSource.mjs";

/**
 * Puts the pronunciation's karaoke timing on the lines sent to the overlay
 * ("phoneticUnits"), while synced pronunciation is on. The lyrics page does
 * not have to be open: missing timing is requested here, and the sender
 * resends the lyrics when it arrives.
 */
export function createOverlayPronunciationTiming({ readApi }) {
    const client = createPronunciationTimingClient(readApi, "overlay");

    return (trackInfo, lyrics, context, visibility) => {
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
        // Pronunciation that is still streaming would be timed again once done.
        if (context.presentationComplete !== false) {
            client.ensure({
                trackUri: trackInfo.uri, lines: lyrics, karaokeSource: context.karaokeSource, ...timingContext,
            });
        }
        const timed = client.read(trackInfo.uri, lyrics, timingContext);
        return timed ? api.applyFillToLines(lyrics, { timed }) : lyrics;
    };
}
