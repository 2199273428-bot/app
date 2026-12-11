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
[class*="receipt-card"]::after,
.message-bubble:has(.receipt-bubble)::before,
.message-bubble:has(.receipt-bubble)::after {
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

// ---------- 聊天列表预览：[表情包] / [外卖订单] / [代付请求] / [檔案] / [位置] / [個人名片] ----------
edit('www/js/modules/chat_list.js', /if \(giftRegex\.test\(lastMsg\.content\)\) \{/,
  () => "const __sp = window.__chatListSpecialSummary ? window.__chatListSpecialSummary(lastMsg) : '';\n                if (__sp) { lastMessageText = __sp; } else if (giftRegex.test(lastMsg.content)) {");
add('www/js/modules/chat_list.js', `window.__chatListSpecialSummary = function (m) {
  try {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const remarkOf = name => {
      const c = (db.characters || []).find(x => x.remarkName === name || x.realName === name);
      return (c && c.remarkName) || name;
    };
    const t = String(m.content || '').replace(/\\s+/g, ' ').trim();
    if (m.shopOrderCard || /^\\[[^\\]]+?为[^\\]]+?下单了[：:]/.test(t)) return '[外卖订单]';
    if (/^\\[[^\\]]+?向[^\\]]+?发起了代付请求[：:]/.test(t)) return '[代付请求]';
    if (m.type === 'sticker' || m.stickerData || m.stickerUrl || /^[\\[［][^\\]］]*?(?:发送的表情包|的表情包)\\s*[:：]/.test(t)) return '[表情包]';
    if (m.fileCard && m.fileCard.name) return '[檔案] ' + esc(String(m.fileCard.name).trim());
    if (m.contactCard && m.contactCard.name) {
      const c = (db.characters || []).find(x => x.id === m.contactCard.charId);
      return '[個人名片] ' + esc((c && c.remarkName) || remarkOf(String(m.contactCard.name).trim()));
    }
    if (m.location) { const n = String(m.location.name || '').trim(); return (!n || n === '[位置]') ? '[位置]' : '[位置] ' + esc(n); }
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

// ---------- 空时间戳自动清理 + AI 消息显示时间间隔 + 渲染用户发出的商店小票卡片 ----------
add('www/js/modules/chat_render.js', `(function () {
  function parseUserShopCard(msg) {
    if (!msg || msg.role !== 'user') return null;
    if (msg.shopOrderCard) return msg.shopOrderCard;
    if (typeof msg.content !== 'string') return null;
    const raw = msg.content.trim();
    const mOrd = raw.match(/^\\[([^\\]]+?)为([^\\]]+?)下单了[：:]\\s*([^|]+)\\|([^|]+)\\|(.+)\\]$/);
    if (mOrd) return { kind: 'order', from: mOrd[1].trim(), to: mOrd[2].trim(), delivery: mOrd[3].trim(), amount: mOrd[4].trim(), items: mOrd[5].trim() };
    const mPay = raw.match(/^\\[([^\\]]+?)向([^\\]]+?)发起了代付请求[：:]\\s*([^|]+)\\|(.+)\\]$/);
    if (mPay) return { kind: 'pay', from: mPay[1].trim(), to: mPay[2].trim(), amount: mPay[3].trim(), items: mPay[4].trim() };
    return null;
  }

  // 严格匹配 receipt_card.css 的 DOM 结构与类名
  function buildReceiptBubbleHtml(card) {
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const isPay = card.kind === 'pay';
    const pickupMatch = !isPay && String(card.delivery || '').match(/自提口令[：:]\\s*(.+)/);
    const itemsHtml = String(card.items || '').split(/[,，]/).map(s => s.trim()).filter(Boolean).map(line =>
      \`<div class="receipt-item-row"><span class="receipt-item-name">\${esc(line)}</span></div>\`
    ).join('');
    // receipt_card.css 中 .receipt-pickup-code::first-letter { font-size: 0 } 会隐藏首字符，前面补一个占位字符
    const pickupHtml = pickupMatch ? \`<div class="receipt-pickup-code">码\${esc(pickupMatch[1].trim())}</div>\` : '';
    const payStatusHtml = isPay ? '<div class="pay-status-text">等待对方付款</div>' : '';
    return \`
      <div class="receipt-bubble \${isPay ? 'pay-request' : ''}">
        <div class="receipt-items">\${itemsHtml}</div>
        <div class="receipt-total-section">
          <div class="receipt-total-price">¥\${esc(card.amount)}</div>
        </div>
        \${pickupHtml}
        \${payStatusHtml}
      </div>\`;
  }

  function applyReceiptToWrapper(wrapper, card) {
    if (!wrapper || !card) return;
    wrapper.style.removeProperty('display');
    const bubble = wrapper.querySelector('.message-bubble, .bubble, .message-content');
    if (bubble && !bubble.querySelector('.receipt-bubble')) {
      bubble.style.background = 'transparent';
      bubble.style.padding = '0';
      bubble.style.boxShadow = 'none';
      bubble.innerHTML = buildReceiptBubbleHtml(card);
    }
  }

  function hydrateAllUserShopCards() {
    const area = document.getElementById('message-area');
    if (!area || typeof db === 'undefined' || !Array.isArray(db.characters)) return;
    const cid = (typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId;
    const chat = db.characters.find(c => c && c.id === cid);
    if (!chat || !Array.isArray(chat.history)) return;
    area.querySelectorAll('.message-wrapper[data-id]').forEach(w => {
      const msg = chat.history.find(m => m && m.id === w.dataset.id);
      const card = parseUserShopCard(msg);
      if (card) applyReceiptToWrapper(w, card);
    });
  }

  let raf = 0;
  function onAreaMutate() {
    raf = 0;
    hydrateAllUserShopCards();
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
    if (!area) return setTimeout(watch, 400);
    hydrateAllUserShopCards();
    new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(onAreaMutate); }).observe(area, { childList: true });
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

    // 拦截用户下单消息：先借普通文本壳让 UwU 生成右侧用户头像与气泡外框，再把内部替换成 .receipt-bubble
    const userCard = parseUserShopCard(message);
    if (userCard) {
      const dummy = Object.assign({}, message, { content: '订单' });
      const res = orig.call(this, dummy, chatId, chatType);
      const area = document.getElementById('message-area');
      const wrap = area && area.querySelector('.message-wrapper[data-id="' + message.id + '"]');
      if (wrap) applyReceiptToWrapper(wrap, userCard);
      return res;
    }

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

// ---------- 商店给角色下单：同步写入 AI 必读上下文 ----------
edit('www/js/modules/shop.js', /(chat\.history\.push\(msg\);)/, m => m + `
    try {
      const mOrd = String(content || '').match(/^\\[([^\\]]+?)为([^\\]]+?)下单了[：:]\\s*([^|]+)\\|([^|]+)\\|(.+)\\]$/);
      const mPay = String(content || '').match(/^\\[([^\\]]+?)向([^\\]]+?)发起了代付请求[：:]\\s*([^|]+)\\|(.+)\\]$/);
      if (mOrd || mPay) {
        msg.shopOrderCard = mOrd
          ? { kind: 'order', from: mOrd[1].trim(), to: mOrd[2].trim(), delivery: mOrd[3].trim(), amount: mOrd[4].trim(), items: mOrd[5].trim() }
          : { kind: 'pay', from: mPay[1].trim(), to: mPay[2].trim(), amount: mPay[3].trim(), items: mPay[4].trim() };
        const aiTip = mOrd
          ? \`[system: \${mOrd[1]}刚刚在商店为\${mOrd[2]}下单购买了：\${mOrd[5].trim()}（实付 ¥\${mOrd[4].trim()}，\${mOrd[3].trim()}）。请按人设自然回应收到订单/外卖。]\`
          : \`[system: \${mPay[1]}刚刚在商店向\${mPay[2]}发起了代付请求：商品为 \${mPay[4].trim()}，金额 ¥\${mPay[3].trim()}。请按人设自然决定是否代付。]\`;
        chat.history.push({
          id: 'msg_shop_ctx_' + (now + 1),
          role: 'user',
          content: aiTip,
          parts: [{ type: 'text', text: aiTip }],
          timestamp: now + 1
        });
      }
    } catch (e) {}`);

