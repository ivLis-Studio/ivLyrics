import {
	buildSyncCreatorVisualPronunciationUnits, indexPronunciationUnits, normalizeSyncCreatorPronunciationUnits,
} from './syncCreatorPronunciationReadings.mjs';

const SYNC_CREATOR_PREVIEW_FULLWIDTH_CHAR_REGEX = /[\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFF60\uFFDD-\uFFEF]/u;

// Width a 24px bold primary reading needs: Hangul, kana and kanji fill the em, Latin letters about half.
const estimateSyncCreatorPrimaryReadingWidth = (reading) => {
	let width = 0;
	for (const char of String(reading || '')) width += SYNC_CREATOR_PREVIEW_FULLWIDTH_CHAR_REGEX.test(char) ? 24 : 13.5;
	return width > 0 ? Math.ceil(width + 8) : 0;
};

const buildSyncCreatorPreviewCharReadings = (chars, pronMap, units, glyphPx = 32) => {
	// index -> { text, dx }, aligned with chars: a word unit's reading sits
	// mid-group (covered members stay blank, like the editor's grouped
	// cells). dx shifts even-width units right by half a glyph so the
	// reading centers over the whole group exactly like the editor.
	// AI results may carry only word units without a per-char map.
	if (!Array.isArray(chars) || chars.length === 0) return null;
	const unit = Math.max(12, Number(glyphPx) || 32);
	const widthOf = (char) => (SYNC_CREATOR_PREVIEW_FULLWIDTH_CHAR_REGEX.test(char ?? '') ? unit : Math.max(8, Math.round(unit * 0.55)));
	const hasMap = pronMap instanceof Map && pronMap.size > 0;
	const unitList = Array.isArray(units) ? units : [];
	const unitByStart = new Map();
	const covered = new Set();
	unitList.forEach((item) => {
		if (!item || !Number.isInteger(item.start) || !Number.isInteger(item.end) || !item.pronunciation) return;
		if (!unitByStart.has(item.start)) unitByStart.set(item.start, item);
		for (let index = item.start + 1; index <= item.end; index++) covered.add(index);
	});
	if (!hasMap && unitByStart.size === 0) return null;
	const map = new Map();
	for (let index = 0; index < chars.length; index++) {
		const char = chars[index] ?? '';
		if (/\s/u.test(char)) continue;
		const item = unitByStart.get(index);
		if (item) {
			const mid = (item.start + item.end) >> 1;
			const text = String(item.pronunciation).trim();
			if (mid >= 0 && mid < chars.length && text) {
				const evenWidth = ((item.end - item.start) % 2) === 1;
				map.set(mid, { text, dx: evenWidth ? Math.round(widthOf(chars[mid]) / 2) : 0 });
			}
			continue;
		}
		if (covered.has(index)) continue;
		const reading = hasMap ? pronMap.get(index) : null;
		if (reading) map.set(index, { text: String(reading).trim(), dx: 0 });
	}
	return map.size > 0 ? map : null;
};

const getSyncCreatorPreviewLinePronunciation = (characterPronunciations, lyricsLines, mergedIndexes) => {
	const resultLines = characterPronunciations?.lines;
	if (!Array.isArray(resultLines) || !Array.isArray(mergedIndexes) || mergedIndexes.length === 0) return null;
	const pronByLocal = new Map();
	let offset = 0;
	let firstLineData = null;
	let firstLineChars = [];
	mergedIndexes.forEach((lyricsIndex, position) => {
		const lineChars = Array.from(String(lyricsLines?.[lyricsIndex] || ''));
		const lineData = resultLines.find(line => Number(line?.index) === lyricsIndex) || resultLines[lyricsIndex] || null;
		if (position === 0) {
			firstLineData = lineData;
			firstLineChars = lineChars;
		}
		(Array.isArray(lineData?.chars) ? lineData.chars : []).forEach((item, fallbackIndex) => {
			const sourceIndex = Number.isInteger(Number(item?.i)) ? Number(item.i) : fallbackIndex;
			const pronunciation = typeof item?.pronunciation === 'string' ? item.pronunciation.trim() : '';
			if (pronunciation && sourceIndex >= 0 && sourceIndex < lineChars.length) pronByLocal.set(offset + sourceIndex, pronunciation);
		});
		offset += lineChars.length;
	});
	const units = mergedIndexes.length === 1 ? normalizeSyncCreatorPronunciationUnits(firstLineData, firstLineChars) : [];
	return pronByLocal.size > 0 || units.length > 0 ? { pronByLocal, units } : null;
};

