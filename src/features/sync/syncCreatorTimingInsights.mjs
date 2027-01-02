import { RESIZE_HANDLE_HEIGHT, renderSyncCreatorResizeHandle } from '#ivlyrics/features/sync/syncCreatorPanelResize.mjs';
import {
	decodeSyncCreatorCompactTiming, isFiniteSyncCreatorTime, normalizeSyncCreatorGranularity, normalizeSyncCreatorTimeSequence,
	roundSyncCreatorTime,
} from './timingGranularity.mjs';
import { SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC, isSyncCreatorHeldEnd, repairSyncCreatorLineCharsFromParallel } from './timingValidation.mjs';
import { countSyncDataRangeChars } from '../../lyrics/syncRenderVocalRanges.mjs';
import { readSyncCreatorPosition } from './syncCreatorSeek.mjs';
import { isSyncCreatorEscape } from './syncCreatorDialogs.mjs';
import { shiftSyncCreatorSelectedTiming } from './syncCreatorOffsetTiming.mjs';
import { areSyncCreatorParallelRangesEqual, findSyncCreatorTailPart, hasOrderedSyncCreatorTimes } from './parallelTiming.mjs';
import { getSyncCreatorPreviewLinePronunciation } from './syncCreatorPreviewReadings.mjs';
import { isKeyboardShortcutComposition } from '../../core/keyboardShortcut.mjs';
import { TOSS_BLUE, TOSS_BLUE_BORDER, TOSS_BLUE_PICKED, TOSS_BLUE_SOFT, TOSS_BORDER, TOSS_RED } from './syncCreatorStyles.mjs';
import { findSegmentIndex } from '../player/cdAudioAnalysis.mjs';
import { createCdAnalysisLoader } from '../player/createCdAnalysisLoader.mjs';

