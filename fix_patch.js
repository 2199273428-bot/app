// 构建时修补底包文件。任何一处找不到目标就直接让构建失败，避免“以为改了其实没改”
const fs = require('fs');
function edit(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!from.test(s)) throw new Error('修补失败：' + file + ' ' + from);
  fs.writeFileSync(file, s.replace(from, to));
}
const add = (file, text) => fs.appendFileSync(file, '\n' + text + '\n');

// 匿名信/音乐：登记进桌面原生布局，用原生长按拖动
const icon = (id, name) => `'${id}': \`<div class="grid-item-1x1" data-id="${id}"><a href="#" class="app-icon"><img src="" alt="" class="icon-img"><span class="app-name">${name}</span></a></div>\`,\n        `;
edit('www/js/ui.js', /'app-placeholder': `/, m => icon('app-ohni', '匿名箱') + icon('app-music', '音乐') + m);

// 调试模式：停在原位置，且保留下面的消息
add('www/js/modules/chat_render.js', `window.__rerenderKeepPosition = function () {
  const top = messageArea.getBoundingClientRect().top;
  const anchors = Array.from(messageArea.querySelectorAll('.message-wrapper[data-id]'))
    .filter(el => el.getBoundingClientRect().bottom > top)
    .map(el => [el.dataset.id, el.getBoundingClientRect().top]);
  const pages = currentPage;
  messageArea.style.scrollBehavior = 'auto';
  currentPage = 1; renderMessages(false, false);
  while (currentPage < pages) { currentPage++; renderMessages(true, false); }
  setTimeout(() => {
    for (const [id, y] of anchors) {
      const el = messageArea.querySelector('.message-wrapper[data-id="' + id + '"]');
      if (el) { messageArea.scrollTop += el.getBoundingClientRect().top - y; break; }
    }
    messageArea.style.scrollBehavior = '';
  }, 20);
};`);
edit('www/js/modules/chat_ops.js', /(showToast\(isDebugMode[^\n]*\n\s*)renderMessages\(false, true\);/, '$1window.__rerenderKeepPosition();');

// 撤回：如果这句话之前发过，直接撤回原来那条，不再重发
edit('www/js/modules/chat_ai.js', /const originalContent = withdrawMatch\[2\]\.trim\(\);/, m => m + `
                const norm = s => String(s || '').replace(/^\\[[^\\]]*?的消息[：:]([\\s\\S]*)\\]$/, '$1').replace(/[\\s，。！？、,.!?~～…]/g, '');
                const member = targetChatType === 'group' && chat.members.find(x => x.realName === characterName || x.groupNickname === characterName);
                const old = norm(originalContent) && chat.history.slice(-30).reverse().find(x => x.role === 'assistant' && !x.isWithdrawn
                    && (targetChatType !== 'group' || (member && x.senderId === member.id)) && norm(x.content) === norm(originalContent));
                if (old) {
                    old.isWithdrawn = true;
                    old.originalContent = originalContent;
                    old.content = \`[\${characterName}撤回了一条消息：\${originalContent}]\`;
                    old.parts = [{ type: 'text', text: old.content }];
                    await saveData();
                    if (currentChatId === chat.id) window.__rerenderKeepPosition();
                    continue;
                }`);

// 下单卡片：使用你的美化文件（去掉小尖尖 + 夜间提示文字改白色）
{
  const extraCardCss = `
/* 去掉外卖/订单卡片外层气泡的小尖尖 */
.message-bubble:has([class*="order"], [class*="receipt"], [class*="shop"], [class*="takeout"])::before,
.message-bubble:has([class*="order"], [class*="receipt"], [class*="shop"], [class*="takeout"])::after,
[class*="order-card"]::before,
[class*="order-card"]::after,
[class*="receipt-card"]::before,
[class*="receipt-card"]::after {
  display: none !important;
  content: none !important;
}

/* 夜间模式下“为你下单了什么，来看看吧~”改为白色 */
:is(body.dark-mode, body.night-mode, body.dark, html.dark, [data-theme="dark"]) .message-bubble:has([class*="order"], [class*="receipt"], [class*="shop"], [class*="takeout"]),
:is(body.dark-mode, body.night-mode, body.dark, html.dark, [data-theme="dark"]) .message-bubble:has([class*="order"], [class*="receipt"], [class*="shop"], [class*="takeout"]) > *:not([class*="card"]):not([class*="receipt"]):not([class*="order"]) {
  color: #ffffff !important;
}
`;
  const css = fs.readFileSync('receipt_card.css', 'utf8').replace("url('shturl.cc/", "url('https://shturl.cc/") + '\n' + extraCardCss;
  add('www/css/modules/shop.css', css);
  // 同一份样式再以 <style> 放到 <head> 最末尾：不依赖 shop.css 是否被别的包覆盖，也保证加载顺序最靠后
  edit('www/index.html', /<\/head>/i, () => '<style id="ext-receipt-card">\n' + css + '\n</style>\n</head>');
}

// 多选删除时，连同对应的隐藏调试内容一起删
edit('www/js/modules/chat_ops.js', /chat\.history = chat\.history\.filter\(m => !selectedMessageIds\.has\(m\.id\)\);/, m => `{
        const isTs = x => x && (/^msg_(?:visual|context)_timesense_/.test(x.id || '') || /^\\s*\\[system(?:-display)?[:：]\\s*距离上次聊天/.test(x.content || ''));\n        const hidden = x => x && (isTs(x) || x.isThinking || x.isStatusUpdate || /^\\s*\\[system[:：]/.test(x.content || ''));
        const h = chat.history;
        h.forEach((x, i) => {
            if (!hidden(x)) return;
            let a = i - 1, b = i + 1;
            while (hidden(h[a])) a--;
            while (hidden(h[b])) b++;
            const pa = h[a] && selectedMessageIds.has(h[a].id), pb = h[b] && selectedMessageIds.has(h[b].id);
            if (isTs(x) ? pb : (x.isThinking || x.isStatusUpdate) ? (pa || pb) : (pb && (pa || !h[a]))) selectedMessageIds.add(x.id);
        });
    }
    ` + m);

