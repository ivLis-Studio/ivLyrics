import assert from "node:assert/strict";
import test from "node:test";
import { createCommunityVideoSelector } from "../src/features/video/CommunityVideoSelector.js";
import { createCommunityVideoSubmission } from "../src/features/video/communityVideoSubmission.mjs";
import { createCommunityVideoSubmissionForm } from "../src/features/video/communityVideoSubmissionForm.mjs";
import { createCommunityVideoService } from "../src/features/video/communityVideoService.mjs";
import { createCommunityVideoList, normalizeCommunityVideoList } from "../src/features/video/communityVideoList.mjs";
import { createCommunityVideoSelectionRequest } from "../src/features/video/communityVideoSelection.mjs";
import { createYouTubeVideoMetadata, extractYouTubeVideoId } from "../src/features/video/youtubeVideoMetadata.mjs";

test("a list refresh keeps votes and deletions that completed after it started", async () => {
  const entries = [{ id: 1, userVote: null }, { id: 2, userVote: null }];
  const list = createCommunityVideoList({ onList() {}, onLoading() {}, onError: error => assert.equal(error, false) });
  await list.load({ readVideos: () => entries, isCurrent: () => true });

  const refresh = Promise.withResolvers();
  const latest = list.load({ readVideos: () => refresh.promise, isCurrent: () => true });
  list.update(videos => videos.map(video => video.id === 1 ? { ...video, userVote: -1 } : video));
  list.update(videos => videos.filter(video => video.id !== 2));
  refresh.resolve([...entries, { id: 3, userVote: null }]);
  await latest;
  assert.deepEqual(list.getVideos(), [{ id: 1, userVote: -1 }, { id: 3, userVote: null }]);

  const previous = Promise.withResolvers();
  let previousSignal;
  const superseded = list.load({ readVideos: signal => { previousSignal = signal; return previous.promise; }, isCurrent: () => true });
  await list.load({ readVideos: () => [{ id: 4 }], isCurrent: () => true });
  assert.equal(previousSignal.aborted, true);
  previous.resolve(entries);
  await superseded;
  assert.deepEqual(list.getVideos(), [{ id: 4 }]);
});

const communityService = overrides => createCommunityVideoService({
  extractTrackId: () => "track", readSpotifyData: () => null, getUserHash: () => "listener",
  readSyncData: () => ({ resolveTrackIsrc: async () => "USAAA2600001" }), getApiHeaders: headers => headers,
  requireDiscordAuth: async () => {}, translate: key => key, shouldHideDisliked: () => true, logDebug() {},
  ...overrides,
});

test("a video list that could not be read is reported as an error and not as an empty list", async t => {
  t.mock.method(console, "error", () => {});
  let answer = async () => { throw new TypeError("Failed to fetch"); };
  const service = communityService({ request: () => answer() });
  const errors = [];
  const list = createCommunityVideoList({ onList() {}, onLoading() {}, onError: error => errors.push(error) });
  const load = () => list.load({
    readVideos: async signal => normalizeCommunityVideoList(await service.getCommunityVideos("spotify:track:track", { signal })),
    isCurrent: () => true,
  });
  await load();
  assert.deepEqual(errors, [false, true]);

  answer = async () => ({ json: async () => ({ success: true, data: { videos: [] } }) });
  await load();
  assert.deepEqual(errors, [false, true, false]);
  assert.deepEqual(list.getVideos(), []);
});

test("only a stored video, vote or deletion lets the background ask for its video again", async t => {
  t.mock.method(console, "error", () => {});
  let changes = 0;
  let success = true;
  const service = communityService({
    onVideosChanged: () => { changes++; },
    request: async () => ({ ok: success, json: async () => ({ success }) }),
  });
  const actions = [
    () => service.submitCommunityVideo("spotify:track:track", "FirstVideo1", "Title"),
    () => service.voteCommunityVideo(1, 1),
    () => service.deleteCommunityVideo(1),
  ];
  for (const action of actions) await action();
  assert.equal(changes, 3);
  success = false;
  for (const action of actions) await action().catch(() => {});
  assert.equal(changes, 3);
});

test("late automatic replacement cannot take over a newly selected video", async () => {
  const selection = createCommunityVideoSelectionRequest("playing");
  const pending = Promise.withResolvers();
  const request = (id, action) => selection.select({
    videoInfo: { youtubeVideoId: id }, action, isCurrent: () => true, onError: assert.fail,
  });
  assert.equal(selection.canReplaceHiddenVideo("playing"), true);
  const manual = request("manual", () => pending.promise);
  assert.equal(selection.canReplaceHiddenVideo("playing"), false);
  pending.resolve(true);
  assert.equal(await manual, true);
  assert.equal(selection.canReplaceHiddenVideo("playing"), false);
  assert.equal(selection.canReplaceHiddenVideo("manual"), true);
});

