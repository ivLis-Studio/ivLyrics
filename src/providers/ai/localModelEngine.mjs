const WLLAMA_VERSION = '3.8.1';
const WLLAMA_CDN = `https://cdn.jsdelivr.net/npm/@wllama/wllama@${WLLAMA_VERSION}`;
const LOAD_PARAMS = Object.freeze({ n_ctx: 4096, n_batch: 512, n_ubatch: 512, n_parallel: 1, jinja: true, ctx_shift: false });
const GPU_LOAD_TIMEOUT = 35_000;
const CPU_LOAD_TIMEOUT = 45_000;
const GPU_MEMORY_ERROR = /out of memory|\boom\b|could not allocate|allocation failed|failed to allocate|(?:buffer|binding) size.{0,80}(?:limit|exceed)/i;
const GPU_COMPILER_ERROR = /\b(?:dxcompiler|dxil)\.dll\b[^\n]*(?:windows error|not found|missing|failed|could not|cannot|unable)|(?:failed|could not|cannot|unable) to (?:open|load|find)[^\n]*\b(?:dxcompiler|dxil)\.dll\b/i;

// Serialized into wllama's worker, so this body must be independent of the page bundle.
function configureWorkerAdapter(preferHighPerformance, compilerErrorPattern) {
    const gpu = globalThis.navigator?.gpu;
    if (!gpu) return;
    if (compilerErrorPattern && globalThis.GPUAdapter) {
        const pattern = new RegExp(compilerErrorPattern, 'i');
        const diagnostics = {
            report(error) {
                const message = error?.message || '';
                if (pattern.test(message)) globalThis.postMessage({ verb: 'console.error', args: [message] });
            },
        };
        // Browser GPU errors can bypass the native logs that wllama forwards.
        const { requestDevice } = GPUAdapter.prototype;
        GPUAdapter.prototype.requestDevice = async function (...args) {
            try {
                const device = await requestDevice.apply(this, args);
                device.addEventListener('uncapturederror', (event) => diagnostics.report(event.error));
                void device.lost.then(diagnostics.report);
                return device;
            } catch (error) {
                diagnostics.report(error);
                throw error;
            }
        };
    }
    const request = gpu.requestAdapter.bind(gpu);
    Object.defineProperty(gpu, 'requestAdapter', {
        async value(options) {
            const requests = preferHighPerformance ? [{ ...options, powerPreference: 'high-performance' }, options] : [options];
            for (const requested of requests) {
                const adapter = await request(requested).catch(() => null);
                if (adapter?.features.has('shader-f16') && !(adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter)) return adapter;
            }
            globalThis.postMessage({ verb: 'console.warn', args: ['WebGPU: no hardware adapter with shader-f16.'] });
            return null;
        }
    });
}

