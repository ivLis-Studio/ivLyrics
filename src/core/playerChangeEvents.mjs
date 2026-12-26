const PLAYER_EVENTS = ["onplaypause", "songchange", "onseek"];

// Spicetify reports new songs, pausing and resuming. A seek only shows in
// Spotify's own state updates, so views that rest between readings need both.
export function listenForPlayerChanges(player, listener) {
    const stateEvents = player?.origin?._events;
    for (const event of PLAYER_EVENTS) player?.addEventListener?.(event, listener);
    stateEvents?.addListener?.("update", listener);
    return () => {
        for (const event of PLAYER_EVENTS) player?.removeEventListener?.(event, listener);
        stateEvents?.removeListener?.("update", listener);
    };
}
