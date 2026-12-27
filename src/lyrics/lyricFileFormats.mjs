const CLEAN_HTML_RT_REGEX = /<rt[^>]*>.*?<\/rt>/gi;
const CLEAN_HTML_RUBY_REGEX = /<\/?ruby[^>]*>/gi;
const CLEAN_HTML_TAG_REGEX = /<[^>]+>/g;

export function formatTime(timestamp) {
  if (Number.isNaN(timestamp)) return timestamp.toString();
  let minutes = Math.trunc(timestamp / 60000);
  let seconds = ((timestamp - minutes * 60000) / 1000).toFixed(2);

  if (minutes < 10) minutes = `0${minutes}`;
  if (seconds < 10) seconds = `0${seconds}`;

  return `${minutes}:${seconds}`;
}
export function formatTextWithTimestamps(text, startTime = 0) {
  if (text.props?.children) {
    return text.props.children
      .map((child) => {
        if (typeof child === "string") {
          return child;
        }
        if (child.props?.children) {
          return child.props?.children[0];
        }
      })
      .join("");
  }
  if (Array.isArray(text)) {
    let wordTime = startTime;
    return text
      .map((word) => {
        wordTime += word.time;
        return `${word.word}<${formatTime(wordTime)}>`;
      })
      .join("");
  }
  return text;
}

/**
 * 해당 줄의 활성화된 항목들만 복사하기 위한 텍스트 생성
 * @param {string|object} mainText - 메인 텍스트 (후리가나 HTML 포함 가능, 또는 객체)
 * @param {string} subText - 발음 (로마지 등)
 * @param {string} subText2 - 번역
 * @param {string} originalText - 원문 가사 (원본)
 * @returns {string} 복사할 텍스트
 */
export function formatLyricLineToCopy(mainText, subText, subText2, originalText) {
  const lines = [];

  // HTML 태그 제거 헬퍼
  const cleanHtml = (text) => {
    if (!text || typeof text !== "string") return "";
    if (!text.includes("<")) return text.trim();
    return text
      .replace(CLEAN_HTML_RT_REGEX, "") // rt 태그 제거
      .replace(CLEAN_HTML_RUBY_REGEX, "") // ruby 태그 제거
      .replace(CLEAN_HTML_TAG_REGEX, "") // 기타 HTML 태그 제거
      .trim();
  };

  // 원문 처리 - originalText가 있으면 우선 사용, 없으면 mainText 사용
  let originalClean = "";
  if (originalText && typeof originalText === "string") {
    originalClean = cleanHtml(originalText);
  } else if (mainText && typeof mainText === "string") {
    originalClean = cleanHtml(mainText);
  } else if (mainText && typeof mainText === "object" && mainText.text) {
    // 카라오케 모드에서 line 객체인 경우
    originalClean = cleanHtml(mainText.text);
  }

  if (originalClean) {
    lines.push(originalClean);
  }

  // subText 처리 (발음)
  const subClean = cleanHtml(subText);
  if (subClean) {
    lines.push(subClean);
  }

  // subText2 처리 (번역)
  const sub2Clean = cleanHtml(subText2);
  if (sub2Clean) {
    lines.push(sub2Clean);
  }

  return lines.join("\n");
}

export function convertParsedToLRC(lyrics, isBelow) {
  let original = "";
  let conver = "";

  if (isBelow) {
    for (const line of lyrics) {
      if (line) {
        const startTime = line.startTime || 0;
        original += `[${formatTime(
          startTime
        )}]${formatTextWithTimestamps(
          line.originalText || "",
          startTime
        )}\n`;
        conver += `[${formatTime(
          startTime
        )}]${formatTextWithTimestamps(line.text || "", startTime)}\n`;
      }
    }
  } else {
    for (const line of lyrics) {
      if (line) {
        const startTime = line.startTime || 0;
        original += `[${formatTime(
          startTime
        )}]${formatTextWithTimestamps(line.text || "", startTime)}\n`;
      }
    }
  }

  return {
    original,
    conver,
  };
}
export function convertParsedToUnsynced(lyrics, isBelow) {
  let original = "";
  let conver = "";

  if (isBelow) {
    for (const line of lyrics) {
      if (typeof line.originalText === "object") {
        original += `${line.originalText?.props?.children?.[0]}\n`;
      } else {
        original += `${line.originalText}\n`;
      }

      if (typeof line.text === "object") {
        conver += `${line.text?.props?.children?.[0]}\n`;
      } else {
        conver += `${line.text}\n`;
      }
    }
  } else {
    for (const line of lyrics) {
      if (typeof line.text === "object") {
        original += `${line.text?.props?.children?.[0]}\n`;
      } else {
        original += `${line.text}\n`;
      }
    }
  }

  return {
    original,
    conver,
  };
}

const MAX_LOCAL_ROWS = 20_000;
const MAX_LOCAL_TEXT_LENGTH = 1024 * 1024;
const MAX_LOCAL_TIME_MS = 24 * 60 * 60 * 1000;
const OPEN_ROW_MS = 4000;
// A plain lyric can mention a time too, so only those in front of a line count.
const LINE_TIME = /^\s*\[(\d+:[\d:.,]+)\]/;
const WORD_TIME = /<(\d+:[\d:.,]+)>/g;
const OFFSET = /^[ \t\uFEFF]*\[offset:[ \t]*([+-]?\d{1,9})[ \t]*\]/im;

// The fraction follows a dot, in some files a comma or another colon.
function timestampToMs(timestamp) {
  const [minutes, seconds, fraction = ""] = timestamp.split(/[:.,]/);
  const time = Math.round(Number(minutes) * 60 * 1000 + Number(`${seconds}.${fraction}`) * 1000);
  return time <= MAX_LOCAL_TIME_MS ? time : Number.NaN;
}

