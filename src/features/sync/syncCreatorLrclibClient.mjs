import { normalizeSyncCreatorLrclibId, SYNC_CREATOR_SOURCE_ADDON_ID } from './lrclibSyncSource.mjs';

export function createSyncCreatorLrclibClient({ getTransport, getLyricsSnapshot, translate }) {
	// The startup extension publishes this transport before the provider is
	// registered, and keeps it available when the provider itself is disabled.
	async function fetchLrclib(url, options = {}) {
		const transport = getTransport();
		if (typeof transport?.fetch !== 'function') throw new Error(translate?.('utils.networkError') || 'LRCLIB transport unavailable');
		const response = await transport.fetch(url, options, 35000);
		// The submission path recognizes this wording as a network failure.
		if (!response) throw new Error('LRCLIB network request failed');
		return response;
	}

	async function readLrclibJson(url, options) {
		const response = await fetchLrclib(url, options);
		if (!response.ok) throw Object.assign(new Error(`LRCLIB ${response.status}`), { status: response.status });
		return response.json();
	}

	const getLrclibRecord = async (id, signal) => {
		const record = await readLrclibJson(`https://lrclib.net/api/get/${encodeURIComponent(id)}`, { signal, cache: 'no-store' });
		if (normalizeSyncCreatorLrclibId(record?.id) !== String(id)) throw new Error(translate?.('utils.serverError') || 'LRCLIB returned a different ID.');
		return record;
	};
	const searchLrclibRecords = (query, signal) => {
		const params = new URLSearchParams({ q: query });
		return readLrclibJson(`https://lrclib.net/api/search?${params.toString()}`, { signal, cache: 'no-store' });
	};

	function getLoadedLrclibId(trackUri) {
		try {
			const snapshot = getLyricsSnapshot(trackUri);
			if (!snapshot) return '';
			const provider = snapshot.provider || snapshot.rawResult?.provider || '';
			if (provider !== SYNC_CREATOR_SOURCE_ADDON_ID) return '';
			const source = snapshot.rawResult?.lrclibSource || null;
			return normalizeSyncCreatorLrclibId(source?.lrclibId ?? snapshot.rawResult?.lrclibId);
		} catch {
			return '';
		}
	}

	return { fetchLrclib, getLoadedLrclibId, getLrclibRecord, searchLrclibRecords };
}
