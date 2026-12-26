import assert from "node:assert/strict";
import test from "node:test";
import { watchVideoBackgroundPlayback } from "../src/features/video/videoBackgroundPlayback.mjs";
import { createVideoDriftState } from "../src/features/video/videoDriftCorrection.mjs";
import { createYouTubeBackgroundPlayerControls } from "../src/features/video/youtubeBackgroundPlayerControls.mjs";
import { createYouTubeBackgroundTimeline } from "../src/features/video/youTubeBackgroundTimeline.mjs";

const SYNC_TICK_MS = 250;

// A muted autoplay embed ignores seekTo. Every correction is a new load, which
// shows no picture until it plays, and has no duration until then.
function createEmbed(loadMs, duration = 600) {
  const listeners = new Map();
  let state = -1, position = 0, playingSince = 0, loadTimer, endTimer;
  const setState = (next) => {
    if (state === next) return;
    state = next;
    setTimeout(() => listeners.get("onStateChange")?.({ target: player, data: next }), 5);
  };
  const play = (startSeconds) => {
    position = startSeconds;
    setState(3);
    clearTimeout(loadTimer);
    clearTimeout(endTimer);
    loadTimer = setTimeout(() => {
      if (position >= duration) return setState(0);
      playingSince = Date.now();
      setState(1);
      endTimer = setTimeout(() => { position = duration; setState(0); }, (duration - position) * 1000);
    }, loadMs);
  };
  const player = {
    loads: 0,
    addEventListener: (name, listener) => listeners.set(name, listener), removeEventListener() {},
    loadVideoById({ startSeconds = 0 }) { player.loads++; play(startSeconds); },
    seekTo() { assert.fail("the embed ignores seekTo"); },
    playVideo() { if (state === 0) play(0); },
    getCurrentTime: () => position + (state === 1 ? (Date.now() - playingSince) / 1000 : 0),
    getPlayerState: () => state, getDuration: () => [-1, 3].includes(state) ? 0 : duration,
    getIframe: () => ({ style: {} }), getVolume: () => 0, isMuted: () => true,
    cueVideoById() {}, pauseVideo() {}, mute() {}, setVolume() {}, removeCueRange() {}, destroy() {},
  };
  return player;
}

function createControls() {
  return createYouTubeBackgroundPlayerControls({
    document: { body: { contains: () => true } }, registerRestore() {}, forgetRestore() {},
  });
}

for (const loadMs of [300, 600, 650, 700, 900, 2000, 5000]) {
  test("a background video that takes " + loadMs + " ms to load settles instead of reloading for the whole song", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000_000 });
    const player = createEmbed(loadMs);
    const controls = createControls();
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

test("a video that is shorter than the song loops instead of reloading between two positions", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000_000 });
  const VIDEO_SECONDS = 19;
  const player = createEmbed(500, VIDEO_SECONDS);
  const controls = createControls();
  controls.attachAdSkipper(player);
  const { syncYouTubePlayerTimeline } = createYouTubeBackgroundTimeline({ isYouTubeAdPlaying: controls.isAdPlayback });
  const driftState = createVideoDriftState();
  const startedAt = Date.now();
  const readTarget = () => 42 + (Date.now() - startedAt) / 1000;
  player.loadVideoById({ videoId: "video", startSeconds: 0 });
  const stop = watchVideoBackgroundPlayback({
    host: new EventTarget(), spotifyPlayer: new EventTarget(),
    source: { trackUri: "spotify:track:fixture", videoId: "video", useHelper: false, isVisible: true, isCurrent: () => true },
    readPlayer: () => player,
    readFrame: () => ({ isPlaying: true, syncState: { targetVideoTime: readTarget(), shouldHoldAtStart: false } }),
    timing: { getVideoDriftState: () => driftState, holdState: { isHolding: false, primePending: false },
      lastCaptionDisableRef: { current: Date.now() }, syncYouTubePlayerTimeline },
  });
  let playing = 0, samples = 0;
  for (let elapsed = 0; elapsed < 5 * VIDEO_SECONDS * 1000; elapsed += 10) {
    t.mock.timers.tick(10);
    samples++;
    if (player.getPlayerState() === 1) playing++;
  }
  stop();
  assert.ok(player.loads <= 3 + 5 * 2, player.loads + " loads in five rounds of the video");
  assert.ok(playing / samples > 0.85, "a picture for " + Math.round(100 * playing / samples) + " % of the time");
});
