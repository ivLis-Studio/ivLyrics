import assert from "node:assert/strict";
import test from "node:test";
import { readPcStylesheet } from "../.github/scripts/pc_stylesheet.mjs";
import { createVinylRecordPlayer } from "../src/features/player/vinylRecordPlayer.mjs";

const css = readPcStylesheet().replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    selector: selector.trim().replace(/\s+/g, " "),
    declarations: body.split(";").filter((line) => line.includes(":")).map((line) => {
        const separator = line.indexOf(":");
        return [line.slice(0, separator).trim(), line.slice(separator + 1).trim().replace(/\s+/g, " ")];
    }),
}));
const declarationsOf = (matches) => rules.filter(({ selector }) => matches(selector)).flatMap(({ declarations }) => declarations);
const endsWith = (name) => (selector) => selector.endsWith(name);
const valueOf = (declarations, property) => declarations.findLast(([name]) => name === property)?.[1];

function renderPlayer(props) {
    const noop = () => {};
    const react = {
        Fragment: "fragment",
        memo: (component) => component,
        createElement: (type, elementProps, ...children) => ({ type, props: elementProps || {}, children: children.flat(Infinity).filter(Boolean) }),
        useState: (initial) => [typeof initial === "function" ? initial() : initial, noop],
        useRef: (current) => ({ current }),
        useMemo: (create) => create(),
        useCallback: (callback) => callback,
        useEffect: noop,
        useLayoutEffect: noop,
    };
    const host = { requestAnimationFrame: noop, cancelAnimationFrame: noop, addEventListener: noop, removeEventListener: noop };
    const VinylPlayer = createVinylRecordPlayer({ react, host, document: {}, i18n: { t: (key) => key }, useRotationSpeed: () => ({ current: null }) });
    const expand = (node) => {
        if (!node || typeof node !== "object") return [node];
        if (typeof node.type === "function") return expand(node.type(node.props));
        const children = node.children.flatMap(expand);
        return node.type === "fragment" ? children : [{ ...node, children }];
    };
    return expand({ type: VinylPlayer, props: { title: "Song", artist: "Artist", album: "Album", trackUri: "a", duration: 200000, position: 0, ...props } })[0];
}
const find = (node, className) => [
    ...(String(node?.props?.className ?? "").split(" ").includes(className) ? [node] : []),
    ...(node?.children ?? []).flatMap((child) => find(child, className)),
];

// The compositor draws a filter or a blend mode again in every frame in which
// something inside it moves, which took a computer without a graphics chip most of its time.
test("the turning parts of a record lie beside the disc with the shadow", () => {
    const player = renderPlayer({ incomingTrack: { uri: "b", title: "Next", artist: "Artist", album: "Album" } });
    const shells = [...find(player, "ivlyrics-vinyl-record-shell"), ...find(player, "ivlyrics-vinyl-incoming-record-shell")];
    assert.equal(shells.length, 2);
    for (const shell of shells) {
        assert.deepEqual(shell.children.map((child) => child.props.className), ["ivlyrics-vinyl-record", "ivlyrics-vinyl-motion", "ivlyrics-vinyl-label"]);
        assert.deepEqual(shell.children[0].children, []);
    }
});

test("no filter or blend mode encloses a turning part of the record", () => {
    const shell = declarationsOf(endsWith(".ivlyrics-vinyl-record-shell"));
    assert.ok(shell.length > 20);
    assert.deepEqual(shell.filter(([name, value]) => name === "filter" || (name === "will-change" && value.includes("filter"))), []);
    assert.equal(valueOf(declarationsOf(endsWith(".ivlyrics-vinyl-motion")), "mix-blend-mode"), undefined);
    // Every phase still sets its own shadow, and the disc fades from one to the next.
    assert.ok(shell.filter(([name]) => name === "--iv-vinyl-record-shadow").length >= 10);
    const disc = declarationsOf((selector) => selector === ".ivlyrics-vinyl-record");
    assert.equal(valueOf(disc, "filter"), "var(--iv-vinyl-record-shadow, none)");
    assert.equal(valueOf(disc, "transition"), "filter var(--iv-vinyl-record-duration) ease");
});

test("the shadow of the record keeps to reduced motion and to the change of a track", () => {
    const covered = (property, value) => rules.some(({ selector, declarations }) => /\.ivlyrics-vinyl-record(,|$)/.test(selector)
        && selector.includes(".ivlyrics-vinyl-record-shell") && valueOf(declarations, property) === value);
    assert.equal(rules.filter(({ selector, declarations }) => /\.ivlyrics-vinyl-record(,|$)/.test(selector)
        && valueOf(declarations, "transition-duration") === "1ms !important").length, 2);
    assert.ok(covered("transition", "none"));
});

test("the LP view does not hold a finished fade", () => {
    const [overlay] = declarationsOf((selector) => selector === ".fullscreen-vinyl-overlay").filter(([name]) => name === "animation");
    assert.match(overlay[1], /^fullscreen-vinyl-overlay-in .* backwards$/);
    const player = valueOf(declarationsOf((selector) => selector === ".fullscreen-vinyl-overlay.is-open>.ivlyrics-vinyl-player"), "animation").split(/,\s*(?=fullscreen)/);
    assert.match(player.find((animation) => animation.startsWith("fullscreen-vinyl-overlay-in")), / backwards$/);
    const movement = /@keyframes fullscreen-vinyl-player-in \{([\s\S]*?)\n\}/.exec(css)[1];
    assert.match(movement, /transform:/);
    assert.doesNotMatch(movement, /opacity/);
});

test("in a portrait window a still layer casts the wide shadow while the record turns", () => {
    const portrait = ".ivlyrics-vinyl-player--portrait-layout";
    const turning = rules.find(({ selector }) => selector.startsWith(portrait + ".is-playing:not(") && selector.endsWith(")"));
    assert.equal(valueOf(turning.declarations, "filter"), "none");
    assert.equal(valueOf(turning.declarations, "--iv-vinyl-ground-display"), "block");
    // The player changes its outline while a track changes.
    const transitions = new Set(css.match(/\.is-track-[\w-]+/g));
    assert.ok(transitions.size >= 7);
    for (const transition of transitions) assert.ok(turning.selector.includes(transition), transition);

    const ground = declarationsOf((selector) => selector === ".ivlyrics-vinyl-ground");
    assert.equal(valueOf(ground, "display"), "var(--iv-vinyl-ground-display, none)");
    assert.match(valueOf(ground, "filter"), /^drop-shadow\(/);
    assert.match(valueOf(declarationsOf((selector) => selector === portrait), "filter"), /^drop-shadow\(/, "in every other state the player has the shadow itself");
    assert.equal(find(renderPlayer({}), "ivlyrics-vinyl-ground").length, 1);
});
