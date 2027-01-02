import assert from 'node:assert/strict';
import test from 'node:test';

import { createSpotifyPlaybackClock } from '../src/core/PlaybackClock.js';
import { createLyricsRenderer } from '../src/lyrics/Pages.js';
import { createLyricsViewClock } from '../src/lyrics/lyricsPlaybackView.mjs';
import { createLyricsScrollActivityHook, createSyncedLyricsScroller } from '../src/lyrics/lyricsScrollActivity.mjs';

function harness({ anchorRatio = 0.5, centers = [-700, -370, -110, 300, 650, 980], heights = [], blurEnabled = true, reducedMotion = false, position = 15000, connect } = {}) {
  const listeners = new Map(), windowListeners = new Map(), playerListeners = new Map();
  const timers = new Map(), changes = [], fades = [], spacers = new Set();
  const state = { position, reducedMotion };
  const motionQuery = new EventTarget();
  let nextId = 0, reads = 0, heightReads = 0;
  const style = () => ({
    setProperty(key, value) { this[key] = String(value); },
    removeProperty(key) { delete this[key]; },
  });
  const classes = new Set();
  const content = (row) => ({
    filter: 'blur(4.5px)',
    animate(keyframes, options) {
      const fade = Object.assign(new EventTarget(), { row, keyframes, options, moved: 'translate' in root.style, browsing: classes.has('scrolling-active'), cancel() { this.cancelled = true; } });
      fades.push(fade); return fade;
    },
  });
  const root = { style: style(), children: [] };
  const container = {
    scrollTop: 0, get clientHeight() { heightReads++; return 600; },
    classList: { add: key => classes.add(key), remove: key => classes.delete(key), contains: key => classes.has(key) },
    closest: selector => blurEnabled && selector === '.blur-enabled' ? {} : null, querySelector: () => root, getBoundingClientRect: () => ({ top: 100 }),
    appendChild(node) { this.spacer = node; spacers.add(node); }, contains: element => root.children.includes(element),
    addEventListener(type, listener, options) { listeners.set(`${type}:${options === true}`, listener); },
    removeEventListener(type, listener, options) { listeners.delete(`${type}:${options === true}`); },
  };
  root.children = centers.map((center, index) => ({
    textContent: `Row ${index}`, style: style(), dataset: { lyricsSeekTime: String(index * 5000) },
    children: [content(index), content(index)],
    classList: { contains: () => true }, getAnimations: () => [],
    getBoundingClientRect() {
      reads++;
      const translate = Number.parseFloat((root.style.translate || '0 0').split(' ')[1]);
      const height = heights[index] ?? 80;
      return { top: 100 + center - height / 2 + translate - container.scrollTop, height, width: 800, left: 20 };
    },
  }));
  const returns = new WeakMap();
  const environment = {
    createSpacer: () => ({ style: style(), setAttribute() {}, remove() { container.spacer = null; spacers.delete(this); } }),
    hostEvents: { matchMedia: () => motionQuery, addEventListener: (key, cb) => windowListeners.set(key, cb), removeEventListener: key => windowListeners.delete(key) },
    getAnchorRatio: () => anchorRatio,
    scheduleTimer: cb => { timers.set(++nextId, cb); return nextId; }, cancelTimer: id => timers.delete(id),
    readFilter: element => element.filter, prefersReducedMotion: () => state.reducedMotion,
    readPosition: () => state.position, now: () => 9000,
  };
  const player = { addEventListener: (key, cb) => playerListeners.set(key, cb), removeEventListener: key => playerListeners.delete(key) };
  const scroller = connect ? connect({ container, environment, player, returns }) : createSyncedLyricsScroller({
    ...environment, container, player, returnPositions: returns, onActiveChange: active => changes.push(active),
  });
  const emit = (type, data = {}, capture = false) => {
    const event = { type, deltaX: 0, deltaY: 0, deltaMode: 0, target: container,
      preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.propagationStopped = true; }, ...data };
    listeners.get(`${type}:${capture}`)?.(event); return event;
  };
  return { container, root, changes, timers, returns, scroller, listeners, windowListeners, playerListeners, emit,
    readCount: () => reads, heightReads: () => heightReads, fades, state, spacers, motionQuery,
    fadedRows: (from = 0) => [...new Set(fades.slice(from).map(fade => fade.row))],
    flush() { emit('scroll'); },
    idle() { const pending = [...timers.values()]; timers.clear(); pending.forEach(cb => cb()); },
  };
}