const SYNC_INSIGHT_SAME_STAMP_SEC = 0.002;
// Stamps closer than SAME_STAMP read as one syllable, so an edit must leave more than that between two.
const SYNC_INSIGHT_MIN_GAP_SEC = SYNC_INSIGHT_SAME_STAMP_SEC + 0.001;
const SYNC_INSIGHT_SHORT_SEC = 0.04;
const SYNC_INSIGHT_LONG_SEC = 2.5;
// Characters that are a syllable of their own. Other scripts spell a syllable with several letters, and most letters
// are sung in less than 40 ms, so their words are judged as a whole.
const SYNC_INSIGHT_SYLLABLE_CHAR = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const SYNC_INSIGHT_OVERLAP_SEC = 0.05;
const SYNC_INSIGHT_OPEN_END_SEC = 4;
const SYNC_INSIGHT_WINDOW_PAD_SEC = 0.5;
// In a longer window the syllables of the other lines are only a few pixels wide.
const SYNC_INSIGHT_SYLLABLE_WINDOW_SEC = 30;
const SYNC_INSIGHT_PLAYHEAD_CHECK_MS = 100;
const SYNC_INSIGHT_PLAYHEAD_DRIFT_MS = 5;
const SYNC_INSIGHT_LANE_DB_FLOOR = -40;
const SYNC_INSIGHT_MAX_ISSUES = 200;
const SYNC_LOOP_PREROLL_MS = 1000;
const SYNC_LOOP_TAIL_MS = 400;
const SYNC_LOOP_MIN_MS = 300;
const SYNC_LOOP_POLL_MS = 30;
const SYNC_LOOP_SEEK_COOLDOWN_MS = 250;
// The editor keeps its song by rewinding it during the last 250 ms, so a loop up to the end must restart before that.
const SYNC_LOOP_TRACK_END_MARGIN_MS = 350;
// A drag on the timeline reports every pointer event, and each seek is a command to Spotify.
const SYNC_SCRUB_INTERVAL_MS = 120;
// A press that also picks or plays a syllable must move this far before it counts as a drag.
const SYNC_INSIGHT_DRAG_SLOP_PX = 4;
const SYNC_INSIGHT_WARN = '#f5a524';
const SYNC_INSIGHT_SEVERITY_RANK = { error: 0, warn: 1, info: 2 };
const syncInsightText = (i18n, key, fallback, values) => {
	let text = null;
	try {
		text = i18n?.t?.(key);
	} catch {}
	let result = typeof text === 'string' && text && text !== key ? text : fallback;
	if (values) for (const [name, value] of Object.entries(values)) result = result.split(`{${name}}`).join(String(value));
	return result;
};
const formatSyncInsightMs = (sec) => `${Math.round(sec * 1000)}ms`;
const formatSyncInsightSec = (sec) => `${sec.toFixed(2)}s`;
const formatSyncLoopTime = (ms) => {
	// Rounded first, so 59.96 s reads 1:00.0 and not 0:60.0.
	const total = Math.round(Math.max(0, ms) / 100) / 10;
	const minutes = Math.floor(total / 60);
	return `${minutes}:${(total - minutes * 60).toFixed(1).padStart(4, '0')}`;
};
// Signed step for a focused slider handle; null leaves the key to the editor's own shortcuts.
const getSyncInsightSliderDelta = (event, { step, fine, page }) => {
	if (event.ctrlKey || event.altKey || event.metaKey) return null;
	switch (event.key) {
		case 'ArrowRight':
		case 'ArrowUp':
			return event.shiftKey ? fine : step;
		case 'ArrowLeft':
		case 'ArrowDown':
			return event.shiftKey ? -fine : -step;
		case 'PageUp':
			return page;
		case 'PageDown':
			return -page;
		default:
			return null;
	}
};
const decodeSyncInsightTimes = (target, length) => {
	if (!(length > 0)) return null;
	const decoded = decodeSyncCreatorCompactTiming(target, length);
	const chars = decoded?.chars;
	return Array.isArray(chars) && chars.length === length && chars.every(isFiniteSyncCreatorTime) ? { times: chars, granularity: decoded.granularity } : null;
};
const getSyncInsightRangeIndexes = (ranges) => {
	const indexes = [];
	for (const range of Array.isArray(ranges) ? ranges : []) {
		const start = Number(range?.start);
		const end = Number(range?.end);
		if (!Number.isInteger(start) || !Number.isInteger(end) || end < start) continue;
		for (let index = start; index <= end; index++) indexes.push(index);
	}
	return indexes;
};
const getSyncInsightTargets = (line) => {
	const start = Number(line?.start);
	const end = Number(line?.end);
	if (!Number.isInteger(start) || !Number.isInteger(end) || end < start) return [];
	const parts = Array.isArray(line?.parallel?.parts) ? line.parallel.parts : [];
	const readEnd = (target) => isFiniteSyncCreatorTime(target?.lastCharEnd) ? target.lastCharEnd : null;
	if (parts.length > 1) {
		return parts.map((part, index) => {
			const indexes = getSyncInsightRangeIndexes(part?.ranges);
			const decoded = decodeSyncInsightTimes(part, indexes.length);
			return {
				id: String(part?.id || index + 1),
				indexes,
				times: decoded?.times || null,
				granularity: decoded?.granularity || normalizeSyncCreatorGranularity(part?.granularity),
				lastCharEnd: readEnd(part)
			};
		});
	}
	const length = end - start + 1;
	let decoded = decodeSyncInsightTimes(line, length);
	if (!decoded && parts.length) {
		const repaired = repairSyncCreatorLineCharsFromParallel(line);
		decoded = repaired !== line ? decodeSyncInsightTimes(repaired, length) : null;
	}
	return [{
		id: '',
		indexes: Array.from({ length }, (_, index) => start + index),
		times: decoded?.times || null,
		granularity: decoded?.granularity || normalizeSyncCreatorGranularity(line?.granularity),
		lastCharEnd: readEnd(line) ?? (parts.length === 1 ? readEnd(parts[0]) : null)
	}];
};
const getSyncInsightLineSpan = (targets) => {
	let start = Infinity;
	let lastTime = -Infinity;
	let end = -Infinity;
	let explicitEnd = false;
	for (const target of targets) {
		if (!target.times?.length) continue;
		const first = target.times[0];
		const last = target.times[target.times.length - 1];
		start = Math.min(start, first);
		lastTime = Math.max(lastTime, last);
		if (target.lastCharEnd !== null && target.lastCharEnd > last) {
			end = Math.max(end, target.lastCharEnd);
			explicitEnd = true;
		}
	}
	if (!Number.isFinite(start)) return null;
	return { start, lastTime, end: Math.max(end, lastTime), explicitEnd };
};
const buildSyncInsightBlocks = (times, chars, endTime) => {
	const blocks = [];
	const isSpace = (index) => !String(chars?.[index] ?? '').trim();
	// Whitespace joins whichever neighbour its stamp is closer to.
	let pendingStart = -1;
	let pendingText = '';
	for (let index = 0; index < times.length; index++) {
		const time = times[index];
		const char = String(chars?.[index] ?? '');
		if (isSpace(index)) {
			if (pendingStart < 0) pendingStart = index;
			pendingText += char;
			continue;
		}
		const last = blocks[blocks.length - 1];
		// One mark can cover several words: a synced line stores the same stamp for all of its characters.
		if (last && (pendingStart < 0 ? time - last.lastTime <= SYNC_INSIGHT_SAME_STAMP_SEC : time === last.lastTime)) {
			last.text += pendingText + char;
			last.lastTime = time;
			last.lastIndex = index;
			pendingStart = -1;
			pendingText = '';
			continue;
		}
		let firstIndex = index;
		let text = char;
		if (pendingStart >= 0) {
			const wsTime = times[pendingStart];
			if (last && wsTime - last.lastTime < time - wsTime) {
				last.text += pendingText;
				last.lastIndex = index - 1;
			} else {
				firstIndex = pendingStart;
				text = pendingText + char;
			}
		}
		blocks.push({ time, lastTime: time, text, charIndex: index, firstIndex, lastIndex: index });
		pendingStart = -1;
		pendingText = '';
	}
	const tail = blocks[blocks.length - 1];
	if (tail && pendingStart >= 0) {
		tail.text += pendingText;
		tail.lastIndex = times.length - 1;
	}
	for (const block of blocks) {
		block.firstStamp = times[block.firstIndex];
		block.lastStamp = times[block.lastIndex];
	}
	blocks.forEach((block, index) => {
		const previous = blocks[index - 1];
		const next = blocks[index + 1];
		block.end = next ? next.time : isFiniteSyncCreatorTime(endTime) && endTime > block.time ? endTime : null;
		block.duration = block.end === null ? null : block.end - block.time;
		block.text = block.text.trim() || block.text;
		const continuesWord = previous && !isSpace(previous.lastIndex) && !isSpace(block.firstIndex)
			&& !SYNC_INSIGHT_SYLLABLE_CHAR.test(previous.text + block.text);
		block.word = continuesWord ? previous.word : { text: '', time: block.time };
		block.word.text += block.text;
		block.word.duration = block.end === null ? null : block.end - block.word.time;
	});
	blocks.forEach((block, index) => {
		const isShort = block.word.duration !== null && block.word.duration < SYNC_INSIGHT_SHORT_SEC;
		const isLong = index < blocks.length - 1 && block.duration > SYNC_INSIGHT_LONG_SEC;
		block.flag = block.duration === null ? 'open' : isShort ? 'short' : isLong ? 'long' : null;
	});
	return blocks;
};
const buildSyncInsightModel = (syncData, lyricDocument, displayedSyncData = syncData) => {
	const lineIndexByStart = lyricDocument?.lineIndexByStart;
	const fullChars = (lyricDocument?.lineChars || []).flat();
	const entries = [];
	const lines = Array.isArray(syncData?.lines) ? syncData.lines : [];
	for (const [index, line] of lines.entries()) {
		const lineIndex = lineIndexByStart?.get?.(line?.start);
		if (lineIndex === undefined) continue;
		// Joining changes only the strip. A later vocal may start first or hold the longest.
		const recorded = getSyncInsightTargets(line);
		const displayed = displayedSyncData.lines[index];
		const targets = displayed === line ? recorded : getSyncInsightTargets(displayed);
		entries.push({ lineIndex, targets, span: getSyncInsightLineSpan(recorded) });
	}
	entries.sort((left, right) => left.lineIndex - right.lineIndex);
	const timed = entries.filter((entry) => entry.span);
	timed.forEach((entry, index) => {
		entry.prev = timed[index - 1] || null;
		entry.next = timed[index + 1] || null;
	});
	return { timed, byLine: new Map(entries.map((entry) => [entry.lineIndex, entry])), fullChars };
};
const resolveSyncInsightOwnerLine = (lineIndex, findMergedOwnerLineIndex) => {
	const owner = findMergedOwnerLineIndex?.(lineIndex);
	return Number.isInteger(owner) && owner >= 0 && owner < lineIndex ? owner : lineIndex;
};
const collectSyncHealthIssues = (model, lyricDocument, findMergedOwnerLineIndex, i18n) => {
	const issues = [];
	const T = (key, fallback, values) => syncInsightText(i18n, `syncCreator.health.${key}`, fallback, values);
	const push = (lineIndex, severity, message) => issues.push({ lineIndex, severity, message });
	const lineChars = lyricDocument?.lineChars || [];
	let run = null;
	const flushRun = () => {
		if (!run) return;
		push(run.from, 'info', run.from === run.to ? T('notSynced', 'Not synced') : T('notSyncedRange', 'Lines {from}–{to} not synced', { from: run.from + 1, to: run.to + 1 }));
		run = null;
	};
	for (let index = 0; index < lineChars.length; index++) {
		const owner = resolveSyncInsightOwnerLine(index, findMergedOwnerLineIndex);
		const timed = Boolean(model.byLine.get(owner)?.span);
		const blank = !(lineChars[index] || []).some((char) => String(char).trim());
		if (timed || blank) {
			flushRun();
			continue;
		}
		if (run && run.to === index - 1) run.to = index;
		else {
			flushRun();
			run = { from: index, to: index };
		}
	}
	flushRun();
	for (const entry of model.timed) {
		const { lineIndex, span, prev, next } = entry;
		if (prev) {
			if (span.start < prev.span.start - 0.001) {
				push(lineIndex, 'error', T('outOfOrder', 'Starts {ms} before line {line} starts', { ms: formatSyncInsightMs(prev.span.start - span.start), line: prev.lineIndex + 1 }));
			} else if (span.start < prev.span.end - SYNC_INSIGHT_OVERLAP_SEC) {
				push(lineIndex, 'warn', T('overlap', 'Overlaps line {line} by {ms}', { ms: formatSyncInsightMs(prev.span.end - span.start), line: prev.lineIndex + 1 }));
			}
		}
		for (const target of entry.targets) {
			const prefix = target.id ? `[${target.id}] ` : '';
			if (!target.times) {
				if (target.id) push(lineIndex, 'warn', prefix + T('partNotSynced', 'Vocal part not synced'));
				continue;
			}
			const blocks = buildSyncInsightBlocks(target.times, target.indexes.map((index) => model.fullChars[index]), target.lastCharEnd);
			const short = [...new Set(blocks.filter((block) => block.flag === 'short').map((block) => block.word))];
			if (short.length) {
				const shortest = short.reduce((best, word) => word.duration < best.duration ? word : best);
				push(lineIndex, 'warn', prefix + T('short', '{count} syllable(s) under 40ms (“{text}” {ms})', { count: short.length, text: shortest.text, ms: formatSyncInsightMs(shortest.duration) }));
			}
			const long = blocks.filter((block) => block.flag === 'long');
			if (long.length) {
				const longest = long.reduce((best, block) => block.duration > best.duration ? block : best);
				push(lineIndex, 'warn', prefix + T('long', '{sec} gap after “{text}”', { sec: formatSyncInsightSec(longest.duration), text: longest.text }));
			}
			if (target.lastCharEnd === null && target.granularity !== 'line' && next) {
				const hold = next.span.start - target.times[target.times.length - 1];
				if (hold > SYNC_INSIGHT_OPEN_END_SEC) push(lineIndex, 'info', prefix + T('openEnd', 'Last syllable holds {sec} until the next line — set an end', { sec: formatSyncInsightSec(hold) }));
			}
		}
	}
	return issues.sort((left, right) => left.lineIndex - right.lineIndex || SYNC_INSIGHT_SEVERITY_RANK[left.severity] - SYNC_INSIGHT_SEVERITY_RANK[right.severity]);
};
const findSyncInsightNeighbour = (model, lineIndex, direction) => {
	const list = direction < 0 ? [...model.timed].reverse() : model.timed;
	return list.find((entry) => direction < 0 ? entry.lineIndex < lineIndex : entry.lineIndex > lineIndex) || null;
};
const getSyncInsightTimelineAnchor = (playbackTimeline, lineIndex) => {
	const list = Array.isArray(playbackTimeline) ? playbackTimeline : [];
	const position = list.findIndex((entry) => entry.lineIndex === lineIndex);
	if (position < 0) return null;
	const next = list.slice(position + 1).find((entry) => entry.startTime > list[position].startTime);
	return { startMs: list[position].startTime, nextMs: next ? next.startTime : null };
};
const buildSyncInsightReadingMap = (characterPronunciations, lyricDocument, ownerLineIndex, findMergedOwnerLineIndex) => {
	const lyricsLines = lyricDocument?.lyricsLines || [];
	const merged = [ownerLineIndex];
	for (let index = ownerLineIndex + 1; index < lyricsLines.length && findMergedOwnerLineIndex?.(index) === ownerLineIndex; index++) merged.push(index);
	let data = null;
	try {
		data = getSyncCreatorPreviewLinePronunciation(characterPronunciations, lyricsLines, merged);
	} catch {
		data = null;
	}
	if (!data) return null;
	const base = lyricDocument.lineCharOffsets?.[ownerLineIndex] ?? 0;
	const byAbsolute = new Map();
	for (const [local, reading] of data.pronByLocal) byAbsolute.set(base + local, reading);
	// Word units win over per-character readings, as on the stage: the unit reading sits on its first character.
	for (const unit of Array.isArray(data.units) ? data.units : []) {
		const reading = String(unit?.pronunciation || '').trim();
		if (!reading || !Number.isInteger(unit?.start) || !Number.isInteger(unit?.end)) continue;
		for (let local = unit.start; local <= unit.end; local++) byAbsolute.delete(base + local);
		byAbsolute.set(base + unit.start, reading);
	}
	return byAbsolute.size ? byAbsolute : null;
};
const buildSyncInsightRowBlocks = (model, target, next, readings) => {
	if (!target?.times) return [];
	const blocks = buildSyncInsightBlocks(target.times, target.indexes.map((index) => model.fullChars[index]), target.lastCharEnd);
	const last = blocks[blocks.length - 1];
	if (last && last.end === null) last.displayEnd = Math.max(last.time + 0.3, next ? Math.min(next.span.start, last.time + SYNC_INSIGHT_OPEN_END_SEC) : last.time + 1);
	if (readings) {
		for (const block of blocks) {
			const parts = [];
			for (let local = block.firstIndex; local <= block.lastIndex; local++) {
				const reading = readings.get(target.indexes[local]);
				if (reading) parts.push(reading);
			}
			if (parts.length) block.reading = parts.join('');
		}
	}
	return blocks;
};
// A row spanning a pending vocal can still show the recorded stretches on either side.
const getSyncInsightRecordedFragments = (targets, indexes) => {
	const visible = new Set(indexes);
	return targets.filter(target => target.times).map(target => ({
		indexes: target.indexes.filter(index => visible.has(index)),
		times: target.times.filter((_, local) => visible.has(target.indexes[local])),
		lastCharEnd: visible.has(target.indexes.at(-1)) ? target.lastCharEnd : null
	}));
};
// One row per vocal part. Parts without their own saved timing borrow the line's per-character times.
const getSyncInsightPartTargets = (entry, parallelParts) => {
	const whole = entry?.targets?.length === 1 && entry.targets[0].times ? entry.targets[0] : null;
	const timeByIndex = whole ? new Map(whole.indexes.map((index, local) => [index, whole.times[local]])) : null;
	return parallelParts.map((part, order) => {
		const id = String(part?.id ?? order + 1);
		const indexes = getSyncInsightRangeIndexes(part?.ranges);
		// Split edits reuse IDs. Only an exact range match owns the saved end handle.
		const saved = entry?.targets?.find((item) => item.id === id && item.indexes.length === indexes.length
			&& item.indexes.every((value, local) => value === indexes[local]));
		const timing = saved || decodeSyncInsightTimes(part, indexes.length);
		const times = timing ? timing.times : timeByIndex && indexes.length && indexes.every(index => timeByIndex.has(index))
			? indexes.map(index => timeByIndex.get(index)) : null;
		return {
			id,
			order,
			role: part?.role || '',
			indexes,
			times: times && !hasOrderedSyncCreatorTimes(times) ? normalizeSyncCreatorTimeSequence(times, 'word') : times,
			granularity: timing?.granularity || whole?.granularity || 'character',
			lastCharEnd: saved ? saved.lastCharEnd : isFiniteSyncCreatorTime(part?.lastCharEnd) ? part.lastCharEnd : null,
			canSetEnd: Boolean(saved?.times),
			fragments: !saved && !times && entry?.targets.some(item => !item.times)
				? getSyncInsightRecordedFragments(entry.targets, indexes) : null
		};
	});
};
const getSyncInsightCurrentView = ({ model, lineIndex, activePartId, playbackTimeline, readings = null, parallelParts = null }) => {
	const entry = model.byLine.get(lineIndex) || null;
	const span = entry?.span || null;
	const prev = entry?.span ? entry.prev : findSyncInsightNeighbour(model, lineIndex, -1);
	const next = entry?.span ? entry.next : findSyncInsightNeighbour(model, lineIndex, 1);
	const blocksFor = target => buildSyncInsightRowBlocks(model, target, next, readings);
	let rows;
	if (Array.isArray(parallelParts) && parallelParts.length > 1) {
		rows = getSyncInsightPartTargets(entry, parallelParts).map((target) => ({
			id: target.id,
			label: String(target.order + 1),
			role: target.role,
			active: target.id === String(activePartId),
			canSetEnd: target.canSetEnd,
			readOnly: Boolean(target.fragments),
			blocks: target.fragments ? target.fragments.flatMap(blocksFor) : blocksFor(target)
		}));
	} else if (!activePartId && entry?.targets.length > 1 && entry.targets.some(target => !target.times)) {
		// Keep recorded stretches visible, but don't edit a placeholder as the end of the line.
		rows = [{ id: null, label: '', role: '', active: true, canSetEnd: false, blocks: entry.targets.flatMap(blocksFor) }];
	} else {
		let target = null;
		if (entry) target = activePartId && entry.targets.length > 1 ? entry.targets.find((item) => item.id === String(activePartId)) || null : entry.targets[0] || null;
		rows = [{ id: target ? target.id : null, label: '', role: '', active: true, canSetEnd: true, blocks: blocksFor(target) }];
	}
	const activeRow = rows.find((row) => row.active) || null;
	const blocks = activeRow?.blocks || [];
	let windowStart = null;
	let windowEnd = null;
	for (const row of rows) {
		// Recorded stretches around a missing vocal can appear in either time order.
		for (const block of row.blocks) {
			windowStart = Math.min(windowStart ?? Infinity, block.time - SYNC_INSIGHT_WINDOW_PAD_SEC);
			windowEnd = Math.max(windowEnd ?? -Infinity, (block.end ?? block.displayEnd) + SYNC_INSIGHT_WINDOW_PAD_SEC);
		}
	}
	if (windowStart === null) {
		const anchor = getSyncInsightTimelineAnchor(playbackTimeline, lineIndex);
		const anchorSec = anchor ? anchor.startMs / 1000 : prev ? prev.span.end : null;
		if (anchorSec !== null) {
			windowStart = Math.max(0, anchorSec - 1);
			windowEnd = anchorSec + 6;
		}
	}
	return {
		lineIndex,
		targetId: activeRow && !activeRow.readOnly ? activeRow.id : null,
		span,
		prev,
		next,
		rows,
		blocks,
		windowStart,
		windowEnd,
		gapBefore: span && prev ? span.start - prev.span.end : null,
		duration: span ? span.end - span.start : null,
		gapAfter: span && next ? next.span.start - span.end : null
	};
};
const getSyncLoopAutoRange = (model, lineIndex, playbackTimeline, durationMs) => {
	const entry = model.byLine.get(lineIndex);
	let startMs = null;
	let endMs = null;
	if (entry?.span) {
		const { span, next } = entry;
		const endSec = span.explicitEnd ? span.end : next ? Math.min(next.span.start, span.lastTime + 3) : span.lastTime + 1.5;
		startMs = span.start * 1000 - SYNC_LOOP_PREROLL_MS;
		endMs = Math.max(span.lastTime, endSec) * 1000 + SYNC_LOOP_TAIL_MS;
	} else {
		const anchor = getSyncInsightTimelineAnchor(playbackTimeline, lineIndex);
		if (!anchor) return null;
		startMs = anchor.startMs - SYNC_LOOP_PREROLL_MS;
		endMs = (anchor.nextMs ?? anchor.startMs + 6000) + SYNC_LOOP_TAIL_MS;
	}
	const limit = Number(durationMs) > 0 ? Number(durationMs) : Infinity;
	startMs = Math.max(0, Math.round(startMs));
	endMs = Math.min(limit, Math.round(endMs));
	return endMs - startMs >= SYNC_LOOP_MIN_MS ? { start: startMs, end: endMs } : null;
};
const seekSyncLoopPlayer = (player, ms) => {
	if (typeof player?.seek !== 'function') return;
	// Spicetify treats seek values <= 1 as a fraction of the track.
	const value = Math.max(0, Math.round(ms));
	player.seek(value === 1 ? 2 : value);
};
// A line whose split was removed can still store its vocals, and then the last one keeps the held end.
const resolveSyncInsightEditPart = (line, part) => part || (line?.parallel?.parts?.length > 1 ? findSyncCreatorTailPart(line.parallel.parts) : null);
const findSyncInsightEditTarget = (line, activePart) => {
	const part = resolveSyncInsightEditPart(line, activePart);
	if (!line || !part) return line || null;
	// A changed split already shows its inherited end before the first edit saves it.
	return line.parallel?.parts?.find((entry) => entry.id === part.id && areSyncCreatorParallelRangesEqual(entry.ranges, part.ranges)) || part;
};
const updateSyncInsightEditTarget = (data, lineStart, activePart, update) => {
	if (!data || !Array.isArray(data.lines)) return data;
	let changed = false;
	const apply = (target, length) => {
		const times = decodeSyncInsightTimes(target, length)?.times;
		if (!times) return target;
		const next = update(target, times);
		// A joined strip can show the tail later than it was sung. Keep the shifted
		// end if restoring the old one would exceed the recorded vocal's limit.
		if (!activePart && target.ranges && roundSyncCreatorTime(next.lastCharEnd - times.at(-1)) > SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC) return target;
		if (next !== target) changed = true;
		return next;
	};
	const lines = data.lines.map((line) => {
		if (line.start !== lineStart) return line;
		const part = resolveSyncInsightEditPart(line, activePart);
		if (!part) return apply(line, Number(line.end) - Number(line.start) + 1);
		if (!Array.isArray(line.parallel?.parts)) return line;
		const parts = line.parallel.parts.map((entry) => entry.id === part.id && areSyncCreatorParallelRangesEqual(entry.ranges, part.ranges) ? apply(entry, countSyncDataRangeChars(entry.ranges)) : entry);
		return parts.some((entry, index) => entry !== line.parallel.parts[index]) ? { ...line, parallel: { ...line.parallel, parts } } : line;
	});
	return changed ? { ...data, lines } : data;
};
let syncInsightAnalysisLoader = null;
const loadSyncInsightAnalysis = (uri) => {
	syncInsightAnalysisLoader ||= createCdAnalysisLoader(window);
	return syncInsightAnalysisLoader(uri);
};
const readSyncInsightAccentRgb = () => {
	try {
		const value = getComputedStyle(document.documentElement).getPropertyValue('--spice-rgb-accent').trim();
		if (/^\d+\s*,\s*\d+\s*,\s*\d+$/.test(value)) return value;
	} catch {}
	return '30,215,96';
};
// An animation over the whole window moves the playhead, so a playing song costs the editor no work in every frame.
// The checks only have to notice seeks, pauses and drift.
const SyncInsightPlayhead = ({ react, getPlayer, windowStart, windowEnd }) => {
	const ref = react.useRef(null);
	react.useEffect(() => {
		const node = ref.current;
		if (!node) return undefined;
		const duration = (windowEnd - windowStart) * 1000;
		const animation = node.animate({ transform: ['translateX(0)', 'translateX(100%)'] }, { duration, fill: 'both' });
		animation.pause();
		const follow = () => {
			const player = getPlayer();
			const position = readSyncCreatorPosition(player?.getProgress?.());
			const elapsed = position === null ? -1 : position - windowStart * 1000;
			const isInside = elapsed >= 0 && elapsed < duration;
			node.style.visibility = isInside ? 'visible' : 'hidden';
			if (!isInside || player.isPlaying?.() !== true) {
				animation.pause();
				if (isInside) animation.currentTime = elapsed;
				return;
			}
			// Every frame shows the time since the start, so a late check does not move the playhead.
			const startTime = performance.now() - elapsed;
			if (animation.playState !== 'running' || Math.abs(animation.startTime - startTime) > SYNC_INSIGHT_PLAYHEAD_DRIFT_MS) animation.startTime = startTime;
		};
		follow();
		const timer = setInterval(follow, SYNC_INSIGHT_PLAYHEAD_CHECK_MS);
		return () => {
			clearInterval(timer);
			animation.cancel();
		};
	}, [getPlayer, windowStart, windowEnd]);
	return react.createElement(
		'div',
		{ ref, style: { position: 'absolute', inset: 0, visibility: 'hidden', pointerEvents: 'none', zIndex: 2 } },
		react.createElement('div', { style: { position: 'absolute', top: 0, bottom: 0, left: '-1px', width: '2px', background: 'var(--spice-text)', opacity: 0.85 } })
	);
};
const SyncInsightAudioLane = ({ react, i18n, trackUri, windowStart, windowEnd, fill, style, onPointerDown, children }) => {
	const canvasRef = react.useRef(null);
	const [analysis, setAnalysis] = react.useState({ uri: null, data: null, loading: false });
	react.useEffect(() => {
		if (!trackUri) {
			setAnalysis({ uri: null, data: null, loading: false });
			return undefined;
		}
		let cancelled = false;
		setAnalysis({ uri: trackUri, data: null, loading: true });
		Promise.resolve(loadSyncInsightAnalysis(trackUri)).catch(() => null).then((data) => {
			if (!cancelled) setAnalysis({ uri: trackUri, data: data || null, loading: false });
		});
		return () => {
			cancelled = true;
		};
	}, [trackUri]);
	const data = analysis.uri === trackUri ? analysis.data : null;
	react.useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || !data) return undefined;
		const draw = () => {
			const width = canvas.clientWidth;
			const height = canvas.clientHeight;
			if (!(width > 0) || !(height > 0)) return;
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			const ctx = canvas.getContext('2d');
			if (!ctx) return;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, width, height);
			const span = windowEnd - windowStart;
			const x = (time) => (time - windowStart) / span * width;
			const level = (amplitude) => {
				const db = amplitude > 0 ? 20 * Math.log10(amplitude) : -160;
				return Math.max(0, Math.min(1, (db - SYNC_INSIGHT_LANE_DB_FLOOR) / -SYNC_INSIGHT_LANE_DB_FLOOR));
			};
			const y = (amplitude) => height - level(amplitude) * (height - 4);
			const accent = readSyncInsightAccentRgb();
			const segments = data.segments || [];
			let index = Math.max(0, findSegmentIndex(segments, windowStart));
			ctx.beginPath();
			let started = false;
			let lastX = 0;
			for (; index < segments.length && segments[index].start < windowEnd; index++) {
				const segment = segments[index];
				if (segment.end < windowStart) continue;
				if (!started) {
					ctx.moveTo(x(segment.start), height);
					started = true;
				}
				ctx.lineTo(x(segment.start), y(segment.amplitudeStart));
				ctx.lineTo(x(segment.peak), y(segment.amplitudeMax));
				ctx.lineTo(x(segment.end), y(segment.amplitudeEnd));
				lastX = x(segment.end);
				if (segment.rise >= 6) {
					ctx.save();
					ctx.fillStyle = 'rgba(255,255,255,0.55)';
					ctx.fillRect(Math.round(x(segment.start)), 0, 1, Math.max(3, Math.min(1, segment.rise / 20) * height * 0.45));
					ctx.restore();
				}
			}
			if (started) {
				ctx.lineTo(lastX, height);
				ctx.closePath();
				ctx.fillStyle = `rgba(${accent},0.32)`;
				ctx.fill();
				ctx.strokeStyle = `rgba(${accent},0.7)`;
				ctx.lineWidth = 1;
				ctx.stroke();
			}
			const beats = data.pulses?.times;
			if (beats) {
				ctx.fillStyle = 'rgba(255,255,255,0.7)';
				for (let beat = 0; beat < beats.length; beat++) {
					if (beats[beat] < windowStart) continue;
					if (beats[beat] > windowEnd) break;
					ctx.beginPath();
					ctx.arc(x(beats[beat]), height - 3, 1.6, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		};
		draw();
		const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : null;
		observer?.observe(canvas);
		return () => observer?.disconnect();
	}, [data, windowStart, windowEnd]);
	const T = (key, fallback) => syncInsightText(i18n, `syncCreator.timing.${key}`, fallback);
	if (!data) {
		return react.createElement('div', { style: { ...style, flex: 'none' }, onPointerDown }, react.createElement('div', { style: { fontSize: '10.5px', color: 'var(--spice-subtext)', padding: '6px 0', opacity: 0.8 } }, analysis.loading ? T('audioLoading', 'Loading audio analysis…') : T('audioUnavailable', 'No audio analysis for this track')), children);
	}
	// Out of flow, so the bitmap size set while drawing cannot feed back into the lane's height.
	return react.createElement('div', { style: { ...style, ...fill ? { flex: '3 0 44px' } : { height: '44px' } }, onPointerDown }, react.createElement('canvas', {
		ref: canvasRef,
		style: { position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: '6px', background: 'rgba(255,255,255,0.03)' },
		title: T('audioLaneHint', 'Whole-mix loudness from Spotify audio analysis. Ticks = note onsets, dots = beats.')
	}), children);
};
// Enter finishes a line while recording. A button clicked with the mouse would keep it to itself.
const releaseSyncInsightClickFocus = (event) => {
	if (event.detail > 0) event.target.closest?.('button')?.blur();
};
// A drag gets Escape before the document handlers for preview and exit.
const startSyncInsightDrag = (event, { move, finish }) => {
	const target = event.currentTarget;
	const page = target.ownerDocument;
	const view = page?.defaultView ?? page;
	const pointerId = event.pointerId;
	const drag = new AbortController();
	const { signal } = drag;
	const end = (completed) => {
		if (signal.aborted) return;
		drag.abort();
		if (!completed && target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
		// Pointer focus would keep the arrow keys away from line navigation.
		target.blur?.();
		finish?.(completed);
	};
	const cancel = () => end(false);
	try {
		target.setPointerCapture(pointerId);
	} catch {}
	target.addEventListener('pointermove', (moveEvent) => moveEvent.buttons === 0 ? cancel() : move(moveEvent), { signal });
	target.addEventListener('pointerup', () => end(true), { signal });
	target.addEventListener('pointercancel', cancel, { signal });
	target.addEventListener('lostpointercapture', cancel, { signal });
	view?.addEventListener('keydown', (keyEvent) => {
		if (keyEvent.repeat || !isSyncCreatorEscape(keyEvent)) return;
		keyEvent.preventDefault();
		keyEvent.stopPropagation();
		cancel();
	}, { signal, capture: true });
	// Playback can replace the line that holds the target, which then gets no events of its own.
	page?.addEventListener('pointerup', () => {
		if (!target.isConnected) cancel();
	}, { signal, capture: true });
	return cancel;
};
const startSyncInsightScrub = (event, seekTo, getTimeAt) => {
	if (!seekTo || event.button !== 0) return;
	const rect = event.currentTarget.getBoundingClientRect();
	if (!(rect.width > 0)) return;
	event.preventDefault();
	let clientX = event.clientX;
	let timer = null;
	const seek = () => {
		timer = null;
		seekTo(getTimeAt(Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))) * 1000);
	};
	seek();
	startSyncInsightDrag(event, {
		move: (moveEvent) => {
			clientX = moveEvent.clientX;
			timer ??= setTimeout(seek, SYNC_SCRUB_INTERVAL_MS);
		},
		finish: (completed) => {
			if (timer === null) return;
			clearTimeout(timer);
			if (completed) seek();
		}
	});
};
const SyncCreatorLoopBar = ({ react, i18n, Bar, positionStore, durationMs, barStyle, fillStyle, onSeek, range: loopRange, enabled = true, active, keyboardEnabled = true, onRangeChange, onRangeMove }) => {
	// Without a loop the range is only a marker. The handles would take the clicks on the current line.
	const range = enabled ? loopRange : null;
	const wrapperRef = react.useRef(null);
	const draggedRef = react.useRef(false);
	// Playback-follow can change the line during a drag; the drag must write to the line on screen.
	const callbacksRef = react.useRef(null);
	callbacksRef.current = { onRangeChange, onRangeMove };
	const [focusedEdge, setFocusedEdge] = react.useState(null);
	const [moving, setMoving] = react.useState(false);
	const duration = Number(durationMs) > 0 ? Number(durationMs) : 0;
	const percent = (value) => duration > 0 ? Math.max(0, Math.min(100, value / duration * 100)) : 0;
	const startDrag = (edge) => (event) => {
		if (event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();
		const rect = wrapperRef.current?.getBoundingClientRect?.();
		if (!rect || !(rect.width > 0) || duration <= 0) return;
		draggedRef.current = true;
		startSyncInsightDrag(event, {
			move: ({ clientX }) => {
				const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
				callbacksRef.current.onRangeChange(edge, Math.round(ratio * duration));
			}
		});
	};
	const startMoveDrag = (event) => {
		if (!onRangeMove || !range || duration <= 0 || event.button !== 0) return;
		event.stopPropagation();
		draggedRef.current = false;
		const rect = wrapperRef.current?.getBoundingClientRect?.();
		if (!rect || !(rect.width > 0)) return;
		const startX = event.clientX;
		const { start, end } = range;
		const span = end - start;
		startSyncInsightDrag(event, {
			move: ({ clientX }) => {
				const dx = clientX - startX;
				if (!draggedRef.current && Math.abs(dx) < 3) return;
				draggedRef.current = true;
				setMoving(true);
				const nextStart = Math.max(0, Math.min(duration - span, start + dx / rect.width * duration));
				callbacksRef.current.onRangeMove(Math.round(nextStart), Math.round(nextStart + span));
			},
			finish: () => setMoving(false)
		});
	};
	const handleWrapperClick = (event) => {
		if (draggedRef.current) {
			draggedRef.current = false;
			return;
		}
		onSeek(event);
	};
	const getRangeStyle = ({ start, end }) => ({
		position: 'absolute',
		top: '3px',
		bottom: '3px',
		left: `${percent(start)}%`,
		width: `${Math.max(0.4, percent(end) - percent(start))}%`,
		background: active ? TOSS_BLUE_SOFT : 'rgba(255,255,255,0.08)',
		border: `1px solid ${active ? TOSS_BLUE_BORDER : 'rgba(255,255,255,0.2)'}`,
		borderRadius: '4px'
	});
	const handle = (edge) => react.createElement('div', {
		key: edge,
		role: 'slider',
		'aria-label': edge === 'start' ? syncInsightText(i18n, 'syncCreator.loop.startHandle', 'Loop start') : syncInsightText(i18n, 'syncCreator.loop.endHandle', 'Loop end'),
		'aria-valuemin': edge === 'start' ? 0 : range.start + SYNC_LOOP_MIN_MS,
		'aria-valuemax': edge === 'start' ? range.end - SYNC_LOOP_MIN_MS : duration,
		'aria-valuenow': range[edge],
		'aria-valuetext': formatSyncLoopTime(range[edge]),
		// Recording owns the arrow keys.
		tabIndex: keyboardEnabled ? 0 : -1,
		title: formatSyncLoopTime(range[edge]),
		onPointerDown: startDrag(edge),
		onKeyDown: (event) => {
			const delta = keyboardEnabled ? getSyncInsightSliderDelta(event, { step: 100, fine: 10, page: 1000 }) : null;
			if (delta === null) return;
			event.preventDefault();
			event.stopPropagation();
			onRangeChange(edge, range[edge] + delta);
		},
		onFocus: () => setFocusedEdge(edge),
		onBlur: () => setFocusedEdge(null),
		onClick: (event) => event.stopPropagation(),
		style: {
			position: 'absolute',
			top: '-3px',
			bottom: '-3px',
			[edge === 'start' ? 'left' : 'right']: '-5px',
			width: '9px',
			borderRadius: '3px',
			background: active ? TOSS_BLUE : 'rgba(255,255,255,0.55)',
			outline: focusedEdge === edge ? '2px solid var(--spice-text)' : 'none',
			cursor: 'ew-resize',
			pointerEvents: 'auto',
			touchAction: 'none'
		}
	});
	return react.createElement(
		'div',
		{ ref: wrapperRef, style: { flex: 1, position: 'relative', padding: '7px 0', cursor: 'pointer', minWidth: 0 }, onClick: handleWrapperClick, onPointerDown: () => {
			draggedRef.current = false;
		} },
		react.createElement(Bar, { positionStore, durationMs, barStyle: { ...barStyle, flex: 'none', width: '100%' }, fillStyle }),
		!range && loopRange && duration > 0 && react.createElement('div', { style: { ...getRangeStyle(loopRange), pointerEvents: 'none' } }),
		range && duration > 0 && react.createElement(
			'div',
			{
				onPointerDown: startMoveDrag,
				title: syncInsightText(i18n, 'syncCreator.loop.moveHint', 'Drag to move window, drag edges to resize'),
				style: {
					...getRangeStyle(range),
					pointerEvents: 'auto',
					cursor: onRangeMove ? (moving ? 'grabbing' : 'grab') : 'pointer',
					touchAction: 'none'
				}
			},
			handle('start'),
			handle('end')
		)
	);
};
function useSyncCreatorTimingInsights({
	react,
	i18n,
	syncData,
	displayedSyncData = syncData,
	lyricDocument,
	findMergedOwnerLineIndex,
	currentLineIndex,
	activeParallelPartId,
	playbackTimeline,
	mode,
	getPlayer,
	trackUri,
	durationMs,
	goToLine,
	canStartOperation,
	editing,
	pronunciation,
	parallelParts = null
}) {
	const { useMemo, useState, useEffect, useRef, useCallback } = react;
	const editingRef = useRef(editing);
	editingRef.current = editing;
	const model = useMemo(() => buildSyncInsightModel(syncData, lyricDocument, displayedSyncData), [syncData, lyricDocument, displayedSyncData]);
	const issues = useMemo(
		() => collectSyncHealthIssues(model, lyricDocument, findMergedOwnerLineIndex, i18n),
		[model, lyricDocument, findMergedOwnerLineIndex, i18n]
	);
	const ownerLineIndex = resolveSyncInsightOwnerLine(currentLineIndex, findMergedOwnerLineIndex);
	const pronunciationSource = pronunciation?.show ? pronunciation.characterPronunciations : null;
	const readings = useMemo(
		() => pronunciationSource ? buildSyncInsightReadingMap(pronunciationSource, lyricDocument, ownerLineIndex, findMergedOwnerLineIndex) : null,
		[pronunciationSource, lyricDocument, ownerLineIndex, findMergedOwnerLineIndex]
	);
	// Parts describe the line being edited; a merged-away line shows its owner as a single row.
	const viewParts = ownerLineIndex === currentLineIndex ? parallelParts : null;
	const view = useMemo(
		() => getSyncInsightCurrentView({ model, lineIndex: ownerLineIndex, activePartId: !viewParts && activeParallelPartId === 'full' ? '' : activeParallelPartId, playbackTimeline, readings, parallelParts: viewParts }),
		[model, ownerLineIndex, activeParallelPartId, playbackTimeline, readings, viewParts]
	);
	const [loopEnabled, setLoopEnabled] = useState(false);
	// followed: preview scrolled this window along with playback, so it is not a range the user chose to loop.
	const [manualLoop, setManualLoop] = useState(null);
	// While previewing with the loop on, playback-follow must not drag the loop to the pre-roll line.
	const frozenLoopLineRef = useRef(ownerLineIndex);
	const loopLineIndex = mode === 'preview' && loopEnabled ? frozenLoopLineRef.current : ownerLineIndex;
	frozenLoopLineRef.current = loopLineIndex;
	const manualRange = manualLoop && manualLoop.lineIndex === loopLineIndex && manualLoop.trackUri === trackUri ? manualLoop.range : null;
	const autoRange = useMemo(
		() => getSyncLoopAutoRange(model, loopLineIndex, playbackTimeline, durationMs),
		[model, loopLineIndex, playbackTimeline, durationMs]
	);
	// Preview scrolls the timeline independently of the range the loop button will play.
	const windowRange = manualRange || autoRange;
	const resetOnEnable = !loopEnabled && manualLoop?.followed && Boolean(autoRange);
	const loopRange = resetOnEnable ? autoRange : windowRange;
	const loopActive = loopEnabled && Boolean(loopRange) && mode !== 'record';
	const rangesRef = useRef(null);
	rangesRef.current = { loopRange, windowRange, loopEnabled };
	const lastFollowedLineRef = useRef(loopLineIndex);
	useEffect(() => {
		if (mode !== 'preview' || loopEnabled) {
			lastFollowedLineRef.current = loopLineIndex;
			return;
		}
		if (lastFollowedLineRef.current === loopLineIndex) return;
		lastFollowedLineRef.current = loopLineIndex;
		const limit = Number(durationMs) > 0 ? Number(durationMs) : Infinity;
		const lineSpan = model.byLine.get(loopLineIndex)?.span;
		const anchorMs = lineSpan ? lineSpan.start * 1000 : autoRange?.start ?? null;
		if (anchorMs === null) return;
		setManualLoop((prev) => {
			if (!prev || prev.trackUri !== trackUri) return null;
			const currentSpan = Math.max(SYNC_LOOP_MIN_MS, Math.min(limit, prev.range.end - prev.range.start));
			const leadIn = Math.min(SYNC_LOOP_PREROLL_MS, currentSpan * 0.2);
			const targetStart = Math.max(0, Math.min(Number.isFinite(limit) ? Math.max(0, limit - currentSpan) : Infinity, anchorMs - leadIn));
			const nextRange = { start: Math.round(targetStart), end: Math.round(Math.min(limit, targetStart + currentSpan)) };
			rangesRef.current.windowRange = nextRange;
			return { lineIndex: loopLineIndex, trackUri, range: nextRange, followed: true };
		});
	}, [mode, loopEnabled, loopLineIndex, model, autoRange, durationMs, trackUri]);
	useEffect(() => {
		if (mode !== 'preview' || loopEnabled) return undefined;
		const timer = setInterval(() => {
			if (rangesRef.current.loopEnabled) return;
			const player = getPlayer();
			const range = rangesRef.current.windowRange;
			if (!player || !range || player.isPlaying?.() === false) return;
			const position = readSyncCreatorPosition(player.getProgress?.());
			if (position === null) return;
			const span = range.end - range.start;
			if (!(span > 0)) return;
			if (position >= range.end - 120 || position < range.start - 200) {
				const limit = Number(durationMs) > 0 ? Number(durationMs) : Infinity;
				const leadIn = Math.min(SYNC_LOOP_PREROLL_MS, span * 0.15);
				const maxStart = Number.isFinite(limit) ? Math.max(0, limit - span) : Infinity;
				const nextStart = Math.max(0, Math.min(maxStart, position - leadIn));
				const nextRange = { start: Math.round(nextStart), end: Math.round(Math.min(limit, nextStart + span)) };
				if (nextRange.start === range.start && nextRange.end === range.end) return;
				rangesRef.current.windowRange = nextRange;
				setManualLoop({ lineIndex: loopLineIndex, trackUri, range: nextRange, followed: true });
			}
		}, 100);
		return () => clearInterval(timer);
	}, [mode, loopEnabled, getPlayer, durationMs, loopLineIndex, trackUri]);
	const lastSeekAtRef = useRef(0);
	const seekPlayer = useCallback((player, ms) => {
		lastSeekAtRef.current = performance.now();
		seekSyncLoopPlayer(player, ms);
	}, []);
	useEffect(() => {
		if (!loopActive) return undefined;
		const timer = setInterval(() => {
			if (!rangesRef.current.loopEnabled) return;
			const player = getPlayer();
			const range = rangesRef.current.loopRange;
			if (!player || !range || player.isPlaying?.() === false) return;
			if (performance.now() - lastSeekAtRef.current < SYNC_LOOP_SEEK_COOLDOWN_MS) return;
			const position = readSyncCreatorPosition(player.getProgress?.());
			if (position === null) return;
			const trackEnd = Number(durationMs) > 0 ? Number(durationMs) - SYNC_LOOP_TRACK_END_MARGIN_MS : Infinity;
			const end = trackEnd > range.start ? Math.min(range.end, trackEnd) : range.end;
			if (position >= end || position < range.start - 2000) seekPlayer(player, range.start);
		}, SYNC_LOOP_POLL_MS);
		return () => clearInterval(timer);
	}, [loopActive, getPlayer, seekPlayer, durationMs]);
	const toggleLoop = useCallback(() => {
		const next = !loopEnabled;
		const range = rangesRef.current.loopRange;
		if (next && !range) return;
		// Stop the previous timer's work before React runs its cleanup.
		rangesRef.current.loopEnabled = next;
		if (next) {
			// Discard any preview scroll queued since the last render.
			const selection = resetOnEnable ? null : manualLoop;
			setManualLoop((pending) => pending?.followed ? selection : pending);
		}
		setLoopEnabled(next);
		const player = getPlayer();
		const position = readSyncCreatorPosition(player?.getProgress?.());
		if (next && range && mode !== 'record' && position !== null && (position < range.start || position >= range.end)) seekPlayer(player, range.start);
	}, [loopEnabled, resetOnEnable, manualLoop, getPlayer, mode, seekPlayer]);
	const setLoopRange = useCallback((startMs, endMs) => {
		const limit = Number(durationMs) > 0 ? Number(durationMs) : Infinity;
		const start = Math.max(0, Math.min(limit - SYNC_LOOP_MIN_MS, Math.round(startMs)));
		const end = Math.min(limit, Math.max(start + SYNC_LOOP_MIN_MS, Math.round(endMs)));
		const range = { start, end };
		rangesRef.current.windowRange = range;
		rangesRef.current.loopRange = range;
		setManualLoop({ lineIndex: loopLineIndex, trackUri, range });
	}, [durationMs, loopLineIndex, trackUri]);
	const changeLoopEdge = useCallback((edge, ms) => {
		const base = rangesRef.current.loopRange;
		if (!base) return;
		if (edge === 'start') setLoopRange(Math.min(ms, base.end - SYNC_LOOP_MIN_MS), base.end);
		else setLoopRange(base.start, Math.max(ms, base.start + SYNC_LOOP_MIN_MS));
	}, [setLoopRange]);
	const resetLoopRange = useCallback(() => setManualLoop(null), []);
	const selectLine = useCallback((lineIndex) => {
		if (!Number.isInteger(lineIndex) || lineIndex < 0) return;
		setManualLoop((prev) => prev && prev.trackUri === trackUri ? { ...prev, lineIndex } : prev);
		goToLine(lineIndex);
	}, [goToLine, trackUri]);
	// Preview "First line": keep previewing and send playback to the first sung word (playback-follow moves the line).
	const rewindToFirstWord = useCallback(() => {
		if (!canStartOperation()) return false;
		const first = model.timed.reduce((earliest, entry) => Math.min(earliest, entry.span.start), Infinity);
		if (!Number.isFinite(first)) return false;
		setLoopEnabled(false);
		seekPlayer(getPlayer(), first * 1000);
		return true;
	}, [canStartOperation, model, getPlayer, seekPlayer]);
	const seekTo = useCallback((ms) => {
		if (mode === 'record' || !canStartOperation()) return;
		seekPlayer(getPlayer(), ms);
	}, [mode, getPlayer, canStartOperation, seekPlayer]);
	const jumpToIssue = useCallback((lineIndex) => {
		goToLine(lineIndex);
		const span = model.byLine.get(lineIndex)?.span;
		const startMs = span ? span.start * 1000 : getSyncInsightTimelineAnchor(playbackTimeline, lineIndex)?.startMs;
		if (Number.isFinite(startMs)) seekTo(startMs - SYNC_LOOP_PREROLL_MS);
	}, [goToLine, model, playbackTimeline, seekTo]);
	const activeEditPart = editing?.activeParallelPart || null;
	const editable = Boolean(editing) && mode !== 'record' && ownerLineIndex === currentLineIndex && view.blocks.length > 0 && view.targetId === (activeEditPart ? String(activeEditPart.id) : '');
	// Playback-follow can change the line during a drag, so every edit names the target it started on.
	// The id of a vocal part is only its position, so undoing a split can leave it on other characters.
	const editTargetKey = editable
		? [editing.currentLineStart, view.targetId, ...(activeEditPart?.ranges ?? []).map(({ start, end }) => `${start}-${end}`)].join(':') : null;
	const editTargetKeyRef = useRef(editTargetKey);
	editTargetKeyRef.current = editTargetKey;
	// A drag keeps the callbacks of the render it started in, and with them the line that its limits were worked out for.
	// An undo during the drag replaces that line, and the edit is dropped.
	const editLine = editing ? syncData?.lines?.find((line) => line.start === editing.currentLineStart) : null;
	const shiftBlockStarts = useCallback((ranges, deltaSec, targetKey, withEnd = false) => {
		const edit = editingRef.current;
		if (!targetKey || targetKey !== editTargetKeyRef.current) return;
		if (!edit || !ranges?.length || !Number.isFinite(deltaSec) || !canStartOperation()) return;
		const { setSyncData, claimSessionForLocalEditing, resetCurrentSyncInput, currentLineStart, currentParallelTemplate, activeParallelPart, timingHelpers } = edit;
		claimSessionForLocalEditing();
		resetCurrentSyncInput();
		setSyncData((prev) => {
			if (!prev?.lines?.includes(editLine)) return prev;
			const heldEnd = findSyncInsightEditTarget(editLine, activeParallelPart)?.lastCharEnd;
			const next = ranges.reduce((data, selectionRange) => shiftSyncCreatorSelectedTiming(data, {
				deltaMs: deltaSec * 1000,
				selectionRange,
				currentLineStart,
				currentParallelTemplate,
				activeParallelPart
			}, timingHelpers), prev);
			// Unless the last syllable keeps its length, moving its start must not drag its held end along with it.
			return withEnd || next === prev || !isFiniteSyncCreatorTime(heldEnd) ? next : updateSyncInsightEditTarget(next, currentLineStart, activeParallelPart, (target, times) => heldEnd > times[times.length - 1] ? { ...target, lastCharEnd: heldEnd } : target);
		});
	}, [canStartOperation, editLine]);
	const setLineEnd = useCallback((endSec, targetKey) => {
		const edit = editingRef.current;
		if (!targetKey || targetKey !== editTargetKeyRef.current) return;
		if (!edit || !Number.isFinite(endSec) || !canStartOperation()) return;
		const { setSyncData, claimSessionForLocalEditing, currentLineStart, activeParallelPart } = edit;
		claimSessionForLocalEditing();
		setSyncData((prev) => !prev?.lines?.includes(editLine) ? prev : updateSyncInsightEditTarget(prev, currentLineStart, activeParallelPart, (target, times) => {
			if (!isSyncCreatorHeldEnd(endSec, times[times.length - 1])) return target;
			return { ...target, lastCharEnd: roundSyncCreatorTime(endSec) };
		}));
	}, [canStartOperation, editLine]);
	const readingCtx = pronunciationSource ? { pronunciationSource, lyricDocument, findMergedOwnerLineIndex } : null;
	return {
		model,
		issues,
		view,
		readingCtx,
		windowRange,
		// isManual counts a window that preview moved, because resetting is how the timeline gets back to the line.
		loop: { enabled: loopEnabled, active: loopActive, range: loopRange, isManual: Boolean(manualRange), toggleLoop, changeLoopEdge, setLoopRange, resetLoopRange },
		seekTo,
		selectLine,
		jumpToIssue,
		rewindToFirstWord,
		edit: { editable, targetKey: editTargetKey, line: editLine, shiftBlockStarts, setLineEnd }
	};
}
const renderSyncCreatorHealthPanel = ({ react, i18n, styles: s, lyricsText, issues, currentLineIndex, collapsed, setCollapsed, onSelect }) => {
	if (!lyricsText) return null;
	const T = (key, fallback, values) => syncInsightText(i18n, `syncCreator.health.${key}`, fallback, values);
	const counts = { error: 0, warn: 0, info: 0 };
	for (const issue of issues) counts[issue.severity]++;
	const colorFor = (severity) => severity === 'error' ? TOSS_RED : severity === 'warn' ? SYNC_INSIGHT_WARN : 'var(--spice-subtext)';
	const badge = (severity) => counts[severity] > 0 && react.createElement('span', {
		key: severity,
		style: { fontSize: '10.5px', fontWeight: '800', color: colorFor(severity), fontVariantNumeric: 'tabular-nums' }
	}, `● ${counts[severity]}`);
	const visible = issues.slice(0, SYNC_INSIGHT_MAX_ISSUES);
	return react.createElement(
		'div',
		{ className: 'sync-creator-section sync-creator-health-section', style: s.panel, onClickCapture: releaseSyncInsightClickFocus },
		react.createElement(
			'button',
			{
				type: 'button',
				onClick: () => setCollapsed((previous) => !previous),
				'aria-expanded': !collapsed,
				style: { ...s.panelTitle, display: 'flex', alignItems: 'center', gap: '8px', width: '100%', background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }
			},
			react.createElement('span', { style: { flex: 1 } }, `${T('title', 'Sync health')}${issues.length ? ` (${issues.length})` : ''}`),
			badge('error'),
			badge('warn'),
			badge('info'),
			react.createElement('span', { style: { fontSize: '10px', color: 'var(--spice-subtext)' } }, collapsed ? '▸' : '▾')
		),
		!collapsed && (issues.length === 0 ? react.createElement('div', { style: { fontSize: '11.5px', color: 'var(--spice-subtext)' } }, T('clean', 'No problems found.')) : react.createElement(
			'div',
			{ style: { display: 'flex', flexDirection: 'column', gap: '2px', maxHeight: '240px', overflowY: 'auto', margin: '0 -4px' } },
			visible.map((issue, index) => react.createElement(
				'button',
				{
					key: `${issue.lineIndex}-${index}`,
					type: 'button',
					onClick: () => onSelect(issue.lineIndex),
					title: T('jump', 'Go to line {line}', { line: issue.lineIndex + 1 }),
					style: {
						display: 'flex',
						alignItems: 'baseline',
						gap: '7px',
						padding: '4px',
						border: 'none',
						borderRadius: '6px',
						background: issue.lineIndex === currentLineIndex ? 'rgba(255,255,255,0.07)' : 'transparent',
						color: 'var(--spice-text)',
						cursor: 'pointer',
						textAlign: 'left',
						fontSize: '11.5px',
						lineHeight: 1.35
					}
				},
				react.createElement('span', { style: { color: colorFor(issue.severity), fontSize: '9px', flex: 'none' } }, issue.severity === 'info' ? '○' : '●'),
				react.createElement('span', { style: { flex: 'none', minWidth: '30px', fontWeight: '800', color: 'var(--spice-subtext)', fontVariantNumeric: 'tabular-nums' } }, `L${issue.lineIndex + 1}`),
				react.createElement('span', { style: { minWidth: 0, overflowWrap: 'anywhere' } }, issue.message)
			)),
			issues.length > visible.length && react.createElement('div', { style: { fontSize: '11px', color: 'var(--spice-subtext)', padding: '4px' } }, T('more', '+{count} more', { count: issues.length - visible.length }))
		))
	);
};
const SYNC_INSIGHT_FLAG_STYLES = {
	short: { background: 'rgba(229,72,77,0.22)', borderColor: 'rgba(229,72,77,0.7)' },
	long: { background: 'rgba(245,165,36,0.18)', borderColor: 'rgba(245,165,36,0.65)' },
	open: { background: 'transparent', borderStyle: 'dashed' }
};
// Syllables that move together: neighbours in the list form one run, bounded by the syllables around it.
const getSyncInsightDragRuns = (drag) => {
	const runs = [];
	for (const index of drag.indexes ?? [drag.index]) {
		const run = runs[runs.length - 1];
		if (run && index === run.last + 1) run.last = index;
		else runs.push({ first: index, last: index });
	}
	return runs;
};
const getSyncInsightDragBounds = (blocks, drag) => {
	const block = blocks[drag.index];
	if (drag.kind === 'end') {
		const base = block.end ?? block.displayEnd;
		// A trailing space can be stamped after the last visible character, and the end must follow both.
		const last = Math.max(block.lastTime, block.lastStamp);
		return { base, lower: last + 0.01 - base, upper: last + SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC - base };
	}
	// Like shiftSyncCreatorSelectionTimes, the moved range is firstIndex..lastIndex, bounded by its neighbouring stamps.
	// The gap is wider here: a syllable pushed right up to its neighbour would merge with it and lose its handle.
	let lower = -Infinity;
	let upper = Infinity;
	for (const run of getSyncInsightDragRuns(drag)) {
		const first = blocks[run.first];
		const last = blocks[run.last];
		const previous = blocks[run.first - 1];
		const following = blocks[run.last + 1];
		lower = Math.max(lower, previous ? Math.min(0, previous.lastStamp + SYNC_INSIGHT_MIN_GAP_SEC - first.firstStamp) : -Math.min(first.firstStamp, first.time));
		if (following) {
			upper = Math.min(upper, Math.max(0, following.firstStamp - SYNC_INSIGHT_MIN_GAP_SEC - last.lastStamp));
		} else if (!drag.withEnd && last.end !== null && last.end !== undefined) {
			// Moving the last start under a fixed end changes the held duration.
			lower = Math.max(lower, last.end - SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC - last.lastStamp);
			upper = Math.min(upper, last.end - 0.001 - last.lastStamp);
		}
	}
	return { base: block.time, lower, upper };
};
const applySyncInsightDragPreview = (blocks, drag) => {
	if (!drag || !drag.delta) return blocks;
	const moved = new Set(drag.indexes ?? [drag.index]);
	return blocks.map((block, index) => {
		if (drag.kind === 'end') return index === drag.index ? { ...block, end: drag.base + drag.delta, displayEnd: null, flag: null } : block;
		const next = moved.has(index) ? { ...block, time: block.time + drag.delta, lastTime: block.lastTime + drag.delta } : block;
		// A syllable ends where the following one starts.
		return moved.has(index + 1) || (drag.withEnd && index === blocks.length - 1 && block.end !== null) ? { ...next, end: block.end + drag.delta } : next;
	});
};
const SyncInsightTimingStrip = ({ react, i18n, blocks: sourceBlocks, otherBlocks = null, windowStart, windowEnd, markers, getPlayer, seekTo, onSelectLine, editable, canSetEnd, targetKey, line, onShiftBlocks, onSetEnd, fill }) => {
	const containerRef = react.useRef(null);
	const [heldDrag, setDrag] = react.useState(null);
	// Redo can restore the same line and part before pointerup. End the drag on the first change.
	const cancelDragRef = react.useRef(null);
	react.useLayoutEffect(() => () => cancelDragRef.current?.(), [line, targetKey]);
	const drag = heldDrag && heldDrag.line === line && heldDrag.targetKey === targetKey ? heldDrag : null;
	const [focusedHandle, setFocusedHandle] = react.useState(null);
	// Kept by character, because an edit can regroup the syllables.
	const [selection, setSelection] = react.useState(null);
	const draggedRef = react.useRef(false);
	const T = (key, fallback, values) => syncInsightText(i18n, `syncCreator.timing.${key}`, fallback, values);
	const span = windowEnd - windowStart;
	const left = (time) => `${(time - windowStart) / span * 100}%`;
	const blocks = applySyncInsightDragPreview(sourceBlocks, drag);
	const picked = new Set(editable && selection?.targetKey === targetKey
		? sourceBlocks.flatMap((block, index) => selection.chars.has(block.charIndex) ? [index] : []) : []);
	// Picked syllables keep their length: what follows one starts later or earlier with it, and so does a held end.
	const group = picked.size ? {
		indexes: sourceBlocks.flatMap((_, item) => picked.has(item) || picked.has(item - 1) ? [item] : []),
		withEnd: picked.has(sourceBlocks.length - 1)
	} : null;
	// Worked out once, because every picked handle shares it.
	const groupBounds = group && getSyncInsightDragBounds(sourceBlocks, { kind: 'start', index: group.indexes[0], ...group });
	// A picked syllable takes the other picked ones along.
	const getMove = (kind, index) => {
		if (kind === 'start' && picked.has(index)) return { kind, index, ...group, bounds: { ...groupBounds, base: sourceBlocks[index].time } };
		const move = { kind, index, indexes: [index] };
		return { ...move, bounds: getSyncInsightDragBounds(sourceBlocks, move) };
	};
	const isPicking = (event) => editable && (event.ctrlKey || event.metaKey || event.shiftKey);
	// Focus on a picked syllable's handle lets the arrow keys move the selection.
	const focusHandle = (event, index) => {
		if (event.detail > 0 && index !== undefined) containerRef.current?.querySelector?.(`[data-syllable="${index}"]`)?.focus({ preventScroll: true });
	};
	const clearSelection = () => {
		setSelection(null);
		// The arrow keys go back to changing lines. Many presses on the timeline leave the focus where it is.
		const strip = containerRef.current;
		const focused = strip?.ownerDocument?.activeElement;
		if (focused?.getAttribute?.('role') === 'slider' && strip.contains(focused)) focused.blur();
	};
	const pickBlock = (event, index) => {
		const { charIndex } = sourceBlocks[index];
		const anchorIndex = picked.size ? sourceBlocks.findIndex((block) => block.charIndex === selection.anchor) : -1;
		let anchor = charIndex;
		let indexes;
		if (event.shiftKey) {
			const from = anchorIndex < 0 ? index : anchorIndex;
			anchor = sourceBlocks[from].charIndex;
			indexes = sourceBlocks.map((_, item) => item).slice(Math.min(from, index), Math.max(from, index) + 1);
		} else indexes = picked.has(index) ? [...picked].filter((item) => item !== index) : [...picked, index];
		if (!indexes.length) return clearSelection();
		setSelection({ targetKey, anchor, chars: new Set(indexes.map((item) => sourceBlocks[item].charIndex)) });
		focusHandle(event, indexes.includes(index) ? index : indexes[0]);
	};
	const hasPicks = picked.size > 0;
	react.useEffect(() => {
		// An undo can take the picked syllables away as well.
		if (selection && !hasPicks) clearSelection();
	}, [hasPicks]);
	const canClear = hasPicks && !drag;
	react.useEffect(() => {
		const strip = containerRef.current;
		const view = canClear ? strip?.ownerDocument?.defaultView : null;
		if (!view) return undefined;
		const onPointerDown = (event) => {
			const inStrip = strip.contains(event.target);
			if (inStrip && (event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest?.('[data-picked]'))) return;
			clearSelection();
		};
		// On the window, so it comes before the handlers that leave the preview or the editor.
		const onKeyDown = (event) => {
			if (event.key !== 'Escape' || isKeyboardShortcutComposition(event)) return;
			event.preventDefault();
			event.stopPropagation();
			clearSelection();
		};
		view.addEventListener('pointerdown', onPointerDown, true);
		view.addEventListener('keydown', onKeyDown, true);
		return () => {
			view.removeEventListener('pointerdown', onPointerDown, true);
			view.removeEventListener('keydown', onKeyDown, true);
		};
	}, [canClear]);
	// The browser also reports a click when a drag ends.
	const endedDrag = () => {
		const dragged = draggedRef.current;
		draggedRef.current = false;
		return dragged;
	};
	const commitMove = (move, base, delta) => {
		if (Math.abs(delta) < 0.001) return;
		if (move.kind === 'end') onSetEnd?.(base + delta, targetKey);
		else onShiftBlocks?.(getSyncInsightDragRuns(move).map(({ first, last }) => ({ start: sourceBlocks[first].firstIndex, end: sourceBlocks[last].lastIndex })), delta, targetKey, move.withEnd);
	};
	const startDrag = (kind, index, fromBody = false) => (event) => {
		if (event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();
		const rect = containerRef.current?.getBoundingClientRect?.();
		if (!editable || !rect || !(rect.width > 0)) return;
		const move = getMove(kind, index);
		const { bounds } = move;
		if (!(bounds.upper >= bounds.lower)) return;
		cancelDragRef.current?.();
		let current = { ...move, line, targetKey, base: bounds.base, delta: 0 };
		let held = fromBody || isPicking(event);
		draggedRef.current = false;
		// Shift = fine control (1/4 speed), from wherever the handle is when it is pressed.
		let from = { clientX: event.clientX, delta: 0, fine: Boolean(event.shiftKey) };
		setDrag(current);
		cancelDragRef.current = startSyncInsightDrag(event, {
			move: ({ clientX, shiftKey }) => {
				// This only tells a drag from a click. The move itself counts from where the press began.
				if (held && Math.abs(clientX - from.clientX) < SYNC_INSIGHT_DRAG_SLOP_PX) return;
				held = false;
				draggedRef.current = true;
				if (shiftKey !== from.fine) from = { clientX, delta: current.delta, fine: shiftKey };
				const raw = from.delta + (clientX - from.clientX) / rect.width * span * (shiftKey ? 0.25 : 1);
				current = { ...current, delta: Math.round(Math.max(bounds.lower, Math.min(bounds.upper, raw)) * 1000) / 1000 };
				setDrag(current);
			},
			finish: (completed) => {
				cancelDragRef.current = null;
				setDrag(null);
				if (completed) commitMove(move, current.base, current.delta);
				else draggedRef.current = true;
			}
		});
	};
	const handle = (key, kind, index, time) => {
		const hint = kind === 'end' ? T('dragEnd', 'Drag to set where the last syllable ends') : T('dragStart', "Drag to move this syllable's start (Shift = fine)");
		const move = getMove(kind, index);
		const { bounds } = move;
		const toMs = (sec) => Math.round(sec * 1000);
		const focused = focusedHandle === key;
		const highlighted = focused || (kind === 'start' && picked.has(index)) || (drag && drag.kind === kind && drag.index === index);
		return react.createElement('div', {
			key,
			role: 'slider',
			tabIndex: 0,
			'data-syllable': kind === 'start' ? index : undefined,
			'data-picked': kind === 'start' && picked.has(index) ? '' : undefined,
			'aria-label': `${blocks[index].text}: ${hint}`,
			'aria-valuemin': toMs(bounds.base + bounds.lower),
			'aria-valuemax': toMs(Number.isFinite(bounds.upper) ? bounds.base + bounds.upper : Math.max(time, windowEnd)),
			'aria-valuenow': toMs(time),
			'aria-valuetext': `${time.toFixed(3)}s`,
			title: hint,
			onPointerDown: startDrag(kind, index),
			onKeyDown: (event) => {
				const step = getSyncInsightSliderDelta(event, { step: 0.01, fine: 0.001, page: 0.1 });
				if (step === null || drag) return;
				event.preventDefault();
				event.stopPropagation();
				commitMove(move, bounds.base, Math.round(Math.max(bounds.lower, Math.min(bounds.upper, step)) * 1000) / 1000);
			},
			onFocus: () => setFocusedHandle(key),
			onBlur: () => setFocusedHandle(null),
			onClick: (event) => {
				event.stopPropagation();
				// The handles cover most of a narrow syllable, so they pick it as well.
				if (!endedDrag() && isPicking(event)) pickBlock(event, index);
				else if (picked.has(index)) focusHandle(event, index);
			},
			style: {
				position: 'absolute',
				top: '-3px',
				bottom: '-3px',
				left: left(time),
				width: '9px',
				marginLeft: '-4px',
				cursor: 'col-resize',
				zIndex: focused ? 4 : 3,
				touchAction: 'none',
				display: 'flex',
				justifyContent: 'center',
				// The row clips its overflow, so the focus mark is drawn by the bar inside.
				outline: 'none'
			}
		}, react.createElement('div', { style: { width: focused ? '5px' : '2px', height: '100%', borderRadius: '1px', background: highlighted ? 'var(--spice-text)' : 'rgba(255,255,255,0.35)' } }));
	};
	const lastIndex = blocks.length - 1;
	const lastEnd = lastIndex >= 0 ? blocks[lastIndex].end ?? blocks[lastIndex].displayEnd : 0;
	const dragTime = drag ? drag.base + drag.delta : null;
	const hasOtherReadings = Array.isArray(otherBlocks) && otherBlocks.some((item) => item.block.reading);
	const hasReadings = blocks.some((block) => block.reading) || hasOtherReadings;
	return react.createElement(
		'div',
		{
			ref: containerRef,
			onPointerDownCapture: () => { draggedRef.current = false; },
			onClick: (event) => {
				if (event.target.closest?.('button')) return;
				setSelection(null);
				if (!seekTo) return;
				const rect = event.currentTarget.getBoundingClientRect();
				if (!(rect.width > 0)) return;
				const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
				seekTo((windowStart + ratio * span) * 1000);
			},
			style: { position: 'relative', ...fill ? { flex: `1 0 ${hasReadings ? 40 : 30}px` } : { height: hasReadings ? '40px' : '30px' }, margin: '4px 0 6px', cursor: 'pointer' }
		},
		react.createElement(
			'div',
			{ style: { position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '4px' } },
			markers,
			Array.isArray(otherBlocks) && otherBlocks.map(({ lineIndex, block, end }, otherIndex) => {
				const name = block.reading ? `“${block.text}” (${block.reading})` : `“${block.text}”`;
				const label = `L${lineIndex + 1} ${name} ${formatSyncInsightSec(block.time)} → ${formatSyncInsightSec(end)}`;
				return react.createElement('button', {
					key: `other-${lineIndex}-${otherIndex}`,
					type: 'button',
					title: label,
					onClick: (event) => {
						event.stopPropagation();
						onSelectLine?.(lineIndex);
						seekTo(block.time * 1000 - 300);
					},
					style: {
						position: 'absolute',
						top: 0,
						bottom: 0,
						left: left(block.time),
						width: `max(3px, calc(${(end - block.time) / span * 100}% - 1px))`,
						padding: '0 3px',
						overflow: 'hidden',
						whiteSpace: 'nowrap',
						textOverflow: 'clip',
						fontSize: '11px',
						lineHeight: hasReadings ? '15px' : '28px',
						color: 'var(--spice-text)',
						background: 'rgba(255,255,255,0.06)',
						border: '1px solid rgba(255,255,255,0.18)',
						borderRadius: '4px',
						opacity: 0.72,
						cursor: 'pointer',
						textAlign: 'left',
						...hasReadings ? { display: 'flex', flexDirection: 'column', justifyContent: 'center' } : null,
						...SYNC_INSIGHT_FLAG_STYLES[block.flag] || null
					}
				}, hasReadings ? [
					react.createElement('span', { key: 'text', style: { overflow: 'hidden' } }, block.text),
					react.createElement('span', { key: 'reading', style: { overflow: 'hidden', fontSize: '10px', fontWeight: '700', color: 'var(--spice-subtext)' } }, block.reading || ' ')
				] : block.text);
			}),
			blocks.map((block, index) => {
				const end = block.end ?? block.displayEnd;
				const name = block.reading ? `“${block.text}” (${block.reading})` : `“${block.text}”`;
				const label = block.duration === null && block.end === null ? `${name} ${formatSyncInsightSec(block.time)} → ${T('openEndShort', 'no end set')}` : `${name} ${formatSyncInsightSec(block.time)} → ${formatSyncInsightSec(end)} (${formatSyncInsightMs(end - block.time)})`;
				const isPicked = picked.has(index);
				return react.createElement('button', {
					key: index,
					type: 'button',
					title: label,
					'aria-pressed': editable ? isPicked : undefined,
					'data-picked': isPicked ? '' : undefined,
					onPointerDown: isPicked ? startDrag('start', index, true) : undefined,
					// Shift would extend a text selection from wherever the last click was.
					onMouseDown: (event) => { if (isPicking(event)) event.preventDefault(); },
					onClick: (event) => {
						event.stopPropagation();
						if (endedDrag()) return isPicked && focusHandle(event, index);
						if (isPicking(event)) return pickBlock(event, index);
						if (isPicked) focusHandle(event, index);
						else setSelection(null);
						seekTo(block.time * 1000 - 300);
					},
					style: {
						position: 'absolute',
						top: 0,
						bottom: 0,
						left: left(block.time),
						width: `max(3px, calc(${(end - block.time) / span * 100}% - 1px))`,
						padding: '0 3px',
						overflow: 'hidden',
						whiteSpace: 'nowrap',
						textOverflow: 'clip',
						fontSize: '11px',
						lineHeight: hasReadings ? '15px' : '28px',
						color: 'var(--spice-text)',
						background: TOSS_BLUE_SOFT,
						border: `1px solid ${TOSS_BLUE_BORDER}`,
						borderRadius: '4px',
						cursor: 'pointer',
						textAlign: 'left',
						...hasReadings ? { display: 'flex', flexDirection: 'column', justifyContent: 'center' } : null,
						...SYNC_INSIGHT_FLAG_STYLES[block.flag] || null,
						...isPicked ? { background: TOSS_BLUE_PICKED, boxShadow: `inset 0 0 0 1px ${TOSS_BLUE}`, cursor: 'col-resize', touchAction: 'none' } : null
					}
				}, hasReadings ? [
					react.createElement('span', { key: 'text', style: { overflow: 'hidden' } }, block.text),
					react.createElement('span', { key: 'reading', style: { overflow: 'hidden', fontSize: '10px', fontWeight: '700', color: 'var(--spice-subtext)' } }, block.reading || ' ')
				] : block.text);
			}),
			editable && blocks.map((block, index) => handle(`start-${index}`, 'start', index, block.time)),
			editable && canSetEnd && handle('end', 'end', lastIndex, lastEnd),
			react.createElement(SyncInsightPlayhead, { react, getPlayer, windowStart, windowEnd })
		),
		drag && react.createElement('div', {
			style: { position: 'absolute', top: '-18px', left: left(dragTime), transform: 'translateX(-50%)', zIndex: 5, padding: '0 4px', borderRadius: '4px', background: 'var(--iv-sync-bg)', fontSize: '10.5px', fontWeight: '800', whiteSpace: 'nowrap', color: 'var(--spice-text)', fontVariantNumeric: 'tabular-nums', pointerEvents: 'none' }
		}, `${formatSyncInsightSec(dragTime)} (${drag.delta >= 0 ? '+' : ''}${formatSyncInsightMs(drag.delta)})`)
	);
};
const SYNC_INSIGHT_ROW_LABEL_PX = 30;
const SyncInsightTimelineViewport = ({ react, i18n, windowStart, windowEnd, durationMs, labelOffsetPx, onWindowChange, onSeek, fill, children }) => {
	const viewportRef = react.useRef(null);
	const stateRef = react.useRef({ windowStart, windowEnd, durationMs, onWindowChange });
	stateRef.current = { windowStart, windowEnd, durationMs, onWindowChange };
	react.useEffect(() => {
		const node = viewportRef.current;
		if (!node) return undefined;
		const onWheel = (event) => {
			const { windowStart: ws, windowEnd: we, durationMs: dur, onWindowChange: update } = stateRef.current;
			if (!update || !(we > ws)) return;
			const limitSec = Number(dur) > 0 ? Number(dur) / 1000 : Infinity;
			const span = we - ws;
			const rect = node.getBoundingClientRect();
			const width = rect.width || 1;
			if (event.ctrlKey || event.metaKey) {
				event.preventDefault();
				event.stopPropagation();
				if (!event.deltaY) return;
				const clampedDelta = Math.max(-120, Math.min(120, event.deltaY));
				const factor = Math.exp(clampedDelta * 0.003);
				const minSec = Math.min(SYNC_LOOP_MIN_MS / 1000, limitSec);
				const nextSpan = Math.max(minSec, Math.min(limitSec, span * factor));
				const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / width));
				const anchor = ws + ratio * span;
				let nextStart = Math.max(0, anchor - ratio * nextSpan);
				let nextEnd = nextStart + nextSpan;
				if (nextEnd > limitSec) {
					nextEnd = limitSec;
					nextStart = Math.max(0, nextEnd - nextSpan);
				}
				update(nextStart * 1000, nextEnd * 1000);
				return;
			}
			const deltaPx = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
			if (!deltaPx) return;
			event.preventDefault();
			event.stopPropagation();
			const deltaSec = deltaPx / width * span * 0.85;
			let nextStart = ws + deltaSec;
			if (nextStart < 0) nextStart = 0;
			if (Number.isFinite(limitSec) && nextStart + span > limitSec) nextStart = Math.max(0, limitSec - span);
			update(nextStart * 1000, (nextStart + span) * 1000);
		};
		node.addEventListener('wheel', onWheel, { passive: false, capture: true });
		return () => node.removeEventListener('wheel', onWheel, { capture: true });
	}, []);
	const span = windowEnd - windowStart;
	const ticks = [0, 0.25, 0.5, 0.75, 1];
	const getTimeAt = (ratio) => stateRef.current.windowStart + ratio * (stateRef.current.windowEnd - stateRef.current.windowStart);
	return react.createElement(
		'div',
		{ ref: viewportRef, style: { position: 'relative', ...fill ? { flex: '1 0 auto', display: 'flex', flexDirection: 'column' } : null } },
		react.createElement(
			'div',
			{
				onPointerDown: (event) => startSyncInsightScrub(event, onSeek, getTimeAt),
				title: syncInsightText(i18n, 'syncCreator.timing.rulerHint', 'Click or drag to seek. Scroll to pan. Ctrl/Cmd + scroll to zoom.'),
				style: {
					position: 'relative',
					flex: 'none',
					height: '16px',
					marginLeft: labelOffsetPx ? `${labelOffsetPx}px` : 0,
					marginBottom: '2px',
					borderBottom: `1px solid ${TOSS_BORDER}`,
					cursor: 'pointer',
					userSelect: 'none',
					fontSize: '9.5px',
					color: 'var(--spice-subtext)',
					fontVariantNumeric: 'tabular-nums'
				}
			},
			ticks.map((ratio) => react.createElement(
				'span',
				{
					key: ratio,
					style: {
						position: 'absolute',
						left: `${ratio * 100}%`,
						bottom: '2px',
						transform: ratio === 0 ? 'none' : ratio === 1 ? 'translateX(-100%)' : 'translateX(-50%)',
						whiteSpace: 'nowrap',
						pointerEvents: 'none'
					}
				},
				formatSyncLoopTime((windowStart + ratio * span) * 1000)
			))
		),
		children
	);
};
const getSyncInsightLinePreviewText = (entry, fullChars) => {
	if (!entry || !Array.isArray(fullChars)) return '';
	const parts = [];
	for (const target of entry.targets || []) {
		const text = (target.indexes || []).map((index) => fullChars[index] || '').join('').trim();
		if (text) parts.push(text);
	}
	return parts.join(' / ').replace(/\s+/g, ' ').trim();
};
const collectVisibleOtherBlocks = (model, activeLineIndex, windowStart, windowEnd, readingCtx) => {
	if (!Array.isArray(model?.timed) || !(windowEnd > windowStart)) return [];
	const result = [];
	for (const entry of model.timed) {
		if (entry.lineIndex === activeLineIndex || !entry.span) continue;
		if (entry.span.end < windowStart || entry.span.start > windowEnd) continue;
		const readings = readingCtx ? buildSyncInsightReadingMap(readingCtx.pronunciationSource, readingCtx.lyricDocument, entry.lineIndex, readingCtx.findMergedOwnerLineIndex) : null;
		for (const target of entry.targets || []) {
			if (!target.times) continue;
			const blocks = buildSyncInsightRowBlocks(model, target, entry.next, readings);
			for (const block of blocks) {
				const end = block.end ?? block.displayEnd ?? block.time + 0.1;
				if (end < windowStart || block.time > windowEnd) continue;
				result.push({ lineIndex: entry.lineIndex, block, end });
			}
		}
	}
	return result;
};
const renderSyncCreatorTimingPanel = ({ react, i18n, styles: s, lyricsText, view, model, readingCtx, windowRange, durationMs, trackUri, getPlayer, seekTo, edit, onSelectPart, onSelectLine, onWindowChange, resize }) => {
	if (!lyricsText || !view) return null;
	const collapsed = resize?.collapsed === true;
	// At a chosen height the syllable rows and the audio lane share the extra space; otherwise the content sets the height.
	const height = collapsed ? null : resize?.height ?? null;
	const fill = height !== null;
	const T = (key, fallback, values) => syncInsightText(i18n, `syncCreator.timing.${key}`, fallback, values);
	const { rows, gapBefore, duration, gapAfter, prev, next, span } = view;
	const rangeValid = windowRange && Number.isFinite(windowRange.start) && Number.isFinite(windowRange.end) && windowRange.end > windowRange.start;
	const windowStart = rangeValid ? windowRange.start / 1000 : view.windowStart;
	const windowEnd = rangeValid ? windowRange.end / 1000 : view.windowEnd;
	const multi = rows.length > 1;
	const anyBlocks = rows.some((row) => row.blocks.length > 0);
	const hasWindow = windowStart !== null && windowEnd !== null && windowEnd > windowStart;
	const span2 = hasWindow ? windowEnd - windowStart : 1;
	const left = (time) => `${(time - windowStart) / span2 * 100}%`;
	const otherBlocks = !collapsed && hasWindow && span2 <= SYNC_INSIGHT_SYLLABLE_WINDOW_SEC ? collectVisibleOtherBlocks(model, view.lineIndex, windowStart, windowEnd, readingCtx) : [];
	const readout = (label, value, warnNegative) => react.createElement(
		'span',
		{ style: { whiteSpace: 'nowrap' } },
		react.createElement('span', { style: { color: 'var(--spice-subtext)' } }, `${label} `),
		react.createElement('span', { style: { fontWeight: '800', color: warnNegative && value !== null && value < -SYNC_INSIGHT_OVERLAP_SEC ? TOSS_RED : 'var(--spice-text)' } }, value === null ? '—' : formatSyncInsightSec(value))
	);
	const marker = (key, time, label) => hasWindow && time >= windowStart && time <= windowEnd && react.createElement('div', {
		key,
		title: label,
		style: { position: 'absolute', top: '-4px', bottom: '-4px', left: left(time), width: 0, borderLeft: '1px dashed rgba(255,255,255,0.45)', pointerEvents: 'none' }
	});
	return react.createElement(
		'div',
		{
			ref: resize?.panelRef,
			className: 'sync-creator-section sync-creator-timing-section',
			onClickCapture: releaseSyncInsightClickFocus,
			style: { ...s.panel, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', flex: '0 1 auto', minHeight: 0, borderTop: `1px solid ${TOSS_BORDER}`, borderBottom: 'none', padding: resize ? 0 : '10px 0 0' }
		},
		resize && !collapsed && renderSyncCreatorResizeHandle({
			react, styles: s, className: 'sync-creator-timing-resize-handle',
			label: syncInsightText(i18n, 'syncCreator.timingPanelResize', 'Resize line timing panel'),
			title: syncInsightText(i18n, 'syncCreator.timingPanelResizeHint', 'Drag up or down to resize. Double-click to reset.'),
			handleProps: resize.handleProps
		}),
		react.createElement('div', { style: { flex: '0 1 auto', minHeight: 0, overflowY: 'auto', overflowX: 'hidden' } }, react.createElement('div', {
			className: 'sync-creator-timing-content',
			// A minimum, so contents that need more than the chosen height still show in full.
			style: { boxSizing: 'border-box', padding: collapsed ? '10px 18px' : '1px 18px 12px', ...fill ? { minHeight: `${Math.round(height) - RESIZE_HANDLE_HEIGHT - 1}px`, display: 'flex', flexDirection: 'column' } : null }
		},
		react.createElement(
			'button',
			{
				type: 'button',
				onClick: resize?.toggleCollapsed,
				'aria-expanded': !collapsed,
				style: { ...s.panelTitle, flex: 'none', display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap', width: '100%', marginBottom: collapsed ? 0 : '10px', padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' }
			},
			react.createElement('span', { style: { flex: 1 } }, T('title', 'Line timing')),
			react.createElement(
				'span',
				{ style: { display: 'flex', gap: '12px', fontSize: '11px', fontWeight: '400', fontVariantNumeric: 'tabular-nums', flexWrap: 'wrap' } },
				readout(T('gapBefore', '← gap'), gapBefore, true),
				readout(span?.explicitEnd === false ? T('durationOpen', 'line ≥') : T('duration', 'line'), duration, false),
				readout(T('gapAfter', 'gap →'), gapAfter, true)
			),
			react.createElement('span', { style: { fontSize: '10px', color: 'var(--spice-subtext)' } }, collapsed ? '▸' : '▾')
		),
		!collapsed && (!hasWindow ? react.createElement('div', { style: { fontSize: '11.5px', color: 'var(--spice-subtext)' } }, T('noTiming', 'Not synced yet.')) : react.createElement(
			react.Fragment,
			null,
			react.createElement(
				SyncInsightTimelineViewport,
				{ react, i18n, windowStart, windowEnd, durationMs, labelOffsetPx: multi ? SYNC_INSIGHT_ROW_LABEL_PX : 0, onWindowChange, onSeek: seekTo, fill },
				Array.isArray(model?.timed) && model.timed.length > 0 && react.createElement(
					'div',
					{
						onClick: (event) => {
							if (!seekTo || event.target.closest?.('button')) return;
							const rect = event.currentTarget.getBoundingClientRect();
							if (!(rect.width > 0)) return;
							const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
							seekTo((windowStart + ratio * span2) * 1000);
						},
						style: {
							position: 'relative',
							flex: 'none',
							height: '22px',
							marginLeft: multi ? `${SYNC_INSIGHT_ROW_LABEL_PX}px` : 0,
							marginTop: '4px',
							marginBottom: '2px',
							overflow: 'hidden',
							borderRadius: '4px',
							background: 'rgba(255,255,255,0.025)',
							cursor: 'pointer'
						}
					},
					model.timed.filter((entry) => entry.span && entry.span.end >= windowStart && entry.span.start <= windowEnd).map((entry) => {
						const isActive = entry.lineIndex === view.lineIndex;
						const start = entry.span.start;
						const end = Math.max(start + 0.05, entry.span.end);
						const text = getSyncInsightLinePreviewText(entry, model.fullChars);
						const label = text ? `L${entry.lineIndex + 1} ${text}` : `L${entry.lineIndex + 1}`;
						return react.createElement('button', {
							key: `all-line-${entry.lineIndex}`,
							type: 'button',
							title: `${label} (${formatSyncInsightSec(start)} → ${formatSyncInsightSec(end)})`,
							onClick: (event) => {
								event.stopPropagation();
								onSelectLine?.(entry.lineIndex);
							},
							style: {
								position: 'absolute',
								top: '1px',
								bottom: '1px',
								left: left(start),
								width: `max(4px, calc(${(end - start) / span2 * 100}% - 1px))`,
								padding: '0 4px',
								overflow: 'hidden',
								whiteSpace: 'nowrap',
								textOverflow: 'ellipsis',
								fontSize: '10px',
								lineHeight: '18px',
								fontWeight: isActive ? '800' : '600',
								color: isActive ? 'var(--spice-text)' : 'var(--spice-subtext)',
								background: isActive ? TOSS_BLUE_SOFT : 'rgba(255,255,255,0.07)',
								border: `1px solid ${isActive ? TOSS_BLUE_BORDER : 'rgba(255,255,255,0.16)'}`,
								borderRadius: '4px',
								cursor: 'pointer',
								textAlign: 'left'
							}
						}, label);
					}),
					react.createElement(SyncInsightPlayhead, { react, getPlayer, windowStart, windowEnd })
				),
				rows.map((row) => {
					const strip = row.blocks.length > 0 || (row.active && otherBlocks.length > 0) ? react.createElement(SyncInsightTimingStrip, {
						react,
						i18n,
						blocks: row.blocks,
						otherBlocks: row.active ? otherBlocks : null,
						windowStart,
						windowEnd,
						markers: [
							prev && marker('prev', prev.span.end, T('prevEnd', 'Line {line} ends', { line: prev.lineIndex + 1 })),
							next && marker('next', next.span.start, T('nextStart', 'Line {line} starts', { line: next.lineIndex + 1 }))
						],
						getPlayer,
						seekTo,
						onSelectLine,
						editable: row.active && Boolean(edit?.editable) && row.blocks.length > 0,
						canSetEnd: row.canSetEnd,
						targetKey: edit?.targetKey,
						line: edit?.line,
						onShiftBlocks: edit?.shiftBlockStarts,
						onSetEnd: edit?.setLineEnd,
						fill
					}) : react.createElement('div', { style: { fontSize: '11.5px', color: 'var(--spice-subtext)', margin: '4px 0 6px', lineHeight: '30px' } }, multi ? T('partNotSynced', 'This vocal part has no timing yet.') : T('noTimingYet', 'Not synced yet — audio around where it should start:'));
					if (!multi) return react.createElement(react.Fragment, { key: `line-${trackUri}-${view.lineIndex}` }, strip);
					return react.createElement(
						'div',
						{ key: `line-${trackUri}-${view.lineIndex}-part-${row.id}`, style: { display: 'flex', alignItems: 'center', gap: 0, opacity: row.active ? 1 : 0.5, ...fill ? { flex: '1 0 auto' } : null } },
						react.createElement('button', {
							type: 'button',
							title: row.active ? T('partActive', 'Vocal part {part} (editing)', { part: row.label }) : T('partSelect', 'Edit vocal part {part}', { part: row.label }),
							'aria-pressed': row.active,
							onClick: () => onSelectPart?.(row.id),
							style: {
								flex: 'none',
								width: `${SYNC_INSIGHT_ROW_LABEL_PX - 6}px`,
								height: '24px',
								marginRight: '6px',
								borderRadius: '6px',
								border: `1px solid ${row.active ? TOSS_BLUE_BORDER : TOSS_BORDER}`,
								background: row.active ? TOSS_BLUE_SOFT : 'transparent',
								color: 'var(--spice-text)',
								fontSize: '11px',
								fontWeight: '800',
								cursor: 'pointer',
								padding: 0
							}
						}, row.label),
						react.createElement('div', { style: { flex: 1, minWidth: 0, ...fill ? { alignSelf: 'stretch', display: 'flex', flexDirection: 'column' } : null } }, strip)
					);
				}),
				react.createElement(
					SyncInsightAudioLane,
					{
						react,
						i18n,
						trackUri,
						windowStart,
						windowEnd,
						fill,
						onPointerDown: (event) => startSyncInsightScrub(event, seekTo, (ratio) => windowStart + ratio * span2),
						style: { position: 'relative', marginLeft: multi ? `${SYNC_INSIGHT_ROW_LABEL_PX}px` : 0, cursor: 'pointer' }
					},
					!anyBlocks && react.createElement(SyncInsightPlayhead, { react, getPlayer, windowStart, windowEnd })
				)
			),
			react.createElement(
				'div',
				{ style: { flex: 'none', display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '6px', fontSize: '10.5px', color: 'var(--spice-subtext)' } },
				react.createElement('span', null, react.createElement('span', { style: { color: TOSS_RED } }, '■ '), T('legendShort', '< 40ms')),
				react.createElement('span', null, react.createElement('span', { style: { color: SYNC_INSIGHT_WARN } }, '■ '), T('legendLong', '> 2.5s')),
				react.createElement('span', null, '⬚ ', T('legendOpen', 'no end set')),
				react.createElement('span', null, '┆ ', T('legendNeighbours', 'neighbour lines')),
				edit?.editable && react.createElement('span', null, '⧉ ', T('legendSelect', 'Ctrl/Cmd/Shift + click: select several to move together'))
			)
		))))
	);
};

export {
	SyncCreatorLoopBar,
	SyncInsightPlayhead,
	applySyncInsightDragPreview,
	buildSyncInsightBlocks,
	buildSyncInsightModel,
	buildSyncInsightReadingMap,
	collectSyncHealthIssues,
	formatSyncLoopTime,
	getSyncInsightCurrentView,
	getSyncInsightDragBounds,
	getSyncLoopAutoRange,
	releaseSyncInsightClickFocus,
	renderSyncCreatorHealthPanel,
	renderSyncCreatorTimingPanel,
	syncInsightText,
	updateSyncInsightEditTarget,
	useSyncCreatorTimingInsights,
};
