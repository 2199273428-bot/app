// ============================================================
// MiniPhone 扩展补丁 v6 (直接对接 music.js / music.css 原生架构)
// ============================================================
(function () {
  if (window.__extMusicPatchV6Loaded) return;
  window.__extMusicPatchV6Loaded = true;

  var DEFAULT_SVG_PREFIX = 'data:image/svg+xml';

  // ------------------------------------------------------------
  // 1. 样式补丁（单人歌词隐藏底部栏 + 双语只亮外语 + 悬浮球轮播 + 防闪烁）
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v6-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v6-style';
    style.textContent = [
      /* 聊天页仅限制最外层横向溢出 */
      '#chat-room-screen, #chat-screen, #message-area {',
      '  overflow-x: hidden !important;',
      '  max-width: 100vw !important;',
      '}',

      /* 单人听歌切到歌词页时，隐藏进度条上方的整行歌名、歌手与右侧图标/封面 */
      '.mp-lumen:not(:has(.mp-together-stage)):has(#ovo-stage-lyrics:not([hidden])) .mp-meta-row {',
      '  display: none !important;',
      '}',

      /* 外语双语歌词：中文翻译强制保持暗色，高亮始终锁定在外语原文 */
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
      '}',

      /* 教程/系统折叠面板防闪烁 */
      'details, details > summary {',
      '  -webkit-backface-visibility: hidden;',
      '  backface-visibility: hidden;',
      '}',

      /* 下单收据卡片 GPU 层锁定，防止 WKWebView 滚动时回收变白 */
      '.ext-receipt-lock {',
      '  transform: translate3d(0, 0, 0);',
      '  -webkit-transform: translate3d(0, 0, 0);',
      '  backface-visibility: hidden;',
      '  -webkit-backface-visibility: hidden;',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 封面缓存与曲库同步（直接写入 MusicLibrary tracks，彻底杜绝绿胶）
  // ------------------------------------------------------------
  var COVER_CACHE_KEY = 'ext_ovo_cover_map_v6';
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

  // ------------------------------------------------------------
  // 3. 单线程低频封面补全队列（避免并发抢占梯子音频带宽）
  // ------------------------------------------------------------
  var pendingCoverTasks = [];
  var inflightCover = {};
  var noCoverSet = {};
  var coverWorkerBusy = false;

  function fetchRealCoverForSong(name, artist) {
    var q = (name + ' ' + (artist || '')).trim();
    if (!q) return Promise.resolve('');

    // 优先使用内置 MusicProviders 搜索（自带网易云/QQ/酷我/iTunes兜底）
    var pSearch = (window.MusicProviders && typeof window.MusicProviders.run === 'function')
      ? window.MusicProviders.run('search', q, 'netease', { page: 1 })
          .then(function (res) {
            var tracks = (res && res.tracks) || [];
            for (var i = 0; i < tracks.length; i++) {
              if (isRealCover(tracks[i].cover)) return tracks[i].cover;
            }
            return '';
          })
          .catch(function () { return ''; })
      : Promise.resolve('');

    return pSearch.then(function (cov) {
      if (isRealCover(cov)) return cov;
      // 兜底：网易云公开搜索接口直查封面
      return fetch('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(q) + '&type=1&limit=3')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var songs = d && d.result && d.result.songs;
          var pic = songs && songs[0] && songs[0].album && songs[0].album.picUrl;
          return isRealCover(pic) ? pic.replace(/^http:/, 'https:') + '?param=300y300' : '';
        })
        .catch(function () { return ''; });
    });
  }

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
    // 如果音频正在缓冲加载，延后 800ms 再抓封面，优先保听歌流畅
    if (window.MusicPlayer && (window.MusicPlayer.state.status === 'loading' || window.MusicPlayer.state.status === 'buffering')) {
      setTimeout(processNextCoverTask, 800);
      return;
    }
    var task = pendingCoverTasks.shift();
    coverWorkerBusy = true;

    fetchRealCoverForSong(task.name, task.artist)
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
        setTimeout(processNextCoverTask, 450);
      });
  }

  function syncCoverIntoLibrary(name, artist, url) {
    if (!window.MusicLibrary || typeof window.MusicLibrary.data !== 'function') return;
    var lib = window.MusicLibrary.data();
    if (!lib || !Array.isArray(lib.tracks)) return;
    var targetKey = songCacheKey(name, artist);
    var updated = false;
    for (var i = 0; i < lib.tracks.length; i++) {
      var t = lib.tracks[i];
      if (!t || isRealCover(t.cover)) continue;
      if (songCacheKey(t.name, t.artist) === targetKey || (!artist && norm(t.name) === norm(name))) {
        t.cover = url;
        updated = true;
      }
    }
    if (updated) {
      try { window.MusicLibrary.save(); } catch (e) {}
      window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
    }
  }

  // ------------------------------------------------------------
  // 4. 挂载 MusicLibrary & MusicPlayer：自动补全曲库封面 + 代理断流自愈
  // ------------------------------------------------------------
  function hookMusicCore() {
    if (window.MusicLibrary && !window.MusicLibrary.__extHookedV6) {
      window.MusicLibrary.__extHookedV6 = true;
      var origRemember = window.MusicLibrary.remember;
      window.MusicLibrary.remember = function (items) {
        var res = origRemember.apply(this, arguments);
        if (Array.isArray(res)) {
          for (var i = 0; i < res.length; i++) {
            var t = res[i];
            if (!t) continue;
            if (isRealCover(t.cover)) {
              putCoverCache(t.name, t.artist, t.cover);
            } else {
              var cached = getCoverCache(t.name, t.artist);
              if (cached) {
                t.cover = cached;
              } else if (i < 6) {
                // 仅自动预抓前 6 首缺封面的歌，避免队列 30 首同时请求拖慢网络
                requestTrackCover(t.name, t.artist);
              }
            }
          }
        }
        return res;
      };
    }

    if (window.MusicPlayer && !window.MusicPlayer.__extHookedV6) {
      window.MusicPlayer.__extHookedV6 = true;
      var origPlay = window.MusicPlayer.play;
      window.MusicPlayer.play = function (key, options) {
        var t = window.MusicLibrary && window.MusicLibrary.find ? window.MusicLibrary.find(key) : null;
        if (t) {
          if (isRealCover(t.cover)) {
            putCoverCache(t.name, t.artist, t.cover);
          } else {
            var cached = getCoverCache(t.name, t.artist);
            if (cached) {
              t.cover = cached;
            } else {
              // 优先把当前播放歌曲插队到封面队列最前面
              requestTrackCover(t.name, t.artist);
            }
          }
        }
        return origPlay.apply(this, arguments);
      };
    }

    // 音频卡顿/断流自动续播保护（减轻梯子波动导致的停顿）
    if (window.MusicPlayer && window.MusicPlayer.audio && !window.MusicPlayer.audio.__extStallGuard) {
      var aud = window.MusicPlayer.audio;
      aud.__extStallGuard = true;
      var retryCount = 0;
      aud.addEventListener('playing', function () { retryCount = 0; });
      aud.addEventListener('stalled', function () {
        if (aud.paused || !aud.src || retryCount >= 2) return;
        retryCount++;
        var savedPos = aud.currentTime || 0;
        setTimeout(function () {
          if (!aud.paused && aud.readyState < 3 && aud.src) {
            try {
              aud.load();
              if (savedPos > 0) aud.currentTime = savedPos;
              aud.play().catch(function () {});
            } catch (e) {}
          }
        }, 1600);
      });
    }
  }

  // ------------------------------------------------------------
  // 5. 悬浮播放器 (#music-floating-ball)：补全封面 + 「歌名 - 作者」滑动轮播
  // ------------------------------------------------------------
  function enhanceFloatingBall() {
    var ball = document.getElementById('music-floating-ball');
    if (!ball || ball.hidden) return;
    var cur = window.MusicPlayer && typeof window.MusicPlayer.current === 'function' ? window.MusicPlayer.current() : null;
    if (!cur) return;

    // 1) 同步真实封面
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

    // 2) 标题改为「歌名 - 作者」，超长自动平滑轮播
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
  // 6. 外语双语歌词标记（配合 CSS :has 锁定高亮在外语原文，中文保持暗色）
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
  // 7. 补全当前可见列表行（最近收听 / 播放队列）的缺失封面
  // ------------------------------------------------------------
  function fillVisibleMusicRows() {
    var scr = document.getElementById('music-standalone-screen');
    if (!scr || !scr.classList.contains('active')) return;
    var rows = scr.querySelectorAll('.music-song');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.dataset.extCoverChecked === '1') continue;
      var img = row.querySelector('.music-song-cover img');
      if (!img) continue;
      if (isRealCover(img.getAttribute('src'))) {
        row.dataset.extCoverChecked = '1';
        continue;
      }
      var titleEl = row.querySelector('.music-song-title');
      var artEl = row.querySelector('.music-song-artist');
      var title = titleEl ? titleEl.textContent.trim() : '';
      var artist = artEl ? artEl.textContent.split(/[·•]/)[0].trim() : '';
      if (!title) continue;

      row.dataset.extCoverChecked = '1';
      (function (targetImg, t, a) {
        requestTrackCover(t, a, function (url) {
          if (targetImg) targetImg.src = url;
        });
      })(img, title, artist);
    }
  }

  // ------------------------------------------------------------
  // 8. 聊天区：AI 分享音乐卡片封面 + 下单收据防滚动消失 + 转发预览同步
  // ------------------------------------------------------------
  var receiptSnapshots = {};

  function processChatArea() {
    var msgArea = document.getElementById('message-area');
    if (!msgArea) return;

    // A. AI 分享的音乐卡片补全右侧封面（如 "Daylight - Harry Styles" + "Music"）
    var divs = msgArea.querySelectorAll('div');
    for (var i = 0; i < divs.length; i++) {
      var card = divs[i];
      if (card.dataset.extSharedMusicDone === '1') continue;
      var txt = (card.innerText || '').trim();
      if (!txt || txt.indexOf('Music') < 0 || txt.length > 260) continue;
      if (/耳机分你一半|一起听歌/.test(txt)) continue;

      var r = card.getBoundingClientRect();
      if (r.width < 170 || r.width > 330 || r.height < 60 || r.height > 155) continue;

      var lines = txt.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      if (lines.length < 2) continue;
      var title = lines[0], artist = '';
      if (/\s[-–—]\s/.test(title)) {
        var sp = title.split(/\s*[-–—]\s*/);
        title = sp[0].trim();
        artist = sp[1].trim();
      }
      if (!title) continue;

      // 找到右侧小方块图标容器
      var iconBox = null;
      var inner = card.querySelectorAll('img, div, span');
      for (var j = 0; j < inner.length; j++) {
        var el = inner[j];
        var cr = el.getBoundingClientRect();
        if (cr.width >= 36 && cr.width <= 72 && Math.abs(cr.width - cr.height) <= 8 &&
            cr.left > r.left + r.width * 0.5) {
          iconBox = el;
          break;
        }
      }
      if (!iconBox) continue;

      card.dataset.extSharedMusicDone = '1';
      (function (box, t, a) {
        requestTrackCover(t, a, function (url) {
          if (box.tagName === 'IMG') {
            box.src = url;
            box.style.objectFit = 'cover';
          } else {
            box.innerHTML = '<img src="' + url + '" style="width:100%;height:100%;object-fit:cover;border-radius:8px;display:block;" referrerpolicy="no-referrer" alt="">';
          }
        });
      })(iconBox, title, artist);
    }

    // B. 下单收据卡片防滚动回收变白
    var bubbles = msgArea.querySelectorAll('.message-bubble, .msg-bubble, .chat-bubble, [class*="bubble"]');
    for (var bIdx = 0; bIdx < bubbles.length; bIdx++) {
      var b = bubbles[bIdx];
      var row = b.closest('[data-msg-id], [data-id], .message-item, .msg-row') || b.parentElement;
      var key = (row && (row.dataset.msgId || row.dataset.id)) || ('b_' + bIdx);
      var html = (b.innerHTML || '').trim();
      var text = (b.textContent || '').trim();

      if (html.length > 40 && (/MART|NO\.|即时送达|小票|订单|¥\s*\d+/i.test(text) || b.querySelector('table'))) {
        receiptSnapshots[key] = html;
        b.classList.add('ext-receipt-lock');
      } else if (!html && !text && receiptSnapshots[key]) {
        b.innerHTML = receiptSnapshots[key];
        b.classList.add('ext-receipt-lock');
      }
    }
  }

  // 转发图片/表情包后，聊天列表外面立即显示 [图片] / [表情包]
  function hookRenderChatList() {
    if (typeof window.renderChatList !== 'function' || window.renderChatList.__extHookedV6) return;
    var origRenderList = window.renderChatList;
    window.renderChatList = function () {
      try {
        if (typeof db !== 'undefined' && db) {
          var pools = [db.chats, db.characters];
          for (var p = 0; p < pools.length; p++) {
            var arr = pools[p];
            if (!Array.isArray(arr)) continue;
            for (var i = 0; i < arr.length; i++) {
              var item = arr[i];
              var msgs = (item && (item.messages || item.history)) || [];
              if (!msgs.length) continue;
              var last = msgs[msgs.length - 1];
              if (!last) continue;
              var raw = String(last.content || last.text || '').trim();
              var tp = String(last.type || '').toLowerCase();
              var tag = '';
              if (tp === 'sticker' || /^\[sticker[:\]]/i.test(raw) || /sticker|emoji/i.test(tp)) {
                tag = '[表情包]';
              } else if (tp === 'image' || /^\[img[:\]]/i.test(raw) || /^data:image\//i.test(raw) ||
                /^https?:\/\/\S+\.(png|jpg|jpeg|gif|webp)(\?\S*)?$/i.test(raw)) {
                tag = '[图片]';
              }
              if (tag && item.lastMessage !== tag) {
                item.lastMessage = tag;
              }
            }
          }
        }
      } catch (e) {}
      return origRenderList.apply(this, arguments);
    };
    window.renderChatList.__extHookedV6 = true;
  }

  // ------------------------------------------------------------
  // 9. 通知过滤（屏蔽 [system-display:...]）+ 强制唯一 ID 防多条覆盖
  // ------------------------------------------------------------
  var notifSeq = 1;
  function patchNotifications() {
    var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (!ln || typeof ln.schedule !== 'function' || ln.__extPatchedV6) return;
    var origSchedule = ln.schedule.bind(ln);
    ln.schedule = function (options) {
      if (options && Array.isArray(options.notifications)) {
        var out = [];
        for (var i = 0; i < options.notifications.length; i++) {
          var n = options.notifications[i];
          if (!n) continue;
          if (/\[system-display:/i.test(String(n.body || '')) || /\[system-display:/i.test(String(n.title || ''))) {
            continue;
          }
          var uid = ((Date.now() % 100000000) * 10 + (notifSeq++ % 10)) | 0;
          if (uid <= 0) uid = notifSeq + 1000;
          out.push(Object.assign({}, n, { id: uid }));
        }
        if (out.length === 0) return Promise.resolve({ notifications: [] });
        options = Object.assign({}, options, { notifications: out });
      }
      return origSchedule(options);
    };
    ln.__extPatchedV6 = true;
  }

  // ------------------------------------------------------------
  // 10. 精准监听（不监听 attributes，彻底杜绝教程/系统页闪烁）
  // ------------------------------------------------------------
  var debounceTimer = null;
  function syncAll() {
    debounceTimer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { hookMusicCore(); } catch (e) {}
    try { hookRenderChatList(); } catch (e) {}
    try { patchNotifications(); } catch (e) {}
    try { enhanceFloatingBall(); } catch (e) {}
    try { markBilingualLyrics(); } catch (e) {}
    try { fillVisibleMusicRows(); } catch (e) {}
    try { processChatArea(); } catch (e) {}
  }

  function scheduleSync() {
    if (debounceTimer) return;
    debounceTimer = setTimeout(syncAll, 150);
  }

  function initCharNetAvatarAndMusicEnrich() {
    syncAll();
    if (!window.__extV6Bound) {
      window.__extV6Bound = true;
      window.addEventListener('ovo-music-change', scheduleSync);
      var obs = new MutationObserver(scheduleSync);
      obs.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true
      });
    }
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
