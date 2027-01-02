import { readOverlaySendersFixture } from "./fixtures/legacy-page-source.mjs";
import { bundleInitializer } from "./fixtures/initializer-bundle.mjs";
import { getTranslationSourceCacheHash } from "#ivlyrics/lyrics/translationPresentation.mjs";
import { getMountedLyricsPage } from "#ivlyrics/spicetify/lyricsPageEffects.mjs";
import { getRuntimeService } from "#ivlyrics/spicetify/runtimeServices.mjs";
import { getTrackSyncOffsetStore } from "#ivlyrics/core/trackSyncOffsetRuntime.mjs";
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { createOverlayOffsetResolver } from '../src/features/overlay/overlayOffsets.mjs';
import { createPronunciationTimingClient } from '../src/lyrics/createPronunciationTimingClient.mjs';
import { resolveSpotifyImageUrl } from '../src/features/overlay/overlayPresentationHost.mjs';
import { trimFullscreenTitle } from '../src/features/fullscreen/fullscreenTrackMetadata.mjs';

const source = readFileSync(new URL('../src/lyrics/LyricsService.js', import.meta.url), 'utf8');
const section = (text, from, to) => {
	const start = text.indexOf(from), end = text.indexOf(to, start + from.length);
	assert.ok(start >= 0 && end > start, `missing production section: ${from}`);
	return text.slice(start, end);
};
const clone = value => JSON.parse(JSON.stringify(value));
const freeze = value => {
	if (value && typeof value === 'object') {
		Object.values(value).forEach(freeze);
		Object.freeze(value);
	}
	return value;
};
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise(resolve => setImmediate(resolve)); };
const deferred = () => {
	let resolve;
	const promise = new Promise(done => { resolve = done; });
	return { promise, resolve };
};
const trimKey = 'ivLyrics:overlay-trim-metadata';
const uri = 'spotify:track:current';
const track = () => ({ uri, title: 'Song (feat. Guest) [Live] - 2020 Remaster', artist: 'Artist (Band) [Guest] - Live' });
const lyrics = () => [{ startTime: 1000, endTime: 2000, text: 'Original lyric', phoneticText: 'Pronunciation', text2: 'Translation',
	syllables: [{ startTime: 1000, endTime: 2000, text: 'Original lyric' }] }];
const presentation = freeze({ provider: 'fixture', displayMode1: 'romaji', displayMode2: 'translated' });

// Use the shipping sender, queue, mapping and worker callback. Only browser
// surfaces, timers and HTTP responses are controlled, as in lifecycle tests.
function load({ persisted = false, initialValues = [] } = {}) {
	const values = new Map([['ivLyrics:visual:lyrics-helper-enabled', 'true'], ...initialValues]), timers = new Map(), workers = [], requests = [];
	let nextId = 0;
	let djNarration = false;
	let transport = () => ({ ok: true, text: async () => '' });
	const surface = () => {
		const listeners = new Map();
		return {
			addEventListener(type, fn) { const set = listeners.get(type) || new Set(); set.add(fn); listeners.set(type, set); },
			removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
			dispatchEvent(event) { for (const fn of [...(listeners.get(event.type) || [])]) fn(event); },
		};
	};
	const window = surface(), document = surface(), player = surface();
	window.TrackSyncDB = { getOffset: async () => 0 };
	document.visibilityState = 'visible';
	document.getElementById = () => null;
	window.CONFIG = { visual: { delay: 0, 'fullscreen-hide-overlay': false, 'fullscreen-trim-title': false } };
	const metadata = freeze({ title: track().title, artist_name: track().artist, album_title: 'Album (Original)', image_url: 'spotify:image:cover' });
	player.data = { item: { uri, name: track().title, metadata } };
	player.getDuration = () => 180000;
	player.isPlaying = () => false;
	const queueMetadata = freeze({ title: 'Next (Live) - Bonus', artist_name: 'Next Artist [Guest]', image_url: 'spotify:image:next' });
	const queue = { nextTracks: [{ contextTrack: { metadata: queueMetadata } }] };
	if (persisted) window.ivLyricsStoragePersistence = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
	const schedule = (fn, ms) => { const id = ++nextId; timers.set(id, { fn, ms }); return id; };
	const context = vm.createContext({
        getMountedLyricsPage, getRuntimeService, getTrackSyncOffsetStore, getTranslationSourceCacheHash,
    createOverlayOffsetResolver,
		window, document, Blob, URL: { createObjectURL: () => 'blob:worker', revokeObjectURL() {} },
		Worker: class { constructor() { workers.push(this); } postMessage() {} terminate() { this.terminated = true; } },
		Spicetify: { Player: player, Queue: queue, LocalStorage: { get: key => values.get(key), set: (key, value) => values.set(key, value) } },
		CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options?.detail; } },
		setTimeout: schedule, setInterval: schedule, clearTimeout: id => timers.delete(id), clearInterval: id => timers.delete(id),
		Utils: {
			getPlayerPlaybackSnapshot: () => ({ uri: player.data.item.uri, position: 1250, duration: 180000, djNarration }),
			resolveStablePlaybackTrack: () => player.data.item,
		},
		helperDebug: () => {},
		console: { error() {}, warn() {}, log() {} },
		getOverlayProgressIsPlaying: () => player.isPlaying(), resolveSpotifyImageUrl,
		fullscreenTrim: trimFullscreenTitle,
		AbortSignal: { timeout: ms => ({ timeout: ms }) },
		fetch: (url, options) => {
			const request = { url, endpoint: new URL(url).pathname, port: new URL(url).port, method: options.method,
				payload: options.body ? JSON.parse(options.body) : null };
			requests.push(request);
			return Promise.resolve(transport(request));
		},
	});
	vm.runInContext([
		section(source, '    const getOverlaySyncOffset =', '    const { OverlaySender, lyricsHelperSender }'),
		'globalThis.getOverlaySyncOffset = getOverlaySyncOffset;',
		readOverlaySendersFixture(),
	].join('\n'), context);
	const [overlay, helper] = context.senders;
	window.OverlaySender = overlay;
	window.lyricsHelperSender = helper;
	overlay.init();
	helper.init();
	// Both receivers answer their startup probe; senders deliver only then.
	overlay.isConnected = true;
	helper.isConnected = true;
	// Finish the connection recovery they schedule; nothing is cached yet.
	for (const [id, timer] of [...timers]) {
		timers.delete(id);
		timer.fn();
	}
	return {
		overlay, helper, context, window, player, values, workers, requests, timers, metadata, queueMetadata,
		setTransport: fn => { transport = fn; },
		setNarration: value => { djNarration = value; },
		packets: (endpoint = '/lyrics') => requests.filter(request => request.endpoint === endpoint),
		runTimer: ms => {
			const entry = [...timers].find(([, timer]) => timer.ms === ms);
			assert.ok(entry, `expected a ${ms}ms timer`);
			timers.delete(entry[0]);
			entry[1].fn();
		},
		dispose: () => { overlay.destroy(); helper.destroy(); },
	};
}

