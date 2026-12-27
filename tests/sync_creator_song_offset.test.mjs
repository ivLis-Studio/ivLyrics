import assert from "node:assert/strict";
import test from "node:test";
import { useSyncCreatorOffsetActions } from "#ivlyrics/features/sync/syncCreatorOffsetActions.mjs";
import { createSyncCreatorValidation } from "#ivlyrics/features/sync/timingValidation.mjs";

const { getSyncCreatorSyncDataValidationError } = createSyncCreatorValidation({
	prepareSyncCreatorWorkSnapshot: data => data, getSyncCreatorStyleRangeSpeakerMeta: () => ({}), normalizeSyncCreatorKind: kind => kind,
});
const createEditor = (syncData) => {
	const editor = { syncData, offset: 0, claims: 0 };
	editor.adjust = deltaMs => useSyncCreatorOffsetActions({
		react: { useCallback: callback => callback }, syncData: editor.syncData, canStartOperation: () => true,
		target: {}, refs: {}, timing: {},
		editor: {
			claimSessionForLocalEditing: () => { editor.claims++; },
			setSyncData: update => { editor.syncData = update(editor.syncData); },
			setGlobalOffset: update => { editor.offset = update(editor.offset); },
		},
	}).adjustGlobalOffset(deltaMs);
	return editor;
};
const song = () => ({ version: 5, lines: [
	{ start: 0, end: 1, chars: [0.15, 0.4], lastCharEnd: 2 },
	{ start: 2, end: 3, chars: [3, 3], parallel: { layout: "stack", parts: [
		{ id: "a", role: "lead", ranges: [{ start: 2, end: 2 }], join: [], chars: [3] },
		{ id: "b", role: "background", ranges: [{ start: 3, end: 3 }], join: [], chars: [3.5], lastCharEnd: 5 },
	] } },
] });

test("moving the whole song earlier stops when its first mark reaches 0:00", () => {
	const editor = createEditor(song());
	editor.adjust(-100);
	editor.adjust(-100);
	editor.adjust(-100);
	assert.equal(editor.offset, -150, "the shown offset is how far the song really moved");
	assert.equal(editor.claims, 2, "a press that moves nothing is not an edit");
	assert.deepEqual(editor.syncData.lines[0].chars, [0, 0.25]);
	assert.equal(editor.syncData.lines[0].lastCharEnd, 1.85);
	assert.deepEqual(editor.syncData.lines[1].parallel.parts.map(part => part.chars), [[2.85], [3.35]]);
	assert.equal(getSyncCreatorSyncDataValidationError(editor.syncData), null);
});

test("undoing the shown offset puts every mark back", () => {
	const editor = createEditor(song());
	editor.adjust(-1000);
	editor.adjust(150);
	assert.equal(editor.offset, 0);
	assert.deepEqual(JSON.parse(JSON.stringify(editor.syncData)), song());
});

test("the offset can still be set before anything is timed", () => {
	const editor = createEditor(null);
	editor.adjust(-100);
	assert.equal(editor.offset, -100);
});