edit('www/js/modules/shop.js', /(function shopPushUserMsg\(chat, content, extra\) \{)/, m => m + "\n    try { if (typeof window.__extAddTimeGapNote === 'function') window.__extAddTimeGapNote(chat, chat.id, 'private'); } catch (e) {}");

// ---------- 音乐：去掉歌曲时长（直接从模板里删） ----------
edit('www/ext/music.js', /\$\{t\.duration \? `<span class="music-song-duration">\$\{fmtDuration\(t\.duration\)\}<\/span>` : ''\}/, () => '');

// ---------- 语音 / 视频通话 ----------
const VC = 'www/js/modules/video_call.js';
edit(VC, /const aiPromise = this\.fetchInitialAiResponse\(chat, type, isIncoming\);\s*await this\.runConnectionSequence\(aiPromise, isIncoming\);/, () => 'await this.runConnectionSequence(chat, type, isIncoming);');
edit(VC, /reason === 'noanswer' \? 'noanswer' : 'cancelled'/, () => "reason || 'cancelled'");
edit(VC, /if \(this\.state\.currentCallContext\.length > 0\) \{(?=\s*await this\.saveCallRecord)/, () => 'if (this.state.currentCallContext.length > 0 || (!isLoading && wasCalling)) {');
edit(VC, /if \(typeof generateCallSummary === 'function'\) \{/, () => "if (typeof generateCallSummary === 'function' && o.context.length) {");
edit(VC, /'通话结束，正在生成总结\.\.\.'/, () => "(o.context.length ? '通话结束，正在生成总结...' : '通话结束')");
edit(VC, /minBtn\.innerHTML = `[^`]*`;[^\r\n]*/, () => `minBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 3.5l7 7M10.5 4.5v6h-6M20.5 20.5l-7-7M13.5 19.5v-6h6"/></svg>';`);
add(VC, fs.readFileSync('call_ext.js', 'utf8'));
add('www/css/modules/video_call.css', fs.readFileSync('call_ext.css', 'utf8'));
edit('www/js/modules/chat_ai_call.js', /const messages = \[\];/, m => `systemPrompt += '\\n【挂断】你可以按角色性格和剧情自行决定结束这通电话（例如生气、有急事、道别完了）。要挂断时，先说完要说的话，再单独一行输出：[' + chat.realName + '挂断了通话]。没有理由时不要挂断。\\n';\n    ` + m);

// ---------- 修复转发原生/扩展表情包给其他 AI 时识别为表情包而非普通图片 ----------
edit(
  'www/index.html',
  /openWeChatImageViewer\(hitImg\.currentSrc \|\| hitImg\.src, hitImg\.classList\.contains\('ext-stk-bubble-img'\) \? \{ name: hitImg\.alt \|\| '表情包' \} : null\);/,
  () => `(function () {
    var src = hitImg.currentSrc || hitImg.src;
    var stkMeta = null;
    if (hitImg.classList.contains('ext-stk-bubble-img')) {
      stkMeta = { name: hitImg.alt || '表情包' };
    } else {
      var wrap = hitImg.closest('.message-wrapper[data-id]');
      var curChat = getCurrentPrivateChat();
      var origMsg = (wrap && curChat && Array.isArray(curChat.history)) ? curChat.history.find(function(x) { return x && x.id === wrap.dataset.id; }) : null;
      if (origMsg && (origMsg.type === 'sticker' || origMsg.stickerData || origMsg.stickerUrl || /的表情包[：:]|发送的表情包[：:]/.test(String(origMsg.content || '')))) {
        var nmMatch = String(origMsg.content || '').match(/(?:发送的表情包|的表情包)[：:]\\s*([^\\]]+)\\]/);
        stkMeta = { name: origMsg.stickerName || (nmMatch && nmMatch[1].trim()) || hitImg.alt || '表情包' };
      } else if (hitImg.closest('.sticker-message, .message-sticker, [data-type="sticker"], .sticker-bubble')) {
        stkMeta = { name: hitImg.alt || '表情包' };
      }
    }
    openWeChatImageViewer(src, stkMeta);
  })();`
);

edit(
  'www/index.html',
  /if \(stkInfo\) \{\s*var stkName = stkInfo\.name \|\| '表情包';/,
  () => `if (!stkInfo && typeof getAllStickersList === 'function') {
    var hitStk = getAllStickersList(getCurrentPrivateChat()).find(function(s) { return s && s.url === imgSrc; });
    if (hitStk) stkInfo = { name: hitStk.name || '表情包' };
  }
  if (stkInfo) {
    var stkName = stkInfo.name || '表情包';`
);

edit(
  'www/index.html',
  /newMsg = \{ content: stkContent, parts: \[\{ type: 'text', text: stkContent \}\], stickerData: imgSrc \};/,
  () => `newMsg = { type: 'sticker', content: stkContent, parts: [{ type: 'text', text: stkContent }], stickerData: imgSrc, stickerUrl: imgSrc, stickerName: stkName };`
);

// ---------- 发包兜底把最近下单记录注入 AI 系统提示词 + iOS 键盘视口锁定（含 Capacitor Keyboard 高度与防黑底） ----------
edit('www/index.html', /<\/body>/i, () => `<script id="ext-shop-ai-prompt-bridge">
(function () {
  const prevStr = JSON.stringify;
  let busy = false;
  JSON.stringify = function (val) {
    if (!busy && val && typeof val === 'object' && val.model && Array.isArray(val.messages) && val.messages.length) {
      busy = true;
      try {
        const cid = (typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId;
        const chat = (typeof db !== 'undefined' && Array.isArray(db.characters)) ? db.characters.find(c => c && c.id === cid) : null;
        if (chat && Array.isArray(chat.history)) {
          const recentOrders = chat.history.slice(-12).filter(m => m && (m.shopOrderCard || /^\\[[^\\]]+?(?:为[^\\]]+?下单了|向[^\\]]+?发起了代付请求)[：:]/.test(String(m.content || '').trim())));
          if (recentOrders.length) {
            const summary = recentOrders.map(m => m.content).join('；');
            const guide = '【最近商店订单记录（你已收到，请结合对话自然回应）】\\n' + summary;
            const next = val.messages.slice();
            if (!next.some(x => x && typeof x.content === 'string' && x.content.indexOf('【最近商店订单记录') >= 0)) {
              next.splice(Math.max(0, next.length - 1), 0, { role: 'system', content: guide });
              val = Object.assign({}, val, { messages: next });
            }
          }
        }
      } catch (e) {} finally { busy = false; }
    }
    return prevStr.apply(this, arguments);
  };
})();
</script>

<script id="ext-ios-keyboard-fix">
(function () {
  let nativeKbHeight = 0;

  function getFallbackKbHeight() {
    // 带中文候选栏的 iOS 键盘通常占屏幕高度的 41%~43%（约 336~360px）
    return Math.round(window.screen.height * 0.42);
  }

  function fixChatKeyboard() {
    const screen = document.getElementById('chat-room-screen');
    const area = document.getElementById('message-area');
    if (!screen || !area || !screen.classList.contains('active')) return;

    const vv = window.visualViewport;
    const active = document.activeElement;
    const isInputFocused = active && screen.contains(active) && /^(INPUT|TEXTAREA)$/.test(active.tagName);
    const fullH = window.innerHeight;
    const vvH = vv ? vv.height : fullH;
    const vvTop = vv ? vv.offsetTop : 0;

    // 只有当 visualViewport 明显小于 window.innerHeight 时，才说明 WebView 自己缩小了视口
    const webviewShrunk = (fullH - vvH) > 120;
    const kbOpen = isInputFocused || webviewShrunk || nativeKbHeight > 0;

    if (kbOpen) {
      const targetH = webviewShrunk
        ? vvH
        : Math.max(220, fullH - (nativeKbHeight || getFallbackKbHeight()));

      // 防止外层容器上推或露出 body 的 #1a1a1c 黑底
      const bg = getComputedStyle(screen).backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        document.documentElement.style.setProperty('background-color', bg, 'important');
        document.body.style.setProperty('background-color', bg, 'important');
      }

      screen.style.setProperty('position', 'fixed', 'important');
      screen.style.setProperty('top', vvTop + 'px', 'important');
      screen.style.setProperty('left', '0px', 'important');
      screen.style.setProperty('right', '0px', 'important');
      screen.style.setProperty('bottom', 'auto', 'important');
      screen.style.setProperty('height', targetH + 'px', 'important');
      screen.style.setProperty('max-height', targetH + 'px', 'important');
      screen.style.setProperty('transform', 'none', 'important');
      screen.style.setProperty('padding-bottom', '0px', 'important');
      screen.style.setProperty('margin-bottom', '0px', 'important');
      screen.style.setProperty('display', 'flex', 'important');
      screen.style.setProperty('flex-direction', 'column', 'important');
      screen.style.setProperty('overflow', 'hidden', 'important');

      area.style.setProperty('flex', '1 1 0%', 'important');
      area.style.setProperty('min-height', '40px', 'important');
      area.style.setProperty('height', 'auto', 'important');
      area.style.setProperty('overflow-y', 'auto', 'important');

      // 去掉输入栏自身在键盘弹出时的底部安全区留白
      const inputBar = area.nextElementSibling;
      if (inputBar) {
        inputBar.style.setProperty('padding-bottom', '6px', 'important');
        inputBar.style.setProperty('margin-bottom', '0px', 'important');
        inputBar.style.setProperty('flex-shrink', '0', 'important');
      }

      window.scrollTo(0, 0);
      area.scrollTop = area.scrollHeight;
    } else {
      document.documentElement.style.removeProperty('background-color');
      document.body.style.removeProperty('background-color');
      ['position', 'top', 'left', 'right', 'bottom', 'height', 'max-height', 'transform', 'padding-bottom', 'margin-bottom', 'display', 'flex-direction', 'overflow']
        .forEach(p => screen.style.removeProperty(p));
      ['flex', 'min-height', 'height', 'overflow-y'].forEach(p => area.style.removeProperty(p));
      const inputBar = area.nextElementSibling;
      if (inputBar) {
        ['padding-bottom', 'margin-bottom', 'flex-shrink'].forEach(p => inputBar.style.removeProperty(p));
      }
    }
  }

  // 1. 接入 Capacitor 原生 Keyboard 插件（.ipa 打包后的真实键盘高度来源）
  function bindCapacitorKeyboard() {
    const kbPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Keyboard;
    if (!kbPlugin || kbPlugin.__extBound) return;
    kbPlugin.__extBound = true;
    kbPlugin.addListener('keyboardWillShow', info => {
      if (info && info.keyboardHeight > 0) nativeKbHeight = info.keyboardHeight;
      fixChatKeyboard();
    });
    kbPlugin.addListener('keyboardDidShow', info => {
      if (info && info.keyboardHeight > 0) nativeKbHeight = info.keyboardHeight;
      fixChatKeyboard();
    });
    kbPlugin.addListener('keyboardWillHide', () => {
      nativeKbHeight = 0;
      fixChatKeyboard();
    });
    kbPlugin.addListener('keyboardDidHide', () => {
      nativeKbHeight = 0;
      fixChatKeyboard();
    });
  }
  bindCapacitorKeyboard();
  setTimeout(bindCapacitorKeyboard, 800);

  // 2. 兼容标准 window 键盘事件与 visualViewport
  ['keyboardWillShow', 'keyboardDidShow'].forEach(ev => {
    window.addEventListener(ev, e => {
      if (e && e.keyboardHeight > 0) nativeKbHeight = e.keyboardHeight;
      fixChatKeyboard();
    });
  });
  ['keyboardWillHide', 'keyboardDidHide'].forEach(ev => {
    window.addEventListener(ev, () => {
      nativeKbHeight = 0;
      fixChatKeyboard();
    });
  });

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fixChatKeyboard);
    window.visualViewport.addEventListener('scroll', fixChatKeyboard);
  }
  document.addEventListener('focusin', () => {
    bindCapacitorKeyboard();
    setTimeout(fixChatKeyboard, 40);
    setTimeout(fixChatKeyboard, 180);
  });
  document.addEventListener('focusout', () => setTimeout(() => {
    nativeKbHeight = 0;
    fixChatKeyboard();
  }, 120));
})();
</script>\n</body>`);

console.log('修补完成');
