import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCulturalAnnotationsResult } from "#ivlyrics/providers/ai/culturalAnnotations.mjs";

const readNote = note => normalizeCulturalAnnotationsResult(
	{ annotations: [{ lineIndex: 0, expression: "word", note }] }, [{ lineIndex: 0, text: "a word" }], "fixture",
).annotations[0].note;

test("a cultural note is cut after its first sentence, not after an abbreviation", () => {
	for (const [note, expected] of [
		["St. Valentine's Day is a U.S. holiday. More text.", "St. Valentine's Day is a U.S. holiday."],
		["Refers to Mr. Rogers, a TV host! Second.", "Refers to Mr. Rogers, a TV host!"],
		["Feste wie z. B. das Oktoberfest bzw. die Wiesn. Mehr.", "Feste wie z. B. das Oktoberfest bzw. die Wiesn."],
		["수능은 11월에 보는 대학 입학 시험이다. 다음 문장.", "수능은 11월에 보는 대학 입학 시험이다."],
		["花見は春に桜を見る習慣です。 次の文。", "花見は春に桜を見る習慣です。"],
		["One sentence without an end", "One sentence without an end"],
	]) assert.equal(readNote(note), expected);
	assert.match(readNote("The Sun. " + "a ".repeat(60)), /…$/, "a short capitalised word at the end only lets the note run on");
});
