import { buildSyncCreatorImportedScoreWork, buildSyncCreatorScoreSnapshot } from "#ivlyrics/features/sync/syncCreatorScoreSnapshots.mjs";
import { commitSyncCreatorFileImport } from "#ivlyrics/features/sync/syncCreatorSessionReplacement.mjs";
import codec from '#ivlyrics/features/sync/SyncDataCodec.mjs';
import { useSyncCreatorRecordingProgress } from "#ivlyrics/features/sync/syncCreatorRecordingProgress.mjs";
import { createSyncCreatorScoreTracker as create } from '#ivlyrics/features/sync/syncCreatorScoreTracker.mjs';
import { prepareSyncCreatorRecordingScore } from '#ivlyrics/features/sync/syncCreatorLineCommit.mjs';
import { requestSyncCreatorWork } from "#ivlyrics/features/sync/syncCreatorSubmissionTransport.mjs";
import { readSyncCreatorFixture, readSyncCreatorScoreHandlersSource } from "./fixtures/legacy-page-source.mjs";
import assert from 'node:assert/strict';
import { getSyncCreatorLrclibTextShape, isCompleteSyncCreatorLrclibSource } from '#ivlyrics/features/sync/lrclibSyncSource.mjs';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const copy = value => structuredClone(value);
const creatorSource = readSyncCreatorFixture();
const scoreHandlers = readSyncCreatorScoreHandlersSource();
const snapshot = (count, granularity = 'character') => ({
  version: 5,
  source: { provider: 'lrclib', lrclibId: '1', preferredLyricsSource: 'plain', duration: 120,
    lyricsFingerprint: 'lrclib-abc-123', lineCharCounts: Array(50).fill(2), lineCount: 50, textCharCount: 100 },
  lines: Array.from({ length: count }, (_, index) => ({ start: index * 2, end: index * 2 + 1, granularity, chars: [index + 1, index + 1.5] }))
});
function fixture({ initial = snapshot(0), saved = null, request, load, save, repairSnapshot, codec } = {}) {
  let clock = 0;
  let active = true;
  let authorized = true;
  let stored = saved;
  const sent = [];
  const tracker = create({
    accountId: 'account-A', isrc: 'USAAA2600001', initialSyncData: initial,
    now: () => clock, setInterval: false,
    repairSnapshot,
    ...(codec ? { codec } : {}),
    isActive: () => active, isAuthorized: () => authorized,
    storage: {
      getScoreWork: async () => load ? load() : copy(stored),
      saveScoreWork: async (_, value) => {
        if (save) await save(copy(value));
        stored = copy(value);
      }
    },
    request: async event => {
      sent.push(copy(event));
      return request ? request(event) : { success: true, sessionId: event.sessionId || 'server-session', sequence: event.sequence };
    }
  });
  return { tracker, sent, setClock: value => { clock = value; }, setActive: value => { active = value; }, setAuthorized: value => { authorized = value; }, stored: () => copy(stored) };
}

