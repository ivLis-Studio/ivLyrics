import { createSpeakerColors } from "#ivlyrics/lyrics/speakerColors.mjs";
import { readableLyricColor } from "./motionPalette.mjs";

const defaults = createSpeakerColors({ getVisualSettings: () => null, getStorage: () => null });
const speakerOf = row => [row?.speaker, row?.["speaker-color"], row?.["speaker-fallback"]];
export const inlineSpeakerOf = syllable => [
	syllable.styleSpeaker, syllable.styleSpeakerColor, syllable.styleSpeakerFallback,
];

export function createMotionLyricColors(lyrics, speakers = defaults) {
	const customColors = new Map();
	const readable = new Map();
	const keyOf = ({ speaker, effectiveSpeaker }) => speaker + ":" + effectiveSpeaker;
	const remember = (metadata) => {
		const presentation = speakers.getPresentation(...metadata);
		const color = presentation.creatorColor;
		if (!color) return;
		const key = keyOf(presentation);
		const first = customColors.get(key);
		// The generic CUSTOM label can refer to several different singer colours.
		customColors.set(key, first === undefined || first === color ? color : null);
	};
	for (const line of lyrics) {
		const backing = Array.isArray(line?.vocals?.background) ? line.vocals.background : [];
		for (const voice of [line, line?.vocals?.lead, ...backing]) {
			if (!voice) continue;
			remember(speakerOf(voice));
			for (const syllable of Array.isArray(voice.syllables) ? voice.syllables : []) {
				if (syllable?.inlineStyle === true) remember(inlineSpeakerOf(syllable));
			}
		}
	}
	const resolve = (metadata) => {
		if (!metadata[0]) return null;
		const presentation = speakers.getPresentation(...metadata);
		const color = presentation.creatorColor || customColors.get(keyOf(presentation)) || presentation.color;
		if (!color) return null;
		if (!readable.has(color)) readable.set(color, readableLyricColor(color));
		return readable.get(color);
	};
	return {
		row: (row, parent) => {
			const metadata = speakerOf(row);
			const inherited = speakerOf(parent);
			if (!metadata[0]) return resolve(inherited);
			if (parent && speakers.normalizeSpeaker(metadata[0]) === speakers.normalizeSpeaker(inherited[0])) {
				return resolve([metadata[0], metadata[1] || inherited[1], metadata[2] || inherited[2]]);
			}
			return resolve(metadata);
		},
		inline: syllable => syllable?.inlineStyle === true ? resolve(inlineSpeakerOf(syllable)) : null,
	};
}
