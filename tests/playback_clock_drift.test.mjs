import assert from "node:assert/strict";
import test from "node:test";
import { createSpotifyPlaybackClock } from "../src/core/PlaybackClock.js";
import { createLyricsViewClock } from "../src/lyrics/lyricsPlaybackView.mjs";

const EPOCH = 1_800_000_000_000;
const TICK_MS = 10;

function createSession({ position = 10_000, local = true, automix = false, monotonicRate = 1 } = {}) {
    let time = 0;
    let wallOffset = 0;
    let timer;
    let reply;
    let audio = { at: 0, position, rate: 1 };
    const controls = { minimumPollDelay: 0, latency: 20, nativeError: 0, quantum: 1, nativeReads: 0 };
    const item = { uri: "spotify:track:first", metadata: automix ? { "audio.automix_mode": "on" } : {} };
    const state = { item, playbackId: "first", duration: 3_600_000, speed: 1, isPaused: false, isBuffering: false };
    const events = new EventTarget();
    const wallNow = (at = time) => EPOCH + at + wallOffset;
    const now = () => time * monotonicRate;
    const audioPosition = (at = time) => audio.position + (at - audio.at) * audio.rate;
    // The installed Spicetify wrapper reads the same packet with Date.now().
    const rawProgress = () => state.positionAsOfTimestamp + (state.isPaused ? 0 : wallNow() - state.timestamp);
    const publish = (changes = {}) => Object.assign(state, {
        timestamp: wallNow(),
        positionAsOfTimestamp: audioPosition(),
        ...changes,
    });
    publish();

    const clock = createSpotifyPlaybackClock({
        Player: {
            data: state,
            getProgress: rawProgress,
            addEventListener: events.addEventListener.bind(events),
            removeEventListener: events.removeEventListener.bind(events),
        },
        Platform: {
            PlaybackAPI: { _isLocal: local },
            PlayerAPI: {
                _state: state,
                _contextPlayer: {
                    getPositionState() {
                        controls.nativeReads++;
                        const pending = Promise.withResolvers();
                        const latency = controls.latency;
                        const capturedAt = time + latency / 2;
                        const captured = Math.floor(audioPosition(capturedAt) / controls.quantum) * controls.quantum;
                        reply = {
                            at: time + latency,
                            resolve: () => pending.resolve({
                                error: controls.nativeError,
                                position: controls.nativeError ? 0n : BigInt(captured),
                                timestamp: BigInt(wallNow(capturedAt)),
                                playbackSpeed: audio.rate,
                            }),
                        };
                        return pending.promise;
                    },
                },
            },
        },
    }, {
        now, wallNow,
        schedule(callback, delay) {
            timer = { callback, at: time + Math.max(delay, controls.minimumPollDelay) };
            return timer;
        },
        cancel(handle) { if (timer === handle) timer = undefined; },
    });
    const view = createLyricsViewClock({
        getSnapshot: clock.getSnapshot,
        getSafePlayerProgress: clock.getProgress,
        getDelay: () => 0,
        getPronunciationLead: () => 0,
        readGlobalOffset: () => 0,
    });
    const read = () => {
        const snapshot = clock.getSnapshot();
        return {
            time,
            source: snapshot.source,
            rate: snapshot.playbackRate,
            lag: audioPosition() - snapshot.position,
            fillLag: audioPosition() - view.getFrameAlignedLyricsPlaybackPosition(now()),
        };
    };
    return {
        clock, controls, publish, read, state,
        setAudio(rate, position = audioPosition()) { audio = { at: time, position, rate }; },
        stepWall(ms) { wallOffset += ms; },
        signalSeek() { events.dispatchEvent(new Event("onseek")); },
        playPause(paused, rate = 1) {
            this.setAudio(paused ? 0 : rate);
            publish({ isPaused: paused });
            events.dispatchEvent(new Event("onplaypause"));
            return read();
        },
        async run(until, { frames = true } = {}) {
            const readings = [];
            while (time < until) {
                time += TICK_MS;
                if (reply?.at <= time) {
                    const { resolve } = reply;
                    reply = undefined;
                    resolve();
                    await Promise.resolve();
                }
                if (timer?.at <= time) {
                    const { callback } = timer;
                    timer = undefined;
                    callback();
                }
                if (frames) readings.push(read());
            }
            return readings;
        },
    };
}

function reportLag(t, readings) {
    let streak = 0;
    let longest = 0;
    for (const { lag } of readings) {
        streak = lag > 150 ? streak + TICK_MS : 0;
        longest = Math.max(longest, streak);
    }
    const last = readings.at(-1);
    t.diagnostic(`peak lag ${Math.max(...readings.map(r => r.lag)).toFixed(0)} ms; ${longest} ms continuously >150 ms behind; final lag ${last.lag.toFixed(0)} ms (${last.source}, ${last.rate.toFixed(2)}×)`);
    return longest;
}