test('two manual lines, full imported song and re-export retain exact FIFO provenance boundaries', async () => {
  const { tracker, sent } = fixture();
  tracker.enqueue('record', snapshot(1), { start: 0, end: 1, inputCount: 2, inputIndexes: [0, 1], ranges: [{ start: 0, end: 1 }] });
  tracker.enqueue('record', snapshot(2), { start: 2, end: 3, inputCount: 2, inputIndexes: [2, 3], ranges: [{ start: 2, end: 3 }] });
  tracker.enqueue('import', snapshot(50));
  tracker.enqueue('checkpoint', snapshot(50));
  tracker.enqueue('import', snapshot(50));
  const receipt = await tracker.submission(snapshot(50));
  assert.deepEqual(sent.map(event => event.action), ['start', 'record', 'record', 'import', 'checkpoint', 'import', 'checkpoint']);
  assert.deepEqual(sent.map(event => event.syncData.lines.length), [0, 1, 2, 50, 50, 50, 50]);
  assert.deepEqual(sent.map(event => event.sequence), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(receipt, { workSessionId: 'server-session', workSequence: 6 });
  assert.equal(sent.filter(event => event.target).length, 2);
  tracker.stop();
});

test('snapshots and targets are immutable even while IndexedDB opens', async () => {
  let release;
  const opening = new Promise(resolve => { release = resolve; });
  const { tracker, sent } = fixture({ load: () => opening });
  const data = snapshot(1);
  const target = { start: 0, end: 1, inputCount: 1, ranges: [{ start: 0, end: 0 }] };
  tracker.enqueue('record', data, target);
  data.lines[0].chars[0] = 99;
  target.ranges[0].end = 99;
  release(null);
  await tracker.flush();
  assert.equal(sent[1].syncData.lines[0].chars[0], 1);
  assert.equal(sent[1].target.ranges[0].end, 0);
  tracker.stop();
});

test('loaded full data starts as baseline and same-count precision imports stay imports', async () => {
  const { tracker, sent } = fixture({ initial: snapshot(50, 'line') });
  tracker.enqueue('import', snapshot(50, 'character'));
  await tracker.submission(snapshot(50, 'character'));
  assert.deepEqual(sent.map(event => event.action), ['start', 'import', 'checkpoint']);
  assert.equal(sent.every(event => event.target === undefined), true);
  tracker.stop();
});

test('effect applied after external import is separate from timing evidence', async () => {
  const { tracker, sent } = fixture();
  tracker.enqueue('import', snapshot(50));
  const styled = snapshot(50);
  styled.lines[0].kind = 'whisper';
  tracker.enqueue('effect', styled, { start: 0, end: 1 });
  await tracker.flush();
  assert.deepEqual(sent.map(event => event.action), ['start', 'import', 'effect']);
  assert.equal(sent[2].target.inputCount, undefined);
  tracker.stop();
});

test('failed network response retries the same event ID and sequence after crash recovery', async () => {
  let failure = true;
  const first = fixture({ request: event => {
    if (event.action === 'record' && failure) throw new Error('offline');
    return { success: true, sessionId: 'server-session', sequence: event.sequence };
  } });
  await first.tracker.flush();
  first.tracker.enqueue('record', snapshot(1), { start: 0, end: 1, inputCount: 1 });
  await assert.rejects(first.tracker.flush(), /offline/);
  const event = first.sent.at(-1);
  const restored = fixture({ saved: first.stored(), initial: snapshot(1) });
  await restored.tracker.flush();
  assert.equal(restored.sent[0].action, 'record');
  assert.equal(restored.sent[0].eventId, event.eventId);
  assert.equal(restored.sent[0].sequence, event.sequence);
  failure = false;
  first.tracker.stop();
  restored.tracker.stop();
});

test('a rejected work event is retained but never repeatedly posted by heartbeat, edits, flush or close', async () => {
  const rejection = Object.assign(new Error('Bad Request'), { status: 400 });
  const value = fixture({ request: () => { throw rejection; } });
  value.tracker.enqueue('import', snapshot(1));
  await assert.rejects(value.tracker.flush(), error => error === rejection);
  const rejected = copy(value.tracker.__test.getState().queue[0]);
  assert.equal(value.sent.length, 1);
  value.tracker.interact();
  for (let tick = 1; tick <= 20; tick++) {
    value.setClock(tick * 20000);
    value.tracker.heartbeat();
  }
  value.tracker.enqueue('record', snapshot(1), { start: 0, end: 1, inputCount: 1 });
  await assert.rejects(value.tracker.flush(), error => error === rejection);
  await assert.rejects(value.tracker.submission(snapshot(1)), error => error === rejection);
  value.tracker.stop();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(value.sent.length, 1);
  assert.deepEqual(value.tracker.__test.getState().queue[0], rejected);
  assert.deepEqual(value.tracker.__test.getState().queue.map(event => event.action), ['start', 'import', 'record']);
  assert.equal(value.stored().queue.length, 3);
  assert.equal(value.tracker.__test.getState().sequence, 0);
});

test('transient server errors remain retryable with the same durable event', async () => {
  let fail = true;
  const value = fixture({ request: event => {
    if (fail) throw Object.assign(new Error('Unavailable'), { status: 503 });
    return { success: true, sessionId: 'server-session', sequence: event.sequence };
  } });
  value.tracker.enqueue('import', snapshot(1));
  await assert.rejects(value.tracker.flush(), /Unavailable/);
  const event = copy(value.sent[0]);
  fail = false;
  await value.tracker.flush();
  assert.deepEqual(value.sent.map(({ action }) => action), ['start', 'start', 'import']);
  assert.deepEqual(value.sent[1], event);
  assert.equal(value.tracker.__test.getState().queue.length, 0);
  value.tracker.stop();
});

test('the actual work transport preserves HTTP 400 when its error body is not JSON', async () => {
  const source = scoreHandlers;
  const start = source.indexOf('\tconst ensureScoreTracker =');
  const end = source.indexOf('\tconst captureScoreWork =', start);
  let request;
  let cleared = 0;
  const sent = [];
  const context = vm.createContext({
    syncCreatorDraftStore: {},
    requestSyncCreatorWork,
    useCallback: callback => callback,
    isCompleteSyncCreatorLrclibSource,
    scoreContextRef: { current: { ready: true, accountId: 'account', isrc: 'USAAA2600001',
      trackUri: 'spotify:track:abc', initialSyncData: snapshot(0) } },
    scoreTrackerRef: { current: null }, scorePendingEventsRef: { current: [] },
    Utils: { getUserHash: () => 'account', getApiHeaders: value => value },
    I18n: { t: (key, { status }) => `Server returned HTTP ${status}` },
    readSyncCreatorCodec: () => undefined,
    createSyncCreatorScoreTracker(options) {
      assert.equal(options.storage, context.syncCreatorDraftStore);
      request = options.request;
      return { scope: 'account:USAAA2600001:lrclib' };
    },
    AbortController, setTimeout: () => 1, clearTimeout: () => { cleared++; },
    fetch: async (url, options) => {
      sent.push({ url, payload: JSON.parse(options.body), signal: options.signal });
      return { ok: false, status: 400, json: async () => { throw new SyntaxError('Bad Request'); } };
    }
  });
  vm.runInContext(`${source.slice(start, end)}\nensureScoreTracker();`, context);
  const payload = { action: 'start', eventId: 'transport-test', syncData: snapshot(0) };
  await assert.rejects(request(payload), error => error.status === 400 && /HTTP 400/.test(error.message));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://lyrics.api.ivl.is/lyrics/sync-data/work');
  assert.deepEqual(sent[0].payload, payload);
  assert.equal(sent[0].signal.aborted, false);
  assert.equal(cleared, 1);
});

test('source validation rejects metadata the backend cannot accept before creating work', () => {
  const valid = snapshot(0).source;
  assert.equal(isCompleteSyncCreatorLrclibSource(valid), true);
  for (const duration of ['120', null, undefined, NaN, Infinity, -1, 86401]) {
    assert.equal(isCompleteSyncCreatorLrclibSource({ ...valid, duration }), false);
  }
  assert.equal(isCompleteSyncCreatorLrclibSource({ ...valid, lineCharCounts: [2001], lineCount: 1, textCharCount: 2001 }), false);
  assert.equal(isCompleteSyncCreatorLrclibSource({ ...valid, lineCharCounts: Array(5001).fill(0), lineCount: 5001, textCharCount: 0 }), false);
  const start = scoreHandlers.indexOf('\tconst ensureScoreTracker =');
  const end = scoreHandlers.indexOf('\tconst captureScoreWork =', start);
  let creates = 0;
  const context = vm.createContext({
    useCallback: callback => callback, isCompleteSyncCreatorLrclibSource,
    scoreContextRef: { current: { ready: true, accountId: 'account', isrc: 'USAAA2600001',
      initialSyncData: { ...snapshot(0), source: { ...valid, duration: '120' } } } },
    createSyncCreatorScoreTracker() { creates++; }
  });
  vm.runInContext(`${scoreHandlers.slice(start, end)}\nglobalThis.result = ensureScoreTracker();`, context);
  assert.equal(creates, 0);
  assert.equal(context.result, null);
});

const backwardsSnapshot = () => {
  const data = snapshot(1);
  data.lines[0].chars = [2, 1];
  return data;
};
const backwardsSnapshotError = () => Object.assign(
  new Error('Invalid work snapshot: Line 1, char 1: time goes backwards'), { status: 400 }
);
const legacyWork = (queue) => ({
  version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'server-session', sequence: 2,
  lastSnapshot: snapshot(0), queue
});
const legacyEvent = (action = 'record') => ({
  eventId: 'legacy-invalid-event', action, syncData: backwardsSnapshot(), activeSeconds: 40,
  target: { start: 0, end: 1, partId: 'b', granularity: 'character', inputCount: 2,
    inputIndexes: [0, 1], ranges: [{ start: 0, end: 1 }] }
});

test('a rejected historical snapshot repairs in FIFO order before a valid checkpoint', async () => {
  const original = legacyEvent();
  const checkpoint = { eventId: 'later-valid-checkpoint', action: 'checkpoint', syncData: snapshot(2), activeSeconds: 0 };
  const repaired = snapshot(1);
  repaired.source = { ...original.syncData.source, lrclibId: 'historical-source' };
  original.syncData.source = copy(repaired.source);
  let repairCalls = 0;
  const value = fixture({ saved: legacyWork([original, checkpoint]), initial: snapshot(3),
    repairSnapshot: data => {
      repairCalls++;
      assert.deepEqual(data, original.syncData);
      return repaired;
    },
    request: event => {
      if (event.action === 'record') throw backwardsSnapshotError();
      if (event.action === 'import') {
        const durable = value.stored().queue[0];
        assert.equal(durable.snapshotRepaired, true);
        assert.equal(durable.action, 'import');
        assert.deepEqual(durable.syncData, repaired);
        assert.equal(durable.target, undefined);
        assert.equal(durable.activeSeconds, 0);
      }
      return { success: true, sessionId: 'server-session', sequence: event.sequence };
    }
  });
  await value.tracker.flush();
  assert.equal(repairCalls, 1);
  assert.deepEqual(value.sent.map(event => event.action), ['record', 'import', 'checkpoint']);
  assert.deepEqual(value.sent.map(event => event.eventId), [original.eventId, original.eventId, checkpoint.eventId]);
  assert.deepEqual(value.sent.map(event => event.sequence), [3, 3, 4]);
  assert.deepEqual(value.sent[1].syncData, repaired);
  assert.deepEqual(value.sent[2].syncData, checkpoint.syncData);
  assert.equal(value.sent[1].target, undefined);
  assert.equal(value.sent[1].activeSeconds, 0);
  assert.equal(value.sent.every(event => event.snapshotRepaired === undefined), true);
  assert.equal(value.tracker.__test.getState().sequence, 4);
  assert.equal(value.tracker.__test.getState().queue.length, 0);
  value.tracker.stop();
});

test('repaired start stays a baseline start with the same ID and zero sequence', async () => {
  const original = legacyEvent('start');
  let repairCalls = 0;
  const value = fixture({ saved: { ...legacyWork([original]), sessionId: '', sequence: 0 },
    repairSnapshot: () => { repairCalls++; return snapshot(1); },
    request: event => {
      if (event.syncData.lines[0].chars[1] === 1) throw backwardsSnapshotError();
      return { success: true, sessionId: 'server-session', sequence: event.sequence };
    }
  });
  const receipt = await value.tracker.submission(snapshot(2));
  assert.equal(repairCalls, 1);
  assert.deepEqual(value.sent.map(event => event.action), ['start', 'start', 'checkpoint']);
  assert.deepEqual(value.sent.map(event => event.sequence), [0, 0, 1]);
  assert.equal(value.sent[0].eventId, value.sent[1].eventId);
  assert.equal(value.sent[1].target, undefined);
  assert.equal(value.sent[1].activeSeconds, 0);
  assert.deepEqual(receipt, { workSessionId: 'server-session', workSequence: 1 });
  value.tracker.stop();
});

for (const action of ['record', 'effect', 'checkpoint', 'heartbeat', 'import']) {
  test(`repaired legacy ${action} carries only import provenance, preserving later manual evidence`, async () => {
    const original = legacyEvent(action);
    const later = { ...legacyEvent('record'), eventId: 'later-manual-event', syncData: snapshot(2), activeSeconds: 10 };
    const value = fixture({ saved: legacyWork([original, later]), repairSnapshot: () => snapshot(1),
      request: event => {
        if (event.syncData.lines[0].chars[1] === 1) throw backwardsSnapshotError();
        return { success: true, sessionId: 'server-session', sequence: event.sequence };
      }
    });
    await value.tracker.flush();
    assert.equal(value.sent[1].action, 'import');
    assert.equal(value.sent[1].target, undefined);
    assert.equal(value.sent[1].activeSeconds, 0);
    assert.equal(value.sent[1].eventId, original.eventId);
    assert.deepEqual(value.sent[2].target, later.target);
    assert.equal(value.sent[2].action, 'record');
    assert.equal(value.sent[2].activeSeconds, 10);
    assert.equal(value.sent[2].sequence, 4);
    value.tracker.stop();
  });
}

test('a lost repaired acknowledgement reloads the identical durable request without repairing again', async () => {
  const original = legacyEvent();
  const checkpoint = { eventId: 'later-valid-checkpoint', action: 'checkpoint', syncData: snapshot(2), activeSeconds: 0 };
  let acceptedPayload;
  let repairCalls = 0;
  const first = fixture({ saved: legacyWork([original, checkpoint]),
    repairSnapshot: () => { repairCalls++; return snapshot(1); },
    request: event => {
      if (event.action === 'record') throw backwardsSnapshotError();
      acceptedPayload = copy(event);
      assert.equal(first.stored().queue[0].snapshotRepaired, true);
      throw new Error('lost acknowledgement');
    }
  });
  await assert.rejects(first.tracker.flush(), /lost acknowledgement/);
  const saved = first.stored();
  assert.equal(saved.sequence, 2);
  assert.equal(saved.queue[0].eventId, original.eventId);
  assert.equal(saved.queue[0].action, 'import');
  assert.equal(saved.queue[0].target, undefined);
  first.setAuthorized(false);
  first.tracker.stop();
  const restored = fixture({ saved, repairSnapshot: () => { repairCalls++; throw new Error('must not repair twice'); },
    request: event => {
      if (event.eventId === original.eventId) assert.deepEqual(event, acceptedPayload);
      return { success: true, sessionId: 'server-session', sequence: event.sequence };
    }
  });
  await restored.tracker.flush();
  assert.equal(repairCalls, 1);
  assert.deepEqual(restored.sent.map(event => event.action), ['import', 'checkpoint']);
  assert.deepEqual(restored.sent.map(event => event.sequence), [3, 4]);
  assert.equal(restored.tracker.__test.getState().queue.length, 0);
  restored.tracker.stop();
});

test('repair can happen only once per event, including after a storage reload', async () => {
  let repairCalls = 0;
  const repairSnapshot = () => { repairCalls++; return snapshot(repairCalls + 1); };
  const first = fixture({ saved: legacyWork([legacyEvent()]), repairSnapshot,
    request: () => { throw backwardsSnapshotError(); }
  });
  await assert.rejects(first.tracker.flush(), /time goes backwards/);
  await assert.rejects(first.tracker.flush(), /time goes backwards/);
  assert.equal(repairCalls, 1);
  assert.equal(first.tracker.__test.getState().queue[0].action, 'import');
  const saved = first.stored();
  first.setAuthorized(false);
  first.tracker.stop();
  const restored = fixture({ saved, repairSnapshot, request: () => { throw backwardsSnapshotError(); } });
  await assert.rejects(restored.tracker.flush(), /time goes backwards/);
  assert.equal(repairCalls, 1);
  assert.deepEqual(restored.tracker.__test.getState().queue, saved.queue);
  restored.setAuthorized(false);
  restored.tracker.stop();
});

test('failed repair persistence prevents retrying until the repaired event is durably saved', async () => {
  let blockSave = false;
  const value = fixture({ saved: legacyWork([legacyEvent()]),
    repairSnapshot: () => { blockSave = true; return snapshot(1); },
    save: () => { if (blockSave) throw new Error('storage unavailable'); },
    request: event => {
      if (event.action === 'record') throw backwardsSnapshotError();
      return { success: true, sessionId: 'server-session', sequence: event.sequence };
    }
  });
  await assert.rejects(value.tracker.flush(), /storage unavailable/);
  assert.deepEqual(value.sent.map(event => event.action), ['record']);
  assert.equal(value.stored().queue[0].action, 'record');
  assert.equal(value.tracker.__test.getState().queue[0].action, 'import');
  blockSave = false;
  await value.tracker.flush();
  assert.equal(value.sent[1].action, 'import');
  assert.equal(value.sent[1].eventId, value.sent[0].eventId);
  assert.equal(value.sent[1].sequence, value.sent[0].sequence);
  value.tracker.stop();
});

for (const [label, error] of [
  ['network failure', new Error('Invalid work snapshot: Line 1, char 1: time goes backwards')],
  ['another validation error', Object.assign(new Error('Invalid work snapshot: Line 1, char 1: invalid time value'), { status: 400 })],
  ['another endpoint', Object.assign(new Error('Invalid sync data: Line 1, char 1: time goes backwards'), { status: 400 })],
  ['server failure', Object.assign(backwardsSnapshotError(), { status: 500 })],
  ['untyped status', Object.assign(backwardsSnapshotError(), { status: '400' })]
]) {
  test(`snapshot recovery refuses ${label} and preserves the original queue`, async () => {
    const saved = legacyWork([legacyEvent()]);
    let repairCalls = 0;
    const value = fixture({ saved, repairSnapshot: () => { repairCalls++; return snapshot(1); },
      request: () => { throw error; }
    });
    await assert.rejects(value.tracker.flush());
    assert.equal(repairCalls, 0);
    assert.deepEqual(value.tracker.__test.getState().queue, saved.queue);
    assert.equal(value.tracker.__test.getState().sequence, saved.sequence);
    value.setAuthorized(false);
    value.tracker.stop();
  });
}

for (const [label, repair] of [
  ['missing callback', null],
  ['null result', () => null],
  ['identical result', data => data],
  ['only transient source changes', data => ({ ...data, source: { ...data.source, searchSource: 'changed' } })],
  ['invalid result shape', () => ({})],
  ['throwing callback', data => { data.lines[0].chars[1] = 3; throw new Error('cannot repair'); }]
]) {
  test(`snapshot recovery refuses ${label} without changing rejected evidence`, async () => {
    const saved = legacyWork([legacyEvent()]);
    let repairCalls = 0;
    const value = fixture({ saved,
      repairSnapshot: repair && (data => { repairCalls++; return repair(data); }),
      request: () => { throw backwardsSnapshotError(); }
    });
    await assert.rejects(value.tracker.flush(), /time goes backwards/);
    await assert.rejects(value.tracker.flush(), /time goes backwards/);
    assert.equal(repairCalls, repair ? 1 : 0);
    assert.deepEqual(value.tracker.__test.getState().queue, saved.queue);
    assert.equal(value.tracker.__test.getState().sequence, saved.sequence);
    value.setAuthorized(false);
    value.tracker.stop();
  });
}

test('submission fails closed when pending work cannot be acknowledged', async () => {
  const { tracker } = fixture({ request: () => { throw new Error('offline'); } });
  await assert.rejects(tracker.submission(snapshot(1)), /offline/);
  assert.equal(tracker.__test.getState().queue.at(-1).action, 'checkpoint');
  tracker.stop();
});

test('idle editor earns no time and a real interaction grants at most 60 seconds without another input', async () => {
  const { tracker, setClock, sent } = fixture();
  tracker.enqueue('import', snapshot(1));
  await tracker.flush();
  setClock(20000); tracker.heartbeat();
  assert.equal(sent.length, 2);
  tracker.interact();
  for (const clock of [40000, 60000, 80000, 100000, 120000]) {
    setClock(clock); tracker.heartbeat(); await tracker.flush();
  }
  assert.equal(sent.reduce((total, event) => total + event.activeSeconds, 0), 60);
  tracker.stop();
});

test('looking at a song in the editor sends and stores nothing', async () => {
  const { tracker, setClock, sent, stored } = fixture();
  await tracker.flush();
  for (let clock = 0; clock <= 100000; clock += 20000) {
    setClock(clock); tracker.interact(); tracker.heartbeat();
  }
  tracker.observe(snapshot(0));
  tracker.stop();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sent, []);
  assert.equal(stored(), null);
});

