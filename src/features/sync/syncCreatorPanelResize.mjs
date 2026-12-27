const SOURCE_RAIL = { min: 190, max: 460, storageKey: 'ivLyrics:syncCreator:source-rail-width' };
const INSPECTOR_RAIL = { min: 250, max: 500, storageKey: 'ivLyrics:syncCreator:inspector-rail-width' };
// Until a width is chosen, smaller windows keep more room for the lyrics.
const getDefaultRailWidths = (workspaceWidth) => {
	if (workspaceWidth > 1200) return { source: 260, inspector: 340 };
	return workspaceWidth > 960 ? { source: 220, inspector: 280 } : { source: 205, inspector: 250 };
};
const CENTER_COLUMN = { min: 360, max: 560 };
const CONTENT_MARGIN = 14;
const RAIL_HANDLE_WIDTH = 9;
const TIMING_PANEL_MIN_HEIGHT = 110;
export const RESIZE_HANDLE_HEIGHT = 9;
// Matches the stage's min-height in sync-creator-workspace.css.
const STAGE_MIN_HEIGHT = 160;
const TIMING_PANEL_STORAGE_KEY = 'ivLyrics:syncCreator:timing-panel-height';
const TIMING_PANEL_COLLAPSED_KEY = 'ivLyrics:syncCreator:timing-panel-collapsed';
// In a lower window the open panel covers part of the lyrics, so it starts folded there until the user opens it.
const TIMING_PANEL_OPEN_WINDOW_HEIGHT = 900;
const KEYBOARD_STEP = 24;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const readStoredSize = (getStorage, key, min, max, fallback) => {
	try {
		const stored = Number(getStorage()?.getItem(key));
		return Number.isFinite(stored) && stored >= min ? Math.min(max, Math.round(stored)) : fallback;
	} catch {
		return fallback;
	}
};

const readTimingPanelCollapsed = (getStorage) => {
	let stored = null;
	try {
		stored = getStorage()?.getItem(TIMING_PANEL_COLLAPSED_KEY);
	} catch {}
	return stored === 'true' || (stored !== 'false' && globalThis.innerHeight < TIMING_PANEL_OPEN_WINDOW_HEIGHT);
};

const writeStored = (getStorage, key, value) => {
	try {
		if (value === null) getStorage()?.removeItem(key);
		else getStorage()?.setItem(key, String(value));
	} catch {
		// Resizing still works for this session when storage is unavailable.
	}
};