test("a failed first native reply cannot replace the active track position", async t => {
    const session = createSession({ position: 36_000 });
    t.after(session.clock.destroy);
    session.controls.nativeError = 1;
    // The app opens in the middle of an already playing track. Run the native
    // timer before the lyrics view mounts. Keep the same state packet.
    session.clock.start();
    await session.run(30, { frames: false });
    const readings = await session.run(8_030);
    const durationBehind = reportLag(t, readings);
    const paused = session.playPause(true);
    await session.run(8_230, { frames: false });
    const resumed = session.playPause(false);
    t.diagnostic(`pause/resume lag ${paused.lag.toFixed(0)} / ${resumed.lag.toFixed(0)} ms`);
    assert.ok(durationBehind < 5_000);
    assert.ok(Math.abs(readings.at(-1).fillLag) < 150);
});

for (const quantum of [1, 20]) {
    test(`Mix falls back to the reported tempo when native sampling expires (${quantum} ms position steps)`, async t => {
        const session = createSession({ automix: true });
        t.after(session.clock.destroy);
        session.controls.quantum = quantum;
        session.setAudio(0.8);
        await session.run(10_000);
        const primed = session.read();
        assert.ok(primed.rate < 0.9, `native Mix rate at suspension was ${primed.rate}`);

        // The beat-matched introduction ends while the lyrics frame loop is
        // suspended. The playlist state already reports 1× and is unchanged.
        // A queued native response takes longer than its freshness budget.
        session.setAudio(1);
        session.controls.minimumPollDelay = 1_000;
        session.controls.latency = 300;
        await session.run(16_000, { frames: false });
        const readings = await session.run(24_000);
        const durationBehind = reportLag(t, readings);
        session.controls.minimumPollDelay = 0;
        session.controls.latency = 20;
        const recovered = (await session.run(26_000)).at(-1);
        assert.equal(recovered.source, "local-position-state");
        assert.ok(Math.abs(recovered.fillLag) < 30);
        const paused = session.playPause(true);
        await session.run(26_200, { frames: false });
        const resumed = session.playPause(false);
        t.diagnostic(`lag after native polling returns ${recovered.lag.toFixed(0)} ms; pause/resume ${paused.lag.toFixed(0)} / ${resumed.lag.toFixed(0)} ms`);
        assert.ok(durationBehind < 5_000);
        assert.ok(Math.abs(readings.at(-1).fillLag) < 150);
    });
}

test("remote Connect freezes a reused buffering packet until playback resumes", async t => {
    const session = createSession({ local: false });
    t.after(session.clock.destroy);
    await session.run(1_000);
    session.setAudio(0);
    session.publish({ isBuffering: true });
    const buffered = await session.run(8_000);
    session.setAudio(1);
    session.publish({ isBuffering: false });
    const playing = await session.run(8_500);
    t.diagnostic(`end of buffering: ${buffered.at(-1).lag.toFixed(0)} ms lag; after restart: ${playing.at(-1).lag.toFixed(0)} ms lag`);
    assert.ok(buffered.every(r => r.lag === 0));
    assert.equal(playing.at(-1).lag, 0);
});

test("remote Connect accepts a sparse seek after a shared clock rollback", async t => {
    const session = createSession({ local: false });
    t.after(session.clock.destroy);
    await session.run(3_000);
    session.publish();
    session.read();
    const oldState = { ...session.state };
    session.stepWall(-2_000);
    session.setAudio(1, 31_000);
    session.publish();
    const seekState = { ...session.state };
    const readings = await session.run(11_000);
    const durationBehind = reportLag(t, readings);

    // A delayed packet from before the seek must not undo it.
    session.publish(oldState);
    const delayed = session.read();
    session.publish(seekState);
    assert.ok(durationBehind < 5_000);
    assert.ok(Math.abs(readings.at(-1).lag) < 150);
    assert.ok(Math.abs(delayed.lag) < 150);
});

test("a late seek packet wins over the public getter's copy of a reused rate-adjusted state", async t => {
    const session = createSession({ local: false });
    t.after(session.clock.destroy);
    session.setAudio(1.25);
    session.publish({ speed: 1.25 });
    await session.run(3_000);
    session.signalSeek();
    const beforeSeekPacket = await session.run(3_150);
    assert.ok(beforeSeekPacket.every(r => r.lag === 0), "the 1× public projection is the same old packet");
    session.setAudio(1.25, 25_000);
    session.publish();
    assert.equal(session.read().lag, 0);
});

test("a clock that nobody reads rests, and its next reader still starts from a native position", async t => {
    const session = createSession();
    t.after(session.clock.destroy);
    // The state packet is off by an amount that a reader would notice.
    session.publish({ positionAsOfTimestamp: 10_180 });
    await session.run(1_000);
    for (let round = 1; round <= 5; round++) {
        const start = round * 20_000 + round * 130;
        await session.run(start - 10_000, { frames: false });
        session.controls.nativeReads = 0;
        await session.run(start, { frames: false });
        assert.ok(session.controls.nativeReads <= 20, "about two samples per second, not " + session.controls.nativeReads / 10);
        session.controls.nativeReads = 0;
        const readings = [session.read(), ...await session.run(start + 1_000)];
        assert.ok(session.controls.nativeReads >= 14, "a reader gets the full sampling rate back");
        for (const { lag, source } of readings) {
            assert.equal(source, "local-position-state");
            assert.ok(Math.abs(lag) <= TICK_MS);
        }
    }
});
