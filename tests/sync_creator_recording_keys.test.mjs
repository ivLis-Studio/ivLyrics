import assert from 'node:assert/strict';
import test from 'node:test';
import { bindSyncCreatorRecordingShortcuts } from '#ivlyrics/features/sync/syncCreatorRecordingShortcuts.mjs';
import { createSyncCreatorShortcutSettings } from '#ivlyrics/features/sync/syncCreatorShortcutSettings.mjs';
import { renderSyncCreatorProgressPanel } from '#ivlyrics/features/sync/syncCreatorProgressPanels.mjs';

// The recording keys of the editor with a recorder that only counts letters.
function bindKeys(t, { lineLength = 3, mode = 'record' } = {}) {
	const listeners = new Map();
	const calls = [];
	let recorded = 0;
	const recorder = {
		advance: unit => {
			calls.push(unit);
			recorded = recorded + 1 < lineLength ? recorded + 1 : 0;
		},
		canFinish: () => recorded > 0,
		finish: () => { calls.push('finish'); recorded = 0; },
	};
	const release = bindSyncCreatorRecordingShortcuts({
		eventTarget: {
			addEventListener: (type, listener) => listeners.set(type, listener), removeEventListener() {},
		},
		getRecordingContext: () => ({ recorder, mode, canRecordCurrentLine: true, isCurrentSyncTargetMetaComplete: true }),
		isPointerRecording: () => false,
		getPlayer: () => ({ togglePlay: () => calls.push('play') }),
		settings: createSyncCreatorShortcutSettings({ readStoredSetting: () => null, readVisualSetting: () => null }),
		keyboardDragRef: { current: null }, scheduleInterval: () => 1, cancelInterval() {},
		editLastCharacterEnd: () => calls.push('end now'),
	});
	t.after(release);
	const press = (key, { repeats = 0 } = {}) => {
		const claimed = [];
		for (let index = 0; index <= repeats; index++) {
			let prevented = false;
			listeners.get('keydown')({
				key, code: '', target: {}, repeat: index > 0,
				preventDefault: () => { prevented = true; }, stopPropagation() {}, stopImmediatePropagation() {},
			});
			claimed.push(prevented);
		}
		return claimed;
	};
	return { calls, press };
}

test('a held key stops at the end of its line', t => {
	const h = bindKeys(t);
	h.press('ArrowRight', { repeats: 9 });
	assert.equal(h.calls.length, 3, 'the key finishes its line and goes no further');
	h.press('ArrowRight', { repeats: 1 });
	assert.equal(h.calls.length, 5, 'the next press records the next line');
	h.press('.', { repeats: 9 });
	assert.deepEqual(h.calls.slice(5), ['word'], 'another key finishes the line and stops as well');
});

test('a held key in line mode records one line', t => {
	const h = bindKeys(t, { lineLength: 1 });
	h.press('ArrowRight', { repeats: 15 });
	assert.equal(h.calls.length, 1);
	h.press('ArrowRight');
	assert.equal(h.calls.length, 2);
});

test('holding Space, Enter or "End now" acts once', t => {
	const h = bindKeys(t);
	assert.ok(h.press(' ', { repeats: 5 }).every(Boolean), 'the page does not scroll');
	h.press('`', { repeats: 5 });
	h.press('ArrowRight');
	assert.deepEqual(h.press('Enter', { repeats: 2 }), [true, true, true], 'the focused button never sees a repeat');
	assert.deepEqual(h.calls, ['play', 'end now', 'character', 'finish']);
	assert.deepEqual(h.press('Enter'), [false], 'a new press without input still reaches the page');
});

test('the record button gives up the focus after a mouse click only', () => {
	const calls = [];
	const createElement = (type, props, ...children) => ({ type, props, children });
	const panel = renderSyncCreatorProgressPanel({
		react: { createElement }, i18n: { t: key => key }, styles: {}, lyricsText: 'a', mode: 'idle',
		actions: { toggleMode: mode => calls.push(mode) },
	});
	const find = node => (Array.isArray(node) ? node : [node]).flatMap(item => !item || typeof item !== 'object' ? []
		: item.type === 'button' && item.children.includes('syncCreator.recordMode') ? [item] : find(item.children ?? []));
	const [button] = find(panel);
	for (const detail of [1, 0]) button.props.onClick({ detail, currentTarget: { blur: () => calls.push('blur') } });
	assert.deepEqual(calls, ['blur', 'record', 'record']);
});
