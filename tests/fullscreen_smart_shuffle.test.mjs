import assert from "node:assert/strict";
import test from "node:test";
import { createFullscreenShuffle } from "../src/features/fullscreen/fullscreenShuffle.mjs";

const PLAYLIST = "spotify:playlist:one";

function createShuffle({ modes = [0, 1, 2], setShuffle, api = true } = {}) {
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
            getAvailableShuffleModes: async () => modes,
            setShuffle: async (uri, mode) => {
                requests.push([uri, mode]);
                await (setShuffle ?? apply)(mode);
            },
        } } : {},
    };
    const shuffle = createFullscreenShuffle({ spotify, publish: mode => shown.push(mode), reportError: error => errors.push(error) });
    return { ...shuffle, state, shown, requests, errors, apply };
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
