import { createCompactLyricsDisplay } from "#ivlyrics/lyrics/compactLyricsDisplay.mjs";
import { createLyricLineActions } from "#ivlyrics/lyrics/createLyricLineActions.mjs";
import { createLyricsLineBlock } from "#ivlyrics/lyrics/lyricsLineComponents.mjs";
import { normalizeDisplayedCulturalAnnotations, partitionLyricAnnotations, renderAnnotatedLyricHTML } from "#ivlyrics/lyrics/lyricCulturalAnnotations.mjs";
import { createLyricSubLineRenderer } from "#ivlyrics/lyrics/createLyricSubLineRenderer.mjs";
import { rubyTextToHTML } from "#ivlyrics/lyrics/lyricTextMarkup.mjs";
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const repo = new URL('../', import.meta.url);
const current = readFileSync(new URL('src/lyrics/Pages.js', repo), 'utf8');
const baseline = execFileSync('git', ['show', '3353a5d:Pages.js'], { cwd: repo, encoding: 'utf8' });
// The seek tooltip text changed on purpose (localized "m:ss" label); it is
// covered by its own test below. Older renderers also passed unused character
// tracking props to the mocked content builder.
const plain = value => JSON.parse(JSON.stringify(value, (key, entry) => {
  if (entry?.type === 'div' && entry.children[0]?.type === 'fragment') {
    const [main, , ...supplements] = entry.children;
    return { ...entry, children: [...main.children, ...supplements] };
  }
  if (['data-lyrics-seek-time', 'title', 'globalCharOffset', 'activeGlobalCharIndex'].includes(key)) return undefined;
  return typeof entry === 'function' ? { callback: entry.copyArguments || 'handler' } : entry;
}));

function renderer(source, readSeekTitleLocale) {
  const slots = [];
  let cursor = 0;
  const memo = (make, dependencies) => {
    const index = cursor++;
    const previous = slots[index];
    if (previous && previous.dependencies.length === dependencies.length &&
      dependencies.every((value, offset) => Object.is(value, previous.dependencies[offset]))) return previous.value;
    const value = make();
    slots[index] = { value, dependencies };
    return value;
  };
  const counts = { copy: 0, html: 0, elements: 0 };
  const context = vm.createContext({
    CONFIG: { visual: { 'inactive-color': '#999' } },
    react: { Fragment: 'fragment', memo: fn => fn, createElement: (type, props, ...children) => {
      counts.elements++;
      return { type, props, children };
    } },
    useMemo: memo, useCallback: (fn, deps) => memo(() => fn, deps),
    normalizeDisplayedCulturalAnnotations, partitionLyricAnnotations,
    getRubySourceText: text => text,
    getCulturalMarkerRawOffset: text => text.length,
    getCulturalMarkerHTML: marker => `<sup class="lyrics-cultural-marker">[${marker}]</sup>`,
    hasKaraokeVocalRows: line => !!line.vocals?.background?.length,
    getInterludeInfo: () => ({ isInterlude: false }),
    InterludeIndicator: 'InterludeIndicator',
    renderLyricMainContent: ({ renderLine, ...props }) => {
      const main = { type: 'main', props };
      return renderLine ? renderLine(main, false) : main;
    },
    createCopyHandler: (...args) => Object.assign(() => {}, { copyArguments: args }),
    Utils: {
      formatLyricLineToCopy: (...args) => { counts.copy++; return JSON.stringify(args); },
      rubyTextToHTML: text => { counts.html++; return rubyTextToHTML(text); },
    },
  });
  const part = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
  if (source === current) {
    const renderMainHtml = (...args) => { counts.html++; return renderAnnotatedLyricHTML(...args); };
    const renderLyricSubLine = createLyricSubLineRenderer({
      react: context.react,
      getInactiveColor: () => context.CONFIG.visual['inactive-color'],
      renderHtml: renderMainHtml,
    });
    const actions = createLyricLineActions({
      translateSeekTitle: (key, params) => context.I18n?.t?.(key, params),
    });
    context.render = createLyricsLineBlock({
      react: { ...context.react, useMemo: context.useMemo, useCallback: context.useCallback },
      renderLyricSubLine, renderMainHtml, renderLyricMainContent: context.renderLyricMainContent,
      getInterludeInfo: context.getInterludeInfo, InterludeIndicator: context.InterludeIndicator,
      hasKaraokeVocalRows: context.hasKaraokeVocalRows,
      formatLyricLineToCopy: context.Utils.formatLyricLineToCopy,
      actions: { ...actions, createCopyHandler: context.createCopyHandler },
      readSeekTitleLocale,
    });
  } else {
    vm.runInContext(part('const renderAnnotatedLyricHTML', 'const renderLyricMainContent') +
      part('const LyricsLineBlock =', 'const renderLyricsItems') + ';globalThis.render=LyricsLineBlock;', context);
  }
  return { context, counts, render(props) { cursor = 0; return context.render(props); } };
}

