// 点击消息里的「引用块」→ 弹出「定位到原文位置」→ 点它跳到原消息（原文再早也会自动加载历史）。
// 构建时由 fix_patch.js 追加到 www/js/chat.js 末尾，不改动任何原有逻辑；输入框上方的引用预览条完全不受影响。
(function () {
  if (window.__quoteJumpInited) return;
  window.__quoteJumpInited = true;

  var tip = null, tipTimer = null, touchAt = 0, tipShownAt = 0;

  // ---------- 样式 ----------
  var st = document.createElement('style');
  st.textContent =
    '.qj-tip{position:fixed;z-index:2147483000;padding:11px 20px;border-radius:14px;background:#fff;color:#111;font-size:16px;line-height:1.2;white-space:nowrap;' +
    'box-shadow:0 6px 24px rgba(0,0,0,.16),0 0 0 1px rgba(0,0,0,.05);cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;}' +
    '.qj-tip::after{content:"";position:absolute;left:var(--qj-arrow,50%);width:14px;height:14px;background:inherit;transform:translateX(-50%) rotate(45deg);border-radius:3px;}' +
    '.qj-tip.qj-up::after{bottom:-6px;box-shadow:2px 2px 4px rgba(0,0,0,.06);}' +
    '.qj-tip.qj-down::after{top:-6px;box-shadow:-2px -2px 4px rgba(0,0,0,.06);}' +
    'body.dark .qj-tip,html[data-ui="dark"] .qj-tip{background:#2c2c2e;color:#f2f2f7;}' +
    '.message-wrapper.qj-flash{animation:qjFlash 2.6s ease-out 1;}' +
    '@keyframes qjFlash{0%,55%{background-color:rgba(150,150,155,.20);}100%{background-color:rgba(150,150,155,0);}}';
  document.head.appendChild(st);

  // ---------- 工具 ----------
  function getChat() {
    try {
      return (currentChatType === 'private')
        ? db.characters.find(function (c) { return c.id === currentChatId; })
        : db.groups.find(function (g) { return g.id === currentChatId; });
    } catch (e) { return null; }
  }
  function toast(t) { try { if (typeof showToast === 'function') showToast(t); } catch (e) {} }
  function area() { return document.getElementById('message-area'); }
  function findWrapper(id) {
    var a = area(); if (!a) return null;
    var list = a.querySelectorAll('.message-wrapper[data-id]');
    for (var i = 0; i < list.length; i++) if (list[i].dataset.id === String(id)) return list[i];
    return null;
  }

  // 找到被引用消息在 history 里的下标：优先用 messageId；老数据没有就按文字往前找
  function resolveTargetIndex(chat, msg) {
    var q = msg && msg.quote; if (!q) return -1;
    var id = q.messageId || q.id;
    if (id) {
      for (var i = chat.history.length - 1; i >= 0; i--) if (chat.history[i] && chat.history[i].id === id) return i;
    }
    var text = String(q.content || '').replace(/\s+/g, '').slice(0, 20);
    if (!text) return -1;
    var self = -1;
    for (var s = chat.history.length - 1; s >= 0; s--) if (chat.history[s] && chat.history[s].id === msg.id) { self = s; break; }
    for (var k = (self >= 0 ? self : chat.history.length) - 1; k >= 0; k--) {
      var h = chat.history[k]; if (!h) continue;
      var c = String(h.content || '').replace(/<[^>]+>/g, '').replace(/\s+/g, '');
      if (c.indexOf(text) >= 0) return k;
    }
    return -1;
  }

  // ---------- 提示气泡 ----------
  function hideTip() {
    clearTimeout(tipTimer);
    if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
    tip = null;
  }
  function showTip(quoteEl, wrapperId) {
    hideTip();
    tip = document.createElement('div');
    tip.className = 'qj-tip';
    tip.textContent = '定位到原文位置';
    tip.dataset.msgId = wrapperId;
    document.body.appendChild(tip);

    var r = quoteEl.getBoundingClientRect();
    var tw = tip.offsetWidth, th = tip.offsetHeight, vw = window.innerWidth;
    var cx = r.left + r.width / 2;
    var left = Math.min(Math.max(8, cx - tw / 2), vw - tw - 8);
    var up = r.top - th - 12 > 70;          // 上面放得下（避开顶栏）就放上面，否则放下面
    tip.classList.add(up ? 'qj-up' : 'qj-down');
    tip.style.left = left + 'px';
    tip.style.top = (up ? r.top - th - 10 : r.bottom + 10) + 'px';
    tip.style.setProperty('--qj-arrow', Math.min(Math.max(18, cx - left), tw - 18) + 'px');
    tipShownAt = Date.now();
    tipTimer = setTimeout(hideTip, 4000);
  }

  // ---------- 跳转 ----------
  function flash(el) {
    el.classList.remove('qj-flash'); void el.offsetWidth; el.classList.add('qj-flash');
    setTimeout(function () { el.classList.remove('qj-flash'); }, 2800);
  }
  function jumpToMessage(msgWrapperId) {
    var chat = getChat(); if (!chat || !chat.history) return;
    var msg = null;
    for (var i = chat.history.length - 1; i >= 0; i--) if (chat.history[i] && chat.history[i].id === msgWrapperId) { msg = chat.history[i]; break; }
    if (!msg) return;
    var idx = resolveTargetIndex(chat, msg);
    if (idx < 0) { toast('找不到原消息（可能已被删除）'); return; }
    var targetId = chat.history[idx].id;
    var a = area(); if (!a) return;

    var el = findWrapper(targetId), smooth = true;
    if (!el) {
      // 原文还没加载：把历史页一页页加载到包含它为止（和点「加载更早的消息」是同一套逻辑）
      var pageSize = (typeof MESSAGES_PER_PAGE !== 'undefined') ? MESSAGES_PER_PAGE : 20;
      var need = Math.ceil((chat.history.length - idx) / pageSize);
      a.style.scrollBehavior = 'auto';
      currentPage = 1; renderMessages(false, false);
      while (currentPage < need) { currentPage++; renderMessages(true, false); }
      el = findWrapper(targetId); smooth = false;
    }
    if (!el) { a.style.scrollBehavior = ''; toast('这条原消息已不在聊天里显示'); return; }

    el.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    flash(el);
    if (!smooth) setTimeout(function () { a.style.scrollBehavior = ''; }, 60);
  }

  // ---------- 事件（挂在 document 上，不依赖聊天页何时初始化） ----------
  document.addEventListener('touchstart', function () { touchAt = Date.now(); }, true);

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    // 点提示气泡：跳转
    var tipEl = t.closest('.qj-tip');
    if (tipEl) {
      e.stopPropagation(); e.preventDefault();
      var id = tipEl.dataset.msgId; hideTip(); jumpToMessage(id);
      return;
    }

    var q = t.closest('#message-area .quoted-message');
    if (!q) { if (tip) hideTip(); return; }
    if (typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode) return;   // 多选模式保持原样
    if (touchAt && Date.now() - touchAt > 450) { touchAt = 0; return; }              // 长按弹菜单后松手那一下，不算点击
    var w = q.closest('.message-wrapper[data-id]'); if (!w) return;

    e.stopPropagation(); e.preventDefault();
    if (tip && tip.dataset.msgId === w.dataset.id) { hideTip(); return; }
    showTip(q, w.dataset.id);
  }, true);

  document.addEventListener('scroll', function (e) {
    if (tip && e.target && e.target.id === 'message-area' && Date.now() - tipShownAt > 350) hideTip();
  }, true);
})();
