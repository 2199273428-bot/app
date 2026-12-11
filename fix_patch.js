// 构建时修补底包文件。任何一处找不到目标就直接让构建失败，避免“以为改了其实没改”
const fs = require('fs');
function edit(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!from.test(s)) throw new Error('修补失败：' + file + ' ' + from);
  fs.writeFileSync(file, s.replace(from, to));
}
const add = (file, text) => fs.appendFileSync(file, '\n' + text + '\n');

// 匿名信/音乐：登记进桌面原生布局，用原生长按拖动
const icon = (id, name) => `'${id}': \`<div class="grid-item-1x1" data-id="${id}"><a href="#" class="app-icon"><img src="" alt="${name}" class="icon-img"><span class="app-name">${name}</span></a></div>\`,\n        `;
edit('www/js/ui.js', /'app-placeholder': `/, m => icon('app-ohni', '匿名信') + icon('app-music', '音乐') + m);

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
        const isTs = x => x && (/^msg_(?:visual|context)_timesense_/.test(x.id || '') || /^\\s*\\[system(?:-display)?[:：]\\s*距离上次聊天/.test(x.content || ''));\n        const hidden = x => x && (isTs(x) || x.isThinking || x.isStatusUpdate || /^\\s*\\[[^\\]]*?(?:向[^\\]]*?发起了|拒绝了[^\\]]*?的)(?:视频|语音)通话\\]/.test(x.content || '') || /^\\s*\\[system[:：]/.test(x.content || ''));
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
    const hid = el => el.classList.contains('call-invite-hidden') || el.style.display === 'none' || getComputedStyle(el).display === 'none';
    area.querySelectorAll('.time-divider').forEach(d => {
      let n = d.nextElementSibling;
      while (n && !n.classList.contains('time-divider') && hid(n)) n = n.nextElementSibling;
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

// ---------- 通用：往聊天里直接塞用户消息（转发 / 商店等）前，补一条「距离上次聊天已经过去…」 ----------
add('www/js/modules/chat_render.js', `window.__extAddTimeGapNote = function (chat, chatId, chatType) {
  try {
    if (!chat || !db.apiSettings || !db.apiSettings.timePerceptionEnabled || typeof formatTimeGap !== 'function') return;
    if (!Array.isArray(chat.history)) chat.history = [];
    const now = Date.now();
    let last = chat.lastUserMessageTimestamp || 0;
    if (!last) {
      for (let i = chat.history.length - 1; i >= 0; i--) {
        const x = chat.history[i];
        if (x && !x.isThinking && !x.isStatusUpdate && x.timestamp && !/^\\s*\\[system/.test(String(x.content || ''))) { last = x.timestamp; break; }
      }
    }
    chat.lastUserMessageTimestamp = now;
    if (!last || now - last <= 30 * 60 * 1000) return;
    const note = { id: 'msg_visual_timesense_' + now, role: 'system', content: '[system-display:距离上次聊天已经过去 ' + formatTimeGap(now - last) + ']', parts: [], timestamp: now - 2 };
    if ((chatType || 'private') === 'group') note.senderId = 'user_me';
    chat.history.push(note);
    if (String(window.currentChatId || (typeof currentChatId !== 'undefined' ? currentChatId : '')) === String(chatId) && typeof addMessageBubble === 'function') addMessageBubble(note, chatId, chatType || 'private');
  } catch (e) { console.warn('[time_gap_note]', e); }
};`);

// ---------- 通话记录写入后立刻刷新聊天列表（已取消 / 中断 / 通话时长） ----------
edit('www/js/modules/video_call.js', /(chat\.history\.push\(msg\);\s*await saveData\(\);)/, m => m + "\n        if (typeof renderChatList === 'function') { try { renderChatList(); } catch (e) {} }");
edit('www/js/modules/video_call.js', /(chat\.history\.push\(summaryMsg\);\s*await saveData\(\);)/, m => m + "\n        if (typeof renderChatList === 'function') { try { renderChatList(); } catch (e) {} }");

// ---------- 商店给角色下单：补「距离上次聊天已经过去…」 + 挂载小票卡片数据与 AI 必读上下文 ----------
edit('www/js/modules/shop.js', /(function shopPushUserMsg\(chat, content, extra\) \{)/, m => m + `
    try { if (typeof window.__extAddTimeGapNote === 'function') window.__extAddTimeGapNote(chat, chat.id, 'private'); } catch (e) {}
    try {
      const mOrd = String(content || '').match(/^\\[([^\\]]+?)为([^\\]]+?)下单了[：:]\\s*([^|]+)\\|([^|]+)\\|(.+)\\]$/);
      const mPay = String(content || '').match(/^\\[([^\\]]+?)向([^\\]]+?)发起了代付请求[：:]\\s*([^|]+)\\|(.+)\\]$/);
      if (mOrd || mPay) {
        extra = Object.assign({}, extra || {}, {
          shopOrderCard: mOrd
            ? { kind: 'order', from: mOrd[1], to: mOrd[2], delivery: mOrd[3].trim(), amount: mOrd[4].trim(), items: mOrd[5].trim() }
            : { kind: 'pay', from: mPay[1], to: mPay[2], amount: mPay[3].trim(), items: mPay[4].trim() }
        });
        const aiTip = mOrd
          ? \`[system: \${mOrd[1]}刚刚在商店为\${mOrd[2]}下单购买了：\${mOrd[5].trim()}（实付 ¥\${mOrd[4].trim()}，\${mOrd[3].trim()}）。请按人设自然回应收到订单/外卖。]\`
          : \`[system: \${mPay[1]}刚刚在商店向\${mPay[2]}发起了代付请求：商品为 \${mPay[4].trim()}，金额 ¥\${mPay[3].trim()}。请按人设自然决定是否代付。]\`;
        setTimeout(() => {
          if (Array.isArray(chat.history)) {
            chat.history.push({
              id: 'msg_shop_ctx_' + Date.now(),
              role: 'user',
              content: aiTip,
              parts: [{ type: 'text', text: aiTip }],
              timestamp: Date.now() + 2
            });
            if (typeof saveData === 'function') saveData();
          }
        }, 30);
      }
    } catch (e) {}`);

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

