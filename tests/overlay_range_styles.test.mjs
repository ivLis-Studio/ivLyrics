import assert from 'node:assert/strict';
import test from 'node:test';
import { createOverlayLyricPayload } from '../src/features/overlay/overlayLyricPayload.mjs';

const map = createOverlayLyricPayload({ findDistinctSupplement: () => null, readLineSupplement: () => '' });
const styled = {
	startTime: 1000, endTime: 1200, text: 'n', inlineStyle: true,
	styleKind: 'glow', styleSpeaker: 'CUSTOM', styleSpeakerColor: '#39ff14', styleSpeakerFallback: 'MALE 1',
};
const plain = { startTime: 1200, endTime: 1400, text: 'o' };
const sent = { kind: 'glow', speaker: 'CUSTOM', speakerColor: '#39ff14', speakerFallback: 'MALE 1' };

test('the overlay receives the effect and singer of styled characters', () => {
	const [line] = map([{ startTime: 1000, endTime: 1400, text: 'no', syllables: [styled, plain] }], 0);
	assert.deepEqual(line.syllables, [
		{ startTime: 1000, endTime: 1200, text: 'n', ...sent },
		{ startTime: 1200, endTime: 1400, text: 'o' },
	]);
});

test('vocal rows keep their characters\' styles, and empty values are left out', () => {
	const [line] = map([{
		startTime: 1000, endTime: 1400, text: 'no',
		vocals: { lead: { syllables: [{ ...plain, inlineStyle: true, styleKind: 'wave', styleSpeaker: '' }] }, background: [] },
	}], 0);
	assert.deepEqual(line.vocals.lead.syllables, [{ startTime: 1200, endTime: 1400, text: 'o', kind: 'wave' }]);
});
