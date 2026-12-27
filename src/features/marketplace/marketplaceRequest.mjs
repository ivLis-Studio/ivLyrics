export function createMarketplaceJsonRequest({ request, requestTimeout }) {
    return async function requestJson(url, headers) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), requestTimeout);
        try {
            const response = await request(url, { signal: controller.signal, cache: 'no-cache', headers });
            if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            return await response.json();
        } finally {
            clearTimeout(timeoutId);
        }
    };
}