test('an HTTP response from the lyric packet cannot acknowledge narration on the same URI', async () => {
	const h = load(), first = deferred();
	h.setTransport(request => request.endpoint === '/lyrics' && h.packets().length === 1
		? first.promise
		: { ok: true, text: async () => '' });
	const sendingSong = h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	await flush();
	assert.equal(h.packets().length, 1);
	h.setNarration(true);
	await h.overlay.sendLyrics({ uri, title: 'Spotify DJ', duration: 2500, isDjNarration: true }, [], true, 'dj-narration');
	assert.equal(h.packets().length, 1);
	await h.overlay.sendLyrics(track(), lyrics(), true, 'late-song');
	first.resolve({ ok: true, text: async () => '' });
	await sendingSong;
	assert.equal(h.packets().length, 2);
	assert.equal(h.packets().at(-1).payload.track.title, 'Spotify DJ');
	assert.equal(h.packets().at(-1).payload.track.duration, 2500);
	assert.deepEqual(h.packets().at(-1).payload.lyrics, []);
	assert.equal(h.overlay.lastDeliveredIsDjNarration, true);

	h.setNarration(false);
	await h.overlay.sendLyrics(track(), lyrics());
	assert.equal(h.packets().length, 3);
	assert.equal(h.packets().at(-1).payload.lyrics.length, 1);
	assert.equal(h.overlay.lastDeliveredIsDjNarration, false);
	h.dispose();
});

test('overlay metadata simplification is off by default and independent of fullscreen preferences', async () => {
	for (const fullscreen of [false, true]) {
		const h = load({ initialValues: [['ivLyrics:visual:fullscreen-trim-title', String(fullscreen)]] });
		h.window.CONFIG.visual['fullscreen-trim-title'] = fullscreen;
		assert.equal(h.overlay.trimMetadata, false);
		await h.overlay.sendLyrics(track(), lyrics());
		assert.equal(h.packets()[0].payload.track.title, track().title);
		assert.equal(h.packets()[0].payload.track.artist, track().artist);
		assert.equal(h.values.has(trimKey), false);
		h.dispose();
	}
});

test('persisted setting uses its own key through both storage adapters and survives sender reload', async () => {
	for (const persisted of [false, true]) {
		const h = load({ persisted });
		h.overlay.trimMetadata = true;
		assert.equal(h.values.get(trimKey), 'true');
		assert.equal(h.values.has('ivLyrics:visual:fullscreen-trim-title'), false);
		const reopened = load({ persisted, initialValues: [...h.values] });
		assert.equal(reopened.overlay.trimMetadata, true);
		await reopened.overlay.sendLyrics(track(), lyrics());
		assert.equal(reopened.packets()[0].payload.track.title, 'Song');
		reopened.overlay.trimMetadata = false;
		await flush();
		assert.equal(reopened.values.get(trimKey), 'false');
		assert.equal(reopened.packets().at(-1).payload.track.title, track().title);
		h.dispose(); reopened.dispose();
	}
});

test('formatter produces exactly the existing fullscreen result including empty-result fallback', () => {
	const h = load({ initialValues: [[trimKey, 'true']] });
	for (const text of [
		'Song (Live) [Remaster] - Bonus', '(Entire Title)', '[Entire Artist]', ' AC/DC ',
		'A-B', 'A - B - C', 'A (B) C (D)', 'Song (Unclosed', '가수 (밴드)', 'أغنية [Live]',
		'曲（ライブ）', 'Title () []', '  ', '',
	]) assert.equal(h.overlay.formatMetadataText(text), h.context.fullscreenTrim(text), text);
	assert.equal(h.window.CONFIG.visual['fullscreen-trim-title'], false);
	h.dispose();
});

test('progress reads the trim setting once per packet and observes direct storage edits', () => {
	const h = load({ persisted: true, initialValues: [[trimKey, 'true']] });
	const persistence = h.window.ivLyricsStoragePersistence;
	const getItem = persistence.getItem;
	let reads = 0;
	persistence.getItem = key => {
		if (key === trimKey) reads++;
		return getItem(key);
	};
	const trimmed = h.overlay.buildProgressPayload().payload;
	assert.equal(reads, 1);
	assert.deepEqual([trimmed.currentTrack.title, trimmed.currentTrack.artist, trimmed.nextTrack.title, trimmed.nextTrack.artist],
		['Song', 'Artist', 'Next', 'Next Artist']);
	h.values.set(trimKey, 'false');
	const original = h.overlay.buildProgressPayload().payload;
	assert.equal(reads, 2);
	assert.deepEqual([original.currentTrack.title, original.currentTrack.artist, original.nextTrack.title, original.nextTrack.artist],
		[track().title, track().artist, h.queueMetadata.title, h.queueMetadata.artist_name]);
	const helper = h.helper.buildProgressPayload().payload;
	assert.equal(reads, 2);
	assert.equal(helper.nextTrack.title, h.queueMetadata.title);
	h.dispose();
});

