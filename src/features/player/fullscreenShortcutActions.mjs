import { isKeyboardShortcutComposition, isKeyForInput } from "../../core/keyboardShortcut.mjs";
import { TRACK_SYNC_KEY_STEP_MS } from "../../core/trackSyncOffsetEdits.mjs";
import { TRACK_SYNC_DECREASE_SHORTCUT } from "./fullscreenShortcutSettings.mjs";

const OVERLAY_ID = "lyrics-fullscreen-container";
const LYRICS_CONTAINER = ".lyrics-lyricsContainer-LyricsContainer";
const FULLSCREEN_CONTAINER = LYRICS_CONTAINER + ".fullscreen-active";
const TV_MODE_SETTING = "fullscreen-tv-mode";
const PRESENTATIONS = Object.freeze({
    "1": "standard",
    "2": "compact-vinyl",
    "3": "vinyl",
    "4": "video",
    "5": "motion",
});
const DIALOGS = [
    "dialog[open]",
    '[aria-modal="true"]:not([aria-hidden="true"]):not(.fullscreen-vinyl-overlay)',
    "#ivLyrics-settings-overlay",
    "#ivLyrics-sync-creator-overlay",
    '.ivlyrics-fluent-overlay:not([aria-hidden="true"])',
    '.lyrics-sync-adjust-floating [role="dialog"]',
    ".community-video-overlay",
    ".ivlyrics-cache-edit-overlay",
    ".notice-modal-overlay",
    ".ivlyrics-marketplace-confirm-overlay",
    ".confirm-dialog-overlay",
    ".ivLyrics-update-banner",
    ".ivlyrics-study-panel",
].join(", ");

function isEditedWithKey(element, event) {
    const tag = element?.tagName?.toLowerCase();
    const role = element?.getAttribute?.("role");
    return isKeyForInput(element, event) || tag === "textarea" || tag === "select"
        || element?.isContentEditable || role === "textbox" || role === "combobox"
        || !!element?.closest?.('[role="textbox"], [role="combobox"], .monaco-editor, .CodeMirror, .cm-editor');
}

function getPresentation(event) {
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(event.code)?.[1];
    if (digit) return PRESENTATIONS[digit];
    return /^[1-5]$/.test(event.key) ? PRESENTATIONS[event.key] : null;
}

export function createFullscreenShortcutActions({
    document, getPage, isOnLyricsPage, getSettingsOpen, readSetting, writeSetting,
    getVisualSettings, getPlayerItem, getTrackOffsets, publishChange, onOrphanedFullscreen, debug,
}) {
    const getFullscreenOverlay = () => document.getElementById(OVERLAY_ID);
    const isFullscreen = () => {
        const active = getPage()?.state?.isFullscreen;
        if (typeof active === "boolean") return active;
        return Boolean(getFullscreenOverlay() || document.querySelector(FULLSCREEN_CONTAINER));
    };
    const isTvMode = () => {
        const value = readSetting(TV_MODE_SETTING);
        return value === true || value === "true";
    };
    const ignoreShortcut = (event) => event.defaultPrevented || event.repeat || isKeyboardShortcutComposition(event)
        || isEditedWithKey(event.composedPath?.()[0] ?? event.target, event) || isEditedWithKey(document.activeElement, event);
    const isVisibleDialog = (element) => {
        if (!element) return false;
        if (typeof element.checkVisibility === "function") return element.checkVisibility({ checkVisibilityCSS: true });
        return typeof element.getClientRects === "function" ? element.getClientRects().length > 0 : true;
    };
    const hasOpenDialog = () => Array.from(document.querySelectorAll(DIALOGS)).some(isVisibleDialog);

    function setTvMode(value) {
        writeSetting(TV_MODE_SETTING, String(value));
        const visual = getVisualSettings();
        if (visual) visual[TV_MODE_SETTING] = value;
        publishChange({ name: TV_MODE_SETTING, value });
        getPage()?.forceUpdate?.();
        const container = getFullscreenOverlay()?.querySelector(LYRICS_CONTAINER)
            || document.querySelector(FULLSCREEN_CONTAINER);
        container?.classList.toggle("tv-mode-active", value);
    }

    function readPageShortcut(event) {
        if (event.metaKey || event.ctrlKey || event.altKey) return null;
        const key = String(event.key || "").toLowerCase();
        if (event.code === "KeyL" || key === "l") return "lyrics-visibility";
        if (event.shiftKey) return null;
        const settingsKey = event.code === "KeyS" || key === "s";
        return settingsKey ? "settings" : getPresentation(event);
    }

    function handlePageShortcut(shortcut, fullscreen) {
        if (shortcut === "settings") {
            if (!isOnLyricsPage() && !fullscreen) return false;
            const open = getSettingsOpen();
            if (typeof open !== "function") return false;
            open();
            return true;
        }
        if (!shortcut || !fullscreen) return false;
        if (shortcut === "lyrics-visibility") {
            const page = getPage();
            if (typeof page?.toggleFullscreenLyricsHidden !== "function") return false;
            page.toggleFullscreenLyricsHidden();
            return true;
        }
        try {
            if (isTvMode()) setTvMode(false);
        } catch (error) {
            debug("[ivLyrics] Failed to leave TV mode for presentation shortcut:", error);
        }
        publishChange({ type: "fullscreen-presentation", value: shortcut, source: "keyboard" });
        return true;
    }

    function adjustTrackSync(shortcut, event, chord) {
        if (!shortcut) return false;
        // The video controls bind physical brackets, which can produce other symbols on some layouts.
        if ((event.code === "BracketLeft" || event.code === "BracketRight")
            && !event.altKey && !event.ctrlKey && !event.metaKey) return false;
        const page = getPage();
        const item = getPlayerItem();
        const uri = item?.uri;
        // Spotify uses < and > to change spoken audio playback speed.
        const mediaUri = item?.metadata?.["pointer.uri"] || uri;
        if (!uri || ((chord === "shift+," || chord === "shift+.")
            && !/^spotify:(?:track|local):/.test(mediaUri))) return false;
        const isCurrent = () => getPage() === page && (isOnLyricsPage() || isFullscreen())
            && getPlayerItem()?.uri === uri && page?.state?.uri === uri
            && page.containerRef?.current?.dataset?.ivlyricsTrackSyncUri === uri;
        if (!isCurrent()) return false;

        const step = shortcut === TRACK_SYNC_DECREASE_SHORTCUT ? -TRACK_SYNC_KEY_STEP_MS : TRACK_SYNC_KEY_STEP_MS;
        void getTrackOffsets().stepOffset(uri, step, isCurrent).catch(error => {
            debug("[ivLyrics] Failed to adjust track sync offset:", error);
        });
        return true;
    }

    function cleanupOrphanedFullscreen() {
        const page = getPage();
        if (page?.fullscreenController?.close?.({ immediate: true })) return;
        const overlay = getFullscreenOverlay();
        if (!overlay) return;
        document.body?.classList.remove("ivlyrics-fullscreen-active");
        overlay.remove();
        const pageState = page?.state;
        if (pageState) pageState.isFullscreen = false;
        onOrphanedFullscreen();
    }

    return {
        isFullscreen, toggleTvMode: () => setTvMode(!isTvMode()), ignoreShortcut, hasOpenDialog,
        readPageShortcut, handlePageShortcut, adjustTrackSync, cleanupOrphanedFullscreen,
    };
}
