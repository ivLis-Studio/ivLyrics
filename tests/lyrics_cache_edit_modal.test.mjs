import assert from "node:assert/strict";
import test from "node:test";
import { createLyricsCacheEditModal } from "../src/lyrics/LyricsCacheEditModal.mjs";
import { createLyricsCacheEditor } from "../src/lyrics/createLyricsCacheEditor.mjs";
import { createTranslationPresentation } from "../src/lyrics/translationPresentation.mjs";
import { buildRecordSlots, join, readRecordLines } from "../src/lyrics/pronunciationSlotFormat.mjs";

const nodes = (node) => node && typeof node === "object"
    ? [node, ...node.children.flatMap(nodes)]
    : [];

test("the cache editor changes timed pronunciation cells and shifts plain lines", () => {
    const changes = [];
    const translationChanges = [];
    const protectionChanges = [];
    const units = [{ text: "一" }, { text: "二" }];
    const entry = { units, parts: ["one", "two"] };
    const Modal = createLyricsCacheEditModal({
        react: { createElement: (type, props, ...children) => ({ type, props, children }) },
        translate: (key) => key,
        readPronunciationSlots: () => ({ join: (_units, parts) => parts.join(" ") }),
        readTheme: () => "light",
    });
    const view = Modal({
        isOpen: true,
        expectedLineCount: 3,
        originalLines: ["一二", "三", "四"],
        pronunciationText: "one two\nthree\nfour",
        pronunciationSlots: [entry, null, null],
        translationText: "first\nsecond\nthird",
        onPronunciationChange: (...args) => changes.push(args),
        onTranslationChange: (...args) => translationChanges.push(args),
        onProtectionChange: value => protectionChanges.push(value),
    });
    assert.equal(view.props["data-ui-theme"], "light");
    const rendered = nodes(view);
    const toggle = rendered.find(({ props }) => props?.role === "switch");
    assert.equal(toggle.props.checked, false);
    assert.equal(toggle.props["aria-label"], "lyricsCacheEditor.protectEdits");
    toggle.props.onChange({ target: { checked: true } });
    assert.deepEqual(protectionChanges, [true]);
    const inputs = rendered.filter(({ type, props }) => type === "input" && props.type === "text");
    assert.equal(inputs[1].props.value, "two");
    inputs[1].props.onChange({ target: { value: "new\nvalue" } });
    assert.deepEqual(changes[0], ["one new value\nthree\nfour", [{ units, parts: ["one", "new value"] }, null, null]]);
    assert.deepEqual(entry.parts, ["one", "two"], "editing a cell preserves the previous state");

    const release = rendered.find(({ props }) => props?.title === "lyricsCacheEditor.editAsLineHint");
    release.props.onClick();
    assert.deepEqual(changes[1], ["one two\nthree\nfour", [null, null, null]]);

    const shifts = rendered.filter(({ props }) => props?.title === "lyricsCacheEditor.shiftDown");
    shifts[0].props.onClick();
    assert.deepEqual(changes[2], ["\none two\nthree", [null, null, null]]);
    shifts[1].props.onClick();
    assert.equal(translationChanges[0][0], "\nfirst\nsecond");
    assert.equal(shifts.at(-1).props.disabled, true);
});

