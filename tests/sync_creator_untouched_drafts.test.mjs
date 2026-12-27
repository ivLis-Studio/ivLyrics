import assert from 'node:assert/strict';
import test from 'node:test';
import syncDataCodec from '#ivlyrics/features/sync/SyncDataCodec.mjs';
import { createSyncCreatorDraftStore } from '#ivlyrics/features/sync/createSyncCreatorDraftStore.mjs';
import { findUnsubmittedSyncCreatorSession } from '#ivlyrics/features/sync/syncCreatorSessionRecord.mjs';
import { useSyncCreatorSourceChange } from '#ivlyrics/features/sync/syncCreatorSourceChange.mjs';

// The editor stores every lyrics version it opens. One that was only looked at
// is a copy of the source and holds none of the user's work.

const TEXT = 'AB';
const syncData = chars => syncDataCodec.encode({ version: 5, lines: [{ start: 0, end: 1, chars }] });

function createMemoryIndexedDb(records) {
    const database = { transaction() {
        let pending = 0;
        const run = operation => {
            const request = {};
            pending++;
            setImmediate(() => {
                request.result = structuredClone(operation());
                request.onsuccess?.();
                if (--pending === 0) transaction.oncomplete?.();
            });
            return request;
        };
        const store = {
            get: key => run(() => records.get(key)),
            put: record => run(() => { records.set(record.draftKey, structuredClone(record)); }),
            delete: key => run(() => { records.delete(key); }),
            index: () => ({ getAll: trackKey => run(() => [...records.values()].filter(record => record.trackKey === trackKey)) }),
        };
        const transaction = { objectStore: () => store, abort() {} };
        return transaction;
    } };
    return { open() {
        const request = { result: database };
        setImmediate(() => request.onsuccess());
        return request;
    } };
}

function createHarness(t) {
    let time = 1_000;
    t.mock.method(Date, 'now', () => (time += 10));
    const stored = new Map();
    const store = createSyncCreatorDraftStore({ getCodec: () => syncDataCodec, getIndexedDB: () => createMemoryIndexedDb(stored) });
    const createRecord = (lrclibId, data, editor = {}) => {
        const source = {
            trackKey: 'spotify:track:fixture', provider: 'lrclib', addonId: 'lrclib', lyricsFingerprint: store.createLyricsFingerprint(TEXT),
        };
        const now = Date.now();
        return {
            ...source, recordVersion: store.RECORD_VERSION, draftKey: store.createDraftKey({ ...source, lrclibId }),
            lrclibSource: { provider: 'lrclib', lrclibId }, lyricsText: TEXT, durationMs: 1000,
            clientRevision: now, createdAt: now, updatedAt: now, draft: { syncData: data, editor: { currentLineIndex: 0, ...editor } },
        };
    };
    const save = async (lrclibId, data, baseline = data, editor) => store.saveDraft(createRecord(lrclibId, data, editor), {
        baselineSnapshot: { syncData: baseline, editor: { currentLineIndex: 0 } },
    });
    return { store, save, createRecord, versions: async () => (await store.getDraftsForTrack('spotify:track:fixture')).map(draft => draft.lrclibSource.lrclibId) };
}

test('looking at other lyrics versions does not push out the recorded one', async t => {
    const h = createHarness(t);
    await h.save('1000', syncData([1, 2]), null);
    for (let id = 1001; id <= 1008; id++) await h.save(String(id), null);
    assert.deepEqual(await h.versions(), ['1008', '1007', '1006', '1005', '1004', '1000']);
    for (let id = 2001; id <= 2007; id++) await h.save(String(id), syncData([1, 2]), null);
    assert.deepEqual(await h.versions(), ['2007', '2006', '2005', '2004', '2003', '2002'], 'recorded versions keep their limit');
});

