import { getNonEmptyString } from "../../core/spotifyFields.mjs";

export { getNonEmptyString };

export const isUnknownTrackMetadata = (meta) => {
    if (!meta) return true;
    const title = meta.title || '';
    const artist = meta.artist_name || '';
    return (title.toLowerCase() === 'unknown' && artist.toLowerCase() === 'unknown') || (!title && !artist);
};

/** Whether Smart Shuffle added this song to the playlist. Songs the user queued do not count. */
export const isSmartShuffleRecommendation = (metadata, provider) =>
    metadata?.provider === "enhanced_recommendation" && provider !== "queue";

const resolveQueueTrackFields = (track) => {
    const contextTrack = track?.contextTrack || track || {};
    const meta = contextTrack.metadata || track?.metadata || {};
    return {
        meta,
        provider: track?.provider || contextTrack.provider || "",
        ids: {
            uri: contextTrack.uri || track?.uri || "",
            uid: contextTrack.uid || track?.uid || "",
            contextUri:
                contextTrack.contextUri ||
                contextTrack.context_uri ||
                contextTrack.context?.uri ||
                track?.contextUri ||
                track?.context_uri ||
                track?.context?.uri ||
                ""
        }
    };
};

function createQueueTrackInfo({ meta, ids, provider }, source, index, allowContextPlayback) {
    const uri = getNonEmptyString(ids.uri, meta?.uri);
    const uid = getNonEmptyString(ids.uid, meta?.uid);
    const contextUri = getNonEmptyString(meta?.context_uri, ids.contextUri);
    return {
        title: meta?.title || "Unknown",
        artist: meta?.artist_name || "Unknown",
        image: meta?.image_url || "",
        uri,
        uid,
        contextUri,
        queueSource: source,
        smartShuffle: source !== "queued" && isSmartShuffleRecommendation(meta, provider),
        canPlayInContext: Boolean(allowContextPlayback && uri && contextUri && contextUri !== uri),
        index,
        key: `${source}:${uid || uri || "unknown"}:${index}`,
    };
}

export function getNextQueueTracks(queueState) {
    const next = [];
    const append = (items, source, allowContextPlayback) => {
        if (!Array.isArray(items) || next.length >= 15) return false;
        for (const track of items) {
            const fields = resolveQueueTrackFields(track);
            // Skip leading placeholders like the preview, but stop at the end of a context.
            if (isUnknownTrackMetadata(fields.meta)) {
                if (next.length) return true;
                continue;
            }
            const queueSource = fields.provider === "queue" ? "queued" : source;
            next.push(createQueueTrackInfo(fields, queueSource, next.length + 1, allowContextPlayback));
            if (next.length >= 15) return true;
        }
        return false;
    };

    if (!append(queueState.queued, "queued", false)) {
        append(queueState.nextUp, "nextUp", true);
    }
    if (!next.length) append(queueState.nextTracks, "nextTracks", true);
    return next;
}

/** The first known song of the queue, which Spotify hands over either split in two or as one list. */
export function getNextTrackPreview(queueState) {
    for (const source of ["queued", "nextUp", "nextTracks"]) {
        for (const track of queueState?.[source] || []) {
            const { meta, provider } = resolveQueueTrackFields(track);
            if (isUnknownTrackMetadata(meta)) continue;
            const smartShuffle = source !== "queued" && isSmartShuffleRecommendation(meta, provider);
            return { title: meta.title, artist: meta.artist_name, image: meta.image_url, smartShuffle };
        }
    }
    return null;
}

export function getRecentQueueTracks(prevSource) {
    const recent = [];
    for (let index = prevSource.length - 1; index >= 0 && recent.length < 10; index--) {
        recent.push(createQueueTrackInfo(resolveQueueTrackFields(prevSource[index]), "recent", recent.length + 1, false));
    }
    return recent;
}

export const isRecommendedQueueTrack = (track) => Boolean(
    track &&
    track.queueSource !== "queued" &&
    !track.canPlayInContext
);

export const areTrackInfoEqual = (prev, next) => {
    if (prev === next) return true;
    if (!prev || !next) return false;

    return prev.title === next.title &&
        prev.artist === next.artist &&
        prev.image === next.image &&
        prev.uri === next.uri &&
        prev.uid === next.uid &&
        prev.contextUri === next.contextUri &&
        prev.queueSource === next.queueSource &&
        prev.smartShuffle === next.smartShuffle &&
        prev.canPlayInContext === next.canPlayInContext &&
        prev.index === next.index;
};

export const areTrackListsEqual = (prev, next) => {
    if (prev === next) return true;
    if (!Array.isArray(prev) || !Array.isArray(next) || prev.length !== next.length) {
        return false;
    }

    for (let i = 0; i < prev.length; i++) {
        if (!areTrackInfoEqual(prev[i], next[i])) {
            return false;
        }
    }

    return true;
};
