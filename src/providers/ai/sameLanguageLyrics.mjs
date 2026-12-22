// Songs detected as the translation language still carry foreign lines ("I can't
// stop" in a Korean song). Only those lines are worth a request: a translation
// service that reads the whole song takes it for already translated text and
// returns every line untouched.
//
// Only Korean is handled: no other language writes Hangul, so any other letter
// marks a foreign word. Scripts shared by several languages (Cyrillic, Arabic,
// Han) cannot tell a borrowed Ukrainian or Chinese line from the song's own.

const NATIVE_SCRIPTS = { ko: "\\p{Script=Hangul}" };
const VOCAL_SEPARATOR = " / ";
const INTERJECTION = /^(?:a+h*|o+h*|o+o+h+|u+h+|e+h+|h+m+|m+h*m*|ye+a+h*|ya+h*|yo+|he+y+|ha+|la+|na+|da+|du+|do+o+|wo+a*h*|who+a+h*|wo+w+|u+m+)$/iu;

const VERSION = 1;

const normalizeLanguage = language => String(language ?? "").trim().replace(/_/g, "-").toLowerCase().split("-")[0];

export function isSameLanguageTranslation(sourceLang, targetLang) {
    const target = normalizeLanguage(targetLang);
    return normalizeLanguage(sourceLang) === target && Object.hasOwn(NATIVE_SCRIPTS, target);
}

/** Cached results from before foreign lines were handled kept them untranslated. */
export const getSameLanguageCacheFields = (sourceLang, targetLang) =>
    isSameLanguageTranslation(sourceLang, targetLang) ? { sameLanguageVersion: VERSION } : {};

export const matchesSameLanguageCache = (record, sourceLang, targetLang) =>
    record?.userEdited === true || !isSameLanguageTranslation(sourceLang, targetLang)
    || record?.sameLanguageVersion === VERSION;

/**
 * Plans the rows to translate, or returns null when the whole text should be
 * translated as usual. With `segments`, mixed lines contribute only their foreign
 * phrases, because translation services leave a mostly native line untouched.
 */
export function planSameLanguageTranslation({ text, lang, sourceLang }, { segments = false } = {}) {
    if (!isSameLanguageTranslation(sourceLang, lang)) return null;
    const native = NATIVE_SCRIPTS[normalizeLanguage(lang)];
    const nativeLetter = new RegExp(`[${native}]`, "u");
    const foreignPhrase = new RegExp(`(?![${native}])\\p{L}(?:[^${native}]*(?![${native}])[\\p{L}\\p{M}\\p{N}])?`, "gu");
    const needsTranslation = phrase => (phrase.match(/[\p{L}\p{M}]+/gu) || []).some(word => !INTERJECTION.test(word));

    const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
    const rows = [];
    // Each planned line is a list of literal strings and row numbers.
    const planned = new Map();
    const addRow = value => rows.push(value) - 1;
    const splitPart = (part) => {
        if (!nativeLetter.test(part)) return [needsTranslation(part) ? addRow(part) : part];
        const pieces = [];
        let end = 0;
        for (const match of part.matchAll(foreignPhrase)) {
            if (!needsTranslation(match[0])) continue;
            pieces.push(part.slice(end, match.index), addRow(match[0]));
            end = match.index + match[0].length;
        }
        return [...pieces, part.slice(end)];
    };
    lines.forEach((line, index) => {
        if (!(line.match(foreignPhrase) || []).some(needsTranslation)) return;
        planned.set(index, segments
            ? line.split(VOCAL_SEPARATOR).flatMap((part, position) => position ? [VOCAL_SEPARATOR, ...splitPart(part)] : splitPart(part))
            : [addRow(line)]);
    });

    const lineByRow = [];
    for (const [index, pieces] of planned) {
        for (const piece of pieces) if (typeof piece === "number") lineByRow[piece] = index;
    }
    const renderLine = (index, results) =>
        planned.get(index).map(piece => typeof piece === "number" ? results[piece] : piece).join("");

    return {
        text: rows.join("\n"),
        isEmpty: rows.length === 0,
        restore: results => lines.map((line, index) => planned.has(index) ? renderLine(index, results) : line),
        mapStream(onLine) {
            if (typeof onLine !== "function") return onLine;
            const received = [];
            return (row, value, detail) => {
                const index = lineByRow[row];
                if (index === undefined) return;
                received[row] = value;
                const ready = planned.get(index).every(piece => typeof piece !== "number" || received[piece]);
                if (ready) onLine(index, renderLine(index, received), detail);
            };
        },
    };
}
