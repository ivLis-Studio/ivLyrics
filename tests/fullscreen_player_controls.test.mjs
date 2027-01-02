import assert from "node:assert/strict";
import test from "node:test";
import { createFullscreenPlaybackControls } from "#ivlyrics/features/fullscreen/fullscreenPlaybackControls.mjs";

/** The player controls of the fullscreen page with a player and a clock the test moves. */
function mountControls({ volume = 0.5, ShuffleAPI } = {}) {
    const slots = [];
    const effects = [];
    const timers = new Map();
    let cursor = 0;
    let now = 0;
    let timerId = 0;
    const changed = (slot, deps) => !slot || !deps || deps.some((value, index) => !Object.is(value, slot.deps[index]));
    const useMemo = (make, deps) => {
        const index = cursor++;
        if (changed(slots[index], deps)) slots[index] = { value: make(), deps };
        return slots[index].value;
    };
    const column = { scrolled: 0 };
    const wrapper = new EventTarget();
    const react = {
        useMemo,
        useRef: value => useMemo(() => ({ current: value }), []),
        useState: initial => {
            const slot = slots[cursor++] ??= { value: typeof initial === "function" ? initial() : initial };
            return [slot.value, next => { slot.value = typeof next === "function" ? next(slot.value) : next; }];
        },
        useEffect: (effect, deps) => {
            const index = cursor++;
            if (!changed(slots[index], deps)) return;
            slots[index] = { deps };
            effects.push(effect);
        },
        createElement: (type, props, ...children) => {
            if (props?.className === "fullscreen-volume-wrapper" && props.ref) props.ref.current = wrapper;
            return { type, props: { ...props, children } };
        },
    };
    const player = {
        volume, shuffle: false, calls: [],
        data: { isPaused: true, item: { uri: "spotify:track:one" } },
        getVolume: () => player.volume,
        setVolume: value => { player.volume = value; player.calls.push(["volume", Math.round(value * 100)]); },
        getShuffle: () => player.shuffle,
        setShuffle: value => { player.shuffle = value; player.calls.push(["shuffle", value]); },
        getRepeat: () => 0, addEventListener() {}, removeEventListener() {},
    };
    const schedule = (callback, delay, every) => { timers.set(++timerId, { callback, at: now + delay, every }); return timerId; };
    const { PlayerControls } = createFullscreenPlaybackControls({
        react, spotify: { Player: player, SVGIcons: {}, Platform: { ShuffleAPI } }, translate: key => key, getPlaylistPicker: () => ({}),
        timers: {
            setInterval: (callback, delay) => schedule(callback, delay, delay), clearInterval: id => timers.delete(id),
            setTimeout: (callback, delay) => schedule(callback, delay), clearTimeout: id => timers.delete(id),
        },
    });
    const elements = node => Array.isArray(node) ? node.flatMap(elements) : node?.props ? [node, ...elements(node.props.children)] : [];
    const render = () => {
        cursor = 0;
        const tree = PlayerControls({ show: true });
        for (const effect of effects.splice(0)) effect();
        return elements(tree);
    };
    render();
    return {
        player, column,
        button: title => render().find(node => node.type === "button" && node.props.title === "fullscreen.controls." + title),
        drag: value => render().find(node => node.type === "input").props.onChange({ target: { value: String(value) } }),
        wait(ms) {
            for (const end = now + ms; now < end;) {
                now += 100;
                for (const [id, timer] of [...timers]) {
                    if (timer.at > now) continue;
                    if (timer.every) timer.at += timer.every; else timers.delete(id);
                    timer.callback();
                }
            }
        },
        /** One wheel event over the volume. What nobody prevents scrolls the column. */
        wheel(deltaY, after = 16, deltaMode = 0) {
            now += after;
            const event = Object.assign(new Event("wheel", { cancelable: true }), { deltaY, deltaMode });
            Object.defineProperty(event, "timeStamp", { value: now });
            wrapper.dispatchEvent(event);
            // React listens passively: its handlers cannot keep the column from scrolling.
            const { onMouseEnter } = render().find(node => node.props.className === "fullscreen-volume-wrapper").props;
            onMouseEnter();
            render().find(node => node.props.className === "fullscreen-volume-wrapper").props.onWheel?.({ deltaY, deltaMode, preventDefault() {} });
            if (!event.defaultPrevented) column.scrolled += deltaY;
        },
        calls: () => player.calls.splice(0).map(([, value]) => value),
    };
}

