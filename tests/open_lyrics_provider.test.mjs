import { bundleInitializer } from "./fixtures/initializer-bundle.mjs";
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const sourceUrl = new URL('../src/providers/lyrics/Addon_Lyrics_OpenLyrics.js', import.meta.url);
const source = readFileSync(sourceUrl, 'utf8');
const bundledSource = bundleInitializer(sourceUrl);
const fixtures = JSON.parse(readFileSync(new URL('./fixtures/open-lyrics.json', import.meta.url)));
const encoded = ['aHR0cHM6Ly9hcGkubGlyaXFvLWFsZmFycml6aS5teS5pZC92MS9seXJpY3M=', 'aHR0cHM6Ly9hcGkubHJjbXV4LmRldi9nZXQ='];
const endpoints = encoded.map(value => Buffer.from(value, 'base64').toString());
const track = { uri: 'spotify:track:0123456789012345678901', isrc: 'USAT21703595', title: 'Fixture Song', artist: 'Fixture Artist', durationMs: 10000 };
function load(fetch = async () => Response.json(null, { status: 404 }), timers = { setTimeout, clearTimeout }, manager = {}) {
    const window = { LyricsAddonManager: { register() {}, ...manager } };
    const React = {
        Fragment: 'fragment', useState: initial => [initial(), () => {}],
        createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    };
    vm.runInNewContext(bundledSource, { window, Spicetify: { React }, fetch, URL, AbortController, ...timers, atob, console: { warn() {} } });
    return { addon: window.OpenLyricsAddon, debug: window.__ivLyricsOpenLyricsDebug };
}

for (const fixture of fixtures) test(`Open Lyrics parses ${fixture.name}`, () => {
    const { debug } = load();
    const parsed = debug.parseOpenTrack(fixture.track, fixture.source, 10000);
    const kind = parsed.karaoke?.length ? 'karaoke' : parsed.synced?.length ? 'synced' : 'plain';
    assert.equal(kind, fixture.kind);
    const best = parsed.karaoke || parsed.synced || parsed.unsynced;
    assert.deepEqual(Array.from(best, x => x.text), fixture.texts);
    if (fixture.starts.length) assert.deepEqual(Array.from(best, x => x.startTime), fixture.starts);
    if (kind === 'karaoke') {
        assert.equal(best[0].syllables.map(x => x.text).join('').trim(), fixture.texts[0]);
        assert.equal(best[0].syllables[0].startTime, 1000, 'milliseconds stay milliseconds');
    }
});

// The services under test answer without the primary lookup, so its head start ends at once.
const withoutPrimaryWait = {
    clearTimeout,
    setTimeout: (callback, delay) => setTimeout(callback, delay === 1500 ? 0 : delay),
};

function raceHarness(timers = withoutPrimaryWait, manager) {
    const requests = [], pending = new Map(), aborted = [];
    let ready;
    const started = new Promise(resolve => { ready = resolve; });
    const fetch = (url, options) => new Promise((resolve, reject) => {
        const value = String(url); requests.push(value);
        options.signal?.addEventListener('abort', () => {
            aborted.push(value);
            reject(new DOMException('Cancelled', 'AbortError'));
        }, { once: true });
        const service = endpoints.findIndex(endpoint => value.startsWith(endpoint + '?'));
        if (service >= 0) pending.set(service, value => resolve(Response.json(value)));
        if (pending.size === 2) ready();
    });
    return { ...load(fetch, timers, manager), requests, pending, started, aborted };
}
const lineBody = text => ({ meta: { level: 'line' }, lines: [{ text, start: 1000, end: 3000 }] });

test('three services start together; a usable result returns without waiting for slow losers', async () => {
    const h = raceHarness();
    const result = h.addon.getLyrics(track);
    await h.started;
    assert.equal(h.requests.length, 4, 'two existing searches and two additional services');
    h.pending.get(1)(lineBody('First response'));
    const loaded = await result;
    assert.equal(loaded.provider, 'open-lyrics', 'new provider identity is independent');
    assert.equal(loaded.synced[0].text, 'First response');
    assert.equal(loaded.karaoke, null);
    assert.equal(loaded.openLyrics.upstream, 'server-b');
});

test('an empty first response does not win; another service can supply native word timing', async () => {
    const h = raceHarness(), result = h.addon.getLyrics(track);
    await h.started;
    h.pending.get(1)({ lines: [] });
    h.pending.get(0)({ primary: fixtures[3].track });
    const loaded = await result;
    assert.equal(loaded.openLyrics.upstream, 'server-a');
    assert.equal(loaded.karaoke[0].text, '안녕 세상');
});

