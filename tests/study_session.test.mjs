import assert from "node:assert/strict";
import test from "node:test";
import { normalizeStudyHistory } from "../src/features/learning/studyPack.mjs";
import { observeStudySession } from "../src/features/learning/studySession.mjs";
import { createStudyGeneration } from "../src/features/learning/studyGeneration.mjs";
import { buildCacheKey } from "../src/features/learning/studyIdentity.mjs";
import { normalizeLyrics } from "../src/features/learning/studyLyrics.mjs";
import { createStudyPanel } from "../src/features/learning/createStudyPanel.mjs";

const pack = (cacheKey, title) => ({ cacheKey, trackId: cacheKey, title, quiz: [{ question: title }] });
const answers = { 0: { choiceIndex: 0, correct: true } };

test("the wordbook is available for a song without a lesson or lyrics", () => {
    const t = key => key;
    const react = {
        memo: component => component,
        useState: initial => [initial === "explain" ? "words" : (typeof initial === "function" ? initial() : initial), () => {}],
        useMemo: compute => compute(),
        useCallback: callback => callback,
        useRef: current => ({ current }),
        useEffect() {},
        createElement: (type, props, ...children) => ({ type, props, children }),
    };
    const Panel = createStudyPanel({
        react, t, components: { EmptyState: "empty-state", TabButton: "study-tab" },
        navigation: { useLearningOpenState: () => true }, repository: {}, generation: {}, playback: {},
        settings: { getTargetLanguage: () => "ko", getInitialStudyDifficulty: () => "normal", getStudyDifficultyLabel: t },
    });
    const stage = Panel({ trackUri: "spotify:track:another-song" }).children[1].children[1];
    const visible = stage.children.filter(Boolean);
    assert.ok(visible.some(node => node.props?.className?.includes("ivlyrics-study-wordbook")));
    assert.ok(visible.every(node => node.type !== "empty-state"), "lesson empty state should stay on lesson tabs");
});

function createSession(initial = {}) {
    const listeners = new Set();
    const commits = [];
    const errors = [];
    let latest = initial;
    let state = {};
    let owned = true;
    const storage = Promise.withResolvers();
    const close = observeStudySession({
        cacheKey: "first", ownsSession: () => owned, readStudySession: () => storage.promise,
        generation: {
            getGenerationSnapshot: () => latest,
            subscribeGeneration(listener) {
                listeners.add(listener);
                listener(latest);
                return () => listeners.delete(listener);
            },
        },
        updateSession: update => { state = update(state); },
        onCommitted: value => commits.push(value),
        onReadError: error => errors.push(error),
    });
    return {
        snapshot: () => state, close, commits, errors,
        async finishRead(value) { storage.resolve(value); await storage.promise; },
        leave: () => { owned = false; },
        publish(snapshot) { latest = snapshot; for (const listener of listeners) listener(snapshot); },
    };
}

test("a late saved quiz cannot replace a generation that finished after the read began", async () => {
    const session = createSession();
    const replaced = pack("first", "New quiz");
    session.publish({ cacheKey: "first", status: "loading", pack: null });
    session.publish({ cacheKey: "first", status: "ready", pack: replaced });
    await session.finishRead({ pack: pack("first", "Old quiz"), answers });
    assert.strictEqual(session.snapshot().pack, replaced);
    assert.deepEqual(session.snapshot().answers, {});
    assert.deepEqual(session.commits, [replaced]);
    session.close();
});

test("the stored quiz and answers remain available after regeneration fails", async () => {
    const saved = pack("first", "Saved quiz");
    const session = createSession({ cacheKey: "first", status: "loading", pack: null });
    await session.finishRead({ pack: saved, answers });
    session.publish({ cacheKey: "first", status: "loading", pack: pack("first", "Partial quiz") });
    session.publish({ cacheKey: "first", status: "error", error: "offline" });
    assert.strictEqual(session.snapshot().pack, saved);
    assert.deepEqual(session.snapshot().answers, answers);
    assert.equal(session.snapshot().quizStep, 1);
    assert.equal(session.snapshot().generation.error, "offline");
    assert.deepEqual(session.commits, []);
    session.close();
});