// A line carries several times, in any order, when its text repeats later in the song.
function readLineTimes(line) {
  const times = [];
  let content = line;
  let tag = content.match(LINE_TIME);
  while (tag && Number.isFinite(timestampToMs(tag[1]))) {
    times.push(timestampToMs(tag[1]));
    content = content.slice(tag[0].length);
    tag = content.match(LINE_TIME);
  }
  return { times: times.sort((left, right) => left - right), content };
}

// A full-width space keeps its width. Any other gap becomes one space.
const readGap = space => (space.includes("\u3000") ? "\u3000" : space && " ");

// Each word time ends the text before it and starts the text after it. The
// first text starts with its line. An open last one ends with the line. The
// returned times count from the start of the line.
function readTimedWords(content, lineTimes) {
  const words = [];
  let lineStart;
  let startTime = 0;
  let position = 0;
  const addText = (text, endTime) => {
    const previous = words.at(-1);
    const word = text.trim();
    if (previous && !/\s$/.test(previous.text)) previous.text += readGap(text.slice(0, text.length - text.trimStart().length));
    if (word) words.push({ text: word + readGap(text.slice(text.trimEnd().length)), startTime, endTime });
  };
  for (const tag of content.matchAll(WORD_TIME)) {
    const time = timestampToMs(tag[1]);
    if (!Number.isFinite(time)) continue;
    // The words of a repeated line are timed for one of its repetitions.
    lineStart ??= lineTimes.findLast(lineTime => lineTime <= time) ?? lineTimes[0];
    // Words are sung one after another, so their times never go back.
    const endTime = Math.max(startTime, time - lineStart);
    addText(content.slice(position, tag.index), endTime);
    startTime = endTime;
    position = tag.index + tag[0].length;
  }
  if (position === 0) return [];
  addText(content.slice(position), null);
  if (words.length) words.at(-1).text = words.at(-1).text.trimEnd();
  return words;
}

function createKaraokeRow({ text, startTime, words, lineTime }, lineEnd) {
  const syllables = words.length
    ? words.map(word => {
      const wordStart = Math.max(0, lineTime + word.startTime);
      const wordEnd = word.endTime === null ? lineEnd : lineTime + word.endTime;
      return { text: word.text, startTime: wordStart, endTime: Math.max(wordStart + 1, wordEnd) };
    })
    : [{ text, startTime, endTime: lineEnd }];
  return { text, startTime, endTime: syllables.at(-1).endTime, syllables };
}

function readRowEnds(rows, durationMs) {
  const ends = [];
  let nextStart = durationMs;
  for (let index = rows.length - 1; index >= 0; index--) {
    const { startTime } = rows[index];
    if (rows[index + 1]?.startTime > startTime) nextStart = rows[index + 1].startTime;
    // The length of the song can be unknown, or shorter than the lyrics.
    ends[index] = nextStart > startTime ? nextStart : startTime + OPEN_ROW_MS;
  }
  return ends;
}

export function parseLocalLyrics(lyrics, readTrackDurationMs) {
  // Milliseconds. A positive offset shows the lyrics earlier.
  const offset = Number(lyrics.match(OFFSET)?.[1] ?? 0);
  // Preprocess lyrics by removing [tags] and empty lines
  const lines = lyrics
    .replaceAll(/\[[a-zA-Z]+:.+\]/g, "")
    .trim()
    .split(/\r\n|\r|\n/);

  const fileRows = [];
  const timedRows = [];
  let textLength = 0;
  let inFileOrder = true;
  for (const line of lines) {
    if (line.trim() === "") continue;
    const { times, content } = readLineTimes(line);
    const words = times.length ? readTimedWords(content, times) : [];
    const text = words.length ? words.map(word => word.text).join("") : content.replaceAll(WORD_TIME, "").trim();
    // Keep provenance separate from the displayed note. A literal ♪ and a
    // timestamp with no lyric look identical once the LRC has been parsed.
    const row = { text: text || "♪", words, timed: times.length > 0, timestampOnly: times.length > 0 && !text };
    fileRows.push(row);
    if (times.length > 1) inFileOrder = false;
    for (const time of times) {
      const startTime = Math.max(0, time - offset);
      if (timedRows.at(-1)?.startTime > startTime) inFileOrder = false;
      timedRows.push({ ...row, startTime, lineTime: time - offset });
    }
    // Repeated times multiply a line, so a small file can stand for a huge one.
    textLength += row.text.length * Math.max(1, times.length);
    if (textLength > MAX_LOCAL_TEXT_LENGTH || Math.max(fileRows.length, timedRows.length) > MAX_LOCAL_ROWS) {
      throw new Error("The file contains too many lyrics");
    }
  }

  timedRows.sort((left, right) => left.startTime - right.startTime);
  const plainRows = inFileOrder ? fileRows : [...fileRows.filter(row => !row.timed), ...timedRows];
  const findTimestampOnly = rows => rows.flatMap((row, index) => (row.timestampOnly ? [index] : []));
  const isSynced = timedRows.length > 0;
  const isKaraoke = timedRows.some(row => row.words.length > 0);
  const rowEnds = isKaraoke ? readRowEnds(timedRows, Number(readTrackDurationMs()) || 0) : [];

  return {
    synced: isSynced ? timedRows.map(({ text, startTime }) => ({ text, startTime })) : null,
    unsynced: plainRows.map(({ text }) => ({ text })),
    karaoke: isKaraoke ? timedRows.map((row, index) => createKaraokeRow(row, rowEnds[index])) : null,
    ...(isSynced && {
      localLrcTimestampOnly: { synced: findTimestampOnly(timedRows), unsynced: findTimestampOnly(plainRows) },
    }),
  };
}
