import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import english from "../src/i18n/langs/LangEn.js";
import { createSettingsBackupActions } from "../src/features/settings/settingsBackupActions.mjs";
import { submitSyncCreatorEdits } from "../src/features/sync/syncCreatorPublication.mjs";
import { createSyncCreatorScoreTracker } from "../src/features/sync/syncCreatorScoreTracker.mjs";
import { createCommunityVideoService } from "../src/features/video/communityVideoService.mjs";
import { startHelperBackgroundDownload } from "../src/features/video/helperBackgroundDownload.mjs";
import { createVideoBackgroundDiscovery } from "../src/features/video/videoBackgroundDiscovery.mjs";
import { createSyncDataSubmission } from "../src/lyrics/createSyncDataSubmission.mjs";
import { createChatCompletionsClient } from "../src/providers/ai/chatCompletionsClient.mjs";
import { ensureRequestTargets } from "../src/providers/ai/openAiConnections.mjs";

// Resolves real keys, so a message with no language entry fails the test.
const translate = (key, params = {}) => {
  const value = key.split(".").reduce((section, name) => section?.[name], english);
  assert.equal(typeof value, "string", `${key} is missing`);
  return value.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match);
};
const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));

test("submitting sync without an ISRC reports the error in the interface language", async () => {
  const errors = [];
  await submitSyncCreatorEdits({
    canEdit: true,
    track: { id: "track-id", isrc: "", provider: "spotify", getProvider: () => "spotify", title: "Song", artist: "Artist", album: "Album", durationMs: 10_000 },
    syncData: { version: 5, lines: [{ start: 0, end: 0, chars: [1] }] },
    lyrics: { lines: ["A"], offsets: [0], chars: ["A"] },
    vocals: {
      multiVocalMode: false, coverage: { isLineCovered: () => false },
      metadata: { resolveSpeakerMeta: () => ({}), normalizeKind: () => "", defaultKind: "vocal" },
    },
    timing: { materialize: data => data, attachSource: data => data, validate() {}, compact: data => data },
    transport: {
      getSyncService: () => ({ resolveTrackIsrc: async () => "" }),
      requireAuth: () => assert.fail("nothing may be sent without an ISRC"),
    },
    dialog: { translate, confirm: () => true, setBusy() {}, toast: { error: message => errors.push(message) } },
    isDraftCurrent: () => true,
    onPublished: () => assert.fail("nothing was published"),
  });
  assert.deepEqual(errors, [english.syncCreator.isrcMissing]);

  const submit = createSyncDataSubmission({
    translate, getCodec: () => ({ encode: data => data }), resolveSyncDataIdentity: async () => null,
    getUserHash: () => "fixture", getAuthUtils: () => ({ getAuthToken: () => "fixture-token" }),
  });
  await assert.rejects(submit("track-id", "spotify", {}), { message: english.syncCreator.isrcMissing });
});

test("video features without an ISRC report translated errors", async () => {
  const service = createCommunityVideoService({
    extractTrackId: () => "track-id", readSpotifyData: () => null,
    readSyncData: () => ({ resolveTrackIsrc: async () => "" }), translate, logDebug() {},
    requireDiscordAuth: () => assert.fail("nothing may be sent without an ISRC"),
  });
  await assert.rejects(service.submitCommunityVideo("spotify:track:track-id", "video", "Title"),
    { message: english.communityVideo.isrcMissing });

  const errors = [];
  const discovery = createVideoBackgroundDiscovery({
    readPlayerItem: () => null, readVisualSettings: () => ({}), readSpotifyData: () => null,
    readSyncDataService: () => ({ resolveTrackIsrc: async () => "", getTrackIsrc: async () => "" }),
    readApiTracker: () => null, extractTrackId: () => "track-id", readLyricsCache: () => null,
    selectedVideoStore: { getSelectedVideo: async () => null },
    matchSession: { isRejectedVideoForTrack: () => false }, translate, debug() {},
  });
  const cancel = discovery.beginLookup({
    trackUri: "spotify:track:track-id", setVideoInfo() {}, reportVideoBackgroundStatus() {},
    showVideoBackgroundError: message => errors.push(message),
  });
  for (let turn = 0; turn < 20 && !errors.length; turn++) await nextTask();
  cancel?.();
  assert.deepEqual(errors, [english.videoBackground.isrcMissing]);
});

