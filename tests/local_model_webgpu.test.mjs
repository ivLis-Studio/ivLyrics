import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { readLanguageTable } from "./fixtures/language-source.mjs";
import { createHarness, button, settle, texts } from "./local_model_harness.mjs";

const translate = (h) => h.addon.translateLyrics({ text: "君の声", lang: "ko" });
const attempts = (h) => h.loads.map((load) => load.gpuLayers);
const adapter = (f16, isFallbackAdapter = false) => ({
	features: new Set(f16 ? ["shader-f16"] : []), info: { isFallbackAdapter },
});
const diagnosticsOf = (file) => readLanguageTable(file).settings.aiProviders.localModel;
const english = diagnosticsOf("LangEn.js");
const korean = diagnosticsOf("LangKo.js");

test("auto applies high-performance preference inside the inference worker and confirms real offload", async () => {
	const h = createHarness({ workerAdapter: () => adapter(true) });
	h.render();
	await settle();
	await button(h.render(), "Test translation").props.onClick();
	assert.deepEqual(h.workerOptions, [{ featureLevel: "core", powerPreference: "high-performance" }]);
	assert.deepEqual(attempts(h), [99999]);
	assert.ok(texts(h.render()).includes("Ready · WebGPU"));
	assert.ok(h.debug.some((line) => line.includes("offloaded 29/29 layers to GPU")));
});

test("auto tries the default adapter if the preferred adapter is missing, software-only or lacks shader-f16", async () => {
	for (const preferred of [null, adapter(true, true), adapter(false)]) {
		const h = createHarness({ workerAdapter: ({ powerPreference }) => powerPreference ? preferred : adapter(true) });
		await translate(h);
		assert.deepEqual(h.workerOptions, [
			{ featureLevel: "core", powerPreference: "high-performance" },
			{ featureLevel: "core" },
		]);
		assert.deepEqual(attempts(h), [99999]);
		assert.ok(texts(h.render()).includes("Ready · WebGPU"));
	}
});

test("if the preferred GPU cannot create its device, auto tries the default GPU in a fresh worker", async () => {
	let firstAttempt = true;
	const h = createHarness({
		workerAdapter: () => adapter(true),
		load: async (_model, _params, logger) => {
			if (!firstAttempt) return;
			firstAttempt = false;
			logger.error("ggml_webgpu: Failed to get a device: unsupported limits");
			throw new Error("WebGPU device initialization failed");
		},
	});
	await translate(h);
	assert.deepEqual(h.workerOptions, [{ featureLevel: "core", powerPreference: "high-performance" }, { featureLevel: "core" }]);
	assert.deepEqual(attempts(h), [99999, 99999]);
	assert.equal(h.exits, 1);
	assert.ok(texts(h.render()).includes("Ready · WebGPU"));
});

test("auto shows localized CPU reasons when wllama returns successfully without GPU layers", async () => {
	for (const layers of [0, null]) {
		const h = createHarness({ uiLanguage: "ko", gpuOffload: () => layers });
		h.window.I18n.t = (key) => korean[key.split('.').at(-1)];
		assert.deepEqual(Array.from((await translate(h)).translation), ["KO:君の声"]);
		assert.deepEqual(attempts(h), [99999, 0]);
		assert.equal(h.exits, 1);
		await translate(h);
		assert.deepEqual(attempts(h), [99999, 0], "the loaded CPU engine is reused");
		const status = texts(h.render());
		assert.ok(status.includes(korean.statusReady.replace("{device}", "CPU")));
		assert.ok(status.includes(korean.gpuNoOffload));
		assert.ok(!status.includes(korean.statusReady.replace("{device}", "WebGPU")));
	}
});

test("auto keeps successful partial offload after a VRAM allocation error", async () => {
	const h = createHarness({
		load: async (_model, params, logger) => {
			if (params.n_gpu_layers === 99999) {
				logger.error("WebGPU: allocation failed");
				throw new Error("Failed to load model");
			}
			assert.equal(params.n_batch, 128);
			assert.equal(params.n_ubatch, 128);
		},
	});
	await translate(h);
	assert.deepEqual(attempts(h), [99999, 12]);
	assert.equal(h.exits, 1);
	const status = texts(h.render());
	assert.ok(status.includes("Ready · WebGPU"));
	assert.ok(status.includes("12 of 29 model layers on the GPU."));
});

test("CPU-only starts without GPU probing and auto explains unavailable adapters", async () => {
	const explicit = createHarness({
		settings: { device: "cpu" },
		workerAdapter: () => assert.fail("CPU-only must skip adapter selection"),
	});
	await translate(explicit);
	assert.deepEqual(attempts(explicit), [0]);
	const status = texts(explicit.render());
	assert.ok(status.includes("Ready · CPU"));
	assert.ok(!status.some((line) => line.startsWith("WebGPU")));

	for (const options of [{ gpu: false }, { workerAdapter: () => null }]) {
		const unavailable = createHarness(options);
		await translate(unavailable);
		assert.deepEqual(attempts(unavailable), options.gpu === false ? [0] : [99999, 0]);
		assert.ok(texts(unavailable.render()).includes(english.gpuUnavailable));
	}
});

