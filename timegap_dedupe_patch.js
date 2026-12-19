// 构建时追加：把 timegap_dedupe.js 放到 index.html 末尾（最后加载，保证包在其它补丁最外层）
const fs = require('fs');
const f = 'www/index.html';
const s = fs.readFileSync(f, 'utf8');
if (!/<\/body>/i.test(s)) throw new Error('修补失败：' + f + ' 找不到 </body>');
const js = fs.readFileSync('timegap_dedupe.js', 'utf8');
fs.writeFileSync(f, s.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => '<script id="ext-timegap-dedupe">\n' + js + '\n</script>\n</body>'));
console.log('timegap_dedupe_patch 完成');
