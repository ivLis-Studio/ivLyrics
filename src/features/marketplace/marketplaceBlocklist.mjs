import bundledList from '../../../blacklist.json' with { type: 'json' };

const LIST_URL = 'https://raw.githubusercontent.com/ivLis-Studio/ivLyrics/refs/heads/main/blacklist.json';
const STORAGE_KEY = 'ivlyrics-marketplace-blocklist';
export const BLOCKLIST_MAX_AGE = 6 * 60 * 60 * 1000;

function toNormalizedSet(values) {
    if (!Array.isArray(values)) return new Set();
    return new Set(values.map(value => String(value || '').trim().toLowerCase()).filter(Boolean));
}

function readRules(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return {
        repos: toNormalizedSet(data.blockedRepos),
        authors: toNormalizedSet(data.blockedAuthors),
        addonIds: toNormalizedSet(data.blockedAddonIds),
    };
}

// Owner and repository on GitHub that a download address points to.
function readDownloadRepo(address) {
    let url;
    try { url = new URL(address); } catch { return []; }
    const host = url.hostname.toLowerCase();
    const path = url.pathname.split('/').filter(Boolean);
    if (['github.com', 'www.github.com', 'raw.githubusercontent.com', 'gist.githubusercontent.com'].includes(host)) return path;
    if (host.endsWith('.github.io')) return [host.slice(0, -'.github.io'.length), path[0]];
    if (host.endsWith('.jsdelivr.net') && path[0] === 'gh') return [path[1], path[2]?.split('@')[0]];
    return [];
}

// Add-ons that must not run. Until the current list has arrived, the copy of
// this release and the last one that was downloaded both apply.
export function createMarketplaceBlocklist({ requestJson, getStorage, onUpdate }) {
    const readSaved = () => {
        try { return readRules(JSON.parse(getStorage().getItem(STORAGE_KEY))); } catch { return null; }
    };
    let lists = [readRules(bundledList), readSaved()].filter(Boolean);
    let updatedAt = -Infinity;
    let pending = null;

    async function update() {
        const data = await requestJson(LIST_URL).catch(() => null);
        const rules = readRules(data);
        if (!rules) return false;
        lists = [rules];
        updatedAt = Date.now();
        try { getStorage().setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Applies to this session only. */ }
        onUpdate();
        return true;
    }

    // Resolves to whether the current list is known.
    async function refresh(maxAge = BLOCKLIST_MAX_AGE) {
        if (Date.now() - updatedAt < maxAge) return true;
        pending ??= update().finally(() => { pending = null; });
        return pending;
    }

    const isBlocked = (owner, repo, ids) => {
        const author = String(owner || '').toLowerCase();
        const fullName = `${author}/${String(repo || '').toLowerCase()}`;
        return lists.some(rules => rules.authors.has(author) || rules.repos.has(fullName)
            || ids.some(id => rules.addonIds.has(String(id || '').toLowerCase())));
    };

    return {
        refresh,
        isRepoBlocked: repo => isBlocked(repo?.owner?.login, repo?.name, []),
        isIdBlocked: id => isBlocked('', '', [id]),
        isAddonBlocked({ id, metadata }) {
            const source = metadata?.sourceRepo || (/^direct-url:/.test(id) ? '' : id);
            // Add-ons whose names share their Latin letters have an ID with "~" after the listed one.
            const ids = [id, id.split('~')[0], metadata?.runtimeId];
            return [String(source).split('/'), readDownloadRepo(metadata?.downloadUrl)]
                .some(([owner, repo]) => isBlocked(owner, repo, ids));
        },
    };
}
