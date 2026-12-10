// ============================================================
// MiniPhone 扩展补丁 v7 (彻底解决封面/教程闪烁/转发识别/未读红点/通知格式)
// ============================================================
(function () {
  if (window.__extMusicPatchV7Loaded) return;
  window.__extMusicPatchV7Loaded = true;

  var DEFAULT_SVG_PREFIX = 'data:image/svg+xml';

  // ------------------------------------------------------------
  // 1. 样式补丁（单人歌词隐藏底部栏 + 双语只亮外语 + 悬浮球轮播）
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v7-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v7-style';
    style.textContent = [
      '#chat-room-screen, #chat-screen, #message-area {',
      '  overflow-x: hidden !important;',
      '  max-width: 100vw !important;',
      '}',

      /* 单人听歌切到歌词页时，隐藏进度条上方的整行歌名、歌手与右侧小封面 */
      '.mp-lumen:not(:has(.mp-together-stage)):has(#ovo-stage-lyrics:not([hidden])) .mp-meta-row {',
      '  display: none !important;',
      '}',

      /* 外语双语歌词：中文翻译保持暗色，高亮锁定在外语原文 */
      '#ovo-lumen-lyrics[data-ext-bilingual="1"] .mp-lyric-line[data-ext-cn="1"] {',
      '  font-size: 13.5px !important;',
      '  font-weight: 400 !important;',
      '  color: rgba(255, 255, 255, 0.36) !important;',
      '}',
      '#ovo-lumen-lyrics[data-ext-bilingual="1"] .mp-lyric-line[data-ext-foreign="1"]:has(+ .mp-lyric-line[data-ext-cn="1"][data-active]) {',
      '  font-size: 18px !important;',
      '  font-weight: 700 !important;',
      '  color: #ffffff !important;',
      '}',

      /* 悬浮球 (#music-floating-ball)：歌名 - 作者 超长自动无缝轮播 */
      '#music-floating-ball .music-float-title {',
      '  max-width: 124px !important;',
      '  overflow: hidden !important;',
      '  white-space: nowrap !important;',
      '  text-overflow: clip !important;',
      '  display: inline-block !important;',
      '  vertical-align: middle !important;',
      '}',
      '.ext-fb-marquee-track {',
      '  display: inline-flex !important;',
      '  white-space: nowrap !important;',
      '}',
      '.ext-fb-marquee-track.is-scrolling {',
      '  animation: extFbMarquee var(--ext-fb-dur, 9s) linear infinite;',
      '}',
      '.ext-fb-marquee-seg {',
      '  display: inline-block;',
      '  white-space: nowrap;',
      '}',
      '.ext-fb-marquee-track.is-scrolling .ext-fb-marquee-seg {',
      '  padding-right: 26px;',
      '}',
      '@keyframes extFbMarquee {',
      '  0%, 12% { transform: translateX(0); }',
      '  88%, 100% { transform: translateX(-50%); }',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 独立多路封面抓取引擎（不依赖 build.yml 内部局部函数）
  // ------------------------------------------------------------
  var COVER_CACHE_KEY = 'ext_ovo_cover_map_v7';
  var coverMap = {};
  try {
    coverMap = JSON.parse(localStorage.getItem(COVER_CACHE_KEY) || '{}') || {};
  } catch (e) {
    coverMap = {};
  }

  function norm(s) {
    return String(s || '').replace(/\s+/g, ' ').replace(/[（(][^）)]*[）)]/g, '').trim().toLowerCase();
  }

  function songCacheKey(name, artist) {
    var n = norm(name);
    var a = norm(artist).split(/[\/·•,|]/)[0].trim();
    if (!n) return '';
    return a ? (n + '||' + a) : n;
  }

  function isRealCover(url) {
    if (!url || typeof url !== 'string') return false;
    var u = url.trim();
    if (!u || u.indexOf(DEFAULT_SVG_PREFIX) === 0) return false;
    return /^(https?:\/\/|data:image\/(png|jpeg|jpg|webp)|blob:)/i.test(u);
  }

  function putCoverCache(name, artist, url) {
    if (!isRealCover(url)) return;
    var k1 = songCacheKey(name, artist);
    var k2 = norm(name);
    if (!k1) return;
    var dirty = false;
    if (coverMap[k1] !== url) { coverMap[k1] = url; dirty = true; }
    if (k2 && !coverMap[k2]) { coverMap[k2] = url; dirty = true; }
    if (dirty) {
      try {
        var keys = Object.keys(coverMap);
        if (keys.length > 400) {
          for (var i = 0; i < 80; i++) delete coverMap[keys[i]];
        }
        localStorage.setItem(COVER_CACHE_KEY, JSON.stringify(coverMap));
      } catch (e) {}
    }
  }

  function getCoverCache(name, artist) {
    var k1 = songCacheKey(name, artist);
    if (k1 && isRealCover(coverMap[k1])) return coverMap[k1];
    if (!artist) {
      var k2 = norm(name);
      if (k2 && isRealCover(coverMap[k2])) return coverMap[k2];
    }
    return '';
  }

  // 直接暴露全局搜索封面函数，多路并发抓取真实专辑图
  async function searchRealCoverMultiSource(name, artist) {
    var q = (String(name || '') + ' ' + String(artist || '')).trim();
    if (!q) return '';

    // 1. 尝试内置 MusicProviders
    if (window.MusicProviders && typeof window.MusicProviders.run === 'function') {
      try {
        var res = await window.MusicProviders.run('search', q, 'netease', { page: 1 });
        var tracks = (res && res.tracks) || [];
        for (var i = 0; i < tracks.length; i++) {
          if (isRealCover(tracks[i].cover)) return tracks[i].cover;
        }
      } catch (e) {}
    }

    // 2. 尝试网易云搜索 API
    try {
      var r1 = await fetch('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(q) + '&type=1&limit=3');
      if (r1.ok) {
        var d1 = await r1.json();
        var s1 = d1 && d1.result && d1.result.songs;
        var pic1 = s1 && s1[0] && s1[0].album && s1[0].album.picUrl;
        if (isRealCover(pic1)) return pic1.replace(/^http:/, 'https:') + '?param=300y300';
      }
    } catch (e) {}

    // 3. 尝试 iTunes 全球曲库 API（梯子环境下极快且必有高清封面）
    try {
      var r2 = await fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&entity=song&limit=1');
      if (r2.ok) {
        var d2 = await r2.json();
        var art2 = d2 && d2.results && d2.results[0] && d2.results[0].artworkUrl100;
        if (isRealCover(art2)) return art2.replace('100x100bb', '400x400bb');
      }
    } catch (e) {}

    return '';
  }

  var pendingCoverTasks = [];
  var inflightCover = {};
  var noCoverSet = {};
  var coverWorkerBusy = false;

  function requestTrackCover(name, artist, callback) {
    var key = songCacheKey(name, artist);
    if (!key) return;
    var hit = getCoverCache(name, artist);
    if (hit) {
      if (callback) callback(hit);
      return;
    }
    if (inflightCover[key] || noCoverSet[key]) return;
    inflightCover[key] = true;
    pendingCoverTasks.push({ name: name, artist: artist, key: key, callback: callback });
    processNextCoverTask();
  }

  function processNextCoverTask() {
    if (coverWorkerBusy || pendingCoverTasks.length === 0) return;
    var task = pendingCoverTasks.shift();
    coverWorkerBusy = true;

    searchRealCoverMultiSource(task.name, task.artist)
      .then(function (url) {
        if (isRealCover(url)) {
          putCoverCache(task.name, task.artist, url);
          syncCoverIntoLibrary(task.name, task.artist, url);
          if (task.callback) task.callback(url);
        } else {
          noCoverSet[task.key] = true;
        }
      })
      .finally(function () {
        delete inflightCover[task.key];
        coverWorkerBusy = false;
        setTimeout(processNextCoverTask, 300);
      });
  }

  // 把真实封面直接写回 db.musicLibrary 内存对象并触发原生重绘
  function syncCoverIntoLibrary(name, artist, url) {
    var updated = false;
    var targetKey = songCacheKey(name, artist);

    if (typeof db !== 'undefined' && db && db.musicLibrary && Array.isArray(db.musicLibrary.tracks)) {
      var list = db.musicLibrary.tracks;
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        if (!t || isRealCover(t.cover)) continue;
        if (songCacheKey(t.name, t.artist) === targetKey || (!artist && norm(t.name) === norm(name))) {
          t.cover = url;
          updated = true;
        }
      }
    }

    if (updated) {
      if (window.MusicLibrary && typeof window.MusicLibrary.save === 'function') {
        try { window.MusicLibrary.save(); } catch (e) {}
      }
      window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
    }
  }

  // ------------------------------------------------------------
  // 3. 持续扫描曲库缺封面歌曲 + 挂载播放钩子
  // ------------------------------------------------------------
  function scanLibraryMissingCovers() {
    if (typeof db === 'undefined' || !db || !db.musicLibrary || !Array.isArray(db.musicLibrary.tracks)) return;
    var tracks = db.musicLibrary.tracks;
    var curKey = db.musicLibrary.current;
    var changed = false;

    // 1) 优先处理当前正在播放的歌曲
    if (curKey) {
      var curTrack = tracks.find(function (x) { return x && x.key === curKey; });
      if (curTrack && !isRealCover(curTrack.cover)) {
        var hitCur = getCoverCache(curTrack.name, curTrack.artist);
        if (hitCur) {
          curTrack.cover = hitCur;
          changed = true;
        } else {
          requestTrackCover(curTrack.name, curTrack.artist);
        }
      }
    }

    // 2) 处理最近收听 & 播放队列前 15 首
    var priorityKeys = [].concat(db.musicLibrary.recent || [], (db.musicLibrary.queue || []).slice(0, 15));
    for (var i = 0; i < priorityKeys.length; i++) {
      var t = tracks.find(function (x) { return x && x.key === priorityKeys[i]; });
      if (!t) continue;
      if (isRealCover(t.cover)) {
        putCoverCache(t.name, t.artist, t.cover);
      } else {
        var hit = getCoverCache(t.name, t.artist);
        if (hit) {
          t.cover = hit;
          changed = true;
        } else {
          requestTrackCover(t.name, t.artist);
        }
      }
    }

    if (changed) {
      window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
    }
  }

  // ------------------------------------------------------------
  // 4. 悬浮球 (#music-floating-ball)：补全封面 + 「歌名 - 作者」滑动轮播
  // ------------------------------------------------------------
  function enhanceFloatingBall() {
    var ball = document.getElementById('music-floating-ball');
    if (!ball || ball.hidden) return;
    var cur = (window.MusicPlayer && typeof window.MusicPlayer.current === 'function')
      ? window.MusicPlayer.current()
      : (typeof db !== 'undefined' && db && db.musicLibrary && db.musicLibrary.tracks
          ? db.musicLibrary.tracks.find(function (x) { return x && x.key === db.musicLibrary.current; })
          : null);
    if (!cur) return;

    var img = ball.querySelector('.music-float-cover-wrap img');
    if (img) {
      var cov = isRealCover(cur.cover) ? cur.cover : getCoverCache(cur.name, cur.artist);
      if (isRealCover(cov) && img.src !== cov) {
        img.src = cov;
      } else if (!isRealCover(cov)) {
        requestTrackCover(cur.name, cur.artist, function (url) {
          if (img) img.src = url;
        });
      }
    }

    var titleEl = ball.querySelector('.music-float-title');
    if (!titleEl) return;
    var fullLabel = cur.artist ? (cur.name + ' - ' + cur.artist) : cur.name;
    if (titleEl.dataset.extFbText === fullLabel && titleEl.querySelector('.ext-fb-marquee-track')) {
      return;
    }
    titleEl.dataset.extFbText = fullLabel;
    titleEl.textContent = '';

    var track = document.createElement('span');
    track.className = 'ext-fb-marquee-track';
    var seg1 = document.createElement('span');
    seg1.className = 'ext-fb-marquee-seg';
    seg1.textContent = fullLabel;
    track.appendChild(seg1);
    titleEl.appendChild(track);

    requestAnimationFrame(function () {
      var boxW = titleEl.clientWidth || 124;
      var textW = seg1.scrollWidth || 0;
      if (textW > boxW + 2) {
        var seg2 = document.createElement('span');
        seg2.className = 'ext-fb-marquee-seg';
        seg2.textContent = fullLabel;
        track.appendChild(seg2);
        var dur = Math.max(6, Math.min(20, Math.round((textW + 26) / 24)));
        track.style.setProperty('--ext-fb-dur', dur + 's');
        track.classList.add('is-scrolling');
      }
    });
  }

  // ------------------------------------------------------------
  // 5. 外语双语歌词标记
  // ------------------------------------------------------------
  function hasChinese(s) { return /[\u4e00-\u9fff]/.test(s || ''); }
  function hasForeign(s) { return /[A-Za-z\u3040-\u30ff\uac00-\ud7af]{2,}/.test(s || ''); }

  function markBilingualLyrics() {
    var box = document.getElementById('ovo-lumen-lyrics');
    if (!box) return;
    var lines = box.querySelectorAll('.mp-lyric-line');
    if (lines.length < 4) return;

    var foreignCnt = 0, cnOnlyCnt = 0;
    for (var i = 0; i < lines.length; i++) {
      var t = (lines[i].textContent || '').trim();
      var f = hasForeign(t);
      var c = hasChinese(t);
      if (f && !c) {
        foreignCnt++;
        lines[i].setAttribute('data-ext-foreign', '1');
        lines[i].removeAttribute('data-ext-cn');
      } else if (c && !f) {
        cnOnlyCnt++;
        lines[i].setAttribute('data-ext-cn', '1');
        lines[i].removeAttribute('data-ext-foreign');
      } else {
        lines[i].removeAttribute('data-ext-cn');
        lines[i].removeAttribute('data-ext-foreign');
      }
    }

    if (foreignCnt >= 3 && cnOnlyCnt >= 3) {
      box.setAttribute('data-ext-bilingual', '1');
    } else {
      box.removeAttribute('data-ext-bilingual');
    }
  }

  // ------------------------------------------------------------
  // 6. 聊天区：AI 分享音乐卡片封面 + 转发图片/表情包区分 + 未读红点恢复
  // ------------------------------------------------------------
  function isStickerUrl(url) {
    if (!url || typeof db === 'undefined' || !db) return false;
    var pools = [db.stickers, db.stickerGroups, db.customStickers];
    var found = false;
    function scan(arr) {
      if (!Array.isArray(arr) || found) return;
      for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it) continue;
        if (Array.isArray(it.stickers)) scan(it.stickers);
        else if (Array.isArray(it.items)) scan(it.items);
        else if ((it.url || it.data || it.src) === url) { found = true; return; }
      }
    }
    for (var p = 0; p < pools.length; p++) scan(pools[p]);
    if (found) return true;
    // 检查当前页面 DOM 是否带有表情包特征
    var imgs = document.querySelectorAll('#message-area img.ext-stk-bubble-img, #sticker-panel img');
    for (var j = 0; j < imgs.length; j++) {
      if (imgs[j].src === url) return true;
    }
    return false;
  }

  function processChatAndList() {
    var msgArea = document.getElementById('message-area');
    if (msgArea) {
      // A. AI 分享的音乐卡片补全封面
      var cards = msgArea.querySelectorAll('.wx-music-card');
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card.dataset.extCardCovDone === '1') continue;
        var img = card.querySelector('.wx-music-cover');
        var titleEl = card.querySelector('.wx-music-title');
        if (!img || !titleEl) continue;
        if (isRealCover(img.getAttribute('src'))) {
          card.dataset.extCardCovDone = '1';
          continue;
        }
        var rawTitle = titleEl.textContent.trim();
        var sp = rawTitle.split(/\s*[-–—]\s*/);
        var tName = sp[0].trim();
        var tArt = (sp[1] || '').trim();
        if (!tName) continue;

        card.dataset.extCardCovDone = '1';
        (function (targetImg, n, a) {
          requestTrackCover(n, a, function (url) {
            if (targetImg) targetImg.src = url;
          });
        })(img, tName, tArt);
      }
    }

    // B. 修正转发过去的表情包类型（防止变成 [图片]）+ 同步聊天列表预览
    if (typeof db !== 'undefined' && db && Array.isArray(db.characters)) {
      var listNeedRefresh = false;
      for (var cIdx = 0; cIdx < db.characters.length; cIdx++) {
        var ch = db.characters[cIdx];
        if (!ch || !Array.isArray(ch.history) || !ch.history.length) continue;
        var last = ch.history[ch.history.length - 1];
        if (!last) continue;

        var rawUrl = last.image || last.imgUrl || last.content || '';
        if ((last.type === 'image' || last.image) && typeof rawUrl === 'string' && isStickerUrl(rawUrl)) {
          last.type = 'sticker';
          last.stickerUrl = rawUrl;
          delete last.image;
          delete last.imgUrl;
          last.content = '[' + (ch.myName || '我') + '的表情包：表情]';
          listNeedRefresh = true;
        }
      }
      if (listNeedRefresh && typeof window.renderChatList === 'function') {
        try { window.renderChatList(); } catch (e) {}
      }
    }
  }

  // ------------------------------------------------------------
  // 7. 恢复聊天列表时间下方的红色未读消息条数角标
  // ------------------------------------------------------------
  var lastHistoryLenMap = {};

  function trackUnreadMessages() {
    if (typeof db === 'undefined' || !db || !Array.isArray(db.characters)) return;
    var chatScr = document.getElementById('chat-room-screen');
    var inChat = chatScr && chatScr.classList.contains('active');
    var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
    var needRenderList = false;

    for (var i = 0; i < db.characters.length; i++) {
      var c = db.characters[i];
      if (!c || !Array.isArray(c.history)) continue;
      var cid = String(c.id);
      var len = c.history.length;

      // 如果正在当前聊天窗口内，清零未读数
      if (inChat && curId === cid) {
        if (c.unread || c.unreadCount) {
          c.unread = 0;
          c.unreadCount = 0;
          needRenderList = true;
        }
        lastHistoryLenMap[cid] = len;
        continue;
      }

      if (!(cid in lastHistoryLenMap)) {
        lastHistoryLenMap[cid] = len;
        continue;
      }

      var prevLen = lastHistoryLenMap[cid];
      if (len > prevLen) {
        var addedAiCount = 0;
        for (var j = prevLen; j < len; j++) {
          var m = c.history[j];
          if (!m) continue;
          if (m.role === 'system' || m.isHidden || m.hideInChat || m.isMusicMemory) continue;
          if (m.role === 'assistant' || m.role === 'char' || m.sender === 'ai') {
            addedAiCount++;
          }
        }
        if (addedAiCount > 0) {
          c.unread = (Number(c.unread) || 0) + addedAiCount;
          c.unreadCount = (Number(c.unreadCount) || 0) + addedAiCount;
          needRenderList = true;
        }
        lastHistoryLenMap[cid] = len;
      }
    }

    if (needRenderList) {
      if (typeof window.saveData === 'function') {
        try { window.saveData(); } catch (e) {}
      }
      if (typeof window.renderChatList === 'function') {
        try { window.renderChatList(); } catch (e) {}
      }
    }
  }

  // ------------------------------------------------------------
  // 8. 锁屏通知格式化：屏蔽 [system-display:...] + 亲属卡/转账/红包格式化
  // ------------------------------------------------------------
  function formatLockscreenBody(rawBody) {
    if (!rawBody) return '';
    var s = String(rawBody).trim();
    if (/\[system-display:/i.test(s)) return ''; // 返回空串表示拦截该条通知
    if (/亲属卡|FAMILY_/i.test(s)) return '[亲属卡]';
    if (/转账/i.test(s)) return '[转账]';
    if (/红包/i.test(s)) return '[红包]';
    return s;
  }

  var notifSeq = 1;
  function patchNotifications() {
    var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (ln && typeof ln.schedule === 'function' && !ln.__extPatchedV7) {
      var origSchedule = ln.schedule.bind(ln);
      ln.schedule = function (options) {
        if (options && Array.isArray(options.notifications)) {
          var out = [];
          for (var i = 0; i < options.notifications.length; i++) {
            var n = options.notifications[i];
            if (!n) continue;
            if (/\[system-display:/i.test(String(n.title || ''))) continue;
            var cleanBody = formatLockscreenBody(n.body);
            if (!cleanBody) continue;
            var uid = ((Date.now() % 100000000) * 10 + (notifSeq++ % 10)) | 0;
            if (uid <= 0) uid = notifSeq + 1000;
            out.push(Object.assign({}, n, { id: uid, body: cleanBody }));
          }
          if (out.length === 0) return Promise.resolve({ notifications: [] });
          options = Object.assign({}, options, { notifications: out });
        }
        return origSchedule(options);
      };
      ln.__extPatchedV7 = true;
    }
  }

  // ------------------------------------------------------------
  // 9. 即时同步调度（解决教程页延迟 0.8s 闪烁 + 持续驱动封面同步）
  // ------------------------------------------------------------
  var timer = null;
  function runAllTasks() {
    timer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { patchNotifications(); } catch (e) {}
    try { scanLibraryMissingCovers(); } catch (e) {}
    try { enhanceFloatingBall(); } catch (e) {}
    try { markBilingualLyrics(); } catch (e) {}
    try { processChatAndList(); } catch (e) {}
    try { trackUnreadMessages(); } catch (e) {}
  }

  function scheduleRun() {
    if (timer) return;
    timer = setTimeout(runAllTasks, 60);
  }

  function initCharNetAvatarAndMusicEnrich() {
    runAllTasks();
    if (!window.__extV7Bound) {
      window.__extV7Bound = true;
      window.addEventListener('ovo-music-change', scheduleRun);
      var obs = new MutationObserver(scheduleRun);
      obs.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true
      });
      setInterval(runAllTasks, 900);
    }
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