const unspacedBody = { primary: { syncLevel: 'line', timed: [
    { text: '문이열려서로의존재를느껴', start: 1000, end: 3000 },
    { text: '날닮은너너누구야 Drop', start: 3000, end: 5000 },
    { text: '감히건드리지못할걸누구도말이야', start: 5000, end: 7000 },
] } };
const nextTurn = () => new Promise(resolve => setImmediate(resolve));

test('Korean lyrics without spaces are skipped for a service that kept them', async () => {
    const h = raceHarness(), result = h.addon.getLyrics(track);
    await h.started;
    h.pending.get(0)(unspacedBody);
    await nextTurn();
    assert.deepEqual(h.aborted, [], 'the other services are still asked');
    h.pending.get(1)(lineBody('문이 열려 서로의 존재를 느껴'));
    const loaded = await result;
    assert.equal(loaded.openLyrics.upstream, 'server-b');
    assert.equal(loaded.synced[0].text, '문이 열려 서로의 존재를 느껴');
});

test('Korean lyrics without spaces leave the song to the next provider when no service has others', async () => {
    const primaryFails = async (url, options) => {
        const service = endpoints.findIndex(endpoint => String(url).startsWith(endpoint + '?'));
        return service === 0 ? Response.json(unspacedBody) : Response.json(null, { status: 404 });
    };
    const loaded = await load(primaryFails).addon.getLyrics(track);
    assert.equal(loaded.synced, null);
    assert.equal(loaded.error, 'No lyrics');
    assert.equal(loaded.notFound, true);
});

test('Korean lyrics without spaces stop waiting for slow services after five seconds', async () => {
    let endWait;
    const waiting = new Promise(resolve => { endWait = resolve; });
    const timers = {
        clearTimeout,
        setTimeout(callback, delay) {
            if (delay !== 5000) return setTimeout(callback, delay);
            endWait(callback);
            return null;
        },
    };
    const h = raceHarness(timers), result = h.addon.getLyrics(track);
    await h.started;
    h.pending.get(0)(unspacedBody);
    (await waiting)();
    const loaded = await result;
    assert.equal(loaded.error, 'No lyrics');
    assert.equal(loaded.notFound, false, 'a service that was cut off may have lyrics');
});

function settingsManager() {
    const stored = new Map();
    return {
        stored,
        getAddonSetting: (id, key, fallback) => stored.get(`${id}:${key}`) ?? fallback,
        setAddonSetting: (id, key, value) => stored.set(`${id}:${key}`, value),
    };
}

test('mostly English lyrics with one Korean line without spaces are skipped too', async () => {
    const h = raceHarness(), result = h.addon.getLyrics(track);
    await h.started;
    h.pending.get(0)({ primary: { syncLevel: 'line', timed: [
        { text: 'One look give them', start: 1000, end: 2000 },
        { text: '사건은다가와 Ah, oh, ay', start: 2000, end: 3000 },
        { text: '문이열려서로의존재를느껴', start: 3000, end: 4000 },
    ] } });
    h.pending.get(1)(lineBody('문이 열려 서로의 존재를 느껴'));
    assert.equal((await result).openLyrics.upstream, 'server-b');
});

test('the first Korean lyrics are used when the spacing setting is off', async () => {
    const manager = settingsManager();
    manager.setAddonSetting('open-lyrics', 'enable_skip_unspaced_korean', false);
    const h = raceHarness(undefined, manager), result = h.addon.getLyrics(track);
    await h.started;
    h.pending.get(0)(unspacedBody);
    assert.equal((await result).synced[0].text, '문이열려서로의존재를느껴');
});

test('the spacing setting is on by default and lyrics are cached separately for each choice', async () => {
    const manager = settingsManager(), { addon } = load(undefined, undefined, manager);
    const find = (node, type) => node?.type === type ? node
        : (node?.children || []).flat().map(child => find(child, type)).find(Boolean);
    const readCheckbox = () => find(addon.getSettingsUI()(), 'input');
    const initialVersion = addon.cacheVersion;
    assert.equal(readCheckbox().props.checked, true);
    readCheckbox().props.onChange({ target: { checked: false } });
    assert.deepEqual([...manager.stored], [['open-lyrics:enable_skip_unspaced_korean', false]]);
    assert.equal(readCheckbox().props.checked, false);
    assert.notEqual(addon.cacheVersion, initialVersion);
    assert.equal((await addon.getLyrics(track)).cacheVersion, addon.cacheVersion);
    readCheckbox().props.onChange({ target: { checked: true } });
    assert.equal(addon.cacheVersion, initialVersion);
});

