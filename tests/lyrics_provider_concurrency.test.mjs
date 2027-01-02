import { bundleInitializer } from "./fixtures/initializer-bundle.mjs";
import { createLyricsProviderRequests } from "../src/lyrics/lyricsProviderRequests.mjs";
import { getLocalTrackUriFromCacheId, trackIdentity } from "../src/core/trackIdentity.mjs";
import { createLyricsAddonManager } from "../src/providers/lyrics/createLyricsAddonManager.mjs";
import { createLyricsProviderCandidateLoader } from "../src/providers/lyrics/loadLyricsProviderCandidate.mjs";
import { installLyricsAddonManager, registerLyricsAddon } from "../src/providers/lyrics/lyricsAddonRegistration.mjs";
import { recordMarketplaceLyricsCacheRevision } from "../src/features/marketplace/marketplaceRuntime.mjs";
import { createPageLyricsCacheIdentity } from "../src/lyrics/pageLyricsCacheIdentity.mjs";
import { SYNC_DATA_RENDERER_VERSION } from "../src/providers/lyrics/lyricsProviderTypes.mjs";
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

const source = bundleInitializer(new URL('../src/providers/lyrics/LyricsAddonManager.js', import.meta.url));
const info = { uri: 'spotify:track:AAAAAAAAAAAAAAAAAAAAAA', title: 'Fixture', artist: 'Artist' };
const line = { text: 'Fixture lyric', startTime: 1000, endTime: 3000 };
const missing = () => ({ error: 'No lyrics' });
const result = (type = 'synced') => ({
    synced: type === 'plain' ? null : [line], unsynced: [{ text: line.text }],
    ...(['character', 'word'].includes(type) ? {
        karaokeGranularity: type, karaokeSource: 'fixture', karaoke: [{ ...line, syllables: [
            { text: 'Fixture ', startTime: 1000, endTime: 2000 }, { text: 'lyric', startTime: 2000, endTime: 3000 },
        ] }],
    } : {}),
});
const deferred = () => { let resolve, reject; const promise = new Promise((done, fail) => { resolve = done; reject = fail; }); return { promise, resolve, reject }; };
const flush = async () => { for (let i = 0; i < 3; i++) await new Promise(setImmediate); };

function setup(t, {
    count = 6, preferTypes = true, ids = Array.from({ length: count }, (_, i) => `provider-${i}`),
    getResult, prepareLyricsLookup, getCachedLyrics, syncDataService,
} = {}) {
    const gates = ids.map(deferred), calls = [], attempts = [], selected = [], cacheWrites = [], generations = [];
    let active = 0, maximum = 0;
    const stored = new Map([
        ['ivLyrics:visual:prefer-lyrics-type-over-provider-order', String(preferTypes)],
        ['ivLyrics:lyrics:provider-order', JSON.stringify(ids)],
    ]);
    const window = { SyncDataService: syncDataService, LyricsService: {
        getCachedLyrics,
        extractTrackId: () => 'AAAAAAAAAAAAAAAAAAAAAA',
        cacheLyrics: async (trackId, provider, value) => { cacheWrites.push({ trackId, provider, value }); },
    } };
    const context = vm.createContext({
        window, console: { info() {}, log() {}, warn() {}, error() {} },
        Spicetify: { LocalStorage: { get: key => stored.get(key) ?? null, set: (key, value) => stored.set(key, value) } },
        setTimeout, clearTimeout,
    });
    vm.runInContext(source, context);
    const manager = window.LyricsAddonManager;
    ids.forEach((id, index) => manager.register({
        id, name: id, author: 'fixture', description: 'Synthetic provider', version: '1.0.0', defaultEnabled: true,
        supports: { karaoke: true, karaokeCharacter: true, karaokeWord: true, synced: true, unsynced: true },
        supportsLocalTracks: true,
        prepareLyricsLookup: prepareLyricsLookup && (info => prepareLyricsLookup(info, id)),
        ...(id === 'lrcred' ? { requestWordSync: () => generations.push([...calls]) } : {}),
        async getLyrics(track) {
            calls.push(id); maximum = Math.max(maximum, ++active);
            try { return { uri: track.uri, provider: id, ...await (getResult ? getResult(track, id) : gates[index].promise) }; }
            finally { active--; }
        },
    }));
    manager.on('lyrics:provider:attempt', event => attempts.push(event));
    manager.on('lyrics:fetch:success', event => selected.push(event));
    t.after(async () => { gates.forEach(gate => gate.resolve(missing())); await flush(); });
    return { manager, gates, calls, attempts, selected, cacheWrites, generations, stored,
        get maximum() { return maximum; },
        resolve: (index, value = missing()) => gates[index].resolve(value),
    };
}

