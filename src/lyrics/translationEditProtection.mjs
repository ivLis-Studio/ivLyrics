import { normalizeLyricSourceLanguage } from "./lyricPresentationIdentity.mjs";
import { buildLyricTranslationRequests } from "./lyricTranslationVocals.mjs";
import { buildRecordSlots } from "./pronunciationSlotFormat.mjs";

export const PROTECTED_TRANSLATION_EDITS = "protected-edits";

export const getTranslationRowIdentity = ({ text, lineIndex, vocalPart }) =>
  [text, lineIndex, vocalPart?.role ?? null, vocalPart?.index ?? null];

export function getTranslationEditContext(lyrics, provider, sourceLanguage, requests = buildLyricTranslationRequests(lyrics)) {
  return JSON.stringify([provider || null, normalizeLyricSourceLanguage(sourceLanguage), requests.map(getTranslationRowIdentity)]);
}

export const getProtectedTranslationKey = (trackId, lang, context) =>
  `${trackId}:${lang}:${PROTECTED_TRANSLATION_EDITS}:${context}`;

export const matchesTranslationEditContext = (record, context) =>
  !record?.editContext || record.editContext === context;

export const getProtectedRows = (protection, isPhonetic) =>
  protection?.[isPhonetic ? "phonetic" : "translation"] ?? [];

export function coversTranslationRows(lines, edits) {
  return edits.length > 0 && (!lines || lines.length === edits.length)
    && edits.every((edit, index) => edit || String(lines?.[index] ?? "").trim());
}

export function applyTranslationEdits(record, lines, edits, isPhonetic) {
  const field = isPhonetic ? "phonetic" : "translation";
  const result = {
    ...record,
    [field]: edits.map((edit, index) => edit?.text ?? lines?.[index] ?? ""),
    userEdited: true,
  };
  if (isPhonetic) {
    result.slots = buildRecordSlots(edits.length, edits.map((edit, index) =>
      edit ? edit.parts : record?.slots?.lines?.[index]));
  }
  return result;
}
