import assert from 'node:assert/strict';
import test from 'node:test';
import { createSyncDataOpenDb } from '#ivlyrics/lyrics/createSyncDataOpenDb.mjs';

const isrcA = 'USAAA2600001';
const isrcB = 'USAAA2600002';
const isrcC = 'USAAA2600003';
const isrcD = 'USAAA2600004';
const day = '2026-11-20';
const fixture = ({ data = new Map(), clock = { time: 1_000_000 } } = {}) => {
    const requests = [];
    let rebuilds = 0;
    const manifest = {
        schema: 1, format: 'provider-map',
        base: { url: 'data/base.json', count: 3, distinctIsrc: 2 },
        deltas: [{ url: 'data/delta.json', date: day }],
        current: { url: 'data/current.json' },
    };
    const payloads = new Map([
        ['manifest.json', manifest],
        ['base.json', { schema: 1, type: 'base', format: 'provider-map', items: {
            spotify: [isrcB, isrcA], lrclib: [isrcA],
        } }],
        ['delta.json', { schema: 1, type: 'delta', format: 'provider-map-delta', date: day,
            add: { spotify: [isrcC] }, remove: { spotify: [isrcB] } }],
        ['current.json', { schema: 1, type: 'delta-current', format: 'provider-map-delta',
            add: { lrclib: [isrcB] }, remove: {} }],
    ]);
    const db = createSyncDataOpenDb({
        getStorage: () => ({
            getItem: key => data.get(key),
            setItem: (key, value) => data.set(key, value),
            removeItem: key => data.delete(key),
        }),
        fetch: async (url) => {
            const name = new URL(url).pathname.split('/').at(-1);
            requests.push(name);
            return { ok: payloads.has(name), status: 404, json: async () => payloads.get(name) };
        },
        now: () => clock.time,
        normalizeIsrc: value => typeof value === 'string' && /^[A-Z0-9]{12}$/i.test(value) ? value.toUpperCase() : '',
        createTimeoutSignal: () => undefined,
        onRebuilt: () => { rebuilds++; },
    });
    return {
        db, data, clock, requests, payloads, manifest, get rebuilds() { return rebuilds; },
        // Let the stored index expire and publish a changed manifest.
        publish(changes) {
            clock.time += 61_000;
            requests.length = 0;
            payloads.set('manifest.json', Object.assign(manifest, changes));
        },
    };
};

test('OpenDB applies base, dated delta and current delta once to the shared provider index', async () => {
    const f = fixture();
    const [added, removed, providerFallback] = await Promise.all([
        f.db.getOpenDbProvidersForIsrc(isrcC.toLowerCase()),
        f.db.getOpenDbProvidersForIsrc(isrcB),
        f.db.hasOpenDbSyncDataEntry(isrcA, 'spotify-ko'),
    ]);
    assert.deepEqual(added.map(({ provider }) => provider), ['spotify']);
    assert.deepEqual(removed.map(({ provider }) => provider), ['lrclib']);
    assert.equal(providerFallback, true);
    assert.deepEqual(f.requests, ['manifest.json', 'base.json', 'delta.json', 'current.json']);
    assert.equal(f.db.getOpenDbCacheInfo().entryCount, 4);

    f.db.rememberOpenDbSyncDataEntry(isrcB, 'spotify');
    f.db.rememberOpenDbSyncDataEntry(isrcB, 'spotify');
    assert.equal(await f.db.hasOpenDbSyncDataEntry(isrcB, 'spotify'), true);
    assert.equal(f.db.getOpenDbCacheInfo().entryCount, 5);
    assert.equal(f.db.getOpenDbCacheInfo().distinctIsrcCount, 3);
});

test('OpenDB rebuild invalidates the runtime cache once on success and keeps its last index on failure', async () => {
    const f = fixture();
    await Promise.all([f.db.refreshOpenDbCache(), f.db.refreshOpenDbCache()]);
    assert.equal(f.rebuilds, 1);
    f.payloads.delete('current.json');
    await assert.rejects(f.db.refreshOpenDbCache(), { message: 'OpenDB cache refresh failed' });
    assert.equal(f.rebuilds, 1);
    assert.equal(await f.db.hasOpenDbSyncDataEntry(isrcA, 'lrclib'), true);
    assert.equal(await f.db.hasOpenDbSyncDataEntry(isrcC, 'lrclib'), null);
    assert.equal(f.db.getOpenDbCacheInfo().stale, true);
});

test('OpenDB reads only the files published since the stored index', async () => {
    const first = fixture();
    await first.db.getOpenDbProvidersForIsrc(isrcA);

    // Another sync of the same day, then the next day with its archived delta.
    first.payloads.set('current.json', { ...first.payloads.get('current.json'), add: { lrclib: [isrcB, isrcD] } });
    first.publish({ current: { url: 'data/current.json', sha256: 'second' } });
    assert.equal(await first.db.hasOpenDbSyncDataEntry(isrcD, 'lrclib'), true);
    assert.deepEqual(first.requests, ['manifest.json', 'current.json']);

    // A restarted app continues from the stored copy.
    const restarted = fixture(first);
    restarted.payloads.set('next.json', { ...first.payloads.get('current.json'), type: 'delta', date: '2026-11-21' });
    restarted.payloads.set('current.json', { schema: 1, type: 'delta-current', format: 'provider-map-delta',
        add: { unison: [isrcC] }, remove: { spotify: [isrcA] } });
    restarted.publish({
        deltas: [...restarted.manifest.deltas, { url: 'data/next.json', date: '2026-11-21' }],
        current: { url: 'data/current.json', sha256: 'third' },
    });
    const providers = isrc => restarted.db.getOpenDbProvidersForIsrc(isrc)
        .then(list => list.map(({ provider }) => provider).sort());
    assert.deepEqual(await providers(isrcC), ['spotify', 'unison']);
    assert.deepEqual(restarted.requests, ['manifest.json', 'next.json', 'current.json']);
    assert.deepEqual(await providers(isrcA), ['lrclib']);
    assert.deepEqual(await providers(isrcB), ['lrclib']);
    assert.deepEqual(await providers(isrcD), ['lrclib']);
    const readStoredMap = () => JSON.parse(first.data.get('ivLyrics:sync-data-opendb:v1')).providerMap;
    const continuedMap = readStoredMap();

    // The continued index equals one that is built from every file.
    await restarted.db.refreshOpenDbCache();
    assert.deepEqual(continuedMap, readStoredMap());
});

test('OpenDB reads every file again for another base or a replaced delta', async () => {
    const f = fixture();
    await f.db.getOpenDbProvidersForIsrc(isrcA);
    const everything = ['manifest.json', 'base.json', 'delta.json', 'current.json'];

    f.payloads.set('delta.json', { ...f.payloads.get('delta.json'), add: {}, remove: {} });
    f.publish({ deltas: [{ ...f.manifest.deltas[0], sha256: 'replaced' }] });
    assert.equal(await f.db.hasOpenDbSyncDataEntry(isrcC, 'spotify'), false);
    assert.deepEqual(f.requests, everything);

    f.payloads.set('base.json', { ...f.payloads.get('base.json'), items: { spotify: [isrcD] } });
    f.publish({ base: { url: 'data/base.json', sha256: 'next', count: 1, distinctIsrc: 1 } });
    assert.equal(await f.db.hasOpenDbSyncDataEntry(isrcA, 'spotify'), false);
    assert.equal(await f.db.hasOpenDbSyncDataEntry(isrcD, 'spotify'), true);
    assert.deepEqual(f.requests, everything);
});