for (const [id, filename, oldVersion] of [
    ['open-lyrics', 'Addon_Lyrics_OpenLyrics.js', 'open-lyrics-v3'],
    ['lrcred', 'Addon_Lyrics_LrcRed.js', '2026-11-11-lrcred-auto-sync-2'],
]) {
    test(`${id} replaces cached zero-time TTML once and reuses the corrected plain lyrics`, async t => {
        const plain = [{ text: 'First' }, { text: 'Second' }];
        const stale = {
            provider: id, uri: info.uri, cacheVersion: oldVersion, unsynced: plain,
            synced: plain.map(row => ({ ...row, startTime: 0, endTime: 2500 })),
        };
        const h = setup(t, { ids: [], getCachedLyrics: async () => h.cacheWrites.at(-1)?.value ?? stale });
        const source = bundleInitializer(new URL(`../src/providers/lyrics/${filename}`, import.meta.url));
        vm.runInNewContext(source, { window: { LyricsAddonManager: h.manager }, atob, URL, setTimeout, clearTimeout });
        const provider = h.manager.getAddon(id);
        let requests = 0;
        provider.getLyrics = async () => {
            requests++;
            return { provider: id, uri: info.uri, cacheVersion: provider.cacheVersion, synced: null, unsynced: plain };
        };
        for (let attempt = 0; attempt < 2; attempt++) {
            const lyrics = await h.manager.getLyrics(info, id);
            assert.equal(lyrics.synced, null);
            assert.deepEqual(lyrics.unsynced, plain);
        }
        assert.equal(requests, 1);
        assert.equal(h.cacheWrites.length, 1);
    });
}

test('a Marketplace replacement with the same provider version can only reuse its own persisted lyrics', async () => {
    let cached = { ...result(), provider: 'marketplace-fixture' };
    let providerCalls = 0;
    const service = {
        getCachedLyrics: async () => cached,
        cacheLyrics: async (_track, _provider, value) => { cached = structuredClone(value); },
    };
    const load = createLyricsProviderCandidateLoader({
        readLyricsService: () => service,
        readSyncDataService: () => null,
        readPseudoKaraoke: () => null,
        normalizeProviderInstrumentalBreaks: value => ({ result: value, changed: false }),
        readAddonDebug: () => null,
        debug() {},
    });
    const install = (revision, text) => {
        const provider = { id: 'marketplace-fixture', version: '1', async getLyrics() {
            providerCalls++;
            return { provider: this.id, synced: [{ ...line, text }] };
        } };
        recordMarketplaceLyricsCacheRevision(provider, {
            id: provider.id, metadata: { type: 'lyrics', version: provider.version }, lyricsCacheRevision: revision,
        });
        return provider;
    };
    const read = async provider => (await load(provider, info, { lyricsCacheId: 'song' },
        { synced: true }, () => false)).result.synced[0].text;

    assert.equal(await read(install('committed-install', 'Installed lyric')), 'Installed lyric');
    assert.equal(cached.marketplaceLyricsRevision, 'committed-install');
    assert.equal(await read(install('committed-replacement', 'Updated lyric')), 'Updated lyric');
    assert.equal(cached.marketplaceLyricsRevision, 'committed-replacement');
    assert.equal(await read(install('committed-replacement', 'Unnecessary network result')), 'Updated lyric');
    assert.equal(providerCalls, 2);
});