test('first wheel delta moves every existing row by that delta without a recenter or reflow', () => {
  for (const delta of [-23, 17, 240]) for (const anchorRatio of [0.35, 0.5, 0.65]) {
    const h = harness({ anchorRatio });
    const rows = [...h.root.children];
    const before = rows.map(row => row.getBoundingClientRect());
    assert.equal(h.emit('wheel', { deltaY: delta }).defaultPrevented, true);
    rows.forEach((row, i) => {
      const after = row.getBoundingClientRect();
      assert.equal(after.top, before[i].top - delta);
      for (const field of ['left', 'width', 'height']) assert.equal(after[field], before[i][field]);
      assert.equal(h.root.children[i], row);
    });
    assert.deepEqual(h.changes, [true]);
    h.flush();
    const reads = h.readCount();
    h.emit('wheel', { deltaY: 18 }); h.flush();
    assert.equal(h.readCount(), reads, 'scroll frames do not repeatedly measure all rows');
  }
});

test('the blur of the lines on screen eases out when browsing starts and back in when it ends', () => {
  const h = harness();
  h.emit('wheel', { deltaY: 1 }); h.flush();
  // Only the row at 300 is inside the 600px viewport; both of its children fade.
  assert.deepEqual(h.fades.map(fade => fade.row), [3, 3]);
  for (const fade of h.fades) {
    assert.deepEqual(fade.keyframes, [{ filter: 'blur(4.5px)', offset: 0 }], 'the end follows the stylesheet');
    assert.deepEqual(fade.options, { duration: 320, easing: 'ease-out' });
    assert.equal(fade.browsing, false, 'the blur is read before the stylesheet removes it');
    assert.equal(fade.moved, false, 'the blur is read before the layout changes');
  }
  h.emit('wheel', { deltaY: 200 }); h.flush();
  assert.equal(h.fades.length, 2, 'scrolling on does not start the fade again');

  const interrupted = h.fades[0];
  h.fades[1].dispatchEvent(new Event('finish'));
  h.root.children.forEach(row => row.children.forEach(child => { child.filter = 'none'; }));
  h.root.children[3].children[0].filter = 'blur(2px)';
  h.idle();
  const back = h.fades.slice(2);
  assert.equal(back.length, 12, 'rows off screen fade too, since they travel back in');
  assert.ok(back.every(fade => fade.browsing), 'the blur is read before the page leaves browsing');
  assert.ok(back.every(fade => fade.options.duration === 320 && fade.options.easing === 'ease-out'));
  assert.equal(back[6].keyframes[0].filter, 'blur(2px)', 'an interrupted fade goes on from what it shows');
  assert.equal(interrupted.cancelled, true);
  assert.equal(h.fades[1].cancelled, undefined);
  assert.equal(back[0].keyframes[0].filter, 'blur(0px)');
});

test('no blur fades without the fade blur setting, with reduced motion, or on a reset', () => {
  for (const options of [{ blurEnabled: false }, { reducedMotion: true }]) {
    const h = harness(options);
    h.emit('wheel', { deltaY: 1 }); h.idle();
    assert.equal(h.fades.length, 0);
  }
  const h = harness();
  h.emit('wheel', { deltaY: 1 });
  h.windowListeners.get('resize')();
  assert.equal(h.fades.length, 2);
});

// Rows of 80px, 100px apart in a 600px screen, with the sung row at the middle when
// it starts. Without the gaps, the eighth row on either side still overlaps a screen.
const longSong = (length, sung) => Array.from({ length }, (_, index) => 300 + 100 * (index - sung));
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

