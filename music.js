(function () {
    'use strict';

    // ═══════════════════════════════════════════════════════════════════
    // 0. 宿主存储、日夜间自动感知与音频资产 IndexedDB
    // ═══════════════════════════════════════════════════════════════════
    const ASSET_DB_NAME = 'uwu_ovo_music_assets_v1';
    function openAssetDb() {
        return new Promise((resolve, reject) => {
            if (!window.indexedDB) return reject(new Error('当前环境不支持 IndexedDB'));
            const req = indexedDB.open(ASSET_DB_NAME, 1);
            req.onupgradeneeded = () => {
                const idb = req.result;
                if (!idb.objectStoreNames.contains('musicAssets')) {
                    idb.createObjectStore('musicAssets', { keyPath: 'id' });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error || new Error('打开本地音频库失败'));
        });
    }

    const hostAssets = {
        async get(id) {
            try {
                const idb = await openAssetDb();
                return await new Promise((res, rej) => {
                    const tx = idb.transaction('musicAssets', 'readonly');
                    const r = tx.objectStore('musicAssets').get(id);
                    r.onsuccess = () => res(r.result || null);
                    r.onerror = () => rej(r.error);
                });
            } catch (_) { return null; }
        },
        async bulkPut(rows) {
            const idb = await openAssetDb();
            return await new Promise((res, rej) => {
                const tx = idb.transaction('musicAssets', 'readwrite');
                const st = tx.objectStore('musicAssets');
                rows.forEach(r => st.put(r));
                tx.oncomplete = () => res(true);
                tx.onerror = () => rej(tx.error);
            });
        }
    };

    async function hostSaveSettings() {
        try {
            if (typeof window.saveData === 'function') {
                await window.saveData();
                return true;
            }
        } catch (_) {}
        try {
            localStorage.setItem('uwu_ovo_music_backup', JSON.stringify({
                musicSettings: db.musicSettings,
                musicLibrary: db.musicLibrary,
                musicProfile: db.musicProfile
            }));
        } catch (_) {}
        return true;
    }

    function hostDownloadBlob(blob, filename) {
        if (window.OvoFileDownload && typeof window.OvoFileDownload.save === 'function') {
            return window.OvoFileDownload.save(blob, filename);
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return Promise.resolve(true);
    }

    function detectResolvedTheme() {
        const mode = (typeof db !== 'undefined' && db.musicSettings && db.musicSettings.themeMode) || 'auto';
        if (mode === 'light' || mode === 'dark') return mode;
        const html = document.documentElement;
        const body = document.body;
        if (
            html.getAttribute('data-ui') === 'dark' ||
            html.getAttribute('data-theme') === 'dark' ||
            html.classList.contains('dark') ||
            html.classList.contains('dark-mode') ||
            (body && (body.classList.contains('dark') || body.classList.contains('dark-mode') || body.getAttribute('data-theme') === 'dark'))
        ) {
            return 'dark';
        }
        if (
            html.getAttribute('data-ui') === 'light' ||
            html.getAttribute('data-theme') === 'light' ||
            (body && body.classList.contains('light-mode'))
        ) {
            return 'light';
        }
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
        return 'light';
    }

    // 封面主色提取
    const coverColorCache = new Map();
    function extractCoverBgColor(src) {
        if (!src || src.startsWith('data:image/svg')) return Promise.resolve('#252922');
        if (coverColorCache.has(src)) return Promise.resolve(coverColorCache.get(src));
        return new Promise(resolve => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.referrerPolicy = 'no-referrer';
            const timer = setTimeout(() => resolve('#252922'), 1800);
            img.onload = () => {
                clearTimeout(timer);
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = 16;
                    canvas.height = 16;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, 16, 16);
                    const data = ctx.getImageData(0, 0, 16, 16).data;
                    let r = 0, g = 0, b = 0, count = 0;
                    for (let i = 0; i < data.length; i += 4) {
                        if (data[i + 3] < 128) continue;
                        r += data[i];
                        g += data[i + 1];
                        b += data[i + 2];
                        count++;
                    }
                    if (!count) throw new Error();
                    const dr = Math.max(18, Math.min(64, Math.round((r / count) * 0.34)));
                    const dg = Math.max(20, Math.min(68, Math.round((g / count) * 0.34)));
                    const dbVal = Math.max(18, Math.min(64, Math.round((b / count) * 0.34)));
                    const hex = `rgb(${dr}, ${dg}, ${dbVal})`;
                    coverColorCache.set(src, hex);
                    resolve(hex);
                } catch (_) {
                    let h = 0;
                    for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) % 360;
                    const fallback = `hsl(${h}, 22%, 17%)`;
                    coverColorCache.set(src, fallback);
                    resolve(fallback);
                }
            };
            img.onerror = () => {
                clearTimeout(timer);
                resolve('#252922');
            };
            img.src = src;
        });
    }

    // ═══════════════════════════════════════════════════════════════════
    // 1. OVOMusicCore
    // ═══════════════════════════════════════════════════════════════════
    const platforms = ['netease', 'tencent', 'kuwo', 'kugou', 'qishui', 'joox', 'bilibili', 'local'];
    const text = (v, n = 500) => (typeof v === 'string' || typeof v === 'number') ? String(v).slice(0, n) : '';

    function mediaUrl(value, kind = 'image') {
        let s = text(value, typeof value === 'string' && value.startsWith('data:image/') ? 2100000 : 12000).trim();
        if (/^http:\/\//i.test(s)) s = s.replace(/^http:\/\//i, 'https://');
        if (/^https:\/\//i.test(s)) {
            try {
                const u = new URL(s);
                if (u.username || u.password) return '';
                if (kind === 'image' && /music\.126\.net$/i.test(u.hostname) && !u.searchParams.has('param')) {
                    u.searchParams.set('param', '300y300');
                }
                return u.href;
            } catch (_) { return ''; }
        }
        if (kind === 'image' && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(s)) return s;
        if (kind === 'image' && /^data:image\/svg\+xml/i.test(s)) return s;
        return '';
    }

    function track(value) {
        if (!value || typeof value !== 'object' || !platforms.includes(value.platform)) return null;
        const id = text(value.id, 200).trim();
        if (!id || /[\x00-\x1f]/.test(id)) return null;
        return {
            key: `${value.platform}:${id}`,
            id,
            platform: value.platform,
            name: text(value.name, 250) || '未命名歌曲',
            artist: text(value.artist, 400) || '未知歌手',
            album: text(value.album, 250),
            cover: mediaUrl(value.cover),
            duration: Math.max(0, Math.min(86400, Number(value.duration) || 0)),
            provider: text(value.provider, 100),
            picId: text(value.picId, 200),
            lyricId: text(value.lyricId, 200),
            ...(value._directUrl ? { _directUrl: mediaUrl(value._directUrl, 'audio') } : {}),
            ...(value.platform === 'local' ? { assetId: text(value.assetId, 200) || id } : {}),
            ...(typeof value.lyric === 'string' ? { lyric: value.lyric.slice(0, 150000) } : {})
        };
    }

    function library(raw) {
        raw = (raw && typeof raw === 'object') ? raw : {};
        const byKey = new Map();
        (Array.isArray(raw.tracks) ? raw.tracks : []).slice(0, 30000).forEach(v => {
            const t = track(v);
            if (t) byKey.set(t.key, t);
        });
        const keys = list => [...new Set((Array.isArray(list) ? list : []).filter(k => byKey.has(k)))];
        const ids = new Set();
        const playlists = (Array.isArray(raw.playlists) ? raw.playlists : []).slice(0, 1000).map(p => {
            if (!p || !text(p.id, 100) || ids.has(String(p.id))) return null;
            ids.add(String(p.id));
            return {
                id: text(p.id, 100),
                sourceId: text(p.sourceId, 100),
                isAlbum: !!p.isAlbum,
                name: text(p.name, 100) || '我的歌单',
                description: text(p.description, 1000),
                cover: mediaUrl(p.cover),
                keys: keys(p.keys),
                updatedAt: Number(p.updatedAt) || Date.now()
            };
        }).filter(Boolean);
        return {
            version: 1,
            tracks: [...byKey.values()],
            playlists,
            liked: keys(raw.liked),
            recent: keys(raw.recent).slice(0, 200),
            queue: (Array.isArray(raw.queue) ? raw.queue : []).filter(k => byKey.has(k)).slice(0, 5000),
            current: byKey.has(raw.current) ? raw.current : '',
            position: Number.isFinite(Number(raw.position)) ? Math.max(0, Math.min(86400, Number(raw.position))) : 0,
            mode: ['order', 'loop', 'one', 'shuffle'].includes(raw.mode) ? raw.mode : 'order',
            volume: Number.isFinite(raw.volume) ? Math.max(0, Math.min(1, raw.volume)) : 0.85
        };
    }

    function lrc(source) {
        const lines = [];
        let offset = 0;
        for (const row of text(source, 150000).split(/\r?\n/)) {
            const off = row.match(/\[offset:([+-]?\d+)\]/i);
            if (off) offset = Number(off[1]) / 1000;
            const matches = [...row.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
            const content = row.replace(/\[[^\]]*\]/g, '').trim();
            for (const m of matches) {
                if (Number(m[2]) < 60 && content) {
                    lines.push({
                        time: Number(m[1]) * 60 + Number(m[2]) + Number(`0.${m[3] || 0}`),
                        text: content
                    });
                }
            }
        }
        return lines.map(v => ({ ...v, time: Math.max(0, v.time + offset) })).sort((a, b) => a.time - b.time);
    }

    function parseLink(input, platform = 'netease', kind = 'playlist') {
        const s = text(input, 3000).trim();
        if (/^[\w-]{1,200}$/.test(s)) return { platform, id: s, kind };
        try {
            const u = new URL(s.match(/https?:\/\/[^\s]+/)?.[0] || s);
            const host = u.hostname.toLowerCase();
            if (host === 'music.163.com' || host.endsWith('.music.163.com')) platform = 'netease';
            else if (host === 'y.qq.com' || host.endsWith('.y.qq.com')) platform = 'tencent';
            else throw new Error();
            const q = new URLSearchParams((u.hash.includes('?') ? u.hash.split('?')[1] : u.search).replace(/^\?/, ''));
            const id = q.get('id') || q.get('disstid') || q.get('songmid') || u.pathname.match(/\/(?:playlist|songDetail|song|album)\/([\w-]+)/)?.[1];
            if (!id || !/^[\w-]{1,200}$/.test(id)) throw new Error();
            return { platform, id, kind: /(?:song|songDetail)/i.test(u.pathname + u.hash) ? 'song' : kind };
        } catch (_) {
            throw new Error('请填写歌曲或歌单 ID，或网易云 / QQ 音乐完整链接');
        }
    }

    function planImport(current, incoming) {
        const clean = library(incoming);
        const merged = library(current);
        const map = new Map(merged.tracks.map(t => [t.key, t]));
        let added = 0;
        clean.tracks.forEach(t => {
            if (!map.has(t.key)) added++;
            map.set(t.key, { ...map.get(t.key), ...t });
        });
        merged.tracks = [...map.values()];
        merged.liked = [...new Set([...merged.liked, ...clean.liked])];
        clean.playlists.forEach(p => {
            const old = merged.playlists.find(x => x.id === p.id);
            if (old) old.keys = [...new Set([...old.keys, ...p.keys])];
            else merged.playlists.push(p);
        });
        return { library: library(merged), added, duplicates: clean.tracks.length - added, playlists: clean.playlists.length };
    }

    const escape = value => text(value, 150000).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const OVOMusicCore = { text, mediaUrl, track, library, lrc, parseLink, planImport, escape, platforms };
    window.OVOMusicCore = OVOMusicCore;

    // ═══════════════════════════════════════════════════════════════════
    // 2. MusicProviders — 全链路并发竞速解析
    // ═══════════════════════════════════════════════════════════════════
    const presets = [
        { id: 'gd', name: 'GD Studio (海外/梯子高速)', protocol: 'gd', url: 'https://music-api.gdstudio.xyz/api.php', sources: ['netease', 'tencent', 'kuwo', 'kugou', 'joox', 'bilibili'] },
        { id: 'openmusic', name: 'OpenMusic (多曲库)', protocol: 'openmusic', url: 'https://meting.imlam.com/api', sources: ['netease', 'tencent', 'kugou', 'qishui'] },
        { id: 'qijie-old', name: '祈杰 Meting (全网推荐)', protocol: 'meting', url: 'https://api.qijieya.cn/meting/', sources: ['netease', 'tencent'] },
        { id: 'qijie', name: 'Qijieya Enhanced', protocol: 'meting', url: 'https://musicapi.qijieya.cn/meting/', sources: ['netease'] },
        { id: 'ourcraft', name: 'Ourcraft', protocol: 'ourcraft', url: 'https://scriptnetease.vercel.app/api', sources: ['netease', 'kugou', 'kuwo'] },
        { id: 'jerry', name: 'JerryMusicAPI', protocol: 'netease', url: 'https://music-api.jerrynis.com/api/', sources: ['netease'] }
    ];
    const cache = new Map();

    function allProviders() {
        return [...presets, ...(db.musicSettings?.custom || []).filter(p => p && /^custom-/.test(p.id) && ['meting', 'netease', 'gd', 'openmusic'].includes(p.protocol))];
    }
    const getProvider = id => allProviders().find(p => p.id === id) || presets[0];

    function endpoint(p, type, id, source, page = 1) {
        const base = OVOMusicCore.mediaUrl(p.url, 'audio');
        if (!base) throw new Error('音乐接口地址无效');
        const quality = db.musicSettings?.quality || 320;
        let u = new URL(base), args;
        if (p.protocol === 'netease') {
            const paths = { search: 'search', song: 'song/detail', playlist: 'playlist/detail', url: 'song/url', lrc: 'song/lyric' };
            u = new URL(paths[type], base.replace(/\/?$/, '/'));
            args = type === 'search' ? { keywords: id, limit: 30, offset: (page - 1) * 30 } : { [type === 'song' ? 'ids' : 'id']: id };
        } else if (p.protocol === 'gd') {
            args = { types: type === 'lrc' ? 'lyric' : type, source, ...(type === 'search' ? { name: id, count: 30, pages: page } : { id }), br: quality, size: 500 };
        } else {
            args = {
                server: source,
                type,
                id,
                limit: 30,
                page,
                br: quality,
                ...(p.protocol === 'openmusic' ? { quality: quality >= 740 ? 'lossless' : quality <= 128 ? 'standard' : 'exhigh' } : {}),
                ...(p.protocol === 'ourcraft' ? { json: 1 } : {})
            };
        }
        Object.entries(args).forEach(([k, v]) => u.searchParams.set(k, v));
        return u.href;
    }

    async function request(url, signal, json = true, timeoutMs = 7000) {
        const controller = new AbortController();
        const abort = () => controller.abort(signal?.reason);
        if (signal?.aborted) abort();
        else signal?.addEventListener('abort', abort, { once: true });
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const textBody = await response.text();
            if (textBody.length > 8000000) throw new Error('内容过大');
            if (/^\s*</.test(textBody)) throw new Error('返回非JSON');
            if (!json) return textBody;
            try { return JSON.parse(textBody); } catch (_) { throw new Error('解析失败'); }
        } catch (e) {
            if (signal?.aborted) throw new DOMException('已取消', 'AbortError');
            throw e;
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener('abort', abort);
        }
    }

    function normalize(raw, p, source) {
        const ref = (() => { try { return new URL(raw.url || '', p.url).searchParams.get('id'); } catch (_) { return ''; } })();
        const id = raw.id ?? raw.rid ?? raw.songmid ?? ref;
        const artists = raw.artist ?? raw.artists ?? raw.ar ?? raw.author ?? raw.singer;
        const artist = Array.isArray(artists) ? artists.map(a => typeof a === 'object' ? a.name : a).filter(Boolean).join(' / ') : artists;
        const album = raw.album ?? raw.al;
        let cover = raw.pic || raw.picture || raw.cover || album?.picUrl || raw.picUrl || '';
        if (/gdstudio\.xyz\/api\.php\?.*types=pic/i.test(cover)) {
            cover = '';
        }
        return OVOMusicCore.track({
            id,
            platform: source,
            name: raw.name || raw.title || raw.songname,
            artist,
            album: typeof album === 'object' ? album?.name : album,
            cover,
            duration: raw.dt ? raw.dt / 1000 : raw.duration ? (p.protocol === 'netease' ? raw.duration / 1000 : raw.duration) : 0,
            picId: raw.pic_id || id,
            lyricId: raw.lyric_id || id,
            provider: p.id
        });
    }

    function listFromData(data) {
        if (Array.isArray(data)) return data;
        return data?.result?.songs || data?.songs || data?.playlist?.tracks || data?.data?.songs || data?.data?.list || data?.data?.tracks || (Array.isArray(data?.data) ? data.data : []);
    }

    function candidates(source, operation, preferred) {
        const selected = getProvider(preferred || db.musicSettings?.provider);
        let choices = [selected, ...allProviders().filter(p => p.id !== selected.id)];
        choices = choices.filter(p => (p.sources || []).includes(source) && !(operation === 'search' && p.search === false) && !(p.protocol === 'gd' && ['playlist', 'song'].includes(operation)));
        if (!choices.length) {
            choices = allProviders().filter(p => !(operation === 'search' && p.search === false) && !(p.protocol === 'gd' && ['playlist', 'song'].includes(operation)));
        }
        return operation === 'lrc' ? choices : choices.slice(0, 5);
    }

    async function fallbackItunesSearch(keyword) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        try {
            const r = await fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(keyword) + '&media=music&limit=25&country=CN', { signal: ctrl.signal });
            const d = await r.json();
            return (d?.results || []).filter(it => it && it.previewUrl).map(it => OVOMusicCore.track({
                id: 'it_' + it.trackId,
                platform: 'netease',
                name: it.trackName,
                artist: it.artistName,
                album: it.collectionName,
                cover: (it.artworkUrl100 || '').replace('100x100', '400x400'),
                duration: (it.trackTimeMillis || 30000) / 1000,
                provider: 'itunes',
                _directUrl: it.previewUrl
            })).filter(Boolean);
        } finally {
            clearTimeout(t);
        }
    }

    async function trySingleProvider(p, type, id, source, options = {}) {
        const effectiveSource = (p.sources || []).includes(source) ? source : (p.sources?.[0] || 'netease');
        const url = endpoint(p, type, id, effectiveSource, options.page || 1);
        const cached = cache.get(url);
        if (cached && cached.until > Date.now() && type !== 'url') return cached.value;

        if (type === 'url' && p.protocol === 'meting') return { url, provider: p.id, quality: '', direct: true };
        const timeoutMs = type === 'lrc' ? 5000 : 7000;   // 开梯子时延迟高，原来 2.5 秒太容易超时、反复重试
        const data = await request(url, options.signal, type !== 'lrc' || ['netease', 'gd'].includes(p.protocol), timeoutMs);
        let value;
        if (type === 'url') {
            const v = (Array.isArray(data?.data) ? data.data[0] : data?.data) || (Array.isArray(data) ? data[0] : data);
            const audio = OVOMusicCore.mediaUrl(v?.url || v?.vipmusic?.url, 'audio');
            if (!audio) throw new Error('未获取到播放地址');
            value = { url: audio, provider: p.id, quality: String(v.quality || v.br || v.bitrate || ''), trial: !!v.freeTrialInfo };
        } else if (type === 'lrc') {
            const rawLrc = typeof data === 'string' ? data : data?.lrc?.lyric || data?.lyric || data?.data?.lyric || '';
            if (!String(rawLrc || '').trim()) throw new Error('暂无歌词');
            value = {
                lyric: rawLrc,
                translation: data?.tlyric?.lyric || data?.tlyric || ''
            };
        } else {
            const items = listFromData(data).map(r => normalize(r, p, effectiveSource)).filter(Boolean);
            if (!items.length) throw new Error('列表为空');
            value = {
                tracks: items,
                provider: p.id,
                total: data?.result?.songCount || data?.playlist?.trackCount || items.length,
                name: OVOMusicCore.text(data?.playlist?.name || data?.data?.name || '', 100),
                cover: OVOMusicCore.mediaUrl(data?.playlist?.coverImgUrl || data?.data?.cover || items[0]?.cover || '')
            };
        }
        if (type !== 'url') {
            if (cache.size > 150) cache.delete(cache.keys().next().value);
            cache.set(url, { value, until: Date.now() + 300000 });
        }
        return value;
    }

    // 歌单结果持久缓存：打开就能先看到上次的内容，后台再更新（开梯子时网络慢，不用每次干等）
    const PL_CACHE_KEY = 'ovo_pl_cache_v1';
    function plCacheRead(k) { try { const m = JSON.parse(localStorage.getItem(PL_CACHE_KEY) || '{}'); return m[k] || null; } catch (_) { return null; } }
    function plCacheWrite(k, v) {
        try {
            const m = JSON.parse(localStorage.getItem(PL_CACHE_KEY) || '{}');
            m[k] = { t: Date.now(), v: { tracks: (v.tracks || []).slice(0, 60), provider: v.provider, total: v.total, name: v.name, cover: v.cover } };
            const keys = Object.keys(m);
            if (keys.length > 14) keys.sort((a, b) => m[a].t - m[b].t).slice(0, keys.length - 14).forEach(x => delete m[x]);
            localStorage.setItem(PL_CACHE_KEY, JSON.stringify(m));
        } catch (_) {}
    }
    async function runProvider(type, id, source, options = {}) {
        if (type === 'playlist' && !options.only && !options.fresh) {
            const k = source + ':' + id, hit = plCacheRead(k);
            if (hit && hit.v && hit.v.tracks && hit.v.tracks.length) {
                if (Date.now() - hit.t > 20 * 60 * 1000) {
                    runProviderNet(type, id, source, options).then(v => { if (v && v.tracks && v.tracks.length) plCacheWrite(k, v); }).catch(() => {});
                }
                return hit.v;
            }
            const v = await runProviderNet(type, id, source, options);
            if (v && v.tracks && v.tracks.length) plCacheWrite(k, v);
            return v;
        }
        return runProviderNet(type, id, source, options);
    }
    async function runProviderNet(type, id, source, options = {}) {
        let choices = options.only ? [getProvider(options.provider)] : candidates(source, type, options.provider);
        const failures = [];
        let triedInBatch = [];

        if (!options.only && choices.length > 1) {
            const fastBatch = type === 'lrc' ? choices : choices.slice(0, 4);
            triedInBatch = fastBatch;
            try {
                const tasks = fastBatch.map(p => trySingleProvider(p, type, id, source, options));
                return await Promise.any(tasks);
            } catch (_) {}
            // 刚才并发试过且都失败的接口不再重复试（以前会再逐个等一遍超时）
            const rest = choices.filter(p => triedInBatch.indexOf(p) < 0);
            if (rest.length) choices = rest; else choices = [];
        }

        for (const p of choices) {
            if (options.signal?.aborted) throw new DOMException('已取消', 'AbortError');
            try {
                return await trySingleProvider(p, type, id, source, options);
            } catch (e) {
                if (e.name === 'AbortError') throw e;
                failures.push(`${p.name}：${e.message}`);
            }
        }
        if (type === 'search') {
            try {
                const itList = await fallbackItunesSearch(id);
                if (itList.length) return { tracks: itList, provider: 'itunes', total: itList.length };
            } catch (_) {}
        }
        throw new Error(failures.join('；').slice(0, 200) || '暂未搜到结果');
    }

    const MusicProviders = { presets, all: allProviders, get: getProvider, endpoint, normalize, run: runProvider, candidates, request };
    window.MusicProviders = MusicProviders;

    // ═══════════════════════════════════════════════════════════════════
    // 3. MusicLibrary — 曲库、「我喜欢的音乐」歌单同步与自定义模糊背景
    // ═══════════════════════════════════════════════════════════════════
    const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const LIKED_PL_ID = 'ovo_liked_music_playlist';
    let saving = Promise.resolve();

    function ensureLikedPlaylistSync() {
        const d = db.musicLibrary;
        if (!d) return;
        let likedPl = d.playlists.find(p => p.id === LIKED_PL_ID || p.name === '我喜欢的音乐');
        if (!likedPl) {
            likedPl = {
                id: LIKED_PL_ID,
                sourceId: LIKED_PL_ID,
                isAlbum: false,
                name: '我喜欢的音乐',
                description: '点亮爱心收藏的歌曲',
                cover: '',
                keys: [...d.liked],
                updatedAt: Date.now()
            };
            d.playlists.unshift(likedPl);
        } else {
            likedPl.id = LIKED_PL_ID;
            likedPl.keys = [...d.liked];
        }
        const firstLiked = d.tracks.find(t => t.key === d.liked[0]);
        if (firstLiked?.cover && !likedPl.cover) {
            likedPl.cover = firstLiked.cover;
        }
    }

    function initLibrary() {
        if (typeof window.db === 'undefined') window.db = {};
        try {
            if (!db.musicLibrary) {
                const bak = JSON.parse(localStorage.getItem('uwu_ovo_music_backup') || 'null');
                if (bak) {
                    db.musicSettings = bak.musicSettings;
                    db.musicLibrary = bak.musicLibrary;
                    db.musicProfile = bak.musicProfile;
                }
            }
        } catch (_) {}
        db.musicSettings = { themeMode: 'auto', provider: 'gd', source: 'netease', fallback: true, quality: 320, pauseOnVoice: true, custom: [], ...db.musicSettings };
        db.musicLibrary = OVOMusicCore.library(db.musicLibrary);
        ensureLikedPlaylistSync();
        db.musicSecrets ||= {};

        const firstChar = Array.isArray(db.characters) && db.characters[0];
        db.musicProfile = {
            userNickname: (firstChar && (firstChar.userNickname || firstChar.myName)) || '添柴兔兔',
            userAvatar: (firstChar && firstChar.myAvatar) || 'https://i.postimg.cc/Y96LPskq/o-o-2.jpg',
            signature: '生きた証は眠る',
            bgImage: 'https://i.postimg.cc/Y96LPskq/o-o-2.jpg',
            bgBlur: 0,
            playerBgMode: 'cover',
            playerCustomBg: '',
            playerBgBlur: 0,
            playCount: 19514,
            level: 9,
            following: 19,
            followers: 25,
            togetherHistory: [],
            togetherChats: {},
            ...db.musicProfile
        };
        if (!Array.isArray(db.musicProfile.togetherHistory)) db.musicProfile.togetherHistory = [];
        if (!db.musicProfile.togetherChats || typeof db.musicProfile.togetherChats !== 'object') db.musicProfile.togetherChats = {};
    }

    function saveLibrary() {
        const operation = saving.catch(() => {}).then(() => hostSaveSettings());
        saving = operation;
        return operation;
    }

    const libData = () => db.musicLibrary;
    const findTrack = key => libData().tracks.find(t => t.key === key);

    function rememberTracks(items) {
        const map = new Map(libData().tracks.map(t => [t.key, t]));
        items.forEach(v => {
            const t = OVOMusicCore.track(v);
            if (t) {
                const merged = { ...map.get(t.key), ...t, cover: t.cover || map.get(t.key)?.cover || '' };
                if (v._directUrl) merged._directUrl = v._directUrl;
                map.set(t.key, merged);
            }
        });
        libData().tracks = [...map.values()];
        return items.map(t => findTrack(t.key)).filter(Boolean);
    }

    async function toggleLikeTrack(key) {
        if (!findTrack(key)) return false;
        const already = libData().liked.includes(key);
        libData().liked = already
            ? libData().liked.filter(k => k !== key)
            : [key, ...libData().liked];
        ensureLikedPlaylistSync();
        await saveLibrary();
        return !already;
    }

    async function createPlaylist(name, keys = [], description = '', cover = '', extra = {}) {
        const p = {
            id: uid(),
            sourceId: extra.sourceId || '',
            isAlbum: !!extra.isAlbum,
            name: OVOMusicCore.text(name, 100).trim() || '我的歌单',
            keys: [...new Set(keys)].filter(findTrack),
            description: OVOMusicCore.text(description, 1000),
            cover: OVOMusicCore.mediaUrl(cover),
            updatedAt: Date.now()
        };
        libData().playlists.unshift(p);
        await saveLibrary();
        return p;
    }

    async function addToPlaylist(id, keys) {
        const p = libData().playlists.find(p => p.id === id);
        if (!p) throw new Error('歌单不存在');
        p.keys = [...new Set([...p.keys, ...keys.filter(findTrack)])];
        if (p.id === LIKED_PL_ID) {
            libData().liked = [...p.keys];
        }
        p.updatedAt = Date.now();
        await saveLibrary();
    }

    const readFileAsDataUrl = file => new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(new Error('无法读取文件'));
        r.readAsDataURL(file);
    });
    const basename = name => name.replace(/\.[^.]+$/, '').toLowerCase();

    // 读文本：优先 UTF-8，不行再按 GBK（国内 .lrc 经常是 GBK 编码）
    async function readTextSmart(file) {
        const buf = await file.arrayBuffer();
        try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (_) {}
        try { return new TextDecoder('gb18030').decode(buf); } catch (_) {}
        return new TextDecoder('utf-8').decode(buf);
    }

    // 读 mp3 的 ID3v2 标签：歌名 / 歌手 / 专辑 / 内嵌封面
    async function readId3(file) {
        try {
            if (!/\.mp3$/i.test(file.name)) return null;
            const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
            if (String.fromCharCode(head[0], head[1], head[2]) !== 'ID3') return null;
            const ver = head[3];
            if (ver !== 3 && ver !== 4) return null;
            const size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9];
            if (size <= 0 || size > 12 * 1024 * 1024) return null;
            const buf = new Uint8Array(await file.slice(10, 10 + size).arrayBuffer());
            const dec = (bytes, enc) => {
                try {
                    if (enc === 1) {
                        const be = bytes[0] === 0xFE && bytes[1] === 0xFF;
                        const hasBom = bytes[0] === 0xFF || bytes[0] === 0xFE;
                        return new TextDecoder(be ? 'utf-16be' : 'utf-16le').decode(hasBom ? bytes.subarray(2) : bytes);
                    }
                    if (enc === 2) return new TextDecoder('utf-16be').decode(bytes);
                    if (enc === 3) return new TextDecoder('utf-8').decode(bytes);
                    let hi = false;
                    for (let i = 0; i < bytes.length; i++) if (bytes[i] > 127) { hi = true; break; }
                    return new TextDecoder(hi ? 'gb18030' : 'latin1').decode(bytes);
                } catch (_) { return ''; }
            };
            const out = {};
            let pos = 0;
            while (pos + 10 <= buf.length) {
                const id = String.fromCharCode(buf[pos], buf[pos + 1], buf[pos + 2], buf[pos + 3]);
                if (!/^[A-Z0-9]{4}$/.test(id)) break;
                const fsz = ver === 4
                    ? ((buf[pos + 4] << 21) | (buf[pos + 5] << 14) | (buf[pos + 6] << 7) | buf[pos + 7])
                    : (buf[pos + 4] * 16777216 + (buf[pos + 5] << 16) + (buf[pos + 6] << 8) + buf[pos + 7]);
                pos += 10;
                if (fsz <= 0 || pos + fsz > buf.length) break;
                const fr = buf.subarray(pos, pos + fsz);
                pos += fsz;
                if (id === 'TIT2' || id === 'TPE1' || id === 'TALB') {
                    const v = dec(fr.subarray(1), fr[0]).replace(/\0/g, '').trim();
                    if (v) out[id === 'TIT2' ? 'title' : id === 'TPE1' ? 'artist' : 'album'] = v;
                } else if (id === 'APIC' && !out.cover) {
                    let p = 1;
                    while (p < fr.length && fr[p] !== 0) p++;
                    const mime = String.fromCharCode.apply(null, fr.subarray(1, p)) || 'image/jpeg';
                    p += 2;
                    if (fr[0] === 1 || fr[0] === 2) {
                        while (p + 1 < fr.length && !(fr[p] === 0 && fr[p + 1] === 0)) p += 2;
                        p += 2;
                    } else {
                        while (p < fr.length && fr[p] !== 0) p++;
                        p += 1;
                    }
                    const img = fr.subarray(p);
                    if (img.length > 200 && img.length < 1.5 * 1024 * 1024) {
                        out.cover = await readFileAsDataUrl(new Blob([img], { type: /^image\//.test(mime) ? mime : 'image/jpeg' }));
                    }
                }
            }
            return out;
        } catch (_) { return null; }
    }

    // 读时长（秒），读不到返回 0
    function probeDuration(file) {
        return new Promise(resolve => {
            try {
                const a = new Audio();
                const u = URL.createObjectURL(file);
                let tm = 0;
                const done = v => { clearTimeout(tm); try { URL.revokeObjectURL(u); } catch (_) {} resolve(v); };
                tm = setTimeout(() => done(0), 4000);
                a.preload = 'metadata';
                a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? a.duration : 0);
                a.onerror = () => done(0);
                a.src = u;
            } catch (_) { resolve(0); }
        });
    }

    async function importFiles(files) {
        const selected = [...files];
        const lyrics = new Map(), covers = new Map(), skipped = [];
        let count = 0;
        for (const file of selected) {
            try {
                if (/\.lrc$/i.test(file.name)) {
                    if (file.size > 300000) { skipped.push(`${file.name}（歌词超过 300KB）`); continue; }
                    lyrics.set(basename(file.name), await readTextSmart(file));
                }
                if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
                    if (file.size > 2000000) { skipped.push(`${file.name}（封面超过 2MB）`); continue; }
                    covers.set(basename(file.name), await readFileAsDataUrl(file));
                }
            } catch (_) { skipped.push(file.name); }
        }
        const audioFiles = selected.filter(f => /^audio\//i.test(f.type) || /\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i.test(f.name));
        // 歌词/封面按文件名配对；文件名对不上但只选了一首歌和一个文件时，也自动配上
        const pick = (map, stem) => {
            if (map.has(stem)) return map.get(stem);
            for (const [k, v] of map) if (k && stem && (k.includes(stem) || stem.includes(k))) return v;
            return audioFiles.length === 1 && map.size === 1 ? [...map.values()][0] : undefined;
        };
        const assets = [], items = [];
        for (const file of audioFiles) {
            if (file.size > 60 * 1024 * 1024) { skipped.push(`${file.name}（超过 60MB）`); continue; }
            try {
                const id = uid(), stem = basename(file.name), parts = file.name.replace(/\.[^.]+$/, '').split(' - ');
                const tag = await readId3(file);
                const duration = await probeDuration(file);
                let encoded = await readFileAsDataUrl(file);
                if (encoded.startsWith('data:application/octet-stream') || encoded.startsWith('data:;')) {
                    const ext = file.name.split('.').pop().toLowerCase();
                    const mime = ({ mp3: 'mpeg', m4a: 'mp4', wav: 'wav', flac: 'flac', ogg: 'ogg', opus: 'ogg', aac: 'aac' })[ext] || 'mpeg';
                    encoded = encoded.replace(/^data:[^;]*;/, `data:audio/${mime};`);
                }
                assets.push({ id, data: encoded, name: file.name });
                const fromName = parts.length > 1;
                items.push(OVOMusicCore.track({
                    id,
                    assetId: id,
                    platform: 'local',
                    name: fromName ? parts.slice(1).join(' - ') : (tag?.title || parts[0]),
                    artist: fromName ? parts[0] : (tag?.artist || '本地音乐'),
                    album: tag?.album || '',
                    duration,
                    cover: pick(covers, stem) || tag?.cover || '',
                    lyric: pick(lyrics, stem) || ''
                }));
                count++;
            } catch (err) {
                skipped.push(`${file.name}（读取失败）`);
            }
        }
        importFiles.lastSkipped = skipped;
        if (!items.length) throw new Error(skipped.length ? `没有可导入的歌曲：${skipped.slice(0, 2).join('、')}` : '请选择音频文件');
        const next = OVOMusicCore.planImport(libData(), { tracks: items }).library;
        if (assets.length) await hostAssets.bulkPut(assets);
        db.musicLibrary = next;
        ensureLikedPlaylistSync();
        await saveLibrary();
        return count;
    }

    async function exportData(options = {}) {
        const current = OVOMusicCore.library(libData());
        current.queue = [];
        current.current = '';
        current.position = 0;
        const result = { format: 'ovo-music', version: 1, exportedAt: new Date().toISOString(), library: current, assets: [] };
        if (options.audio) {
            for (const t of current.tracks.filter(t => t.platform === 'local')) {
                const asset = await hostAssets.get(t.assetId);
                if (asset) result.assets.push(asset);
            }
        }
        return result;
    }

    const MusicLibrary = { init: initLibrary, data: libData, find: findTrack, remember: rememberTracks, save: saveLibrary, like: toggleLikeTrack, create: createPlaylist, add: addToPlaylist, importFiles, exportData, uid };
    window.MusicLibrary = MusicLibrary;

    // ═══════════════════════════════════════════════════════════════════
    // 4. MusicPlayer（单曲循环 + 彻底停止销毁流 + 全并发秒出歌词）
    // ═══════════════════════════════════════════════════════════════════
    const playerState = { status: 'idle', error: '', route: '', quality: '', trial: false, lyric: [], translation: [], lyricText: '', lyricOffset: 0, queueIndex: 0, timer: 0, endAfterSong: false };
    let audio, controller, generation = 0, objectUrl = '', loadedKey = '', playHistory = [], lyricController, checkpoint = 0;

    function currentTrack() {
        return libData()?.current ? findTrack(libData().current) : null;
    }
    function notifyChanged(structural = false) {
        window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural } }));
    }

    function syncActiveSongHighlight(activeKey) {
        const key = activeKey !== undefined ? activeKey : (currentTrack()?.key || '');
        document.querySelectorAll('#music-standalone-screen .music-song[data-play-key], #music-standalone-screen .sp-detail-row[data-play-key]').forEach(row => {
            row.toggleAttribute('data-playing', row.dataset.playKey === key);
        });
    }

    function ownMedia() {
        const t = currentTrack();
        if (!navigator.mediaSession || !t) return;
        try {
            if (typeof MediaMetadata !== 'undefined') {
                navigator.mediaSession.metadata = new MediaMetadata({
                    title: t.name,
                    artist: t.artist,
                    album: t.album,
                    artwork: t.cover ? [{ src: t.cover }] : []
                });
            }
            const handlers = {
                play: () => void resume(),
                pause: () => pause(true),
                stop: () => stopAndDismiss(),
                previoustrack: previous,
                nexttrack: () => next(true),
                seekto: d => seek(d.seekTime)
            };
            Object.entries(handlers).forEach(([k, fn]) => {
                try { navigator.mediaSession.setActionHandler(k, fn); } catch (_) {}
            });
            navigator.mediaSession.playbackState = audio?.paused ? 'paused' : 'playing';
        } catch (_) {}
    }

    function initPlayer() {
        if (audio) return;
        audio = new Audio();
        audio.preload = 'auto';
        audio.setAttribute('playsinline', '');
        audio.volume = libData().volume;
        playerState.queueIndex = Math.max(0, libData().queue.indexOf(libData().current));
        audio.addEventListener('playing', () => {
            playerState.status = 'playing';
            playerState.error = '';
            ownMedia();
            notifyChanged(false);
        });
        audio.addEventListener('waiting', () => {
            if (!audio.paused) {
                playerState.status = 'buffering';
                notifyChanged(false);
            }
        });
        audio.addEventListener('error', () => {
            if (['playing', 'buffering'].includes(playerState.status)) {
                playerState.status = 'error';
                playerState.error = '音频连接中断，正在尝试重连';
                notifyChanged(false);
            }
        });
        audio.addEventListener('pause', () => {
            if (playerState.status === 'playing' || playerState.status === 'buffering') playerState.status = 'paused';
            ownMedia();
            notifyChanged(false);
        });
        audio.addEventListener('timeupdate', () => {
            if (!audio.paused && !audio.ended && audio.readyState >= 3 && ['paused', 'error'].includes(playerState.status) && currentTrack()) {
                playerState.status = 'playing';
                playerState.error = '';
                ownMedia();
                notifyChanged(false);
            }
            libData().position = audio.currentTime || 0;
            if (Date.now() - checkpoint > 10000) {
                checkpoint = Date.now();
                saveLibrary();
            }
            window.dispatchEvent(new CustomEvent('ovo-music-progress'));
        });
        audio.addEventListener('ended', () => {
            if (playerState.endAfterSong) {
                playerState.endAfterSong = false;
                pause(true);
                return;
            }
            if (libData().mode === 'one') {
                if (audio.src) {
                    audio.currentTime = 0;
                    audio.play().catch(() => {
                        const cur = currentTrack();
                        if (cur) void play(cur.key, { index: playerState.queueIndex });
                    });
                } else {
                    const cur = currentTrack();
                    if (cur) void play(cur.key, { index: playerState.queueIndex });
                }
                return;
            }
            next(false);
        });
    }

    function loadAudio(url, position, token, signal) {
        return new Promise((resolve, reject) => {
            const cleanup = () => {
                clearTimeout(timer);
                audio.removeEventListener('loadedmetadata', metadata);
                audio.removeEventListener('playing', playing);
                audio.removeEventListener('error', failed);
                signal.removeEventListener('abort', aborted);
            };
            const playing = () => { cleanup(); resolve(); };
            const failed = () => { cleanup(); reject(new Error('音频流不可用')); };
            const aborted = () => { cleanup(); reject(new DOMException('已取消', 'AbortError')); };
            const metadata = () => {
                if (token === generation && position > 0) {
                    try { audio.currentTime = Math.min(position, Number.isFinite(audio.duration) ? Math.max(0, audio.duration - 0.1) : position); } catch (_) {}
                }
            };
            const timer = setTimeout(() => { cleanup(); reject(new Error('音频流超时')); }, 4500);
            audio.addEventListener('loadedmetadata', metadata);
            audio.addEventListener('playing', playing);
            audio.addEventListener('error', failed);
            signal.addEventListener('abort', aborted, { once: true });
            audio.src = url;
            audio.load();
            const p = audio.play();
            p?.catch(e => { cleanup(); reject(e); });
        });
    }

    const lyricMemoryCache = new Map();
    async function fetchLyrics(t, fallbackTrack = null) {
        lyricController?.abort();
        const request = lyricController = new AbortController();
        const cacheKey = `${t.name}::${t.artist}`;
        if (!fallbackTrack) {
            playerState.lyric = [];
            playerState.translation = [];
            playerState.lyricText = '';
            const hit = lyricMemoryCache.get(t.key) || lyricMemoryCache.get(cacheKey);
            if (hit) {
                playerState.lyricText = hit.lyricText;
                playerState.lyric = hit.lyric;
                playerState.translation = hit.translation;
                notifyChanged(false);
                if (ui.playerOpen && ui.playerMode === 'lyrics') renderApp();
                return;
            }
            notifyChanged(false);
        }
        try {
            const target = fallbackTrack || t;
            const res = target.platform === 'local'
                ? { lyric: target.lyric || '' }
                : await MusicProviders.run('lrc', target.lyricId || target.id, target.platform, { signal: request.signal });
            if (request.signal.aborted || currentTrack()?.key !== t.key) return;
            const lrcRaw = OVOMusicCore.text(res.lyric, 150000);
            const parsed = OVOMusicCore.lrc(lrcRaw);
            const trans = OVOMusicCore.lrc(res.translation);
            if (lrcRaw.trim()) {
                playerState.lyricText = lrcRaw;
                playerState.lyric = parsed;
                playerState.translation = trans;
                const packed = { lyricText: lrcRaw, lyric: parsed, translation: trans };
                lyricMemoryCache.set(t.key, packed);
                lyricMemoryCache.set(cacheKey, packed);
                if (ui.playerOpen && ui.playerMode === 'lyrics') renderApp();
            }
        } catch (_) {}
        if (!request.signal.aborted) notifyChanged(false);
    }

    async function play(key, options = {}) {
        initPlayer();
        const t = findTrack(key);
        if (!t) return;
        ui.hasEnteredMusic = true;
        const isSameSong = currentTrack()?.key === key;
        if (!isSameSong) options = { ...options, resume: false };
        controller?.abort();
        controller = new AbortController();
        const signal = controller.signal, token = ++generation;
        if (options.user !== false) {
            playHistory = options.history || (currentTrack() && !isSameSong ? [...playHistory.slice(-100), currentTrack().key] : playHistory);
        }
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        loadedKey = '';
        if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = ''; }

        libData().current = t.key;
        if (!options.resume) libData().position = 0;
        if (options.queue) libData().queue = options.queue.filter(k => findTrack(k)).slice(0, 5000);
        if (!libData().queue.includes(key)) libData().queue.push(key);
        playerState.queueIndex = options.index ?? libData().queue.indexOf(key);
        playerState.status = 'loading';
        playerState.error = '';
        syncActiveSongHighlight(t.key);
        notifyChanged(!isSameSong);
        void fetchLyrics(t);

        if (ui.together && ui.together.status === 'active' && ui.together.activeRecordId) {
            recordTogetherSong(ui.together.activeRecordId, t.key);
        }

        try {
            const startPos = options.resume ? libData().position : 0;
            // 判断是不是 30 秒试听：接口标了试听，或实际时长很短而歌曲本身很长
            const isPreviewAudio = (info) => {
                if (info && info.trial) return true;
                const d = audio && audio.duration;
                const exp = Number(t.duration) || 0;
                return Number.isFinite(d) && d > 0 && d <= 45 && exp >= 80;
            };
            // 依次尝试：返回 true 表示已经在播完整版
            const tryUrl = async (info, pos) => {
                await loadAudio(info.url, pos, token, signal);
                if (signal.aborted || token !== generation) return true;
                return !isPreviewAudio(info);
            };
            let previewUrl = '';
            const isItunes = /^it_/.test(String(t.id || '')) || t.provider === 'itunes';

            if (t._directUrl && !isItunes) {
                await loadAudio(t._directUrl, startPos, token, signal);
                loadedKey = t.key;
            } else if (t.platform === 'local') {
                const asset = await hostAssets.get(t.assetId);
                if (!asset?.data) throw new Error('本地音频文件缺失');
                const blob = await (await fetch(asset.data)).blob();
                if (signal.aborted) return;
                objectUrl = URL.createObjectURL(blob);
                await loadAudio(objectUrl, startPos, token, signal);
                loadedKey = t.key;
            } else {
                let played = false;
                let firstProvider = '';
                if (isItunes && t._directUrl) previewUrl = t._directUrl;

                if (!isItunes) {
                    try {
                        const result = await MusicProviders.run('url', t.id, t.platform, { signal });
                        if (signal.aborted || token !== generation) return;
                        firstProvider = result.provider || '';
                        if (await tryUrl(result, startPos)) {
                            loadedKey = t.key;
                            played = true;
                        } else {
                            previewUrl = previewUrl || result.url;
                        }
                    } catch (firstErr) {
                        if (signal.aborted || token !== generation || firstErr.name === 'NotAllowedError') throw firstErr;
                    }

                    // 拿到的是 30 秒试听：换别的接口再试同一首
                    if (!played && previewUrl) {
                        const others = MusicProviders.all().filter(p => (p.sources || []).includes(t.platform) && p.id !== firstProvider).slice(0, 4);
                        for (const p of others) {
                            if (signal.aborted || token !== generation) return;
                            try {
                                const r = await MusicProviders.run('url', t.id, t.platform, { signal, only: true, provider: p.id });
                                if (await tryUrl(r, 0)) { loadedKey = t.key; played = true; break; }
                            } catch (e2) {
                                if (e2.name === 'AbortError' || signal.aborted || token !== generation) throw e2;
                            }
                        }
                    }
                }

                // 还没有完整版（常见于 VIP 歌曲）：按歌名在其他平台里找同一首
                if (!played) {
                    const norm = x => String(x || '').toLowerCase().replace(/[\s()（）\[\]【】《》·\-_,，.。!！?？'"~]/g, '');
                    const tn = norm(t.name), ta = norm(t.artist);
                    const artistTokens = String(t.artist || '').split(/[\/&、,，;；+]|feat\.?/i).map(norm).filter(Boolean);
                    const sameSong = x => {
                        const xn = norm(x.name);
                        if (!xn || !tn || !(xn.includes(tn) || tn.includes(xn))) return false;
                        const xa = norm(x.artist);
                        if (xa && ta && !(xa.includes(ta) || ta.includes(xa) || artistTokens.some(k => xa.includes(k)))) return false;
                        const dx = Number(x.duration) || 0, dt = Number(t.duration) || 0;
                        if (dx > 0 && dt > 0 && Math.abs(dx - dt) > 15) return false;
                        return true;
                    };
                    const sources = ['kuwo', 'kugou', 'tencent', 'netease', 'joox', 'bilibili'].filter(sr => sr !== t.platform);
                    let attempts = 0;
                    for (const sr of sources) {
                        if (played || attempts >= 8) break;
                        if (signal.aborted || token !== generation) return;
                        const altRes = await MusicProviders.run('search', `${t.name} ${t.artist}`, sr, { page: 1, signal }).catch(() => null);
                        const altList = (altRes?.tracks || []).filter(x => x && x.provider !== 'itunes' && !/^it_/.test(String(x.id || '')) && sameSong(x)).slice(0, 2);
                        for (const altTrack of altList) {
                            if (signal.aborted || token !== generation) return;
                            attempts++;
                            try {
                                if (altTrack._directUrl) {
                                    if (await tryUrl({ url: altTrack._directUrl }, 0)) { loadedKey = t.key; played = true; break; }
                                } else {
                                    const altUrl = await MusicProviders.run('url', altTrack.id, altTrack.platform || sr, { signal });
                                    if (await tryUrl(altUrl, 0)) {
                                        loadedKey = t.key;
                                        played = true;
                                        if (!playerState.lyric.length) void fetchLyrics(t, altTrack);
                                        break;
                                    }
                                    previewUrl = previewUrl || altUrl.url;
                                }
                            } catch (e3) {
                                if (e3.name === 'AbortError' || signal.aborted || token !== generation) throw e3;
                            }
                        }
                    }
                }

                // 实在找不到完整版：播试听版，并提示一下
                if (!played && previewUrl) {
                    await loadAudio(previewUrl, 0, token, signal);
                    loadedKey = t.key;
                    played = true;
                    if (typeof showToast === 'function') showToast('这首只找到 30 秒试听版');
                }
                if (!played) throw new Error('当前节点暂无可用音频流');
            }

            if (signal.aborted || token !== generation) return;
            libData().recent = [key, ...libData().recent.filter(k => k !== key)].slice(0, 200);
            if (db.musicProfile) db.musicProfile.playCount = (Number(db.musicProfile.playCount) || 0) + 1;
            saveLibrary();
            notifyChanged(false);
        } catch (e) {
            if (signal.aborted || token !== generation) return;
            if (e.name === 'NotAllowedError') {
                playerState.status = 'paused';
                playerState.error = '请再次点击播放按钮';
                notifyChanged(false);
                return;
            }
            playerState.status = 'error';
            playerState.error = e.message || '暂无可用音源';
            notifyChanged(false);
        }
    }

    function pause() {
        if (!audio) return;
        controller?.abort();
        generation++;
        audio.pause();
        playerState.status = currentTrack() ? 'paused' : 'idle';
        libData().position = audio.currentTime || libData().position;
        saveLibrary();
        ownMedia();
        notifyChanged(false);
    }

    function stopAndDismiss() {
        controller?.abort();
        generation++;
        if (audio) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        }
        loadedKey = '';
        if (objectUrl) {
            URL.revokeObjectURL(objectUrl);
            objectUrl = '';
        }
        playerState.status = 'idle';
        libData().current = '';
        libData().position = 0;
        ui.hasEnteredMusic = false;
        ui.playerOpen = false;
        stopTogetherSession();
        saveLibrary();
        if (navigator.mediaSession) {
            try { navigator.mediaSession.playbackState = 'none'; } catch (_) {}
        }
        if (floatEl) {
            floatEl.hidden = true;
            floatEl.style.display = 'none';
            floatEl.innerHTML = '';
        }
        notifyChanged(true);
    }

    async function resume() {
        const cur = currentTrack();
        if (!cur || playerState.status === 'loading') return;
        if (loadedKey === cur.key && audio?.src && audio.readyState > 0) {
            try {
                ownMedia();
                await audio.play();
                return;
            } catch (_) {}
        }
        await play(cur.key, { resume: true });
    }

    function next(manual = true) {
        const d = libData();
        if (d.mode === 'one') {
            const cur = currentTrack();
            if (cur) {
                if (loadedKey === cur.key && audio?.src) {
                    audio.currentTime = 0;
                    void audio.play();
                } else {
                    void play(cur.key, { index: playerState.queueIndex });
                }
            }
            return;
        }
        if (!d.queue.length) { pause(); return; }
        let idx = playerState.queueIndex + 1;
        if (d.mode === 'shuffle' && d.queue.length > 1) {
            do { idx = Math.floor(Math.random() * d.queue.length); } while (idx === playerState.queueIndex);
        }
        if (idx >= d.queue.length) {
            if (!manual && d.mode === 'order') { pause(); return; }
            idx = 0;
        }
        void play(d.queue[idx], { index: idx });
    }

    function previous() {
        const d = libData();
        if (d.mode === 'one') {
            const cur = currentTrack();
            if (cur) {
                if (loadedKey === cur.key && audio?.src) {
                    audio.currentTime = 0;
                    void audio.play();
                } else {
                    void play(cur.key, { index: playerState.queueIndex });
                }
            }
            return;
        }
        const prevKey = playHistory.pop();
        if (prevKey && findTrack(prevKey)) void play(prevKey, { history: playHistory });
        else {
            const idx = Math.max(0, playerState.queueIndex - 1);
            if (d.queue[idx]) void play(d.queue[idx], { index: idx });
        }
    }

    function seek(pos) {
        if (!audio?.src) return;
        const dur = audio.duration;
        if (Number.isFinite(dur)) audio.currentTime = Math.max(0, Math.min(dur, Number(pos) || 0));
    }

    const MusicPlayer = { init: initPlayer, state: playerState, current: currentTrack, play, pause, stop: stopAndDismiss, resume, next, previous, seek, get audio() { return audio; } };
    window.MusicPlayer = MusicPlayer;

    // ═══════════════════════════════════════════════════════════════════
    // 5. 纯 SVG 图标库与全功能 UI 渲染器
    // ═══════════════════════════════════════════════════════════════════
    const e = OVOMusicCore.escape;
    const DEFAULT_COVER = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4e5d46"/><stop offset="100%" stop-color="#273122"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="150" cy="150" r="64" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="10"/><circle cx="150" cy="150" r="18" fill="rgba(255,255,255,0.85)"/></svg>');
    const platformNames = { netease: '网易云', tencent: 'QQ 音乐', kuwo: '酷我', kugou: '酷狗', qishui: '汽水', joox: 'JOOX', bilibili: 'B站', local: '本地' };

    const SVG = {
        back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
        down: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
        gear: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>',
        edit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
        shuffle: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
        repeatOrder: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
        repeatOne: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><path d="M11 10.5l1.2-1v5"/></svg>',
        search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
        home: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/></svg>',
        user: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6"/></svg>',
        cloud: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
        plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
        play: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M7 5v14l11-7z"/></svg>',
        playPill: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
        pausePill: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="7" y="6" width="3.2" height="12" rx="1"/><rect x="13.8" y="6" width="3.2" height="12" rx="1"/></svg>',
        playBig: '<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg>',
        pause: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
        pauseBig: '<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><rect x="5.5" y="4.5" width="4.5" height="15" rx="1.2"/><rect x="14" y="4.5" width="4.5" height="15" rx="1.2"/></svg>',
        prev: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="5" y="5.5" width="2.2" height="13" rx="1"/><path d="M18.5 6v12L9 12z"/></svg>',
        next: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="16.8" y="5.5" width="2.2" height="13" rx="1"/><path d="M5.5 6v12L15 12z"/></svg>',
        heart: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
        heartFill: '<svg viewBox="0 0 24 24" width="21" height="21" fill="#ff5468" stroke="#ff5468" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
        quickChatBubble: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 4.5c-4.7 0-8.5 3.2-8.5 7.2 0 2.1 1 4 2.7 5.3l-.8 2.6c-.1.4.3.7.7.5l3.1-1.4c.9.2 1.8.3 2.8.3 4.7 0 8.5-3.2 8.5-7.3S16.7 4.5 12 4.5zm-3.2 8a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2zm3.2 0a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2zm3.2 0a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2z"/></svg>',
        shareArc: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9"/><path d="M13 11l7-7"/><path d="M15 4h5v5"/></svg>',
        queue: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
        queuePill: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 5.5l4.5 2.5L4 10.5z" fill="currentColor" stroke="none"/><path d="M11 8h9M4 13.5h16M4 19h16"/></svg>',
        more: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
        twoDotsV: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="8.5" r="1.7"/><circle cx="12" cy="15.5" r="1.7"/></svg>',
        waitDots: '<svg viewBox="0 0 36 36" width="28" height="28" fill="currentColor"><path d="M18 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 3c-5.2 0-9.5 2.6-9.5 5.8V28h19v-2.2c0-3.2-4.3-5.8-9.5-5.8z" opacity="0.32"/><circle cx="11.5" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/><circle cx="24.5" cy="18" r="2.2"/></svg>',
        close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
        closeMini: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
        refresh: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
        history: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
        exitDoor: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
        inviteUser: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/><path d="M19 8v6M16 11h6"/></svg>',
        imageIcon: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
        musicNote: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        chatBubble: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
        smiley: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8.5 14.5c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/></svg>',
        trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
        playMini: '<svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><path d="M7 5v14l11-7z"/></svg>',
        cordLeft: '<svg viewBox="0 0 24 54" width="22" height="50" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="14" cy="5" r="2.2" fill="currentColor" stroke="none"/><path d="M13 7 C 5 22, 7 38, 17 50"/></svg>',
        cordRight: '<svg viewBox="0 0 24 54" width="22" height="50" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="10" cy="5" r="2.2" fill="currentColor" stroke="none"/><path d="M11 7 C 19 22, 17 38, 7 50"/></svg>'
    };

    const REC_POOL = [
        { plId: '2250011882', name: '『黑胶vip』钱都花了，听点好的', count: '12.2万' },
        { plId: '2884035', name: '精选热歌｜适合单曲循环的热门歌曲', count: '1.6万' },
        { plId: '71385702', name: '欧美韩中节奏感与温柔夜色精选', count: '2.7万' },
        { plId: '5059642708', name: '日语治愈旋律与私人电台', count: '8.4万' },
        { plId: '24381616', name: '华语独立民谣与深夜独白', count: '5.1万' },
        { plId: '3136952023', name: '私人雷达｜发现你的宝藏单曲', count: '9.8万' },
        { plId: '8819359201', name: 'R&B 氛围感与微醺节奏精选', count: '3.4万' },
        { plId: '745956260', name: '纯音乐与钢琴治愈集', count: '4.2万' }
    ];

    let REC_CARDS = REC_POOL.slice(0, 4).map(x => ({
        id: 'rec_' + x.plId,
        plId: x.plId,
        name: x.name,
        count: x.count,
        cover: DEFAULT_COVER,
        tracks: []
    }));

    const CHARTS = [
        { id: '19723756', name: '飙升榜', freq: '每天更新', cover: DEFAULT_COVER, tracks: [] },
        { id: '3779629', name: '新歌榜', freq: '每天更新', cover: DEFAULT_COVER, tracks: [] },
        { id: '3778678', name: '热歌榜', freq: '每周四更新', cover: DEFAULT_COVER, tracks: [] }
    ];

    const HOT_WORDS = ['周杰伦', 'DOUDOU', '陈奕迅', '陶喆', '邓紫棋', '林俊杰', '方大同', '满舒克'];

    const ui = {
        hasEnteredMusic: false,
        tab: 'recommend',
        subView: 'none',       // 'none' | 'search' | 'detail' | 'togetherRecords' | 'togetherHistoryDetail'
        detailData: null,
        historyDetailCharId: '',
        playerOpen: false,
        playerAnimateIn: false,
        playerMode: 'vinyl',   // 'vinyl' | 'lyrics'
        playerBgColor: '#232c1d',
        playerMenuOpen: false,
        quickInputOpen: false,
        quickStickerOpen: false,
        stickerOpen: false,
        lyricScrolling: false,
        lyricTargetIdx: -1,
        lyricSeekLockUntil: 0,
        searchQuery: '',
        searchResults: [],
        searchLoading: false,
        searchError: '',
        together: null,        // { charId, status: 'waiting' | 'active', activeRecordId, subTab: 'music' | 'chat', busy: false, sessionMessages: [], visibleBubbles: [] }
        shareMomTrackKey: '',
        shareMomSelectedIds: [],
        recordsManage: false,
        ptrRefreshing: false,
        sheetType: '',
        sheetHtml: ''
    };

    let screenEl, floatEl, discoveryLoaded = false, lyricScrollTimer = null, togetherDurationTimer = null, bubbleDecayTimer = null, lastComputedCover = '';
    let musicKbHeight = 0;

    function fmtDuration(sec) {
        const s = Math.max(0, Math.floor(sec || 0));
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }

    function showToastMsg(msg) {
        if (typeof window.showToast === 'function') window.showToast(msg);
    }

    function getGreeting() {
        const h = new Date().getHours();
        if (h < 6) return '夜深了';
        if (h < 11) return '早上好';
        if (h < 14) return '中午好';
        if (h < 18) return '下午好';
        return '晚上好';
    }

    function applyAutoTheme() {
        if (!screenEl) return;
        screenEl.dataset.theme = detectResolvedTheme();
    }

    function coverImgTag(src, cls = '', style = '') {
        const safeSrc = e(src || DEFAULT_COVER);
        return `<img ${cls ? `class="${cls}"` : ''} ${style ? `style="${style}"` : ''} src="${safeSrc}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${DEFAULT_COVER}'" alt="">`;
    }

    // ── 聊天消息时间戳格式化 ──
    function formatChatBubbleTime(ts) {
        const d = new Date(Number(ts) || Date.now());
        const now = new Date();
        const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        const diffDays = Math.round((todayStart - dayStart) / 86400000);
        if (diffDays === 0) return hm;
        if (diffDays === 1) return `昨天 ${hm}`;
        if (d.getFullYear() === now.getFullYear()) {
            return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
        }
        return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
    }

    function renderTogetherMessageListWithTime(list, userAva, partnerAva, isLightBg = false) {
        if (!Array.isArray(list) || !list.length) return '';
        let lastTs = 0;
        return list.map(m => {
            const ts = Number(m.time) || Date.now();
            let timeHtml = '';
            if (!lastTs || ts - lastTs > 300000) {
                timeHtml = `<div class="mp-chat-time-divider">${e(formatChatBubbleTime(ts))}</div>`;
            }
            lastTs = ts;
            const mine = m.role === 'user';
            const innerHtml = m.stickerUrl
                ? `<img class="mp-chat-sticker-img" src="${e(m.stickerUrl)}" referrerpolicy="no-referrer" alt="">`
                : isLightBg
                    ? `<div style="max-width:74%;padding:10px 14px;border-radius:18px;background:${mine ? 'var(--c-music-primary-dim)' : 'var(--c-music-surface)'};color:var(--c-music-text);font-size:13.5px;line-height:1.45;word-break:break-word;">${e(m.content)}</div>`
                    : `<div class="mp-chat-msg-bubble">${e(m.content)}</div>`;
            return `${timeHtml}
                <div class="mp-chat-msg-row ${mine ? 'mine' : ''}">
                    <div class="mp-chat-msg-ava">${coverImgTag(mine ? userAva : partnerAva)}</div>
                    ${innerHtml}
                </div>
            `;
        }).join('');
    }

    // ── 与聊天页表情包完全同步 ──
    const cachedIdbStickers = [];
    let idbStickerScanned = false;
    function scanIndexedDbStickersOnce() {
        if (idbStickerScanned || !window.indexedDB || typeof indexedDB.databases !== 'function') return;
        idbStickerScanned = true;
        indexedDB.databases().then(dbs => {
            (dbs || []).forEach(info => {
                if (!info || !info.name || info.name === ASSET_DB_NAME) return;
                const req = indexedDB.open(info.name);
                req.onsuccess = () => {
                    const idb = req.result;
                    Array.from(idb.objectStoreNames || []).forEach(storeName => {
                        try {
                            const tx = idb.transaction(storeName, 'readonly');
                            const getAllReq = tx.objectStore(storeName).getAll();
                            getAllReq.onsuccess = () => {
                                const rows = getAllReq.result || [];
                                let added = false;
                                rows.forEach(r => {
                                    if (!r) return;
                                    const extractOne = item => {
                                        if (!item) return;
                                        if (typeof item === 'string') {
                                            cachedIdbStickers.push({ url: item, name: '' });
                                            added = true;
                                        } else if (typeof item === 'object') {
                                            const u = item.url || item.data || item.src || item.image || item.img || '';
                                            if (u && (/sticker|表情/i.test(storeName) || item.name || item.tag || /^data:image\//i.test(u))) {
                                                cachedIdbStickers.push({ url: u, name: item.name || item.tag || '' });
                                                added = true;
                                            }
                                        }
                                    };
                                    if (Array.isArray(r.stickers)) r.stickers.forEach(extractOne);
                                    else if (Array.isArray(r.items)) r.items.forEach(extractOne);
                                    else extractOne(r);
                                });
                                if (added && (ui.stickerOpen || ui.quickStickerOpen)) renderApp();
                            };
                        } catch (_) {}
                    });
                };
            });
        }).catch(() => {});
    }

    function getAvailableChatStickers() {
        scanIndexedDbStickersOnce();
        const list = [];
        const seen = new Set();
        const pushUrl = (url, name = '') => {
            const raw = String(url || '').trim();
            if (!raw) return;
            const clean = /^data:image\//i.test(raw) ? raw : mediaUrl(raw);
            if (clean && !seen.has(clean)) {
                seen.add(clean);
                list.push({ url: clean, name: text(name, 40) });
            }
        };
        const collectFromPool = pool => {
            if (!pool) return;
            if (Array.isArray(pool)) {
                pool.forEach(item => {
                    if (!item) return;
                    if (typeof item === 'string') pushUrl(item);
                    else if (typeof item === 'object') {
                        if (Array.isArray(item.stickers)) collectFromPool(item.stickers);
                        if (Array.isArray(item.items)) collectFromPool(item.items);
                        if (Array.isArray(item.list)) collectFromPool(item.list);
                        pushUrl(item.url || item.data || item.src || item.image || item.img, item.name || item.tag || item.title);
                    }
                });
            } else if (typeof pool === 'object') {
                Object.values(pool).forEach(v => collectFromPool(v));
            }
        };
        try {
            if (typeof db !== 'undefined' && db) {
                collectFromPool(db.stickers);
                collectFromPool(db.customStickers);
                collectFromPool(db.stickerPacks);
                collectFromPool(db.stickerGroups);
                if (ui.together?.charId && Array.isArray(db.characters)) {
                    const ch = db.characters.find(x => x && x.id === ui.together.charId);
                    if (ch) {
                        collectFromPool(ch.stickers);
                        collectFromPool(ch.stickerList);
                    }
                }
            }
            if (cachedIdbStickers.length) collectFromPool(cachedIdbStickers);
            document.querySelectorAll('#sticker-panel img, .sticker-item img, .emoji-sticker img, [id*="sticker"] .sticker-item img').forEach(img => {
                if (img.src) pushUrl(img.src, img.alt || img.title || '');
            });
        } catch (_) {}
        return list.slice(0, 120);
    }

    // ── 一起听与设置弹窗键盘顶起适配 ──
    function applyMusicKeyboardOffset(nextH) {
        const prevH = musicKbHeight;
        musicKbHeight = Math.max(0, Math.round(Number(nextH) || 0));
        if (!screenEl) return;

        const quickOv = screenEl.querySelector('#ovo-quick-input-ov');
        if (quickOv) {
            if (musicKbHeight > 0) {
                quickOv.style.paddingBottom = `${musicKbHeight}px`;
            } else {
                quickOv.style.paddingBottom = '';
                if (prevH > 50 && ui.quickInputOpen && !ui.quickStickerOpen) {
                    ui.quickInputOpen = false;
                    renderApp();
                    return;
                }
            }
        }

        const chatWrap = screenEl.querySelector('.mp-tog-chat-wrap');
        const togBottomBar = screenEl.querySelector('.mp-tog-bottom-bar');
        if (chatWrap) {
            if (musicKbHeight > 50) {
                chatWrap.style.paddingBottom = `${musicKbHeight}px`;
                if (togBottomBar) togBottomBar.style.display = 'none';
            } else {
                chatWrap.style.paddingBottom = '';
                if (togBottomBar) togBottomBar.style.display = '';
            }
            const chatBox = document.getElementById('ovo-tog-chat-scroll');
            if (chatBox && musicKbHeight > 0) {
                setTimeout(() => { chatBox.scrollTop = chatBox.scrollHeight; }, 30);
            }
        }

        const sheetBox = screenEl.querySelector('.music-sheet-box');
        if (sheetBox) {
            sheetBox.style.transform = musicKbHeight > 0 ? `translateY(-${musicKbHeight}px)` : '';
        }
    }

    function getTogetherDistanceSubtitle(c, activeRecordId, inChatTab = false) {
        const rec = (db.musicProfile.togetherHistory || []).find(r => r.id === activeRecordId);
        const mins = Math.max(1, Math.round((Number(rec?.durationSec) || 60) / 60));
        const tail = inChatTab ? '正在一起听' : `一起听了${mins}分钟`;

        if (!c) return `等待获取对方位置,${tail}`;
        const weatherOn = !!(
            c.weatherEnabled ||
            c.enableWeather ||
            c.showWeather ||
            (c.weather && (c.weather.enabled !== false && (c.weather.city || c.weather.location || c.weather.temp !== undefined))) ||
            c.city ||
            c.location
        );
        if (!weatherOn) {
            return `等待获取对方位置,${tail}`;
        }

        const explicitKm = Number(c.distanceKm ?? c.weather?.distanceKm ?? c.distance);
        if (Number.isFinite(explicitKm) && explicitKm > 0) {
            return `相距${explicitKm.toFixed(2)}公里,${tail}`;
        }
        const seedStr = `${c.id || ''}_${c.city || c.weather?.city || c.location || 'loc'}`;
        let hash = 0;
        for (let i = 0; i < seedStr.length; i++) hash = (hash * 131 + seedStr.charCodeAt(i)) % 240000;
        const km = (120 + (hash / 100)).toFixed(2);
        return `相距${km}公里,${tail}`;
    }

    function scheduleBubbleAutoFade() {
        if (bubbleDecayTimer) clearTimeout(bubbleDecayTimer);
        if (!ui.together || !Array.isArray(ui.together.visibleBubbles) || !ui.together.visibleBubbles.length) return;

        bubbleDecayTimer = setTimeout(() => {
            if (!ui.together || !Array.isArray(ui.together.visibleBubbles) || !ui.together.visibleBubbles.length) return;
            const oldestId = ui.together.visibleBubbles[0].id;
            const domBubble = screenEl?.querySelector(`.mp-tog-speech-bubble[data-bid="${oldestId}"]`);
            if (domBubble) domBubble.classList.add('fading-out');

            setTimeout(() => {
                if (!ui.together || !Array.isArray(ui.together.visibleBubbles)) return;
                ui.together.visibleBubbles = ui.together.visibleBubbles.filter(b => b.id !== oldestId);
                if (screenEl?.classList.contains('active') && ui.playerOpen && ui.together?.subTab === 'music') {
                    updateTogetherBubblesInPlace();
                }
                if (ui.together.visibleBubbles.length > 0) {
                    scheduleBubbleAutoFade();
                }
            }, 520);
        }, 7000);
    }

    function pushFloatingBubble(msgObj) {
        if (!ui.together) return;
        ui.together.visibleBubbles ||= [];
        ui.together.visibleBubbles.push(msgObj);
        const users = ui.together.visibleBubbles.filter(m => m.role === 'user').slice(-2);
        const partners = ui.together.visibleBubbles.filter(m => m.role === 'assistant').slice(-1);
        ui.together.visibleBubbles = [...users, ...partners].sort((a, b) => a.time - b.time);
        scheduleBubbleAutoFade();
    }

    function updateTogetherBubblesInPlace() {
        const container = screenEl?.querySelector('#ovo-tog-bubbles-mount');
        if (!container) return;
        container.innerHTML = buildTogetherBubblesInnerHtml();
    }

    function buildTogetherBubblesInnerHtml() {
        if (!ui.together || ui.together.status !== 'active') return '';
        const list = ui.together.visibleBubbles || [];
        const myLatest2 = list.filter(m => m.role === 'user').slice(-2);
        const partnerLatest1 = list.filter(m => m.role === 'assistant').slice(-1);
        if (!myLatest2.length && !partnerLatest1.length) return '';

        const renderBubbleItem = m => m.stickerUrl
            ? `<div class="mp-tog-speech-bubble" data-bid="${e(m.id)}" style="padding:6px;"><img class="mp-tog-bubble-sticker" src="${e(m.stickerUrl)}" referrerpolicy="no-referrer" alt=""></div>`
            : `<div class="mp-tog-speech-bubble" data-bid="${e(m.id)}">${e(m.content)}</div>`;

        return `
            <div class="mp-tog-bubbles-row">
                <div class="mp-tog-bubble-col left">
                    ${myLatest2.map(renderBubbleItem).join('')}
                </div>
                <div class="mp-tog-bubble-col right">
                    ${partnerLatest1.map(renderBubbleItem).join('')}
                </div>
            </div>
        `;
    }

    function startTogetherDurationTicker() {
        if (togetherDurationTimer) clearInterval(togetherDurationTimer);
        togetherDurationTimer = setInterval(() => {
            if (!ui.together || ui.together.status !== 'active' || !ui.together.activeRecordId) return;
            const item = (db.musicProfile.togetherHistory || []).find(r => r.id === ui.together.activeRecordId);
            if (item) {
                item.durationSec = (Number(item.durationSec) || 0) + 15;
                void saveLibrary();
                const statusEl = screenEl?.querySelector('.mp-together-status');
                const partnerObj = (db.characters || []).find(x => x.id === ui.together.charId);
                if (statusEl && partnerObj) {
                    statusEl.textContent = getTogetherDistanceSubtitle(partnerObj, ui.together.activeRecordId, ui.together.subTab === 'chat');
                }
            }
        }, 15000);
    }

    // ── 提取 404 聊天中的近期记忆供 API 感知 ──
    function getChar404MemorySnippet(c) {
        if (!c || !Array.isArray(c.history)) return '';
        const lines = [];
        c.history.slice(-24).forEach(m => {
            if (!m || m.role === 'system') return;
            const raw = String(m.content || '').trim();
            if (!raw || /^\[system/i.test(raw)) return;
            const clean = raw
                .replace(/^\[[^\[\]：:]+?(?:的消息|发送了)[：:]\s*([\s\S]+?)\]$/, '$1')
                .trim();
            if (clean) {
                lines.push(`${m.role === 'assistant' ? (c.realName || c.name || 'TA') : (c.myName || '我')}: ${clean.slice(0, 120)}`);
            }
        });
        return lines.slice(-12).join('\n');
    }

    // ── 通用 API 调用器（兼容宿主所有 API 配置结构） ──
    async function requestCharacterApiReply(c, messages) {
        const globalApi = (typeof db !== 'undefined' && db.apiSettings) ? db.apiSettings : {};
        const charApi = (c && c.apiSettings && typeof c.apiSettings === 'object') ? c.apiSettings : {};

        if (typeof window.getApiConfigForFeature === 'function' && typeof window.fetchAiResponse === 'function') {
            try {
                const cfg = window.getApiConfigForFeature('chat', globalApi, { character: c });
                if (cfg && (cfg.url || cfg.endpoint)) {
                    const body = { model: cfg.model || globalApi.model || 'gpt-4o-mini', messages, temperature: 0.78 };
                    const headers = typeof window.getApiConfigHeaders === 'function'
                        ? window.getApiConfigHeaders(cfg)
                        : { 'Content-Type': 'application/json', ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) };
                    const ep = typeof window.getApiConfigEndpoint === 'function' ? window.getApiConfigEndpoint(cfg) : (cfg.url || cfg.endpoint);
                    const res = await window.fetchAiResponse(cfg, body, headers, ep, false);
                    if (res && String(res).trim()) return String(res);
                }
            } catch (_) {}
        }

        let baseUrl = String(
            (c && c.useCustomApi && (charApi.url || charApi.apiUrl || charApi.endpoint)) ||
            charApi.url || charApi.apiUrl || charApi.endpoint ||
            globalApi.url || globalApi.apiUrl || globalApi.endpoint || globalApi.baseUrl ||
            localStorage.getItem('apiUrl') || localStorage.getItem('openai_api_url') || ''
        ).trim();

        const apiKey = String(
            (c && c.useCustomApi && (charApi.key || charApi.apiKey || charApi.token)) ||
            charApi.key || charApi.apiKey || charApi.token ||
            globalApi.key || globalApi.apiKey || globalApi.token ||
            localStorage.getItem('apiKey') || localStorage.getItem('openai_api_key') || ''
        ).trim();

        const model = String(
            (c && c.useCustomApi && (c.model || charApi.model)) ||
            c.model || charApi.model || globalApi.model ||
            localStorage.getItem('apiModel') || 'gpt-4o-mini'
        ).trim();

        if (!baseUrl) throw new Error('请先在「api」应用中配置接口地址');
        if (!/\/chat\/completions\/?$/i.test(baseUrl)) {
            baseUrl = baseUrl.replace(/\/+$/, '') + (/\/v1$/i.test(baseUrl) ? '/chat/completions' : '/v1/chat/completions');
        }

        const resp = await fetch(baseUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
            },
            body: JSON.stringify({ model, messages, temperature: 0.78 })
        });
        if (!resp.ok) {
            const errTxt = await resp.text().catch(() => '');
            throw new Error(`API 请求失败 (${resp.status})${errTxt ? ': ' + errTxt.slice(0, 60) : ''}`);
        }
        const data = await resp.json();
        const content = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || data?.reply || data?.response || '';
        if (!String(content).trim()) throw new Error('API 返回内容为空');
        return String(content);
    }

    // ── 邀请 AI 一起听：发送卡片到 404，并进入「等待好友加入中...」双头像状态 ──
    async function inviteTogetherWaiting(charId) {
        const c = (db.characters || []).find(x => x.id === charId);
        if (!c) return;
        const cur = MusicPlayer.current();
        const myMusicNick = db.musicProfile.userNickname || c.myName || '我';
        const myMusicAv = db.musicProfile.userAvatar || c.myAvatar || DEFAULT_COVER;
        const songDesc = cur ? `《${cur.name}》- ${cur.artist}` : '音乐';
        const invText = `[${myMusicNick}邀请你一起听${songDesc}]`;
        c.history ||= [];
        const invMsg = {
            id: 'msg_' + Date.now(),
            role: 'user',
            content: invText,
            parts: [{ type: 'text', text: invText }],
            timestamp: Date.now(),
            musicTogether: {
                inviterId: 'user',
                inviterName: myMusicNick,
                inviterAvatar: myMusicAv,
                songName: cur ? cur.name : '',
                artist: cur ? cur.artist : ''
            }
        };
        c.history.push(invMsg);
        if (typeof window.addMessageBubble === 'function' && window.currentChatId === c.id) {
            window.addMessageBubble(invMsg, c.id, 'private');
        }
        if (typeof window.renderChatList === 'function') window.renderChatList();
        if (typeof window.saveData === 'function') void window.saveData();

        // 进入等待加入状态（左为用户头像，右为灰色占位头像 + 三点，下方显示「等待好友加入中...」）
        ui.hasEnteredMusic = true;
        ui.together = {
            charId: c.id,
            status: 'waiting',
            activeRecordId: '',
            subTab: 'music',
            busy: false,
            sessionMessages: [],
            visibleBubbles: []
        };
        screenEl?.classList.add('active');
        ui.playerOpen = true;
        ui.playerMode = 'vinyl';
        renderApp();
        showToastMsg(`已邀请 ${c.remarkName || c.realName || c.name}，等待对方回复加入`);
    }

    async function activateTogetherSession(charId) {
        const c = (db.characters || []).find(x => x.id === charId);
        if (!c) return;
        const cur = MusicPlayer.current();
        db.musicProfile.togetherChats ||= {};
        db.musicProfile.togetherChats[c.id] ||= [];

        const recId = uid();
        db.musicProfile.togetherHistory ||= [];
        db.musicProfile.togetherHistory.unshift({
            id: recId,
            charId: c.id,
            charName: c.remarkName || c.realName || c.name || '好友',
            charAvatar: c.avatar || DEFAULT_COVER,
            startedAt: Date.now(),
            durationSec: 60,
            songKeys: cur ? [cur.key] : []
        });

        ui.hasEnteredMusic = true;
        ui.together = {
            charId: c.id,
            status: 'active',
            activeRecordId: recId,
            subTab: 'music',
            busy: false,
            sessionMessages: [],
            visibleBubbles: []
        };
        if (screenEl?.classList.contains('active')) {
            ui.playerOpen = true;
            ui.playerMode = 'vinyl';
            renderApp();
        } else {
            renderFloatBall();
        }
        await saveLibrary();
        startTogetherDurationTicker();
    }

    // ── 当在 404 调用 API 让角色回复了「一起听邀请」时自动加入 ──
    window.__onCharRepliedToTogetherInvite = function (charId, accepted = true) {
        if (!charId) return;
        const c = (db.characters || []).find(x => x.id === charId);
        if (!accepted) {
            if (ui.together && ui.together.charId === charId && ui.together.status === 'waiting') {
                stopTogetherSession();
                if (screenEl?.classList.contains('active')) renderApp();
            }
            if (c) {
                const sysRefuse = `[system-display:${c.remarkName || c.realName || c.name || 'TA'} 拒绝了你的邀请]`;
                c.history ||= [];
                const msg = { id: 'msg_tog_ref_' + Date.now(), role: 'system', content: sysRefuse, parts: [], timestamp: Date.now(), isContextDisabled: true };
                c.history.push(msg);
                if (typeof window.addMessageBubble === 'function' && window.currentChatId === c.id) window.addMessageBubble(msg, c.id, 'private');
            }
            return;
        }

        if (c) {
            const sysJoin = `[system-display:${c.remarkName || c.realName || c.name || 'TA'} 已加入一起听]`;
            c.history ||= [];
            const msg = { id: 'msg_tog_join_' + Date.now(), role: 'system', content: sysJoin, parts: [], timestamp: Date.now(), isContextDisabled: true };
            c.history.push(msg);
            if (typeof window.addMessageBubble === 'function' && window.currentChatId === c.id) window.addMessageBubble(msg, c.id, 'private');
        }

        if (ui.together && ui.together.charId === charId && ui.together.status === 'waiting') {
            void activateTogetherSession(charId);
        } else if (!ui.together) {
            void activateTogetherSession(charId);
        }
    };

    function recordTogetherSong(recId, songKey) {
        const item = (db.musicProfile.togetherHistory || []).find(r => r.id === recId);
        if (!item || !songKey) return;
        item.songKeys ||= [];
        if (!item.songKeys.includes(songKey)) {
            item.songKeys.push(songKey);
            void saveLibrary();
        }
    }

    function stopTogetherSession() {
        ui.together = null;
        ui.playerMenuOpen = false;
        ui.quickInputOpen = false;
        ui.quickStickerOpen = false;
        ui.stickerOpen = false;
        if (togetherDurationTimer) {
            clearInterval(togetherDurationTimer);
            togetherDurationTimer = null;
        }
        if (bubbleDecayTimer) {
            clearTimeout(bubbleDecayTimer);
            bubbleDecayTimer = null;
        }
    }

    // ── 一起听发消息（隐形记忆标记，避免在 404 显示系统气泡） ──
    async function appendUserTogetherMessage(textVal, stickerUrl = '') {
        const session = ui.together;
        const c = (db.characters || []).find(x => x.id === session?.charId);
        if (!c) return;
        const cleanText = String(textVal || '').trim();
        const rawSt = String(stickerUrl || '').trim();
        const cleanSticker = /^data:image\//i.test(rawSt) ? rawSt : mediaUrl(rawSt);
        if (!cleanText && !cleanSticker) return;

        const now = Date.now();
        const msgObj = {
            id: uid(),
            role: 'user',
            content: cleanText || '[表情包]',
            stickerUrl: cleanSticker || '',
            time: now
        };
        session.sessionMessages ||= [];
        session.sessionMessages.push(msgObj);
        db.musicProfile.togetherChats ||= {};
        db.musicProfile.togetherChats[c.id] ||= [];
        db.musicProfile.togetherChats[c.id].push(msgObj);

        c.history ||= [];
        const sysMem = `[system: （Music一起听记忆）${c.myName || '我'}在一起听时说：${cleanText || '[表情包]'}]`;
        c.history.push({
            id: 'msg_tog_mem_' + now + '_' + Math.random().toString(36).slice(2, 5),
            role: 'user',
            content: sysMem,
            parts: [{ type: 'text', text: sysMem }],
            timestamp: now,
            hidden: true,
            isHidden: true,
            hideInChat: true,
            isMusicMemory: true
        });

        pushFloatingBubble(msgObj);
        await saveLibrary();
        renderApp();
    }

    // ── 点击「回复」直接调用 API，携带世界书 + 思维链 + 404 记忆与一起听上下文 ──
    async function triggerTogetherAiReply() {
        const session = ui.together;
        const c = (db.characters || []).find(x => x.id === session?.charId);
        if (!c || session.busy) return;

        session.busy = true;
        ui.stickerOpen = false;
        ui.quickStickerOpen = false;
        renderApp();

        try {
            const cur = MusicPlayer.current();
            const chN = c.realName || c.name || 'TA';
            const myN = c.myName || '我';
            const mem404 = getChar404MemorySnippet(c);
            const allTogHistory = (db.musicProfile.togetherChats && db.musicProfile.togetherChats[c.id]) || [];
            const rc = (typeof window.__extGetTogetherReplyCount === 'function')
                ? window.__extGetTogetherReplyCount(c)
                : { count: 2 + Math.floor(Math.random() * 2) };
            const targetCount = Math.max(1, Number(rc?.count) || 2);

            let wbSnippet = '';
            try {
                const wbPool = Array.isArray(db.worldBooks) ? db.worldBooks : [];
                const boundIds = Array.isArray(c.worldBookIds) ? c.worldBookIds : [];
                const recentCtxText = (allTogHistory.slice(-6).map(m => m.content).join(' ') + ' ' + mem404).toLowerCase();
                const wbLines = [];
                wbPool.forEach(book => {
                    if (!book) return;
                    const isMatchedBook = boundIds.includes(book.id) || book.global || book.isGlobal;
                    if (!isMatchedBook) return;
                    const entries = Array.isArray(book.entries) ? book.entries : (book.content ? [{ content: book.content, enabled: true }] : []);
                    entries.forEach(ent => {
                        if (!ent || ent.enabled === false || !ent.content) return;
                        const keys = Array.isArray(ent.keys) ? ent.keys : (typeof ent.keywords === 'string' ? ent.keywords.split(/[,，|]/).map(s => s.trim()).filter(Boolean) : []);
                        const alwaysOn = ent.constant || ent.alwaysActive || !keys.length;
                        const hit = alwaysOn || keys.some(k => k && recentCtxText.includes(String(k).toLowerCase()));
                        if (hit) wbLines.push(`• ${ent.title || ent.name ? '[' + (ent.title || ent.name) + '] ' : ''}${String(ent.content).trim()}`);
                    });
                });
                if (wbLines.length) {
                    wbSnippet = `\n【世界书与背景设定】：\n${OVOMusicCore.text(wbLines.join('\n'), 3500)}\n`;
                }
            } catch (_) {}

            let cotSnippet = '';
            try {
                const cotCfg = (db && db.cotSettings) || {};
                const cotEnabled = cotCfg.enabled !== false && (c.cotEnabled !== false);
                if (cotEnabled) {
                    const activePreset = Array.isArray(cotCfg.presets) ? cotCfg.presets.find(p => p && p.id === (c.cotPresetId || cotCfg.activePresetId)) : null;
                    const rawCot = c.cotPrompt || (activePreset && (activePreset.prompt || activePreset.content)) || cotCfg.customPrompt || cotCfg.prompt || '';
                    if (String(rawCot).trim()) {
                        cotSnippet = `\n【思维链与思考规范（思考过程请包裹在 <think>...</think> 中，勿直接输出给用户）】：\n${OVOMusicCore.text(String(rawCot).trim(), 2500)}\n`;
                    }
                }
            } catch (_) {}

            const sysPrompt = `你是${chN}，正在与${myN}开启“一起听”并实时聊天。
角色设定：${OVOMusicCore.text(c.persona, 4000)}
${wbSnippet}${cotSnippet}${mem404 ? `【你们在微信(404)近期的聊天记忆参考】：\n${mem404}\n` : ''}当前播放歌曲：${cur ? `《${cur.name}》- ${cur.artist}` : '暂无'}。${MusicPlayer.state.lyricText ? `当前歌词参考：${OVOMusicCore.text(MusicPlayer.state.lyricText, 1200)}` : ''}
请完全贴合你的人设、世界书设定、思维链规范和共同记忆自然聊天。
【重要分条回复规则】：本次请分成 ${targetCount} 条独立短消息回复，每条之间必须用 ||| 分隔（例如：第一句|||第二句），每条简短口语化，不要合并成一大段，不要输出系统前缀。`;

            const historyPayload = allTogHistory.slice(-16).map(m => ({
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: m.content
            }));
            if (!historyPayload.length) {
                historyPayload.push({ role: 'user', content: `（我们正在一起听${cur ? `《${cur.name}》` : '歌'}）` });
            }

            const rawReply = await requestCharacterApiReply(c, [
                { role: 'system', content: sysPrompt },
                ...historyPayload
            ]);
            let clean = String(rawReply || '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').trim();
            clean = clean.replace(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+?)\]$/, '$1').trim();

            if (clean) {
                if (typeof window.__extRouteTogetherCard === 'function') {
                    clean = clean.replace(/\[[^\[\]]+?(?:为[^\[\]]+?下单了|向[^\[\]]+?发起了代付请求|送给[^\[\]]+?礼物|赠送了礼物)[：:][^\[\]]+\]/g, full => {
                        window.__extRouteTogetherCard(c, full, /礼物/.test(full) ? '礼物' : '商店订单');
                        return '';
                    });
                }
                clean = clean.replace(/@@([A-Z_]+)(?:\|([^@]*))?@@/gi, (full, cmd, param) => {
                    const up = String(cmd || '').toUpperCase();
                    if (['MUSIC_TOGETHER_END', 'MUSIC_NEXT', 'MUSIC_PREV', 'MUSIC_PAUSE', 'MUSIC_PLAY', 'MUSIC_RESUME', 'MUSIC_ADD', 'MUSIC_PLAY_SONG'].includes(up)) {
                        if (typeof window.__extExecMusicCmd === 'function') window.__extExecMusicCmd(up, param, c);
                    } else if (typeof window.__extRouteTogetherCard === 'function') {
                        if (up === 'LOC' || up === 'LOCATION') window.__extRouteTogetherCard(c, full, '位置');
                        else if (up === 'CARD' || up === 'CONTACT') window.__extRouteTogetherCard(c, full, '名片');
                        else if (up === 'FILE') window.__extRouteTogetherCard(c, full, '文件');
                        else if (up === 'MUSIC_SHARE') window.__extRouteTogetherCard(c, full, '音乐卡片');
                        else if (up === 'GIFT') window.__extRouteTogetherCard(c, `[${chN}送给${myN}礼物：${String(param || '小礼物').trim()}]`, '礼物');
                    }
                    return '';
                });
                clean = clean.replace(/[\[【［]\s*FAMILY_[A-Z_]+[^\]】］]*[\]】］]/gi, '').trim();

                let chunks = clean.split(/\s*\|\|\|\s*|\r?\n+/).map(s => s.trim()).filter(Boolean);
                if (chunks.length === 1 && targetCount > 1 && chunks[0].length > 22) {
                    const sents = chunks[0].split(/(?<=[。！？!?~～])\s*/).map(s => s.trim()).filter(Boolean);
                    if (sents.length > 1) {
                        chunks = [];
                        const per = Math.ceil(sents.length / targetCount);
                        for (let i = 0; i < sents.length; i += per) {
                            chunks.push(sents.slice(i, i + per).join(''));
                        }
                    }
                }

                const allStks = (typeof window.__extGetStickersForChar === 'function') ? window.__extGetStickersForChar(c) : [];
                const finalMsgs = [];
                const baseNow = Date.now();

                chunks.forEach((line, idx) => {
                    let stkUrl = '';
                    const txtPart = line.replace(/[\[【［]\s*(?:[^\]】］:：]{0,24}?的)?表情包\s*[:：]\s*([^\]】］]+?)\s*[\]】］]/g, (_, nm) => {
                        const tName = String(nm || '').trim();
                        if (tName && allStks.length) {
                            const hit = allStks.find(s => s.name === tName) || allStks.find(s => s.name.includes(tName) || tName.includes(s.name));
                            if (hit && hit.url) stkUrl = hit.url;
                        }
                        return '';
                    }).trim();

                    if (txtPart) {
                        finalMsgs.push({ id: uid(), role: 'assistant', content: txtPart, time: baseNow + idx * 10 });
                    }
                    if (stkUrl) {
                        finalMsgs.push({ id: uid(), role: 'assistant', content: '[表情包]', stickerUrl: stkUrl, time: baseNow + idx * 10 + 5 });
                    }
                });

                if (!finalMsgs.length) {
                    finalMsgs.push({ id: uid(), role: 'assistant', content: '（已操作）', time: baseNow });
                }

                session.sessionMessages ||= [];
                db.musicProfile.togetherChats ||= {};
                db.musicProfile.togetherChats[c.id] ||= [];
                c.history ||= [];

                const deliverOne = async (msgObj) => {
                    if (!ui.together || ui.together.charId !== c.id) return;
                    session.sessionMessages.push(msgObj);
                    db.musicProfile.togetherChats[c.id].push(msgObj);
                    const sysMem = `[system: （Music一起听记忆）你在一起听时回复${myN}：${msgObj.content}]`;
                    c.history.push({
                        id: 'msg_tog_mem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
                        role: 'user',
                        content: sysMem,
                        parts: [{ type: 'text', text: sysMem }],
                        timestamp: Date.now(),
                        hidden: true,
                        isHidden: true,
                        hideInChat: true,
                        isMusicMemory: true
                    });
                    pushFloatingBubble(msgObj);
                    await saveLibrary();
                    if (screenEl?.classList.contains('active') && ui.playerOpen) {
                        if (ui.together.subTab === 'music') updateTogetherBubblesInPlace();
                        else renderApp();
                    }
                };

                session.busy = false;
                renderApp();
                await deliverOne(finalMsgs[0]);
                for (let i = 1; i < finalMsgs.length; i++) {
                    await new Promise(r => setTimeout(r, 1650));
                    await deliverOne(finalMsgs[i]);
                }
                return;
            } else {
                showToastMsg('API 返回为空，请重试');
            }
        } catch (err) {
            showToastMsg(err.message || 'API 调用失败');
        } finally {
            if (session) session.busy = false;
            await saveLibrary();
            renderApp();
        }
    }

    function formatHistoryDateGroup(ts) {
        const d = new Date(ts);
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        const diffDays = Math.round((todayStart - dayStart) / 86400000);
        if (diffDays === 0) return '今天';
        if (diffDays === 1) return '昨天';
        return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    }

    function formatTimeHM(ts) {
        const d = new Date(ts);
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    function formatListenDurationLabel(sec) {
        const mins = Math.max(1, Math.round((Number(sec) || 0) / 60));
        if (mins < 60) return `${mins}分钟`;
        const hrs = Math.floor(mins / 60);
        return `${hrs}小时`;
    }

    async function loadDiscoveryFeeds(force = false) {
        if (discoveryLoaded && !force) return;
        discoveryLoaded = true;
        if (force) {
            const shuffled = [...REC_POOL].sort(() => Math.random() - 0.5).slice(0, 4);
            REC_CARDS = shuffled.map(x => ({
                id: 'rec_' + x.plId,
                plId: x.plId,
                name: x.name,
                count: x.count,
                cover: DEFAULT_COVER,
                tracks: []
            }));
            if (ui.tab === 'recommend' && ui.subView === 'none') renderApp();
        }
        await Promise.allSettled([
            ...REC_CARDS.map(async card => {
                try {
                    const res = await MusicProviders.run('playlist', card.plId, 'netease', force ? { fresh: true } : {});
                    if (res?.tracks?.length) {
                        card.tracks = rememberTracks(res.tracks.slice(0, 40));
                        card.cover = res.cover || card.tracks[0].cover || DEFAULT_COVER;
                        if (ui.tab === 'recommend' && ui.subView === 'none') renderApp();
                    }
                } catch (_) {}
            }),
            ...CHARTS.map(async chart => {
                try {
                    const res = await MusicProviders.run('playlist', chart.id, 'netease', force ? { fresh: true } : {});
                    if (res?.tracks?.length) {
                        chart.tracks = rememberTracks(res.tracks.slice(0, 60));
                        chart.cover = res.cover || chart.tracks[0].cover || DEFAULT_COVER;
                        if (ui.tab === 'recommend' && ui.subView === 'none') renderApp();
                    }
                } catch (_) {}
            })
        ]);
    }

    let searchReqSeq = 0;
    async function runSearch(kw) {
        const q = String(kw ?? ui.searchQuery).trim();
        ui.searchQuery = q;
        const seq = ++searchReqSeq;
        if (!q) {
            ui.searchResults = [];
            ui.searchError = '';
            ui.searchLoading = false;
            renderApp();
            return;
        }
        ui.searchLoading = true;
        ui.searchError = '';
        renderApp();
        try {
                        const res = await MusicProviders.run('search', q, db.musicSettings.source || 'netease', { page: 1 });
            if (seq !== searchReqSeq || !ui.searchQuery.trim()) return;
            ui.searchResults = rememberTracks(res.tracks || []);
            if (typeof window.__extBackfillTrackListCovers === 'function') {
                window.__extBackfillTrackListCovers(ui.searchResults, () => {
                    if (seq === searchReqSeq && ui.subView === 'search') renderApp();
                });
            }
            if (typeof window.__extBackfillTrackListCovers === 'function') {
                window.__extBackfillTrackListCovers(ui.searchResults, () => {
                    if (seq === searchReqSeq && ui.subView === 'search') renderApp();
                });
            }
        } catch (err) {
            if (seq !== searchReqSeq || !ui.searchQuery.trim()) return;
            ui.searchError = err.message || '搜索失败，请切换曲库或重试';
        } finally {
            if (seq === searchReqSeq) {
                ui.searchLoading = false;
                renderApp();
            }
        }
    }

    // ── Render: 1. 推荐界面 ──
    function renderRecommendPage() {
        const curKey = MusicPlayer.current()?.key;
        const recHtml = REC_CARDS.map((c, idx) => `
            <div class="music-rail-card" data-open-rec="${idx}">
                <div class="music-rail-cover">
                    ${coverImgTag(c.cover || DEFAULT_COVER)}
                    <span class="music-rail-count">${SVG.playMini} ${e(c.count)}</span>
                </div>
                <div class="music-rail-name">${e(c.name)}</div>
            </div>
        `).join('');

        const chartsHtml = CHARTS.map((ch, idx) => {
            const top3 = ch.tracks.slice(0, 3).map((t, i) => `
                <div class="music-chart-track"><em>${i + 1}</em>${e(t.name)} - ${e(t.artist)}</div>
            `).join('') || '<div class="music-chart-track">正在同步榜单曲目…</div>';
            return `
                <button type="button" class="music-chart-card" data-open-chart="${idx}">
                    ${coverImgTag(ch.cover || DEFAULT_COVER, 'music-chart-cover')}
                    <div class="music-chart-info">
                        <div class="music-chart-name">${e(ch.name)}</div>
                        ${top3}
                    </div>
                    <span class="music-chart-freq">${e(ch.freq)}</span>
                </button>
            `;
        }).join('');

        const recentTracks = libData().recent.slice(0, 12).map(findTrack).filter(Boolean);
        const recentSec = recentTracks.length ? `
            <section class="music-section">
                <div class="music-section-head">
                    <h3>最近收听 (${recentTracks.length})</h3>
                    <button type="button" class="music-clear-link" data-act="clear-recent">清空</button>
                </div>
                <div class="music-list music-list-compact">
                    ${recentTracks.map(t => renderTrackRow(t, { curKey, isRecent: true })).join('')}
                </div>
            </section>
        ` : '';

        return `
            <header class="music-header">
                <div class="music-header-left">
                    <button type="button" class="music-header-action" data-act="exit-app" aria-label="返回">${SVG.back}</button>
                </div>
                <div class="music-header-title"></div>
                <div class="music-header-right"></div>
            </header>
            <div id="ovo-ptr-bar" class="music-ptr-bar ${ui.ptrRefreshing ? 'visible refreshing' : ''}" style="${ui.ptrRefreshing ? 'height:40px;' : ''}">
                <span class="music-ptr-spinner">${SVG.refresh}</span>
                <span id="ovo-ptr-text">${ui.ptrRefreshing ? '正在刷新推荐歌单…' : '继续下拉刷新歌单'}</span>
            </div>
            <div class="music-discovery" id="ovo-rec-scroll">
                <div class="music-greet">
                    <div class="music-greet-hello">${getGreeting()}</div>
                    <div class="music-greet-sub">下拉刷新推荐歌单，或点击下方搜索框搜歌</div>
                    <button type="button" class="music-search-pill" data-act="goto-search">
                        ${SVG.search}
                        <span>${e(ui.searchQuery || '搜索歌曲、歌手或专辑')}</span>
                    </button>
                </div>
                <section class="music-section">
                    <div class="music-section-head"><h3>为你推荐的歌单</h3><span>下拉换一批</span></div>
                    <div class="music-rail">${recHtml}</div>
                </section>
                <section class="music-section">
                    <div class="music-section-head"><h3>排行榜</h3><span>实时更新</span></div>
                    <div class="music-chart-grid">${chartsHtml}</div>
                </section>
                ${recentSec}
            </div>
        `;
    }

    // ── Render: 搜歌界面 ──
    function renderSearchSubView() {
        const curKey = MusicPlayer.current()?.key;
        const src = db.musicSettings.source || 'netease';
        const hasQuery = !!ui.searchQuery.trim();
        const bodyHtml = !hasQuery
            ? `
                <div style="padding:8px 4px;">
                    <div style="font-size:13px;font-weight:700;margin-bottom:10px;">热门搜索</div>
                    <div class="music-hot-list">
                        ${HOT_WORDS.map((w, i) => `
                            <button type="button" class="music-hot-item" data-hot-kw="${e(w)}">
                                <span class="music-hot-rank" ${i < 3 ? 'data-top="1"' : ''}>${i + 1}</span>
                                <span class="music-hot-word">${e(w)}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `
            : ui.searchLoading
                ? '<div style="text-align:center;padding:36px 0;color:var(--c-music-accent);font-size:13px;">正在全网搜索音源…</div>'
                : ui.searchError
                    ? `<div style="padding:20px;text-align:center;color:var(--c-music-primary);font-size:13px;">${e(ui.searchError)}</div>`
                    : ui.searchResults.length
                        ? ui.searchResults.map(t => renderTrackRow(t, { curKey })).join('')
                        : '<div style="text-align:center;padding:36px 0;color:var(--c-music-accent);font-size:13px;">未找到相关歌曲</div>';

        return `
            <header class="music-header">
                <div class="music-header-left">
                    <button type="button" class="music-header-action" data-act="close-subview">${SVG.back}</button>
                </div>
                <div class="music-header-title">搜索音乐</div>
                <div class="music-header-right"></div>
            </header>
            <div class="music-search-tab">
                <form id="ovo-search-form" class="music-search-bar-row">
                    <div class="music-search-bar">
                        ${SVG.search}
                        <input id="ovo-search-input" class="music-search-input" type="text" value="${e(ui.searchQuery)}" placeholder="输入歌名、歌手…" autocomplete="off">
                        ${hasQuery ? `<button type="button" class="music-search-clear-btn" data-act="clear-search-input" aria-label="清空">${SVG.close}</button>` : ''}
                    </div>
                    <select id="ovo-source-select" class="music-source-select">
                        ${['netease', 'tencent', 'kuwo', 'kugou'].map(s => `<option value="${s}" ${src === s ? 'selected' : ''}>${platformNames[s]}</option>`).join('')}
                    </select>
                </form>
                <div class="music-list">${bodyHtml}</div>
            </div>
        `;
    }

    // ── Render: 2. 「我的」界面 ──
    function renderMinePage() {
        const p = db.musicProfile;
        const d = libData();
        const albums = d.playlists.filter(pl => pl.isAlbum);
        const userPlaylists = d.playlists.filter(pl => !pl.isAlbum);
        const blurPx = Math.max(0, Math.min(30, Number(p.bgBlur) || 0));

        const albumsHtml = albums.length ? albums.map(al => {
            const cov = al.cover || findTrack(al.keys[0])?.cover || DEFAULT_COVER;
            return `
                <div class="music-mine-album-card" data-open-list="${e(al.id)}">
                    <div class="music-mine-album-cover">${coverImgTag(cov)}</div>
                    <div class="music-mine-album-title">${e(al.name)}</div>
                    <div class="music-mine-album-sub">${al.keys.length} 首${al.description ? ' · ' + e(al.description) : ''}</div>
                </div>
            `;
        }).join('') : `
            <div class="music-empty-album-box" data-act="new-album-modal">
                暂无专辑，点击右上角 ＋ 创建或添加你的专辑
            </div>
        `;

        const gridHtml = userPlaylists.length ? userPlaylists.map(pl => {
            const cov = pl.cover || findTrack(pl.keys?.[0])?.cover || DEFAULT_COVER;
            return `
                <div class="music-playlist-card" data-open-list="${e(pl.id)}">
                    <div class="music-playlist-cover">${coverImgTag(cov)}</div>
                    <div class="music-playlist-name">${e(pl.name)}</div>
                </div>
            `;
        }).join('') : `
            <div style="grid-column:1/-1;text-align:center;padding:20px 0;color:var(--c-music-accent);font-size:12px;">
                暂无歌单，点右侧 ＋ 新建或导入歌单
            </div>
        `;

        return `
            <div class="music-mine-bg-layer" style="background-image:url('${e(p.bgImage || p.userAvatar || DEFAULT_COVER)}');${blurPx > 0 ? `filter:blur(${blurPx}px);transform:scale(1.06);` : ''}"></div>
            <div class="music-mine-veil-layer"></div>
            <header class="music-header">
                <div class="music-header-left">
                    <button type="button" class="music-mine-glass-btn" data-act="exit-app" aria-label="返回">${SVG.back}</button>
                </div>
                <div class="music-header-title"></div>
                <div class="music-header-right">
                    <button type="button" class="music-mine-glass-btn" data-act="open-settings" aria-label="设置">${SVG.gear}</button>
                </div>
            </header>
            <div class="music-discovery">
                <div class="music-mine-hero-body">
                    <div class="music-mine-single-ava" data-act="edit-profile" title="点击编辑资料">
                        ${coverImgTag(p.userAvatar || DEFAULT_COVER)}
                    </div>
                    <div class="music-mine-name">${e(p.userNickname || '添柴兔兔')}</div>
                    <div class="music-mine-sig">${e(p.signature || '生きた証は眠る')}</div>
                    <div class="music-mine-stats-grid">
                        <div><div class="music-mine-stat-val">${Number(p.playCount || 0).toLocaleString()}</div><div class="music-mine-stat-lbl">听歌</div></div>
                        <div><div class="music-mine-stat-val">Lv.${e(p.level || 9)}</div><div class="music-mine-stat-lbl">等级</div></div>
                        <div><div class="music-mine-stat-val">${Number(p.following || 0).toLocaleString()}</div><div class="music-mine-stat-lbl">关注</div></div>
                        <div><div class="music-mine-stat-val">${Number(p.followers || 0).toLocaleString()}</div><div class="music-mine-stat-lbl">粉丝</div></div>
                    </div>
                </div>

                <section class="music-section">
                    <div class="music-mine-sec-head">
                        <div class="music-mine-sec-title">我们的专辑</div>
                        <button type="button" class="music-mine-plus-btn" data-act="new-album-modal" aria-label="添加专辑">${SVG.plus}</button>
                    </div>
                    <div class="music-mine-albums">${albumsHtml}</div>
                </section>

                <section class="music-section">
                    <div class="music-mine-sec-head">
                        <div class="music-mine-sec-title">${SVG.cloud}<span>${e(p.userNickname || '添柴兔兔')} 的歌单</span></div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:var(--c-music-accent);">${userPlaylists.length}个</span>
                            <button type="button" class="music-mine-plus-btn" data-act="mine-add-menu" aria-label="添加歌单">${SVG.plus}</button>
                        </div>
                    </div>
                    <div class="music-playlist-grid">${gridHtml}</div>
                </section>
            </div>
        `;
    }

    // ── Render: 3. 歌单详情页 ──
    function renderDetailSubView() {
        const info = ui.detailData;
        if (!info) return '';
        const tracks = (info.tracks || []).map(t => findTrack(t.key) || t).filter(Boolean);
        const curKey = MusicPlayer.current()?.key;

        const matchedSaved = libData().playlists.find(p =>
            (info.playlistId && p.id === info.playlistId) ||
            (info.sourceId && p.sourceId === info.sourceId)
        );
        if (matchedSaved && !info.playlistId) info.playlistId = matchedSaved.id;
        const isSaved = !!matchedSaved;

        const heroCover = (matchedSaved && matchedSaved.cover) || info.cover || tracks[0]?.cover || DEFAULT_COVER;
        const heroTitle = (matchedSaved && matchedSaved.name) || info.name;

        const rowsHtml = tracks.length ? tracks.map((t, idx) => {
            const liked = libData().liked.includes(t.key);
            const isPlaying = curKey === t.key;
            return `
                <div class="sp-detail-row" ${isPlaying ? 'data-playing="1"' : ''} data-play-key="${e(t.key)}">
                    <div class="sp-detail-num">${idx + 1}</div>
                    ${coverImgTag(t.cover || DEFAULT_COVER)}
                    <div class="sp-detail-song">
                        <div class="sp-detail-sname">${e(t.name)}</div>
                        <div class="sp-detail-sart">${e(t.artist)}</div>
                    </div>
                    <button type="button" class="sp-detail-heart" data-toggle-heart="${e(t.key)}" aria-label="喜欢">${liked ? SVG.heartFill : SVG.heart}</button>
                </div>
            `;
        }).join('') : '<div style="text-align:center;padding:44px 0;color:var(--c-music-accent);font-size:13px;">歌单暂无歌曲，去搜索页添加喜欢的歌吧</div>';

        return `
            <div class="sp-detail-shell">
                <div class="sp-detail-fixed-top">
                    <div class="sp-detail-hero" style="background-image:url('${e(heroCover)}');">
                        <div class="sp-detail-topbar">
                            <button type="button" class="sp-detail-iconbtn" data-act="close-subview" aria-label="返回">${SVG.back}</button>
                            <button type="button" class="sp-detail-iconbtn" data-act="edit-detail-meta" aria-label="自定义歌单">${SVG.edit}</button>
                        </div>
                        <div>
                            <div class="sp-detail-kicker">PLAYLIST · 网易云</div>
                            <div class="sp-detail-title" data-act="edit-detail-meta">${e(heroTitle)}</div>
                            <div class="sp-detail-count">${tracks.length} 首歌曲</div>
                            <div class="sp-detail-actions">
                                <button type="button" class="sp-playall-btn" data-act="play-detail-all">
                                    ${SVG.play}<span>播放全部</span>
                                </button>
                                <button type="button" class="sp-circle-btn" data-act="shuffle-detail-all" aria-label="随机播放">${SVG.shuffle}</button>
                                <button type="button" class="sp-circle-btn" data-on="${isSaved ? '1' : ''}" data-act="collect-detail" aria-label="收藏歌单">${isSaved ? SVG.heartFill : SVG.heart}</button>
                            </div>
                        </div>
                    </div>
                    <div class="sp-detail-th">
                        <span style="display:inline-flex;align-items:center;gap:14px;"><span>#</span><span>TITLE</span></span>
                        <span>${SVG.heart}</span>
                    </div>
                </div>
                <div class="sp-detail-list-scroll">
                    ${rowsHtml}
                </div>
            </div>
        `;
    }

    function renderTrackRow(t, opts = {}) {
        const isPlaying = opts.curKey === t.key;
        return `
            <div class="music-song" ${isPlaying ? 'data-playing="1"' : ''} data-play-key="${e(t.key)}">
                <div class="music-song-cover">${coverImgTag(t.cover || DEFAULT_COVER)}</div>
                <div class="music-song-info">
                    <div class="music-song-title">${e(t.name)}</div>
                    <div class="music-song-artist">${e(t.artist)}${t.album ? ' · ' + e(t.album) : ''}${t.platform === 'local' ? ' · 本地' : ''}</div>
                </div>
                ${t.duration ? `<span class="music-song-duration">${fmtDuration(t.duration)}</span>` : ''}
                ${opts.isRecent
                    ? `<button type="button" class="music-song-action-btn" data-del-recent="${e(t.key)}" aria-label="删除">${SVG.close}</button>`
                    : `<button type="button" class="music-song-action-btn" data-song-menu="${e(t.key)}" aria-label="更多">${SVG.more}</button>`}
            </div>
        `;
    }

    // ── Render: 底部悬浮胶囊播放器 + 底部栏 ──
    function renderBottomDock() {
        if (['detail', 'togetherRecords', 'togetherHistoryDetail'].includes(ui.subView)) return '';
        const cur = MusicPlayer.current();
        const isPlaying = ['playing', 'buffering'].includes(MusicPlayer.state.status);
        const pos = MusicPlayer.audio?.currentTime || libData().position || 0;
        const dur = (Number.isFinite(MusicPlayer.audio?.duration) && MusicPlayer.audio.duration > 0) ? MusicPlayer.audio.duration : (cur?.duration || 1);
        const pct = Math.max(0, Math.min(100, (pos / dur) * 100));
        const circumference = 2 * Math.PI * 13;
        const dashOffset = circumference * (1 - pct / 100);

        const fullLabel = cur ? `${cur.name} - ${cur.artist}` : '';
        const isLongText = fullLabel.length > 18;

        const pillBarHtml = cur ? `
            <div class="music-pill-bar-wrap">
                <div class="music-pill-bar" data-act="open-player">
                    <div class="music-pill-vinyl" data-playing="${isPlaying ? '1' : '0'}">
                        ${coverImgTag(cur.cover || DEFAULT_COVER)}
                    </div>
                    <div class="music-pill-marquee-box ${isLongText ? 'is-scrolling' : ''}">
                        <div class="music-pill-text">
                            ${e(cur.name)} <span>- ${e(cur.artist)}</span>
                            ${isLongText ? `&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${e(cur.name)} <span>- ${e(cur.artist)}</span>` : ''}
                        </div>
                    </div>
                    <div class="music-pill-actions">
                        <button type="button" class="music-pill-ring-btn" data-act="toggle-play" aria-label="播放或暂停">
                            <svg class="music-pill-ring-svg" viewBox="0 0 30 30">
                                <circle cx="15" cy="15" r="13" fill="none" stroke="rgba(128,128,128,0.22)" stroke-width="1.6"/>
                                <circle id="ovo-pill-ring-prog" cx="15" cy="15" r="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"/>
                            </svg>
                            <span id="ovo-pill-play-icon">${isPlaying ? SVG.pausePill : SVG.playPill}</span>
                        </button>
                        <button type="button" class="music-pill-queue-btn" data-act="open-queue" aria-label="播放列表">${SVG.queuePill}</button>
                    </div>
                </div>
            </div>
        ` : '';

        return `
            <div class="music-bottom-dock">
                ${pillBarHtml}
                <nav class="music-tabbar" aria-label="主导航">
                    <button type="button" class="music-tabbar-item" data-tab="recommend" ${ui.tab === 'recommend' ? 'data-active="1"' : ''}>
                        ${SVG.home}<span>推荐</span>
                    </button>
                    <button type="button" class="music-tabbar-item" data-tab="mine" ${ui.tab === 'mine' ? 'data-active="1"' : ''}>
                        ${SVG.user}<span>我的</span>
                    </button>
                </nav>
            </div>
        `;
    }

    // ── Render: 4. 全屏黑胶 & 一起听（支持 waiting 等待加入 与 active 正式连接） ──
    function renderFullPlayer() {
        const cur = MusicPlayer.current();
        if (!ui.playerOpen || !cur) return '';
        const isPlaying = ['playing', 'buffering'].includes(MusicPlayer.state.status);
        const isLiked = libData().liked.includes(cur.key);
        const isRepeatOne = libData().mode === 'one';
        const pos = MusicPlayer.audio?.currentTime || libData().position || 0;
        const dur = (Number.isFinite(MusicPlayer.audio?.duration) && MusicPlayer.audio.duration > 0) ? MusicPlayer.audio.duration : (cur.duration || 1);
        const pct = Math.max(0, Math.min(100, (pos / dur) * 100));

        const p = db.musicProfile;
        const covSrc = cur.cover || DEFAULT_COVER;
        if (covSrc !== lastComputedCover) {
            lastComputedCover = covSrc;
            void extractCoverBgColor(covSrc).then(color => {
                ui.playerBgColor = color;
                const playerEl = screenEl?.querySelector('.mp-lumen');
                if (playerEl && p.playerBgMode !== 'custom') {
                    playerEl.style.backgroundColor = color;
                }
            });
        }
        const useCustomBg = p.playerBgMode === 'custom' && !!p.playerCustomBg;
        const pBlurPx = Math.max(0, Math.min(30, Number(p.playerBgBlur) || 0));
        const customBgLayerHtml = useCustomBg
            ? `<div class="mp-custom-bg-img" style="background-image:url('${e(p.playerCustomBg)}');${pBlurPx > 0 ? `filter:blur(${pBlurPx}px);` : ''}"></div><div class="mp-custom-bg-veil"></div>`
            : '';
        const playerStyle = useCustomBg ? '' : `background-color:${ui.playerBgColor};`;

        const partner = ui.together ? (db.characters || []).find(x => x.id === ui.together.charId) : null;
        const isWaitingTogether = !!(ui.together && ui.together.status === 'waiting');
        const isActiveTogether = !!(ui.together && ui.together.status === 'active');
        const isAnyTogether = isWaitingTogether || isActiveTogether;
        const isChatTab = !!(isActiveTogether && ui.together.subTab === 'chat');
        const animClass = ui.playerAnimateIn ? 'animate-in' : '';
        ui.playerAnimateIn = false;

        let togetherHeaderHtml = '';
        if (isWaitingTogether) {
            togetherHeaderHtml = `
                <div class="mp-together-stage">
                    <div class="mp-together-pair-box">
                        <div class="mp-together-avatars is-waiting">
                            <div class="mp-together-ava">${coverImgTag(p.userAvatar || DEFAULT_COVER)}</div>
                            <div class="mp-tog-wait-placeholder">${SVG.waitDots}</div>
                        </div>
                    </div>
                    <div class="mp-together-status">等待好友加入中...</div>
                </div>
            `;
        } else if (isActiveTogether && partner) {
            const statusText = getTogetherDistanceSubtitle(partner, ui.together.activeRecordId, isChatTab);
            togetherHeaderHtml = `
                <div class="mp-together-stage">
                    <div class="mp-together-pair-box">
                        <span class="mp-cord-left">${SVG.cordLeft}</span>
                        <div class="mp-together-avatars">
                            <div class="mp-together-ava">${coverImgTag(p.userAvatar || DEFAULT_COVER)}</div>
                            <div class="mp-together-ava">${coverImgTag(partner.avatar || DEFAULT_COVER)}</div>
                        </div>
                        <span class="mp-cord-right">${SVG.cordRight}</span>
                    </div>
                    <div class="mp-together-status">${e(statusText)}</div>
                </div>
            `;
        }

        const topRightHtml = isAnyTogether
            ? `<button type="button" class="mp-top-btn" data-act="toggle-player-menu" aria-label="更多">${SVG.twoDotsV}</button>`
            : `<button type="button" class="mp-top-btn" data-act="open-share-sheet" aria-label="分享">${SVG.shareArc}</button>`;

        const popoverHtml = (isAnyTogether && ui.playerMenuOpen) ? `
            <div class="mp-popover-backdrop" data-act="close-player-menu"></div>
            <div class="mp-popover-menu">
                <button type="button" class="mp-popover-item" data-act="open-together-records">${SVG.history}<span>查看记录</span></button>
                <button type="button" class="mp-popover-item" data-act="invite-another-together">${SVG.inviteUser}<span>邀请别人一起听</span></button>
                <button type="button" class="mp-popover-item" data-act="open-share-sheet">${SVG.shareArc}<span>分享歌曲</span></button>
                <button type="button" class="mp-popover-item" data-act="open-player-bg-sheet">${SVG.imageIcon}<span>听歌背景设置</span></button>
                <button type="button" class="mp-popover-item" data-act="end-together">${SVG.exitDoor}<span>退出一起听</span></button>
            </div>
        ` : '';

        const togBottomSwitcherHtml = isActiveTogether ? `
            <div class="mp-tog-bottom-bar">
                <div class="mp-tog-pill-switch">
                    <button type="button" class="mp-tog-pill-btn" data-tog-subtab="music" data-active="${!isChatTab ? '1' : '0'}" aria-label="听歌界面">${SVG.musicNote}</button>
                    <button type="button" class="mp-tog-pill-btn" data-tog-subtab="chat" data-active="${isChatTab ? '1' : '0'}" aria-label="互动聊天">${SVG.chatBubble}</button>
                </div>
            </div>
        ` : '';

        // ── 分支 A：一起听独立聊天页面 ──
        if (isActiveTogether && isChatTab && partner) {
            const chatList = ui.together.sessionMessages || [];
            const msgsHtml = chatList.length
                ? renderTogetherMessageListWithTime(chatList, p.userAvatar || DEFAULT_COVER, partner.avatar || DEFAULT_COVER, false)
                : '<div style="text-align:center;padding:36px 0;color:rgba(255,255,255,0.45);font-size:12.5px;">输入消息按回车发送，点击「回复」调用对方回应</div>';

            const stickers = ui.stickerOpen ? getAvailableChatStickers() : [];
            const stickerDrawerHtml = ui.stickerOpen ? `
                <div class="mp-sticker-drawer">
                    ${stickers.length
                        ? `<div class="mp-sticker-grid">${stickers.map(st => `<button type="button" class="mp-sticker-item" data-send-tog-sticker="${e(st.url)}"><img src="${e(st.url)}" referrerpolicy="no-referrer" alt=""></button>`).join('')}</div>`
                        : '<div style="text-align:center;padding:48px 0;color:rgba(255,255,255,0.55);font-size:12px;">聊天页面暂未收藏表情包</div>'}
                </div>
            ` : '';

            return `
                <div class="music-player mp-lumen ${animClass}" style="${playerStyle}">
                    ${customBgLayerHtml}
                    <div class="mp-top">
                        <button type="button" class="mp-top-btn" data-act="close-player" aria-label="收起">${SVG.down}</button>
                        <div class="mp-top-center"></div>
                        ${topRightHtml}
                    </div>
                    ${popoverHtml}
                    ${togetherHeaderHtml}
                    <div class="mp-tog-chat-wrap">
                        <div class="mp-tog-mini-header">
                            <div class="mp-meta-left">
                                <div class="mp-song-name" style="font-size:17px;">${e(cur.name)}</div>
                                <div class="mp-song-sub">${e(cur.artist)}</div>
                            </div>
                            <div class="mp-meta-actions">
                                <button type="button" class="mp-meta-btn" data-act="toggle-like-cur" aria-label="喜欢">${isLiked ? SVG.heartFill : SVG.heart}</button>
                                <button type="button" class="mp-meta-btn" data-act="open-queue" aria-label="播放列表">${SVG.queue}</button>
                            </div>
                        </div>
                        <div class="mp-tog-chat-scroll" id="ovo-tog-chat-scroll">${msgsHtml}</div>
                        <div class="mp-tog-input-row">
                            <div class="mp-tog-input-pill">
                                <input id="ovo-tog-chat-inp" type="text" placeholder="请输入消息内容" autocomplete="off" ${ui.together.busy ? 'disabled' : ''}>
                                <button type="button" class="mp-tog-emoji-btn" data-act="toggle-tog-sticker" aria-label="表情包">${SVG.smiley}</button>
                            </div>
                            <button type="button" class="mp-tog-reply-btn" data-act="reply-tog-api" ${ui.together.busy ? 'disabled' : ''}>${ui.together.busy ? '…' : '回复'}</button>
                        </div>
                        ${stickerDrawerHtml}
                    </div>
                    ${togBottomSwitcherHtml}
                </div>
            `;
        }

        // ── 分支 B：黑胶 / 歌词听歌页面 ──
        const lyrics = MusicPlayer.state.lyric;
        let activeLrcIdx = -1;
        for (let i = 0; i < lyrics.length; i++) {
            if (lyrics[i].time <= pos + MusicPlayer.state.lyricOffset) activeLrcIdx = i;
            else break;
        }
        const targetLine = (ui.lyricTargetIdx >= 0 && lyrics[ui.lyricTargetIdx]) ? lyrics[ui.lyricTargetIdx] : null;
        const guideHtml = (ui.lyricScrolling && targetLine) ? `
            <div class="mp-lyric-seek-guide">
                <span class="mp-lyric-seek-time">${fmtDuration(targetLine.time)}</span>
                <span class="mp-lyric-seek-line"></span>
                <button type="button" class="mp-lyric-seek-play" data-seek-lrc="${targetLine.time}" aria-label="从此处播放">${SVG.play}</button>
            </div>
        ` : '';

        const quickStickers = ui.quickStickerOpen ? getAvailableChatStickers() : [];
        const quickInputOverlayHtml = (isActiveTogether && ui.quickInputOpen) ? `
            <div class="mp-quick-input-overlay" id="ovo-quick-input-ov">
                <div class="mp-quick-input-sheet">
                    <div class="mp-quick-bar-row">
                        <div class="mp-quick-pill">
                            <input id="ovo-quick-chat-inp" type="text" placeholder="请输入消息内容" autocomplete="off" ${ui.together.busy ? 'disabled' : ''}>
                            <button type="button" class="mp-tog-emoji-btn" data-act="toggle-quick-sticker" aria-label="表情包">${SVG.smiley}</button>
                        </div>
                        <button type="button" class="mp-tog-reply-btn" data-act="reply-quick-api" ${ui.together.busy ? 'disabled' : ''}>${ui.together.busy ? '…' : '回复'}</button>
                    </div>
                    ${ui.quickStickerOpen ? `
                        <div class="mp-quick-sticker-panel">
                            ${quickStickers.length
                                ? `<div class="mp-sticker-grid">${quickStickers.map(st => `<button type="button" class="mp-sticker-item" data-send-quick-sticker="${e(st.url)}"><img src="${e(st.url)}" referrerpolicy="no-referrer" alt=""></button>`).join('')}</div>`
                                : '<div style="text-align:center;padding:48px 0;color:rgba(255,255,255,0.55);font-size:12px;">聊天页面暂未收藏表情包</div>'}
                        </div>
                    ` : ''}
                </div>
            </div>
        ` : '';

        const hideMetaInLyrics = isActiveTogether && ui.playerMode === 'lyrics';

        return `
            <div class="music-player mp-lumen ${animClass}" style="${playerStyle}">
                ${customBgLayerHtml}
                <div class="mp-top">
                    <button type="button" class="mp-top-btn" data-act="close-player" aria-label="收起">${SVG.down}</button>
                    <div class="mp-top-center"></div>
                    ${topRightHtml}
                </div>
                ${popoverHtml}
                ${togetherHeaderHtml}
                <div id="ovo-tog-bubbles-mount">${buildTogetherBubblesInnerHtml()}</div>
                <div class="mp-body">
                    <div class="mp-vinyl-stage" id="ovo-stage-vinyl" ${ui.playerMode === 'lyrics' ? 'hidden' : ''} data-act="toggle-vinyl-lyrics">
                        <div class="mp-vinyl-ring">
                            <div class="mp-vinyl-disc" data-spinning="${isPlaying ? '1' : '0'}">
                                <div class="mp-vinyl-cover">
                                    ${coverImgTag(cur.cover || DEFAULT_COVER)}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="mp-lyrics-wrap" id="ovo-stage-lyrics" ${ui.playerMode !== 'lyrics' ? 'hidden' : ''}>
                        ${guideHtml}
                        <div class="mp-lyrics" id="ovo-lumen-lyrics">
                            ${lyrics.length
                                ? lyrics.map((l, i) => `<div class="mp-lyric-line" ${i === activeLrcIdx ? 'data-active="1"' : ''} data-lrc-idx="${i}">${e(l.text)}</div>`).join('')
                                : `<div style="text-align:center;padding-top:90px;color:rgba(255,255,255,0.45);font-size:14px;">${e(MusicPlayer.state.lyricText || '纯音乐 / 暂未获取到歌词')}</div>`}
                        </div>
                    </div>
                </div>
                <div class="mp-meta-row ${hideMetaInLyrics ? 'lyrics-hide-meta' : ''}" id="ovo-mp-meta-row">
                    <div class="mp-meta-left">
                        <div class="mp-song-name">${e(cur.name)}</div>
                        <div class="mp-song-sub">${e(cur.artist)}</div>
                    </div>
                    <div class="mp-meta-actions">
                        ${isActiveTogether ? `<button type="button" class="mp-tog-quick-btn" data-act="open-quick-input" aria-label="发消息">${SVG.quickChatBubble}</button>` : ''}
                        <button type="button" class="mp-meta-btn" id="ovo-player-heart-btn" data-act="toggle-like-cur" aria-label="喜欢">${isLiked ? SVG.heartFill : SVG.heart}</button>
                    </div>
                </div>
                <div class="mp-progress-area">
                    <div class="mp-slider-track" id="ovo-progress-slider">
                        <div class="mp-slider-rail">
                            <div class="mp-slider-fill" id="ovo-progress-fill" style="width:${pct}%"></div>
                            <div class="mp-slider-thumb" id="ovo-progress-thumb" style="left:${pct}%"></div>
                        </div>
                    </div>
                    <div class="mp-times">
                        <span id="ovo-p-cur">${fmtDuration(pos)}</span>
                        <span id="ovo-p-dur">${fmtDuration(dur)}</span>
                    </div>
                </div>
                <div class="mp-controls ${!isActiveTogether ? 'no-tog-bar' : ''}">
                    <button type="button" class="mp-ctrl-side" id="ovo-play-mode-btn" data-act="toggle-play-mode" aria-label="切换播放模式">
                        ${isRepeatOne ? SVG.repeatOne : SVG.repeatOrder}
                    </button>
                    <button type="button" class="mp-ctrl-side" data-act="prev-song" aria-label="上一首">${SVG.prev}</button>
                    <button type="button" class="mp-ctrl-play" data-act="toggle-play" aria-label="播放或暂停">${isPlaying ? SVG.pauseBig : SVG.playBig}</button>
                    <button type="button" class="mp-ctrl-side" data-act="next-song" aria-label="下一首">${SVG.next}</button>
                    <button type="button" class="mp-ctrl-side" data-act="open-queue" aria-label="播放列表">${SVG.queue}</button>
                </div>
                ${togBottomSwitcherHtml}
                ${quickInputOverlayHtml}
            </div>
        `;
    }

    // ── Render: 5. 一起听记录页面 ──
    function renderTogetherRecordsSubView() {
        const p = db.musicProfile;
        const records = Array.isArray(p.togetherHistory) ? p.togetherHistory : [];

        const byChar = new Map();
        records.forEach(r => {
            const cid = r.charId || r.charName;
            const prev = byChar.get(cid) || {
                charId: r.charId,
                charName: r.charName,
                charAvatar: r.charAvatar,
                totalSec: 0,
                songSet: new Set()
            };
            prev.totalSec += Number(r.durationSec) || 0;
            (r.songKeys || []).forEach(k => prev.songSet.add(k));
            byChar.set(cid, prev);
        });
        const topPartner = [...byChar.values()].sort((a, b) => b.totalSec - a.totalSec)[0] || null;

        const topCardHtml = topPartner ? `
            <div>
                <div style="font-size:15px;font-weight:700;margin-bottom:10px;">和Ta最常一起听</div>
                <div class="mtog-top-card" data-view-tog-chat="${e(topPartner.charId)}">
                    <div class="mtog-pair-wrap">
                        <div class="mtog-pair-ava">${coverImgTag(p.userAvatar || DEFAULT_COVER)}</div>
                        <div class="mtog-pair-ava">${coverImgTag(topPartner.charAvatar || DEFAULT_COVER)}</div>
                    </div>
                    <div class="mtog-top-info">
                        <div class="mtog-top-title">你和${e(topPartner.charName)}</div>
                        <div class="mtog-top-metrics">
                            <div>
                                <div class="mtog-metric-lbl">陪伴彼此</div>
                                <div class="mtog-metric-val">${formatListenDurationLabel(topPartner.totalSec)}</div>
                            </div>
                            <div>
                                <div class="mtog-metric-lbl">一起听过</div>
                                <div class="mtog-metric-val">${topPartner.songSet.size}首歌曲</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        ` : '';

        const groups = new Map();
        records.forEach(r => {
            const label = formatHistoryDateGroup(r.startedAt || Date.now());
            if (!groups.has(label)) groups.set(label, []);
            groups.get(label).push(r);
        });

        const historyListHtml = records.length ? [...groups.entries()].map(([dateLabel, items]) => `
            <div>
                <div class="mtog-hist-group-date">${e(dateLabel)}</div>
                ${items.map(r => {
                    const liveChar = (db.characters || []).find(x => x.id === r.charId);
                    const cname = liveChar ? (liveChar.remarkName || liveChar.realName || liveChar.name) : r.charName;
                    const cava = liveChar ? (liveChar.avatar || r.charAvatar) : r.charAvatar;
                    const durText = formatListenDurationLabel(r.durationSec);
                    const songCount = Array.isArray(r.songKeys) ? r.songKeys.length : 0;
                    return `
                        <div class="mtog-hist-card" data-view-tog-chat="${e(r.charId)}">
                            <div class="mtog-hist-ava">${coverImgTag(cava || DEFAULT_COVER)}</div>
                            <div class="mtog-hist-info">
                                <div class="mtog-hist-name">${e(cname)}</div>
                                <div class="mtog-hist-sub">${formatTimeHM(r.startedAt)} | 听了${durText}, ${songCount}首歌</div>
                            </div>
                            ${ui.recordsManage
                                ? `<button type="button" class="mtog-del-btn" data-del-tog-rec="${e(r.id)}" aria-label="删除记录">${SVG.trash}</button>`
                                : `<button type="button" class="mtog-invite-pill" data-reinvite-char="${e(r.charId)}">邀请</button>`}
                        </div>
                    `;
                }).join('')}
            </div>
        `).join('') : '<div style="text-align:center;padding:48px 0;color:var(--c-music-accent);font-size:13px;">还没有一起听记录，去播放页邀请角色一起听吧</div>';

        return `
            <div class="mtog-rec-page">
                <header class="music-header">
                    <div class="music-header-left">
                        <button type="button" class="music-header-action" data-act="close-subview" aria-label="返回">${SVG.back}</button>
                    </div>
                    <div class="music-header-title">一起听记录</div>
                    <div class="music-header-right"></div>
                </header>
                <div class="mtog-rec-scroll">
                    ${topCardHtml}
                    <div>
                        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
                            <span style="font-size:15px;font-weight:700;">一起听历史</span>
                            ${records.length ? `<button type="button" class="music-clear-link" data-act="toggle-records-manage">${ui.recordsManage ? '完成' : '整理'}</button>` : ''}
                        </div>
                        ${historyListHtml}
                    </div>
                </div>
            </div>
        `;
    }

    // ── Render: 6. 查看某个角色的一起听历史聊天记录（带时间标签） ──
    function renderTogetherHistoryDetailSubView() {
        const p = db.musicProfile;
        const cid = ui.historyDetailCharId;
        const partner = (db.characters || []).find(x => x.id === cid);
        const recFallback = (p.togetherHistory || []).find(r => r.charId === cid);
        const cname = partner ? (partner.remarkName || partner.realName || partner.name) : (recFallback?.charName || '一起听记录');
        const cava = partner ? (partner.avatar || recFallback?.charAvatar) : (recFallback?.charAvatar || DEFAULT_COVER);
        const chatList = (p.togetherChats && p.togetherChats[cid]) || [];

        const listHtml = chatList.length
            ? renderTogetherMessageListWithTime(chatList, p.userAvatar || DEFAULT_COVER, cava, true)
            : '<div style="text-align:center;padding:48px 0;color:var(--c-music-accent);font-size:13px;">暂无与该角色的一起听聊天记录</div>';

        return `
            <div class="mtog-rec-page" style="z-index:78;">
                <header class="music-header">
                    <div class="music-header-left">
                        <button type="button" class="music-header-action" data-act="back-to-records" aria-label="返回">${SVG.back}</button>
                    </div>
                    <div class="music-header-title">与 ${e(cname)} 的聊天记录</div>
                    <div class="music-header-right"></div>
                </header>
                <div class="mtog-rec-scroll">${listHtml}</div>
            </div>
        `;
    }

    function buildQueueSheetHtml() {
        const qKeys = libData().queue;
        const curKey = MusicPlayer.current()?.key;
        return {
            title: `播放队列 (${qKeys.length})`,
            body: qKeys.map(k => findTrack(k)).filter(Boolean).map(t => renderTrackRow(t, { curKey })).join('') || '<div style="text-align:center;padding:20px;color:var(--c-music-accent);">队列为空</div>'
        };
    }

    function openSheet(title, bodyHtml, type = '') {
        ui.sheetType = type;
        ui.sheetHtml = `
            <div class="music-sheet-overlay" id="ovo-sheet-ov">
                <div class="music-sheet-box">
                    <div class="music-sheet-handle"></div>
                    <div class="music-sheet-head">
                        <h3>${e(title)}</h3>
                        <button type="button" class="music-header-action" data-act="close-sheet">${SVG.close}</button>
                    </div>
                    <div class="music-sheet-body">${bodyHtml}</div>
                </div>
            </div>
        `;
        renderApp();
    }

    function closeSheet() {
        ui.sheetType = '';
        ui.sheetHtml = '';
        musicKbHeight = 0;
        renderApp();
    }

    function openPlayerBgSheet() {
        const p = db.musicProfile;
        const mode = p.playerBgMode || 'cover';
        const blurVal = Math.max(0, Math.min(30, Number(p.playerBgBlur) || 0));
        openSheet('听歌页面背景', `
            <div style="font-size:12px;color:var(--c-music-accent);">背景模式</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button type="button" class="music-opt-row" style="justify-content:center;font-weight:${mode === 'cover' ? '700' : '400'};" data-set-pbg-mode="cover">跟随歌曲封面色</button>
                <button type="button" class="music-opt-row" style="justify-content:center;font-weight:${mode === 'custom' ? '700' : '400'};" data-set-pbg-mode="custom">自定义背景图片</button>
            </div>
            <div style="font-size:12px;color:var(--c-music-accent);margin-top:4px;">自定义背景图链接 URL</div>
            <input id="pbg-custom-url" class="music-field" value="${e(p.playerCustomBg || '')}" placeholder="https://...">
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--c-music-accent);margin-top:4px;">
                <span>背景模糊程度</span>
                <span id="pbg-blur-label">${blurVal}px</span>
            </div>
            <input id="pbg-blur-range" class="music-range" type="range" min="0" max="30" value="${blurVal}">
            <button type="button" class="music-primary-btn" data-act="save-player-bg">保存背景设置</button>
        `);
    }

    // ── 选择分享到谁谁的动态（支持多选 + 确认发送） ──
    function renderShareMomentTargetPickerHtml() {
        const chars = Array.isArray(db.characters) ? db.characters : [];
        const selectedSet = new Set(ui.shareMomSelectedIds || []);
        const allSelected = chars.length > 0 && chars.every(c => selectedSet.has(c.id));

        const rowsHtml = chars.length ? chars.map(c => {
            const checked = selectedSet.has(c.id);
            const nm = c.remarkName || c.realName || c.name || '好友';
            return `
                <button type="button" class="music-opt-row" data-toggle-mom-char="${e(c.id)}" style="justify-content:space-between;">
                    <span style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
                        ${coverImgTag(c.avatar || DEFAULT_COVER, '', 'width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0;')}
                        <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e(nm)}</span>
                    </span>
                    <span style="font-size:15px;font-weight:700;color:${checked ? 'var(--c-music-primary)' : 'var(--c-music-accent)'};">${checked ? '✓' : '○'}</span>
                </button>
            `;
        }).join('') : '<div style="font-size:12px;color:var(--c-music-accent);padding:8px 0;">通讯录暂无角色，可直接确认发布动态</div>';

        return `
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--c-music-accent);">
                <span>选择提醒并分享给谁看（可多选）</span>
                ${chars.length ? `<button type="button" class="music-clear-link" data-act="toggle-mom-select-all">${allSelected ? '取消全选' : '全选'}</button>` : ''}
            </div>
            ${rowsHtml}
            <button type="button" class="music-primary-btn" data-act="confirm-share-moment">确认发送</button>
        `;
    }

    function openShareMomentTargetModal(trackKey) {
        const t = findTrack(trackKey);
        if (!t) return;
        const chars = Array.isArray(db.characters) ? db.characters : [];
        ui.shareMomTrackKey = t.key;
        ui.shareMomSelectedIds = chars.map(c => c.id);
        openSheet(`分享《${t.name}》到动态`, renderShareMomentTargetPickerHtml());
    }

    function openShareAndTogetherSheet(t) {
        if (!t) return showToastMsg('请先选择一首歌曲');
        const chars = Array.isArray(db.characters) ? db.characters : [];
        const inviteRows = chars.map(c => `
            <button type="button" class="music-opt-row" data-invite-char="${e(c.id)}">
                ${coverImgTag(c.avatar || DEFAULT_COVER, '', 'width:36px;height:36px;border-radius:50%;object-fit:cover;flex-shrink:0;')}
                <span style="flex:1;font-weight:600;">邀请 ${e(c.remarkName || c.realName || c.name)} 一起听</span>
            </button>
        `).join('');

        const chatShareRows = chars.map(c => `
            <button type="button" class="music-opt-row" data-share-to-cid="${e(c.id)}" data-share-key="${e(t.key)}">
                ${coverImgTag(c.avatar || DEFAULT_COVER, '', 'width:36px;height:36px;border-radius:50%;object-fit:cover;flex-shrink:0;')}
                <span style="flex:1;font-weight:600;">分享歌曲给 ${e(c.remarkName || c.realName || c.name)}</span>
            </button>
        `).join('');

        openSheet(`分享《${t.name}》`, `
            <div style="font-size:12px;color:var(--c-music-accent);">邀请一起听</div>
            ${inviteRows || '<div style="font-size:12px;color:var(--c-music-accent);padding:4px 0;">通讯录暂无角色</div>'}
            <div style="font-size:12px;color:var(--c-music-accent);margin-top:6px;">分享歌曲</div>
            ${chatShareRows}
        `);
    }

    function openInviteTogetherSheet() {
        const chars = Array.isArray(db.characters) ? db.characters : [];
        const rows = chars.length ? chars.map(c => `
            <button type="button" class="music-opt-row" data-invite-char="${e(c.id)}">
                ${coverImgTag(c.avatar || DEFAULT_COVER, '', 'width:38px;height:38px;border-radius:50%;object-fit:cover;flex-shrink:0;')}
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;">${e(c.remarkName || c.realName || c.name)}</div>
                    <div style="font-size:11px;color:var(--c-music-accent);">邀请一起听当前歌曲</div>
                </div>
            </button>
        `).join('') : '<div style="text-align:center;padding:24px 0;color:var(--c-music-accent);font-size:13px;">通讯录暂无角色</div>';
        openSheet('邀请一起听', rows);
    }

    function openEditProfileSheet() {
        const p = db.musicProfile;
        const blurVal = Math.max(0, Math.min(30, Number(p.bgBlur) || 0));
        openSheet('编辑主页资料', `
            <div style="font-size:12px;color:var(--c-music-accent);">我的网名</div>
            <input id="prof-unick" class="music-field" value="${e(p.userNickname)}" placeholder="输入网名">
            <div style="font-size:12px;color:var(--c-music-accent);">个性签名</div>
            <input id="prof-sig" class="music-field" value="${e(p.signature)}" placeholder="生きた証は眠る">
            <div style="font-size:12px;color:var(--c-music-accent);">头像链接 URL</div>
            <input id="prof-uava" class="music-field" value="${e(p.userAvatar)}" placeholder="https://...">
            <div style="font-size:12px;color:var(--c-music-accent);">主页背景图片 URL</div>
            <input id="prof-bg" class="music-field" value="${e(p.bgImage)}" placeholder="https://...">
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--c-music-accent);">
                <span>背景模糊程度</span>
                <span id="prof-blur-label">${blurVal}px</span>
            </div>
            <input id="prof-blur-range" class="music-range" type="range" min="0" max="30" value="${blurVal}">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                    <div style="font-size:11px;color:var(--c-music-accent);margin-bottom:4px;">听歌数</div>
                    <input id="prof-play" type="number" class="music-field" value="${e(p.playCount)}">
                </div>
                <div>
                    <div style="font-size:11px;color:var(--c-music-accent);margin-bottom:4px;">等级 (Lv.)</div>
                    <input id="prof-lv" type="number" class="music-field" value="${e(p.level)}">
                </div>
                <div>
                    <div style="font-size:11px;color:var(--c-music-accent);margin-bottom:4px;">关注数</div>
                    <input id="prof-fol" type="number" class="music-field" value="${e(p.following)}">
                </div>
                <div>
                    <div style="font-size:11px;color:var(--c-music-accent);margin-bottom:4px;">粉丝数</div>
                    <input id="prof-fan" type="number" class="music-field" value="${e(p.followers)}">
                </div>
            </div>
            <button type="button" class="music-primary-btn" data-act="save-profile">保存资料</button>
        `);
    }

    function openEditDetailMetaSheet() {
        const info = ui.detailData;
        if (!info) return;
        const matched = libData().playlists.find(p => (info.playlistId && p.id === info.playlistId) || (info.sourceId && p.sourceId === info.sourceId));
        const curName = matched ? matched.name : info.name;
        const curCover = matched ? matched.cover : info.cover;

        openSheet('自定义歌单信息', `
            <div style="font-size:12px;color:var(--c-music-accent);">歌单名称</div>
            <input id="dt-edit-name" class="music-field" value="${e(curName)}" placeholder="输入歌单名称">
            <div style="font-size:12px;color:var(--c-music-accent);">歌单封面链接 https://...</div>
            <input id="dt-edit-cover" class="music-field" value="${e(curCover)}" placeholder="https://...">
            <button type="button" class="music-primary-btn" data-act="save-detail-meta">保存修改</button>
        `);
    }

    function openSettingsSheet() {
        const s = db.musicSettings;
        const mode = s.themeMode || 'auto';
        openSheet('音乐设置', `
            <div style="font-size:12px;color:var(--c-music-accent);">日夜间外观模式</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                <button type="button" class="music-opt-row" style="justify-content:center;font-weight:${mode === 'auto' ? '700' : '400'};" data-set-theme="auto">跟随系统</button>
                <button type="button" class="music-opt-row" style="justify-content:center;font-weight:${mode === 'light' ? '700' : '400'};" data-set-theme="light">日间白昼</button>
                <button type="button" class="music-opt-row" style="justify-content:center;font-weight:${mode === 'dark' ? '700' : '400'};" data-set-theme="dark">夜间暗色</button>
            </div>
            <button type="button" class="music-opt-row" data-act="edit-profile">主页背景图片与模糊程度设置</button>
            <button type="button" class="music-opt-row" data-act="open-player-bg-sheet">听歌页面背景（跟随封面 / 自定义图片与模糊度）</button>
            <div style="font-size:12px;color:var(--c-music-accent);">默认解析线路（免费直链）</div>
            <select id="set-provider" class="music-field">
                ${MusicProviders.all().map(pr => `<option value="${e(pr.id)}" ${pr.id === s.provider ? 'selected' : ''}>${e(pr.name)}</option>`).join('')}
            </select>
            <div style="font-size:12px;color:var(--c-music-accent);">优先音质</div>
            <select id="set-quality" class="music-field">
                <option value="128" ${s.quality === 128 ? 'selected' : ''}>标准 128 kbps</option>
                <option value="320" ${s.quality === 320 ? 'selected' : ''}>高品质 320 kbps</option>
                <option value="999" ${s.quality >= 740 ? 'selected' : ''}>无损音质（可用时）</option>
            </select>
            <button type="button" class="music-opt-row" data-act="import-link-modal">通过网易云 / QQ 音乐链接导入歌单</button>
            <button type="button" class="music-opt-row" data-act="import-local-files">导入本地音频 (可同时选 .mp3 / .flac / .lrc / 封面图)</button>
            <button type="button" class="music-opt-row" data-act="export-json">导出音乐库备份 (.json)</button>
        `);
    }

    function syncLyricsAutoScroll(forceInstant = false) {
        if (!ui.playerOpen || ui.playerMode !== 'lyrics' || ui.lyricScrolling) return;
        if (!forceInstant && Date.now() < ui.lyricSeekLockUntil) return;
        const box = document.getElementById('ovo-lumen-lyrics');
        if (!box || box.clientHeight <= 0) return;
        const active = box.querySelector('.mp-lyric-line[data-active]');
        if (!active) return;
        const boxRect = box.getBoundingClientRect();
        const actRect = active.getBoundingClientRect();
        const delta = (actRect.top + actRect.height / 2) - (boxRect.top + boxRect.height / 2);
        const targetTop = Math.max(0, box.scrollTop + delta);
        if (forceInstant) {
            box.scrollTop = targetTop;
        } else {
            box.scrollTo({ top: targetTop, behavior: 'smooth' });
        }
    }

    function toggleVinylLyricsInPlace() {
        ui.lyricScrolling = false;
        ui.lyricTargetIdx = -1;
        screenEl.querySelector('.mp-lyric-seek-guide')?.remove();
        ui.playerMode = ui.playerMode === 'lyrics' ? 'vinyl' : 'lyrics';
        const vinylStage = document.getElementById('ovo-stage-vinyl');
        const lyricsStage = document.getElementById('ovo-stage-lyrics');
        const metaRow = document.getElementById('ovo-mp-meta-row');
        const isActiveTogether = !!(ui.together && ui.together.status === 'active');

        if (metaRow) {
            metaRow.classList.toggle('lyrics-hide-meta', isActiveTogether && ui.playerMode === 'lyrics');
        }
        if (vinylStage && lyricsStage) {
            vinylStage.hidden = ui.playerMode === 'lyrics';
            lyricsStage.hidden = ui.playerMode !== 'lyrics';
            if (ui.playerMode === 'lyrics') {
                syncLyricsAutoScroll(true);
            }
        } else {
            renderApp();
        }
    }

    function syncPlaybackDomInPlace() {
        if (!screenEl) return;
        const cur = MusicPlayer.current();
        const isPlaying = ['playing', 'buffering'].includes(MusicPlayer.state.status);
        const disc = screenEl.querySelector('.mp-vinyl-disc');
        if (disc) disc.setAttribute('data-spinning', isPlaying ? '1' : '0');

        const covUrl = (cur && cur.cover) || DEFAULT_COVER;
        const vinylCoverImg = screenEl.querySelector('.mp-vinyl-cover img');
        if (vinylCoverImg && vinylCoverImg.getAttribute('src') !== covUrl) {
            vinylCoverImg.src = covUrl;
        }
        const pillCoverImg = screenEl.querySelector('.music-pill-vinyl img');
        if (pillCoverImg && pillCoverImg.getAttribute('src') !== covUrl) {
            pillCoverImg.src = covUrl;
        }

        const pillVinyl = screenEl.querySelector('.music-pill-vinyl');
        if (pillVinyl) pillVinyl.setAttribute('data-playing', isPlaying ? '1' : '0');

        const bigPlayBtn = screenEl.querySelector('.mp-ctrl-play[data-act="toggle-play"]');
        if (bigPlayBtn) bigPlayBtn.innerHTML = isPlaying ? SVG.pauseBig : SVG.playBig;

        const pillPlayIcon = document.getElementById('ovo-pill-play-icon');
        if (pillPlayIcon) pillPlayIcon.innerHTML = isPlaying ? SVG.pausePill : SVG.playPill;

        syncActiveSongHighlight();
    }

    function renderApp() {
        if (!screenEl) return;
        applyAutoTheme();
        const hasNowBar = !!MusicPlayer.current();

        if (ui.sheetType === 'queue' && ui.sheetHtml) {
            const qData = buildQueueSheetHtml();
            ui.sheetHtml = `
                <div class="music-sheet-overlay" id="ovo-sheet-ov">
                    <div class="music-sheet-box">
                        <div class="music-sheet-handle"></div>
                        <div class="music-sheet-head">
                            <h3>${e(qData.title)}</h3>
                            <button type="button" class="music-header-action" data-act="close-sheet">${SVG.close}</button>
                        </div>
                        <div class="music-sheet-body">${qData.body}</div>
                    </div>
                </div>
            `;
        }

        let mainHtml = '';
        if (ui.subView === 'search') mainHtml = renderSearchSubView();
        else if (ui.subView === 'detail') mainHtml = renderDetailSubView();
        else if (ui.tab === 'mine') mainHtml = renderMinePage();
        else mainHtml = renderRecommendPage();

        screenEl.innerHTML = `
            <div class="music-app" ${hasNowBar ? 'data-nowbar="1"' : ''}>
                ${mainHtml}
                ${renderBottomDock()}
                ${renderFullPlayer()}
                ${ui.subView === 'togetherRecords' ? renderTogetherRecordsSubView() : ''}
                ${ui.subView === 'togetherHistoryDetail' ? renderTogetherHistoryDetailSubView() : ''}
                ${ui.sheetHtml}
            </div>
        `;
        renderFloatBall();
        bindDynamicScrollHandlers();
        syncLyricsAutoScroll(true);
        applyMusicKeyboardOffset(musicKbHeight);
        const chatBox = document.getElementById('ovo-tog-chat-scroll');
        if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
    }

    function renderFloatBall() {
        if (!floatEl) return;
        const cur = MusicPlayer.current();
        const isPlaying = ['playing', 'buffering'].includes(MusicPlayer.state.status);
        const visible = !!ui.hasEnteredMusic && !!cur && !screenEl.classList.contains('active') && ['playing', 'paused', 'buffering', 'loading', 'error'].includes(MusicPlayer.state.status);
        if (!visible) {
            floatEl.hidden = true;
            floatEl.style.display = 'none';
            floatEl.innerHTML = '';
            return;
        }
        floatEl.hidden = false;
        floatEl.style.display = 'flex';
        floatEl.innerHTML = `
            <div class="music-float-cover-wrap" ${isPlaying ? 'data-playing="1"' : ''}>
                ${coverImgTag(cur.cover || DEFAULT_COVER)}
            </div>
            <span class="music-float-title" style="max-width:92px;font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e(cur.name)}</span>
            <button type="button" class="music-float-close-btn" data-float-close="1" aria-label="关闭音乐">${SVG.closeMini}</button>
        `;
    }

    function bindFloatBallDrag(el) {
        let startX = 0, startY = 0, origLeft = 0, origTop = 0, moved = false, active = false;
        const onStart = (cx, cy) => {
            const rect = el.getBoundingClientRect();
            startX = cx;
            startY = cy;
            origLeft = rect.left;
            origTop = rect.top;
            moved = false;
            active = true;
        };
        const onMove = (cx, cy, ev) => {
            if (!active) return;
            const dx = cx - startX, dy = cy - startY;
            if (!moved && Math.hypot(dx, dy) < 6) return;
            moved = true;
            if (ev && ev.cancelable) ev.preventDefault();
            const maxX = Math.max(0, window.innerWidth - el.offsetWidth);
            const maxY = Math.max(0, window.innerHeight - el.offsetHeight);
            const nx = Math.max(0, Math.min(maxX, origLeft + dx));
            const ny = Math.max(24, Math.min(maxY - 24, origTop + dy));
            el.style.left = `${nx}px`;
            el.style.top = `${ny}px`;
            el.style.right = 'auto';
            el.style.bottom = 'auto';
        };
        const onEnd = () => {
            if (!active) return;
            active = false;
            if (moved) {
                setTimeout(() => { moved = false; }, 60);
            }
        };

        el.addEventListener('touchstart', ev => {
            if (ev.touches.length === 1) onStart(ev.touches[0].clientX, ev.touches[0].clientY);
        }, { passive: true });
        el.addEventListener('touchmove', ev => {
            if (ev.touches.length === 1) onMove(ev.touches[0].clientX, ev.touches[0].clientY, ev);
        }, { passive: false });
        el.addEventListener('touchend', onEnd);

        el.addEventListener('click', ev => {
            if (moved) return;
            if (ev.target.closest('[data-float-close]')) {
                ev.stopPropagation();
                MusicPlayer.stop();
                return;
            }
            initMusicModule();
            ui.hasEnteredMusic = true;
            screenEl.classList.add('active');
            if (MusicPlayer.current()) {
                ui.playerOpen = true;
                ui.playerAnimateIn = true;
                ui.playerMode = 'vinyl';
            }
            renderApp();
        });
    }

    function bindDynamicScrollHandlers() {
        const recScroll = document.getElementById('ovo-rec-scroll');
        const ptrBar = document.getElementById('ovo-ptr-bar');
        const ptrText = document.getElementById('ovo-ptr-text');
        if (recScroll && ptrBar) {
            let startY = 0, pulling = false, pullDist = 0;
            recScroll.addEventListener('touchstart', ev => {
                if (recScroll.scrollTop <= 0 && !ui.ptrRefreshing) {
                    startY = ev.touches[0].clientY;
                    pulling = true;
                    pullDist = 0;
                }
            }, { passive: true });
            recScroll.addEventListener('touchmove', ev => {
                if (!pulling) return;
                const dy = ev.touches[0].clientY - startY;
                if (dy > 32 && recScroll.scrollTop <= 0) {
                    pullDist = Math.min(96, (dy - 32) * 0.45);
                    ptrBar.classList.add('visible');
                    ptrBar.style.height = `${pullDist}px`;
                    if (ptrText) ptrText.textContent = pullDist >= 64 ? '松开立即刷新' : '继续下拉刷新歌单';
                } else {
                    pullDist = 0;
                    ptrBar.classList.remove('visible');
                    ptrBar.style.height = '0px';
                }
            }, { passive: true });
            recScroll.addEventListener('touchend', async () => {
                if (!pulling) return;
                pulling = false;
                if (pullDist >= 64 && !ui.ptrRefreshing) {
                    ui.ptrRefreshing = true;
                    ptrBar.classList.add('refreshing');
                    ptrBar.style.height = '40px';
                    if (ptrText) ptrText.textContent = '正在刷新推荐歌单…';
                    await loadDiscoveryFeeds(true);
                    ui.ptrRefreshing = false;
                    renderApp();
                    showToastMsg('已为你刷新推荐歌单');
                } else {
                    ptrBar.classList.remove('visible');
                    ptrBar.style.height = '0px';
                }
            });
        }

        const lrcBox = document.getElementById('ovo-lumen-lyrics');
        if (lrcBox) {
            let touchStartY = 0, hasDragged = false;
            const updateCenterLyric = () => {
                const boxRect = lrcBox.getBoundingClientRect();
                const midY = boxRect.top + boxRect.height / 2;
                let bestIdx = -1, bestDist = Infinity;
                lrcBox.querySelectorAll('.mp-lyric-line').forEach(el => {
                    const r = el.getBoundingClientRect();
                    const d = Math.abs(r.top + r.height / 2 - midY);
                    if (d < bestDist) {
                        bestDist = d;
                        bestIdx = Number(el.dataset.lrcIdx);
                    }
                });
                if (bestIdx >= 0 && bestIdx !== ui.lyricTargetIdx) {
                    ui.lyricTargetIdx = bestIdx;
                    const guideTime = screenEl.querySelector('.mp-lyric-seek-time');
                    const guideBtn = screenEl.querySelector('.mp-lyric-seek-play');
                    const line = MusicPlayer.state.lyric[bestIdx];
                    if (line && guideTime && guideBtn) {
                        guideTime.textContent = fmtDuration(line.time);
                        guideBtn.dataset.seekLrc = String(line.time);
                    }
                }
            };
            lrcBox.addEventListener('touchstart', ev => {
                touchStartY = ev.touches[0].clientY;
                hasDragged = false;
            }, { passive: true });
            lrcBox.addEventListener('touchmove', ev => {
                const moveY = Math.abs(ev.touches[0].clientY - touchStartY);
                if (moveY > 10) {
                    hasDragged = true;
                    ui.lyricScrolling = true;
                    ui.lyricLastTouch = Date.now();
                    clearTimeout(lyricScrollTimer);
                    updateCenterLyric();
                    if (!screenEl.querySelector('.mp-lyric-seek-guide')) {
                        const wrap = document.getElementById('ovo-stage-lyrics');
                        const line = MusicPlayer.state.lyric[ui.lyricTargetIdx >= 0 ? ui.lyricTargetIdx : 0];
                        if (wrap && line) {
                            const guideDiv = document.createElement('div');
                            guideDiv.className = 'mp-lyric-seek-guide';
                            guideDiv.innerHTML = `<span class="mp-lyric-seek-time">${fmtDuration(line.time)}</span><span class="mp-lyric-seek-line"></span><button type="button" class="mp-lyric-seek-play" data-seek-lrc="${line.time}" aria-label="从此处播放">${SVG.play}</button>`;
                            wrap.insertBefore(guideDiv, lrcBox);
                        }
                    }
                }
            }, { passive: true });
            lrcBox.addEventListener('scroll', () => {
                if (!ui.lyricScrolling) return;
                ui.lyricLastTouch = Date.now();
                updateCenterLyric();
                clearTimeout(lyricScrollTimer);
                lyricScrollTimer = setTimeout(() => {
                    ui.lyricScrolling = false;
                    ui.lyricTargetIdx = -1;
                    screenEl.querySelector('.mp-lyric-seek-guide')?.remove();
                }, 2600);
            }, { passive: true });
            lrcBox.addEventListener('click', ev => {
                if (ev.target.closest('[data-seek-lrc]')) return;
                if (hasDragged) {
                    hasDragged = false;
                    return;
                }
                toggleVinylLyricsInPlace();
            });
        }
    }

    function bindEvents() {
        screenEl.addEventListener('focusin', ev => {
            if (ev.target.matches('.music-field')) {
                setTimeout(() => {
                    if (window.visualViewport) {
                        const kb = Math.max(0, window.innerHeight - window.visualViewport.height);
                        if (kb > 50) applyMusicKeyboardOffset(kb);
                    }
                    try { ev.target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
                }, 120);
            } else if (ev.target.id === 'ovo-tog-chat-inp' || ev.target.id === 'ovo-quick-chat-inp') {
                setTimeout(() => {
                    if (window.visualViewport) {
                        const kb = Math.max(0, window.innerHeight - window.visualViewport.height);
                        if (kb > 50) applyMusicKeyboardOffset(kb);
                    }
                }, 60);
            }
        });

        screenEl.addEventListener('focusout', ev => {
            if (ev.target.id === 'ovo-quick-chat-inp') {
                setTimeout(() => {
                    if (!ui.quickInputOpen || ui.quickStickerOpen) return;
                    const act = document.activeElement;
                    if (!act || !act.closest('#ovo-quick-input-ov')) {
                        ui.quickInputOpen = false;
                        musicKbHeight = 0;
                        renderApp();
                    }
                }, 140);
            } else if (ev.target.id === 'ovo-tog-chat-inp' || ev.target.matches('.music-field')) {
                setTimeout(() => {
                    const act = document.activeElement;
                    if (!act || (act.id !== 'ovo-tog-chat-inp' && !act.matches('.music-field'))) {
                        if (!window.visualViewport || window.innerHeight - window.visualViewport.height <= 50) {
                            applyMusicKeyboardOffset(0);
                        }
                    }
                }, 120);
            }
        });

        screenEl.addEventListener('input', ev => {
            if (ev.target.id === 'ovo-search-input') {
                const val = ev.target.value;
                ui.searchQuery = val;
                if (!val.trim()) {
                    ui.searchResults = [];
                    ui.searchError = '';
                    ui.searchLoading = false;
                    renderApp();
                    const inp = document.getElementById('ovo-search-input');
                    if (inp) inp.focus();
                }
            } else if (ev.target.id === 'prof-blur-range') {
                const lbl = document.getElementById('prof-blur-label');
                if (lbl) lbl.textContent = `${ev.target.value}px`;
            } else if (ev.target.id === 'pbg-blur-range') {
                const lbl = document.getElementById('pbg-blur-label');
                if (lbl) lbl.textContent = `${ev.target.value}px`;
            }
        });

        screenEl.addEventListener('keydown', async ev => {
            if (ev.target.id === 'ovo-tog-chat-inp' && ev.key === 'Enter') {
                ev.preventDefault();
                const val = ev.target.value;
                if (val.trim()) {
                    ev.target.value = '';
                    await appendUserTogetherMessage(val);
                    const nextInp = document.getElementById('ovo-tog-chat-inp');
                    if (nextInp) nextInp.focus();
                }
            } else if (ev.target.id === 'ovo-quick-chat-inp' && ev.key === 'Enter') {
                ev.preventDefault();
                const val = ev.target.value;
                if (val.trim()) {
                    ev.target.value = '';
                    await appendUserTogetherMessage(val);
                    const nextInp = document.getElementById('ovo-quick-chat-inp');
                    if (nextInp) nextInp.focus();
                }
            }
        });

        screenEl.addEventListener('click', async ev => {
            const el = ev.target.closest('[data-act], [data-tab], [data-tog-subtab], [data-play-key], [data-open-rec], [data-open-chart], [data-open-list], [data-hot-kw], [data-song-menu], [data-del-recent], [data-toggle-heart], [data-set-theme], [data-set-pbg-mode], [data-invite-char], [data-reinvite-char], [data-del-tog-rec], [data-view-tog-chat], [data-send-tog-sticker], [data-send-quick-sticker], [data-share-to-cid], [data-share-to-mom], [data-toggle-mom-char], [data-seek-lrc], #ovo-progress-slider, #ovo-sheet-ov, #ovo-quick-input-ov');
            if (!el) return;

            if (el.id === 'ovo-sheet-ov' && ev.target === el) { closeSheet(); return; }
            if (el.id === 'ovo-quick-input-ov' && ev.target === el) {
                ui.quickInputOpen = false;
                ui.quickStickerOpen = false;
                musicKbHeight = 0;
                renderApp();
                return;
            }

            if (el.id === 'ovo-progress-slider') {
                const rect = el.getBoundingClientRect();
                const dur = (Number.isFinite(MusicPlayer.audio?.duration) && MusicPlayer.audio.duration > 0) ? MusicPlayer.audio.duration : (MusicPlayer.current()?.duration || 0);
                if (dur > 0) MusicPlayer.seek(Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)) * dur);
                return;
            }

            if (el.dataset.seekLrc !== undefined) {
                ev.stopPropagation();
                const targetSec = Math.max(0, Number(el.dataset.seekLrc) - MusicPlayer.state.lyricOffset);
                ui.lyricScrolling = false;
                ui.lyricTargetIdx = -1;
                ui.lyricSeekLockUntil = Date.now() + 1800;
                screenEl.querySelector('.mp-lyric-seek-guide')?.remove();
                MusicPlayer.seek(targetSec);
                if (!['playing', 'buffering'].includes(MusicPlayer.state.status)) {
                    void MusicPlayer.resume();
                }
                const lyrics = MusicPlayer.state.lyric;
                let idx = -1;
                                for (let i = 0; i < lyrics.length; i++) {
                    if (lyrics[i].time <= targetSec + 0.05) idx = i;
                    else break;
                }
                document.querySelectorAll('#ovo-lumen-lyrics .mp-lyric-line').forEach((node, i) => {
                    node.toggleAttribute('data-active', i === idx);
                });
                syncLyricsAutoScroll(true);
                return;
            }

            if (el.dataset.togSubtab && ui.together) {
                ui.together.subTab = el.dataset.togSubtab;
                ui.stickerOpen = false;
                ui.quickInputOpen = false;
                ui.quickStickerOpen = false;
                musicKbHeight = 0;
                renderApp();
                return;
            }

            if (el.dataset.sendTogSticker) {
                const url = el.dataset.sendTogSticker;
                ui.stickerOpen = false;
                await appendUserTogetherMessage('', url);
                return;
            }

            if (el.dataset.sendQuickSticker) {
                const url = el.dataset.sendQuickSticker;
                ui.quickStickerOpen = false;
                ui.quickInputOpen = false;
                musicKbHeight = 0;
                await appendUserTogetherMessage('', url);
                return;
            }

            if (el.dataset.delRecent) {
                ev.stopPropagation();
                const k = el.dataset.delRecent;
                libData().recent = libData().recent.filter(x => x !== k);
                await saveLibrary();
                renderApp();
                return;
            }

            if (el.dataset.toggleHeart) {
                ev.stopPropagation();
                const nowLiked = await toggleLikeTrack(el.dataset.toggleHeart);
                el.innerHTML = nowLiked ? SVG.heartFill : SVG.heart;
                if (MusicPlayer.current()?.key === el.dataset.toggleHeart) {
                    const pHeart = document.getElementById('ovo-player-heart-btn');
                    if (pHeart) pHeart.innerHTML = nowLiked ? SVG.heartFill : SVG.heart;
                }
                showToastMsg(nowLiked ? '已添加到我喜欢的音乐' : '已取消喜欢');
                return;
            }

            if (el.dataset.tab) {
                ui.tab = el.dataset.tab;
                ui.subView = 'none';
                ui.playerOpen = false;
                renderApp();
                return;
            }

            if (el.dataset.openRec !== undefined) {
                const card = REC_CARDS[Number(el.dataset.openRec)];
                if (!card) return;
                const saved = libData().playlists.find(p => p.sourceId === card.id);
                ui.detailData = {
                    sourceId: card.id,
                    playlistId: saved ? saved.id : '',
                    name: saved ? saved.name : card.name,
                    cover: (saved && saved.cover) || card.cover,
                    description: '精选推荐歌单，点击任意单曲免费畅听。',
                    tracks: card.tracks
                };
                ui.subView = 'detail';
                renderApp();
                if (!card.tracks.length) {
                    const res = await MusicProviders.run('playlist', card.plId, 'netease');
                    card.tracks = rememberTracks(res.tracks || []);
                    card.cover = res.cover || card.tracks[0]?.cover || DEFAULT_COVER;
                    ui.detailData.tracks = card.tracks;
                    if (!saved?.cover) ui.detailData.cover = card.cover;
                    renderApp();
                }
                return;
            }

            if (el.dataset.openChart !== undefined) {
                const ch = CHARTS[Number(el.dataset.openChart)];
                if (!ch) return;
                const saved = libData().playlists.find(p => p.sourceId === 'chart_' + ch.id);
                ui.detailData = {
                    sourceId: 'chart_' + ch.id,
                    playlistId: saved ? saved.id : '',
                    name: saved ? saved.name : ch.name,
                    cover: (saved && saved.cover) || ch.cover,
                    description: `云音乐中热度实时上升的 ${ch.name}，${ch.freq}。`,
                    tracks: ch.tracks
                };
                ui.subView = 'detail';
                renderApp();
                if (!ch.tracks.length) {
                    const res = await MusicProviders.run('playlist', ch.id, 'netease');
                    ch.tracks = rememberTracks(res.tracks || []);
                    ch.cover = res.cover || ch.tracks[0]?.cover || DEFAULT_COVER;
                    ui.detailData.tracks = ch.tracks;
                    if (!saved?.cover) ui.detailData.cover = ch.cover;
                    renderApp();
                }
                return;
            }

            if (el.dataset.openList) {
                const lid = el.dataset.openList;
                const pl = libData().playlists.find(x => x.id === lid);
                if (!pl) return;
                const ts = pl.keys.map(findTrack).filter(Boolean);
                ui.detailData = {
                    sourceId: pl.sourceId || pl.id,
                    playlistId: pl.id,
                    name: pl.name,
                    cover: pl.cover || ts[0]?.cover || DEFAULT_COVER,
                    description: pl.description || '',
                    tracks: ts
                };
                ui.subView = 'detail';
                renderApp();
                return;
            }

            if (el.dataset.hotKw) {
                await runSearch(el.dataset.hotKw);
                return;
            }

            if (el.dataset.songMenu) {
                ev.stopPropagation();
                const t = findTrack(el.dataset.songMenu);
                if (!t) return;
                const liked = libData().liked.includes(t.key);
                openSheet(t.name, `
                    <div style="font-size:12px;color:var(--c-music-accent);margin-bottom:4px;">${e(t.artist)}</div>
                    <button type="button" class="music-opt-row" data-act="toggle-like-key" data-key="${e(t.key)}">${liked ? '取消喜欢' : '添加到我喜欢的音乐'}</button>
                    <button type="button" class="music-opt-row" data-act="add-to-pl-picker" data-key="${e(t.key)}">收藏到我的歌单 / 专辑</button>
                    <button type="button" class="music-opt-row" data-act="share-key" data-key="${e(t.key)}">分享歌曲 / 邀请一起听</button>
                `);
                return;
            }

            if (el.dataset.playKey && !el.closest('[data-song-menu], [data-del-recent], [data-toggle-heart]')) {
                const key = el.dataset.playKey;
                const inQueueSheet = !!el.closest('#ovo-sheet-ov') && ui.sheetType === 'queue';
                const listKeys = inQueueSheet
                    ? (libData().queue.includes(key) ? libData().queue.slice() : [key, ...libData().queue])
                    : ui.subView === 'search'
                        ? ui.searchResults.map(t => t.key)
                        : ui.subView === 'detail'
                            ? (ui.detailData?.tracks || []).map(t => t.key)
                            : (libData().queue.includes(key) ? libData().queue.slice() : [key]);
                ui.playerOpen = true;
                ui.playerAnimateIn = true;
                ui.playerMode = 'vinyl';
                void MusicPlayer.play(key, { queue: listKeys, index: listKeys.indexOf(key) });
                renderApp();
                return;
            }

            if (el.dataset.setTheme) {
                db.musicSettings.themeMode = el.dataset.setTheme;
                await saveLibrary();
                openSettingsSheet();
                return;
            }

            if (el.dataset.setPbgMode) {
                db.musicProfile.playerBgMode = el.dataset.setPbgMode;
                await saveLibrary();
                openPlayerBgSheet();
                return;
            }

            if (el.dataset.inviteChar) {
                const cid = el.dataset.inviteChar;
                closeSheet();
                await inviteTogetherWaiting(cid);
                return;
            }

            if (el.dataset.reinviteChar) {
                ev.stopPropagation();
                const cid = el.dataset.reinviteChar;
                const exists = (db.characters || []).find(x => x.id === cid);
                if (!exists) return showToastMsg('通讯录中已找不到该角色');
                await inviteTogetherWaiting(cid);
                return;
            }

            if (el.dataset.delTogRec) {
                ev.stopPropagation();
                const rid = el.dataset.delTogRec;
                db.musicProfile.togetherHistory = (db.musicProfile.togetherHistory || []).filter(r => r.id !== rid);
                await saveLibrary();
                renderApp();
                showToastMsg('已删除该条一起听记录');
                return;
            }

            if (el.dataset.viewTogChat && !el.closest('[data-del-tog-rec], [data-reinvite-char]')) {
                ui.historyDetailCharId = el.dataset.viewTogChat;
                ui.subView = 'togetherHistoryDetail';
                renderApp();
                return;
            }

            if (el.dataset.shareToCid) {
                const t = findTrack(el.dataset.shareKey);
                const c = (db.characters || []).find(x => x.id === el.dataset.shareToCid);
                if (t && c) {
                    const content = `[${c.myName || '我'}分享了歌曲：《${t.name}》- ${t.artist}]`;
                    const msg = {
                        id: 'msg_' + Date.now(),
                        role: 'user',
                        content,
                        parts: [{ type: 'text', text: content }],
                        timestamp: Date.now(),
                        musicShare: { name: t.name, artist: t.artist, subtitle: '分享一首好听的歌给你', cover: t.cover || DEFAULT_COVER, url: '', platform: t.platform, trackId: t.id }
                    };
                    c.history ||= [];
                    c.history.push(msg);
                    if (typeof window.addMessageBubble === 'function' && window.currentChatId === c.id) window.addMessageBubble(msg, c.id, 'private');
                    if (typeof window.saveData === 'function') await window.saveData();
                    if (typeof window.renderChatList === 'function') window.renderChatList();
                    showToastMsg('已分享到聊天');
                }
                closeSheet();
                return;
            }

            if (el.dataset.shareToMom) {
                const t = findTrack(el.dataset.shareToMom);
                if (t) {
                    openShareMomentTargetModal(t.key);
                }
                return;
            }

            if (el.dataset.toggleMomChar) {
                const cid = el.dataset.toggleMomChar;
                const set = new Set(ui.shareMomSelectedIds || []);
                if (set.has(cid)) set.delete(cid);
                else set.add(cid);
                ui.shareMomSelectedIds = [...set];
                const t = findTrack(ui.shareMomTrackKey);
                openSheet(`分享《${t ? t.name : '歌曲'}》到动态`, renderShareMomentTargetPickerHtml());
                return;
            }

            const act = el.dataset.act;
            if (!act) return;
            if (act === 'toggle-mom-select-all') {
                const chars = Array.isArray(db.characters) ? db.characters : [];
                const allSelected = chars.length > 0 && chars.every(c => (ui.shareMomSelectedIds || []).includes(c.id));
                ui.shareMomSelectedIds = allSelected ? [] : chars.map(c => c.id);
                const t = findTrack(ui.shareMomTrackKey);
                openSheet(`分享《${t ? t.name : '歌曲'}》到动态`, renderShareMomentTargetPickerHtml());
            } else if (act === 'confirm-share-moment') {
                const t = findTrack(ui.shareMomTrackKey);
                const targetIds = [...(ui.shareMomSelectedIds || [])];
                closeSheet();
                if (t) {
                    ui.playerOpen = false;
                    screenEl.classList.remove('active');
                    renderFloatBall();
                    const songMeta = { name: t.name, artist: t.artist, cover: t.cover || DEFAULT_COVER, platform: t.platform, trackId: t.id };
                    if (typeof window.__openMomentsComposeWithSong === 'function') {
                        window.__openMomentsComposeWithSong(songMeta, targetIds);
                    }
                }
            } else if (act === 'exit-app') {
                ui.playerOpen = false;
                ui.playerMenuOpen = false;
                ui.quickInputOpen = false;
                musicKbHeight = 0;
                closeSheet();
                screenEl.classList.remove('active');
                renderFloatBall();
            } else if (act === 'clear-recent') {
                libData().recent = [];
                await saveLibrary();
                renderApp();
                showToastMsg('已清空最近收听');
            } else if (act === 'goto-search') {
                ui.subView = 'search';
                renderApp();
                setTimeout(() => document.getElementById('ovo-search-input')?.focus(), 40);
            } else if (act === 'clear-search-input') {
                ui.searchQuery = '';
                ui.searchResults = [];
                ui.searchError = '';
                ui.searchLoading = false;
                renderApp();
                setTimeout(() => document.getElementById('ovo-search-input')?.focus(), 20);
            } else if (act === 'close-subview') {
                ui.subView = 'none';
                ui.recordsManage = false;
                renderApp();
            } else if (act === 'back-to-records') {
                ui.subView = 'togetherRecords';
                renderApp();
            } else if (act === 'open-player') {
                if (ev.target.closest('.music-pill-actions')) return;
                ui.playerOpen = true;
                ui.playerAnimateIn = true;
                ui.playerMode = 'vinyl';
                renderApp();
            } else if (act === 'close-player') {
                ui.playerOpen = false;
                ui.playerMenuOpen = false;
                ui.quickInputOpen = false;
                musicKbHeight = 0;
                renderApp();
            } else if (act === 'toggle-vinyl-lyrics') {
                toggleVinylLyricsInPlace();
            } else if (act === 'toggle-play-mode') {
                libData().mode = libData().mode === 'one' ? 'order' : 'one';
                await saveLibrary();
                const modeBtn = document.getElementById('ovo-play-mode-btn');
                if (modeBtn) modeBtn.innerHTML = libData().mode === 'one' ? SVG.repeatOne : SVG.repeatOrder;
                showToastMsg(libData().mode === 'one' ? '已开启单曲循环' : '已切换为顺序播放');
            } else if (act === 'toggle-play') {
                ev.stopPropagation();
                if (['playing', 'buffering', 'loading'].includes(MusicPlayer.state.status)) MusicPlayer.pause();
                else void MusicPlayer.resume();
            } else if (act === 'prev-song') {
                ev.stopPropagation();
                MusicPlayer.previous();
            } else if (act === 'next-song') {
                ev.stopPropagation();
                MusicPlayer.next(true);
            } else if (act === 'toggle-like-cur') {
                const cur = MusicPlayer.current();
                if (cur) {
                    const nowLiked = await toggleLikeTrack(cur.key);
                    const pHeart = document.getElementById('ovo-player-heart-btn');
                    if (pHeart) pHeart.innerHTML = nowLiked ? SVG.heartFill : SVG.heart;
                    else renderApp();
                    showToastMsg(nowLiked ? '已添加到我喜欢的音乐' : '已取消喜欢');
                }
            } else if (act === 'toggle-like-key') {
                const nowLiked = await toggleLikeTrack(el.dataset.key);
                closeSheet();
                showToastMsg(nowLiked ? '已添加到我喜欢的音乐' : '已取消喜欢');
            } else if (act === 'add-to-pl-picker') {
                const k = el.dataset.key;
                const pls = libData().playlists;
                openSheet('选择歌单 / 专辑', pls.length
                    ? pls.map(p => `<button type="button" class="music-opt-row" data-act="confirm-add-pl" data-pid="${e(p.id)}" data-key="${e(k)}">${e(p.name)} (${p.keys.length}首)</button>`).join('')
                    : '<div style="text-align:center;padding:20px 0;color:var(--c-music-accent);font-size:13px;">请先在「我的」页点 + 号创建歌单</div>');
            } else if (act === 'confirm-add-pl') {
                await addToPlaylist(el.dataset.pid, [el.dataset.key]);
                closeSheet();
                showToastMsg('已添加到歌单');
            } else if (act === 'play-detail-all') {
                const ts = ui.detailData?.tracks || [];
                if (ts.length) {
                    ui.playerOpen = true;
                    ui.playerAnimateIn = true;
                    ui.playerMode = 'vinyl';
                    void MusicPlayer.play(ts[0].key, { queue: ts.map(t => t.key) });
                    renderApp();
                }
            } else if (act === 'shuffle-detail-all') {
                const ts = ui.detailData?.tracks || [];
                if (ts.length) {
                    const idx = Math.floor(Math.random() * ts.length);
                    ui.playerOpen = true;
                    ui.playerAnimateIn = true;
                    ui.playerMode = 'vinyl';
                    void MusicPlayer.play(ts[idx].key, { queue: ts.map(t => t.key), index: idx });
                    renderApp();
                }
            } else if (act === 'collect-detail') {
                const info = ui.detailData;
                if (!info) return;
                const existing = libData().playlists.find(p => (info.playlistId && p.id === info.playlistId) || (info.sourceId && p.sourceId === info.sourceId));
                if (existing) {
                    if (existing.id === LIKED_PL_ID) return showToastMsg('默认喜欢歌单不可移除');
                    libData().playlists = libData().playlists.filter(p => p.id !== existing.id);
                    info.playlistId = '';
                    await saveLibrary();
                    showToastMsg('已取消收藏');
                } else {
                    const created = await createPlaylist(info.name, (info.tracks || []).map(t => t.key), info.description, info.cover, { sourceId: info.sourceId || '' });
                    info.playlistId = created.id;
                    showToastMsg('已收藏到我的歌单');
                }
                renderApp();
            } else if (act === 'edit-detail-meta') {
                openEditDetailMetaSheet();
            } else if (act === 'save-detail-meta') {
                const info = ui.detailData;
                if (!info) return;
                const newName = document.getElementById('dt-edit-name')?.value.trim() || info.name;
                const newCover = document.getElementById('dt-edit-cover')?.value.trim() || info.cover;
                info.name = newName;
                info.cover = newCover;
                let pl = libData().playlists.find(p => (info.playlistId && p.id === info.playlistId) || (info.sourceId && p.sourceId === info.sourceId));
                if (!pl) {
                    pl = await createPlaylist(newName, (info.tracks || []).map(t => t.key), info.description, newCover, { sourceId: info.sourceId || '' });
                    info.playlistId = pl.id;
                } else {
                    pl.name = newName;
                    pl.cover = newCover;
                    await saveLibrary();
                }
                closeSheet();
                showToastMsg('已更新歌单封面与名称');
            } else if (act === 'open-queue') {
                ev.stopPropagation();
                const qData = buildQueueSheetHtml();
                openSheet(qData.title, qData.body, 'queue');
            } else if (act === 'toggle-player-menu') {
                ui.playerMenuOpen = !ui.playerMenuOpen;
                renderApp();
            } else if (act === 'close-player-menu') {
                ui.playerMenuOpen = false;
                renderApp();
            } else if (act === 'open-quick-input') {
                ui.quickInputOpen = true;
                ui.quickStickerOpen = false;
                renderApp();
                setTimeout(() => document.getElementById('ovo-quick-chat-inp')?.focus(), 40);
            } else if (act === 'toggle-quick-sticker') {
                ui.quickStickerOpen = !ui.quickStickerOpen;
                if (ui.quickStickerOpen) document.activeElement?.blur?.();
                renderApp();
            } else if (act === 'reply-quick-api') {
                const inp = document.getElementById('ovo-quick-chat-inp');
                const pendingText = inp ? inp.value.trim() : '';
                ui.quickInputOpen = false;
                ui.quickStickerOpen = false;
                musicKbHeight = 0;
                if (pendingText) {
                    await appendUserTogetherMessage(pendingText);
                }
                await triggerTogetherAiReply();
            } else if (act === 'toggle-tog-sticker') {
                ui.stickerOpen = !ui.stickerOpen;
                if (ui.stickerOpen) document.activeElement?.blur?.();
                renderApp();
            } else if (act === 'reply-tog-api') {
                const inp = document.getElementById('ovo-tog-chat-inp');
                const pendingText = inp ? inp.value.trim() : '';
                if (pendingText) {
                    inp.value = '';
                    await appendUserTogetherMessage(pendingText);
                }
                await triggerTogetherAiReply();
            } else if (act === 'open-together-records') {
                ui.playerMenuOpen = false;
                ui.recordsManage = false;
                ui.subView = 'togetherRecords';
                renderApp();
            } else if (act === 'toggle-records-manage') {
                ui.recordsManage = !ui.recordsManage;
                renderApp();
            } else if (act === 'end-together') {
                stopTogetherSession();
                musicKbHeight = 0;
                renderApp();
                showToastMsg('已退出一起听');
            } else if (act === 'invite-another-together') {
                ui.playerMenuOpen = false;
                openInviteTogetherSheet();
            } else if (act === 'open-share-sheet') {
                ui.playerMenuOpen = false;
                openShareAndTogetherSheet(MusicPlayer.current());
            } else if (act === 'share-key') {
                openShareAndTogetherSheet(findTrack(el.dataset.key));
            } else if (act === 'open-player-bg-sheet') {
                ui.playerMenuOpen = false;
                openPlayerBgSheet();
            } else if (act === 'save-player-bg') {
                const url = document.getElementById('pbg-custom-url')?.value.trim() || '';
                const blurVal = Number(document.getElementById('pbg-blur-range')?.value);
                db.musicProfile.playerCustomBg = OVOMusicCore.mediaUrl(url);
                if (!isNaN(blurVal)) db.musicProfile.playerBgBlur = Math.max(0, Math.min(30, blurVal));
                if (db.musicProfile.playerCustomBg && db.musicProfile.playerBgMode !== 'custom') {
                    db.musicProfile.playerBgMode = 'custom';
                }
                await saveLibrary();
                closeSheet();
                showToastMsg('听歌背景已更新');
            } else if (act === 'open-settings') {
                openSettingsSheet();
            } else if (act === 'close-sheet') {
                closeSheet();
            } else if (act === 'edit-profile') {
                openEditProfileSheet();
            } else if (act === 'save-profile') {
                const p = db.musicProfile;
                p.userNickname = document.getElementById('prof-unick')?.value.trim() || '添柴兔兔';
                p.signature = document.getElementById('prof-sig')?.value.trim() || '';
                p.userAvatar = document.getElementById('prof-uava')?.value.trim() || p.userAvatar;
                p.bgImage = document.getElementById('prof-bg')?.value.trim() || p.bgImage;
                const blurVal = Number(document.getElementById('prof-blur-range')?.value);
                if (!isNaN(blurVal)) p.bgBlur = Math.max(0, Math.min(30, blurVal));
                const pc = Number(document.getElementById('prof-play')?.value);
                const lv = Number(document.getElementById('prof-lv')?.value);
                const fl = Number(document.getElementById('prof-fol')?.value);
                const fn = Number(document.getElementById('prof-fan')?.value);
                if (!isNaN(pc)) p.playCount = Math.max(0, Math.floor(pc));
                if (!isNaN(lv)) p.level = Math.max(1, Math.floor(lv));
                if (!isNaN(fl)) p.following = Math.max(0, Math.floor(fl));
                if (!isNaN(fn)) p.followers = Math.max(0, Math.floor(fn));
                await saveLibrary();
                closeSheet();
                showToastMsg('资料已更新');
            } else if (act === 'new-album-modal') {
                openSheet('新建专辑', `
                    <input id="nal-name" class="music-field" placeholder="专辑名称">
                    <input id="nal-cover" class="music-field" placeholder="专辑封面链接 https://...">
                    <input id="nal-desc" class="music-field" placeholder="副标题 / 备注（选填）">
                    <button type="button" class="music-primary-btn" data-act="create-album-submit">创建专辑</button>
                `);
            } else if (act === 'create-album-submit') {
                const nm = document.getElementById('nal-name')?.value.trim();
                if (!nm) return showToastMsg('请填写专辑名称');
                await createPlaylist(nm, [], document.getElementById('nal-desc')?.value.trim() || '', document.getElementById('nal-cover')?.value.trim() || '', { isAlbum: true });
                closeSheet();
                showToastMsg('专辑已创建');
            } else if (act === 'mine-add-menu') {
                openSheet('添加歌单', `
                    <button type="button" class="music-opt-row" data-act="new-playlist-modal">新建自定义歌单</button>
                    <button type="button" class="music-opt-row" data-act="import-link-modal">导入网易云 / QQ 音乐链接</button>
                    <button type="button" class="music-opt-row" data-act="import-local-files">导入本地音频文件</button>
                `);
            } else if (act === 'new-playlist-modal') {
                openSheet('新建歌单', `
                    <input id="npl-name" class="music-field" placeholder="歌单名称">
                    <input id="npl-cover" class="music-field" placeholder="封面图链接 https://...（选填）">
                    <input id="npl-desc" class="music-field" placeholder="简介描述（选填）">
                    <button type="button" class="music-primary-btn" data-act="create-pl-submit">立即创建</button>
                `);
            } else if (act === 'create-pl-submit') {
                const nm = document.getElementById('npl-name')?.value.trim();
                if (!nm) return showToastMsg('请填写歌单名称');
                await createPlaylist(nm, [], document.getElementById('npl-desc')?.value.trim() || '', document.getElementById('npl-cover')?.value.trim() || '', { isAlbum: false });
                closeSheet();
                showToastMsg('歌单已创建');
            } else if (act === 'import-link-modal') {
                openSheet('导入在线歌单 / 单曲', `
                    <input id="imp-url" class="music-field" placeholder="粘贴网易云或 QQ 音乐链接 / ID">
                    <select id="imp-kind" class="music-field">
                        <option value="playlist">歌单</option>
                        <option value="song">单曲</option>
                    </select>
                    <button type="button" class="music-primary-btn" data-act="import-link-submit">开始导入</button>
                `);
            } else if (act === 'import-link-submit') {
                try {
                    const link = OVOMusicCore.parseLink(document.getElementById('imp-url')?.value || '', 'netease', document.getElementById('imp-kind')?.value || 'playlist');
                    showToastMsg('正在读取歌单…');
                    const res = await MusicProviders.run(link.kind, link.id, link.platform);
                    const saved = rememberTracks(res.tracks || []);
                    await createPlaylist(res.name || '导入的歌单', saved.map(t => t.key), '', res.cover || saved[0]?.cover || '', { sourceId: link.id });
                    closeSheet();
                    showToastMsg(`已成功导入 ${saved.length} 首歌曲`);
                } catch (err) {
                    showToastMsg(err.message || '导入失败');
                }
            } else if (act === 'import-local-files') {
                const inp = document.createElement('input');
                inp.type = 'file';
                inp.multiple = true;   // 不设置 accept：iOS 会把不认识的 .lrc 灰掉，导致选不了歌词
                inp.onchange = async () => {
                    if (!inp.files?.length) return;
                    try {
                        const n = await importFiles(inp.files);
                        closeSheet();
                        showToastMsg(`已导入 ${n} 首本地歌曲` + ((importFiles.lastSkipped || []).length ? `，跳过 ${(importFiles.lastSkipped || []).length} 个：${importFiles.lastSkipped[0]}` : ''));
                    } catch (err) {
                        showToastMsg(err.message || '导入失败');
                    }
                };
                inp.click();
            } else if (act === 'export-json') {
                const pack = await exportData({ audio: false });
                await hostDownloadBlob(new Blob([JSON.stringify(pack)], { type: 'application/json' }), `OVO-Music-${new Date().toISOString().slice(0, 10)}.json`);
                closeSheet();
            }
        });

        screenEl.addEventListener('submit', async ev => {
            ev.preventDefault();
            if (ev.target.id === 'ovo-search-form') {
                await runSearch(document.getElementById('ovo-search-input')?.value || '');
            }
        });

        screenEl.addEventListener('change', async ev => {
            if (ev.target.id === 'ovo-source-select') {
                db.musicSettings.source = ev.target.value;
                await saveLibrary();
                if (ui.searchQuery.trim()) await runSearch(ui.searchQuery);
            } else if (ev.target.id === 'set-provider') {
                db.musicSettings.provider = ev.target.value;
                await saveLibrary();
                showToastMsg('已切换默认解析线路');
            } else if (ev.target.id === 'set-quality') {
                db.musicSettings.quality = Number(ev.target.value);
                await saveLibrary();
            }
        });

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', () => {
                if (!screenEl?.classList.contains('active')) return;
                const kb = Math.max(0, window.innerHeight - window.visualViewport.height);
                applyMusicKeyboardOffset(kb > 50 ? kb : 0);
            });
        }
        const kbPlugin = window.Capacitor?.Plugins?.Keyboard;
        if (kbPlugin && typeof kbPlugin.addListener === 'function') {
            kbPlugin.addListener('keyboardWillShow', info => {
                if (!screenEl?.classList.contains('active')) return;
                const h = info?.keyboardHeight || 0;
                if (h > 0) applyMusicKeyboardOffset(h);
            });
            kbPlugin.addListener('keyboardWillHide', () => {
                if (!screenEl?.classList.contains('active')) return;
                applyMusicKeyboardOffset(0);
            });
        }

        window.addEventListener('ovo-music-change', ev => {
            if (!screenEl.classList.contains('active')) {
                renderFloatBall();
                return;
            }
            if (ev?.detail && ev.detail.structural === false) {
                syncPlaybackDomInPlace();
            } else {
                renderApp();
            }
        });

        window.addEventListener('ovo-music-progress', () => {
            if (!screenEl.classList.contains('active')) return;
            const cur = MusicPlayer.current();
            if (!cur) return;
            const pos = MusicPlayer.audio?.currentTime || 0;
            const dur = (Number.isFinite(MusicPlayer.audio?.duration) && MusicPlayer.audio.duration > 0) ? MusicPlayer.audio.duration : (cur.duration || 1);
            const pct = Math.max(0, Math.min(100, (pos / dur) * 100));

            const ringProg = document.getElementById('ovo-pill-ring-prog');
            if (ringProg) {
                const c = 2 * Math.PI * 13;
                ringProg.setAttribute('stroke-dashoffset', (c * (1 - pct / 100)).toFixed(2));
            }

            if (!ui.playerOpen) return;
            const curEl = document.getElementById('ovo-p-cur');
            const durEl = document.getElementById('ovo-p-dur');
            const fillEl = document.getElementById('ovo-progress-fill');
            const thumbEl = document.getElementById('ovo-progress-thumb');
            if (curEl) curEl.textContent = fmtDuration(pos);
            if (durEl) durEl.textContent = fmtDuration(dur);
            if (fillEl) fillEl.style.width = `${pct}%`;
            if (thumbEl) thumbEl.style.left = `${pct}%`;

            if (ui.playerMode === 'lyrics') {
                // 自愈 1：手指拖动后没触发滚动事件，"拖动中"状态卡住会让歌词永远不再自动滚动
                if (ui.lyricScrolling && Date.now() - (ui.lyricLastTouch || 0) > 3500) {
                    ui.lyricScrolling = false;
                    ui.lyricTargetIdx = -1;
                    screenEl.querySelector('.mp-lyric-seek-guide')?.remove();
                }
                // 自愈 2：歌词是后来才加载到的，页面上还是空的，重画一次
                const lyAll = MusicPlayer.state.lyric;
                const boxAll = document.getElementById('ovo-lumen-lyrics');
                if (boxAll && lyAll.length && boxAll.querySelectorAll('.mp-lyric-line').length !== lyAll.length
                    && Date.now() - (ui.lyricRebuildAt || 0) > 2000) {
                    ui.lyricRebuildAt = Date.now();
                    renderApp();
                    return;
                }
            }
            if (ui.playerMode === 'lyrics' && Date.now() >= ui.lyricSeekLockUntil) {
                const lyrics = MusicPlayer.state.lyric;
                const effectivePos = pos + MusicPlayer.state.lyricOffset + 0.25;
                let activeIdx = -1;
                for (let i = 0; i < lyrics.length; i++) {
                    if (lyrics[i].time <= effectivePos) activeIdx = i;
                    else break;
                }
                const lines = document.querySelectorAll('#ovo-lumen-lyrics .mp-lyric-line');
                let changed = false;
                lines.forEach((node, i) => {
                    const shouldActive = i === activeIdx;
                    if (node.hasAttribute('data-active') !== shouldActive) {
                        node.toggleAttribute('data-active', shouldActive);
                        changed = true;
                    }
                });
                if (changed) {
                    syncLyricsAutoScroll(false);
                } else if (!ui.lyricScrolling && Date.now() - (ui.lyricResyncAt || 0) > 1500) {
                    // 自愈 3：高亮的那句不在中间（滚动被打断过），拉回来
                    ui.lyricResyncAt = Date.now();
                    const bx = document.getElementById('ovo-lumen-lyrics');
                    const ac = bx && bx.querySelector('.mp-lyric-line[data-active]');
                    if (ac && bx.clientHeight > 0) {
                        const off = (ac.getBoundingClientRect().top + ac.offsetHeight / 2) - (bx.getBoundingClientRect().top + bx.clientHeight / 2);
                        if (Math.abs(off) > bx.clientHeight * 0.25) syncLyricsAutoScroll(false);
                    }
                }
            }
        });

        const themeObserver = new MutationObserver(() => applyAutoTheme());
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui', 'data-theme', 'class'] });
        if (document.body) {
            themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
        }
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyAutoTheme);
        }
    }

    // ═══════════════════════════════════════════════════════════════════
    // 6. 对外桥接接口
    // ═══════════════════════════════════════════════════════════════════
    window.__searchOnlineMusicFn = async function (kw) {
        const res = await MusicProviders.run('search', kw, 'netease', { page: 1 });
        return rememberTracks(res.tracks || []);
    };

         window.__playMusicByMeta = async function (meta) {
        if (!meta) return;
        initMusicModule();
        ui.hasEnteredMusic = true;
        screenEl.classList.add('active');
        ui.playerOpen = true;
        ui.playerAnimateIn = true;
        ui.playerMode = 'vinyl';
        const unifiedCov = typeof window.__extGetUnifiedCover === 'function'
            ? window.__extGetUnifiedCover(meta.name, meta.artist, meta.cover)
            : (meta.cover || '');
        const applyCoverAndPlay = (targetTrack) => {
            if (unifiedCov) targetTrack.cover = unifiedCov;
            else if (typeof window.__extRequestTrackCover === 'function') {
                window.__extRequestTrackCover(targetTrack.name, targetTrack.artist, targetTrack.cover, (url) => {
                    targetTrack.cover = url;
                    if (MusicPlayer.current()?.key === targetTrack.key) syncPlaybackDomInPlace();
                });
            }
            const k = targetTrack.key;
            const q = libData().queue.includes(k) ? libData().queue.slice() : [k, ...libData().queue];
            void MusicPlayer.play(k, { queue: q, index: q.indexOf(k) });
            renderApp();
        };
        if (meta.platform && meta.trackId && findTrack(`${meta.platform}:${meta.trackId}`)) {
            applyCoverAndPlay(findTrack(`${meta.platform}:${meta.trackId}`));
            return;
        }
        const found = await window.__searchOnlineMusicFn(`${meta.name || ''} ${meta.artist || ''}`);
        if (found[0]) {
            applyCoverAndPlay(found[0]);
        } else {
            showToastMsg('暂未找到可播放音源');
        }
    };

         window.__openMusicTogetherWith = function (charId, invMeta) {
        initMusicModule();
        ui.hasEnteredMusic = true;
        screenEl.classList.add('active');
        ui.playerOpen = true;
        ui.playerAnimateIn = true;
        ui.playerMode = 'vinyl';
        if (invMeta?.songName) {
            void window.__playMusicByMeta({ name: invMeta.songName, artist: invMeta.artist || '' });
        }
        void activateTogetherSession(charId);
    };

    window.getPublicMusicSummaryForAI = function () {
        try {
            if (!ui.together || ui.together.status !== 'active') return '';
            const p = db.musicProfile;
            const d = libData();
            const lines = [];
            if (p) lines.push(`对方音乐主页昵称：「${p.userNickname}」（Lv.${p.level}，听歌 ${p.playCount} 首，签名：${p.signature}）`);
            const liked = d.liked.map(findTrack).filter(Boolean).slice(0, 10);
            if (liked.length) lines.push('对方喜欢的音乐：' + liked.map(t => `《${t.name}》-${t.artist}`).join('、'));
            return lines.length ? ('【对方音乐主页与听歌品味】：\n' + lines.join('\n')) : '';
        } catch (_) { return ''; }
    };

    window.openMusicStandaloneApp = function () {
        initMusicModule();
        ui.hasEnteredMusic = true;
        screenEl.classList.add('active');
        renderApp();
        void loadDiscoveryFeeds(false);
    };

    function initMusicModule() {
        if (screenEl) return;
        initLibrary();
        initPlayer();
        screenEl = document.getElementById('music-standalone-screen');
        if (!screenEl) {
            screenEl = document.createElement('div');
            screenEl.id = 'music-standalone-screen';
            document.body.appendChild(screenEl);
        }
        floatEl = document.getElementById('music-floating-ball');
        if (!floatEl) {
            floatEl = document.createElement('div');
            floatEl.id = 'music-floating-ball';
            floatEl.className = 'music-float';
            floatEl.hidden = true;
            floatEl.style.display = 'none';
            bindFloatBallDrag(floatEl);
            document.body.appendChild(floatEl);
        }
        bindEvents();
        renderApp();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMusicModule);
    else initMusicModule();
})();