test('the first edit opens the session and brings the last seconds before it', async () => {
  const target = { start: 0, end: 1, inputCount: 2, inputIndexes: [0, 1], ranges: [{ start: 0, end: 1 }] };
  const { tracker, setClock, sent } = fixture();
  await tracker.ready;
  for (let clock = 0; clock <= 100000; clock += 20000) {
    setClock(clock); tracker.interact(); tracker.heartbeat();
  }
  tracker.enqueue('record', snapshot(1), target);
  await tracker.flush();
  assert.deepEqual(sent.map(event => [event.action, event.sequence, event.syncData.lines.length, event.activeSeconds]),
    [['start', 0, 0, 40], ['record', 1, 1, 40]]);
  assert.deepEqual(sent[1].target, target);
  assert.equal(tracker.__test.getPendingSeconds(), 0, 'earlier time cannot be claimed later');
  tracker.stop();
});

test('lyrics chosen before the first edit are where the work starts', async () => {
  const chosen = count => ({ ...snapshot(count), source: { ...snapshot(0).source, lrclibId: '2', lyricsFingerprint: 'lrclib-def-456' } });
  const { tracker, sent } = fixture();
  await tracker.ready;
  tracker.observe(chosen(0));
  tracker.enqueue('record', chosen(1), { start: 0, end: 1, inputCount: 1 });
  tracker.observe(snapshot(1));
  await tracker.flush();
  assert.deepEqual(sent.map(event => [event.action, event.syncData.source.lrclibId, event.syncData.lines.length]), [['start', '2', 0], ['record', '2', 1]]);
  tracker.stop();
});

