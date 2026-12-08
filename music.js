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

    // ═══════════════════════════════════════════════════════════════════
    // 1. OVOMusicCore
    // ═══════════════════════════════════════════════════════════════════
    const platforms = ['netease', 'tencent', 'kuwo', 'kugou', 'qishui', 'joox', 'bilibili', 'local'];
    const text = (v, n = 500) => (typeof v === 'string' || typeof v === 'number') ? String(v).slice(0, n) : '';

    function mediaUrl(value, kind = 'image') {
        const s = text(value, typeof value === 'string' && value.startsWith('data:image/') ? 2100000 : 12000).trim();
        if (/^https?:\/\//i.test(s)) {
            try {
                const u = new URL(s);
                return (u.username || u.password) ? '' : u.href;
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
                if (Number(m[2]) < 60) {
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
    // 2. MusicProviders — 多路聚合免费高速解析 + 自动兜底
    // ═══════════════════════════════════════════════════════════════════
    const presets = [
        { id: 'qijie-old', name: '祈杰 Meting (全网推荐)', protocol: 'meting', url: 'https://api.qijieya.cn/meting/', sources: ['netease', 'tencent'] },
        { id: 'openmusic', name: 'OpenMusic (多曲库)', protocol: 'openmusic', url: 'https://meting.imlam.com/api', sources: ['netease', 'tencent', 'kugou', 'qishui'] },
        { id: 'gd', name: 'GD Studio (全平台)', protocol: 'gd', url: 'https://music-api.gdstudio.xyz/api.php', sources: ['netease', 'tencent', 'kuwo', 'kugou', 'joox', 'bilibili'] },
        { id: 'qijie', name: 'Qijieya Enhanced', protocol: 'meting', url: 'https://musicapi.qijieya.cn/meting/', sources: ['netease'] },
        { id: 'ourcraft', name: 'Ourcraft', protocol: 'ourcraft', url: 'https://scriptnetease.vercel.app/api', sources: ['netease', 'kugou', 'kuwo'] },
        { id: 'jerry', name: 'JerryMusicAPI', protocol: 'netease', url: 'https://music-api.jerrynis.com/api/', sources: ['netease'] },
        { id: 'dream', name: 'DreamMeting', protocol: 'meting', url: 'https://music.3e0.cn/', sources: ['netease', 'tencent'], search: false }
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

    async function request(url, signal, json = true) {
        const controller = new AbortController();
        const abort = () => controller.abort(signal?.reason);
        if (signal?.aborted) abort();
        else signal?.addEventListener('abort', abort, { once: true });
        const timer = setTimeout(() => controller.abort(), 6500);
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
        return OVOMusicCore.track({
            id,
            platform: source,
            name: raw.name || raw.title || raw.songname,
            artist,
            album: typeof album === 'object' ? album?.name : album,
            cover: raw.pic || raw.picture || raw.cover || album?.picUrl || raw.picUrl,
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
        return choices.slice(0, 5);
    }

    async function fallbackItunesSearch(keyword) {
        const r = await fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(keyword) + '&media=music&limit=25&country=CN');
        const d = await r.json();
        const items = (d?.results || []).filter(it => it && it.previewUrl).map(it => OVOMusicCore.track({
            id: 'it_' + it.trackId,
            platform: 'netease',
            name: it.trackName,
            artist: it.artistName,
            album: it.collectionName,
            cover: (it.artworkUrl100 || '').replace('100x100', '300x300'),
            duration: (it.trackTimeMillis || 30000) / 1000,
            provider: 'itunes',
            _directUrl: it.previewUrl
        })).filter(Boolean);
        return items;
    }

    async function runProvider(type, id, source, options = {}) {
        const choices = options.only ? [getProvider(options.provider)] : candidates(source, type, options.provider);
        const failures = [];
        for (const p of choices) {
            if (options.signal?.aborted) throw new DOMException('已取消', 'AbortError');
            const effectiveSource = (p.sources || []).includes(source) ? source : (p.sources?.[0] || 'netease');
            const url = endpoint(p, type, id, effectiveSource, options.page || 1);
            const cached = cache.get(url);
            if (cached && cached.until > Date.now() && type !== 'url') return cached.value;
            try {
                if (type === 'url' && p.protocol === 'meting') return { url, provider: p.id, quality: '', direct: true };
                const data = await request(url, options.signal, type !== 'lrc' || ['netease', 'gd'].includes(p.protocol));
                let value;
                if (type === 'url') {
                    const v = (Array.isArray(data?.data) ? data.data[0] : data?.data) || (Array.isArray(data) ? data[0] : data);
                    const audio = OVOMusicCore.mediaUrl(v?.url || v?.vipmusic?.url, 'audio');
                    if (!audio) throw new Error('未获取到播放地址');
                    value = { url: audio, provider: p.id, quality: String(v.quality || v.br || v.bitrate || ''), trial: !!v.freeTrialInfo };
                } else if (type === 'lrc') {
                    value = {
                        lyric: typeof data === 'string' ? data : data?.lrc?.lyric || data?.lyric || data?.data?.lyric || '',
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
        throw new Error(failures.join('；').slice(0, 300) || '暂未搜到结果');
    }

    const MusicProviders = { presets, all: allProviders, get: getProvider, endpoint, normalize, run: runProvider, candidates, request };
    window.MusicProviders = MusicProviders;

    // ═══════════════════════════════════════════════════════════════════
    // 3. MusicLibrary — 曲库、歌单、专辑与个人资料
    // ═══════════════════════════════════════════════════════════════════
    const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let saving = Promise.resolve();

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
        db.musicSettings = { themeMode: 'auto', provider: 'qijie-old', source: 'netease', fallback: true, quality: 320, pauseOnVoice: true, custom: [], ...db.musicSettings };
        db.musicLibrary = OVOMusicCore.library(db.musicLibrary);
        db.musicSecrets ||= {};

        const firstChar = Array.isArray(db.characters) && db.characters[0];
        db.musicProfile = {
            userNickname: (firstChar && (firstChar.userNickname || firstChar.myName)) || '添柴兔兔',
            userAvatar: (firstChar && firstChar.myAvatar) || 'https://i.postimg.cc/Y96LPskq/o-o-2.jpg',
            signature: '生きた証は眠る',
            bgImage: 'https://i.postimg.cc/Y96LPskq/o-o-2.jpg',
            playCount: 19514,
            level: 9,
            following: 19,
            followers: 25,
            comments: {},
            ...db.musicProfile
        };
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
        if (!findTrack(key)) return;
        libData().liked = libData().liked.includes(key)
            ? libData().liked.filter(k => k !== key)
            : [...libData().liked, key];
        await saveLibrary();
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

    async function importFiles(files) {
        const selected = [...files];
        const lyrics = new Map(), covers = new Map();
        let count = 0;
        for (const file of selected) {
            if (/\.lrc$/i.test(file.name)) {
                if (file.size > 300000) throw new Error('歌词文件不能超过 300KB');
                lyrics.set(basename(file.name), await file.text());
            }
            if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
                if (file.size > 2000000) throw new Error('封面不能超过 2MB');
                covers.set(basename(file.name), await readFileAsDataUrl(file));
            }
        }
        const assets = [], items = [];
        for (const file of selected.filter(f => /^audio\//i.test(f.type) || /\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i.test(f.name))) {
            if (file.size > 35 * 1024 * 1024) throw new Error(`${file.name} 超过 35MB`);
            const id = uid(), stem = basename(file.name), parts = file.name.replace(/\.[^.]+$/, '').split(' - ');
            let encoded = await readFileAsDataUrl(file);
            if (encoded.startsWith('data:application/octet-stream') || encoded.startsWith('data:;')) {
                const ext = file.name.split('.').pop().toLowerCase();
                const mime = ({ mp3: 'mpeg', m4a: 'mp4', wav: 'wav', flac: 'flac', ogg: 'ogg', opus: 'ogg', aac: 'aac' })[ext] || 'mpeg';
                encoded = encoded.replace(/^data:[^;]*;/, `data:audio/${mime};`);
            }
            assets.push({ id, data: encoded, name: file.name });
            items.push(OVOMusicCore.track({
                id,
                assetId: id,
                platform: 'local',
                name: parts.length > 1 ? parts.slice(1).join(' - ') : parts[0],
                artist: parts.length > 1 ? parts[0] : '本地音乐',
                cover: covers.get(stem),
                lyric: lyrics.get(stem) || ''
            }));
            count++;
        }
        if (!items.length) throw new Error('请选择音频文件');
        const next = OVOMusicCore.planImport(libData(), { tracks: items }).library;
        if (assets.length) await hostAssets.bulkPut(assets);
        db.musicLibrary = next;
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
    // 4. MusicPlayer
    // ═══════════════════════════════════════════════════════════════════
    const playerState = { status: 'idle', error: '', route: '', quality: '', trial: false, lyric: [], translation: [], lyricText: '', lyricOffset: 0, queueIndex: 0, timer: 0, endAfterSong: false };
    let audio, controller, generation = 0, objectUrl = '', loadedKey = '', playHistory = [], lyricController, checkpoint = 0;

    function currentTrack() {
        return libData()?.current ? findTrack(libData().current) : null;
    }
    function notifyChanged() {
        window.dispatchEvent(new CustomEvent('ovo-music-change'));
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
                stop: () => pause(true),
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
        audio.preload = 'metadata';
        audio.setAttribute('playsinline', '');
        audio.volume = libData().volume;
        playerState.queueIndex = Math.max(0, libData().queue.indexOf(libData().current));
        audio.addEventListener('playing', () => {
            playerState.status = 'playing';
            playerState.error = '';
            ownMedia();
            notifyChanged();
        });
        audio.addEventListener('waiting', () => {
            if (!audio.paused) {
                playerState.status = 'buffering';
                notifyChanged();
            }
        });
        audio.addEventListener('error', () => {
            if (['playing', 'buffering'].includes(playerState.status)) {
                playerState.status = 'error';
                playerState.error = '音频连接中断，请切换线路重试';
                notifyChanged();
            }
        });
        audio.addEventListener('pause', () => {
            if (playerState.status === 'playing' || playerState.status === 'buffering') playerState.status = 'paused';
            ownMedia();
            notifyChanged();
        });
        audio.addEventListener('timeupdate', () => {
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
            } else {
                next(false);
            }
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
            const failed = () => { cleanup(); reject(new Error('音频不可用')); };
            const aborted = () => { cleanup(); reject(new DOMException('已取消', 'AbortError')); };
            const metadata = () => {
                if (token === generation && position > 0) {
                    try { audio.currentTime = Math.min(position, Number.isFinite(audio.duration) ? Math.max(0, audio.duration - 0.1) : position); } catch (_) {}
                }
            };
            const timer = setTimeout(() => { cleanup(); reject(new Error('音频加载超时')); }, 15000);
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

    async function fetchLyrics(t) {
        lyricController?.abort();
        const request = lyricController = new AbortController();
        playerState.lyric = [];
        playerState.translation = [];
        playerState.lyricText = '';
        notifyChanged();
        try {
            const res = t.platform === 'local'
                ? { lyric: t.lyric || '' }
                : await MusicProviders.run('lrc', t.lyricId || t.id, t.platform, { provider: t.provider, signal: request.signal });
            if (request.signal.aborted || currentTrack()?.key !== t.key) return;
            playerState.lyricText = OVOMusicCore.text(res.lyric, 150000);
            playerState.lyric = OVOMusicCore.lrc(playerState.lyricText);
            playerState.translation = OVOMusicCore.lrc(res.translation);
        } catch (_) {}
        if (!request.signal.aborted) notifyChanged();
    }

    async function play(key, options = {}) {
        initPlayer();
        const t = findTrack(key);
        if (!t) return;
        if (currentTrack()?.key !== key) options = { ...options, resume: false };
        controller?.abort();
        controller = new AbortController();
        const signal = controller.signal, token = ++generation;
        if (options.user !== false) {
            playHistory = options.history || (currentTrack() && currentTrack().key !== key ? [...playHistory.slice(-100), currentTrack().key] : playHistory);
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
        notifyChanged();
        void fetchLyrics(t);

        const failures = [];
        let routes;
        try {
            routes = (t.platform === 'local' || t._directUrl) ? [null] : MusicProviders.candidates(t.platform, 'url', options.provider || db.musicSettings.provider);
        } catch (e) {
            playerState.status = 'error';
            playerState.error = e.message;
            notifyChanged();
            return;
        }

        for (const p of routes) {
            try {
                let result;
                if (!p) {
                    if (t._directUrl) {
                        result = { url: t._directUrl, provider: 'itunes', quality: '' };
                    } else {
                        const asset = await hostAssets.get(t.assetId);
                        if (!asset?.data) throw new Error('本地音频文件缺失');
                        const blob = await (await fetch(asset.data)).blob();
                        if (signal.aborted) return;
                        objectUrl = URL.createObjectURL(blob);
                        result = { url: objectUrl, provider: 'local', quality: '' };
                    }
                } else {
                    result = await MusicProviders.run('url', t.id, t.platform, { provider: p.id, only: true, signal });
                }
                if (signal.aborted || token !== generation) return;
                playerState.route = result.provider;
                playerState.quality = result.quality;
                playerState.trial = result.trial;
                ownMedia();
                await loadAudio(result.url, options.resume ? libData().position : 0, token, signal);
                if (signal.aborted || token !== generation) return;
                loadedKey = t.key;
                libData().recent = [key, ...libData().recent.filter(k => k !== key)].slice(0, 200);
                if (db.musicProfile) db.musicProfile.playCount = (Number(db.musicProfile.playCount) || 0) + 1;
                saveLibrary();
                notifyChanged();
                return;
            } catch (e) {
                if (signal.aborted || token !== generation) return;
                if (e.name === 'NotAllowedError') {
                    playerState.status = 'paused';
                    playerState.error = '请再次点击播放按钮';
                    notifyChanged();
                    return;
                }
                failures.push(`${p?.name || '本地'}：${e.message}`);
                audio.pause();
            }
        }
        playerState.status = 'error';
        playerState.error = failures.join('；').slice(0, 300);
        notifyChanged();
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
        notifyChanged();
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
        if (!d.queue.length) { pause(); return; }
        let idx = playerState.queueIndex + 1;
        if (!manual && d.mode === 'one') idx = playerState.queueIndex;
        else if (d.mode === 'shuffle' && d.queue.length > 1) {
            do { idx = Math.floor(Math.random() * d.queue.length); } while (idx === playerState.queueIndex);
        }
        if (idx >= d.queue.length) {
            if (!manual && d.mode === 'order') { pause(); return; }
            idx = 0;
        }
        void play(d.queue[idx], { index: idx });
    }

    function previous() {
        const prevKey = playHistory.pop();
        if (prevKey && findTrack(prevKey)) void play(prevKey, { history: playHistory });
        else {
            const d = libData();
            const idx = Math.max(0, playerState.queueIndex - 1);
            if (d.queue[idx]) void play(d.queue[idx], { index: idx });
        }
    }

    function seek(pos) {
        if (!audio?.src) return;
        const dur = audio.duration;
        if (Number.isFinite(dur)) audio.currentTime = Math.max(0, Math.min(dur, Number(pos) || 0));
    }

    const MusicPlayer = { init: initPlayer, state: playerState, current: currentTrack, play, pause, resume, next, previous, seek, get audio() { return audio; } };
    window.MusicPlayer = MusicPlayer;

    // ═══════════════════════════════════════════════════════════════════
    // 5. Lumen + Mine 双界面 UI 渲染器
    // ═══════════════════════════════════════════════════════════════════
    const e = OVOMusicCore.escape;
    const DEFAULT_COVER = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6c7ae0"/><stop offset="100%" stop-color="#9b6bc2"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="150" cy="150" r="64" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="10"/><circle cx="150" cy="150" r="18" fill="rgba(255,255,255,0.85)"/></svg>');
    const platformNames = { netease: '网易云', tencent: 'QQ 音乐', kuwo: '酷我', kugou: '酷狗', qishui: '汽水', joox: 'JOOX', bilibili: 'B站', local: '本地' };

    const SVG = {
        back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
        down: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
        gear: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>',
        edit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
        shuffle: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
        search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
        home: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/></svg>',
        user: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6"/></svg>',
        cloud: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
        plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
        play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 5v14l11-7z"/></svg>',
        pause: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
        prev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="5" y="6" width="2" height="12" rx="1"/><path d="M18 6.5v11L9 12z"/></svg>',
        next: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="17" y="6" width="2" height="12" rx="1"/><path d="M6 6.5v11L15 12z"/></svg>',
        heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
        heartFill: '<svg viewBox="0 0 24 24" width="18" height="18" fill="#ff5468" stroke="#ff5468" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
        comment: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.5-5A8.5 8.5 0 1 1 21 11.5z"/></svg>',
        together: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 14v-3a9 9 0 0 1 18 0v3M3 12h4v8H3zm14 0h4v8h-4z"/></svg>',
        share: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M8 7l4-4 4 4"/></svg>',
        queue: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
        disc: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>',
        more: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
        close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
        bird: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M21 7c-2.2.4-4 1.6-5.2 3.2-1.8-1.2-4.2-1.4-6.3-.4L4 7.5l2.4 4.3C5.5 13 5 14.5 5 16h5l2 3 1.5-3H17c2.2 0 4-1.8 4-4 0-1.8-.8-3.4-2-4.4L21 7z"/></svg>'
    };

    // 使用真实公开网易云歌单 ID，保证秒出封面与完整曲目
    const REC_CARDS = [
        { id: 'rec_2250011882', plId: '2250011882', name: '『黑胶vip』钱都花了，听点好的', count: '12.2万', cover: DEFAULT_COVER, tracks: [] },
        { id: 'rec_2884035', plId: '2884035', name: '精选热歌｜适合单曲循环的热门歌曲', count: '1.6万', cover: DEFAULT_COVER, tracks: [] },
        { id: 'rec_71385702', plId: '71385702', name: '欧美韩中节奏感与温柔夜色精选', count: '2.7万', cover: DEFAULT_COVER, tracks: [] },
        { id: 'rec_5059642708', plId: '5059642708', name: '日语治愈旋律与私人电台', count: '8.4万', cover: DEFAULT_COVER, tracks: [] }
    ];

    const CHARTS = [
        { id: '19723756', name: '飙升榜', freq: '每天更新', cover: DEFAULT_COVER, tracks: [] },
        { id: '3779629', name: '新歌榜', freq: '每天更新', cover: DEFAULT_COVER, tracks: [] },
        { id: '3778678', name: '热歌榜', freq: '每周四更新', cover: DEFAULT_COVER, tracks: [] }
    ];

    const HOT_WORDS = ['周杰伦', 'DOUDOU', '陈奕迅', '陶喆', '邓紫棋', '林俊杰', '方大同', '满舒克'];
    const WAVE_BARS = [28, 45, 70, 52, 88, 64, 40, 76, 95, 58, 42, 82, 68, 48, 90, 74, 36, 62, 84, 50, 72, 92, 60, 44, 78, 66, 38, 86, 54, 42, 74, 62, 48, 80, 56, 34];

    const ui = {
        tab: 'recommend', // 'recommend' | 'mine'
        subView: 'none',  // 'none' | 'search' | 'detail' | 'comments'
        detailData: null, // { sourceId, playlistId, name, cover, description, countText, tracks }
        playerOpen: false,
        playerMode: 'cover', // 'cover' | 'vinyl' | 'lyrics'
        searchQuery: '',
        searchResults: [],
        searchLoading: false,
        searchError: '',
        together: null,
        sheetHtml: ''
    };

    let screenEl, floatEl, discoveryLoaded = false;

    function fmtDuration(sec) {
        const s = Math.max(0, Math.floor(sec || 0));
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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

    async function loadDiscoveryFeeds(force = false) {
        if (discoveryLoaded && !force) return;
        discoveryLoaded = true;
        REC_CARDS.forEach(async card => {
            try {
                const res = await MusicProviders.run('playlist', card.plId, 'netease');
                if (res?.tracks?.length) {
                    card.tracks = rememberTracks(res.tracks.slice(0, 40));
                    card.cover = res.cover || card.tracks[0].cover || DEFAULT_COVER;
                    if (ui.tab === 'recommend' && ui.subView === 'none') renderApp();
                }
            } catch (_) {}
        });
        CHARTS.forEach(async chart => {
            try {
                const res = await MusicProviders.run('playlist', chart.id, 'netease');
                if (res?.tracks?.length) {
                    chart.tracks = rememberTracks(res.tracks.slice(0, 60));
                    chart.cover = res.cover || chart.tracks[0].cover || DEFAULT_COVER;
                    if (ui.tab === 'recommend' && ui.subView === 'none') renderApp();
                }
            } catch (_) {}
        });
    }

    async function runSearch(kw) {
        const q = String(kw ?? ui.searchQuery).trim();
        ui.searchQuery = q;
        if (!q) {
            ui.searchResults = [];
            ui.searchError = '';
            renderApp();
            return;
        }
        ui.searchLoading = true;
        ui.searchError = '';
        renderApp();
        try {
            const res = await MusicProviders.run('search', q, db.musicSettings.source || 'netease', { page: 1 });
            ui.searchResults = rememberTracks(res.tracks || []);
        } catch (err) {
            ui.searchError = err.message || '搜索失败，请切换曲库或重试';
        } finally {
            ui.searchLoading = false;
            renderApp();
        }
    }

    // ── Render: 1. 推荐界面（无齿轮、无每日推荐、顶部搜索框点击跳转搜歌、最近收听可删除/清空） ──
    function renderRecommendPage() {
        const curKey = MusicPlayer.current()?.key;
        const recHtml = REC_CARDS.map((c, idx) => `
            <div class="music-rail-card" data-open-rec="${idx}">
                <div class="music-rail-cover">
                    <img src="${e(c.cover || DEFAULT_COVER)}" alt="">
                    <span class="music-rail-count">▶ ${e(c.count)}</span>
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
                    <img class="music-chart-cover" src="${e(ch.cover || DEFAULT_COVER)}" alt="">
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
            <div class="music-discovery">
                <div class="music-greet">
                    <div class="music-greet-hello">${getGreeting()}</div>
                    <div class="music-greet-sub">点击下方搜索框搜歌，或探索热门歌单与榜单</div>
                    <button type="button" class="music-search-pill" data-act="goto-search">
                        ${SVG.search}
                        <span>${e(ui.searchQuery || '搜索歌曲、歌手或专辑')}</span>
                    </button>
                </div>
                <section class="music-section">
                    <div class="music-section-head"><h3>为你推荐的歌单</h3><span>精选歌单</span></div>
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

    // ── Render: 搜歌界面（由推荐页输入框进入，无右上角齿轮） ──
    function renderSearchSubView() {
        const curKey = MusicPlayer.current()?.key;
        const src = db.musicSettings.source || 'netease';
        const bodyHtml = ui.searchLoading
            ? '<div style="text-align:center;padding:36px 0;color:var(--c-music-accent);font-size:13px;">正在全网搜索音源…</div>'
            : ui.searchError
                ? `<div style="padding:20px;text-align:center;color:var(--c-music-primary);font-size:13px;">${e(ui.searchError)}</div>`
                : ui.searchResults.length
                    ? ui.searchResults.map(t => renderTrackRow(t, { curKey })).join('')
                    : `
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
                    `;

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
                        <input id="ovo-search-input" class="music-search-input" type="search" value="${e(ui.searchQuery)}" placeholder="输入歌名、歌手…" autocomplete="off">
                    </div>
                    <select id="ovo-source-select" class="music-source-select">
                        ${['netease', 'tencent', 'kuwo', 'kugou'].map(s => `<option value="${s}" ${src === s ? 'selected' : ''}>${platformNames[s]}</option>`).join('')}
                    </select>
                </form>
                <div class="music-list">${bodyHtml}</div>
            </div>
        `;
    }

    // ── Render: 2. 「我的」界面（单个 user 头像、点击头像才编辑、自定义数字、无默认 Liked、歌单带 + 号） ──
    function renderMinePage() {
        const p = db.musicProfile;
        const d = libData();
        const albums = d.playlists.filter(pl => pl.isAlbum);
        const userPlaylists = d.playlists.filter(pl => !pl.isAlbum);

        const albumsHtml = albums.length ? albums.map(al => {
            const cov = al.cover || findTrack(al.keys[0])?.cover || DEFAULT_COVER;
            return `
                <div class="music-mine-album-card" data-open-list="${e(al.id)}">
                    <div class="music-mine-album-cover"><img src="${e(cov)}" alt=""></div>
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
                    <div class="music-playlist-cover"><img src="${e(cov)}" alt=""></div>
                    <div class="music-playlist-name">${e(pl.name)}</div>
                </div>
            `;
        }).join('') : `
            <div style="grid-column:1/-1;text-align:center;padding:20px 0;color:var(--c-music-accent);font-size:12px;">
                暂无歌单，点右侧 ＋ 新建或导入歌单
            </div>
        `;

        return `
            <div class="music-mine-bg-layer" style="background-image:url('${e(p.bgImage || p.userAvatar || DEFAULT_COVER)}');"></div>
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
                        <img src="${e(p.userAvatar || DEFAULT_COVER)}" alt="">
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

    // ── Render: 3. 歌单详情页（1:1 还原图7全幅沉浸式样式 + 自定义封面/名字 + 无底栏） ──
    function renderDetailSubView() {
        const info = ui.detailData;
        if (!info) return '';
        const tracks = (info.tracks || []).map(t => findTrack(t.key) || t).filter(Boolean);
        const curKey = MusicPlayer.current()?.key;

        // 准确判断当前歌单/榜单是否已收藏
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
                    <img src="${e(t.cover || DEFAULT_COVER)}" alt="">
                    <div class="sp-detail-song">
                        <div class="sp-detail-sname">${e(t.name)}</div>
                        <div class="sp-detail-sart">${e(t.artist)}</div>
                    </div>
                    <button type="button" class="sp-detail-heart" data-toggle-heart="${e(t.key)}" aria-label="喜欢">${liked ? SVG.heartFill : SVG.heart}</button>
                </div>
            `;
        }).join('') : '<div style="text-align:center;padding:44px 0;color:rgba(255,255,255,0.45);font-size:13px;">歌单暂无歌曲，去搜索页添加喜欢的歌吧</div>';

        return `
            <div class="sp-detail-shell">
                <div class="sp-detail-scroll">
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
                        <span>♡</span>
                    </div>
                    <div>${rowsHtml}</div>
                </div>
            </div>
        `;
    }

    function renderTrackRow(t, opts = {}) {
        const isPlaying = opts.curKey === t.key;
        return `
            <div class="music-song" ${isPlaying ? 'data-playing="1"' : ''} data-play-key="${e(t.key)}">
                <div class="music-song-cover"><img src="${e(t.cover || DEFAULT_COVER)}" alt=""></div>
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

    // ── Render: 底部一体化玻璃坞（歌单详情页自动隐藏） ──
    function renderBottomDock() {
        if (ui.subView === 'detail') return '';
        const cur = MusicPlayer.current();
        const isPlaying = ['playing', 'buffering'].includes(MusicPlayer.state.status);
        const nowBarHtml = cur ? `
            <div class="music-now-bar" data-act="open-player">
                <div class="music-birds">${SVG.bird}${SVG.bird}${SVG.bird}</div>
                <div class="music-now-bar-cover" ${isPlaying ? 'data-playing="1"' : ''}>
                    <img src="${e(cur.cover || DEFAULT_COVER)}" alt="">
                </div>
                <div class="music-now-bar-info">
                    <div class="music-now-bar-title">${e(cur.name)}</div>
                    <div class="music-now-bar-artist">${e(MusicPlayer.state.error || cur.artist)}</div>
                </div>
                <div class="music-now-bar-controls">
                    <button type="button" class="music-now-bar-btn" data-act="prev-song">${SVG.prev}</button>
                    <button type="button" class="music-now-bar-btn" data-act="toggle-play">${isPlaying ? SVG.pause : SVG.play}</button>
                    <button type="button" class="music-now-bar-btn" data-act="next-song">${SVG.next}</button>
                </div>
            </div>
        ` : '';

        return `
            <div class="music-bottom-dock">
                ${nowBarHtml}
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

    // ── Render: 全屏 Lumen 播放器 ──
    function renderFullPlayer() {
        const cur = MusicPlayer.current();
        if (!ui.playerOpen || !cur) return '';
        const isPlaying = ['playing', 'buffering'].includes(MusicPlayer.state.status);
        const isLiked = libData().liked.includes(cur.key);
        const pos = MusicPlayer.audio?.currentTime || libData().position || 0;
        const dur = (Number.isFinite(MusicPlayer.audio?.duration) && MusicPlayer.audio.duration > 0) ? MusicPlayer.audio.duration : (cur.duration || 1);
        const ratio = Math.max(0, Math.min(1, pos / dur));
        const litIdx = Math.floor(ratio * WAVE_BARS.length);

        const lyrics = MusicPlayer.state.lyric;
        let activeLrcIdx = -1;
        for (let i = 0; i < lyrics.length; i++) {
            if (lyrics[i].time <= pos + MusicPlayer.state.lyricOffset) activeLrcIdx = i;
            else break;
        }
        const peekLine = activeLrcIdx >= 0 ? lyrics[activeLrcIdx].text : (lyrics[0]?.text || '点击封面切换发光歌词');

        let centerStageHtml = '';
        if (ui.playerMode === 'lyrics') {
            centerStageHtml = `
                <div class="mp-lyrics-wrap" data-act="cycle-player-mode">
                    <div class="mp-lyrics" id="ovo-lumen-lyrics">
                        ${lyrics.length
                            ? lyrics.map((l, i) => `<div class="mp-lyric-line" ${i === activeLrcIdx ? 'data-active="1"' : ''} data-seek-lrc="${l.time}">${e(l.text)}</div>`).join('')
                            : `<div style="text-align:center;padding-top:110px;color:rgba(255,255,255,0.45);font-size:14px;">${e(MusicPlayer.state.lyricText || '纯音乐 / 暂未获取到歌词')}</div>`}
                    </div>
                </div>
            `;
        } else if (ui.playerMode === 'vinyl') {
            centerStageHtml = `
                <div class="music-player-vinyl-area" data-act="cycle-player-mode">
                    <div class="music-player-vinyl" ${isPlaying ? 'data-spinning="1"' : ''}>
                        <div class="music-player-vinyl-groove music-player-vinyl-groove-1"></div>
                        <div class="music-player-vinyl-groove music-player-vinyl-groove-2"></div>
                        <div class="music-player-vinyl-groove music-player-vinyl-groove-3"></div>
                        <div class="music-player-vinyl-center">
                            <img class="music-player-vinyl-cover" src="${e(cur.cover || DEFAULT_COVER)}" alt="">
                        </div>
                    </div>
                    <div class="music-player-tonearm" ${isPlaying ? 'data-playing="1"' : ''}>
                        <div class="music-player-tonearm-pivot"></div>
                        <div class="music-player-tonearm-arm"></div>
                        <div class="music-player-tonearm-head"></div>
                    </div>
                </div>
                <div class="mp-lyric-peek">${e(peekLine)}</div>
            `;
        } else {
            centerStageHtml = `
                <div class="mp-cover-area" data-act="cycle-player-mode">
                    <div class="mp-cover" ${!isPlaying ? 'data-paused="1"' : ''}>
                        <img src="${e(cur.cover || DEFAULT_COVER)}" alt="">
                    </div>
                    <div class="mp-lyric-peek">${e(peekLine)}</div>
                </div>
            `;
        }

        const waveHtml = WAVE_BARS.map((h, i) => `
            <i style="height:${Math.round(h * 0.34)}px" ${i < litIdx ? 'data-lit="1"' : ''} ${i === litIdx ? 'data-head="1"' : ''}></i>
        `).join('');

        return `
            <div class="music-player mp-lumen">
                <div class="mp-ambient">
                    <span class="mp-blob mp-blob-1"></span>
                    <span class="mp-blob mp-blob-2"></span>
                    <span class="mp-blob mp-blob-3"></span>
                    <span class="mp-vignette"></span>
                </div>
                <div class="mp-top">
                    <button type="button" class="mp-top-btn" data-act="close-player">${SVG.down}</button>
                    <div class="mp-titles">
                        <div class="mp-song">${e(cur.name)}</div>
                        <button type="button" class="mp-artist">${e(cur.artist)} · ${e(platformNames[cur.platform] || '在线')}</button>
                    </div>
                    <div class="mp-top-actions">
                        <button type="button" class="mp-top-btn" data-act="toggle-vinyl" title="切换唱片/封面">${SVG.disc}</button>
                        <button type="button" class="mp-top-btn" data-song-menu="${e(cur.key)}">${SVG.more}</button>
                    </div>
                </div>
                <div class="mp-body">${centerStageHtml}</div>
                <div class="mp-progress-area">
                    <div class="mp-wave" id="ovo-wave-bar">${waveHtml}</div>
                    <div class="mp-times">
                        <span id="ovo-p-cur">${fmtDuration(pos)}</span>
                        <span id="ovo-p-dur">${fmtDuration(dur)}</span>
                    </div>
                </div>
                <div class="mp-controls">
                    <button type="button" class="mp-ctrl-side" data-act="toggle-like-cur">${isLiked ? SVG.heartFill : SVG.heart}</button>
                    <button type="button" class="mp-ctrl-side" data-act="prev-song">${SVG.prev}</button>
                    <button type="button" class="mp-ctrl-play" data-act="toggle-play">${isPlaying ? SVG.pause : SVG.play}</button>
                    <button type="button" class="mp-ctrl-side" data-act="next-song">${SVG.next}</button>
                    <button type="button" class="mp-ctrl-side" data-act="open-queue">${SVG.queue}</button>
                </div>
                <div class="mp-social">
                    <button type="button" class="mp-social-btn" data-act="open-together">${SVG.together}<span>一起听</span></button>
                    <button type="button" class="mp-social-btn" data-act="open-comments">${SVG.comment}<span>乐评</span></button>
                    <button type="button" class="mp-social-btn" data-act="share-song">${SVG.share}<span>分享</span></button>
                </div>
            </div>
        `;
    }

    function renderCommentsSubView() {
        const cur = MusicPlayer.current();
        if (!cur) return '';
        const list = (db.musicProfile.comments && db.musicProfile.comments[cur.key]) || [
            { author: '云村乐友', text: '这首旋律很适合安静戴着耳机听。', time: '刚刚' }
        ];
        return `
            <div class="mcmt-page">
                <div class="mcmt-nav">
                    <button type="button" class="music-header-action" data-act="close-subview">${SVG.back}</button>
                    <b style="font-size:15px;">歌曲乐评 (${list.length})</b>
                </div>
                <div class="mcmt-song">
                    <div class="mcmt-song-cover"><img src="${e(cur.cover || DEFAULT_COVER)}" alt=""></div>
                    <div style="flex:1;min-width:0;">
                        <div style="font-weight:700;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e(cur.name)}</div>
                        <div style="font-size:11.5px;color:var(--c-music-accent);margin-top:2px;">${e(cur.artist)}</div>
                    </div>
                </div>
                <div class="mcmt-list">
                    ${list.map(c => `
                        <div class="mcmt-item">
                            <div class="mcmt-ava">${e((c.author || '友').slice(0, 1))}</div>
                            <div style="flex:1;min-width:0;">
                                <div style="font-size:11.5px;color:var(--c-music-accent);font-weight:600;">${e(c.author)}</div>
                                <div style="font-size:13px;line-height:1.6;margin-top:3px;">${e(c.text)}</div>
                                <div style="font-size:10px;color:var(--c-music-accent);margin-top:5px;">${e(c.time || '刚刚')}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <form id="ovo-cmt-form" class="mcmt-input-bar">
                    <input id="ovo-cmt-input" class="mcmt-input" placeholder="写下此刻听歌的心情…">
                    <button type="submit" class="mcmt-send">发送</button>
                </form>
            </div>
        `;
    }

    function openSheet(title, bodyHtml) {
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
        ui.sheetHtml = '';
        renderApp();
    }

    // ── 弹窗：点击「我的」头像编辑主页资料（网名、签名、头像、背景图 + 听歌/等级/关注/粉丝自定义数字） ──
    function openEditProfileSheet() {
        const p = db.musicProfile;
        openSheet('编辑主页资料', `
            <div style="font-size:12px;color:var(--c-music-accent);">我的网名</div>
            <input id="prof-unick" class="music-field" value="${e(p.userNickname)}" placeholder="输入网名">
            <div style="font-size:12px;color:var(--c-music-accent);">个性签名</div>
            <input id="prof-sig" class="music-field" value="${e(p.signature)}" placeholder="生きた証は眠る">
            <div style="font-size:12px;color:var(--c-music-accent);">头像链接 URL</div>
            <input id="prof-uava" class="music-field" value="${e(p.userAvatar)}" placeholder="https://...">
            <div style="font-size:12px;color:var(--c-music-accent);">主页背景模糊底图 URL</div>
            <input id="prof-bg" class="music-field" value="${e(p.bgImage)}" placeholder="https://...">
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

    // ── 弹窗：自定义当前歌单封面与名称（详情页右上角触发） ──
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

    // ── 弹窗：音乐设置（仅在「我的」页齿轮打开） ──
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
            <button type="button" class="music-opt-row" data-act="import-local-files">导入本地音频文件 (.mp3 / .flac / .lrc)</button>
            <button type="button" class="music-opt-row" data-act="export-json">导出音乐库备份 (.json)</button>
        `);
    }

    function openTogetherSheet() {
        const chars = Array.isArray(db.characters) ? db.characters : [];
        if (!ui.together) {
            const rows = chars.length ? chars.map(c => `
                <button type="button" class="music-opt-row" data-invite-char="${e(c.id)}">
                    <img src="${e(c.avatar || DEFAULT_COVER)}" style="width:38px;height:38px;border-radius:50%;object-fit:cover;">
                    <div style="flex:1;min-width:0;">
                        <div style="font-weight:700;">${e(c.remarkName || c.realName || c.name)}</div>
                        <div style="font-size:11px;color:var(--c-music-accent);">邀请一起听当前歌曲</div>
                    </div>
                </button>
            `).join('') : '<div style="text-align:center;padding:24px 0;color:var(--c-music-accent);font-size:13px;">通讯录暂无角色</div>';
            openSheet('邀请角色一起听', rows);
            return;
        }
        const c = chars.find(x => x.id === ui.together.charId);
        const cur = MusicPlayer.current();
        const msgsHtml = ui.together.messages.map(m => `
            <div style="padding:10px 12px;border-radius:12px;background:${m.role === 'user' ? 'var(--c-music-primary-dim)' : 'var(--c-music-surface)'};font-size:13px;line-height:1.5;">
                <b>${m.role === 'user' ? '我' : e(c?.remarkName || c?.realName || 'TA')}：</b>${e(m.content)}
            </div>
        `).join('') || '<div style="text-align:center;padding:18px 0;color:var(--c-music-accent);font-size:12px;">发句话聊聊这首歌吧~</div>';

        openSheet(`和 ${c?.remarkName || c?.realName || 'TA'} 一起听`, `
            ${cur ? `<div style="font-size:12px;color:var(--c-music-accent);">正在共听：《${e(cur.name)}》- ${e(cur.artist)}</div>` : ''}
            <div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">${msgsHtml}</div>
            <form id="ovo-tog-form" style="display:flex;gap:8px;margin-top:6px;">
                <input id="ovo-tog-inp" class="music-field" placeholder="聊聊这首歌…" ${ui.together.busy ? 'disabled' : ''}>
                <button type="submit" class="mcmt-send" ${ui.together.busy ? 'disabled' : ''}>${ui.together.busy ? '…' : '发送'}</button>
            </form>
            <button type="button" class="music-opt-row" style="justify-content:center;color:var(--c-music-primary);" data-act="end-together">结束一起听</button>
        `);
    }

    async function sendTogetherChat(question) {
        const session = ui.together;
        const c = (db.characters || []).find(x => x.id === session?.charId);
        if (!c || !question || session.busy) return;
        session.messages.push({ role: 'user', content: question });
        session.busy = true;
        openTogetherSheet();
        try {
            const cur = MusicPlayer.current();
            const sysPrompt = `你是${c.realName || c.name}，正在与用户一起听音乐。角色设定：${OVOMusicCore.text(c.persona, 4000)}\n当前歌曲：${cur ? `《${cur.name}》- ${cur.artist}` : '暂无'}。${MusicPlayer.state.lyricText ? '歌词片段：' + OVOMusicCore.text(MusicPlayer.state.lyricText, 1200) : ''}\n请贴合人设自然对话，简短真诚。`;
            if (typeof window.getApiConfigForFeature === 'function' && typeof window.fetchAiResponse === 'function') {
                const cfg = window.getApiConfigForFeature('chat', db.apiSettings, { character: c });
                const body = { model: cfg.model, messages: [{ role: 'system', content: sysPrompt }, ...session.messages.slice(-10)], temperature: 0.75 };
                const reply = await window.fetchAiResponse(cfg, body, window.getApiConfigHeaders(cfg), window.getApiConfigEndpoint(cfg), false);
                const clean = String(reply || '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').trim();
                if (clean) session.messages.push({ role: 'assistant', content: clean });
            } else {
                session.messages.push({ role: 'assistant', content: `这首《${cur?.name || '歌'}》我也挺喜欢的，和你一起听感觉很安静。` });
            }
        } catch (err) {
            showToastMsg(err.message || '回复失败');
        } finally {
            session.busy = false;
            if (ui.together === session) openTogetherSheet();
        }
    }

    function shareTrackToChatOrMoments(t) {
        if (!t) return showToastMsg('请先选择一首歌曲');
        const chars = Array.isArray(db.characters) ? db.characters : [];
        const rows = chars.map(c => `
            <button type="button" class="music-opt-row" data-share-to-cid="${e(c.id)}" data-share-key="${e(t.key)}">
                <img src="${e(c.avatar || DEFAULT_COVER)}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;">
                <span style="flex:1;font-weight:600;">分享给 ${e(c.remarkName || c.realName || c.name)}</span>
            </button>
        `).join('');
        openSheet(`分享《${t.name}》`, `
            ${rows}
            <button type="button" class="music-opt-row" style="justify-content:center;font-weight:600;" data-share-to-mom="${e(t.key)}">发布到朋友圈动态</button>
        `);
    }

    function renderApp() {
        if (!screenEl) return;
        applyAutoTheme();
        const hasNowBar = !!MusicPlayer.current();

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
                ${ui.subView === 'comments' ? renderCommentsSubView() : ''}
                ${ui.sheetHtml}
            </div>
        `;
        renderFloatBall();
    }

    function renderFloatBall() {
        if (!floatEl) return;
        const cur = MusicPlayer.current();
        const isPlaying = ['playing', 'buffering'].includes(MusicPlayer.state.status);
        const visible = !!cur && !screenEl.classList.contains('active') && ['playing', 'paused', 'buffering'].includes(MusicPlayer.state.status);
        floatEl.hidden = !visible;
        if (visible) {
            floatEl.innerHTML = `
                <div class="music-float-cover-wrap" ${isPlaying ? 'data-playing="1"' : ''}>
                    <img src="${e(cur.cover || DEFAULT_COVER)}" style="width:100%;height:100%;object-fit:cover;" alt="">
                </div>
                <span style="max-width:96px;font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e(cur.name)}</span>
            `;
        }
    }

    function bindEvents() {
        screenEl.addEventListener('click', async ev => {
            const el = ev.target.closest('[data-act], [data-tab], [data-play-key], [data-open-rec], [data-open-chart], [data-open-list], [data-hot-kw], [data-song-menu], [data-del-recent], [data-toggle-heart], [data-set-theme], [data-invite-char], [data-share-to-cid], [data-share-to-mom], [data-seek-lrc], #ovo-wave-bar, #ovo-sheet-ov');
            if (!el) return;

            if (el.id === 'ovo-sheet-ov' && ev.target === el) { closeSheet(); return; }

            if (el.id === 'ovo-wave-bar') {
                const rect = el.getBoundingClientRect();
                const dur = (Number.isFinite(MusicPlayer.audio?.duration) && MusicPlayer.audio.duration > 0) ? MusicPlayer.audio.duration : (MusicPlayer.current()?.duration || 0);
                if (dur > 0) MusicPlayer.seek(Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)) * dur);
                return;
            }

            if (el.dataset.seekLrc !== undefined) {
                ev.stopPropagation();
                MusicPlayer.seek(Math.max(0, Number(el.dataset.seekLrc) - MusicPlayer.state.lyricOffset));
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
                await toggleLikeTrack(el.dataset.toggleHeart);
                renderApp();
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
                    <button type="button" class="music-opt-row" data-act="share-key" data-key="${e(t.key)}">分享给角色 / 发朋友圈</button>
                `);
                return;
            }

            if (el.dataset.playKey && !el.closest('[data-song-menu], [data-del-recent], [data-toggle-heart]')) {
                const key = el.dataset.playKey;
                const listKeys = ui.subView === 'search'
                    ? ui.searchResults.map(t => t.key)
                    : ui.subView === 'detail'
                        ? (ui.detailData?.tracks || []).map(t => t.key)
                        : [key];
                ui.playerOpen = true;
                void MusicPlayer.play(key, { queue: listKeys });
                renderApp();
                return;
            }

            if (el.dataset.setTheme) {
                db.musicSettings.themeMode = el.dataset.setTheme;
                await saveLibrary();
                openSettingsSheet();
                return;
            }

            if (el.dataset.inviteChar) {
                ui.together = { charId: el.dataset.inviteChar, messages: [], busy: false };
                openTogetherSheet();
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
                if (t && typeof db !== 'undefined') {
                    db.moments ||= [];
                    db.moments.unshift({
                        id: 'mom_' + Date.now(),
                        authorId: 'user',
                        authorName: db.musicProfile.userNickname || '我',
                        authorAvatar: db.musicProfile.userAvatar || DEFAULT_COVER,
                        text: '分享单曲 ~',
                        images: [],
                        musicShare: { name: t.name, artist: t.artist, cover: t.cover || DEFAULT_COVER, platform: t.platform, trackId: t.id },
                        timestamp: Date.now(),
                        likes: [],
                        comments: []
                    });
                    if (typeof window.saveData === 'function') await window.saveData();
                    if (typeof window.renderMoments === 'function') try { window.renderMoments(); } catch (_) {}
                    showToastMsg('已发布到朋友圈动态');
                }
                closeSheet();
                return;
            }

            const act = el.dataset.act;
            if (!act) return;
            if (act === 'exit-app') {
                ui.playerOpen = false;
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
            } else if (act === 'close-subview') {
                ui.subView = 'none';
                renderApp();
            } else if (act === 'open-player') {
                if (ev.target.closest('.music-now-bar-controls')) return;
                ui.playerOpen = true;
                renderApp();
            } else if (act === 'close-player') {
                ui.playerOpen = false;
                renderApp();
            } else if (act === 'cycle-player-mode') {
                ui.playerMode = ui.playerMode === 'lyrics' ? 'cover' : 'lyrics';
                renderApp();
            } else if (act === 'toggle-vinyl') {
                ui.playerMode = ui.playerMode === 'vinyl' ? 'cover' : 'vinyl';
                renderApp();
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
                if (cur) { await toggleLikeTrack(cur.key); renderApp(); }
            } else if (act === 'toggle-like-key') {
                await toggleLikeTrack(el.dataset.key);
                closeSheet();
                showToastMsg('已更新喜欢收藏');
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
                    void MusicPlayer.play(ts[0].key, { queue: ts.map(t => t.key) });
                    renderApp();
                }
            } else if (act === 'shuffle-detail-all') {
                const ts = ui.detailData?.tracks || [];
                if (ts.length) {
                    const idx = Math.floor(Math.random() * ts.length);
                    ui.playerOpen = true;
                    void MusicPlayer.play(ts[idx].key, { queue: ts.map(t => t.key), index: idx });
                    renderApp();
                }
            } else if (act === 'collect-detail') {
                const info = ui.detailData;
                if (!info) return;
                const existing = libData().playlists.find(p => (info.playlistId && p.id === info.playlistId) || (info.sourceId && p.sourceId === info.sourceId));
                if (existing) {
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
                const qKeys = libData().queue;
                const curKey = MusicPlayer.current()?.key;
                openSheet(`播放队列 (${qKeys.length})`, qKeys.map(k => findTrack(k)).filter(Boolean).map(t => renderTrackRow(t, { curKey })).join('') || '<div style="text-align:center;padding:20px;color:var(--c-music-accent);">队列为空</div>');
            } else if (act === 'open-comments') {
                ui.subView = 'comments';
                renderApp();
            } else if (act === 'open-together') {
                openTogetherSheet();
            } else if (act === 'end-together') {
                ui.together = null;
                closeSheet();
            } else if (act === 'share-song') {
                shareTrackToChatOrMoments(MusicPlayer.current());
            } else if (act === 'share-key') {
                shareTrackToChatOrMoments(findTrack(el.dataset.key));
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
                inp.accept = 'audio/*,.mp3,.m4a,.flac,.wav,.lrc';
                inp.multiple = true;
                inp.onchange = async () => {
                    if (!inp.files?.length) return;
                    try {
                        const n = await importFiles(inp.files);
                        closeSheet();
                        showToastMsg(`已导入 ${n} 首本地歌曲`);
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
            } else if (ev.target.id === 'ovo-cmt-form') {
                const cur = MusicPlayer.current();
                const val = document.getElementById('ovo-cmt-input')?.value.trim();
                if (!cur || !val) return;
                db.musicProfile.comments ||= {};
                db.musicProfile.comments[cur.key] ||= [];
                db.musicProfile.comments[cur.key].unshift({
                    author: db.musicProfile.userNickname || '我',
                    text: val,
                    time: '刚刚'
                });
                await saveLibrary();
                renderApp();
            } else if (ev.target.id === 'ovo-tog-form') {
                const q = document.getElementById('ovo-tog-inp')?.value.trim();
                if (q) await sendTogetherChat(q);
            }
        });

        screenEl.addEventListener('change', async ev => {
            if (ev.target.id === 'ovo-source-select') {
                db.musicSettings.source = ev.target.value;
                await saveLibrary();
                if (ui.searchQuery) await runSearch(ui.searchQuery);
            } else if (ev.target.id === 'set-provider') {
                db.musicSettings.provider = ev.target.value;
                await saveLibrary();
                showToastMsg('已切换默认解析线路');
            } else if (ev.target.id === 'set-quality') {
                db.musicSettings.quality = Number(ev.target.value);
                await saveLibrary();
            }
        });

        window.addEventListener('ovo-music-change', () => {
            if (screenEl.classList.contains('active')) renderApp();
            else renderFloatBall();
        });

        window.addEventListener('ovo-music-progress', () => {
            if (!screenEl.classList.contains('active') || !ui.playerOpen) return;
            const cur = MusicPlayer.current();
            if (!cur) return;
            const pos = MusicPlayer.audio?.currentTime || 0;
            const dur = (Number.isFinite(MusicPlayer.audio?.duration) && MusicPlayer.audio.duration > 0) ? MusicPlayer.audio.duration : (cur.duration || 1);
            const curEl = document.getElementById('ovo-p-cur');
            const durEl = document.getElementById('ovo-p-dur');
            if (curEl) curEl.textContent = fmtDuration(pos);
            if (durEl) durEl.textContent = fmtDuration(dur);
            const bars = document.querySelectorAll('#ovo-wave-bar i');
            const litIdx = Math.floor(Math.max(0, Math.min(1, pos / dur)) * bars.length);
            bars.forEach((b, i) => {
                b.toggleAttribute('data-lit', i < litIdx);
                b.toggleAttribute('data-head', i === litIdx);
            });
        });

        // 实时监听底包与系统的日夜间模式变化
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
        screenEl.classList.add('active');
        ui.playerOpen = true;
        if (meta.platform && meta.trackId && findTrack(`${meta.platform}:${meta.trackId}`)) {
            void MusicPlayer.play(`${meta.platform}:${meta.trackId}`);
            renderApp();
            return;
        }
        const found = await window.__searchOnlineMusicFn(`${meta.name || ''} ${meta.artist || ''}`);
        if (found[0]) {
            void MusicPlayer.play(found[0].key, { queue: found.map(t => t.key) });
            renderApp();
        } else {
            showToastMsg('暂未找到可播放音源');
        }
    };

    window.__openMusicTogetherWith = function (charId, invMeta) {
        initMusicModule();
        screenEl.classList.add('active');
        ui.together = { charId, messages: [], busy: false };
        if (invMeta?.songName) {
            void window.__playMusicByMeta({ name: invMeta.songName, artist: invMeta.artist || '' });
        }
        openTogetherSheet();
    };

    window.getPublicMusicSummaryForAI = function () {
        try {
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
            floatEl.addEventListener('click', () => window.openMusicStandaloneApp());
            document.body.appendChild(floatEl);
        }
        bindEvents();
        renderApp();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMusicModule);
    else initMusicModule();
})();
