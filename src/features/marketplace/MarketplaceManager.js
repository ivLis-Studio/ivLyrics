import { EventEmitter } from "../../core/eventEmitter.mjs";
import { getRuntimeService } from "../../spicetify/runtimeServices.mjs";
import {
    readMarketplaceManager, publishMarketplaceManager, recordMarketplaceLyricsCacheRevision,
} from "./marketplaceRuntime.mjs";
import { createMarketplaceRepository } from "./marketplaceRepository.mjs";
import { createMarketplaceCatalog } from "./marketplaceCatalog.mjs";
import { BLOCKLIST_MAX_AGE, createMarketplaceBlocklist } from "./marketplaceBlocklist.mjs";
import { createMarketplaceJsonRequest } from "./marketplaceRequest.mjs";
import {
    createMarketplaceAddonRuntime, marketplaceAddonError, readMarketplaceAddonInfoString, readMarketplaceMetadataTag,
} from "./marketplaceAddonRuntime.mjs";

/**
 * Marketplace Manager for ivLyrics
 * 마켓플레이스 에드온 설치, 저장, 동적 로딩을 관리하는 시스템
 *
 * @author ivLis STUDIO
 * @description IndexedDB에 에드온 코드를 저장하고, 앱 시작 시 동적으로 로드
 */

