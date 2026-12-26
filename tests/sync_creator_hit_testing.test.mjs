import assert from 'node:assert/strict';
import test from 'node:test';
import { createSyncCreatorCharacterHitTesting } from '#ivlyrics/features/sync/syncCreatorCharacterHitTesting.mjs';
import { getSyncCreatorDisplayCodeUnitOffsets } from '#ivlyrics/features/sync/syncCreatorVocalLayout.mjs';

test('uncached glyph hit testing samples each rectangle once and retains edge and tie behavior', () => {
	const reads = [];
	const glyph = (index, left, top) => ({
		getBoundingClientRect() {
			reads.push(index);
			return { left, right: left + 10, width: 10, top, bottom: top + 10 };
		},
	});
	const elements = [glyph(0, 20, 0), glyph(1, 40, 0), glyph(2, 20, 20), glyph(3, 40, 20)];
	const { getCharIndexFromPoint } = createSyncCreatorCharacterHitTesting({
		refs: { charElementsRef: { current: elements }, charHitBoxesRef: { current: [] } },
	});
	assert.equal(getCharIndexFromPoint(25, 25), 2, 'a direct hit wins over a glyph on the previous row');
	assert.deepEqual(reads.splice(0), [0, 1, 2]);

	for (const [x, expected] of [[35, 0], [44, 1], [10, 0], [60, 3]]) {
		assert.equal(getCharIndexFromPoint(x, 15), expected);
		assert.deepEqual(reads.splice(0), [0, 1, 2, 3]);
	}

	elements[0] = null;
	assert.equal(getCharIndexFromPoint(44, 15), 0, 'missing endpoint retains the uncached fallback');
	assert.deepEqual(reads, [1, 2, 3]);
});
test('next to a wrapped vocal the pointer belongs to the nearest row', () => {
	const box = (left, top) => ({ left, right: left + 10, top, bottom: top + 10, centerX: left + 5 });
	const boxes = [box(20, 0), box(40, 0), box(60, 0), null, box(20, 20), box(40, 20)];
	const { getCharIndexFromPoint } = createSyncCreatorCharacterHitTesting({
		refs: { charElementsRef: { current: [] }, charHitBoxesRef: { current: boxes } },
	});
	assert.equal(getCharIndexFromPoint(24, 38), 4, 'below the second row');
	assert.equal(getCharIndexFromPoint(65, 38), 5, 'right of its last letter');
	assert.equal(getCharIndexFromPoint(2, 38), 4, 'left of its first letter');
	assert.equal(getCharIndexFromPoint(65, -8), 2, 'above the first row');
	assert.equal(getCharIndexFromPoint(37, 25), 5, 'between two letters of one row');
});

// Right-to-left text is one run. The browser reports the nearer edge of a
// letter, which is already the next letter in the second half of each one.
function createTextRun(parts, codeUnitOffsets, charCount) {
	const nodes = parts.map(({ text, separator = false }) => ({
		nodeType: 3, nodeValue: text,
		parentElement: { getAttribute: name => (name === 'aria-hidden' && separator ? 'true' : null) },
	}));
	let caret;
	const document = {
		createTreeWalker() {
			let index = 0;
			return { nextNode: () => nodes[index++] ?? null };
		},
		caretPositionFromPoint: () => caret,
		createRange() {
			let start, end;
			return {
				setStart(_node, offset) { start = offset; }, setEnd(_node, offset) { end = offset; },
				// Every code unit is 10 px wide, from right to left.
				getBoundingClientRect: () => ({ left: 100 - end * 10, right: 100 - start * 10, width: (end - start) * 10 }),
			};
		},
	};
	const { getCharIndexFromPoint } = createSyncCreatorCharacterHitTesting({
		document, useCurrentLineTextRun: true, isCurrentLineRtl: true, charCount, codeUnitOffsets,
		refs: { rtlTextRunRef: { current: { contains: node => nodes.includes(node) } }, charElementsRef: { current: [] }, charHitBoxesRef: { current: [] } },
	});
	return (node, offset, x) => {
		caret = { offsetNode: nodes[node], offset };
		return getCharIndexFromPoint(x, 5);
	};
}

test('both halves of a right-to-left letter select that letter', () => {
	const press = createTextRun([{ text: 'אבג' }], [0, 1, 2, 3], 3);
	assert.equal(press(0, 1, 87), 1, 'first half of the second letter');
	assert.equal(press(0, 2, 83), 1, 'second half of the second letter');
	assert.equal(press(0, 3, 72), 2);
	assert.equal(press(0, 0, 99), 0);
});

test('drawn separators and joins do not shift the selected letter', () => {
	const words = createTextRun([{ text: 'אב' }, { text: '/', separator: true }, { text: 'גד' }], [0, 1, 2, 3, 4], 4);
	assert.equal(words(2, 0, 200), 2, 'the first letter after a word separator');
	assert.equal(words(1, 1, 200), 2, 'the separator itself leads to the next word');
	const offsets = getSyncCreatorDisplayCodeUnitOffsets([
		{ type: 'char', char: 'א' }, { type: 'char', char: 'ב' }, { type: 'separator', text: ' ' }, { type: 'char', char: 'ג' },
	]);
	assert.deepEqual(offsets, [0, 1, 3, 4]);
	const joined = createTextRun([{ text: 'אב ג' }], offsets, 3);
	assert.equal(joined(0, 3, 200), 2, 'a vocal joined from two places');
	assert.equal(joined(0, 1, 200), 1);
});