test('reentrant progress joins the request and an old refresh cannot alter the current progress or cache', async t => {
    const old = deferred(), fresh = deferred();
    t.after(() => { old.resolve(missing()); fresh.resolve(missing()); });
    let providerCalls = 0;
    const h = setup(t, { count: 1, getResult: () => ++providerCalls === 1 ? old.promise : fresh.promise });
    const requests = createLyricsProviderRequests(() => h.manager);
    const snapshots = [], joins = [];
    const lookup = () => requests.request({
        info, forcedProviderId: 'provider-0', getSnapshot: () => snapshots.at(-1),
        publishSnapshot: snapshot => snapshots.push(snapshot),
    });
    h.manager.on('lyrics:search:progress', () => { joins.push(lookup()); });

    const obsolete = lookup();
    await flush();
    assert.equal(providerCalls, 1);
    assert.ok(joins.length > 0);
    requests.invalidate(info.uri);
    assert.equal(h.manager.getActiveLyricsSearchProgress(info.uri, 'provider-0'), null);
    assert.equal((await obsolete).stale, true, 'invalidate releases everyone waiting on the old provider');
    const current = lookup();
    await flush();
    assert.equal(providerCalls, 2);
    const currentProgress = h.manager.getActiveLyricsSearchProgress(info.uri, 'provider-0');
    assert.equal(currentProgress.stage, 'provider');
    old.resolve(result());
    await flush();
    assert.deepEqual(h.manager.getActiveLyricsSearchProgress(info.uri, 'provider-0'), currentProgress);
    assert.deepEqual(h.cacheWrites, []);
    assert.deepEqual(snapshots, []);
    fresh.resolve(result('character'));
    const selected = await current;
    await Promise.all(joins);
    assert.equal(selected.karaokeGranularity, 'character');
    assert.equal(h.cacheWrites.length, 1);
    assert.equal(h.selected.length, 1);
    assert.equal(snapshots.length, 1);
    assert.equal(h.manager.getActiveLyricsSearchProgress(info.uri, 'provider-0'), null);
});

test('a pre-aborted lookup leaves an existing provider search visible', async t => {
    const h = setup(t, { count: 1 });
    const pending = h.manager.getLyrics(info);
    await flush();
    const progress = h.manager.getActiveLyricsSearchProgress(info.uri);
    assert.equal(progress.providerId, 'provider-0');

    const cancelled = new AbortController();
    cancelled.abort();
    const retired = await h.manager.getLyrics(info, null, { signal: cancelled.signal });
    assert.equal(retired.stale, true);
    assert.deepEqual(h.manager.getActiveLyricsSearchProgress(info.uri), progress);

    h.resolve(0, result());
    assert.equal((await pending).provider, 'provider-0');
});

test('cancelling on provider progress retires the attempt before it is emitted or started', async t => {
    const h = setup(t);
    const cancelled = new AbortController();
    h.manager.on('lyrics:search:progress', event => {
        if (event.stage === 'provider') cancelled.abort();
    });

    const retired = await h.manager.getLyrics(info, null, { signal: cancelled.signal });
    assert.equal(retired.stale, true);
    assert.deepEqual(h.attempts, []);
    assert.deepEqual(h.calls, []);
    assert.equal(h.manager.getActiveLyricsSearchProgress(info.uri), null);
});

test('a direct lookup can be cancelled while track identity is still resolving', async t => {
    const identity = deferred();
    const h = setup(t, { count: 1, syncDataService: { resolveTrackIsrc: () => identity.promise } });
    t.after(() => identity.resolve('JPAAA2600001'));
    const cancelled = new AbortController();
    let output;
    const pending = h.manager.getLyrics(info, null, { signal: cancelled.signal }).then(value => { output = value; });
    await flush();

    cancelled.abort();
    await flush();
    assert.equal(output?.stale, true);
    assert.equal(h.manager.getActiveLyricsSearchProgress(info.uri), null);

    identity.resolve('JPAAA2600001');
    await pending;
    await flush();
    assert.deepEqual(h.calls, []);
    assert.deepEqual(h.selected, []);
});

test('sync data can enrich frozen provider cache entries without mutating them', async t => {
    const cached = Object.freeze({ ...result(), provider: 'provider-0', uri: info.uri });
    const karaoke = result('character').karaoke;
    const h = setup(t, { count: 1, getCachedLyrics: async () => cached, syncDataService: {
        getSyncData: async () => ({ syncData: { version: 6 }, syncType: 'character', syncPoints: 26 }),
        applySyncDataToLyrics: () => karaoke,
    } });

    const selected = await h.manager.getLyrics(info);
    assert.equal(selected.karaokeGranularity, 'character');
    assert.equal(selected.syncPoints, 26);
    assert.equal(selected.karaoke[0].text, line.text);
    assert.equal(cached.karaoke, undefined);
    assert.equal(cached.syncDataApplied, undefined);
    assert.deepEqual(h.calls, []);
    assert.equal(h.cacheWrites.length, 1);
    assert.equal(h.cacheWrites[0].value.syncDataApplied, true);
});

