/** The values of Spotify's own shuffle modes. */
export const SHUFFLE_OFF = 0;
export const SHUFFLE_ON = 1;
export const SMART_SHUFFLE = 2;

// Spotify reports a new mode a little later. Until then the button keeps the chosen one.
const MAX_PENDING_SYNCS = 10;

/** Follows and changes the shuffle mode of the context that is playing. */
export function createFullscreenShuffle({ spotify, publish, reportError }) {
    let disposed = false;
    // The click being carried out. Further clicks wait for it.
    let change = null;
    let pending = null;
    // Spotify offers Smart Shuffle to accounts that may not use it, and then refuses it.
    let refusedContextUri = "";

    const readState = () => spotify.Player.origin?._state || spotify.Player.data;
    const readContextUri = () => readState()?.context?.uri || "";
    const readMode = () => {
        if (!spotify.Player.getShuffle?.()) return SHUFFLE_OFF;
        const state = readState();
        const smart = state?.smartShuffle ?? state?.context?.metadata?.enhanced_context === "true";
        return smart ? SMART_SHUFFLE : SHUFFLE_ON;
    };

    const sync = () => {
        if (disposed) return;
        const mode = readMode();
        if (pending && mode !== pending.mode) {
            if (pending.syncs-- > 0) return;
            change = null;
        }
        pending = null;
        publish(mode);
    };

    const readAvailableModes = async (api, contextUri) => {
        try {
            const modes = await api.getAvailableShuffleModes(contextUri);
            return contextUri === refusedContextUri ? modes.filter(mode => mode !== SMART_SHUFFLE) : modes;
        } catch (error) {
            reportError(error);
            return [SHUFFLE_OFF, SHUFFLE_ON];
        }
    };

    /** Off, shuffle, Smart Shuffle where the context has it, and off again. */
    const cycle = async () => {
        if (change) return;
        const api = spotify.Platform?.ShuffleAPI;
        const contextUri = readContextUri();
        if (!api?.setShuffle || !api.getAvailableShuffleModes || !contextUri) {
            const next = readMode() === SHUFFLE_OFF;
            spotify.Player.setShuffle(next);
            publish(next ? SHUFFLE_ON : SHUFFLE_OFF);
            return;
        }

        const current = change = {};
        try {
            const modes = await readAvailableModes(api, contextUri);
            const mode = pending?.mode ?? readMode();
            const next = modes[(modes.indexOf(mode) + 1) % modes.length];
            if (disposed || next === undefined || next === mode || readContextUri() !== contextUri) return;
            pending = { mode: next, syncs: MAX_PENDING_SYNCS };
            publish(next);
            try {
                await api.setShuffle(contextUri, next);
            } catch (error) {
                reportError(error);
                if (next === SMART_SHUFFLE) refusedContextUri = contextUri;
                if (change !== current) return;
                pending = null;
                sync();
            }
        } finally {
            if (change === current) change = null;
        }
    };

    return { sync, cycle, dispose: () => { disposed = true; } };
}
