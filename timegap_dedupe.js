// 「距离上次聊天已经过去 X」重复提示的兜底去重（不管是哪段补丁插进去的）。
// 1) 每次往聊天里加消息后：紧贴在这条消息前面的提示如果不止一条，只留第一条（历史记录和界面都删）。
// 2) 启动时：把已经存进聊天记录里的相邻重复提示清掉一次。
(function () {
  const isNote = m => m && (/^msg_(?:visual|context)_timesense_/.test(m.id || '') || /^\s*\[system(?:-display)?[:：]\s*距离上次聊天/.test(String(m.content || '')));
  const norm = m => String(m.content || '').replace(/^\s*\[system(?:-display)?[:：]\s*/, '').replace(/\]\s*$/, '').trim();
  const cssId = s => String(s).replace(/["\\]/g, '\\$&');

  function dropFromDom(removed, keep) {
    try {
      removed.forEach(function (m) {
        const nodes = document.querySelectorAll('.message-wrapper[data-id="' + cssId(m.id) + '"]');
        let skip = keep && keep.id === m.id ? 1 : 0;            // 两条同 id：界面里留第一个节点
        Array.prototype.forEach.call(nodes, function (n) { if (skip > 0) { skip--; return; } n.remove(); });
      });
    } catch (e) { }
  }

  // 去掉 history 里 [from, to) 区间内的重复提示，返回被删的
  function dedupeRun(history, to) {
    let start = to;
    while (start > 0 && isNote(history[start - 1])) start--;
    if (to - start < 2) return [];
    const removed = [];
    const seen = new Set();
    for (let i = start; i < to; i++) {
      const key = norm(history[i]);
      if (seen.has(key)) { removed.push(history[i]); history.splice(i, 1); i--; to--; } else seen.add(key);
    }
    return removed;
  }

  function wrap() {
    const orig = window.addMessageBubble;
    if (typeof orig !== 'function' || orig.__tgDedupe) return false;
    const wrapped = function (message, chatId, chatType) {
      const ret = orig.apply(this, arguments);
      try {
        if (message && !isNote(message) && typeof db !== 'undefined') {
          const chat = chatType === 'group' ? (db.groups || []).find(c => c.id === chatId) : (db.characters || []).find(c => c.id === chatId);
          const idx = chat && Array.isArray(chat.history) ? chat.history.indexOf(message) : -1;
          if (idx > 1) {
            const removed = dedupeRun(chat.history, idx);
            if (removed.length) {
              const kept = chat.history.find(isNote);
              dropFromDom(removed, null);
              if (typeof saveData === 'function') saveData();
            }
          }
        }
      } catch (e) { console.warn('[time_gap_dedupe]', e); }
      return ret;
    };
    wrapped.__tgDedupe = true;
    window.addMessageBubble = wrapped;
    try { addMessageBubble = wrapped; } catch (e) { }
    return true;
  }

  function cleanStored() {
    try {
      if (typeof db === 'undefined' || !db) return false;
      let changed = false;
      (db.characters || []).concat(db.groups || []).forEach(function (c) {
        const h = c && c.history; if (!Array.isArray(h)) return;
        for (let i = 1; i < h.length; i++) {
          if (isNote(h[i]) && isNote(h[i - 1]) && norm(h[i]) === norm(h[i - 1])) { h.splice(i, 1); i--; changed = true; }
        }
      });
      if (changed && typeof saveData === 'function') saveData();
      return true;
    } catch (e) { return false; }
  }

  // 在所有其它补丁之后再包一层（保证是最外层）
  let tries = 0;
  (function boot() {
    const w = wrap();
    const c = (typeof db !== 'undefined' && db && Array.isArray(db.characters) && db.characters.length) ? cleanStored() : false;
    if ((!(w || (window.addMessageBubble && window.addMessageBubble.__tgDedupe)) || !c) && ++tries < 40) setTimeout(boot, 500);
  })();
  window.addEventListener('load', function () { setTimeout(wrap, 800); });
})();
