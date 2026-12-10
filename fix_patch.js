// 构建时修补底包文件。任何一处找不到目标就直接让构建失败，避免“以为改了其实没改”
const fs = require('fs');
function edit(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!from.test(s)) throw new Error('修补失败：' + file + ' ' + from);
  fs.writeFileSync(file, s.replace(from, to));
}
const add = (file, text) => fs.appendFileSync(file, '\n' + text + '\n');

// 匿名信/音乐：登记进桌面原生布局，用原生长按拖动
const icon = (id, name) => `'${id}': \`<div class="grid-item-1x1" data-id="${id}"><a href="#" class="app-icon"><img src="" alt="${name}" class="icon-img"><span class="app-name">${name}</span></a></div>\`,\n        `;
edit('www/js/ui.js', /'app-placeholder': `/, m => icon('app-ohni', '匿名信') + icon('app-music', '音乐') + m);

// 调试模式：停在原位置，且保留下面的消息
add('www/js/modules/chat_render.js', `window.__rerenderKeepPosition = function () {
  const top = messageArea.getBoundingClientRect().top;
  const anchors = Array.from(messageArea.querySelectorAll('.message-wrapper[data-id]'))
    .filter(el => el.getBoundingClientRect().bottom > top)
    .map(el => [el.dataset.id, el.getBoundingClientRect().top]);
  const pages = currentPage;
  messageArea.style.scrollBehavior = 'auto';
  currentPage = 1; renderMessages(false, false);
  while (currentPage < pages) { currentPage++; renderMessages(true, false); }
  setTimeout(() => {
    for (const [id, y] of anchors) {
      const el = messageArea.querySelector('.message-wrapper[data-id="' + id + '"]');
      if (el) { messageArea.scrollTop += el.getBoundingClientRect().top - y; break; }
    }
    messageArea.style.scrollBehavior = '';
  }, 20);
};`);
edit('www/js/modules/chat_ops.js', /(showToast\(isDebugMode[^\n]*\n\s*)renderMessages\(false, true\);/, '$1window.__rerenderKeepPosition();');

// 撤回：如果这句话之前发过，直接撤回原来那条，不再重发
edit('www/js/modules/chat_ai.js', /const originalContent = withdrawMatch\[2\]\.trim\(\);/, m => m + `
                const norm = s => String(s || '').replace(/^\\[[^\\]]*?的消息[：:]([\\s\\S]*)\\]$/, '$1').replace(/[\\s，。！？、,.!?~～…]/g, '');
                const member = targetChatType === 'group' && chat.members.find(x => x.realName === characterName || x.groupNickname === characterName);
                const old = norm(originalContent) && chat.history.slice(-30).reverse().find(x => x.role === 'assistant' && !x.isWithdrawn
                    && (targetChatType !== 'group' || (member && x.senderId === member.id)) && norm(x.content) === norm(originalContent));
                if (old) {
                    old.isWithdrawn = true;
                    old.originalContent = originalContent;
                    old.content = \`[\${characterName}撤回了一条消息：\${originalContent}]\`;
                    old.parts = [{ type: 'text', text: old.content }];
                    await saveData();
                    if (currentChatId === chat.id) window.__rerenderKeepPosition();
                    continue;
                }`);

// 下单卡片：使用你的美化文件
add('www/css/modules/shop.css', fs.readFileSync('receipt_card.css', 'utf8').replace("url('shturl.cc/", "url('https://shturl.cc/"));

// 多选删除时，连同对应的隐藏调试内容一起删
edit('www/js/modules/chat_ops.js', /chat\.history = chat\.history\.filter\(m => !selectedMessageIds\.has\(m\.id\)\);/, m => `{
        const hidden = x => x && (x.isThinking || x.isStatusUpdate || /^\\s*\\[system[:：]/.test(x.content || ''));
        const h = chat.history;
        h.forEach((x, i) => {
            if (!hidden(x)) return;
            let a = i - 1, b = i + 1;
            while (hidden(h[a])) a--;
            while (hidden(h[b])) b++;
            const pa = h[a] && selectedMessageIds.has(h[a].id), pb = h[b] && selectedMessageIds.has(h[b].id);
            if ((x.isThinking || x.isStatusUpdate) ? (pa || pb) : (pb && (pa || !h[a]))) selectedMessageIds.add(x.id);
        });
    }
    ` + m);

// 为你推荐：从网易云随机取歌单，取不到就用原来的
edit('www/ext/music.js', /await Promise\.allSettled\(\[(?=\s*\.\.\.REC_CARDS)/, m => `const fresh = await window.__neteaseRandomPlaylists?.();
        if (fresh?.length) REC_CARDS = fresh.map(x => ({ id: 'rec_' + x.id, plId: String(x.id), name: x.name, count: x.trackCount || '', cover: x.picUrl || DEFAULT_COVER, tracks: [] }));
        ` + m);
console.log('修补完成');