test('toggle immediately resends current lyrics and toggling off restores frozen source metadata', async () => {
	const h = load(), originalTrack = freeze(track()), originalLyrics = freeze(lyrics());
	const before = clone({ originalTrack, originalLyrics });
	h.overlay._offsetCache = { [uri]: 125 };
	const offsetCache = h.overlay._offsetCache;
	await h.overlay.sendLyrics(originalTrack, originalLyrics, false, 'normal', presentation);
	h.overlay.trimMetadata = true;
	await flush();
	assert.equal(h.packets().at(-1).payload.track.title, 'Song');
	assert.equal(h.packets().at(-1).payload.track.artist, 'Artist');
	h.overlay.trimMetadata = false;
	await flush();
	assert.deepEqual(h.packets().map(request => request.payload.track.title), [track().title, 'Song', track().title]);
	assert.ok(h.packets().every(request => request.payload.track.album === 'Album (Original)'));
	assert.deepEqual(h.packets().map(request => request.payload.lyrics), Array(3).fill(h.packets()[0].payload.lyrics));
	assert.equal(h.overlay._lastTrackInfo, originalTrack);
	assert.equal(h.overlay._lastPresentationContext, presentation);
	assert.equal(h.overlay._offsetCache, offsetCache);
	assert.deepEqual(clone({ originalTrack, originalLyrics }), before);
	h.dispose();
});

test('translated display metadata is trimmed without mutating a shared source, helper or translation cache', async () => {
	const h = load(), originalLyrics = freeze(lyrics());
	const translated = freeze({ translated: { title: '번역 제목 (Live) - Bonus', artist: '번역 가수 [Band]' }, romanized: { title: 'Romanized (Live)' } });
	const originalTrack = freeze({ ...track(), translatedMetadata: translated });
	const before = clone(originalTrack);
	await Promise.all([h.overlay.sendLyrics(originalTrack, originalLyrics), h.helper.sendLyrics(originalTrack, originalLyrics)]);
	h.overlay.trimMetadata = true;
	await flush();
	assert.equal(h.packets().at(-1).payload.track.title, '번역 제목');
	assert.equal(h.packets().at(-1).payload.track.artist, '번역 가수');
	h.overlay.trimMetadata = false;
	await flush();
	assert.equal(h.packets().at(-1).payload.track.title, translated.translated.title);
	assert.equal(h.packets().at(-1).payload.track.artist, translated.translated.artist);
	assert.deepEqual(clone(originalTrack), before);
	assert.equal(h.helper._lastTrackInfo, originalTrack);
	assert.equal(h.helper._lastTrackInfo.translatedMetadata, translated);
	assert.equal(h.overlay._lastTrackInfo.translatedMetadata, translated);
	await h.helper.resendWithNewOffset();
	assert.ok(h.packets('/lyrics/sender').every(request => request.payload.track.title === originalTrack.title));
	h.dispose();
});

test('later translated-metadata updates also use the current option and preserve the translation value', async () => {
	const h = load({ initialValues: [[trimKey, 'true']] });
	const originalTrack = freeze(track());
	const translated = freeze({ translated: { title: '번역 (Live)', artist: '가수 [Guest]' } });
	await Promise.all([h.overlay.sendLyrics(originalTrack, lyrics()), h.helper.sendLyrics(originalTrack, lyrics())]);
	await h.overlay.sendTranslatedMetadata(translated);
	assert.equal(h.packets().at(-1).payload.track.title, '번역');
	assert.equal(h.packets().at(-1).payload.track.artist, '가수');
	assert.equal(h.overlay._lastTrackInfo.translatedMetadata, translated);
	assert.equal(h.helper._lastTrackInfo, originalTrack);
	assert.equal(originalTrack.translatedMetadata, undefined);
	h.overlay.trimMetadata = false;
	await flush();
	assert.equal(h.packets().at(-1).payload.track.title, translated.translated.title);
	h.dispose();
});

test('a translated title for the next track cannot alter the cached metadata of the outgoing track', async () => {
	const h = load(), previous = track();
	await h.overlay.sendLyrics(previous, lyrics());
	const nextUri = 'spotify:track:next';
	h.player.data.item = { ...h.player.data.item, uri: nextUri };
	const translated = { translated: { title: 'Next title' } };
	await h.overlay.sendTranslatedMetadata(translated, nextUri);
	assert.equal(previous.translatedMetadata, undefined);
	assert.equal(h.overlay._lastTrackInfo, previous);
	assert.equal(h.packets().length, 1);
	await h.overlay.sendLyrics({ ...previous, uri: nextUri, translatedMetadata: translated }, lyrics());
	assert.equal(h.packets().at(-1).payload.track.title, 'Next title');
	h.dispose();
});

test('effective title and artist changes bypass lyric dedupe while identical metadata remains deduplicated', async () => {
	const h = load(), original = track(), lines = lyrics();
	await h.overlay.sendLyrics(original, lines);
	await h.overlay.sendLyrics({ ...original }, lines);
	assert.equal(h.packets().length, 1);
	await h.overlay.sendLyrics({ ...original, title: 'Changed title' }, lines);
	await h.overlay.sendLyrics({ ...original, title: 'Changed title', artist: 'Changed artist' }, lines);
	assert.equal(h.packets().length, 3);
	assert.equal(h.packets().at(-1).payload.track.artist, 'Changed artist');
	h.values.set(trimKey, 'true');
	await h.overlay.sendLyrics(original, lines);
	assert.equal(h.packets().at(-1).payload.track.title, 'Song');
	await h.overlay.sendLyrics({ ...original, title: 'Song (Different suffix)' }, lines);
	assert.equal(h.packets().length, 4, 'equivalent displayed metadata must retain dedupe');
	h.dispose();
});

