import assert from "node:assert/strict";
import test from "node:test";
import { useSettingsReleaseNotes } from "../src/features/settings/useSettingsReleaseNotes.mjs";

function openSettings(readLanguage = () => "en") {
    const classes = new Set(["is-loading"]);
    const h = { content: "Loading", requests: [], errors: [], cancelled: 0 };
    const container = {
        get innerHTML() { return h.content; },
        set innerHTML(value) { h.content = value; },
        classList: {
            remove: (...values) => values.forEach(value => classes.delete(value)),
            add: value => classes.add(value),
        },
    };
    const ref = { current: null };
    const react = { useRef: () => ref, useEffect: effect => { h.leave = effect(); } };
    h.classes = classes;
    h.enter = () => useSettingsReleaseNotes(react, {
        activeTab: "about",
        uiTheme: "dark",
        findContainer: () => container,
        request: () => {
            const response = Promise.withResolvers();
            h.requests.push(response);
            return response.promise;
        },
        translate: key => key,
        readLanguage,
        escapeHtml: String,
        escapeAttribute: String,
        sanitizeHttpUrl: () => "",
        renderMarkdown: String,
        schedule: (work, delay) => {
            assert.equal(delay, 100);
            h.load = work;
            return 1;
        },
        cancel: id => {
            assert.equal(id, 1);
            h.cancelled++;
        },
        reportError: error => h.errors.push(error),
    });
    return h;
}
const release = { tag_name: "8.0.13", published_at: "2026-12-24T12:00:00Z", body: "Current notes" };

test("leaving About cancels the delay and ignores a pending release response", async () => {
    const h = openSettings();
    h.enter();
    h.leave();
    await h.load();
    assert.equal(h.requests.length, 0);
    assert.equal(h.cancelled, 1);

    h.enter();
    const pending = h.load();
    h.leave();
    h.requests[0].resolve(Response.json(release));
    await pending;
    assert.equal(h.content, "Loading");
});

test("one release answer serves theme changes and repeated visits, and a failure is asked again", async () => {
    const h = openSettings();
    h.enter();
    const failed = h.load();
    h.requests[0].resolve(new Response(null, { status: 403 }));
    await failed;
    assert.equal(h.errors.length, 1);
    h.leave();

    h.enter();
    const beforeThemeChange = h.load();
    h.leave();
    h.enter();
    const afterThemeChange = h.load();
    h.requests[1].resolve(Response.json(release));
    await Promise.all([beforeThemeChange, afterThemeChange]);
    assert.match(h.content, /Current notes/);
    assert.equal(h.classes.has("is-loading"), false);

    h.leave();
    h.content = "Loading";
    h.enter();
    await h.load();
    assert.match(h.content, /Current notes/);
    assert.equal(h.requests.length, 2);
});

test("the release date follows the interface language", async () => {
    for (const [language, date] of [["en", "December 24, 2026"], ["ko", "2026년 12월 24일"], ["de", "24. Dezember 2026"]]) {
        const h = openSettings(() => language);
        h.enter();
        const loading = h.load();
        h.requests[0].resolve(Response.json(release));
        await loading;
        assert.ok(h.content.includes(date), language);
    }
});