test('lyrics cached by an older sync renderer are loaded and timed again once', async t => {
    // Up to PC 8.0.12 these entries held times shifted by the length difference between editions.
    const shifted = { ...result('character'), provider: 'provider-0', uri: info.uri,
        syncDataApplied: true, syncDataRendererVersion: '2026-10-16-manual-merge-groups-1' };
    shifted.karaoke = shifted.karaoke.map(row => ({ ...row, startTime: row.startTime + 1313 }));
    const karaoke = result('character').karaoke;
    const h = setup(t, { count: 1, getResult: () => result(), getCachedLyrics: async () => h.cacheWrites.at(-1)?.value ?? shifted,
        syncDataService: {
            getSyncData: async () => ({ syncData: { version: 6 }, syncType: 'character', syncPoints: 26 }),
            applySyncDataToLyrics: () => karaoke,
        } });

    for (let play = 0; play < 2; play++) {
        assert.equal((await h.manager.getLyrics(info)).karaoke[0].startTime, line.startTime);
        assert.deepEqual(h.calls, ['provider-0'], 'the corrected entry is reused on the next play');
    }
});

test('the page keeps lyrics that were timed by the current sync renderer', async t => {
    const h = setup(t, { count: 1, getResult: () => result(), syncDataService: {
        getSyncData: async () => ({ syncData: { version: 6 }, syncType: 'character', syncPoints: 26 }),
        applySyncDataToLyrics: () => result('character').karaoke,
    } });
    const lyrics = await h.manager.getLyrics(info);
    const { isLyricsRenderCacheCurrent } = createPageLyricsCacheIdentity({
        readVisualSettings: () => ({}), isAutomaticWordSyncFallbackEnabled: () => false,
    });
    assert.equal(lyrics.syncDataApplied, true);
    assert.equal(isLyricsRenderCacheCurrent(lyrics), true);
    assert.equal(isLyricsRenderCacheCurrent({ ...lyrics, syncDataRendererVersion: '2026-10-16-manual-merge-groups-1' }), false);
});

function setupCorrectedSync({ cachedAt = 100, publishedAt = 200, getLyrics } = {}) {
    const timedAt = startTime => [{ text: line.text, startTime, endTime: startTime + 2000, syllables: [{ text: line.text, startTime, endTime: startTime + 2000 }] }];
    const contributors = [{ name: 'Anonymous', identityRedacted: true }];
    const state = {
        cached: { ...result(), provider: 'lrclib', uri: info.uri, karaoke: timedAt(1000), karaokeSource: 'sync-data', karaokeGranularity: 'character',
            syncDataApplied: true, syncDataProvider: 'lrclib', syncDataRendererVersion: SYNC_DATA_RENDERER_VERSION, contributors,
            ...(cachedAt ? { syncDataUpdatedAt: cachedAt } : {}) },
        providerCalls: 0, syncRequests: 0, publishedAt,
    };
    const load = createLyricsProviderCandidateLoader({
        readLyricsService: () => ({
            getCachedLyrics: async () => structuredClone(state.cached),
            cacheLyrics: async (_track, _provider, value) => { state.cached = structuredClone({ ...value, contributors }); },
        }),
        readSyncDataService: () => ({
            async getSyncData() {
                state.syncRequests++;
                return { syncData: { version: 6 }, updatedAt: state.publishedAt, syncType: 'character', contributors: [{ name: 'Creator' }] };
            },
            applySyncDataToLyrics: () => state.fits === false ? null : timedAt(state.publishedAt * 10),
        }),
        readPseudoKaraoke: () => null,
        normalizeProviderInstrumentalBreaks: value => ({ result: value, changed: false }),
        readAddonDebug: () => null,
        debug() {},
    });
    const provider = { id: 'lrclib', async getLyrics() {
        state.providerCalls++;
        return getLyrics ? getLyrics() : { ...result(), provider: 'lrclib', uri: info.uri };
    } };
    const context = { lyricsCacheId: 'track', trackId: 'track', trackIsrc: 'USAAA2600001', isCurrent: () => state.current !== false };
    state.play = () => load(provider, info, context, { character: true, word: true, synced: true, unsynced: true }, () => false);
    return state;
}

test('a corrected community sync replaces the timing of cached lyrics', async () => {
    for (const cachedAt of [100, null]) {
        const h = setupCorrectedSync({ cachedAt, publishedAt: 2e9 });
        for (let play = 0; play < 2; play++) {
            const { result: shown } = await h.play();
            assert.equal(shown.karaoke[0].startTime, 2e10);
            assert.equal(shown.contributors[0].name, 'Creator');
            assert.equal(h.cached.syncDataUpdatedAt, 2e9);
            assert.equal(h.providerCalls, 1, 'the corrected entry is reused on the next play');
        }
    }

    // Entries of 8.0.13 have no date. A sync from before that release is already in them.
    for (const cachedAt of [100, null]) {
        const unchanged = setupCorrectedSync({ cachedAt, publishedAt: 100 });
        assert.equal((await unchanged.play()).result.karaoke[0].startTime, 1000);
        assert.equal(unchanged.providerCalls, 0);
        assert.equal(unchanged.syncRequests, 1);
    }
});

