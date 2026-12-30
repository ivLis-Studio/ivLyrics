import assert from 'node:assert/strict';
import test from 'node:test';
import { bindSyncCreatorRecordingShortcuts } from '#ivlyrics/features/sync/syncCreatorRecordingShortcuts.mjs';
import { createSyncCreatorShortcutSettings } from '#ivlyrics/features/sync/syncCreatorShortcutSettings.mjs';
import { renderSyncCreatorProgressPanel } from '#ivlyrics/features/sync/syncCreatorProgressPanels.mjs';
import { useSyncCreatorDialogEscape } from '#ivlyrics/features/sync/syncCreatorDialogs.mjs';
import { createSyncCreatorKeyboardRecorder } from '#ivlyrics/features/sync/syncCreatorKeyboardRecorder.mjs';
import {
	buildLineSyllableSegments, finishSyncCreatorRecordedTimes, getSyncCreatorLetterEnds, getSyncCreatorTapEnd,
} from '#ivlyrics/features/sync/syncCreatorRecordingTiming.mjs';
import { renderSyncCreatorLineInspector } from '#ivlyrics/features/sync/syncCreatorStyleControls.mjs';
import { useSyncCreatorLineActions } from '#ivlyrics/features/sync/syncCreatorLineActions.mjs';
import { readSyncCreatorInputSeconds } from '#ivlyrics/features/sync/syncCreatorSeek.mjs';
import { createSyncCreatorLyricDocument } from '#ivlyrics/features/sync/syncCreatorLyricText.mjs';
import { createLockedEditor } from './sync_creator_lock_harness.mjs';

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
test('changing the vocal layout discards the marks of the line that is being recorded', () => {
	const discarded = [];
	const noop = () => {};
	const actions = useSyncCreatorLineActions({
		react: { useMemo: create => create(), useCallback: callback => callback },
		canStartOperation: () => true,
		song: { lyricDocument: createSyncCreatorLyricDocument('Hello my friend\nplain'), syncData: null, lineCharOffsets: [0, 15] },
		line: {
			currentLineIndex: 0, currentLineStart: 0, currentFullLineChars: [...'Hello my friend'], currentMergedLineIndexes: [0],
			nextMergeLineIndexes: [], currentAutoMergeSplitPoints: [], currentAutoMergeSplitPointSet: new Set(),
		},
		vocal: {
			multiVocalMode: true, pendingParentheticalLayoutDecision: { lineStart: 0 }, manualParallelSplitDrafts: {},
			setMultiVocalMode: noop, setActiveParallelPartId: noop, setManualParallelSplitDrafts: noop,
			setParentheticalLayoutDrafts: noop, setPendingParentheticalLayoutDecision: noop,
		},
		timing: {}, editor: { claimSessionForLocalEditing: noop, setSyncData: noop, setMode: noop },
		recording: {
			setRecordingProgressIndex: noop, clearRecordingLock: noop, lyricsScrollRef: { current: null },
			discardKeyboardInput: () => discarded.push(change),
		},
	});
	let change;
	for (change of ['enableManualMultiVocalMode', 'resolveParentheticalLayoutDecision', 'toggleManualParallelSplitPoint', 'resetCurrentLineManualSplit']) {
		actions[change](5);
	}
	assert.deepEqual(discarded, ['enableManualMultiVocalMode', 'resolveParentheticalLayoutDecision', 'toggleManualParallelSplitPoint', 'resetCurrentLineManualSplit']);
});

test('after a layout change the first press starts the line again', t => {
	const h = createLockedEditor({ saved: [] });
	t.after(h.dispose);
	h.press('ArrowRight', 5);
	h.press('ArrowRight', 5.2);
	h.context.discardKeyboardInput();
	assert.deepEqual(h.input(), []);
	for (let index = 0; index < 6; index++) h.press('ArrowRight', 8 + index);
	assert.deepEqual(h.times(), [8, 9, 10, 11, 12, 13]);
});

