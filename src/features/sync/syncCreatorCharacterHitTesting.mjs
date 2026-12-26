import { getSyncCreatorCharIndexFromCodeUnitOffset, splitSyncCreatorLetters } from './syncCreatorLyricText.mjs';

const TEXT_NODE = 3;
const SHOW_TEXT = 4;

function getTextOffset(document, element, node, offset) {
	if (node?.nodeType !== TEXT_NODE || !element.contains(node)) return null;
	const walker = document.createTreeWalker(element, SHOW_TEXT);
	let totalOffset = 0;
	for (let textNode = walker.nextNode(); textNode; textNode = walker.nextNode()) {
		// Separators are drawn between the lyric's own text and are not part of it.
		const isSeparator = textNode.parentElement?.getAttribute('aria-hidden') === 'true';
		if (textNode === node) return totalOffset + (isSeparator ? 0 : offset);
		if (!isSeparator) totalOffset += textNode.nodeValue?.length || 0;
	}
	return null;
}

// The caret sits at the nearer edge of a letter, so in its second half the
// caret is already at the next one. Step back when the pointer is still on it.
function getPointedOffset(document, node, offset, clientX) {
	if (node?.nodeType !== TEXT_NODE || !(offset > 0)) return offset;
	const previous = splitSyncCreatorLetters(node.nodeValue.slice(0, offset)).at(-1);
	const range = document.createRange();
	range.setStart(node, offset - previous.length);
	range.setEnd(node, offset);
	const rect = range.getBoundingClientRect();
	return rect.width > 0 && clientX >= rect.left && clientX <= rect.right ? offset - previous.length : offset;
}

function getTextRunIndex(document, element, charCount, codeUnitOffsets, isRtl, clientX, clientY) {
	const readOffset = (node, offset) => (
		getTextOffset(document, element, node, getPointedOffset(document, node, offset || 0, clientX))
	);
	const caret = typeof document.caretPositionFromPoint === 'function'
		? document.caretPositionFromPoint(clientX, clientY)
		: null;
	let offset = readOffset(caret?.offsetNode, caret?.offset);
	if (offset === null && typeof document.caretRangeFromPoint === 'function') {
		const range = document.caretRangeFromPoint(clientX, clientY);
		offset = readOffset(range?.startContainer, range?.startOffset);
	}
	if (offset !== null) return getSyncCreatorCharIndexFromCodeUnitOffset(codeUnitOffsets, offset);

	const rect = element.getBoundingClientRect();
	if (!(rect.width > 0)) return null;
	const position = isRtl ? rect.right - clientX : clientX - rect.left;
	const ratio = Math.max(0, Math.min(1, position / rect.width));
	return Math.max(0, Math.min(charCount - 1, Math.floor(ratio * charCount)));
}

const toHitBox = ({ left, right, top, bottom, width }) => ({ left, right, top, bottom, centerX: left + width / 2 });

function containsPoint(rect, x, y) {
	return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

const getRowDistance = (box, y) => Math.max(box.top - y, y - box.bottom, 0);

// A vocal can wrap onto several rows. Next to its letters the pointer belongs to
// the nearest row, and within that row to the nearest letter.
function getNearestIndex(boxes, x, y) {
	let nearest = null;
	for (const box of boxes) {
		if (box && (!nearest || getRowDistance(box, y) < getRowDistance(nearest, y))) nearest = box;
	}
	if (!nearest) return null;
	const rowDistance = getRowDistance(nearest, y);
	const isInRow = box => getRowDistance(box, y) === rowDistance || (box.top < nearest.bottom && box.bottom > nearest.top);
	let firstIndex = -1;
	let lastIndex = -1;
	let closestIndex = 0;
	let closestDistance = Infinity;
	for (let i = 0; i < boxes.length; i++) {
		const box = boxes[i];
		if (!box || !isInRow(box)) continue;
		if (firstIndex === -1) firstIndex = i;
		lastIndex = i;
		const distance = Math.abs(x - box.centerX);
		if (distance < closestDistance) {
			closestDistance = distance;
			closestIndex = i;
		}
	}
	if (x < boxes[firstIndex].left) return firstIndex;
	if (x > boxes[lastIndex].right) return lastIndex;
	return closestIndex;
}

function getCachedHitIndex(boxes, x, y) {
	const direct = boxes.findIndex(box => box && containsPoint(box, x, y));
	return direct >= 0 ? direct : getNearestIndex(boxes, x, y);
}

function getRenderedHitIndex(elements, x, y) {
	const boxes = [];
	for (let i = 0; i < elements.length; i++) {
		const rect = elements[i]?.getBoundingClientRect();
		if (rect && containsPoint(rect, x, y)) return i;
		boxes.push(rect ? toHitBox(rect) : null);
	}
	if (!boxes[0] || !boxes.at(-1)) return 0;
	return getNearestIndex(boxes, x, y);
}

export function createSyncCreatorCharacterHitTesting({
	document, useCurrentLineTextRun, isCurrentLineRtl, charCount, codeUnitOffsets,
	refs: { rtlTextRunRef, charElementsRef, charHitBoxesRef, charScrollMetricsRef },
}) {
	const cacheCharHitBoxes = () => {
		const boxes = [];
		const scrollMetrics = [];
		if (!useCurrentLineTextRun) {
			for (const element of charElementsRef.current) {
				if (!element) {
					boxes.push(null);
					scrollMetrics.push(null);
					continue;
				}
				const rect = element.getBoundingClientRect();
				boxes.push(toHitBox(rect));
				const width = element.offsetWidth || rect.width || 0;
				scrollMetrics.push({ center: (element.offsetLeft || 0) + width / 2 });
			}
		}
		charHitBoxesRef.current = boxes;
		charScrollMetricsRef.current = scrollMetrics;
	};

	const getCharIndexFromPoint = (x, y) => {
		if (useCurrentLineTextRun && rtlTextRunRef.current && charCount > 0) {
			const index = getTextRunIndex(document, rtlTextRunRef.current, charCount, codeUnitOffsets, isCurrentLineRtl, x, y);
			if (index !== null) return index;
		}
		return getCachedHitIndex(charHitBoxesRef.current, x, y)
			?? getRenderedHitIndex(charElementsRef.current, x, y);
	};

	return { cacheCharHitBoxes, getCharIndexFromPoint };
}