function editorFixture(sourceLanguage) {
    const tracks = new Map(), writes = [], successes = [], refreshed = [];
    const protections = new Map();
    const revisions = new Map();
    const page = {
        state: { uri: "spotify:track:fixture", provider: "fixture-provider", lines: [{ text: "日本" }, { text: "自由" }] },
        _isComponentMounted: true,
        isPlaybackUriCurrent(uri) { return uri === (this.playbackUri || this.state.uri); },
        getCurrentMode: () => 1,
        getTranslationTargetLanguage: () => "ko",
        setState(update) {
            const patch = typeof update === "function" ? update(this.state) : update;
            if (patch) this.state = { ...this.state, ...patch };
        },
        lyricsSource(state) { refreshed.push(state.uri); },
    };
    let activePage = page;
    let diskRevision = 0;
    const key = (id, lang, isPhonetic, provider, hash) => JSON.stringify([id, lang, isPhonetic, provider, hash]);
    const cache = {
        getTranslationRevision: () => diskRevision,
        async getTranslation(...args) { return tracks.get(key(...args)) || null; },
        async getProtectedTranslationEdits(id, lang, context) {
            return protections.get(key(id, lang, context)) ?? null;
        },
        async setTranslations(id, lang, provider, entries, canWrite, { editContext, protection }) {
            if (!canWrite()) return false;
            const protectionKey = key(id, lang, editContext);
            if (protection.after) protections.set(protectionKey, protection.after);
            else protections.delete(protectionKey);
            writes.push(entries);
            for (const { isPhonetic, sourceHash, data } of entries) tracks.set(key(id, lang, isPhonetic, provider, sourceHash), data);
            return true;
        },
    };
    const translator = {
        clearMemoryCache(id) { revisions.set(id, (revisions.get(id) || 0) + 1); },
        getCacheRevision: id => revisions.get(id),
    };
    const editor = createLyricsCacheEditor({
        page, readActivePage: () => activePage,
        ...createTranslationPresentation({}), resolveModeSpecificLyrics: state => state.lines,
        getTranslationCacheId: uri => uri.split(":").at(-1),
        getTranslationResultCacheHash: (source, isPhonetic) => `${source}:${isPhonetic}`,
        readSourceLanguage: () => sourceLanguage,
        getCache: () => cache, getLyricsService: () => null, getTranslator: () => translator,
        getPronunciationSlots: () => ({ buildRecordSlots, join, readRecordLines }),
        clearMemoryCacheByUri() {}, translate: name => name,
        notifyError: name => assert.fail(name), notifySuccess: name => successes.push(name),
    });
    const seed = (isPhonetic, record, provider = "fixture-provider") => tracks.set(key("fixture", "ko", isPhonetic, provider, `日本\n自由:${isPhonetic}`), record);
    return {
        page, cache, editor, writes, successes, refreshed, seed, translator, protections,
        setActivePage(nextPage) { activePage = nextPage; },
        invalidateDiskCache() { tracks.clear(); protections.clear(); diskRevision++; },
    };
}

test("changing the source language hides incompatible generated values but keeps manual edits", async () => {
    const fixture = editorFixture("zh");
    fixture.seed(true, { phonetic: ["ni-hon", "ji-yuu"], sourceLanguage: "ja" });
    fixture.seed(false, { translation: ["일본", "자유"], userEdited: true });
    await fixture.editor.open();
    assert.equal(fixture.page.state.lyricsEditPronunciationText, "\n");
    assert.equal(fixture.page.state.lyricsEditHasPronunciationCache, false);
    assert.equal(fixture.page.state.lyricsEditTranslationText, "일본\n자유");
    assert.equal(fixture.page.state.lyricsEditHasTranslationCache, true);
});

test("saving cleared pronunciation lines preserves untouched translation and hides the old provider fallback", async () => {
    const fixture = editorFixture();
    fixture.seed(true, { phonetic: ["니혼", "지유"] });
    fixture.seed(true, { phonetic: ["legacy", "fallback"] }, null);
    await fixture.editor.open();
    fixture.page.setState({ lyricsEditPronunciationText: "" });
    await fixture.editor.save();
    assert.equal(fixture.page.state.isLyricsEditModalOpen, false);
    assert.equal(fixture.writes[0].length, 1);
    const [{ isPhonetic, sourceHash, data }] = fixture.writes[0];
    assert.equal(isPhonetic, true);
    assert.equal(sourceHash, "日本\n自由:true");
    assert.deepEqual(data.phonetic, ["", ""]);
    assert.equal(data.userEdited, true);
    assert.deepEqual(data.editorRows, [{ text: "" }, { text: "" }]);
    assert.deepEqual(fixture.refreshed, [fixture.page.state.uri]);
    await fixture.editor.open();
    assert.equal(fixture.page.state.lyricsEditPronunciationText, "\n");
    assert.equal(fixture.page.state.lyricsEditHasPronunciationCache, true);
    assert.equal(fixture.page.state.lyricsEditHasTranslationCache, false);
});

