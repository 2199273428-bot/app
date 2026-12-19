// 构建时追加：「您关注的 XXX 发布了新动态」里的名字，按 备注 → 网名 → 真名 的顺序取。
// AI 在动态指令里写的多半是角色真名；这里只改提示文字，动态本身存的 author 不动（动态页还要靠它匹配）。
// 必须在 fix_patch.js 之后运行。
const fs = require('fs');
const F = 'www/js/modules/chat_ai.js';
let s = fs.readFileSync(F, 'utf8');
const RE = /\[system-display:您关注的 \$\{author\} 发布了新动态\]/g;
const n = (s.match(RE) || []).length;
if (!n) throw new Error('修补失败：' + F + ' 找不到「您关注的 ${author} 发布了新动态」');
s = s.replace(RE, () => '[system-display:您关注的 ${window.__momentDisplayName(author, chat)} 发布了新动态]');
s += `

// 动态提示里显示的名字：备注 → 网名 → 真名（见 moment_notice_name_patch.js）
window.__momentDisplayName = function (author, chat) {
    try {
        const a = String(author || '').trim();
        if (!a || typeof db === 'undefined' || !Array.isArray(db.characters)) return author;
        const hit = x => x && [x.realName, x.name, x.remarkName].some(v => v && String(v).trim() === a);
        const c = (chat && hit(chat)) ? chat : db.characters.find(hit);
        if (!c) return author;                                   // 不是通讯录里的角色（路人、NPC）：原样显示
        const pick = v => (v && String(v).trim()) || '';
        return pick(c.remarkName) || pick(c.name) || pick(c.realName) || author;
    } catch (e) { return author; }
};
`;
fs.writeFileSync(F, s);
console.log('moment_notice_name_patch 完成，替换了 ' + n + ' 处');