test('hidden/suspended intervals and closing/reopening never invent active work time', async () => {
  const { tracker, setClock, setActive, sent, stored } = fixture();
  tracker.enqueue('import', snapshot(1));
  await tracker.flush();
  tracker.interact();
  setClock(10000); tracker.heartbeat(); await tracker.flush();
  setActive(false); tracker.suspend();
  setClock(20000); setActive(true); tracker.heartbeat(); await tracker.flush();
  setClock(40000); tracker.interact();
  setClock(3600000); tracker.heartbeat(); await tracker.flush();
  assert.equal(sent.reduce((total, event) => total + event.activeSeconds, 0), 10);
  const restored = fixture({ saved: stored() });
  restored.setClock(20000); restored.tracker.heartbeat(); await restored.tracker.flush();
  assert.equal(restored.sent.length, 0);
  tracker.stop(); restored.tracker.stop();
});

test('account switch cannot send or claim queued work under another identity', async () => {
  const { tracker, setAuthorized, sent } = fixture();
  tracker.enqueue('import', snapshot(1));
  await tracker.flush();
  setAuthorized(false);
  assert.equal(tracker.enqueue('import', snapshot(50)), false);
  await assert.rejects(tracker.submission(snapshot(50)), /account changed/);
  assert.equal(sent.length, 2);
  tracker.stop();
});

test('unexpected acknowledgement preserves the pending event', async () => {
  const { tracker } = fixture({ request: event => ({ success: true, sessionId: 'server-session', sequence: event.action === 'start' ? 0 : 500 }) });
  await tracker.flush();
  tracker.enqueue('record', snapshot(1), { start: 0, end: 1, inputCount: 1 });
  await assert.rejects(tracker.flush(), /acknowledgement/);
  assert.equal(tracker.__test.getState().queue.length, 1);
  tracker.stop();
});

test('stale sequence resumes only from the acknowledged server snapshot and retains pending edits', async () => {
  const initial = snapshot(2);
  let lastSequence = 7;
  const fixtureValue = fixture({ saved: { version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'server-session', sequence: 2, queue: [], lastSnapshot: initial },
    initial, request: event => {
      if (event.action === 'resume') return { success: true, sessionId: 'server-session', sequence: lastSequence, syncData: initial, lastEventId: 'other-checkpoint', sameSession: true };
      if (event.sequence !== lastSequence + 1) throw Object.assign(new Error('stale'), { status: 409 });
      lastSequence = event.sequence;
      return { success: true, sessionId: 'server-session', sequence: lastSequence };
    } });
  fixtureValue.tracker.enqueue('import', snapshot(50));
  const receipt = await fixtureValue.tracker.submission(snapshot(50));
  assert.equal(receipt.workSequence, 9);
  assert.deepEqual(fixtureValue.sent.map(event => event.action), ['import', 'resume', 'import', 'checkpoint']);
  assert.equal(fixtureValue.sent[0].eventId, fixtureValue.sent[2].eventId);
  fixtureValue.tracker.stop();
});