test("removing timed cells without changing the joined reading saves only the edited pronunciation", async () => {
    const fixture = editorFixture();
    fixture.seed(true, {
        phonetic: ["니혼", "지유"], slots: buildRecordSlots(2, [["니", "혼"], ["지", "유"]]),
    });
    await fixture.editor.open();
    const [, preserved] = fixture.page.state.lyricsEditPronunciationSlots;
    fixture.page.setState({ lyricsEditPronunciationSlots: [null, preserved] });
    await fixture.editor.save();
    assert.deepEqual(fixture.writes[0][0].data, {
        phonetic: ["니혼", "지유"], slots: buildRecordSlots(2, [null, ["지", "유"]]), userEdited: true,
        editContext: JSON.stringify(["fixture-provider", "auto", [["日本", 0, null, null], ["自由", 1, null, null]]]),
        editorRows: [{ text: "니혼" }, null],
    });
});

test("a failed two-field save keeps edits available and announces only a successful retry", async () => {
    const fixture = editorFixture();
    const commit = fixture.cache.setTranslations;
    fixture.cache.setTranslations = async () => false;
    await fixture.editor.open();
    fixture.page.setState({ lyricsEditPronunciationText: "니혼", lyricsEditTranslationText: "일본" });
    await fixture.editor.save();
    assert.equal(fixture.page.state.isLyricsEditModalOpen, true);
    assert.equal(fixture.page.state.isLyricsEditSaving, false);
    assert.equal(fixture.page.state.lyricsEditError, "lyricsCacheEditor.saveFailed");
    assert.equal(fixture.page.state.lyricsEditPronunciationText, "니혼");
    assert.deepEqual(fixture.successes, []);
    assert.deepEqual(fixture.refreshed, []);
    fixture.cache.setTranslations = commit;
    await fixture.editor.save();
    assert.deepEqual(fixture.writes.map(entries => entries.length), [2]);
    assert.deepEqual(fixture.successes, ["lyricsCacheEditor.saved"]);
});

test("a stale editor save cannot report an error in the next track's modal", async () => {
    const fixture = editorFixture();
    const pending = Promise.withResolvers();
    fixture.cache.setTranslations = () => pending.promise;
    await fixture.editor.open();
    fixture.page.setState({ lyricsEditTranslationText: "일본" });
    const save = fixture.editor.save();
    fixture.editor.close({ force: true });
    fixture.page.setState({ uri: "spotify:track:next" });
    await fixture.editor.open();
    pending.resolve(false);
    await save;
    assert.equal(fixture.page.state.isLyricsEditModalOpen, true);
    assert.equal(fixture.page.state.lyricsEditError, "");
    assert.deepEqual(fixture.successes, []);
});

test("closing or leaving during the first read stops legacy cache fallback", async () => {
    const fixture = editorFixture();
    const pending = Promise.withResolvers();
    const requests = [];
    fixture.cache.getTranslation = (...args) => {
        requests.push(args);
        return pending.promise;
    };
    const open = fixture.editor.open();
    assert.equal(requests.length, 2);
    fixture.page.playbackUri = "spotify:track:next";
    fixture.editor.close({ force: true });
    pending.resolve(null);
    await open;
    assert.equal(requests.length, 2);
    assert.equal(fixture.page.state.isLyricsEditModalOpen, false);
});

test("a queued editor update cannot open the modal for a song that has already changed", async () => {
    const fixture = editorFixture();
    const { page } = fixture;
    const apply = page.setState.bind(page);
    const updates = [];
    page.setState = update => updates.push(update);
    await fixture.editor.open();
    page.playbackUri = "spotify:track:next";
    for (const update of updates) apply(update);
    assert.equal(page.state.isLyricsEditModalOpen, undefined);
});

test("a confirmed save refreshes the replacement route if it is showing the original track", async () => {
    const fixture = editorFixture();
    const pending = Promise.withResolvers();
    const commit = fixture.cache.setTranslations;
    fixture.cache.setTranslations = async (...args) => {
        await pending.promise;
        return commit(...args);
    };
    await fixture.editor.open();
    fixture.page.setState({ lyricsEditTranslationText: "일본" });
    const save = fixture.editor.save();
    fixture.page._isComponentMounted = false;
    fixture.editor.cancelPending();
    const cleared = [];
    const replacement = {
        ...fixture.page, _isComponentMounted: true, lastProcessedMode: 1,
        clearTranslationRequestsForCacheRemoval: uri => cleared.push(uri),
    };
    fixture.setActivePage(replacement);
    pending.resolve();
    await save;
    assert.deepEqual(fixture.refreshed, [replacement.state.uri]);
    assert.deepEqual(cleared, [replacement.state.uri]);
    assert.equal(replacement.lastProcessedMode, null);
    assert.equal(fixture.writes.length, 1);
    assert.deepEqual(fixture.successes, []);
});