export default function initializeMarketplaceManager() {
    const host = window;

    const MODULE_KEY = '__ivLyricsMarketplaceManagerModule';
    const moduleState = host[MODULE_KEY] || (host[MODULE_KEY] = {
        initialized: false,
        waitTimer: null
    });

    // Spicetify가 준비될 때까지 대기
    if (!host.Spicetify?.LocalStorage) {
        if (!moduleState.waitTimer) {
            moduleState.waitTimer = setTimeout(() => {
                moduleState.waitTimer = null;
                initializeMarketplaceManager();
            }, 300);
        }
        return;
    }

    moduleState.waitTimer = null;
    if (moduleState.initialized) {
        return;
    }
    moduleState.initialized = true;

    const MARKETPLACE_DEBUG = false;
    const marketplaceDebug = (...args) => {
        if (MARKETPLACE_DEBUG) {
            console.log(...args);
        }
    };

    // ============================================
    // Constants
    // ============================================

    const FETCH_TIMEOUT = 15000;
    const DIRECT_ADDON_MAX_BYTES = 2 * 1024 * 1024;
    const FIRST_BLOCKLIST_CHECK_DELAY = 10 * 1000;
    const BLOCKLIST_RETRY_DELAY = 10 * 60 * 1000;
    const BLOCKED_NOTICE_DURATION = 12 * 1000;
    let nextCacheRevision = 0;
    const readProviderManager = (type) => {
        if (type === 'lyrics') return getRuntimeService('LyricsAddonManager', host) || null;
        if (type === 'ai') return getRuntimeService('AIAddonManager', host) || null;
        return null;
    };

    // IndexedDB에 저장할 에드온 엔트리 생성 (install/update 공통 형태)
    // metadata 마지막 4개 필드와 installedAt은 호출자가 계산해 overrides로 전달하며,
    // updatedAt은 항상 마지막에 새로 생성한다.
    function buildMarketplaceAddonEntry(id, code, addonInfo, overrides) {
        const updatedAt = new Date().toISOString();
        return {
            id,
            code,
            metadata: {
                name: addonInfo.name,
                type: addonInfo.type,
                author: addonInfo.author,
                version: addonInfo.version,
                description: addonInfo.description,
                preview: addonInfo.preview,
                downloadUrl: addonInfo.downloadUrl,
                updated: addonInfo.updated,
                minAppVersion: addonInfo.minAppVersion,
                source: overrides.source,
                runtimeId: overrides.runtimeId,
                sourceRepo: overrides.sourceRepo,
                githubUrl: overrides.githubUrl
            },
            installedAt: overrides.installedAt,
            updatedAt,
            ...(addonInfo.type === 'lyrics' && {
                lyricsCacheRevision: host.crypto?.randomUUID?.() || `${updatedAt}:${++nextCacheRevision}`,
            }),
        };
    }

    // ============================================
    // MarketplaceManager Class
    // ============================================

    class MarketplaceManager extends EventEmitter {
        constructor() {
            super((event, once, error) => {
                const kind = once ? 'Once listener' : 'Event listener';
                console.error(`[MarketplaceManager] ${kind} error (${event}):`, error);
            });
            this._installedAddons = new Map(); // id -> { metadata, code }
            this._repository = createMarketplaceRepository(() => host.indexedDB);
            const requestJson = createMarketplaceJsonRequest({
                request: (...args) => fetch(...args), requestTimeout: FETCH_TIMEOUT,
            });
            this._blocklist = createMarketplaceBlocklist({
                requestJson, getStorage: () => host.localStorage, onUpdate: () => this._applyBlocklist(),
            });
            this._catalog = createMarketplaceCatalog({
                requestJson, blocklist: this._blocklist,
                installedAddons: this._installedAddons, debug: marketplaceDebug,
            });
            this._runtime = createMarketplaceAddonRuntime({
                document: host.document, readManager: readProviderManager,
                createScriptUrl: code => URL.createObjectURL(new Blob([code], { type: 'text/javascript' })),
                revokeScriptUrl: url => URL.revokeObjectURL(url),
                schedule: setTimeout, cancel: clearTimeout,
            });
            this._activeAddons = new Map();
            this._operations = new Map();
            this._lyricsProviderChanges = new Set();
            this._loadErrors = new Map(); // id -> startup/runtime load error

            // Readiness tracking
            this._readyResolve = null;
            this.readyPromise = new Promise((resolve) => {
                this._readyResolve = resolve;
            });

            this._init();
        }

        // ============================================
        // Initialization
        // ============================================

        async _init() {
            try {
                await this._repository.open();
                await this._loadInstalledAddons();
                marketplaceDebug('[MarketplaceManager] Initialized successfully');
            } catch (e) {
                console.error('[MarketplaceManager] Initialization error:', e);
            } finally {
                // readyPromise는 항상 resolve (에러가 있어도 앱이 멈추면 안 됨)
                this._readyResolve();
                this._scheduleBlocklistCheck(FIRST_BLOCKLIST_CHECK_DELAY);
            }
        }

        // ============================================
        // Addon Loading (Startup)
        // ============================================

        async _loadInstalledAddons() {
            const addons = await this._repository.getAll();

            if (addons.length === 0) {
                marketplaceDebug('[MarketplaceManager] No marketplace addons installed');
                return;
            }

            marketplaceDebug(`[MarketplaceManager] Loading ${addons.length} marketplace addon(s)...`);

            // Keep every persisted entry manageable, even when its code no longer
            // loads. This is important for addons removed from GitHub and broken
            // direct-URL installs: the Installed tab must always be able to remove
            // the IndexedDB record.
            for (const addon of addons) {
                this._installedAddons.set(addon.id, addon);
            }

            await Promise.all(addons.filter(addon => !this._blocklist.isAddonBlocked(addon))
                .map(addon => this._activateInstalledAddon(addon)));
        }

        async _activateInstalledAddon(addon) {
            try {
                const handle = await this._runtime.load(addon);
                this._recordActivatedAddon(addon, handle);
            } catch (error) {
                this._loadErrors.set(addon.id, error?.message || String(error));
                console.error(`[MarketplaceManager] Failed to load addon "${addon.id}":`, error);
            }
        }

        // ============================================
        // Block List
        // ============================================

        _scheduleBlocklistCheck(delay) {
            setTimeout(async () => {
                // Without installed add-ons there is nothing to ask for.
                const isCurrent = !this._installedAddons.size || await this._blocklist.refresh();
                if (!isCurrent) this._applyBlocklist();
                this._scheduleBlocklistCheck(isCurrent ? BLOCKLIST_MAX_AGE : BLOCKLIST_RETRY_DELAY);
            }, delay);
        }

        _applyBlocklist() {
            for (const id of this._installedAddons.keys()) {
                this._runOperation(id, () => this._applyBlockTo(id)).catch(error => {
                    console.error(`[MarketplaceManager] Could not apply the block list to "${id}":`, error);
                });
            }
        }

        async _applyBlockTo(id) {
            const addon = this._installedAddons.get(id);
            if (!addon) return;
            const isBlocked = this._blocklist.isAddonBlocked(addon);
            const active = this._activeAddons.get(id);
            const affectsLyrics = addon.metadata?.type === 'lyrics';
            if (isBlocked && active) {
                await this._applyAddonChange(affectsLyrics, () => {
                    this._runtime.unload(active);
                    this._activeAddons.delete(id);
                });
            } else if (!isBlocked && !active && addon.isBlocked) {
                await this._applyAddonChange(affectsLyrics, () => this._activateInstalledAddon(addon));
            }
            // The record remembers the block, so that its notice appears once.
            if (isBlocked === Boolean(addon.isBlocked)) return;
            const changed = { ...this._installedAddons.get(id), isBlocked };
            this._installedAddons.set(id, changed);
            if (isBlocked) this._showBlockedNotice(changed.metadata?.name || id);
            this.emit('addon:block-changed', { id, isBlocked });
            await this._repository.put(changed);
        }

        _showBlockedNotice(name) {
            const message = getRuntimeService('I18n', host)?.t?.('marketplace.blockedNotification', { name });
            if (!message) return;
            const toast = getRuntimeService('Toast', host);
            if (toast) toast.show(message, true, BLOCKED_NOTICE_DURATION);
            else host.Spicetify.showNotification?.(message, true, BLOCKED_NOTICE_DURATION);
        }

        _refuseBlockedAddon(id, metadata) {
            if (this._blocklist.isAddonBlocked({ id, metadata })) {
                throw marketplaceAddonError('BLOCKED', 'This addon is on the ivLyrics block list');
            }
        }

        _recordActivatedAddon(entry, handle) {
            this._activeAddons.set(entry.id, handle);
            this._installedAddons.set(entry.id, {
                ...entry, metadata: { ...entry.metadata, runtimeId: handle.runtimeId },
            });
            this._loadErrors.delete(entry.id);
            handle.manager?.markAsMarketplaceAddon?.(handle.runtimeId);
            recordMarketplaceLyricsCacheRevision(handle.provider, entry);
        }

        async _saveAndActivate(entry, installedStyle) {
            const handle = installedStyle || await this._runtime.load(entry);
            const runtimeId = installedStyle ? entry.metadata.runtimeId : handle.runtimeId;
            try {
                await this._repository.put({ ...entry, metadata: { ...entry.metadata, runtimeId } });
            } catch (error) {
                if (!installedStyle) this._runtime.unload(handle);
                throw error;
            }

            if (installedStyle) {
                handle.element.textContent = entry.code;
                handle.runtimeId = runtimeId;
            }
            this._recordActivatedAddon(entry, handle);
            return runtimeId;
        }

        _runOperation(id, action) {
            const previous = this._operations.get(id) || this.readyPromise;
            const task = previous.catch(() => {}).then(action);
            this._operations.set(id, task);
            const release = () => {
                if (this._operations.get(id) === task) this._operations.delete(id);
            };
            return task.finally(release);
        }

        getPendingLyricsProviderChanges() {
            return this._lyricsProviderChanges.size ? Promise.all(this._lyricsProviderChanges) : null;
        }

        async _applyAddonChange(affectsLyrics, apply) {
            if (!affectsLyrics) return apply();
            // Provider scripts register before IndexedDB can commit. Let
            // playback lookups wait until that registry change is settled.
            const { promise, resolve } = Promise.withResolvers();
            this._lyricsProviderChanges.add(promise);
            try {
                const result = await apply();
                getRuntimeService('LyricsService', host)?.refreshLyricsProviderSelection?.();
                return result;
            } finally {
                this._lyricsProviderChanges.delete(promise);
                resolve();
            }
        }

        fetchAddonList(forceRefresh = false) {
            return this._catalog.fetchAddonList(forceRefresh);
        }

        // ============================================
        // Install / Uninstall / Update
        // ============================================

        _validateDirectAddonUrl(rawUrl) {
            let parsed;
            try {
                parsed = new URL(String(rawUrl || '').trim());
            } catch {
                throw marketplaceAddonError('INVALID_URL', 'Enter a valid JavaScript URL');
            }

            if (parsed.protocol !== 'https:') {
                throw marketplaceAddonError('HTTPS_REQUIRED', 'Direct addon URLs must use HTTPS');
            }
            if (parsed.username || parsed.password) {
                throw marketplaceAddonError('INVALID_URL', 'URLs containing credentials are not allowed');
            }
            if (!/\.js$/i.test(parsed.pathname)) {
                throw marketplaceAddonError('JS_REQUIRED', 'The URL path must end in .js');
            }

            parsed.hash = '';
            return parsed.href;
        }

        async _downloadAddonCode(downloadUrl, maxBytes = Infinity) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

            try {
                const response = await fetch(downloadUrl, {
                    signal: controller.signal,
                    cache: 'no-cache'
                });

                if (!response.ok) {
                    throw marketplaceAddonError('DOWNLOAD_FAILED', `Download failed: HTTP ${response.status}`);
                }

                const contentLength = Number(response.headers?.get?.('content-length') || 0);
                if (contentLength > maxBytes) {
                    throw marketplaceAddonError('ADDON_TOO_LARGE', 'Addon code exceeds the 2 MB size limit');
                }

                const code = await response.text();
                if (!code || code.trim().length === 0) {
                    throw marketplaceAddonError('EMPTY_ADDON', 'Downloaded addon code is empty');
                }
                if (new Blob([code]).size > maxBytes) {
                    throw marketplaceAddonError('ADDON_TOO_LARGE', 'Addon code exceeds the 2 MB size limit');
                }
                if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(code)) {
                    throw marketplaceAddonError('NOT_JAVASCRIPT', 'The URL returned an HTML page instead of JavaScript');
                }

                return code;
            } catch (error) {
                if (error?.name === 'AbortError') {
                    throw marketplaceAddonError('DOWNLOAD_FAILED', 'Addon download timed out');
                }
                if (error?.code) throw error;
                throw marketplaceAddonError('DOWNLOAD_FAILED', error?.message || 'Failed to download addon code');
            } finally {
                clearTimeout(timeoutId);
            }
        }

        _hashString(value) {
            let hash = 0x811c9dc5;
            const input = String(value);
            for (let i = 0; i < input.length; i++) {
                hash ^= input.charCodeAt(i);
                hash = Math.imul(hash, 0x01000193);
            }
            return (hash >>> 0).toString(36);
        }

        _extractDirectAddonMetadata(code, downloadUrl) {
            const taggedType = readMarketplaceMetadataTag(code, 'addon-type').toLowerCase();
            const usesLyricsManager = /\bLyricsAddonManager\s*(?:\?\.|\.)\s*register\s*\(/.test(code);
            const usesAIManager = /\bAIAddonManager\s*(?:\?\.|\.)\s*register\s*\(/.test(code);
            const type = taggedType === 'lyrics' || taggedType === 'ai'
                ? taggedType
                : usesLyricsManager && !usesAIManager
                    ? 'lyrics'
                    : usesAIManager && !usesLyricsManager
                        ? 'ai'
                        : '';

            if (!type) {
                throw marketplaceAddonError('METADATA_INVALID', 'Could not determine whether this is a Lyrics or AI addon');
            }

            const runtimeId = readMarketplaceMetadataTag(code, 'id') || readMarketplaceAddonInfoString(code, 'id');
            if (!runtimeId || runtimeId.length > 128 || /[\u0000-\u001f]/.test(runtimeId)) {
                throw marketplaceAddonError('METADATA_INVALID', 'The addon must declare a valid @id or ADDON_INFO.id');
            }

            const url = new URL(downloadUrl);
            const filename = decodeURIComponent(url.pathname.split('/').pop() || 'Direct addon').replace(/\.js$/i, '');
            const name = readMarketplaceMetadataTag(code, 'name') || readMarketplaceAddonInfoString(code, 'name') || filename;
            const author = readMarketplaceMetadataTag(code, 'author') || readMarketplaceAddonInfoString(code, 'author') || url.hostname;
            const version = readMarketplaceMetadataTag(code, 'version') || readMarketplaceAddonInfoString(code, 'version') || '0.0.0';
            const description = readMarketplaceMetadataTag(code, 'description') || `Installed directly from ${url.hostname}`;

            return {
                runtimeId,
                name,
                type,
                author,
                version,
                description,
                downloadUrl,
                source: 'direct-url'
            };
        }

        installAddon(addonInfo) {
            const { id, type, downloadUrl } = addonInfo;
            return this._runOperation(id, async () => {
                if (this._installedAddons.has(id)) return false;

                this.emit('addon:installing', { id });
                try {
                    this._refuseBlockedAddon(id, addonInfo);
                    const code = await this._downloadAddonCode(downloadUrl);
                    const entry = buildMarketplaceAddonEntry(id, code, addonInfo, {
                        source: addonInfo.source || 'marketplace',
                        runtimeId: addonInfo.runtimeId || id,
                        sourceRepo: addonInfo.sourceRepo || '',
                        githubUrl: addonInfo.githubUrl || '',
                        installedAt: new Date().toISOString(),
                    });
                    await this._applyAddonChange(type === 'lyrics', async () => {
                        const runtimeId = await this._saveAndActivate(entry);
                        this._addToProviderOrder(runtimeId, type);
                    });
                    this.emit('addon:installed', { id, name: addonInfo.name, type });
                    return true;
                } catch (error) {
                    this.emit('addon:install-error', { id, error: error.message });
                    throw error;
                }
            });
        }

        async installAddonFromUrl(rawUrl) {
            const downloadUrl = this._validateDirectAddonUrl(rawUrl);
            const id = `direct-url:${this._hashString(downloadUrl)}`;
            return this._runOperation(id, async () => {
                if (this._installedAddons.has(id)) {
                    throw marketplaceAddonError('ALREADY_INSTALLED', 'This JavaScript URL is already installed');
                }
                this.emit('addon:installing', { id, source: 'direct-url', downloadUrl });
                try {
                    const [code] = await Promise.all([
                        this._downloadAddonCode(downloadUrl, DIRECT_ADDON_MAX_BYTES), this._blocklist.refresh(),
                    ]);
                    const info = this._extractDirectAddonMetadata(code, downloadUrl);
                    this._refuseBlockedAddon(id, info);
                    const alreadyInstalled = [...this._installedAddons.values()].some(addon =>
                        addon.metadata?.type === info.type && (addon.metadata.runtimeId || addon.id) === info.runtimeId
                    );
                    if (alreadyInstalled) {
                        throw marketplaceAddonError('ALREADY_INSTALLED', `An addon with ID "${info.runtimeId}" is already registered`);
                    }
                    const entry = buildMarketplaceAddonEntry(id, code, info, {
                        source: 'direct-url', runtimeId: info.runtimeId, sourceRepo: '', githubUrl: '',
                        installedAt: new Date().toISOString(),
                    });
                    const runtimeId = await this._applyAddonChange(info.type === 'lyrics', async () => {
                        const added = await this._saveAndActivate(entry);
                        this._addToProviderOrder(added, info.type);
                        return added;
                    });
                    this.emit('addon:installed', {
                        id, runtimeId, name: info.name, type: info.type, source: 'direct-url',
                    });
                    return this.getInstalledAddon(id);
                } catch (error) {
                    this.emit('addon:install-error', { id, error: error.message, code: error.code });
                    throw error;
                }
            });
        }

        uninstallAddon(id) {
            return this._runOperation(id, async () => {
                const addon = this._installedAddons.get(id);
                if (!addon) return false;
                const handle = this._activeAddons.get(id);
                const type = addon.metadata?.type;
                await this._applyAddonChange(!!handle && type === 'lyrics', async () => {
                    await this._repository.remove(id);
                    this._runtime.unload(handle);
                    this._activeAddons.delete(id);
                    this._installedAddons.delete(id);
                    this._loadErrors.delete(id);
                    if (handle) this._removeFromProviderOrder(handle.runtimeId, type);
                });
                this.emit('addon:uninstalled', { id, name: addon.metadata?.name });
                return true;
            });
        }

        updateAddon(addonInfo) {
            const { id } = addonInfo;
            return this._runOperation(id, async () => {
                const previous = this._installedAddons.get(id);
                if (!previous) return false;
                const active = this._activeAddons.get(id);
                this.emit('addon:updating', { id });
                try {
                    this._refuseBlockedAddon(id, addonInfo);
                    const code = await this._downloadAddonCode(addonInfo.downloadUrl);
                    const entry = buildMarketplaceAddonEntry(id, code, addonInfo, {
                        source: addonInfo.source || previous.metadata?.source || 'marketplace',
                        runtimeId: addonInfo.runtimeId || id,
                        sourceRepo: addonInfo.sourceRepo || previous.metadata?.sourceRepo || '',
                        githubUrl: addonInfo.githubUrl || previous.metadata?.githubUrl || '',
                        installedAt: previous.installedAt,
                    });

                    const previousType = previous.metadata?.type;
                    await this._applyAddonChange(previousType === 'lyrics' || addonInfo.type === 'lyrics', () =>
                        this._replaceAddon(entry, active, previousType));
                    this.emit('addon:updated', { id, name: addonInfo.name, version: addonInfo.version });
                    return true;
                } catch (error) {
                    this.emit('addon:update-error', { id, error: error.message });
                    throw error;
                }
            });
        }

        async _replaceAddon(entry, active, previousType) {
            const type = entry.metadata.type;
            const installedStyle = previousType === 'style' && type === 'style' ? active : undefined;
            if (!installedStyle) {
                this._runtime.unload(active);
                this._activeAddons.delete(entry.id);
            }
            let runtimeId;
            try {
                runtimeId = await this._saveAndActivate(entry, installedStyle);
            } catch (error) {
                if (active && !installedStyle) {
                    try {
                        this._runtime.restore(active);
                        this._activeAddons.set(entry.id, active);
                    } catch (restoreError) {
                        this._loadErrors.set(entry.id, restoreError?.message || String(restoreError));
                        if (previousType === 'lyrics') getRuntimeService('LyricsService', host)?.refreshLyricsProviderSelection?.();
                        console.error(`[MarketplaceManager] Could not restore "${entry.id}":`, restoreError);
                    }
                }
                throw error;
            }
            if (!active || runtimeId !== active.runtimeId || previousType !== type) {
                if (active) this._removeFromProviderOrder(active.runtimeId, previousType);
                this._addToProviderOrder(runtimeId, type);
            }
        }

        // ============================================
        // Provider Order Integration
        // ============================================

        _addToProviderOrder(addonId, type) {
            try {
                const manager = readProviderManager(type);
                if (!manager) return;
                const order = manager.getProviderOrder();
                if (!order.includes(addonId)) {
                    order.unshift(addonId);
                    manager.setProviderOrder(order, { refreshLyrics: false });
                }
            } catch (e) {
                console.warn('[MarketplaceManager] Failed to update provider order:', e);
            }
        }

        _removeFromProviderOrder(addonId, type) {
            try {
                const manager = readProviderManager(type);
                if (!manager) return;
                manager.setProviderOrder(manager.getProviderOrder().filter(id => id !== addonId), { refreshLyrics: false });
            } catch (e) {
                console.warn('[MarketplaceManager] Failed to update provider order:', e);
            }
        }

        // ============================================
        // Query Methods
        // ============================================

        isInstalled(addonId) {
            return this._installedAddons.has(addonId);
        }

        getInstalledAddons() {
            return Array.from(this._installedAddons.keys(), id => this.getInstalledAddon(id));
        }

        getInstalledAddon(addonId) {
            const addon = this._installedAddons.get(addonId);
            if (!addon) return null;
            return {
                id: addon.id,
                ...addon.metadata,
                installedAt: addon.installedAt,
                updatedAt: addon.updatedAt,
                loadStatus: this._blocklist.isAddonBlocked(addon) ? 'blocked'
                    : this._loadErrors.has(addon.id) ? 'failed' : 'loaded',
                loadError: this._loadErrors.get(addon.id) || ''
            };
        }

        getInstalledVersion(addonId) {
            return this._installedAddons.get(addonId)?.metadata?.version || null;
        }

    }

    // ============================================
    // Global Registration
    // ============================================

    if (!readMarketplaceManager(host)) {
        publishMarketplaceManager(host, new MarketplaceManager());
    }

    marketplaceDebug('[MarketplaceManager] MarketplaceManager registered globally');
}