test('late album, artwork and duration updates send only changed packets to both receivers', async () => {
	const h = load(), original = track(), lines = lyrics();
	const send = () => Promise.all([h.overlay.sendLyrics(original, lines), h.helper.sendLyrics(original, lines)]);
	await send();
	h.player.data.item.metadata = { ...h.metadata, album_title: 'Album (Updated)' };
	await send();
	await send();
	h.player.data.item.metadata = { ...h.player.data.item.metadata, image_url: 'spotify:image:updated' };
	await send();
	h.player.getDuration = () => 182000;
	await send();
	await send();
	for (const endpoint of ['/lyrics', '/lyrics/sender']) {
		const packets = h.packets(endpoint);
		assert.deepEqual(packets.map(({ payload }) => payload.track), [
			{ title: original.title, artist: original.artist, album: 'Album (Original)', albumArt: 'https://i.scdn.co/image/cover', duration: 180000 },
			{ title: original.title, artist: original.artist, album: 'Album (Updated)', albumArt: 'https://i.scdn.co/image/cover', duration: 180000 },
			{ title: original.title, artist: original.artist, album: 'Album (Updated)', albumArt: 'https://i.scdn.co/image/updated', duration: 180000 },
			{ title: original.title, artist: original.artist, album: 'Album (Updated)', albumArt: 'https://i.scdn.co/image/updated', duration: 182000 },
		]);
	}
	h.dispose();
});

test('overlay packets name ivLyrics as their source while helper packets keep the helper format', async () => {
	const h = load();
	await Promise.all([h.overlay.sendLyrics(track(), lyrics()), h.helper.sendLyrics(track(), lyrics())]);
	await h.overlay._worker.onmessage();
	await h.helper._worker.onmessage();
	assert.equal(h.packets().at(-1).payload.source, 'ivlyrics');
	assert.equal(h.packets('/progress').at(-1).payload.source, 'ivlyrics');
	assert.equal('source' in h.packets('/lyrics/sender').at(-1).payload, false);
	assert.equal('source' in h.packets('/lyrics/progress').at(-1).payload, false);
	h.dispose();
});

test('next-track progress applies only the overlay option and updates paused progress after each toggle', async () => {
	const h = load();
	await Promise.all([h.overlay.sendLyrics(track(), lyrics()), h.helper.sendLyrics(track(), lyrics())]);
	await h.overlay._worker.onmessage();
	await h.helper._worker.onmessage();
	const originalProgress = h.packets('/progress').at(-1).payload;
	assert.equal(originalProgress.nextTrack.title, h.queueMetadata.title);
	h.overlay.trimMetadata = true;
	await flush();
	await h.overlay._worker.onmessage();
	await h.helper._worker.onmessage();
	const trimmedProgress = h.packets('/progress').at(-1).payload;
	assert.equal(trimmedProgress.currentTrack.title, 'Song');
	assert.equal(trimmedProgress.currentTrack.artist, 'Artist');
	assert.equal(trimmedProgress.nextTrack.title, 'Next');
	assert.equal(trimmedProgress.nextTrack.artist, 'Next Artist');
	assert.equal(h.packets('/lyrics/progress').at(-1).payload.nextTrack.title, h.queueMetadata.title);
	h.overlay.trimMetadata = false;
	await flush();
	await h.overlay._worker.onmessage();
	assert.equal(h.packets('/progress').at(-1).payload.nextTrack.title, h.queueMetadata.title);
	assert.equal(h.metadata.title, track().title);
	assert.equal(h.queueMetadata.title, 'Next (Live) - Bonus');
	h.dispose();
});

test('in-flight delivery keeps only the latest toggle payload and does not change helper delivery state', async () => {
	const h = load(), first = deferred();
	h.setTransport(request => request.endpoint === '/lyrics' && h.packets().length === 1
		? first.promise : { ok: true });
	const initialSend = h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	await flush();
	assert.equal(h.packets().length, 1);
	const helperGeneration = h.helper._deliveryGeneration;
	h.overlay.trimMetadata = true;
	await flush();
	h.overlay.trimMetadata = false;
	await flush();
	h.overlay.trimMetadata = true;
	await flush();
	assert.equal(h.packets().length, 1, 'HTTP serialization holds while the old request is active');
	assert.equal(h.overlay._pendingLyricsSend.payload.track.title, 'Song');
	first.resolve({ ok: true });
	await initialSend;
	await flush();
	assert.deepEqual(h.packets().map(request => request.payload.track.title), [track().title, 'Song']);
	assert.equal(h.overlay.lastDeliveredUri, uri);
	assert.equal(h.helper._deliveryGeneration, helperGeneration);
	assert.equal(h.helper._pendingLyricsSend, null);
	h.dispose();
});

test('a preference change shares the pending offset read and sends only the latest metadata', async () => {
	const h = load(), firstOffset = deferred();
	let reads = 0;
	h.window.TrackSyncDB = { getOffset: () => { reads++; return firstOffset.promise; } };
	const originalTrack = freeze(track());
	const initialSend = h.overlay.sendLyrics(originalTrack, freeze(lyrics()), false, 'normal', presentation);
	h.overlay.trimMetadata = true;
	await flush();
	assert.equal(h.packets().length, 0);
	assert.equal(reads, 1);
	firstOffset.resolve(0);
	await initialSend;
	await flush();
	assert.equal(h.packets().length, 1, 'late offset resolution cannot queue an obsolete request');
	assert.equal(h.packets()[0].payload.track.title, 'Song');
	assert.equal(h.overlay._lastTrackInfo, originalTrack);
	assert.equal(h.overlay._lastPresentationContext, presentation);
	h.dispose();
});