test('cached timing stays when a corrected sync does not fit the current lyrics or they cannot be loaded', async () => {
    const outdated = setupCorrectedSync();
    outdated.fits = false;
    const offline = setupCorrectedSync({ getLyrics: () => { throw new Error('offline'); } });
    const missing = setupCorrectedSync({ getLyrics: () => ({ error: 'No lyrics' }) });
    const removed = setupCorrectedSync({ getLyrics: () => ({ error: 'No lyrics', notFound: true }) });
    for (const h of [outdated, offline, missing, removed]) {
        for (let play = 0; play < 2; play++) {
            const { result: shown } = await h.play();
            assert.equal(shown.karaoke[0].startTime, 1000);
            assert.equal(shown.contributors[0].name, 'Creator');
        }
        assert.equal(h.cached.syncDataUpdatedAt, 100);
        assert.equal(h.providerCalls, 1, 'a session looks for the same correction once');
    }
});

test('slow lyrics for a corrected sync do not hold back the cached timing', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const lyrics = deferred();
    const h = setupCorrectedSync({ getLyrics: () => lyrics.promise });
    const playing = h.play();
    await flush();
    assert.equal(h.providerCalls, 1);
    t.mock.timers.tick(3000);
    assert.equal((await playing).result.karaoke[0].startTime, 1000);

    lyrics.resolve({ ...result(), provider: 'lrclib', uri: info.uri });
    await flush();
    assert.equal(h.cached.karaoke[0].startTime, 2000, 'the corrected timing is stored for a later start');
});

test('a correction interrupted by a song change is looked up again', async () => {
    const lyrics = [deferred(), deferred()];
    const h = setupCorrectedSync({ getLyrics: () => lyrics[h.providerCalls - 1].promise });
    const skipped = h.play();
    await flush();
    h.current = false;
    lyrics[0].resolve({ ...result(), provider: 'lrclib', uri: info.uri });
    assert.equal(await skipped, null);
    assert.equal(h.cached.syncDataUpdatedAt, 100);

    h.current = true;
    lyrics[1].resolve({ ...result(), provider: 'lrclib', uri: info.uri });
    assert.equal((await h.play()).result.karaoke[0].startTime, 2000);
});

test('sync data from a retired lookup cannot apply timings or modify the shared provider result', async t => {
    const sync = deferred();
    const cached = { ...result(), provider: 'provider-0', uri: info.uri };
    const requests = [];
    let timingApplications = 0;
    const h = setup(t, { count: 1, getCachedLyrics: async () => cached, syncDataService: {
        getSyncData: (...args) => { requests.push(args); return sync.promise; },
        applySyncDataToLyrics: () => { timingApplications++; return result('character').karaoke; },
    } });
    t.after(() => sync.resolve());
    const cancelled = new AbortController();
    const pending = h.manager.getLyrics(info, null, { signal: cancelled.signal });
    await flush();
    assert.equal(requests.length, 1);

    cancelled.abort();
    sync.resolve({ syncData: { version: 6 } });
    assert.equal((await pending).stale, true);
    await flush();
    assert.equal(timingApplications, 0);
    assert.equal(cached.karaoke, undefined);
    assert.deepEqual(h.cacheWrites, []);
});

test('a lookup that starts before the built-in providers are registered waits for them', async () => {
    const manager = createLyricsAddonManager({
        getStoredValue: () => null, setStoredValue() {}, debug() {}, readTrackIdentity: () => null,
        readTrackItem: () => null, readVisualSettings: () => null, readAppStorage: () => null, readLyricsPage: () => null,
        readLyricsService: () => null, readSyncDataService: () => null, readPseudoKaraoke: () => null,
        readInstrumentalBreaks: () => null, readAddonDebug: () => null,
    });
    const host = {};
    let registerProviders;
    registerLyricsAddon({
        id: 'fixture', name: 'Fixture', author: 'fixture', description: 'Synthetic provider', version: '1.0.0',
        supports: { karaoke: false, synced: true, unsynced: true }, supportsLocalTracks: true,
        getLyrics: async () => result(),
    }, host);
    installLyricsAddonManager(host, manager, callback => { registerProviders = callback; });

    const lookup = manager.getLyrics(info);
    await flush();
    registerProviders();
    assert.deepEqual((await lookup).synced, [line]);
    assert.deepEqual((await manager.getLyrics(info)).synced, [line]);
});

