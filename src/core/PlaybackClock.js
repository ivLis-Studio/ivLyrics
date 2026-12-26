const VERSION = 3;
const DEFAULT_SNAP_THRESHOLD_MS = 500;
const DEFAULT_DISCONTINUITY_THRESHOLD_MS = 1000;
const DEFAULT_DISCONTINUITY_CONFIRMATION_MS = 120;
const DEFAULT_SMOOTHING_TIME_CONSTANT_MS = 300;
// While playing, a correction may speed the shown position up or slow it
// down by at most this share of the elapsed time. Unbounded, a reading a
// few hundred milliseconds behind (Spotify re-anchors its state now and
// then) froze or even rewound the karaoke fill for a moment, and one
// ahead made it race to catch up: the fill stalled and then jumped.
const DEFAULT_MAX_CORRECTION_RATE = 0.3;
const DEFAULT_LOCAL_SAMPLE_INTERVAL_MS = 50;
const DEFAULT_IDLE_SAMPLE_INTERVAL_MS = 500;
const UNREAD_BEFORE_REST_MS = 2000;
const SEEK_UPDATE_WINDOW_MS = 500;
const SEEK_POSITION_TOLERANCE_MS = 32;
const MIX_RATE_SAMPLE_MS = 250;
const MIX_RATE_STALE_MS = 1000;

const toFiniteNumber = (value, fallback = Number.NaN) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
};

const toPosition = (value) => value == null ? Number.NaN : toFiniteNumber(value);

const toNonNegativeNumber = (value, fallback = 0) => {
    const numeric = toFiniteNumber(value, fallback);
    return Math.max(0, numeric);
};

const toPlaybackRate = (value) => {
    if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return 1;
    const rate = toFiniteNumber(value);
    return rate >= 0 ? rate : 1;
};

const getPlayerItem = (playerData, playerState) => (
    playerState?.item || playerData?.item || playerData?.track || null
);

const getPlayerUri = (playerData, playerState) => {
    const stateUri = String(playerState?.item?.uri || "").trim();
    if (stateUri) return stateUri;
    return String(playerData?.item?.uri || playerData?.track?.uri || "").trim();
};

const getPlaybackId = (playerData, playerState) => String(
    playerState?.playbackId || playerData?.playbackId || ""
).trim();

const getPlaybackIdentityKey = (uri, playbackId) => {
    if (!uri && !playbackId) return "";
    return `${uri}\u0000${playbackId}`;
};

const resolveStablePlayerItem = (playerData, playbackSnapshot, candidateItem = null) => {
    const publicItem = playerData?.item || playerData?.track || null;
    const publicUri = String(publicItem?.uri || "").trim();
    const snapshotUri = String(playbackSnapshot?.uri || "").trim();
    const snapshotItem = playbackSnapshot?.item || null;
    const snapshotItemUri = String(snapshotItem?.uri || "").trim();
    const stableUri = snapshotUri || publicUri;

    if (!stableUri) {
        return null;
    }
    if (snapshotItem && snapshotItemUri === stableUri && snapshotItem?.metadata) {
        return snapshotItem;
    }
    if (snapshotUri && publicUri && snapshotUri !== publicUri) {
        return null;
    }
    if (publicItem && publicUri === stableUri) {
        return publicItem;
    }
    if (candidateItem && String(candidateItem.uri || "").trim() === stableUri) {
        return candidateItem;
    }
    return null;
};

const SEEK_AND_SKIP_RESTRICTIONS = [
    "disallowSeekingReasons",
    "disallowSkippingNextReasons",
    "disallowSkippingPrevReasons"
];
const isNarrationReason = reason => String(reason || "").toLowerCase().includes("narration");
const normalizePlaybackFlag = value => value ? String(value).trim().toLowerCase() : "";

const hasNarrationRestriction = (restrictions) => {
    if (!restrictions) return false;
    for (const key of SEEK_AND_SKIP_RESTRICTIONS) {
        const reasons = restrictions[key];
        if (Array.isArray(reasons) && reasons.some(isNarrationReason)) return true;
    }
    return false;
};

