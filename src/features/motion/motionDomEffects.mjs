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
 * Outlines drawn round each word's shape: the text filled, widened and
 * hollowed by an SVG filter (half the width outside the letters, half
 * inside, like the stroke it replaces). A text stroke also traces every
 * contour inside the letters where a variable face's parts overlap (Hangul
 * in Pretendard, Han in Noto Sans TC and JP, even their single-weight
 * files), which reads as a broken wireframe. Every hollow text uses this
 * (waiting lines, echoes, word walls, trails, the outline and neon accents,
 * the interludes' outlined rows and digits), on the desktop and in the
 * phones' WebViews alike. ivLyricsMotionConfig.shapedOutlines === false
 * falls back to the stroke (style.css).
 *
 * The filter sits on a child (outlineHolder) whose parent is a layer of its
 * own (style.css: will-change, or a 3D-placed word, fill or echo), so it
 * runs once when the text is drawn, not on every frame the parent moves,
 * fades or throbs.
 */
export const createOutlines = (document, defs, shapedOutlines) => {
	if (!defs || shapedOutlines === false || typeof document?.createElementNS !== "function") return () => "";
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
