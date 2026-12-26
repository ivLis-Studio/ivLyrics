import { createSyncCreatorLastCharEnd, getSyncCreatorHeldVocal } from "#ivlyrics/features/sync/syncCreatorLastCharEnd.mjs";
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLockedEditor } from './sync_creator_lock_harness.mjs';

// Exercise both the shipping document listener and its real state updater.
function createEditor(t, mode) {
    const h = createLockedEditor();
    t.after(() => h.dispose());
    let claims = 0;
    Object.assign(h.context, { mode, claimSessionForLocalEditing() { claims++; } });
    h.context.lastCharEndShortcutRef.current = () => {
        const editor = createSyncCreatorLastCharEnd({
            currentExistingLineData: h.context.currentExistingLineData,
            currentLineStart: h.context.currentLineStart,
            activeParallelPart: h.context.activeParallelPart,
            getSyncCreatorRejoinedLineChars: h.api.getSyncCreatorRejoinedLineChars,
            canStartOperation: () => h.context.isRecordingInputOpen(),
            claimSessionForLocalEditing: h.context.claimSessionForLocalEditing,
            setSyncData: h.context.setSyncData, toast: h.context.Toast, i18n: h.context.I18n,
        });
        editor.setCurrentLastCharEnd(h.context.Spicetify.Player.getProgress() / 1000);
    };
    h.refreshKeyboard();
    return { h, claims: () => claims };
}

const controls = [
    ['input', { tagName: 'INPUT' }],
    ['textarea', { tagName: 'TEXTAREA' }],
    ['select', { tagName: 'SELECT' }],
    ['editable text', { isContentEditable: true }],
    ['menu item', { closest: () => ({}) }],
];

for (const mode of ['idle', 'record']) {
    for (const [name, target] of controls) {
        test(`End now leaves ${name} input and sync data untouched in ${mode} mode`, t => {
            const { h, claims } = createEditor(t, mode);
            let consumed = 0;
            const consume = () => { consumed++; };
            h.press('`', 16, { target, preventDefault: consume, stopPropagation: consume, stopImmediatePropagation: consume });
            assert.equal(consumed, 0);
            assert.equal(h.line().lastCharEnd, undefined);
            assert.equal(claims(), 0);
        });
    }

    test(`End now still stores playback time from the stage in ${mode} mode`, t => {
        const { h, claims } = createEditor(t, mode);
        let prevented = 0;
        h.press('`', 16, { preventDefault() { prevented++; } });
        assert.equal(prevented, 1);
        assert.equal(h.line().lastCharEnd, 16);
        assert.equal(claims(), 1);
    });
}

test('End now ignores IME composition', t => {
    const { h, claims } = createEditor(t, 'idle');
    let prevented = 0;
    h.press('`', 16, { isComposing: true, preventDefault() { prevented++; } });
    assert.equal(prevented, 0);
    assert.equal(h.line().lastCharEnd, undefined);
    assert.equal(claims(), 0);
});

test('an already rendered end-time control cannot edit timing during close', t => {
    const { h, claims } = createEditor(t, 'idle');
    h.context.isRecordingInputOpen = () => false;
    h.context.Spicetify.Player.getProgress = () => 16000;
    h.context.lastCharEndShortcutRef.current();
    assert.equal(h.line().lastCharEnd, undefined);
    assert.equal(claims(), 0);
});

test('a custom End now binding respects input focus and still works on the stage', t => {
    const { h } = createEditor(t, 'idle');
    h.context.localStorage.getItem = key => key === 'ivLyrics:visual:sync-creator-last-char-end-key' ? 'q' : null;
    h.press('q', 16, { target: { tagName: 'INPUT' } });
    assert.equal(h.line().lastCharEnd, undefined);
    h.press('q', 17);
    assert.equal(h.line().lastCharEnd, 17);
});
test('until the next input "End now" means the vocal that was just finished', () => {
    const finished = { lineStart: 0, part: null, nextLineIndex: 1, nextPartId: '' };
    const next = { currentLineIndex: 1, activeParallelTargetId: 'full', hasInput: false };
    assert.equal(getSyncCreatorHeldVocal(finished, next), finished);
    assert.equal(getSyncCreatorHeldVocal(finished, { ...next, hasInput: true }), null, 'the next line is being recorded');
    assert.equal(getSyncCreatorHeldVocal(finished, { ...next, currentLineIndex: 2 }), null, 'another line was chosen');
    assert.equal(getSyncCreatorHeldVocal(null, next), null);
    const vocal = { lineStart: 0, part: { id: 'a' }, nextLineIndex: 0, nextPartId: 'b' };
    assert.equal(getSyncCreatorHeldVocal(vocal, { currentLineIndex: 0, activeParallelTargetId: 'b', hasInput: false }), vocal);
    assert.equal(getSyncCreatorHeldVocal(vocal, { currentLineIndex: 0, activeParallelTargetId: 'a', hasInput: false }), null);
});

test('End now reports whether it stored an end', () => {
    let syncData = { lines: [{ start: 0, end: 1, chars: [1, 2] }] };
    const errors = [];
    const { setCurrentLastCharEnd } = createSyncCreatorLastCharEnd({
        currentExistingLineData: syncData.lines[0], currentLineStart: 0, activeParallelPart: null,
        getSyncCreatorRejoinedLineChars: line => line.chars, canStartOperation: () => true, claimSessionForLocalEditing() {},
        setSyncData: update => { syncData = update(syncData); }, toast: { error: key => errors.push(key) }, i18n: { t: key => key },
    });
    assert.equal(setCurrentLastCharEnd(1.5), false);
    assert.deepEqual(errors, ['syncCreator.lastCharEnd.invalid']);
    assert.equal(setCurrentLastCharEnd(3.5), true);
    assert.equal(syncData.lines[0].lastCharEnd, 3.5);
});
