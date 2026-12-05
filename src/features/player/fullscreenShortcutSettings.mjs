import { parseKeyboardShortcut } from "../../core/keyboardShortcut.mjs";

export const FULLSCREEN_SHORTCUT = "fullscreen-key";
export const TV_SHORTCUT = "toggle-tv-mode-key";
export const TRACK_SYNC_DECREASE_SHORTCUT = "track-sync-decrease-key";
export const TRACK_SYNC_INCREASE_SHORTCUT = "track-sync-increase-key";

export const PLAYER_SHORTCUT_DEFAULTS = Object.freeze({
    [FULLSCREEN_SHORTCUT]: "f12",
    [TV_SHORTCUT]: "t",
    [TRACK_SYNC_DECREASE_SHORTCUT]: "shift+,",
    [TRACK_SYNC_INCREASE_SHORTCUT]: "shift+.",
});

export function resolvePlayerShortcut(name, value) {
    return typeof value === "string" ? value.trim().toLowerCase() : PLAYER_SHORTCUT_DEFAULTS[name];
}

const RESERVED_TRACK_SYNC_CHORDS = new Set([
    "s", "l", "shift+l", "1", "2", "3", "4", "5", "esc", "enter", "tab", "space", "shift+space",
    "[", "]", "shift+[", "shift+]",
    "alt+s", "alt+r", "alt+shift+b",
    "ctrl+s", "ctrl+r", "ctrl+k", "ctrl+shift+f",
    "meta+s", "meta+r", "meta+k", "shift+meta+f",
]);

export function getAvailableTrackSyncChord(name, value, shortcuts, primaryModifier) {
    const [chord, nextChord] = parseKeyboardShortcut(value, primaryModifier);
    if (!chord || nextChord || RESERVED_TRACK_SYNC_CHORDS.has(chord)
        || /(?:^|\+)(?:left|right|up|down|media[a-z]+|audiovolume[a-z]+)$/.test(chord)) return null;
    const otherTrackShortcut = name === TRACK_SYNC_DECREASE_SHORTCUT
        ? TRACK_SYNC_INCREASE_SHORTCUT : TRACK_SYNC_DECREASE_SHORTCUT;
    const collides = [FULLSCREEN_SHORTCUT, TV_SHORTCUT, otherTrackShortcut].some(other =>
        parseKeyboardShortcut(shortcuts[other], primaryModifier).includes(chord));
    return collides ? null : chord;
}

export function createFullscreenShortcutPreferences({ getStorage, readSetting, configure }) {
    const names = Object.keys(PLAYER_SHORTCUT_DEFAULTS);
    const shortcuts = Object.fromEntries(names.map(name => [name, ""]));
    let observed = {};

    function sync(storage = getStorage()) {
        const recovery = storage?.ready;
        if (storage !== observed.storage || recovery !== observed.recovery) {
            // A failed read can preserve a binding from the same source only.
            for (const name of names) shortcuts[name] = "";
            const source = { storage, recovery, pending: typeof recovery?.then === "function" };
            observed = source;
            if (source.pending) {
                const settle = () => {
                    if (observed !== source || getStorage() !== storage || storage.ready !== recovery) return;
                    source.pending = false;
                    sync(storage);
                };
                recovery.then(settle, settle);
            }
        }

        if (storage) {
            for (const name of names) {
                try {
                    const value = readSetting(name);
                    // A missing value may become an explicit binding or an
                    // empty string when settings recovery finishes.
                    shortcuts[name] = observed.pending && value == null ? "" : resolvePlayerShortcut(name, value);
                } catch {
                    // Keep the last successful read, including a cleared binding.
                }
            }
        }
        configure(shortcuts);
    }

    return {
        sync,
        refreshIfChanged() {
            const storage = getStorage();
            if (storage !== observed.storage || storage?.ready !== observed.recovery) sync(storage);
        },
    };
}