export function createLocalModelEngine({
    host = window, getQualityTier, getModelUrl, qualityTiers, getDevicePreference,
    t, localError, friendlyError, cancelledError, rawText, logDetail, onUnload,
}) {
    const isWindows = /^win/i.test(navigator.userAgentData?.platform || navigator.platform || '')
        || /\bWindows NT\b/i.test(navigator.userAgent || '');
    const compilerError = (message) => isWindows && GPU_COMPILER_ERROR.test(message);
    const noDevice = { device: null, offload: null, cpuReason: null };
    const state = { phase: 'unknown', loadedBytes: 0, totalBytes: 0, ...noDevice, error: null, downloadedTiers: [] };
    const listeners = new Set();
    // Every phase change bumps the version, so a slower status check never
    // overwrites newer work. A soft update is only a guess the check may correct.
    let statusVersion = 0;
    function setState(patch, { soft = false } = {}) {
        if (!soft && 'phase' in patch) statusVersion++;
        Object.assign(state, patch);
        if (!listeners.size) return;
        const snapshot = { ...state };
        for (const listener of listeners) {
            try { listener(snapshot); } catch { /* A closed settings card must not break the engine. */ }
        }
    }
    const subscribe = (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };

    // ============================================
    // Engine
    // ============================================

    let wllamaModulePromise = null;
    let engine = null;
    let loadedModelUrl = null;
    let loadPromise = null;
    // The download in progress ({ url, controller, promise }); there is never more than one.
    let activeDownload = null;
    const workerDiagnostics = new WeakMap();
    const workerSources = new Map();

    const importModule = (url) => (typeof host.__ivLyricsLocalModelImport === 'function'
        ? host.__ivLyricsLocalModelImport(url)
        : import(url));

    function loadWllamaModule() {
        if (!wllamaModulePromise) {
            wllamaModulePromise = Promise.resolve()
                .then(() => importModule(`${WLLAMA_CDN}/esm/index.js`))
                .catch((error) => {
                    wllamaModulePromise = null;
                    throw friendlyError(error, 'engine');
                });
        }
        return wllamaModulePromise;
    }

    // One Wllama instance manages the model cache (OPFS) and, once loaded, runs inference.
    async function getEngine() {
        if (engine) return engine;
        const { Wllama } = await loadWllamaModule();
        if (!engine) {
            try {
                const diagnostics = {
                    gpuRequested: false, offload: null, noAdapter: false,
                    deviceError: false, memoryError: false, compilerError: false, fault: null, reject: null, retired: false,
                };
                const readLog = (...args) => {
                    const line = args.map(rawText).join(' ');
                    const layers = line.match(/\boffloaded (\d+)\/(\d+) layers to GPU\b/i);
                    if (layers) diagnostics.offload = { layers: Number(layers[1]), total: Number(layers[2]) };
                    if (/no hardware adapter with shader-f16|failed to get an adapter|requestAdapter returned null|navigator\.gpu is not available/i.test(line)) {
                        diagnostics.noAdapter = true;
                    }
                    if (/ggml_webgpu: Failed to get a device|shader-f16.{0,80}(?:unsupported|not supported)/i.test(line)) {
                        diagnostics.deviceError = true;
                    }
                    const memoryError = GPU_MEMORY_ERROR.test(line);
                    const missingCompiler = diagnostics.gpuRequested && compilerError(line);
                    if (memoryError) diagnostics.memoryError = true;
                    if (missingCompiler) diagnostics.compilerError = true;
                    if (diagnostics.gpuRequested && (layers || /webgpu|adapter_info/i.test(line) || memoryError || missingCompiler)) {
                        logDetail('Backend', line);
                    }
                    // wllama 3.8.1 logs worker errors and device loss without always rejecting the pending RPC.
                    if (missingCompiler || args[0]?.type === 'error' || /ggml_webgpu: Device lost!/i.test(line)) {
                        diagnostics.fault ||= Object.assign(new Error(line || 'Local AI worker stopped responding'), { name: 'RuntimeError' });
                        diagnostics.reject?.(diagnostics.fault);
                    }
                };
                engine = new Wllama({ default: `${WLLAMA_CDN}/src/wasm/wllama.wasm` }, {
                    // The load result has no backend field. llama.cpp's INFO log reports actual offloaded layers.
                    suppressNativeLog: false,
                    logger: { debug: readLog, log: readLog, warn: readLog, error: readLog },
                });
                workerDiagnostics.set(engine, diagnostics);
            } catch (error) {
                throw friendlyError(error, 'engine');
            }
        }
        return engine;
    }

    // Only finished downloads are models to wllama: it writes a file's metadata
    // after the last byte and skips files without metadata.
    const listModels = (instance) => instance.modelManager.getModels({ includeInvalid: true });

    async function listCachedModels() {
        return listModels(await getEngine());
    }

    async function findCachedModel(url = getModelUrl()) {
        const models = await listCachedModels();
        return models.find((model) => model.url === url) || null;
    }

    const isValidModel = (model) => !!model && model.validate() === 'valid';
    const isBusy = () => !!activeDownload || !!loadPromise || state.phase === 'downloading' || state.phase === 'loading';

    async function refreshStatus() {
        const version = ++statusVersion;
        if (isBusy()) return { ...state };
        const tier = getQualityTier();
        try {
            const models = await listCachedModels();
            // A download, a model load or a newer check may have started while the
            // cache was being read; that work owns the status now.
            if (version !== statusVersion || isBusy()) return { ...state };
            const downloadedTiers = qualityTiers
                .filter((candidate) => isValidModel(models.find((model) => model.url === getModelUrl(candidate))))
                .map((candidate) => candidate.id);
            const loaded = engine?.isModelLoaded?.() && loadedModelUrl === getModelUrl(tier);
            setState({
                phase: loaded ? 'ready' : (downloadedTiers.includes(tier.id) ? 'downloaded' : 'missing'),
                totalBytes: tier.size,
                downloadedTiers,
                error: null,
                ...(loaded ? {} : noDevice)
            });
        } catch (error) {
            const failure = friendlyError(error, 'cache');
            if (version === statusVersion && !isBusy()) setState({ phase: 'error', error: failure.message });
        }
        return { ...state };
    }

    async function configureGpuWorker(instance, diagnostics, preferAdapter) {
        try {
            const resources = instance.getWorkerResources();
            const source = resources.jsPath ?? `${WLLAMA_CDN}/src/wasm/wllama.js`;
            if (typeof source === 'string' && !workerSources.has(source)) {
                workerSources.set(source, fetch(source).then((response) => {
                    if (!response.ok) throw new Error(`Worker script request failed (HTTP ${response.status})`);
                    return response.text();
                }).catch((error) => {
                    workerSources.delete(source);
                    throw error;
                }));
            }
            const code = typeof source === 'string' ? await workerSources.get(source) : source.code;
            if (diagnostics.retired) return;
            // Apply to the same Emscripten script as wllama's selected WASM, including its compatibility build.
            const pattern = JSON.stringify(isWindows ? GPU_COMPILER_ERROR.source : '');
            instance.getWorkerResources = () => ({ ...resources, jsPath: { code: `(${configureWorkerAdapter})(${preferAdapter}, ${pattern});\n${code}` } });
        } catch (error) {
            // The bundled worker can still try the host's default adapter.
            logDetail('Could not configure WebGPU adapter preference', error);
        }
    }

    async function watchWorker(instance, run, timeout = 0) {
        const diagnostics = workerDiagnostics.get(instance);
        if (diagnostics.fault) throw diagnostics.fault;
        let timer;
        const fault = new Promise((_, reject) => {
            diagnostics.reject = reject;
            if (timeout) timer = setTimeout(() => reject(Object.assign(new Error('Local AI model load timed out'), { name: 'TimeoutError' })), timeout);
        });
        try {
            return await Promise.race([fault, Promise.resolve().then(run)]);
        } finally {
            clearTimeout(timer);
            diagnostics.reject = null;
        }
    }

    async function loadModel(instance, model, params, timeout, preferAdapter = false) {
        const diagnostics = workerDiagnostics.get(instance);
        diagnostics.gpuRequested = params.n_gpu_layers > 0;
        await watchWorker(instance, async () => {
            if (diagnostics.gpuRequested) await configureGpuWorker(instance, diagnostics, preferAdapter);
            if (diagnostics.retired) return;
            await instance.loadModel(model, { ...LOAD_PARAMS, ...params });
        }, timeout);
    }

    async function exitEngine(instance) {
        if (!instance) return;
        workerDiagnostics.get(instance).retired = true;
        let timer = null;
        try {
            await Promise.race([
                instance.exit(),
                new Promise((resolve) => { timer = setTimeout(resolve, 5000); })
            ]);
        } catch (error) {
            console.warn('[Local AI] Failed to release the engine:', rawText(error));
        } finally {
            if (timer !== null) clearTimeout(timer);
        }
    }

    async function unloadModel() {
        onUnload();
        const instance = engine;
        const version = statusVersion;
        engine = null;
        loadedModelUrl = null;
        await exitEngine(instance);
        if (!engine && statusVersion === version && (state.phase === 'ready' || state.phase === 'loading')) {
            // After a quality change the pending status check knows better.
            setState({ phase: 'downloaded', ...noDevice }, { soft: true });
        }
    }

    function ensureLoaded(fallbackReason = null) {
        const url = getModelUrl();
        if (engine?.isModelLoaded?.() && loadedModelUrl === url) return Promise.resolve(engine);
        if (activeDownload || state.phase === 'downloading') {
            // The download shares the engine instance; leave it and its status untouched.
            return Promise.reject(localError('busy', t('downloadBusy', 'Wait for the model download to finish, then try again.')));
        }
        if (loadPromise) return loadPromise;
        loadPromise = (async () => {
            if (engine?.isModelLoaded?.()) await unloadModel();
            const model = await findCachedModel(url);
            if (!isValidModel(model)) {
                setState({ phase: 'missing', ...noDevice });
                throw localError('notReady', t('notReady', 'The local model is not ready yet. Download it first in Settings > AI Providers > Local AI.'));
            }
            setState({ phase: 'loading', ...noDevice, error: null });
            let cpuReason = fallbackReason;
            let offload = null;
            if (getDevicePreference() === 'auto' && !cpuReason) {
                if (typeof navigator.gpu?.requestAdapter !== 'function') {
                    cpuReason = 'gpuUnavailable';
                } else {
                    ({ offload, cpuReason } = await loadOnGpu(model));
                }
            }
            if (!offload) await loadModel(await getEngine(), model, { n_gpu_layers: 0 }, CPU_LOAD_TIMEOUT);
            if (!engine.getChatTemplate?.()) {
                throw new Error('[Local AI] The model has no chat template.');
            }
            loadedModelUrl = url;
            setState({ phase: 'ready', device: offload ? 'WebGPU' : 'CPU', offload, cpuReason, error: null });
            return engine;
        })().catch(async (error) => {
            const failure = friendlyError(error, 'load');
            const keepPhase = state.phase === 'missing';
            const failed = engine;
            engine = null;
            loadedModelUrl = null;
            await exitEngine(failed);
            if (!keepPhase) setState({ phase: 'error', ...noDevice, error: failure.message });
            throw failure;
        }).finally(() => {
            loadPromise = null;
        });
        return loadPromise;
    }

    async function loadOnGpu(model) {
        const deadline = Date.now() + GPU_LOAD_TIMEOUT;
        let cpuReason = 'gpuLoadFailed';
        let params = { n_gpu_layers: 99999 };
        let preferAdapter = true;
        for (let attempt = 0; attempt < 2; attempt++) {
            const instance = await getEngine();
            const diagnostics = workerDiagnostics.get(instance);
            let retry = false;
            try {
                await loadModel(instance, model, params, Math.max(1, deadline - Date.now()), preferAdapter);
                if (diagnostics.offload?.layers > 0) return { offload: diagnostics.offload, cpuReason: null };
                cpuReason = diagnostics.noAdapter ? 'gpuUnavailable' : 'gpuNoOffload';
                logDetail('WebGPU did not offload model layers', 'Switching to the CPU');
            } catch (error) {
                cpuReason = diagnostics.noAdapter ? 'gpuUnavailable' : 'gpuLoadFailed';
                if (diagnostics.compilerError || compilerError(rawText(error))) {
                    cpuReason = 'gpuCompilerMissing';
                } else if (!diagnostics.noAdapter && attempt === 0) {
                    if (diagnostics.memoryError || GPU_MEMORY_ERROR.test(rawText(error))) {
                        params = { n_gpu_layers: 12, n_batch: 128, n_ubatch: 128 };
                        retry = true;
                    } else if (diagnostics.deviceError) {
                        preferAdapter = false;
                        retry = true;
                    }
                }
                logDetail('WebGPU load failed', error);
            }
            engine = null;
            await exitEngine(instance);
            if (!retry || Date.now() >= deadline) break;
        }
        return { offload: null, cpuReason };
    }

    async function runWithModel(run, assertActive) {
        let instance = await ensureLoaded();
        assertActive();
        try {
            return await watchWorker(instance, () => run(instance));
        } catch (error) {
            const diagnostics = workerDiagnostics.get(instance);
            const missingCompiler = diagnostics.compilerError || compilerError(rawText(error));
            const gpuFailure = diagnostics.fault || (error?.name !== 'AbortError' && (
                /^(?:Wllama)?RuntimeError$/.test(error?.name) || /webgpu|\bgpu\b|device (?:was )?lost/i.test(rawText(error))
                || missingCompiler || GPU_MEMORY_ERROR.test(rawText(error))
            ));
            if (!diagnostics.offload?.layers || !gpuFailure) throw error;
            logDetail('WebGPU inference failed', error);
            await unloadModel();
            assertActive();
            instance = await ensureLoaded(missingCompiler ? 'gpuCompilerMissing' : 'gpuRuntimeFailed');
            assertActive();
            return watchWorker(instance, () => run(instance));
        }
    }

    // Deleting by URL also removes a file whose download never finished; the
    // model list (and Model.remove) only know files that have metadata.
    async function deleteCachedFile(instance, url, model = null) {
        const cache = instance?.modelManager?.cacheManager;
        if (typeof cache?.delete === 'function') {
            await cache.delete(url);
        } else if (model) {
            await model.remove();
        }
    }

    async function removeUnfinishedDownload(instance, url) {
        try {
            const models = await listModels(instance);
            if (isValidModel(models.find((model) => model.url === url))) return;
            await deleteCachedFile(instance, url);
        } catch (error) {
            logDetail('Could not remove an unfinished download', error);
        }
    }

    function downloadModel() {
        // Another click (or a second settings card) joins the download already running.
        if (activeDownload) return activeDownload.promise;
        const tier = getQualityTier();
        const url = getModelUrl(tier);
        const controller = new AbortController();
        const download = { url, controller, promise: null };
        const finish = (patch) => {
            if (activeDownload === download) activeDownload = null;
            setState(patch);
        };
        const stopIfCancelled = () => {
            if (controller.signal.aborted) throw cancelledError();
        };
        activeDownload = download;
        setState({ phase: 'downloading', loadedBytes: 0, totalBytes: tier.size, error: null });
        download.promise = (async () => {
            let instance = null;
            let lastUpdate = 0;
            try {
                instance = await getEngine();
                stopIfCancelled();
                if (!isValidModel(await findCachedModel(url))) {
                    stopIfCancelled();
                    await instance.modelManager.downloadModel({ url }, {
                        signal: controller.signal,
                        progressCallback: ({ loaded, total }) => {
                            if (controller.signal.aborted) return;
                            const now = Date.now();
                            if (now - lastUpdate < 250 && loaded < total) return;
                            lastUpdate = now;
                            setState({ loadedBytes: loaded, totalBytes: total > 0 ? total : tier.size });
                        }
                    });
                }
            } catch (error) {
                const cancelled = controller.signal.aborted || error?.name === 'AbortError';
                const failure = cancelled ? null : friendlyError(error, 'download');
                // wllama leaves the partial file of a cancelled or failed download behind.
                if (instance) await removeUnfinishedDownload(instance, url);
                if (cancelled) {
                    finish({ phase: 'missing', loadedBytes: 0, error: null });
                    return;
                }
                finish({ phase: 'error', loadedBytes: 0, error: failure.message });
                throw failure;
            }
            const downloadedTiers = qualityTiers.map((candidate) => candidate.id)
                .filter((id) => id === tier.id || state.downloadedTiers.includes(id));
            finish({
                phase: downloadedTiers.includes(getQualityTier().id) ? 'downloaded' : 'missing',
                loadedBytes: tier.size, totalBytes: tier.size, downloadedTiers, error: null
            });
        })();
        return download.promise;
    }

    const cancelDownload = () => activeDownload?.controller.abort();

    async function removeModel() {
        if (activeDownload) {
            throw localError('busy', t('downloadBusy', 'Wait for the model download to finish, then try again.'));
        }
        await unloadModel();
        const tier = getQualityTier();
        const instance = await getEngine();
        const models = await listModels(instance);
        const modelOf = (candidate) => models.find((model) => model.url === getModelUrl(candidate)) || null;
        await deleteCachedFile(instance, getModelUrl(tier), modelOf(tier));
        // Partial files from interrupted downloads of every quality go too;
        // finished downloads of the other qualities stay.
        for (const candidate of qualityTiers) {
            if (candidate.id === tier.id || isValidModel(modelOf(candidate))) continue;
            try {
                await deleteCachedFile(instance, getModelUrl(candidate), modelOf(candidate));
            } catch (error) {
                logDetail('Could not remove an unfinished download', error);
            }
        }
        setState({
            phase: 'missing', loadedBytes: 0, ...noDevice, error: null,
            downloadedTiers: state.downloadedTiers.filter((id) => id !== tier.id)
        });
    }

    return {
        runWithModel, unloadModel, downloadModel, cancelDownload, removeModel, refreshStatus,
        getSnapshot: () => ({ ...state }), subscribe, setState,
        isModelLoaded: () => engine?.isModelLoaded?.(),
    };
}