test("reopening a ready session restores saved progress and history keeps prior counts", async () => {
    const saved = { ...pack("first", "Saved quiz"), lines: [1, 2], updatedAt: 1 };
    const session = createSession({ cacheKey: "first", status: "ready", pack: saved });
    await session.finishRead({ pack: saved, answers });
    assert.deepEqual(session.snapshot().answers, answers);
    assert.deepEqual(session.commits, []);
    const history = normalizeStudyHistory([saved]);
    const next = normalizeStudyHistory([{ ...pack("second", "New song"), updatedAt: 2 }, ...history]);
    assert.deepEqual(next[1], history[0]);
    session.close();
});

test("older regenerated quizzes still reopen their original lesson difficulty", () => {
    const identity = { trackUri: "spotify:track:first", lyricsHash: "hash", targetLang: "ko" };
    const olderPack = { ...identity, cacheKey: buildCacheKey(identity), difficulty: "hard", quizDifficulty: "hard" };
    assert.equal(normalizeStudyHistory([olderPack])[0].difficulty, "normal");
});

test("an obsolete session discards its local read and generation callback", async () => {
    const session = createSession();
    session.publish({ cacheKey: "second", status: "ready", pack: pack("second", "Different song") });
    session.leave();
    session.publish({ cacheKey: "first", status: "ready", pack: pack("first", "Late generation") });
    await session.finishRead({ pack: pack("first", "Late cache"), answers });
    assert.deepEqual(session.snapshot(), {});
    assert.deepEqual(session.commits, []);
    session.close();
});

function createQuizJob(lineCount) {
    let state = {};
    const requests = [];
    const generation = createStudyGeneration({
        getGenerationSnapshot: () => state,
        setGenerationState: patch => { state = { ...state, ...patch }; },
        notifyGeneration() {}, detectSourceLanguage: () => "en", showSuccess() {},
        t: (_key, fallback) => fallback,
        repository: { async replaceStudySession(pack) { return pack; } },
        requestStudy() {
            const response = Promise.withResolvers();
            requests.push(response);
            return response.promise;
        },
    });
    const job = generation.startQuizGenerationJob({
        normalizedLyrics: Array.from({ length: lineCount }, (_, index) => ({ index, text: `Lyric line ${index}` })),
        basePack: { ...pack("first", "Previous quiz"), difficulty: "normal" },
        cacheKey: "first", trackId: "first", targetLang: "ko", difficulty: "hard",
    });
    return { job, requests, snapshot: () => state };
}

test("late chunks neither restart nor update a failed quiz job", async t => {
    t.mock.method(console, "warn", () => {});
    const { job, requests, snapshot } = createQuizJob(36);
    assert.equal(requests.length, 3);
    const failure = assert.rejects(job, /provider failed/);
    requests[0].reject(new Error("provider failed"));
    await failure;
    const failed = snapshot();
    assert.equal(failed.status, "error");
    requests[1].resolve({});
    requests[2].reject(new Error("request timeout"));
    await new Promise(resolve => setImmediate(resolve));
    assert.strictEqual(snapshot(), failed);
    assert.equal(requests.length, 3);
});