// ---------- 商店订单小票渲染桥接 + iOS 键盘弹出输入栏视口锁定 ----------
edit('www/index.html', /<\/body>/i, () => `<script id="ext-shop-order-card-bridge">
(function () {
  function parseShopCard(msg) {
    if (!msg) return null;
    if (msg.shopOrderCard) return msg.shopOrderCard;
    if (typeof msg.content !== 'string') return null;
    const raw = msg.content.trim();
    const mOrd = raw.match(/^\\[([^\\]]+?)为([^\\]]+?)下单了[：:]\\s*([^|]+)\\|([^|]+)\\|(.+)\\]$/);
    if (mOrd) return { kind: 'order', from: mOrd[1], to: mOrd[2], delivery: mOrd[3].trim(), amount: mOrd[4].trim(), items: mOrd[5].trim() };
    const mPay = raw.match(/^\\[([^\\]]+?)向([^\\]]+?)发起了代付请求[：:]\\s*([^|]+)\\|(.+)\\]$/);
    if (mPay) return { kind: 'pay', from: mPay[1], to: mPay[2], amount: mPay[3].trim(), items: mPay[4].trim() };
    return null;
  }

  function buildReceiptHtml(card) {
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const isPay = card.kind === 'pay';
    const title = isPay ? '帮我付这一单~' : '为你下单了什么，来看看吧~';
    const tag = isPay ? '代付请求' : (card.delivery || '即时送达');
    const rows = String(card.items || '').split(/[,，]/).map(s => s.trim()).filter(Boolean).map(line =>
      \`<div class="receipt-item" style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:3px 0;"><span>\${esc(line)}</span></div>\`
    ).join('');
    return \`
      <div class="receipt-card order-card" style="width:232px;border-radius:12px;padding:12px 14px;box-sizing:border-box;">
        <div class="receipt-header" style="font-size:13px;font-weight:600;margin-bottom:6px;">\${esc(title)}</div>
        <div class="receipt-tag" style="font-size:11px;opacity:0.75;margin-bottom:8px;">\${esc(tag)}</div>
        <div class="receipt-items" style="border-top:1px dashed rgba(128,128,128,0.3);border-bottom:1px dashed rgba(128,128,128,0.3);padding:6px 0;margin-bottom:8px;">\${rows}</div>
        <div class="receipt-footer" style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
          <span>合计</span>
          <strong style="font-size:15px;">¥\${esc(card.amount)}</strong>
        </div>
      </div>\`;
  }

  function patchShopBubbles() {
    const area = document.getElementById('message-area');
    if (!area || typeof db === 'undefined' || !Array.isArray(db.characters)) return;
    const cid = (typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId;
    const chat = db.characters.find(c => c && c.id === cid);
    if (!chat || !Array.isArray(chat.history)) return;

    area.querySelectorAll('.message-wrapper[data-id]').forEach(w => {
      const msg = chat.history.find(m => m && m.id === w.dataset.id);
      const card = parseShopCard(msg);
      if (!card) return;
      w.style.removeProperty('display');
      const bubble = w.querySelector('.message-bubble, .bubble, .message-content');
      if (bubble && !bubble.querySelector('.receipt-card')) {
        bubble.style.background = 'transparent';
        bubble.style.padding = '0';
        bubble.style.boxShadow = 'none';
        bubble.innerHTML = buildReceiptHtml(card);
      }
    });
  }

  setInterval(patchShopBubbles, 350);
})();
</script>

<script id="ext-ios-keyboard-fix">
(function () {
  function fixChatKeyboard() {
    const screen = document.getElementById('chat-room-screen');
    const area = document.getElementById('message-area');
    if (!screen || !area || !screen.classList.contains('active')) return;

    const vv = window.visualViewport;
    const active = document.activeElement;
    const isInputFocused = active && screen.contains(active) && /^(INPUT|TEXTAREA)$/.test(active.tagName);
    const vvHeight = vv ? vv.height : window.innerHeight;
    const vvTop = vv ? vv.offsetTop : 0;

    if (isInputFocused || (window.screen.height - vvHeight > 180)) {
      screen.style.setProperty('position', 'fixed', 'important');
      screen.style.setProperty('top', vvTop + 'px', 'important');
      screen.style.setProperty('left', '0px', 'important');
      screen.style.setProperty('right', '0px', 'important');
      screen.style.setProperty('bottom', 'auto', 'important');
      screen.style.setProperty('height', vvHeight + 'px', 'important');
      screen.style.setProperty('max-height', vvHeight + 'px', 'important');
      screen.style.setProperty('padding-bottom', '0px', 'important');
      screen.style.setProperty('margin-bottom', '0px', 'important');
      screen.style.setProperty('display', 'flex', 'important');
      screen.style.setProperty('flex-direction', 'column', 'important');
      screen.style.setProperty('overflow', 'hidden', 'important');

      area.style.setProperty('flex', '1 1 0%', 'important');
      area.style.setProperty('min-height', '60px', 'important');
      area.style.setProperty('height', 'auto', 'important');
      area.style.setProperty('overflow-y', 'auto', 'important');
      window.scrollTo(0, 0);
    } else {
      ['position', 'top', 'left', 'right', 'bottom', 'height', 'max-height', 'padding-bottom', 'margin-bottom', 'display', 'flex-direction', 'overflow']
        .forEach(p => screen.style.removeProperty(p));
      ['flex', 'min-height', 'height', 'overflow-y'].forEach(p => area.style.removeProperty(p));
    }
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fixChatKeyboard);
    window.visualViewport.addEventListener('scroll', fixChatKeyboard);
  }
  document.addEventListener('focusin', () => setTimeout(fixChatKeyboard, 50));
  document.addEventListener('focusout', () => setTimeout(fixChatKeyboard, 120));
})();
</script>\n</body>`);

console.log('修补完成');
