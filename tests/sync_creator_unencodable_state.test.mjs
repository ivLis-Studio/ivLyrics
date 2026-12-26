import assert from 'node:assert/strict';
import test from 'node:test';
import syncDataCodec from '#ivlyrics/features/sync/SyncDataCodec.mjs';
import { createSyncCreatorParallelEditing } from '#ivlyrics/features/sync/parallelTiming.mjs';
import { createSyncCreatorVocalLayout } from '#ivlyrics/features/sync/syncCreatorVocalLayout.mjs';
import { buildSyncCreatorScoreSnapshot } from '#ivlyrics/features/sync/syncCreatorScoreSnapshots.mjs';
import { shiftSyncCreatorGlobalTiming } from '#ivlyrics/features/sync/syncCreatorOffsetTiming.mjs';
import { useSyncCreatorOffsetActions } from '#ivlyrics/features/sync/syncCreatorOffsetActions.mjs';

// The editor encodes its state while it renders. A state that the v6 format
// cannot hold closed the editor without a message.

const projectSyncCreatorUnitLayout = (_source, target) => target;
const { sliceSyncCreatorLineTiming, resolveSyncCreatorParallelTemplateParts } = createSyncCreatorParallelEditing({
    projectSyncCreatorUnitLayout, getSyncCreatorSyncDataValidationError: () => null,
});
const { sanitizeSyncCreatorSyncData, compactSyncCreatorSyncData } = createSyncCreatorVocalLayout({
    getCodec: () => syncDataCodec, getSyncCreatorWordRanges: () => [], editingVersion: 5,
    normalizeSyncCreatorSpeaker: () => '', normalizeSyncCreatorKind: () => '', sanitizeSyncCreatorSpeakerFallback: () => '',
    sanitizeSyncCreatorSpeakerColor: () => '', normalizeSyncCreatorStyleRanges: () => [],
    resolveSyncCreatorParallelTemplateParts, projectSyncCreatorUnitLayout, sliceSyncCreatorLineTiming,
});
const row = (start, chars, extra = {}) => ({ start, end: start + chars.length - 1, chars, ...extra });
const load = lines => {
    const data = { version: 5, lines };
    const before = structuredClone(data);
    const loaded = sanitizeSyncCreatorSyncData(data);
    assert.deepEqual(data, before, 'the stored document is not changed');
    assert.doesNotThrow(() => syncDataCodec.encode(loaded));
    return loaded.lines.map(({ start, end, chars }) => [start, end, chars]);
};

test('older documents with finer times load in milliseconds', () => {
    const lines = [row(0, [1.00004, 1.33333333, 1.66666667], { lastCharEnd: 2.12345678 }), row(3, [2.5, 2.75049])];
    assert.deepEqual(load(lines), [[0, 2, [1, 1.333, 1.667]], [3, 4, [2.5, 2.75]]]);
    assert.equal(sanitizeSyncCreatorSyncData({ version: 5, lines }).lines[0].lastCharEnd, 2.123);
});

test('rows load in lyric order', () => {
    assert.deepEqual(load([row(3, [4, 5]), row(0, [1, 2, 3])]), [[0, 2, [1, 2, 3]], [3, 4, [4, 5]]]);
});

test('a source row stored next to its merged row keeps its own timing', () => {
    const merged = row(0, [1, 1, 1, 1, 1, 1, 1, 1, 1], { granularity: 'line' });
    assert.deepEqual(load([merged, row(3, [5, 6, 7])]), [[0, 2, [1, 1, 1]], [3, 5, [5, 6, 7]], [6, 8, [1, 1, 1]]]);
    assert.deepEqual(load([merged, row(6, [5, 6, 7])]), [[0, 5, [1, 1, 1, 1, 1, 1]], [6, 8, [5, 6, 7]]]);
    assert.deepEqual(load([merged, row(0, [5, 6, 7])]), [[0, 2, [5, 6, 7]], [3, 8, [1, 1, 1, 1, 1, 1]]]);
    assert.deepEqual(load([row(0, [1, 2, 3]), row(2, [4, 5])]), [[0, 1, [1, 2]], [2, 3, [4, 5]]]);
    assert.deepEqual(load([merged, row(3, [5, 6, 7]), row(4, [8, 9])]),
        [[0, 2, [1, 1, 1]], [3, 3, [5]], [4, 5, [8, 9]], [6, 8, [1, 1, 1]]]);
});

test('rows that already fit are not rebuilt', () => {
    const lines = [row(0, [1, 2, 3]), row(3, [4, 5])];
    assert.deepEqual(load(lines), [[0, 2, [1, 2, 3]], [3, 4, [4, 5]]]);
});

test('a state without a v6 form has no work snapshot and does not throw', t => {
    const warn = t.mock.method(console, 'warn', () => {});
    const build = lines => buildSyncCreatorScoreSnapshot({ version: 5, lines }, {
        editingVersion: 5, trackDurationMs: 0, lyricsFullTextChars: [], lyricsLanguage: '',
        prepareSyncCreatorWorkSnapshot: data => data, clipSyncCreatorSyncDataToLineBounds: data => data,
        attachSelectedLrclibSource: data => data, compactSyncCreatorSyncData,
    });
    assert.equal(build([row(0, [1, 2])]).version, 6);
    assert.equal(build([row(0, [-0.1, 2])]), null);
    assert.equal(warn.mock.callCount(), 1);
});

const offsetEditor = (syncData) => {
    const state = { syncData, globalOffset: 0, claims: 0 };
    state.press = deltaMs => useSyncCreatorOffsetActions({
        react: { useCallback: fn => fn }, syncData: state.syncData, canStartOperation: () => true,
        target: {}, refs: {}, timing: {},
        editor: {
            claimSessionForLocalEditing: () => { state.claims++; }, resetCurrentSyncInput() {},
            setSyncData: update => { state.syncData = update(state.syncData); },
            setGlobalOffset: update => { state.globalOffset = update(state.globalOffset); },
        },
    }).adjustGlobalOffset(deltaMs);
    return state;
};

test('the global offset stops at the start of the song', () => {
    const editor = offsetEditor({ version: 5, lines: [
        row(0, [0.25, 0.5], { parallel: { parts: [{ chars: [0.12] }, { chars: [0.5], lastCharEnd: 0.9 }] } }), row(2, [3, 4]),
    ] });
    editor.press(-100);
    editor.press(-100);
    assert.equal(editor.globalOffset, -120, 'the shown offset is the applied one');
    assert.deepEqual(editor.syncData.lines.map(line => line.chars), [[0.13, 0.38], [2.88, 3.88]]);
    assert.deepEqual(editor.syncData.lines[0].parallel.parts, [{ chars: [0] }, { chars: [0.38], lastCharEnd: 0.78 }]);
    const { syncData, claims } = editor;
    editor.press(-100);
    assert.equal(editor.syncData, syncData);
    assert.equal(editor.claims, claims, 'a press without an effect does not start an edit');
    editor.press(100);
    assert.equal(editor.globalOffset, -20);
    assert.deepEqual(editor.syncData.lines[0].parallel.parts[0].chars, [0.1]);
});

test('an offset without recorded lines still moves', () => {
    const empty = { version: 5, lines: [] };
    assert.deepEqual(shiftSyncCreatorGlobalTiming(empty, -100), empty);
    const editor = offsetEditor(null);
    editor.press(-100);
    assert.equal(editor.globalOffset, -100);
});