test("clearing the disk cache during an edit prevents its outdated save from restoring records", async () => {
    const fixture = editorFixture();
    fixture.seed(true, { phonetic: ["니혼", "지유"] });
    await fixture.editor.open();
    fixture.page.setState({ lyricsEditPronunciationText: "새 발음" });
    fixture.invalidateDiskCache();
    await fixture.editor.save();
    assert.deepEqual(fixture.writes, []);
    assert.deepEqual(fixture.successes, []);
    assert.equal(fixture.page.state.lyricsEditError, "lyricsCacheEditor.saveFailed");
    await fixture.editor.open();
    assert.equal(fixture.page.state.lyricsEditPronunciationText, "\n");
});

test("protection is opt-in, persists only editable changes, and can be disabled without losing the current values", async () => {
    const h = editorFixture("ja");
    h.seed(true, { sourceLanguage: "ja", phonetic: ["니혼", "지유"], slots: buildRecordSlots(2, [["니", "혼"], ["지", "유"]]) });
    h.seed(false, { sourceLanguage: "ja", translation: ["Japan", "Freedom"] });
    await h.editor.open();
    assert.equal(h.page.state.lyricsEditProtectManualEdits, false);
    h.page.setState({
        lyricsEditProtectManualEdits: true,
        lyricsEditPronunciationSlots: [null, h.page.state.lyricsEditPronunciationSlots[1]],
        lyricsEditTranslationText: "\nFreedom",
    });
    await h.editor.save();
    assert.deepEqual(h.writes, [[]]);
    assert.deepEqual([...h.protections.values()], [{
        phonetic: [{ text: "니혼" }, null], translation: [{ text: "" }, null],
    }]);

    h.seed(false, { sourceLanguage: "ja", translation: ["Regenerated Japan", "Regenerated Freedom"] });
    await h.editor.open();
    assert.equal(h.page.state.lyricsEditProtectManualEdits, true);
    assert.equal(h.page.state.lyricsEditTranslationText, "\nRegenerated Freedom");
    assert.equal(h.page.state.lyricsEditPronunciationSlots[0], null);
    assert.deepEqual(h.page.state.lyricsEditPronunciationSlots[1].parts, ["지", "유"]);
    h.page.setState({ lyricsEditProtectManualEdits: false });
    await h.editor.save();
    assert.equal(h.protections.size, 0);
    assert.deepEqual(h.writes[1][1].data.translation, ["", "Regenerated Freedom"]);
    await h.editor.open();
    assert.equal(h.page.state.lyricsEditProtectManualEdits, false);
    assert.equal(h.page.state.lyricsEditTranslationText, "\nRegenerated Freedom");
});

test("enabling protection adopts a prior manual edit but leaves the untouched empty row available for generation", async () => {
    const h = editorFixture();
    await h.editor.open();
    h.page.setState({ lyricsEditTranslationText: "Japan\n" });
    await h.editor.save();
    await h.editor.open();
    h.page.setState({ lyricsEditProtectManualEdits: true });
    await h.editor.save();
    assert.deepEqual([...h.protections.values()][0].translation, [{ text: "Japan" }, null]);
});

test("saving after a same-track source change keeps the draft open and writes nothing", async () => {
    const h = editorFixture();
    await h.editor.open();
    h.page.setState({
        lyricsEditProtectManualEdits: true, lyricsEditTranslationText: "My edit",
        lines: [{ text: "日本" }, { text: "違う行" }],
    });
    await h.editor.save();
    assert.equal(h.page.state.isLyricsEditModalOpen, true);
    assert.equal(h.page.state.lyricsEditError, "lyricsCacheEditor.saveFailed");
    assert.equal(h.page.state.lyricsEditTranslationText, "My edit");
    assert.deepEqual(h.writes, []);
});
