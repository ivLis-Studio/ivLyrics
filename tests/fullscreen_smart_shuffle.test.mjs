import assert from "node:assert/strict";
import test from "node:test";
import { createFullscreenShuffle } from "../src/features/fullscreen/fullscreenShuffle.mjs";

const PLAYLIST = "spotify:playlist:one";

function createShuffle({ modes = [0, 1, 2], getModes, setShuffle, api = true, timers } = {}) {
    const state = { shuffle: false, smartShuffle: false, context: { uri: PLAYLIST } };
    const shown = [];
    const requests = [];
    const errors = [];
    const apply = mode => Object.assign(state, { shuffle: mode > 0, smartShuffle: mode === 2 });
    const spotify = {
        Player: {
            data: state,
            getShuffle: () => state.shuffle,
            setShuffle: value => { requests.push(value); apply(value ? 1 : 0); },
        },
        Platform: api ? { ShuffleAPI: {
            getAvailableShuffleModes: getModes ?? (async () => modes),
            setShuffle: async (uri, mode) => {
                requests.push([uri, mode]);
                await (setShuffle ?? apply)(mode);
            },
        } } : {},
    };
    const shuffle = createFullscreenShuffle({ spotify, timers, publish: mode => shown.push(mode), reportError: error => errors.push(error) });
    return { ...shuffle, spotify, state, shown, requests, errors, apply };
}

test("the shuffle button goes from off to shuffle to Smart Shuffle and off again", async () => {
    const h = createShuffle();
    for (let click = 0; click < 3; click += 1) { await h.cycle(); h.sync(); }
    assert.deepEqual(h.requests, [[PLAYLIST, 1], [PLAYLIST, 2], [PLAYLIST, 0]]);
    assert.deepEqual(h.shown, [1, 1, 2, 2, 0, 0]);
});

test("a context without Smart Shuffle switches shuffle on and off", async () => {
    const h = createShuffle({ modes: [0, 1] });
    await h.cycle();
    await h.cycle();
    assert.deepEqual(h.requests, [[PLAYLIST, 1], [PLAYLIST, 0]]);
});

test("a Spotify without the shuffle API keeps the plain toggle", () => {
    const h = createShuffle({ api: false });
    h.cycle();
    h.cycle();
    assert.deepEqual(h.requests, [true, false]);
    assert.deepEqual(h.shown, [1, 0]);
});

test("Smart Shuffle that Spotify refuses does not keep shuffle from being switched off", async () => {
    const h = createShuffle({ setShuffle: mode => { if (mode === 2) throw new Error("refused"); h.apply(mode); } });
    h.apply(1);
    await h.cycle();
    assert.deepEqual(h.shown, [2, 1], "the button returns to the mode that still applies");
    assert.equal(h.errors.length, 1);
    await h.cycle();
    assert.equal(h.state.shuffle, false);
});

test("the chosen mode stays shown until Spotify reports it, but not forever", async () => {
    const h = createShuffle({ setShuffle() {} });
    await h.cycle();
    h.sync();
    assert.deepEqual(h.shown, [1]);
    h.apply(1);
    h.sync();
    assert.deepEqual(h.shown, [1, 1]);
    await h.cycle();
    for (let poll = 0; poll < 12; poll += 1) h.sync();
    assert.equal(h.shown.at(-1), 1, "the change never arrived");
});

test("clicks during a change do not start another one", async () => {
    const waiting = Promise.withResolvers();
    const h = createShuffle({ setShuffle: () => waiting.promise });
    const first = h.cycle();
    await h.cycle();
    waiting.resolve();
    await first;
    assert.equal(h.requests.length, 1);
});

test("Smart Shuffle changed in Spotify's own bar shows up", () => {
    const h = createShuffle();
    h.apply(2);
    h.sync();
    h.apply(0);
    h.sync();
    h.dispose();
    h.sync();
    assert.deepEqual(h.shown, [2, 0]);
});

const flush = () => new Promise(resolve => setImmediate(resolve));

test("a playlist change drops both the pending mode and any outstanding lookup", async () => {
    const other = "spotify:playlist:two";
    const late = Promise.withResolvers();
    let reads = 0;
    const h = createShuffle({ getModes: () => ++reads === 2 ? late.promise : [0, 1, 2] });
    await h.cycle();
    h.state.context.uri = other;
    h.apply(0);
    h.sync();
    assert.equal(h.shown.at(-1), 0);
    const old = h.cycle();
    h.state.context.uri = PLAYLIST;
    await h.cycle();
    late.resolve([0, 1, 2]);
    await old;
    assert.deepEqual(h.requests, [[PLAYLIST, 1], [PLAYLIST, 1]]);
});

test("switching playlists while a write is stuck allows an immediate new click", async () => {
    const late = Promise.withResolvers();
    const h = createShuffle({ setShuffle: mode => mode === 2 ? late.promise : h.apply(mode) });
    h.apply(1);
    const old = h.cycle();
    await flush();
    h.state.context.uri = "spotify:playlist:two";
    h.apply(0);
    await h.cycle();
    late.reject(new Error("old playlist"));
    await old;
    assert.deepEqual(h.requests, [[PLAYLIST, 2], ["spotify:playlist:two", 1]]);
    assert.equal(h.shown.at(-1), 1);
    assert.deepEqual(h.errors, []);
});

