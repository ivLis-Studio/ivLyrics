import assert from "node:assert/strict";
import { test } from "node:test";

import { extractYouTubeVideoId } from "../src/features/video/youtubeVideoMetadata.mjs";

const ID = "dQw4w9WgXcQ";

test("every common YouTube link format gives its video ID", () => {
	for (const link of [
		ID,
		` ${ID}\n`,
		`https://www.youtube.com/watch?v=${ID}`,
		`https://www.youtube.com/watch?v=${ID}&t=30s`,
		`https://www.youtube.com/watch?app=desktop&v=${ID}`,
		`https://www.youtube.com/watch?list=PL1234567890&index=2&v=${ID}`,
		`https://music.youtube.com/watch?v=${ID}`,
		`https://m.youtube.com/watch?feature=share&v=${ID}`,
		`https://youtu.be/${ID}?si=abc`,
		`https://www.youtube.com/embed/${ID}`,
		`https://www.youtube.com/shorts/${ID}`,
		`https://www.youtube.com/live/${ID}?si=abc`,
		`https://www.youtube.com/v/${ID}`,
	]) assert.equal(extractYouTubeVideoId(link), ID, link);
});

test("links without a video ID are rejected", () => {
	for (const link of [
		"", null, "not a link", "https://www.youtube.com/playlist?list=PL12345678901",
		`https://www.youtube.com/watch?list=PL1&nov=${ID}`, `https://example.com/watch?v=${ID}`,
	]) assert.equal(extractYouTubeVideoId(link), null, String(link));
});
