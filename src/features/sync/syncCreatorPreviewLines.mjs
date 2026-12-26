import { countSyncCreatorRangeChars, normalizeSyncCreatorGranularity } from "./timingGranularity.mjs";
import { createSyncDataRenderer } from "../../lyrics/createSyncDataRenderer.mjs";
import { buildSyncDataVocalLine } from "../../lyrics/syncRenderVocalLine.mjs";
import { buildSyncCreatorTimedReadingUnits, getSyncCreatorPreviewLinePronunciation } from "./syncCreatorPreviewReadings.mjs";

function toPreviewMs(value) {
	if (value === null || value === undefined) return null;
	if (typeof value === 'string' && value.trim() === '') return null;
	const numeric = Number(value);
	return Number.isFinite(numeric) && numeric >= 0 ? Math.round(numeric * 1000) : null;
}

function getNextFiniteTimes(times) {
	const result = new Array(times.length);
	let nextTime;
	for (let index = times.length - 1; index >= 0; index--) {
		result[index] = nextTime;
		if (Number.isFinite(times[index])) nextTime = times[index];
	}
	return result;
}

function getFollowingPreviewLineStarts(timing) {
	const result = new Array(timing.length).fill(null);
	const laterStarts = [];
	// The editor permits unordered timings. Keep the first later row that
	// begins strictly after this one, rather than sorting the source lyrics.
	for (let index = timing.length - 1; index >= 0; index--) {
		const first = timing[index]?.firstMs;
		if (!Number.isFinite(first)) continue;
		while (laterStarts.length > 0 && laterStarts[laterStarts.length - 1] <= first) {
			laterStarts.pop();
		}
		if (laterStarts.length > 0) result[index] = laterStarts[laterStarts.length - 1];
		laterStarts.push(first);
	}
	return result;
}

const { applySyncDataToLyrics } = createSyncDataRenderer();
const isFullyTimed = (chars, length) => (
	Array.isArray(chars) && chars.length === length && chars.every(time => toPreviewMs(time) !== null)
);
const isOrdered = (chars) => chars.every((time, index) => index === 0 || Number(time) >= Number(chars[index - 1]));

// The held end of a last character that is already timed, as the converter reads it.
const getHeldEndMs = (target, charTimesMs) => {
	const heldEndMs = toPreviewMs(target?.lastCharEnd);
	const lastCharMs = charTimesMs[charTimesMs.length - 1];
	return heldEndMs !== null && Number.isFinite(lastCharMs) && heldEndMs > lastCharMs ? heldEndMs : null;
};

// Fully recorded lines come from the converter the lyrics page uses, so held
// ends, word and line timing and overlaps end exactly as they will outside.
// Drafts it never receives keep the rules below but still count as the next line:
// unfinished lines, and rejoined ones whose times run backwards until saving splits them.
function renderFinishedLines(lyricsLines, linesByStart) {
	const finished = new Map();
	const lines = [...linesByStart.values()]
		.filter(line => Array.isArray(line.chars) && line.chars.some(time => toPreviewMs(time) !== null))
		.map(line => ({ ...line, end: Number.isInteger(line.end) ? line.end : line.start + line.chars.length - 1 }))
		.sort((left, right) => left.start - right.start);
	if (lines.length === 0) return finished;
	try {
		const rendered = applySyncDataToLyrics(lyricsLines.map(text => ({ text: String(text || '') })), { syncData: { lines } });
		lines.forEach((line, index) => {
			const parts = Array.isArray(line.parallel?.parts) ? line.parallel.parts : [];
			if (rendered?.[index] && isFullyTimed(line.chars, line.end - line.start + 1)
				&& parts.every(part => isFullyTimed(part?.chars, countSyncCreatorRangeChars(part?.ranges)) && isOrdered(part.chars))
				&& (parts.length > 1 || isOrdered(line.chars))) {
				finished.set(line.start, rendered[index]);
			}
		});
	} catch (error) {
		finished.clear();
	}
	return finished;
}

// Per-character times of rendered syllables, split evenly like the karaoke glyphs.
const getSyllableCharTimes = (syllables) => syllables.flatMap(({ text, startTime, endTime }) => {
	const chars = Array.from(text || '');
	const step = (endTime - startTime) / Math.max(1, chars.length);
	return chars.map((_, index) => ({ start: startTime + step * index, end: startTime + step * (index + 1) }));
});