test('starts three providers in order and fills each free slot without waiting for an earlier provider', async t => {
    const h = setup(t), lookup = h.manager.getLyrics(info);
    await flush();
    assert.deepEqual(h.calls, ['provider-0', 'provider-1', 'provider-2']);
    h.resolve(1); await flush();
    assert.deepEqual(h.calls, ['provider-0', 'provider-1', 'provider-2', 'provider-3']);
    h.resolve(2); await flush();
    assert.equal(h.calls.at(-1), 'provider-4');
    h.resolve(3); await flush();
    assert.equal(h.calls.at(-1), 'provider-5');
    assert.equal(h.maximum, 3);
    h.resolve(0); h.resolve(4); h.resolve(5);
    assert.ok((await lookup).error);
    assert.deepEqual(h.attempts.map(attempt => attempt.attempt), [1, 2, 3, 4, 5, 6]);
    assert.equal(h.calls.length, 6, 'no repeated fetches in later timing phases');
});

test('cancelling a speculative consumer preserves foreground progress, selection and cache writes', async t => {
    const h = setup(t, { count: 1 });
    const requests = createLyricsProviderRequests(() => h.manager);
    const cancelled = new AbortController();
    const snapshots = [];
    const lookup = signal => requests.request({
        info, forcedProviderId: 'provider-0', signal,
        getSnapshot: () => snapshots.at(-1), publishSnapshot: snapshot => snapshots.push(snapshot),
    });

    const speculative = lookup(cancelled.signal);
    await flush();
    const foreground = lookup();
    cancelled.abort();
    assert.equal((await speculative).stale, true);
    assert.equal(h.manager.getActiveLyricsSearchProgress(info.uri, 'provider-0').stage, 'provider');
    h.resolve(0, result('character'));
    assert.equal((await foreground).karaokeGranularity, 'character');
    assert.equal(h.calls.length, 1);
    assert.equal(h.cacheWrites.length, 1);
    assert.equal(snapshots.length, 1);
});

test('invalidating provider selection retires prepared and queued requests', async t => {
    const preparation = deferred();
    const h = setup(t, { prepareLyricsLookup: (_info, id) => id === 'provider-1' ? preparation.promise : undefined });
    t.after(() => preparation.resolve());
    const requests = createLyricsProviderRequests(() => h.manager);
    const snapshots = [];
    const obsolete = requests.request({ info, getSnapshot: () => null, publishSnapshot: value => snapshots.push(value) });
    await flush();
    assert.deepEqual(h.calls, ['provider-0', 'provider-2']);
    requests.invalidate();
    assert.equal((await obsolete).stale, true);
    preparation.resolve();
    h.resolve(0); h.resolve(2);
    await flush();
    assert.deepEqual(h.calls, ['provider-0', 'provider-2']);
    assert.deepEqual(h.selected, []);
    assert.deepEqual(h.cacheWrites, []);
    assert.deepEqual(snapshots, []);
});

test('replacing the provider manager changes the request revision and only the new manager publishes', async t => {
    const old = setup(t, { ids: ['old'] });
    const fresh = setup(t, { ids: ['fresh'] });
    let manager = old.manager;
    const snapshots = [];
    const requests = createLyricsProviderRequests(() => manager, () => { snapshots.length = 0; });
    const lookup = () => requests.request({ info, getSnapshot: () => snapshots.at(-1), publishSnapshot: value => snapshots.push(value) });
    const revision = requests.getRevision(info.uri);
    const obsolete = lookup();
    await flush();
    manager = fresh.manager;
    assert.notEqual(requests.getRevision(info.uri), revision);
    assert.equal((await obsolete).stale, true);
    const current = lookup();
    fresh.resolve(0, result('character'));
    assert.equal((await current).provider, 'fresh');
    old.resolve(0, result('character'));
    await flush();
    assert.deepEqual(snapshots.map(snapshot => snapshot.provider), ['fresh']);
    assert.deepEqual(old.cacheWrites, []);
});

