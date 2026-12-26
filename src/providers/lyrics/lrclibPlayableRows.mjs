const LEADING_TIME = /^\[(\d+):(\d+)(?:[.,](\d+))?\]\s*/;
const WORD_TIMES = /<\d+:\d+(?:[.,]\d+)?>/g;
const MAX_ROWS = 5000;
const MAX_TEXT_LENGTH = 500_000;

const readTime = ([, minutes, seconds, fraction = "0"]) =>
    Math.floor((Number(minutes) * 60 + Number(seconds) + Number("0." + fraction)) * 1000);

function splitRow(row) {
    const times = [];
    let text = String(row?.text ?? "");
    for (let tag = text.match(LEADING_TIME); tag; tag = text.match(LEADING_TIME)) {
        times.push(readTime(tag));
        text = text.slice(tag[0].length);
    }
    const words = text.replace(WORD_TIMES, "");
    if (words !== text) text = words.replace(/[ \t]{2,}/g, " ").trim();
    return text === row?.text ? { row, times } : { row: { ...row, text }, times };
}

// LRCLIB keeps uploaded files as they are. A repeated line can carry all of its
// times, word times can be left in the text, and rows can be out of order.
// Community sync offsets refer to the rows as LRCLIB stores them, so this is
// only for lyrics that are shown with their line times.
export function withPlayableLrclibRows(result) {
    const synced = [];
    let changed = false;
    let textLength = 0;
    for (const source of result.synced ?? []) {
        const { row, times } = splitRow(source);
        changed ||= row !== source || synced.at(-1)?.startTime > row?.startTime;
        // Anybody can publish on LRCLIB, and times multiply a line.
        textLength += row.text.length * (times.length + 1);
        if (synced.length + times.length >= MAX_ROWS || textLength > MAX_TEXT_LENGTH) return result;
        synced.push(row, ...times.map(startTime => ({ ...row, startTime })));
    }
    if (!changed) return result;
    synced.sort((left, right) => left.startTime - right.startTime);
    return { ...result, synced, unsynced: result.unsynced?.map(row => splitRow(row).row) ?? result.unsynced };
}
