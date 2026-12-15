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
          if (prev && gap > 30 * 60 * 1000 && !(before && /^msg_visual_timesense_/.test(before.id || ''))) {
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

// 引用：把原话、选中的片段、离现在多久告诉 AI
edit('www/js/modules/chat_ai.js', /content = `\$\{prefix\}\[\$\{chat\.myName\}引用“\$\{msg\.quote\.content\}”并回复：\$\{replyText\}\]`;/, () =>
  "content = `${prefix}[${chat.myName}引用“${window.__quoteFull ? window.__quoteFull(chat, msg) : msg.quote.content}”并回复：${replyText}]${window.__quoteNote ? window.__quoteNote(chat, msg) : ''}`;");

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

// ---- 店铺名匹配（原 qzz 包的 shop_store.js；新包没有，补回来）
if (!fs.existsSync('www/js/modules/shop_store.js')) {
  wr('www/js/modules/shop_store.js', "// --- 店铺名匹配：商品放在什么店里卖，要和店的类型对得上 ---\n//   奶茶店(蜜雪冰城/茶百道…)只卖奶茶饮品；「xx商店/便利店」卖零食、瓶装饮料、泡面、水果、日用品等杂货，\n//   但不卖现做的饭；零食铺只卖零食；餐馆卖饭和面。同一件商品永远出现在同一家店。\n(function () {\n    const POOLS = {\n        milktea: ['蜜雪冰城', '茶百道', '古茗', '沪上阿姨', '霸王茶姬', '一点点', '喜茶', '奈雪的茶', '阿嬷手作茶铺', '鲜果摇摇茶', '茶里茶气', '半糖主义饮品'],\n        coffee:  ['瑞幸咖啡', '库迪咖啡', '山野咖啡·拾光店', '猫爪咖啡馆'],\n        store:   ['小确幸商店', '晴天便利商店', '夜猫子商行', '街角补给站', '木子家的小店', '喝了么优选', '全家便利店', '罗森便利店'],\n        snack:   ['嘎嘣脆零食铺', '馋嘴猫零食研究所', '小馋猫零食铺'],\n        fruit:   ['果然新鲜水果店', '甜心果切', '鲜果时光水果店'],\n        bakery:  ['麦香坊烘焙', '糖罐子甜品屋', '奶油小熊烘焙', '云朵蛋糕房', '雪域冰淇淋工坊'],\n        noodle:  ['毛大叔南昌拌粉', '老张记兰州拉面', '陈记潮汕牛肉粿条', '阿婆的小馄饨', '重庆小面·巷子里', '螺蛳粉研究所', '蜀香缘麻辣烫'],\n        rice:    ['黄焖鸡米饭·老店', '王姐家常小炒', '日日鲜寿司屋', '小确幸便当铺', '深夜食堂·烧鸟屋', '大碗饭堂', '隔壁老李盖浇饭'],\n        flower:  ['花间集花店', '晚风花坊', '一束光鲜花工作室'],\n        gadget:  ['极客岛数码', '电小二数码专营店', '咔哒键盘工坊', '像素森林数码'],\n        clothes: ['衣橱小姐·女装', '阿木潮牌店', '针织小铺', '好好穿衣服饰'],\n        pill:    ['同仁大药房·24h', '安心药房', '小白医药铺'],\n        gift:    ['拾光礼物工坊', '盲盒星球', '心动小物', '拾光礼品屋'],\n        general: ['小确幸杂货铺', '晴天百货', '街角补给站', '日常用品铺', '松果生活馆']\n    };\n    // 商品类别 -> 可以去哪些店铺池里挑（同一类别里再按名字稳定地挑一家）\n    const HOME = {\n        milktea: ['milktea'], coffee: ['coffee'], snack: ['store', 'snack'], pkgdrink: ['store'], instant: ['store'],\n        bakery: ['bakery'], fruit: ['fruit', 'store'], noodle: ['noodle'], rice: ['rice'],\n        flower: ['flower'], gadget: ['gadget'], clothes: ['clothes'], pill: ['pill'], gift: ['gift'], general: ['general']\n    };\n    // 商品名 -> 类别（越靠前越优先）\n    const ITEM_RULES = [\n        ['pill',    /药|维生素|感冒|口罩|创可贴|胶囊|冲剂|退烧|止痛/],\n        ['general', /面膜|牙膏|牙刷|纸巾|洗发|沐浴|毛巾|洗衣|垃圾袋|保温杯|雨伞|收纳|洗面奶|护手霜/],\n        ['flower',  /鲜花|花束|玫瑰|绿植|盆栽|向日葵|百合|康乃馨|郁金香|满天星|花(?!生|菜|椒|甲|胶|茶)/],\n        ['clothes', /衣|裙|裤|鞋|帽|袜|外套|围巾|卫衣|包包|手套|T恤/],\n        ['gadget',  /手机|耳机|充电|键盘|鼠标|相机|音箱|数据线|投影|手表|电池|台灯|小夜灯|电动|电子/],\n        ['gift',    /礼物|礼盒|玩偶|公仔|贺卡|摆件|香薰|挂件|盲盒|手办|钥匙扣/],\n        ['pkgdrink', /可乐|雪碧|汽水|[橙苹葡柚桃梨]汁|果汁|矿泉水|苏打水|气泡水|酸奶|牛奶|养乐多|椰子水|椰汁|运动饮料|能量饮料|饮料|啤酒|红牛|王老吉|凉茶|豆奶|燕麦奶|饮用水|纯净水|冰红茶|冰绿茶|东方树叶|茶π|无糖茶|瓶装|酒/],\n        ['milktea', /奶茶|奶盖|波波|啵啵|珍珠|芋泥|杨枝甘露|果茶|柠檬茶|多肉|红茶|绿茶|乌龙|茉莉|奶绿|甜筒|圣代|冰淇淋|柠檬水|冰沙|气泡茶|奶昔|茶(?!叶蛋)/],\n        ['coffee',  /咖啡|拿铁|美式|卡布|摩卡|馥芮白|澳白|冷萃/],\n        ['snack',   /零食|薯片|辣条|坚果|核桃|瓜子|巧克力|糖果|软糖|硬糖|棒棒糖|奶糖|水果糖|话梅|肉干|果冻|山楂|锅巴|爆米花|膨化|威化|海苔|鱿鱼丝|鸭脖|鸡爪|饼干|花生|开心果|腰果|蛋卷|牛轧糖|果脯|芒果干/],\n        ['instant', /方便面|泡面|自热|火腿肠|饭团|三明治|关东煮|茶叶蛋|速食|麦片|罐头|卤蛋|豆干|香肠/],\n        ['bakery',  /蛋糕|面包|甜点|甜品|可颂|泡芙|马卡龙|布丁|吐司|曲奇|蛋挞|慕斯|提拉米苏|甜甜圈|华夫|司康|贝果|烘焙|千层/],\n        ['fruit',   /水果|苹果|香蕉|橙|西瓜|草莓|芒果|葡萄|榴莲|车厘子|果切|荔枝|蓝莓|橘|桃|梨|柚|哈密瓜|樱桃|菠萝|猕猴桃|火龙果/],\n        ['noodle',  /粉|面|馄饨|饺|米线|麻辣烫|螺蛳|冒菜|抄手/],\n        ['rice',    /饭|粥|煲|盖浇|便当|寿司|烧鸟|串|汤|肉|鸡|鱼|排骨|汉堡|披萨|薯条|炒|烧|蒸|虾|蛋|菜|锅|饼|包子|馒头|煎|烤|卤|套餐|鸭|牛|羊|猪|腿|翅/]\n    ];\n    // 店名 -> 店铺类型\n    const SHOP_RULES = [\n        ['milktea', /蜜雪|茶百道|古茗|沪上阿姨|霸王茶姬|一点点|喜茶|奈雪|茶铺|茶饮|茶坊|奶茶|摇摇茶|半糖|茶/],\n        ['coffee',  /咖啡|coffee|cafe|瑞幸|库迪/i],\n        ['snack',   /零食|零嘴|坚果/],\n        ['fruit',   /水果|果切/],\n        ['bakery',  /烘焙|蛋糕|面包|甜品|冰淇淋|甜点|糕点/],\n        ['flower',  /花店|花坊|鲜花|花间/],\n        ['pill',    /药房|药店|医药/],\n        ['gadget',  /数码|键盘|电器/],\n        ['clothes', /服饰|女装|男装|潮牌|针织|衣橱/],\n        ['gift',    /礼物|盲盒|小物|礼品/],\n        ['store',   /商店|便利|超市|商行|杂货|百货|小卖部|补给站|生活馆|小店|优选|日用品/]\n    ];\n    // 每种店铺类型接受哪些商品类别\n    const ACCEPTS = {\n        milktea: ['milktea'], coffee: ['coffee', 'bakery'], snack: ['snack', 'pkgdrink'], fruit: ['fruit'], bakery: ['bakery'],\n        flower: ['flower'], pill: ['pill'], gadget: ['gadget'], clothes: ['clothes'], gift: ['gift'],\n        store: ['snack', 'pkgdrink', 'instant', 'fruit', 'bakery', 'general', 'gift'],\n        restaurant: ['noodle', 'rice']\n    };\n\n    function hash(s) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }\n    function classifyItem(name) {\n        const n = String(name || '');\n        for (const [c, re] of ITEM_RULES) if (re.test(n)) return c;\n        return 'general';\n    }\n    function classifyShop(name) {\n        const n = String(name || '');\n        for (const [c, re] of SHOP_RULES) if (re.test(n)) return c;\n        return 'restaurant';\n    }\n    function pickShop(itemName) {\n        const cat = classifyItem(itemName);\n        const homes = HOME[cat] || ['general'];\n        const h = hash(itemName);\n        const pool = POOLS[homes[h % homes.length]];\n        return pool[(h >>> 3) % pool.length];\n    }\n    // given 是 AI / 数据里已经给的店名：对得上就用，对不上（奶茶店卖零食、零食店卖饭）就换成合适的店\n    function resolveShop(itemName, given) {\n        const g = String(given || '').trim();\n        if (g) {\n            const accepted = ACCEPTS[classifyShop(g)] || [];\n            if (accepted.includes(classifyItem(itemName))) return g;\n        }\n        return pickShop(itemName);\n    }\n    window.ShopStore = { POOLS, classifyItem, classifyShop, pickShop, resolveShop };\n})();\n");
}
edit('www/js/modules/shop.js', /const shop = it\.shop \|\| pick\(SHOP_SHOPS, 0\);/, () => "const shop = (window.ShopStore ? window.ShopStore.resolveShop(it.name, it.shop) : (it.shop || pick(SHOP_SHOPS, 0)));");
edit('www/index.html', /(<script src="js\/modules\/shop\.js"><\/script>)/, (m) => '<script src="js/modules/shop_store.js"></script>\n    ' + m);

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

// 自定义小组件 CSS 原来在 DOMContentLoaded 后 500ms 才注入，会晚于开屏显示；改成可提前调用
edit('www/js/modules/widget_market.js',
  /setTimeout\(\(\) => \{(\s*if \(db\.widgetTemplates\) \{\s*db\.widgetTemplates\.forEach\(template => \{\s*const styleId)/,
  function (m, rest) { return "window.__uwuInjectWidgetCss = () => {" + rest; });
edit('www/js/modules/widget_market.js',
  /\}, 500\); \/\/ 延迟等待 db 加载/,
  function () { return "};\n    setTimeout(window.__uwuInjectWidgetCss, 500);"; });