test('a track invalidation releases every joined lookup for that track and leaves other tracks running', async () => {
    const other = { ...info, uri: 'spotify:track:BBBBBBBBBBBBBBBBBBBBBB' };
    const gates = new Map([[info.uri, deferred()], [other.uri, deferred()]]);
    const signals = new Map();
    const manager = {
        getLyrics({ uri }, _provider, { signal }) {
            signals.set(uri, signal);
            return gates.get(uri).promise;
        },
    };
    const snapshots = [];
    const requests = createLyricsProviderRequests(() => manager);
    const lookup = (track) => requests.request({ info: track, getSnapshot: () => null, publishSnapshot: value => snapshots.push(value) });
    const obsolete = lookup(info), joined = lookup(info), current = lookup(other);
    await flush();
    requests.invalidate(info.uri);
    assert.equal(signals.get(info.uri)?.aborted, true);
    assert.equal(signals.get(other.uri)?.aborted, false);
    assert.deepEqual(await Promise.all([obsolete, joined]), [
        { uri: info.uri, error: 'Lyrics request superseded', stale: true },
        { uri: info.uri, error: 'Lyrics request superseded', stale: true },
    ]);
    gates.get(other.uri).resolve({ uri: other.uri, provider: 'fixture', ...result() });
    assert.equal((await current).uri, other.uri);
    gates.get(info.uri).reject(new Error('provider stopped late'));
    await flush();
    assert.deepEqual(snapshots.map(({ trackUri }) => trackUri), [other.uri]);
});

test('disk cache keys retire the corresponding Spotify or local lookup without cancelling a different track', async () => {
    const localUri = 'spotify:local:Artist:Album:Title:180';
    const webUri = 'https://open.spotify.com/track/AAAAAAAAAAAAAAAAAAAAAA';
    const otherUri = 'spotify:track:BBBBBBBBBBBBBBBBBBBBBB';
    const signals = new Map();
    const response = deferred();
    const manager = {
        getLyrics({ uri }, _provider, { signal }) {
            signals.set(uri, signal);
            return response.promise;
        },
    };
    const getScope = value => trackIdentity.extractTrackId(value) || getLocalTrackUriFromCacheId(value) || value;
    const requests = createLyricsProviderRequests(() => manager, undefined, getScope);
    const snapshots = [];
    const load = uri => requests.request({
        info: { uri }, getSnapshot: () => null, publishSnapshot: snapshot => snapshots.push(snapshot),
    });
    const spotify = load(info.uri);
    const web = load(webUri);
    const local = load(localUri);
    const other = load(otherUri);
    await flush();
    requests.invalidate(trackIdentity.extractTrackId(info.uri));
    requests.invalidate(trackIdentity.getTranslationCacheId(localUri));
    const retired = [info.uri, webUri, localUri];
    assert.ok(retired.every(uri => signals.get(uri)?.aborted));
    assert.equal(signals.get(otherUri)?.aborted, false);
    assert.equal(requests.getRevision(webUri), requests.getRevision(info.uri));
    assert.notEqual(requests.getRevision(otherUri), requests.getRevision(info.uri));
    assert.deepEqual((await Promise.all([spotify, web, local])).map(result => result.stale), [true, true, true]);
    response.resolve({ ...result(), provider: 'fixture' });
    await other;
    await flush();
    assert.deepEqual(snapshots.map(snapshot => snapshot.trackUri), [otherUri]);
});

test('a faster lower-priority response cannot win over an earlier provider', async t => {
    const h = setup(t), lookup = h.manager.getLyrics(info);
    let settled = false; lookup.then(() => { settled = true; });
    await flush(); h.resolve(1, result('character')); await flush();
    assert.equal(settled, false);
    h.resolve(0, result('character'));
    assert.equal((await lookup).provider, 'provider-0');
    h.resolve(2, result('character')); h.resolve(3, result('character')); await flush();
    assert.equal(h.selected.length, 1, 'late responses only warm their provider caches');
    assert.ok(h.cacheWrites.some(write => write.provider === 'provider-2'));
    assert.ok(h.cacheWrites.every(write => write.trackId === 'AAAAAAAAAAAAAAAAAAAAAA'));
    assert.equal(h.manager.getActiveLyricsSearchProgress(info.uri), null);
    assert.equal(h.calls.length, 4, 'unstarted providers are discarded once selection finishes');
});

test('an immediately successful first provider stops queued work before the next slot is spent', async t => {
    const h = setup(t), lookup = h.manager.getLyrics(info);
    await flush(); h.resolve(0, result('character'));
    assert.equal((await lookup).provider, 'provider-0');
    h.resolve(1); h.resolve(2); await flush();
    assert.deepEqual(h.calls, ['provider-0', 'provider-1', 'provider-2']);
    assert.equal(h.selected.length, 1);
});