test('a newer lyric request wins while both sends wait for the same offset', async () => {
	const h = load(), offset = deferred();
	let reads = 0;
	h.window.TrackSyncDB = { getOffset: () => { reads++; return offset.promise; } };
	const old = h.overlay.sendLyrics(track(), [{ text: 'old' }]);
	const latest = h.overlay.sendLyrics(track(), [{ text: 'latest' }]);
	await flush();
	assert.deepEqual(h.packets(), []);
	assert.equal(reads, 1);
	offset.resolve(0);
	await Promise.all([old, latest]);
	assert.deepEqual(h.packets().map(packet => packet.payload.lyrics[0].text), ['latest']);
	h.dispose();
});

test('a fresh lyric payload supersedes a retry without waiting for the old backoff', async () => {
	const h = load();
	let attempts = 0;
	h.setTransport(request => request.endpoint === '/lyrics' && ++attempts === 1
		? { ok: false, status: 503, text: async () => 'try again' }
		: { ok: true });
	const first = h.overlay.sendLyrics(track(), [{ text: 'old' }]);
	await flush();
	assert.ok([...h.timers.values()].some(timer => timer.ms === 250));
	await h.overlay.sendLyrics(track(), [{ text: 'latest' }]);
	await first;
	assert.deepEqual(h.packets().map(packet => packet.payload.lyrics[0].text), ['old', 'latest']);
	assert.ok(![...h.timers.values()].some(timer => timer.ms === 250));
	h.dispose();
});

test('backoff cannot retry lyrics from a retired translation preference', async () => {
	const h = load();
	let target = 'ko';
	h.window.ivLyricsOverlayService = {
		isPresentationCurrent: context => !context?.translationTargetLanguage || context.translationTargetLanguage === target,
	};
	h.setTransport(request => request.endpoint === '/lyrics' && h.packets().length === 1
		? { ok: false, status: 503, text: async () => 'try again' }
		: { ok: true });
	const old = h.overlay.sendLyrics(track(), lyrics(), false, 'normal', { ...presentation, translationTargetLanguage: 'ko' });
	await flush();
	assert.equal(h.packets().length, 1);
	target = 'fr';
	h.runTimer(250);
	await old;
	assert.equal(h.packets().length, 1, 'the old translation must not leave the retry queue');

	await h.overlay.sendLyrics(track(), [], true, 'clear-lyrics');
	assert.deepEqual(h.packets().at(-1).payload.lyrics, []);
	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', { ...presentation, translationTargetLanguage: 'fr' });
	assert.equal(h.packets().length, 3);
	assert.equal(h.overlay.lastDeliveredUri, uri);
	h.dispose();
});

test('an obsolete HTTP response cannot acknowledge the current presentation', async () => {
	const h = load(), response = deferred();
	let target = 'ko';
	h.window.ivLyricsOverlayService = {
		isPresentationCurrent: context => context.translationTargetLanguage === target,
	};
	h.setTransport(request => request.endpoint === '/lyrics' && h.packets().length === 1 ? response.promise : { ok: true });
	const sending = h.overlay.sendLyrics(track(), lyrics(), false, 'normal', { ...presentation, translationTargetLanguage: 'ko' });
	await flush();
	assert.equal(h.packets().length, 1);
	target = 'fr';
	response.resolve({ ok: true });
	await sending;
	assert.equal(h.overlay.lastDeliveredUri, null);

	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', { ...presentation, translationTargetLanguage: 'fr' });
	assert.equal(h.packets().length, 2);
	assert.equal(h.overlay.lastDeliveredUri, uri);
	h.dispose();
});

test('progress retries track metadata after rejection and waits for the new title to be ready', async () => {
	const h = load();
	let rejected = false;
	h.setTransport(request => {
		if (request.endpoint === '/progress' && request.payload.currentTrack && !rejected) {
			rejected = true;
			return { ok: false, status: 503, text: async () => 'try again' };
		}
		return { ok: true };
	});
	await h.overlay._worker.onmessage();
	assert.equal(h.overlay._lastProgressUri, null);
	await h.overlay._worker.onmessage();
	assert.equal(h.overlay._lastProgressUri, uri);
	assert.deepEqual(h.packets('/progress').map(request => request.payload.currentTrack?.title), [track().title, track().title]);

	const next = 'spotify:track:missing-metadata';
	h.player.data.item = { uri: next };
	h.player.dispatchEvent({ type: 'songchange' });
	await h.overlay._worker.onmessage();
	assert.equal(h.packets('/progress').at(-1).payload.trackUri, next);
	assert.equal(h.packets('/progress').at(-1).payload.currentTrack, null);
	h.player.data.item = { uri: next, name: 'Ready title' };
	await h.overlay._worker.onmessage();
	assert.equal(h.packets('/progress').at(-1).payload.currentTrack.title, 'Ready title');
	assert.equal(h.overlay._lastProgressUri, next);
	h.dispose();
});

test('cross-window setting changes refresh only the overlay and invalidate its progress dedupe', async () => {
	const h = load();
	await Promise.all([h.overlay.sendLyrics(track(), lyrics()), h.helper.sendLyrics(track(), lyrics())]);
	await h.overlay._worker.onmessage();
	const helperPackets = h.packets('/lyrics/sender').length;
	h.values.set(trimKey, 'true');
	h.window.dispatchEvent({ type: 'storage', key: trimKey, newValue: 'true' });
	await flush();
	assert.equal(h.packets().at(-1).payload.track.title, 'Song');
	assert.equal(h.overlay._lastProgressUri, null);
	assert.equal(h.overlay._lastProgress, null);
	await h.overlay._worker.onmessage();
	assert.equal(h.packets('/progress').at(-1).payload.nextTrack.title, 'Next');
	assert.equal(h.packets('/lyrics/sender').length, helperPackets);
	h.dispose();
});

