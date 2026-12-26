import assert from "node:assert/strict";
import test from "node:test";
import { createLocalLanguageConverter } from "#ivlyrics/lyrics/localLanguageConverter.mjs";
import { createTranslator } from "#ivlyrics/lyrics/createTranslator.mjs";

test("the translator public class retains browser-backed Japanese conversion", async () => {
    const scripts = [];
    class Request {
        open(method, url) { this.url = url; }
    }
    const loaded = {
        Kuroshiro: {
            default: class {
                async init(analyzer) { assert.match(analyzer.dictPath, /kuromoji.*\/dict$/); }
                async convert(text, options) {
                    assert.equal(text, "東京");
                    assert.equal(options.to, "romaji");
                    return "  Tōkyō  ";
                }
            },
        },
        KuromojiAnalyzer: class {
            constructor({ dictPath }) { this.dictPath = dictPath; }
        },
    };
    const document = {
        querySelector(selector) {
            scripts.push(selector);
            return { dataset: {} };
        },
    };
    const Converter = createLocalLanguageConverter({
        getDocument: () => document,
        getLibrary: (name) => loaded[name],
        getXMLHttpRequest: () => Request,
        schedule: () => assert.fail("the loaded libraries should be ready immediately"),
    });
    const Translator = createTranslator({ LocalLanguageConverter: Converter });
    const translator = new Translator("ja");

    assert.equal(await translator.romajifyText("東京"), "Toukyou");
    assert.equal(Translator.normalizeRomajiString("  Ū  "), "Ū");
    assert.equal(scripts.length, 2);
    assert.equal(translator.finished.ja, true);
    const request = new Request();
    request.open("GET", "https:/cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/token.dat.gz");
    assert.equal(request.url, "https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/token.dat.gz");
});
function createConverter({ libraries = {}, onAppend = script => script.fire("load"), Request = class { open() {} } }) {
    const scripts = [];
    const document = {
        querySelector: selector => scripts.find(script => selector === `script[src="${script.src}"]`) ?? null,
        createElement: () => {
            const listeners = {};
            return {
                dataset: {},
                setAttribute(name, value) { this[name] = value; },
                addEventListener: (type, listener) => { listeners[type] = listener; },
                fire: type => listeners[type](),
                remove() { scripts.splice(scripts.indexOf(this), 1); },
            };
        },
        head: { appendChild(script) { scripts.push(script); onAppend(script); } },
    };
    return createLocalLanguageConverter({
        getDocument: () => document,
        getLibrary: name => libraries[name],
        getXMLHttpRequest: () => Request,
        schedule: () => assert.fail("a missing library should not be waited for"),
    });
}

test("a converter that could not be downloaded is requested again by the next conversion", async () => {
    const libraries = {}, requested = [];
    let online = false;
    const Converter = createConverter({ libraries, onAppend(script) {
        requested.push(script.src);
        if (online) libraries.Aromanize = { hangulToLatin: () => "sarang" };
        script.fire(online ? "load" : "error");
    } });
    const converter = new Converter("ko");
    await assert.rejects(converter.convertToRomaja("사랑", "romaja"), /Failed to load script/);
    online = true;
    assert.equal(await converter.convertToRomaja("사랑", "romaja"), "sarang");
    assert.equal(requested.length, 3);
});

test("a dictionary that failed to load does not leave a converter that cannot convert", async () => {
    let attempts = 0;
    const libraries = {
        KuromojiAnalyzer: class {},
        Kuroshiro: { default: class {
            async init() { if (++attempts < 3) throw new Error("dictionary unavailable"); }
            async convert() { return "Tōkyō"; }
        } },
    };
    const converter = new (createConverter({ libraries }))("ja");
    await assert.rejects(converter.romajifyText("東京"), /dictionary unavailable/);
    assert.equal(await converter.romajifyText("東京"), "Toukyou");
});

test("requests of other scripts keep their own arguments", () => {
    const opened = [];
    class Request { open(...args) { opened.push(args); } }
    const Converter = createConverter({ Request });
    new Converter("en");
    const url = new URL("https://spclient.example.test/data");
    new Request().open("GET", url);
    new Request().open("POST", "https://example.test/", false, "user", "password");
    assert.deepEqual(opened, [["GET", url], ["POST", "https://example.test/", false, "user", "password"]]);
});

test("pinyin comes from the library that exists", async () => {
    const requested = [];
    const libraries = {};
    const Converter = createConverter({ libraries, onAppend(script) {
        requested.push(script.src);
        libraries.pinyinPro = { pinyin: () => "nǐ hǎo" };
        script.fire("load");
    } });
    assert.equal(await new Converter("en").convertToPinyin("你好"), "nǐ hǎo");
    assert.deepEqual(requested, ["https://cdn.jsdelivr.net/npm/pinyin-pro@3.19.7/dist/index.min.js"]);
});