const releaseHandle = (event) => {
	const target = event.currentTarget;
	try {
		if (target?.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
	} catch {}
	// Pointer focus would keep the arrow keys away from line navigation.
	target?.blur?.();
};

// The width at which nothing in the panel is cut off. It depends on the song, language and font, so
// the panel is laid out at its smallest width and widened by whatever still sticks out.
export const measureSyncCreatorPanelMinWidth = (node, { min, max }) => {
	if (!node) return min;
	const previous = node.style.width;
	node.style.width = `${min}px`;
	const overflow = Math.max(...[node, ...node.children].map(element => element.scrollWidth - element.clientWidth));
	node.style.width = previous;
	return overflow > 0 ? Math.min(max, Math.ceil(min + overflow + CONTENT_MARGIN)) : min;
};

const DEFAULT_MIN_WIDTHS = { source: SOURCE_RAIL.min, inspector: INSPECTOR_RAIL.min, center: CENTER_COLUMN.min };

// Saved widths are preferences: contents that need more room widen a panel, and a narrow window
// shrinks the inspector first, then the source panel.
export function getSyncCreatorRailLayout(sourcePreference, inspectorPreference, workspaceWidth, showInspector, minWidths = DEFAULT_MIN_WIDTHS) {
	const available = Math.max(0, (workspaceWidth > 0 ? workspaceWidth : 1280) - RAIL_HANDLE_WIDTH * (showInspector ? 2 : 1));
	const sourceMin = minWidths.source;
	const inspectorMin = showInspector ? minWidths.inspector : 0;
	const railsMax = Math.max(sourceMin + inspectorMin, available - minWidths.center);
	let source = clamp(sourcePreference, sourceMin, SOURCE_RAIL.max);
	let inspector = showInspector ? clamp(inspectorPreference, inspectorMin, INSPECTOR_RAIL.max) : 0;
	inspector -= clamp(source + inspector - railsMax, 0, inspector - inspectorMin);
	source -= clamp(source + inspector - railsMax, 0, source - sourceMin);
	return {
		source,
		inspector,
		sourceMax: clamp(railsMax - inspector, sourceMin, SOURCE_RAIL.max),
		inspectorMax: showInspector ? clamp(railsMax - source, inspectorMin, INSPECTOR_RAIL.max) : 0,
	};
}

export function useSyncCreatorRailResize({ react, getStorage, getResizeObserver, showInspector }) {
	const { useState, useRef, useEffect } = react;
	const [widths, setWidths] = useState(() => ({
		source: readStoredSize(getStorage, SOURCE_RAIL.storageKey, SOURCE_RAIL.min, SOURCE_RAIL.max, null),
		inspector: readStoredSize(getStorage, INSPECTOR_RAIL.storageKey, INSPECTOR_RAIL.min, INSPECTOR_RAIL.max, null),
	}));
	const [workspaceWidth, setWorkspaceWidth] = useState(() => globalThis.innerWidth || 1280);
	const [minWidths, setMinWidths] = useState(DEFAULT_MIN_WIDTHS);
	const workspaceRef = useRef(null);
	const dragRef = useRef(null);
	useEffect(() => {
		const node = workspaceRef.current;
		if (!node) return undefined;
		const rails = {
			source: node.querySelector('.sync-creator-source-rail'),
			inspector: node.querySelector('.sync-creator-inspector-rail'),
		};
		const update = () => {
			const width = Math.round(node.clientWidth || 0);
			if (width <= 0) return;
			setWorkspaceWidth(width);
			const next = {
				source: measureSyncCreatorPanelMinWidth(rails.source, SOURCE_RAIL),
				inspector: measureSyncCreatorPanelMinWidth(rails.inspector, INSPECTOR_RAIL),
				center: measureSyncCreatorPanelMinWidth(node.querySelector('.sync-creator-editor-column'), CENTER_COLUMN),
			};
			setMinWidths(prev => Object.keys(next).every(key => prev[key] === next[key]) ? prev : next);
		};
		update();
		let frame = 0;
		const schedule = () => {
			frame ||= requestAnimationFrame(() => {
				frame = 0;
				update();
			});
		};
		const ResizeObserver = getResizeObserver();
		const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
		resizeObserver?.observe(node);
		// Only text and element changes can alter what fits; the editor column changes during playback and is not watched.
		const contentObserver = typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
		for (const rail of Object.values(rails)) {
			if (rail) contentObserver?.observe(rail, { childList: true, characterData: true, subtree: true });
		}
		return () => {
			cancelAnimationFrame(frame);
			resizeObserver?.disconnect();
			contentObserver?.disconnect();
		};
	}, [showInspector]);

	const defaults = getDefaultRailWidths(workspaceWidth);
	const layout = getSyncCreatorRailLayout(widths.source ?? defaults.source, widths.inspector ?? defaults.inspector, workspaceWidth, showInspector, minWidths);
	// Start from what is on screen, so a panel squeezed by a narrow window does not jump while the other is resized.
	const shownWidths = () => ({ source: layout.source, inspector: showInspector ? layout.inspector : widths.inspector });
	const getHandleProps = (side) => {
		const { storageKey } = side === 'source' ? SOURCE_RAIL : INSPECTOR_RAIL;
		const persist = (next) => writeStored(getStorage, storageKey, Math.round(next[side]));
		const min = minWidths[side];
		const max = side === 'source' ? layout.sourceMax : layout.inspectorMax;
		// The inspector grows as its handle moves left.
		const direction = side === 'source' ? 1 : -1;
		const getDrag = (event) => {
			const drag = dragRef.current;
			return drag && drag.side === side && drag.pointerId === event.pointerId ? drag : null;
		};
		const cancel = (event) => {
			const drag = getDrag(event);
			if (!drag) return;
			dragRef.current = null;
			releaseHandle(event);
			setWidths(drag.before);
		};
		return {
			'aria-orientation': 'vertical',
			'aria-valuemin': min,
			'aria-valuemax': Math.round(max),
			'aria-valuenow': Math.round(layout[side]),
			onPointerDown: (event) => {
				if (event.button !== 0) return;
				event.preventDefault();
				const start = shownWidths();
				dragRef.current = { side, pointerId: event.pointerId, startX: event.clientX, before: widths, start, max, next: null };
				event.currentTarget.setPointerCapture?.(event.pointerId);
			},
			onPointerMove: (event) => {
				const drag = getDrag(event);
				if (!drag) return;
				const width = clamp(drag.start[side] + direction * (event.clientX - drag.startX), min, drag.max);
				if (width === (drag.next || drag.start)[side]) return;
				drag.next = { ...drag.start, [side]: width };
				setWidths(drag.next);
			},
			onPointerUp: (event) => {
				const drag = getDrag(event);
				if (!drag) return;
				dragRef.current = null;
				releaseHandle(event);
				if (drag.next) persist(drag.next);
			},
			onPointerCancel: cancel,
			onLostPointerCapture: cancel,
			onKeyDown: (event) => {
				if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
				event.preventDefault();
				event.stopPropagation();
				const delta = (event.key === 'ArrowRight' ? 1 : -1) * direction * KEYBOARD_STEP;
				const next = { ...shownWidths(), [side]: clamp(layout[side] + delta, min, max) };
				setWidths(next);
				persist(next);
			},
		};
	};
	const columns = [`${Math.round(layout.source)}px`, `${RAIL_HANDLE_WIDTH}px`, 'minmax(0, 1fr)'];
	if (showInspector) columns.push(`${RAIL_HANDLE_WIDTH}px`, `${Math.round(layout.inspector)}px`);
	return { workspaceRef, gridTemplateColumns: columns.join(' '), getHandleProps };
}

// A null height keeps the panel as tall as its content, and a saved height never makes it shorter than that.
export function useSyncCreatorTimingPanelResize({ react, getStorage, getResizeObserver }) {
	const { useState, useRef, useEffect } = react;
	const [height, setHeight] = useState(() => readStoredSize(getStorage, TIMING_PANEL_STORAGE_KEY, TIMING_PANEL_MIN_HEIGHT, Infinity, null));
	const [collapsed, setCollapsed] = useState(() => readTimingPanelCollapsed(getStorage));
	const toggleCollapsed = () => {
		setCollapsed(!collapsed);
		writeStored(getStorage, TIMING_PANEL_COLLAPSED_KEY, !collapsed);
	};
	const panelRef = useRef(null);
	const dragRef = useRef(null);
	// Observed instead of measured while rendering, which would force a layout on every editor render.
	const sizeRef = useRef({ now: TIMING_PANEL_MIN_HEIGHT, min: TIMING_PANEL_MIN_HEIGHT, max: TIMING_PANEL_MIN_HEIGHT });
	const observedRef = useRef({ panel: null, observer: null });
	const measureMinHeight = () => {
		const content = panelRef.current?.querySelector('.sync-creator-timing-content');
		if (!content) return TIMING_PANEL_MIN_HEIGHT;
		const previous = content.style.minHeight;
		content.style.minHeight = '0';
		const natural = content.getBoundingClientRect().height;
		content.style.minHeight = previous;
		return Math.ceil(natural) + RESIZE_HANDLE_HEIGHT + 1;
	};
	const measure = (min = sizeRef.current.min) => {
		const panel = panelRef.current;
		const now = panel?.getBoundingClientRect().height || TIMING_PANEL_MIN_HEIGHT;
		// The stage gives up the space that the panel takes.
		const stage = panel?.parentElement?.querySelector('.sync-creator-stage')?.getBoundingClientRect().height || 0;
		const max = Math.max(TIMING_PANEL_MIN_HEIGHT, now + stage - STAGE_MIN_HEIGHT);
		sizeRef.current = { now, min: Math.min(min, max), max };
		return sizeRef.current;
	};
	useEffect(() => {
		const panel = panelRef.current;
		const observed = observedRef.current;
		if (observed.panel === panel) return;
		observed.observer?.disconnect();
		observed.panel = panel;
		observed.observer = null;
		const ResizeObserver = getResizeObserver();
		if (!panel || typeof ResizeObserver !== 'function') return;
		observed.observer = new ResizeObserver(() => {
			const { now, max } = measure();
			const handle = panel.querySelector('.sync-creator-timing-resize-handle');
			handle?.setAttribute('aria-valuenow', String(Math.round(now)));
			handle?.setAttribute('aria-valuemax', String(Math.round(max)));
		});
		observed.observer.observe(panel);
		const stage = panel.parentElement?.querySelector('.sync-creator-stage');
		if (stage) observed.observer.observe(stage);
	});
	useEffect(() => () => {
		observedRef.current.observer?.disconnect();
		observedRef.current = { panel: null, observer: null };
	}, []);

	const getDrag = (event) => dragRef.current?.pointerId === event.pointerId ? dragRef.current : null;
	const cancel = (event) => {
		const drag = getDrag(event);
		if (!drag) return;
		dragRef.current = null;
		releaseHandle(event);
		setHeight(drag.before);
	};
	const handleProps = {
		'aria-orientation': 'horizontal',
		'aria-valuemin': Math.round(sizeRef.current.min),
		'aria-valuemax': Math.round(sizeRef.current.max),
		'aria-valuenow': Math.round(height ?? sizeRef.current.now),
		onPointerDown: (event) => {
			if (event.button !== 0 || !panelRef.current) return;
			event.preventDefault();
			const { now, min, max } = measure(measureMinHeight());
			dragRef.current = { pointerId: event.pointerId, startY: event.clientY, before: height, start: now, min, max, next: null };
			event.currentTarget.setPointerCapture?.(event.pointerId);
		},
		onPointerMove: (event) => {
			const drag = getDrag(event);
			if (!drag) return;
			const next = clamp(drag.start + drag.startY - event.clientY, drag.min, drag.max);
			if (next === (drag.next ?? drag.start)) return;
			drag.next = next;
			setHeight(next);
		},
		onPointerUp: (event) => {
			const drag = getDrag(event);
			if (!drag) return;
			dragRef.current = null;
			releaseHandle(event);
			if (drag.next !== null) writeStored(getStorage, TIMING_PANEL_STORAGE_KEY, Math.round(drag.next));
		},
		onPointerCancel: cancel,
		onLostPointerCapture: cancel,
		onDoubleClick: () => {
			setHeight(null);
			writeStored(getStorage, TIMING_PANEL_STORAGE_KEY, null);
		},
		onKeyDown: (event) => {
			if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
			event.preventDefault();
			event.stopPropagation();
			const { now, min, max } = measure(measureMinHeight());
			const next = clamp(now + (event.key === 'ArrowUp' ? KEYBOARD_STEP : -KEYBOARD_STEP), min, max);
			setHeight(next);
			writeStored(getStorage, TIMING_PANEL_STORAGE_KEY, Math.round(next));
		},
	};
	return { panelRef, height, handleProps, collapsed, toggleCollapsed };
}

export const renderSyncCreatorResizeHandle = ({ react, styles: s, className, label, title = label, handleProps }) => {
	const vertical = handleProps['aria-orientation'] === 'vertical';
	return react.createElement('div', {
		className: `sync-creator-resize-handle ${className}`,
		style: vertical ? s.railResizeHandle : s.historyResizeHandle,
		role: 'separator',
		tabIndex: 0,
		'aria-label': label,
		title,
		...handleProps,
	}, react.createElement('span', { style: vertical ? s.railResizeGrip : s.historyResizeGrip, 'aria-hidden': true }));
};
