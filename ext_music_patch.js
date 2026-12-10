// ============================================================
// MiniPhone 扩展补丁 v5 (ext_music_patch.js)
// 修复：教程页防闪烁 / 梯子听歌零干扰 / 歌词页隐藏歌名歌手与小封面
//       下单卡片防滚动消失 / AI分享音乐卡片封面 / 转发列表预览同步
// ============================================================
(function () {
  if (window.__extMusicPatchV5Loaded) return;
  window.__extMusicPatchV5Loaded = true;

  // ------------------------------------------------------------
  // 1. 样式补丁（防闪烁 + 防横滑 + 单人歌词页隐藏底部信息行 + 双语高亮）
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v5-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v5-style';
    style.textContent = [
      /* 聊天页仅限制最外层不横向滚动，绝不破坏气泡与头像排版 */
      '#chat-room-screen, #chat-screen, #message-area {',
      '  overflow-x: hidden !important;',
      '  max-width: 100vw !important;',
      '}',

      /* 教程/系统页面稳定渲染，防止折叠面板切换时闪烁 */
      '#tutorial-screen, #settings-screen, [id*="tutorial"], [id*="setting"] {',
      '  -webkit-backface-visibility: hidden;',
      '  backface-visibility: hidden;',
      '}',

      /* 下单/小票卡片防止滚动时高度塌陷或被 WebKit 回收变白 */
      '.ext-receipt-preserved {',
      '  visibility: visible !important;',
      '  opacity: 1 !important;',
      '  min-height: 64px !important;',
      '  transform: translateZ(0);',
      '  -webkit-transform: translateZ(0);',
      '}',

      /* 单人听歌切到歌词页时，隐藏进度条上方的歌名、歌手与右侧小封面 */
      '.ext-solo-lyrics-active .ext-hide-in-solo-lyrics {',
      '  display: none !important;',
      '}',

      /* 外语双语歌词：中文翻译保持暗色，高亮只停在外语原文 */
      '.ext-lyric-cn-dim {',
      '  color: rgba(255, 255, 255, 0.38) !important;',
      '  opacity: 0.62 !important;',
      '  font-weight: 400 !important;',
      '  transform: none !important;',
      '  text-shadow: none !important;',
      '}',
      '.ext-lyric-foreign-active {',
      '  color: #ffffff !important;',
      '  opacity: 1 !important;',
      '  font-weight: 600 !important;',
      '}',

      /* 悬浮播放器：歌名 - 作者 超长自动无缝轮播 */
      '.ext-float-marquee-wrap {',
      '  display: inline-block !important;',
      '  overflow: hidden !important;',
      '  white-space: nowrap !important;',
      '  max-width: 148px !important;',
      '  vertical-align: middle !important;',
      '}',
      '.ext-float-marquee-track {',
      '  display: inline-flex !important;',
      '  white-space: nowrap !important;',
      '}',
      '.ext-float-marquee-wrap.is-scrolling .ext-float-marquee-track {',
      '  animation: extFloatMarquee var(--ext-marquee-dur, 10s) linear infinite;',
      '}',
      '.ext-float-marquee-seg {',
      '  display: inline-block;',
      '  white-space: nowrap;',
      '}',
      '.ext-float-marquee-wrap.is-scrolling .ext-float-marquee-seg {',
      '  padding-right: 28px;',
      '}',
      '@keyframes extFloatMarquee {',
      '  0% { transform: translateX(0); }',
      '  100% { transform: translateX(-50%); }',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 基础工具与封面缓存
  // ------------------------------------------------------------
  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    var cs = window.getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') {
      return false;
    }
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function normText(s) {
    return String(s || '')
      .replace(/\s+/g, ' ')
      .replace(/[（(][^）)]*[）)]/g, '')
      .trim()
      .toLowerCase();
  }

  function makeSongKey(title, artist) {
    var t = normText(title);
    var a = normText(artist).split(/[·•\/,|]/)[0].trim();
    if (!t) return '';
    return a ? (t + '||' + a) : t;
  }

  var COVER_STORE_KEY = 'ext_song_cover_cache_v5';
  var coverCache = {};
  try {
    coverCache = JSON.parse(localStorage.getItem(COVER_STORE_KEY) || '{}') || {};
  } catch (e) {
    coverCache = {};
  }

  function isValidCoverUrl(url) {
    if (!url || typeof url !== 'string') return false;
    var u = url.trim();
    if (!u || u.indexOf('data:image/svg') === 0) return false;
    if (/default|placeholder|vinyl|disc\.svg/i.test(u)) return false;
    return /^(https?:\/\/|data:image\/(jpeg|jpg|png|webp)|blob:)/i.test(u);
  }

  function saveCover(title, artist, url) {
    if (!isValidCoverUrl(url)) return;
    var k1 = makeSongKey(title, artist);
    var k2 = normText(title);
    if (!k1) return;
    if (coverCache[k1] === url && (!k2 || coverCache[k2])) return;
    coverCache[k1] = url;
    if (k2 && !coverCache[k2]) coverCache[k2] = url;
    try {
      var keys = Object.keys(coverCache);
      if (keys.length > 300) {
        for (var i = 0; i < 60; i++) delete coverCache[keys[i]];
      }
      localStorage.setItem(COVER_STORE_KEY, JSON.stringify(coverCache));
    } catch (e) {}
  }

  function getCachedCover(title, artist, allowTitleFallback) {
    var k1 = makeSongKey(title, artist);
    if (k1 && isValidCoverUrl(coverCache[k1])) return coverCache[k1];
    if (allowTitleFallback || !artist) {
      var k2 = normText(title);
      if (k2 && isValidCoverUrl(coverCache[k2])) return coverCache[k2];
    }
    return '';
  }

  // ------------------------------------------------------------
  // 3. 单线程低占用封面抓取（不抢占梯子音频带宽，不请求海外额外接口）
  // ------------------------------------------------------------
  var fetchQueue = [];
  var inflightKeys = {};
  var failedKeys = {};
  var isFetching = false;

  function enqueueCoverFetch(title, artist, onDone) {
    var key = makeSongKey(title, artist);
    if (!key) return;
    var cached = getCachedCover(title, artist, true);
    if (cached) {
      if (onDone) onDone(cached);
      return;
    }
    if (inflightKeys[key] || failedKeys[key]) return;
    if (typeof fetchSongCoverAndLyrics !== 'function') return;

    inflightKeys[key] = true;
    fetchQueue.push({ title: title, artist: artist, key: key, onDone: onDone });
    drainFetchQueue();
  }

  function drainFetchQueue() {
    if (isFetching || fetchQueue.length === 0) return;
    var task = fetchQueue.shift();
    isFetching = true;

    Promise.resolve()
      .then(function () {
        return fetchSongCoverAndLyrics(task.title, task.artist || '');
      })
      .then(function (meta) {
        var cover = meta && (meta.cover || meta.pic || meta.albumArt || meta.image);
        if (isValidCoverUrl(cover)) {
          saveCover(task.title, task.artist, cover);
          if (task.onDone) task.onDone(cover);
        } else {
          failedKeys[task.key] = true;
        }
      })
      .catch(function () {
        failedKeys[task.key] = true;
      })
      .finally(function () {
        delete inflightKeys[task.key];
        isFetching = false;
        setTimeout(drainFetchQueue, 650);
      });
  }

  function applyCoverToEl(el, url, songKey) {
    if (!el || !isValidCoverUrl(url)) return;
    if (el.dataset.extCoverKey === songKey && el.dataset.extCoverUrl === url) return;
    el.dataset.extCoverKey = songKey;
    el.dataset.extCoverUrl = url;

    if (el.tagName === 'IMG') {
      if (el.src !== url) el.src = url;
      el.style.objectFit = 'cover';
      el.style.display = 'block';
    } else {
      var img = el.querySelector('img');
      if (img) {
        if (img.src !== url) img.src = url;
        img.style.objectFit = 'cover';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.display = 'block';
      } else {
        el.style.backgroundImage = 'url("' + url.replace(/"/g, '\\"') + '")';
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      }
      var svgs = el.querySelectorAll('svg');
      for (var i = 0; i < svgs.length; i++) {
        svgs[i].style.opacity = '0';
      }
    }
  }

  // ------------------------------------------------------------
  // 4. AI 分享音乐卡片封面（适配 "Daylight - Harry Styles" + 右侧像素图标）
  // ------------------------------------------------------------
  function enrichSharedMusicCards() {
    var msgArea = document.getElementById('message-area');
    if (!msgArea || !isVisible(msgArea)) return;

    var cards = msgArea.querySelectorAll('div');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.dataset.extMusicCardDone === '1') continue;
      var r = card.getBoundingClientRect();
      if (r.width < 180 || r.width > 320 || r.height < 64 || r.height > 150) continue;

      var txt = (card.innerText || '').trim();
      if (!txt || txt.indexOf('Music') < 0) continue;
      if (/耳机分你一半|一起听歌/.test(txt)) continue;

      var lines = txt.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      if (lines.length < 2) continue;

      // 第一行通常是 "Daylight - Harry Styles" 或纯歌名
      var firstLine = lines[0];
      var title = firstLine;
      var artist = '';
      if (/\s[-–—]\s/.test(firstLine)) {
        var sp = firstLine.split(/\s*[-–—]\s*/);
        title = sp[0].trim();
        artist = sp[1].trim();
      } else if (lines[1] && lines[1].length <= 32 && !/Music/.test(lines[1])) {
        artist = lines[1].replace(/^by\s+/i, '').trim();
      }
      if (!title) continue;

      // 找到卡片右侧 36~68px 的正方形封面/像素播放图标容器
      var thumb = null;
      var candidates = card.querySelectorAll('img, div, span');
      for (var j = 0; j < candidates.length; j++) {
        var c = candidates[j];
        var cr = c.getBoundingClientRect();
        if (cr.width >= 36 && cr.width <= 72 && Math.abs(cr.width - cr.height) <= 8 &&
            cr.left > r.left + r.width * 0.5) {
          thumb = c;
          break;
        }
      }
      if (!thumb) continue;

      card.dataset.extMusicCardDone = '1';
      (function (targetThumb, t, a) {
        var key = makeSongKey(t, a);
        enqueueCoverFetch(t, a, function (url) {
          applyCoverToEl(targetThumb, url, key);
        });
      })(thumb, title, artist);
    }
  }

  // ------------------------------------------------------------
  // 5. 下单/小票卡片防滚动消失（快照缓存 + 空气泡自动恢复）
  // ------------------------------------------------------------
  var receiptHtmlCache = {};

  function preserveReceiptCards() {
    var msgArea = document.getElementById('message-area');
    if (!msgArea || !isVisible(msgArea)) return;

    var bubbles = msgArea.querySelectorAll('.message-bubble, .msg-bubble, .chat-bubble, [class*="bubble"]');
    for (var i = 0; i < bubbles.length; i++) {
      var b = bubbles[i];
      var row = b.closest('[data-msg-id], [data-id], .message-item, .msg-row, .chat-row') || b.parentElement;
      var rowKey = (row && (row.dataset.msgId || row.dataset.id)) || ('idx_' + i);
      var html = (b.innerHTML || '').trim();
      var text = (b.textContent || '').trim();

      // 识别外卖/购物收据或自定义 HTML 卡片并缓存
      if (html.length > 40 && (/MART|NO\.|即时送达|小票|订单|¥\s*\d+/i.test(text) || b.querySelector('table, [style*="border"]'))) {
        receiptHtmlCache[rowKey] = html;
        b.classList.add('ext-receipt-preserved');
      } else if (!html && !text && receiptHtmlCache[rowKey]) {
        // 滚动后若被清空成空节点（如截图底部空白气泡），自动恢复
        b.innerHTML = receiptHtmlCache[rowKey];
        b.classList.add('ext-receipt-preserved');
      }
    }
  }

  // ------------------------------------------------------------
  // 6. 单人歌词页隐藏底部歌名/歌手/右侧小封面 + 外语双语只亮外语
  // ------------------------------------------------------------
  function hasChinese(s) { return /[\u4e00-\u9fff]/.test(s || ''); }
  function hasForeign(s) { return /[A-Za-z\u3040-\u30ff\uac00-\ud7af]{2,}/.test(s || ''); }

  function syncLyricsEnhancement() {
    var musicScr = document.getElementById('music-standalone-screen') ||
      document.querySelector('[id*="music"][id*="screen"]');
    if (!musicScr || !isVisible(musicScr)) return;

    var lyricsWrap = musicScr.querySelector(
      '.lyrics-container, .lyric-list, #music-lyrics-panel, .player-lyrics, [class*="lyric"], [id*="lyric"]'
    );
    var lyricsVisible = !!(lyricsWrap && isVisible(lyricsWrap) && lyricsWrap.getBoundingClientRect().height > 150);
    var isTogether = !!(window.__extTogetherState && window.__extTogetherState.status === 'active');

    if (lyricsVisible && !isTogether) {
      musicScr.classList.add('ext-solo-lyrics-active');
      // 定位时间进度条（含 00:17 / 02:39 或 range 滑块），隐藏它正上方的歌名+歌手+右侧小封面整行
      var timeOrRange = musicScr.querySelector('input[type="range"]');
      if (!timeOrRange) {
        var allDivs = musicScr.querySelectorAll('div');
        for (var d = 0; d < allDivs.length; d++) {
          var dt = (allDivs[d].textContent || '').trim();
          if (/^\d{2}:\d{2}\s*\d{2}:\d{2}$/.test(dt) || (allDivs[d].children.length === 2 && /\d{2}:\d{2}/.test(dt))) {
            timeOrRange = allDivs[d];
            break;
          }
        }
      }
      if (timeOrRange) {
        var barContainer = timeOrRange.parentElement;
        var infoRow = barContainer ? barContainer.previousElementSibling : null;
        if (infoRow && infoRow !== lyricsWrap && !infoRow.contains(lyricsWrap)) {
          var ir = infoRow.getBoundingClientRect();
          if (ir.height > 24 && ir.height < 110) {
            infoRow.classList.add('ext-hide-in-solo-lyrics');
          }
        }
      }
    } else {
      musicScr.classList.remove('ext-solo-lyrics-active');
    }

    if (!lyricsVisible) return;

    var lines = Array.prototype.slice.call(
      lyricsWrap.querySelectorAll('p, li, div')
    ).filter(function (el) {
      return el.children.length === 0 && (el.textContent || '').trim().length > 0;
    });
    if (lines.length < 4) return;

    var foreignCnt = 0, cnCnt = 0;
    for (var j = 0; j < lines.length; j++) {
      var tx = lines[j].textContent.trim();
      if (hasForeign(tx) && !hasChinese(tx)) foreignCnt++;
      else if (hasChinese(tx) && !hasForeign(tx)) cnCnt++;
    }
    if (foreignCnt < 3 || cnCnt < 3) return;

    for (var k = 0; k < lines.length; k++) {
      var line = lines[k];
      var text = line.textContent.trim();
      var isCnOnly = hasChinese(text) && !hasForeign(text);
      var cs = window.getComputedStyle(line);
      var isBright = line.classList.contains('active') || line.classList.contains('current') ||
        (parseFloat(cs.fontWeight) >= 600 && parseFloat(cs.opacity) >= 0.9);

      if (isCnOnly) {
        line.classList.add('ext-lyric-cn-dim');
        line.classList.remove('ext-lyric-foreign-active');
        if (isBright && k > 0 && hasForeign(lines[k - 1].textContent)) {
          lines[k - 1].classList.add('ext-lyric-foreign-active');
        }
      } else {
        line.classList.remove('ext-lyric-cn-dim');
        if (isBright) {
          line.classList.add('ext-lyric-foreign-active');
        } else {
          var next = lines[k + 1];
          var nextCnBright = next && hasChinese(next.textContent) && !hasForeign(next.textContent) &&
            (next.classList.contains('active') || next.classList.contains('current'));
          if (!nextCnBright) line.classList.remove('ext-lyric-foreign-active');
        }
      }
    }
  }

  // ------------------------------------------------------------
  // 7. 悬浮播放器封面 + 歌名-作者滑动轮播
  // ------------------------------------------------------------
  function detectCurrentTrack() {
    try {
      var md = navigator.mediaSession && navigator.mediaSession.metadata;
      if (md && md.title) {
        return { title: md.title.trim(), artist: (md.artist || '').trim() };
      }
    } catch (e) {}
    return { title: '', artist: '' };
  }

  function updateFloatingMarquee(textEl, fullText) {
    if (!textEl || !fullText) return;
    if (textEl.dataset.extMarqueeText === fullText && textEl.querySelector('.ext-float-marquee-wrap')) {
      return;
    }
    textEl.dataset.extMarqueeText = fullText;
    textEl.textContent = '';

    var wrap = document.createElement('span');
    wrap.className = 'ext-float-marquee-wrap';
    var track = document.createElement('span');
    track.className = 'ext-float-marquee-track';
    var seg1 = document.createElement('span');
    seg1.className = 'ext-float-marquee-seg';
    seg1.textContent = fullText;
    track.appendChild(seg1);
    wrap.appendChild(track);
    textEl.appendChild(wrap);

    requestAnimationFrame(function () {
      var wrapW = wrap.clientWidth || 148;
      var textW = seg1.scrollWidth || 0;
      if (textW > wrapW + 2) {
        var seg2 = document.createElement('span');
        seg2.className = 'ext-float-marquee-seg';
        seg2.textContent = fullText;
        track.appendChild(seg2);
        var dur = Math.max(6, Math.min(22, Math.round((textW + 28) / 26)));
        wrap.style.setProperty('--ext-marquee-dur', dur + 's');
        wrap.classList.add('is-scrolling');
      } else {
        wrap.classList.remove('is-scrolling');
      }
    });
  }

  function syncFloatingPlayer() {
    var pill = document.querySelector(
      '#music-float-player, #music-floating-player, #ext-music-float, .music-float-player, .music-floating-player, [id*="music-float"], [class*="music-float"]'
    );
    if (!pill || !isVisible(pill)) return;

    var track = detectCurrentTrack();
    var textEl = null;
    var spans = pill.querySelectorAll('span, div, p');
    for (var i = 0; i < spans.length; i++) {
      var c = spans[i];
      if (c.classList.contains('ext-float-marquee-wrap') || c.closest('.ext-float-marquee-wrap')) continue;
      if (c.children.length > 0 && !c.querySelector('.ext-float-marquee-wrap')) continue;
      var txt = (c.dataset.extMarqueeText || c.textContent || '').trim();
      if (!txt || txt === '×' || txt === '✕' || txt === 'X' || txt === 'x' || txt.length > 80) continue;
      textEl = c;
      if (!track.title) {
        var sp = txt.split(/\s*[-–—]\s*/);
        track.title = sp[0].trim();
        if (sp[1]) track.artist = sp[1].trim();
      }
      break;
    }

    if (!track.title) return;
    if (textEl && isVisible(textEl)) {
      var displayStr = track.artist ? (track.title + ' - ' + track.artist) : track.title;
      updateFloatingMarquee(textEl, displayStr);
    }

    var discEl = pill.querySelector('img') || pill.querySelector('div, span');
    if (discEl) {
      var key = makeSongKey(track.title, track.artist);
      enqueueCoverFetch(track.title, track.artist, function (url) {
        applyCoverToEl(discEl, url, key);
      });
    }
  }

  // ------------------------------------------------------------
  // 8. 转发图片/表情包后，聊天列表外面立即显示 [图片] / [表情包]
  // ------------------------------------------------------------
  function syncChatListForwardPreview() {
    if (typeof db === 'undefined' || !db || !Array.isArray(db.chats)) return;
    var changed = false;
    for (var i = 0; i < db.chats.length; i++) {
      var chat = db.chats[i];
      if (!chat || !Array.isArray(chat.messages) || chat.messages.length === 0) continue;
      var last = chat.messages[chat.messages.length - 1];
      if (!last) continue;
      var raw = String(last.content || last.text || '').trim();
      var type = String(last.type || '').toLowerCase();
      var label = '';
      if (type === 'sticker' || /^\[sticker[:\]]/i.test(raw) || /sticker|emoji/i.test(type)) {
        label = '[表情包]';
      } else if (type === 'image' || /^\[img[:\]]/i.test(raw) || /^data:image\//i.test(raw) ||
        /^https?:\/\/\S+\.(png|jpg|jpeg|gif|webp)(\?\S*)?$/i.test(raw)) {
        label = '[图片]';
      }
      if (label && chat.lastMessage !== label) {
        chat.lastMessage = label;
        changed = true;
      }
    }
    if (changed) {
      if (typeof saveData === 'function') {
        try { saveData(); } catch (e) {}
      }
      if (typeof renderChatList === 'function') {
        try { renderChatList(); } catch (e) {}
      }
    }
  }

  // ------------------------------------------------------------
  // 9. 通知过滤（屏蔽 [system-display:...]）+ 强制唯一 ID
  // ------------------------------------------------------------
  var notifSeq = 1;
  function patchLocalNotifications() {
    var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (!ln || typeof ln.schedule !== 'function' || ln.__extPatchedV5) return;
    var origSchedule = ln.schedule.bind(ln);
    ln.schedule = function (options) {
      if (options && Array.isArray(options.notifications)) {
        var filtered = [];
        for (var i = 0; i < options.notifications.length; i++) {
          var n = options.notifications[i];
          if (!n) continue;
          if (/\[system-display:/i.test(String(n.body || '')) || /\[system-display:/i.test(String(n.title || ''))) {
            continue;
          }
          var uniqueId = ((Date.now() % 100000000) * 10 + (notifSeq++ % 10)) | 0;
          if (uniqueId <= 0) uniqueId = notifSeq + 1000;
          filtered.push(Object.assign({}, n, { id: uniqueId }));
        }
        if (filtered.length === 0) return Promise.resolve({ notifications: [] });
        options = Object.assign({}, options, { notifications: filtered });
      }
      return origSchedule(options);
    };
    ln.__extPatchedV5 = true;
  }

  // ------------------------------------------------------------
  // 10. 轻量调度（不再监听 attributes，杜绝页面闪烁与性能损耗）
  // ------------------------------------------------------------
  var timer = null;
  function runAll() {
    timer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { patchLocalNotifications(); } catch (e) {}
    try { syncFloatingPlayer(); } catch (e) {}
    try { enrichSharedMusicCards(); } catch (e) {}
    try { preserveReceiptCards(); } catch (e) {}
    try { syncLyricsEnhancement(); } catch (e) {}
    try { syncChatListForwardPreview(); } catch (e) {}
  }

  function scheduleRun() {
    if (timer) return;
    timer = setTimeout(runAll, 300);
  }

  function initCharNetAvatarAndMusicEnrich() {
    runAll();
    if (!window.__extMusicObsV5) {
      window.__extMusicObsV5 = true;
      var obs = new MutationObserver(scheduleRun);
      obs.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true
      });
      document.addEventListener('click', function () {
        setTimeout(runAll, 260);
      }, true);
    }
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
