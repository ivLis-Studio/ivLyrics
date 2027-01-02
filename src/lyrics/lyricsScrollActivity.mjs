const SYNCED_ROOT_SELECTOR = ".lyrics-lyricsContainer-SyncedLyrics";
const LYRIC_ROW_CLASS = "lyrics-lyricsContainer-LyricsLine";
const INTERACTIVE_TARGET = 'button, a[href], input, select, textarea, [role="button"], [contenteditable="true"]';
const ROW_ACTIVATION_KEYS = new Set(["Enter", " ", "Spacebar"]);
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Spacebar"]);
const BROWSING_BLUR_FADE = { duration: 320, easing: "ease-out" };
const MANUAL_SCROLL_IDLE_MS = 3000;

const isOnScreen = (rect, screenTop, screenHeight) =>
	rect.top < screenTop + screenHeight && rect.top + rect.height > screenTop;

// Manual scrolling moves the existing transformed lyric surface. A translated
// origin plus a spacer gives native scrolling room above and below the playhead
// without changing row widths, wrapping, gaps, or the fullscreen layout.
export function createSyncedLyricsScroller({
	container, onActiveChange, returnPositions, getAnchorRatio,
	hostEvents, player, createSpacer, scheduleTimer, cancelTimer, now,
	readFilter, prefersReducedMotion, readPosition, isPlaybackLine,
}) {
	const blurFades = new Map();
	let session = null;
	let idleTimer = null;
	let touchY = null;
	let disposed = false;
	const clearIdle = () => {
		if (idleTimer !== null) cancelTimer(idleTimer);
		idleTimer = null;
	};
	const cancelFades = () => {
		blurFades.forEach(fade => fade.cancel());
		blurFades.clear();
	};
	// The stylesheet removes the fade blur while browsing. Ease each line from the
	// blur it shows now to whatever the stylesheet gives it next: a keyframe
	// without an end value follows the line even when its blur index changes.
	// A CSS transition would also run on every line change during playback.
	const fadeBlur = (elements) => {
		if (prefersReducedMotion() || !container.closest(".blur-enabled")) return cancelFades();
		const contents = elements.flatMap(element => Array.from(element.children));
		const filters = contents.map(readFilter);
		// Sample interrupted fades first, then retire even the ones now off screen.
		cancelFades();
		contents.forEach((content, index) => {
			const from = filters[index] === "none" ? "blur(0px)" : filters[index];
			try {
				const fade = content.animate([{ filter: from, offset: 0 }], BROWSING_BLUR_FADE);
				fade.addEventListener("finish", () => {
					if (blurFades.get(content) === fade) blurFades.delete(content);
				}, { once: true });
				blurFades.set(content, fade);
			} catch {
				// The stylesheet still switches the blur, and scrolling must go on.
			}
		});
	};
	const finish = (animate = true, seekTime = null) => {
		clearIdle();
		if (!animate) {
			returnPositions.delete(container);
			cancelFades();
		}
		if (!session) return;
		const { root, spacer, rows } = session;
		if (animate) {
			// Save screen coordinates before releasing native scrolling. The normal
			// row animator consumes these after the new anchor/offset commit.
			const screenTop = container.getBoundingClientRect().top;
			const screenHeight = container.clientHeight;
			const elements = rows.map(({ element }) => element);
			const rects = elements.map(element => element.getBoundingClientRect());
			returnPositions.set(container, {
				positions: new Map(elements.map((element, index) => [element, rects[index].top])),
				seekTime, expiresAt: now() + 800, pending: true,
			});
			// Hidden lines pack closer on return. Measure the gap between the nearest
			// edges: either line can be taller than the viewport or have a vocal anchor.
			const time = seekTime ?? Math.round(readPosition());
			const target = Math.max(0, elements.findLastIndex(element => Number(element.dataset.lyricsSeekTime) <= time));
			let stacked = 0;
			const bottoms = rects.map(rect => stacked += rect.height);
			const start = bottoms[target] - rects[target].height - screenHeight;
			const end = bottoms[target] + screenHeight;
			fadeBlur(elements.filter((_, index) => {
				const rect = rects[index];
				if (!rect.height) return false;
				if (isOnScreen(rect, screenTop, screenHeight)) return true;
				if (bottoms[index] > start && bottoms[index] - rect.height < end) return true;
				// Playback rows can cross the screen or shift in with karaoke pre-centering.
				return isPlaybackLine?.(index - target);
			}));
		}
		session = null;
		root.style.removeProperty("translate");
		spacer.remove();
		container.classList.remove("scrolling-active");
		container.scrollTop = 0;
		if (!disposed) onActiveChange(false);
	};
	const extend = () => {
		clearIdle();
		if (touchY === null) idleTimer = scheduleTimer(() => finish(), MANUAL_SCROLL_IDLE_MS);
	};
	const begin = () => {
		if (session) return true;
		const root = container.querySelector(SYNCED_ROOT_SELECTOR);
		const screenHeight = container.clientHeight;
		if (!root || screenHeight === 0) return false;
		returnPositions.delete(container);
		// Freeze in-flight row motion before measuring; browsing starts exactly
		// where the user caught the surface, even during a line handoff.
		Array.from(root.children).forEach(element => element.getAnimations?.().forEach(animation => animation.pause()));
		const bounds = container.getBoundingClientRect();
		const rows = Array.from(root.children)
			.filter(element => element.classList.contains(LYRIC_ROW_CLASS) && element.textContent.trim())
			.map(element => {
				const rect = element.getBoundingClientRect();
				return {
					element, center: rect.top - bounds.top + rect.height / 2,
					onScreen: rect.height > 0 && isOnScreen(rect, bounds.top, screenHeight),
				};
			});
		if (!rows.length) return false;
		const anchor = screenHeight * getAnchorRatio(container);
		const origin = Math.max(0, anchor - rows[0].center);
		const maxScroll = origin + Math.max(0, rows.at(-1).center - anchor);
		const spacer = createSpacer();
		spacer.className = "lyrics-native-scroll-spacer";
		spacer.setAttribute("aria-hidden", "true");
		spacer.style.height = `${screenHeight + maxScroll}px`;
		// Read the blur before the writes below, so styles are not computed twice.
		fadeBlur(rows.flatMap(({ element, onScreen }) => onScreen ? [element] : []));
		root.style.translate = `0 ${origin}px`;
		container.appendChild(spacer);
		container.classList.add("scrolling-active");
		session = { root, spacer, origin, maxScroll, rows };
		container.scrollTop = origin;
		onActiveChange(true);
		return true;
	};
	const move = (delta) => {
		container.scrollTop = Math.max(0, Math.min(session.maxScroll, container.scrollTop + delta));
		extend();
	};
	const wheel = (event) => {
		if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
		if (!begin()) return;
		event.preventDefault();
		const unit = event.deltaMode === 2 ? container.clientHeight : event.deltaMode === 1 ? 40 : 1;
		move(event.deltaY * unit);
	};
	const scroll = () => {
		if (!session) return;
		const clamped = Math.max(0, Math.min(session.maxScroll, container.scrollTop));
		if (container.scrollTop !== clamped) container.scrollTop = clamped;
		extend();
	};
	const keydown = (event) => {
		if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === "Escape" && session) {
			event.preventDefault();
			event.stopPropagation();
			finish();
			return;
		}
		const interactive = event.target?.closest?.(INTERACTIVE_TARGET);
		const lyric = event.target?.closest?.("[data-lyrics-seek-time]");
		if (interactive && interactive !== lyric) return;
		// Focused lyric rows remain browsable; Enter/Space still activate the row.
		if (lyric && ROW_ACTIVATION_KEYS.has(event.key)) return;
		const page = container.clientHeight * 0.8;
		const delta = { ArrowUp: -80, ArrowDown: 80, PageUp: -page, PageDown: page,
			Home: -Infinity, End: Infinity, " ": event.shiftKey ? -page : page, Spacebar: event.shiftKey ? -page : page }[event.key];
		if (delta === undefined || !begin()) return;
		event.preventDefault();
		move(delta);
	};
	const touchstart = (event) => {
		if (event.touches.length !== 1) return;
		touchY = event.touches[0].clientY;
		clearIdle();
	};
	const touchmove = (event) => {
		if (touchY === null || event.touches.length !== 1) return;
		const nextY = event.touches[0].clientY;
		if (begin()) {
			event.preventDefault();
			move(touchY - nextY);
		}
		touchY = nextY;
	};
	const touchend = () => { touchY = null; if (session) extend(); };
	const reset = () => { touchY = null; finish(false); };
	const motionQuery = hostEvents.matchMedia?.("(prefers-reduced-motion: reduce)");
	const seek = () => finish();
	const selectLine = (event) => {
		if (event.type === "keydown" && !ROW_ACTIVATION_KEYS.has(event.key)) return;
		const row = event.target?.closest?.("[data-lyrics-seek-time]");
		if (row && container.contains(row)) finish(true, Number(row.dataset.lyricsSeekTime));
	};
	container.addEventListener("click", selectLine, true);
	container.addEventListener("keydown", selectLine, true);
	const listeners = { wheel, scroll, keydown, touchstart, touchmove, touchend, touchcancel: touchend };
	for (const [type, listener] of Object.entries(listeners)) {
		container.addEventListener(type, listener, { passive: type !== "wheel" && type !== "touchmove" && type !== "keydown" });
	}
	hostEvents.addEventListener("resize", reset);
	motionQuery?.addEventListener?.("change", cancelFades);
	player?.addEventListener?.("onseek", seek);
	player?.addEventListener?.("songchange", reset);
	return {
		finish,
		destroy() {
			disposed = true;
			finish(false);
			container.removeEventListener("click", selectLine, true);
			container.removeEventListener("keydown", selectLine, true);
			for (const [type, listener] of Object.entries(listeners)) container.removeEventListener(type, listener);
			hostEvents.removeEventListener("resize", reset);
			motionQuery?.removeEventListener?.("change", cancelFades);
			player?.removeEventListener?.("onseek", seek);
			player?.removeEventListener?.("songchange", reset);
		},
	};
}