test('an open dialog keeps the recording keys', t => {
	const h = createLockedEditor({ saved: [] });
	t.after(h.dispose);
	h.context.isDialogOpenRef.current = true;
	h.press('ArrowRight', 5);
	assert.deepEqual(h.input(), []);
	h.context.isDialogOpenRef.current = false;
	h.press('ArrowRight', 6);
	assert.equal(h.input()[0], 6);
});
test('a late handler still knows when the key was pressed', () => {
	const player = { getProgress: () => 10_000, isPlaying: () => true };
	const read = (timeStamp, state) => readSyncCreatorInputSeconds({ ...player, ...state }, { timeStamp }, () => 5_000);
	assert.equal(read(4_700), 9.7);
	assert.equal(read(5_000), 10);
	assert.equal(read(5_010), 10, 'an event from the future is taken as now');
	assert.equal(read(2_000), 10, 'an implausible age is ignored');
	assert.equal(read(4_700, { isPlaying: () => false }), 10, 'a paused song stands still');
	assert.equal(read(4_000, { getProgress: () => 300 }), 0);
	assert.equal(readSyncCreatorInputSeconds(player, undefined, () => 5_000), 10, 'a held key has no event of its own');
	assert.ok(Number.isNaN(readSyncCreatorInputSeconds(null, { timeStamp: 1 }, () => 1)));
});

test('marks follow the key and pointer events and not their late handlers', t => {
	const h = createLockedEditor({ saved: [] });
	t.after(h.dispose);
	h.context.Spicetify.Player.isPlaying = () => true;
	h.context.performance = { now: () => 1_000 };
	h.press('ArrowRight', 9, { timeStamp: 700 });
	assert.equal(h.input()[0], 8.7);
	h.press('ArrowRight', 9, { timeStamp: 900 });
	assert.equal(h.input()[1], 8.9);
	h.press('Backspace');
	h.pointerStart(9, { button: 0, clientX: 2, clientY: 0, timeStamp: 600 });
	h.pointerEvent('mousemove', 9, { buttons: 1, clientX: 5, clientY: 0, timeStamp: 800 });
	assert.equal(h.input()[0], 8.6);
	assert.equal(h.input()[5], 8.8);
	h.pointerEvent('mouseup', 9, { button: 0, clientX: 5, clientY: 0, timeStamp: 950 });
	assert.equal(h.advances, 1);
});
test('Escape closes an open dialog and leaves the editor alone', () => {
	const listeners = new Set();
	const closed = [];
	const document = {
		addEventListener: (type, listener, capture) => { assert.deepEqual([type, capture], ['keydown', true]); listeners.add(listener); },
		removeEventListener: (type, listener) => listeners.delete(listener),
	};
	let cleanup;
	const open = closeDialog => useSyncCreatorDialogEscape({ react: { useEffect: effect => { cleanup = effect(); } }, document, closeDialog });
	open(null);
	assert.equal(listeners.size, 0);
	open(() => closed.push('dialog'));
	const press = event => {
		let claimed = false;
		for (const listener of listeners) listener({ preventDefault: () => { claimed = true; }, ...event });
		return claimed;
	};
	assert.equal(press({ key: 'Enter' }), false);
	assert.equal(press({ key: 'Escape', isComposing: true }), false);
	assert.equal(press({ key: 'Escape', repeat: true }), true, 'a held key neither closes the dialog it opened nor the editor');
	assert.deepEqual(closed, []);
	assert.equal(press({ key: 'Escape' }), true);
	assert.deepEqual(closed, ['dialog']);
	cleanup();
	assert.equal(listeners.size, 0);
});
test('a press on the lyrics takes the keys back from a focused field', t => {
	const h = createLockedEditor({ saved: [] });
	t.after(h.dispose);
	let blurred = 0;
	h.context.document.activeElement = { blur: () => { blurred++; } };
	h.pointerStart(5, { button: 0, clientX: -1, clientY: 0 });
	h.pointerEvent('mouseup', 6, { button: 0, clientX: 0, clientY: 0 });
	assert.equal(blurred, 1);
});