test("only the latest selection can report errors or commit its video", async () => {
  const selection = createCommunityVideoSelectionRequest("playing");
  const previous = Promise.withResolvers();
  const errors = [];
  const request = (id, action) => selection.select({
    videoInfo: { youtubeVideoId: id }, action, isCurrent: () => true, onError: error => errors.push(error),
  });
  const superseded = request("automatic", () => previous.promise);
  assert.equal(await request("manual", () => true), true);
  previous.reject(new Error("obsolete failure"));
  assert.equal(await superseded, false);
  assert.deepEqual(errors, []);
  assert.equal(await request("rejected", () => false), false);
  assert.equal(errors.length, 1);
  assert.equal(selection.canReplaceHiddenVideo("manual"), true);
});

function mountSubmission(utils, { isLocalVideoMode = true, toast = { error: assert.fail, success: assert.fail } } = {}) {
  const slots = [];
  let index;
  let effects;
  const scope = new AbortController();
  const react = {
    useState(initial) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = typeof initial === "function" ? initial() : initial;
      return [slots[slot], value => { slots[slot] = value; }];
    },
    useRef(initial) {
      const slot = index++;
      return slots[slot] ??= { current: initial };
    },
    useCallback(callback, dependencies) {
      const slot = index++;
      const previous = slots[slot];
      if (!previous || dependencies.some((item, i) => !Object.is(item, previous.dependencies[i]))) {
        slots[slot] = { callback, dependencies };
      }
      return slots[slot].callback;
    },
    useEffect(effect, dependencies) {
      const slot = index++;
      const previous = slots[slot];
      if (!previous || dependencies.some((item, i) => !Object.is(item, previous.dependencies[i]))) {
        effects.push(() => {
          previous?.cleanup?.();
          slots[slot] = { cleanup: effect(), dependencies };
        });
      }
    },
  };
  const useForm = createCommunityVideoSubmission({ react, utils, i18n: { t: key => key }, toast });
  return {
    render() {
      index = 0;
      effects = [];
      const view = useForm({ trackUri: "spotify:track:testing", isLocalVideoMode, defaultStartTime: 0,
        signal: scope.signal, isCurrent: () => !scope.signal.aborted,
        selectVideo: () => assert.fail("a closed form cannot apply a video"),
      });
      for (const effect of effects) effect();
      return view;
    },
  };
}

const firstId = "FirstVideo1";
const secondId = "OtherVideo2";

test("a slow title cannot replace the new video's title or preview", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const requests = new Map();
  const env = mountSubmission({
    getYouTubeVideoTitle(id, { signal } = {}) {
      const response = Promise.withResolvers();
      requests.set(id, { ...response, signal });
      return response.promise;
    },
  });
  await env.render().openSubmitForm();
  env.render().form.setSubmitUrl(firstId);
  env.render();
  t.mock.timers.tick(500);
  env.render().form.setSubmitUrl(secondId);
  assert.equal(env.render().form.formPreviewVideoId, null);
  t.mock.timers.tick(500);
  requests.get(secondId).resolve("Current title");
  await requests.get(secondId).promise;
  requests.get(firstId).resolve("Previous title");
  await requests.get(firstId).promise;
  const form = env.render().form;
  assert.equal(form.submitVideoTitle, "Current title");
  assert.equal(form.formPreviewVideoId, secondId);
  assert.equal(requests.get(firstId).signal.aborted, true);
});

test("the video form sends only signed-out users to the account settings", async () => {
  const events = [];
  let failure = new TypeError("Failed to fetch");
  const env = mountSubmission({
    requireDiscordAuth: async () => { throw failure; },
    promptDiscordLoginRequired: message => events.push(["sign in", message]),
  }, { isLocalVideoMode: false, toast: { error: message => events.push(["error", message]) } });
  await env.render().openSubmitForm();
  failure = Object.assign(new Error("Sign in first"), { code: "discord_login_required" });
  await env.render().openSubmitForm();
  assert.deepEqual(events, [["error", "settingsAdvanced.aboutTab.account.loadFailed"], ["sign in", "Sign in first"]]);
  assert.equal(env.render().showSubmitForm, false);
});

test("validation that finishes after its draft is cancelled cannot apply a video", async () => {
  const validation = Promise.withResolvers();
  const env = mountSubmission({ validateYouTubeVideo: () => validation.promise });
  await env.render().openSubmitForm();
  env.render().form.setSubmitUrl(firstId);
  const pending = env.render().form.handleSubmit();
  env.render().resetSubmitForm();
  validation.resolve({ valid: true, title: "Expired draft title" });
  await pending;
  assert.equal(env.render().showSubmitForm, false);
  assert.equal(env.render().form.isSubmitting, false);
});

test("closing a title lookup skips the fallback request", async () => {
  const aborter = new AbortController();
  const response = Promise.withResolvers();
  const calls = [];
  const service = createYouTubeVideoMetadata({
    request(url, options) {
      calls.push({ url, options });
      return calls.length === 1 ? response.promise : Promise.resolve(Response.json({ title: "Unexpected fallback" }));
    },
  });
  const pending = service.getYouTubeVideoTitle(firstId, { signal: aborter.signal });
  aborter.abort();
  response.reject(aborter.signal.reason);
  assert.equal(await pending, null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.signal.aborted, true);
});