export function buildSyncCreatorPreviewLines({
	lyricsLines,
	lineCharOffsets,
	syncBody,
	getMergedLineIndexesForStart,
	normalizeSpeaker,
	normalizeKind,
	normalizeStyleRanges,
	defaultSpeaker,
	defaultKind,
	characterPronunciations = null,
}) {
	if (!Array.isArray(lyricsLines) || lyricsLines.length === 0) return [];
	const linesByStart = new Map();
	try {
		for (const line of Array.isArray(syncBody?.lines) ? syncBody.lines : []) {
			const start = Number(line?.start);
			if (Number.isInteger(start)) linesByStart.set(start, line);
		}
	} catch (error) {
		return [];
	}
	const timing = lyricsLines.map((_, index) => {
		const absoluteStart = lineCharOffsets[index];
		const line = Number.isInteger(absoluteStart) ? linesByStart.get(absoluteStart) : null;
		const charTimesMs = Array.isArray(line?.chars) ? line.chars.map(toPreviewMs) : [];
		let firstMs = Infinity;
		let lastStartMs = -Infinity;
		for (const time of charTimesMs) {
			if (!Number.isFinite(time)) continue;
			firstMs = Math.min(firstMs, time);
			lastStartMs = Math.max(lastStartMs, time);
		}
		return { line, charTimesMs, firstMs, lastStartMs };
	});
	const followingStarts = getFollowingPreviewLineStarts(timing);
	const finishedLines = renderFinishedLines(lyricsLines, linesByStart);
	const mergedContinuations = new Set();
	const applyInlineStyleToSyllable = (syllable, absoluteIndex, normalizedRanges) => {
		if (!Array.isArray(normalizedRanges) || normalizedRanges.length === 0) return syllable;
		const covering = normalizedRanges.find(range => range.start <= absoluteIndex && range.end >= absoluteIndex);
		if (!covering) return syllable;
		const next = { ...syllable, inlineStyle: true };
		if (covering.kind) next.styleKind = covering.kind;
		if (covering.speaker) next.styleSpeaker = covering.speaker;
		if (covering['speaker-color']) next.styleSpeakerColor = covering['speaker-color'];
		if (covering['speaker-fallback']) next.styleSpeakerFallback = covering['speaker-fallback'];
		return next;
	};
	return lyricsLines.map((lineText, index) => {
		const absoluteStart = lineCharOffsets[index];
		let text = String(lineText || '');
		let lineMergedIndexes = [index];
		// Merged lines ("merge with next") are one sync unit outside too:
		// preview the full merged text so every vocal row shows.
		try {
			const mergedIndexes = typeof getMergedLineIndexesForStart === 'function'
				? getMergedLineIndexesForStart(index, linesByStart)
				: [index];
			if (Array.isArray(mergedIndexes) && mergedIndexes.length > 1) {
				text = mergedIndexes.map(mergedIndex => String(lyricsLines[mergedIndex] || '')).join('');
				lineMergedIndexes = mergedIndexes;
				mergedIndexes.forEach(mergedIndex => { if (mergedIndex !== index) mergedContinuations.add(mergedIndex); });
			}
		} catch (error) {
			text = String(lineText || '');
		}
		let lineReadings = null;
		try {
			lineReadings = characterPronunciations
				? getSyncCreatorPreviewLinePronunciation(characterPronunciations, lyricsLines, lineMergedIndexes)
				: null;
		} catch (error) {
			lineReadings = null;
		}
		const { line: syncLine, charTimesMs, firstMs, lastStartMs } = timing[index];
		const speaker = normalizeSpeaker(syncLine?.speaker) || defaultSpeaker;
		const kind = normalizeKind(syncLine?.kind) || defaultKind;
		const untimedLine = () => ({
			text, startTime: Infinity, endTime: Infinity, speaker, kind, syllables: [],
			// Sung as part of the line it is merged into, so it is not a line of its own.
			...(mergedContinuations.has(index) ? { isMergedContinuation: true } : null),
		});
		if (!Number.isFinite(firstMs)) return untimedLine();
		const chars = Array.from(text);
		const finishedLine = finishedLines.get(absoluteStart);
		const nextStartMs = followingStarts[index];
		const tentativeEndMs = Number.isFinite(nextStartMs) && nextStartMs > lastStartMs
			? nextStartMs
			: lastStartMs + 2000;
		// Same natural line ending as the outside converter: the last glyph
		// holds for a bounded duration instead of stretching into the next
		// line, so real gaps stay visible to the interlude system.
		const avgCharDurationMs = Math.max(200, Math.max(0, tentativeEndMs - firstMs) / Math.max(1, charTimesMs.length));
		const lastCharMaxDurationMs = Math.max(500, Math.min(1500, avgCharDurationMs * 2.5));
		const stretchesFullLine = normalizeSyncCreatorGranularity(syncLine?.granularity) === 'line';
		const lineEndMs = getHeldEndMs(syncLine, charTimesMs) ?? (stretchesFullLine
			? tentativeEndMs
			: Math.min(tentativeEndMs, lastStartMs + Math.round(lastCharMaxDurationMs)));
		const normalizedRanges = normalizeStyleRanges(
			syncLine?.styleRanges,
			Number.isInteger(absoluteStart) ? absoluteStart : 0,
			(Number.isInteger(absoluteStart) ? absoluteStart : 0) + Math.max(0, chars.length - 1)
		);
		const buildCharSyllables = (targetChars, targetTimesMs, targetAbsoluteStart) => {
			const nextTimesMs = getNextFiniteTimes(targetTimesMs);
			const syllables = [];
			for (let charIndex = 0; charIndex < targetChars.length; charIndex++) {
				const charStart = targetTimesMs[charIndex];
				if (!Number.isFinite(charStart)) continue;
				const nextStart = nextTimesMs[charIndex];
				const charEnd = Number.isFinite(nextStart) && nextStart >= charStart
					? nextStart
					: Math.max(charStart, lineEndMs);
				syllables.push(applyInlineStyleToSyllable({
					text: targetChars[charIndex],
					startTime: charStart,
					endTime: charEnd
				}, targetAbsoluteStart + charIndex, normalizedRanges));
			}
			return syllables;
		};
		const parallelParts = Array.isArray(syncLine?.parallel?.parts) ? syncLine.parallel.parts : [];
		if (parallelParts.length > 1 && (!finishedLine || finishedLine.vocals)) {
			const builtParts = [];
			for (const part of parallelParts) {
				if (!part || !Array.isArray(part.ranges) || !Array.isArray(part.chars)) continue;
				const expectedLength = countSyncCreatorRangeChars(part.ranges);
				if (expectedLength <= 0 || part.chars.length !== expectedLength) continue;
				const partTimesMs = part.chars.map(toPreviewMs);
				const nextPartTimesMs = getNextFiniteTimes(partTimesMs);
				const partHeldEndMs = getHeldEndMs(part, partTimesMs);
				const partStretchesFullLine = normalizeSyncCreatorGranularity(part.granularity || syncLine?.granularity) === 'line';
				const partSyllables = [];
				const partReading = { chars: [], startsMs: [], endsMs: [], textIndexes: [], pronMap: new Map() };
				let partCharPointer = 0;
				let partText = '';
				let validPart = true;
				part.ranges.forEach((range, rangeIndex) => {
					if (!validPart) return;
					if (rangeIndex > 0) {
						const joinMode = Array.isArray(part.join) ? Number(part.join[rangeIndex - 1]) : 1;
						if (joinMode === 1 || joinMode === 2) {
							const gapStart = partSyllables.length > 0
								? partSyllables[partSyllables.length - 1].endTime
								: firstMs;
							const gapEnd = Number.isFinite(partTimesMs[partCharPointer])
								? Math.max(gapStart, partTimesMs[partCharPointer])
								: gapStart;
							partSyllables.push({ text: ' ', startTime: gapStart, endTime: gapEnd });
							partText += ' ';
						}
					}
					const rangeStart = Number(range?.start);
					const rangeEnd = Number(range?.end);
					if (!Number.isInteger(rangeStart) || !Number.isInteger(rangeEnd) || rangeEnd < rangeStart) {
						validPart = false;
						return;
					}
					for (let absoluteIndex = rangeStart; absoluteIndex <= rangeEnd; absoluteIndex++) {
						const localIndex = absoluteIndex - absoluteStart;
						const char = chars[localIndex] || '';
						const charStart = partTimesMs[partCharPointer];
						if (!Number.isFinite(charStart)) {
							validPart = false;
							return;
						}
						const nextStart = nextPartTimesMs[partCharPointer];
						const naturalPartEnd = partHeldEndMs ?? (partStretchesFullLine
							? lineEndMs
							: Math.min(lineEndMs, charStart + Math.round(lastCharMaxDurationMs)));
						const charEnd = Number.isFinite(nextStart) && nextStart >= charStart
							? nextStart
							: Math.max(charStart, naturalPartEnd);
						partReading.textIndexes.push(Array.from(partText).length);
						partText += char;
						const partPron = lineReadings?.pronByLocal.get(localIndex);
						if (partPron) partReading.pronMap.set(partReading.chars.length, partPron);
						partReading.chars.push(char);
						partReading.startsMs.push(charStart);
						partReading.endsMs.push(charEnd);
						partSyllables.push(applyInlineStyleToSyllable({
							text: char,
							startTime: charStart,
							endTime: charEnd
						}, absoluteIndex, normalizedRanges));
						partCharPointer++;
					}
				});
				if (!validPart || partSyllables.length === 0) continue;
				const finishedPart = finishedLine && [finishedLine.vocals.lead, ...finishedLine.vocals.background]
					.find(entry => entry.id === part.id && entry.text === partText);
				if (finishedPart) {
					const finishedTimes = getSyllableCharTimes(finishedPart.syllables);
					partReading.startsMs = partReading.textIndexes.map(textIndex => finishedTimes[textIndex].start);
					partReading.endsMs = partReading.textIndexes.map(textIndex => finishedTimes[textIndex].end);
				}
				builtParts.push({
					id: part.id || '',
					role: part.role || '',
					speaker: normalizeSpeaker(part.speaker) || speaker,
					'speaker-color': part['speaker-color'] || '',
					'speaker-fallback': part['speaker-fallback'] || '',
					kind: normalizeKind(part.kind) || kind,
					text: partText,
					syllables: partSyllables,
					startTime: Math.min(...partSyllables.map(syllable => syllable.startTime)),
					endTime: Math.max(...partSyllables.map(syllable => syllable.endTime)),
					...(lineReadings
						? buildSyncCreatorTimedReadingUnits(partReading.chars, partReading.startsMs, partReading.endsMs, partReading.pronMap, [])
						: null),
				});
			}
			if (builtParts.length > 0) {
				// The preview line is timed by the editor; the vocal fields
				// follow the renderer's rules.
				const finishedParts = finishedLine && [finishedLine.vocals.lead, ...finishedLine.vocals.background].map(entry => ({
					...entry,
					speaker: normalizeSpeaker(entry.speaker) || speaker,
					kind: normalizeKind(entry.kind) || kind,
				}));
				const vocalLine = buildSyncDataVocalLine({
					text,
					startTime: finishedLine ? finishedLine.startTime : firstMs,
					endTime: finishedLine ? finishedLine.endTime : lineEndMs,
					speaker: syncLine.speaker, 'speaker-color': syncLine['speaker-color'],
					'speaker-fallback': syncLine['speaker-fallback'], kind: syncLine.kind,
				}, finishedParts || builtParts, { speaker, kind });
				// toVocalEntry drops extra fields; carry each part's timed reading row onto its vocal entry.
				const withPartReading = (entry) => {
					const built = builtParts.find(part => (finishedLine
						? part.id === entry?.id && part.text === entry.text
						: part.syllables === entry?.syllables));
					return built?.phoneticUnits ? { ...entry, phonetic: built.phonetic, phoneticUnits: built.phoneticUnits } : entry;
				};
				if (lineReadings && vocalLine.vocals) {
					vocalLine.vocals = {
						lead: withPartReading(vocalLine.vocals.lead),
						background: vocalLine.vocals.background.map(withPartReading),
					};
				}
				return vocalLine;
			}
			return untimedLine();
		}
		const syllables = finishedLine?.syllables || buildCharSyllables(chars, charTimesMs, absoluteStart);
		if (syllables.length === 0) return untimedLine();
		const nextCharTimesMs = getNextFiniteTimes(charTimesMs);
		const finishedTimes = finishedLine?.syllables ? getSyllableCharTimes(syllables) : [];
		const readingTimes = finishedTimes.length === chars.length ? finishedTimes : null;
		return {
			text: finishedLine?.syllables ? finishedLine.text : text,
			startTime: finishedLine ? finishedLine.startTime : firstMs,
			endTime: finishedLine ? finishedLine.endTime : lineEndMs,
			speaker,
			'speaker-color': syncLine['speaker-color'] || '',
			'speaker-fallback': syncLine['speaker-fallback'] || '',
			kind,
			syllables,
			...(finishedLine?.vocals ? { vocals: finishedLine.vocals } : null),
			...(lineReadings
				? buildSyncCreatorTimedReadingUnits(
					chars,
					readingTimes ? readingTimes.map(time => time.start) : charTimesMs,
					readingTimes ? readingTimes.map(time => time.end) : charTimesMs.map((start, charIndex) => (!Number.isFinite(start)
						? null
						: Number.isFinite(nextCharTimesMs[charIndex]) && nextCharTimesMs[charIndex] >= start
							? nextCharTimesMs[charIndex]
							: Math.max(start, lineEndMs))),
					lineReadings.pronByLocal,
					lineReadings.units
				)
				: null),
		};
	});
}
