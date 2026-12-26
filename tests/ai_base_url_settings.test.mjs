import { readAiProviderFixture } from "./fixtures/ai-provider.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";

const HOST = "https://api.example.test/v1";
const flush = () => new Promise(resolve => setImmediate(resolve));

// Renders nested components with state per position, which is all these forms use.
function createRenderer() {
    const states = new Map();
    let state, cursor, effects = [];
    const React = {
        createElement: (type, props, ...children) => ({ type, props: { ...props, children: children.flat(Infinity) } }),
        useState(initial) {
            const slots = state, index = cursor++;
            if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
            return [slots[index], value => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
        },
        useCallback: callback => callback,
        useEffect(effect, deps) {
            const slots = state, index = cursor++;
            if (slots[index]?.deps.every((value, position) => Object.is(value, deps[position]))) return;
            effects.push(() => { slots[index]?.dispose?.(); slots[index] = { deps, dispose: effect() }; });
        },
    };
    const expand = (node, path) => {
        if (Array.isArray(node)) return node.flatMap((child, index) => expand(child, path + "/" + (child?.props?.key ?? index)));
        if (!node?.type) return [];
        if (typeof node.type !== "function") return [node, ...expand(node.props.children, path)];
        const id = path + ":" + node.type.name;
        if (!states.has(id)) states.set(id, []);
        state = states.get(id);
        cursor = 0;
        return expand(node.type(node.props), id);
    };
    return {
        React,
        render(Component) {
            const nodes = expand(React.createElement(Component), "");
            effects.splice(0).forEach(run => run());
            return nodes;
        },
    };
}

function openSettings(file, stored) {
    const settings = new Map(Object.entries(stored));
    const requests = [];
    let addon;
    const renderer = createRenderer();
    const window = {
        I18n: { t: key => key },
        AIAddonManager: {
            register(value) { addon = value; },
            getAddonSetting: (_id, key, fallback) => settings.get(key) ?? fallback,
            setAddonSetting: (_id, key, value) => settings.set(key, value),
            getProviderRequestAttempts: () => 1,
        },
        async ivLyricsFetch(url) { requests.push(new URL(url).origin); return Response.json({ data: [], models: [] }); },
    };
    window.window = window;
    vm.runInNewContext(readAiProviderFixture(file), {
        window, Spicetify: { React: renderer.React }, console, URL, TextDecoder,
        setTimeout(callback) { callback(); return 1; }, clearTimeout() {},
    });
    const Settings = addon.getSettingsUI();
    const render = () => renderer.render(Settings);
    return {
        settings, requests,
        async input(value) {
            const field = render().find(node => node.type === "input" && node.props.value === value);
            assert.ok(field, "no input shows " + value);
            await flush();
            return field.props;
        },
    };
}

const forms = {
    "the primary OpenAI-compatible provider": ["Addon_AI_ChatGPT.js", { "api-keys": "secret-key", "base-url": HOST, model: "m" }, h => h.settings.get("base-url")],
    "an additional OpenAI-compatible provider": ["Addon_AI_ChatGPT.js", {
        "api-keys": "", "fallback-providers": [{ id: "backup", name: "Backup", baseUrl: HOST, apiKeys: "secret-key", model: "m", enabled: true, capabilities: {} }],
    }, h => h.settings.get("fallback-providers")[0].baseUrl],
    Gemini: ["Addon_AI_Gemini.js", { "api-keys": "secret-key", "base-url": HOST, model: "m" }, h => h.settings.get("base-url")],
};

for (const [name, [file, stored, readBaseUrl]] of Object.entries(forms)) {
    test(`typing the address of ${name} sends its key only to the finished address`, async () => {
        const h = openSettings(file, stored);
        await h.input(HOST);
        assert.deepEqual(h.requests.splice(0), ["https://api.example.test"]);

        let shown = HOST;
        for (const typed of ["https://o", "https://other", "https://other.example/v1"]) {
            (await h.input(shown)).onChange({ target: { value: typed } });
            shown = typed;
        }
        const field = await h.input(shown);
        assert.equal(readBaseUrl(h), HOST);
        assert.deepEqual(h.requests, []);

        field.onKeyDown({ key: "a" });
        assert.equal(readBaseUrl(h), HOST);
        field.onKeyDown({ key: "Enter" });
        (await h.input(shown)).onBlur();
        await h.input(shown);
        assert.equal(readBaseUrl(h), "https://other.example/v1");
        assert.deepEqual(h.requests, ["https://other.example"]);
    });
}
