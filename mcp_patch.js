// 构建时追加：小手机接 MCP（更多 › MCP 管理页 + 聊天设置里每个角色单独开关 + 角色用 @@MCP|工具|{参数}@@ 调用工具）
// 必须排在 fix_patch / call_flex_patch 之后。必要锚点找不到就让构建失败。
const fs = require('fs');
const path = require('path');
const WWW = 'www';
const rd = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
function edit(file, from, to, all) {
  const p = path.join(WWW, file);
  if (!fs.existsSync(p)) throw new Error('修补失败：文件不存在 ' + file);
  const s = rd(p);
  if (!s.includes(from)) throw new Error('修补失败：' + file + ' ← ' + from.slice(0, 80));
  fs.writeFileSync(p, all ? s.split(from).join(to) : s.replace(from, () => to));
}

// 1. 拷贝
fs.mkdirSync(path.join(WWW, 'js/modules'), { recursive: true });
fs.mkdirSync(path.join(WWW, 'css/modules'), { recursive: true });
fs.copyFileSync('mcp.js', path.join(WWW, 'js/modules/mcp.js'));
fs.copyFileSync('mcp.css', path.join(WWW, 'css/modules/mcp.css'));

// 2. index.html
{
  const p = path.join(WWW, 'index.html');
  let html = rd(p);
  if (!html.includes('css/modules/mcp.css')) html = html.replace(/<\/head>/i, () => '<link rel="stylesheet" href="css/modules/mcp.css">\n</head>');
  if (!html.includes('js/modules/mcp.js')) {
    const re = /<script\b[^>]*\bsrc\s*=\s*["']js\/main\.js[^"']*["'][^>]*>\s*<\/script>/i;
    if (!re.test(html)) throw new Error('index.html 里找不到 js/main.js 的 script 标签');
    html = html.replace(re, m => '<script src="js/modules/mcp.js"></script>\n' + m);
  }
  fs.writeFileSync(p, html, 'utf8');
}

// 3. 数据：mcpServers 进存档 / 备份
edit('js/db.js', "'offlineTheaterPresets'\n];", "'offlineTheaterPresets', 'mcpServers'\n];");
edit('js/db.js', "offlineTheaterPresets: []\n        };", "offlineTheaterPresets: [],\n            mcpServers: []\n        };");
edit('js/modules/storage.js', "'offlineTheaterPresets'", "'offlineTheaterPresets', 'mcpServers'", true);

// 4. 拦截 AI 回复里的 @@MCP|…@@（必须在消息被按 [ ] 切分之前，否则 JSON 里的 [ ] 会把参数切碎）
edit('js/modules/chat_ai.js',
  "        let messagesToProcess = getMixedContent(fullResponse)",
  "        if (typeof window.mcpHandleReply === 'function') { try { fullResponse = window.mcpHandleReply(chat, fullResponse, targetChatId, targetChatType); } catch (e) { console.error('[MCP]', e); } }\n        let messagesToProcess = getMixedContent(fullResponse)");

// 5. 聊天设置：每个角色一个开关
const block = `<div class="kkt-group kkt-cluster">
                            <div class="kkt-item">
                                <div class="kkt-item-label">MCP 工具</div>
                                <div class="kkt-item-control">
                                    <label class="kkt-switch">
                                        <input type="checkbox" id="setting-mcp-enabled">
                                        <span class="kkt-slider"></span>
                                    </label>
                                </div>
                            </div>
                            <div class="kkt-subhint" style="font-size:11px; color:#aaa; line-height:1.5;">开启后，TA 在需要时可以调用「更多 › MCP」里添加的工具（搜索、查询等），结果会融进 TA 的回复里。</div>
                        </div>

                        `;
edit('js/modules/chat_settings_html.js', '<!-- 互动功能控制中心 -->', block + '<!-- 互动功能控制中心 -->');
{
  const sp = path.join(WWW, 'js/modules/settings_chat.js');
  const s = rd(sp);
  const key = "const exclusiveApiSwitch = document.getElementById('setting-exclusive-api-enabled');";
  const idx = []; let at = -1;
  while ((at = s.indexOf(key, at + 1)) >= 0) idx.push(at);
  if (idx.length !== 3) throw new Error('修补失败：settings_chat.js 锚点出现 ' + idx.length + ' 次，预期 3 次');
  const load = "const mcpSwitch = document.getElementById('setting-mcp-enabled');\n        if (mcpSwitch) mcpSwitch.checked = !!e.mcpEnabled;\n\n        ";
  const save = "e.mcpEnabled = document.getElementById('setting-mcp-enabled')?.checked || false;\n        ";
  fs.writeFileSync(sp, s.slice(0, idx[1]) + load + s.slice(idx[1], idx[2]) + save + s.slice(idx[2]));
}
console.log('mcp_patch 完成');
