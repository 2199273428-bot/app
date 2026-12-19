// 构建时追加：插入「距离上次聊天已经过去 X」提示时，补上时间戳分隔线。
// 原因：聊天界面实时渲染时，用 history 倒数第二条当「上一条」比较时间；提示插进去后倒数第二条就是提示本身
// （只差 2 毫秒），所以不会出时间戳；退出再进是整段重新渲染，才会出来。
// 修法：插入提示的同时，按提示前面真正的上一条消息判断，补一条时间戳分隔线。必须在 fix_patch.js 之后运行。
const fs = require('fs');
function edit(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!from.test(s)) throw new Error('修补失败：' + file + ' ' + from);
  fs.writeFileSync(file, s.replace(from, to));
}
const HELPER = `
    // 在「时间间隔提示」前补一条时间戳分隔线（见 time_gap_divider_patch.js）
    window.__tgDivider = function (chat, noteIdx, chatId, ts) {
        try {
            const prev = chat && chat.history ? chat.history[noteIdx - 1] : null;
            const area = document.getElementById('message-area');
            if (!prev || !area || typeof currentChatId === 'undefined' || currentChatId !== chatId || typeof formatTimeDivider !== 'function') return;
            const el = document.createElement('div');
            el.className = 'message-wrapper system-notification time-divider';
            el.innerHTML = '<div class="system-notification-bubble" style="background-color: transparent; color: #999; font-size: 12px; padding: 2px 8px;">' + formatTimeDivider(ts) + '</div>';
            area.appendChild(el);
        } catch (e) { console.warn('[time_gap_divider]', e); }
    };`;
// 用户发消息时的提示（time_gap.js）
edit('www/js/modules/time_gap.js', /'use strict';/, m => m + HELPER);
const CALL = /(chat\.history\.splice\(idx, 0, note\);[^\n]*)(\r?\n\s*)(orig\.call\(window, note, chatId, chatType\);)/;
const REPL = (m, a, sp, c) => a + sp + 'window.__tgDivider && window.__tgDivider(chat, idx, chatId, note.timestamp);' + sp + c;
edit('www/js/modules/time_gap.js', CALL, REPL);
// AI 消息前的提示（fix_patch.js 追加到 chat_render.js 的那段）
edit('www/js/modules/chat_render.js', CALL, REPL);
console.log('time_gap_divider_patch 完成');
