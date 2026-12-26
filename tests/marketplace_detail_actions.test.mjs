import assert from "node:assert/strict";
import test from "node:test";
import { createMarketplacePage } from "#ivlyrics/features/marketplace/Marketplace.js";
import { createMarketplaceDetails } from "#ivlyrics/features/marketplace/marketplaceDetails.mjs";

function mount(create) {
	const slots = [];
	let cursor = 0, effects = [];
	const state = initial => {
		const index = cursor++;
		if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
		return [slots[index], value => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
	};
	const react = {
		memo: component => component, useMemo: create => create(), useCallback: callback => callback, useState: state,
		useRef: value => state({ current: value })[0],
		useEffect(effect) { const [ran, setRan] = state(false); if (!ran) { setRan(true); effects.push(effect); } },
		createElement: (type, props, ...children) => ({ type, props: { ...props, children: children.flat(Infinity) } }),
	};
	const Component = create(react);
	return props => {
		cursor = 0;
		const tree = Component(props);
		effects.splice(0).forEach(effect => effect());
		return tree;
	};
}
const nodes = node => node?.props ? [node, ...node.props.children.flatMap(nodes)] : [];
const i18n = { t: key => key.replace("marketplace.", ""), getCurrentLanguage: () => "en" };
const addon = { id: "owner/repo/addon", name: "Addon", type: "lyrics", version: "2" };

test("the detail page names the action that is running", async () => {
	const cards = { AddonCard: () => null, SidebarMiniCard: () => null, formatStarCount: String, getAddonTypeLabel: String };
	const render = mount(react => createMarketplaceDetails({ react, i18n, cards, MarkdownDescription: () => null, ConfirmModal: "confirm" }).AddonDetail);
	const running = Promise.withResolvers();
	const props = { addon: { ...addon, isInstalled: true, hasUpdate: true }, allAddons: [], onUpdate: () => running.promise, onUninstall: () => running.promise };
	const buttons = extra => nodes(render({ ...props, ...extra })).filter(node => /marketplace-btn/.test(node.props.className));
	const labels = extra => buttons(extra).map(node => [node.props.children[0], Boolean(node.props.disabled)]);
	assert.deepEqual(labels(), [["update", false], ["uninstall", false]]);
	const update = buttons()[0].props.onClick();
	assert.deepEqual(labels(), [["installing", true], ["uninstall", true]]);
	running.resolve();
	await update;

	const uninstall = nodes((buttons()[1].props.onClick(), render(props))).find(node => node.type === "confirm").props.onConfirm();
	assert.deepEqual(labels(), [["update", true], ["uninstalling", true]]);
	await uninstall;
	assert.deepEqual(labels(), [["update", false], ["uninstall", false]]);

	const available = { addon: { ...addon, isInstalled: false, hasUpdate: false } };
	assert.deepEqual(labels(available), [["install", false]]);
	assert.deepEqual(labels({ ...available, isInstalling: true }), [["installing", true]]);
});

test("an install shows its progress with and without the disclaimer", async () => {
	for (const disclaimerDismissed of ["1", null]) {
		const running = Promise.withResolvers();
		const manager = { readyPromise: Promise.resolve(), on: () => () => {}, getInstalledAddons: () => [], installAddon: () => running.promise,
			fetchAddonList: async () => ({ addons: [addon] }) };
		const render = mount(react => createMarketplacePage({
			react, i18n, utils: {}, toast: { success() {}, error() {} }, readManager: () => manager,
			host: { localStorage: { getItem: () => disclaimerDismissed } },
		}));
		const find = name => nodes(render({})).find(node => name in node.props)?.props;
		render({});
		await new Promise(setImmediate);
		find("addon").onClick(addon);
		assert.equal(find("isInstalling").isInstalling, false);
		find("onInstall").onInstall(addon);
		if (!disclaimerDismissed) find("onConfirm").onConfirm();
		assert.equal(find("isInstalling").isInstalling, true);
		running.resolve(true);
		await new Promise(setImmediate);
		assert.equal(find("isInstalling").isInstalling, false);
	}
});