test("parallel quiz chunks retain source order when the final chunks arrive first", async () => {
    const { job, requests } = createQuizJob(18);
    assert.equal(requests.length, 3);
    for (const index of [2, 1, 0]) {
        requests[index].resolve({ quiz: [{ question: `Question ${index}`, lineIndex: index * 6,
            choices: ["Good", "Wrong"], answerIndex: 0 }] });
        await new Promise(resolve => setImmediate(resolve));
    }
    const result = await job;
    assert.deepEqual(result.quiz.map(item => item.question), ["Question 0", "Question 1", "Question 2"]);
    assert.equal(result.difficulty, "normal");
    assert.equal(result.quizDifficulty, "hard");
});
// Requests are answered by the test. Every lesson part covers one category and a few lines.
function createLesson(lineCount, { save = async pack => pack } = {}) {
    let state = {};
    const requests = [], saved = [];
    const generation = createStudyGeneration({
        getGenerationSnapshot: () => state,
        setGenerationState: patch => { state = { ...state, ...patch }; },
        notifyGeneration() {}, detectSourceLanguage: () => "en", showSuccess() {},
        t: (key, fallback) => (key === "generateFailed" ? key : fallback),
        repository: { async replaceStudySession(pack) { const stored = await save(pack); saved.push(stored); return stored; } },
        requestStudy(params) {
            const response = Promise.withResolvers();
            requests.push({ ...response, category: params.category, lines: params.lines.map(line => line.index) });
            return response.promise;
        },
    });
    const settle = () => new Promise(resolve => setImmediate(resolve));
    const answer = ({ category, lines }) => ({
        ...(category === "summary" ? { summary: "A song" } : {}),
        ...(category === "lines" ? { lines: lines.map(index => ({ index, meaning: `Meaning ${index}` })) } : {}),
        ...(category === "quiz" ? { quiz: [{ question: `Question ${lines[0]}`, lineIndex: lines[0], choices: ["Good", "Wrong"], answerIndex: 0 }] } : {}),
    });
    const start = (kind = "startGenerationJob") => generation[kind]({
        normalizedLyrics: Array.from({ length: lineCount }, (_, index) => ({ index, text: `Lyric line ${index}` })),
        basePack: pack("first", "Saved quiz"), cacheKey: "first", trackId: "first", targetLang: "ko", difficulty: "normal",
    });
    // Answers every open request until the job ends.
    const finish = async (job, respond = answer) => {
        let done = false;
        const ended = job.then(() => { done = true; }, () => { done = true; });
        for (let index = 0; !done; index++) {
            while (requests.length <= index && !done) await settle();
            if (!done) requests[index].resolve(respond(requests[index]));
        }
        await ended;
        return job;
    };
    return { generation, requests, saved, settle, answer, start, finish, snapshot: () => state };
}

test("a lesson that failed continues with the answers it already has", async t => {
    t.mock.method(console, "warn", () => {});
    const complete = createLesson(30);
    await complete.finish(complete.start());
    const total = complete.requests.length;
    assert.ok(total > 6);

    const h = createLesson(30);
    const failed = assert.rejects(h.start(), /quota/);
    h.requests[0].resolve(h.answer(h.requests[0]));
    await h.settle();
    const [, first, second, third] = h.requests;
    assert.equal(h.requests.length, 4, "three parts run at once after the summary");
    first.resolve(h.answer(first));
    await h.settle();
    second.reject(new Error("quota"));
    await failed;
    third.resolve(h.answer(third));
    await h.settle();
    const sent = h.requests.length;

    const lesson = h.start();
    await h.settle();
    assert.deepEqual(h.snapshot().progress, { done: 3, total }, "answers from before and after the failure count");
    h.requests.splice(0, sent);
    await h.finish(lesson);
    assert.equal(h.requests.length, total - 3);
    assert.deepEqual(h.saved[0].lines.map(line => line.index), complete.saved[0].lines.map(line => line.index));

    h.requests.length = 0;
    await h.finish(h.start());
    assert.equal(h.requests.length, total, "a saved lesson is generated anew");
});

test("half of a part that was split after a timeout does not count as answered", async t => {
    t.mock.method(console, "warn", () => {});
    const h = createLesson(12);
    const failed = assert.rejects(h.start("startQuizGenerationJob"), /quota/);
    await h.settle();
    assert.equal(h.requests.length, 2);
    h.requests[0].reject(new Error("request timeout"));
    await h.settle();
    const firstHalf = h.requests[2];
    h.requests[1].reject(new Error("quota"));
    await failed;
    firstHalf.resolve(h.answer(firstHalf));
    await h.settle();
    h.requests.length = 0;
    await h.finish(h.start("startQuizGenerationJob"));
    assert.equal(h.requests.length, 2);
});