test('returning fades the lines on screen and around the sung line, however long the song is', () => {
  for (const length of [60, 1000]) {
    const h = harness({ centers: longSong(length, 20), position: 20 * 5000 });
    h.emit('wheel', { deltaY: 2000 });
    assert.ok(h.heightReads() <= 3, 'the screen is not measured again for every row');
    const started = h.fades.length;
    // The song went on while browsing: row 23 is sung now and far off screen.
    h.state.position = 23 * 5000 + 1200;
    h.idle();
    assert.deepEqual(h.fadedRows(started), [...range(15, 31), ...range(37, 43)]);
    assert.ok(range(0, length - 1).every(index => h.returns.get(h.container).positions.has(h.root.children[index])),
      'every row still hands its position to the row animator');
  }
});

test('selecting a line fades the lines around it, not around the sung line', () => {
  const h = harness({ centers: longSong(200, 20), position: 20 * 5000 });
  h.emit('wheel', { deltaY: 10000 });
  const started = h.fades.length;
  h.emit('click', { target: { closest: () => h.root.children[118] } }, true);
  assert.deepEqual(h.fadedRows(started), range(110, 126));
});

test('before the first line the lyrics return to the first row', () => {
  const h = harness({ centers: longSong(100, 0), position: -1 });
  h.emit('keydown', { key: 'End' });
  const started = h.fades.length;
  h.emit('keydown', { key: 'Escape' });
  assert.deepEqual(h.fadedRows(started), [...range(0, 8), ...range(96, 99)]);
});

test('a return includes partially visible wrapped lyrics on either side of the anchor', () => {
  for (const anchorRatio of [0.2, 0.8]) {
    const heights = Array(60).fill(80);
    // A tall translation can start on screen or leave the previous lyric visible.
    heights[20] = anchorRatio === 0.8 ? 680 : 80;
    heights[21] = 160;
    heights[22] = 850;
    let top = 600 * anchorRatio - heights[20] / 2 - 20 * 100;
    const centers = heights.map(height => {
      const center = top + height / 2;
      top += height + 20;
      return center;
    });
    const h = harness({ centers, heights, anchorRatio, position: 20 * 5000 });
    const visible = h.root.children.flatMap((row, index) => {
      const { top, height } = row.getBoundingClientRect();
      return top < 700 && top + height > 100 ? [index] : [];
    });
    assert.ok(visible.includes(anchorRatio === 0.8 ? 19 : 22));
    h.emit('keydown', { key: 'End' });
    const started = h.fades.length;
    h.idle();
    for (const index of visible) assert.ok(h.fadedRows(started).includes(index), `missing row ${index} at ${anchorRatio}`);
  }
});

test('after the last line, empty and collapsed rows do not start fades or hide the last lyric', () => {
  const heights = Array(200).fill(0);
  heights.fill(80, 0, 12);
  heights[198] = 110;
  const h = harness({ heights, centers: longSong(200, 198), position: 200 * 5000 });
  h.root.children.at(-1).textContent = '  ';
  h.emit('keydown', { key: 'Home' });
  const started = h.fades.length;
  h.idle();
  assert.ok(h.fadedRows(started).includes(198));
  assert.ok(h.fadedRows().every(index => index < 12 || index === 198));
});

test('tall playback rows can cross the screen or come into view when karaoke centers one row early', () => {
  const heights = Array(60).fill(800);
  const centers = heights.map((_, index) => 120 + (index - 20) * 820);
  const h = harness({
    heights, centers, anchorRatio: 0.2, position: 20 * 5000,
    connect: ({ container, environment, player, returns }) => createSyncedLyricsScroller({
      ...environment, container, player, returnPositions: returns, onActiveChange() {},
      isPlaybackLine: index => index >= -2 && index <= 2,
    }),
  });
  for (const [key, crossing, hidden] of [['End', 22, 23], ['Home', 18, 17]]) {
    h.emit('keydown', { key });
    const started = h.fades.length;
    h.idle();
    assert.ok(h.fadedRows(started).includes(crossing));
    // With row 21 centered at 120px, row 22 begins at 540px even when coming from Home.
    assert.ok(h.fadedRows(started).includes(22));
    assert.ok(!h.fadedRows(started).includes(hidden));
  }
});