test('the list for all vocals does not keep the recording keys after a choice', () => {
	const calls = [];
	const createElement = (type, props, ...children) => ({ type, props, children });
	const styles = new Proxy({}, { get: () => ({}) });
	const vocalStyles = new Proxy({}, { get: () => () => ({}) });
	const panel = renderSyncCreatorLineInspector({
		react: { createElement }, i18n: { t: key => key }, styles, vocalStyles,
		line: { trackId: 'fixture', currentLineStart: 0, currentLineMeta: { speaker: 'NORMAL', kind: 'vocal' }, lyricsLines: ['A'] },
		selection: { mode: 'idle', currentLineStyleRanges: [], currentLineCharRefs: [], currentLineChars: ['A'] },
		customSpeaker: { customSpeakerMetaMemoryRef: { current: new Map() } },
		actions: { requestSongVocalSpeaker: speaker => calls.push(speaker) },
	});
	const find = node => (Array.isArray(node) ? node : [node]).flatMap(item => !item || typeof item !== 'object' ? []
		: item.type === 'select' ? [item] : find(item.children ?? []));
	const list = find(panel).at(-1);
	list.props.onChange({ target: { value: 'DUET', blur: () => calls.push('blur') } });
	assert.deepEqual(calls, ['DUET', 'blur']);
});
test('a letter key ends the word that was recorded before it', t => {
	const h = createLockedEditor({ text: 'Hello my friend', saved: [] });
	t.after(h.dispose);
	h.press('.', 1);
	h.press('ArrowRight', 1.5);
	const hello = h.input().slice(0, 5);
	assert.deepEqual([hello[0], hello[4]], [1, 1.42], 'the word ends shortly before the next mark');
	h.press('ArrowRight', 1.7);
	h.press('.', 3);
	assert.equal(h.advances, 1);
	assert.deepEqual(h.times().slice(0, 5), hello, 'later words leave it alone');
	assert.deepEqual([6, 7, 9].map(index => h.times()[index].toFixed(1)), ['1.5', '1.7', '3.0']);
});

test('singing a line again after a jump back replaces the marks ahead', t => {
	const h = createLockedEditor({ text: 'ABCDEF', saved: [] });
	t.after(h.dispose);
	for (const time of [10, 10.2, 10.4, 10.6]) h.press('ArrowRight', time);
	h.press('ArrowRight', 10.3);
	assert.deepEqual(h.input().slice(0, 5), [10, 10.2, 10.4, 10.6, 10.3], 'a clock correction is no jump');
	h.press('ArrowRight', 9.5);
	assert.deepEqual(h.input(), [9.5, null, null, null, null, null]);
	for (const time of [9.7, 9.9, 10.1, 10.3, 10.5]) h.press('ArrowRight', time);
	assert.equal(h.advances, 1);
	assert.deepEqual(h.times(), [9.5, 9.7, 9.9, 10.1, 10.3, 10.5]);
});

test('a jump back keeps marks before it and locked ones, and the loop at the song end changes nothing', t => {
	const h = createLockedEditor();
	t.after(h.dispose);
	h.arm(2, 3);
	for (const time of [9, 9.5, 14]) h.press('ArrowRight', time);
	h.press('ArrowRight', 9.2);
	assert.deepEqual(h.input(), [9, 9.2, 12, 13, null, null]);
	h.press('Backspace');
	h.press('ArrowRight', 200);
	h.press('ArrowRight', 1);
	assert.equal(h.context.keyboardCharIndexRef.current, 1, 'the next letter is recorded');
});
test('the word key takes one press per word, with the quotes and dots in front of it', t => {
	const record = (text, count) => {
		const h = createLockedEditor({ text, saved: [] });
		t.after(h.dispose);
		let presses = 0;
		while (h.advances === 0 && presses < 20) h.press('.', ++presses);
		assert.equal(presses, count, text);
		return h.times();
	};
	const quoted = record("I'm yours 'til the end", 5);
	assert.deepEqual([10, 11].map(index => quoted[index]).map(Math.floor), [3, 3], 'the quote starts with its word');
	assert.equal(Math.floor(quoted[15]), 4);
	record('She said "hello" to me ...you', 6);
	const dialogue = record('- Hola amigo', 2);
	assert.deepEqual([dialogue[0], Math.floor(dialogue[2])], [1, 1]);
});
test('one press records one visible letter with the punctuation next to it', t => {
	const count = (text, key = 'ArrowRight') => {
		const h = createLockedEditor({ text, saved: [] });
		t.after(h.dispose);
		let presses = 0;
		while (h.advances === 0 && presses < 60) h.press(key, ++presses);
		assert.ok(h.times().every((time, index, all) => index === 0 || time >= all[index - 1]), text);
		return presses;
	};
	for (const [text, letters] of [
		['Hello, my friend!', 13], ['Oh-oh, yeah', 8], ['君が、好きだよ。', 6], ['我爱你，永远！', 5], ['もう一度…今だけ', 7],
		['नमस्ते', [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment('नमस्ते')].length],
		['ที่รัก', [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment('ที่รัก')].length],
		['👨‍👩‍👧 yes ❤️', 5], ['A', 1],
	]) assert.equal(count(text), letters, text);
	const chars = [...'e\u0301, o'];
	const ends = getSyncCreatorLetterEnds(chars);
	assert.deepEqual([0, 2, 3, 4].map(index => getSyncCreatorTapEnd(chars, ends, index, false)), [1, 2, 3, 4],
		'with automatic boundaries turned off only the parts of a letter stay together');
});