test('resume acknowledges an exact event ID and snapshot without replaying a saved record', async () => {
  const completed = snapshot(1);
  const fixtureValue = fixture({ saved: { version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'server-session', sequence: 2,
    lastSnapshot: snapshot(0), queue: [{ eventId: 'already-saved-event', action: 'record', syncData: completed, target: { start: 0, end: 1 }, activeSeconds: 0 }] },
    request: event => {
      if (event.action === 'resume') return { success: true, sessionId: 'server-session', sequence: 3, syncData: completed, lastEventId: 'already-saved-event', sameSession: true };
      throw Object.assign(new Error('stale'), { status: 409 });
    } });
  await fixtureValue.tracker.flush();
  assert.deepEqual(fixtureValue.sent.map(event => event.action), ['record', 'resume']);
  assert.equal(fixtureValue.tracker.__test.getState().queue.length, 0);
  fixtureValue.tracker.stop();
});

test('other work in the session of this editor leads to a session of its own with every pending edit', async () => {
  const target = { start: 2, end: 3, inputCount: 2, inputIndexes: [2, 3], ranges: [{ start: 2, end: 3 }] };
  const { tracker, sent } = fixture({ saved: { version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'shared-session', sequence: 2, queue: [], lastSnapshot: snapshot(1) },
    request: event => {
      if (event.action === 'resume') return { success: true, sessionId: 'shared-session', sequence: 20, syncData: snapshot(49), lastEventId: 'another-editor', sameSession: true };
      if (event.sessionId === 'shared-session') throw Object.assign(new Error('stale'), { status: 409 });
      return { success: true, sessionId: 'new-session', sequence: event.sequence };
    } });
  tracker.enqueue('record', snapshot(2), target);
  tracker.enqueue('import', snapshot(50));
  assert.deepEqual(await tracker.submission(snapshot(50)), { workSessionId: 'new-session', workSequence: 3 });
  assert.deepEqual(sent.map(event => event.action), ['record', 'resume', 'start', 'record', 'import', 'checkpoint']);
  assert.deepEqual(sent[2].syncData, snapshot(1), 'it starts from what the server last confirmed');
  assert.deepEqual(sent[3].target, target);
  tracker.stop();
});

test('a server that refuses every session keeps the queue and stops background conflicts', async () => {
  const saved = { version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'server-session', sequence: 2, queue: [], lastSnapshot: snapshot(1) };
  const { tracker, sent } = fixture({ saved, repairSnapshot: () => assert.fail('a conflict repairs nothing'),
    request: () => { throw Object.assign(backwardsSnapshotError(), { status: 409 }); } });
  tracker.enqueue('import', snapshot(50));
  await assert.rejects(tracker.flush(), /conflicts with a session open elsewhere/);
  const count = sent.length;
  assert.ok(count <= 4, sent.map(event => event.action).join(' '));
  tracker.heartbeat();
  await assert.rejects(tracker.submission(snapshot(50)), /conflicts with a session open elsewhere/);
  assert.equal(sent.length, count);
  assert.deepEqual(tracker.__test.getState().queue.map(event => event.action), ['start', 'import']);
  tracker.stop();
});

test('an idle other session is handed over using its unchanged server baseline', async () => {
  const baseline = snapshot(1);
  const fixtureValue = fixture({ saved: { version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'old-session', sequence: 2, queue: [], lastSnapshot: baseline },
    request: event => {
      if (event.action === 'resume') return { success: true, sessionId: 'other-session', sequence: 8, syncData: baseline, lastEventId: 'other-event', sameSession: false };
      if (event.sessionId === 'old-session') throw Object.assign(new Error('stale'), { status: 409 });
      return { success: true, sessionId: 'new-session', sequence: event.sequence };
    } });
  fixtureValue.tracker.enqueue('import', snapshot(50));
  await fixtureValue.tracker.flush();
  assert.deepEqual(fixtureValue.sent.map(event => event.action), ['import', 'resume', 'start', 'import']);
  assert.deepEqual(fixtureValue.sent[2].syncData, baseline);
  fixtureValue.tracker.stop();
});

test('same contents with a different event ID cannot silently discard pending manual evidence', async () => {
  const after = snapshot(2);
  const fixtureValue = fixture({ saved: { version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'server-session', sequence: 2,
    lastSnapshot: snapshot(1), queue: [{ eventId: 'my-record-event', action: 'record', syncData: after, target: { start: 2, end: 3 }, activeSeconds: 0 }] },
    request: event => {
      if (event.action === 'resume') return { success: true, sessionId: 'server-session', sequence: 3, syncData: after, lastEventId: 'different-record-event', sameSession: true };
      if (event.sessionId === 'server-session') throw Object.assign(new Error('stale'), { status: 409 });
      return { success: true, sessionId: 'new-session', sequence: event.sequence };
    } });
  await fixtureValue.tracker.flush();
  assert.deepEqual(fixtureValue.sent.map(event => event.action), ['record', 'resume', 'start', 'record']);
  assert.deepEqual(fixtureValue.sent[2].syncData, snapshot(1));
  assert.equal(fixtureValue.sent[3].eventId, 'my-record-event');
  assert.deepEqual(fixtureValue.sent[3].target, { start: 2, end: 3 });
  fixtureValue.tracker.stop();
});

test('an unrelated repeated 409 stops after one resume instead of looping forever', async () => {
  const initial = snapshot(1);
  const fixtureValue = fixture({ saved: { version: 1, scope: 'account-A:USAAA2600001:lrclib', sessionId: 'server-session', sequence: 2, queue: [], lastSnapshot: initial },
    request: event => {
      if (event.action === 'resume') return { success: true, sessionId: 'server-session', sequence: 2, syncData: initial, lastEventId: 'last-event', sameSession: true };
      throw Object.assign(new Error('conflict'), { status: 409 });
    } });
  fixtureValue.tracker.enqueue('import', snapshot(50));
  await assert.rejects(fixtureValue.tracker.flush(), /conflicts with a session open elsewhere/);
  assert.deepEqual(fixtureValue.sent.map(event => event.action), ['import', 'resume', 'import']);
  fixtureValue.tracker.stop();
});

test('login before submit claims only anonymous import provenance, never anonymous manual actions', () => {
  const source = scoreHandlers;
  const start = source.indexOf('\tconst ensureScoreTracker =');
  const end = source.indexOf('\tconst markScoreTimingInput =', start);
  let token = '';
  const events = [];
  let initial;
  const context = vm.createContext({
    syncCreatorDraftStore: {},
    useCallback: callback => callback,
    isCompleteSyncCreatorLrclibSource,
    scoreContextRef: { current: { ready: true, accountId: '', isrc: 'USAAA2600001', trackUri: 'spotify:track:abc', initialSyncData: snapshot(0), buildSnapshot: data => copy(data) } },
    scoreTrackerRef: { current: null }, scorePendingEventsRef: { current: [] },
    Utils: { getAuthToken: () => token, getUserHash: () => token ? 'account' : '' },
    readSyncCreatorCodec: () => undefined,
    createSyncCreatorScoreTracker(options) {
      initial = options.initialSyncData;
      return { scope: `${options.accountId}:${options.isrc}:lrclib`, enqueue: (...args) => events.push(copy(args)) };
    }
  });
  vm.runInContext(`${source.slice(start, end)}\nglobalThis.capture = captureScoreWork; globalThis.ensure = ensureScoreTracker;`, context);
  context.capture('import', snapshot(50));
  context.capture('record', snapshot(50), { start: 0, end: 1, inputCount: 2 });
  assert.equal(context.scorePendingEventsRef.current.length, 1);
  token = 'token';
  context.scoreContextRef.current.accountId = 'account';
  context.scoreContextRef.current.initialSyncData = snapshot(50);
  context.ensure();
  assert.equal(initial.lines.length, 0);
  assert.deepEqual(events.map(event => event[0]), ['import']);
  assert.equal(events[0][1].lines.length, 50);
  assert.equal(context.scorePendingEventsRef.current.length, 0);
});

