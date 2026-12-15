import { clamp01 } from "./motionMath.mjs";

// How hard each beat may punch the picture: the camera's kick, the
// background's zoom, words and motifs throbbing (pose.beat) and the
// interludes' beat scenes. The pulses keep their times and strengths for
// what reads the music's structure (the tempo, the beat grid, downbeats);
// `punches` (one per beat, 0 to 1) is what moves on screen.

// The energy around a beat: the beats within this many ms either side.
const ENERGY_WINDOW_MS = 2000;
// Energy below this share of the song's loud passages punches not at all,
// from the upper share up fully. An analysed beat's strength follows the
// square root of its loudness (a share of 10^(-dB/40)): a passage 10 dB
// quieter than the loud ones does not punch, 6 dB about half, 2 dB fully.
const QUIET_SHARE = 0.55;
const FULL_SHARE = 0.9;
// Beats found in the singing (no analysis): how hard they punch between lines.
const BETWEEN_LINES = 0.6;
// A beat this close to a line (ms) belongs to it (the pickup, the last word ringing out).
const LINE_MARGIN_MS = 250;

const smoothstep = (low, high, value) => {
	const t = clamp01((value - low) / (high - low));
	return t * t * (3 - 2 * t);
};

const upperLevel = (values, count) => {
	if (!count) return 0;
	const sorted = Array.from({ length: count }, (_, index) => values[index]).sort((a, b) => a - b);
	return sorted[Math.min(count - 1, Math.round((count - 1) * 0.9))];
};

/**
 * Analysed beats (the CD visualizer's analysis): each beat's loudness against
 * the song's loud beats, gated by the energy around it against the song's
 * loud passages. A quiet intro, verse or breakdown stops pulsing and a chorus
 * hits full however loud the song was mastered.
 */
export const analysisPunches = (times, strengths) => {
	const count = Math.min(times?.length || 0, strengths?.length || 0);
	const punches = new Float32Array(count);
	if (!count) return punches;
	const energies = new Float32Array(count);
	let low = 0;
	let high = 0;
	let sum = 0;
	for (let index = 0; index < count; index += 1) {
		const time = times[index];
		while (high < count && times[high] <= time + ENERGY_WINDOW_MS) sum += strengths[high++];
		while (times[low] < time - ENERGY_WINDOW_MS) sum -= strengths[low++];
		energies[index] = sum / Math.max(1, high - low);
	}
	const loudBeat = Math.max(0.05, upperLevel(strengths, count));
	const loudPassage = Math.max(0.05, upperLevel(energies, count));
	for (let index = 0; index < count; index += 1) {
		punches[index] = Math.min(1, strengths[index] / loudBeat) * smoothstep(QUIET_SHARE, FULL_SHARE, energies[index] / loudPassage);
	}
	return punches;
};

/**
 * Beats found in the singing (no analysis; the beat grid runs from before the
 * first word to well after the last): while a line is sung by that line's
 * energy (its rank among the song's lines, lineEnergies), softer between
 * lines, and not before the first line or after the last (silence, a fade).
 */
export const sungPunches = (times, strengths, lines, energies = []) => {
	const count = Math.min(times?.length || 0, strengths?.length || 0);
	const punches = new Float32Array(count);
	const sung = (Array.isArray(lines) ? lines : [])
		.map((line, index) => ({ start: line?.start, end: line?.end, energy: Number.isFinite(energies[index]) ? energies[index] : 0.5 }))
		.filter((line) => Number.isFinite(line.start) && Number.isFinite(line.end) && line.end >= line.start)
		.sort((a, b) => a.start - b.start);
	if (!count || !sung.length) return punches;
	const first = sung[0].start - LINE_MARGIN_MS;
	const last = Math.max(...sung.map((line) => line.end)) + LINE_MARGIN_MS;
	let next = 0;
	const open = [];
	for (let index = 0; index < count; index += 1) {
		const time = times[index];
		if (time < first || time > last) continue;
		// The lines around this beat (lines can overlap: duets, backing vocals).
		while (next < sung.length && sung[next].start - LINE_MARGIN_MS <= time) open.push(sung[next++]);
		for (let at = open.length - 1; at >= 0; at -= 1) if (open[at].end + LINE_MARGIN_MS < time) open.splice(at, 1);
		const energy = open.length ? Math.max(...open.map((line) => line.energy)) : null;
		punches[index] = strengths[index] * (energy === null ? BETWEEN_LINES : 0.5 + 0.5 * energy);
	}
	return punches;
};

/** The punch of beat index (pulses without punches, from older plans or add-ons, punch by strength). */
export const punchOf = (pulses, index) => {
	const value = (pulses?.punches || pulses?.strengths)?.[index];
	return Number.isFinite(value) ? value : 0;
};
