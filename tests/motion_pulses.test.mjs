import assert from "node:assert/strict";
import test from "node:test";
import { analysisPunches, punchOf, sungPunches } from "../src/features/motion/motionPulses.mjs";
import { pulsesInMs } from "../src/features/motion/motionLyricModel.mjs";

// A beat every 500 ms: a quiet intro (about 12 dB down), a verse (about 5 dB down) and a chorus
// whose beats alternate strong and weak, as the CD visualizer's analysis reports them (a strength
// follows the square root of the loudness).
const SECTIONS = [
	{ until: 20000, strength: () => 0.2 },
	{ until: 40000, strength: () => 0.3 },
	{ until: 60000, strength: (beat) => (beat % 2 ? 0.34 : 0.45) },
];
const song = () => {
	const times = [];
	const strengths = [];
	for (let time = 0, beat = 0; time < 60000; time += 500, beat += 1) {
		times.push(time);
		strengths.push(SECTIONS.find((section) => time < section.until).strength(beat));
	}
	return { times: Float64Array.from(times), strengths: Float32Array.from(strengths) };
};
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const between = ({ times }, punches, from, to) => Array.from(punches).filter((_, index) => times[index] >= from && times[index] < to);

test("analysed beats punch by the energy around them: a quiet intro is still, a chorus hits full", () => {
	const pulses = song();
	const punches = analysisPunches(pulses.times, pulses.strengths);
	assert.equal(punches.length, pulses.times.length);
	// Away from the sections' edges (the energy window spans 2 s either side).
	const intro = between(pulses, punches, 0, 17500);
	const verse = between(pulses, punches, 22500, 37500);
	const chorus = between(pulses, punches, 42500, 60000);
	assert.ok(Math.max(...intro) === 0, "the quiet intro does not punch");
	assert.ok(mean(verse) > 0.3 && mean(verse) < mean(chorus), "the verse punches, less than the chorus");
	assert.ok(Math.max(...chorus) > 0.95, "the chorus's strong beats punch fully");
	assert.ok(mean(chorus) > 0.8);
	// The strong beats of the chorus punch harder than its weak ones.
	const strong = between(pulses, punches, 42500, 60000).filter((_, index) => index % 2 === 1);
	const weak = between(pulses, punches, 42500, 60000).filter((_, index) => index % 2 === 0);
	assert.ok(mean(strong) > mean(weak) * 1.15);
	// Mastering loudness does not matter: the same song 6 dB louder punches the same.
	const louder = analysisPunches(pulses.times, pulses.strengths.map((value) => Math.min(1, value * 1.41)));
	punches.forEach((value, index) => assert.ok(Math.abs(value - louder[index]) < 0.02, "beat " + index));
	// Changes ramp in rather than switching on a single beat.
	const ramp = between(pulses, punches, 18000, 26000);
	assert.ok(ramp.some((value) => value > 0.02 && value < mean(verse)), "the verse fades in");
	assert.deepEqual(Array.from(analysisPunches(new Float64Array(), new Float32Array())), []);
});

test("the analysis's pulses carry their punches beside the strengths the structure reads", () => {
	const pulses = song();
	const analysis = { pulses: { times: Array.from(pulses.times, (time) => time / 1000), strengths: Array.from(pulses.strengths) } };
	const inMs = pulsesInMs(analysis);
	assert.equal(inMs.source, "analysis");
	assert.deepEqual(Array.from(inMs.times), Array.from(pulses.times));
	assert.deepEqual(Array.from(inMs.strengths), Array.from(pulses.strengths), "the tempo, beat grid and downbeats keep reading the strengths");
	assert.deepEqual(Array.from(inMs.punches), Array.from(analysisPunches(inMs.times, inMs.strengths)));
	assert.equal(punchOf(inMs, 0), 0);
	assert.equal(punchOf({ times: [0], strengths: Float32Array.of(0.4) }, 0), Math.fround(0.4), "older pulses punch by strength");
	assert.equal(punchOf(null, 3), 0);
});

test("beats found in the singing punch while lines are sung, by how much is sung, and not in the silence around the song", () => {
	const times = Float64Array.from({ length: 80 }, (_, index) => -4000 + index * 500);
	const strengths = Float32Array.from(times, (_, index) => (index % 4 ? 0.55 : 1));
	const lines = [{ start: 2000, end: 6000 }, { start: 10000, end: 14000 }, { start: 13000, end: 18000 }];
	const punches = sungPunches(times, strengths, lines, [0, 1, 0.5]);
	const at = (time) => punches[Array.from(times).indexOf(time)];
	assert.equal(at(-2000), 0, "before the first line (the grid's lead-in)");
	assert.equal(at(1500), 0);
	assert.equal(at(30000), 0, "after the last line (the grid runs on for bars)");
	assert.equal(at(2000), 1 * 0.5, "a downbeat in the quietest line punches half as hard");
	assert.ok(Math.abs(at(8000) - 0.6) < 1e-6, "between lines the beat goes on, softer");
	assert.equal(at(12000), 1, "a downbeat in the busiest line punches fully");
	assert.ok(Math.abs(at(13500) - 0.55) < 1e-6, "overlapping lines (duets) punch by the busier one");
	assert.deepEqual(Array.from(sungPunches(times, strengths, [], [])), Array.from(times, () => 0));
});
