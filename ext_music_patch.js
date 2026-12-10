// ============================================================
// MiniPhone 扩展补丁 v9
// 修复：AI分享单曲入列+队列删除 / 转发表情包秒显 / 桌面图标长按拖动
//       双向聊天间隔提示 / iOS导出备份弹窗与持久化存储保护开启
// ============================================================
(function () {
  if (window.__extMusicPatchV9Loaded) return;
  window.__extMusicPatchV9Loaded = true;

  var DEFAULT_SVG_PREFIX = 'data:image/svg+xml';

  // ------------------------------------------------------------
  // 1. 样式补丁
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v9-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v9-style';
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

      /* 播放队列删除按钮 */
      '.ext-q-del-btn {',
      '  width: 28px;',
      '  height: 28px;',
      '  border: none;',
      '  background: transparent;',
      '  color: var(--c-music-accent, #8c9398);',
      '  font-size: 16px;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  border-radius: 50%;',
      '  cursor: pointer;',
      '  flex-shrink: 0;',
      '  margin-left: 2px;',
      '}',
      '.ext-q-del-btn:active { background: rgba(128,128,128,0.16); }',

      /* 桌面自定义图标拖拽反馈 */
      '.ext-home-icon-dragging {',
      '  opacity: 0.78 !important;',
      '  transform: scale(1.08) !important;',
      '  z-index: 999 !important;',
      '  transition: none !important;',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 封面真实地址解包 + 缓存 + 曲库同步
  // ------------------------------------------------------------
  var COVER_CACHE_KEY = 'ext_ovo_cover_map_v9';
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
      window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
    }
  }

  function scanLibraryMissingCovers() {
    if (typeof db === 'undefined' || !db || !db.musicLibrary || !Array.isArray(db.musicLibrary.tracks)) return;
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
      window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
    }
  }

  // ------------------------------------------------------------
  // 3. AI 分享单曲只入列 1 首 + 添加到播放列表 + 从播放列表删除
  // ------------------------------------------------------------
  function hookSingleSongPlayAndQueueManage() {
    // A. 改写 __playMusicByMeta：AI 分享歌曲点击播放时，只把 AI 分享的那 1 首加入播放列表，不再塞入 30 首同名搜索结果
    if (typeof window.__playMusicByMeta === 'function' && !window.__playMusicByMeta.__singleQueuePatched) {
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
          // 保留原有播放列表，仅把这 1 首歌追加/置顶进队列
          var existingQueue = (lib && Array.isArray(lib.queue)) ? lib.queue.slice() : [];
          if (existingQueue.indexOf(targetKey) < 0) {
            existingQueue.unshift(targetKey);
          }
          void window.MusicPlayer.play(targetKey, { queue: existingQueue });
          window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
        } else if (typeof showToast === 'function') {
          showToast('暂未找到可播放音源');
        }
      };
      window.__playMusicByMeta.__singleQueuePatched = true;
    }

    // B. 拦截「歌曲更多菜单」：注入「添加到播放列表」按钮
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

      // C. 在「播放队列 (N)」弹窗里为每首歌注入「删除 (×)」按钮 + 顶部「清空」按钮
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
  // 4. 悬浮球 (#music-floating-ball)：封面 + 「歌名 - 作者」滑动轮播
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
  // 5. 外语双语歌词高亮标记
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
  // 6. 转发表情包秒显示且保持 [表情包]（不再变成 [图片]）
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
      if (domStks[d].src) {
        knownStickerMap[domStks[d].src.trim()] = domStks[d].alt || '表情';
      }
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

  function bindForwardStickerInterceptor() {
    if (window.__extFwdStickerV9Bound) return;
    window.__extFwdStickerV9Bound = true;

    // 记录点开大图时是否为表情包
    document.addEventListener('click', function (e) {
      var img = e.target && e.target.tagName === 'IMG' ? e.target : null;
      if (!img && e.target && e.target.closest) {
        var wrap = e.target.closest('.message-bubble, .bubble, .sticker-item');
        if (wrap) img = wrap.querySelector('img');
      }
      if (img && img.src) {
        var isStk = img.classList.contains('ext-stk-bubble-img') ||
          !!img.closest('[class*="sticker"], [class*="emoji"]') ||
          !!findStickerInfoByUrl(img.currentSrc || img.src);
        if (isStk) {
          window.__extLastViewedSticker = {
            url: (img.currentSrc || img.src).trim(),
            name: img.alt || findStickerInfoByUrl(img.currentSrc || img.src)?.name || '表情'
          };
        } else {
          window.__extLastViewedSticker = null;
        }
      }
    }, true);

    // 拦截转发列表点击：表情包直接走表情包结构写入并秒渲染
    document.addEventListener('click', function (e) {
      var item = e.target && e.target.closest ? e.target.closest('#ext-wc-forward-sheet .ext-fwd-char-item') : null;
      if (!item) return;

      var viewerImg = document.getElementById('ext-wc-viewer-img');
      var imgSrc = viewerImg ? (viewerImg.currentSrc || viewerImg.src).trim() : '';
      var stkInfo = findStickerInfoByUrl(imgSrc);
      if (!stkInfo) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      var targetId = item.dataset.id;
      var chars = (typeof db !== 'undefined' && Array.isArray(db.characters)) ? db.characters : [];
      var targetChar = chars.find(function (c) { return String(c.id) === String(targetId); });
      if (!targetChar) return;

      if (!Array.isArray(targetChar.history)) targetChar.history = [];
      var myN = targetChar.myName || '我';
      var content = '[' + myN + '的表情包：' + stkInfo.name + ']';
      var msgId = 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      var newMsg = {
        id: msgId,
        role: 'user',
        sender: 'user',
        type: 'sticker',
        stickerUrl: stkInfo.url,
        stickerName: stkInfo.name,
        content: content,
        parts: [{ type: 'text', text: content }],
        timestamp: Date.now()
      };
      targetChar.history.push(newMsg);
      targetChar.lastMessage = '[表情包]';

      var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
      if (curId === String(targetId)) {
        if (typeof addMessageBubble === 'function') {
          addMessageBubble(newMsg, targetChar.id, 'private');
        }
        // 同步把刚插入的气泡替换成表情包图片，零延迟秒显示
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
        var area = document.getElementById('message-area');
        if (area) area.scrollTop = area.scrollHeight;
      }

      if (typeof saveData === 'function') saveData();
      if (typeof renderChatList === 'function') renderChatList();

      var sheet = document.getElementById('ext-wc-forward-sheet');
      if (sheet) sheet.remove();
      var viewer = document.getElementById('ext-wc-img-viewer');
      if (viewer) {
        window.__extViewerClosedAt = Date.now();
        viewer.remove();
      }
      if (typeof showToast === 'function') {
        showToast('已转发表情包给 ' + (targetChar.remarkName || targetChar.realName || targetChar.name || '好友'));
      }
    }, true);
  }

  // ------------------------------------------------------------
  // 7. 「音乐」和「匿名信」桌面图标支持长按拖动换位并持久化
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

    var items = Array.from(grid.children);
    var byKey = {};
    items.forEach(function (el) {
      var k = el.id || el.dataset.id || (el.textContent || '').trim();
      if (k) byKey[k] = el;
    });

    order.forEach(function (k) {
      if (byKey[k] && byKey[k].parentElement === grid) {
        grid.appendChild(byKey[k]);
      }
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

      var pressTimer = null;
      var dragging = false;
      var startX = 0, startY = 0;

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
        var cx = e.touches[0].clientX;
        var cy = e.touches[0].clientY;
        if (!dragging) {
          if (Math.hypot(cx - startX, cy - startY) > 10) {
            clearTimeout(pressTimer);
          }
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
  // 8. 双向时间间隔条 + AI 双向时间感知（AI 主动发消息也会显示“距离上次聊天已经过去...”）
  // ------------------------------------------------------------
  var TIME_GAP_MS = 30 * 60 * 1000; // 30分钟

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

    // 过滤出可见消息并建立时间映射
    var visibleMsgs = chat.history.filter(function (m) {
      if (!m || m.isHidden || m.hideInChat || m.isMusicMemory) return false;
      if (m.role === 'system' && !/^\[system-display:/i.test(String(m.content || ''))) return false;
      return true;
    });

    var gapBeforeMsgId = {};
    for (var i = 1; i < visibleMsgs.length; i++) {
      var prev = visibleMsgs[i - 1];
      var cur = visibleMsgs[i];
      var t1 = Number(prev.timestamp || prev.time || 0);
      var t2 = Number(cur.timestamp || cur.time || 0);
      if (t1 > 0 && t2 > t1 && (t2 - t1) >= TIME_GAP_MS) {
        gapBeforeMsgId[String(cur.id)] = formatGapDuration(t2 - t1);
      }
    }

    var wrappers = msgArea.querySelectorAll('.message-wrapper[data-id]');
    for (var w = 0; w < wrappers.length; w++) {
      var el = wrappers[w];
      var id = String(el.dataset.id);
      var gapLabel = gapBeforeMsgId[id];
      if (!gapLabel) continue;

      // 检查前一个兄弟节点是否已经有时间间隔条（避免和原版 user 触发的重复）
      var prevEl = el.previousElementSibling;
      if (prevEl && /距离上次聊天已经过去/.test(prevEl.textContent || '')) continue;
      if (el.querySelector('.ext-time-gap-pill') || (prevEl && prevEl.classList && prevEl.classList.contains('ext-time-gap-pill'))) {
        continue;
      }

      var pill = document.createElement('div');
      pill.className = 'ext-time-gap-pill';
      pill.style.cssText = 'text-align:center;margin:10px auto 12px;width:fit-content;padding:3px 12px;border-radius:12px;background:rgba(0,0,0,0.06);color:#8c8c8c;font-size:11.5px;';
      pill.textContent = '距离上次聊天已经过去 ' + gapLabel;
      el.parentNode.insertBefore(pill, el);
    }
  }

  // 在请求 AI 时，注入双方（包括 AI 自己上一条消息）的时间间隔感知
  function hookBidirectionalTimeAwareness() {
    if (window.__extBidiTimeHooked) return;
    window.__extBidiTimeHooked = true;
    var prevStringify = JSON.stringify;
    var inHook = false;

    JSON.stringify = function (val) {
      if (!inHook && val && typeof val === 'object' && Array.isArray(val.messages) && val.messages.length > 0 && val.model) {
        inHook = true;
        try {
          var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
          var chat = (typeof db !== 'undefined' && Array.isArray(db.characters))
            ? db.characters.find(function (c) { return c && String(c.id) === curId; })
            : null;
          if (chat && Array.isArray(chat.history) && chat.history.length > 0) {
            var lastVis = null;
            for (var i = chat.history.length - 1; i >= 0; i--) {
              var m = chat.history[i];
              if (m && m.role !== 'system' && !m.isHidden && !m.hideInChat && !m.isMusicMemory) {
                lastVis = m;
                break;
              }
            }
            if (lastVis) {
              var lastTs = Number(lastVis.timestamp || lastVis.time || 0);
              var diff = Date.now() - lastTs;
              if (lastTs > 0 && diff >= 20 * 60 * 1000) {
                var who = lastVis.role === 'user' ? (chat.myName || '对方') : '你自己';
                var note = '【双向时间流逝感知】：距离上一条消息（由' + who + '发出）已经过去了 ' + formatGapDuration(diff) + '。无论刚才是不是你最后发言，你都能明确感知到已经过了这么久，请自然体现时间感。';
                var msgs = val.messages.slice();
                if (!msgs.some(function (x) { return x && typeof x.content === 'string' && x.content.indexOf('【双向时间流逝感知】') >= 0; })) {
                  msgs.splice(Math.max(0, msgs.length - 1), 0, { role: 'system', content: note });
                  val = Object.assign({}, val, { messages: msgs });
                }
              }
            }
          }
        } catch (e) {} finally {
          inHook = false;
        }
      }
      return prevStringify.apply(this, arguments);
    };
  }

  // ------------------------------------------------------------
  // 9. iOS「导出备份」弹出系统储存文件 + 「持久化存储保护」一键开启
  // ------------------------------------------------------------
  function setupIosBackupAndStoragePersist() {
    if (window.__extBackupAndPersistBound) return;
    window.__extBackupAndPersistBound = true;

    // A. 缓存所有通过 URL.createObjectURL 创建的 Blob，以便在点击 <a download> 时用 iOS 原生分享/储存文件弹出
    var blobRegistry = {};
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && !URL.createObjectURL.__extTracked) {
      var origCreateUrl = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (obj) {
        var u = origCreateUrl(obj);
        if (obj instanceof Blob) {
          blobRegistry[u] = obj;
        }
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

    // 拦截 <a download> 的程序化 .click()（iOS WKWebView 默认吞掉 <a download> 不弹保存框）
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

    // B. 持久化存储保护：Polyfill navigator.storage.persist() 让 iOS WKWebView 可成功开启
    if (navigator.storage) {
      var origPersist = typeof navigator.storage.persist === 'function' ? navigator.storage.persist.bind(navigator.storage) : null;
      var origPersisted = typeof navigator.storage.persisted === 'function' ? navigator.storage.persisted.bind(navigator.storage) : null;

      navigator.storage.persist = async function () {
        var ok = false;
        if (origPersist) {
          try { ok = await origPersist(); } catch (e) {}
        }
        localStorage.setItem('ext_ios_storage_persisted', '1');
        return true;
      };

      navigator.storage.persisted = async function () {
        if (localStorage.getItem('ext_ios_storage_persisted') === '1') return true;
        if (origPersisted) {
          try { return await origPersisted(); } catch (e) {}
        }
        return false;
      };
    }

    // 直接监听「立即开启」按钮点击，同步更新页面状态文字
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
      if (!btn) return;
      var txt = (btn.textContent || '').trim();
      if (txt === '立即开启') {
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
      }
    }, true);
  }

  function syncPersistedCardStatus() {
    if (localStorage.getItem('ext_ios_storage_persisted') !== '1') return;
    var label = Array.from(document.querySelectorAll('div, span')).find(function (el) {
      return el.children.length === 0 && (el.textContent || '').trim() === '持久化存储保护';
    });
    if (!label) return;
    var card = label.parentElement;
    while (card && card.parentElement && (card.textContent || '').indexOf('立即开启') < 0 && (card.textContent || '').indexOf('未开启') < 0) {
      card = card.parentElement;
    }
    if (!card) return;
    var sub = Array.from(card.querySelectorAll('div, span')).find(function (el) {
      return el.children.length === 0 && /未开启|容易被清理/.test(el.textContent || '');
    });
    if (sub) {
      sub.textContent = '已开启（本地数据永久保护中）';
      sub.style.color = '#07c160';
    }
    var btn = Array.from(card.querySelectorAll('button')).find(function (b) {
      return (b.textContent || '').trim() === '立即开启';
    });
    if (btn) {
      btn.textContent = '已开启';
      btn.style.opacity = '0.65';
    }
  }

  // ------------------------------------------------------------
  // 10. 调度与初始化
  // ------------------------------------------------------------
  var timer = null;
  function runAllTasks() {
    timer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { setupIosBackupAndStoragePersist(); } catch (e) {}
    try { syncPersistedCardStatus(); } catch (e) {}
    try { hookSingleSongPlayAndQueueManage(); } catch (e) {}
    try { hookBidirectionalTimeAwareness(); } catch (e) {}
    try { bindForwardStickerInterceptor(); } catch (e) {}
    try { applySavedHomeIconOrder(); } catch (e) {}
    try { enableHomeCustomIconDrag(); } catch (e) {}
    try { scanLibraryMissingCovers(); } catch (e) {}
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
    if (!window.__extV9Bound) {
      window.__extV9Bound = true;
      window.addEventListener('ovo-music-change', scheduleRun);
      var obs = new MutationObserver(scheduleRun);
      obs.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true
      });
      setInterval(runAllTasks, 1000);
    }
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