// Expanded lyrics use native document geometry. Only direct navigation, a
// scrollbar drag, or its ensuing scroll events can suspend auto-follow.
function trackExpandedLyricsScrolling({
	container, hostEvents, player, onActiveChange, cancelAutoScroll, scheduleTimer, cancelTimer, now,
}) {
	let scrollbarPointerId = null;
	let idleTimer = null;
	let intentUntil = 0;
	let showsFoundLine = false;
	const clearTimer = () => {
		if (idleTimer !== null) cancelTimer(idleTimer);
		idleTimer = null;
	};
	const finish = () => {
		clearTimer();
		intentUntil = 0;
		showsFoundLine = false;
		onActiveChange(false);
	};
	const finishWhenIdle = () => {
		// No line is sung while the song is paused, so a found line stays on screen.
		if (showsFoundLine && player?.isPlaying?.() === false) idleTimer = scheduleTimer(finishWhenIdle, MANUAL_SCROLL_IDLE_MS);
		else finish();
	};
	const activate = () => {
		cancelAutoScroll(container);
		onActiveChange(true);
		clearTimer();
		idleTimer = scheduleTimer(finishWhenIdle, MANUAL_SCROLL_IDLE_MS);
	};
	const markIntent = () => { intentUntil = now() + 500; };
	const navigate = () => {
		showsFoundLine = false;
		markIntent();
		activate();
	};
	const scroll = () => {
		if (scrollbarPointerId !== null || now() < intentUntil) activate();
	};
	const pointerdown = (event) => {
		if (event.target !== container) return;
		const rect = container.getBoundingClientRect();
		const x = event.clientX - rect.left;
		const y = event.clientY - rect.top;
		const verticalGutter = Math.max(0, container.offsetWidth - container.clientWidth);
		const horizontalGutter = Math.max(0, container.offsetHeight - container.clientHeight);
		const inVerticalScrollbar = verticalGutter > 0 && (x < verticalGutter || x >= container.clientWidth);
		const inHorizontalScrollbar = horizontalGutter > 0 && y >= container.clientHeight;
		if (inVerticalScrollbar || inHorizontalScrollbar) {
			scrollbarPointerId = event.pointerId;
			markIntent();
		}
	};
	const releasePointer = (event) => {
		if (scrollbarPointerId === null || event.pointerId !== scrollbarPointerId) return;
		scrollbarPointerId = null;
		intentUntil = 0;
		activate();
	};
	const keydown = (event) => {
		if (!SCROLL_KEYS.has(event.key) || event.defaultPrevented) return;
		const target = event.target?.closest?.(INTERACTIVE_TARGET);
		if (target && target !== container) return;
		navigate();
	};

	const listeners = [
		[container, "wheel", navigate],
		[container, "touchmove", navigate],
		[container, "scroll", scroll],
		[container, "pointerdown", pointerdown],
		[container, "keydown", keydown],
		[hostEvents, "pointerup", releasePointer],
		[hostEvents, "pointercancel", releasePointer],
	];
	for (const [target, event, callback] of listeners) {
		target.addEventListener(event, callback, event === "keydown" ? undefined : { passive: true });
	}
	return {
		finish,
		browse() {
			navigate();
			showsFoundLine = true;
		},
		destroy() {
			for (const [target, event, callback] of listeners) target.removeEventListener(event, callback);
			cancelAutoScroll(container);
			clearTimer();
		},
	};
}

