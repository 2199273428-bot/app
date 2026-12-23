// 构建时打补丁：让 AI 打电话更灵活 —— 结合刚刚的聊天内容自己决定打不打、什么时候打，
// 不再一股脑地先说「快接电话」；文字兜底（AI 只说不发指令时自动响铃）收窄，减少误触发。
// 必须排在 fix_patch.js（写入通话规则）和 call_intent_patch.js（追加兜底脚本）之后。
const fs = require('fs');
const rd = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

// ---------- 1. 提示词：通话规则 ----------
{
  const f = 'www/js/modules/chat_ai_prompt.js';
  const s = rd(f);
  const start = s.indexOf('prompt += character.videoCallEnabled');
  const tailMark = "自己打给你。');";
  const tail = s.indexOf(tailMark, start);
  if (start < 0 || tail < 0) throw new Error('修补失败：chat_ai_prompt.js 找不到通话规则（fix_patch.js 先执行了吗？）');
  const end = tail + tailMark.length;
  const me = "' + character.myName + '";
  const ai = "' + character.realName + '";
  const rule = `prompt += character.videoCallEnabled
        ? ('\\n22. **打电话（由你结合刚刚的聊天内容自己决定，不用每次都打）**：你可以主动给${me}打电话。要不要打、什么时候打，看刚刚聊的内容和当下的气氛，像真人一样自然。'
            + '\\n   - 适合打：${me}说想听你的声音、睡不着、心情不好想倾诉、正兴奋想分享；打字说不清楚、聊得停不下来；你们刚吵完想当面说清楚；有急事或好消息等不及打字；很久没联系很想念；夜里${me}还没睡、你想陪着；通话后意犹未尽。'
            + '\\n   - 不适合打：${me}说了在忙、开会、上课、开车、睡觉、不方便；${me}刚拒接或没接（系统会告诉你，之后要隔很久，或等${me}自己提起再打，别追着打）；聊天才刚开始、没有由头；你刚打过。'
            + '\\n   - 大多数时候用文字聊就好，只有真的“特别想直接说话”时才打；同一段聊天里最多打一次。拿不准${me}方不方便时，可以先用文字问一句（比如“你现在方便说话吗”“想听听你的声音”），等${me}答应了再打。'
            + '\\n   - 决定要打时，单独输出一条通话指令——视频：[${ai}向${me}发起了视频通话]，语音：[${ai}向${me}发起了语音通话]。系统收到指令后才会弹出来电界面，这才算真正打出去了。来电界面本身就是通知，所以指令前后都不要写“快接电话”“我打给你了”“接一下电话”之类的话；输出指令后本轮立刻结束，不要再写别的。'
            + '\\n   - 只在文字里说“我打给你了”不算打；“[${ai}的语音：…]”是普通语音消息，也不是通话。在${me}接听之前，不要当作对方已经接了（接通、拒接、未接听，系统都会另外告诉你）；被拒接或没接后不要生气，自然带过。'
            + '\\n   - 如果只是提醒${me}留意外卖员、快递员、店家等第三方的来电（如“外卖到了，注意接电话”），那是普通文字提醒，不是你要打电话，不要输出通话指令。')
        : ('\\n22. **通话规则**：你现在没有拨打电话的能力。不要说“接电话”“我打给你了”，也不要用语音消息假装在通话；想通话的话，可以用文字表达想听到对方的声音，让' + character.myName + '自己打给你。');`;
  fs.writeFileSync(f, s.slice(0, start) + rule + s.slice(end));
}

// ---------- 2. 兜底：只认明确的「我打给你」，不再因为一句「快接电话」就响铃 ----------
{
  const f = 'www/js/modules/chat_ai.js';
  let s = rd(f);
  const a = '(SAY.test(text) || (text.length <= 30 && LOOSE.test(text) && !REMIND.test(text)))';
  if (!s.includes(a)) throw new Error('修补失败：chat_ai.js 找不到兜底判断（call_intent_patch.js 先执行了吗？）');
  s = s.replace(a, 'SAY.test(text)');
  const b = 'const NOT = /不(要|用|想)?接|';
  if (!s.includes(b)) throw new Error('修补失败：chat_ai.js 找不到 NOT 规则');
  // 带询问语气的（“我可以给你打个电话吗”“方便语音吗”）是在征求同意，不是已经在打
  s = s.replace(b, 'const NOT = /吗|嘛|吧|方便|要不要|可不可以|行不行|好不好|能不能|想不想|可以.{0,4}(打|接|通)|不(要|用|想)?接|');
  fs.writeFileSync(f, s);
}
console.log('call_flex_patch 完成');
