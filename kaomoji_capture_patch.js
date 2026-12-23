// 两个修复（构建时打补丁）：
// 1) 双语聊天模式下，颜文字（♡(.◜ω◝.)♡、ー(´▽`)ﾉ 之类）被当成「原文(译文)」拆开，只剩 ♡ 之类
//    原因：兜底规则会把消息里「最后一对括号」当译文。现在要求：括号必须在消息末尾、括号里有中文、括号前有外语文字。
// 2) 捕获 → 生成截图 一直转圈：html2canvas 默认会把整个 App 克隆一遍（所有聊天记录/自定义 CSS/图片），
//    长消息还会超出 iOS 画布面积上限。现在只克隆临时容器、按高度自动降清晰度、40 秒超时给出提示。
const fs = require('fs');
const path = require('path');
const WWW = 'www';
const rd = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

function edit(file, from, to) {
  const p = path.join(WWW, file);
  if (!fs.existsSync(p)) throw new Error('修补失败：文件不存在 ' + file);
  const s = rd(p);
  if (s.split(from).length !== 2) throw new Error('修补失败（锚点出现 ' + (s.split(from).length - 1) + ' 次）：' + file + ' ← ' + from.slice(0, 70));
  fs.writeFileSync(p, s.replace(from, () => to));
}

// ---------- 1. 颜文字不再被当成双语 ----------
// 判断函数：真正的「外语(中文译文)」才算
fs.appendFileSync(path.join(WWW, 'js/modules/chat_render.js'), `

// 括号里的内容是不是「译文」：括号里要有中文；括号前要有非汉字的文字（外语）。颜文字 (´▽\`) (.◜ω◝.) 之类都不算
window.__isParenTranslation = function (foreignText, chineseText) {
    try {
        if (!/\\p{Script=Han}/u.test(chineseText || '')) return false;
        var rest = String(foreignText || '').replace(/\\p{Script=Han}/gu, '');
        return /\\p{L}/u.test(rest);
    } catch (e) { return false; }
};
`);

// 聊天气泡（含群聊）：括号必须在消息末尾，且通过上面的判断
edit('js/modules/chat_render.js',
  "                if (lastCloseParen > -1) {\n                    const lastOpenParen = Math.max(",
  "                if (lastCloseParen > -1 && lastCloseParen === mainText.length - 1) {\n                    const lastOpenParen = Math.max(");
edit('js/modules/chat_render.js',
  "                        const foreignText = mainText.substring(0, lastOpenParen).trim();\n                        if (foreignText && chineseText) {",
  "                        const foreignText = mainText.substring(0, lastOpenParen).trim();\n                        if (foreignText && chineseText && window.__isParenTranslation(foreignText, chineseText)) {");

// 视频通话里的双语语音：同样的规则
edit('js/modules/video_call.js',
  "                if (parenMatch) {\n                    displayContent = parenMatch[1];",
  "                if (parenMatch && window.__isParenTranslation && window.__isParenTranslation(parenMatch[1], parenMatch[2])) {\n                    displayContent = parenMatch[1];");

// ---------- 2. 生成截图不再卡死 ----------
edit('js/modules/chat_ops.js',
  `        const canvas = await html2canvas(tempContainer, {
            useCORS: true, // 允许跨域图片
            scale: 2, // 提高清晰度
            backgroundColor: null // 透明背景
        });`,
  `        if (typeof html2canvas === 'undefined') throw new Error('截图组件没加载出来，请检查网络后重试');
        const capW = tempContainer.offsetWidth || 440, capH = tempContainer.offsetHeight || 800;
        // iOS 的画布面积有上限（约 1677 万像素），选得太长会一直转圈：按高度自动降低清晰度
        const MAX_AREA = 12000000;
        let capScale = Math.min(2, window.devicePixelRatio || 2);
        if (capW * capH * capScale * capScale > MAX_AREA) capScale = Math.max(0.3, Math.sqrt(MAX_AREA / (capW * capH)));
        const canvas = await Promise.race([
            html2canvas(tempContainer, {
                useCORS: true, // 允许跨域图片
                scale: capScale,
                backgroundColor: null, // 透明背景
                logging: false,
                imageTimeout: 8000,
                // 只克隆临时容器：否则 html2canvas 会把整个 App（全部聊天记录、自定义 CSS、图片）复制一遍，手机上会卡死
                ignoreElements: function (el) {
                    return el.parentNode === document.body && el !== tempContainer && el.tagName !== 'STYLE' && el.tagName !== 'LINK';
                }
            }),
            new Promise(function (_, reject) { setTimeout(function () { reject(new Error('截图超时，选少一点消息再试')); }, 40000); })
        ]);`);
edit('js/modules/chat_ops.js',
  "        showToast('截图生成失败，请重试');",
  "        showToast(error && error.message && /超时|组件/.test(error.message) ? error.message : '截图生成失败，请重试');");

console.log('kaomoji_capture_patch 完成');
