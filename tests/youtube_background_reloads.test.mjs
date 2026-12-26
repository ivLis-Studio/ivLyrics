import assert from "node:assert/strict";
import test from "node:test";
import { createVideoDriftState } from "../src/features/video/videoDriftCorrection.mjs";
import { createYouTubeBackgroundPlayerControls } from "../src/features/video/youtubeBackgroundPlayerControls.mjs";
import { createYouTubeBackgroundTimeline } from "../src/features/video/youTubeBackgroundTimeline.mjs";

const SYNC_TICK_MS = 250;

// A muted autoplay embed ignores seekTo. Every correction is a new load, which
// shows no picture until it plays.
function createEmbed(loadMs) {
  const listeners = new Map();
  let state = -1, position = 0, playingSince = 0, loadTimer;
  const setState = (next) => {
    if (state === next) return;
    state = next;
    setTimeout(() => listeners.get("onStateChange")?.({ target: player, data: next }), 5);
  };
  const player = {
    loads: 0,
    addEventListener: (name, listener) => listeners.set(name, listener), removeEventListener() {},
    loadVideoById({ startSeconds = 0 }) {
      player.loads++;
      position = startSeconds;
      setState(3);
      clearTimeout(loadTimer);
      loadTimer = setTimeout(() => { playingSince = Date.now(); setState(1); }, loadMs);
    },
    seekTo() { assert.fail("the embed ignores seekTo"); },
    getCurrentTime: () => position + (state === 1 ? (Date.now() - playingSince) / 1000 : 0),
    getPlayerState: () => state, getDuration: () => 600, getIframe: () => ({ style: {} }), getVolume: () => 0, isMuted: () => true,
    cueVideoById() {}, playVideo() {}, pauseVideo() {}, mute() {}, setVolume() {}, removeCueRange() {}, destroy() {},
  };
  return player;
}

for (const loadMs of [300, 600, 650, 700, 900, 2000, 5000]) {
  test("a background video that takes " + loadMs + " ms to load settles instead of reloading for the whole song", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000_000 });
    const player = createEmbed(loadMs);
    const controls = createYouTubeBackgroundPlayerControls({
      document: { body: { contains: () => true } }, registerRestore() {}, forgetRestore() {},
    });
    controls.attachAdSkipper(player);
    const { syncYouTubePlayerTimeline } = createYouTubeBackgroundTimeline({ isYouTubeAdPlaying: controls.isAdPlayback });
    const driftState = createVideoDriftState(), holdState = { isHolding: false, primePending: false };
    const startedAt = Date.now();
    const readTarget = () => 60 + (Date.now() - startedAt) / 1000;
    player.loadVideoById({ videoId: "video", startSeconds: 0 });
    let settledLoads = 0;
    for (let elapsed = 0; elapsed < 60_000; elapsed += SYNC_TICK_MS) {
      if (elapsed === 30_000) settledLoads = player.loads;
      syncYouTubePlayerTimeline({
        player, targetVideoTime: readTarget(), shouldHoldAtStart: false, shouldPlay: true, holdState, driftState, now: Date.now(),
      });
      for (let step = 0; step < SYNC_TICK_MS; step += 10) t.mock.timers.tick(10);
    }
    assert.ok(player.loads <= 3, player.loads + " loads in one minute");
    assert.equal(player.loads, settledLoads);
    assert.ok(Math.abs(player.getCurrentTime() - readTarget()) < 1);
  });
}