test('restored anonymous import hint only recreates an import event from the verified draft', () => {
  const source = readSyncCreatorFixture();
  const start = source.indexOf('\t\tif (editor.scoreImportBaseline && restoredSyncData)');
  const end = source.indexOf('\n\t\tsetProviderValue(restoredProvider);', start);
  const pending = [];
  const context = vm.createContext({
    editor: { scoreImportBaseline: snapshot(2), action: 'record', inputCount: 1000 },
    restoredSyncData: snapshot(50), flatLyricsChars: [], trackUri: 'spotify:track:abc',
    sanitizeSyncCreatorSyncData: value => copy(value),
    scorePendingEventsRef: { current: pending }
  });
  vm.runInContext(source.slice(start, end), context);
  assert.equal(pending[0].action, 'import');
  assert.equal(pending[0].accountId, '');
  assert.equal(pending[0].target, undefined);
  assert.equal(pending[0].baseline.lines.length, 2);
  assert.equal(pending[0].syncData.lines.length, 50);
  vm.runInContext(source.slice(start, end), context);
  assert.equal(pending.length, 1);
});

test('creator exports never attach trusted credit fields', () => {
  const source = readSyncCreatorFixture();
  assert.match(source, /saveWork: \(data, isrc\) => [\s\S]+?return tracker\.submission\(data\)/);
  const exportCode = readFileSync(new URL('../src/features/sync/syncCreatorFileTransfer.mjs', import.meta.url), 'utf8');
  assert.match(exportCode, /JSON\.stringify\(encoded, null, 2\)/);
  assert.doesNotMatch(exportCode, /workSessionId|workSequence|manualCredit/);
});

test('an import records work against its target baseline before changing the editor', () => {
  const data = snapshot(2);
  const publishedBaseline = snapshot(1);
  const source = { ...data.source, lrclibId: '22', lyricsFingerprint: 'target-text' };
  const order = [];
  const target = {
    lrclibSource: source, lyricsChars: Array(100).fill('a'), publishedBaseline,
    activate() { order.push('activate'); },
  };
  const encoding = { editingVersion: 5, trackDurationMs: 120000, compactSyncCreatorSyncData: codec.encode };
  const inputRef = { current: 'previous input' };
  const pendingEffectsRef = { current: new Set(['previous effect']) };
  let work;
  commitSyncCreatorFileImport(data, target, {
    cancelSourceLoading() { order.push('cancel previous load'); },
    draft: { beginDraftImport() {}, adoptImportedDraftKey() {}, markDraftDirty() {} },
    layout: new Proxy({}, { get: () => () => {} }),
    editor: {
      resetCurrentSyncInput() {},
      setSyncData(imported) { assert.strictEqual(imported, data); order.push('set imported timing'); },
      setSelectedLrclibSourceValue(selected) { assert.strictEqual(selected, source); },
    },
    score: {
      inputRef, pendingEffectsRef, encoding,
      captureWork(action, imported, eventTarget, prepared) {
        assert.equal(action, 'import');
        assert.strictEqual(imported, data);
        assert.equal(eventTarget, undefined);
        assert.equal(inputRef.current, null);
        assert.equal(pendingEffectsRef.current.size, 0);
        order.push('capture import');
        work = prepared;
      },
    },
  });
  assert.deepEqual(order, ['capture import', 'cancel previous load', 'activate', 'set imported timing']);
  assert.deepEqual(codec.decode(work.snapshot).source, source);
  assert.deepEqual(codec.decode(work.baseline).source, source);
  assert.equal(codec.decode(work.snapshot).lines.length, 2);
  assert.equal(codec.decode(work.baseline).lines.length, 1);
  assert.equal(codec.decode(work.snapshot).trackDurationMs, 120000);
  const newSourceWork = buildSyncCreatorImportedScoreWork(data, { ...target, publishedBaseline: null }, encoding);
  assert.equal(codec.decode(newSourceWork.baseline).lines.length, 0);
  assert.deepEqual(codec.decode(newSourceWork.baseline).source, source);
});

test('creator waits for draft hydration before starting a server work session', () => {
  const source = scoreHandlers;
  const start = source.indexOf('\tconst ensureScoreTracker =');
  const end = source.indexOf('\tconst captureScoreWork =', start);
  let created = 0;
  const context = vm.createContext({
    syncCreatorDraftStore: {},
    useCallback: callback => callback,
    isCompleteSyncCreatorLrclibSource,
    scoreContextRef: { current: { ready: false, accountId: 'account', isrc: 'USAAA2600001', initialSyncData: snapshot(0) } },
    scoreTrackerRef: { current: null }, scorePendingEventsRef: { current: [] },
    readSyncCreatorCodec: () => undefined,
    createSyncCreatorScoreTracker(options) {
      created++;
      return { scope: `${options.accountId}:${options.isrc}:lrclib` };
    }
  });
  vm.runInContext(`${source.slice(start, end)}\nglobalThis.ensure = ensureScoreTracker;`, context);
  assert.equal(context.ensure(), null);
  assert.equal(created, 0);
  context.scoreContextRef.current.ready = true;
  context.scoreContextRef.current.initialSyncData = snapshot(50);
  assert.ok(context.ensure());
  assert.equal(created, 1);
});