test('a draft is untouched until its content differs from its source', async t => {
    const h = createHarness(t);
    const published = syncData([1, 2]);
    assert.equal(h.store.isUntouchedDraft(await h.save('1', published)), true);
    assert.equal(h.store.isUntouchedDraft(await h.save('1', published, published, { currentLineIndex: 5 })), true);
    assert.equal(h.store.isUntouchedDraft(await h.save('1', syncData([1, 3]), published)), false);
    assert.equal(h.store.isUntouchedDraft(await h.save('2', null, published)), false, 'cleared timing is an edit');
    assert.equal(h.store.isUntouchedDraft(await h.save('3', null, null, { lineMetaDrafts: { 0: { speaker: 'A' } } })), false);
    assert.equal(h.store.isUntouchedDraft(await h.store.appendCheckpoint(h.createRecord('4', published), { kind: 'manual' })), false);
    assert.equal(h.store.isUntouchedDraft(null), false);
});

test('a newer published sync replaces the source state of an untouched copy', async t => {
    const h = createHarness(t);
    await h.save('1', syncData([1, 2]));
    const refreshed = await h.save('1', syncData([5, 6]));
    assert.deepEqual(refreshed.history.map(entry => entry.kind), ['source']);
    assert.equal(h.store.isUntouchedDraft(refreshed), true);
    const edited = await h.save('1', syncData([5, 7]), syncData([5, 6]));
    assert.deepEqual(edited.history.map(entry => entry.kind), ['source', 'working']);
    const later = await h.save('1', syncData([5, 8]), syncData([9, 9]));
    assert.deepEqual(syncDataCodec.decode(later.history[0].snapshot.syncData).lines[0].chars, [5, 6], 'edited work keeps its source');
});

test('work that was undone leaves no working state behind', async t => {
    const h = createHarness(t);
    const published = syncData([1, 2]);
    await h.save('1', syncData([1, 3]), published);
    const undone = await h.save('1', published, published);
    assert.deepEqual(undone.history.map(entry => entry.kind), ['source']);
    assert.equal(undone.historyCursorId, undone.history[0].id);
    assert.equal(h.store.isUntouchedDraft(undone), true, 'the song opens without announcing saved work');

    await h.store.appendCheckpoint(h.createRecord('1', syncData([2, 3])), { kind: 'manual' });
    await h.save('1', syncData([2, 4]), published);
    const back = await h.save('1', syncData([2, 3]), published);
    assert.deepEqual(back.history.map(entry => entry.kind), ['source', 'manual']);
    assert.equal(back.historyCursorId, back.history[1].id, 'the next undo opens the state before the checkpoint');
});

test('only edited drafts replace the published sync when the editor opens', async t => {
    const h = createHarness(t);
    const find = () => findUnsubmittedSyncCreatorSession({
        store: h.store, trackKey: 'spotify:track:fixture', text: TEXT, provider: 'lrclib', addonId: 'lrclib',
        lrclibSource: { lrclibId: '1' }, isStaleSource: () => false, validateRecord: record => record, allowUntimedExactDraft: true,
    });
    await h.save('1', syncData([1, 2]));
    assert.equal(await find(), null);
    await h.save('1', syncData([1, 3]), syncData([1, 2]));
    assert.equal((await find()).lrclibSource.lrclibId, '1');
});