const isDjNarrationPlayback = (playerData, playerState = null) => {
    const item = getPlayerItem(playerData, playerState);
    const provider = normalizePlaybackFlag(item?.provider);
    const type = normalizePlaybackFlag(item?.type);
    const uri = normalizePlaybackFlag(item?.uri);

    return (
        provider.startsWith("narration") ||
        uri.startsWith("spotify:media:") ||
        hasNarrationRestriction(playerState?.restrictions || playerData?.restrictions) ||
        (
            type === "unknown" &&
            !uri.startsWith("spotify:track:") &&
            !uri.startsWith("spotify:local:")
        )
    );
};

const isAutomixPlayback = (playerData, playerState = null) => {
    const itemMetadata = getPlayerItem(playerData, playerState)?.metadata;
    const contextMetadata = playerState?.context?.metadata || playerData?.context?.metadata;
    const itemProductType = normalizePlaybackFlag(itemMetadata?.agentic_product_type);
    const contextProductType = normalizePlaybackFlag(contextMetadata?.agentic_product_type);
    const itemAutomixMode = normalizePlaybackFlag(itemMetadata?.["audio.automix_mode"]);
    const contextAutomixMode = normalizePlaybackFlag(contextMetadata?.["automix.mode"]);
    const lexiconSetType = normalizePlaybackFlag(contextMetadata?.lexicon_set_type);
    const mixerEnabled = normalizePlaybackFlag(contextMetadata?.mixer_enabled);

    return (
        itemProductType === "dj" ||
        contextProductType === "dj" ||
        lexiconSetType === "your_dj" ||
        (itemAutomixMode && itemAutomixMode !== "off" && itemAutomixMode !== "none") ||
        (contextAutomixMode && contextAutomixMode !== "off" && contextAutomixMode !== "none") ||
        mixerEnabled === "true"
    );
};

