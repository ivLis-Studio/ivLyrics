/**
 * Shrinks a line that is wider than the stage so its first and last characters
 * stay in view. Recording drags across one row, so the line does not wrap.
 * A transform leaves the measured sizes alone, and pointer hit testing follows it.
 */
export function useSyncCreatorLineFit({ react, getResizeObserver }) {
	const { useCallback, useRef } = react;
	const observerRef = useRef(null);
	return useCallback((line) => {
		observerRef.current?.disconnect();
		observerRef.current = null;
		const frame = line?.parentElement;
		if (!frame) return;
		const fit = () => {
			const available = frame.clientWidth;
			const width = line.offsetWidth;
			line.style.transform = available > 0 && width > available ? `scale(${available / width})` : '';
		};
		fit();
		const ResizeObserver = getResizeObserver();
		if (typeof ResizeObserver !== 'function') return;
		observerRef.current = new ResizeObserver(fit);
		observerRef.current.observe(frame);
		observerRef.current.observe(line);
	}, []);
}
