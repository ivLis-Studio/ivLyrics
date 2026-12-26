const FULLSCREEN_ESCAPE_EVENT = "ivLyrics:fullscreen-escape";

/** Offers Escape to an open menu or view inside the fullscreen page. True when one closed itself. */
export function closeFullscreenLayer(document) {
    return !document.dispatchEvent(new Event(FULLSCREEN_ESCAPE_EVENT, { cancelable: true }));
}

/** Lets a menu or view of the fullscreen page take Escape while it is open. */
export function useFullscreenEscape({ useEffect, useRef }, document, open, close) {
    const closeRef = useRef(close);
    closeRef.current = close;
    useEffect(() => {
        if (!open) return undefined;
        const onEscape = (event) => {
            if (event.defaultPrevented) return;
            event.preventDefault();
            closeRef.current();
        };
        document.addEventListener?.(FULLSCREEN_ESCAPE_EVENT, onEscape);
        return () => document.removeEventListener?.(FULLSCREEN_ESCAPE_EVENT, onEscape);
    }, [document, open]);
}