const createPlaybackClock = (options = {}) => {
    const now = typeof options.now === "function"
        ? options.now
        : () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    const wallNow = typeof options.wallNow === "function" ? options.wallNow : Date.now;
    const schedule = typeof options.schedule === "function" ? options.schedule : setTimeout;
    const cancel = typeof options.cancel === "function" ? options.cancel : clearTimeout;
    const snapThresholdMs = toNonNegativeNumber(
        options.snapThresholdMs,
        DEFAULT_SNAP_THRESHOLD_MS
    );
    const discontinuityThresholdMs = toNonNegativeNumber(
        options.discontinuityThresholdMs,
        DEFAULT_DISCONTINUITY_THRESHOLD_MS
    );
    const discontinuityConfirmationMs = toNonNegativeNumber(
        options.discontinuityConfirmationMs,
        DEFAULT_DISCONTINUITY_CONFIRMATION_MS
    );
    const smoothingTimeConstantMs = Math.max(1, toNonNegativeNumber(
        options.smoothingTimeConstantMs,
        DEFAULT_SMOOTHING_TIME_CONSTANT_MS
    ));
    const maxCorrectionRate = Math.min(0.9, toNonNegativeNumber(
        options.maxCorrectionRate,
        DEFAULT_MAX_CORRECTION_RATE
    ));
    const localSampleIntervalMs = Math.max(16, toNonNegativeNumber(
        options.localSampleIntervalMs,
        DEFAULT_LOCAL_SAMPLE_INTERVAL_MS
    ));
    const idleSampleIntervalMs = Math.max(100, toNonNegativeNumber(
        options.idleSampleIntervalMs,
        DEFAULT_IDLE_SAMPLE_INTERVAL_MS
    ));

    const localSampleMaxAgeMs = Math.max(250, localSampleIntervalMs * 4);

    let destroyed = false;
    let started = false;
    let pollTimer = null;
    let pollPending = false;
    let currentIdentityKey = "";
    let playbackIdentity = { uri: "", playbackId: "", key: "" };
    let localAnchor = null;
    let mixRateSample = null;
    let stateAnchor = null;
    let trustedStateAnchor = null;
    let retiredClockAnchor = null;
    let ignoredSeekStateAnchor = null;
    let lastReading = null;
    let pendingDiscontinuity = null;
    let pendingSeek = null;
    let lastSnapshot = null;
    let sampleGeneration = 0;
    let lastUsedAt = Number.NEGATIVE_INFINITY;
    let resting = false;
    let playingAnchorMaxAgeMs = localSampleMaxAgeMs;

    const readContext = () => {
        const playerData = options.getPlayerData?.() || null;
        const playerState = options.getPlayerState?.() || null;
        const uri = getPlayerUri(playerData, playerState);
        const playbackId = getPlaybackId(playerData, playerState);
        if (uri !== playbackIdentity.uri || playbackId !== playbackIdentity.playbackId) {
            playbackIdentity = { uri, playbackId, key: getPlaybackIdentityKey(uri, playbackId) };
        }
        const identityKey = playbackIdentity.key;
        const pausedFromState = playerState?.isPaused;
        const pausedFromData = playerData?.isPaused;
        const isBuffering = (playerState?.isBuffering ?? playerData?.isBuffering) === true;
        const isUnpaused = typeof pausedFromState === "boolean"
            ? !pausedFromState
            : (typeof pausedFromData === "boolean"
                ? !pausedFromData
                : !!options.isPlaying?.());
        const duration = toNonNegativeNumber(
            playerState?.duration ??
            playerState?.item?.duration?.milliseconds ??
            playerData?.item?.duration?.milliseconds ??
            options.getDuration?.(),
            0
        );

        return {
            playerData,
            playerState,
            uri,
            playbackId,
            identityKey,
            isPlaying: isUnpaused && !isBuffering,
            isBuffering,
            isUnpaused,
            duration,
            isLocal: !!options.isLocalPlayback?.(),
            playbackRate: toPlaybackRate(playerState?.speed ?? (
                getPlayerItem(playerData, null)?.uri === uri ? playerData?.speed : undefined
            )),
            automix: isAutomixPlayback(playerData, playerState),
        };
    };

    const clampToDuration = (position, duration) => {
        let clamped = toNonNegativeNumber(position, 0);
        if (duration > 0) {
            clamped = Math.min(clamped, duration);
        }
        return clamped;
    };

    const project = (anchor, sampledAt) => anchor.position + (
        anchor.isPlaying ? Math.max(0, sampledAt - anchor.sampledAt) * anchor.playbackRate : 0
    );

    const matchesStatePacket = (anchor, timestamp, basePosition) => (
        anchor?.timestamp === timestamp && anchor.basePosition === basePosition
    );

    const getStateProgress = (context, sampledAt) => {
        const state = context.playerState;
        const basePosition = toPosition(state?.positionAsOfTimestamp);
        const timestamp = toNonNegativeNumber(state?.timestamp);
        if (!Number.isFinite(basePosition) || (context.isPlaying && !timestamp)) return Number.NaN;

        // Only an accepted state can retire older packets. A speculative
        // jump must not hide the return of the last good reading.
        const trusted = trustedStateAnchor;
        const repeatsTrusted = matchesStatePacket(trusted, timestamp, basePosition);
        if (repeatsTrusted) stateAnchor = trusted;
        const repeatsAnchor = matchesStatePacket(stateAnchor, timestamp, basePosition)
            && stateAnchor.isBuffering === context.isBuffering;
        const wallTime = repeatsAnchor ? stateAnchor.wallTime : wallNow();
        // A fresh packet can have a lower timestamp after a system clock step.
        // Require an observed wall-clock rollback as well as a current packet.
        const previousClock = timestamp > 0 && timestamp <= wallTime
            && wallTime < trusted?.wallTime && trusted.timestamp > timestamp ? trusted : null;
        const olderThanTrusted = matchesStatePacket(retiredClockAnchor, timestamp, basePosition)
            || (!previousClock && timestamp > 0 && trusted?.timestamp > timestamp);
        if (olderThanTrusted) stateAnchor = trusted;

        const previous = stateAnchor;
        if (!olderThanTrusted && !repeatsAnchor) {
            const age = context.isPlaying ? Math.max(0, wallTime - timestamp) : 0;
            stateAnchor = {
                timestamp, basePosition, position: basePosition + age * context.playbackRate,
                sampledAt, isPlaying: context.isPlaying, playbackRate: context.playbackRate,
                isBuffering: context.isBuffering, wallTime, previousClock,
            };
        } else if (previous.isPlaying !== context.isPlaying || previous.playbackRate !== context.playbackRate) {
            // A speed change without a new position only changes future advance.
            stateAnchor.position = project(previous, sampledAt);
            stateAnchor.sampledAt = sampledAt;
            stateAnchor.isPlaying = context.isPlaying;
            stateAnchor.playbackRate = context.playbackRate;
        }
        if (stateAnchor === ignoredSeekStateAnchor || (!stateAnchor.previousClock
            && stateAnchor.timestamp > 0 && stateAnchor.timestamp < ignoredSeekStateAnchor?.timestamp)) return Number.NaN;
        return clampToDuration(project(stateAnchor, sampledAt), context.duration);
    };

    const getPublicProgress = (context) => {
        const publicUri = context.playerData?.item?.uri || context.playerData?.track?.uri;
        const publicPlaybackId = context.playerData?.playbackId;
        if ((publicUri && context.uri && publicUri !== context.uri)
            || (publicPlaybackId && context.playbackId && publicPlaybackId !== context.playbackId)) return Number.NaN;

        const progress = toPosition(options.getPublicProgress?.());
        return Number.isFinite(progress)
            ? clampToDuration(progress, context.duration)
            : Number.NaN;
    };

    const mirrorsStateProgress = (context, progress) => {
        if (!options.publicProgressMayMirrorState || !Number.isFinite(progress)) return false;
        const state = context.playerState;
        const position = toPosition(state?.positionAsOfTimestamp);
        const timestamp = toNonNegativeNumber(state?.timestamp);
        if (!Number.isFinite(position) || !timestamp) return false;

        // Spicetify may report the previous state with a fresh wall-clock age.
        // Its difference from the monotonic reading is not evidence of a seek.
        const age = context.isUnpaused ? wallNow() - timestamp : 0;
        const mirrored = clampToDuration(position + age, context.duration);
        return Math.abs(progress - mirrored) <= SEEK_POSITION_TOLERANCE_MS;
    };

    const resetIdentityState = (identityKey) => {
        currentIdentityKey = identityKey;
        if (localAnchor?.identityKey !== identityKey) localAnchor = null;
        if (mixRateSample?.identityKey !== identityKey) mixRateSample = null;
        stateAnchor = null;
        trustedStateAnchor = null;
        retiredClockAnchor = null;
        ignoredSeekStateAnchor = null;
        lastReading = null;
        pendingDiscontinuity = null;
        pendingSeek = null;
    };

    const acceptReading = (context, position, sampledAt, playbackRate, source) => {
        lastReading ??= {};
        lastReading.position = position;
        lastReading.sampledAt = sampledAt;
        lastReading.isPlaying = context.isPlaying;
        lastReading.playbackRate = playbackRate;
        lastReading.source = source;
        lastReading.stateAnchor = stateAnchor;
        lastReading.nativeValidUntil = source === "local-position-state"
            ? localAnchor.sampledAt + localSampleMaxAgeMs : sampledAt;
        if (source === "player-state") {
            if (stateAnchor.previousClock) {
                retiredClockAnchor = stateAnchor.previousClock;
                ignoredSeekStateAnchor = null;
                stateAnchor.previousClock = null;
            }
            trustedStateAnchor = stateAnchor;
        }
        pendingDiscontinuity = null;
    };

    const isDiscontinuityConfirmed = (context, position, expected, sampledAt, playbackRate, source, stateProgress) => {
        const pending = pendingDiscontinuity;
        const direction = Math.sign(position - expected);
        const matches = pending?.source === source && pending.direction === direction
            && Math.abs(position - project(pending, sampledAt)) < snapThresholdMs;
        const sample = source === "local-position-state" ? localAnchor : position;
        // Repainting the same native reply is not another sample. A state
        // anchor can confirm by persisting, provided it isn't an old fallback
        // that was already present while native positions were authoritative.
        const reusingState = source === "player-state"
            && lastReading.source !== source && lastReading.stateAnchor === stateAnchor;
        if (reusingState) return false;

        const hasEvidence = source === "player-state"
            || (matches && (sample !== pending.sample || (!context.isPlaying && source === "public-progress")));
        if (hasEvidence && (discontinuityConfirmationMs === 0
            || (matches && sampledAt - pending.sampledAt >= discontinuityConfirmationMs))) return true;

        const corroboratingPosition = source === "player-state" ? getPublicProgress(context) : stateProgress;
        if (Math.abs(corroboratingPosition - position) < snapThresholdMs) return true;

        if (!matches) {
            pendingDiscontinuity = {
                position, sampledAt, isPlaying: context.isPlaying, playbackRate, source, direction, sample,
            };
        }
        return false;
    };

    const getLocalAnchorProgress = (context, playbackRate, sampledAt) => {
        const maxAge = context.isPlaying ? playingAnchorMaxAgeMs : idleSampleIntervalMs + localSampleMaxAgeMs;
        if (localAnchor?.identityKey !== context.identityKey
            || localAnchor.isPlaying !== context.isPlaying
            || localAnchor.playbackRate !== context.playbackRate
            || sampledAt - localAnchor.sampledAt > maxAge) {
            return Number.NaN;
        }
        const elapsed = context.isPlaying ? Math.max(0, sampledAt - localAnchor.sampledAt) * playbackRate : 0;
        return clampToDuration(localAnchor.position + elapsed, context.duration);
    };

    const getCoastRate = (context, sampledAt) => (
        sampledAt < lastReading?.nativeValidUntil ? lastReading.playbackRate : context.playbackRate
    );

    const predictPosition = (context, sampledAt) => {
        if (!context.isPlaying || !lastSnapshot.isPlaying) {
            return clampToDuration(lastSnapshot.position, context.duration);
        }
        const elapsed = Math.max(0, sampledAt - lastSnapshot.sampledAt);
        // Through a frame gap, retain the last confirmed Mix rate only for
        // the part of the gap in which its native sample was still fresh.
        const nativeElapsed = Math.min(elapsed, Math.max(0,
            (lastReading?.nativeValidUntil ?? lastSnapshot.sampledAt) - lastSnapshot.sampledAt));
        const advance = nativeElapsed * (lastReading?.playbackRate ?? context.playbackRate)
            + (elapsed - nativeElapsed) * context.playbackRate;
        return clampToDuration(lastSnapshot.position + advance, context.duration);
    };

    const normalizeProgress = (context, measured, playbackRate, sampledAt) => {
        const elapsed = Math.max(0, sampledAt - lastSnapshot.sampledAt);
        const advance = elapsed * playbackRate;
        const predicted = lastSnapshot.position + advance;
        const error = measured - predicted;
        const alpha = 1 - Math.exp(-elapsed / smoothingTimeConstantMs);
        const limit = advance * maxCorrectionRate;
        const correction = Math.max(-limit, Math.min(limit, error * alpha));
        return clampToDuration(predicted + correction, context.duration);
    };

    const updateSnapshot = () => {
        if (!started && options.autoStart !== false) {
            start();
        }

        const sampledAt = now();
        lastUsedAt = sampledAt;
        if (resting) {
            resting = false;
            scheduleNextPoll(0);
        }
        const context = readContext();
        const djNarration = isDjNarrationPlayback(context.playerData, context.playerState);
        if (context.identityKey !== currentIdentityKey) {
            resetIdentityState(context.identityKey);
        }

        const samePlayback = lastSnapshot?.identityKey === context.identityKey;
        const playStateChanged = samePlayback && lastSnapshot.isPlaying !== context.isPlaying;
        if (playStateChanged) pendingDiscontinuity = null;
        const stateProgress = getStateProgress(context, sampledAt);
        const localRate = context.automix && context.playbackRate === 1 ? (localAnchor?.rate ?? 1) : context.playbackRate;
        const localProgress = context.isLocal
            ? getLocalAnchorProgress(context, localRate, sampledAt)
            : Number.NaN;

        let measured = localProgress;
        let playbackRate = localRate;
        let source = "local-position-state";
        if (!Number.isFinite(measured)) {
            measured = stateProgress;
            playbackRate = context.playbackRate;
            source = "player-state";
        }
        if (!Number.isFinite(measured)) {
            measured = getPublicProgress(context);
            source = "public-progress";
        }

        let snap = !samePlayback || !lastReading || playStateChanged;
        const expected = lastReading ? clampToDuration(project(lastReading, sampledAt), context.duration) : Number.NaN;
        if (pendingSeek && sampledAt - pendingSeek.requestedAt > SEEK_UPDATE_WINDOW_MS) pendingSeek = null;
        if (pendingSeek) {
            // An event can arrive while the platform state still describes the
            // old position. Keep the seek pending through reads of that anchor.
            if (Number.isFinite(stateProgress) && stateAnchor !== pendingSeek.stateAnchor) {
                measured = stateProgress;
                playbackRate = context.playbackRate;
                source = "player-state";
                snap = true;
            } else {
                const publicProgress = source === "public-progress" ? measured : getPublicProgress(context);
                if (Math.abs(publicProgress - expected) > SEEK_POSITION_TOLERANCE_MS
                    && !mirrorsStateProgress(context, publicProgress)
                    && (!Number.isFinite(stateProgress) || Math.abs(publicProgress - stateProgress) > SEEK_POSITION_TOLERANCE_MS)) {
                    measured = publicProgress;
                    playbackRate = context.playbackRate;
                    source = "public-progress";
                    snap = true;
                } else if (Math.abs(localProgress - expected) > SEEK_POSITION_TOLERANCE_MS) {
                    snap = true;
                }
                if (snap && source !== "player-state") ignoredSeekStateAnchor = stateAnchor;
            }
            if (snap) pendingSeek = null;
        }

        let position;
        if (!Number.isFinite(measured)) {
            source = "unavailable";
            playbackRate = getCoastRate(context, sampledAt);
            position = samePlayback ? predictPosition(context, sampledAt) : 0;
            pendingDiscontinuity = null;
        } else if (!snap && Math.abs(measured - expected) >= discontinuityThresholdMs) {
            if (isDiscontinuityConfirmed(context, measured, expected, sampledAt, playbackRate, source, stateProgress)) {
                snap = true;
            } else {
                source = "guarded-" + source;
                playbackRate = getCoastRate(context, sampledAt);
                position = predictPosition(context, sampledAt);
            }
        }

        if (position === undefined) {
            if (snap && samePlayback && source !== "local-position-state") {
                localAnchor = null;
                mixRateSample = null;
                sampleGeneration += 1;
            }
            acceptReading(context, measured, sampledAt, playbackRate, source);
            position = snap || !context.isPlaying
                ? measured
                : normalizeProgress(context, measured, playbackRate, sampledAt);
        }
        const item = context.playerState?.item || null;
        // The last published position is also the next prediction's anchor.
        // Snapshot callers receive copies, so the internal record can be reused.
        const elapsed = sampledAt - (lastSnapshot?.sampledAt ?? sampledAt);
        let positionRate = 0;
        if (context.isPlaying) {
            positionRate = snap ? playbackRate : lastSnapshot.positionRate;
            if (!snap && elapsed > 0) positionRate = Math.max(0, (position - lastSnapshot.position) / elapsed);
        }
        lastSnapshot ??= { version: VERSION };
        // Frame readers can project back within this span without crossing a seek.
        if (snap) lastSnapshot.positionEpochAt = sampledAt;
        lastSnapshot.positionRate = positionRate;
        lastSnapshot.uri = context.uri || null;
        lastSnapshot.playbackId = context.playbackId || null;
        lastSnapshot.identityKey = context.identityKey;
        lastSnapshot.item = item;
        lastSnapshot.position = position;
        lastSnapshot.duration = context.duration;
        lastSnapshot.isPlaying = context.isPlaying;
        lastSnapshot.isLocal = context.isLocal;
        lastSnapshot.automix = context.automix;
        lastSnapshot.playbackRate = playbackRate;
        lastSnapshot.djNarration = djNarration;
        lastSnapshot.source = source;
        lastSnapshot.sampledAt = sampledAt;
        return lastSnapshot;
    };

    const scheduleNextPoll = (delay) => {
        if (destroyed || options.autoStart === false) return;
        if (pollTimer !== null) cancel(pollTimer);
        pollTimer = schedule(() => {
            pollTimer = null;
            pollLocalPosition();
        }, delay);
    };

    // Native position samples can reveal beat-matching even when Spotify's
    // general player state still reports 1×. Compare them over a window long
    // enough to absorb polling jitter, and discard seeks and stale samples.
    const observeLocalMixRate = (context, position, sampledAt) => {
        if (!context.automix || !context.isPlaying || context.playbackRate !== 1) {
            mixRateSample = null;
            return 1;
        }

        const previous = mixRateSample;
        const elapsed = sampledAt - (previous?.sampledAt ?? sampledAt);
        let rate = 1;
        if (previous?.identityKey === context.identityKey && elapsed <= MIX_RATE_STALE_MS) {
            const distance = position - previous.position;
            const looksLikeSeek = distance < 0 || Math.abs(distance - elapsed * previous.rate) >= discontinuityThresholdMs;
            if (!looksLikeSeek) {
                if (elapsed < MIX_RATE_SAMPLE_MS) return previous.rate;
                const estimate = distance / elapsed;
                if (estimate >= 0.5 && estimate <= 2 && Math.abs(estimate - 1) >= 0.04) rate = estimate;
            }
        }
        mixRateSample = { identityKey: context.identityKey, position, sampledAt, rate };
        return rate;
    };

    const pollLocalPosition = async () => {
        if (destroyed || pollPending) return;

        const before = readContext();
        if (!before.isLocal || typeof options.getLocalPositionState !== "function") {
            localAnchor = null;
            mixRateSample = null;
            scheduleNextPoll(idleSampleIntervalMs);
            return;
        }

        pollPending = true;
        const requestGeneration = sampleGeneration;
        const requestStartedAt = now();
        try {
            const result = await options.getLocalPositionState();
            const resolvedAt = now();
            const after = readContext();
            if (
                before.identityKey &&
                before.identityKey === after.identityKey &&
                after.isLocal && !destroyed &&
                before.isPlaying === after.isPlaying &&
                before.playbackRate === after.playbackRate &&
                resolvedAt - requestStartedAt <= localSampleMaxAgeMs &&
                (result?.error == null || Number(result.error) === 0) &&
                requestGeneration === sampleGeneration
            ) {
                const position = toPosition(result?.position ?? result);
                if (Number.isFinite(position)) {
                    const sampledAt = requestStartedAt + (resolvedAt - requestStartedAt) / 2;
                    const sampledPosition = clampToDuration(position, after.duration);
                    const shouldReplaceAnchor = (
                        !localAnchor ||
                        localAnchor.identityKey !== after.identityKey ||
                        localAnchor.isPlaying !== after.isPlaying ||
                        localAnchor.playbackRate !== after.playbackRate ||
                        localAnchor.position !== sampledPosition ||
                        !after.isPlaying
                    );
                    if (shouldReplaceAnchor) {
                        localAnchor = {
                            identityKey: after.identityKey,
                            isPlaying: after.isPlaying,
                            playbackRate: after.playbackRate,
                            position: sampledPosition,
                            sampledAt,
                            rate: observeLocalMixRate(after, sampledPosition, sampledAt),
                        };
                    }
                }
            }
        } catch (error) {
            options.onError?.(error);
        } finally {
            pollPending = false;
            const context = readContext();
            // With no reader, sample only often enough that the next one still
            // starts from a native position.
            resting = now() - lastUsedAt > UNREAD_BEFORE_REST_MS;
            playingAnchorMaxAgeMs = localSampleMaxAgeMs + (resting ? idleSampleIntervalMs : 0);
            scheduleNextPoll(context.isLocal && context.isPlaying && !resting
                ? localSampleIntervalMs
                : idleSampleIntervalMs);
        }
    };

    function start() {
        if (started || destroyed) return;
        started = true;
        if (options.autoStart !== false) {
            pollLocalPosition();
        }
    }

    const wakeLocalSampling = () => {
        lastUsedAt = now();
        resting = false;
        sampleGeneration += 1;
        localAnchor = null;
        mixRateSample = null;
        if (started) scheduleNextPoll(0);
    };

    const invalidate = () => {
        wakeLocalSampling();
        pendingDiscontinuity = null;
        pendingSeek = lastSnapshot ? { requestedAt: now(), stateAnchor } : null;
    };

    const destroy = () => {
        destroyed = true;
        if (pollTimer !== null) {
            cancel(pollTimer);
            pollTimer = null;
        }
        resetIdentityState("");
        lastSnapshot = null;
    };

    return {
        version: VERSION,
        start,
        destroy,
        invalidate,
        handleSongChange: invalidate,
        wakeLocalSampling,
        getProgress() {
            return updateSnapshot().position;
        },
        getSnapshot() {
            return { ...updateSnapshot() };
        },
        getLastSnapshot() {
            return lastSnapshot ? { ...lastSnapshot } : null;
        }
    };
};