test("the wheel over the volume moves by distance, one step per notch of a mouse", () => {
    const { wheel, calls, column, player } = mountControls({ volume: 0.5 });
    for (let notch = 0; notch < 3; notch += 1) wheel(-100, 300);
    assert.deepEqual(calls(), [55, 60, 65]);
    wheel(100, 30);
    wheel(100, 30);
    assert.deepEqual(calls(), [60, 55], "fast notches count as well");
    wheel(4, 400);
    wheel(4, 400);
    assert.deepEqual(calls(), [50, 45], "a slow wheel reports small notches on macOS");
    wheel(-3, 400, 1);
    wheel(-3, 30, 1);
    assert.deepEqual(calls(), [50, 55], "a wheel that reports lines");

    // A trackpad: 27 events of 4 px.
    for (let part = 0; part < 27; part += 1) wheel(-4, part ? 8 : 400);
    assert.deepEqual(calls(), [60, 65, 70]);
    for (let part = 0; part < 200; part += 1) wheel(-4, 8);
    assert.equal(player.volume, 1);
    calls();
    wheel(0, 400);
    assert.deepEqual(calls(), [], "sideways movement changes nothing");
    assert.equal(column.scrolled, 0, "the column behind stays where it is");
});

test("unmuting returns to the volume from before", () => {
    const { button, calls, drag, wait, wheel, player } = mountControls({ volume: 0.1 });
    button("mute").props.onClick();
    button("unmute").props.onClick();
    assert.deepEqual(calls(), [0, 10]);

    // Dragged to zero: the steps on the way there do not count.
    for (const step of [0.08, 0.05, 0.01, 0]) drag(step);
    wait(3000);
    button("unmute").props.onClick();
    assert.equal(calls().at(-1), 10);

    drag(0.7);
    button("mute").props.onClick();
    button("unmute").props.onClick();
    assert.equal(calls().at(-1), 70);
    wait(1500);
    for (let notch = 0; notch < 14; notch += 1) wheel(100, 300);
    assert.equal(player.volume < 0.01, true);
    player.volume = 0;
    wait(1500);
    button("unmute").props.onClick();
    assert.equal(calls().at(-1), 70);

    // Muted in Spotify's own bar.
    player.volume = 0.3;
    wait(1500);
    player.volume = 0;
    wait(500);
    button("unmute").props.onClick();
    assert.equal(calls().at(-1), 30);
});

test("unmuting picks half when no volume is known", () => {
    const { button, calls } = mountControls({ volume: 0 });
    button("unmute").props.onClick();
    assert.deepEqual(calls(), [50]);
});

test("the shuffle button follows a change made elsewhere", () => {
    const { button, wait, player } = mountControls();
    const active = () => button("shuffle").props.className.split(" ").includes("active");
    assert.equal(active(), false);
    player.shuffle = true;
    wait(500);
    assert.equal(active(), true);
    button("shuffle").props.onClick();
    assert.equal(player.shuffle, false, "the first click already switches it off");
    wait(500);
    assert.equal(active(), false);
});

test("two quick clicks on an older player toggle the displayed shuffle state", () => {
    const { button, wait, player, calls } = mountControls();
    player.setShuffle = value => player.calls.push(["shuffle", value]);
    button("shuffle").props.onClick();
    wait(100);
    button("shuffle").props.onClick();
    assert.deepEqual(calls(), [true, false]);
    assert.ok(!button("shuffle").props.className.includes("active"));
});

test("the shuffle button reaches Smart Shuffle and shows it, also when Spotify stops answering", async t => {
    const reported = t.mock.method(console, "error", () => {});
    let readModes = async () => [0, 1, 2];
    const { button, wait, player } = mountControls({ ShuffleAPI: {
        getAvailableShuffleModes: () => readModes(),
        async setShuffle(uri, mode) {
            player.calls.push([uri, mode]);
            player.shuffle = mode > 0;
            player.data.smartShuffle = mode === 2;
        },
    } });
    player.data.context = { uri: "spotify:playlist:one" };
    const icon = node => node.props.children[0].props.dangerouslySetInnerHTML.__html;
    button("shuffle").props.onClick();
    await new Promise(setImmediate);
    assert.match(button("shuffle").props.className, /active/);
    button("shuffle").props.onClick();
    await new Promise(setImmediate);
    assert.ok(icon(button("smartShuffle")), "Smart Shuffle has its own icon");

    readModes = () => new Promise(() => {});
    button("smartShuffle").props.onClick();
    wait(2000);
    await new Promise(setImmediate);
    assert.doesNotMatch(button("shuffle").props.className, /active/);
    assert.deepEqual(player.calls, [1, 2, 0].map(mode => ["spotify:playlist:one", mode]));
    assert.equal(reported.mock.callCount(), 1);
});