test("closing the draft during account verification prevents an unsent submission", async () => {
  const aborter = new AbortController();
  const authorization = Promise.withResolvers();
  const started = Promise.withResolvers();
  const posts = [];
  const service = createCommunityVideoService({
    extractTrackId: () => "test-track", readSpotifyData: () => null,
    readSyncData: () => ({ resolveTrackIsrc: async () => "USTST2600001" }),
    requireDiscordAuth() { started.resolve(); return authorization.promise; },
    request: async url => { posts.push(url); return Response.json({ success: true }); },
    getApiHeaders: headers => headers, translate: key => key, logDebug() {},
  });
  const pending = service.submitCommunityVideo("spotify:track:testing", firstId, "Title", 0, [], { signal: aborter.signal });
  await started.promise;
  aborter.abort();
  authorization.resolve();
  await assert.rejects(pending, { name: "AbortError" });
  assert.deepEqual(posts, []);
});

test("the preview of the video form follows the start time while it is typed", () => {
  const SimpleVideoPreview = () => null;
  const elements = node => Array.isArray(node) ? node.flatMap(elements)
    : node?.type ? [node, ...elements(node.children)] : [];
  const Form = createCommunityVideoSubmissionForm({
    react: { createElement: (type, props, ...children) => ({ type, props, children }) }, i18n: { t: key => key }, SimpleVideoPreview,
  });
  const started = submitStartTime => elements(Form({ form: { submitStartTime, submitSkipSegments: [], formPreviewVideoId: firstId } }))
    .find(({ type }) => type === SimpleVideoPreview).props.startTime;
  assert.deepEqual(["", "1", "12", "12,", "12,5", "12.5", ".", "-", "abc"].map(started), [0, 1, 12, 12, 12.5, 12.5, 0, 0, 0]);
});

test("every address YouTube gives a video is accepted", () => {
  const id = "dQw4w9WgXcQ";
  for (const address of [
    id, "https://www.youtube.com/watch?v=" + id, "https://www.youtube.com/watch?v=" + id + "&t=42s", "youtu.be/" + id,
    "https://youtu.be/" + id + "?si=share", "https://m.youtube.com/watch?app=desktop&v=" + id,
    "https://www.youtube.com/watch?list=PL123&index=2&v=" + id + "&t=1", "https://music.youtube.com/watch?v=" + id + "&list=RD1",
    "https://www.youtube.com/shorts/" + id, "https://www.youtube.com/live/" + id + "?feature=share", "https://www.youtube.com/v/" + id,
    "https://www.youtube.com/embed/" + id, "https://www.youtube-nocookie.com/embed/" + id,
  ]) assert.equal(extractYouTubeVideoId(address), id, address);
  for (const address of [
    "", null, "https://www.youtube.com/", "https://www.youtube.com/playlist?list=PL12345678901", "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/@channel/videos", "https://example.com/watch?v=" + id, "https://www.youtube.com/watch?list=PL1#v=" + id,
  ]) assert.equal(extractYouTubeVideoId(address), null, address);
});

test("a video cannot be submitted for a song without a known recording, and the reason is translated", async () => {
  const service = communityService({
    readSyncData: () => ({ resolveTrackIsrc: async () => "", getTrackIsrc: () => "" }), request: () => assert.fail("nothing is sent"),
  });
  await assert.rejects(service.submitCommunityVideo("spotify:track:track", firstId, "Title"), { message: "communityVideo.isrcMissing" });
});

test("a vote that could not be stored is reported", async () => {
  const slots = [], effects = [], messages = [];
  let index = 0;
  const memo = value => slots[index++] ??= { value };
  const { CommunityVideoSelector } = createCommunityVideoSelector({
    host: new EventTarget(), config: { visual: {} }, i18n: { t: key => key }, storage: {}, spicetify: {}, videoHelper: {},
    toast: { error: message => messages.push(message), success: assert.fail },
    react: {
      createElement: (type, props) => ({ type, props }),
      useState: initial => {
        const slot = memo(typeof initial === "function" ? initial() : initial);
        return [slot.value, value => { slot.value = typeof value === "function" ? value(slot.value) : value; }];
      },
      useRef: initial => memo({ current: initial }).value,
      useCallback: callback => memo(callback).value,
      useEffect: effect => { effects.push(effect); },
    },
    utils: {
      getCurrentUserHash: () => "listener", extractTrackId: () => "track", getCommunityVideos: async () => [],
      voteCommunityVideo: async () => votes.shift(),
    },
  });
  const votes = [null, { data: { likes: 1, dislikes: 0, score: 1 } }];
  const selector = CommunityVideoSelector({ trackUri: "spotify:track:track" });
  const { handleVote } = selector.type(selector.props).props;
  effects.forEach(effect => effect());
  await handleVote(7, null, 1);
  assert.deepEqual(messages, ["messages.error"]);
  await handleVote(7, null, 1);
  assert.deepEqual(messages, ["messages.error"], "a stored vote needs no message");
});