test('reconnect rebuilds display metadata from raw cached inputs with the latest preference', async () => {
	const h = load(), originalTrack = freeze(track());
	await h.overlay.sendLyrics(originalTrack, freeze(lyrics()), false, 'normal', presentation);
	h.overlay.trimMetadata = true;
	await flush();
	h.overlay.isConnected = false;
	h.values.set(trimKey, 'false');
	h.overlay.isConnected = true;
	h.runTimer(100);
	await flush();
	assert.equal(h.packets().at(-1).payload.track.title, originalTrack.title);
	assert.equal(h.overlay._lastTrackInfo, originalTrack);
	assert.equal(h.overlay._lastPresentationContext, presentation);
	assert.equal(h.overlay.lastDeliveredUri, uri);
	h.dispose();
});

test('a disconnected overlay keeps lyrics without requests and receives them once it answers', async () => {
	const h = load();
	h.overlay.isConnected = false;
	const before = h.requests.length;
	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	h.window.dispatchEvent({ type: 'focus' });
	await flush();
	assert.equal(h.requests.length, before, 'nothing is posted while the overlay is not running');
	h.overlay.isConnected = true;
	h.runTimer(100);
	await flush();
	assert.equal(h.requests.length, before + 1);
	assert.equal(h.packets().at(-1).payload.track.title, track().title);
	assert.equal(h.overlay.lastDeliveredUri, uri);
	h.dispose();
});


test('changing the option while disabled persists it without starting workers or sending data', async () => {
	const h = load();
	h.overlay.enabled = false;
	const count = h.requests.length, generation = h.helper._runtimeGeneration;
	h.overlay.trimMetadata = true;
	await flush();
	assert.equal(h.overlay.trimMetadata, true);
	assert.equal(h.requests.length, count);
	assert.equal(h.overlay._worker, null);
	assert.equal(h.helper._runtimeGeneration, generation);
	h.overlay.enabled = true;
	h.overlay.isConnected = true;
	await h.overlay.sendLyrics(track(), lyrics());
	assert.equal(h.packets().at(-1).payload.track.title, 'Song');
	h.dispose();
});

test('lyrics are sent again with pronunciation timing once it arrives', async () => {
	const h = load();
	const id = 'A234567890123456789012';
	const current = { ...track(), uri: 'spotify:track:' + id };
	h.player.data.item = { ...h.player.data.item, uri: current.uri };
	let timed = null;
	const units = [{ startTime: 1000, endTime: 2000, text: 'Pronunciation' }];
	h.window.ivLyricsPronunciationFirst = {
		isSyncedEnabled: () => true,
		ensureTimed: () => null,
		getTimed: () => timed,
		applyFillToLines: lines => lines.map(line => ({ ...line, phoneticUnits: units })),
	};
	await h.overlay.sendLyrics(current, lyrics(), false, 'normal', presentation);
	assert.equal(h.packets().length, 1);
	assert.equal(h.packets()[0].payload.lyrics[0].pronUnits, undefined);

	const updated = detail => h.window.dispatchEvent({ type: 'ivLyrics:pronunciation-first-updated', detail });
	timed = new Map([['0:line', ['Pronunciation']]]);
	updated({ trackUri: 'https://open.spotify.com/track/' + id });
	await flush();
	const overlayPackets = () => h.packets().filter(packet => packet.port === '15000');
	assert.equal(overlayPackets().length, 2);
	assert.deepEqual(clone(overlayPackets()[1].payload.lyrics[0].pronUnits), units);

	updated({ trackId: 'other' });
	await flush();
	assert.equal(overlayPackets().length, 2, 'unchanged lyrics are not sent again');
	timed = null;
	updated();
	await flush();
	assert.equal(overlayPackets().length, 3, 'an update without a URI also refreshes timing');
	assert.equal(overlayPackets()[2].payload.lyrics[0].pronUnits, undefined);
	h.dispose();
});

const nextUri = 'spotify:track:next';
const playNext = h => {
	h.player.data.item = { ...h.player.data.item, uri: nextUri };
	h.player.dispatchEvent({ type: 'songchange' });
};
const ready = (h, current = uri, lines = lyrics()) => h.window.dispatchEvent({
	type: 'ivLyrics:lyrics-ready', detail: { trackInfo: { ...track(), uri: current }, lyrics: lines, ...presentation },
});
async function missingLyrics(h = load()) {
	const offset = deferred();
	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	h.window.TrackSyncDB.getOffset = current => current === uri ? offset.promise : 0;
	h.overlay.handleReceipt({ hasLyrics: false }, uri);
	await flush();
	return { ...h, offset };
}

test('lyrics-ready overtaking a forced resend delivers once, even after a failed attempt', async () => {
	const h = await missingLyrics();
	let attempts = 0;
	h.setTransport(request => request.endpoint === '/lyrics' && ++attempts === 1
		? { ok: false, status: 503 } : { ok: true });
	ready(h);
	h.offset.resolve(0);
	await flush();
	assert.equal(attempts, 1);
	ready(h);
	await flush();
	h.runTimer(250);
	await flush();
	ready(h);
	await flush();
	assert.equal(attempts, 2);
	assert.equal(h.overlay.lastDeliveredUri, uri);
	h.dispose();
});

test('changing songs during a forced resend sends the new song only once', async () => {
	const h = await missingLyrics();
	playNext(h);
	ready(h, nextUri);
	await flush();
	h.offset.resolve(0);
	ready(h, nextUri);
	await flush();
	assert.deepEqual(h.packets().map(packet => packet.payload.trackUri), [uri, nextUri]);
	assert.equal(h.overlay.lastDeliveredUri, nextUri);
	h.dispose();
});

