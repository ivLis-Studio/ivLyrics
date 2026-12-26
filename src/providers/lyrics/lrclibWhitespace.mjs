import { restoreTokenWhitespace, withoutWhitespace } from "../../lyrics/lyricsWhitespace.mjs";

function uniqueReferences(lines) {
    const references = new Map();
    for (const { text } of lines) {
        const key = withoutWhitespace(text);
        references.set(key, references.has(key) && references.get(key) !== text ? null : text);
    }
    return references;
}

// A repaired row keeps its timed text as sourceText. Community sync offsets
// and fingerprints refer to that text, and the sync renderer adds the spaces back.
export function restoreLrclibRows(rows, plainRows, lyricsfileRows = []) {
    if (!rows?.length || (!plainRows.length && !lyricsfileRows.length)) return rows;
    const yamlByTime = new Map();
    for (const line of lyricsfileRows) {
        if (!yamlByTime.has(line.startTime)) yamlByTime.set(line.startTime, []);
        yamlByTime.get(line.startTime).push(line);
    }
    const yamlReferences = uniqueReferences(lyricsfileRows);
    const plainReferences = uniqueReferences(plainRows);
    const sameLineCount = rows.filter(row => row.text).length === plainRows.length;
    let position = 0;
    let changed = false;
    const repaired = rows.map(row => {
        if (!row.text) return row;
        const key = withoutWhitespace(row.text);
        const timedReference = yamlByTime.get(row.startTime)?.find(line => withoutWhitespace(line.text) === key)?.text;
        const plainAtPosition = sameLineCount ? plainRows[position]?.text : null;
        position++;
        const reference = timedReference ?? yamlReferences.get(key)
            ?? (plainAtPosition && withoutWhitespace(plainAtPosition) === key ? plainAtPosition : plainReferences.get(key));
        const [text] = restoreTokenWhitespace([row.text], reference);
        if (text === row.text) return row;
        changed = true;
        return { ...row, text, sourceText: row.sourceText || row.text };
    });
    return changed ? repaired : rows;
}