test('a page that cannot animate the blur still scrolls and returns', () => {
  const failures = [undefined, () => null, () => { throw new Error('NotSupportedError'); }];
  for (const animate of failures) for (const failing of ['begin', 'return']) {
    const h = harness();
    const breakFades = () => h.root.children.forEach(row => row.children.forEach(child => { child.animate = animate; }));
    if (failing === 'begin') breakFades();
    const top = h.root.children[3].getBoundingClientRect().top;
    h.emit('wheel', { deltaY: 20 }); h.emit('wheel', { deltaY: 20 });
    assert.equal(h.root.children[3].getBoundingClientRect().top, top - 40);
    assert.equal(h.spacers.size, 1);
    breakFades();
    h.idle();
    assert.deepEqual(h.changes, [true, false]);
    assert.equal(h.container.classList.contains('scrolling-active'), false);
    assert.equal(h.container.scrollTop, 0);
    assert.equal(h.root.style.translate, undefined);
    assert.equal(h.spacers.size, 0);
    assert.equal(h.returns.get(h.container).pending, true);
    assert.ok(h.fades.slice(0, 2).every(fade => fade.cancelled), 'a fade that cannot be replaced does not stay');
  }
});

test('a reset, unmount, or switch to reduced motion stops the fades that still run', () => {
  const stops = {
    resize: h => h.windowListeners.get('resize')(),
    songchange: h => h.playerListeners.get('songchange')(),
    destroy: h => h.scroller.destroy(),
  };
  const leave = h => h.emit('keydown', { key: 'Escape' });
  for (const stop of Object.values(stops)) for (const returning of [false, true]) {
    const h = harness();
    h.emit('wheel', { deltaY: 1 });
    if (returning) leave(h);
    const finished = h.fades.at(-1);
    finished.dispatchEvent(new Event('finish'));
    stop(h);
    assert.ok(h.fades.length > 1);
    assert.ok(h.fades.every(fade => fade === finished || fade.cancelled));
    assert.equal(finished.cancelled, undefined);
  }
  const h = harness();
  h.emit('wheel', { deltaY: 1 });
  h.state.reducedMotion = true;
  leave(h);
  assert.equal(h.fades.length, 2);
  assert.ok(h.fades.every(fade => fade.cancelled));
});

test('a quick return goes on from the blur of lines that already left the screen', () => {
  const h = harness({ centers: longSong(200, 20), position: 20 * 5000 });
  h.emit('wheel', { deltaY: 1 });
  h.root.children.forEach(row => row.children.forEach(child => { child.filter = 'none'; }));
  h.root.children[20].children[0].filter = 'blur(2px)';
  const entry = h.fades.find(fade => fade.row === 20);
  h.emit('wheel', { deltaY: 10000 });
  const started = h.fades.length;
  h.emit('keydown', { key: 'Escape' });
  const back = h.fades.slice(started).filter(fade => fade.row === 20);
  assert.deepEqual(back.map(fade => fade.keyframes[0].filter), ['blur(2px)', 'blur(0px)']);
  assert.equal(entry.cancelled, true);
});

test('rapid distant selection and reversal retire old fades even outside the new window', () => {
  const h = harness({ centers: longSong(200, 20), position: 20 * 5000 });
  h.emit('wheel', { deltaY: 10000 });
  const entry = h.fades.slice();
  h.emit('click', { target: { closest: () => h.root.children[120] } }, true);
  const back = h.fades.slice(entry.length);
  assert.ok(entry.length && entry.every(fade => fade.cancelled));
  h.playerListeners.get('onseek')();
  assert.equal(h.fades.length, entry.length + back.length);
  h.emit('wheel', { deltaY: -1 });
  assert.ok(back.length && back.every(fade => fade.cancelled));
  entry.forEach(fade => fade.dispatchEvent(new Event('finish')));
  h.windowListeners.get('resize')();
  assert.ok(h.fades.every(fade => fade.cancelled));
});