test('unrelated slot updates cannot restart exhausted retries for unchanged lyrics', async () => {
	const h = await missingLyrics();
	h.setTransport(request => request.endpoint === '/lyrics' ? { ok: false, status: 503 } : { ok: true });
	const update = () => h.window.dispatchEvent({ type: 'ivLyrics:pronunciation-first-updated', detail: { trackId: 'other' } });
	update();
	h.offset.resolve(0);
	await flush();
	for (const delay of [250, 750]) {
		h.runTimer(delay);
		await flush();
	}
	assert.equal(h.packets().length, 4);
	update();
	await flush();
	assert.equal(h.packets().length, 4);
	h.dispose();
});

test('a reconnect overtaken by lyrics-ready does not grant a second reconnect retry', async () => {
	const h = await missingLyrics();
	h.setTransport(request => {
		if (request.endpoint === '/lyrics') throw new Error('connection lost');
		return { ok: true };
	});
	h.offset.resolve(0);
	await flush();
	assert.equal(h.overlay.isConnected, false);
	h.overlay.isConnected = true;
	h.runTimer(100);
	ready(h);
	await flush();
	assert.equal(h.overlay.isConnected, false);
	h.overlay.isConnected = true;
	if ([...h.timers.values()].some(timer => timer.ms === 100)) h.runTimer(100);
	await flush();
	assert.equal(h.packets().length, 3, 'original, failed resend, one reconnect attempt');
	h.dispose();
});

test('a fresh delivery before the reconnect timer runs needs no second copy', async () => {
	const h = load();
	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	h.overlay.isConnected = false;
	h.overlay.isConnected = true;
	ready(h, uri, [{ text: 'changed' }]);
	await flush();
	h.runTimer(100);
	await flush();
	assert.deepEqual(h.packets().map(packet => packet.payload.lyrics[0].text), ['Original lyric', 'changed']);
	h.dispose();
});

const pronunciationSource = bundleInitializer(new URL('../src/lyrics/PronunciationFirst.js', import.meta.url));
function loadWithTiming({ cached = null, first = true, synced = true } = {}) {
	const h = load();
	const alignments = [], reads = [];
	const result = deferred();
	Object.assign(h.window.CONFIG.visual, {
		'synced-pronunciation': synced, 'pronunciation-first': first, 'pronunciation-karaoke-fill': false,
	});
	h.context.AbortController = AbortController;
	h.window.LyricsService = {
		extractTrackId: value => value.split(':').at(-1),
		getWordSupplements: async (...args) => { reads.push(args); return cached; },
	};
	h.window.AIAddonManager = {
		generateTimedPronunciation: request => { alignments.push(request); return result.promise; },
	};
	vm.runInContext(pronunciationSource, h.context);
	return { ...h, alignments, reads, result, api: h.window.ivLyricsPronunciationFirst };
}

test('with page effects off, a saved alignment still reaches the overlay without AI', async () => {
	const h = loadWithTiming({ first: false, cached: { entries: { '0:line': ['Pronunciation'] } } });
	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	await flush();
	assert.equal(h.reads.length, 1);
	assert.equal(h.alignments.length, 0);
	assert.deepEqual(h.packets().at(-1).payload.lyrics[0].pronUnits, [
		{ startTime: 1000, endTime: 2000, text: 'Pronunciation' },
	]);
	h.dispose();
});

test('a cache miss only starts alignment once a page display option is turned on', async () => {
	const h = loadWithTiming({ first: false });
	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	await flush();
	h.window.dispatchEvent({ type: h.api.UPDATED_EVENT, detail: { trackId: 'other' } });
	await flush();
	assert.equal(h.reads.length, 1);
	assert.equal(h.alignments.length, 0);
	h.api.setEnabled(true);
	await flush();
	assert.equal(h.alignments.length, 1);
	h.api.setEnabled(false);
	await flush();
	assert.equal(h.alignments[0].signal.aborted, true);
	assert.equal(h.alignments.length, 1);
	h.dispose();
});

test('a remembered cache miss does not hide timing the page obtained meanwhile', async () => {
	const h = loadWithTiming({ first: false });
	await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
	await flush();
	assert.equal(h.reads.length, 1);
	h.overlay.isConnected = false;
	h.api.setEnabled(true);
	createPronunciationTimingClient(() => h.api, 'page').ensure({ trackUri: uri, lines: lyrics() });
	h.result.resolve(new Map([[0, ['Pronunciation']]]));
	await flush();
	h.api.setEnabled(false);
	h.overlay.isConnected = true;
	h.runTimer(100);
	await flush();
	assert.equal(h.alignments.length, 1);
	assert.equal(h.packets().filter(packet => packet.port === '15000').at(-1).payload.lyrics[0].pronUnits?.[0].text, 'Pronunciation');
	h.dispose();
});

test('both page options off still allow existing slots without requesting AI alignment', async () => {
	const h = loadWithTiming({ first: false });
	vm.runInContext(bundleInitializer(new URL('../src/lyrics/PronunciationSlots.js', import.meta.url)), h.context);
	const slots = h.window.ivLyricsPronunciationSlots;
	const lines = [{ text: '歌詞', phoneticText: '가사', startTime: 1000, endTime: 2000,
		syllables: [{ text: '歌', startTime: 1000 }, { text: '詞', startTime: 1500 }] }];
	await h.overlay.sendLyrics(track(), lines, false, 'normal', presentation);
	assert.equal(h.packets()[0].payload.lyrics[0].pronUnits, undefined);
	slots.remember('current', '歌詞', { slots: slots.buildRecordSlots(1, [['가', '사']]) });
	await flush();
	assert.equal(h.alignments.length, 0);
	assert.deepEqual(h.packets()[1].payload.lyrics[0].pronUnits, [
		{ text: '가', startTime: 1000, endTime: 1500 }, { text: '사', startTime: 1500, endTime: 2000 },
	]);
	h.dispose();
});