test('undoing a letter also undoes the punctuation that was recorded with it', t => {
	const h = createLockedEditor({ text: 'One, two', saved: [] });
	t.after(h.dispose);
	for (let press = 1; press <= 4; press++) h.press('ArrowRight', press);
	assert.deepEqual(h.input(), [1, 2, 3, 3, 3, 4, null, null]);
	h.press('ArrowLeft');
	h.press('ArrowLeft');
	assert.deepEqual(h.input(), [1, 2, null, null, null, null, null, null]);
	h.press('ArrowLeft');
	h.press('ArrowLeft');
	assert.equal(h.context.isKeyboardSyncingRef.current, false);
});

test('syllables follow the language and accents of a word', () => {
	const split = (text, language) => {
		const chars = [...text];
		return buildLineSyllableSegments(chars, language).map(({ start, end }) => chars.slice(start, end + 1).join(''));
	};
	assert.deepEqual(split('mañana', 'es'), ['ma', 'ña', 'na']);
	assert.deepEqual(split('Liebe', 'de'), ['Lie', 'be']);
	assert.equal(split('noche', 'es').length, 2);
	assert.deepEqual(split('được biết', 'vi'), ['được', ' biết']);
	assert.deepEqual(split('love', 'en'), ['love']);
	assert.deepEqual(split('love', null), ['love']);
	assert.deepEqual(split('baby', 'en'), ['ba', 'by']);
	assert.deepEqual(split('君が、好き', 'ja'), ['君', 'が、', '好', 'き']);
	assert.deepEqual(split('사랑해 너', 'ko'), ['사', '랑', '해', ' 너']);
});

test('characters before the first mark start with it', () => {
	const marks = [null, null, 1, 1.5, null];
	assert.deepEqual(finishSyncCreatorRecordedTimes(marks, { endIndex: 3, charCount: 5, endTime: 2 }), [1, 1, 1, 1.5, 2.5]);
	assert.deepEqual(finishSyncCreatorRecordedTimes([null, null], { endIndex: 1, charCount: 2, endTime: 2 }), [2.02, 2.04]);
});

test('every recording key records a whole line in line mode', () => {
	const committed = [];
	const ref = current => ({ current });
	const recorder = createSyncCreatorKeyboardRecorder({
		target: { identity: { mode: 'record', syncGranularity: 'line' }, currentLineChars: [...'ab'], currentLineEffectiveSyllableSegments: [{ start: 0, end: 1 }] },
		refs: {
			keyboardDragRef: ref(null), isKeyboardSyncingRef: ref(false), keyboardCharIndexRef: ref(-1), charTimesRef: ref([]),
			pendingWordSyncRef: ref(null), pendingSyllableSyncRef: ref(null),
		},
		lock: { getActiveRecordingLockIndex: () => -1 },
		output: { markScoreTimingInput() {}, setRecordingProgressIndex() {}, commitCurrentLineSync: chars => { committed.push(chars); } },
		getProgressSeconds: () => 3, cancelInterval() {},
	});
	for (const unit of ['character', 'word', 'syllable']) recorder.advance(unit, true);
	assert.deepEqual(committed, [[3, 3], [3, 3], [3, 3]]);
});