test("a stalled lookup falls back to plain shuffle and cannot write again later", async t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const late = Promise.withResolvers();
    let reads = 0;
    const h = createShuffle({ getModes: () => ++reads === 1 ? late.promise : [0, 1, 2] });
    const first = h.cycle();
    t.mock.timers.tick(2000);
    await flush();
    assert.equal(h.state.shuffle, true);
    await h.cycle();
    late.resolve([0, 1, 2]);
    await first;
    assert.equal(h.state.smartShuffle, true);
    assert.equal(h.requests.length, 2);
});

test("disposing the controls stops waiting for a lookup without a fallback or error", async () => {
    const late = Promise.withResolvers();
    const waiting = new Set();
    const timers = { setTimeout: run => { waiting.add(run); return run; }, clearTimeout: run => waiting.delete(run) };
    const h = createShuffle({ getModes: () => late.promise, timers });
    let finished = false;
    const first = h.cycle().then(() => { finished = true; });
    h.dispose();
    await flush();
    assert.ok(finished);
    assert.equal(waiting.size, 0);
    late.resolve([0, 1, 2]);
    await first;
    assert.deepEqual(h.requests, []);
    assert.deepEqual(h.errors, []);
});

test("a request that never returns does not hold the button once its result is known", async () => {
    for (const applied of [true, false]) {
        const h = createShuffle({ setShuffle: mode => { if (applied) h.apply(mode); return new Promise(() => {}); } });
        h.cycle();
        await flush();
        for (let poll = 0; poll < (applied ? 1 : 12); poll += 1) h.sync();
        h.cycle();
        await flush();
        assert.deepEqual(h.requests.map(([, mode]) => mode), applied ? [1, 2] : [1, 1]);
    }
});

test("an older player that fails returns the button to the mode that still applies", async () => {
    for (const fail of [() => { throw new Error("refused"); }, () => Promise.reject(new Error("refused"))]) {
        const h = createShuffle({ api: false });
        h.spotify.Player.setShuffle = fail;
        await h.cycle();
        assert.deepEqual(h.shown, [1, 0]);
        assert.equal(h.errors.length, 1);
    }
});

test("Smart Shuffle is not offered while personalized recommendations are turned off", async () => {
    const h = createShuffle();
    h.spotify.Platform.ShuffleAPI._isDsaEnabled = true;
    for (let click = 0; click < 3; click += 1) await h.cycle();
    assert.deepEqual(h.requests.map(([, mode]) => mode), [1, 0, 1]);
});

test("a transient refusal must not remove the only other mode the player offers", async () => {
    const h = createShuffle({ modes: [1, 2], setShuffle: mode => {
        if (h.requests.length === 1) throw new Error("temporary failure");
        h.apply(mode);
    } });
    h.apply(1);
    await h.cycle();
    await h.cycle();
    assert.deepEqual(h.requests, [[PLAYLIST, 2], [PLAYLIST, 2]]);
    assert.equal(h.state.smartShuffle, true);
});

test("a timeout after Spotify reports off does not suppress the next Smart Shuffle request", async () => {
    const h = createShuffle({ setShuffle: mode => h.apply(h.requests.length === 1 ? 0 : mode) });
    h.apply(1);
    await h.cycle();
    for (let poll = 0; poll < 11; poll++) h.sync();
    assert.equal(h.shown.at(-1), 0);
    h.apply(1);
    await h.cycle();
    assert.equal(h.state.smartShuffle, true);
});

test("a refusal expires when another device switches shuffle off or changes playlists", async () => {
    for (const via of ["off", "another playlist"]) {
        const h = createShuffle({ setShuffle: mode => {
            if (h.requests.length === 1) throw new Error("temporary failure");
            h.apply(mode);
        } });
        h.apply(1);
        await h.cycle();
        if (via === "off") h.apply(0);
        else h.state.context.uri = "spotify:playlist:two";
        h.sync();
        h.state.context.uri = PLAYLIST;
        h.apply(1);
        await h.cycle();
        assert.equal(h.state.smartShuffle, true, via);
    }
});

for (const failure of ["rejected", "unapplied", "timed out"]) {
    test(`Smart Shuffle request ${failure}: allow switching off, then trying again`, async t => {
        t.mock.timers.enable({ apis: ["setTimeout"] });
        const late = Promise.withResolvers();
        const h = createShuffle({ setShuffle: mode => {
            if (h.requests.length > 1) return h.apply(mode);
            if (failure === "rejected") throw new Error("temporary failure");
            if (failure === "timed out") return late.promise;
        } });
        h.apply(1);
        const first = h.cycle();
        await flush();
        t.mock.timers.tick(5000);
        await flush();
        for (let i = 0; i < 12; i++) h.sync();
        assert.equal(h.shown.at(-1), 1);
        await h.cycle();
        assert.equal(h.state.shuffle, false);
        await h.cycle();
        await h.cycle();
        if (failure === "timed out") late.reject(new Error("stale failure"));
        await first;
        for (let i = 0; i < 3; i++) await h.cycle();
        assert.deepEqual(h.requests.map(([, mode]) => mode), [2, 0, 1, 2, 0, 1, 2]);
    });
}
