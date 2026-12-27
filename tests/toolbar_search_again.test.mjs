import assert from "node:assert/strict";
import test from "node:test";
import { createToolbarActionMenus } from "../src/app/toolbar/createToolbarActionMenus.mjs";
import { createLyricsPageToolbar } from "../src/lyrics/lyricsPageToolbar.mjs";

const trackUri = "spotify:track:AAAAAAAAAAAAAAAAAAAAAA";
const react = { memo: component => component, createElement: (type, props, ...children) => ({ type, props, children }) };

function openCurrentTrackMenu(toolbar) {
  const calls = [];
  const page = { reloadLyrics: (...args) => calls.push(["reload", ...args]) };
  const { actions } = createLyricsPageToolbar({ page, modes: {} });
  const { CurrentTrackMenu } = createToolbarActionMenus({
    react, translate: key => key, getOptionsText: key => key, readProviders: () => [], dialogs: {},
    ToolbarMenuItem: "item", ToolbarMenuList: "list",
  });
  const menu = CurrentTrackMenu({ toolbar: { trackUri, ...toolbar }, actions, onOpenView() {}, closePanel: () => calls.push(["close"]) });
  return { calls, item: menu.children.find(child => child?.props?.label === "menu.searchLyricsAgain") };
}

test("a song without lyrics can be looked up again from the menu of the current track", () => {
  const { calls, item } = openCurrentTrackMenu({ hasLyrics: false });
  item.props.onClick();
  assert.deepEqual(calls, [["close"], ["reload", true, trackUri]]);
});

test("another search is only offered where the providers found nothing", () => {
  for (const toolbar of [
    { hasLyrics: true }, { hasLyrics: false, isLyricsLoading: true }, { hasLyrics: false, isLocalTrack: true }, { hasLyrics: false, trackUri: "" },
  ]) assert.equal(openCurrentTrackMenu(toolbar).item, undefined, JSON.stringify(toolbar));
});
