/** The values of Spotify's own shuffle modes. */
export const SHUFFLE_OFF = 0;
export const SHUFFLE_ON = 1;
export const SMART_SHUFFLE = 2;
const PLAIN_MODES = [SHUFFLE_OFF, SHUFFLE_ON];

// Spotify reports a new mode a little later. Until then the button keeps the chosen one.
const MAX_PENDING_SYNCS = 10;
// Without an answer by then, the click still switches shuffle on or off.
const MODES_TIMEOUT_MS = 1500;

/** Follows and changes the shuffle mode of the context that is playing. */
export function createFullscreenShuffle({ spotify, publish, reportError, timers = globalThis }) {
    let disposed = false;
    // The click being carried out. Further clicks do nothing until it ends.
    let change = null;
    // The mode a click chose, until Spotify reports it.
    let pending = null;
    // Skip a refused Smart Shuffle request until the mode or playlist changes.
    let refusedContextUri = "";

    const readState = () => spotify.Player.origin?._state || spotify.Player.data;
    const readContextUri = () => readState()?.context?.uri || "";
    const readMode = () => {
        if (!spotify.Player.getShuffle?.()) return SHUFFLE_OFF;
        const state = readState();
        const smart = state?.smartShuffle ?? state?.context?.metadata?.enhanced_context === "true";
        return smart ? SMART_SHUFFLE : SHUFFLE_ON;
    };

    const endChange = () => {
        change?.stopWaiting();
        change = null;
    };
    // A request that never returns must not hold the button once its outcome is known.
    const endPending = () => {
        if (change === pending.change) endChange();
        pending = null;
    };
    /** Ends what Spotify has applied, and what was meant for a context that no longer plays. */
    const settle = () => {
        const contextUri = readContextUri();
        if (pending && (pending.change.contextUri !== contextUri || pending.mode === readMode())) endPending();
        if (change && change.contextUri !== contextUri) endChange();
        // Spotify Connect can leave plain shuffle without a click here.
        if (refusedContextUri && (refusedContextUri !== contextUri || readMode() !== SHUFFLE_ON)) {
            refusedContextUri = "";
        }
    };

    const sync = () => {
        if (disposed) return;
        settle();
        if (pending) {
            if (pending.syncs-- > 0) return;
            if (pending.mode === SMART_SHUFFLE && readMode() === SHUFFLE_ON) {
                refusedContextUri = pending.change.contextUri;
            }
            endPending();
        }
        publish(readMode());
    };

    const choose = (current, mode) => {
        pending = { change: current, mode, syncs: MAX_PENDING_SYNCS };
        if (mode === SHUFFLE_OFF) refusedContextUri = "";
        publish(mode);
    };

    const readAvailableModes = async (api, current) => {
        let timeout;
        try {
            const modes = await Promise.race([
                api.getAvailableShuffleModes(current.contextUri),
                new Promise((_, reject) => {
                    current.stopWaiting = () => reject(new Error("No answer about the shuffle modes"));
                    timeout = timers.setTimeout(current.stopWaiting, MODES_TIMEOUT_MS);
                }),
            ]);
            // Some contexts only offer shuffle and Smart Shuffle. Keep a retry available there.
            const skipToOff = current.contextUri === refusedContextUri && modes.includes(SHUFFLE_OFF);
            // Spotify still lists Smart Shuffle when personalized recommendations are off.
            const smartAllowed = !api._isDsaEnabled && !skipToOff;
            return modes.filter(mode => mode !== SMART_SHUFFLE || smartAllowed);
        } catch (error) {
            if (change === current) reportError(error);
            return PLAIN_MODES;
        } finally {
            timers.clearTimeout(timeout);
        }
    };

    /** Off, shuffle, Smart Shuffle where the context has it, and off again. */
    const cycle = async () => {
        settle();
        if (disposed || change) return;
        const api = spotify.Platform?.ShuffleAPI;
        const contextUri = readContextUri();
        const plain = !api?.setShuffle || !api.getAvailableShuffleModes || !contextUri;
        const current = change = { contextUri, stopWaiting() {} };
        try {
            const modes = plain ? PLAIN_MODES : await readAvailableModes(api, current);
            settle();
            if (change !== current) return;
            const mode = pending?.mode ?? readMode();
            const next = modes[(modes.indexOf(mode) + 1) % modes.length];
            if (next === undefined || next === mode) return;
            choose(current, next);
            // The older call does not tell when it is done, so the next click need not wait for it.
            if (plain) change = null;
            try {
                await (plain ? spotify.Player.setShuffle(next === SHUFFLE_ON) : api.setShuffle(contextUri, next));
            } catch (error) {
                settle();
                // A late failure says nothing about the clicks after it.
                if (disposed || pending?.change !== current) return;
                reportError(error);
                if (next === SMART_SHUFFLE) refusedContextUri = contextUri;
                endPending();
                sync();
            }
        } finally {
            if (change === current) change = null;
        }
    };

    return { sync, cycle, dispose: () => { disposed = true; endChange(); } };
}
