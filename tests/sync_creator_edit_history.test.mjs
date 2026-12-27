import assert from 'node:assert/strict';
import test from 'node:test';
import { createSyncCreatorEditHistory } from '#ivlyrics/features/sync/syncCreatorEditHistory.mjs';

// An editor that renders its state the way React does: at once, or after all
// changes of an action were made.
function editor({ batched = true } = {}) {
  let clock = 0;
  const history = createSyncCreatorEditHistory({ now: () => clock });
  const shown = { key: 'A', work: ['empty', 'no layout'], line: 0 };
  const render = () => history.track(shown.key, [...shown.work], [shown.line]);
  const show = ({ work, view }) => {
    work.forEach((value, index) => { shown.work[index] = value; if (!batched) render(); });
    shown.line = view[0];
    if (!batched) render();
  };
  render();
  return {
    history, shown, render,
    edit(sync, line = shown.line, after = 1000) { clock += after; shown.work[0] = sync; shown.line = line; render(); },
    select(line) { shown.line = line; render(); },
    step(direction) { const moved = history.step(direction, show); if (batched) render(); return moved; },
    open(from, to, sync, line = 0) {
      history.openCheckpoint(from, to, () => show({ work: [sync, 'layout of ' + to], view: [line] }));
      if (batched) render();
    },
    can: direction => history.canStep(direction, shown.key, shown.work),
    get state() { return [shown.work[0], shown.line]; },
  };
}

test('undo takes back one recorded line at a time and returns to it, redo brings them back', () => {
  const h = editor();
  h.edit('line 1', 1); h.edit('lines 1-2', 2); h.edit('lines 1-3', 3);
  h.select(7);
  const states = [];
  while (h.step(-1)) states.push(h.state);
  assert.deepEqual(states, [['lines 1-2', 2], ['line 1', 1], ['empty', 0]]);
  assert.deepEqual([h.can(-1), h.can(1)], [false, true]);
  states.length = 0;
  while (h.step(1)) states.push(h.state);
  assert.deepEqual(states, [['line 1', 1], ['lines 1-2', 2], ['lines 1-3', 7]]);
  assert.deepEqual([h.can(-1), h.can(1)], [true, false]);
});

test('an edit after undo replaces what could be redone', () => {
  const h = editor();
  h.edit('line 1'); h.edit('lines 1-2');
  h.step(-1);
  h.edit('another line 2', 0, 1);
  assert.equal(h.can(1), false);
  h.step(-1);
  assert.equal(h.state[0], 'line 1', 'an edit right after undo is a step of its own');
});

test('held keys are one step, and selecting lines is none', () => {
  const h = editor();
  h.edit('line 1');
  for (let shift = 1; shift <= 20; shift++) h.edit('line 1 +' + shift, 0, shift === 1 ? 1000 : 30);
  h.select(3); h.select(4);
  assert.equal(h.step(-1), true);
  assert.equal(h.state[0], 'line 1');
  h.step(-1);
  assert.equal(h.step(-1), false);
  assert.equal(h.state[0], 'empty');
});

for (const batched of [true, false]) {
  test('checkpoints opened before the first edit keep what can be redone, batched: ' + batched, () => {
    const h = editor({ batched });
    h.edit('line 1'); h.edit('lines 1-2');
    h.step(-1); h.step(-1);
    assert.equal(h.step(-1), false, 'the draft store continues');
    h.open('current', 'manual', 'saved yesterday', 5);
    assert.deepEqual([h.step(-1), h.step(1), h.can(-1), h.can(1)], [false, false, false, false]);
    h.open('manual', 'source', 'published');
    h.open('source', 'manual', 'saved yesterday', 5);
    h.open('manual', 'current', 'empty');
    assert.equal(h.can(1), true);
    h.step(1); h.step(1);
    assert.equal(h.state[0], 'lines 1-2');
  });

  test('an edit of an opened checkpoint can be taken back to it, batched: ' + batched, () => {
    const h = editor({ batched });
    h.edit('line 1');
    h.open('current', 'manual', 'saved yesterday', 5);
    h.edit('saved yesterday and line 6', 6);
    assert.equal(h.step(-1), true);
    assert.deepEqual(h.state, ['saved yesterday', 5]);
    assert.equal(h.step(-1), false, 'earlier checkpoints follow');
    assert.equal(h.can(1), true);
  });
}

test('other lyrics start without steps', () => {
  const h = editor();
  h.edit('line 1');
  h.shown.key = 'B'; h.shown.work = ['other lyrics', 'no layout'];
  assert.equal(h.can(-1), false);
  h.render();
  assert.equal(h.step(-1), false);
  h.history.clear();
  h.shown.key = 'A'; h.render();
  assert.equal(h.step(-1), false);
});

test('a hundred states are kept', () => {
  const h = editor();
  for (let line = 1; line <= 300; line++) h.edit(line);
  let steps = 0;
  while (h.step(-1)) steps++;
  assert.deepEqual([steps, h.state[0]], [99, 201]);
});