test('enabling system reduced motion cancels entry and return fades immediately', () => {
  for (const returning of [false, true]) {
    const h = harness();
    h.emit('wheel', { deltaY: 1 });
    if (returning) h.idle();
    h.state.reducedMotion = true;
    h.motionQuery.dispatchEvent(new Event('change'));
    assert.ok(h.fades.length && h.fades.every(fade => fade.cancelled));
    assert.equal(h.container.classList.contains('scrolling-active'), !returning);
  }
});

test('a paused seek uses the same offset and whole milliseconds as playback, including after a track change', () => {
  // The real clock listens to the same player before the scroller does.
  const at = (ms, timestamp, uri = 'song') => ({ item: { uri }, isPaused: true, duration: 3_600_000, positionAsOfTimestamp: ms, timestamp });
  const listeners = new Map();
  const player = {
    data: at(20 * 5000, 1),
    addEventListener: (type, callback) => listeners.set(type, [...listeners.get(type) ?? [], callback]), removeEventListener() {},
  };
  const api = { _state: player.data };
  const clock = createSpotifyPlaybackClock({ Player: player, Platform: { PlayerAPI: api } }, { autoStart: false });
  const view = createLyricsViewClock({
    getSafePlayerProgress: clock.getProgress, getSnapshot: clock.getSnapshot,
    getDelay: () => 300, getPronunciationLead: () => 100, readGlobalOffset: () => 200,
  });
  view.updateOffsets(-800, 200);
  const h = harness({
    centers: longSong(200, 20),
    connect: ({ container, environment, returns }) => createSyncedLyricsScroller({
      ...environment, container, player, returnPositions: returns, onActiveChange() {},
      readPosition: () => view.getFrameAlignedLyricsPlaybackPosition(),
    }),
  });
  assert.equal(view.getFrameAlignedLyricsPlaybackPosition(), 20 * 5000 - 200);
  h.emit('wheel', { deltaY: 10000 });
  const started = h.fades.length;
  api._state = player.data = at(60 * 5000 + 199.8, 2);
  listeners.get('onseek').forEach(callback => callback());
  assert.equal(view.getDiscretePosition(-800), Number(h.root.children[60].dataset.lyricsSeekTime));
  assert.deepEqual(h.fadedRows(started), [...range(52, 68), ...range(117, 123)]);

  api._state = player.data = at(10 * 5000 - 600, 3, 'next-song');
  clock.handleSongChange();
  listeners.get('songchange').forEach(callback => callback());
  view.updateOffsets(0, 200);
  assert.equal(view.getDiscretePosition(0), 10 * 5000);
  h.emit('keydown', { key: 'End' });
  const next = h.fades.length;
  h.idle();
  assert.deepEqual(h.fadedRows(next), [...range(2, 18), ...range(196, 199)]);
});

test('a karaoke return uses the live page clock, render advance and playback window', t => {
  let position = 2000;
  const lyrics = Array.from({ length: 100 }, (_, index) => ({ text: 'song', startTime: index * 100 }));
  const heights = Array(100).fill(800);
  const centers = heights.map((_, index) => 300 + (index - 20) * 820);
  const previous = globalThis.getComputedStyle;
  globalThis.getComputedStyle = element => ({ filter: element.filter, getPropertyValue: () => '0.5' });
  t.after(() => {
    if (previous) globalThis.getComputedStyle = previous;
    else delete globalThis.getComputedStyle;
  });
  const h = harness({
    centers, heights,
    connect({ container, environment, player }) {
      let cursor = 0;
      const states = [];
      const react = {
        memo: component => component, createElement: (type, props, ...children) => ({ type, props, children }),
        Fragment: Symbol('Fragment'), PureComponent: class {}, useEffect() {},
        useState(initial) {
          const state = states[cursor++] ??= { value: typeof initial === 'function' ? initial() : initial };
          return [state.value, value => { state.value = typeof value === 'function' ? value(state.value) : value; }];
        },
        useRef: current => ({ current }), useCallback: callback => callback,
        useMemo: callback => callback(), useLayoutEffect: callback => callback(),
      };
      const { LyricsPageRenderer } = createLyricsRenderer({
        react, window: { ...environment.hostEvents, getComputedStyle },
        document: { createElement: environment.createSpacer, addEventListener() {} },
        localStorage: { getItem: () => null }, spicetify: { Player: { ...player, getProgress: () => position } },
        config: { visual: { delay: 0, 'pseudo-karaoke-render-advance': 250, 'lines-before': 0, 'lines-after': 2 } },
        i18n: { t: key => key }, getUtils: () => ({}),
        services: { getWordSegmenter: () => null, getSpeakerColors: () => null, getLyricsService: () => null, publishCompatibility() {} },
      });
      const { children: [page] } = LyricsPageRenderer({
        marketplaceComponent: null, mode: 1, karaokeMode: 1, karaoke: true, karaokeSource: 'line-timing-pseudo',
        currentLyrics: lyrics,
      });
      page.type(page.props).props.ref(container);
      cursor = 0;
      page.type(page.props);
    },
  });
  h.root.children.forEach((row, index) => { row.dataset.lyricsSeekTime = String(lyrics[index].startTime); });
  h.emit('keydown', { key: 'End' });
  position = 5750;
  const started = h.fades.length;
  h.emit('keydown', { key: 'Escape' });
  // Row 60 at 5750 + 250ms, its neighbors, the second upcoming row and the visible last row.
  assert.deepEqual(h.fadedRows(started), [59, 60, 61, 62, 99]);
});

