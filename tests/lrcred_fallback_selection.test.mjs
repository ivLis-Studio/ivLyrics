import { bundleInitializer } from "./fixtures/initializer-bundle.mjs";
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

const source = bundleInitializer(new URL('../src/providers/lyrics/LyricsAddonManager.js', import.meta.url));
const info = { uri: 'spotify:track:AAAAAAAAAAAAAAAAAAAAAA', title: 'Fixture', artist: 'Artist' };
const lines = [{ text: 'Fixture lyric', startTime: 1000, endTime: 3000 }];

const plain = { unsynced: [{ text: 'Fixture lyric' }] };
const synced = { ...plain, synced: lines };

function setup({
    native = false, enabled = true, preferTypes = true, wordEnabled = true, syncedEnabled = true,
    lrcred = synced, others = synced, order,
} = {}) {
    const calls = [], generations = [], stored = new Map();
    stored.set('ivLyrics:visual:prefer-lyrics-type-over-provider-order', String(preferTypes));
    stored.set('ivLyrics:lyrics:enabled:lrcred', String(enabled));
    stored.set('ivLyrics:lyrics:addon:lrcred:enable_word', JSON.stringify(wordEnabled));
    stored.set('ivLyrics:lyrics:addon:lrcred:enable_synced', JSON.stringify(syncedEnabled));
    if (order) stored.set('ivLyrics:lyrics:provider-order', JSON.stringify(order));
    const window = {
        LyricsService: { extractTrackId: () => 'AAAAAAAAAAAAAAAAAAAAAA' },
    };
    const context = vm.createContext({
        window, console: { info() {}, log() {}, warn() {}, error() {} },
        Spicetify: { LocalStorage: { get: key => stored.get(key) ?? null, set: (key, value) => stored.set(key, value) } },
        setTimeout, clearTimeout,
    });
    vm.runInContext(source, context);
    const manager = window.LyricsAddonManager;
    const provider = (id, result) => ({
        id, name: id, author: 'fixture', description: 'Synthetic provider', version: '1.0.0', defaultEnabled: true,
        supports: { karaoke: true, karaokeCharacter: true, karaokeWord: true, synced: true, unsynced: true },
        getLyrics: async () => { calls.push(id); return { uri: info.uri, provider: id, ...result }; },
    });
    manager.register(provider('open-lyrics', others));
    manager.register(provider('lyricsplus', native ? {
        karaokeGranularity: native === 'character' ? 'character' : 'word', karaokeSource: 'lyricsplus',
        karaoke: [{ ...lines[0], syllables: [
            { text: 'Fixture ', startTime: 1000, endTime: 2000 }, { text: 'lyric', startTime: 2000, endTime: 3000 },
        ] }], synced: lines, unsynced: lines,
    } : others));
    manager.register({
        ...provider('lrcred', lrcred),
        requestWordSync: (track, result) => generations.push({ track, result, calls: [...calls] }),
    });
    return { manager, calls, generations };
}

for (const preferTypes of [true, false]) {
    test(`native karaoke wins and prevents AI generation (type preference ${preferTypes})`, async () => {
        const h = setup({ native: true, preferTypes });
        const result = await h.manager.getLyrics(info);
        assert.equal(result.provider, 'lyricsplus');
        assert.ok(result.karaoke?.length);
        assert.equal(h.generations.length, 0);
    });
}

test('after native karaoke fails, prefer synced lrc.red lyrics and start generation', async () => {
    const h = setup();
    const result = await h.manager.getLyrics(info);
    assert.equal(result.provider, 'lrcred');
    assert.equal(result.synced[0].text, 'Fixture lyric');
    assert.equal(h.generations.length, 1);
    assert.deepEqual(new Set(h.generations[0].calls), new Set(['open-lyrics', 'lyricsplus', 'lrcred']));
    assert.equal(h.generations[0].result.karaoke, null);
    assert.equal(h.calls.length, 3, 'each provider is fetched only once across timing phases');
});

for (const [name, options] of [
    ['missing lrc.red lyrics', { lrcred: { error: 'No lyrics' } }],
    ['disabled lrc.red', { enabled: false }],
    ['disabled word timing', { wordEnabled: false }],
    ['disabled lrc.red line timing', { syncedEnabled: false }],
    ['pseudo-only lrc.red timing', { lrcred: {
        ...plain, karaoke: lines, karaokeGranularity: 'word', karaokeSource: 'line-timing-pseudo',
    } }],
]) {
    test(`${name} retains normal fallback without generating`, async () => {
        const h = setup(options);
        const result = await h.manager.getLyrics(info);
        assert.equal(result.provider, 'open-lyrics');
        assert.equal(h.generations.length, 0);
    });
}

test('an explicit source override does not claim that every other source was searched', async () => {
    const h = setup();
    const result = await h.manager.getLyrics(info, 'lrcred');
    assert.equal(result.provider, 'lrcred');
    assert.deepEqual(h.calls, ['lrcred']);
    assert.equal(h.generations.length, 0);
});

for (const preferTypes of [true, false]) {
    test(`line timing beats plain lrc.red lyrics (type preference ${preferTypes})`, async () => {
        const h = setup({ lrcred: plain, preferTypes, order: ['lrcred', 'open-lyrics', 'lyricsplus'] });
        const result = await h.manager.getLyrics(info);
        assert.equal(result.provider, 'open-lyrics');
        assert.equal(result.synced[0].startTime, 1000);
        assert.equal(h.generations.length, 0);
    });
}

for (const first of ['lrcred', 'open-lyrics']) {
    test(`plain lyrics follow provider order with ${first} first`, async () => {
        const order = first === 'lrcred' ? ['lrcred', 'open-lyrics', 'lyricsplus'] : ['open-lyrics', 'lrcred', 'lyricsplus'];
        const h = setup({ lrcred: plain, others: plain, order });
        const result = await h.manager.getLyrics(info);
        assert.equal(result.provider, first);
        assert.equal(result.synced, null);
        assert.equal(result.unsynced[0].text, 'Fixture lyric');
        assert.equal(h.generations.length, 0);
        assert.equal(h.calls.filter(id => id === 'lrcred').length, 1);
    });
}

test('existing character timing also wins without requesting AI word timing', async () => {
    const h = setup({ native: 'character' });
    const result = await h.manager.getLyrics(info);
    assert.equal(result.provider, 'lyricsplus');
    assert.equal(result.karaokeGranularity, 'character');
    assert.equal(h.generations.length, 0);
});