test("sync work conflicts and account changes use translated text", async () => {
  const options = {
    accountId: "account", isrc: "USAAA2600001", initialSyncData: { lines: [] }, translate, setInterval: false,
    isActive: () => true, isAuthorized: () => true,
    request: async () => { throw Object.assign(new Error("stale"), { status: 409 }); },
  };
  await assert.rejects(createSyncCreatorScoreTracker(options).submission({ lines: [] }),
    { message: english.syncCreator.workConflict, status: 409 });
  await assert.rejects(createSyncCreatorScoreTracker({ ...options, isAuthorized: () => false }).submission({ lines: [] }),
    { message: english.syncCreator.accountChanged });
});

test("an unrecognized helper error follows the translated message as a detail", async () => {
  const report = async message => {
    const errors = [];
    startHelperBackgroundDownload({
      videoId: "video", translate, setHelperVideoUrl() {}, setIsPlayerReady() {}, setHelperStatus() {},
      reportVideoBackgroundStatus() {}, debug() {}, schedule: () => 0, cancel() {},
      showVideoBackgroundError: error => errors.push(error),
      videoHelper: { isHelperAvailable: async () => true, requestVideo: (_id, { onError }) => onError(message) },
    });
    await nextTask();
    return errors;
  };
  assert.deepEqual(await report("Download failed"), [`${english.videoBackground.helperError} (Download failed)`]);
  assert.deepEqual(await report("Age-restricted video"), [english.videoBackground.ageRestrictedFailed]);
  assert.deepEqual(await report(""), [english.videoBackground.helperError]);
});

test("AI setup errors keep the provider name and translate the instruction", async () => {
  const text = key => translate(`settings.aiProviders.${key}`);
  const { apiKeyRequired, endpointRequired, modelRequired } = english.settings.aiProviders;
  const client = createChatCompletionsClient({ provider: "Groq", text });
  await assert.rejects(client.request({ apiKeys: [] }), { message: `[Groq] ${apiKeyRequired}` });
  assert.throws(() => ensureRequestTargets([], null, text), { message: `[ChatGPT] ${apiKeyRequired}` });
  assert.throws(() => ensureRequestTargets([], "tmi", text), { message: `[ChatGPT] ${endpointRequired}` });
  assert.throws(() => ensureRequestTargets([{ model: "" }], null, text), { message: `[ChatGPT] ${modelRequired}` });
});

test("a blocked database backup explains the fix in the interface language", async () => {
  const blocked = Object.assign(new Error("blocked"), { code: "database_in_use", database: "ivLyricsCache" });
  const actions = createSettingsBackupActions({
    translate, requestSaveTarget: async () => ({}),
    exportDatabases: async () => { throw new Error("Could not export ivLyricsCache.", { cause: blocked }); },
  });
  await actions.exportDatabaseBackup();
  const [result] = Object.values(actions.getSnapshot().results);
  assert.equal(result.failed, true);
  assert.equal(result.detail, translate("settingsAdvanced.aboutTab.account.backup.databaseInUse", { name: "ivLyricsCache" }));
});

test("notifications and thrown errors contain no hardcoded Korean", () => {
  const source = new URL("../src/", import.meta.url);
  const literal = /(?:\b(?:notifyError|notifyWarning|showFailure|showVideoBackgroundError|setError)|\b[tT]oast\??\.(?:error|warning|show|success)|\bError)\(\s*(["'`])(?:(?!\1|\$\{).)*[\uAC00-\uD7A3]/g;
  const found = [];
  for (const file of readdirSync(source, { recursive: true })) {
    const path = file.replaceAll("\\", "/");
    if (!/\.m?js$/.test(path) || path.startsWith("i18n/")) continue;
    for (const [match] of readFileSync(new URL(path, source), "utf8").matchAll(literal)) found.push(`${path}: ${match}`);
  }
  assert.deepEqual(found, []);
});