test('spaced Korean, short Korean and other languages do not wait', async () => {
    for (const text of ['문이 열려 서로의 존재를 느껴', '사랑해요', '夜に駆けるように手を伸ばした', 'Supercalifragilistic']) {
        const h = raceHarness(), result = h.addon.getLyrics(track);
        await h.started;
        h.pending.get(0)({ primary: { syncLevel: 'line', timed: [{ text, start: 1000, end: 3000 }] } });
        assert.equal((await result).synced[0].text, text);
    }
});

// Answers the catalog search and its lyrics; every other primary request finds nothing.
function primaryHarness({ primary, other = lineBody('Fast but less exact') }) {
    let releasePrimary, endWait;
    const primaryReady = new Promise(resolve => { releasePrimary = resolve; });
    const waiting = new Promise(resolve => { endWait = resolve; });
    const fetch = async url => {
        const value = String(url);
        if (value.startsWith(endpoints[1] + '?')) return Response.json(other);
        if (value.includes('entity=song')) {
            await primaryReady;
            return Response.json({ results: [{ trackId: 1, trackName: track.title, artistName: track.artist, trackTimeMillis: track.durationMs }] });
        }
        if (/[?&]id=1(&|$)/.test(value) && primary) return Response.json(primary);
        return Response.json(null, { status: 404 });
    };
    const timers = {
        clearTimeout,
        setTimeout(callback, delay) {
            if (delay !== 1500) return setTimeout(callback, delay);
            endWait(callback);
            return null;
        },
    };
    return { ...load(fetch, timers), releasePrimary, waiting };
}
const primaryBody = syncType => ({ syncType, lyrics: [{ text: 'Exact timing', timestamp: 1000, endtime: 3000 }] });

test('the primary lookup wins over a faster service', async () => {
    const h = primaryHarness({ primary: primaryBody('Line') }), result = h.addon.getLyrics(track);
    await h.waiting;
    h.releasePrimary();
    const loaded = await result;
    assert.equal(loaded.openLyrics.upstream, 'catalog_api');
    assert.equal(loaded.synced[0].text, 'Exact timing');
});

test('a faster service is used when the primary lookup is slow, finds nothing or has no timing', async () => {
    const slow = primaryHarness({ primary: primaryBody('Line') }), slowResult = slow.addon.getLyrics(track);
    (await slow.waiting)();
    assert.equal((await slowResult).openLyrics.upstream, 'server-b');
    for (const primary of [null, primaryBody('None')]) {
        const h = primaryHarness({ primary }), result = h.addon.getLyrics(track);
        await h.waiting;
        h.releasePrimary();
        assert.equal((await result).openLyrics.upstream, 'server-b');
    }
});

test('mismatched returned ISRC is ignored', async () => {
    const h = raceHarness(), result = h.addon.getLyrics(track);
    await h.started;
    h.pending.get(1)({ ...lineBody('Wrong recording'), track: { isrc: 'JPU901800227' } });
    h.pending.get(0)({ primary: fixtures[3].track });
    assert.equal((await result).openLyrics.upstream, 'server-a');
});

test('cancelling a race resolves even while transports are pending', async () => {
    const h = raceHarness(), controller = new AbortController();
    const result = h.debug.fetchBestLyrics(track, controller.signal);
    await h.started;
    controller.abort();
    assert.equal(await result, null);
});

test('invalidating Open Lyrics aborts its transports and prevents an already cancelled retry', async () => {
    const h = raceHarness(), controller = new AbortController();
    const result = h.addon.getLyrics(track, { signal: controller.signal });
    await h.started;
    controller.abort();
    assert.equal((await result).error, 'Lyrics request superseded');
    assert.deepEqual(h.aborted.sort(), [...h.requests].sort());
    const requestCount = h.requests.length;
    assert.equal((await h.addon.getLyrics(track, { signal: controller.signal })).error, 'Lyrics request superseded');
    assert.equal(h.requests.length, requestCount);
});

test('an upstream primary is preserved and empty primary can fall back to other tracks', () => {
    const { debug } = load();
    const primary = { syncLevel: 'line', timed: [{ text: 'Selected upstream', start: 1000, end: 3000 }] };
    const response = debug.parseOpenResponse({ primary, tracks: [fixtures[3].track] }, 'server-a', 10000);
    assert.equal(response.parsed.synced[0].text, 'Selected upstream');
    assert.equal(response.parsed.karaoke, null);
    const fallback = debug.parseOpenResponse({ primary: {}, tracks: [fixtures[3].track] }, 'server-a', 10000);
    assert.equal(fallback.parsed.karaoke[0].text, '안녕 세상');
});

test('renamed provider has no plaintext service endpoint literals', () => {
    assert.equal(load().addon.name, 'Open Lyrics');
    for (const endpoint of endpoints) assert.equal(source.includes(endpoint), false);
});
