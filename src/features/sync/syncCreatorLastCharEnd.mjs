import { areSyncCreatorParallelRangesEqual, findSyncCreatorTailPart, getSyncCreatorPartEnd } from './parallelTiming.mjs';
import {
	countSyncCreatorRangeChars, decodeSyncCreatorCompactTiming, isFiniteSyncCreatorTime, roundSyncCreatorTime,
} from './timingGranularity.mjs';
import { SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC } from './timingValidation.mjs';

const matchesPart = (candidate, part) =>
	candidate.id === part.id && areSyncCreatorParallelRangesEqual(candidate.ranges, part.ranges);

// While recording, the editor moves on with the mark of the last letter, before
// a held letter ends. Until the next input, "End now" still means that vocal.
export function getSyncCreatorHeldVocal(completed, { currentLineIndex, activeParallelTargetId, hasInput }) {
	if (!completed || hasInput || completed.nextLineIndex !== currentLineIndex) return null;
	return completed.nextPartId && completed.nextPartId !== activeParallelTargetId ? null : completed;
}

export function createSyncCreatorLastCharEnd({
	currentExistingLineData, currentLineStart, activeParallelPart, getSyncCreatorRejoinedLineChars,
	canStartOperation, claimSessionForLocalEditing, setSyncData, toast: Toast, i18n: I18n,
}) {
	// Held end of the current target's last character (lastCharEnd): a final note
	// that lasts longer than the natural last-character duration.
	// A rejoined line can still store its vocals, and then the last one keeps the held end.
	const getTargetPart = line => activeParallelPart || findSyncCreatorTailPart(line?.parallel?.parts);
	const getCurrentLastCharEndInfo = () => {
		const line = currentExistingLineData;
		if (!line) return null;
		const targetPart = getTargetPart(line);
		// The line's last character is not recorded yet, so a held end would land on an earlier vocal.
		if (!activeParallelPart && line.parallel?.parts?.some(part => getSyncCreatorPartEnd(part) > getSyncCreatorPartEnd(targetPart))) return null;
		const target = targetPart
			? line.parallel?.parts?.find(part => matchesPart(part, targetPart))
			: line;
		if (!target) return null;
		const times = targetPart
			? decodeSyncCreatorCompactTiming(target, countSyncCreatorRangeChars(target.ranges))?.chars
			: getSyncCreatorRejoinedLineChars(decodeSyncCreatorCompactTiming(line, Number(line.end) - Number(line.start) + 1));
		const lastTime = Array.isArray(times) ? times[times.length - 1] : null;
		if (!isFiniteSyncCreatorTime(lastTime)) return null;
		return { lastTime, value: isFiniteSyncCreatorTime(target.lastCharEnd) ? target.lastCharEnd : null };
	};
	const setCurrentLastCharEnd = (nextValue) => {
		if (!canStartOperation()) return false;
		const info = getCurrentLastCharEndInfo();
		if (!info) return false;
		if (nextValue !== null && (!isFiniteSyncCreatorTime(nextValue) || nextValue <= info.lastTime
			|| nextValue > info.lastTime + SYNC_CREATOR_MAX_LAST_CHAR_HOLD_SEC)) {
			Toast.error(I18n.t('syncCreator.lastCharEnd.invalid'));
			return false;
		}
		claimSessionForLocalEditing();
		const lineStart = currentLineStart;
		const apply = (target) => {
			const next = { ...target };
			if (nextValue === null) delete next.lastCharEnd;
			else next.lastCharEnd = roundSyncCreatorTime(nextValue);
			return next;
		};
		setSyncData(prev => {
			if (!prev || !Array.isArray(prev.lines)) return prev;
			return {
				...prev,
				lines: prev.lines.map(line => {
					if (line.start !== lineStart) return line;
					const part = getTargetPart(line);
					if (!part) return apply(line);
					if (!Array.isArray(line.parallel?.parts)) return line;
					return {
						...line,
						parallel: {
							...line.parallel,
							parts: line.parallel.parts.map(item => (
								matchesPart(item, part) ? apply(item) : item
							))
						}
					};
				})
			};
		});
		return true;
	};
	return { getCurrentLastCharEndInfo, setCurrentLastCharEnd };
}