test("answers without any content do not replace a saved lesson", async t => {
    t.mock.method(console, "warn", () => {});
    const h = createLesson(6);
    await assert.rejects(h.finish(h.start(), () => ({})), /generateFailed/);
    assert.deepEqual(h.saved, []);
    assert.equal(h.snapshot().status, "error");
    h.requests.length = 0;
    await h.finish(h.start());
    assert.equal(h.saved.length, 1, "the empty answers are asked for again");
});

test("a lesson that could not be stored is stored again without new requests", async t => {
    t.mock.method(console, "warn", () => {});
    let full = true;
    const h = createLesson(6, { save: async pack => { if (full) throw new Error("storage full"); return pack; } });
    await assert.rejects(h.finish(h.start()), /storage full/);
    full = false;
    h.requests.length = 0;
    await h.start();
    assert.deepEqual([h.requests.length, h.saved.length], [0, 1]);
});
test("shortcuts with a modifier and Enter on a button do not answer the quiz", () => {
    const t = key => key;
    const scope = {};
    const quiz = [{ question: "Meaning", type: "meaning", choices: ["A", "B", "C", "D"], answerIndex: 0 }];
    const render = (answers) => {
        const react = {
            memo: component => component,
            useState: initial => [initial === "explain" ? "quiz"
                : initial === null ? { scope, pack: { cacheKey: "first", lines: [], quiz }, answers, quizStep: 0 }
                    : typeof initial === "function" ? initial() : initial, () => {}],
            useMemo: compute => { const value = compute(); return value && Object.hasOwn(value, "isOpen") ? scope : value; },
            useCallback: callback => callback, useRef: current => ({ current }), useEffect() {},
            createElement: (type, props, ...children) => ({ type, props, children }),
        };
        const Panel = createStudyPanel({
            react, t, components: {}, navigation: { useLearningOpenState: () => true }, repository: {}, generation: {}, playback: {},
            settings: { getQuizTypeLabel: t, getTargetLanguage: () => "ko", getInitialStudyDifficulty: () => "normal", getStudyDifficultyLabel: t },
        });
        const { onKeyDown } = Panel({ trackUri: "spotify:track:first" }).props;
        return (event) => {
            let used = false;
            onKeyDown({ preventDefault: () => { used = true; }, target: { closest: () => null }, ...event });
            return used;
        };
    };
    const open = render({});
    assert.equal(open({ key: "c" }), true);
    for (const modifier of ["metaKey", "ctrlKey", "altKey"]) assert.equal(open({ key: "c", [modifier]: true }), false);
    const answered = render({ 0: { choiceIndex: 0, correct: true } });
    assert.equal(answered({ key: "Enter" }), true);
    const focused = (...classes) => ({ closest: selector => {
        const excluded = [...selector.matchAll(/(?:\.[\w-]+)+/g)].map(([names]) => names.slice(1).split("."));
        return excluded.some(names => names.every(name => classes.includes(name))) ? null : {};
    } });
    assert.equal(answered({ key: "Enter", target: focused("ivlyrics-study-quiz-choice") }), false, "the focused button acts itself");
    assert.equal(answered({ key: "Enter", target: focused("ivlyrics-study-tab") }), false, "another tab opens");
    assert.equal(answered({ key: "Enter", target: focused("ivlyrics-study-tab", "active") }), true, "the tab that opened the quiz keeps the focus");
    assert.equal(answered({ key: "ArrowRight" }), true);
    assert.equal(open({ key: "ㅊ" }), true, "the same key with Korean input on");
    assert.equal(open({ key: "Escape", isComposing: true, stopPropagation: assert.fail }), false, "Escape ends a typed word first");
});

test("lyric times keep their milliseconds and plain lyrics have none", () => {
    const lines = normalizeLyrics([
        { text: "A", startTime: 120, endTime: 900 }, { text: "B", startTime: 0 }, { text: "C", startTime: null }, { text: "D" },
        { text: "E", startTime: 61_500.4 },
    ]);
    assert.deepEqual(lines.map(line => line.startTime), [120, 0, null, null, 61_500]);
    assert.equal(lines[0].endTime, 900);
});
