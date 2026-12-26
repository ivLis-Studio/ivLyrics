import { throwIfAiRequestAborted, waitForAiRetry } from './aiRequestCancellation.mjs';

// Web translation add-ons keep their routes out of plain-text bundles as
// salt-rotated, 16-bit packed words; this restores one at run time.
export function unpackRuntimeString(seed, length, words) {
    let value = '';
    for (let index = 0; index < length; index++) {
        const packed = words[index >> 1];
        const masked = (packed >>> (index % 2 === 0 ? 8 : 0)) & 0xff;
        const lane = (seed ^ Math.imul(index + 1, 0x5d) ^ (index << 1)) & 0xff;
        value += String.fromCharCode(masked ^ lane);
    }
    return value;
}

export function createWebTranslationTransport({ name, fetch, getManager, timeoutMs = 15000 }) {
    async function read(url, options, readBody, signal) {
        throwIfAiRequestAborted(signal);
        const controller = new AbortController();
        const cancel = () => controller.abort(signal.reason);
        signal?.addEventListener('abort', cancel, { once: true });
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(url, { ...options, signal: controller.signal });
            return await readBody(response);
        } catch (error) {
            throwIfAiRequestAborted(signal);
            if (controller.signal.aborted || error?.name === "AbortError") {
                throw Object.assign(new Error(`[${name}] Request timed out`, { cause: error }), { retryable: true });
            }
            // fetch rejects network failures with TypeError. An HTML challenge
            // in place of JSON must fall through to the next provider.
            if (error?.name === "TypeError" && error.retryable === undefined) {
                throw Object.assign(new Error(error.message, { cause: error }), { retryable: true });
            }
            throw error;
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener('abort', cancel);
        }
    }

    async function retry(operation, signal) {
        const attempts = getManager?.()?.getProviderRequestAttempts?.() ?? 3;
        let refreshed = false;
        for (let attempt = 1; ; attempt++) {
            throwIfAiRequestAborted(signal);
            try {
                return await operation();
            } catch (error) {
                throwIfAiRequestAborted(signal);
                if (!error?.retryable || attempt >= attempts) throw error;
                if (error.refreshConfig) {
                    if (refreshed) throw error;
                    refreshed = true;
                }
                await waitForAiRetry(400 * attempt, signal);
            }
        }
    }

    return { read, retry };
}
