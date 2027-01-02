import { readVocalOriginalText } from "../../lyrics/lyricSupplementPresentation.mjs";

function readTimestamp(value) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
    const timestamp = Number(value);
    return Number.isFinite(timestamp) ? timestamp : null;
}

export function createOverlayLyricPayload({ findDistinctSupplement, readLineSupplement }) {
  // The effect and singer chosen for some of a line's characters. The line's
  // and voice's own "kind" and "speaker" are sent separately.
  const readRangeStyle = (syllable) => {
      if (syllable?.inlineStyle !== true) return null;
      const style = Object.entries({
          kind: syllable.styleKind,
          speaker: syllable.styleSpeaker,
          speakerColor: syllable.styleSpeakerColor,
          speakerFallback: syllable.styleSpeakerFallback,
      }).filter(([, value]) => typeof value === 'string' && value);
      return style.length ? Object.fromEntries(style) : null;
  };

  const mapLyricsForSender = (lyrics, offset, visibility = { pronunciation: true, translation: true }) => {
      const safeOffset = Number(offset);
      const normalizedOffset = Number.isFinite(safeOffset) ? safeOffset : 0;

      const mapTimedSyllables = (rawSyllables, fallbackLineEnd) => {
          if (!Array.isArray(rawSyllables)) return [];

          const timed = [];
          let nextStart = fallbackLineEnd;
          for (let index = rawSyllables.length - 1; index >= 0; index--) {
              const syllable = rawSyllables[index];
              const start = readTimestamp(syllable?.startTime);
              if (start === null) continue;
              const end = readTimestamp(syllable.endTime) ?? nextStart;
              nextStart = start;

              const text = String(syllable.text ?? '');
              if (!text) continue;
              const startTime = Math.round(start + normalizedOffset);
              const endTime = end === null
                  ? startTime + 1
                  : Math.max(startTime + 1, Math.round(end + normalizedOffset));
              timed.push({ startTime, endTime, text, ...readRangeStyle(syllable) });
          }
          return timed.reverse();
      };

      const pronunciationUnits = (source, syllables, rawSyllables = source?.syllables) => {
          if (!visibility.pronunciation || visibility.pronunciationTiming === false) return {};
          const units = source?.phoneticUnits;
          if (!Array.isArray(units) || !units.length) return {};
          // A missing start becomes zero in the page's fill units. Let the overlay estimate that row.
          if (rawSyllables.length !== syllables.length
              && rawSyllables.some(syllable => readTimestamp(syllable?.startTime) === null)) return {};
          const pronUnits = [];
          let ends;
          for (const unit of units) {
              const start = readTimestamp(unit?.startTime);
              const text = String(unit?.text ?? '');
              if (start === null || !text) return {};
              const startTime = Math.round(start + normalizedOffset);
              const end = readTimestamp(unit.endTime);
              let endTime = end === null ? startTime : Math.round(end + normalizedOffset);
              if (endTime <= startTime) {
                  // Empty readings are skipped, so the next pronunciation may be several syllables later.
                  ends ??= new Map(syllables.map(syllable => [syllable.startTime, syllable.endTime]));
                  endTime = ends.get(startTime);
                  if (endTime == null) return {};
              }
              pronUnits.push({ startTime, endTime, text });
          }
          return { pronUnits };
      };

      const mapVocalPart = (part, fallbackLineEnd, fallbackRole) => {
          if (!part || typeof part !== 'object') return null;

          const syllables = mapTimedSyllables(part.syllables, fallbackLineEnd);
          if (syllables.length === 0) return null;

          const getString = (value) => typeof value === 'string' ? value : '';
          const text = readVocalOriginalText(part, syllables);
          return {
              id: getString(part.id),
              role: getString(part.role) || fallbackRole,
              speaker: getString(part.speaker),
              speakerColor: getString(part.speakerColor ?? part['speaker-color']),
              speakerFallback: getString(part.speakerFallback ?? part['speaker-fallback']),
              kind: getString(part.kind) || 'vocal',
              text,
              phonetic: visibility.pronunciation
                  ? readLineSupplement(part, 'pronunciation', text) || ''
                  : '',
              translation: visibility.translation
                  ? readLineSupplement(part, 'translation', text) || ''
                  : '',
              syllables,
              ...pronunciationUnits(part, syllables)
          };
      };

      return lyrics.map(line => {
          const originalCandidate = line?.originalText ?? line?.text ?? '';
          const originalText = typeof originalCandidate === 'string'
              ? originalCandidate
              : String(originalCandidate ?? '');
          const pronText = visibility.pronunciation ? findDistinctSupplement([
              line?.phoneticText,
              line?.pronunciationText,
              line?.pronText,
              typeof line?.text === 'string'
                  ? line.text
                  : null
          ], originalText) : null;
          const transText = visibility.translation ? findDistinctSupplement([
              line?.text2,
              line?.translation,
              line?.translationText,
              line?.transText
          ], originalText) : null;

          const rawStartTime = readTimestamp(line?.startTime);
          const rawEndTime = readTimestamp(line?.endTime);
          const startTime = Math.round((rawStartTime ?? 0) + normalizedOffset);
          const endTime = rawEndTime !== null
              ? Math.round(rawEndTime + normalizedOffset)
              : null;

          const directSyllables = Array.isArray(line?.syllables)
              ? line.syllables
              : [];
          const syllables = mapTimedSyllables(directSyllables, rawEndTime);

          const lead = mapVocalPart(line?.vocals?.lead, rawEndTime, 'lead');
          const background = Array.isArray(line?.vocals?.background)
              ? line.vocals.background
                  .map(part => mapVocalPart(part, rawEndTime, 'background'))
                  .filter(Boolean)
              : [];
          const vocals = lead
              ? { lead, background }
              : null;
          const getString = (value) => typeof value === 'string' ? value : '';

          return {
              startTime,
              endTime,
              text: originalText,
              pronText,
              transText,
              speaker: getString(line?.speaker),
              speakerColor: getString(line?.speakerColor ?? line?.['speaker-color']),
              speakerFallback: getString(line?.speakerFallback ?? line?.['speaker-fallback']),
              kind: getString(line?.kind),
              ...(vocals
                  ? { vocals }
                  : syllables.length > 0
                      ? { syllables }
                      : {}),
              ...pronunciationUnits(line, lead?.syllables ?? syllables, lead ? line.vocals.lead.syllables : directSyllables)
          };
      });
  };

  return mapLyricsForSender;
}
