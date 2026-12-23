// 构建时：删掉「更多」页里那个「日历」占位入口（点了只会提示"开发中"）。
// 聊天「+」面板里的共享日历是另一个功能，不受影响。
const fs = require('fs');
const p = 'www/index.html';
const html = fs.readFileSync(p, 'utf8');
const re = /[ \t]*<div class="menu-item" data-action="calendar">[\s\S]*?<span class="menu-item-label">日历<\/span>\s*<\/div>\s*\n/;
if (!re.test(html)) throw new Error('修补失败：index.html 里找不到「更多」页的日历入口');
fs.writeFileSync(p, html.replace(re, ''), 'utf8');
console.log('remove_more_calendar_patch 完成');
