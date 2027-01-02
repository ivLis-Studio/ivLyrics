import {
    areSyncCreatorParallelRangesEqual, hasReusableSyncCreatorParallelChars, preserveSyncCreatorParallelTimingRuns,
} from "./parallelTiming.mjs";
import { followSyncCreatorLastCharShift, shiftSyncCreatorSelectionTimes } from "./selectionTiming.mjs";
import { isFiniteSyncCreatorTime, roundSyncCreatorTime, SYNC_CREATOR_MIN_SEQUENTIAL_STEP_SEC } from "./timingGranularity.mjs";

export const collectSyncCreatorLineTimes = (line) => {
	const times = [];
	const appendTimes = (values) => {
		if (!Array.isArray(values)) return;
		values.forEach((value) => {
			if (typeof value === 'number' && Number.isFinite(value)) {
				times.push(value);
			}
		});
	};

	appendTimes(line?.chars);
	if (Array.isArray(line?.parallel?.parts)) {
		line.parallel.parts.forEach(part => appendTimes(part?.chars));
	}

	return times;
};

// The whole song moves together, so its earliest mark limits an earlier shift.
export function boundSyncCreatorGlobalOffset(data, deltaMs) {
	if (deltaMs >= 0) return deltaMs;
	let firstTime = Infinity;
	for (const line of data?.lines || []) {
		for (const time of collectSyncCreatorLineTimes(line)) firstTime = Math.min(firstTime, time);
	}
	if (!Number.isFinite(firstTime)) return deltaMs;
	return Math.max(deltaMs, -Math.max(0, Math.round(firstTime * 1000))) || 0;
}

export function shiftSyncCreatorGlobalTiming(prev, requestedDeltaMs) {
	const deltaMs = boundSyncCreatorGlobalOffset(prev, requestedDeltaMs);
	if (!deltaMs) return prev;
	const deltaSec = deltaMs / 1000;
	const shiftHeldEnd = (target) => (isFiniteSyncCreatorTime(target?.lastCharEnd)
		? { lastCharEnd: Math.round((target.lastCharEnd + deltaSec) * 1000) / 1000 }
		: {});

	if (!prev || !prev.lines) return prev;
	return {
		...prev,
		lines: prev.lines.map(line => ({
			...line,
			chars: line.chars.map(t => Math.round((t + deltaSec) * 1000) / 1000),
			...shiftHeldEnd(line),
			parallel: line.parallel ? {
				...line.parallel,
				parts: Array.isArray(line.parallel.parts)
					? line.parallel.parts.map(part => ({
						...part,
						chars: Array.isArray(part.chars)
							? part.chars.map(t => Math.round((t + deltaSec) * 1000) / 1000)
							: part.chars,
						...shiftHeldEnd(part)
					}))
					: line.parallel.parts
			} : line.parallel
		}))
	};
}

export function readSyncCreatorOffsetPart(line, { currentParallelTemplate, activeParallelPart, mergeSyncCreatorParallelTemplate }) {
	const parallel = mergeSyncCreatorParallelTemplate(currentParallelTemplate, line);
	const part = parallel?.parts?.find(entry => entry.id === activeParallelPart.id
		&& areSyncCreatorParallelRangesEqual(entry.ranges, activeParallelPart.ranges));
	return part && hasReusableSyncCreatorParallelChars(activeParallelPart, part) ? { parallel, part } : null;
}

// A line whose split was removed still stores its vocals, and their marks are
// the ones it shows. Move the marks there, or the next read would undo the edit.
function shiftJoinedLineSelection(line, selectionRange, deltaSec, refreshSyncCreatorLineCharsFromParallel) {
	const { chars } = refreshSyncCreatorLineCharsFromParallel(line);
	// Joined marks are made sequential for display. An overlapping voice can
	// start earlier, so bound the shared move by the actual marks it edits.
	const owners = new Map();
	for (const part of line.parallel.parts) {
		if (!hasReusableSyncCreatorParallelChars(part, part)) continue;
		let charIndex = 0;
		for (const range of part.ranges) {
			for (let index = range.start; index <= range.end; index++, charIndex++) {
				const offset = index - line.start;
				if (offset < selectionRange.start || offset > selectionRange.end || owners.has(offset)) continue;
				owners.set(offset, { part, charIndex });
				deltaSec = Math.max(deltaSec, -part.chars[charIndex]);
			}
		}
	}
	const shifted = shiftSyncCreatorSelectionTimes(
		chars, selectionRange.start, selectionRange.end, deltaSec, SYNC_CREATOR_MIN_SEQUENTIAL_STEP_SEC
	);
	if (!shifted.ok) return line;
	const updates = new Map();
	for (const [offset, { part, charIndex }] of owners) {
		if (!updates.has(part)) updates.set(part, [...part.chars]);
		const times = updates.get(part);
		times[charIndex] = roundSyncCreatorTime(times[charIndex] + (shifted.times[offset] - chars[offset]));
	}
	const parts = line.parallel.parts.map((part) => {
		const times = updates.get(part);
		if (!times) return part;
		return { ...part, chars: times, ...followSyncCreatorLastCharShift(part, part.chars, times) };
	});
	return refreshSyncCreatorLineCharsFromParallel({
		...line, chars: shifted.times, ...followSyncCreatorLastCharShift(line, chars, shifted.times),
		parallel: { ...line.parallel, parts },
	});
}

