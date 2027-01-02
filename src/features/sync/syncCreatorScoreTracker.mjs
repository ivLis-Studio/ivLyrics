import { isSyncCreatorLrclibSourceRejection, prepareSyncCreatorUpload } from './syncCreatorSubmissionTransport.mjs';

const clone = value => JSON.parse(JSON.stringify(value));
const eventId = () => globalThis.crypto?.randomUUID?.()
  || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
export const GRACE_MS = 60000;
export const HEARTBEAT_MS = 20000;
const comparable = value => {
  if (Array.isArray(value)) return value.map(comparable);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().filter(key => !['searchSource', 'candidateKey'].includes(key))
    .map(key => [key, comparable(value[key])]));
};
const sameSnapshot = (left, right) => Boolean(left && right)
  && JSON.stringify(comparable(left)) === JSON.stringify(comparable(right));
// Only structural rejections that the editor can repair without inventing
// timing: backwards marks, and parts/ranges a stale layout left outside their
// saved row. Other validation failures keep the queue stopped as evidence.
const REPAIRABLE_SNAPSHOT_ERROR = /^Invalid work snapshot: .+: (?:time goes backwards|.+ is outside the parent line(?: interior)?)$/;

// This queue records editor actions, never decides points. Imported files and
// recovered drafts contain no trusted evidence; only the server owns credit.
export function createSyncCreatorScoreTracker(options) {
  const message = (key, fallback) => options.translate?.(key) || fallback;
  const accountChanged = () => new Error(message('syncCreator.accountChanged', 'Sync scoring account changed.'));
  const saveFailed = () => new Error(message('syncCreator.workSaveFailed', 'Sync work could not be saved.'));
  const now = options.now || Date.now;
  const scope = `${options.accountId}:${options.isrc}:lrclib`;
  const codec = options.codec;
  const sourceKey = value => {
    let source;
    try { source = (codec ? codec.decode(value) : value)?.source; } catch { source = value?.source; }
    return source ? JSON.stringify([String(source.lrclibId ?? ''), source.preferredLyricsSource || '',
      source.lyricsFingerprint || '', source.lineCharCounts || []]) : '';
  };
  // Hosts loading old work without the v6 codec retain the legacy queue format.
  const compact = value => {
    if (!codec) return clone(value);
    try { return codec.encode(value); } catch { return clone(value); }
  };
  const equivalent = (left, right) => {
    if (codec) {
      try {
        return codec.canonical(left) === codec.canonical(right);
      } catch {
        // An old snapshot can still be compared without the v6 codec.
      }
    }
    return sameSnapshot(left, right);
  };
  // A queued snapshot is replaced, never changed. While the server cannot be
  // reached, the growing queue is stored again after every edit, but each
  // snapshot is encoded and compared with its predecessor only once.
  const packedSnapshots = new WeakMap();
  const packState = value => {
    if (!codec) return clone(value);
    let base = value.lastSnapshot || null;
    const { queue, ...header } = value;
    return { ...clone(header), version: 2, queue: queue.map(event => {
      const { syncData, ...fields } = event;
      const next = clone(fields);
      const packed = packedSnapshots.get(syncData);
      if (packed && packed.base === base) {
        next.snapshotPatch = packed.patch;
        base = packed.data;
        return next;
      }
      try {
        const data = codec.encode(event.syncData);
        next.snapshotPatch = codec.diff(base, data);
        delete next.syncData;
        packedSnapshots.set(syncData, { base, data, patch: next.snapshotPatch });
        base = data;
      } catch { next.syncData = clone(syncData); base = null; }
      return next;
    }) };
  };
  const unpackState = value => {
    if (value.version !== 2) return value;
    let base = value.lastSnapshot || null;
    return { ...value, queue: value.queue.map(event => {
      const next = { ...event };
      if (event.snapshotPatch) {
        next.syncData = codec.applyPatch(base, event.snapshotPatch);
        delete next.snapshotPatch;
      }
      base = next.syncData; return next;
    }) };
  };
  let state = { version: 1, scope, sessionId: '', sequence: 0, queue: [] };
  let latest = compact(options.initialSyncData);
  let baseline = latest;
  let loading = true;
  let stopped = false;
  let processing = null;
  let persistChain = Promise.resolve();
  let lastSample = now();
  let lastInteraction = -Infinity;
  let pendingSeconds = 0;
  let lastError = null;
  let conflictError = null;
  let rejectedWorkError = null;
  const attemptedSnapshotRepairs = new Set();
  const isAuthorized = () => options.isAuthorized?.() !== false;
  const persist = () => {
    const snapshot = packState(state);
    persistChain = persistChain.catch(() => undefined).then(() => options.storage?.saveScoreWork?.(scope, snapshot));
    // Persistence failure never loses the in-memory queue or blocks editing.
    persistChain.catch(() => undefined);
    return persistChain;
  };
  const needsSession = () => !state.sessionId && !state.queue.some(event => event.action === 'start');
  // The first edit opens the session. Until then nothing is sent, because
  // opening the editor to look at a song is no work.
  const openSession = (activeSeconds, syncData = baseline) => {
    state.queue.unshift({ eventId: eventId(), action: 'start', syncData: clone(syncData), activeSeconds });
  };
  const ready = Promise.resolve(options.storage?.getScoreWork?.(scope)).catch(() => null).then(saved => {
    const pending = state.queue;
    if ([1, 2].includes(saved?.version) && saved.scope === scope && Array.isArray(saved.queue)) {
      const restored = unpackState(saved);
      state = { ...restored, lastSnapshot: restored.lastSnapshot ? compact(restored.lastSnapshot) : undefined,
        queue: [...restored.queue.map(event => ({ ...event, syncData: compact(event.syncData) })), ...pending] };
    }
    if (state.queue.length && needsSession()) openSession(state.queue[0].activeSeconds);
    loading = false;
    if (state.queue.length) persist();
  });

  const sample = () => {
    const time = now();
    const elapsed = time - lastSample;
    // A suspended renderer cannot turn hours of sleep into editing time.
    if (elapsed >= 0 && elapsed <= HEARTBEAT_MS * 2 && options.isActive?.() === true && isAuthorized()) {
      pendingSeconds += Math.max(0, Math.min(time, lastInteraction + GRACE_MS) - Math.max(lastSample, lastInteraction)) / 1000;
    }
    lastSample = time;
    return pendingSeconds;
  };
  const interact = () => {
    sample();
    if (options.isActive?.() === true && isAuthorized()) lastInteraction = now();
  };
  const enqueue = (action, syncData = latest, target) => {
    if (stopped || !isAuthorized() || (action === 'heartbeat' && needsSession())) return false;
    const opensSession = !loading && needsSession();
    sample();
    latest = compact(syncData);
    const activeSeconds = Math.min(HEARTBEAT_MS * 2 / 1000, Math.floor(pendingSeconds));
    // Of the time before the first edit only the last part counts.
    pendingSeconds = opensSession ? 0 : pendingSeconds - activeSeconds;
    if (opensSession) openSession(activeSeconds);
    state.queue.push({ eventId: eventId(), action, syncData: clone(latest), ...(target ? { target: clone(target) } : {}), activeSeconds });
    if (!loading) persist();
    flush().catch(error => { lastError = error; });
    return true;
  };
  // A rejected source supplied no verified evidence. Send the replacement
  // snapshot as a whole, without carrying over input claims from those events.
  const supersedeUnverifiableSource = (next, error, replacement = latest) => {
    if (!isSyncCreatorLrclibSourceRejection(error)) return false;
    const rejected = sourceKey(next.syncData);
    const current = sourceKey(replacement);
    if (!current || current === rejected) return false;
    if (!isAuthorized()) throw accountChanged();
    const superseded = { eventId: eventId(), syncData: clone(replacement),
      action: next.action === 'start' ? 'start' : 'import', activeSeconds: 0 };
    state.queue = [superseded, ...state.queue.slice(1).filter(event => sourceKey(event.syncData) !== rejected)];
    return true;
  };
  async function flush() {
    await ready;
    if (conflictError) throw conflictError;
    if (rejectedWorkError) throw rejectedWorkError;
    if (processing) {
      await processing;
      if (state.queue.length) return flush();
      return;
    }
    processing = (async () => {
      const recoveredEvents = new Set();
      const repairInvalidSnapshot = async (next, error) => {
        if (error?.status !== 400 || typeof error.message !== 'string'
          || !REPAIRABLE_SNAPSHOT_ERROR.test(error.message)
          || typeof options.repairSnapshot !== 'function' || next.snapshotRepaired
          || attemptedSnapshotRepairs.has(next.eventId)) return false;
        attemptedSnapshotRepairs.add(next.eventId);
        let repaired;
        try {
          repaired = await options.repairSnapshot(clone(next.syncData));
          if (!repaired || typeof repaired !== 'object' || !Array.isArray(repaired.lines)
            || equivalent(next.syncData, repaired)) return false;
          repaired = compact(repaired);
        } catch { return false; }
        if (!isAuthorized()) throw accountChanged();
        // Validation rejected this event before hashing or saving it. Repair
        // its own snapshot in place, without claiming unverified manual work.
        const replacement = { ...next, syncData: repaired,
          action: next.action === 'start' ? 'start' : 'import', activeSeconds: 0, snapshotRepaired: true };
        delete replacement.target;
        delete replacement.request;
        state.queue[0] = replacement;
        await persist();
        return true;
      };
      // A snapshot the codec cannot encode never reached the server, so it
      // holds no evidence the server could have verified. An older editor
      // could queue such a snapshot (for example overlapping line ranges after
      // a split and merge), and it then blocked every later edit and every
      // submission, even after the line was redone. The first later snapshot
      // that encodes (queued, or the editor's current one) takes its place as
      // import provenance. With none, the queue stays stopped.
      const supersedeUnencodableSnapshot = async next => {
        if (!codec) return false;
        const encodable = value => { try { return codec.encode(value); } catch { return null; } };
        let replacement = null;
        for (const event of state.queue.slice(1)) {
          replacement = encodable(event.syncData);
          if (replacement) break;
        }
        replacement = replacement || encodable(latest);
        if (!replacement) return false;
        if (!isAuthorized()) throw accountChanged();
        const superseded = { ...next, syncData: replacement,
          action: next.action === 'start' ? 'start' : 'import', activeSeconds: 0, snapshotRepaired: true };
        delete superseded.target;
        delete superseded.request;
        state.queue[0] = superseded;
        await persist();
        return true;
      };
      // Recover from a 409 conflict: compare with the session on the server,
      // discard only acknowledged events, then let the caller retry the event.
      const resolveScoreConflict = async (next, error) => {
        if (error?.status !== 409) throw error;
        if (recoveredEvents.has(next.eventId)) {
          conflictError = Object.assign(new Error(message('syncCreator.workConflict', 'This work conflicts with a session open elsewhere.')), { status: 409 });
          throw conflictError;
        }
        let resumed = null;
        if (state.sessionId) {
          try {
            resumed = await options.request({ action: 'resume', eventId: eventId(),
              ...(codec ? { formatVersion: 6 } : {}),
              isrc: options.isrc, provider: 'lrclib', sessionId: state.sessionId });
          } catch (resumeError) {
            if (![404, 409].includes(resumeError?.status)) throw resumeError;
          }
        }
        if (!isAuthorized()) throw accountChanged();
        recoveredEvents.add(next.eventId);
        const saved = resumed?.success && resumed.sameSession !== false && resumed.sessionId === state.sessionId
          && Number.isSafeInteger(resumed.sequence) && resumed.syncData ? resumed : null;
        // Only acknowledged events may be discarded. Similar data alone
        // cannot erase an import boundary or assert that a record was saved.
        const acknowledged = saved ? state.queue.findIndex(event => event.eventId === saved.lastEventId
          && equivalent(event.syncData, saved.syncData)) : -1;
        if (acknowledged >= 0 || (saved && equivalent(state.lastSnapshot || (!state.sequence ? baseline : null), saved.syncData))) {
          state.queue.splice(0, acknowledged + 1);
          state.lastSnapshot = compact(saved.syncData);
          if (codec) state.lastHash = await codec.hash(state.lastSnapshot);
          state.sequence = saved.sequence;
        } else if (next.action !== 'start') {
          // Another editor took this session, or it is gone. The work of this
          // one goes on in a new session, from what the server last confirmed.
          state.sessionId = '';
          state.sequence = 0;
          openSession(0, state.lastSnapshot);
        }
        for (const event of state.queue) delete event.request;
        await persist();
      };
      while (state.queue.length) {
        if (!isAuthorized()) throw accountChanged();
        const next = state.queue[0];
        const payload = next.request || {
          ...clone(next), isrc: options.isrc, provider: 'lrclib',
          ...(state.sessionId ? { sessionId: state.sessionId } : {}),
          sequence: next.action === 'start' ? 0 : state.sequence + 1
        };
        // The durable repair marker is local, never part of a request hash.
        delete payload.snapshotRepaired;
        delete payload.request;
        if (codec && !next.request) {
          try {
            const data = prepareSyncCreatorUpload(codec.encode(next.syncData));
            const resultHash = await codec.hash(data);
            payload.formatVersion = 6;
            payload.resultHash = resultHash;
            if (next.action === 'start' || !state.lastSnapshot) payload.syncData = data;
            else {
              payload.baseHash = state.lastHash || await codec.hash(state.lastSnapshot);
              if (next.action === 'heartbeat') {
                if (!equivalent(state.lastSnapshot, data)) {
                  // An observed change without manual input is a checkpoint,
                  // never a heartbeat that can manufacture recording credit.
                  payload.action = 'checkpoint';
                  payload.patch = codec.diff(state.lastSnapshot, data);
                }
              } else payload.patch = codec.diff(state.lastSnapshot, data);
              delete payload.syncData;
            }
            next.syncData = data;
            next.request = clone(payload);
          } catch (error) {
            const rejection = Object.assign(new Error('Invalid work snapshot: Line timing: ' + error.message.replace(/^Invalid sync v6: /, '')), { status: 400 });
            if (await repairInvalidSnapshot(next, rejection)) continue;
            if (await supersedeUnencodableSnapshot(next)) continue;
            rejectedWorkError = rejection; throw rejection;
          }
        }
        // Persist before sending. Retried requests retain the same event ID.
        await persist();
        let result;
        try {
          result = await options.request(payload);
        } catch (error) {
          if (await repairInvalidSnapshot(next, error)) continue;
          if (supersedeUnverifiableSource(next, error)) continue;
          // A validation rejection cannot recover by replaying the identical
          // event. Keep the FIFO evidence and local drafts, but stop automatic
          // retries (including heartbeat, edits, submission and close).
          if (error?.status === 400) {
            rejectedWorkError = error;
            throw error;
          }
          await resolveScoreConflict(next, error);
          continue;
        }
        if (!result?.success || !result.sessionId || !Number.isInteger(result.sequence)) {
          throw result?.error ? new Error(result.error) : saveFailed();
        }
        if (next.action !== 'start' && (result.sessionId !== state.sessionId || result.sequence !== payload.sequence)) {
          throw new Error('Sync work acknowledgement did not match the queued edit.');
        }
        if (codec && result.contentHash !== payload.resultHash) {
          throw new Error('Sync work acknowledgement content hash did not match the queued edit.');
        }
        state.sessionId = result.sessionId;
        state.sequence = result.sequence;
        state.lastSnapshot = clone(next.syncData);
        if (codec) state.lastHash = payload.resultHash;
        state.queue.shift();
        lastError = null;
        await persist();
      }
    })();
    try { await processing; } finally { processing = null; }
  }
  const heartbeat = () => {
    if (stopped || conflictError || rejectedWorkError || !isAuthorized()) return;
    sample();
    if (pendingSeconds >= 1) enqueue('heartbeat');
    else if (state.queue.length) flush().catch(error => { lastError = error; });
  };
  const timer = options.setInterval === false ? null : (options.setInterval || globalThis.setInterval)(heartbeat, HEARTBEAT_MS);
  ready.then(() => flush()).catch(error => { lastError = error; });
  return {
    scope, ready, interact, enqueue, flush, heartbeat,
    suspend() { sample(); lastInteraction = -Infinity; },
    observe(syncData) {
      latest = compact(syncData);
      // Lyrics chosen before the first edit are where the work starts.
      if (!state.queue.length && needsSession() && sourceKey(latest) !== sourceKey(baseline)) baseline = latest;
    },
    async submission(syncData) {
      if (conflictError) throw conflictError;
      if (rejectedWorkError) {
        if (!supersedeUnverifiableSource(state.queue[0], rejectedWorkError, compact(syncData))) throw rejectedWorkError;
        rejectedWorkError = null;
      }
      if (!enqueue('checkpoint', syncData)) throw accountChanged();
      await flush();
      if (state.queue.length || !state.sessionId) throw lastError || saveFailed();
      return { workSessionId: state.sessionId, workSequence: state.sequence };
    },
    stop() {
      if (stopped) return;
      heartbeat();
      stopped = true;
      if (timer !== null) (options.clearInterval || globalThis.clearInterval)(timer);
      if (state.sessionId || state.queue.length) persist();
    },
    __test: { sample, getState: () => clone(state), getPendingSeconds: () => pendingSeconds }
  };
}
