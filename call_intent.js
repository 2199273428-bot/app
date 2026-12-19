// AI 说了「接电话 / 我打给你」却没输出通话指令时的兜底：自动弹出来电界面。
// 由 call_intent_patch.js 追加到 www/js/modules/chat_ai.js 末尾，并在 AI 回复逐条处理时调用。
(function () {
  // 在说要打电话 / 让你接电话
  // 必须是「我」在打 / 让你接「我的」电话；单独一句「注意接电话」「快接电话」不算（可能是外卖、快递等第三方来电）
  const SAY = /接(一下|下)?我(的)?(电话|视频|语音)|我(这就|现在|马上|先)?(给你)?打(过去|给你|电话|视频|语音)|给你打(个|一个)?(电话|视频|语音)|打给你|拨(给你|过去)|(电话|视频|语音)(这就|马上)?(打)?(过去|过来)了/;
  // 不算：否定 / 疑问 / 其实是在叫用户打给 Ta
  // 放宽：不带「我」的「快接电话 / 接一下电话」也算，但句子要短，且不能带提醒、叙述、假设类的词
  const LOOSE = /接(一下|下)?(电话|视频|语音)/;
  const REMIND = /注意|留意|记得|别忘|提醒|小心|当心|等(着|会|下|一下)|待会|一会|可能|万一|如果|要是|有(人|个)?来电|来电|的电话|在接|正在接|刚接|没接|已经接|接了|接过|接到|接听/;
  // 提到外卖 / 快递等第三方：多半是在提醒用户接别人的电话，不是 Ta 自己要打
  // 将来 / 愿望 / 假设：「晚点到酒店给你打电话」「明天打给你」「好想给你打电话」是以后的事，现在不弹
  const FUTURE = /晚点|晚些|晚一点|待会|等会|等下|等一下|一会|稍后|稍晚|回头|之后|以后|改天|明天|明早|今晚|晚上|下次|有空|到了|到(酒店|家|公司|学校|宿舍|地方|那边|那儿|机场|站)|下(车|班|课|飞机)|上车|在路上|路上|回(去|家)|落地|等我|再(给你)?打|再打给你|会(给你)?打|得(给你)?打|想(给你)?打|准备|打算|能不能|可以(给你)?打|行不行/;
  const THIRD = /外卖|快递|骑手|外送|配送|送餐|送货|取件|跑腿|师傅|物业|门卫|保安|店家|商家|客服|司机|装修|维修/;
  const NOT = /不(要|用|想)?接|别接|没法接|接不了|不方便|[？?]|你.{0,5}(打给我|打过来|打来|给我打|拨给我)|(打给我|给我打|打过来给我)/;

  window.__callIntentCheck = function (item, chat, chatId, chatType) {
    try {
      if (chatType !== 'private' || !chat || !item || item.role === 'user') return;
      if (!chat.videoCallEnabled) return;                       // 这个角色没开通话功能就不自动打
      // 普通文字消息在这里的形态是 [某某的消息：内容]，只看这种；表情包、转账、通话指令等其它方括号指令不管
      const wrapped = String(item.content || '').match(/^\s*\[[^\[\]：:]{0,40}?的消息[：:]\s*([\s\S]*?)\]\s*$/);
      if (!wrapped) return;
      const text = wrapped[1].replace(/<thinking>[\s\S]*?<\/thinking>/g, '');
      if (!text.trim() || /发起了(视频|语音)通话/.test(text)) return;
      const said = !FUTURE.test(text) && (SAY.test(text) || (text.length <= 30 && LOOSE.test(text) && !REMIND.test(text)));
      if (!said || NOT.test(text) || THIRD.test(text)) return;
      const type = /视频/.test(text) ? 'video' : 'voice';
      const scheduledAt = Date.now();
      setTimeout(function () {
        try {
          const M = window.VideoCallModule;
          if (!M || typeof M.receiveCall !== 'function') return;
          if (window.__callInviteAt && window.__callInviteAt > scheduledAt - 20000) return;   // 这条回复（或刚才）已经发过通话指令
          if (M.state && M.state.isCallActive) return;
          const modal = document.getElementById('vc-incoming-modal');
          if (modal && modal.style.display === 'flex') return;                                 // 已经在响铃
          if (window.__autoCallAt && Date.now() - window.__autoCallAt < 60000) return;         // 一分钟内不重复打
          window.__autoCallAt = Date.now();
          const who = chat.realName || chat.name || '';
          const msg = {
            id: 'msg_' + Date.now() + '_' + Math.random(),
            role: 'system',
            content: '[' + who + '向' + (chat.myName || '我') + '发起了' + (type === 'video' ? '视频' : '语音') + '通话]',
            timestamp: Date.now()
          };
          chat.history.push(msg);
          if (typeof addMessageBubble === 'function') addMessageBubble(msg, chatId, chatType);
          if (window.SystemNotificationManager) window.SystemNotificationManager.notifyIncomingMessage(msg, chat, chatId, chatType);
          M.receiveCall(type, chatId);
          if (typeof saveData === 'function') saveData();
        } catch (e) { console.warn('call intent fallback', e); }
      }, 4000);
    } catch (e) { console.warn('call intent check', e); }
  };
})();
