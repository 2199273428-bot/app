// 构建时追加：AI 只在文字里说「接电话」却没发通话指令 → 自动弹来电界面。锚点找不到就让构建失败。
const fs = require('fs');
const CA = 'www/js/modules/chat_ai.js';
function edit(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!s.includes(from)) throw new Error('修补失败：' + file + ' ' + from);
  fs.writeFileSync(file, s.split(from).join(to));
}
// 每条 AI 消息处理到通话指令检测前，先看看是不是「嘴上说要打电话」
edit(CA, '// --- 视频/语音通话邀请检测 ---',
  "try { window.__callIntentCheck && window.__callIntentCheck(item, chat, targetChatId, targetChatType); } catch (e) { }\n            // --- 视频/语音通话邀请检测 ---");
// 记下真正的通话指令时间，兜底逻辑据此避免重复响铃
// fix_patch.js 会先把它改成 receiveCall(type, targetChatId)，所以两种写法都要认
{
  const s = fs.readFileSync(CA, 'utf8');
  const re = /window\.VideoCallModule\.receiveCall\(type(?:, targetChatId)?\);/;
  if (!re.test(s)) throw new Error('修补失败：' + CA + ' ' + re);
  fs.writeFileSync(CA, s.replace(re, m => 'window.__callInviteAt = Date.now(); ' + m));
}
fs.appendFileSync(CA, '\n' + fs.readFileSync('call_intent.js', 'utf8') + '\n');
console.log('call_intent_patch 完成');