function recordingHarness({ indexes = [0, 1, 2, 3], partId = null, pendingEffects = [] } = {}) {
  const capture = [];
  const refs = indexes.map(absoluteIndex => ({ absoluteIndex }));
  const lineStart = Math.min(...indexes);
  const lineEnd = Math.max(...indexes);
  const part = partId ? { id: partId, kind: 'whisper', ranges: [{ start: lineStart, end: lineEnd }], chars: indexes.map((_, i) => i + 1) } : null;
  const line = { start: lineStart, end: lineEnd, kind: 'whisper', chars: Array.from({ length: lineEnd - lineStart + 1 }, (_, i) => i + 1), ...(part ? { parallel: { parts: [part] } } : {}) };
  const context = vm.createContext({
    useCallback: callback => callback,
    scoreInputContextRef: { current: { key: `${lineStart}:${partId || 'full'}`, refs } },
    scoreInputRef: { current: null },
    scorePendingEffectsRef: { current: new Map(pendingEffects.map((value, index) => [String(index), value])) },
    ensureScoreTracker: () => ({ interact() {} }),
    currentLineCharRefs: refs,
    lineStart, lineEnd,
    activeParallelTargetId: partId || 'full', activeParallelPart: part,
    existingLine: null,
    nextSyncData: { version: 5, lines: [line] },
    rawChars: indexes.map((_, i) => i + 1),
    isFiniteSyncCreatorTime: value => Number.isFinite(value),
    captureScoreWork: (...args) => capture.push(copy(args)),
    recordingCharIndexRef: { current: indexes.length - 1 }
  });
  const markStart = scoreHandlers.indexOf('\tconst markScoreTimingInput =');
  const markEnd = scoreHandlers.indexOf('\t}, [ensureScoreTracker]);', markStart) + '\t}, [ensureScoreTracker]);'.length;
  vm.runInContext(`${scoreHandlers.slice(markStart, markEnd)}\nglobalThis.mark = markScoreTimingInput;`, context);
  const commit = () => {
    const score = prepareSyncCreatorRecordingScore({
      scoreInput: context.scoreInputRef.current,
      pendingEffectsByKey: context.scorePendingEffectsRef.current,
      nextSyncData: context.nextSyncData,
      existingLine: context.existingLine,
      rawChars: context.rawChars,
      charRefs: refs,
      start: lineStart,
      end: lineEnd,
      activePart: part,
      activeParallelTargetId: context.activeParallelTargetId,
    });
    if (score) context.captureScoreWork('record', score.snapshot, score.work);
    context.scoreInputRef.current = null;
  };
  const recording = useSyncCreatorRecordingProgress({
    react: { useCallback: callback => callback, useEffect: () => {}, useRef: current => ({ current }) },
    mode: "record",
    line: { charCount: 0 },
    refs: { ...context, lyricsScrollRef: { current: null }, lastPaintedPlaybackIndexRef: { current: -1 } },
  });
  const trim = index => recording.setRecordingProgressIndex(index, { commitState: false, animate: false });
  return { mark: context.mark, commit, trim, capture };
}

test('actual creator input evidence excludes locked prefixes and interpolated unrecorded tails', () => {
  const harness = recordingHarness({ indexes: Array.from({ length: 10 }, (_, index) => 40 + index) });
  harness.mark(5, 6, 'character');
  harness.commit();
  assert.deepEqual(harness.capture[0][2].ranges, [{ start: 45, end: 46 }]);
  assert.deepEqual(harness.capture[0][2].inputIndexes, [45]);
  assert.equal(harness.capture[0][2].inputCount, 1);
});

test('actual creator backtracking removes canceled input and selected vocals keep noncontiguous ranges', () => {
  const harness = recordingHarness({ indexes: [10, 11, 20, 21], partId: 'b' });
  harness.mark(0, 1, 'word');
  harness.mark(2, 3, 'word');
  harness.trim(2);
  harness.commit();
  assert.deepEqual(harness.capture[0][2].ranges, [{ start: 10, end: 11 }, { start: 20, end: 20 }]);
  assert.equal(harness.capture[0][2].partId, 'b');
  assert.equal(harness.capture[0][2].granularity, 'word');
});

test('actual creator effect drafts commit independently and arbitrary existing sync data has no recording evidence', () => {
  const external = recordingHarness();
  external.commit();
  assert.equal(external.capture.length, 0);
  const manual = recordingHarness({ pendingEffects: [{ start: 0, expectedKind: 'whisper' }] });
  manual.mark(0, 3, 'character');
  manual.commit();
  assert.equal(manual.capture[0][0], 'record');
  assert.equal(manual.capture[0][1].lines[0].kind, undefined);
  manual.commit();
  assert.equal(manual.capture.length, 1);
});

test('a queued part outside its saved row is repaired as import provenance instead of blocking every submission', async () => {
  const outsideError = () => Object.assign(
    new Error('Invalid work snapshot: Line 24, parallel part 2: range 1 is outside the parent line'), { status: 400 }
  );
  const original = { ...legacyEvent('record'), syncData: snapshot(1) };
  const repaired = snapshot(2);
  let repairCalls = 0;
  const value = fixture({ saved: legacyWork([original]),
    repairSnapshot: () => { repairCalls++; return repaired; },
    request: event => {
      if (event.action === 'record') throw outsideError();
      return { success: true, sessionId: 'server-session', sequence: event.sequence };
    }
  });
  const receipt = await value.tracker.submission(snapshot(3));
  assert.equal(repairCalls, 1);
  assert.deepEqual(value.sent.map(event => event.action), ['record', 'import', 'checkpoint']);
  assert.deepEqual(value.sent[1].syncData, repaired);
  assert.equal(value.sent[1].target, undefined);
  assert.equal(value.sent[1].activeSeconds, 0);
  assert.deepEqual(receipt, { workSessionId: 'server-session', workSequence: 4 });
  value.tracker.stop();
});

// Overlapping line ranges, as an older editor queued after splitting and merging
// a line. The codec rejects them before anything is sent ("line offset").
const overlappingSnapshot = () => {
  const value = snapshot(2);
  value.lines[1] = { start: 1, end: 3, granularity: 'character', chars: [2, 2.2, 2.4] };
  return value;
};
const codecAcknowledging = event => ({ success: true, sessionId: 'server-session', sequence: event.sequence, contentHash: event.resultHash });

test('a queued snapshot the codec cannot encode is superseded by the next encodable one instead of blocking every submission', async () => {
  assert.throws(() => codec.encode(overlappingSnapshot()), /line offset/);
  const broken = { eventId: 'legacy-overlap', action: 'record', syncData: overlappingSnapshot(), activeSeconds: 40,
    target: { start: 0, end: 1, granularity: 'character', inputCount: 2, inputIndexes: [0, 1], ranges: [{ start: 0, end: 1 }] } };
  const later = { eventId: 'later-record', action: 'record', syncData: snapshot(2), activeSeconds: 20,
    target: { start: 2, end: 3, granularity: 'character', inputCount: 2, inputIndexes: [2, 3], ranges: [{ start: 2, end: 3 }] } };
  const value = fixture({ codec, saved: legacyWork([broken, later]), request: codecAcknowledging });
  const receipt = await value.tracker.submission(snapshot(3));
  assert.deepEqual(value.sent.map(event => event.action), ['import', 'record', 'checkpoint']);
  assert.equal(value.sent[0].eventId, 'legacy-overlap', 'the broken event keeps its ID and place');
  assert.equal(value.sent[0].target, undefined, 'it claims no manual input');
  assert.equal(value.sent[0].activeSeconds, 0);
  assert.equal(codec.decode(codec.applyPatch(codec.encode(snapshot(0)), value.sent[0].patch)).lines.length, 2,
    'it carries the next snapshot that encodes');
  assert.equal(value.sent[1].eventId, 'later-record', 'later manual evidence is kept');
  assert.equal(value.sent[1].activeSeconds, 20);
  assert.deepEqual(receipt, { workSessionId: 'server-session', workSequence: 5 });
  value.tracker.stop();
});

test('with no encodable snapshot anywhere the queue stays stopped and keeps its evidence', async () => {
  const broken = { eventId: 'legacy-overlap', action: 'record', syncData: overlappingSnapshot(), activeSeconds: 40 };
  const saved = legacyWork([broken]);
  const value = fixture({ codec, initial: overlappingSnapshot(), saved, request: codecAcknowledging });
  await assert.rejects(value.tracker.flush(), /Invalid work snapshot: Line timing: line offset/);
  assert.deepEqual(value.sent, []);
  assert.deepEqual(value.tracker.__test.getState().queue.map(event => [event.eventId, event.action, event.activeSeconds]),
    [['legacy-overlap', 'record', 40]]);
  value.setAuthorized(false);
  value.tracker.stop();
});

