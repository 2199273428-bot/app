/* ===== 收藏：长按气泡 → 收藏（多选）→ 收进一个收藏卡片；Menu → 收藏 里查看 =====
 * 可收藏：文字消息、语音（保存转写文字；角色的语音若有 Fish Audio 音频也一并保存）、图片（文字描述的照片/视频卡片）
 * 数据：db.favorites = [ 收藏卡片 ]
 *   收藏卡片 = { id, chatId, chatType, chatName, at, items:[ { msgId, kind:'text'|'voice'|'photo', text,
 *               role:'user'|'assistant', senderId, name, msgAt, voiceId?, hasAudio? } ] }
 *   一次多选的消息放在同一张卡片里；只选一条也是一张卡片。
 *   只存文字快照，不存头像（头像显示时按聊天实时取）。原消息之后被删除 / 编辑，收藏内容不变。
 * 语音音频：单独存在自己的 IndexedDB「uwu_fav_audio」，不占主数据库，不受 Fish 缓存上限影响；
 *   参与「储存空间」的分模块备份（备份里以 base64 保存）。
 * 分享：把一张卡片以文字消息发到某个聊天里（不会自动触发回复），让角色看到。
 */
(function () {
    'use strict';

    try { if (typeof globalSettingKeys !== 'undefined' && Array.isArray(globalSettingKeys) && globalSettingKeys.indexOf('favorites') < 0) globalSettingKeys.push('favorites'); } catch (e) {}

    // ---------- 小工具 ----------
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const toast = m => { if (typeof showToast === 'function') showToast(m); };
    const save = () => { try { if (typeof saveData === 'function') return saveData(); } catch (e) {} };
    const p2 = n => String(n).padStart(2, '0');
    const uid = () => 'fav_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const zhS = s => (typeof zhToSimplified === 'function' ? zhToSimplified(String(s == null ? '' : s)) : String(s == null ? '' : s));
    const fmtDate = ts => { const d = new Date(ts); return `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };

    const ICON_STAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M0 0h24v24H0z" fill="none"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="m12 3.2 2.65 5.57 6.1.82-4.46 4.24 1.12 6.04L12 16.9l-5.41 2.97 1.12-6.04L3.25 9.6l6.1-.82z"/></svg>`;
    const ICON_STAR_ON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M0 0h24v24H0z" fill="none"/><path fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="m12 3.2 2.65 5.57 6.1.82-4.46 4.24 1.12 6.04L12 16.9l-5.41 2.97 1.12-6.04L3.25 9.6l6.1-.82z"/></svg>`;
    const sv = (inner, w) => `<svg viewBox="0 0 24 24" width="${w || 14}" height="${w || 14}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    const ICON_PLAY = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
    const ICON_STOP = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>`;
    const ICON_MIC = sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', 13);
    const ICON_IMG = sv('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/>', 13);
    const ICON_TEXT = sv('<path d="M4 6h16M4 12h16M4 18h10"/>', 13);
    const ICON_COPY = sv('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/>');
    const ICON_TRASH = sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.2A2 2 0 0 0 9 21h6a2 2 0 0 0 2-1.8L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>');
    const ICON_SHARE = sv('<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-8.5L2 8.5z"/>');
    const ICON_FILE = sv('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>', 13);
    const KIND_LABEL = { text: '文字', voice: '语音', photo: '图片', file: '文件' };
    const KIND_ICON = { text: ICON_TEXT, voice: ICON_MIC, photo: ICON_IMG, file: ICON_FILE };

    const chatOf = (id, type) => type === 'private' ? db.characters.find(c => c.id === id) : db.groups.find(g => g.id === id);
    const chatNow = () => { try { return (typeof currentChatId !== 'undefined' && currentChatId) ? chatOf(currentChatId, currentChatType) : null; } catch (e) { return null; } };
    const myNameOf = c => (c.myRemarkName && c.myRemarkName.trim()) || c.myName || '我';
    const charNameOf = c => (c.remarkName && c.remarkName.trim()) || c.realName || c.name || '对方';
    const chatTitle = (c, type) => type === 'private' ? charNameOf(c) : (c.name || '群聊');

    // ---------- 数据 ----------
    // 兼容上一版（一条一收藏）的数据：转成「带 items 的卡片」
    function list() {
        if (!Array.isArray(db.favorites)) db.favorites = [];
        if (db.favorites.some(f => !Array.isArray(f.items))) {
            db.favorites = db.favorites.map(f => Array.isArray(f.items) ? f : {
                id: f.id, chatId: f.chatId, chatType: f.chatType, chatName: f.chatName, at: f.at,
                items: [{ msgId: f.msgId, kind: f.kind, text: f.text, role: f.role, senderId: f.senderId || null, name: f.name, msgAt: f.msgAt }]
            });
        }
        return db.favorites;
    }
    const audioKey = (c, it) => c.id + '|' + it.msgId;
    function findItem(chatId, msgId) {
        for (const c of list()) {
            if (c.chatId !== chatId) continue;
            const it = c.items.find(x => x.msgId === msgId);
            if (it) return { coll: c, item: it };
        }
        return null;
    }

    // 返回 { kind, text } 或 null（表情包、转账、礼物、红包、通话、系统消息、真实图片等都不收藏）
    function classify(message) {
        if (!message || message.isWithdrawn) return null;
        if (message.fileCard) { /* 文件消息 content 可能为空 */ }
        let c = String(message.content || '');
        if (!c.trim() && !message.fileCard) return null;
        if (message.vote || message.isStatusUpdate || message.favCard) return null;
        if (message.fileCard && message.fileCard.name !== undefined || message.fileCard) {
            const f = message.fileCard, snap = { name: f.name || '未命名文件', size: f.size || 0, sizeText: f.sizeText || '', mime: f.mime || '', isText: !!f.isText };
            if (typeof f.content === 'string' && f.content.length < 300000) snap.content = f.content;
            if (typeof f.dataUrl === 'string' && f.dataUrl.length < 1500000) snap.dataUrl = f.dataUrl;
            return { kind: 'file', text: snap.name, file: snap };
        }
        if (message.parts && message.parts.some(p => p.type === 'image' || p.type === 'html')) return null;
        c = c.replace(/\[(.+?)发来的(照片|视频)[：:]([\s\S]+?)\]/g, '[$1发来的照片/视频：$3]');

        let m = c.match(/\[(?:.*?)的语音[：:]([\s\S]+?)\]/);
        if (m) return { kind: 'voice', text: m[1].trim() };
        m = c.match(/\[(?:.+?)发来的照片\/视频[：:]([\s\S]+?)\]/);
        if (m) return { kind: 'photo', text: m[1].trim() };

        const SPECIAL = [
            /表情包[：:]/, /转账[：:]/, /送来的礼物[：:]|送来了礼物[：:]/, /拼手气红包[：:]/,
            /下单了[：:]/, /发起了代付请求[：:]/, /通话记录[：:]/, /发来了一张图片[：:]/,
            /\[system:|\[system-display:/, /拍了拍/, /转发的聊天记录>/,
            /(?:接收|退回).*?的转账\]/, /已接收礼物\]/, /邀请.*?加入了群聊\]/, /修改群名为[：:]/, /更新状态为[：:]/
        ];
        if (SPECIAL.some(re => re.test(c))) return null;
        if (/^(https?:\/\/[^\s]+\.(?:jpg|jpeg|png|gif|webp|bmp|svg)|data:image\/[a-z]+;base64,)/i.test(c.trim())) return null;

        m = c.match(/\[(?:.*?)的消息[：:]([\s\S]+?)\]/);
        let t = m ? m[1] : ((c.match(/^\[.*?[：:]([\s\S]*)\]$/) || [])[1] || c);
        t = String(t).replace(/\[发送时间:.*?\]/g, '').trim();
        if (!t) return null;
        return { kind: 'text', text: t };
    }

    // ---------- 语音音频：独立 IndexedDB ----------
    const AUD_DB = 'uwu_fav_audio', AUD_ST = 'audio';
    let audDbP = null;
    function audDb() {
        if (audDbP) return audDbP;
        audDbP = new Promise(res => {
            try {
                if (typeof indexedDB === 'undefined') { res(null); return; }
                const rq = indexedDB.open(AUD_DB, 1);
                rq.onupgradeneeded = () => { rq.result.createObjectStore(AUD_ST, { keyPath: 'key' }); };
                rq.onsuccess = () => res(rq.result);
                rq.onerror = () => res(null);
                rq.onblocked = () => res(null);
            } catch (e) { res(null); }
        });
        return audDbP;
    }
    async function audRun(mode, fn) {
        const d = await audDb();
        if (!d) return null;
        return new Promise(res => {
            try {
                const tx = d.transaction(AUD_ST, mode);
                let out = null;
                fn(tx.objectStore(AUD_ST), v => { out = v; });
                tx.oncomplete = () => res(out);
                tx.onerror = tx.onabort = () => res(null);
            } catch (e) { res(null); }
        });
    }
    const audPut = (key, blob) => audRun('readwrite', st => { st.put({ key, blob, size: blob.size || 0 }); });
    const audGet = key => audRun('readonly', (st, set) => { st.get(key).onsuccess = e => set(e.target.result ? e.target.result.blob : null); });
    const audDel = keys => keys && keys.length ? audRun('readwrite', st => { keys.forEach(k => st.delete(k)); }) : null;
    const audAll = () => audRun('readonly', (st, set) => {
        const arr = [];
        st.openCursor().onsuccess = e => { const c = e.target.result; if (c) { arr.push(c.value); c.continue(); } else set(arr); };
    }).then(v => v || []);

    // 收藏时：角色的语音如果 Fish 硬盘缓存里已有音频，就一起存下来（不合成、不花额度）
    async function grabAudio(coll, chat) {
        if (!window.FishTTS || typeof window.FishTTS.cachedBlob !== 'function') return;
        let n = 0;
        for (const it of coll.items) {
            if (it.kind !== 'voice' || it.role !== 'assistant' || it.hasAudio) continue;
            try {
                const b = await window.FishTTS.cachedBlob(it.text, chat);
                if (b) { await audPut(audioKey(coll, it), b); it.hasAudio = true; n++; }
            } catch (e) {}
        }
        if (n) { save(); if (screenOpen()) render(); }
    }

    // ---------- 长按菜单（chat_ops.js 调用） ----------
    window.favMenuItems = function (chat, message) {
        if (!chat || !message || !classify(message)) return [];
        return [{ label: '收藏', icon: ICON_STAR, action: () => startSelect(message.id) }];
    };

    function removeItem(coll, item) {
        coll.items = coll.items.filter(x => x !== item);
        audDel([audioKey(coll, item)]);
        if (!coll.items.length) db.favorites = list().filter(c => c !== coll);
        save(); toast('已取消收藏');
        if (screenOpen()) render();
    }

    // ---------- 多选收藏 ----------
    function startSelect(messageId) {
        if (typeof enterMultiSelectMode !== 'function') { toast('当前无法进入多选'); return; }
        enterMultiSelectMode(messageId, 'favorite');
    }
    function ensureBar() {
        let bar = $('fav-select-bar');
        if (bar) return bar;
        const host = $('chat-room-screen');
        if (!host) return null;
        bar = document.createElement('div');
        bar.id = 'fav-select-bar';
        bar.innerHTML = `<span id="fav-select-count">已选择 0 项</span><button class="btn btn-primary" id="fav-select-confirm" type="button" style="width:auto;padding:8px 16px;">收藏</button>`;
        host.appendChild(bar);
        bar.querySelector('#fav-select-confirm').addEventListener('click', confirmSelect);
        return bar;
    }
    function showSelectBar(on) {
        const bar = on ? ensureBar() : $('fav-select-bar');
        if (!bar) return;
        bar.classList.toggle('visible', !!on);
        if (on) updateSelectBar(typeof selectedMessageIds !== 'undefined' ? selectedMessageIds.size : 0);
    }
    function updateSelectBar(n) {
        const t = $('fav-select-count'); if (t) t.textContent = `已选择 ${n} 项`;
        const b = $('fav-select-confirm'); if (b) b.disabled = n === 0;
    }
    function confirmSelect() {
        const chat = chatNow();
        if (!chat || typeof selectedMessageIds === 'undefined' || !selectedMessageIds.size) { toast('请至少选择一条消息'); return; }
        const type = currentChatType;
        const items = [];
        let skipped = 0;
        (chat.history || []).forEach(m => {
            if (!selectedMessageIds.has(m.id)) return;
            const info = classify(m);
            if (!info || findItem(chat.id, m.id)) { skipped++; return; }
            const mine = m.role === 'user';
            let name;
            if (mine) name = myNameOf(chat);
            else if (type === 'group') { const mem = (chat.members || []).find(x => x.id === m.senderId); name = mem ? (mem.groupNickname || mem.name || '成员') : '成员'; }
            else name = charNameOf(chat);
            const it = { msgId: m.id, kind: info.kind, text: info.text, role: mine ? 'user' : 'assistant', senderId: m.senderId || null, name, msgAt: m.timestamp || Date.now() };
            if (info.kind === 'voice' && !mine && chat.fishVoiceId) it.voiceId = chat.fishVoiceId;
            if (info.file) it.file = info.file;
            items.push(it);
        });
        if (!items.length) { toast('选中的消息都不能收藏（或已收藏过）'); return; }
        const coll = { id: uid(), chatId: chat.id, chatType: type, chatName: chatTitle(chat, type), at: Date.now(), items };
        list().unshift(coll);
        if (typeof exitMultiSelectMode === 'function') exitMultiSelectMode();
        save();
        grabAudio(coll, chat);
        toast(`已收藏 ${items.length} 条` + (skipped ? `（${skipped} 条不能收藏或已收藏，已跳过）` : ''));
    }

    // ---------- 收藏界面 ----------
    const state = { scope: 'all', kind: 'all', keyword: '', tag: null, confirmId: null, confirmTimer: null };
    const screenOpen = () => { const s = $('favorites-screen'); return !!(s && s.classList.contains('active')); };

    function avatarOf(c, it) {
        const chat = chatOf(c.chatId, c.chatType);
        if (!chat) return '';
        if (it.role === 'user') return c.chatType === 'private' ? (chat.myAvatar || '') : ((chat.me && chat.me.avatar) || '');
        if (c.chatType === 'private') return chat.avatar || '';
        const mem = (chat.members || []).find(m => m.id === it.senderId);
        return (mem && mem.avatar) || chat.avatar || '';
    }
    function nameOf(c, it) {
        const chat = chatOf(c.chatId, c.chatType);
        if (!chat) return it.name;
        if (it.role === 'user') return myNameOf(chat);
        if (c.chatType === 'private') return charNameOf(chat);
        const mem = (chat.members || []).find(m => m.id === it.senderId);
        return mem ? (mem.groupNickname || mem.name || it.name) : it.name;
    }
    function titleOf(c) { const chat = chatOf(c.chatId, c.chatType); return chat ? chatTitle(chat, c.chatType) : c.chatName; }

    function highlight(text, kw) {
        const safe = esc(text);
        if (!kw) return safe;
        try { return safe.replace(new RegExp('(' + esc(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<span class="keyword-highlight">$1</span>'); } catch (e) { return safe; }
    }

    function tagsOf(c) { return Array.isArray(c.tags) ? c.tags : []; }
    function allTags() { const set = []; list().forEach(c => tagsOf(c).forEach(t => { if (set.indexOf(t) < 0) set.push(t); })); return set; }
    function filtered() {
        const kw = zhS(state.keyword).toLowerCase();
        return list().filter(c => {
            if (state.kind === 'chat') { if (c.items.length < 2) return false; }
            else if (state.kind !== 'all' && !c.items.some(it => it.kind === state.kind)) return false;
            if (state.tag && tagsOf(c).indexOf(state.tag) < 0) return false;
            if (!kw) return true;
            if (zhS(titleOf(c)).toLowerCase().includes(kw)) return true;
            if (tagsOf(c).some(t => zhS(t).toLowerCase().includes(kw))) return true;
            return c.items.some(it => zhS(it.text).toLowerCase().includes(kw) || zhS(nameOf(c, it)).toLowerCase().includes(kw));
        }).sort((a, b) => b.at - a.at);
    }

    // 给搜索页用：按关键词找收藏
    function searchRows(kwRaw) {
        const kw = zhS(kwRaw).toLowerCase();
        if (!kw) return [];
        return list().filter(c => zhS(titleOf(c)).toLowerCase().includes(kw) || tagsOf(c).some(t => zhS(t).toLowerCase().includes(kw)) || c.items.some(it => zhS(it.text).toLowerCase().includes(kw) || zhS(nameOf(c, it)).toLowerCase().includes(kw)))
            .sort((a, b) => b.at - a.at)
            .map(c => {
                const hit = c.items.find(it => zhS(it.text).toLowerCase().includes(kw)) || c.items[0];
                return { coll: c, title: c.items.length > 1 ? recordTitle(c) : titleOf(c), text: (c.items.length > 1 ? nameOf(c, hit) + '：' : '') + flat(hit.text), at: c.at };
            });
    }

    function render() {
        const box = $('fav-results-container');
        if (!box) return;
        const all = list();
        document.querySelectorAll('#fav-kind-tabs .fav-tab').forEach(b => b.classList.toggle('active', b.dataset.k === state.kind));
        const clr = $('fav-search-clear'); if (clr) clr.style.display = state.keyword ? 'flex' : 'none';
        const items = filtered();
        box.innerHTML = '';
        // 标签条
        const tags = allTags();
        if (tags.length || state.tag) {
            const row = document.createElement('div'); row.className = 'fvx-tagrow';
            tags.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fvx-tagchip' + (state.tag === t ? ' on' : ''); b.innerHTML = ICON_TAG + esc(t); b.addEventListener('click', () => { state.tag = state.tag === t ? null : t; render(); }); row.appendChild(b); });
            box.appendChild(row);
        }
        // 搜索命中标签 → 「相关标签」
        const kwl = zhS(state.keyword).toLowerCase();
        if (kwl) {
            const hit = tags.filter(t => zhS(t).toLowerCase().includes(kwl));
            if (hit.length) {
                const r = document.createElement('div'); r.className = 'fvx-rel';
                r.innerHTML = '<span class="fvx-rel-t">相关标签</span>';
                hit.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fvx-tagchip'; b.innerHTML = ICON_TAG + esc(t); b.addEventListener('click', () => { state.tag = t; state.keyword = ''; const inp = $('fav-search-input'); if (inp) inp.value = ''; render(); }); r.appendChild(b); });
                box.appendChild(r);
            }
        }
        if (!items.length) {
            const searching = !!state.keyword || state.kind !== 'all' || !!state.tag;
            const e = document.createElement('div'); e.className = 'fvx-empty';
            e.innerHTML = `<div>${all.length && searching ? '没有找到相关收藏' : '还没有收藏'}</div><small>${all.length && searching ? '换个关键词，或切换分类看看' : '在聊天里长按消息，选「收藏」，可以一次选多条收成一张卡片'}</small>`;
            box.appendChild(e);
            return;
        }
        const wrap = document.createElement('div');
        wrap.className = 'fvx-list';
        items.forEach(c => wrap.appendChild(card(c)));
        box.appendChild(wrap);
    }

    // ---- 列表里的卡片（参考微信收藏） ----
    const flat = t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    const ICON_TAG = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/></svg>`;
    function previewOf(c, it) {
        const tag = it.kind === 'voice' ? '[语音] ' : it.kind === 'photo' ? '[图片] ' : it.kind === 'file' ? '[文件] ' : '';
        return `${c.items.length > 1 ? nameOf(c, it) + '：' : ''}${tag}${flat(it.text)}`;
    }
    function dateLabel(ts) {
        const d = new Date(ts), now = new Date();
        if (d.toDateString() === now.toDateString()) return '今天';
        return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '年') + (d.getMonth() + 1) + '月' + d.getDate() + '日';
    }
    const ymd = ts => { const d = new Date(ts); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
    function extOf(name) { const m = String(name || '').match(/\.([A-Za-z0-9]+)$/); return m ? m[1].toUpperCase() : ''; }
    function fileTile(name) {
        const e = extOf(name).toLowerCase();
        let bg = '#dde1ea', fg = '#7a86ab', txt = '?';
        if (e === 'pdf') { bg = '#e5484d'; fg = '#fff'; txt = 'PDF'; }
        else if (/^(zip|rar|7z|tar|gz)$/.test(e)) { bg = '#e08a35'; fg = '#fff'; txt = 'ZIP'; }
        else if (/^(doc|docx)$/.test(e)) { bg = '#4a7fd8'; fg = '#fff'; txt = 'W'; }
        else if (/^(xls|xlsx|csv)$/.test(e)) { bg = '#2e9e5b'; fg = '#fff'; txt = 'X'; }
        else if (/^(ppt|pptx)$/.test(e)) { bg = '#e0654a'; fg = '#fff'; txt = 'P'; }
        else if (/^(txt|md|json|js|py|html|css|log)$/.test(e)) { bg = '#dde1ea'; fg = '#6d7691'; txt = 'TXT'; }
        return `<span class="fvx-ftile" style="background:${bg};color:${fg}"><i></i><b>${txt}</b></span>`;
    }
    function recordTitle(c) {
        const names = []; c.items.forEach(it => { const n = nameOf(c, it); if (names.indexOf(n) < 0) names.push(n); });
        if (names.length >= 3) return '群聊的聊天记录';
        return (names.length === 2 ? names[0] + ' 与 ' + names[1] : names[0]) + ' 的聊天记录';
    }

    let openedSwipe = null;
    function closeSwipe() { if (openedSwipe) { openedSwipe.style.transform = ''; openedSwipe.parentNode.classList.remove('opened'); openedSwipe = null; } }

    function card(c) {
        const wrap = document.createElement('div');
        wrap.className = 'fvx-wrap';
        const multi = c.items.length > 1, it0 = c.items[0];
        const kw = zhS(state.keyword).toLowerCase();
        let main;
        if (multi) {
            const lines = c.items.slice(0, 2).map(it => `<div class="fvx-line">${highlight(previewOf(c, it), state.keyword)}</div>`).join('');
            main = `<div class="fvx-main"><div class="fvx-title">${esc(recordTitle(c))}</div>${lines}</div>`;
        } else if (it0.kind === 'file') {
            const f = it0.file || {};
            main = `<div class="fvx-main fvx-file"><div class="fvx-fi"><div class="fvx-title">${highlight(it0.text, state.keyword)}</div><div class="fvx-sub">${esc(extOf(it0.text))} ${esc(f.sizeText || '')}</div></div>${fileTile(it0.text)}</div>`;
        } else {
            const tag = it0.kind === 'voice' ? '[语音] ' : it0.kind === 'photo' ? '[图片] ' : '';
            main = `<div class="fvx-main"><div class="fvx-title fvx-clamp">${highlight(tag + flat(it0.text), state.keyword)}</div></div>`;
        }
        const tags = tagsOf(c).map(t => `<span class="fvx-tg">${ICON_TAG}${esc(t)}</span>`).join('');
        wrap.innerHTML = `
            <div class="fvx-acts"><button type="button" class="fvx-act tag" aria-label="标签">${ICON_TAG.replace('width="13" height="13"', 'width="22" height="22"')}</button><button type="button" class="fvx-act del" aria-label="删除">${ICON_TRASH.replace(/width="\d+" height="\d+"/, 'width="22" height="22"')}</button></div>
            <div class="fvx-card">${main}<div class="fvx-foot"><span class="fvx-from">${esc(multi ? titleOf(c) : titleOf(c))}</span>${tags}<span class="fvx-date">${dateLabel(c.at)}</span></div></div>`;
        const cardEl = wrap.querySelector('.fvx-card');
        // 左滑出标签 / 删除
        let sx = 0, sy = 0, dx = 0, drag = false, moved = false, startOpen = false;
        const W = 150;
        cardEl.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; dx = 0; drag = true; moved = false; startOpen = openedSwipe === cardEl; if (openedSwipe && openedSwipe !== cardEl) closeSwipe(); cardEl.style.transition = 'none'; }, { passive: true });
        cardEl.addEventListener('touchmove', e => {
            if (!drag) return; const t = e.touches[0]; const ddx = t.clientX - sx, ddy = t.clientY - sy;
            if (!moved && Math.abs(ddy) > Math.abs(ddx)) { drag = false; return; }
            if (Math.abs(ddx) > 6) moved = true;
            dx = Math.max(-W, Math.min(0, (startOpen ? -W : 0) + ddx));
            cardEl.style.transform = `translateX(${dx}px)`;
        }, { passive: true });
        cardEl.addEventListener('touchend', () => {
            if (!drag) return; drag = false; cardEl.style.transition = 'transform .2s ease';
            if (moved && dx < -W / 2) { cardEl.style.transform = `translateX(${-W}px)`; wrap.classList.add('opened'); openedSwipe = cardEl; }
            else { cardEl.style.transform = ''; wrap.classList.remove('opened'); if (openedSwipe === cardEl) openedSwipe = null; }
        });
        cardEl.addEventListener('click', () => {
            if (moved) { moved = false; return; }
            if (openedSwipe) { closeSwipe(); return; }
            openDetail(c, {});
        });
        wrap.querySelector('.fvx-act.tag').addEventListener('click', e => { e.stopPropagation(); closeSwipe(); editTags(c); });
        wrap.querySelector('.fvx-act.del').addEventListener('click', e => { e.stopPropagation(); closeSwipe(); removeColl(c); });
        return wrap;
    }

    function removeColl(c) {
        if (!confirm('确定取消收藏这' + (c.items.length > 1 ? '组消息' : '条消息') + '吗？')) return;
        stopPlay();
        audDel(c.items.filter(x => x.hasAudio).map(x => audioKey(c, x)));
        db.favorites = list().filter(x => x !== c);
        save(); toast('已取消收藏'); if (screenOpen()) render();
    }

    function editTags(c) {
        const old = document.querySelector('.fvx-sheet-mask'); if (old) old.remove();
        const mask = document.createElement('div'); mask.className = 'fvx-sheet-mask';
        let cur = tagsOf(c).slice();
        mask.innerHTML = `<div class="fvx-sheet"><div class="fvx-sh-h">编辑标签</div>
            <div class="fvx-sh-cur"></div>
            <div class="fvx-sh-add"><input type="text" maxlength="12" placeholder="输入标签，回车添加"><button type="button">添加</button></div>
            <div class="fvx-sh-sug"></div>
            <div class="fvx-sh-btns"><button type="button" class="cc">取消</button><button type="button" class="ok">完成</button></div></div>`;
        document.body.appendChild(mask);
        const curEl = mask.querySelector('.fvx-sh-cur'), sugEl = mask.querySelector('.fvx-sh-sug'), inp = mask.querySelector('input');
        function paint() {
            curEl.innerHTML = cur.length ? '' : '<span class="fvx-none">还没有标签</span>';
            cur.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fvx-tagchip on'; b.innerHTML = ICON_TAG + esc(t) + ' ×'; b.addEventListener('click', () => { cur = cur.filter(x => x !== t); paint(); }); curEl.appendChild(b); });
            sugEl.innerHTML = '';
            allTags().filter(t => cur.indexOf(t) < 0).forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fvx-tagchip'; b.innerHTML = ICON_TAG + esc(t); b.addEventListener('click', () => { cur.push(t); paint(); }); sugEl.appendChild(b); });
        }
        function add() { const v = inp.value.trim(); if (v && cur.indexOf(v) < 0) cur.push(v); inp.value = ''; paint(); }
        mask.querySelector('.fvx-sh-add button').addEventListener('click', add);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        mask.querySelector('.cc').addEventListener('click', () => mask.remove());
        mask.addEventListener('click', e => { if (e.target === mask) mask.remove(); });
        mask.querySelector('.ok').addEventListener('click', () => { add(); c.tags = cur; save(); mask.remove(); if (screenOpen()) render(); });
        paint();
    }

    // ---- 弹窗：完整内容（收藏页和聊天室里的分享卡片共用） ----
    function closePop() {
        stopPlay();
        document.querySelectorAll('.fav-pop-mask').forEach(m => { clearTimeout(m.__t); m.remove(); });
    }
    function makePop() {
        closePop();
        const mask = document.createElement('div');
        mask.className = 'fav-pop-mask';
        mask.addEventListener('click', e => { if (e.target === mask) closePop(); });
        document.body.appendChild(mask);
        requestAnimationFrame(() => mask.classList.add('show'));
        return mask;
    }
    function openFile(c, it) {
        const open = window.__openFilePreview;
        if (typeof open !== 'function') { toast('当前无法打开文件'); return; }
        let fc = null;
        try { const chat = chatOf(c.chatId, c.chatType); const m = chat && (chat.history || []).find(x => x.id === it.msgId); if (m && m.fileCard) fc = m.fileCard; } catch (e) {}
        if (!fc && it.file) fc = it.file;
        if (!fc) { toast('文件已不存在'); return; }
        try { open(fc); } catch (e) { toast('打开失败'); }
    }
    function voiceRowBody(c, it) {
        let dur = '';
        try { if (typeof calculateVoiceDuration === 'function') dur = calculateVoiceDuration(it.text) + '"'; } catch (e) {}
        const k = audioKey(c, it), playingNow = playingKey === k;
        return `<button type="button" class="fav-voice-pill${it.hasAudio ? ' has-audio' : ''}${playingNow ? ' is-playing' : ''}"><span class="fav-voice-ico">${playingNow ? ICON_STOP : ICON_PLAY}</span><span>${esc(dur || '语音')}</span>${it.hasAudio ? '<em>音频</em>' : ''}</button><div class="fvx-d-txt">${esc(it.text)}</div>`;
    }
    function bodyOf(c, it) {
        if (it.kind === 'voice') return voiceRowBody(c, it);
        if (it.kind === 'photo') return `<div class="fav-photo"><span class="fav-photo-ico">${ICON_IMG}</span><div class="fvx-d-txt">${esc(it.text)}</div></div>`;
        if (it.kind === 'file') return `<div class="fvx-file-row">${fileTile(it.text)}<div><div class="fvx-d-txt">${esc(it.text)}</div><div class="fvx-sub">${esc((it.file && it.file.sizeText) || '')}</div></div></div>`;
        return `<div class="fvx-d-txt">${esc(it.text)}</div>`;
    }
    function closePages() { stopPlay(); document.querySelectorAll('.fvx-page').forEach(p => p.remove()); }
    function pageShell(title, sub, onMore) {
        const pg = document.createElement('div'); pg.className = 'fvx-page';
        pg.innerHTML = `<div class="fvx-ph"><button type="button" class="fvx-pb">${sv('<path d="M15 5l-7 7 7 7"/>', 22)}</button><div class="fvx-pt"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div><button type="button" class="fvx-pm">${sv('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', 22)}</button></div><div class="fvx-pbody"></div>`;
        pg.querySelector('.fvx-pb').addEventListener('click', () => { stopPlay(); pg.remove(); });
        pg.querySelector('.fvx-pm').addEventListener('click', onMore);
        document.body.appendChild(pg);
        return pg;
    }
    function moreSheet(c, real, it) {
        const mask = document.createElement('div'); mask.className = 'fvx-sheet-mask';
        const acts = [['share', '分享给聊天'], ['copy', '复制']];
        if (real) acts.push(['tag', '编辑标签']);
        acts.push(['jump', '定位到聊天原文']);
        if (real) acts.push(['del', '删除']);
        mask.innerHTML = `<div class="fvx-sheet fvx-menu">${acts.map(a => `<button type="button" data-a="${a[0]}" class="${a[0] === 'del' ? 'danger' : ''}">${a[1]}</button>`).join('')}<button type="button" data-a="cc" class="cc">取消</button></div>`;
        document.body.appendChild(mask);
        mask.addEventListener('click', e => {
            if (e.target === mask) { mask.remove(); return; }
            const b = e.target.closest('button[data-a]'); if (!b) return;
            const a = b.dataset.a; mask.remove();
            if (a === 'share') openShare(c);
            else if (a === 'copy') copyText(plainOf(c));
            else if (a === 'tag') editTags(c);
            else if (a === 'jump') { closePages(); jump(c, it || c.items[0]); }
            else if (a === 'del') { removeColl(c); if (!list().some(x => x.id === c.id)) closePages(); }
        });
    }
    function bindVoice(root, c) {
        root.querySelectorAll('.fav-voice-pill').forEach((pill, i) => {
            const rowIt = pill.closest('[data-i]') ? c.items[+pill.closest('[data-i]').dataset.i] : c.items[0];
            pill.addEventListener('click', e => { e.stopPropagation(); playVoice(c, rowIt, pill); });
        });
    }
    function openDetail(c, opts) {
        closePop();
        const real = list().some(x => x.id === c.id);
        const live = real ? list().find(x => x.id === c.id) : c;
        const multi = live.items.length > 1, it0 = live.items[0];
        if (!multi && it0.kind === 'file') { openFile(live, it0); return; }
        closePages();
        if (multi) {
            const pg = pageShell(recordTitle(live).replace(/ /g, ''), fmtDay(live.items[0].msgAt), () => moreSheet(live, real, null));
            const body = pg.querySelector('.fvx-pbody');
            live.items.forEach((it, i) => {
                const row = document.createElement('div'); row.className = 'fvx-row'; row.dataset.i = i;
                const t = new Date(it.msgAt || live.at);
                row.innerHTML = `<img class="fvx-av" alt=""><div class="fvx-rm"><div class="fvx-rt"><span>${esc(nameOf(live, it))}</span><span>${p2(t.getHours())}:${p2(t.getMinutes())}</span></div>${bodyOf(live, it)}</div>`;
                const av = avatarOf(live, it), im = row.querySelector('.fvx-av');
                if (av) im.src = av; else im.style.visibility = 'hidden';
                im.onerror = () => { im.style.visibility = 'hidden'; };
                if (it.kind === 'file') row.addEventListener('click', () => openFile(live, it));
                body.appendChild(row);
            });
            bindVoice(body, live);
        } else {
            const pg = pageShell('详情', '', () => moreSheet(live, real, it0));
            const body = pg.querySelector('.fvx-pbody');
            body.innerHTML = `<div class="fvx-from-line"><span>来自 ${esc(nameOf(live, it0))} ${ymd(it0.msgAt || live.at)}</span></div><div class="fvx-single" data-i="0">${bodyOf(live, it0)}</div>`;
            bindVoice(body, live);
        }
    }
    const fmtDay = ts => { const d = new Date(ts); return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`; };

    function line(c, it) {
        const row = document.createElement('div');
        row.className = 'fav-line' + (it.role === 'user' ? ' is-me' : '');
        let body;
        if (it.kind === 'voice') {
            let dur = '';
            try { if (typeof calculateVoiceDuration === 'function') dur = calculateVoiceDuration(it.text) + '"'; } catch (e) {}
            const k = audioKey(c, it);
            const playing = playingKey === k;
            body = `<button type="button" class="fav-voice-pill${it.hasAudio ? ' has-audio' : ''}${playing ? ' is-playing' : ''}">
                        <span class="fav-voice-ico">${playing ? ICON_STOP : ICON_PLAY}</span><span>${esc(dur || '语音')}</span>${it.hasAudio ? '<em>音频</em>' : ''}
                    </button>
                    <div class="fav-line-text">${esc(it.text)}</div>`;
        } else if (it.kind === 'photo') {
            body = `<div class="fav-photo"><span class="fav-photo-ico">${ICON_IMG}</span><div class="fav-line-text">${esc(it.text)}</div></div>`;
        } else {
            body = `<div class="fav-line-text">${esc(it.text)}</div>`;
        }
        row.innerHTML = `<img class="fav-line-av" alt=""><div class="fav-line-main"><div class="fav-line-name">${esc(nameOf(c, it))}</div>${body}</div>`;
        const av = avatarOf(c, it), im = row.querySelector('.fav-line-av');
        if (av) im.src = av; else im.style.visibility = 'hidden';
        im.onerror = () => { im.style.visibility = 'hidden'; };
        const pill = row.querySelector('.fav-voice-pill');
        if (pill) pill.addEventListener('click', e => { e.stopPropagation(); playVoice(c, it, pill); });
        row.addEventListener('click', () => jump(c, it));
        return row;
    }

    // ---- 聊天室里的分享卡片 ----
    function buildShareCard(message) {
        const fc = message.favCard;
        const el = document.createElement('div');
        el.className = 'fav-share-card';
        const first = fc.items[0];
        el.innerHTML = `
            <div class="fav-sc-top"><span class="fav-sc-ico">${ICON_STAR_ON}</span><span>收藏</span><span class="fav-sc-n">${fc.items.length > 1 ? fc.items.length + ' 条' : ''}</span></div>
            <div class="fav-sc-title">来自「${esc(titleOf(fc))}」</div>
            <div class="fav-sc-pv">${esc(previewOf(fc, first))}</div>
            <div class="fav-sc-foot">点击查看全部</div>`;
        el.addEventListener('click', e => {
            if (typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode) return;
            e.stopPropagation();
            openDetail(fc, { shared: true });
        });
        return el;
    }

    function plainOf(c) {
        return c.items.map(it => `${nameOf(c, it)}${it.kind === 'voice' ? '（语音）' : it.kind === 'photo' ? '（图片）' : ''}：${it.text}`).join('\n');
    }

    function copyText(t) {
        const done = () => toast('已复制');
        try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, fallback); return; } } catch (e) {}
        fallback();
        function fallback() {
            try {
                const ta = document.createElement('textarea');
                ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;left:-999px';
                document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
            } catch (e) { toast('复制失败'); }
        }
    }

    function jump(c, it) {
        if (!chatOf(c.chatId, c.chatType)) { toast('找不到这个聊天（可能已被删除）'); return; }
        if (!window.SearchSystem || typeof window.SearchSystem.jumpToMessage !== 'function') return;
        closePop();
        window.SearchSystem.jumpToMessage(c.chatId, c.chatType, it.msgId);
    }

    // ---------- 播放语音 ----------
    let playing = null;          // { key, btn, url }
    let playingKey = null;
    function stopPlay() {
        if (!playing) return;
        const p = playing; playing = null; playingKey = null;
        try { if (window.FishTTS) window.FishTTS.stop(); } catch (e) {}
        if (p.url) { try { URL.revokeObjectURL(p.url); } catch (e) {} }
        if (p.btn) { p.btn.classList.remove('is-loading', 'is-playing'); const ic = p.btn.querySelector('.fav-voice-ico'); if (ic) ic.innerHTML = ICON_PLAY; }
    }
    async function playVoice(c, it, btn) {
        const key = audioKey(c, it);
        if (playing && playing.key === key) { stopPlay(); return; }
        stopPlay();
        if (it.role === 'user') { toast('我发的语音没有音频，只保存了文字'); return; }
        const F = window.FishTTS;
        if (!F) { toast('语音模块没有加载'); return; }
        try { F.unlock(); } catch (e) {}            // iOS：要在点击的同一个调用栈里先解锁
        playing = { key, btn, url: null }; playingKey = key;
        btn.classList.add('is-loading');
        try {
            let blob = it.hasAudio ? await audGet(key) : null;
            if (!blob) {
                const chat = chatOf(c.chatId, c.chatType);
                blob = await F.synthBlob(it.text, { fishVoiceId: it.voiceId || (chat && chat.fishVoiceId) || '' });
                if (!blob) { toast('这条语音没有可朗读的文字'); stopPlay(); return; }
                if (list().some(x => x.id === c.id)) { await audPut(key, blob); it.hasAudio = true; save(); }   // 合成过的存下来，以后不用再合成
            }
            if (!playing || playing.key !== key) return;       // 期间被停止
            const url = URL.createObjectURL(blob);
            playing.url = url;
            btn.classList.remove('is-loading'); btn.classList.add('is-playing');
            const ic = btn.querySelector('.fav-voice-ico'); if (ic) ic.innerHTML = ICON_STOP;
            await F.play(url);
        } catch (err) {
            if (!(err && err.name === 'AbortError')) toast(F.describeError ? F.describeError(err) : '播放失败');
        } finally {
            if (playing && playing.key === key) stopPlay();
        }
    }

    // ---------- 范围选择 ----------
    function updateScopeUI() {
        const t = document.querySelector('#fav-scope-select span');
        if (!t) return;
        if (state.scope !== 'all' && !list().some(c => c.chatId === state.scope)) state.scope = 'all';
        if (state.scope === 'all') { t.textContent = '范围：全部'; return; }
        const c = list().find(x => x.chatId === state.scope);
        t.textContent = '范围：' + (c ? titleOf(c) : '全部');
    }
    function scopeRow(box, id, name, avatar, right, selected, onClick) {
        const it = document.createElement('div');
        it.className = 'scope-item' + (selected ? ' selected' : '');
        it.innerHTML = (id === 'all' ? '<div class="scope-avatar scope-all">ALL</div>' : '<img class="scope-avatar" alt="">') +
            `<span style="flex:1;">${esc(name)}</span>${right ? `<span class="fav-scope-n">${esc(right)}</span>` : ''}${selected ? '<span>✔</span>' : ''}`;
        if (id !== 'all') { const im = it.querySelector('img'); if (avatar) im.src = avatar; else im.style.visibility = 'hidden'; im.onerror = () => { im.style.visibility = 'hidden'; }; }
        it.addEventListener('click', onClick);
        box.appendChild(it);
    }
    function openScopeModal() {
        const modal = $('fav-scope-modal'), box = $('fav-scope-list');
        if (!modal || !box) return;
        box.innerHTML = '';
        scopeRow(box, 'all', '全部范围', '', String(list().length), state.scope === 'all', () => { state.scope = 'all'; modal.classList.remove('visible'); render(); });
        const seen = {};
        list().forEach(c => { (seen[c.chatId] = seen[c.chatId] || { c, n: 0 }).n++; });
        Object.keys(seen).forEach(id => {
            const { c, n } = seen[id];
            const chat = chatOf(c.chatId, c.chatType);
            scopeRow(box, id, titleOf(c), chat ? chat.avatar : '', String(n), state.scope === id, () => { state.scope = id; modal.classList.remove('visible'); render(); });
        });
        modal.classList.add('visible');
    }

    // ---------- 分享给角色 / 群聊 ----------
    function openShare(c) {
        const mask = makePop();
        mask.innerHTML = `<div class="fav-pop fav-pick" role="dialog" aria-modal="true">
            <div class="fav-pop-head"><div class="fav-card-meta"><div class="fav-card-title">分享给…</div><div class="fav-card-sub">选一个聊天，会以卡片的形式发过去</div></div>
            <button type="button" class="fav-pop-x" aria-label="关闭">${sv('<path d="M6 6l12 12M18 6 6 18"/>', 16)}</button></div>
            <div class="fav-pop-body fav-pick-list"></div></div>`;
        mask.querySelector('.fav-pop-x').addEventListener('click', closePop);
        const box = mask.querySelector('.fav-pick-list');
        const add = (chat, type) => {
            const it = document.createElement('div');
            it.className = 'fav-pick-item';
            it.innerHTML = `<img alt=""><span>${esc(chatTitle(chat, type))}</span>${type === 'group' ? '<em>群聊</em>' : ''}`;
            const im = it.querySelector('img');
            if (chat.avatar) im.src = chat.avatar; else im.style.visibility = 'hidden';
            im.onerror = () => { im.style.visibility = 'hidden'; };
            it.addEventListener('click', () => { closePop(); doShare(c, chat, type); });
            box.appendChild(it);
        };
        db.characters.forEach(ch => add(ch, 'private'));
        db.groups.forEach(g => add(g, 'group'));
        if (!box.children.length) box.innerHTML = '<div class="fav-share-empty">还没有可以分享的聊天</div>';
    }
    const sanitize = s => String(s == null ? '' : s).replace(/\[/g, '［').replace(/\]/g, '］');
    async function doShare(c, chat, type) {
        if (!chat.history) chat.history = [];
        const myName = type === 'private' ? (chat.myName || '我') : ((chat.me && chat.me.nickname) || '我');
        const lines = c.items.map(it => {
            const tag = it.kind === 'voice' ? '（语音）' : it.kind === 'photo' ? '（图片）' : it.kind === 'file' ? '（文件）' : '';
            return `${sanitize(nameOf(c, it))}${tag}：${sanitize(it.text)}`;
        });
        const head = `我把收藏的${c.items.length > 1 ? `一组 ${c.items.length} 条` : '一条'}消息分享给你看（来自「${sanitize(titleOf(c))}」的聊天）：`;
        const content = `[${myName}的消息：${head}\n${lines.join('\n')}]`;
        const message = {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            role: 'user', content, parts: [{ type: 'text', text: content }], timestamp: Date.now(),
            // 卡片快照：聊天里显示成卡片，点开看完整内容（content 仍是文字，给角色看）
            favCard: {
                collId: c.id, id: c.id, chatId: c.chatId, chatType: c.chatType, chatName: titleOf(c), at: c.at,
                items: c.items.map(it => ({ msgId: it.msgId, kind: it.kind, text: it.text, role: it.role, senderId: it.senderId || null, name: nameOf(c, it), msgAt: it.msgAt, voiceId: it.voiceId, hasAudio: !!it.hasAudio }))
            }
        };
        if (type === 'group') message.senderId = 'user_me';
        chat.history.push(message);
        try { if (typeof currentChatId !== 'undefined' && currentChatId === chat.id && typeof addMessageBubble === 'function') addMessageBubble(message, chat.id, type); } catch (e) {}
        await save();
        try { if (typeof renderChatList === 'function') renderChatList(); } catch (e) {}
        const name = chatTitle(chat, type);
        if (confirm(`已分享给「${name}」。\n现在去聊天里看看吗？（想让 TA 回复，进去后点发送/回复即可）`)) {
            stopPlay();
            try { if (typeof openChatRoom === 'function') openChatRoom(chat.id, type); } catch (e) {}
        } else toast(`已分享给 ${name}`);
    }

    // ---------- 备份（储存空间 → 分模块备份 调用） ----------
    const blobToDataUrl = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(b); });
    async function exportData() {
        const out = { list: JSON.parse(JSON.stringify(list())), audio: {} };
        const keep = new Set();
        out.list.forEach(c => c.items.forEach(it => { if (it.hasAudio) keep.add(audioKey(c, it)); }));
        for (const r of await audAll()) {
            if (!keep.has(r.key) || !r.blob) continue;
            const u = await blobToDataUrl(r.blob);
            if (u) out.audio[r.key] = u;
        }
        return out;
    }
    async function importData(obj) {
        if (!obj) return;
        const arr = Array.isArray(obj) ? obj : (Array.isArray(obj.list) ? obj.list : []);
        const have = new Set(list().map(c => c.id));
        const added = [];
        arr.forEach(c => {
            if (!c || !c.id || have.has(c.id)) return;
            if (!Array.isArray(c.items)) c = { id: c.id, chatId: c.chatId, chatType: c.chatType, chatName: c.chatName, at: c.at, items: [{ msgId: c.msgId, kind: c.kind, text: c.text, role: c.role, senderId: c.senderId || null, name: c.name, msgAt: c.msgAt }] };
            db.favorites.push(c); added.push(c); have.add(c.id);
        });
        const ids = new Set(added.map(c => c.id));
        const audio = (obj && obj.audio) || {};
        for (const key of Object.keys(audio)) {
            if (!ids.has(key.split('|')[0])) continue;      // 已有的卡片不覆盖它的音频
            try { const b = await (await fetch(audio[key])).blob(); await audPut(key, b); } catch (e) {}
        }
        return added.length;
    }
    async function audioSize() { try { return (await audAll()).reduce((n, r) => n + (r.size || (r.blob && r.blob.size) || 0), 0); } catch (e) { return 0; } }

    // ---------- 打开 / 初始化 ----------
    function open() {
        state.scope = 'all'; state.kind = 'all'; state.keyword = ''; state.tag = null; state.confirmId = null; closePages();
        const inp = $('fav-search-input'); if (inp) inp.value = '';
        render();
        if (typeof switchScreen === 'function') switchScreen('favorites-screen');
        const box = $('fav-results-container'); if (box) box.scrollTop = 0;
    }

    let inited = false;
    function init() {
        if (inited) return;
        inited = true;
        const inp = $('fav-search-input');
        let timer = null;
        if (inp) {
            inp.addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => { state.keyword = e.target.value.trim(); render(); }, 250); });
            inp.addEventListener('keydown', e => { if (e.key === 'Enter') { state.keyword = inp.value.trim(); render(); inp.blur(); } });
        }
        const back = $('fav-cancel-btn');
        if (back) back.addEventListener('click', () => { closePop(); if (typeof switchScreen === 'function') switchScreen('more-screen'); });
        const sc = $('fav-scope-select');
        if (sc) sc.addEventListener('click', openScopeModal);
        ['fav-scope-modal'].forEach(id => {
            const m = $(id);
            if (m) m.addEventListener('click', e => { if (e.target === m) m.classList.remove('visible'); });
        });
        document.querySelectorAll('#fav-kind-tabs .fav-tab').forEach(b => b.addEventListener('click', () => { state.kind = state.kind === b.dataset.k ? 'all' : b.dataset.k; render(); }));
        const clr = $('fav-search-clear');
        if (clr) clr.addEventListener('click', () => { state.keyword = ''; if (inp) inp.value = ''; render(); });
    }

    window.FavoritesSystem = { searchRows, confirmSelect, init, open, render, classify, buildShareCard, openDetail, showSelectBar, updateSelectBar, exportData, importData, audioSize };
})();
