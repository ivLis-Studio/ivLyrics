import { round } from "./motionMath.mjs";

export const applyFont = (element, spec) => {
	element.style.fontFamily = spec.family;
	element.style.fontWeight = String(spec.weight);
	element.style.fontStyle = spec.style;
	if (spec.spacing) element.style.letterSpacing = spec.spacing + "em";
};
// Accents drawn with an extra element behind or around the emphasised word.
export const BOX_ACCENTS = new Set(["underline", "mark", "stamp", "bracket"]);
export const SVG_NS = "http://www.w3.org/2000/svg";
// A hand-drawn loop around a word, in a unit box: it overshoots its start like a pen stroke.
const LOOP_PATH = [
	["M", 0.05, 0.6], ["C", 0.0, 0.24, 0.32, 0.03, 0.58, 0.04], ["C", 0.88, 0.05, 1.03, 0.3, 0.97, 0.6],
	["C", 0.92, 0.9, 0.5, 1.02, 0.24, 0.94], ["C", 0.0, 0.86, -0.03, 0.48, 0.16, 0.26],
];

const createAccentStroke = (document, width, height, stroke, className, d) => {
	const svg = document.createElementNS(SVG_NS, "svg");
	svg.setAttribute("class", className);
	const w = round(width);
	const h = round(height);
	svg.setAttribute("viewBox", "0 0 " + w + " " + h);
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("focusable", "false");
	svg.style.width = w + "px";
	svg.style.height = h + "px";
	const path = document.createElementNS(SVG_NS, "path");
	path.setAttribute("d", d);
	path.setAttribute("pathLength", "1");
	path.setAttribute("stroke-width", String(round(stroke, 2)));
	svg.appendChild(path);
	return svg;
};

/** The loop of the "circle" accent, sized to a word. */
export const createLoop = (document, width, height, stroke) => {
	const d = LOOP_PATH.map(([command, ...points]) => command + points.map((value, index) => round(value * (index % 2 ? height : width))).join(" ")).join(" ");
	return createAccentStroke(document, width, height, stroke, "ivlyrics-motion-loop", d);
};

/** The squiggle of the "scribble" accent: a pen line wobbling under a word. */
export const createScribble = (document, width, height, stroke) => {
	const waves = Math.max(3, Math.round(width / (height * 1.5)));
	const step = width / waves;
	let d = "M0 " + round(height * 0.5);
	for (let index = 0; index < waves; index += 1) {
		d += " Q" + round(step * (index + 0.5)) + " " + round(index % 2 ? height * 1.05 : -height * 0.05) + " " + round(step * (index + 1)) + " " + round(height * 0.5);
	}
	return createAccentStroke(document, width, height, stroke, "ivlyrics-motion-loop is-scribble", d);
};

const SVG_FILTER_UNITS = Object.freeze({ x: "-0.1", y: "-0.3", width: "1.2", height: "1.6" });
let engineSerial = 0;

/**
 * Builds SVG rings by widening and hollowing the filled glyphs. Using the
 * glyphs' alpha avoids tracing their overlapping inner contours.
 * The child holds the ring while its parent moves and fades. Large static
 * copies can use a CSS text mask where supported. Setting shapedOutlines
 * to false falls back to the text stroke.
 */
export const createOutlines = (document, defs, shapedOutlines) => {
	if (!defs || shapedOutlines === false || typeof document?.createElementNS !== "function") return () => "";
	// WebKit rasterises large SVG morphology layers again while the camera zooms or blurs, so
	// the WKWebView host (its webkit.messageHandlers bridge) draws large static outlines with
	// the text mask in motion-lyrics.css. Chromium accepts that CSS too, but its rings don't
	// stall, so Spicetify and the Android WebView keep the exact SVG rings.
	const webkitBridge = document.defaultView?.webkit?.messageHandlers?.ivLyricsMotion;
	if (typeof webkitBridge?.postMessage === "function") defs.parentElement?.classList.add("has-text-outline-mask");
	engineSerial += 1;
	const prefix = "ivlyrics-motion-ring-" + engineSerial + "-";
	const filters = new Map();
	const node = (name, attributes) => {
		const element = document.createElementNS(SVG_NS, name);
		for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
		return element;
	};
	/** The filter for an outline half this wide (CSS px of the element) either side of the letters' edge. */
	return (half) => {
		const radius = Math.max(0.5, Math.round(half * 4) / 4);
		let id = filters.get(radius);
		if (!id) {
			id = prefix + filters.size;
			const filter = node("filter", { id, ...SVG_FILTER_UNITS, "color-interpolation-filters": "sRGB" });
			filter.appendChild(node("feMorphology", { in: "SourceGraphic", operator: "dilate", radius, result: "outer" }));
			filter.appendChild(node("feMorphology", { in: "SourceAlpha", operator: "erode", radius, result: "inner" }));
			filter.appendChild(node("feComposite", { in: "outer", in2: "inner", operator: "out" }));
			defs.appendChild(filter);
			filters.set(radius, id);
		}
		return "url(#" + id + ")";
	};
};

/**
 * Where an outlined element's content goes: a child the filter hollows
 * (its colour is the outline's, style.css), or without a filter the element
 * itself, which style.css strokes.
 */
export const outlineHolder = (document, element, filter) => {
	if (!filter) return element;
	element.classList.add("is-shaped");
	const shape = document.createElement("span");
	shape.className = "ivlyrics-motion-shape";
	// A variable, so style.css can add to the filter (the neon accent's glow).
	shape.style.setProperty("--iv-motion-ring", filter);
	element.appendChild(shape);
	return shape;
};

/** Sets an outline's text (see outlineHolder); returns the node to write later text into. */
export const setOutlineText = (document, element, text, filter) => {
	const holder = outlineHolder(document, element, filter);
	holder.textContent = text;
	return holder;
};
