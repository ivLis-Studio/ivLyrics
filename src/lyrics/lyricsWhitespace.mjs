import { foldLyricRadicals } from "./lyricRadicals.mjs";

const LYRIC_WHITESPACE = /[\p{White_Space}\uFEFF]/gu;
const LYRIC_NON_WHITESPACE = /[^\p{White_Space}\uFEFF]/gu;

export const withoutWhitespace = text => text.replace(LYRIC_WHITESPACE, '');

// Adds the whitespace that reference has and the joined tokens lack. Tokens
// stay unchanged when their other characters differ. Each insertion goes to
// the end of the token before it, so a word keeps the space that follows it.
export function restoreTokenWhitespace(tokens, reference) {
    const text = tokens.join('');
    if (!reference || !text || text === reference
        || withoutWhitespace(text) !== withoutWhitespace(reference)) return tokens;

    const sourceChars = text.matchAll(LYRIC_NON_WHITESPACE);
    const insertions = [];
    let sourceEnd = 0;
    let referenceEnd = 0;
    for (const target of reference.matchAll(LYRIC_NON_WHITESPACE)) {
        const source = sourceChars.next().value;
        const width = source.index - sourceEnd;
        if (target.index - referenceEnd > width) {
            insertions.push([source.index, reference.slice(referenceEnd + width, target.index)]);
        }
        sourceEnd = source.index + source[0].length;
        referenceEnd = target.index + target[0].length;
    }
    if (reference.length - referenceEnd > text.length - sourceEnd) {
        insertions.push([text.length, reference.slice(referenceEnd + text.length - sourceEnd)]);
    }
    if (!insertions.length) return tokens;

    let tokenStart = 0;
    let insertion = 0;
    return tokens.map(token => {
        const tokenEnd = tokenStart + token.length;
        let copied = 0;
        let output = '';
        while (token.length && insertions[insertion]?.[0] <= tokenEnd) {
            const [position, gap] = insertions[insertion++];
            const index = position - tokenStart;
            output += token.slice(copied, index) + gap;
            copied = index;
        }
        tokenStart = tokenEnd;
        return output + token.slice(copied);
    });
}

// A lyric row can show more whitespace than its sourceText, the text that
// sync offsets index. For each source character, this keeps the whitespace
// shown after it. Both line lists are normalized the same way. Radicals
// compare folded, since a shown row folds them and its source keeps them.
export function getSyncDataSourceGaps(sourceLines, displayLines) {
    const gaps = [];
    if (sourceLines === displayLines || sourceLines.length !== displayLines.length) return gaps;
    let offset = 0;
    sourceLines.forEach((line, lineIndex) => {
        const chars = Array.from(line, foldLyricRadicals);
        restoreTokenWhitespace(chars, foldLyricRadicals(displayLines[lineIndex])).forEach((token, index) => {
            if (token.length > chars[index].length) gaps[offset + index] = token.slice(chars[index].length);
        });
        offset += chars.length;
    });
    return gaps;
}

// Source characters start..end with the whitespace shown between them. The
// gap after the last one is left to whatever is rendered next.
export function getSyncDataDisplayChars(fullTextChars, gaps, start, end) {
    const chars = [];
    fullTextChars.slice(start, end + 1).forEach((text, offset, slice) => {
        const index = start + offset;
        chars.push({ index, text });
        if (offset === slice.length - 1) return;
        for (const gap of Array.from(gaps[index] || '')) chars.push({ index, text: gap, gap: true });
    });
    return chars;
}
