// 构建时追加：时间戳要和「真正显示着的上一条消息」比较。
// 开启「隐藏时间提示」后，“距离上次聊天…”会存成隐藏消息 msg_context_timesense_*（调试关闭时不画出来），
// 但它仍紧挨在你的消息前面、只差 2 毫秒，实时渲染时把它当「上一条」，时间戳就永远不出，退出再进整页重绘才出现。
// 修法：找「上一条」时，跳过没画出来的隐藏时间提示。必须在 fix_patch.js 之后运行（它已经把倒数第二条改成了「真正的上一条」）。
const fs = require('fs');
const F = 'www/js/modules/chat_render.js';
let s = fs.readFileSync(F, 'utf8');
const RE = /(?:const __ix = history\.lastIndexOf\(message\); )?const prevMsg = (?:history\[history\.length - 2\]|__ix > 0 \? history\[__ix - 1\] : history\[history\.length - 2\]);/g;
const n = (s.match(RE) || []).length;
if (!n) throw new Error('修补失败：' + F + ' 找不到时间戳判断里的 const prevMsg');
s = s.replace(RE, 'const prevMsg = window.__tgPrev(history, message);');
s += `

// 时间戳要比较的「上一条」：隐藏的时间提示（msg_context_timesense_）没画出来时跳过它（见 time_gap_divider_patch.js）
window.__tgPrev = function (history, message) {
    const ix = history.lastIndexOf(message);
    const fallback = ix > 0 ? ix - 1 : history.length - 2;
    let k = fallback;
    const area = document.getElementById('message-area');
    while (k >= 0) {
        const p = history[k];
        if (p && /^msg_context_timesense_/.test(p.id || '') && !(area && area.querySelector('.message-wrapper[data-id="' + p.id + '"]'))) { k--; continue; }
        break;
    }
    return history[k >= 0 ? k : fallback];
};
`;
fs.writeFileSync(F, s);
console.log('time_gap_divider_patch 完成，替换了 ' + n + ' 处');
