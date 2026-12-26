import assert from "node:assert/strict";
import test from "node:test";
import { createCreatorProfileFooter } from "../src/lyrics/creator-profile/profileFooter.mjs";

// Renders the footer with its open profile window until no state changes.
function mount(component, props, attachRef) {
  const instances = new Map();
  let owner, cursor, dirty = true, effects = [], tree;
  const slot = (create) => owner.slots[cursor++] ??= create();
  const changed = (a, b) => !a || !b || a.some((value, index) => !Object.is(value, b[index]));
  const react = {
    Fragment: "fragment", memo: (type) => type,
    createElement: (type, elementProps, ...children) => ({ type, props: { ...elementProps, children } }),
    useState(initial) {
      const state = slot(() => {
        const created = { value: typeof initial === "function" ? initial() : initial };
        created.set = (next) => {
          const value = typeof next === "function" ? next(created.value) : next;
          if (!Object.is(value, created.value)) { created.value = value; dirty = true; }
        };
        return created;
      });
      return [state.value, state.set];
    },
    useRef: (current) => slot(() => ({ current })),
    useMemo(create, deps) {
      const memo = slot(() => ({}));
      if (changed(memo.deps, deps)) Object.assign(memo, { deps, value: create() });
      return memo.value;
    },
    useCallback: (callback, deps) => react.useMemo(() => callback, deps),
    useEffect(effect, deps) {
      const entry = slot(() => ({}));
      if (changed(entry.deps, deps)) { entry.deps = deps; effects.push(entry, effect); }
    },
  };
  const expand = (node, path) => {
    if (Array.isArray(node)) return node.map((child, index) => expand(child, path + "/" + (child?.props?.key ?? index)));
    if (!node || typeof node !== "object") return node;
    if (typeof node.type !== "function") {
      if (node.props.ref) attachRef(node.props.ref, node);
      return { ...node, props: { ...node.props, children: expand(node.props.children, path + "/" + node.type) } };
    }
    let instance = instances.get(path);
    if (instance?.type !== node.type) instances.set(path, instance = { type: node.type, slots: [] });
    const outer = [owner, cursor];
    [owner, cursor] = [instance, 0];
    const output = node.type(node.props);
    [owner, cursor] = outer;
    return expand(output, path + ">");
  };
  const Component = component(react);
  const elements = (node) => Array.isArray(node) ? node.flatMap(elements)
    : node && typeof node === "object" ? [node, ...elements(node.props.children)] : [];
  return {
    async settle() {
      for (let idle = 0; idle < 5;) {
        await new Promise((resolve) => setImmediate(resolve));
        if (!dirty) { idle++; continue; }
        idle = 0;
        dirty = false;
        tree = expand({ type: Component, props }, "");
        const pending = effects;
        effects = [];
        for (let index = 0; index < pending.length; index += 2) {
          pending[index].cleanup?.();
          pending[index].cleanup = pending[index + 1]();
        }
      }
    },
    find: (className) => elements(tree).filter((node) => String(node.props?.className ?? "").split(" ").includes(className)),
  };
}

function setup() {
  // The reader is at the end of the list as long as nothing is left to scroll.
  const body = { scrollHeight: 600, scrollTop: 0, clientHeight: 600 };
  const requests = [], errors = [];
  const contributors = [{ name: "Maker", userHash: "123456789012345678", profileAvailable: true }];
  const app = mount((react) => createCreatorProfileFooter({
    react, translate: () => "", fetchCover: async () => null, getPlaylistPickerButton: () => "picker",
    profileApi: {
      isDiscordUserHash: () => false, getCreatorDecorationDefaults: () => ({}),
      fetchSyncCreatorProfile: (_userHash, options) => new Promise((resolve, reject) => requests.push({
        ...options, fail: () => reject(new Error("Server error")),
        answer: () => resolve({
          userHash: "123456789012345678", stats: { trackCount: 40 }, greeting: "", filters: { artist: options.artist },
          contributions: Array.from({ length: 12 }, (_, index) => ({ trackId: (options.artist ?? "all") + (options.offset + index), provider: "p" })),
          pagination: { hasMore: options.offset < 24, nextOffset: options.offset + 12 },
          artistStats: { items: [{ name: "Artist", count: 30 }] },
        }),
      })),
    },
    notify: { error: (message) => errors.push(message), warning() {}, success() {} },
    readTheme: () => "dark", writeTheme() {}, prefersLightTheme: () => false,
    getLocaleCandidates: () => ["en"], getDefaultLocale: () => "en", getReactDOM: () => null, getPortalBody: () => null,
    listenForKeyDown: () => () => {}, openTrack() {},
  }), { provider: "lrclib", contributors }, (ref, node) => {
    if (node.props.className === "lyrics-creator-profile-body") ref.current = body;
  });
  return {
    app, body, requests, errors,
    asked: () => requests.map((request) => [request.artist, request.offset]),
    async open() {
      await app.settle();
      app.find("lyrics-credit-footer-link")[0].props.onClick({ stopPropagation() {} });
      await app.settle();
    },
    async answer(kind = "answer") { requests.at(-1)[kind](); await app.settle(); },
    async scrollTo(top) { body.scrollTop = top; app.find("lyrics-creator-profile-body")[0].props.onScroll(); await app.settle(); },
    async pickArtist() { app.find("lyrics-creator-profile-artist-chip")[0].props.onClick(); await app.settle(); },
    tracks: () => app.find("lyrics-creator-profile-track-open").length,
    status: () => [app.find("lyrics-creator-profile-load-more").length, app.find("lyrics-creator-profile-list-status").length],
  };
}

test("a page that fails is requested again only after the reader returns to the end of the list", async () => {
  const h = setup();
  await h.open();
  await h.answer();
  assert.deepEqual(h.asked(), [[null, 0], [null, 12]], "a list that fits loads its next page");
  await h.answer("fail");
  assert.deepEqual([h.asked().length, h.errors, h.status()], [2, ["Server error"], [0, 0]]);
  h.body.scrollHeight = 1600;
  await h.scrollTo(1000);
  assert.equal(h.asked().length, 2, "still at the end");
  await h.scrollTo(0);
  await h.scrollTo(1000);
  assert.deepEqual(h.asked().at(-1), [null, 12]);
  await h.answer();
  assert.deepEqual([h.tracks(), h.asked().at(-1)], [24, [null, 24]], "paging goes on");
});

test("choosing an artist while the next page loads shows that artist and keeps paging", async () => {
  const h = setup();
  await h.open();
  await h.answer();
  const page = h.requests.at(-1);
  await h.pickArtist();
  page.answer();
  await h.app.settle();
  assert.deepEqual(h.asked(), [[null, 0], [null, 12], ["Artist", 0]]);
  assert.deepEqual(h.status(), [0, 1], "only the list refresh is still running");
  await h.answer();
  assert.deepEqual([h.tracks(), h.asked().at(-1)], [12, ["Artist", 12]]);
  await h.answer();
  await h.answer();
  assert.deepEqual([h.tracks(), h.status(), h.asked().length], [36, [0, 0], 5]);
});

test("an artist chosen after a failed page starts with its own first page", async () => {
  const h = setup();
  await h.open();
  await h.answer();
  await h.answer("fail");
  await h.pickArtist();
  assert.deepEqual(h.asked().slice(2), [["Artist", 0]]);
  await h.answer("fail");
  assert.deepEqual([h.tracks(), h.status()], [12, [1, 0]], "the list on screen stays");
  assert.deepEqual(h.asked().at(-1), [null, 12], "and goes on with its own next page");
});
