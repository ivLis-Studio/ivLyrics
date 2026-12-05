import { clampSyncOffset } from "./globalSyncOffset.mjs";

export const TRACK_SYNC_KEY_STEP_MS = 100;

export function createTrackSyncOffsetEdits({ readOffset, writeOffset, publishOffset, reportError }) {
    const edits = new Map();
    const pendingWrites = new Map();
    const reads = new Map();
    let writing = false;

    async function withStoredOffset(uri, apply) {
        let read = reads.get(uri);
        if (!read) {
            read = { promise: Promise.resolve().then(() => readOffset(uri)), users: 0 };
            reads.set(uri, read);
        }
        read.users++;
        try {
            const stored = await read.promise;
            // Apply within the shared read so simultaneous steps see earlier queued edits.
            return apply(edits.get(uri)?.offset ?? read.settledOffset ?? stored);
        } finally {
            if (--read.users === 0) reads.delete(uri);
        }
    }

    async function getOffset(uri) {
        const edit = edits.get(uri);
        return edit ? edit.offset : withStoredOffset(uri, offset => offset);
    }

    function settleEdit(uri, edit, offset) {
        if (edits.get(uri) !== edit) return;
        edits.delete(uri);
        const read = reads.get(uri);
        if (read) read.settledOffset = offset;
        publishOffset(uri, offset);
    }

    async function restoreStoredOffset(uri, edit) {
        let offset = 0;
        try {
            offset = await readOffset(uri);
        } catch (error) {
            reportError("[ivLyrics] Failed to reload the stored track offset:", error);
        }
        settleEdit(uri, edit, offset);
    }

    async function writePendingOffsets() {
        writing = true;
        try {
            while (pendingWrites.size) {
                const [uri, edit] = pendingWrites.entries().next().value;
                pendingWrites.delete(uri);
                let saved = false;
                try {
                    saved = await writeOffset(uri, edit.offset);
                } catch (error) {
                    reportError("[ivLyrics] Failed to persist track sync offset:", error);
                }
                if (edits.get(uri) !== edit) continue;
                if (saved) settleEdit(uri, edit, edit.offset);
                else void restoreStoredOffset(uri, edit);
            }
        } finally {
            writing = false;
        }
    }

    function queueOffset(uri, value) {
        if (!uri) return;
        const edit = { offset: clampSyncOffset(value) };
        edits.set(uri, edit);
        pendingWrites.set(uri, edit);
        publishOffset(uri, edit.offset);
        if (!writing) void writePendingOffsets();
    }

    async function stepOffset(uri, step, isCurrent) {
        const apply = offset => {
            if (isCurrent()) queueOffset(uri, clampSyncOffset(offset) + step);
        };
        const edit = edits.get(uri);
        if (edit) apply(edit.offset);
        else await withStoredOffset(uri, apply);
    }

    return { getOffset, queueOffset, stepOffset };
}