export function shiftSyncCreatorSelectedTiming(prev, {
	deltaMs, selectionRange, currentLineStart, currentParallelTemplate, activeParallelPart,
}, { mergeSyncCreatorParallelTemplate, refreshSyncCreatorLineCharsFromParallel, clipSyncCreatorLineToBounds }) {
	if (!prev || !Array.isArray(prev.lines)) return prev;
	const targetIndex = prev.lines.findIndex(line => line.start === currentLineStart);
	if (targetIndex < 0) return prev;
	const sourceLine = prev.lines[targetIndex];
	if (!activeParallelPart) {
		// A single stored vocal does not replace the line's own marks.
		if (sourceLine.parallel?.parts?.length > 1) {
			const shiftedLine = shiftJoinedLineSelection(sourceLine, selectionRange, deltaMs / 1000, refreshSyncCreatorLineCharsFromParallel);
			return shiftedLine === sourceLine ? prev
				: { ...prev, lines: prev.lines.map((line, index) => index === targetIndex ? shiftedLine : line) };
		}
		const shifted = shiftSyncCreatorSelectionTimes(
			sourceLine.chars, selectionRange.start, selectionRange.end,
			deltaMs / 1000, SYNC_CREATOR_MIN_SEQUENTIAL_STEP_SEC
		);
		if (!shifted.ok) return prev;
		return {
			...prev,
			lines: prev.lines.map((line, index) => index === targetIndex
				? { ...line, chars: shifted.times, ...followSyncCreatorLastCharShift(line, sourceLine.chars, shifted.times) }
				: line)
		};
	}
	// The shift lands on the active part's chars and the merged row is
	// rebuilt from the updater's current data, never a stale render's.
	const target = readSyncCreatorOffsetPart(sourceLine, { currentParallelTemplate, activeParallelPart, mergeSyncCreatorParallelTemplate });
	if (!target) return prev;
	const { parallel, part: targetPart } = target;
	const shiftedPart = shiftSyncCreatorSelectionTimes(
		targetPart.chars, selectionRange.start, selectionRange.end,
		deltaMs / 1000, SYNC_CREATOR_MIN_SEQUENTIAL_STEP_SEC
	);
	if (!shiftedPart.ok) return prev;
	return {
		...prev,
		lines: prev.lines.map((line, index) => index === targetIndex
			? refreshSyncCreatorLineCharsFromParallel(clipSyncCreatorLineToBounds({
				...sourceLine,
				parallel: preserveSyncCreatorParallelTimingRuns({
					...parallel,
					parts: parallel.parts.map(part => part === targetPart
						? { ...part, chars: shiftedPart.times, ...followSyncCreatorLastCharShift(part, targetPart.chars, shiftedPart.times) }
						: part)
				})
			}))
			: line)
	};
}

export function shiftSyncCreatorLineTiming(prev, {
	requestedDeltaSec, currentLineStart, currentParallelTemplate, activeParallelPart,
}, { mergeSyncCreatorParallelTemplate, refreshSyncCreatorLineCharsFromParallel, clipSyncCreatorLineToBounds }) {
	if (!prev || !Array.isArray(prev.lines) || !Number.isInteger(currentLineStart)) return prev;

	const targetIndex = prev.lines.findIndex(line => line.start === currentLineStart);
	if (targetIndex < 0) return prev;

	const sourceLine = prev.lines[targetIndex];
	// currentLineIndex is the ORIGINAL source row, shared by all vocals.
	// Rebuild from the updater's current data, never a stale render's chars.
	const parallel = activeParallelPart
		? mergeSyncCreatorParallelTemplate(currentParallelTemplate, sourceLine)
		: null;
	const targetPart = parallel?.parts?.find(part => part.id === activeParallelPart.id
		&& areSyncCreatorParallelRangesEqual(part.ranges, activeParallelPart.ranges));
	if (activeParallelPart && !hasReusableSyncCreatorParallelChars(activeParallelPart, targetPart)) return prev;
	const targetLine = parallel ? { ...sourceLine, parallel } : sourceLine;
	const targetTimes = targetPart ? collectSyncCreatorLineTimes(targetPart) : collectSyncCreatorLineTimes(targetLine);
	if (targetTimes.length === 0) return prev;

	const firstTime = Math.min(...targetTimes);
	// Bound only the selected timing target at the start of the track.
	const boundedDeltaSec = Math.max(requestedDeltaSec, -firstTime);
	if ((requestedDeltaSec > 0 && boundedDeltaSec <= 0) || (requestedDeltaSec < 0 && boundedDeltaSec >= 0)) return prev;
	if (!Number.isFinite(boundedDeltaSec) || Math.abs(boundedDeltaSec) < 0.0005) return prev;

	const shiftTimes = (values) => Array.isArray(values)
		? values.map(time => (
			typeof time === 'number' && Number.isFinite(time)
				? roundSyncCreatorTime(Math.max(0, time + boundedDeltaSec))
				: time
		))
		: values;
	const shiftTarget = (target) => {
		const chars = shiftTimes(target.chars);
		return { ...target, chars, ...followSyncCreatorLastCharShift(target, target.chars, chars) };
	};
	const shiftLine = (line) => ({
		...shiftTarget(line),
		parallel: line.parallel ? {
			...line.parallel,
			parts: Array.isArray(line.parallel.parts)
				? line.parallel.parts.map(shiftTarget)
				: line.parallel.parts
		} : line.parallel
	});
	const shiftedLine = targetPart
		// The displayed row can include merged lyrics that the saved row
		// does not cover yet; only the saved row's parts are written back.
		? refreshSyncCreatorLineCharsFromParallel(clipSyncCreatorLineToBounds({
			...targetLine,
			parallel: preserveSyncCreatorParallelTimingRuns({
				...parallel,
				parts: parallel.parts.map(part => part === targetPart ? shiftTarget(part) : part)
			})
		}))
		: shiftLine(targetLine);

	return {
		...prev,
		lines: prev.lines.map((line, index) => index === targetIndex ? shiftedLine : line)
	};
}