export function createLyricsScrollActivityHook({ react, getPlayer, getReturnPositions, ...environment }) {
	const { useCallback, useEffect, useRef, useState } = react;
	const useLayoutEffect = react.useLayoutEffect || useEffect;
	return function useScrollActivity({ container, lyricsId, preserveLayout, settingsRevision, readPosition }) {
		const controllerRef = useRef(null);
		const positionReader = useRef(readPosition);
		positionReader.current = readPosition;
		const [isScrolling, setIsScrolling] = useState(false);

		useLayoutEffect(() => {
			setIsScrolling(false);
			if (!container) return;
			const shared = { ...environment, container, player: getPlayer(), onActiveChange: setIsScrolling };
			const controller = preserveLayout
				? createSyncedLyricsScroller({
					...shared, readPosition: () => positionReader.current(), returnPositions: getReturnPositions(),
				})
				: trackExpandedLyricsScrolling(shared);
			controllerRef.current = controller;
			return () => {
				controller.destroy();
				if (controllerRef.current === controller) controllerRef.current = null;
			};
		}, [container, lyricsId, preserveLayout, settingsRevision]);

		const handleContainerClick = useCallback(() => {
			if (!preserveLayout && !isScrolling) return;
			if (controllerRef.current) controllerRef.current.finish();
			else if (isScrolling) setIsScrolling(false);
		}, [isScrolling, preserveLayout]);
		const beginBrowsing = useCallback(() => controllerRef.current?.browse?.(), []);
		return { isScrolling, handleContainerClick, beginBrowsing };
	};
}
