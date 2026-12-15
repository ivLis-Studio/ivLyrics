// Kangxi and CJK radicals look like ordinary kanji but are different code
// points (e.g. U+2F9C for U+8DB3), so tokenizers, furigana and translation
// skip them. NFKC maps each one to its unified ideograph, one BMP character
// for one, so lengths and sync offsets stay the same.
const RADICALS = /[\u2E80-\u2EFF\u2F00-\u2FDF]/g;
const LYRIC_TEXT_KEYS = new Set(['text', 'originalText']);

const foldRadical = (char) => {
    const folded = char.normalize('NFKC');
    return folded.length === char.length ? folded : char;
};

export const foldLyricRadicals = text => (typeof text === 'string' ? text.replace(RADICALS, foldRadical) : text);

// Copies only the objects whose text changes. Rows nest their text in
// syllables and vocal parts, up to six levels below the row list.
function foldTextFields(node, depth = 0) {
    if (!node || typeof node !== 'object' || depth > 8) return node;
    let folded = node;
    for (const key of Array.isArray(node) ? node.keys() : Object.keys(node)) {
        const value = node[key];
        const next = typeof value === 'string'
            ? (LYRIC_TEXT_KEYS.has(key) ? foldLyricRadicals(value) : value)
            : foldTextFields(value, depth + 1);
        if (next === value) continue;
        if (folded === node) folded = Array.isArray(node) ? [...node] : { ...node };
        folded[key] = next;
    }
    return folded;
}

// Returns the result itself when no row has a radical. A folded synced or
// unsynced row keeps the provider's text as sourceText, which is the text
// community sync offsets and fingerprints refer to.
export function foldLyricsResultRadicals(result) {
    if (!result || typeof result !== 'object') return result;
    let folded = result;
    for (const type of ['karaoke', 'synced', 'unsynced']) {
        const rows = result[type];
        if (!Array.isArray(rows)) continue;
        const foldedRows = foldTextFields(rows);
        if (foldedRows === rows) continue;
        if (type !== 'karaoke') {
            foldedRows.forEach((row, index) => {
                const source = rows[index];
                if (row !== source && row.text !== source.text && !source.sourceText) row.sourceText = source.text;
            });
        }
        if (folded === result) folded = { ...result };
        folded[type] = foldedRows;
    }
    return folded;
}
