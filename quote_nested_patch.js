// 构建时追加：AI 引用「语音 / 带方括号的消息」时，[角色引用“[xx的语音：…]”并回复：…] 里嵌着一层方括号，
// 原来的解析在第一个 ] 就截断，导致多出一条假语音、一条 [unknown的消息：”并回复：…] 和 ignored_fragment。
// 这里改成：引用格式按括号配对找结尾，并把引用内容里的方括号去掉。
const fs = require('fs');
function edit(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!from.test(s)) throw new Error('修补失败：' + file + ' ' + from);
  fs.writeFileSync(file, s.replace(from, to));
}
edit('www/js/utils.js',
  /if \(responseData\[i\] === '\['\) \{(\s*)const endBracket = responseData\.indexOf\('\]', i\);/,
  (m, sp) => `if (responseData[i] === '[') {${sp}let endBracket = responseData.indexOf(']', i);
            // 引用格式里嵌着 [ ]（引用语音等）：按括号配对找真正的结尾，并去掉引用内容里的方括号
            if (/^\\[[^\\[\\]]{0,40}?引用[“"]/.test(responseData.substr(i, 60))) {
                let depth = 0, close = -1;
                for (let k = i; k < responseData.length; k++) {
                    const ch = responseData[k];
                    if (ch === '[') depth++;
                    else if (ch === ']') { depth--; if (depth === 0) { close = k; break; } }
                }
                if (close > endBracket) {
                    const whole = responseData.substring(i, close + 1).replace(/^(\\[[^\\[\\]]*?引用[“"])([\\s\\S]*?)([”"]并回复：)/, (mm, a, q, b) =>
                        a + q.replace(/\\[[^\\[\\]]*?的语音[：:]\\s*([\\s\\S]*?)\\]/g, '语音：$1')
                              .replace(/\\[[^\\[\\]]*?的消息[：:]\\s*([\\s\\S]*?)\\]/g, '$1')
                              .replace(/[\\[\\]]/g, '') + b);
                    results.push({ type: 'text', content: whole });
                    i = close + 1;
                    continue;
                }
            }`);

// 提示词里再提醒一句（找不到锚点不报错，只是少一层保险）
try {
  const f = 'www/js/modules/chat_ai_prompt.js';
  const s = fs.readFileSync(f, 'utf8');
  const a = '这能让对话逻辑更清晰。';
  if (s.includes(a)) fs.writeFileSync(f, s.split(a).join(a + '引用语音、图片、表情包等非文字消息时，引用内容只写文字（如“叫爸爸”），不要带 [ ] 方括号。'));
  else console.log('提示：chat_ai_prompt.js 没找到引用规则锚点，已跳过提示词补充');
} catch (e) { console.log('提示：提示词补充已跳过', e.message); }
console.log('quote_nested_patch 完成');
