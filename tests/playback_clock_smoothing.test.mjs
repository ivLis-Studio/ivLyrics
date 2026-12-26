import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { createPlaybackClock } = require("../src/core/PlaybackClock.js");

// Anti's report: the karaoke fill froze for a moment and then jumped ahead.
// Spotify re-anchors its player state now and then with a reading a few
// hundred milliseconds off; the shown position must absorb it steadily.
const run = (offsetAfterReanchor) => {
	let time = 0;
	let wall = 1_000_000;
	let anchor = { position: 10_000, timestamp: wall };
	const clock = createPlaybackClock({
		autoStart: false,
		now: () => time,
		wallNow: () => wall,
		getPlayerData: () => ({ item: { uri: "spotify:track:a" }, isPaused: false }),
		getPlayerState: () => ({ item: { uri: "spotify:track:a" }, isPaused: false, positionAsOfTimestamp: anchor.position, timestamp: anchor.timestamp, speed: 1, duration: 300_000 }),
		getDuration: () => 300_000,
	});
	const positions = [];
	for (let frame = 0; frame < 180; frame++) {
		if (frame === 60) anchor = { position: anchor.position + (wall - anchor.timestamp) + offsetAfterReanchor, timestamp: wall };
		positions.push(clock.getSnapshot().position);
		time += 1000 / 60;
		wall += 1000 / 60;
	}
	return positions;
};

for (const [label, offset] of [["behind", -350], ["ahead", 350]]) {
	test("a re-anchored reading " + label + " moves the fill at a steady pace, without stalling or racing", () => {
		const positions = run(offset);
		const steps = positions.slice(1).map((value, index) => value - positions[index]);
		const frame = 1000 / 60;
		assert.ok(steps.every((step) => step >= frame * 0.69 && step <= frame * 1.31),
			"every frame advances between 0.7x and 1.3x real time: " + Math.min(...steps).toFixed(2) + " .. " + Math.max(...steps).toFixed(2));
		const end = positions.at(-1);
		const expected = 10_000 + 179 * frame + offset;
		assert.ok(Math.abs(end - expected) < 40, "and it converges on the new reading: " + (end - expected).toFixed(1));
	});
}

test("a reading far off still snaps (a seek), once the jump is confirmed", () => {
	const positions = run(2000);
	const jump = positions.slice(61, 72).findIndex((value, index) => value - positions[60 + index] > 1900);
	assert.ok(jump >= 0, "within the 120 ms confirmation window");
});


const createJitterHarness = ({ getLocalPositionState } = {}) => {
	let time = 0;
	let paused = false;
	let publicProgress;
	let poll;
	const state = {
		item: { uri: "spotify:track:a" },
		positionAsOfTimestamp: 10_000,
		timestamp: 1_000_000,
		get isPaused() { return paused; },
		duration: 300_000,
	};
	const clock = createPlaybackClock({
		autoStart: !!getLocalPositionState,
		now: () => time,
		wallNow: () => 1_000_000 + time,
		getPlayerData: () => state,
		getPlayerState: () => state,
		getPublicProgress: () => publicProgress,
		isLocalPlayback: () => !!getLocalPositionState,
		getLocalPositionState,
		schedule(callback) { poll = callback; return callback; },
		cancel() { poll = undefined; },
	});
	return {
		clock, state,
		advance(ms) { time += ms; },
		anchor(position, timestamp = 1_000_000 + time) {
			state.positionAsOfTimestamp = position;
			state.timestamp = timestamp;
		},
		setPublicProgress(value) { publicProgress = value; },
		setPaused(value) { paused = value; },
		async poll() { poll(); await Promise.resolve(); },
	};
};

test("single state re-anchors above 500 ms are slewed in both directions", () => {
	for (const offset of [-650, 650]) {
		const positions = run(offset);
		const steps = positions.slice(1).map((value, index) => value - positions[index]);
		assert.ok(steps.every(step => step > 11 && step < 22));
		assert.ok(Math.abs(positions.at(-1) - (10_000 + 179 * 1000 / 60 + offset)) < 80);
	}
});

test("an out-of-order state packet cannot undo a seek even if it lingers", () => {
	const h = createJitterHarness();
	h.clock.getSnapshot();
	h.advance(100);
	h.anchor(40_000);
	h.clock.invalidate();
	assert.equal(h.clock.getProgress(), 40_000);

	h.advance(16);
	h.anchor(10_000, 1_000_000);
	assert.equal(h.clock.getProgress(), 40_016);
	h.advance(200);
	assert.equal(h.clock.getProgress(), 40_216);
});

test("a seek invalidation stays armed until a changed position is available", () => {
	const h = createJitterHarness();
	h.clock.getSnapshot();
	h.advance(16);
	h.clock.invalidate();
	assert.equal(h.clock.getProgress(), 10_016, "the state has yet to reflect the seek");

	h.advance(16);
	h.anchor(9_700);
	assert.equal(h.clock.getProgress(), 9_700, "a short backward seek snaps on the first updated reading");
});

