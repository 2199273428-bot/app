// 构建时追加：把 qqdffumu 里的「相遇」(线下见面剧情) 和「预设」(酒馆预设管理) 完整并进底包。
// - 相遇：入口在聊天「+」展开面板（同时进「自定义菜单」，见 build.yml 里的 PANEL_ONLY_LABELS）
// - 预设：入口在「更多」页（绘画工坊旁边），相遇里的「相遇设定 → 预设」读的就是它
// 必要的锚点找不到就让构建失败（和其它 *_patch.js 一样）；可选的锚点找不到只打印警告。
const fs = require('fs');
const path = require('path');

const WWW = 'www';
const optionalMisses = [];
// 底包里不少文件是 CRLF 换行：统一按 LF 读入再改（JS / HTML 对换行符不敏感）
const rd = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

// ---------- 1. 找到 qqdffumu 功能包的根目录 ----------
const marker = 'js/modules/offline_theater.js';
const hit = walk(process.env.QQ_SRC_DIR || 'temp_qq')
  .map(f => f.split(path.sep).join('/'))
  .find(f => f.endsWith('/' + marker));
if (!hit) throw new Error('找不到 qqdffumu 里的 ' + marker);
const QQ_ROOT = hit.slice(0, hit.length - marker.length - 1);
console.log('qqd 根目录:', QQ_ROOT);

