// ============================================================
// MiniPhone 扩展补丁 v10
// 修复：锁屏媒体控件封面与Morri / 未读红点角标 / 搜歌与分享卡片封面
//       队列切歌不丢列表+歌单添加到播放列表 / 转发图片表情包秒刷新列表
// ============================================================
(function () {
  if (window.__extMusicPatchV10Loaded) return;
  window.__extMusicPatchV10Loaded = true;

  var DEFAULT_SVG_PREFIX = 'data:image/svg+xml';
  var VINYL_FALLBACK_SVG = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">' +
    '<rect width="120" height="120" rx="14" fill="#18191c"/>' +
    '<circle cx="60" cy="60" r="44" fill="#111215" stroke="#2c2e35" stroke-width="2"/>' +
    '<circle cx="60" cy="60" r="32" fill="none" stroke="#23252b" stroke-width="1.5"/>' +
    '<circle cx="60" cy="60" r="18" fill="#ff5468"/>' +
    '<circle cx="60" cy="60" r="5" fill="#18191c"/>' +
    '</svg>'
  );

  // ------------------------------------------------------------
  // 1. 样式补丁
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v10-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v10-style';
    style.textContent = [
      '#chat-room-screen, #chat-screen, #message-area {',
      '  overflow-x: hidden !important;',
      '  max-width: 100vw !important;',
      '}',

      /* 单人听歌切到歌词页时，隐藏进度条上方的歌名、歌手与右侧小封面 */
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
      '}',

      /* 播放队列删除按钮 & 歌单详情页添加按钮 */
      '.ext-q-del-btn, .ext-pl-addq-btn {',
      '  width: 28px;',
      '  height: 28px;',
      '  border: none;',
      '  background: transparent;',
      '  color: var(--c-music-accent, #8c9398);',
      '  font-size: 17px;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  border-radius: 50%;',
      '  cursor: pointer;',
      '  flex-shrink: 0;',
      '}',
      '.ext-q-del-btn:active, .ext-pl-addq-btn:active { background: rgba(128,128,128,0.16); }',

      /* 桌面自定义图标拖拽反馈 */
      '.ext-home-icon-dragging {',
      '  opacity: 0.78 !important;',
      '  transform: scale(1.08) !important;',
      '  z-index: 999 !important;',
      '  transition: none !important;',
      '}',

      /* 兜底未读红点角标 */
      '.ext-unread-badge {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  min-width: 18px;',
      '  height: 18px;',
      '  padding: 0 5px;',
      '  border-radius: 9px;',
      '  background: #ff3b30;',
      '  color: #ffffff;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  line-height: 1;',
      '  margin-top: 4px;',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 封面真实地址解包 + 缓存 + 多路抓取
  // ------------------------------------------------------------
  var COVER_CACHE_KEY = 'ext_ovo_cover_map_v10';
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

  function isDirectImageUrl(url) {
    if (!url || typeof url !== 'string') return false;
    var u = url.trim();
    if (!u || u.indexOf(DEFAULT_SVG_PREFIX) === 0) return false;
    if (/gdstudio\.xyz\/api\.php\?.*types=pic/i.test(u)) return false;
    return /^(https?:\/\/|data:image\/(png|jpeg|jpg|webp)|blob:)/i.test(u);
  }

  function putCoverCache(name, artist, url) {
    if (!isDirectImageUrl(url)) return;
    var k1 = songCacheKey(name, artist);
    var k2 = norm(name);
    if (!k1) return;
    var dirty = false;
    if (coverMap[k1] !== url) { coverMap[k1] = url; dirty = true; }
    if (k2 && !coverMap[k2]) { coverMap[k2] = url; dirty = true; }
    if (dirty) {
      try {
        var keys = Object.keys(coverMap);
        if (keys.length > 450) {
          for (var i = 0; i < 90; i++) delete coverMap[keys[i]];
        }
        localStorage.setItem(COVER_CACHE_KEY, JSON.stringify(coverMap));
      } catch (e) {}
    }
  }

  function getCoverCache(name, artist) {
    var k1 = songCacheKey(name, artist);
    if (k1 && isDirectImageUrl(coverMap[k1])) return coverMap[k1];
    if (!artist) {
      var k2 = norm(name);
      if (k2 && isDirectImageUrl(coverMap[k2])) return coverMap[k2];
    }
    return '';
  }

  function resolveGdPicJson(picApiUrl) {
    return fetch(picApiUrl)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var real = d && (d.url || (d.data && d.data.url));
        return isDirectImageUrl(real) ? real.replace(/^http:/, 'https:') : '';
      })
      .catch(function () { return ''; });
  }

  function fetchRealCoverFast(name, artist, existingCover) {
    if (isDirectImageUrl(existingCover)) return Promise.resolve(existingCover);
    var tasks = [];
    if (existingCover && /gdstudio\.xyz\/api\.php\?.*types=pic/i.test(existingCover)) {
      tasks.push(resolveGdPicJson(existingCover));
    }
    var q = (String(name || '') + ' ' + String(artist || '')).trim();
    if (q) {
      tasks.push(
        fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&entity=song&limit=1')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var art = d && d.results && d.results[0] && d.results[0].artworkUrl100;
            return isDirectImageUrl(art) ? art.replace('100x100bb', '400x400bb') : '';
          })
          .catch(function () { return ''; })
      );
      tasks.push(
        fetch('https://music.163.com/api/search/get/web?s=' + encodeURIComponent(q) + '&type=1&limit=2')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var songs = d && d.result && d.result.songs;
            var pic = songs && songs[0] && songs[0].album && songs[0].album.picUrl;
            return isDirectImageUrl(pic) ? pic.replace(/^http:/, 'https:') + '?param=300y300' : '';
          })
          .catch(function () { return ''; })
      );
    }
    if (!tasks.length) return Promise.resolve('');
    return new Promise(function (resolve) {
      var settled = 0, done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(''); } }, 3200);
      tasks.forEach(function (p) {
        p.then(function (url) {
          if (!done && isDirectImageUrl(url)) { done = true; clearTimeout(timer); resolve(url); }
        }).finally(function () {
          settled++;
          if (!done && settled >= tasks.length) { done = true; clearTimeout(timer); resolve(''); }
        });
      });
    });
  }

  var pendingCoverTasks = [], inflightCover = {}, noCoverSet = {}, coverWorkerBusy = false;

  function requestTrackCover(name, artist, existingCover, callback) {
    var key = songCacheKey(name, artist);
    if (!key) return;
    var hit = getCoverCache(name, artist);
    if (hit) { if (callback) callback(hit); return; }
    if (inflightCover[key] || noCoverSet[key]) return;
    inflightCover[key] = true;
    pendingCoverTasks.push({ name: name, artist: artist, existingCover: existingCover || '', key: key, callback: callback });
    processNextCoverTask();
  }

  function processNextCoverTask() {
    if (coverWorkerBusy || pendingCoverTasks.length === 0) return;
    var task = pendingCoverTasks.shift();
    coverWorkerBusy = true;
    fetchRealCoverFast(task.name, task.artist, task.existingCover)
      .then(function (url) {
        if (isDirectImageUrl(url)) {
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
        setTimeout(processNextCoverTask, 220);
      });
  }

  function syncCoverIntoLibrary(name, artist, url) {
    var updated = false;
    var targetKey = songCacheKey(name, artist);
    if (typeof db !== 'undefined' && db && db.musicLibrary && Array.isArray(db.musicLibrary.tracks)) {
      var list = db.musicLibrary.tracks;
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        if (!t || isDirectImageUrl(t.cover)) continue;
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
      syncLockscreenMediaSession();
      window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: false } }));
    }
  }

  // 扫描曲库 + 搜歌页面所有可见歌曲行补全封面
  function scanLibraryAndVisibleCovers() {
    if (typeof db !== 'undefined' && db && db.musicLibrary && Array.isArray(db.musicLibrary.tracks)) {
      var tracks = db.musicLibrary.tracks;
      var curKey = db.musicLibrary.current;
      var changed = false;

      if (curKey) {
        var curTrack = tracks.find(function (x) { return x && x.key === curKey; });
        if (curTrack && !isDirectImageUrl(curTrack.cover)) {
          var hitCur = getCoverCache(curTrack.name, curTrack.artist);
          if (hitCur) { curTrack.cover = hitCur; changed = true; }
          else requestTrackCover(curTrack.name, curTrack.artist, curTrack.cover);
        }
      }

      var priorityKeys = [].concat(db.musicLibrary.recent || [], (db.musicLibrary.queue || []).slice(0, 15));
      for (var i = 0; i < priorityKeys.length; i++) {
        var t = tracks.find(function (x) { return x && x.key === priorityKeys[i]; });
        if (!t) continue;
        if (isDirectImageUrl(t.cover)) {
          putCoverCache(t.name, t.artist, t.cover);
        } else {
          var hit = getCoverCache(t.name, t.artist);
          if (hit) { t.cover = hit; changed = true; }
          else requestTrackCover(t.name, t.artist, t.cover);
        }
      }
      if (changed) {
        window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: false } }));
      }
    }

    // 扫描搜歌页 / 队列 / 最近收听所有可见 .music-song 行，直接补封面到 DOM
    var scr = document.getElementById('music-standalone-screen');
    if (scr && scr.classList.contains('active')) {
      var rows = scr.querySelectorAll('.music-song');
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        var img = row.querySelector('.music-song-cover img');
        if (!img) continue;
        var curSrc = img.getAttribute('src') || '';
        if (isDirectImageUrl(curSrc)) continue;

        var titleEl = row.querySelector('.music-song-title');
        var artEl = row.querySelector('.music-song-artist');
        var title = titleEl ? titleEl.textContent.trim() : '';
        var artist = artEl ? artEl.textContent.split(/[·•]/)[0].trim() : '';
        if (!title) continue;

        var cached = getCoverCache(title, artist);
        if (cached) {
          img.src = cached;
        } else if (row.dataset.extCovReq !== '1') {
          row.dataset.extCovReq = '1';
          (function (targetImg, n, a, oldUrl) {
            requestTrackCover(n, a, oldUrl, function (url) {
              if (targetImg) targetImg.src = url;
            });
          })(img, title, artist, curSrc);
        }
      }
    }
  }

  // ------------------------------------------------------------
  // 3. 锁屏媒体控件接管：播歌时显示歌名/歌手/真实专辑封面，待机保活改为「Morri：」
  // ------------------------------------------------------------
  function syncLockscreenMediaSession() {
    if (!navigator.mediaSession || typeof MediaMetadata === 'undefined') return;
    var cur = (window.MusicPlayer && typeof window.MusicPlayer.current === 'function')
      ? window.MusicPlayer.current()
      : null;
    var status = (window.MusicPlayer && window.MusicPlayer.state && window.MusicPlayer.state.status) || 'idle';

    try {
      if (cur && (status === 'playing' || status === 'paused' || status === 'buffering')) {
        var cov = isDirectImageUrl(cur.cover) ? cur.cover : getCoverCache(cur.name, cur.artist);
        var md = navigator.mediaSession.metadata;
        var needUpdate = !md || md.title !== cur.name || md.artist !== cur.artist ||
          (isDirectImageUrl(cov) && (!md.artwork || !md.artwork[0] || md.artwork[0].src !== cov));
        if (needUpdate) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: cur.name,
            artist: cur.artist || 'Morri：',
            album: cur.album || 'Music',
            artwork: isDirectImageUrl(cov) ? [{ src: cov, sizes: '300x300', type: 'image/jpeg' }] : []
          });
        }
        navigator.mediaSession.playbackState = (status === 'paused') ? 'paused' : 'playing';
      } else {
        var curMd = navigator.mediaSession.metadata;
        if (curMd && /UwU/i.test(String(curMd.title || ''))) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: 'Morri：',
            artist: '运行中',
            album: '',
            artwork: []
          });
        }
      }
    } catch (e) {}
  }

  // ------------------------------------------------------------
  // 4. AI 分享卡片黑胶/封面修复 + 队列切歌不丢列表 + 歌单添加到播放列表
  // ------------------------------------------------------------
  function enhanceMusicCardsAndQueue() {
    // A. AI 分享音乐卡片 (.wx-music-card) 补全真实封面或黑胶图标（不再破图）
    var msgArea = document.getElementById('message-area');
    if (msgArea) {
      var cards = msgArea.querySelectorAll('.wx-music-card');
      for (var c = 0; c < cards.length; c++) {
        var card = cards[c];
        var img = card.querySelector('.wx-music-cover');
        var titleEl = card.querySelector('.wx-music-title');
        if (!img || !titleEl) continue;
        var curSrc = img.getAttribute('src') || '';
        if (isDirectImageUrl(curSrc)) continue;

        var rawTitle = titleEl.textContent.trim();
        var sp = rawTitle.split(/\s*[-–—]\s*/);
        var tName = sp[0].trim();
        var tArt = (sp[1] || '').trim();
        if (!tName) continue;

        var hit = getCoverCache(tName, tArt);
        if (hit) {
          img.src = hit;
          continue;
        }
        // 先用黑胶默认图兜底，防止出现系统破图方框
        if (!curSrc || curSrc.indexOf('data:image/svg') === 0 || img.naturalWidth === 0) {
          img.src = VINYL_FALLBACK_SVG;
        }
        if (card.dataset.extCardCovReq !== '1') {
          card.dataset.extCardCovReq = '1';
          (function (targetImg, n, a, oldSrc) {
            requestTrackCover(n, a, oldSrc, function (url) {
              if (targetImg) targetImg.src = url;
            });
          })(img, tName, tArt, curSrc);
        }
      }
    }

    // B. 拦截队列弹窗内切歌：保留完整播放列表，不让其他歌消失，且不闪烁重绘整个屏幕
    if (!window.__extQueuePreserveBound) {
      window.__extQueuePreserveBound = true;
      document.addEventListener('click', function (e) {
        var songRow = e.target && e.target.closest ? e.target.closest('#music-standalone-screen .music-sheet-body .music-song[data-play-key]') : null;
        if (!songRow) return;
        if (e.target.closest('.ext-q-del-btn, [data-song-menu], [data-del-recent]')) return;

        var key = songRow.getAttribute('data-play-key');
        if (!key || typeof db === 'undefined' || !db || !db.musicLibrary) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        var fullQueue = Array.isArray(db.musicLibrary.queue) ? db.musicLibrary.queue.slice() : [key];
        if (fullQueue.indexOf(key) < 0) fullQueue.unshift(key);

        // 原地更新高亮，不关闭/闪烁弹窗
        var allRows = songRow.parentElement.querySelectorAll('.music-song');
        for (var i = 0; i < allRows.length; i++) {
          allRows[i].toggleAttribute('data-playing', allRows[i] === songRow);
        }

        if (window.MusicPlayer && typeof window.MusicPlayer.play === 'function') {
          void window.MusicPlayer.play(key, { queue: fullQueue, index: fullQueue.indexOf(key) });
        }
      }, true);
    }

    // C. 改写 AI 分享点击播放：仅把 AI 分享的那 1 首加入播放列表
    if (typeof window.__playMusicByMeta === 'function' && !window.__playMusicByMeta.__v10Patched) {
      window.__playMusicByMeta = async function (meta) {
        if (!meta) return;
        if (typeof window.openMusicStandaloneApp === 'function') {
          window.openMusicStandaloneApp();
        }
        var lib = (typeof db !== 'undefined' && db && db.musicLibrary) ? db.musicLibrary : null;
        var targetKey = '';

        if (meta.platform && meta.trackId && window.MusicLibrary && window.MusicLibrary.find(meta.platform + ':' + meta.trackId)) {
          targetKey = meta.platform + ':' + meta.trackId;
        } else if (typeof window.__searchOnlineMusicFn === 'function') {
          var found = await window.__searchOnlineMusicFn(((meta.name || '') + ' ' + (meta.artist || '')).trim());
          if (Array.isArray(found) && found[0]) {
            targetKey = found[0].key;
            if (isDirectImageUrl(meta.cover) && !isDirectImageUrl(found[0].cover)) {
              found[0].cover = meta.cover;
            }
          }
        }

        if (targetKey && window.MusicPlayer && typeof window.MusicPlayer.play === 'function') {
          var existingQueue = (lib && Array.isArray(lib.queue)) ? lib.queue.slice() : [];
          if (existingQueue.indexOf(targetKey) < 0) {
            existingQueue.unshift(targetKey);
          }
          void window.MusicPlayer.play(targetKey, { queue: existingQueue, index: existingQueue.indexOf(targetKey) });
          window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
        } else if (typeof showToast === 'function') {
          showToast('暂未找到可播放音源');
        }
      };
      window.__playMusicByMeta.__v10Patched = true;
    }

    // D. 歌单详情页 (.sp-detail-row) 每首歌右侧增加「＋」添加到播放列表按钮
    var detailRows = document.querySelectorAll('#music-standalone-screen .sp-detail-row[data-play-key]');
    for (var d = 0; d < detailRows.length; d++) {
      var dRow = detailRows[d];
      if (dRow.querySelector('.ext-pl-addq-btn')) continue;
      var dKey = dRow.getAttribute('data-play-key');
      var addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'ext-pl-addq-btn';
      addBtn.setAttribute('aria-label', '添加到播放列表');
      addBtn.textContent = '＋';
      (function (k) {
        addBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          if (typeof db !== 'undefined' && db && db.musicLibrary) {
            db.musicLibrary.queue = Array.isArray(db.musicLibrary.queue) ? db.musicLibrary.queue : [];
            if (db.musicLibrary.queue.indexOf(k) < 0) {
              db.musicLibrary.queue.push(k);
            }
            if (window.MusicLibrary && typeof window.MusicLibrary.save === 'function') window.MusicLibrary.save();
          }
          if (typeof showToast === 'function') showToast('已添加到播放列表');
        }, true);
      })(dKey);
      var heartBtn = dRow.querySelector('.sp-detail-heart');
      if (heartBtn) dRow.insertBefore(addBtn, heartBtn);
      else dRow.appendChild(addBtn);
    }

    // E. 歌曲菜单与播放队列弹窗增强（删除单曲 / 清空队列）
    var sheetBody = document.querySelector('#music-standalone-screen .music-sheet-body');
    if (sheetBody) {
      var addToPlBtn = sheetBody.querySelector('[data-act="add-to-pl-picker"][data-key]');
      if (addToPlBtn && !sheetBody.querySelector('[data-ext-add-queue]')) {
        var songKey = addToPlBtn.getAttribute('data-key');
        var qBtn = document.createElement('button');
        qBtn.type = 'button';
        qBtn.className = 'music-opt-row';
        qBtn.setAttribute('data-ext-add-queue', songKey);
        qBtn.textContent = '添加到播放列表';
        qBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof db !== 'undefined' && db && db.musicLibrary) {
            db.musicLibrary.queue = Array.isArray(db.musicLibrary.queue) ? db.musicLibrary.queue : [];
            if (db.musicLibrary.queue.indexOf(songKey) < 0) {
              db.musicLibrary.queue.push(songKey);
            }
            if (window.MusicLibrary && typeof window.MusicLibrary.save === 'function') window.MusicLibrary.save();
          }
          var closeBtn = document.querySelector('#music-standalone-screen [data-act="close-sheet"]');
          if (closeBtn) closeBtn.click();
          if (typeof showToast === 'function') showToast('已添加到播放列表');
        });
        addToPlBtn.insertAdjacentElement('beforebegin', qBtn);
      }

      var sheetHead = document.querySelector('#music-standalone-screen .music-sheet-head');
      var headTitle = sheetHead ? sheetHead.querySelector('h3') : null;
      if (headTitle && /^播放队列/.test((headTitle.textContent || '').trim())) {
        if (!sheetHead.querySelector('[data-ext-clear-queue]')) {
          var clrBtn = document.createElement('button');
          clrBtn.type = 'button';
          clrBtn.className = 'music-clear-link';
          clrBtn.setAttribute('data-ext-clear-queue', '1');
          clrBtn.style.marginRight = '8px';
          clrBtn.textContent = '清空';
          clrBtn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof db !== 'undefined' && db && db.musicLibrary) {
              db.musicLibrary.queue = [];
              if (window.MusicLibrary && typeof window.MusicLibrary.save === 'function') window.MusicLibrary.save();
            }
            sheetBody.innerHTML = '<div style="text-align:center;padding:24px;color:var(--c-music-accent);">播放列表已清空</div>';
            headTitle.textContent = '播放队列 (0)';
            if (typeof showToast === 'function') showToast('已清空播放列表');
          });
          var closeIconBtn = sheetHead.querySelector('[data-act="close-sheet"]');
          if (closeIconBtn) sheetHead.insertBefore(clrBtn, closeIconBtn);
        }

        var rows = sheetBody.querySelectorAll('.music-song[data-play-key]');
        for (var i = 0; i < rows.length; i++) {
          var row = rows[i];
          if (row.querySelector('.ext-q-del-btn')) continue;
          var k = row.getAttribute('data-play-key');
          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'ext-q-del-btn';
          delBtn.setAttribute('aria-label', '从播放列表删除');
          delBtn.textContent = '×';
          (function (targetKey, rowEl) {
            delBtn.addEventListener('click', function (e) {
              e.preventDefault();
              e.stopPropagation();
              e.stopImmediatePropagation();
              if (typeof db !== 'undefined' && db && db.musicLibrary && Array.isArray(db.musicLibrary.queue)) {
                db.musicLibrary.queue = db.musicLibrary.queue.filter(function (x) { return x !== targetKey; });
                if (window.MusicLibrary && typeof window.MusicLibrary.save === 'function') window.MusicLibrary.save();
                headTitle.textContent = '播放队列 (' + db.musicLibrary.queue.length + ')';
              }
              rowEl.remove();
              if (typeof showToast === 'function') showToast('已从播放列表移除');
            }, true);
          })(k, row);
          row.appendChild(delBtn);
        }
      }
    }
  }

  // ------------------------------------------------------------
  // 5. 悬浮球 (#music-floating-ball)：封面 + 「歌名 - 作者」滑动轮播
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
      var cov = isDirectImageUrl(cur.cover) ? cur.cover : getCoverCache(cur.name, cur.artist);
      if (isDirectImageUrl(cov) && img.src !== cov) {
        img.src = cov;
      } else if (!isDirectImageUrl(cov)) {
        requestTrackCover(cur.name, cur.artist, cur.cover, function (url) {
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
  // 6. 外语双语歌词高亮标记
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
  // 7. 恢复聊天列表红色未读消息条数角标
  // ------------------------------------------------------------
  var lastHistoryLenMap = {};

  function trackAndRenderUnreadBadges() {
    if (typeof db === 'undefined' || !db || !Array.isArray(db.characters)) return;
    var chatScr = document.getElementById('chat-room-screen');
    var inChat = chatScr && chatScr.classList.contains('active');
    var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
    var needSave = false;

    for (var i = 0; i < db.characters.length; i++) {
      var c = db.characters[i];
      if (!c || !Array.isArray(c.history)) continue;
      var cid = String(c.id);
      var len = c.history.length;

      if (inChat && curId === cid) {
        if (c.unread || c.unreadCount) {
          c.unread = 0;
          c.unreadCount = 0;
          needSave = true;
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
        var added = 0;
        for (var j = prevLen; j < len; j++) {
          var m = c.history[j];
          if (!m || m.role === 'system' || m.isHidden || m.hideInChat || m.isMusicMemory) continue;
          if (m.role === 'assistant' || m.role === 'char' || m.sender === 'ai') {
            added++;
          }
        }
        if (added > 0) {
          c.unread = (Number(c.unread) || 0) + added;
          c.unreadCount = (Number(c.unreadCount) || 0) + added;
          needSave = true;
        }
        lastHistoryLenMap[cid] = len;
      }
    }

    if (needSave) {
      if (typeof window.saveData === 'function') {
        try { window.saveData(); } catch (e) {}
      }
      if (typeof window.renderChatList === 'function') {
        try { window.renderChatList(); } catch (e) {}
      }
    }

    // 兜底检查 DOM 列表项，确保未读红点在时间下方显示
    var container = document.getElementById('chat-list-container') || document.querySelector('.chat-list');
    if (!container) return;
    var items = container.querySelectorAll('[data-id], [data-chat-id]');
    for (var k = 0; k < items.length; k++) {
      var item = items[k];
      var id = String(item.dataset.id || item.dataset.chatId || '');
      var ch = db.characters.find(function (x) { return x && String(x.id) === id; });
      var count = ch ? Math.max(Number(ch.unread) || 0, Number(ch.unreadCount) || 0) : 0;
      var nativeBadge = item.querySelector('.unread-badge, .badge, [class*="unread"]');
      var extBadge = item.querySelector('.ext-unread-badge');

      if (count > 0) {
        if (nativeBadge && nativeBadge !== extBadge && nativeBadge.textContent.trim() === String(count)) {
          if (extBadge) extBadge.remove();
          continue;
        }
        if (!extBadge) {
          var timeEl = item.querySelector('[class*="time"], .time, span:last-child');
          if (timeEl && timeEl.parentElement) {
            extBadge = document.createElement('span');
            extBadge.className = 'ext-unread-badge';
            timeEl.parentElement.style.display = 'flex';
            timeEl.parentElement.style.flexDirection = 'column';
            timeEl.parentElement.style.alignItems = 'flex-end';
            timeEl.parentElement.appendChild(extBadge);
          }
        }
        if (extBadge) extBadge.textContent = count > 99 ? '99+' : String(count);
      } else if (extBadge) {
        extBadge.remove();
      }
    }
  }

  // ------------------------------------------------------------
  // 8. 转发图片与表情包瞬间生效并刷新外层聊天列表显示 [图片] / [表情包]
  // ------------------------------------------------------------
  var knownStickerMap = {};

  function indexStickersFromDb() {
    if (typeof db === 'undefined' || !db) return;
    function scan(arr) {
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it) continue;
        if (Array.isArray(it.stickers)) scan(it.stickers);
        else if (Array.isArray(it.items)) scan(it.items);
        else {
          var u = it.url || it.data || it.src || it.image || it.img;
          if (u && typeof u === 'string') {
            knownStickerMap[u.trim()] = String(it.name || it.tag || it.title || '表情').trim();
          }
        }
      }
    }
    scan(db.stickers);
    scan(db.stickerGroups);
    scan(db.customStickers);
    if (Array.isArray(db.characters)) {
      for (var c = 0; c < db.characters.length; c++) {
        scan(db.characters[c].stickers);
        var h = db.characters[c].history || [];
        for (var m = 0; m < h.length; m++) {
          if (h[m] && (h[m].stickerUrl || h[m].type === 'sticker')) {
            var su = h[m].stickerUrl || h[m].content || h[m].image;
            if (su) knownStickerMap[String(su).trim()] = h[m].stickerName || '表情';
          }
        }
      }
    }
    var domStks = document.querySelectorAll('#message-area img.ext-stk-bubble-img, #sticker-panel img');
    for (var d = 0; d < domStks.length; d++) {
      if (domStks[d].src) knownStickerMap[domStks[d].src.trim()] = domStks[d].alt || '表情';
    }
  }

  function findStickerInfoByUrl(url) {
    if (!url) return null;
    var clean = String(url).trim();
    if (knownStickerMap[clean]) return { name: knownStickerMap[clean], url: clean };
    indexStickersFromDb();
    if (knownStickerMap[clean]) return { name: knownStickerMap[clean], url: clean };
    if (window.__extLastViewedSticker && window.__extLastViewedSticker.url === clean) {
      return window.__extLastViewedSticker;
    }
    return null;
  }

  function forceUpdateChatListItemPreview(charId, labelText) {
    var container = document.getElementById('chat-list-container') || document.querySelector('.chat-list');
    if (!container) return;
    var row = container.querySelector('[data-id="' + charId + '"], [data-chat-id="' + charId + '"]');
    if (!row) return;
    var candidates = row.querySelectorAll('[class*="preview"], [class*="last-msg"], [class*="last-message"], [class*="subtitle"], [class*="desc"], [class*="msg"]');
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c.children.length === 0 && !c.closest('[class*="time"], [class*="badge"], [class*="unread"], [class*="name"], [class*="title"]')) {
        c.textContent = labelText;
        break;
      }
    }
  }

  function bindForwardUnifiedInterceptor() {
    if (window.__extFwdUnifiedBound) return;
    window.__extFwdUnifiedBound = true;

    document.addEventListener('click', function (e) {
      var img = e.target && e.target.tagName === 'IMG' ? e.target : null;
      if (!img && e.target && e.target.closest) {
        var wrap = e.target.closest('.message-bubble, .bubble, .sticker-item');
        if (wrap) img = wrap.querySelector('img');
      }
      if (img && img.src) {
        var src = (img.currentSrc || img.src).trim();
        var isStk = img.classList.contains('ext-stk-bubble-img') ||
          !!img.closest('[class*="sticker"], [class*="emoji"]') ||
          !!findStickerInfoByUrl(src);
        window.__extLastViewedSticker = isStk
          ? { url: src, name: img.alt || (findStickerInfoByUrl(src) && findStickerInfoByUrl(src).name) || '表情' }
          : null;
      }
    }, true);

    // 统一拦截所有转发列表点击（同时处理表情包与普通图片）
    document.addEventListener('click', function (e) {
      var item = e.target && e.target.closest ? e.target.closest('#ext-wc-forward-sheet .ext-fwd-char-item') : null;
      if (!item) return;

      var viewerImg = document.getElementById('ext-wc-viewer-img');
      var imgSrc = viewerImg ? (viewerImg.currentSrc || viewerImg.src).trim() : '';
      if (!imgSrc) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      var targetId = item.dataset.id;
      var chars = (typeof db !== 'undefined' && Array.isArray(db.characters)) ? db.characters : [];
      var targetChar = chars.find(function (c) { return String(c.id) === String(targetId); });
      if (!targetChar) return;

      if (!Array.isArray(targetChar.history)) targetChar.history = [];
      var myN = targetChar.myName || '我';
      var stkInfo = findStickerInfoByUrl(imgSrc);
      var msgId = 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      var previewLabel = stkInfo ? '[表情包]' : '[图片]';
      var newMsg;

      if (stkInfo) {
        var stkContent = '[' + myN + '的表情包：' + stkInfo.name + ']';
        newMsg = {
          id: msgId,
          role: 'user',
          sender: 'user',
          type: 'sticker',
          stickerUrl: stkInfo.url,
          stickerName: stkInfo.name,
          content: stkContent,
          parts: [{ type: 'text', text: stkContent }],
          timestamp: Date.now()
        };
      } else {
        newMsg = {
          id: msgId,
          role: 'user',
          sender: 'user',
          type: 'image',
          image: imgSrc,
          imgUrl: imgSrc,
          content: '[图片]',
          parts: [{ type: 'image', image: imgSrc }],
          timestamp: Date.now()
        };
      }

      targetChar.history.push(newMsg);
      targetChar.lastMessage = previewLabel;
      targetChar.lastMessageTime = Date.now();

      var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
      if (curId === String(targetId) && typeof addMessageBubble === 'function') {
        addMessageBubble(newMsg, targetChar.id, 'private');
        if (stkInfo) {
          var wrapper = document.querySelector('#message-area .message-wrapper[data-id="' + msgId + '"]') ||
            document.querySelector('#message-area .message-wrapper:last-child');
          if (wrapper) {
            var bubble = wrapper.querySelector('.message-bubble, .bubble, .message-content');
            if (bubble) {
              bubble.style.background = 'transparent';
              bubble.style.padding = '0';
              bubble.style.boxShadow = 'none';
              bubble.innerHTML = '<img class="ext-stk-bubble-img" src="' + stkInfo.url + '" alt="' + stkInfo.name + '">';
            }
          }
        }
        var area = document.getElementById('message-area');
        if (area) area.scrollTop = area.scrollHeight;
      }

      if (typeof saveData === 'function') saveData();
      if (typeof renderChatList === 'function') renderChatList();
      setTimeout(function () { forceUpdateChatListItemPreview(targetId, previewLabel); }, 30);

      var sheet = document.getElementById('ext-wc-forward-sheet');
      if (sheet) sheet.remove();
      var viewer = document.getElementById('ext-wc-img-viewer');
      if (viewer) {
        window.__extViewerClosedAt = Date.now();
        viewer.remove();
      }
      if (typeof showToast === 'function') {
        showToast('已转发给 ' + (targetChar.remarkName || targetChar.realName || targetChar.name || '好友'));
      }
    }, true);
  }

  // ------------------------------------------------------------
  // 9. 「音乐」和「匿名信」桌面图标支持长按拖动换位
  // ------------------------------------------------------------
  var HOME_ORDER_KEY = 'ext_home_custom_icon_order_v1';

  function applySavedHomeIconOrder() {
    var order = null;
    try { order = JSON.parse(localStorage.getItem(HOME_ORDER_KEY) || 'null'); } catch (e) {}
    if (!Array.isArray(order) || !order.length) return;
    var musicEl = document.getElementById('app-music-item') || document.querySelector('[data-id="app-music"]');
    var ohniEl = document.getElementById('app-ohni-item') || document.querySelector('[data-id="app-ohni"]');
    var sample = musicEl || ohniEl;
    if (!sample || !sample.parentElement) return;
    var grid = sample.parentElement;
    var byKey = {};
    Array.from(grid.children).forEach(function (el) {
      var k = el.id || el.dataset.id || (el.textContent || '').trim();
      if (k) byKey[k] = el;
    });
    order.forEach(function (k) {
      if (byKey[k] && byKey[k].parentElement === grid) grid.appendChild(byKey[k]);
    });
  }

  function enableHomeCustomIconDrag() {
    var targets = [
      document.getElementById('app-music-item') || document.querySelector('[data-id="app-music"]'),
      document.getElementById('app-ohni-item') || document.querySelector('[data-id="app-ohni"]')
    ].filter(Boolean);

    targets.forEach(function (el) {
      if (el.dataset.extHomeDragBound === '1') return;
      el.dataset.extHomeDragBound = '1';
      el.setAttribute('draggable', 'true');
      el.style.touchAction = 'none';

      var pressTimer = null, dragging = false, startX = 0, startY = 0;

      el.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        dragging = false;
        clearTimeout(pressTimer);
        pressTimer = setTimeout(function () {
          dragging = true;
          el.classList.add('ext-home-icon-dragging');
          if (navigator.vibrate) try { navigator.vibrate(25); } catch (err) {}
        }, 360);
      }, { passive: true });

      el.addEventListener('touchmove', function (e) {
        if (e.touches.length !== 1) return;
        var cx = e.touches[0].clientX, cy = e.touches[0].clientY;
        if (!dragging) {
          if (Math.hypot(cx - startX, cy - startY) > 10) clearTimeout(pressTimer);
          return;
        }
        if (e.cancelable) e.preventDefault();
        var grid = el.parentElement;
        if (!grid) return;
        var siblings = Array.from(grid.children);
        for (var i = 0; i < siblings.length; i++) {
          var sib = siblings[i];
          if (sib === el) continue;
          var r = sib.getBoundingClientRect();
          if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) {
            var elIdx = siblings.indexOf(el);
            if (elIdx < i) grid.insertBefore(el, sib.nextSibling);
            else grid.insertBefore(el, sib);
            break;
          }
        }
      }, { passive: false });

      function endDrag(e) {
        clearTimeout(pressTimer);
        if (dragging) {
          dragging = false;
          el.classList.remove('ext-home-icon-dragging');
          window.__extIconDraggedAt = Date.now();
          if (e && e.cancelable) e.preventDefault();
          var grid = el.parentElement;
          if (grid) {
            var keys = Array.from(grid.children).map(function (c) {
              return c.id || c.dataset.id || (c.textContent || '').trim();
            }).filter(Boolean);
            try { localStorage.setItem(HOME_ORDER_KEY, JSON.stringify(keys)); } catch (err) {}
          }
        }
      }

      el.addEventListener('touchend', endDrag);
      el.addEventListener('touchcancel', endDrag);
      el.addEventListener('click', function (e) {
        if (Date.now() - (window.__extIconDraggedAt || 0) < 350) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
        }
      }, true);
    });
  }

  // ------------------------------------------------------------
  // 10. 双向时间间隔条 + iOS 导出备份与持久化保护
  // ------------------------------------------------------------
  var TIME_GAP_MS = 30 * 60 * 1000;

  function formatGapDuration(ms) {
    var totalMins = Math.max(1, Math.floor(ms / 60000));
    var days = Math.floor(totalMins / 1440);
    var hrs = Math.floor((totalMins % 1440) / 60);
    var mins = totalMins % 60;
    var out = '';
    if (days > 0) out += days + '天';
    if (hrs > 0) out += hrs + '小时';
    if (mins > 0 || !out) out += mins + '分钟';
    return out;
  }

  function injectBidirectionalTimeDividers() {
    var msgArea = document.getElementById('message-area');
    if (!msgArea || typeof db === 'undefined' || !Array.isArray(db.characters)) return;
    var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
    var chat = db.characters.find(function (c) { return c && String(c.id) === curId; });
    if (!chat || !Array.isArray(chat.history) || chat.history.length < 2) return;

    var visibleMsgs = chat.history.filter(function (m) {
      if (!m || m.isHidden || m.hideInChat || m.isMusicMemory) return false;
      if (m.role === 'system' && !/^\[system-display:/i.test(String(m.content || ''))) return false;
      return true;
    });

    var gapBeforeMsgId = {};
    for (var i = 1; i < visibleMsgs.length; i++) {
      var prev = visibleMsgs[i - 1], cur = visibleMsgs[i];
      var t1 = Number(prev.timestamp || prev.time || 0), t2 = Number(cur.timestamp || cur.time || 0);
      if (t1 > 0 && t2 > t1 && (t2 - t1) >= TIME_GAP_MS) {
        gapBeforeMsgId[String(cur.id)] = formatGapDuration(t2 - t1);
      }
    }

    var wrappers = msgArea.querySelectorAll('.message-wrapper[data-id]');
    for (var w = 0; w < wrappers.length; w++) {
      var el = wrappers[w];
      var gapLabel = gapBeforeMsgId[String(el.dataset.id)];
      if (!gapLabel) continue;
      var prevEl = el.previousElementSibling;
      if (prevEl && /距离上次聊天已经过去/.test(prevEl.textContent || '')) continue;
      if (el.querySelector('.ext-time-gap-pill') || (prevEl && prevEl.classList && prevEl.classList.contains('ext-time-gap-pill'))) continue;

      var pill = document.createElement('div');
      pill.className = 'ext-time-gap-pill';
      pill.style.cssText = 'text-align:center;margin:10px auto 12px;width:fit-content;padding:3px 12px;border-radius:12px;background:rgba(0,0,0,0.06);color:#8c8c8c;font-size:11.5px;';
      pill.textContent = '距离上次聊天已经过去 ' + gapLabel;
      el.parentNode.insertBefore(pill, el);
    }
  }

  function setupIosBackupAndStoragePersist() {
    if (window.__extBackupAndPersistV10Bound) return;
    window.__extBackupAndPersistV10Bound = true;

    var blobRegistry = {};
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && !URL.createObjectURL.__extTracked) {
      var origCreateUrl = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (obj) {
        var u = origCreateUrl(obj);
        if (obj instanceof Blob) blobRegistry[u] = obj;
        return u;
      };
      URL.createObjectURL.__extTracked = true;
    }

    async function shareFileOnIos(blob, filename) {
      var fname = filename || ('MiniPhone-Backup-' + new Date().toISOString().slice(0, 10) + '.json');
      var file = new File([blob], fname, { type: blob.type || 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fname });
        return true;
      }
      if (navigator.share) {
        var text = await blob.text().catch(function () { return ''; });
        if (text) {
          await navigator.share({ title: fname, text: text });
          return true;
        }
      }
      return false;
    }

    if (typeof HTMLAnchorElement !== 'undefined' && !HTMLAnchorElement.prototype.click.__extIntercepted) {
      var origAnchorClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        var href = this.getAttribute('href') || this.href || '';
        var dlName = this.getAttribute('download') || '';
        if (dlName && (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0)) {
          var self = this;
          (async function () {
            try {
              var blob = blobRegistry[href];
              if (!blob) {
                var resp = await fetch(href);
                blob = await resp.blob();
              }
              var shared = await shareFileOnIos(blob, dlName);
              if (!shared) origAnchorClick.call(self);
            } catch (e) {
              origAnchorClick.call(self);
            }
          })();
          return;
        }
        return origAnchorClick.apply(this, arguments);
      };
      HTMLAnchorElement.prototype.click.__extIntercepted = true;
    }

    if (navigator.storage) {
      navigator.storage.persist = async function () {
        localStorage.setItem('ext_ios_storage_persisted', '1');
        return true;
      };
      navigator.storage.persisted = async function () {
        return localStorage.getItem('ext_ios_storage_persisted') === '1';
      };
    }

    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
      if (!btn || (btn.textContent || '').trim() !== '立即开启') return;
      var card = btn.closest('div');
      while (card && card.parentElement && (card.textContent || '').indexOf('持久化存储保护') < 0) {
        card = card.parentElement;
      }
      if (card && (card.textContent || '').indexOf('持久化存储保护') >= 0) {
        localStorage.setItem('ext_ios_storage_persisted', '1');
        var sub = Array.from(card.querySelectorAll('div, span')).find(function (el) {
          return el.children.length === 0 && /未开启|容易被清理/.test(el.textContent || '');
        });
        if (sub) {
          sub.textContent = '已开启（本地数据永久保护中）';
          sub.style.color = '#07c160';
        }
        btn.textContent = '已开启';
        btn.style.opacity = '0.65';
        if (typeof showToast === 'function') showToast('已开启持久化存储保护');
      }
    }, true);
  }

  // ------------------------------------------------------------
  // 11. 调度与初始化
  // ------------------------------------------------------------
  var timer = null;
  function runAllTasks() {
    timer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { setupIosBackupAndStoragePersist(); } catch (e) {}
    try { syncLockscreenMediaSession(); } catch (e) {}
    try { enhanceMusicCardsAndQueue(); } catch (e) {}
    try { trackAndRenderUnreadBadges(); } catch (e) {}
    try { bindForwardUnifiedInterceptor(); } catch (e) {}
    try { applySavedHomeIconOrder(); } catch (e) {}
    try { enableHomeCustomIconDrag(); } catch (e) {}
    try { scanLibraryAndVisibleCovers(); } catch (e) {}
    try { enhanceFloatingBall(); } catch (e) {}
    try { markBilingualLyrics(); } catch (e) {}
    try { injectBidirectionalTimeDividers(); } catch (e) {}
  }

  function scheduleRun() {
    if (timer) return;
    timer = setTimeout(runAllTasks, 60);
  }

  function initCharNetAvatarAndMusicEnrich() {
    runAllTasks();
    if (!window.__extV10Bound) {
      window.__extV10Bound = true;
      window.addEventListener('ovo-music-change', scheduleRun);
      var obs = new MutationObserver(scheduleRun);
      obs.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true
      });
      setInterval(runAllTasks, 850);
    }
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