test('row movement reuses text and supplements while preserving baseline DOM, copy and accessibility props', () => {
  for (const isKara of [false, true]) for (const singleLineScroll of [false, true]) {
    const old = renderer(baseline), next = renderer(current);
    const line = { text: '日本語', interludeInfo: { isInterlude: false } };
    const props = { line, mainText: line.text, subText: 'nihongo', subText2: '일본어',
      isKara, singleLineScroll, seekTime: 1500, culturalNote: [{ marker: 1, expression: '日本語', note: 'Japanese' }] };
    let last;
    for (let frame = 0; frame < 60; frame++) {
      const input = { ...props, className: `line row-${frame}`, style: { '--position-index': 30 - frame } };
      const result = next.render(input);
      assert.deepEqual(plain(result), plain(old.render(input)));
      if (last) result.children.forEach((child, index) => assert.equal(child, last.children[index]));
      last = result;
    }
    assert.equal(next.counts.copy, 1);
    assert.equal(old.counts.copy, 60);
    assert.equal(next.counts.html * 60, old.counts.html);
    assert.equal(last.props.role, 'button');
    assert.equal(last.props['data-lyrics-seek-time'], props.seekTime);
  }
});

test('a break that moves the rows after it does not render their text again', () => {
  const lines = ['First', '♪', 'Second'].map((text, lineNumber) =>
    ({ lineNumber, text, syllables: [{ text }], interludeInfo: { isInterlude: text === '♪', durationMs: 6000 } }));
  const readDisplay = createCompactLyricsDisplay(lines, new WeakMap());
  const { render } = renderer(current);
  const show = (activeLine) => {
    const row = readDisplay(activeLine).rows.at(-1);
    return [row, render({ line: row, mainText: row.text, isKara: true, seekTime: 9000 })];
  };
  const [during, before] = show(1);
  const [after, next] = show(2);
  assert.deepEqual([during.displayLineNumber, after.displayLineNumber], [2, 1]);
  before.children.forEach((child, index) => assert.equal(next.children[index], child));
});

test('text, copy, annotations, settings, interludes and vocal rows invalidate only when needed', () => {
  const old = renderer(baseline), next = renderer(current);
  let props = { mainText: 'Original', subText: 'Reading', subText2: 'Translation', seekTime: 500, isKara: false };
  const changes = [
    { subText: 'New reading', subCopyText: 'Copied reading' },
    { mainText: '<ruby>漢<rt>かん</rt></ruby>', originalText: 'Original copy' },
    { singleLineScroll: true },
    { culturalNote: [{ marker: 2, expression: 'Translation', note: 'Meaning' }] },
    { settingsRevision: 1 },
    { hiddenFromAccessibility: true },
    { isKara: true, position: 1800, isActive: true },
    { line: { text: 'Voices', vocals: { background: [{}] }, interludeInfo: { isInterlude: false } } },
    { line: { interludeInfo: { isInterlude: true, durationMs: 5000 } }, isCurrentLine: true },
    { isCurrentLine: false },
    { line: null, culturalNote: null, mainText: 'New song', isKara: false },
  ];
  for (const change of changes) {
    props = { ...props, ...change };
    if (change.settingsRevision) for (const renderer of [old, next]) renderer.context.CONFIG.visual['inactive-color'] = '#123456';
    assert.deepEqual(plain(next.render(props)), plain(old.render(props)));
  }
});

test('a settings revision refreshes vocal row detection after an in-place metadata edit', () => {
  const old = renderer(baseline), next = renderer(current);
  const line = { text: 'Voices', vocals: { background: [] }, interludeInfo: { isInterlude: false } };
  const props = { line, mainText: line.text, subText: 'Reading', subText2: 'Translation', isKara: true };
  assert.deepEqual(plain(next.render(props)), plain(old.render(props)));
  line.vocals.background.push({ text: 'Background voice' });
  assert.deepEqual(plain(next.render({ ...props, settingsRevision: 1 })),
    plain(old.render({ ...props, settingsRevision: 1 })));
  line.vocals.background.length = 0;
  assert.deepEqual(plain(next.render({ ...props, settingsRevision: 2 })),
    plain(old.render({ ...props, settingsRevision: 2 })));
});

test('seekable rows show a localized seek label with minutes and seconds', () => {
  const next = renderer(current);
  const line = { text: 'Line', interludeInfo: { isInterlude: false } };
  const props = { line, mainText: line.text, isKara: false };
  next.context.I18n = { t: (key, params) => (key === 'misc.seekToTime' ? `이동 ${params.time}` : '') };
  assert.equal(next.render({ ...props, seekTime: 83400 }).props.title, '이동 1:23');
  assert.equal(next.render({ ...props, seekTime: 4000 }).props.title, '이동 0:04');
  delete next.context.I18n;
  assert.equal(next.render({ ...props, seekTime: 600000 }).props.title, '10:00');
  assert.equal(next.render({ ...props, seekTime: null }).props.title, undefined);
});

test('playback reuses seek titles and picks up a language change on the next render', () => {
  let language = 'en';
  let translations = 0;
  const next = renderer(current, () => language);
  next.context.I18n = { t: (key, { time }) => {
    translations++;
    return `${language} ${time}`;
  } };
  for (let frame = 0; frame < 60; frame++) {
    assert.equal(next.render({ seekTime: 5000, position: frame }).props.title, 'en 0:05');
  }
  assert.equal(translations, 1);
  language = 'ko';
  assert.equal(next.render({ seekTime: 5000, position: 60 }).props.title, 'ko 0:05');
  assert.equal(translations, 2);
  assert.equal(next.render({ seekTime: 5000, hiddenFromAccessibility: true }).props.title, undefined);
  assert.equal(translations, 2);
});
