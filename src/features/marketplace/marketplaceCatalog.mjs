import { compareDottedVersions } from '../../core/compareDottedVersions.mjs';

const GITHUB_TOPIC = 'ivlyrics-addon';
const GITHUB_SEARCH_URL = `https://api.github.com/search/repositories?q=topic:${encodeURIComponent(GITHUB_TOPIC)}&per_page=100&sort=stars&order=desc`;

const ADDON_LIST_CACHE_TTL = 5 * 60 * 1000;

// A missing version on either side never counts as an update.
const compareVersions = (a, b) => (a && b ? compareDottedVersions(String(a), String(b)) : 0);

export function withMarketplaceInstallState(addon, installed) {
    const installedVersion = installed?.version || null;
    return {
        ...addon,
        isInstalled: Boolean(installed),
        installedVersion,
        hasUpdate: compareVersions(addon.version, installedVersion) > 0,
    };
}

export function createMarketplaceCatalog({ requestJson, blocklist, installedAddons, debug }) {
    let addonListCache = null;
    let addonListCacheTime = 0;
    let pendingCatalog = null;

    function normalizeRepoId(owner, repo) {
        const o = String(owner || '').trim().toLowerCase();
        const r = String(repo || '').trim().toLowerCase();
        return `${o}/${r}`.replace(/^\/+|\/+$/g, '');
    }

    function buildManifestUrl(repo) {
        const defaultBranch = repo?.default_branch || 'main';
        const fullName = `${repo.owner?.login}/${repo.name}`;
        return `https://raw.githubusercontent.com/${fullName}/${defaultBranch}/manifest.json`;
    }

    function manifestAddonToMarketplaceAddon(manifestAddon, repo) {
        if (!manifestAddon || typeof manifestAddon !== 'object') return null;

        const owner = repo?.owner?.login || '';
        const repoName = repo?.name || '';
        const baseId = normalizeRepoId(owner, repoName);
        const type = String(manifestAddon.type || '').toLowerCase();

        if (typeof manifestAddon.name !== 'string' || !manifestAddon.name ||
            typeof manifestAddon.downloadUrl !== 'string' || !manifestAddon.downloadUrl) return null;
        if (type !== 'lyrics' && type !== 'ai' && type !== 'style') return null;

        // Generate unique ID per addon by slugifying the addon name
        const addonSlug = manifestAddon.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const id = `${baseId}/${addonSlug}`;

        const description = manifestAddon.description || repo.description || '';
        const ownerAvatarUrl = repo?.owner?.avatar_url || '';

        return {
            id,
            name: manifestAddon.name,
            type,
            author: manifestAddon.author || owner || baseId,
            authorLogin: owner,
            authorAvatar: ownerAvatarUrl,
            version: manifestAddon.version || '0.0.0',
            updated: manifestAddon.updated || '',
            description,
            githubUrl: manifestAddon.githubUrl || repo.html_url || '',
            preview: manifestAddon.preview || '',
            downloadUrl: manifestAddon.downloadUrl,
            minAppVersion: manifestAddon.minAppVersion || '',
            sourceRepo: baseId,
            stars: repo?.stargazers_count || 0
        };
    }

    async function fetchRepoManifestAddons(repo) {
        try {
            const data = await requestJson(buildManifestUrl(repo));
            if (!Array.isArray(data?.addons)) return [];
            return data.addons.map(addon => manifestAddonToMarketplaceAddon(addon, repo)).filter(Boolean);
        } catch {
            return [];
        }
    }

    // Names that differ only in letters outside a-z share an ID. Each of them
    // gets its full name added, which does not depend on the manifest order. An
    // add-on that was installed under the shared ID keeps it for its updates.
    function withDistinctIds(addons) {
        const uses = new Map();
        for (const { id } of addons) uses.set(id, (uses.get(id) || 0) + 1);
        return addons.map(addon => {
            const installed = installedAddons.get(addon.id)?.metadata;
            const isShared = uses.get(addon.id) > 1 || (addon.id.endsWith('/') && !installed);
            if (!isShared || installed?.name === addon.name) return addon;
            return { ...addon, id: `${addon.id}~${encodeURIComponent(addon.name.trim())}`.toLowerCase() };
        });
    }

    async function fetchTopicRepositories() {
        const data = await requestJson(GITHUB_SEARCH_URL, { Accept: 'application/vnd.github+json' });
        if (!Array.isArray(data?.items)) throw new Error('Invalid GitHub topic response');
        return data.items.filter(repo => !repo.archived && !repo.disabled);
    }

    async function loadCatalog(forceRefresh) {
        const [repos] = await Promise.all([
            fetchTopicRepositories(), blocklist.refresh(forceRefresh ? 0 : undefined),
        ]);
        const allowedRepos = repos.filter(repo => !blocklist.isRepoBlocked(repo));
        const manifests = await Promise.all(allowedRepos.map(fetchRepoManifestAddons));
        const isAllowed = addon => !blocklist.isIdBlocked(addon.id);
        const byId = new Map();
        for (const addon of withDistinctIds(manifests.flat().filter(isAllowed)).filter(isAllowed)) {
            if (!byId.has(addon.id)) byId.set(addon.id, addon);
        }
        const addons = [...byId.values()].sort((a, b) => b.stars - a.stars);
        addonListCache = { version: 2, source: `github-topic:${GITHUB_TOPIC}`, addons };
        addonListCacheTime = Date.now();
        debug(`[MarketplaceManager] Loaded ${addons.length} catalog addon(s)`);
        return addonListCache;
    }

    async function fetchAddonList(forceRefresh = false) {
        if (!pendingCatalog && (forceRefresh || !addonListCache || Date.now() - addonListCacheTime >= ADDON_LIST_CACHE_TTL)) {
            pendingCatalog = loadCatalog(forceRefresh).finally(() => { pendingCatalog = null; });
        }
        const catalog = pendingCatalog ? await pendingCatalog : addonListCache;
        return {
            ...catalog,
            addons: catalog.addons.map(addon => withMarketplaceInstallState(addon, installedAddons.get(addon.id)?.metadata)),
        };
    }

    return { fetchAddonList };
}