test('an untouched copy opens the song only without a connection', async t => {
    const h = createHarness(t);
    const applied = [];
    const noop = () => {};
    const editor = useSyncCreatorSourceChange({
        react: { useCallback: callback => callback, useMemo: create => create(), useRef: current => ({ current }) },
        track: { sessionTrackKey: 'spotify:track:fixture' },
        lrclib: { lrclibCandidates: [], lrclibIdInputEditedRef: { current: false }, searchRequests: { cancel: noop }, setIsLoadingLrclibId: noop },
        editor: { setIsLoading: noop },
        session: {
            scoreInputRef: { current: null }, scorePendingEffectsRef: { current: null }, sessionEditorRevisionRef: { current: 0 },
            beginDraftSourceChange: () => 1, isCurrentSyncCreatorSourceChange: () => true,
            syncCreatorDraftStore: h.store, announceRecoveredSession: noop,
            applySyncCreatorSessionRecord: (record, { validateOnly }) => {
                if (!validateOnly) applied.push(record.lrclibSource.lrclibId);
                return record;
            },
        },
        services: {},
    });
    const recover = editor.captureOfflineDraftRecovery(editor.beginSyncCreatorSourceChange());
    await h.save('1000', syncData([1, 2]), null);
    await h.save('1001', null);
    await recover();
    assert.deepEqual(applied, ['1000'], 'the recorded version opens although another one was viewed later');
    await h.store.deleteDraft(h.createRecord('1000').draftKey);
    assert.equal(await recover(), null);
    await recover({ includeUntouched: true });
    assert.deepEqual(applied, ['1000', '1001']);
});
test('a failed lookup says so and opens the local copy instead of an empty song', async t => {
    const h = createHarness(t);
    await h.save('1', syncData([1, 2]));
    const open = async getSyncData => {
        const notices = [], opened = [];
        const setters = new Proxy({}, { get: (_, name) => value => { if (name === 'setSyncData') opened.push(value); } });
        const editor = useSyncCreatorSourceChange({
            react: { useCallback: callback => callback, useMemo: create => create(), useRef: current => ({ current }) },
            i18n: { t: key => key }, toast: { error: key => notices.push(key), success() {} },
            track: { trackId: 'fixture', sessionTrackKey: 'spotify:track:fixture' },
            lrclib: new Proxy({ lrclibCandidates: [], lrclibIdInputEditedRef: { current: false }, searchRequests: { cancel() {} } }, {
                get: (target, name) => target[name] ?? setters[name],
            }),
            editor: setters,
            session: {
                scoreInputRef: { current: null }, scorePendingEffectsRef: { current: null }, sessionEditorRevisionRef: { current: 0 },
                beginDraftSourceChange: () => 1, isCurrentSyncCreatorSourceChange: () => true,
                syncCreatorDraftStore: h.store, announceRecoveredSession() {},
                applySyncCreatorSessionRecord: (record, { validateOnly }) => {
                    if (!validateOnly) opened.push('local copy');
                    return record;
                },
            },
            services: {
                readSyncCreatorSyncService: () => ({ getSyncData }), readSyncCreatorCodec: () => syncDataCodec,
                sanitizeSyncCreatorSyncData: data => data, debugSyncCreatorSource() {},
            },
        });
        const lyrics = { provider: 'lrclib', lrclibSource: { provider: 'lrclib', lrclibId: '1' }, unsynced: [{ text: TEXT }] };
        await editor.applyLoadedLyricsResult(lyrics, 'lrclib', editor.beginSyncCreatorSourceChange());
        return { notices, opened };
    };
    t.mock.method(console, 'warn', () => {});
    assert.deepEqual(await open(async () => { throw new Error('API Error: 503'); }),
        { notices: ['syncCreator.publishedLoadError'], opened: ['local copy'] });
    assert.deepEqual(await open(async () => null), { notices: [], opened: [null] }, 'a song without a sync starts empty');
});
test('undo after an import leads back to the replaced work', async t => {
    const h = createHarness(t);
    const published = syncData([1, 2]), recorded = syncData([3, 4]);
    const baselineSnapshot = { syncData: published, editor: { currentLineIndex: 0 } };
    const keep = data => {
        const record = h.createRecord('1', data);
        return h.store.appendCheckpoint(record, { kind: 'manual', onlyNewWork: true, snapshot: record.draft, baselineSnapshot });
    };
    assert.equal(await keep(published), null, 'an untouched source needs no copy');
    await h.save('1', published);
    assert.deepEqual((await keep(published)).history.map(entry => entry.kind), ['source']);
    await h.save('1', recorded, published);
    assert.deepEqual((await keep(recorded)).history.map(entry => entry.kind), ['source', 'manual'], 'the working state becomes the checkpoint');
    assert.deepEqual((await keep(recorded)).history.map(entry => entry.kind), ['source', 'manual'], 'a saved checkpoint is not repeated');
    const imported = await h.save('1', syncData([8, 9]), published);
    assert.deepEqual(imported.history.map(entry => entry.kind), ['source', 'manual', 'working']);
    assert.deepEqual(syncDataCodec.decode(imported.history[1].snapshot.syncData).lines[0].chars, [3, 4]);
});