// 为你推荐：从网易云随机取歌单，取不到就用原来的
edit('www/ext/music.js', /await Promise\.allSettled\(\[(?=\s*\.\.\.REC_CARDS)/, m => `const fresh = await window.__neteaseRandomPlaylists?.();
        if (fresh?.length) REC_CARDS = fresh.map(x => ({ id: 'rec_' + x.id, plId: String(x.id), name: x.name, count: x.trackCount || '', cover: x.picUrl || DEFAULT_COVER, tracks: [] }));
        ` + m);

// ---------- 聊天列表预览：[檔案]文件名 / [位置]地点名 / [個人名片]备注名 ----------
edit('www/js/modules/chat_list.js', /if \(giftRegex\.test\(lastMsg\.content\)\) \{/,
  () => "const __sp = window.__chatListSpecialSummary ? window.__chatListSpecialSummary(lastMsg) : '';\n                if (__sp) { lastMessageText = __sp; } else if (giftRegex.test(lastMsg.content)) {");
add('www/js/modules/chat_list.js', `window.__chatListSpecialSummary = function (m) {
  try {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const remarkOf = name => {
      const c = (db.characters || []).find(x => x.remarkName === name || x.realName === name);
      return (c && c.remarkName) || name;
    };
    if (m.fileCard && m.fileCard.name) return '[檔案] ' + esc(String(m.fileCard.name).trim());
    if (m.contactCard && m.contactCard.name) {
      const c = (db.characters || []).find(x => x.id === m.contactCard.charId);
      return '[個人名片] ' + esc((c && c.remarkName) || remarkOf(String(m.contactCard.name).trim()));
    }
    if (m.location) { const n = String(m.location.name || '').trim(); return (!n || n === '[位置]') ? '[位置]' : '[位置] ' + esc(n); }
    const t = String(m.content || '').replace(/\\s+/g, ' ').trim();
    let r = t.match(/^[\\[［]\\s*(?:[^\\]］:：]{0,30}?(?:发送了|分享了))?\\s*(?:文件|檔案|文档|文檔|file|doc)\\s*[:：]\\s*([\\s\\S]+)$/i);
    if (r) {
      const n = r[1].split(/[|｜]/)[0].replace(/，文件内容如下[\\s\\S]*$/, '').replace(/\\s*[\\(（]\\s*[\\d.]+\\s*(?:B|KB|MB|GB)\\s*[\\)）][\\s\\S]*$/i, '').replace(/[\\]］]+$/, '').trim();
      if (n) return '[檔案] ' + esc(n);
    }
    r = t.match(/^[\\[［]\\s*(?:[^\\]］:：]{0,30}?(?:发送了|分享了|推荐了|推薦了))?\\s*(?:个人名片|個人名片|好友名片|名片|推荐好友|推薦好友)\\s*[:：]\\s*([^\\]］|｜]+)/);
    if (r && r[1].trim()) return '[個人名片] ' + esc(remarkOf(r[1].trim()));
    r = t.match(/^[\\[［]\\s*(?:[^\\]］:：]{0,30}?(?:发送了|分享了))?\\s*(?:位置|定位|共享位置|发送位置|地点|地點|location)\\s*[:：]\\s*([^\\]］|｜]+)/i);
    if (r && r[1].trim()) return '[位置] ' + esc(r[1].trim());
  } catch (e) {}
  return '';
};`);

// ---------- 空时间戳自动清理 + AI 消息也显示“距离上次聊天” ----------
add('www/js/modules/chat_render.js', `(function () {
  let raf = 0;
  function cleanDividers() {
    raf = 0;
    const area = document.getElementById('message-area');
    if (!area) return;
    area.querySelectorAll('.time-divider').forEach(d => {
      const n = d.nextElementSibling;
      if (!n || n.classList.contains('time-divider')) d.remove();
    });
  }
  function watch() {
    const area = document.getElementById('message-area');
    if (!area) return setTimeout(watch, 500);
    new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(cleanDividers); }).observe(area, { childList: true });
  }
  watch();

  const orig = window.addMessageBubble;
  if (typeof orig !== 'function') return;
  window.addMessageBubble = function (message, chatId, chatType) {
    try {
      if (message && message.role === 'assistant' && message.timestamp && Date.now() - message.timestamp < 5000
          && db.apiSettings && db.apiSettings.timePerceptionEnabled && typeof formatTimeGap === 'function') {
        const chat = chatType === 'private' ? (db.characters || []).find(c => c.id === chatId) : (db.groups || []).find(g => g.id === chatId);
        const idx = chat && chat.history ? chat.history.indexOf(message) : -1;
        if (idx > 0) {
          let prev = null;
          for (let i = idx - 1; i >= 0; i--) {
            const x = chat.history[i];
            if (x && !x.isThinking && !x.isStatusUpdate && !/^\\s*\\[system/.test(String(x.content || ''))) { prev = x; break; }
          }
          const before = chat.history[idx - 1];
          const gap = prev ? message.timestamp - prev.timestamp : 0;
          if (prev && gap > 30 * 60 * 1000 && !(before && /^msg_(?:visual|context)_timesense_/.test(before.id || ''))) {
            const note = { id: 'msg_visual_timesense_' + message.timestamp, role: 'system', content: '[system-display:距离上次聊天已经过去 ' + formatTimeGap(gap) + ']', parts: [], timestamp: message.timestamp - 2 };
            if (chatType === 'group') note.senderId = 'user_me';
            chat.history.splice(idx, 0, note);
            orig.call(window, note, chatId, chatType);
          }
        }
      }
    } catch (e) { console.warn('[time_gap_ai]', e); }
    return orig.apply(this, arguments);
  };
})();`);

// ---------- 音乐：去掉歌曲时长（直接从模板里删） ----------
edit('www/ext/music.js', /\$\{t\.duration \? `<span class="music-song-duration">\$\{fmtDuration\(t\.duration\)\}<\/span>` : ''\}/, () => '');

// ---------- 语音 / 视频通话 ----------
const VC = 'www/js/modules/video_call.js';
// 拨出时先抽结果，接通了才请求 AI
edit(VC, /const aiPromise = this\.fetchInitialAiResponse\(chat, type, isIncoming\);\s*await this\.runConnectionSequence\(aiPromise, isIncoming\);/, () => 'await this.runConnectionSequence(chat, type, isIncoming);');
// 超时未接 / 拒绝 / 忙线按实际结果记录
edit(VC, /reason === 'noanswer' \? 'noanswer' : 'cancelled'/, () => "reason || 'cancelled'");
// 只要接通过就记录时长，即使一句话都没说
edit(VC, /if \(this\.state\.currentCallContext\.length > 0\) \{(?=\s*await this\.saveCallRecord)/, () => 'if (this.state.currentCallContext.length > 0 || (!isLoading && wasCalling)) {');
edit(VC, /if \(typeof generateCallSummary === 'function'\) \{/, () => "if (typeof generateCallSummary === 'function' && o.context.length) {");
edit(VC, /'通话结束，正在生成总结\.\.\.'/, () => "(o.context.length ? '通话结束，正在生成总结...' : '通话结束')");
// 缩小按钮图标：两个朝内的箭头
edit(VC, /minBtn\.innerHTML = `[^`]*`;[^\r\n]*/, () => `minBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 3.5l7 7M10.5 4.5v6h-6M20.5 20.5l-7-7M13.5 19.5v-6h6"/></svg>';`);
add(VC, fs.readFileSync('call_ext.js', 'utf8'));
add('www/css/modules/video_call.css', fs.readFileSync('call_ext.css', 'utf8'));
edit('www/js/modules/chat_ai_call.js', /const messages = \[\];/, m => `systemPrompt += '\\n【挂断】你可以按角色性格和剧情自行决定结束这通电话（例如生气、有急事、道别完了）。要挂断时，先说完要说的话，再单独一行输出：[' + chat.realName + '挂断了通话]。没有理由时不要挂断。\\n';\n    ` + m);

console.log('修补完成');

// 视频通话记录图标：和微信一致（矩形 + 左边小三角）
edit('www/js/modules/chat_render.js', /const camSvg = '[^\n]*';/, () => `const camSvg = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="M9.5 7.5h8.8a2.2 2.2 0 0 1 2.2 2.2v4.6a2.2 2.2 0 0 1-2.2 2.2H9.5z"/><path d="M9.5 12L3.5 8.6v6.8z"/></svg>'; const camSvgR = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="M14.5 7.5H5.7a2.2 2.2 0 0 0-2.2 2.2v4.6a2.2 2.2 0 0 0 2.2 2.2h8.8z"/><path d="M14.5 12l6-3.4v6.8z"/></svg>';`);
edit('www/js/modules/chat_render.js', /const icon = callType === 'voice' \? hangSvg : camSvg;/, () => "const icon = callType === 'voice' ? hangSvg : (isSent ? camSvg : camSvgR);");


// ---------- 钱包：消费记录可删除 / 清空（不再跳回 menu） ----------
const WL = 'www/ext/wallet.js';
const WL_SRC = fs.readFileSync(WL, 'utf8');
if (/function deleteRecord\(/.test(WL_SRC)) {
// 新版钱包自带「左滑 / 长按删除」；这里只补一个「清空」按钮（不跳页）
edit(WL, /<span>消费记录<\/span>\$\{me \?/, () => '<span>消费记录</span><button class="wl-link" data-act="rec-clear">清空</button>${me ?');
edit(WL, /if \(act !== 'add' && act !== 'settings' && act !== 'toggle-all'\) return;/, () => "if (act !== 'add' && act !== 'settings' && act !== 'toggle-all' && act !== 'rec-clear') return;");
edit(WL, /case 'toggle-all': state\.all = !state\.all; return renderBelow\(\);/, m => `case 'rec-clear': {
                const list = (state.recList || []).slice();
                if (!list.length || !confirm('清空当前显示的 ' + list.length + ' 条消费记录吗？（只删记录，不改变卡内余额）')) return;
                list.forEach(item => {
                    const r = item.ref; if (!r) return;
                    if (item.from === 'me') { const w = W(), i = w.ledger.indexOf(r); if (i >= 0) { const keep = !!(r.givenId || (cardById(r.cardId) || {}).type === 'family'); if (keep) r.hidden = true; else w.ledger.splice(i, 1); } }
                    else { const cw = ensureCW(charById(state.charId)); [cw.seed, cw.ledger].forEach(a => { const i = a.indexOf(r); if (i >= 0) a.splice(i, 1); }); }
                });
                persist(); toast('已清空'); return renderBelow();
            }
            ` + m);
add('www/ext/wallet.css', '.wl-rec-head .wl-link[data-act="rec-clear"]{margin-left:auto;margin-right:12px}');
} else {
edit(WL, /amount: r\.amount, cat: r\.cat \};/, () => 'amount: r.amount, cat: r.cat, _r: r };');
edit(WL, /cat: r\.cat, fresh: !!r\.unread \}/, () => 'cat: r.cat, fresh: !!r.unread, _r: r }');
edit(WL, /amount: r\.amount, cat: '亲属卡' \}\)\);/, () => "amount: r.amount, cat: '亲属卡', _r: r }));");
edit(WL, /(function recordsHtml\(cur\) \{\s*const recs = viewRecords\(cur\);)/, m => m + ' window.__wlRecs = recs;');
edit(WL, /<span>消费记录<\/span>\$\{me \?/, () => '<span>消费记录</span>${recs.length ? `<button class="wl-link" data-act="rec-clear">清空</button>` : \'\'}${me ?');
edit(WL, /(<div class="wl-rec-amt \$\{r\.amount > 0 \? 'plus' : ''\}">\$\{fmt\(r\.amount, true\)\}<\/div>)(<\/div>)/, (m, a, b) => a + '<button class="wl-rec-x" data-act="rec-del" data-ri="${recs.indexOf(r)}">×</button>' + b);
edit(WL, /function handleAct\(act\) \{/, () => 'function handleAct(act, btn) {');
edit(WL, /handleAct\(btn\.dataset\.act\);/, () => 'handleAct(btn.dataset.act, btn);');
edit(WL, /if \(act !== 'add' && act !== 'settings' && act !== 'toggle-all'\) return;/, () => "if (act !== 'add' && act !== 'settings' && act !== 'toggle-all' && act !== 'rec-del' && act !== 'rec-clear') return;");
edit(WL, /(switch \(act\) \{\s*case 'add': return addCardFlow\(\);)/, m => m.replace('switch (act) {', `switch (act) {
            case 'rec-del': {
                const rc = (window.__wlRecs || [])[+(btn && btn.dataset.ri)];
                if (rc && rc._r) { wlDropRec(rc._r); persist(); renderBelow(); }
                return;
            }
            case 'rec-clear': {
                const list = (window.__wlRecs || []).slice();
                if (!list.length || !confirm('清空当前显示的 ' + list.length + ' 条消费记录吗？')) return;
                list.forEach(x => x._r && wlDropRec(x._r));
                persist(); renderBelow(); toast('已清空');
                return;
            }`));
edit(WL, /(\n\s*function handleAct\(act, btn\) \{)/, m => `
    function wlDropRec(r) {
        const rm = a => { if (Array.isArray(a)) { const i = a.indexOf(r); if (i >= 0) a.splice(i, 1); } };
        rm(W().ledger);
        if (state.mode !== 'me') { const cw = ensureCW(charById(state.charId)); rm(cw.seed); rm(cw.ledger); }
    }
` + m);
add('www/ext/wallet.css', `.wl-rec-x{border:0;background:none;color:#c4c1bb;font-size:20px;line-height:1;padding:6px 2px 6px 10px;flex:none}
.wl-rec-head .wl-link + .wl-link{margin-left:12px}`);
add('www/ext/wallet.css', `.wl-rec-head .wl-link[data-act="rec-clear"]{margin-left:auto;margin-right:12px}`);
}

// =====================================================================
// 从 qqdffumu 新包移植：陪伴 / 自动消息安静时段 / 角色发图(绘图工坊) / 暂停(见 build.yml) / 自动消息提示词 / 匿名箱跟随系统夜间
// =====================================================================
const PORT_CARDS = "<!-- 角色发图（隔空投送 / 照片传送 / 文字图） -->\n                                <div class=\"feature-card\" data-feature=\"photo-gen\">\n                                    <div class=\"feature-card-header\">\n                                        <div class=\"feature-card-icon\">\n                                            <svg viewBox=\"0 0 16 16\" fill=\"currentColor\"><path d=\"M10 3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4zM6 2a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H6z\"/><path d=\"M8 12a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM1.599 4.058a.5.5 0 0 1 .208.676A6.967 6.967 0 0 0 1 8c0 1.18.292 2.292.807 3.266a.5.5 0 0 1-.884.468A7.968 7.968 0 0 1 0 8c0-1.347.334-2.619.923-3.734a.5.5 0 0 1 .676-.208zm12.802 0a.5.5 0 0 1 .676.208A7.967 7.967 0 0 1 16 8a7.967 7.967 0 0 1-.923 3.734.5.5 0 0 1-.884-.468A6.967 6.967 0 0 0 15 8c0-1.18-.292-2.292-.807-3.266a.5.5 0 0 1 .208-.676zM3.057 5.534a.5.5 0 0 1 .284.648A4.986 4.986 0 0 0 3 8c0 .642.12 1.255.34 1.818a.5.5 0 1 1-.93.364A5.986 5.986 0 0 1 2 8c0-.769.145-1.505.41-2.182a.5.5 0 0 1 .647-.284zm9.886 0a.5.5 0 0 1 .648.284C13.855 6.495 14 7.231 14 8c0 .769-.145 1.505-.41 2.182a.5.5 0 0 1-.93-.364C12.88 9.255 13 8.642 13 8c0-.642-.12-1.255-.34-1.818a.5.5 0 0 1 .283-.648z\"/></svg>\n                                        </div>\n                                        <label class=\"kkt-switch\">\n                                            <input type=\"checkbox\" id=\"setting-photo-gen-enabled\">\n                                            <span class=\"kkt-slider\"></span>\n                                        </label>\n                                    </div>\n                                    <div class=\"feature-card-body\">\n                                        <div class=\"feature-card-title\">角色发图</div>\n                                        <div class=\"feature-card-desc\">角色发照片时生成真图</div>\n                                    </div>\n                                </div>\n\n                                <!-- 陪伴 -->\n                                <div class=\"feature-card\" data-feature=\"phone\">\n                                    <div class=\"feature-card-header\">\n                                        <div class=\"feature-card-icon\">\n                                            <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.6-7 10-7 10z\"></path></svg>\n                                        </div>\n                                        <label class=\"kkt-switch\">\n                                            <input type=\"checkbox\" id=\"setting-ps-enabled\">\n                                            <span class=\"kkt-slider\"></span>\n                                        </label>\n                                    </div>\n                                    <div class=\"feature-card-body\">\n                                        <div class=\"feature-card-title\">陪伴</div>\n                                        <div class=\"feature-card-desc\">TA 看得到你的手机状态</div>\n                                    </div>\n                                    <button type=\"button\" class=\"fc-more\" data-ps-open=\"1\" aria-label=\"详细设置\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"3\"></circle><path d=\"M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z\"></path></svg></button>\n                                </div>\n";
const PORT_PANEL = "<!-- 角色发图详细设置 -->\n                            <div id=\"photo-gen-settings-container\" class=\"feature-details-panel\">\n                                <div class=\"kkt-group\">\n                                    <div class=\"kkt-item\">\n                                        <div class=\"kkt-item-label\">发图方式</div>\n                                        <div class=\"kkt-item-control\">\n                                            <select id=\"setting-photo-gen-mode\" style=\"border:none; background:#f5f5f5; border-radius:4px; padding:4px; max-width:170px;\">\n                                                <option value=\"airdrop\">隔空投送</option>\n                                                <option value=\"inline\">照片传送</option>\n                                            </select>\n                                        </div>\n                                    </div>\n                                    <div class=\"kkt-item\" id=\"photo-gen-airdrop-auto-row\" style=\"border-bottom:none;\">\n                                        <div class=\"kkt-item-label\">自动接收</div>\n                                        <div class=\"kkt-item-control\">\n                                            <label class=\"kkt-switch\">\n                                                <input type=\"checkbox\" id=\"setting-auto-airdrop-enabled\">\n                                                <span class=\"kkt-slider\"></span>\n                                            </label>\n                                        </div>\n                                    </div>\n                                    <div class=\"kkt-item\" id=\"photo-gen-inline-hint\" style=\"display:none; border-bottom:none;\">\n                                        <div class=\"kkt-item-label\" style=\"font-size:12px; color:#999; line-height:1.6; white-space:normal;\">角色一发图就自动在聊天室里生成，卡片原地变成照片，不再弹出投送窗口。</div>\n                                    </div>\n                                </div>\n                            </div>\n\n                            ";
const PORT_QH = "<div class=\"kkt-item\" style=\"border-bottom:none;\">\n                                                <div class=\"kkt-item-label\">安静时段（不主动发消息）</div>\n                                                <div class=\"kkt-item-control\">\n                                                    <label class=\"kkt-switch\">\n                                                        <input type=\"checkbox\" id=\"setting-quiet-hours-enabled\">\n                                                        <span class=\"kkt-slider\"></span>\n                                                    </label>\n                                                </div>\n                                            </div>\n                                            <div id=\"quiet-hours-detail\" style=\"display:none;\">\n                                                <div class=\"kkt-item kkt-subitem kkt-indent\">\n                                                    <div class=\"kkt-item-label\">开始时间</div>\n                                                    <div class=\"kkt-item-control\"><input type=\"time\" id=\"setting-quiet-hours-start\" value=\"00:00\" style=\"border:none; background:#f5f5f5; border-radius:4px; padding:4px;\"></div>\n                                                </div>\n                                                <div class=\"kkt-item kkt-subitem kkt-indent\">\n                                                    <div class=\"kkt-item-label\">结束时间</div>\n                                                    <div class=\"kkt-item-control\"><input type=\"time\" id=\"setting-quiet-hours-end\" value=\"08:00\" style=\"border:none; background:#f5f5f5; border-radius:4px; padding:4px;\"></div>\n                                                </div>\n                                                <div class=\"kkt-item kkt-subitem kkt-indent\">\n                                                    <div class=\"kkt-item-label\">时区</div>\n                                                    <div class=\"kkt-item-control\"><select id=\"setting-quiet-hours-tz\" style=\"border:none; background:#f5f5f5; border-radius:4px; padding:4px; max-width:170px;\"><option value=\"\">跟随设备时区</option><option value=\"Asia/Shanghai\">北京时间 (UTC+8)</option><option value=\"Asia/Hong_Kong\">香港 (UTC+8)</option><option value=\"Asia/Taipei\">台北 (UTC+8)</option><option value=\"Asia/Singapore\">新加坡 (UTC+8)</option><option value=\"Asia/Tokyo\">东京 (UTC+9)</option><option value=\"Asia/Seoul\">首尔 (UTC+9)</option><option value=\"Australia/Sydney\">悉尼</option><option value=\"Asia/Dubai\">迪拜 (UTC+4)</option><option value=\"Asia/Kolkata\">印度 (UTC+5:30)</option><option value=\"Europe/Moscow\">莫斯科 (UTC+3)</option><option value=\"Europe/Paris\">巴黎／柏林</option><option value=\"Europe/London\">伦敦</option><option value=\"America/Sao_Paulo\">圣保罗 (UTC-3)</option><option value=\"America/New_York\">纽约 (美东)</option><option value=\"America/Chicago\">芝加哥 (美中)</option><option value=\"America/Denver\">丹佛 (美山地)</option><option value=\"America/Los_Angeles\">洛杉矶 (美西)</option><option value=\"Pacific/Auckland\">奥克兰</option><option value=\"UTC\">UTC</option></select></div>\n                                                </div>\n                                                <div class=\"kkt-subhint kkt-indent\" style=\"font-size:12px; color:#999;\">此时段内不会主动发送消息。开始晚于结束表示跨天，如 23:00–07:00。</div>\n                                            ";
const PORT_NOTICE = "// 自动消息（主动消息）的系统通知：把“时间 / 间隔 / 最近几句 / 情绪线索”整理给 AI，\n// 让 AI 自己看上下文决定：接着聊、缓一缓、换话题、问进展、早安晚安、说梦……而不是套模板。\nfunction buildAutoMessageNotice(chat, history, again) {\n    const name = chat.realName || '你';\n    const my = chat.myName || '对方';\n    const list = (Array.isArray(history) && history.length ? history : (chat.history || [])).filter(m => m && typeof m.content === 'string' && !/^\\s*\\[(?:system|系统通知)/.test(m.content));\n    const clean = s => String(s || '')\n        .replace(/<thinking>[\\s\\S]*?<\\/thinking>/g, ' ')\n        .replace(/<\\/?user_input>/g, ' ')\n        .replace(/\\[system:[^\\]]*\\]/g, ' ')\n        .replace(/\\[[^\\[\\]：:]{1,40}?的表情包[：:]\\s*([^\\]]*)\\]/g, '（表情包：$1）')\n        .replace(/\\[[^\\[\\]：:]{1,40}?的语音[：:]\\s*([^\\]]*)\\]/g, '（语音：$1）')\n        .replace(/\\[[^\\[\\]：:]{1,40}?发来的照片\\/视频[：:]\\s*([^\\]]*)\\]/g, '（照片：$1）')\n        .replace(/\\[[^\\[\\]：:]{1,40}?(?:的消息|发来的消息)[：:]\\s*([\\s\\S]*?)\\]/g, '$1 / ')\n        .replace(/\\s+/g, ' ').replace(/(\\s*\\/\\s*)+$/, '').trim();\n    const fmtGap = ms => {\n        const min = Math.max(0, Math.round(ms / 60000));\n        if (min < 1) return '不到 1 分钟';\n        if (min < 60) return min + ' 分钟';\n        const h = Math.floor(min / 60);\n        if (h < 24) return h + ' 小时' + (min % 60 >= 10 ? (min % 60) + ' 分钟' : '');\n        const d = Math.floor(h / 24);\n        return d + ' 天' + (h % 24 ? (h % 24) + ' 小时' : '');\n    };\n    const dayPart = h => h < 5 ? '深夜' : h < 9 ? '早上' : h < 12 ? '上午' : h < 14 ? '中午' : h < 18 ? '下午' : h < 22 ? '晚上' : '深夜';\n\n    const now = new Date();\n    const nowStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');\n    const part = dayPart(now.getHours());\n\n    const lastAny = list[list.length - 1];\n    const lastUser = [...list].reverse().find(m => m.role === 'user');\n    const lastAi = [...list].reverse().find(m => m.role === 'assistant');\n    const lines = [];\n\n    // 时间线索\n    const timeBits = [];\n    if (lastUser && lastUser.timestamp) timeBits.push(`${my}最后一次说话是 ${fmtGap(Date.now() - lastUser.timestamp)}前`);\n    if (lastAi && lastAi.timestamp) timeBits.push(`你最后一次说话是 ${fmtGap(Date.now() - lastAi.timestamp)}前`);\n    lines.push(`现在是${part} ${nowStr}。` + (timeBits.length ? timeBits.join('，') + '。' : ''));\n    if (lastAny && lastAny.timestamp) {\n        const last = new Date(lastAny.timestamp);\n        const crossDay = last.toDateString() !== now.toDateString();\n        if (crossDay) {\n            const mid = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();\n            const dayDiff = Math.round((mid(now) - mid(last)) / 86400000);\n            const when = dayDiff === 1 ? '昨天' : dayDiff === 2 ? '前天' : dayDiff + ' 天前';\n            lines.push(`上一次聊天在${when}的${dayPart(last.getHours())}（${String(last.getHours()).padStart(2, '0')}:${String(last.getMinutes()).padStart(2, '0')}）。`);\n        }\n    }\n\n    // 最近几句（原话只作参考，让 AI 看清停在哪）\n    const recent = list.slice(-6).map(m => `${m.role === 'user' ? my : name}：${clean(m.content).slice(0, 60)}`).filter(s => s.length > 3);\n    if (recent.length) lines.push('对话停在这里（只用来判断状态，别复述）：\\n' + recent.join('\\n'));\n\n    // 粗略线索：只做提示，最终由 AI 结合人设判断\n    const tail = list.slice(-8).map(m => clean(m.content)).join(' ');\n    const hints = [];\n    if (/吵|生气|不理|哼|算了|讨厌|烦死|滚|冷战|对不起|道歉|别说了|失望|难过|委屈/.test(tail)) hints.push('最近的对话里可能有不愉快或没说开的情绪');\n    if (/游戏|开黑|排位|上分|打团|副本|王者|原神|steam|switch|通关|等我打完|打完这把|打一把/i.test(tail)) hints.push('之前提到过游戏/正在玩什么，不知道现在打完没有');\n    if (/晚安|睡了|睡觉|去睡|困了|先睡|late|good ?night/i.test(tail)) hints.push('之前有人说过要睡了/晚安');\n    if (/吃饭|吃了吗|点外卖|做饭|饿了|下班|上班|开会|上课|考试|加班|出门|到家/.test(tail)) hints.push('之前提到过正在做的事（吃饭/上班/上课/出门等），可以问问后续');\n    if (lastAny && lastAny.role === 'assistant') hints.push('最后一条是你发的，对方还没回——不要连环追问，可以换个轻松的方式');\n    if (hints.length) lines.push('线索：' + hints.join('；') + '。');\n\n    const head = again\n        ? `[系统通知：我暂未回复，${name}再次主动发消息。`\n        : `[系统通知：距离上次互动已有一段时间，现在由${name}主动发消息。`;\n\n    return head + '\\n' + lines.join('\\n') + `\n【写之前先自己想清楚，只选最自然的一种，不要套模板】\n1) 话题还没聊完 → 顺着最后的内容往下接，给出新的信息/想法/追问，别把话题重开。\n2) 有不愉快或争执 → 结合你的性格和事情大小：是还在气头上、想缓和、想道歉、想等对方先开口，还是已经冷静想把话说开？别突然装没事，也别无限重复吵架内容；已经过了很久就按“气消了/还没消”如实表现。\n3) 之前在做某件事（打游戏、吃饭、上班、赶路、考试…）→ 按时间推算现在大概进行到哪了：打完了？赢了还是输了？吃完了？到了没？带着对结果的好奇或吐槽来问，不要再说“加油”“开始了吗”。\n4) 话题已经自然结束，或隔了很久 → 换个新话题：你这段时间遇到的小事、看到的东西、想起的一件事、对对方的一个具体关心。\n5) 时间有跨度：上次聊天是昨晚、现在是早上 → 可以自然地打招呼（睡得好吗、昨晚做了什么梦、今天有什么安排）；深夜别发太精神的内容；白天对方在忙就别太长。\n6) 对方可能在忙/睡着 → 一两句就够，语气轻，不要求立刻回复。\n【硬性要求】\n- 绝对不要照抄、改写或复述上面“对话停在这里”的原句，也不要重复你以前发过的开头、口头禅、颜文字和结构；每次都要像刚想到才发的一样，字数和语气随心情变化。\n- 不要提到“系统通知”“间隔”“自动消息”这些字眼；也别把推算过程说出来，只说角色会说的话。\n- 一切以你的人设、你和${my}目前的关系和上面的时间线为准；拿不准时，宁可简短自然。]`;\n}\n";
const rd = f => fs.readFileSync(f, 'utf8');
const wr = (f, s) => fs.writeFileSync(f, s);

// ---- 聊天设置 HTML：自动隔空投送卡 → 角色发图卡 + 陪伴卡；自动消息面板加安静时段；新增角色发图面板
edit('www/js/modules/chat_settings_html.js', /<!-- 自动隔空投送 -->[\s\S]*?<div class="feature-card-desc">角色发图时自动接收<\/div>\s*<\/div>\s*<\/div>/, () => PORT_CARDS.trim());
edit('www/js/modules/chat_settings_html.js', /(id="setting-auto-reply-interval"[^>]*>\s*<\/div>\s*<\/div>)/, (m) => m + '\n' + PORT_QH.replace(/\s+$/, '') + '\n</div>');
edit('www/js/modules/chat_settings_html.js', /<!-- 自动消息详细设置[^>]*-->/, (m) => PORT_PANEL + '\n' + m);

// ---- 聊天设置 JS：开关展开面板 / 读取 / 保存
edit('www/js/modules/settings_chat.js', /\} else if \(featureId === 'auto-reply'\) \{/, () => `} else if (featureId === 'photo-gen') {
                const pgPanel = document.getElementById('photo-gen-settings-container');
                if (pgPanel) pgPanel.classList.toggle('open', isChecked);
            } else if (featureId === 'auto-reply') {`);
edit('www/js/modules/settings_chat.js', /(autoAirdropCheckbox\.checked = e\.autoAirDropEnabled \|\| false;\s*autoAirdropCheckbox\.dispatchEvent\(new Event\('change'\)\);\s*\})/, (m) => m + `

        {   // 安静时段
            const qh = ar.quietHours || {};
            const qhEnabled = document.getElementById('setting-quiet-hours-enabled');
            if (qhEnabled) {
                qhEnabled.checked = !!qh.enabled;
                document.getElementById('setting-quiet-hours-start').value = qh.start || '00:00';
                document.getElementById('setting-quiet-hours-end').value = qh.end || '08:00';
                const tzSel = document.getElementById('setting-quiet-hours-tz');
                const tzVal = qh.timezone || '';
                if (tzVal && !Array.from(tzSel.options).some(o => o.value === tzVal)) tzSel.appendChild(new Option(tzVal, tzVal));
                tzSel.value = tzVal;
                const qhDetail = document.getElementById('quiet-hours-detail');
                qhDetail.style.display = qhEnabled.checked ? '' : 'none';
                qhEnabled.onchange = () => { qhDetail.style.display = qhEnabled.checked ? '' : 'none'; };
            }
        }
        {   // 角色发图：开关 = 是否生成真图（关 = 只显示文字图）；发图方式 = 隔空投送 / 照片传送
            const photoGenCb = document.getElementById('setting-photo-gen-enabled');
            const photoGenSel = document.getElementById('setting-photo-gen-mode');
            if (photoGenCb) {
                photoGenCb.checked = e.photoGenEnabled !== false;
                photoGenCb.dispatchEvent(new Event('change'));
            }
            if (photoGenSel) {
                photoGenSel.value = e.photoGenMode === 'inline' ? 'inline' : 'airdrop';
                const syncPhotoGenRows = () => {
                    const inline = photoGenSel.value === 'inline';
                    const autoRow = document.getElementById('photo-gen-airdrop-auto-row');
                    const hint = document.getElementById('photo-gen-inline-hint');
                    if (autoRow) autoRow.style.display = inline ? 'none' : '';
                    if (hint) hint.style.display = inline ? '' : 'none';
                };
                photoGenSel.onchange = syncPhotoGenRows;
                syncPhotoGenRows();
            }
        }`);
edit('www/js/modules/settings_chat.js', /(e\.autoReply\.interval = isNaN\(autoReplyIntervalInput\) \? 60 : autoReplyIntervalInput;)/, (m) => m + `
        {
            const qhOn = document.getElementById('setting-quiet-hours-enabled');
            if (qhOn) e.autoReply.quietHours = {
                enabled: qhOn.checked,
                start: document.getElementById('setting-quiet-hours-start').value || '00:00',
                end: document.getElementById('setting-quiet-hours-end').value || '08:00',
                timezone: document.getElementById('setting-quiet-hours-tz').value || ''
            };
        }`);
edit('www/js/modules/settings_chat.js', /(e\.autoAirDropEnabled = autoAirdropCheckbox\.checked;\s*\})/, (m) => m + `
        {
            const photoGenCbSave = document.getElementById('setting-photo-gen-enabled');
            const photoGenSelSave = document.getElementById('setting-photo-gen-mode');
            if (photoGenCbSave) e.photoGenEnabled = photoGenCbSave.checked;
            if (photoGenSelSave) e.photoGenMode = photoGenSelSave.value === 'inline' ? 'inline' : 'airdrop';
        }`);

// ---- 自动消息：安静时段内不主动发（前台检测）
edit('www/js/main.js', /const intervalMs = \(char\.autoReply\.interval \|\| 60\) \* 60 \* 1000;[\s\S]*?if \(now - lastMsgTime > intervalMs\) \{/, () => `const intervalMs = (char.autoReply.interval || 60) * 60 * 1000;
            const lastTriggerTime = char.autoReply.lastTriggerTime || 0;
            let lastMsgTime = 0;
            if (char.history && char.history.length > 0) {
                lastMsgTime = char.history[char.history.length - 1].timestamp;
            } else {
                continue;
            }
            // 实际等待 = 设置值 x (0.5~1.5)；安静时段内顺延到结束后再随机等一会儿
            const anchor = Math.max(lastTriggerTime, lastMsgTime || 0);
            const waitMs = Math.max(3 * 60 * 1000, Math.round(intervalMs * autoReplyJitterFactor(char.id, anchor)));
            let dueAt = anchor + waitMs;
            const qh = char.autoReply.quietHours;
            const isQ = (t) => !!(window.uwuIsQuietNow && window.uwuIsQuietNow(qh, t));
            if (qh && qh.enabled) {
                if (isQ(dueAt)) dueAt = autoReplyQuietResumeAt(char.id, qh, dueAt);
                else if (dueAt <= now && isQ(now)) dueAt = autoReplyQuietResumeAt(char.id, qh, now);
            }
            if (now > dueAt) {`);
add('www/js/main.js', `function autoReplyJitterFactor(chatId, anchor) {
    let h = 2166136261;
    const text = chatId + ':' + anchor;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 0.5 + ((h >>> 0) % 10000) / 10000;
}
function autoReplyQuietResumeAt(chatId, qh, base) {
    const isQ = (t) => !!(window.uwuIsQuietNow && window.uwuIsQuietNow(qh, t));
    let t = base - (base % 60000);
    let guard = 0;
    while (isQ(t) && guard++ < 100) t += 15 * 60000;
    guard = 0;
    while (guard++ < 15 && t - 60000 >= base && !isQ(t - 60000)) t -= 60000;
    const unit = autoReplyJitterFactor('quiet:' + chatId, t) - 0.5;
    let next = t + Math.round((5 + unit * 85) * 60000);
    guard = 0;
    while (isQ(next) && guard++ < 100) next += 15 * 60000;
    return next;
}
(function setupAutoReplyRangeHint() {
    const run = () => {
        const input = document.getElementById('setting-auto-reply-interval');
        if (!input || document.getElementById('auto-reply-range-hint')) return;
        const row = input.closest('.kkt-item');
        if (!row) return;
        const hint = document.createElement('div');
        hint.id = 'auto-reply-range-hint';
        hint.style.cssText = 'font-size:12px; color:#999; padding:0 16px 10px; line-height:1.6;';
        row.insertAdjacentElement('afterend', hint);
        const update = () => {
            const v = Math.max(1, Number(input.value) || 60);
            const text = '实际不是固定间隔：每次会在 ' + Math.max(3, Math.round(v * 0.5)) + '～' + Math.round(v * 1.5) + ' 分钟之间随机触发，更像真人；安静时段结束后也会再随机等 5～90 分钟。';
            if (hint.textContent !== text) hint.textContent = text;
        };
        input.addEventListener('input', update); input.addEventListener('change', update);
        setInterval(() => { if (hint.offsetParent !== null) update(); }, 1000);
        update();
    };
    document.addEventListener('DOMContentLoaded', () => setTimeout(run, 1500));
    setInterval(run, 3000);
})();`);
add('www/js/main.js', `window.uwuIsQuietNow = function (qh, now) {
    if (!qh || !qh.enabled) return false;
    const toMin = (t, d) => { const m = /^(\\d{1,2}):(\\d{2})$/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : d; };
    const start = toMin(qh.start, 0), end = toMin(qh.end, 480);
    if (start === end) return false;
    let minutes;
    try {
        const parts = new Intl.DateTimeFormat('en-GB', { timeZone: qh.timezone || undefined, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now || Date.now()));
        minutes = Number(parts.find(p => p.type === 'hour').value) * 60 + Number(parts.find(p => p.type === 'minute').value);
    } catch (e) { const d = new Date(now || Date.now()); minutes = d.getHours() * 60 + d.getMinutes(); }
    return start < end ? (minutes >= start && minutes < end) : (minutes >= start || minutes < end);
};`);

// ---- 新版 chat_ai.js 依赖的日志函数（底包 utils.js 里没有）
if (!/function logApiUsage\(/.test(rd('www/js/utils.js'))) {
  add('www/js/utils.js', `function logApiUsage(feature, cfg, endpointOrUrl, sourceOverride) {
    try {
        const c = cfg || {};
        const raw = endpointOrUrl || c.url || '';
        let host = '';
        try { host = new URL(raw).host; } catch (e) { host = String(raw).replace(/^https?:\\/\\//, '').split(/[\\/?#]/)[0]; }
        console.log(['[API]', feature].filter(Boolean).join(' ') + ' → ' + [sourceOverride, c.provider || '-', c.model || '-', host || '(无网址)'].filter(Boolean).join(' | '));
    } catch (e) { }
}`);
}

// ---- 自动消息提示词：让 AI 看上下文自己决定怎么发
edit('www/js/modules/chat_ai.js', /function buildAutoMessageNotice\(chat, history, again\) \{/, () => 'function __oldBuildAutoMessageNotice(chat, history, again) {');
add('www/js/modules/chat_ai.js', PORT_NOTICE);

// ---- 匿名箱：跟随系统日夜间（不依赖全局夜间模式）
{
  const css = rd('www/ext/ohni.css');
  const darkRules = css.split('\n').filter(l => l.indexOf('html[data-ui="dark"]') >= 0).map(l => l.split('html[data-ui="dark"]').join('html'));
  add('www/ext/ohni.css', `/* ── 跟随系统日夜间 ── */
@media (prefers-color-scheme: dark) {
  html #ohni-standalone-screen, html #phone-screen { background: #141516 !important; color-scheme: dark; --bg-color: #141516; --text-color: #e6e9ee; --global-title-color: #e6e9ee; --white-color: #e6e9ee; --kkt-icon-color: #e6e9ee; --func-icon-color: #e6e9ee; }
  html #ohni-standalone-screen .app-header, html #ohni-standalone-screen .ohni-head, html #phone-screen .ohni-head { background: #141516 !important; color: #e6e9ee; border-color: #26292c; }
  html #ohni-standalone-screen .ohni-scroll, html #ohni-standalone-screen .ohni-root { background: #141516; color: #e6e9ee; }
  #ohni-root { color: #e6e9ee; }
  .ohni-eyebrow, .ohni-label, .ohni-title-sub { color: #7b858a; }
${darkRules.map(l => '  ' + l).join('\n')}
}`);
}

// ---- 新增功能的脚本 / 样式引用
edit('www/index.html', /<\/head>/i, () => '<link rel="stylesheet" href="css/modules/phone_status.css">\n</head>');
edit('www/index.html', /(<script src="js\/modules\/chat_ai_airdrop\.js"><\/script>)/, (m) => m + '\n    <script src="js/modules/chat_inline_photo.js"></script>');
edit('www/index.html', /<\/body>/i, () => '<script src="js/modules/phone_status.js"></script>\n</body>');
add('www/css/settings.css', `.feature-card { position: relative; }
.fc-more { position: absolute; bottom: 8px; right: 8px; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%; background: rgba(0,0,0,.06); color: #4a4d54; display: none; align-items: center; justify-content: center; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.fc-more::after { content: ''; position: absolute; inset: -9px; }
.fc-more svg { width: 13px; height: 13px; }
.feature-card.is-on .fc-more { display: flex; }
html[data-ui="dark"] .fc-more { background: #3a3d42; color: #e6e9ee; }`);

// ---- 店铺名匹配（商品要和店的类型对得上）
// 底包自带的 shop_store.js 规则太粗：名字里有个「粉」「面」就当成拌粉/面馆，有个「茶」就当成奶茶店，
// 所以不管底包有没有，这里都用修正版整个覆盖（耳钉→饰品店，姜茶→便利店，粉底/面霜→美妆店）。
wr('www/js/modules/shop_store.js', String.raw`// --- 店铺名匹配：商品放在什么店里卖，要和店的类型对得上 ---
//   奶茶店(蜜雪冰城/茶百道…)只卖奶茶饮品；「xx商店/便利店」卖零食、瓶装饮料、冲饮、泡面、水果、日用品等杂货，
//   但不卖现做的饭；零食铺只卖零食；餐馆卖饭和面；饰品、美妆各有自己的店。同一件商品永远出现在同一家店。
//   规则顺序很重要：越具体的类别越靠前，「粉」「面」「茶」这种单字只在前面都没命中时才轮到。
(function () {
    const POOLS = {
        milktea: ['蜜雪冰城', '茶百道', '古茗', '沪上阿姨', '霸王茶姬', '一点点', '喜茶', '奈雪的茶', '阿嬷手作茶铺', '鲜果摇摇茶', '茶里茶气', '半糖主义饮品'],
        coffee:  ['瑞幸咖啡', '库迪咖啡', '山野咖啡·拾光店', '猫爪咖啡馆'],
        store:   ['小确幸商店', '晴天便利商店', '夜猫子商行', '街角补给站', '木子家的小店', '喝了么优选', '全家便利店', '罗森便利店'],
        snack:   ['嘎嘣脆零食铺', '馋嘴猫零食研究所', '小馋猫零食铺'],
        fruit:   ['果然新鲜水果店', '甜心果切', '鲜果时光水果店'],
        bakery:  ['麦香坊烘焙', '糖罐子甜品屋', '奶油小熊烘焙', '云朵蛋糕房', '雪域冰淇淋工坊'],
        noodle:  ['毛大叔南昌拌粉', '老张记兰州拉面', '陈记潮汕牛肉粿条', '阿婆的小馄饨', '重庆小面·巷子里', '螺蛳粉研究所', '蜀香缘麻辣烫'],
        light:   ['青柠轻食厨房', 'Sunny早午餐', '森林沙拉研究所'],
        rice:    ['黄焖鸡米饭·老店', '王姐家常小炒', '日日鲜寿司屋', '小确幸便当铺', '深夜食堂·烧鸟屋', '大碗饭堂', '隔壁老李盖浇饭'],
        flower:  ['花间集花店', '晚风花坊', '一束光鲜花工作室'],
        gadget:  ['极客岛数码', '电小二数码专营店', '咔哒键盘工坊', '像素森林数码'],
        clothes: ['衣橱小姐·女装', '阿木潮牌店', '针织小铺', '好好穿衣服饰'],
        pill:    ['同仁大药房·24h', '安心药房', '小白医药铺'],
        gift:    ['拾光礼物工坊', '盲盒星球', '心动小物', '拾光礼品屋'],
        jewelry: ['小桃饰品店', '星野饰品集合店', '月光首饰铺', '猫眼石饰品屋'],
        beauty:  ['橘子美妆小铺', '悦己美妆集合店', '小满护肤研究所'],
        general: ['小确幸杂货铺', '晴天百货', '街角补给站', '日常用品铺', '松果生活馆']
    };
    // 商品类别 -> 可以去哪些店铺池里挑（同一类别里再按名字稳定地挑一家）
    const HOME = {
        milktea: ['milktea'], coffee: ['coffee'], snack: ['store', 'snack'], pkgdrink: ['store'], brew: ['store'], instant: ['store'],
        bakery: ['bakery'], fruit: ['fruit', 'store'], noodle: ['noodle'], rice: ['rice'], light: ['light'],
        flower: ['flower'], gadget: ['gadget'], clothes: ['clothes'], pill: ['pill'], gift: ['gift'],
        jewelry: ['jewelry'], beauty: ['beauty'], general: ['general']
    };
    // 商品名 -> 类别（越靠前越优先）
    const ITEM_RULES = [
        ['pill',    /药|维生素|感冒|口罩|创可贴|胶囊|冲剂|退烧|止痛|喷剂|西瓜霜|含片|润喉|喉糖|消炎|溃疡|软膏|膏药|滴眼|板蓝根|布洛芬|止咳|川贝|枇杷膏|碘伏|退热贴|体温计|棉签|肠胃|益生菌|咽喉|咽炎/],
        ['jewelry', /耳钉|耳环|耳饰|耳坠|耳夹|耳线|项链|吊坠|手链|手镯|手串|脚链|戒指|指环|发夹|发圈|发饰|发卡|发箍|发带|发绳|头绳|头饰|鲨鱼夹|抓夹|饰品|首饰|胸针|银饰|金饰|珠宝/],
        ['beauty',  /口红|唇釉|唇膏|唇彩|润唇|粉底|散粉|粉饼|气垫|腮红|眼影|睫毛|眉笔|眼线|高光|修容|定妆|香水|香氛|面霜|精华|防晒|护肤|化妆|美妆|指甲油|美甲|卸妆|乳液|爽肤水|身体乳/],
        ['general', /面膜|牙膏|牙刷|纸巾|洗发|沐浴|毛巾|洗衣|垃圾袋|保温杯|雨伞|收纳|洗面奶|护手霜|钱包|书包|背包|腰包|水杯|马克杯|玻璃杯|眼罩|枕头|餐巾|餐具|餐垫|文具|笔记本(?!电脑)|手帐|贴纸/],
        ['flower',  /鲜花|花束|玫瑰|绿植|盆栽|向日葵|百合|康乃馨|郁金香|满天星|花(?!生|菜|椒|甲|胶|茶)/],
        ['clothes', /衣|裙|裤|鞋|帽|袜|外套|围巾|卫衣|包包|手套|T恤/],
        ['gadget',  /手机|耳机|充电|键盘|鼠标|相机|音箱|数据线|投影|手表|电池|台灯|小夜灯|电动|电子|电脑|平板/],
        ['gift',    /礼物|礼盒|玩偶|公仔|贺卡|摆件|香薰|蜡烛|挂件|盲盒|手办|钥匙扣/],
        ['pkgdrink', /可乐|雪碧|汽水|[橙苹葡柚桃梨]汁|果汁|矿泉水|苏打水|气泡水|酸奶|牛奶|养乐多|椰子水|椰汁|运动饮料|能量饮料|饮料|啤酒|红牛|王老吉|凉茶|豆奶|燕麦奶|饮用水|纯净水|冰红茶|冰绿茶|东方树叶|茶π|无糖茶|瓶装|酒/],
        // 冲饮/茶包/姜茶这类是「买回去自己冲」的东西，去便利店，不去奶茶店
        ['brew',    /姜茶|姜枣茶|姜糖|红糖|冲饮|冲泡|茶包|袋泡|茶叶|花茶|养生茶|枸杞茶|红枣茶|桂圆茶|柚子茶|挂耳|速溶|咖啡粉|咖啡豆/],
        ['light',   /轻食|沙拉|早午餐|brunch|wagas|能量碗|减脂餐|健身餐/i],
        ['milktea', /奶茶|奶盖|波波|啵啵|珍珠|芋泥|杨枝甘露|果茶|柠檬茶|多肉|红茶|绿茶|乌龙|茉莉|奶绿|甜筒|圣代|冰淇淋|柠檬水|冰沙|气泡茶|奶昔|茶(?!叶蛋)/],
        ['coffee',  /咖啡|拿铁|美式|卡布|摩卡|馥芮白|澳白|冷萃/],
        ['snack',   /零食|薯片|辣条|坚果|核桃|瓜子|巧克力|糖果|软糖|硬糖|棒棒糖|奶糖|水果糖|话梅|肉干|果冻|山楂|锅巴|爆米花|膨化|威化|海苔|鱿鱼丝|鸭脖|鸡爪|饼干|花生|开心果|腰果|蛋卷|牛轧糖|果脯|芒果干/],
        ['instant', /方便面|泡面|自热|火腿肠|饭团|三明治|关东煮|茶叶蛋|速食|麦片|罐头|卤蛋|豆干|香肠/],
        ['bakery',  /蛋糕|面包|甜点|甜品|可颂|泡芙|马卡龙|布丁|吐司|曲奇|蛋挞|慕斯|提拉米苏|甜甜圈|华夫|司康|贝果|烘焙|千层/],
        ['fruit',   /水果|苹果|香蕉|橙|西瓜|草莓|芒果|葡萄|榴莲|车厘子|果切|荔枝|蓝莓|橘|桃|梨|柚|哈密瓜|樱桃|菠萝|猕猴桃|火龙果/],
        // 「粉」「面」必须是吃的才算：拌粉/汤粉/米粉、拉面/拌面/牛肉面…；粉色、粉底、面霜、面膜都不算
        ['noodle',  /(?:拌|炒|汤|米|河|酸辣|肠|螺蛳|宽|凉|红薯|土豆|肉|鸡|鸭|牛|羊|鱼|骨|蛋)粉|粉丝|粉面|[拉刀拌炒汤牛肉热干凉担阳春油泼烩细宽米]面|面条|面片|馄饨|饺|米线|麻辣烫|螺蛳|冒菜|抄手|粿条/],
        ['rice',    /餐(?!巾|具|垫|盘)|牛排|意面|意大利面|拌饭|火锅|烤肉|三文鱼|麦当劳|肯德基|汉堡王|必胜客|赛百味|塔斯汀|萨莉亚|饭|粥|煲|盖浇|便当|寿司|烧鸟|串|汤|肉|鸡|鱼|排骨|汉堡|披萨|薯条|炒|烧|蒸|虾|蛋|菜|锅|饼|包子|馒头|煎|烤|卤|套餐|鸭|牛|羊|猪|腿|翅/]
    ];
    // 店名 -> 店铺类型
    const SHOP_RULES = [
        ['milktea', /蜜雪|茶百道|古茗|沪上阿姨|霸王茶姬|一点点|喜茶|奈雪|茶铺|茶饮|茶坊|奶茶|摇摇茶|半糖|茶/],
        ['coffee',  /咖啡|coffee|cafe|瑞幸|库迪/i],
        ['snack',   /零食|零嘴|坚果/],
        ['fruit',   /水果|果切/],
        ['bakery',  /烘焙|蛋糕|面包|甜品|冰淇淋|甜点|糕点/],
        ['flower',  /花店|花坊|鲜花|花间/],
        ['pill',    /药房|药店|医药/],
        ['gadget',  /数码|键盘|电器/],
        ['clothes', /服饰|女装|男装|潮牌|针织|衣橱/],
        ['jewelry', /饰品|首饰|珠宝|银饰/],
        ['beauty',  /美妆|护肤|化妆/],
        ['gift',    /礼物|盲盒|小物|礼品/],
        ['store',   /商店|便利|超市|商行|杂货|百货|小卖部|补给站|生活馆|小店|优选|日用品|日常用品|用品铺/]
    ];
    // 每种店铺类型接受哪些商品类别（杂货/百货店什么都能卖一点，但不卖现做的饭）
    const ACCEPTS = {
        milktea: ['milktea'], coffee: ['coffee', 'bakery'], snack: ['snack', 'pkgdrink'], fruit: ['fruit'], bakery: ['bakery'],
        flower: ['flower'], pill: ['pill'], gadget: ['gadget'], clothes: ['clothes'], gift: ['gift'],
        jewelry: ['jewelry', 'gift'], beauty: ['beauty'],
        store: ['snack', 'pkgdrink', 'brew', 'instant', 'fruit', 'bakery', 'general', 'gift', 'jewelry', 'beauty'],
        restaurant: ['noodle', 'rice', 'light']
    };

    function hash(s) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
    function classifyItem(name) {
        const n = String(name || '');
        for (const [c, re] of ITEM_RULES) if (re.test(n)) return c;
        return 'general';
    }
    function classifyShop(name) {
        const n = String(name || '');
        for (const [c, re] of SHOP_RULES) if (re.test(n)) return c;
        return 'restaurant';
    }
    function pickShop(itemName) {
        const cat = classifyItem(itemName);
        const homes = HOME[cat] || ['general'];
        const h = hash(itemName);
        const pool = POOLS[homes[h % homes.length]];
        return pool[(h >>> 3) % pool.length];
    }
    // given 是 AI / 数据里已经给的店名：对得上就用，对不上（奶茶店卖零食、零食店卖饭）就换成合适的店
    function resolveShop(itemName, given) {
        const g = String(given || '').trim();
        if (g) {
            const accepted = ACCEPTS[classifyShop(g)] || [];
            if (accepted.includes(classifyItem(itemName))) return g;
        }
        return pickShop(itemName);
    }
    window.ShopStore = { POOLS, classifyItem, classifyShop, pickShop, resolveShop };
})();`);
edit('www/js/modules/shop.js', /const shop = it\.shop \|\| pick\(SHOP_SHOPS, 0\);/, () => "const shop = (window.ShopStore ? window.ShopStore.resolveShop(it.name, it.shop) : (it.shop || pick(SHOP_SHOPS, 0)));");
if (!/js\/modules\/shop_store\.js/.test(fs.readFileSync('www/index.html', 'utf8'))) {
  edit('www/index.html', /(<script src="js\/modules\/shop\.js"><\/script>)/, (m) => '<script src="js/modules/shop_store.js"></script>\n    ' + m);
}

// ---- 陪伴页面：改成黑白（粉色全部转成灰阶；饱和的强调色变成深灰黑）
{
  const f = 'www/css/modules/phone_status.css';
  let c = rd(f);
  const mono = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    if (mx - mn >= 45 && l >= 110 && l <= 235) return [44, 48, 51];
    return [l, l, l];
  };
  c = c.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (m, h) => {
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const v = mono(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
    return '#' + v.map(x => x.toString(16).padStart(2, '0')).join('');
  });
  c = c.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g, (m, r, g, b, a) => {
    const v = mono(+r, +g, +b);
    return a === undefined ? 'rgb(' + v.join(',') + ')' : 'rgba(' + v.join(',') + ',' + a + ')';
  });
  c += '\n#ps-ov svg.ps-mascot, #ps-ov .ps-mascot { filter: grayscale(1) contrast(1.05); }\n';
  wr(f, c);
}

// ===== 表情包：让 AI 把它当"图片"而不是"用户说的话" =====
edit('www/js/modules/chat_ai.js',
  /(historySlice = historySlice\.filter\(m => !m\.isContextDisabled\);)/,
  function (m) {
    return m + `
        // 表情包标记改写：名称只是图片标题，不是用户说的话
        historySlice = historySlice.map(function (m0) {
            try {
                if (m0 && m0.role === 'user' && typeof m0.content === 'string') {
                    var sm = m0.content.match(/^\\[(.+?)发送的表情包[：:]([\\s\\S]+?)\\]$/);
                    if (sm) {
                        var stk = (typeof db !== 'undefined' && db.myStickers || []).find(function (x) { return x.name === sm[2].trim(); });
                        var usage = (stk && stk.note) ? ('这张图的用法说明：' + stk.note + '。') : '';
                        var note = '[' + sm[1] + '发了一张表情包图片，图片标题是「' + sm[2].trim() + '」。' + usage + '注意：这只是图片的标题，不是' + sm[1] + '说出口的话，不要当成他的原话复述或回应字面。请结合前后聊天判断他发它的用意：认真表达心情、开玩笑搞怪，还是随手一发；拿不准就按轻松随意处理。]';
                        var c = Object.assign({}, m0, { content: note });
                        if (Array.isArray(m0.parts)) c.parts = m0.parts.map(function (p) { return (p && typeof p.text === 'string') ? Object.assign({}, p, { text: note }) : p; });
                        return c;
                    }
                }
            } catch (e) {}
            return m0;
        });`;
  });

// ===== 表情包：备注栏（用法说明）+ 编辑/删除按钮接线 =====
edit('www/index.html',
  /(<div class="form-group"><label for="sticker-group">[^\n]*?<\/div>)/,
  function (m) {
    return m + '\n                <div class="form-group"><label for="sticker-note">用法备注</label><input type="text" id="sticker-note" placeholder="如：撒娇装委屈，不是真难过（选填，帮AI理解语气）"></div>';
  });
edit('www/js/modules/sticker.js',
  /const stickerData = \{ name, data, group, lastUsedTime: Date\.now\(\) \};/,
  function () {
    return "const noteEl = document.getElementById('sticker-note');\n        const stickerData = { name, data, group, note: noteEl ? noteEl.value.trim() : '', lastUsedTime: Date.now() };";
  });
add('www/js/modules/sticker.js', `
document.addEventListener('click', async function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#edit-sticker-btn, #delete-sticker-btn') : null;
    if (!t) return;
    var sheet = document.getElementById('sticker-actionsheet');
    if (sheet) sheet.classList.remove('visible');
    var s = (db.myStickers || []).find(function (x) { return x.id === currentStickerActionTarget; });
    if (!s) return;
    if (t.id === 'delete-sticker-btn') {
        if (!window.confirm('删除表情「' + s.name + '」？')) return;
        try { await dexieDB.myStickers.delete(s.id); } catch (err) {}
        db.myStickers = db.myStickers.filter(function (x) { return x.id !== s.id; });
        try { await saveData(); } catch (err) {}
        if (typeof renderStickerCategories === 'function') renderStickerCategories();
        if (typeof renderStickerGrid === 'function') renderStickerGrid();
        showToast('已删除');
        return;
    }
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.value = v; };
    var title = document.getElementById('add-sticker-modal-title');
    if (title) title.textContent = '编辑表情';
    set('sticker-edit-id', s.id);
    set('sticker-name', s.name || '');
    set('sticker-group', s.group || '');
    set('sticker-note', s.note || '');
    set('sticker-url-input', '');
    var urlEl = document.getElementById('sticker-url-input');
    if (urlEl) urlEl.disabled = false;
    var pv = document.getElementById('sticker-preview');
    if (pv) { pv.innerHTML = ''; var im = document.createElement('img'); im.src = s.data; im.alt = '预览'; pv.appendChild(im); }
    var modal = document.getElementById('add-sticker-modal');
    if (modal) modal.classList.add('visible');
});
`);
// AI 提示词里：表情包名称后面带上备注，并说明括号里的只是说明
edit('www/js/modules/chat_ai_prompt.js',
  /availableStickers\.map\(s => s\.name\)\.join\(', '\)/g,
  function () { return "availableStickers.map(s => s.note ? (s.name + '（用法：' + s.note + '）') : s.name).join(', ')"; });
edit('www/js/modules/chat_ai_prompt.js',
  /不要连续重复发送同一表情/,
  function (m) { return '列表里括号内是该表情的用法说明（只在你选表情时参考语气，发送时只写名称，不要带括号）。' + m; });

// ===== 带透明的 PNG/WebP 上传后不再被填白/变黑：有透明就保存成 PNG =====
edit('www/js/utils.js',
  /if \(file\.type === 'image\/png'\) \{\s*ctx\.fillStyle = '#FFFFFF';\s*ctx\.fillRect\(0, 0, width, height\);\s*\}\s*ctx\.drawImage\(img, 0, 0, width, height\);/,
  function () {
    return `if (/png|webp/.test(file.type || '')) {
                    ctx.drawImage(img, 0, 0, width, height);
                    let hasAlpha = false;
                    try {
                        const px = ctx.getImageData(0, 0, width, height).data;
                        for (let k = 3; k < px.length; k += 4) { if (px[k] < 250) { hasAlpha = true; break; } }
                    } catch (e) {}
                    if (hasAlpha) { resolve(canvas.toDataURL('image/png')); return; }
                    ctx.clearRect(0, 0, width, height);
                }
                if (file.type === 'image/png') {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, width, height);
                }

                ctx.drawImage(img, 0, 0, width, height);`;
  });

// ===== 开屏防闪：样式没加载完之前先不显示页面（最多等 2.5 秒）=====
edit('www/index.html',
  /<head[^>]*>/,
  function (m) {
    return m + `
<style id="uwu-boot-guard">html{background:#f5f5f5}@media (prefers-color-scheme: dark){html{background:#141516}}body{opacity:0}</style>
<script>(function(){var done=false;function show(){if(done)return;done=true;var g=document.getElementById('uwu-boot-guard');if(g)g.parentNode.removeChild(g);}window.__uwuBootReveal=show;setTimeout(show,2500);})();</script>`;
  });

// ===== 修复：表情包名称匹配函数 findStickerByName 未定义（来自 zh_convert.js，之前没载入）=====
edit('www/index.html',
  /<script src="js\/modules\/chat_ai\.js"><\/script>/,
  function (m) { return '<script src="js/modules/zh_convert.js"></script>\n' + m; });

// ===== 时间戳分隔阈值：10 分钟 → 5 分钟（聊天里的时间分隔条 + 发给 AI 的时间标记）=====
edit('www/js/modules/chat_render.js',
  /timeDiff > 10 \* 60 \* 1000/g,
  function () { return 'timeDiff > 5 * 60 * 1000'; });
edit('www/js/modules/chat_ai.js',
  /currentMsgTime - lastTimeMarkerForAI >= 10 \* 60 \* 1000/g,
  function () { return 'currentMsgTime - lastTimeMarkerForAI >= 5 * 60 * 1000'; });

// ===== 加强时间感知：告诉 AI「你上一轮最后一句」和「对方这一轮第一句」之间隔了多久 =====
add('www/js/modules/chat_ai_prompt.js', `

function __uwuTimeSenseNote(chat) {
    if (!chat || !Array.isArray(chat.history)) return '';
    if (db.apiSettings && db.apiSettings.timePerceptionEnabled === false) return '';
    var real = function (m) {
        return m && !m.isThinking && !m.isStatusUpdate && m.role !== 'system' && m.timestamp
            && !/^\\s*\\[system/.test(String(m.content || ''));
    };
    var h = chat.history;
    var end = h.length - 1;
    while (end >= 0 && !real(h[end])) end--;
    if (end < 0 || h[end].role !== 'user') return '';
    var start = end;
    while (start - 1 >= 0 && (h[start - 1].role === 'user' || !real(h[start - 1]))) start--;
    while (start <= end && !(real(h[start]) && h[start].role === 'user')) start++;
    var prev = null;
    for (var i = start - 1; i >= 0; i--) { if (real(h[i])) { prev = h[i]; break; } }
    var now = Date.now();
    var hhmm = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var lines = ['[时间感知（只供你判断，不要原样复述这些数字）]'];
    lines.push('现在是 ' + hhmm(now) + '。对方这一轮最新一句发于 ' + hhmm(h[end].timestamp) + '。');
    if (prev && h[start].timestamp > prev.timestamp) {
        var gap = h[start].timestamp - prev.timestamp;
        var who = prev.role === 'assistant' ? '你' : '对方';
        lines.push('上一轮最后一句（' + who + '说的）发于 ' + hhmm(prev.timestamp) + '，对方这一轮的第一句发于 ' + hhmm(h[start].timestamp) + '，中间隔了 ' + formatTimeGap(gap) + '。');
        var mins = gap / 60000;
        var tip;
        if (mins < 2) tip = '几乎是连着聊的：直接接着上一句往下说，不要重新打招呼，也不要提时间。';
        else if (mins < 10) tip = '对方隔了几分钟才回：可能在忙别的或在想怎么回，自然接上话题就好，不必提时间。';
        else if (mins < 60) tip = '对方隔了二三十分钟：话题可能淡了一点。先回应对方这句，再看要不要顺带接上之前的话；可以随口问一句刚才在忙什么，但别质问。';
        else if (mins < 240) tip = '隔了好几个小时：之前的话题大概率已经过去，按对方这句话本身回应，视情况带一句"刚才在忙吗"这类自然的关心。';
        else tip = '隔了很久（可能是隔夜或隔天）：先看现在的时段自然问候（早/午/晚），之前没聊完的事可以轻轻带一句，但不要假装刚刚还在聊。';
        lines.push(tip);
    }
    var gapNow = now - h[end].timestamp;
    if (gapNow > 3 * 60000) lines.push('注意：对方最新一句已经是 ' + formatTimeGap(gapNow) + ' 前发的了，你是现在才看到/回复，回话时别当成对方刚刚说的。');
    return '\\n\\n' + lines.join('\\n') + '\\n';
}
(function () {
    var o = generatePrivateSystemPrompt;
    generatePrivateSystemPrompt = function (character) {
        var p = o.apply(this, arguments);
        try { p += __uwuTimeSenseNote(character); } catch (e) { console.warn('[time-sense]', e); }
        return p;
    };
    if (typeof generateGroupSystemPrompt === 'function') {
        var og = generateGroupSystemPrompt;
        generateGroupSystemPrompt = function (group) {
            var p = og.apply(this, arguments);
            try { p += __uwuTimeSenseNote(group); } catch (e) { console.warn('[time-sense]', e); }
            return p;
        };
    }
})();
`);

// 开屏防闪：等应用初始化完（主页、小组件、自定义 CSS 都渲染好）再显示页面
edit('www/js/main.js',
  /init\(\)\.then\(\(\) => \{/,
  function (m) { return m + "\n        try { if (window.__uwuInjectWidgetCss) window.__uwuInjectWidgetCss(); } catch (e) {}\n        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => { try { if (window.__uwuInjectWidgetCss) window.__uwuInjectWidgetCss(); } catch (e) {} if (window.__uwuBootReveal) window.__uwuBootReveal(); }, 300)));"; });

// 自定义小组件里图片变量为空时 <img src=""> 不可点击（点不开编辑弹窗）→ 渲染时补一张透明占位图
edit('www/js/ui.js',
  /(\n\s*)\/\/ 收集 JS 代码/,
  function (m, ws) { return ws + "html = html.replace(/(<img\\b[^>]*?\\ssrc=)(\"\"|'')/gi, '$1\"data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==\"');" + m; });

// 开屏提前放开：主页一渲染好（并补好小组件样式）就显示，不必等整个初始化跑完，减少冷启动白屏时间
edit('www/js/main.js',
  /(\n\s*)setupHomeScreen\(\);(\s*\n\s*if \(typeof renderConsoleLogs)/,
  function (m, ws, rest) { return ws + "setupHomeScreen();" + ws + "try { if (window.__uwuInjectWidgetCss) window.__uwuInjectWidgetCss(); } catch (e) {}" + ws + "requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => { if (window.__uwuBootReveal) window.__uwuBootReveal(); }, 80)));" + rest; });

// 键盘：打包成 App 后由系统原生缩放页面，原版网页里“跟着 visualViewport 改外壳高度”的脚本会和它抢（弹起时一顿一顿），原生环境下不再使用
edit('www/js/ui.js',
  /if \(isTyping\(\)\) \{(\s*shell\.style\.height = vv\.height)/,
  function (m, rest) { return "if (isTyping() && !(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform())) {" + rest; });

// 键盘：App 里由系统自己把页面顶起来，原版网页里“聚焦/失焦就把滚动位置重置到 0”的脚本会和系统抢（一顿一顿），原生环境下跳过
edit('www/js/ui.js',
  /document\.addEventListener\('focusin', \(e\) => \{\s*if \(e\.target\.tagName === 'INPUT' \|\| e\.target\.tagName === 'TEXTAREA'\) \{/,
  function (m) { return m.replace(/\{\s*if \(e\.target\.tagName/, "{ if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return;\n            if (e.target.tagName"); });
edit('www/js/ui.js',
  /document\.addEventListener\('focusout', \(e\) => \{\s*if \(e\.target\.tagName === 'INPUT' \|\| e\.target\.tagName === 'TEXTAREA'\) \{/,
  function (m) { return m.replace(/\{\s*if \(e\.target\.tagName/, "{ if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return;\n            if (e.target.tagName"); });


// ===== 转账 / 亲属卡：新样式 + 领取退回回执 + 24 小时过期（模块 www/ext/pay_cards.js）=====
fs.writeFileSync('www/ext/pay_cards.js', Buffer.from('Ly8g6L2s6LSmIC8g5Lqy5bGe5Y2h77ya5paw5Y2h54mH5qC35byP44CB6aKG5Y+WIC8g6YCA5Zue5Zue5omn44CBMjQg5bCP5pe26L+H5pyf44CB6L+H5pyf5YmNIDIg5bCP5pe25o+Q6YaSCihmdW5jdGlvbiAoKSB7CiAgaWYgKHdpbmRvdy5fX3BheUNhcmRzKSByZXR1cm47CiAgd2luZG93Ll9fcGF5Q2FyZHMgPSB0cnVlOwoKICB2YXIgREFZID0gMjQgKiAzNjAwICogMTAwMDsKICB2YXIgUkVNSU5EX0FUID0gMjIgKiAzNjAwICogMTAwMDsKCiAgZnVuY3Rpb24gZXNjKHMpIHsgcmV0dXJuIFN0cmluZyhzID09IG51bGwgPyAnJyA6IHMpLnJlcGxhY2UoL1smPD4iXS9nLCBmdW5jdGlvbiAoYykgeyByZXR1cm4geyAnJic6ICcmYW1wOycsICc8JzogJyZsdDsnLCAnPic6ICcmZ3Q7JywgJyInOiAnJnF1b3Q7JyB9W2NdOyB9KTsgfQogIGZ1bmN0aW9uIG15Q2hhdCgpIHsKICAgIHRyeSB7IGlmICh0eXBlb2YgY3VycmVudENoYXRUeXBlICE9PSAndW5kZWZpbmVkJyAmJiBjdXJyZW50Q2hhdFR5cGUgPT09ICdwcml2YXRlJykgcmV0dXJuIChkYi5jaGFyYWN0ZXJzIHx8IFtdKS5maW5kKGZ1bmN0aW9uIChjKSB7IHJldHVybiBjLmlkID09PSBjdXJyZW50Q2hhdElkOyB9KTsgfSBjYXRjaCAoZSkgeyB9CiAgICByZXR1cm4gbnVsbDsKICB9CiAgZnVuY3Rpb24gY2hhck5hbWUoY2gpIHsgcmV0dXJuIChjaCAmJiAoY2gucmVtYXJrTmFtZSB8fCBjaC5yZWFsTmFtZSB8fCBjaC5uYW1lKSkgfHwgJ1RhJzsgfQogIGZ1bmN0aW9uIGFtdE9mKGNvbnRlbnQpIHsgdmFyIG0gPSAvKFtcZC4sXSspXHMq5YWDLy5leGVjKFN0cmluZyhjb250ZW50IHx8ICcnKSk7IHJldHVybiBtID8gcGFyc2VGbG9hdChtWzFdLnJlcGxhY2UoLywvZywgJycpKSA6IDA7IH0KICBmdW5jdGlvbiBmbXQobikgeyByZXR1cm4gJ8KlJyArIChOdW1iZXIobikgfHwgMCkudG9GaXhlZCgyKTsgfQogIGZ1bmN0aW9uIHBlcnNpc3QoKSB7IHRyeSB7IGlmICh0eXBlb2Ygc2F2ZURhdGEgPT09ICdmdW5jdGlvbicpIHJldHVybiBzYXZlRGF0YSgpOyB9IGNhdGNoIChlKSB7IH0gfQoKICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tIOagt+W8jwogIGZ1bmN0aW9uIGZhbUljb24oZmlsbCkgewogICAgcmV0dXJuICJ1cmwoXCJkYXRhOmltYWdlL3N2Zyt4bWw7dXRmOCw8c3ZnIHhtbG5zPSdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zycgdmlld0JveD0nMCAwIDUxMiA1MTInIHdpZHRoPSc1MTInIGhlaWdodD0nNTEyJz48Y2lyY2xlIGN4PScyNTYnIGN5PScyNTYnIHI9JzI0NicgZmlsbD0nIiArIGZpbGwgKyAiJy8+PGcgZmlsbD0nbm9uZScgc3Ryb2tlPSclMjNGQUY4RUUnIHN0cm9rZS13aWR0aD0nMTUnIHN0cm9rZS1saW5lY2FwPSdyb3VuZCcgc3Ryb2tlLWxpbmVqb2luPSdyb3VuZCc+PHBhdGggZD0nTSAyNzEgMTEyIEMgMzY4IDgzLCA0MzAgMTYwLCAzODQgMjUzIEMgMzM5IDM0MCwgMjM2IDQwNiwgMTcyIDQwMyBDIDExNiAzOTksIDkwIDM1MywgMTI2IDMwNCcvPjxnIHRyYW5zZm9ybT0ndHJhbnNsYXRlKDI1NiwgMjU2KSByb3RhdGUoLTQ1KSc+PHJlY3QgeD0nLTc3JyB5PSctMTQzJyB3aWR0aD0nMTU0JyBoZWlnaHQ9JzI4Nicgcng9JzIwJyByeT0nMjAnLz48L2c+PC9nPjwvc3ZnPlwiKSI7CiAgfQogIGZ1bmN0aW9uIGZhbVBsYW5ldChmaWxsKSB7CiAgICByZXR1cm4gInVybChcImRhdGE6aW1hZ2Uvc3ZnK3htbDt1dGY4LDxzdmcgeG1sbnM9J2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJyB2aWV3Qm94PScwIDAgMTAwMCA2NjcnIHdpZHRoPScxMDAlMjUnIGhlaWdodD0nMTAwJTI1Jz48cGF0aCBkPSdNIDYwMyA1IEwgOTc0IDUgUSA5OTMgNSA5OTMgMjQgTCA5OTMgMzg2IFEgODU1IDQ1MiA3MTUgNTE2IEMgNTQ4IDM5NCA0OTQgMTg1IDYwMyA1IFonIGZpbGw9JyIgKyBmaWxsICsgIicvPjxwYXRoIGQ9J00gNzMwIDUzMiBRIDg2NCA0NzIgOTkzIDQxMCBMIDk5MyA1ODMgQyA4OTIgNTkyIDc5OCA1NzUgNzMwIDUzMiBaJyBmaWxsPSciICsgZmlsbCArICInLz48cGF0aCBkPSdNIDUxNiAyMzQgQyAzMzQgMzc0IDIzNCA1MTQgMjY4IDU4NSBDIDI5OSA2NDkgNDg0IDYzMyA3MjQgNTI2IEwgNzE3IDUxMCBDIDQ4NyA2MTEgMzE1IDYyNiAyODggNTcwIEMgMjYwIDUxMiAzNTAgMzg1IDUxNiAyNTggWicgZmlsbD0nIiArIGZpbGwgKyAiJy8+PGNpcmNsZSBjeD0nNTI1JyBjeT0nNzAnIHI9JzgnIGZpbGw9JyIgKyBmaWxsICsgIicvPjxjaXJjbGUgY3g9JzEwJyBjeT0nNDU4JyByPSc2JyBmaWxsPSciICsgZmlsbCArICInLz48Y2lyY2xlIGN4PSczODYnIGN5PSc2NTgnIHI9JzQnIGZpbGw9JyIgKyBmaWxsICsgIicvPjwvc3ZnPlwiKSI7CiAgfQogIGZ1bmN0aW9uIHRhaWwoZmlsbCkgewogICAgcmV0dXJuICJ1cmwoXCJkYXRhOmltYWdlL3N2Zyt4bWw7dXRmOCw8c3ZnIHhtbG5zPSdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zycgdmlld0JveD0nMCAwIDQ4IDEyNCcgd2lkdGg9JzQ4JyBoZWlnaHQ9JzEyNCc+PHBhdGggZD0nTSAwLDAgViAzIEMgMCwxNCAzLjcsMTguNSAxMS43LDI1LjUgTCAzOS43LDUwLjUgQyA0Ny43LDU3LjUgNDcuNyw2Ni41IDM5LjcsNzMuNSBMIDExLjcsOTguNSBDIDMuNywxMDUuNSAwLDExMCAwLDEyMSBWIDEyNCBaJyBmaWxsPSciICsgZmlsbCArICInLz48L3N2Zz5cIikiOwogIH0KCiAgdmFyIGNzcyA9ICcnICsKICAgICc6cm9vdHstLXBjZi1iZzojZmZmOy0tcGNmLWM6I0JBOTU2QzstLXBjZi1jMjojQ0RCMzk2Oy0tcGNmLWljb246JyArIGZhbUljb24oJyUyM0ZGQzMwMCcpICsgJzstLXBjZi1wbGFuZXQ6JyArIGZhbVBsYW5ldCgnJTIzRkZGN0QyJykgKyAnOy0tcGNmLXRhaWw6JyArIHRhaWwoJyUyM0ZGRkZGRicpICsgJzsnICsKICAgICd9JyArCiAgICAnQG1lZGlhIChwcmVmZXJzLWNvbG9yLXNjaGVtZTpkYXJrKXs6cm9vdHstLXBjZi1iZzojMjYyNjI2Oy0tcGNmLWM6I0Q0QUY4MzstLXBjZi1jMjojOUM4MzY0Oy0tcGNmLWljb246JyArIGZhbUljb24oJyUyM0U1QUQwMCcpICsgJzstLXBjZi1wbGFuZXQ6JyArIGZhbVBsYW5ldCgnJTIzMzMyRjI0JykgKyAnOy0tcGNmLXRhaWw6JyArIHRhaWwoJyUyMzI2MjYyNicpICsgJzsnICsKICAgICd9fScgKwogICAgLyog6L2s6LSm5Y2h54mH77ya5L+d5oyB5Y6f5qC35byP77yM5Y+q5Yqg54q25oCB57G75ZCN5pa55L6/6Ieq5bex5pS5IENTU++8mi50cmFuc2Zlci1jYXJkLmV4cGlyZWQgLyAucGMtcmVjZWlwdCAqLwogICAgJy50cmFuc2Zlci1jYXJkLmV4cGlyZWR7b3BhY2l0eTouNn0nICsKICAgIC8qIOS6suWxnuWNoSAqLwogICAgJy53bC1pbnZpdGUucGMtZmFte3Bvc2l0aW9uOnJlbGF0aXZlIWltcG9ydGFudDt3aWR0aDoyNDVweCFpbXBvcnRhbnQ7bWF4LXdpZHRoOjI0NXB4IWltcG9ydGFudDtoZWlnaHQ6ODNweCFpbXBvcnRhbnQ7bWluLWhlaWdodDo4M3B4IWltcG9ydGFudDtib3gtc2l6aW5nOmJvcmRlci1ib3ghaW1wb3J0YW50O21hcmdpbjowIDEycHghaW1wb3J0YW50O3BhZGRpbmc6MCFpbXBvcnRhbnQ7Ym9yZGVyOjAhaW1wb3J0YW50O2JvcmRlci1yYWRpdXM6NHB4IWltcG9ydGFudDtib3gtc2hhZG93Om5vbmUhaW1wb3J0YW50O292ZXJmbG93OnZpc2libGUhaW1wb3J0YW50O2Rpc3BsYXk6YmxvY2shaW1wb3J0YW50O2N1cnNvcjpwb2ludGVyOycgKwogICAgJ2JhY2tncm91bmQtY29sb3I6dmFyKC0tcGNmLWJnKSFpbXBvcnRhbnQ7YmFja2dyb3VuZC1pbWFnZTp2YXIoLS1wY2YtaWNvbiksdmFyKC0tcGNmLXBsYW5ldCkhaW1wb3J0YW50O2JhY2tncm91bmQtcmVwZWF0Om5vLXJlcGVhdCFpbXBvcnRhbnQ7YmFja2dyb3VuZC1wb3NpdGlvbjoxMHB4IDEzcHgscmlnaHQgdG9wIWltcG9ydGFudDtiYWNrZ3JvdW5kLXNpemU6MzhweCAzOHB4LDExOHB4IDc5cHghaW1wb3J0YW50O3RyYW5zZm9ybTpub25lfScgKwogICAgJy53bC1pbnZpdGUucGMtZmFtOmFjdGl2ZXt0cmFuc2Zvcm06bm9uZSFpbXBvcnRhbnR9JyArCiAgICAnLndsLWludml0ZS5wYy1mYW0gLnBjLWZhbS10LC53bC1pbnZpdGUucGMtZmFtIC5wYy1mYW0tc3twb3NpdGlvbjphYnNvbHV0ZTtsZWZ0OjU2cHg7cmlnaHQ6MTJweDtmb250LXNpemU6MTIuNXB4O2xpbmUtaGVpZ2h0OjEuNDU7Zm9udC13ZWlnaHQ6NTAwO2NvbG9yOnZhcigtLXBjZi1jKTt3aGl0ZS1zcGFjZTpub3dyYXA7b3ZlcmZsb3c6aGlkZGVuO3RleHQtb3ZlcmZsb3c6ZWxsaXBzaXN9JyArCiAgICAnLndsLWludml0ZS5wYy1mYW0gLnBjLWZhbS10e3RvcDoxNXB4fS53bC1pbnZpdGUucGMtZmFtIC5wYy1mYW0tc3t0b3A6MzNweH0nICsKICAgICcud2wtaW52aXRlLnBjLWZhbSAucGMtZmFtLWxibHtwb3NpdGlvbjphYnNvbHV0ZTtsZWZ0OjEwcHg7Ym90dG9tOjVweDtmb250LXNpemU6MTBweDtsaW5lLWhlaWdodDoxNHB4O2NvbG9yOnZhcigtLXBjZi1jKTttYXgtd2lkdGg6MjAwcHg7d2hpdGUtc3BhY2U6bm93cmFwO292ZXJmbG93OmhpZGRlbjt0ZXh0LW92ZXJmbG93OmVsbGlwc2lzfScgKwogICAgJy53bC1pbnZpdGUucGMtZmFtLnBjLWZhbS1kb25lIC5wYy1mYW0tcywud2wtaW52aXRlLnBjLWZhbS5wYy1mYW0tZG9uZSAucGMtZmFtLWxibHtjb2xvcjp2YXIoLS1wY2YtYzIpfScgKwogICAgJy53bC1pbnZpdGUucGMtZmFtLnBjLWZhbS1leHBpcmVkey0tcGNmLWJnOiNERURFREU7LS1wY2YtYzojOUE5QTlBOy0tcGNmLWMyOiM5QTlBOUE7LS1wY2YtaWNvbjonICsgZmFtSWNvbignJTIzRThENzlBJykgKyAnOy0tcGNmLXBsYW5ldDpub25lfScgKwogICAgJ0BtZWRpYSAocHJlZmVycy1jb2xvci1zY2hlbWU6ZGFyayl7LndsLWludml0ZS5wYy1mYW0ucGMtZmFtLWV4cGlyZWR7LS1wY2YtYmc6IzMzMzstLXBjZi1jOiM4YThhOGE7LS1wY2YtYzI6IzhhOGE4YTstLXBjZi1pY29uOicgKyBmYW1JY29uKCclMjNBODk4NEYnKSArICd9fScgKwogICAgJy53bC1pbnZpdGUucGMtZmFtOjphZnRlcntjb250ZW50OiIiIWltcG9ydGFudDtwb3NpdGlvbjphYnNvbHV0ZSFpbXBvcnRhbnQ7dG9wOjEycHghaW1wb3J0YW50O3dpZHRoOjZweCFpbXBvcnRhbnQ7aGVpZ2h0OjE2cHghaW1wb3J0YW50O2JhY2tncm91bmQtY29sb3I6dHJhbnNwYXJlbnQhaW1wb3J0YW50O2JhY2tncm91bmQtaW1hZ2U6dmFyKC0tcGNmLXRhaWwpIWltcG9ydGFudDtiYWNrZ3JvdW5kLXNpemU6Y29udGFpbiFpbXBvcnRhbnQ7YmFja2dyb3VuZC1yZXBlYXQ6bm8tcmVwZWF0IWltcG9ydGFudDtkaXNwbGF5OmJsb2NrIWltcG9ydGFudDtwb2ludGVyLWV2ZW50czpub25lfScgKwogICAgJy5tZXNzYWdlLXdyYXBwZXIuc2VudCAud2wtaW52aXRlLnBjLWZhbTo6YWZ0ZXIsLndsLWludml0ZS5wYy1mYW0ubWluZTo6YWZ0ZXJ7cmlnaHQ6LTZweCFpbXBvcnRhbnQ7bGVmdDphdXRvIWltcG9ydGFudDt0cmFuc2Zvcm06bm9uZSFpbXBvcnRhbnR9JyArCiAgICAnLm1lc3NhZ2Utd3JhcHBlci5yZWNlaXZlZCAud2wtaW52aXRlLnBjLWZhbTpub3QoLm1pbmUpOjphZnRlcntsZWZ0Oi02cHghaW1wb3J0YW50O3JpZ2h0OmF1dG8haW1wb3J0YW50O3RyYW5zZm9ybTpzY2FsZVgoLTEpIWltcG9ydGFudH0nICsKICAgICcud2wtaW52aXRlLnBjLWZhbS5wYy1mYW0tZXhwaXJlZDo6YWZ0ZXJ7ZmlsdGVyOm5vbmV9JyArCiAgICAvKiDov4fmnJ8gLyDmj5DphpLlsI/lrZfph4znmoTpq5jkuq7or40gKi8KICAgICcuc3lzdGVtLW5vdGlmaWNhdGlvbi1idWJibGUgLnBjLWxpbmt7Y29sb3I6IzU3NkI5NX0nOwogIHZhciBzdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3N0eWxlJyk7CiAgc3QuaWQgPSAndXd1LXBheS1jYXJkcyc7CiAgc3QudGV4dENvbnRlbnQgPSBjc3M7CiAgZG9jdW1lbnQuaGVhZC5hcHBlbmRDaGlsZChzdCk7CgogIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0g6L2s6LSm5Y2h54mHCiAgZnVuY3Rpb24gdHJhbnNmZXJTdGF0ZShtZXNzYWdlKSB7CiAgICBpZiAobWVzc2FnZS5wYXlSZWNlaXB0KSByZXR1cm4gbWVzc2FnZS5wYXlSZWNlaXB0OwogICAgdmFyIHMgPSBtZXNzYWdlLnRyYW5zZmVyU3RhdHVzOwogICAgaWYgKHMgPT09ICdyZWNlaXZlZCcgfHwgcyA9PT0gJ3JldHVybmVkJyB8fCBzID09PSAnZXhwaXJlZCcpIHJldHVybiBzOwogICAgaWYgKHMgPT09ICdwZW5kaW5nJyAmJiBtZXNzYWdlLnRpbWVzdGFtcCAmJiBEYXRlLm5vdygpIC0gbWVzc2FnZS50aW1lc3RhbXAgPj0gREFZKSByZXR1cm4gJ2V4cGlyZWQnOwogICAgcmV0dXJuICdwZW5kaW5nJzsKICB9CiAgZnVuY3Rpb24gdHJhbnNmZXJUZXh0KHN0YXRlLCBtaW5lLCByZWNlaXB0LCByZW1hcmspIHsKICAgIGlmIChyZWNlaXB0KSByZXR1cm4gc3RhdGUgPT09ICdyZWNlaXZlZCcgPyAn5bey5pS25qy+JyA6ICflt7LpgIDmrL4nOwogICAgaWYgKHN0YXRlID09PSAncmVjZWl2ZWQnKSByZXR1cm4gJ+W3suiiq+aOpeaUtic7CiAgICBpZiAoc3RhdGUgPT09ICdyZXR1cm5lZCcpIHJldHVybiAn5bey6KKr6YCA6L+YJzsKICAgIGlmIChzdGF0ZSA9PT0gJ2V4cGlyZWQnKSByZXR1cm4gJ+W3sui/h+acnyc7CiAgICByZXR1cm4gcmVtYXJrIHx8IChtaW5lID8gJ+S9oOWPkei1t+S6huS4gOeslOi9rOi0picgOiAn6K+35pS25qy+Jyk7CiAgfQogIGZ1bmN0aW9uIHJlc3R5bGVUcmFuc2ZlcihlbCwgbWVzc2FnZSkgewogICAgdmFyIGNhcmQgPSBlbC5xdWVyeVNlbGVjdG9yICYmIGVsLnF1ZXJ5U2VsZWN0b3IoJy50cmFuc2Zlci1jYXJkJyk7CiAgICBpZiAoIWNhcmQgfHwgY2FyZC5kYXRhc2V0LnBjKSByZXR1cm47CiAgICBpZiAodHlwZW9mIGN1cnJlbnRDaGF0VHlwZSAhPT0gJ3VuZGVmaW5lZCcgJiYgY3VycmVudENoYXRUeXBlID09PSAnZ3JvdXAnKSByZXR1cm47CiAgICB2YXIgbWluZSA9IGNhcmQuY2xhc3NMaXN0LmNvbnRhaW5zKCdzZW50LXRyYW5zZmVyJyk7CiAgICB2YXIgc3RhdGUgPSB0cmFuc2ZlclN0YXRlKG1lc3NhZ2UpOwogICAgdmFyIHJlY2VpcHQgPSAhIW1lc3NhZ2UucGF5UmVjZWlwdDsKICAgIGNhcmQuZGF0YXNldC5wYyA9ICcxJzsKICAgIGlmIChyZWNlaXB0KSBjYXJkLmNsYXNzTGlzdC5hZGQoJ3BjLXJlY2VpcHQnKTsKICAgIGlmIChzdGF0ZSA9PT0gJ3BlbmRpbmcnICYmICFyZWNlaXB0KSByZXR1cm47ICAgICAgIC8vIOW+heWkhOeQhu+8muWujOWFqOS/neaMgeWOn+agtwogICAgdmFyIHN0RWwgPSBjYXJkLnF1ZXJ5U2VsZWN0b3IoJy50cmFuc2Zlci1zdGF0dXMnKTsKICAgIGlmIChzdEVsKSBzdEVsLnRleHRDb250ZW50ID0gdHJhbnNmZXJUZXh0KHN0YXRlLCBtaW5lLCByZWNlaXB0LCAnJyk7CiAgICBjYXJkLmNsYXNzTGlzdC5yZW1vdmUoJ3JlY2VpdmVkJywgJ3JldHVybmVkJyk7CiAgICBjYXJkLmNsYXNzTGlzdC5hZGQoc3RhdGUgPT09ICdleHBpcmVkJyA/ICdleHBpcmVkJyA6IHN0YXRlKTsKICAgIGNhcmQuY2xhc3NMaXN0LmFkZCgncGMtJyArIHN0YXRlKTsKICAgIGNhcmQuc3R5bGUuY3Vyc29yID0gJ2RlZmF1bHQnOwogIH0KCiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSDlm57miafvvIjmiorljp/mnKzpmpDol4/nmoTigJzmjqXmlLYgLyDpgIDlm57igJ3mtojmga/mmL7npLrmiJDljaHniYfvvIkKICB2YXIgUkVTUF9SRSA9IC9eXFtbXlxdXSo/KOaOpeaUtnzpgIDlm54pW15cXV0qP+eahOi9rOi0plxdJC87CiAgZnVuY3Rpb24gZmluZFRyYW5zZmVyRm9yKGNoLCByZXNwTXNnKSB7CiAgICB2YXIgaCA9IGNoLmhpc3RvcnksIGlkeCA9IGguaW5kZXhPZihyZXNwTXNnKTsKICAgIGlmIChpZHggPCAwKSBpZHggPSBoLmxlbmd0aDsKICAgIHZhciB3YW50ID0gUkVTUF9SRS5leGVjKFN0cmluZyhyZXNwTXNnLmNvbnRlbnQgfHwgJycpLnRyaW0oKSk7CiAgICBpZiAoIXdhbnQpIHJldHVybiBudWxsOwogICAgdmFyIGtpbmQgPSB3YW50WzFdID09PSAn5o6l5pS2JyA/ICdyZWNlaXZlZCcgOiAncmV0dXJuZWQnOwogICAgaWYgKHJlc3BNc2cucGF5UmVmKSB7CiAgICAgIHZhciByZWYgPSBoLmZpbmQoZnVuY3Rpb24gKHgpIHsgcmV0dXJuIHggJiYgeC5pZCA9PT0gcmVzcE1zZy5wYXlSZWY7IH0pOwogICAgICBpZiAocmVmKSByZXR1cm4gcmVmLnRyYW5zZmVyU3RhdHVzID09PSBraW5kID8geyBtc2c6IHJlZiwga2luZDoga2luZCB9IDogbnVsbDsKICAgIH0KICAgIGZvciAodmFyIGkgPSBpZHggLSAxOyBpID49IDA7IGktLSkgewogICAgICB2YXIgbSA9IGhbaV07CiAgICAgIGlmICghbSB8fCB0eXBlb2YgbS5jb250ZW50ICE9PSAnc3RyaW5nJykgY29udGludWU7CiAgICAgIGlmIChyZXNwTXNnLnJvbGUgPT09ICdhc3Npc3RhbnQnICYmIG0ucm9sZSA9PT0gJ3VzZXInICYmIC/nu5nkvaDovazotKZb77yaOl0vLnRlc3QobS5jb250ZW50KSkgcmV0dXJuIG0udHJhbnNmZXJTdGF0dXMgPT09IGtpbmQgPyB7IG1zZzogbSwga2luZDoga2luZCB9IDogbnVsbDsKICAgICAgaWYgKHJlc3BNc2cucm9sZSA9PT0gJ3VzZXInICYmIG0ucm9sZSA9PT0gJ2Fzc2lzdGFudCcgJiYgL+eahOi9rOi0plvvvJo6XVtcZC4sXSvlhYMvLnRlc3QobS5jb250ZW50KSkgcmV0dXJuIG0udHJhbnNmZXJTdGF0dXMgPT09IGtpbmQgPyB7IG1zZzogbSwga2luZDoga2luZCB9IDogbnVsbDsKICAgIH0KICAgIHJldHVybiBudWxsOwogIH0KICBmdW5jdGlvbiByZWNlaXB0RmFrZShtZXNzYWdlKSB7CiAgICB2YXIgY2ggPSBteUNoYXQoKTsKICAgIGlmICghY2ggfHwgIW1lc3NhZ2UgfHwgdHlwZW9mIG1lc3NhZ2UuY29udGVudCAhPT0gJ3N0cmluZycgfHwgKG1lc3NhZ2Uucm9sZSAhPT0gJ2Fzc2lzdGFudCcgJiYgbWVzc2FnZS5yb2xlICE9PSAndXNlcicpKSByZXR1cm4gbnVsbDsKICAgIGlmICghUkVTUF9SRS50ZXN0KG1lc3NhZ2UuY29udGVudC50cmltKCkpKSByZXR1cm4gbnVsbDsKICAgIHZhciBmID0gZmluZFRyYW5zZmVyRm9yKGNoLCBtZXNzYWdlKTsKICAgIGlmICghZikgcmV0dXJuIG51bGw7CiAgICB2YXIgYW10ID0gYW10T2YoZi5tc2cuY29udGVudCkudG9GaXhlZCgyKTsKICAgIHZhciBmYWtlID0gbWVzc2FnZS5yb2xlID09PSAndXNlcicgPyAoJ1snICsgKGNoLm15TmFtZSB8fCAn5oiRJykgKyAn57uZ5L2g6L2s6LSm77yaJyArIGFtdCArICflhYPvvJvlpIfms6jvvJpdJykgOiAoJ1snICsgKGNoLnJlYWxOYW1lIHx8ICdUYScpICsgJ+eahOi9rOi0pu+8micgKyBhbXQgKyAn5YWD77yb5aSH5rOo77yaXScpOwogICAgcmV0dXJuIE9iamVjdC5hc3NpZ24oe30sIG1lc3NhZ2UsIHsgY29udGVudDogZmFrZSwgdHJhbnNmZXJTdGF0dXM6IGYua2luZCwgcGF5UmVjZWlwdDogZi5raW5kIH0pOwogIH0KCiAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSDkurLlsZ7ljaEKICBmdW5jdGlvbiB3YWxsZXRHaXZlbihpZCkgewogICAgdHJ5IHsgdmFyIHcgPSB3aW5kb3cuVW11V2FsbGV0ICYmIHdpbmRvdy5VbXVXYWxsZXQuX1cgJiYgd2luZG93LlVtdVdhbGxldC5fVygpOyByZXR1cm4gdyAmJiBBcnJheS5pc0FycmF5KHcuZ2l2ZW4pID8gdy5naXZlbi5maW5kKGZ1bmN0aW9uIChnKSB7IHJldHVybiBnLmlkID09PSBpZDsgfSkgOiBudWxsOyB9IGNhdGNoIChlKSB7IHJldHVybiBudWxsOyB9CiAgfQogIGZ1bmN0aW9uIHJlc3R5bGVGYW0oZWwsIG1lc3NhZ2UpIHsKICAgIHZhciBmID0gZWwucXVlcnlTZWxlY3RvciAmJiBlbC5xdWVyeVNlbGVjdG9yKCcud2wtaW52aXRlJyk7CiAgICBpZiAoIWYgfHwgZi5kYXRhc2V0LnBjZikgcmV0dXJuOwogICAgdmFyIHQgPSAoZi5xdWVyeVNlbGVjdG9yKCcud2wtaW52aXRlLXQnKSB8fCB7fSkudGV4dENvbnRlbnQgfHwgJyc7CiAgICB2YXIgcyA9IChmLnF1ZXJ5U2VsZWN0b3IoJy53bC1pbnZpdGUtcycpIHx8IHt9KS50ZXh0Q29udGVudCB8fCAnJzsKICAgIHZhciBmb290ID0gKGYucXVlcnlTZWxlY3RvcignLndsLWludml0ZS1mb290IGVtJykgfHwge30pLnRleHRDb250ZW50IHx8ICcnOwogICAgdmFyIGxhYmVsID0gJ+S6suWxnuWNoScsIHN0YXRlID0gJyc7CiAgICB2YXIgbWMgPSBTdHJpbmcobWVzc2FnZS5jb250ZW50IHx8ICcnKS50cmltKCk7CiAgICB2YXIgb2xkID0gbWVzc2FnZS50aW1lc3RhbXAgJiYgRGF0ZS5ub3coKSAtIG1lc3NhZ2UudGltZXN0YW1wID49IERBWTsKICAgIGlmIChtYy5pbmRleE9mKCdb5Lqy5bGe5Y2h6YKA6K+3JykgPT09IDApIHsKICAgICAgdmFyIGlzID0gbWVzc2FnZS53bEludml0ZVN0YXR1cyB8fCAob2xkID8gJ2V4cGlyZWQnIDogJycpOwogICAgICB0ID0gJ+mAgeS9oOS4gOW8oOS6suWxnuWNoSc7CiAgICAgIHMgPSBpcyA9PT0gJ2FjY2VwdGVkJyA/ICfkvaDlt7Lpooblj5YnIDogaXMgPT09ICdkZWNsaW5lZCcgPyAn5L2g5bey6YCA5ZueJyA6IGlzID09PSAnZXhwaXJlZCcgPyAn6L+H5pyf5bey6YCA6L+YJyA6ICfnq4vljbPpooblj5YnOwogICAgICBzdGF0ZSA9IGlzID09PSAnZXhwaXJlZCcgPyAnZXhwaXJlZCcgOiBpcyA/ICdkb25lJyA6ICcnOwogICAgfSBlbHNlIGlmIChtZXNzYWdlLnJvbGUgPT09ICd1c2VyJyAmJiBtZXNzYWdlLndsR2l2ZW5JZCAhPT0gdW5kZWZpbmVkICYmIC/nu5nkvaDlvIDpgJrkurLlsZ7ljaEvLnRlc3QobWMpKSB7CiAgICAgIHZhciBnID0gd2FsbGV0R2l2ZW4obWVzc2FnZS53bEdpdmVuSWQpLCBncyA9IGcgPyBnLnN0YXR1cyA6ICdnb25lJzsKICAgICAgaWYgKGdzID09PSAncGVuZGluZycgJiYgb2xkKSBncyA9ICdleHBpcmVkJzsKICAgICAgdCA9ICfpgIHlh7rkuIDlvKDkurLlsZ7ljaEnOwogICAgICBzID0gZ3MgPT09ICdwZW5kaW5nJyA/ICfnrYnlvoXlr7nmlrnpooblj5YnIDogZ3MgPT09ICdhY3RpdmUnID8gJ+WvueaWueW3sumihuWPlicgOiBncyA9PT0gJ2RlY2xpbmVkJyA/ICflr7nmlrnlt7LpgIDlm54nIDogZ3MgPT09ICdleHBpcmVkJyA/ICfov4fmnJ/lt7LpgIDov5gnIDogJ+W3suaSpOWbnic7CiAgICAgIHN0YXRlID0gZ3MgPT09ICdleHBpcmVkJyA/ICdleHBpcmVkJyA6IGdzICE9PSAncGVuZGluZycgPyAnZG9uZScgOiAnJzsKICAgIH0gZWxzZSB7CiAgICAgIHMgPSBzIHx8IGZvb3Q7IGxhYmVsID0gZm9vdCA/ICgn5Lqy5bGe5Y2hIMK3ICcgKyBmb290KSA6ICfkurLlsZ7ljaEnOyBzdGF0ZSA9ICdkb25lJzsKICAgIH0KICAgIGYuZGF0YXNldC5wY2YgPSAnMSc7CiAgICBmLmNsYXNzTGlzdC5hZGQoJ3BjLWZhbScpOwogICAgaWYgKHN0YXRlKSBmLmNsYXNzTGlzdC5hZGQoJ3BjLWZhbS0nICsgc3RhdGUpOwogICAgZi5pbm5lckhUTUwgPSAnPGRpdiBjbGFzcz0icGMtZmFtLXQiPicgKyBlc2ModCkgKyAnPC9kaXY+PGRpdiBjbGFzcz0icGMtZmFtLXMiPicgKyBlc2MocykgKyAnPC9kaXY+PGRpdiBjbGFzcz0icGMtZmFtLWxibCI+JyArIGVzYyhsYWJlbCkgKyAnPC9kaXY+JzsKICB9CgogIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0g5riy5p+T5oyC5o6lCiAgdmFyIG1pbmUgPSB7fTsKICAvLyDmiorlh73mlbDljIXkuIDlsYLvvJvlhbblroPmqKHlnZfvvIjpkrHljIXnrYnvvInkuYvlkI7lho3ljIXmiJHml7bvvIzmiJHkvJrph43mlrDljIXliLDmnIDlpJblsYLvvIzkv53or4HmiJHmnIDlkI7lpITnkIYgRE9NCiAgZnVuY3Rpb24gaW5zdGFsbChuYW1lLCBidWlsZCkgewogICAgdmFyIGN1ciA9IHdpbmRvd1tuYW1lXTsKICAgIGlmICh0eXBlb2YgY3VyICE9PSAnZnVuY3Rpb24nKSByZXR1cm4gZmFsc2U7CiAgICBpZiAoY3VyID09PSBtaW5lW25hbWVdKSByZXR1cm4gdHJ1ZTsKICAgIHZhciB3ID0gYnVpbGQoY3VyKTsKICAgIHRyeSB7IE9iamVjdC5rZXlzKGN1cikuZm9yRWFjaChmdW5jdGlvbiAoaykgeyB3W2tdID0gY3VyW2tdOyB9KTsgfSBjYXRjaCAoZSkgeyB9CiAgICB3Ll9fcGMgPSB0cnVlOyBtaW5lW25hbWVdID0gdzsgd2luZG93W25hbWVdID0gdzsKICAgIHJldHVybiB0cnVlOwogIH0KICBmdW5jdGlvbiBob29rUmVuZGVyKCkgewogICAgcmV0dXJuIGluc3RhbGwoJ2NyZWF0ZU1lc3NhZ2VCdWJibGVFbGVtZW50JywgZnVuY3Rpb24gKGYpIHsKICAgICAgcmV0dXJuIGZ1bmN0aW9uIChtZXNzYWdlKSB7CiAgICAgICAgdmFyIG0gPSBtZXNzYWdlLCByZWNlaXB0ID0gZmFsc2U7CiAgICAgICAgdHJ5IHsgdmFyIGZrID0gcmVjZWlwdEZha2UobWVzc2FnZSk7IGlmIChmaykgeyBtID0gZms7IHJlY2VpcHQgPSB0cnVlOyB9IH0gY2F0Y2ggKGUpIHsgfQogICAgICAgIHZhciBhcmdzID0gQXJyYXkucHJvdG90eXBlLnNsaWNlLmNhbGwoYXJndW1lbnRzKTsgYXJnc1swXSA9IG07CiAgICAgICAgdmFyIGVsID0gZi5hcHBseSh0aGlzLCBhcmdzKTsKICAgICAgICB0cnkgewogICAgICAgICAgaWYgKGVsICYmIG0pIHsKICAgICAgICAgICAgaWYgKGVsLnF1ZXJ5U2VsZWN0b3IgJiYgZWwucXVlcnlTZWxlY3RvcignLnRyYW5zZmVyLWNhcmQnKSkgcmVzdHlsZVRyYW5zZmVyKGVsLCBtKTsKICAgICAgICAgICAgaWYgKGVsLnF1ZXJ5U2VsZWN0b3IgJiYgZWwucXVlcnlTZWxlY3RvcignLndsLWludml0ZScpKSByZXN0eWxlRmFtKGVsLCBtKTsKICAgICAgICAgICAgaWYgKHR5cGVvZiBtLmlkID09PSAnc3RyaW5nJyAmJiBtLmlkLmluZGV4T2YoJ21zZ19wY18nKSA9PT0gMCkgewogICAgICAgICAgICAgIHZhciBiID0gZWwucXVlcnlTZWxlY3RvcignLnN5c3RlbS1ub3RpZmljYXRpb24tYnViYmxlJyk7CiAgICAgICAgICAgICAgaWYgKGIgJiYgYi5pbm5lckhUTUwuaW5kZXhPZigncGMtbGluaycpIDwgMCkgYi5pbm5lckhUTUwgPSBiLmlubmVySFRNTC5yZXBsYWNlKC8o6L2s6LSmfOS6suWxnuWNoSkvZywgJzxzcGFuIGNsYXNzPSJwYy1saW5rIj4kMTwvc3Bhbj4nKTsKICAgICAgICAgICAgfQogICAgICAgICAgICBpZiAocmVjZWlwdCAmJiBlbC5kYXRhc2V0KSBlbC5kYXRhc2V0LmlkID0gbWVzc2FnZS5pZDsKICAgICAgICAgIH0KICAgICAgICB9IGNhdGNoIChlKSB7IGNvbnNvbGUud2FybignW3BheV9jYXJkc10nLCBlKTsgfQogICAgICAgIHJldHVybiBlbDsKICAgICAgfTsKICAgIH0pOwogIH0KCiAgZnVuY3Rpb24gYXJlYUVsKCkgeyByZXR1cm4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21lc3NhZ2UtYXJlYScpOyB9CiAgZnVuY3Rpb24gcmVmcmVzaENhcmQoaWQpIHsKICAgIHRyeSB7CiAgICAgIHZhciBjaCA9IG15Q2hhdCgpOyBpZiAoIWNoKSByZXR1cm47CiAgICAgIHZhciBtc2cgPSBjaC5oaXN0b3J5LmZpbmQoZnVuY3Rpb24gKG0pIHsgcmV0dXJuIG0uaWQgPT09IGlkOyB9KTsKICAgICAgdmFyIG9sZCA9IGFyZWFFbCgpICYmIGFyZWFFbCgpLnF1ZXJ5U2VsZWN0b3IoJy5tZXNzYWdlLXdyYXBwZXJbZGF0YS1pZD0iJyArIGlkICsgJyJdJyk7CiAgICAgIGlmICghbXNnIHx8ICFvbGQpIHJldHVybjsKICAgICAgdmFyIG53ID0gd2luZG93LmNyZWF0ZU1lc3NhZ2VCdWJibGVFbGVtZW50KG1zZyk7CiAgICAgIGlmIChudykgb2xkLnJlcGxhY2VXaXRoKG53KTsKICAgIH0gY2F0Y2ggKGUpIHsgfQogIH0KICBmdW5jdGlvbiBhcHBlbmRSZWNlaXB0KG1zZykgewogICAgdHJ5IHsKICAgICAgdmFyIGEgPSBhcmVhRWwoKTsgaWYgKCFhKSByZXR1cm47CiAgICAgIGlmIChhLnF1ZXJ5U2VsZWN0b3IoJy5tZXNzYWdlLXdyYXBwZXJbZGF0YS1pZD0iJyArIG1zZy5pZCArICciXScpKSByZXR1cm47CiAgICAgIHZhciBlbCA9IHdpbmRvdy5jcmVhdGVNZXNzYWdlQnViYmxlRWxlbWVudChtc2cpOwogICAgICBpZiAoZWwpIHsgYS5hcHBlbmRDaGlsZChlbCk7IGEuc2Nyb2xsVG9wID0gYS5zY3JvbGxIZWlnaHQ7IH0KICAgIH0gY2F0Y2ggKGUpIHsgfQogIH0KICBmdW5jdGlvbiBob29rQWN0aW9ucygpIHsKICAgIHZhciByMSA9IGluc3RhbGwoJ3Jlc3BvbmRUb1RyYW5zZmVyJywgZnVuY3Rpb24gKHIpIHsKICAgICAgcmV0dXJuIGFzeW5jIGZ1bmN0aW9uICgpIHsKICAgICAgICB2YXIgdGlkID0gbnVsbDsgdHJ5IHsgdGlkID0gY3VycmVudFRyYW5zZmVyTWVzc2FnZUlkOyB9IGNhdGNoIChlKSB7IH0KICAgICAgICB2YXIgcmV0ID0gYXdhaXQgci5hcHBseSh0aGlzLCBhcmd1bWVudHMpOwogICAgICAgIHRyeSB7CiAgICAgICAgICB2YXIgY2ggPSBteUNoYXQoKTsKICAgICAgICAgIGlmIChjaCAmJiB0aWQpIHsKICAgICAgICAgICAgcmVmcmVzaENhcmQodGlkKTsKICAgICAgICAgICAgdmFyIGxhc3QgPSBjaC5oaXN0b3J5W2NoLmhpc3RvcnkubGVuZ3RoIC0gMV07CiAgICAgICAgICAgIGlmIChsYXN0ICYmIGxhc3Qucm9sZSA9PT0gJ3VzZXInICYmIFJFU1BfUkUudGVzdChTdHJpbmcobGFzdC5jb250ZW50IHx8ICcnKS50cmltKCkpKSB7IGxhc3QucGF5UmVmID0gdGlkOyBwZXJzaXN0KCk7IGFwcGVuZFJlY2VpcHQobGFzdCk7IH0KICAgICAgICAgIH0KICAgICAgICB9IGNhdGNoIChlKSB7IH0KICAgICAgICByZXR1cm4gcmV0OwogICAgICB9OwogICAgfSk7CiAgICB2YXIgcjIgPSBpbnN0YWxsKCdhZGRNZXNzYWdlQnViYmxlJywgZnVuY3Rpb24gKGEpIHsKICAgICAgcmV0dXJuIGZ1bmN0aW9uIChtZXNzYWdlLCBjaWQsIGN0eXBlKSB7CiAgICAgICAgdmFyIGlzUmVzcCA9IGZhbHNlLCBwZW5kSWQgPSBudWxsLCBhbGxQZW5kID0gW107CiAgICAgICAgdHJ5IHsKICAgICAgICAgIGlmIChtZXNzYWdlICYmIG1lc3NhZ2Uucm9sZSA9PT0gJ2Fzc2lzdGFudCcgJiYgY3R5cGUgPT09ICdwcml2YXRlJyAmJiBjaWQgPT09IGN1cnJlbnRDaGF0SWQgJiYgdHlwZW9mIG1lc3NhZ2UuY29udGVudCA9PT0gJ3N0cmluZycgJiYgUkVTUF9SRS50ZXN0KG1lc3NhZ2UuY29udGVudC50cmltKCkpKSB7CiAgICAgICAgICAgIGlzUmVzcCA9IHRydWU7CiAgICAgICAgICAgIHZhciBjaDAgPSBteUNoYXQoKTsKICAgICAgICAgICAgaWYgKGNoMCAmJiAhbWVzc2FnZS5wYXlSZWYpIHsKICAgICAgICAgICAgICAvLyDlkozljp/pgLvovpHkuIDoh7TvvJrooqvlm57lupTnmoTmmK/mnIDlkI7kuIDnrJTlvoXlpITnkIbnmoTmiJHlj5Hlh7rnmoTovazotKYKICAgICAgICAgICAgICBmb3IgKHZhciBpID0gY2gwLmhpc3RvcnkubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHsKICAgICAgICAgICAgICAgIHZhciB4ID0gY2gwLmhpc3RvcnlbaV07CiAgICAgICAgICAgICAgICBpZiAoeCAmJiB4LnJvbGUgPT09ICd1c2VyJyAmJiAv57uZ5L2g6L2s6LSmW++8mjpdLy50ZXN0KHguY29udGVudCB8fCAnJykgJiYgeC50cmFuc2ZlclN0YXR1cyA9PT0gJ3BlbmRpbmcnKSB7IGlmICghcGVuZElkKSBwZW5kSWQgPSB4LmlkOyBhbGxQZW5kLnB1c2goeC5pZCk7IH0KICAgICAgICAgICAgICB9CiAgICAgICAgICAgIH0KICAgICAgICAgIH0KICAgICAgICB9IGNhdGNoIChlKSB7IH0KICAgICAgICB2YXIgcmV0ID0gYS5hcHBseSh0aGlzLCBhcmd1bWVudHMpOwogICAgICAgIHRyeSB7CiAgICAgICAgICBpZiAoaXNSZXNwKSB7CiAgICAgICAgICAgIGlmIChwZW5kSWQgJiYgIW1lc3NhZ2UucGF5UmVmKSB7IG1lc3NhZ2UucGF5UmVmID0gcGVuZElkOyBwZXJzaXN0KCk7IH0KICAgICAgICAgICAgYWxsUGVuZC5mb3JFYWNoKGZ1bmN0aW9uIChpZCkgeyBpZiAoaWQgIT09IHBlbmRJZCkgeyB0cnkgeyByZWZyZXNoQ2FyZChpZCk7IH0gY2F0Y2ggKGUpIHsgfSB9IH0pOwogICAgICAgICAgICB2YXIgc2NyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NoYXQtcm9vbS1zY3JlZW4nKTsKICAgICAgICAgICAgaWYgKHNjciAmJiBzY3IuY2xhc3NMaXN0LmNvbnRhaW5zKCdhY3RpdmUnKSkgewogICAgICAgICAgICAgIHZhciBjaCA9IG15Q2hhdCgpLCBmID0gY2ggJiYgZmluZFRyYW5zZmVyRm9yKGNoLCBtZXNzYWdlKTsKICAgICAgICAgICAgICBpZiAoZikgeyByZWZyZXNoQ2FyZChmLm1zZy5pZCk7IGFwcGVuZFJlY2VpcHQobWVzc2FnZSk7IH0KICAgICAgICAgICAgfQogICAgICAgICAgfQogICAgICAgIH0gY2F0Y2ggKGUpIHsgfQogICAgICAgIHJldHVybiByZXQ7CiAgICAgIH07CiAgICB9KTsKICAgIHJldHVybiByMSAmJiByMjsKICB9CgogIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0gMjQg5bCP5pe26L+H5pyfICsg5o+Q5YmNIDIg5bCP5pe25o+Q6YaSCiAgZnVuY3Rpb24gcmlkKCkgeyByZXR1cm4gTWF0aC5yYW5kb20oKS50b1N0cmluZygzNikuc2xpY2UoMiwgNyk7IH0KICBmdW5jdGlvbiBhZGROb3RpY2UoY2gsIHRleHQsIGN0eCwgaGlkZURpc3BsYXkpIHsKICAgIHZhciBub3cgPSBEYXRlLm5vdygpOwogICAgaWYgKCFoaWRlRGlzcGxheSkgY2guaGlzdG9yeS5wdXNoKHsgaWQ6ICdtc2dfcGNfJyArIG5vdyArICdfJyArIHJpZCgpLCByb2xlOiAnc3lzdGVtJywgY29udGVudDogJ1tzeXN0ZW0tZGlzcGxheTonICsgdGV4dCArICddJywgcGFydHM6IFtdLCB0aW1lc3RhbXA6IG5vdywgaXNDb250ZXh0RGlzYWJsZWQ6IHRydWUgfSk7CiAgICBpZiAoY3R4KSB7CiAgICAgIHZhciBjID0gJ1tzeXN0ZW06ICcgKyBjdHggKyAnXSc7CiAgICAgIGNoLmhpc3RvcnkucHVzaCh7IGlkOiAnbXNnX3BjX2N0eF8nICsgbm93ICsgJ18nICsgcmlkKCksIHJvbGU6ICd1c2VyJywgY29udGVudDogYywgcGFydHM6IFt7IHR5cGU6ICd0ZXh0JywgdGV4dDogYyB9XSwgdGltZXN0YW1wOiBub3cgfSk7CiAgICB9CiAgfQogIGZ1bmN0aW9uIHN3ZWVwKCkgewogICAgdHJ5IHsKICAgICAgaWYgKHR5cGVvZiBkYiA9PT0gJ3VuZGVmaW5lZCcgfHwgIWRiIHx8ICFBcnJheS5pc0FycmF5KGRiLmNoYXJhY3RlcnMpKSByZXR1cm47CiAgICAgIHZhciBub3cgPSBEYXRlLm5vdygpLCBjaGFuZ2VkID0gZmFsc2UsIHZpc2libGVDaGFuZ2VkID0gZmFsc2U7CiAgICAgIGRiLmNoYXJhY3RlcnMuZm9yRWFjaChmdW5jdGlvbiAoY2gpIHsKICAgICAgICBpZiAoIWNoIHx8ICFBcnJheS5pc0FycmF5KGNoLmhpc3RvcnkpKSByZXR1cm47CiAgICAgICAgdmFyIG1lID0gY2gubXlOYW1lIHx8ICfmiJEnLCBubSA9IGNoYXJOYW1lKGNoKTsKICAgICAgICBjaC5oaXN0b3J5LnNsaWNlKCkuZm9yRWFjaChmdW5jdGlvbiAobSkgewogICAgICAgICAgaWYgKCFtIHx8IHR5cGVvZiBtLmNvbnRlbnQgIT09ICdzdHJpbmcnIHx8ICFtLnRpbWVzdGFtcCkgcmV0dXJuOwogICAgICAgICAgdmFyIGFnZSA9IG5vdyAtIG0udGltZXN0YW1wOwogICAgICAgICAgdmFyIGMgPSBtLmNvbnRlbnQudHJpbSgpOwogICAgICAgICAgdmFyIGtpbmQgPSBudWxsLCBtaW5lID0gZmFsc2U7CiAgICAgICAgICBpZiAobS50cmFuc2ZlclN0YXR1cyA9PT0gJ3BlbmRpbmcnICYmIG0ucm9sZSA9PT0gJ3VzZXInICYmIC/nu5nkvaDovazotKZb77yaOl0vLnRlc3QoYykpIHsga2luZCA9ICd0cmFuc2Zlcic7IG1pbmUgPSB0cnVlOyB9CiAgICAgICAgICBlbHNlIGlmIChtLnRyYW5zZmVyU3RhdHVzID09PSAncGVuZGluZycgJiYgbS5yb2xlID09PSAnYXNzaXN0YW50JyAmJiAv55qE6L2s6LSmW++8mjpdW1xkLixdK+WFgy8udGVzdChjKSkgeyBraW5kID0gJ3RyYW5zZmVyJzsgfQogICAgICAgICAgZWxzZSBpZiAobS5yb2xlID09PSAnYXNzaXN0YW50JyAmJiAvXlxb5Lqy5bGe5Y2h6YKA6K+3W++8mjpdLy50ZXN0KGMpICYmICFtLndsSW52aXRlU3RhdHVzKSB7IGtpbmQgPSAnZmFtaWx5JzsgfQogICAgICAgICAgZWxzZSBpZiAobS5yb2xlID09PSAndXNlcicgJiYgbS53bEdpdmVuSWQgIT09IHVuZGVmaW5lZCAmJiAv57uZ5L2g5byA6YCa5Lqy5bGe5Y2hLy50ZXN0KGMpKSB7CiAgICAgICAgICAgIHZhciBnID0gd2FsbGV0R2l2ZW4obS53bEdpdmVuSWQpOwogICAgICAgICAgICBpZiAoZyAmJiBnLnN0YXR1cyA9PT0gJ3BlbmRpbmcnKSB7IGtpbmQgPSAnZmFtaWx5JzsgbWluZSA9IHRydWU7IH0KICAgICAgICAgIH0KICAgICAgICAgIGlmICgha2luZCkgcmV0dXJuOwogICAgICAgICAgaWYgKGFnZSA+PSBEQVkpIHsKICAgICAgICAgICAgdmFyIGFtdCA9IGFtdE9mKGMpOwogICAgICAgICAgICBpZiAoa2luZCA9PT0gJ3RyYW5zZmVyJykgewogICAgICAgICAgICAgIG0udHJhbnNmZXJTdGF0dXMgPSAnZXhwaXJlZCc7CiAgICAgICAgICAgICAgaWYgKG1pbmUpIGFkZE5vdGljZShjaCwgJ+aUtuasvuaWuTI05bCP5pe25YaF5pyq5o6l5pS25L2g55qE6L2s6LSm77yM5bey6L+H5pyfJywgJ+S9oOayoeacieWcqDI05bCP5pe25YaF5o6l5pS2JyArIG1lICsgJ+eahOi9rOi0pu+8iCcgKyBmbXQoYW10KSArICfvvInvvIzovazotKblt7Lov4fmnJ/lubbpgIDlm57nu5knICsgbWUgKyAn44CC6K+35oyJ5L2g55qE5Lq66K6+6Ieq54S25Zyw5Zue5bqU77yM5LiN6KaB5YaN5Y675o6l5pS25a6D44CCJyk7CiAgICAgICAgICAgICAgZWxzZSBhZGROb3RpY2UoY2gsICfkvaDmnInkuIDnrJTovazotKYyNOWwj+aXtuWGheacquaOpeaUtu+8jOW3sui/h+acnycsIG1lICsgJ+ayoeacieWcqDI05bCP5pe25YaF5o6l5pS25L2g5Y+R55qE6L2s6LSm77yIJyArIGZtdChhbXQpICsgJ++8ie+8jOi9rOi0puW3sui/h+acn+W5tumAgOWbnue7meS9oOOAguivt+aMieS9oOeahOS6uuiuvuiHqueEtuWcsOWbnuW6lOOAgicpOwogICAgICAgICAgICB9IGVsc2UgewogICAgICAgICAgICAgIGlmIChtaW5lKSB7IHZhciBnZyA9IHdhbGxldEdpdmVuKG0ud2xHaXZlbklkKTsgaWYgKGdnKSBnZy5zdGF0dXMgPSAnZXhwaXJlZCc7IGFkZE5vdGljZShjaCwgJ+aUtuasvuaWuTI05bCP5pe25YaF5pyq6aKG5Y+W5L2g55qE5Lqy5bGe5Y2h77yM5bey6L+H5pyfJywgJ+S9oOayoeacieWcqDI05bCP5pe25YaF6aKG5Y+WJyArIG1lICsgJ+mAgeS9oOeahOS6suWxnuWNoe+8jOW3sui/h+acn+OAguivt+aMieS9oOeahOS6uuiuvuiHqueEtuWcsOWbnuW6lO+8jOS4jeimgeWGjeWOu+mihuWPluOAgicpOyB9CiAgICAgICAgICAgICAgZWxzZSB7IG0ud2xJbnZpdGVTdGF0dXMgPSAnZXhwaXJlZCc7IGFkZE5vdGljZShjaCwgJ+S9oOacieS4gOW8oOS6suWxnuWNoTI05bCP5pe25YaF5pyq6aKG5Y+W77yM5bey6L+H5pyfJywgbWUgKyAn5rKh5pyJ5ZyoMjTlsI/ml7blhoXpooblj5bkvaDpgIHnmoTkurLlsZ7ljaHvvIzlt7Lov4fmnJ/jgILor7fmjInkvaDnmoTkurrorr7oh6rnhLblnLDlm57lupTjgIInKTsgfQogICAgICAgICAgICB9CiAgICAgICAgICAgIGNoYW5nZWQgPSB0cnVlOwogICAgICAgICAgICBpZiAodHlwZW9mIGN1cnJlbnRDaGF0SWQgIT09ICd1bmRlZmluZWQnICYmIGN1cnJlbnRDaGF0SWQgPT09IGNoLmlkKSB2aXNpYmxlQ2hhbmdlZCA9IHRydWU7CiAgICAgICAgICB9IGVsc2UgaWYgKCFtaW5lICYmIGFnZSA+PSBSRU1JTkRfQVQgJiYgIW0ucGF5UmVtaW5kKSB7CiAgICAgICAgICAgIG0ucGF5UmVtaW5kID0gdHJ1ZTsKICAgICAgICAgICAgYWRkTm90aWNlKGNoLAogICAgICAgICAgICAgIGtpbmQgPT09ICd0cmFuc2ZlcicgPyAn5L2g5pyJ5LiA56yU5b6F5o6l5pS255qE6L2s6LSm77yM5bCG5LqOMuWwj+aXtuWQjui/h+acnycgOiAn5L2g5pyJ5LiA5byg5b6F6aKG5Y+W55qE5Lqy5bGe5Y2h77yM5bCG5LqOMuWwj+aXtuWQjui/h+acnycsCiAgICAgICAgICAgICAga2luZCA9PT0gJ3RyYW5zZmVyJwogICAgICAgICAgICAgICAgPyAoJ+S9oOWPkee7mScgKyBtZSArICfnmoTovazotKbvvIgnICsgZm10KGFtdE9mKGMpKSArICfvvIknICsgbWUgKyAn6L+Y5rKh5pyJ5o6l5pS277yM5LuN5piv5b6F5o6l5pS254q25oCB77yM5bCG5LqOMuWwj+aXtuWQjui/h+acn+OAgicpCiAgICAgICAgICAgICAgICA6ICgn5L2g6YCB57uZJyArIG1lICsgJ+eahOS6suWxnuWNoScgKyBtZSArICfov5jmsqHmnInpooblj5bvvIzku43mmK/lvoXpooblj5bnirbmgIHvvIzlsIbkuo4y5bCP5pe25ZCO6L+H5pyf44CCJykpOwogICAgICAgICAgICBjaGFuZ2VkID0gdHJ1ZTsKICAgICAgICAgICAgaWYgKHR5cGVvZiBjdXJyZW50Q2hhdElkICE9PSAndW5kZWZpbmVkJyAmJiBjdXJyZW50Q2hhdElkID09PSBjaC5pZCkgdmlzaWJsZUNoYW5nZWQgPSB0cnVlOwogICAgICAgICAgfQogICAgICAgIH0pOwogICAgICB9KTsKICAgICAgaWYgKGNoYW5nZWQpIHsKICAgICAgICB0cnkgeyBpZiAod2luZG93LlVtdVdhbGxldCAmJiB0eXBlb2Ygd2luZG93LlVtdVdhbGxldC5yZWNvbmNpbGUgPT09ICdmdW5jdGlvbicpIHdpbmRvdy5VbXVXYWxsZXQucmVjb25jaWxlKCk7IH0gY2F0Y2ggKGUpIHsgfQogICAgICAgIHBlcnNpc3QoKTsKICAgICAgICB0cnkgewogICAgICAgICAgdmFyIHNjciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGF0LXJvb20tc2NyZWVuJyk7CiAgICAgICAgICBpZiAodmlzaWJsZUNoYW5nZWQgJiYgc2NyICYmIHNjci5jbGFzc0xpc3QuY29udGFpbnMoJ2FjdGl2ZScpKSB7CiAgICAgICAgICAgIGlmICh0eXBlb2Ygd2luZG93Ll9fcmVyZW5kZXJLZWVwUG9zaXRpb24gPT09ICdmdW5jdGlvbicpIHdpbmRvdy5fX3JlcmVuZGVyS2VlcFBvc2l0aW9uKCk7CiAgICAgICAgICAgIGVsc2UgaWYgKHR5cGVvZiByZW5kZXJNZXNzYWdlcyA9PT0gJ2Z1bmN0aW9uJykgcmVuZGVyTWVzc2FnZXMoZmFsc2UsIGZhbHNlKTsKICAgICAgICAgIH0KICAgICAgICAgIGlmICh0eXBlb2YgcmVuZGVyQ2hhdExpc3QgPT09ICdmdW5jdGlvbicpIHJlbmRlckNoYXRMaXN0KCk7CiAgICAgICAgfSBjYXRjaCAoZSkgeyB9CiAgICAgIH0KICAgIH0gY2F0Y2ggKGUpIHsgY29uc29sZS53YXJuKCdbcGF5X2NhcmRzXSBzd2VlcCcsIGUpOyB9CiAgfQoKICBzZXRJbnRlcnZhbChmdW5jdGlvbiAoKSB7IGhvb2tSZW5kZXIoKTsgaG9va0FjdGlvbnMoKTsgfSwgMjAwMCk7CiAgaG9va1JlbmRlcigpOyBob29rQWN0aW9ucygpOwogIHdpbmRvdy5fX3BheUNhcmRzU3dlZXAgPSBzd2VlcDsKICBzZXRUaW1lb3V0KHN3ZWVwLCA0MDAwKTsKICBzZXRJbnRlcnZhbChzd2VlcCwgNjAwMDApOwogIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3Zpc2liaWxpdHljaGFuZ2UnLCBmdW5jdGlvbiAoKSB7IGlmICghZG9jdW1lbnQuaGlkZGVuKSBzZXRUaW1lb3V0KHN3ZWVwLCA1MDApOyB9KTsKfSkoKTsK', 'base64').toString('utf8'));
edit('www/index.html', /<script src="ext\/wallet\.js"><\/script>/, function (m) { return m + '\n<script src="ext/pay_cards.js"></script>'; });
// 钱包：转账过期也要把钱退回给我；亲属卡过期的提示
edit('www/ext/wallet.js', /if \(m\.transferStatus === 'returned'\) \{/, function () { return "if (m.transferStatus === 'returned' || m.transferStatus === 'expired') {"; });
edit('www/ext/wallet.js', /title: `\$\{cname\(ch\)\}退回了转账`/, function () { return "title: (m.transferStatus === 'expired' ? '转账24小时未被接收，已退回' : `${cname(ch)}退回了转账`)"; });
edit('www/ext/wallet.js', /'已婉拒过这张亲属卡'\);/, function () { return "(msg.wlInviteStatus === 'expired' ? '这张亲属卡已过期' : '已婉拒过这张亲属卡'));"; });

// 自定义小组件 CSS 原来在 DOMContentLoaded 后 500ms 才注入，会晚于开屏显示；改成可提前调用
edit('www/js/modules/widget_market.js',
  /setTimeout\(\(\) => \{(\s*if \(db\.widgetTemplates\) \{\s*db\.widgetTemplates\.forEach\(template => \{\s*const styleId)/,
  function (m, rest) { return "window.__uwuInjectWidgetCss = () => {" + rest; });
edit('www/js/modules/widget_market.js',
  /\}, 500\); \/\/ 延迟等待 db 加载/,
  function () { return "};\n    setTimeout(window.__uwuInjectWidgetCss, 500);"; });

// ===== 撤回：无论 user 还是 AI，只能撤回 3 分钟内的消息 =====
edit('www/js/modules/chat_ops.js', /now - messageTime > 2 \* 60 \* 1000\) \{\s*showToast\('超过2分钟的消息无法撤回'\);/, () => "now - messageTime > 3 * 60 * 1000) {\n        showToast('超过3分钟的消息无法撤回');");
edit('www/js/modules/chat_ai.js', /if \(old\) \{(\s*)old\.isWithdrawn = true;/, (m, sp) => "if (old) {" + sp + "if (Date.now() - (old.timestamp || 0) > 3 * 60 * 1000) { continue; }" + sp + "old.isWithdrawn = true;");

// ===== 外卖代付：AI 发来的代付请求只能同意（点开详情页的「帮朋友代付」）或等过期，不再有拒绝按钮 =====
edit('www/js/modules/chat_render.js', /if \(!isSent && !message\.payStatus\) \{\s*actionButtonsHtml = `[\s\S]*?`;\s*\}/, () => "/* 代付请求不再提供卡片上的支付/拒绝按钮 */");

// ===== 表情包：AI 只能用聊天设置里「可用表情包分组」勾选了的分组里的表情包，没勾选的一律不发 =====
edit('www/js/modules/chat_ai.js', /const targetSticker = findStickerByName\(stickerName, groups\);/, () =>
  "const __okGroups = groups.filter(g => g !== '未分类');\n                const __found = __okGroups.length ? findStickerByName(stickerName, __okGroups) : null;\n                const targetSticker = (__found && __okGroups.includes(__found.group)) ? __found : null;");

// ===== 状态栏：查看面板里加「删除这条」「清空」，删不掉的坏状态可以直接删 =====
edit('www/js/chat.js', /statusContent\.appendChild\(indicator\);/, () => `statusContent.appendChild(indicator);
            (function () {
                const bar = document.createElement('div');
                bar.style.cssText = 'display:flex;justify-content:center;gap:12px;position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:6;';
                const mk = (txt) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.style.cssText = 'border:none;border-radius:16px;padding:7px 18px;font-size:14px;background:rgba(255,255,255,.92);color:#e5484d;'; return b; };
                const delOne = mk('删除这条');
                const delAll = mk('清空全部');
                const purge = (list, keepOpen) => {
                    const h = char.statusPanel.history || [];
                    const raws = list.map(x => x.raw).filter(Boolean);
                    const stamps = list.map(x => x.timestamp);
                    char.statusPanel.history = h.filter(x => stamps.indexOf(x.timestamp) < 0);
                    const last = char.statusPanel.history[0];
                    char.statusPanel.currentStatusRaw = last ? last.raw : '';
                    char.statusPanel.currentStatusHtml = last ? last.html : '';
                    if (Array.isArray(char.history) && raws.length) {
                        char.history = char.history.filter(m => !(m && m.isStatusUpdate && typeof m.content === 'string' && raws.some(r => m.content.indexOf(r) >= 0)));
                    }
                    saveData();
                    if (currentChatId === char.id && typeof renderMessages === 'function') { try { renderMessages(false, false); } catch (e) {} }
                    if (!keepOpen) statusOverlay.classList.remove('visible');
                    if (typeof showToast === 'function') showToast('已删除');
                };
                const removeSlide = (idx) => {
                    const slide = swiper.children[idx];
                    if (slide) slide.remove();
                    slidesData.splice(idx, 1);
                    if (!slidesData.length) {
                        statusContent.innerHTML = '<p style="text-align:center; color:#999;">暂无状态信息</p>';
                        return;
                    }
                    const w2 = swiper.offsetWidth || 1;
                    const cur = Math.min(slidesData.length - 1, Math.max(0, Math.round(swiper.scrollLeft / w2)));
                    indicator.textContent = (cur + 1) + ' / ' + slidesData.length;
                    for (let i = cur - 2; i <= cur + 2; i++) loadSlideContent(i);
                };
                delOne.addEventListener('click', () => {
                    const w = swiper.offsetWidth || 1;
                    const idx = Math.min(slidesData.length - 1, Math.max(0, Math.round(swiper.scrollLeft / w)));
                    purge([slidesData[idx]], true);
                    removeSlide(idx);
                });
                delAll.addEventListener('click', () => {
                    if (!confirm('清空这个角色所有状态栏记录？')) return;
                    purge(slidesData.slice(), false);
                    char.statusPanel.currentStatusRaw = ''; char.statusPanel.currentStatusHtml = ''; saveData();
                });
                bar.appendChild(delOne); bar.appendChild(delAll);
                statusContent.appendChild(bar);
            })();`);

// ===== 移植 qqd：聊天设置里的「导出 / 导入聊天记录」（私聊、群聊设置都有）=====
edit('www/index.html',
  /<script src="js\/modules\/chat_ai\.js"><\/script>/,
  function (m) { return m + '\n<script src="js/modules/chat_io.js"></script>'; });

// ===== 朋友圈：发动态稍微频繁一点（大约每隔几轮对话发一条，别每轮都发）=====
edit('www/js/modules/chat_ai_prompt.js', /鼓励进行朋友圈的动态发布与互动/g,
  () => '鼓励进行朋友圈的动态发布与互动。发动态的频率要比平时略高一些：大约每隔 3~5 轮回复就可以顺手发一条（比如刚做完什么、看到什么、心情有变化时），但不要每一轮都发，也不要连续两轮都发');

// ===== 移植新版功能：API 设置里的「线上角色限制」开关（默认开启；关闭后不再写入「B. 纯线上互动」那条规则）=====
edit('www/js/modules/chat_ai_prompt.js', /(prompt|systemPrompt) \+= `B\. 纯线上互动[^`]*`;/, (m, v) => "if (localStorage.getItem('uwu_online_role') !== '0') { " + m + " } else { " + v + " += '\\n'; }");
edit('www/js/modules/chat_ai_call.js', /(prompt|systemPrompt) \+= `B\. 纯线上互动[^`]*`;/, (m, v) => "if (localStorage.getItem('uwu_online_role') !== '0') { " + m + " } else { " + v + " += '\\n'; }");
edit('www/index.html', /(<div class="kkt-item">)((?:(?!<div class="kkt-item">)[\s\S])*?id="time-perception-switch")/, (m, a, b) =>
  '<div class="kkt-item"><div class="kkt-item-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"></path></svg></div><div class="kkt-item-content"><div class="kkt-item-title">线上角色限制</div><div class="kkt-item-subtitle">角色严格保持线上身份，不提及现实见面</div></div><div class="kkt-item-control"><label class="kkt-switch"><input type="checkbox" id="online-role-switch"><span class="kkt-slider"></span></label></div></div>\n                        ' + a + b);
add('www/js/modules/settings_api.js', `(function () {
  function bind() {
    var sw = document.getElementById('online-role-switch');
    if (!sw || sw.dataset.bound) return;
    sw.dataset.bound = '1';
    try { sw.checked = localStorage.getItem('uwu_online_role') !== '0'; } catch (e) { sw.checked = true; }
    sw.addEventListener('change', function () { try { localStorage.setItem('uwu_online_role', sw.checked ? '1' : '0'); } catch (e) {} });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
  setTimeout(bind, 1500);
})();`);

// ===== 转账：角色回一句「接收/退回」，就把你发出的所有待处理转账一起处理（而不是只处理最后一笔）=====
edit('www/js/modules/chat_render.js',
  /const lastPendingTransferIndex = character\.history\.slice\(\)\.reverse\(\)\.findIndex\(m => m\.role === 'user' && \/给你转账\[：:\]\/\.test\(m\.content\) && m\.transferStatus === 'pending'\);/,
  () => `character.history.forEach(function (tm) {
                if (tm && tm.role === 'user' && /给你转账[：:]/.test(tm.content || '') && tm.transferStatus === 'pending') {
                    tm.transferStatus = statusToSet;
                    tm.payRef = tm.payRef;
                    const cardEl = messageArea.querySelector('.message-wrapper[data-id="' + tm.id + '"] .transfer-card');
                    if (cardEl) {
                        cardEl.classList.remove('received', 'returned');
                        cardEl.classList.add(statusToSet);
                        const stEl = cardEl.querySelector('.transfer-status');
                        if (stEl) stEl.textContent = statusToSet === 'received' ? '已收款' : '已退回';
                    }
                }
            });
            const lastPendingTransferIndex = -1;`);

// ===== 美化兼容：通话记录气泡也带上 sent/received 类（自定义气泡 CSS 才能套到它）；引用条文字不再被左侧截断 =====
edit('www/js/modules/chat_render.js', /' call-sent' : ' call-received'\);/, () => "' call-sent sent' : ' call-received received');");



function soft(){try{edit.apply(null,arguments)}catch(e){console.log('SKIP edit: '+String(e.message).slice(0,160))}}
function softAdd(){try{add.apply(null,arguments)}catch(e){console.log('SKIP add: '+String(e.message).slice(0,160))}}
// ===== 发送后引用条不消失：原来要等 await saveData() 存完才清引用，存库慢（或失败）时引用条会一直挂着；改成气泡一上屏就清 =====
soft('www/js/chat.js', /(addMessageBubble\(message, currentChatId, currentChatType\);\s*\n\s*triggerHapticFeedback\('success'\);)/, (m) =>
  m + "\n    if (currentQuoteInfo) { cancelQuoteReply(); }");

// ===== 美化兼容2：通话气泡保持一行；引用预览条随自定义 CSS 放到输入栏内 =====
softAdd('www/css/chat.css', `.message-bubble.call-record-bubble{display:inline-flex !important;flex-direction:row !important;align-items:center !important;justify-content:flex-start !important;gap:10px !important;white-space:nowrap !important}
.message-bubble.call-record-bubble .call-record-text,.message-bubble.call-record-bubble .call-record-icon{display:inline-flex !important;align-items:center !important}`);

// ===== 状态栏：历史条数填 0 时，无论开关/正则如何，状态更新消息和调试用的思考消息都不再发给 AI =====
soft('www/js/utils.js', /(\n\s*)(\/\/ 3\. 状态栏移除逻辑)/, (m, a, b) =>
  a + "if (chat.statusPanel && parseInt(chat.statusPanel.historyLimit, 10) === 0) { var __rp = chat.statusPanel.regexPattern || ''; var __mm = __rp.match(/^\\/(.*?)\\/([a-z]*)$/); var __pt = __mm ? __mm[1] : __rp; var __re = null; try { if (__pt) __re = new RegExp(__pt, 'gs'); } catch (e) {} filteredHistory = filteredHistory.filter(function (m) { if (!m.isStatusUpdate) return true; if (__re && typeof m.content === 'string') { var c2 = m.content.replace(__re, '').trim(); if (c2 && c2 !== m.content) { m.content = c2; if (Array.isArray(m.parts)) m.parts = m.parts.map(function (p) { return (p && typeof p.text === 'string') ? Object.assign({}, p, { text: p.text.replace(__re, '').trim() }) : p; }).filter(function (p) { return !(p && p.type === 'text' && !p.text); }); return true; } } return false; }); }" +
  a + "filteredHistory = filteredHistory.filter(function (m) { return !m.isThinking; });" + a + b);

// ===== 美化兼容3：引用名字被 text-indent 截掉；预览条离输入框太远；状态栏过滤也繁简通吃 =====



soft('www/js/utils.js', /regex = new RegExp\(pattern, flags\);/, () => "regex = (typeof zhTolerantRegex === 'function' ? zhTolerantRegex : function (p, f) { return new RegExp(p, f); })(pattern, flags);");
soft('www/js/utils.js', /const partRegex = new RegExp\(pattern, flags\);/, () => "const partRegex = (typeof zhTolerantRegex === 'function' ? zhTolerantRegex : function (p, f) { return new RegExp(p, f); })(pattern, flags);");


// ===== 第5轮：备注为空显示网名 / 隐藏时间提示 / 长按不弹键盘 =====
soft('www/js/modules/chat_render.js', /quotedSenderName = chat\.remarkName;/g, () => 'quotedSenderName = chat.remarkName || chat.charNickname || chat.realName || chat.name || "";');
soft('www/js/modules/chat_render.js', /senderName = senderChat\.remarkName;/g, () => 'senderName = senderChat.remarkName || senderChat.charNickname || senderChat.realName || senderChat.name;');
soft('www/js/modules/chat_ops.js', /senderName = chat\.remarkName;/g, () => 'senderName = chat.remarkName || chat.charNickname || chat.realName || chat.name || "";');
soft('www/js/chat.js', /chatRoomTitle\.textContent = \(type === 'private'\) \? chat\.remarkName : chat\.name;/, () => "chatRoomTitle.textContent = (type === 'private') ? (chat.remarkName || chat.charNickname || chat.realName || chat.name) : chat.name;");
soft('www/js/settings.js', /chatRoomTitle\.textContent = e\.remarkName;/g, () => 'chatRoomTitle.textContent = e.remarkName || e.charNickname || e.realName || e.name;');
soft('www/js/modules/settings_chat.js', /chatRoomTitle\.textContent = e\.remarkName;/g, () => 'chatRoomTitle.textContent = e.remarkName || e.charNickname || e.realName || e.name;');

// 隐藏时间提示（来自 qqd）：开启后不在聊天里显示，改成 [system: …] 隐藏消息（调试里可见、仍给 AI 看）
soft('www/index.html', /(id="time-perception-switch">\s*<span class="kkt-slider"><\/span>\s*<\/label>\s*<\/div>\s*<\/div>)/, (m) => m + `
                        <div class="kkt-item" id="time-hint-row" style="display:none;">
                            <div class="kkt-item-icon">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                            </div>
                            <div class="kkt-item-content">
                                <div class="kkt-item-title">隐藏时间提示</div>
                                <div class="kkt-item-subtitle">“距离上次聊天…”不在聊天里显示，改为调试里可见、仍会给 AI 看</div>
                            </div>
                            <div class="kkt-item-control">
                                <label class="kkt-switch">
                                    <input type="checkbox" id="time-hint-hidden-switch">
                                    <span class="kkt-slider"></span>
                                </label>
                            </div>
                        </div>`);
for (const f of ['www/js/settings.js', 'www/js/modules/settings_api.js']) {
  soft(f, /timePerceptionEnabled: document\.getElementById\('time-perception-switch'\)\.checked,/g, (m) => m + " timeHintHidden: !!(document.getElementById('time-hint-hidden-switch') || {}).checked,");
  soft(f, /(if \(db\.apiSettings && typeof db\.apiSettings\.timePerceptionEnabled !== 'undefined'\) \{ document\.getElementById\('time-perception-switch'\)\.checked = db\.apiSettings\.timePerceptionEnabled; \})/g, (m) => m + " { var __th = document.getElementById('time-hint-hidden-switch'); if (__th) __th.checked = !!(db.apiSettings && db.apiSettings.timeHintHidden); if (window.syncTimeHintRow) window.syncTimeHintRow(); }");
}
soft('www/js/chat.js', /chat\.history\.push\(visualMessage\);/, () => "if (db.apiSettings && db.apiSettings.timeHintHidden) { var __t = displayContent.replace('[system-display:', '[system: '); visualMessage.id = 'msg_context_timesense_' + Date.now(); visualMessage.role = 'user'; visualMessage.content = __t; visualMessage.parts = [{ type: 'text', text: __t }]; }\n                chat.history.push(visualMessage);");
softAdd('www/js/modules/settings_api.js', `
window.syncTimeHintRow = function () {
  var on = document.getElementById('time-perception-switch'), row = document.getElementById('time-hint-row');
  if (row) row.style.display = (on && on.checked) ? '' : 'none';
};
document.addEventListener('change', function (e) { if (e.target && e.target.id === 'time-perception-switch') window.syncTimeHintRow(); });
setInterval(function () { if (window.syncTimeHintRow) window.syncTimeHintRow(); }, 800);`);

// 长按消息弹菜单时，不要顺带把键盘弹出来；也不要让松手那一下"点中"菜单项（会触发编辑/引用而弹键盘）
softAdd('www/js/chat.js', `
(function () {
  if (typeof handleMessageLongPress !== 'function') return;
  var __orig = handleMessageLongPress;
  window.__lpPending = false; window.__lpBlockUntil = 0; window.__lpKbWasOpen = false;
  handleMessageLongPress = function () {
    // 多选模式下原函数会直接 return、根本不弹菜单；这时不能挂"吞掉松手/点击"，否则这一下点击被吞，要点两遍
    if (typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode) return __orig.apply(this, arguments);
    window.__lpAt = Date.now();
    window.__lpPending = true;
    window.__lpBlockUntil = Date.now() + 600;   // 手指还按着时点击发不出来，不需要长时间拦截；拦太久会把菜单里的第一下点击吞掉
    return __orig.apply(this, arguments);
  };
  document.addEventListener('touchstart', function () {
    // 新的一次触摸开始：上一次长按遗留的"待吞掉松手"状态一律作废（松手事件没送到 document 时它会卡住，下一次点击就被吞）
    window.__lpPending = false;
    if (!window.__lpPending) window.__lpKbWasOpen = !!(document.activeElement && document.activeElement.id === 'message-input');
  }, true);
  function endTouch(e) {
    if (window.__lpPending) {
      window.__lpPending = false;
      window.__lpBlockUntil = Date.now() + 350;
      if (e.cancelable) e.preventDefault();
    }
  }
  document.addEventListener('touchend', endTouch, { capture: true, passive: false });
  document.addEventListener('touchcancel', endTouch, true);
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.context-menu, .wx-menu, .modal-overlay, #ext-cmodal-ov')) return;   // 菜单和弹窗里的点击永远放行
    if (Date.now() < window.__lpBlockUntil && e.isTrusted) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (t && t.id === 'message-input' && (window.__lpPending || Date.now() < window.__lpBlockUntil) && !window.__lpKbWasOpen) { try { t.blur(); } catch (x) {} }
  }, true);
})();`);
soft('www/js/modules/chat_render.js', /(if \(chatType === 'group'\) note\.senderId = 'user_me';\s*chat\.history\.splice\(idx, 0, note\);\s*orig\.call\(window, note, chatId, chatType\);)/, (m) => "if (db.apiSettings && db.apiSettings.timeHintHidden) { var __t = note.content.replace('[system-display:', '[system: '); note.id = 'msg_context_timesense_' + message.timestamp; note.role = 'user'; note.content = __t; note.parts = [{ type: 'text', text: __t }]; }\n            " + m);

// ===== 角色资料页的 Token 估算：和真实发送一致（走状态栏过滤、不重复计 content+parts）=====
edit('www/js/modules/chat_ai_prompt.js', /historySlice = historySlice\.filter\(m => !m\.isContextDisabled\);\s*\n\s*let historyText = '';\s*\n\s*historySlice\.forEach\(msg => \{\s*\n\s*historyText \+= msg\.content;\s*\n\s*if \(msg\.parts\) \{\s*\n\s*msg\.parts\.forEach\(p => \{\s*\n\s*if \(p\.type === 'text'\) historyText \+= p\.text;\s*\n\s*\}\);\s*\n\s*\}\s*\n\s*\}\);/,
  () => `try { if (typeof filterHistoryForAI === 'function') historySlice = filterHistoryForAI(chat, historySlice); } catch (e) {}
    historySlice = historySlice.filter(m => !m.isContextDisabled && !m.isThinking);

    let historyText = '';
    historySlice.forEach(msg => {
        var tparts = Array.isArray(msg.parts) ? msg.parts.filter(p => p && p.type === 'text' && typeof p.text === 'string') : [];
        if (tparts.length) { tparts.forEach(p => { historyText += p.text; }); }
        else if (typeof msg.content === 'string') { historyText += msg.content; }
    });`);

// ===== 关了「消息顶部弹窗」的角色：从源头不弹（原来是弹出来再用脚本藏，所以会闪一下）；不在聊天室时一律记未读 =====
edit('www/js/modules/chat_render.js', /showToast\(\{\s*\n\s*avatar: senderAvatar,\s*\n\s*name: senderName,\s*\n\s*message: previewText\.substring\(0, 30\)\s*\n\s*\}\);/,
  () => `if (!(senderChat && senderChat.msgBannerNotify === false)) showToast({
                avatar: senderAvatar,
                name: senderName,
                message: previewText.substring(0, 30)
            });`);
edit('www/js/modules/chat_render.js', /\|\| \['chat-list-screen', 'contacts-screen', 'more-screen'\]\.some\(id => document\.getElementById\(id\)\?\.classList\.contains\('active'\)\)\) \{/,
  () => "|| !document.getElementById('chat-room-screen')?.classList.contains('active')) {");



// ===== AI 来电：弹窗对准发起通话的那个聊天；响铃满 1 分钟才算未接听；拒绝/未接听/忙线都写一条调试可见的隐藏消息告诉 AI =====
soft('www/js/modules/chat_ai.js', /window\.VideoCallModule\.receiveCall\(type\);/, () => 'window.VideoCallModule.receiveCall(type, targetChatId);');
soft('www/js/modules/video_call.js', /\}, 120000\);\s*\n\s*\n\s*const avatarUrl = chat\.avatar/, (m) => m.replace('120000', '60000'));
soft('www/js/modules/video_call.js', /(chat\.history\.push\(msg\);\s*\n\s*await saveData\(\);)(\s*\n\s*if \(typeof renderMessages === 'function' && typeof currentChatId !== 'undefined' && currentChatId === chat\.id\) \{)/, (m, a, b) =>
  `chat.history.push(msg);
        if (initiator === 'ai') {
            var __why = { rejected: '用户拒绝了你的' + typeLabel + '通话（没有接通）', missed: '你的' + typeLabel + '通话响铃了一分钟，用户一直没有接听，已自动挂断（用户没有在通话）', busy: '用户正在和别人通话，你的' + typeLabel + '通话对方忙线（没有接通）' }[state];
            if (__why) {
                var __t = '[system: ' + __why + '。请不要把用户当作正在通话中。]';
                chat.history.push({ id: 'msg_sys_call_' + Date.now() + '_' + Math.random(), role: 'user', content: __t, parts: [{ type: 'text', text: __t }], timestamp: Date.now() + 1 });
            }
        }
        await saveData();` + b);
soft('www/js/modules/video_call.js', /const name = chat\.remarkName \|\| chat\.name;/g, () => 'const name = chat.remarkName || chat.charNickname || chat.realName || chat.name;');


// ===== 没有备注名时：显示「角色网名」（没有网名再用真名）——列表、顶栏、引用、来电、搜索、联系人等 =====
(function () {
  const files = ['video_call.js', 'chat_list.js', 'chat_ai.js', 'search.js'].map(f => 'www/js/modules/' + f)
    .concat(['www/js/contacts.js', 'www/js/group_chat.js', 'www/js/modules/chat_ai_prompt.js']);
  const re = /(\b[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\.remarkName\b(?!\s*(?:=[^=]|\|\||&&|===|!==|==|!=|\.|\)\s*\|\|))/g;
  files.forEach(f => {
    try {
      const src = fs.readFileSync(f, 'utf8');
      let n = 0;
      const out = src.replace(re, (m, o) => { n++; return `(${o}.remarkName || ${o}.charNickname || ${o}.realName || ${o}.name)`; });
      if (n) fs.writeFileSync(f, out);
      console.log('名字回退', f, n);
    } catch (e) { console.log('SKIP 名字回退 ' + f + ' ' + e.message); }
  });
})();

// ===== 美化兼容：美化 CSS 把引用条写成 absolute（按"在输入栏内部"设计）时，把引用条挪进输入栏；没有美化时保持 UwU 原位 =====
softAdd('www/js/chat.js', `
(function () {
  function sync() {
    try {
      var bar = document.getElementById('reply-preview-bar');
      if (!bar) return;
      var area = document.getElementById('message-input-default');
      var wrap = bar.parentElement;
      if (!area || !wrap) return;
      if (bar.parentElement === area) {
        // 已在输入栏里：美化关了就放回原位
        if (getComputedStyle(bar).position !== 'absolute') {
          area.classList.remove('rb-in-area');
          area.parentElement.insertBefore(bar, area);
        }
      } else if (getComputedStyle(bar).position === 'absolute') {
        area.appendChild(bar);
        area.classList.add('rb-in-area');
      }
    } catch (e) {}
  }
  setInterval(sync, 400);
  document.addEventListener('click', function () { setTimeout(sync, 30); }, true);
  var st = document.createElement('style');
  st.textContent = '.message-input-area.rb-in-area{position:relative}';
  document.head.appendChild(st);
})();
`);

// ===== 撤回：让 AI 真的知道撤回了（parts 优先于 content）；是否「看到」原文由 AI 按上下文/时间自己判断，不设概率 =====
softAdd('www/js/modules/chat_ops.js', `
(function () {
  var _orig = withdrawMessage;
  window.withdrawMessage = withdrawMessage = async function (messageId) {
    var chat = (currentChatType === 'private') ? db.characters.find(function (c) { return c.id === currentChatId; }) : db.groups.find(function (g) { return g.id === currentChatId; });
    var m0 = chat && chat.history && chat.history.find(function (m) { return m.id === messageId; });
    var wasWithdrawn = m0 && m0.isWithdrawn;
    var sentAt = m0 && m0.timestamp;
    await _orig(messageId);
    try {
      var m = chat && chat.history.find(function (x) { return x.id === messageId; });
      if (!m || !m.isWithdrawn || wasWithdrawn) return;
      var secs = Math.max(0, Math.round((Date.now() - sentAt) / 1000));
      var ago = secs < 60 ? secs + '秒' : Math.round(secs / 60) + '分钟';
      var replied = chat.history.some(function (x) { return x.role === 'assistant' && x.timestamp > sentAt && x.id !== messageId; });
      var note = '（该消息发出' + ago + '后被撤回；撤回前你' + (replied ? '已经回复过它之后的内容' : '还没有回复过它') + '）';
      m.content = m.content.replace(/\\]$/, '') + note + ']';
      m.parts = [{ type: 'text', text: m.content }];
      delete m.quote;
      await saveData();
    } catch (e) { console.log('withdraw patch', e); }
  };
})();
`);
soft('www/js/modules/chat_ai_prompt.js',
  /(- \[\$\{character\.myName\} 撤回了一条消息：xxx\]：)/,
  (m) => "- 撤回消息里会带一段括号说明：撤回距发出多久、撤回前你是否已回复。你是否「看到」了被撤回的内容，请你自己根据上下文和时间判断（例如发出几秒内就撤回、你还没回复，多半没来得及看到；已经聊了一阵或你已回复过，就可能已经看到）。看到了就按人设自然反应；没看到就只知道对方撤回了一条消息，不要假装知道内容。\n" + m);

// ===== 撤回/旁白名字 undefined：按 备注名→网名→真名→名字，群聊取发送者 =====
soft('www/js/modules/chat_render.js',
  /`\$\{chat\.remarkName \|\| chat\.name\}撤回了一条消息`/,
  () => "`${(chat.members && senderId) ? (((chat.members.find(m => m.id === senderId) || {}).groupNickname) || ((chat.members.find(m => m.id === senderId) || {}).realName) || '对方') : (chat.remarkName || chat.charNickname || chat.realName || chat.name || '对方')}撤回了一条消息`");

// ===== 状态栏：每轮要按最新剧情更新，别照抄上一轮 =====
soft('www/js/modules/chat_ai_prompt.js',
  /额外输出要求：\$\{character\.statusPanel\.promptSuffix\}\\n/,
  (m) => m.slice(0, -2) + "\\n【状态栏更新规则】每一轮的状态栏都必须根据本轮最新的聊天内容和剧情重新写：时间、地点、正在做的事、心情、数值等要随剧情推进而变化。不要照抄或只微调上一轮的文字，如果这一轮真的没有变化，也请换一种具体的描述方式，写出新的细节。\\n");
soft('www/js/modules/chat_ai_prompt.js',
  /16\. 额外输出要求：\$\{character\.statusPanel\.promptSuffix\}\\n/,
  (m) => m.slice(0, -2) + "\\n【状态栏更新规则】每一轮的状态栏都必须根据本轮最新的聊天内容和剧情重新写：时间、地点、正在做的事、心情、数值等要随剧情推进而变化。不要照抄或只微调上一轮的文字，如果这一轮真的没有变化，也请换一种具体的描述方式，写出新的细节。\\n");

// ===== 动态页：补上 QQD 版「发布动态」全屏页等样式 + 名字显示 + 封面/占位图不再乱换（点一下就闪）=====
softAdd('www/css/chat.css', "\n        /* 朋友圈顶栏的返回 / 相机按钮：不要灰色底圈（和微信一致） */\n        .moments-header .back-btn, .moments-header .action-btn,\n        .moments-header.scrolled .back-btn, .moments-header.scrolled .action-btn { background: transparent !important; }\n        #moments-refresh-btn { width: 44px !important; height: 44px !important; overflow: visible; }\n        #moments-refresh-btn svg { width: 40px !important; height: 40px !important; }\n\n        /* ===== 发布动态：全屏页（仿微信，颜色/字体跟随全局） ===== */\n        #moment-compose-modal.mc-fullscreen { z-index: 300; background: var(--chat-bottom-bar-bg, #fff); align-items: stretch; justify-content: stretch; animation: none; }\n        .mc-page { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; background: var(--chat-bottom-bar-bg, #fff); color: var(--text-color); font-family: var(--font-family); font-size: 14px; }\n        .mc-page button, .mc-page input, .mc-page textarea { font-family: inherit; }\n        .mc-top { display: flex; justify-content: space-between; align-items: center; padding: calc(env(safe-area-inset-top, 0px) + 10px) 14px 8px; flex-shrink: 0; }\n        .mc-cancel { background: none; border: none; font-size: 14px; color: var(--text-color); padding: 6px 4px; cursor: pointer; }\n        .mc-publish { background: #07c160; color: #fff; border: none; border-radius: 6px; font-size: 13px; padding: 6px 14px; cursor: pointer; }\n        .mc-publish:active { opacity: .75; }\n        .mc-scroll { flex: 1; overflow-y: auto; padding: 8px 18px calc(env(safe-area-inset-bottom, 0px) + 32px); }\n        .mc-text { width: 100%; border: none; outline: none; resize: none; background: transparent; font-size: 14px; line-height: 1.6; color: var(--text-color); padding: 4px 0; min-height: 90px; }\n        .mc-text::placeholder { color: rgba(128,128,128,.7); }\n        .mc-imgs { display: flex; gap: 6px; margin: 8px 0 20px; }\n        .mc-thumb, .mc-add { width: calc((100% - 12px) / 3); max-width: 84px; aspect-ratio: 1 / 1; border-radius: 4px; overflow: hidden; position: relative; flex-shrink: 0; }\n        .mc-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; background: rgba(128,128,128,.15); }\n        .mc-thumb span { position: absolute; left: 3px; bottom: 3px; background: rgba(0,0,0,.5); color: #fff; font-size: 10px; padding: 1px 4px; border-radius: 3px; }\n        .mc-add { background: rgba(128,128,128,.12); display: flex; align-items: center; justify-content: center; cursor: pointer; }\n        .mc-add svg { width: 32px; height: 32px; }\n        .mc-add svg path { stroke: rgba(128,128,128,.9); }\n        .mc-rows { border-top: 1px solid rgba(128,128,128,.2); }\n        .mc-row { display: flex; align-items: center; gap: 10px; padding: 12px 0; border-bottom: 1px solid rgba(128,128,128,.2); cursor: pointer; }\n        .mc-ico { width: 20px; height: 20px; flex-shrink: 0; color: var(--text-color); opacity: .55; }\n        .mc-chev { width: 14px; height: 14px; flex-shrink: 0; color: rgba(128,128,128,.7); }\n        .mc-row-main { flex: 1; min-width: 0; }\n        .mc-row-label { font-size: 14px; color: var(--text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n        .mc-row-sub { font-size: 12px; color: rgba(128,128,128,.95); margin-top: 5px; line-height: 1.4; word-break: break-all; }\n        .mc-row.is-set .mc-ico, .mc-row.is-set .mc-row-label { color: #07c160; opacity: 1; }\n        .mc-row-label.is-green, .mc-ico.is-green { color: #07c160; }\n        .mc-row-avatars { display: flex; gap: 4px; }\n        .mc-row-avatars .mc-av { width: 26px; height: 26px; border-radius: 4px; object-fit: cover; color: #fff; font-size: 12px; display: flex; align-items: center; justify-content: center; }\n        .mc-tip { font-size: 11px; color: rgba(128,128,128,.9); margin-top: 12px; line-height: 1.5; }\n        .mc-sheet-mask { position: absolute; inset: 0; background: rgba(0,0,0,.35); display: none; align-items: flex-end; z-index: 10; }\n        .mc-sheet-mask.show { display: flex; }\n        .mc-sheet { width: 100%; max-height: 80%; background: var(--chat-bottom-bar-bg, #fff); color: var(--text-color); border-radius: 14px 14px 0 0; display: flex; flex-direction: column; animation: slideUp .25s ease-out; }\n        .mc-sheet-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-bottom: 1px solid rgba(128,128,128,.2); }\n        .mc-sheet-title { font-size: 14px; color: var(--text-color); }\n        .mc-sheet-cancel, .mc-sheet-ok { background: none; border: none; font-size: 14px; cursor: pointer; padding: 4px 2px; color: var(--text-color); }\n        .mc-sheet-ok { color: #07c160; }\n        .mc-sheet-cancel { opacity: .6; }\n        .mc-sheet-body { overflow-y: auto; padding: 10px 14px calc(env(safe-area-inset-bottom, 0px) + 16px); }\n        .mc-sheet-body input[type=text], .mc-sheet-body textarea { width: 100%; border: 1px solid rgba(128,128,128,.3); border-radius: 8px; padding: 8px 10px; font-size: 13px; background: transparent; color: var(--text-color); outline: none; resize: none; }\n        .mc-sheet-body .mc-field { margin-bottom: 8px; }\n        .mc-sheet-body .mc-hint { font-size: 11px; color: rgba(128,128,128,.95); margin: 2px 0 8px; line-height: 1.5; }\n        .mc-btn-line { display: block; width: 100%; padding: 8px; border-radius: 8px; border: 1px solid #07c160; color: #07c160; background: transparent; font-size: 13px; margin-bottom: 8px; cursor: pointer; }\n        .mc-btn-line.danger { border-color: #e5484d; color: #e5484d; }\n        .mc-preview { width: 100%; max-height: 160px; object-fit: contain; border-radius: 8px; background: rgba(128,128,128,.12); margin-bottom: 8px; display: none; }\n        .mc-opt { display: flex; align-items: center; gap: 10px; padding: 9px 4px; border-bottom: 1px solid rgba(128,128,128,.12); cursor: pointer; }\n        .mc-opt .mc-radio, .mc-opt .mc-check { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid rgba(128,128,128,.5); flex-shrink: 0; display: flex; align-items: center; justify-content: center; }\n        .mc-opt .mc-check { border-radius: 4px; }\n        .mc-opt.on .mc-radio, .mc-opt.on .mc-check { background: #07c160; border-color: #07c160; }\n        .mc-opt.on .mc-radio::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #fff; }\n        .mc-opt.on .mc-check::after { content: ''; width: 4px; height: 8px; border: solid #fff; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg) translate(-1px,-1px); }\n        .mc-opt .mc-av { width: 28px; height: 28px; border-radius: 5px; object-fit: cover; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 12px; flex-shrink: 0; }\n        .mc-opt .mc-name { flex: 1; font-size: 13px; word-break: break-all; }\n        .mc-opt .mc-del { font-size: 16px; line-height: 1; padding: 2px 6px; opacity: .45; }\n        .mc-add-friend { display: flex; gap: 6px; margin-top: 8px; }\n        .mc-add-friend button { flex-shrink: 0; padding: 0 12px; border: none; border-radius: 8px; background: #07c160; color: #fff; font-size: 13px; cursor: pointer; }\n        /* 动态列表里的图片缩小（不影响“点击查看”的文字描述卡片） */\n        .moment-images.single .moment-img { width: auto; height: auto; max-width: min(150px, 100%); max-height: 150px; display: block; object-fit: cover; }\n        .moment-images:not(.single) { grid-template-columns: repeat(auto-fill, minmax(56px, 1fr)); max-width: 66%; gap: 4px; }\n        /* 动态配图（生成的图）+ 长按小菜单 */\n        .moment-gen-wrapper .moment-gen-img { display: block; width: auto; height: auto; max-width: min(150px, 100%); max-height: 200px; border-radius: 4px; object-fit: cover; background: rgba(128,128,128,.12); }\n        .moment-gen-wrapper .moment-image-description-text { display: none; }\n        .moment-gen-wrapper.show-text .moment-image-description-text { display: block; }\n        .moment-gen-wrapper.show-text .moment-gen-img { display: none; }\n        .mm-pop { position: absolute; left: 0; bottom: 100%; margin-bottom: 4px; z-index: 6; display: flex; background: #4c5154; border-radius: 4px; overflow: hidden; white-space: nowrap; }\n        .mm-pop-item { color: #fff; padding: 4px 10px; font-size: 13px; cursor: pointer; }\n        .mm-pop-item + .mm-pop-item { border-left: 1px solid #3a3e40; }\n        .mm-pop-item.off { opacity: .6; cursor: default; }\n        /* 发布页对照原版微调：按钮灰/绿、图片格、选项区位置、图标 */\n        .mc-publish.is-off { background: #f0f0f0; color: #bdbdbd; }\n        .mc-imgs { margin: 10px 0 0; }\n        .mc-thumb, .mc-add { max-width: 96px; border-radius: 3px; }\n        .mc-add { background: #f6f6f6; }\n        .mc-add svg { width: 30px; height: 30px; }\n        .mc-add svg path { stroke: #8a8a8a; stroke-width: 1.6; }\n        .mc-rows { margin-top: 96px; border-top: 1px solid rgba(128,128,128,.18); }\n        .mc-row { gap: 14px; padding: 15px 0; border-bottom: 1px solid rgba(128,128,128,.18); }\n        .mc-ico { width: 22px; height: 22px; opacity: 1; color: var(--text-color); }\n        .mc-row-label { font-size: 15px; }\n        .mc-row-right { font-size: 15px; color: var(--text-color); margin-right: -4px; flex-shrink: 0; }\n        .mc-chev { width: 16px; height: 16px; color: #c2c2c2; }\n        .mc-row.is-set .mc-ico, .mc-row.is-set .mc-row-label { color: #07c160; }\n        /* 发布页微调（按原版截图量过的绝对位置对齐） */\n        .mc-top { padding-top: calc(env(safe-area-inset-top, 0px) + 2px); padding-left: 12px; padding-right: 14px; }\n        .mc-scroll { padding-top: 19px; padding-left: 32px; padding-right: 32px; }\n        .mc-text { height: 60px; min-height: 60px; }\n        .mc-imgs { margin: 8px 0 0 2px; }\n        .mc-thumb, .mc-add { width: 105px; max-width: none; }\n        .mc-rows { margin-top: 130px; border-top-color: rgba(128,128,128,.12); }\n        .mc-row { gap: 16px; border-bottom-color: rgba(128,128,128,.12); }\n        .mc-row-right { margin-right: 0; }\n        .mc-chev { margin-right: -3px; }\n        /* 动态列表小修：去掉互动框小尖角、点赞爱心改空心、“···”改两个大一点的圆点 */\n        .moment-interaction::before { display: none; }\n        .moment-interaction .moment-likes svg { fill: none; stroke: #576b95; stroke-width: 2.4; stroke-linejoin: round; }\n        .moment-action-btn .moment-dots { display: block; }\n        /* 动态列表里新增的：提到了 / 地点 / 可见范围图标 / 删除 */\n        .moment-mention { font-size: 12px; color: #b2b2b2; margin: -2px 0 8px; word-break: break-all; }\n        .moment-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; min-width: 0; flex: 1; }\n        .moment-location { font-size: 12px; color: #576b95; }\n        .moment-vis-ico, .moment-trash-btn { width: 14px; height: 14px; color: #576b95; flex-shrink: 0; }\n        .moment-trash-btn { cursor: pointer; padding: 2px; box-sizing: content-box; }\n    \n/* 动态页：点按不要闪灰块 */\n#moments-screen, #moments-screen * { -webkit-tap-highlight-color: transparent !important; }\n#moments-screen .moments-cover-area, #moments-screen .moments-cover-img { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; transition: none !important; animation: none !important; }\n");
soft('www/js/modules/peek.js', /function escapeMomentHtml\(text\) \{/, (m) => "// 显示名：我 → 我的昵称(没有就用我的名字)；AI → 备注名→网名→真名→名字\nfunction momentDisplayName(char, raw) {\n    if (raw == null) return raw;\n    const s = String(raw);\n    const myShow = ((char.myRemarkName || '').trim()) || char.myName || '我';\n    const aiShow = ((char.remarkName || '').trim()) || ((char.charNickname || '').trim()) || char.realName || char.name || 'Ta';\n    if (s === char.myName || s === char.myRemarkName) return myShow;\n    if ([char.realName, char.name, char.remarkName, char.charNickname].filter(Boolean).includes(s)) return aiShow;\n    return s;\n}\nfunction momentHash(str) { let h = 0; str = String(str); for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return Math.abs(h); }\nwindow.__momCoverPh = window.__momCoverPh || {};\n" + m);
soft('www/js/modules/peek.js',
  /coverImg\.src = (peekSettings\.momentsCover \|\| peekSettings\.wallpaper \|\| db\.wallpaper \|\| )MOMENT_PLACEHOLDER_IMAGES\[Math\.floor\(Math\.random\(\) \* MOMENT_PLACEHOLDER_IMAGES\.length\)\];/,
  (m, a) => 'const __cv = char.momentsCover || ' + a + '(window.__momCoverPh[char.id] || (window.__momCoverPh[char.id] = MOMENT_PLACEHOLDER_IMAGES[Math.floor(Math.random() * MOMENT_PLACEHOLDER_IMAGES.length)]));\n    if (coverImg.getAttribute("src") !== __cv) coverImg.src = __cv;');
soft('www/js/modules/peek.js',
  /userAvatar\.src = char\.avatar;\s*\n\s*userName\.textContent = \(char\.remarkName && char\.remarkName\.trim\(\)\) \|\| char\.realName \|\| 'Character';/,
  () => "if (userAvatar.getAttribute('src') !== char.avatar) userAvatar.src = char.avatar;\n    userName.textContent = ((char.remarkName || '').trim()) || ((char.charNickname || '').trim()) || char.realName || char.name || 'Character';");
soft('www/js/modules/peek.js',
  /const randomPlaceholder = MOMENT_PLACEHOLDER_IMAGES\[Math\.floor\(Math\.random\(\) \* MOMENT_PLACEHOLDER_IMAGES\.length\)\];/,
  () => "const randomPlaceholder = MOMENT_PLACEHOLDER_IMAGES[momentHash(moment.id) % MOMENT_PLACEHOLDER_IMAGES.length];");
soft('www/js/modules/peek.js',
  /const momentName = isUserMoment \? \(char\.myName \|\| '我'\) : \(\(char\.remarkName && char\.remarkName\.trim\(\)\) \|\| char\.realName \|\| 'Character'\);/,
  () => "const momentName = isUserMoment ? (((char.myRemarkName || '').trim()) || char.myName || '我') : (((char.remarkName || '').trim()) || ((char.charNickname || '').trim()) || char.realName || char.name || 'Character');");
soft('www/js/modules/peek.js', /\$\{moment\.likes\.join\(', '\)\}/, () => "${moment.likes.map(n => momentDisplayName(char, n)).join(', ')}");
soft('www/js/modules/peek.js',
  /<span class="moment-comment-name">\$\{comment\.author\}<\/span> 回复 <span class="moment-comment-name">\$\{comment\.replyTo\}<\/span>/,
  () => "<span class=\"moment-comment-name\" data-raw=\"${escapeMomentHtml(comment.author)}\">${momentDisplayName(char, comment.author)}</span> 回复 <span class=\"moment-comment-name\" data-raw=\"${escapeMomentHtml(comment.replyTo)}\">${momentDisplayName(char, comment.replyTo)}</span>");
soft('www/js/modules/peek.js',
  /<span class="moment-comment-name">\$\{comment\.author\}<\/span>: /,
  () => "<span class=\"moment-comment-name\" data-raw=\"${escapeMomentHtml(comment.author)}\">${momentDisplayName(char, comment.author)}</span>: ");
soft('www/js/modules/peek.js',
  /const author = singleComment\.querySelector\('\.moment-comment-name'\)\?\.textContent;/,
  () => "const __nm = singleComment.querySelector('.moment-comment-name');\n            const author = __nm ? (__nm.dataset.raw || __nm.textContent) : undefined;");

// ===== 夜间模式：沿用功能包里的 dark_mode.css / dark_mode.js（聊天页自带保护不变色），默认「跟随系统」=====
(function () {
  const fs2 = require('fs');
  if (!fs2.existsSync('www/ext/dark_mode.css') || !fs2.existsSync('www/ext/dark_mode.js')) { console.log('SKIP dark: 功能包里没有 dark_mode.css/js'); return; }
  // 瘦身：夜间样式只留常用页面（去掉阅读器/相遇/拓展/心笺等大块），太大会拖慢启动和切页
  (function () {
    const KEEP = new Set(['css/base.css', 'css/layout.css', 'css/chat.css', 'css/settings.css', 'css/modules/peek.css', 'css/modules/moments.css', 'css/modules/search.css', 'css/modules/worldbook.css', 'css/modules/journal.css', 'css/modules/chat_archives.css', 'css/modules/phone_status.css', 'css/modules/tavern_presets.css', 'css/modules/steps.css', 'css/modules/more.css', 'css/modules/monitor.css', 'css/modules/tutorial.css', 'css/modules/widget_market.css', 'css/modules/cot_settings.css', 'css/modules/storage.css', 'css/workshop.css', 'css/modules/community.css']);
    const src = fs2.readFileSync('www/ext/dark_mode.css', 'utf8');
    const parts = src.split(/^\/\* (css\/[^ ]+)[^*]*\*\/[ \t]*$/m);
    let out = parts[0];
    for (let i = 1; i + 1 < parts.length; i += 2) if (KEEP.has(parts[i])) out += '\n/* ' + parts[i] + ' */\n' + parts[i + 1];
    fs2.writeFileSync('www/ext/dark_mode.css', out);
    console.log('夜间样式瘦身：' + src.length + ' → ' + out.length + ' 字节');
  })();
  // 桌面/控制台/聊天页是不变色的区域：把被夜间模式改掉的文字色等变量还原成日间的值（聊天里的拓展面板仍用夜间值）
  (function () {
    const LIGHT = '--bg-color:#e5eded;--text-color:#2a3032;--white-color:#2a3032;--top-pinned-bg:#e2e2e4;--kkt-icon-color:#000000;--nav-icon-color:#999999;--nav-active-icon-color:#2a3032;--chat-bottom-bar-bg:#ffffff;--func-icon-color:#000000;--folder-pill-bg:#ffffff;--folder-pill-text:#333333;--folder-pill-active-bg:#1e1e1e;--global-title-color:#000000;';
    const DARK = '--bg-color:#171a1a;--text-color:#d2d5d7;--white-color:#d2d5d7;--top-pinned-bg:#151516;--kkt-icon-color:#ededed;--nav-icon-color:#9b9b9b;--nav-active-icon-color:#d2d5d7;--chat-bottom-bar-bg:#2b2b2b;--func-icon-color:#ededed;--folder-pill-bg:#2b2b2b;--folder-pill-text:#d2d2d2;--folder-pill-active-bg:#414141;--global-title-color:#ededed;';
    const css = '\nhtml[data-ui="dark"] #home-screen, html[data-ui="dark"] #console-screen, html[data-ui="dark"] #chat-room-screen { ' + LIGHT + ' }\nhtml[data-ui="dark"] #chat-room-screen [data-dmu], html[data-ui="dark"] #chat-room-screen #chat-expansion-panel { ' + DARK + ' }\n';
    fs2.appendFileSync('www/ext/dark_mode.css', css);
  })();
  soft('www/ext/dark_mode.js', /return 'off';\s*\n\s*\}\s*\n\s*let mode = storedMode\(\);/, (m) => m.replace("return 'off';", "return 'auto';"));
  // 卡顿修复：原来每个新增节点都对整棵子树做 3 次 querySelectorAll，聊天/列表一渲染就卡；改成只对新增节点本身做一次 matches
  soft('www/ext/dark_mode.js',
    /function markProtected\(root\) \{[\s\S]*?\n    \}\n    markProtected\(document\.documentElement\);\n    new MutationObserver\(\(muts\) => \{ for \(const m of muts\) m\.addedNodes\.forEach\(markProtected\); \}\)\n        \.observe\(document\.documentElement, \{ childList: true, subtree: true \}\);/,
    () => `function markProtected(root) {
        if (!root || root.nodeType !== 1) return;
        for (const [attr, sel] of PROTECT) {
            try {
                if (root.matches(sel)) root.setAttribute(attr, '');
                root.querySelectorAll(sel).forEach(el => el.setAttribute(attr, ''));
            } catch (e) {}
        }
    }
    function markLight(n) {
        if (!n || n.nodeType !== 1 || !(n.id || n.className)) return;
        for (const [attr, sel] of PROTECT) { try { if (n.matches(sel)) n.setAttribute(attr, ''); } catch (e) {} }
    }
    markProtected(document.documentElement);
    new MutationObserver((muts) => { for (const m of muts) m.addedNodes.forEach(markLight); })
        .observe(document.documentElement, { childList: true, subtree: true });`);
  // index.html：先清掉可能已有的，再各加一份（避免样式/脚本重复加载）
  let h = fs2.readFileSync('www/index.html', 'utf8');
  h = h.replace(/<link rel="stylesheet" href="ext\/dark_mode\.css"[^>]*>\s*/g, '').replace(/<script src="ext\/dark_mode\.js"><\/script>\s*/g, '');
  const boot = '<script>(function(){try{var m=localStorage.getItem("uwu_dark_mode")||"auto";var d=m==="on"||(m==="auto"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-ui",d?"dark":"light");if(d){var c=document.createElement("meta");c.name="color-scheme";c.content="dark";document.head.appendChild(c);var b=document.createElement("style");b.id="dm-boot";b.textContent="html{background:#121315}";document.head.appendChild(b);}}catch(e){}})();</script>';
  h = h.replace(/<head[^>]*>/i, (m) => m + '\n' + boot);
  const hi = h.toLowerCase().indexOf('</head>'); if (hi >= 0) h = h.slice(0, hi) + '<link rel="stylesheet" href="ext/dark_mode.css" media="(prefers-color-scheme: dark)">\n<script src="ext/dark_mode.js" defer></script>\n' + h.slice(hi);
  fs2.writeFileSync('www/index.html', h);
})();

// ===== 发布动态的底部弹层（所在位置/提醒谁看等）：键盘弹起时整块弹层跟着上移（只算一次目标位置，不反复复位）=====
softAdd('www/js/chat.js', `
(function () {
  var kb = 0, tm = null, applied = 0;
  function sheet() { return document.querySelector('.mc-sheet-mask.show .mc-sheet'); }
  function animY(s) { try { return new DOMMatrix(getComputedStyle(s).transform).m42 || 0; } catch (e) { return 0; } }
  function setY(s, y, ms) {
    if (applied === y) return;
    applied = y;
    s.style.transition = 'transform ' + ms + 's cubic-bezier(.2,.9,.3,1)';
    s.style.transform = y ? 'translateY(-' + y + 'px)' : '';
  }
  function fit() {
    var s = sheet(); if (!s) { applied = 0; return; }
    var act = document.activeElement;
    if (!kb || !act || !s.contains(act)) { setY(s, 0, 0.2); return; }
    var natBottom = s.getBoundingClientRect().bottom - animY(s);
    var need = Math.round(natBottom - (window.innerHeight - kb));
    need = Math.min(Math.max(0, need), Math.round(window.innerHeight * 0.6));
    setY(s, need, 0.25);
  }
  function sched(d) { clearTimeout(tm); tm = setTimeout(fit, d); }
  function show(h) { kb = Math.max(0, Math.round(h || 0)); sched(80); }
  function hide() { kb = 0; clearTimeout(tm); var s = sheet() || document.querySelector('.mc-sheet'); if (s) setY(s, 0, 0.2); applied = 0; }
  try {
    var K = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Keyboard;
    if (K && K.addListener) { K.addListener('keyboardWillShow', function (i) { show(i && i.keyboardHeight); }); K.addListener('keyboardWillHide', hide); K.addListener('keyboardDidHide', hide); }
    window.addEventListener('keyboardWillShow', function (e) { show(e && e.keyboardHeight); });
    window.addEventListener('keyboardWillHide', hide);
  } catch (e) {}
  document.addEventListener('focusin', function (e) { if (kb && e.target && e.target.closest && e.target.closest('.mc-sheet')) sched(80); }, true);
  document.addEventListener('focusout', function (e) { if (e.target && e.target.closest && e.target.closest('.mc-sheet')) setTimeout(function () { if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest('.mc-sheet')) hide(); }, 120); }, true);
})();
`);

// ===== 锁屏播放器：保活音频每次重新播放都会把标题写成「UwU 持续运行增强」，这里改成直接用「Morri： 运行中」+ 自选头像 =====
edit('www/js/modules/keep_alive.js', /title: 'UwU 持续运行增强',\s*artist: '保持网页任务活跃'\s*\}\);/, m =>
  "title: 'Morri：',\n                    artist: '运行中'\n                });\n                try { if (window.__extSyncLockscreen) window.__extSyncLockscreen(); } catch (e) {}");

// ===== iOS 会把 WebView 的 IndexedDB 连接断掉（切后台、锁屏、内存紧张后）：Dexie 报 DatabaseClosedError 后不会自动重连，之后每次保存都失败 =====
// 保存失败时自动关闭并重新打开数据库再重试一次；回到前台时也主动检查一次连接
edit('www/js/db.js', /const saveData = async \(\) => \{\n(\s*)if \(!dexieDB\) return;/, (m, ind) =>
`function __isIdbLost(e) {
    var t = String((e && (e.name + ' ' + e.message)) || '');
    return /DatabaseClosed|InvalidStateError|Connection to Indexed Database server lost|database connection is closing/i.test(t);
}
async function __reopenDexie() {
    try { dexieDB.close(); } catch (e) {}
    await dexieDB.open();
}
document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !dexieDB) return;
    if (!dexieDB.isOpen()) __reopenDexie().catch(function () {});
});
const saveData = async () => {
    try {
        return await __saveDataOnce();
    } catch (e) {
        if (!__isIdbLost(e)) throw e;
        console.warn('[saveData] IndexedDB 连接丢失，重新打开后重试', e);
        await __reopenDexie();
        return await __saveDataOnce();
    }
};
const __saveDataOnce = async () => {
` + ind + `if (!dexieDB) return;`);

// ===== 点引用块 → 「定位到原文位置」→ 跳到原消息（原文再早也会自动加载历史）；脚本在 quote_jump.js =====
add('www/js/chat.js', fs.readFileSync(__dirname + '/quote_jump.js', 'utf8'));


// ===== 通话规则：AI 想打电话必须输出通话指令（系统才会弹出来电界面）=====
// 现象：AI 只在文字里说「快接电话」，没有输出指令，于是没有来电界面，AI 又当作用户已经接了、用语音消息假装通话。
// 这里往主聊天提示词最后补一条规则：没指令=没打；发出指令后等系统告知接通/拒接/未接；语音消息不是通话；没开通话功能时也别假装能打。
edit('www/js/modules/chat_ai_prompt.js', /prompt \+= `21\. 不要主动终止聊天进程[^`]*`;/, m => m + String.raw`
    prompt += character.videoCallEnabled
        ? ('\n22. **通话规则（非常重要）**：想给' + character.myName + '打电话时，必须单独输出一条通话指令——视频：[' + character.realName + '向' + character.myName + '发起了视频通话]，语音：[' + character.realName + '向' + character.myName + '发起了语音通话]。系统收到指令后才会弹出来电界面，这才算真正打过去了。只在文字里说“我打给你了”“快接电话”“接一下电话”而没有输出指令，等于没有打。这一轮只输出通话指令这一条，指令之前也不要先写“快接电话”“我打给你了”“接一下电话”之类的话；输出通话指令后本轮立刻结束，不要再写任何内容；在' + character.myName + '接听之前，不要当作对方已经接了（接通、拒接、未接听，系统都会另外告诉你）。更不要用“[' + character.realName + '的语音：…]”这种语音消息假装在通话——语音消息只是普通的聊天消息，不是通话。注意区分：如果只是提醒' + character.myName + '留意外卖员、快递员、店家等第三方的来电（如“外卖到了，注意接电话”），那只是普通文字提醒，不是你要打电话，绝对不要输出通话指令。')
        : ('\n22. **通话规则**：你现在没有拨打电话的能力。不要说“接电话”“我打给你了”，也不要用语音消息假装在通话；想通话的话，可以用文字表达想听到对方的声音，让' + character.myName + '自己打给你。');`);

// ===== 聊天列表预览 / 时间戳 / 卡片 不刷新 =====
// 1) 回到聊天列表时一律重画一遍：之前只有部分操作会重画，删掉的消息（尤其是单条删除、撤回）会一直留在预览里，要等新消息覆盖。
edit('www/js/ui.js', /if \(targetScreen\) targetScreen\.classList\.add\('active'\);/, m => m + String.raw`
    if (targetId === 'chat-list-screen' && typeof renderChatList === 'function') { try { renderChatList(); } catch (e) {} }`);

// 2) 新消息追加气泡时，时间戳要和上一条「真正的上一条」比，而不是固定拿历史里倒数第二条。
//    AI 隔很久才回时会先插入一条「距离上次聊天…」提示，倒数第二条变成了这条提示，时间间隔算成 0，时间戳就不显示，退出再进（整页重绘）才出现。
edit('www/js/modules/chat_render.js', /const prevMsg = history\[history\.length - 2\];/g,
  () => 'const __ix = history.lastIndexOf(message); const prevMsg = __ix > 0 ? history[__ix - 1] : history[history.length - 2];');

// 3) AI 回复结束后，当前正在看的聊天稳定地重绘一次（保持滚动位置）：时间戳、卡片等和整页重绘保持一致，不用退出再进。
add('www/js/modules/chat_ai.js', String.raw`(function () {
  if (typeof getAiReply !== 'function' || getAiReply.__refreshWrapped) return;
  const orig = getAiReply;
  let timer = 0;
  const wrapped = async function (chatId, chatType) {
    try { return await orig.apply(this, arguments); }
    finally {
      clearTimeout(timer);
      timer = setTimeout(function () {
        try {
          if (typeof currentChatId === 'undefined' || currentChatId !== chatId || currentChatType !== chatType) return;
          const room = document.getElementById('chat-room-screen');
          if (!room || !room.classList.contains('active')) return;
          if (typeof window.__rerenderKeepPosition === 'function') window.__rerenderKeepPosition();
        } catch (e) {}
      }, 120);
    }
  };
  wrapped.__refreshWrapped = true;
  getAiReply = wrapped;
})();`);