const createSpotifyPlaybackClock = (spicetify, options = {}) => {
    const playerApi = () => spicetify?.Platform?.PlayerAPI;
    const readPlayerValue = (method) => {
        try {
            return spicetify?.Player?.[method]?.();
        } catch {
            // Spicetify can expose these methods before its PlayerAPI is ready.
            return undefined;
        }
    };
    const clock = createPlaybackClock({
        ...options,
        getPlayerData: () => spicetify?.Player?.data || null,
        getPlayerState: () => playerApi()?._state || null,
        getPublicProgress: () => readPlayerValue("getProgress"),
        publicProgressMayMirrorState: true,
        getDuration: () => readPlayerValue("getDuration"),
        isPlaying: () => readPlayerValue("isPlaying") === true,
        isLocalPlayback: () => (
            spicetify?.Platform?.PlaybackAPI?._isLocal === true &&
            typeof playerApi()?._contextPlayer?.getPositionState === "function"
        ),
        getLocalPositionState: () => playerApi()?._contextPlayer?.getPositionState?.({}),
        onError: options.onError || (() => {})
    });
    const player = spicetify?.Player;
    const listeners = [["onplaypause", clock.wakeLocalSampling], ["onseek", clock.invalidate]];
    for (const [event, listener] of listeners) {
        player?.addEventListener?.(event, listener);
    }
    const destroy = clock.destroy;
    clock.destroy = () => {
        for (const [event, listener] of listeners) {
            player?.removeEventListener?.(event, listener);
        }
        destroy();
    };
    return clock;
};

export {
    createPlaybackClock,
    createSpotifyPlaybackClock,
    resolveStablePlayerItem,
};

// The startup bundle keeps this API available to installed add-ons.
export default function publishPlaybackClockCompatibility() {
    globalThis.ivLyricsPlaybackClock = {
        VERSION,
        createPlaybackClock,
        createSpotifyPlaybackClock,
        getPlaybackIdentityKey,
        getPlayerUri,
        resolveStablePlayerItem,
        isAutomixPlayback,
        isDjNarrationPlayback,
    };
}