// The source of an older version of the lyrics: the server checks it against
// LRCLIB and rejects the event, which used to stop every later submission.
const staleSourced = (count) => {
  const value = snapshot(count);
  value.source = { ...value.source, lyricsFingerprint: 'lrclib-old-120', lineCharCounts: Array(60).fill(2), lineCount: 60, textCharCount: 120 };
  return value;
};
const sourceRejection = () => Object.assign(
  new Error('The lyric source has changed or its line boundaries do not match LRCLIB. Reload the source lyrics.'), { status: 400 });

test('a queued snapshot with an unverifiable LRCLIB source gives way to the current one instead of blocking every submission', async () => {
  const stale = { eventId: 'stale-record', action: 'record', syncData: staleSourced(1), activeSeconds: 30,
    target: { start: 0, end: 1, granularity: 'character', inputCount: 2, inputIndexes: [0, 1], ranges: [{ start: 0, end: 1 }] } };
  const staleLater = { eventId: 'stale-later', action: 'record', syncData: staleSourced(2), activeSeconds: 20 };
  const value = fixture({ codec, saved: legacyWork([stale, staleLater]),
    request: event => {
      if (event.eventId.startsWith('stale') && event.action === 'record') throw sourceRejection();
      return codecAcknowledging(event);
    }
  });
  const receipt = await value.tracker.submission(snapshot(3));
  assert.deepEqual(value.sent.map(event => event.action), ['record', 'import', 'checkpoint']);
  assert.notEqual(value.sent[1].eventId, value.sent[0].eventId);
  const superseded = codec.decode(codec.applyPatch(codec.encode(snapshot(0)), value.sent[1].patch));
  assert.equal(superseded.source.lyricsFingerprint, 'lrclib-abc-123', 'the current snapshot with its matching source');
  assert.equal(value.sent[1].target, undefined, 'it claims no manual input');
  assert.equal(value.sent[1].activeSeconds, 0);
  assert.ok(!value.sent.some(event => event.eventId === 'stale-later'), 'later events on the same stale source go with it');
  assert.deepEqual(receipt, { workSessionId: 'server-session', workSequence: 4 });
  value.tracker.stop();
});

test('when the current snapshot names the same unverifiable source the queue stops with the reload message', async () => {
  const stale = { eventId: 'stale-record', action: 'record', syncData: staleSourced(1), activeSeconds: 30 };
  const value = fixture({ initial: staleSourced(0), saved: legacyWork([stale]), request: () => { throw sourceRejection(); } });
  await assert.rejects(value.tracker.submission(staleSourced(2)), /Reload the source lyrics/);
  assert.equal(value.sent.length, 1, 'one request, no loop');
  assert.equal(value.tracker.__test.getState().queue[0].eventId, 'stale-record');
  value.setAuthorized(false);
  value.tracker.stop();
});

test('an already blocked score queue can submit a verified duplicate without replaying rejected evidence', async () => {
  const stale = { eventId: 'stale-record', action: 'record', syncData: staleSourced(1), activeSeconds: 30 };
  const value = fixture({ initial: staleSourced(0), saved: legacyWork([stale]), codec, request: event => {
    if (event.eventId === stale.eventId) throw sourceRejection();
    return codecAcknowledging(event);
  } });
  await assert.rejects(value.tracker.submission(staleSourced(2)), /Reload the source lyrics/);
  const replacement = staleSourced(2);
  replacement.source.lrclibId = '37711740';
  const original = structuredClone(replacement);
  const receipt = await value.tracker.submission(replacement);
  assert.deepEqual(replacement, original);
  assert.deepEqual(value.sent.map(event => event.action), ['record', 'import', 'checkpoint']);
  assert.equal(value.sent[1].activeSeconds, 0);
  const repaired = codec.decode(codec.applyPatch(codec.encode(snapshot(0)), value.sent[1].patch));
  assert.equal(repaired.source.lrclibId, '37711740');
  assert.deepEqual(repaired.lines, codec.decode(codec.encode(replacement)).lines);
  assert.deepEqual(receipt, { workSessionId: 'server-session', workSequence: 4 });
  value.tracker.stop();
});

test('the creator uses the resolved source instead of reviving a duplicate carried ID', () => {
  const lyricsText = 'The rain\nFalls slowly';
  const lyricsTextLrclibShape = getSyncCreatorLrclibTextShape(lyricsText);
  const base = { ...snapshot(0).source, lineCount: 2 };
  const makeSource = shape => ({
    ...base, ...shape, textCharCount: shape.lineCharCounts.reduce((sum, count) => sum + count, 0),
  });
  const carried = makeSource(lyricsTextLrclibShape);
  const attached = { ...carried, lrclibId: '2' };
  const stale = makeSource(getSyncCreatorLrclibTextShape('The moon\nRises slowly'));
  const build = source => buildSyncCreatorScoreSnapshot({ source, lines: [] }, {
    editingVersion: 5, trackDurationMs: 120000, lyricsFullTextChars: Array.from(lyricsText), lyricsLanguage: 'en',
    prepareSyncCreatorWorkSnapshot: data => data,
    clipSyncCreatorSyncDataToLineBounds: data => data,
    attachSelectedLrclibSource: data => ({ ...data, source: attached }),
    compactSyncCreatorSyncData: data => data,
  });
  assert.ok(isCompleteSyncCreatorLrclibSource(carried));
  assert.equal(build(carried).source, attached);
  assert.equal(build(stale).source, attached);
  assert.equal(build(carried).trackDurationMs, 120000);
});

test('storing the queue again while the server is unreachable encodes only the new snapshot', async () => {
  const saves = [];
  let diffs = 0;
  const counting = { ...codec, diff: (...args) => { diffs++; return codec.diff(...args); } };
  const { tracker, stored } = fixture({
    codec: counting, request: () => { throw new Error('offline'); }, save: value => { saves.push(diffs); diffs = 0; },
  });
  for (let count = 1; count <= 12; count++) {
    tracker.enqueue('record', snapshot(count), { start: count * 2 - 2, end: count * 2 - 1, inputCount: 1, ranges: [{ start: count * 2 - 2, end: count * 2 - 1 }] });
    await assert.rejects(tracker.flush(), /offline/);
  }
  assert.ok(Math.max(...saves) <= 2, 'diffs per save: ' + saves.join(' '));
  tracker.stop();

  const requests = [];
  const resumed = fixture({ codec, saved: stored(), request: async event => {
    requests.push(event);
    return { success: true, sessionId: 'server-session', sequence: event.sequence, contentHash: event.resultHash };
  } });
  await resumed.tracker.flush();
  assert.equal(requests.filter(event => event.action === 'record').length, 12, 'the stored patches still rebuild every step');
  let state = null;
  for (const event of requests) {
    state = event.syncData ?? codec.applyPatch(state, event.patch);
    assert.equal(await codec.hash(state), event.resultHash);
  }
  assert.equal(codec.decode(state).lines.length, 12);
  resumed.tracker.stop();
});
