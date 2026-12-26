import { throwIfAiRequestAborted } from "./aiRequestCancellation.mjs";

const PROTECTED_LYRIC_LINE = /^\s*(?:♪+|\[[^\]\r\n]+\])\s*$/u;
const VOCAL_SEPARATOR = " / ";

function unwrapVocal(value) {
    const match = value.match(/^\s*\(([^()]*)\)\s*$/u) ?? value.match(/^\s*（([^（）]*)）\s*$/u);
    if (!match) return { prefix: "", text: value, suffix: "" };
    const text = match[1].trim();
    const start = value.indexOf(text);
    return { prefix: value.slice(0, start), text, suffix: value.slice(start + text.length) };
}

function splitResponseLines(text, count) {
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    if (lines.length === count) return lines;
    if (lines.length === count + 1 && lines.at(-1) === "") return lines.slice(0, -1);
    return null;
}

// Separates lines written only in Latin letters from the rest, for services that
// detect one language per request and leave the lines in another one untranslated,
// such as the English lines of a Korean song.
function groupRowsByScript(rows) {
    const hasOtherScript = row => /(?!\p{Script=Latin})\p{L}/u.test(row.text);
    return [rows.filter(row => !hasOtherScript(row)), rows.filter(hasOtherScript)];
}

function* chunkLyrics(rows, maxCharacters, maxLines) {
    let chunk = [];
    let characters = 0;
    for (const row of rows) {
        if (chunk.length && (chunk.length >= maxLines || characters + row.text.length + 1 > maxCharacters)) {
            yield chunk;
            chunk = [];
            characters = 0;
        }
        characters += row.text.length + Number(chunk.length > 0);
        chunk.push(row);
    }
    if (chunk.length) yield chunk;
}

export function normalizeWebTranslationLanguage(language, aliases) {
    const normalized = String(language || "en").trim().replace(/_/g, "-").toLowerCase();
    return Object.hasOwn(aliases, normalized) ? aliases[normalized] : normalized.split("-")[0] || "en";
}

export function createWebTranslationAddon({
    info, requestTranslation, normalizeLanguage, maxCharacters, maxLines = 40, separateScripts = false, debug,
}) {
    const { id, name, version } = info;
    const error = message => new Error(`[${name}] ${message}`);
    const lineAlignmentError = () => error("Could not preserve lyric line alignment");

    async function translateLine(text, language, signal) {
        const translated = [];
        let remaining = text;
        while (remaining) {
            let boundary = Math.min(remaining.length, maxCharacters);
            if (boundary < remaining.length) {
                // Keep a UTF-16 surrogate pair together when splitting a long line.
                const highSurrogate = remaining.charCodeAt(boundary - 1);
                if (highSurrogate >= 0xd800 && highSurrogate <= 0xdbff) boundary--;
                const space = Math.max(remaining.lastIndexOf(" ", boundary - 1), remaining.lastIndexOf("\t", boundary - 1));
                if (space >= boundary / 2) boundary = space + 1;
            }
            const piece = remaining.slice(0, boundary);
            remaining = remaining.slice(boundary);
            if (!piece.trim()) continue;
            const response = await requestTranslation(piece, language, signal);
            const lines = splitResponseLines(response, 1);
            if (!lines?.[0].trim()) throw lineAlignmentError();
            translated.push(lines[0]);
        }
        return translated.join(" ");
    }

    async function translateAligned(lines, language, signal) {
        if (lines.length === 1) return [await translateLine(lines[0], language, signal)];

        const source = lines.join("\n");
        if (source.length <= maxCharacters) {
            const text = await requestTranslation(source, language, signal);
            const translated = splitResponseLines(text, lines.length);
            if (translated?.every(line => line.trim())) return translated;
        }

        // A provider can merge paragraphs even when every input line has text.
        // Bisect the group instead of assigning a shifted result to any line.
        const middle = Math.ceil(lines.length / 2);
        const first = await translateAligned(lines.slice(0, middle), language, signal);
        const second = await translateAligned(lines.slice(middle), language, signal);
        return [...first, ...second];
    }

    async function translateLyrics({ text, lang, wantSmartPhonetic, onLine, signal }) {
        if (wantSmartPhonetic) throw error("Pronunciation generation is not supported");
        if (!text?.trim()) throw error("No text provided");

        const language = normalizeLanguage(lang);
        const rows = [];
        // Keep vocal separators and parentheses out of the translation service.
        // A line can span two batches, so publish only after all its parts arrive.
        const lines = text.replace(/\r\n?/g, "\n").split("\n").map(line => {
            const outer = unwrapVocal(line.trim() ? line : "");
            const vocals = PROTECTED_LYRIC_LINE.test(outer.text) ? [outer.text] : outer.text.split(VOCAL_SEPARATOR);
            const parts = vocals.map(value => {
                const part = unwrapVocal(value);
                if (PROTECTED_LYRIC_LINE.test(part.text) || !/[\p{L}\p{N}]/u.test(part.text)) {
                    part.result = value;
                } else {
                    rows.push(part);
                }
                return part;
            });
            return { ...outer, parts };
        });
        const translation = [];
        function publishAvailableLines() {
            throwIfAiRequestAborted(signal);
            while (translation.length < lines.length) {
                const { prefix, parts, suffix } = lines[translation.length];
                if (parts.some(part => part.result === undefined)) break;
                const value = prefix + parts.map(part => part.result).join(VOCAL_SEPARATOR) + suffix;
                translation.push(value);
                if (typeof onLine === "function") onLine(translation.length - 1, value, { provider: id, final: true });
            }
        }
        publishAvailableLines();

        const groups = separateScripts ? groupRowsByScript(rows) : [rows];
        const chunks = groups.flatMap(group => [...chunkLyrics(group, maxCharacters, maxLines)]);
        for (const chunk of chunks) {
            const aligned = await translateAligned(chunk.map(row => row.text), language, signal);
            for (let offset = 0; offset < chunk.length; offset++) {
                const part = chunk[offset];
                part.result = part.prefix + aligned[offset] + part.suffix;
            }
            publishAvailableLines();
        }
        return { translation };
    }

    async function translateMetadata({ title, artist, lang, signal }) {
        if (!title?.trim() || !artist?.trim()) throw error("Title and artist are required");
        const originals = [title.trim(), artist.trim()];
        const language = normalizeLanguage(lang);
        const fields = await translateAligned(originals, language, signal);
        return {
            translated: { title: fields[0].trim(), artist: fields[1].trim() },
            romanized: { title: originals[0], artist: originals[1] },
        };
    }

    return {
        ...info,
        translatesPlainText: true,
        supports: {
            translate: true, pronunciation: false, metadata: true, tmi: false, lyricsStudy: false,
            characterPronunciation: false, culturalAnnotations: false,
        },
        async init() {
            debug(`[${name} Addon] Initialized (v${version})`);
        },
        getSettingsUI: () => null,
        async testConnection() {
            if (!(await requestTranslation("こんにちは", "en")).trim()) {
                throw error("Connection test returned no text");
            }
            return true;
        },
        translateLyrics,
        translateMetadata,
    };
}