function copyFromQQ(rel) {
  const src = path.join(QQ_ROOT, rel);
  if (!fs.existsSync(src)) throw new Error('qqd 里缺少文件：' + rel);
  const dst = path.join(WWW, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function edit(file, from, to, opt) {
  const p = path.join(WWW, file);
  if (!fs.existsSync(p)) {
    if (opt) { optionalMisses.push(file + '（文件不存在）'); return false; }
    throw new Error('修补失败：文件不存在 ' + file);
  }
  const s = rd(p);
  if (!s.includes(from)) {
    if (opt) { optionalMisses.push(file + ' ← ' + from.slice(0, 50).replace(/\n/g, '\\n')); return false; }
    throw new Error('修补失败：' + file + ' ← ' + from.slice(0, 80));
  }
  fs.writeFileSync(p, s.replace(from, () => to));
  return true;
}

// ---------- 2. 拷贝相遇 + 预设的完整文件 ----------
[
  'js/modules/offline_theater.js',   // 相遇本体
  'js/modules/ot_paint.js',          // 相遇：画这一幕
  'js/modules/float_dock.js',        // 悬浮收纳坞（相遇小窗 / 小游戏 / 番外共用）
  'js/modules/css_zoom_editor.js',   // 相遇 CSS 放大编辑
  'js/modules/tavern_presets.js',    // 预设：酒馆预设统一管理
  'js/modules/st_unlock.js',         // 酒馆认证（比底包多一个 requireStUnlock：导入预设要用，认证算法不变）
  'css/modules/offline_theater.css',
  'css/modules/tavern_presets.css'
].forEach(copyFromQQ);

// 相遇入口按钮：主流程偶尔早于聊天面板创建，补一个短时重试，避免按钮没挂上
fs.appendFileSync(path.join(WWW, 'js/modules/offline_theater.js'), `
;(function () {
    var tries = 0;
    var timer = setInterval(function () {
        try {
            if (document.getElementById('offline-theater-btn') || ++tries > 40) { clearInterval(timer); return; }
            if (document.querySelector('#chat-expansion-panel .expansion-grid') && typeof window.setupOfflineTheaterFeature === 'function' && window.currentChatType !== 'group') window.setupOfflineTheaterFeature();
        } catch (e) { clearInterval(timer); }
    }, 500);
})();
`);

// ---------- 3. index.html：样式 + 脚本 ----------
{
  const p = path.join(WWW, 'index.html');
  let html = rd(p);
  if (!html.includes('offline_theater.css')) {
    const links = '<link rel="stylesheet" href="css/modules/offline_theater.css">\n<link rel="stylesheet" href="css/modules/tavern_presets.css">\n';
    if (!/<\/head>/i.test(html)) throw new Error('index.html 缺少 </head>');
    html = html.replace(/<\/head>/i, () => links + '</head>');
  }
  if (!html.includes('offline_theater.js')) {
    const scripts = [
      'js/modules/float_dock.js', 'js/modules/css_zoom_editor.js', 'js/modules/ot_paint.js',
      'js/modules/offline_theater.js', 'js/modules/tavern_presets.js'
    ].map(s => '<script src="' + s + '"></script>').join('\n') + '\n';
    const re = /<script\b[^>]*\bsrc\s*=\s*["']js\/main\.js[^"']*["'][^>]*>\s*<\/script>/i;
    if (!re.test(html)) throw new Error('index.html 里找不到 js/main.js 的 script 标签');
    html = html.replace(re, m => scripts + m);
  }
  fs.writeFileSync(p, html, 'utf8');
}

// ---------- 4. 初始化：main.js 里挂上相遇入口 ----------
// 锚点用 setupPeekFeature 那一行（和 setupExtrasFeature 一样放在聊天面板建好之后）
{
  const p = path.join(WWW, 'js/main.js');
  let s = rd(p);
  const call = "\n    if (typeof setupOfflineTheaterFeature === 'function') { try { setupOfflineTheaterFeature(); } catch (e) { console.error('setupOfflineTheaterFeature failed:', e); } }";
  const m = s.match(/try \{ setupPeekFeature\(\); \} catch ?\(e\) \{[^\n]*\n/);
  if (!m) throw new Error('修补失败：main.js 找不到 setupPeekFeature');
  if (!s.includes('setupOfflineTheaterFeature')) s = s.replace(m[0], () => m[0].replace(/\n$/, '') + call + '\n');
  fs.writeFileSync(p, s);
}

// ---------- 5. 数据：相遇 CSS / CSS 预设 / 酒馆预设要进数据库、备份、导入导出 ----------
{
  const KEYS = ["'offlineTheaterCss'", "'offlineTheaterCssPresets'", "'offlineTheaterPresets'"];
  // db.js：全局设置键列表 + 默认值
  edit('js/db.js', "'stUnlocked'\n];", "'stUnlocked', " + KEYS.join(', ') + "\n];");
  edit('js/db.js', 'stUnlocked: false\n        };', "stUnlocked: false,\n            offlineTheaterCss: '',\n            offlineTheaterCssPresets: [],\n            offlineTheaterPresets: []\n        };");
  // storage.js：备份 / 导出 / 导入各有一份键列表
  const sp = path.join(WWW, 'js/modules/storage.js');
  let st = rd(sp);
  const from = "'backupReminderSettings', 'stUnlocked'";
  const n = st.split(from).length - 1;
  if (n < 1) throw new Error('修补失败：storage.js 找不到键列表');
  st = st.split(from).join(from + ', ' + KEYS.join(', '));
  fs.writeFileSync(sp, st);
  console.log('storage.js 键列表已更新 ×' + n);
}
// db.js 里如果还有 db 对象的默认字段声明（空库时的初始值）
edit('js/db.js', 'backupReminderSettings: {', "offlineTheaterCss: '',\n    offlineTheaterCssPresets: [],\n    offlineTheaterPresets: [],\n    backupReminderSettings: {", true);

// ---------- 6. 请求可取消：相遇「取消生成」要把 signal 传给 fetch ----------
{
  const f = 'js/utils.js';
  const p = path.join(WWW, f);
  let s = rd(p);
  if (!/async function fetchAiResponse\([^)]*signal/.test(s)) {
    s = s.replace('async function fetchAiResponse(settings, requestBody, headers, endpoint, forceStream = false) {',
      'async function fetchAiResponse(settings, requestBody, headers, endpoint, forceStream = false, signal = undefined) {');
    const i = s.indexOf('async function fetchAiResponse(');
    const j = s.indexOf('body: JSON.stringify(requestBody)', i);
    if (i < 0 || j < 0) throw new Error('修补失败：utils.js fetchAiResponse');
    const k = j + 'body: JSON.stringify(requestBody)'.length;
    s = s.slice(0, k) + ',\n        ...(signal ? { signal } : {})' + s.slice(k);
    fs.writeFileSync(p, s);
  }
}

// ---------- 7. 线上聊天读取「相遇里确认带回线上的共同经历」 ----------
edit('js/modules/chat_ai_prompt.js',
  "<剧情记忆>\\n这是你需要长期记住的、我们之间发生过的往事背景：\\n${favoritedJournals}\\n</剧情记忆>\\n\\n`;\n        }\n",
  "<剧情记忆>\\n这是你需要长期记住的、我们之间发生过的往事背景：\\n${favoritedJournals}\\n</剧情记忆>\\n\\n`;\n        }\n\n" +
  "        const offlineTheaterMemories = (character.offlineTheaterMemories || []).filter(m => m && m.content).map(m => m.content).join('\\n\\n---\\n\\n');\n" +
  "        if (offlineTheaterMemories) {\n" +
  "            prompt += `<相遇共同经历>\\n以下是我们在相遇剧情中确认带回线上、需要延续的共同经历：\\n${offlineTheaterMemories}\\n</相遇共同经历>\\n\\n`;\n" +
  "        }\n", true);
edit('js/group_chat.js',
  "prompt += `【群聊重要回忆/总结】\\n这是你需要记住的群聊往事背景：\\n${favoritedJournals}\\n\\n`;\n    }\n",
  "prompt += `【群聊重要回忆/总结】\\n这是你需要记住的群聊往事背景：\\n${favoritedJournals}\\n\\n`;\n    }\n\n" +
  "    const offlineTheaterMemories = (group.offlineTheaterMemories || []).filter(m => m && m.content).map(m => m.content).join('\\n\\n---\\n\\n');\n" +
  "    if (offlineTheaterMemories) {\n" +
  "        prompt += '<相遇共同经历>\\n以下是我们在相遇剧情中确认带回线上的群体共同经历：\\n' + offlineTheaterMemories + '\\n</相遇共同经历>\\n\\n';\n" +
  "    }\n", true);

// ---------- 8. 日记：相遇整理出的日记没有消息范围（range:null），底包日记页要容得下 ----------
edit('js/modules/journal.js', '.sort((a, b) => a.range.start - b.range.start);',
  '.sort((a, b) => ((a.range && a.range.start) || 0) - ((b.range && b.range.start) || 0));', true);
edit('js/modules/journal.js', 'const mergedStart = selectedJournals[0].range.start;',
  'const mergedStart = (selectedJournals[0].range || { start: 0 }).start;', true);
edit('js/modules/journal.js', 'const mergedEnd = selectedJournals[selectedJournals.length - 1].range.end;',
  'const mergedEnd = (selectedJournals[selectedJournals.length - 1].range || { end: 0 }).end;', true);
edit('js/modules/journal.js', '消息范围: ${journal.range.start}-${journal.range.end}`;',
  '${journal.offlineTheater ? "来自相遇" : (journal.range ? `消息范围: ${journal.range.start}-${journal.range.end}` : "导入")}`;', true);
edit('js/modules/journal.js', '<span class="journal-card-range">范围: ${journal.range.start}-${journal.range.end}</span>',
  '<span class="journal-card-range">${journal.offlineTheater ? \'相遇\' : (journal.range ? `范围: ${journal.range.start}-${journal.range.end}` : \'导入\')}</span>', true);

// ---------- 9. 聊天设置：悬浮收纳开关（相遇小窗 / 小游戏 / 番外 缩小后统一收进右侧收纳坞） ----------
{
  const qHtml = rd(path.join(QQ_ROOT, 'js/modules/chat_settings_html.js'));
  const a = qHtml.indexOf('<div class="kkt-group kkt-cluster">\n                            <div class="kkt-item">\n                                <div class="kkt-item-label">悬浮收纳</div>');
  const b = a < 0 ? -1 : qHtml.indexOf('<!-- 互动功能控制中心 -->', a);
  if (a < 0 || b < 0) {
    optionalMisses.push('chat_settings_html.js ← qqd 悬浮收纳设置块');
  } else {
    const block = qHtml.slice(a, b).trimEnd() + '\n\n                        ';
    edit('js/modules/chat_settings_html.js', '<!-- 互动功能控制中心 -->', block + '<!-- 互动功能控制中心 -->', true);
  }
  // 读取 / 保存（settings_chat.js 里 setting-exclusive-api-enabled 出现 3 次：绑定、读取、保存）
  const sp = path.join(WWW, 'js/modules/settings_chat.js');
  if (fs.existsSync(sp)) {
    const key = "const exclusiveApiSwitch = document.getElementById('setting-exclusive-api-enabled');";
    const s = rd(sp);
    const idx = []; let at = -1;
    while ((at = s.indexOf(key, at + 1)) >= 0) idx.push(at);
    if (idx.length === 3) {
      const load = "const floatDockSwitch = document.getElementById('setting-float-dock');\n        if (floatDockSwitch) floatDockSwitch.checked = !!e.floatDock;\n\n        ";
      const save = "e.floatDock = document.getElementById('setting-float-dock')?.checked || false;\n        ";
      const out = s.slice(0, idx[1]) + load + s.slice(idx[1], idx[2]) + save + s.slice(idx[2]);
      fs.writeFileSync(sp, out);
    } else optionalMisses.push('settings_chat.js ← 悬浮收纳读写（锚点出现 ' + idx.length + ' 次，预期 3 次）');
  }
}

if (optionalMisses.length) console.warn('⚠ 以下可选修补没找到锚点，已跳过：\n  - ' + optionalMisses.join('\n  - '));
console.log('meet_preset_patch 完成');
