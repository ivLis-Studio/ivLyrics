import assert from "node:assert/strict";
import test from "node:test";
import { createShareImageModal } from "#ivlyrics/features/share/shareImageDialog.mjs";
import { DEFAULT_SETTINGS, PRESETS } from "#ivlyrics/features/share/shareImagePresets.mjs";
import { createCommunityVideoSelectorView } from "#ivlyrics/features/video/communityVideoSelectorView.mjs";

/** A window whose document belongs to an open dialog: Escape reaches the window first, the dialog, then whatever is below. */
function createDialogPath() {
  const listeners = { window: [], document: [] };
  const target = name => ({
    addEventListener(type, listener, options) {
      if (type === "keydown") listeners[name].push({ listener, capture: options === true || options?.capture === true });
    },
    removeEventListener(type, listener) { listeners[name] = listeners[name].filter(entry => entry.listener !== listener); },
  });
  const document = target("document");
  let closed = 0;
  document.addEventListener("keydown", event => { if (event.key === "Escape") closed += 1; }, true);
  return {
    host: { ...target("window"), document, requestAnimationFrame: () => 0, cancelAnimationFrame() {} },
    get closed() { return closed; },
    press(key) {
      let stopped = false;
      const stop = () => { stopped = true; };
      const event = { key, preventDefault() {}, stopPropagation: stop, stopImmediatePropagation: stop };
      for (const [name, capture] of [["window", true], ["document", true], ["document", false], ["window", false]]) {
        for (const entry of [...listeners[name]]) if (!stopped && entry.capture === capture) entry.listener(event);
      }
    },
  };
}

/** Renders a component with its state and runs its effects, as often as asked. */
function mount(component) {
  const slots = [];
  let cursor = 0;
  let effects = [];
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState(initial) {
      const slot = slots[cursor++] ??= { value: initial };
      return [slot.value, value => { slot.value = typeof value === "function" ? value(slot.value) : value; }];
    },
    useMemo: compute => { cursor += 1; return compute(); },
    useRef: initial => slots[cursor++] ??= { current: initial },
    useEffect(effect) {
      const slot = slots[cursor++] ??= {};
      effects.push(() => { slot.leave?.(); slot.leave = effect(); });
    },
    useLayoutEffect() { cursor += 1; },
  };
  const render = component(react);
  return props => {
    cursor = 0;
    effects = [];
    const tree = render(props);
    effects.forEach(effect => effect());
    return tree;
  };
}
const elements = node => Array.isArray(node) ? node.flatMap(elements) : node?.type ? [node, ...elements(node.children)] : [];

test("Escape in the question before a video is deleted leaves the video dialog open", () => {
  const path = createDialogPath();
  const answers = [];
  const render = mount(react => {
    const View = createCommunityVideoSelectorView({ host: path.host, react, i18n: { t: key => key } });
    const question = elements(View({ visibleVideos: [], isLoading: true, deleteConfirmId: 1 })).at(-1);
    return props => question.type({ ...question.props, ...props });
  });
  const onCancel = () => answers.push("cancel");

  render({ isOpen: true, onCancel });
  path.press("a");
  path.press("Escape");
  assert.deepEqual([answers, path.closed], [["cancel"], 0]);
  assert.equal(render({ isOpen: false, onCancel }), null);
  path.press("Escape");
  assert.deepEqual([answers, path.closed], [["cancel"], 1], "the next press closes the dialog");
});

test("Escape in the copyright notice keeps the share dialog with its lines", () => {
  const path = createDialogPath();
  const render = mount(react => createShareImageModal({
    react, host: path.host, translate: key => key, notify: assert.fail, readTheme: () => "dark", canShare: () => false,
    image: { DEFAULT_SETTINGS, PRESETS },
  }));
  const props = { lyrics: [{ originalText: "One" }, { originalText: "Two" }], trackInfo: { name: "Song", artist: "Artist" }, onClose: assert.fail };
  const find = name => elements(render(props)).filter(node => String(node.props.className).split(" ").includes(name));
  const chosen = () => find("share-image-modal-lyric-line").filter(node => node.props["data-selected"] === true || node.props["data-selected"] === "true").length;

  find("share-image-modal-lyric-line")[1].props.onClick();
  elements(find("share-image-modal-actions")).find(node => node.type === "button").props.onClick({});
  assert.equal(find("share-image-copyright-shell").length, 1);
  path.press("Escape");
  assert.equal(find("share-image-copyright-shell").length, 0, "the notice is answered");
  assert.deepEqual([chosen(), path.closed], [1, 0]);
  path.press("Escape");
  assert.equal(path.closed, 1, "the next press closes the dialog");
});