test("a stale native position does not jump the clock and expires if polling stalls", async t => {
	let nativePosition = 10_000;
	let deferred;
	const h = createJitterHarness({ getLocalPositionState: () => deferred?.promise ?? { position: nativePosition } });
	t.after(h.clock.destroy);
	h.clock.start();
	await Promise.resolve();
	assert.equal(h.clock.getProgress(), 10_000);

	h.advance(50);
	nativePosition = 5_000;
	await h.poll();
	assert.equal(h.clock.getProgress(), 10_050);
	h.advance(200);
	assert.equal(h.clock.getProgress(), 10_250, "rereading a single bad native anchor cannot confirm a seek");

	h.advance(50);
	deferred = Promise.withResolvers();
	const pending = h.poll();
	h.advance(600);
	assert.equal(h.clock.getSnapshot().source, "player-state");
	deferred.resolve({ position: 10_300 });
	await pending;
	assert.equal(h.clock.getProgress(), 10_900, "a delayed reply cannot replace the current trajectory");
});

test("a native sample requested during playback cannot move a paused clock", async t => {
	const deferred = Promise.withResolvers();
	const h = createJitterHarness({ getLocalPositionState: () => deferred.promise });
	t.after(h.clock.destroy);
	assert.equal(h.clock.getProgress(), 10_000);
	h.advance(30);
	h.setPaused(true);
	h.anchor(10_030);
	assert.equal(h.clock.getProgress(), 10_030);
	deferred.resolve({ position: 9_950 });
	await Promise.resolve();
	assert.equal(h.clock.getSnapshot().isPlaying, false);
	assert.equal(h.clock.getProgress(), 10_030);
});

test("missing position readings coast while playing and hold while paused", () => {
	const h = createJitterHarness();
	assert.equal(h.clock.getProgress(), 10_000);
	delete h.state.positionAsOfTimestamp;
	h.advance(50);
	assert.equal(h.clock.getProgress(), 10_050);
	h.setPaused(true);
	h.advance(50);
	assert.equal(h.clock.getProgress(), 10_050);
});

test("an eventless native seek snaps after independent samples confirm it", async t => {
	let nativePosition = 10_000;
	const h = createJitterHarness({ getLocalPositionState: () => ({ position: nativePosition }) });
	t.after(h.clock.destroy);
	h.clock.start();
	await Promise.resolve();
	assert.equal(h.clock.getProgress(), 10_000);
	h.advance(50);
	nativePosition = 4_000;
	await h.poll();
	assert.equal(h.clock.getProgress(), 10_050);
	for (let sample = 1; sample <= 3; sample++) {
		h.advance(50);
		nativePosition += 50;
		await h.poll();
		assert.equal(h.clock.getProgress(), sample < 3 ? 10_050 + sample * 50 : nativePosition);
	}
});

test("a seek visible first through public progress retires the stale state anchor", () => {
	const h = createJitterHarness();
	h.clock.getSnapshot();
	h.advance(16);
	h.clock.invalidate();
	h.setPublicProgress(8000);
	assert.equal(h.clock.getProgress(), 8000);
	h.advance(16);
	h.setPublicProgress(undefined);
	assert.equal(h.clock.getProgress(), 8016);
	h.advance(16);
	h.anchor(8032);
	assert.equal(h.clock.getProgress(), 8032);
});

test("a wall-clock correction cannot move an already sampled state anchor", () => {
	let time = 0;
	let wallTime = 1_000_000;
	const clock = createPlaybackClock({
		autoStart: false,
		now: () => time,
		wallNow: () => wallTime,
		getPlayerState: () => ({ isPaused: false, timestamp: 1_000_000, positionAsOfTimestamp: 10_000 }),
	});
	assert.equal(clock.getProgress(), 10_000);
	time += 16;
	wallTime -= 3_000;
	assert.equal(clock.getProgress(), 10_016);
	time += 16;
	wallTime += 30_000;
	assert.equal(clock.getProgress(), 10_032);
});

test("an expired native sample can fall back without snapping to an older state baseline", async t => {
	const h = createJitterHarness({ getLocalPositionState: () => ({ position: 40_000 }) });
	t.after(h.clock.destroy);
	h.clock.start();
	await Promise.resolve();
	assert.equal(h.clock.getProgress(), 40_000);

	h.advance(350);
	h.setPublicProgress(10_350);
	assert.equal(h.clock.getProgress(), 40_350, "public progress can mirror the old state baseline");
	h.advance(50);
	h.anchor(40_400);
	assert.equal(h.clock.getProgress(), 40_400);
});

test("restoring the last accepted state cancels an unconfirmed jump", () => {
	const h = createJitterHarness();
	h.clock.getSnapshot();
	h.advance(16);
	h.anchor(40_000);
	assert.equal(h.clock.getSnapshot().source, "guarded-player-state");

	h.advance(16);
	h.anchor(10_000, 1_000_000);
	assert.equal(h.clock.getSnapshot().source, "player-state");
	h.advance(200);
	assert.equal(h.clock.getProgress(), 10_232);
});

test("a seek via public progress retires older state packets as well as the current one", () => {
	const h = createJitterHarness();
	h.clock.getSnapshot();
	h.advance(16);
	h.anchor(50_000);
	assert.equal(h.clock.getSnapshot().source, "guarded-player-state");
	h.advance(16);
	h.clock.invalidate();
	h.setPublicProgress(8000);
	assert.equal(h.clock.getProgress(), 8000);

	h.advance(16);
	h.anchor(10_000, 1_000_000);
	h.setPublicProgress(undefined);
	assert.equal(h.clock.getProgress(), 8016);
	h.advance(200);
	assert.equal(h.clock.getProgress(), 8216);
	h.anchor(8216);
	assert.equal(h.clock.getSnapshot().source, "player-state");
});