test('a changed setting stops the fades that still run', () => {
  const slots = [];
  let index = 0, render;
  const react = {
    useState(initial) { const slot = slots[index++] ??= { value: initial }; return [slot.value, value => { slot.value = value; }]; },
    useRef(initial) { return slots[index++] ??= { current: initial }; },
    useCallback: callback => callback,
    useLayoutEffect(callback, deps) {
      const previous = slots[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
        previous?.cleanup();
        slots[index] = { deps, cleanup: callback() };
      }
      index++;
    },
  };
  const h = harness({
    connect({ container, environment, player, returns }) {
      const useScrollActivity = createLyricsScrollActivityHook({
        ...environment, react, getPlayer: () => player, getReturnPositions: () => returns,
      });
      render = (settingsRevision, readPosition = environment.readPosition) => {
        index = 0;
        return useScrollActivity({ container, lyricsId: 'song', preserveLayout: true, settingsRevision, readPosition });
      };
      render(1);
    },
  });
  h.emit('wheel', { deltaY: 1 });
  render(1, () => 15000);
  assert.equal(h.container.classList.contains('scrolling-active'), true, 'changing clocks does not reset browsing');
  h.emit('keydown', { key: 'Escape' });
  render(1);
  assert.ok(h.fades.slice(2).every(fade => !fade.cancelled));
  render(2);
  assert.ok(h.fades.every(fade => fade.cancelled));
});

test('Home/End bound the first and last row at the same configured anchor', () => {
  const h = harness({ anchorRatio: 0.4 });
  h.emit('keydown', { key: 'End' });
  assert.equal(h.root.children.at(-1).getBoundingClientRect().top + 40 - 100, 240);
  h.emit('keydown', { key: 'Home' });
  assert.equal(h.root.children[0].getBoundingClientRect().top + 40 - 100, 240);
  h.emit('wheel', { deltaY: -99999 });
  assert.equal(h.container.scrollTop, 0);
});

test('selecting a lyric captures its displayed position and requested time before auto-follow resumes', () => {
  const h = harness();
  h.emit('wheel', { deltaY: 125 }); h.flush();
  const row = h.root.children[3], top = row.getBoundingClientRect().top;
  h.emit('click', { target: { closest: () => row } }, true);
  const handoff = h.returns.get(h.container);
  assert.equal(handoff.positions.get(row), top);
  assert.equal(handoff.seekTime, 15000);
  assert.equal(handoff.pending, true);
  assert.deepEqual(h.changes, [true, false]);
  assert.equal(h.container.scrollTop, 0);
  assert.equal(h.root.style.translate, undefined);
  assert.equal(h.container.spacer, null);
  // A synchronous seek event following the click must keep that same origin.
  h.playerListeners.get('onseek')();
  assert.equal(h.returns.get(h.container), handoff);
});

