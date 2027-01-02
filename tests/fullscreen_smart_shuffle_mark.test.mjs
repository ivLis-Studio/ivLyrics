import assert from "node:assert/strict";
import test from "node:test";
import korean from "../src/i18n/langs/LangKo.js";
import { createFullscreenMetadataViews } from "../src/features/fullscreen/fullscreenMetadataViews.mjs";
import { createSmartShuffleMark } from "../src/features/fullscreen/fullscreenSmartShuffleMark.mjs";
import { createFullscreenTrackMetadata } from "../src/features/fullscreen/fullscreenTrackMetadata.mjs";
import { areTrackListsEqual, getNextQueueTracks, isRecommendedQueueTrack } from "../src/features/fullscreen/fullscreenTracks.mjs";

const PLAYLIST = "spotify:playlist:one";
const track = (title, metadata = {}, provider = "context") => ({
    provider,
    contextTrack: { uri: `spotify:track:${title}`, uid: title, metadata: { title, context_uri: PLAYLIST, ...metadata } },
});
const RECOMMENDED = { provider: "enhanced_recommendation" };

test("the Korean controls and setting use Spotify's Smart Shuffle name", () => {
    const { smartShuffle, smartShuffleRecommendation } = korean.fullscreen.controls;
    const { desc, info } = korean.settingsAdvanced.fullscreenUI.showSmartShuffleBadge;
    assert.equal(smartShuffle, "스마트셔플");
    for (const label of [smartShuffleRecommendation, desc, info]) assert.ok(label.includes(smartShuffle));
});

test("the queue marks songs Smart Shuffle added, except the ones the user queued", () => {
    const tracks = getNextQueueTracks({ nextTracks: [
        track("queued", RECOMMENDED, "queue"), track("own"), track("added", RECOMMENDED),
    ] });
    assert.deepEqual(tracks.map(entry => entry.smartShuffle), [false, false, true]);
    assert.equal(tracks.some(isRecommendedQueueTrack), false, "they stay in playing order among the next songs");
    assert.equal(areTrackListsEqual(tracks, tracks.map(entry => ({ ...entry, smartShuffle: false }))), false);

    const split = getNextQueueTracks({ queued: [track("queued", RECOMMENDED)], nextUp: [track("added", RECOMMENDED)] });
    assert.deepEqual(split.map(entry => entry.smartShuffle), [false, true]);
});

test("the current song is marked, also when Spotify adds the mark later", () => {
    const item = { uri: "spotify:track:one", provider: "context", metadata: { title: "One" } };
    const metadata = createFullscreenTrackMetadata({
        readCurrentItem: () => item, getTrackArtwork: () => "", readVisualSettings: () => ({}),
    });
    const before = metadata.getOverlayMetadataSnapshot();
    assert.equal(metadata.readTrackPresentation({}).displayMetadata.smartShuffle, false);
    Object.assign(item.metadata, RECOMMENDED);
    assert.equal(metadata.readTrackPresentation({}).displayMetadata.smartShuffle, true);
    assert.notDeepEqual(metadata.getOverlayMetadataSnapshot(), before);
});

test("the setting hides every mark", () => {
    let show = true;
    const renderMark = createSmartShuffleMark({
        react: { createElement: (type, props, ...children) => ({ type, props, children }) },
        spotify: { SVGIcons: {} }, translate: key => key, showSmartShuffleMark: () => show,
    });
    assert.equal(renderMark().props.title, "fullscreen.controls.smartShuffleRecommendation");
    show = false;
    assert.equal(renderMark(), null);
});

test("every layout puts the mark in front of the first artist line only", () => {
    const views = createFullscreenMetadataViews({
        react: { createElement: (type, props, ...children) => children },
        trimTitle: value => value, readMetadataMode: () => "original-translated",
    });
    const line = { type: "artist", original: "Artist", translated: "Translated", createNavigationProps: () => ({}) };
    const render = smartShuffleMark => [
        views.buildOverlayMetadataLines({ ...line, mode: "original-translated", applyTrim: value => value, smartShuffleMark }),
        views.renderPortraitMetadataLines({ ...line, smartShuffleMark }),
        views.renderTvMetadataLines({ ...line, fontSize: 20, smartShuffleMark }),
    ];
    for (const lines of render("mark")) assert.deepEqual(lines, [["mark", "Artist"], ["Translated"]]);
    for (const lines of render(null)) assert.deepEqual(lines, [["Artist"], ["Translated"]]);
});