test('switching from estimated to unlabelled real karaoke enables timing on the same track', async () => {
	const h = loadWithTiming();
	const publish = fields => h.window.dispatchEvent({ type: 'ivLyrics:lyrics-ready', detail: {
		trackInfo: track(), lyrics: lyrics(), ...presentation, ...fields,
	} });
	publish({ lyricsType: 'karaoke', karaokeSource: 'line-timing-pseudo' });
	await flush();
	publish({ karaokeSource: null }); // Partial updates keep the source.
	await flush();
	publish({ lyricsType: 'karaoke' }); // A missing source is not proof of real timing.
	await flush();
	assert.equal(h.alignments.length, 0);
	publish({ lyricsType: 'karaoke', karaokeSource: null });
	await flush();
	assert.equal(h.alignments.length, 1);
	h.result.resolve(new Map([[0, ['Pronunciation']]]));
	await flush();
	assert.equal(h.packets().at(-1).payload.lyrics[0].pronUnits[0].text, 'Pronunciation');
	assert.equal(h.packets('/lyrics/sender').at(-1).payload.lyrics[0].pronUnits, undefined);
	h.dispose();
});

for (const [action, leave] of [
	['song change', playNext],
	['disconnect', h => { h.overlay.isConnected = false; }],
	['disable', h => { h.overlay.enabled = false; }],
	['destroy', h => h.overlay.destroy()],
]) {
	test(`an overlay ${action} aborts a running alignment`, async () => {
		const h = loadWithTiming();
		await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
		await flush();
		assert.equal(h.alignments.length, 1);
		assert.equal(h.alignments[0].signal.aborted, false);
		leave(h);
		assert.equal(h.alignments[0].signal.aborted, true);
		h.dispose();
	});

	test(`an overlay ${action} during a cache read prevents a late AI request`, async () => {
		const cache = deferred();
		const h = loadWithTiming({ cached: cache.promise });
		await h.overlay.sendLyrics(track(), lyrics(), false, 'normal', presentation);
		leave(h);
		cache.resolve(null);
		await flush();
		assert.equal(h.alignments.length, 0);
		h.dispose();
	});
}

test('only the last consumer leaving cancels a shared pronunciation request', async () => {
	const h = loadWithTiming();
	const lines = lyrics();
	const page = createPronunciationTimingClient(() => h.api, 'page');
	page.ensure({ trackUri: uri, lines });
	await h.overlay.sendLyrics(track(), lines, false, 'normal', presentation);
	await flush();
	assert.equal(h.alignments.length, 1);
	const { signal } = h.alignments[0];
	h.overlay.isConnected = false;
	assert.equal(signal.aborted, false, 'the page is still waiting');
	h.overlay.isConnected = true;
	h.runTimer(100);
	await flush();
	h.helper.destroy();
	page.release();
	assert.equal(signal.aborted, false);
	h.overlay.enabled = false;
	assert.equal(signal.aborted, true);
	h.dispose();
});

test('streaming keeps timing in the same language but releases the previous target language', async () => {
	const h = loadWithTiming();
	const send = (translationTargetLanguage, presentationComplete, pronunciationComplete) => h.overlay.sendLyrics(track(), lyrics(), false,
		'lyrics-ready', { ...presentation, translationTargetLanguage, presentationComplete, pronunciationComplete });
	await send('ko', true, true);
	await flush();
	await send('ko', false);
	assert.equal(h.alignments[0].signal.aborted, false);
	await send('en', false);
	assert.equal(h.alignments[0].signal.aborted, true);
	assert.equal(h.alignments.length, 1);
	await send('en', false, true);
	await flush();
	assert.equal(h.alignments.length, 2, 'finished pronunciation can be timed even when translation fails');
	h.dispose();
});

test('a pronunciation refresh cannot swallow a forced resend while the offset is loading', async () => {
	const h = await missingLyrics(loadWithTiming({ first: false, synced: false }));
	h.window.CONFIG.visual['synced-pronunciation'] = true;
	h.window.dispatchEvent({ type: 'ivLyrics', detail: { type: 'config', name: 'synced-pronunciation', value: true } });
	h.offset.resolve(0);
	await flush();
	assert.equal(h.packets().length, 2);
	assert.equal(h.overlay.lastDeliveredUri, uri);
	assert.equal(h.alignments.length, 0);
	h.dispose();
});

test('pre-filled provider units do not bypass the sender and synced pronunciation settings', async () => {
	const h = loadWithTiming({ synced: false });
	const line = lyrics()[0];
	line.phoneticUnits = line.syllables;
	line.vocals = { lead: { ...line }, background: [{ ...line }] };
	ready(h, uri, [line]);
	await flush();
	for (const endpoint of ['/lyrics', '/lyrics/sender']) {
		const sent = h.packets(endpoint)[0].payload.lyrics[0];
		for (const row of [sent, sent.vocals.lead, sent.vocals.background[0]]) assert.equal(row.pronUnits, undefined);
	}
	h.window.CONFIG.visual['synced-pronunciation'] = true;
	h.result.resolve(new Map([[0, ['Pronunciation']]]));
	ready(h, uri, [{ ...line, vocals: undefined }]);
	await flush();
	assert.equal(h.packets().at(-1).payload.lyrics[0].pronUnits[0].text, 'Pronunciation');
	assert.equal(h.packets('/lyrics/sender').at(-1).payload.lyrics[0].pronUnits, undefined);
	h.dispose();
});