test('idle return, Escape, resize, song change, and unmount release native scroll state and listeners', () => {
  for (const stop of ['idle', 'escape', 'resize', 'songchange', 'destroy']) {
    const h = harness();
    h.emit('wheel', { deltaY: 100 }); h.flush();
    if (stop === 'idle') h.idle();
    if (stop === 'escape') h.emit('keydown', { key: 'Escape' });
    if (stop === 'resize') h.windowListeners.get('resize')();
    if (stop === 'songchange') h.playerListeners.get('songchange')();
    if (stop === 'destroy') h.scroller.destroy();
    assert.equal(h.container.scrollTop, 0);
    assert.equal(h.container.spacer, null);
    assert.equal(h.timers.size, 0);
    if (stop === 'destroy') {
      assert.equal(h.listeners.size, 0);
      assert.equal(h.windowListeners.size, 0);
      assert.equal(h.playerListeners.size, 0);
      assert.equal(h.returns.has(h.container), false);
    }
  }
});

test('song changes and unmount discard pending return coordinates after a lyric click', () => {
  for (const stop of ['songchange', 'destroy']) {
    const h = harness();
    h.emit('wheel', { deltaY: 100 });
    h.emit('click', { target: { closest: () => h.root.children[3] } }, true);
    assert.equal(h.returns.has(h.container), true);
    if (stop === 'songchange') h.playerListeners.get('songchange')();
    else h.scroller.destroy();
    assert.equal(h.returns.has(h.container), false);
  }
});

test('pinch, horizontal gestures and interactive keys do not start lyric browsing', () => {
  const h = harness();
  h.emit('wheel', { deltaY: 100, ctrlKey: true });
  h.emit('wheel', { deltaY: 10, deltaX: 100 });
  h.emit('keydown', { key: ' ', target: { closest: () => ({}) } });
  assert.deepEqual(h.changes, []);
});

test('focused lyrics allow navigation keys while activation and modified shortcuts keep their own actions', () => {
  const h = harness();
  const row = h.root.children[3];
  const target = { closest: () => row };
  const before = row.getBoundingClientRect().top;
  assert.equal(h.emit('keydown', { key: 'ArrowDown', target }).defaultPrevented, true);
  assert.equal(row.getBoundingClientRect().top, before - 80);
  const scrolled = h.container.scrollTop;
  for (const key of ['Enter', ' ', 'Spacebar']) {
    assert.equal(h.emit('keydown', { key, target }).defaultPrevented, undefined);
  }
  for (const modifier of ['metaKey', 'ctrlKey', 'altKey']) {
    assert.equal(h.emit('keydown', { key: 'Home', [modifier]: true, target }).defaultPrevented, undefined);
  }
  const input = {};
  h.emit('keydown', { key: 'ArrowDown', target: { closest: selector => selector === '[data-lyrics-seek-time]' ? row : input } });
  assert.equal(h.container.scrollTop, scrolled, 'nested controls and browser shortcuts must not move lyrics');
  const escape = h.emit('keydown', { key: 'Escape', target });
  assert.equal(escape.defaultPrevented, true);
  assert.equal(escape.propagationStopped, true, 'returning to playback must not also exit fullscreen');
  assert.deepEqual(h.changes, [true, false]);
  assert.equal(h.emit('keydown', { key: 'Escape', target }).propagationStopped, undefined,
    'a separate Escape after returning may reach the fullscreen handler');
});

test('touch movement retains the same surface and returns only after release', () => {
  const h = harness();
  h.emit('touchstart', { touches: [{ clientY: 300 }] });
  const before = h.root.children[3].getBoundingClientRect().top;
  h.emit('touchmove', { touches: [{ clientY: 240 }] }); h.flush();
  assert.equal(h.root.children[3].getBoundingClientRect().top, before - 60);
  assert.equal(h.timers.size, 0);
  h.emit('touchend');
  assert.equal(h.timers.size, 1);
  h.idle();
  assert.deepEqual(h.changes, [true, false]);
});