test('character quality still outranks a faster word result', async t => {
    const h = setup(t, { count: 3 }), lookup = h.manager.getLyrics(info);
    let settled = false; lookup.then(() => { settled = true; });
    await flush(); h.resolve(0, result('word')); h.resolve(1); await flush();
    assert.equal(settled, false);
    h.resolve(2, result('character'));
    assert.equal((await lookup).provider, 'provider-2');
    assert.equal(h.calls.length, 3);
});

test('word selection reuses completed lookups and retains configured provider priority', async t => {
    const h = setup(t, { count: 3 }), lookup = h.manager.getLyrics(info);
    await flush(); h.resolve(2, result('word')); h.resolve(1); await flush();
    h.resolve(0, result('word'));
    assert.equal((await lookup).provider, 'provider-0');
    assert.equal(h.calls.length, 3);
});

test('provider-first mode retains its original choice while fetching in parallel', async t => {
    const h = setup(t, { count: 3, preferTypes: false }), lookup = h.manager.getLyrics(info);
    await flush(); h.resolve(1, result('character')); h.resolve(2); h.resolve(0, result());
    assert.equal((await lookup).provider, 'provider-0');
    assert.equal(h.maximum, 3);
});

test('an explicit provider override fetches only that provider', async t => {
    const h = setup(t), lookup = h.manager.getLyrics(info, 'provider-4');
    await flush(); assert.deepEqual(h.calls, ['provider-4']);
    h.resolve(4, result());
    assert.equal((await lookup).provider, 'provider-4');
    assert.equal(h.maximum, 1);
});

test('a rejected provider frees its slot and does not reject the whole lookup', async t => {
    const h = setup(t, { count: 4 }), lookup = h.manager.getLyrics(info);
    await flush(); h.gates[1].reject(new Error('Synthetic network failure')); await flush();
    assert.equal(h.calls.at(-1), 'provider-3');
    h.resolve(0); h.resolve(2); h.resolve(3, result('word'));
    assert.equal((await lookup).provider, 'provider-3');
    assert.equal(h.maximum, 3);
});

test('lrc.red waits for slower native karaoke providers before authorizing AI', async t => {
    const h = setup(t, { ids: ['provider-0', 'provider-1', 'lrcred'] }), lookup = h.manager.getLyrics(info);
    await flush(); h.resolve(2, result()); h.resolve(0, result()); await flush();
    assert.equal(h.generations.length, 0);
    h.resolve(1, result('word'));
    assert.equal((await lookup).provider, 'provider-1');
    assert.equal(h.generations.length, 0);
});

test('lrc.red generates only after every pending karaoke lookup finishes without a match', async t => {
    const h = setup(t, { ids: ['provider-0', 'provider-1', 'lrcred'] }), lookup = h.manager.getLyrics(info);
    await flush(); h.resolve(2, result()); h.resolve(0, result()); await flush();
    assert.equal(h.generations.length, 0);
    h.resolve(1);
    assert.equal((await lookup).provider, 'lrcred');
    assert.equal(h.generations.length, 1);
    assert.deepEqual(h.generations[0], ['provider-0', 'provider-1', 'lrcred']);
});

test('disabled providers never consume a lookup slot', async t => {
    const h = setup(t, { count: 4 });
    h.stored.set('ivLyrics:lyrics:enabled:provider-1', 'false');
    const lookup = h.manager.getLyrics(info);
    await flush();
    assert.deepEqual(h.calls, ['provider-0', 'provider-2', 'provider-3']);
    h.resolve(0); h.resolve(2); h.resolve(3);
    assert.ok((await lookup).error);
    assert.equal(h.maximum, 3);
});

test('mixed provider capabilities retain the original phase and provider start order', async t => {
    const h = setup(t, { count: 4 });
    h.manager.getAddon('provider-0').supports = { synced: true, unsynced: true };
    h.manager.getAddon('provider-1').supports = { karaoke: true, karaokeWord: true, synced: true };
    h.manager.getAddon('provider-2').supports = { karaoke: true, karaokeCharacter: true, synced: true };
    h.manager.getAddon('provider-3').supports = { karaoke: true, karaokeWord: true, synced: true };
    const lookup = h.manager.getLyrics(info);
    await flush(); assert.deepEqual(h.calls, ['provider-2']);
    h.resolve(2); await flush();
    assert.deepEqual(h.calls, ['provider-2', 'provider-1', 'provider-3']);
    h.resolve(1); h.resolve(3); await flush();
    assert.deepEqual(h.calls, ['provider-2', 'provider-1', 'provider-3', 'provider-0']);
    h.resolve(0, result());
    assert.equal((await lookup).provider, 'provider-0');
});