const buildSyncCreatorTimedReadingUnits = (chars, startsMs, endsMs, pronMap, units) => {
	if (!Array.isArray(chars) || chars.length === 0) return null;
	const hasMap = pronMap instanceof Map && pronMap.size > 0;
	const groups = (Array.isArray(units) && units.length > 0 ? units : hasMap ? buildSyncCreatorVisualPronunciationUnits(chars, pronMap) : [])
		.filter(item => item && Number.isInteger(item.start) && Number.isInteger(item.end) && item.start >= 0
			&& item.end >= item.start && item.end < chars.length && String(item.pronunciation || '').trim());
	if (!hasMap && groups.length === 0) return null;
	const { unitByStart, covered } = indexPronunciationUnits(groups);
	const timeAt = (list, index) => (Array.isArray(list) && Number.isFinite(list[index]) ? list[index] : null);
	const phoneticUnits = [];
	let hasReading = false;
	for (let index = 0; index < chars.length; index++) {
		const char = chars[index] ?? '';
		if (/\s/u.test(char) || covered.has(index)) continue;
		const group = unitByStart.get(index);
		const end = group ? group.end : index;
		const reading = String((group ? group.pronunciation : hasMap ? pronMap.get(index) : '') || '').trim();
		let startTime = Infinity;
		let endTime = -Infinity;
		for (let cursor = index; cursor <= end; cursor++) {
			const start = timeAt(startsMs, cursor);
			const finish = timeAt(endsMs, cursor);
			if (start !== null) startTime = Math.min(startTime, start);
			if (finish !== null) endTime = Math.max(endTime, finish);
		}
		// Untimed (draft) units stay at Infinity so the fill row keeps them pending.
		if (!Number.isFinite(startTime)) endTime = Infinity;
		else endTime = Number.isFinite(endTime) ? Math.max(startTime, endTime) : startTime;
		if (reading) hasReading = true;
		if (phoneticUnits.length > 0) phoneticUnits[phoneticUnits.length - 1].text += ' ';
		phoneticUnits.push({ text: reading || chars.slice(index, end + 1).join(''), startTime, endTime });
	}
	if (!hasReading) return null;
	return { phonetic: phoneticUnits.map(unit => unit.text).join(''), phoneticUnits };
};

// WeakMap result cache: the preview rebuilds readings every render, but the
// inputs are stable component memos, so cache hits keep the karaoke glyph
// cache (keyed partly on readings identity) effective instead of resetting.
const previewCharReadingsCache = new WeakMap();
const getCachedPreviewCharReadings = (chars, pronMap, units, glyphPx) => {
	const hit = pronMap instanceof Map ? previewCharReadingsCache.get(pronMap) : null;
	if (hit && hit.chars === chars && hit.units === units && hit.glyphPx === glyphPx) return hit.result;
	const result = buildSyncCreatorPreviewCharReadings(chars, pronMap, units, glyphPx);
	if (pronMap instanceof Map) previewCharReadingsCache.set(pronMap, { chars, units, glyphPx, result });
	return result;
};
const getSyncCreatorPreviewFuriganaMap = (cache, text, buildMap, revision, ready) => {
	if (cache.buildMap !== buildMap || cache.revision !== revision || cache.ready !== ready) {
		cache.maps.clear();
		cache.buildMap = buildMap;
		cache.revision = revision;
		cache.ready = ready;
	}
	if (!cache.maps.has(text)) {
		const map = buildMap(text);
		cache.maps.set(text, map?.size > 0 ? map : null);
		if (cache.maps.size > 40) cache.maps.delete(cache.maps.keys().next().value);
	}
	return cache.maps.get(text);
};
export {
	buildSyncCreatorPreviewCharReadings,
	buildSyncCreatorTimedReadingUnits,
	estimateSyncCreatorPrimaryReadingWidth,
	getCachedPreviewCharReadings,
	getSyncCreatorPreviewFuriganaMap,
	getSyncCreatorPreviewLinePronunciation,
};
