const CREDIT_HEIGHT_PROPERTY = "--iv-lyrics-credit-height";

// In a portrait window the bar at the bottom edge ends above the credit. How
// many lines the credit takes depends on the names in it and on the window.
export function observeCreditHeight(footer, { ResizeObserver }) {
	const page = footer?.closest?.(".lyrics-lyricsContainer-LyricsContainer");
	if (!page || typeof ResizeObserver !== "function") return undefined;
	const observer = new ResizeObserver(() => {
		const height = `${footer.offsetHeight}px`;
		if (page.style.getPropertyValue(CREDIT_HEIGHT_PROPERTY) !== height) page.style.setProperty(CREDIT_HEIGHT_PROPERTY, height);
	});
	observer.observe(footer);
	return () => {
		observer.disconnect();
		page.style.removeProperty(CREDIT_HEIGHT_PROPERTY);
	};
}
