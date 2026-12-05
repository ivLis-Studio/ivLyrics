import codec from "../features/sync/SyncDataCodec.mjs";
import { getSyncCreatorLrclibTextShape } from "../features/sync/lrclibSyncSource.mjs";
import { extractLyricsText } from "../features/sync/syncCreatorLrclibLyrics.mjs";
import { hasExactSyncDataLineShape } from "../features/sync/syncLyricSourceShape.mjs";
import { createSyncDataRenderer } from "./createSyncDataRenderer.mjs";
import { expandSyncDataCompactLines, getSyncDataMilliseconds } from "./syncRenderTiming.mjs";

const DURATION_TOLERANCE_MS = 2000;
const renderer = createSyncDataRenderer({ getCodec: () => codec });

function fail(code) {
  throw new LocalKaraokeSyncError(code);
}

export class LocalKaraokeSyncError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function readSyncDocument(document) {
  try {
    if (document?.lines?.length) {
      if (document.version === 6) return codec.decode(document);
      if (document.version === 5) return codec.decode(codec.encode(document));
    }
  } catch {
    fail("invalidFile");
  }
  fail("invalidFile");
}

// Display rows can split a source row or merge several rows. The lyric
// fingerprint verifies the source breaks and the timing must cover its text.
function validateCoverage(lines, lineCharCounts) {
  const total = lineCharCounts.reduce((sum, length) => sum + length, 0);
  let position = 0;
  for (const { start, end } of lines) {
    if (start !== position) fail("incomplete");
    position = end + 1;
  }
  if (position !== total) fail("incomplete");
}

function validateTiming(lines, duration) {
  let previousStart = -1;
  for (const line of lines) {
    const lineStart = line.chars[0];
    if (lineStart < previousStart) fail("invalidFile");
    previousStart = lineStart;
    for (const target of [line, ...(line.parallel?.parts || [])]) {
      // Parallel targets without recorded marks would disappear in the renderer.
      if (!target.chars.length) fail("incomplete");
      if (getSyncDataMilliseconds(target.chars.at(-1)) >= duration
        || getSyncDataMilliseconds(target.lastCharEnd) > duration) fail("timingOutsideTrack");
    }
  }
}

function validateDocument(document, lineCharCounts, duration) {
  validateCoverage(document.lines, lineCharCounts);
  validateTiming(expandSyncDataCompactLines(document.lines), duration);
}

export function prepareLocalKaraokeSyncExport(document, lyricsText, duration) {
  if (!Number.isSafeInteger(duration) || duration <= 0) fail("missingDuration");

  const source = getSyncCreatorLrclibTextShape(lyricsText);
  // The Sync Creator can retain provider and publication metadata in its
  // working document. The portable copy only needs the lyric shape and timing.
  const portable = { ...document, source, trackDurationMs: duration };
  const decoded = readSyncDocument(portable);
  validateDocument(decoded, source.lineCharCounts, duration);
  return portable;
}

function matchesSourceText(source, text) {
  const shape = getSyncCreatorLrclibTextShape(text);
  return source.lyricsFingerprint === shape.lyricsFingerprint
    && hasExactSyncDataLineShape(source.lineCharCounts, shape.lineCharCounts);
}

const isNoteOnlyRow = row => row?.text === "♪" && (row.originalText == null || row.originalText === "♪");

function legacyLrcNoteIndexes(unsynced, synced) {
  // Older imports did not record provenance. Only consider legacy notes
  // when there's a corresponding timed copy of every saved plain row.
  if (synced?.length !== unsynced.length || !unsynced.every((row, index) => (
    row?.text === synced[index]?.text && Number.isFinite(synced[index]?.startTime)
  ))) return [];
  return unsynced.flatMap((row, index) => (isNoteOnlyRow(row) && isNoteOnlyRow(synced[index]) ? [index] : []));
}

export function importLocalKaraokeSync(document, savedLyrics, duration) {
  const type = savedLyrics?.unsynced?.length ? "unsynced" : "synced";
  const rows = savedLyrics?.[type];
  let text = extractLyricsText(rows);
  if (!text.trim()) fail("missingLyrics");

  const decoded = readSyncDocument(document);
  const { source, trackDurationMs } = decoded;
  if (!source?.lyricsFingerprint || !source?.lineCharCounts?.length || !trackDurationMs) fail("missingVerification");
  if (!matchesSourceText(source, text)) {
    // Sync Creator omits timestamps with no lyrics. Try the unmodified text
    // first so a JSON that includes the notes can still be imported exactly.
    const marked = savedLyrics.localLrcTimestampOnly;
    const indexes = marked ? marked[type] : (type === "unsynced" ? legacyLrcNoteIndexes(rows, savedLyrics.synced) : []);
    if (!indexes?.length) fail("lyricsMismatch");
    const timestampOnly = new Set(indexes);
    text = extractLyricsText(rows.filter((row, index) => !(timestampOnly.has(index) && isNoteOnlyRow(row))));
    if (!matchesSourceText(source, text)) fail("lyricsMismatch");
  }

  if (!Number.isSafeInteger(duration) || duration <= 0) fail("missingDuration");
  if (Math.abs(trackDurationMs - duration) > DURATION_TOLERANCE_MS) fail("durationMismatch");
  validateDocument(decoded, source.lineCharCounts, Math.min(duration, trackDurationMs));

  // Treat the local rows as text only. The regular renderer can otherwise use
  // their old LRC times or adjust timing based on recording length.
  const lyrics = text.split("\n").map(line => ({ text: line }));
  const karaoke = renderer.applySyncDataToLyrics(lyrics, { syncData: decoded });
  if (!karaoke?.length || karaoke.length !== decoded.lines.length) fail("invalidFile");

  // The renderer can infer a final hold beyond playback when the last mark
  // lands near the end. Explicit marks have already been checked above.
  const capEnd = row => {
    const startTime = Math.min(row.startTime, duration);
    const endTime = Math.max(startTime, Math.min(row.endTime, duration));
    return { ...row, startTime, endTime };
  };
  const capVocal = vocal => ({ ...vocal, syllables: vocal.syllables.map(capEnd) });
  return karaoke.map(line => ({
    ...capEnd(line),
    ...(line.syllables && { syllables: line.syllables.map(capEnd) }),
    ...(line.vocals && {
      vocals: {
        lead: capVocal(line.vocals.lead),
        background: line.vocals.background.map(capVocal),
      },
    }),
  }));
}