test("a thrown or stalled GPU startup retries explicitly on CPU and reports the fallback", async () => {
	for (const mode of ["throw", "worker error", "timeout"]) {
		const h = createHarness({ load: async (_model, params, logger) => {
			if (!params.n_gpu_layers) return;
			if (mode === "throw") throw new Error("WebGPU initialization failed");
			if (mode === "worker error") logger.error({ type: "error", message: "Worker initialization failed" });
			await new Promise(() => {});
		} });
		const result = translate(h);
		if (mode === "timeout") {
			await h.until(() => h.loads.length === 1);
			const [id, timer] = [...h.timers].find(([, timer]) => timer.ms === 35_000);
			h.timers.delete(id);
			timer.callback();
		}
		assert.deepEqual(Array.from((await result).translation), ["KO:君の声"]);
		assert.deepEqual(attempts(h), [99999, 0]);
		assert.equal(h.exits, 1);
		assert.ok(texts(h.render()).includes(english.gpuLoadFailed));
	}
});

test("a native device-lost log recovers a stalled GPU translation on CPU and emits each line once", async () => {
	let lost = false;
	const h = createHarness({ inference: async (_call, logger) => {
		if (lost) return;
		lost = true;
		logger.error("ggml_webgpu: Device lost! Reason: 0, Message: adapter disconnected");
		await new Promise(() => {});
	} });
	const lines = [];
	const result = await h.addon.translateLyrics({ text: "君の声", lang: "ko", onLine: (row, text) => lines.push([row, text]) });
	assert.deepEqual(Array.from(result.translation), ["KO:君の声"]);
	assert.deepEqual(lines, [[0, "KO:君の声"]]);
	assert.deepEqual(attempts(h), [99999, 0]);
	assert.ok(texts(h.render()).includes(english.gpuRuntimeFailed));
	assert.ok(h.debug.some((line) => line.includes("adapter disconnected")));
});

test("Windows DXC diagnostics explain how to restore GPU acceleration", async () => {
	const missingCompiler = "DynamicLib.Open: dxcompiler.dll Windows Error: 87";
	for (const platform of ["Win32", "MacIntel"]) {
		const h = createHarness({
			platform,
			load: async (_model, params, logger) => {
				if (!params.n_gpu_layers) return;
				logger.error(missingCompiler);
				throw new Error("WebGPU initialization failed");
			},
		});
		await translate(h);
		assert.deepEqual(attempts(h), [99999, 0]);
		assert.ok(texts(h.render()).includes(platform === "Win32" ? english.gpuCompilerMissing : english.gpuLoadFailed));
	}
	assert.match(english.gpuCompilerMissing, /re-run the ivLyrics install command/i);
	const rejectedDevice = createHarness({ platform: "Win32", load: async (_model, params) => {
		if (params.n_gpu_layers) throw new Error("Failed to load dxil.dll while creating the compute pipeline");
	} });
	await translate(rejectedDevice);
	assert.ok(texts(rejectedDevice.render()).includes(english.gpuCompilerMissing));
});

test("a Windows device-lost message about DXC explains the CPU fallback during translation", async () => {
	let lost = false;
	const h = createHarness({ platform: "Win32", inference: async (_call, logger) => {
		if (lost) return;
		lost = true;
		logger.error("ggml_webgpu: Device lost! Reason: 0, Message: DynamicLib.Open: dxcompiler.dll Windows Error: 87");
		await new Promise(() => {});
	} });
	assert.deepEqual(Array.from((await translate(h)).translation), ["KO:君の声"]);
	assert.deepEqual(attempts(h), [99999, 0]);
	assert.ok(texts(h.render()).includes(english.gpuCompilerMissing));
});

test("Windows forwards browser GPU errors from the bundled wllama worker", async () => {
	for (const stage of ["device creation", "uncaptured pipeline error", "device loss"]) {
		const message = "Failed to load dxcompiler.dll";
		const h = createHarness({
			platform: "Win32",
			workerAdapter: () => adapter(true),
			workerDevice: () => {
				if (stage === "device creation") throw new Error(message);
				return {
					addEventListener(type, callback) {
						assert.equal(type, "uncapturederror");
						if (stage === "uncaptured pipeline error") callback({ error: new Error(message) });
					},
					lost: stage === "device loss" ? Promise.resolve({ message }) : new Promise(() => {}),
				};
			},
		});
		await translate(h);
		assert.deepEqual(attempts(h), [99999, 0]);
		assert.ok(texts(h.render()).includes(english.gpuCompilerMissing), stage);
	}
});

test("the shared dictionaries translate the Local AI diagnostics and preserve the layer count placeholders", () => {
	const localeFiles = readdirSync(new URL("../src/i18n/langs/", import.meta.url)).filter((file) => /^Lang.*\.js$/.test(file));
	for (const file of localeFiles) {
		const locale = diagnosticsOf(file);
		for (const key of ["gpuUnavailable", "gpuNoOffload", "gpuLoadFailed", "gpuCompilerMissing", "gpuRuntimeFailed", "gpuPartial"]) {
			assert.ok(locale[key]?.trim(), file + " " + key);
			if (file !== "LangEn.js") assert.notEqual(locale[key], english[key], file + " " + key);
		}
		assert.match(locale.gpuPartial, /\{layers\}/, file);
		assert.match(locale.gpuPartial, /\{total\}/, file);
	}
});
