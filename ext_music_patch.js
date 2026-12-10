// ============================================================
// MiniPhone 扩展补丁 v4 (ext_music_patch.js)
// 修复：悬浮球封面+歌名作者滑动轮播 / 音乐页全量封面自适应 / 队列隔离
//       单人歌词页隐藏歌名歌手 / 外语双语只亮外语 / 通知过滤与防覆盖
// ============================================================
(function () {
  if (window.__extMusicPatchV4Loaded) return;
  window.__extMusicPatchV4Loaded = true;

  // ------------------------------------------------------------
  // 1. 样式补丁（悬浮球轮播 + 防横滑 + 单人歌词页 + 双语高亮）
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v4-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v4-style';
    style.textContent = [
      '#chat-room-screen, #chat-screen, #message-area {',
      '  overflow-x: hidden !important;',
      '  max-width: 100vw !important;',
      '}',

      /* 悬浮播放器：歌名 - 作者 超长自动无缝轮播 */
      '.ext-float-marquee-wrap {',
      '  display: inline-block !important;',
      '  overflow: hidden !important;',
      '  white-space: nowrap !important;',
      '  max-width: 148px !important;',
      '  vertical-align: middle !important;',
      '  mask-image: linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%);',
      '  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%);',
      '}',
      '.ext-float-marquee-wrap:not(.is-scrolling) {',
      '  mask-image: none;',
      '  -webkit-mask-image: none;',
      '}',
      '.ext-float-marquee-track {',
      '  display: inline-flex !important;',
      '  align-items: center;',
      '  white-space: nowrap !important;',
      '  will-change: transform;',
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
      '}',

      /* 单人听歌切到歌词页时，隐藏底部歌名和歌手 */
      '.ext-solo-lyrics-active .ext-hide-in-solo-lyrics {',
      '  display: none !important;',
      '}',

      /* 外语双语歌词：中文翻译保持暗色，高亮只停在外语 */
      '.ext-lyric-cn-dim {',
      '  color: rgba(255, 255, 255, 0.40) !important;',
      '  opacity: 0.65 !important;',
      '  font-weight: 400 !important;',
      '  transform: none !important;',
      '  text-shadow: none !important;',
      '}',
      '.ext-lyric-foreign-active {',
      '  color: #ffffff !important;',
      '  opacity: 1 !important;',
      '  font-weight: 600 !important;',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 通用工具与持久化封面缓存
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

  var COVER_STORE_KEY = 'ext_song_cover_cache_v4';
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
    var changed = false;
    if (coverCache[k1] !== url) { coverCache[k1] = url; changed = true; }
    if (k2 && !coverCache[k2]) { coverCache[k2] = url; changed = true; }
    if (!changed) return;
    try {
      var keys = Object.keys(coverCache);
      if (keys.length > 350) {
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
  // 3. 限流封面抓取（优先内置函数 + iTunes 公共接口兜底，并发上限 2）
  // ------------------------------------------------------------
  var fetchQueue = [];
  var inflightKeys = {};
  var failedKeys = {};
  var activeFetches = 0;
  var MAX_CONCURRENT = 2;

  function fetchCoverViaItunes(title, artist) {
    var q = (title + ' ' + (artist || '')).trim();
    if (!q) return Promise.resolve('');
    var url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&entity=song&limit=1';
    return fetch(url)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var item = data && data.results && data.results[0];
        var art = item && (item.artworkUrl100 || item.artworkUrl60);
        return art ? art.replace(/100x100bb|60x60bb/, '300x300bb') : '';
      })
      .catch(function () { return ''; });
  }

  function enqueueCoverFetch(title, artist, onDone) {
    var key = makeSongKey(title, artist);
    if (!key) return;
    var cached = getCachedCover(title, artist, false);
    if (cached) {
      if (onDone) onDone(cached);
      return;
    }
    if (inflightKeys[key] || failedKeys[key]) return;
    inflightKeys[key] = true;
    fetchQueue.push({ title: title, artist: artist, key: key, onDone: onDone });
    drainFetchQueue();
  }

  function drainFetchQueue() {
    if (activeFetches >= MAX_CONCURRENT || fetchQueue.length === 0) return;
    var task = fetchQueue.shift();
    activeFetches++;

    var p = (typeof fetchSongCoverAndLyrics === 'function')
      ? Promise.resolve().then(function () { return fetchSongCoverAndLyrics(task.title, task.artist || ''); })
          .then(function (meta) { return meta && (meta.cover || meta.pic || meta.albumArt || meta.image) || ''; })
          .catch(function () { return ''; })
      : Promise.resolve('');

    p.then(function (cover) {
      if (isValidCoverUrl(cover)) return cover;
      return fetchCoverViaItunes(task.title, task.artist);
    }).then(function (cover) {
      if (isValidCoverUrl(cover)) {
        saveCover(task.title, task.artist, cover);
        if (task.onDone) task.onDone(cover);
      } else {
        failedKeys[task.key] = true;
      }
    }).finally(function () {
      delete inflightKeys[task.key];
      activeFetches = Math.max(0, activeFetches - 1);
      setTimeout(drainFetchQueue, 240);
    });
  }

  // ------------------------------------------------------------
  // 4. 封面写入与占位符检测
  // ------------------------------------------------------------
  function needsCover(el) {
    if (!el) return false;
    if (el.tagName === 'IMG') {
      return !isValidCoverUrl(el.getAttribute('src') || el.src);
    }
    var img = el.querySelector('img');
    if (img && isValidCoverUrl(img.getAttribute('src') || img.src)) return false;
    var bg = window.getComputedStyle(el).backgroundImage || '';
    if (bg && bg !== 'none' && bg.indexOf('data:image/svg') < 0 && bg.indexOf('gradient(') < 0) {
      return false;
    }
    return true;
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
  // 5. 获取当前正在播放的歌曲信息（供悬浮球/黑胶/迷你条共享）
  // ------------------------------------------------------------
  var lastKnownTrack = { title: '', artist: '' };

  function detectCurrentTrack() {
    // 1) MediaSession
    try {
      var md = navigator.mediaSession && navigator.mediaSession.metadata;
      if (md && md.title) {
        lastKnownTrack = { title: md.title.trim(), artist: (md.artist || '').trim() };
        return lastKnownTrack;
      }
    } catch (e) {}

    // 2) 从音乐页 DOM 提取（即使音乐页被隐藏，DOM 里通常也保留着当前歌曲）
    var musicScr = document.getElementById('music-standalone-screen') ||
      document.querySelector('[id*="music"][id*="screen"]');
    if (musicScr) {
      // 优先找迷你条里的 "歌名 - 歌手"
      var allTextEls = musicScr.querySelectorAll('div, span, p, h1, h2, h3, h4');
      for (var i = 0; i < allTextEls.length; i++) {
        var el = allTextEls[i];
        if (el.children.length > 0) continue;
        var t = (el.textContent || '').trim();
        if (t.length >= 3 && t.length <= 80 && /\s[-–—]\s/.test(t) && !/最近收听|播放队列|新歌榜|热歌榜/.test(t)) {
          var parts = t.split(/\s*[-–—]\s*/);
          if (parts[0] && parts[1]) {
            lastKnownTrack = { title: parts[0].trim(), artist: parts[1].trim() };
            return lastKnownTrack;
          }
        }
      }
      // 其次找爱心按钮左侧的歌名与歌手两行文本
      var heartBtn = findHeartButton(musicScr);
      if (heartBtn && heartBtn.parentElement) {
        var lines = (heartBtn.parentElement.innerText || '')
          .split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        if (lines.length >= 1) {
          lastKnownTrack = { title: lines[0], artist: lines[1] || '' };
          return lastKnownTrack;
        }
      }
    }
    return lastKnownTrack;
  }

  function findHeartButton(root) {
    if (!root) return null;
    var direct = root.querySelector('.like-btn, .fav-btn, [class*="heart"], [class*="like"], [aria-label*="喜欢"], [aria-label*="收藏"]');
    if (direct) return direct;
    var btns = root.querySelectorAll('button, [role="button"]');
    for (var i = 0; i < btns.length; i++) {
      var svg = btns[i].querySelector('svg');
      if (svg && /M12|heart|20\.84|4\.318/i.test(svg.innerHTML || '')) return btns[i];
    }
    return null;
  }

  // ------------------------------------------------------------
  // 6. 悬浮播放器：恢复封面 + 歌名-作者 + 超长滑动轮播
  // ------------------------------------------------------------
  function findFloatingPlayer() {
    var musicScr = document.getElementById('music-standalone-screen');
    var direct = document.querySelector(
      '#music-float-player, #music-floating-player, #ext-music-float, #music-float-ball, ' +
      '.music-float-player, .music-floating-player, .music-float-ball, .music-floating-pill, ' +
      '[id*="music-float"], [class*="music-float"], [id*="float-music"], [class*="float-music"]'
    );
    if (direct && isVisible(direct) && (!musicScr || !musicScr.contains(direct))) return direct;

    // 结构兜底：屏幕右上角固定定位的音乐胶囊或圆形悬浮球
    var nodes = document.querySelectorAll('div, aside, section');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el === musicScr || (musicScr && musicScr.contains(el))) continue;
      if (!isVisible(el)) continue;
      var cs = window.getComputedStyle(el);
      if (cs.position !== 'fixed') continue;
      var r = el.getBoundingClientRect();
      if (r.width >= 36 && r.width <= 320 && r.height >= 36 && r.height <= 82 &&
          r.top >= 15 && r.top <= 180 && r.right >= window.innerWidth - 45) {
        if (el.querySelector('img, svg') || /×|✕/.test(el.textContent || '')) {
          return el;
        }
      }
    }
    return null;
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
    var pill = findFloatingPlayer();
    if (!pill) return;

    var track = detectCurrentTrack();
    // 若展开胶囊里已有歌名文本，补全 title
    var textEl = null;
    var candidates = pill.querySelectorAll('span, div, p');
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c.classList.contains('ext-float-marquee-wrap') || c.closest('.ext-float-marquee-wrap')) continue;
      if (c.children.length > 0 && !c.querySelector('.ext-float-marquee-wrap')) continue;
      var txt = (c.dataset.extMarqueeText || c.textContent || '').trim();
      if (!txt || txt === '×' || txt === '✕' || txt === 'X' || txt === 'x' || txt.length > 80) continue;
      textEl = c;
      if (!track.title) {
        var sp = txt.split(/\s*[-–—]\s*/);
        track.title = sp[0].trim();
        if (sp[1] && !track.artist) track.artist = sp[1].trim();
      }
      break;
    }

    if (!track.title) return;

    // 1) 更新悬浮球文本为「歌名 - 作者」，超长自动轮播
    if (textEl && isVisible(textEl)) {
      var displayStr = track.artist ? (track.title + ' - ' + track.artist) : track.title;
      updateFloatingMarquee(textEl, displayStr);
    }

    // 2) 更新悬浮球左侧圆盘封面
    var discEl = pill.querySelector('img');
    if (!discEl) {
      var divs = pill.querySelectorAll('div, span');
      for (var d = 0; d < divs.length; d++) {
        var r = divs[d].getBoundingClientRect();
        if (r.width >= 26 && r.width <= 58 && Math.abs(r.width - r.height) <= 6) {
          discEl = divs[d];
          break;
        }
      }
    }
    if (discEl) {
      var key = makeSongKey(track.title, track.artist);
      var cached = getCachedCover(track.title, track.artist, true);
      if (cached) {
        applyCoverToEl(discEl, cached, key);
      } else {
        enqueueCoverFetch(track.title, track.artist, function (url) {
          applyCoverToEl(discEl, url, key);
        });
      }
    }
  }

  // ------------------------------------------------------------
  // 7. 音乐页全量封面自适应（黑胶 + 迷你条 + 最近收听 + 播放队列）
  // ------------------------------------------------------------
  function findCoverBoxInRow(row) {
    var imgs = row.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var r = imgs[i].getBoundingClientRect();
      if (r.width >= 28 && r.width <= 76 && Math.abs(r.width - r.height) <= 10) return imgs[i];
    }
    var boxes = row.querySelectorAll('div, span');
    for (var j = 0; j < boxes.length; j++) {
      var b = boxes[j];
      var rb = b.getBoundingClientRect();
      if (rb.width >= 28 && rb.width <= 76 && Math.abs(rb.width - rb.height) <= 10) {
        var cs = window.getComputedStyle(b);
        if (b.querySelector('svg') || (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') ||
            (cs.backgroundImage && cs.backgroundImage !== 'none')) {
          return b;
        }
      }
    }
    return null;
  }

  function syncMusicScreenCovers() {
    // 优化音频预加载
    var audios = document.querySelectorAll('audio');
    for (var a = 0; a < audios.length; a++) {
      if (audios[a].preload !== 'auto') audios[a].preload = 'auto';
    }

    var musicScr = document.getElementById('music-standalone-screen') ||
      document.querySelector('[id*="music"][id*="screen"]');
    if (!musicScr || !isVisible(musicScr)) return;

    var track = detectCurrentTrack();

    // A. 全屏黑胶大圆盘（按尺寸 >= 110px 正方形/圆形自适应查找）
    if (track.title) {
      var fKey = makeSongKey(track.title, track.artist);
      var allEls = musicScr.querySelectorAll('img, div');
      for (var i = 0; i < allEls.length; i++) {
        var el = allEls[i];
        if (!isVisible(el)) continue;
        var r = el.getBoundingClientRect();
        if (r.width >= 100 && r.width <= 320 && Math.abs(r.width - r.height) <= 12) {
          var cs = window.getComputedStyle(el);
          var br = parseFloat(cs.borderRadius) || 0;
          if (br >= 40 || cs.borderRadius.indexOf('%') >= 0) {
            // 定位黑胶内圈（尺寸在 100~200 之间最精准）
            if (r.width <= 210 && (needsCover(el) || el.dataset.extCoverKey !== fKey)) {
              (function (target, key, t, art) {
                enqueueCoverFetch(t, art, function (url) {
                  applyCoverToEl(target, url, key);
                });
              })(el, fKey, track.title, track.artist);
              break;
            }
          }
        }
      }
    }

    // B. 底部迷你播放条封面
    if (track.title) {
      var mKey = makeSongKey(track.title, track.artist);
      var miniNodes = musicScr.querySelectorAll('div');
      for (var m = 0; m < miniNodes.length; m++) {
        var mn = miniNodes[m];
        if (!isVisible(mn)) continue;
        var mr = mn.getBoundingClientRect();
        if (mr.width > 220 && mr.height >= 42 && mr.height <= 78 && mr.bottom > window.innerHeight - 130) {
          if (mn.textContent && mn.textContent.indexOf(track.title) >= 0) {
            var mCover = findCoverBoxInRow(mn);
            if (mCover && (needsCover(mCover) || mCover.dataset.extCoverKey !== mKey)) {
              (function (target, key, t, art) {
                enqueueCoverFetch(t, art, function (url) {
                  applyCoverToEl(target, url, key);
                });
              })(mCover, mKey, track.title, track.artist);
            }
            break;
          }
        }
      }
    }

    // C. 最近收听 & 播放队列（扫描所有可见列表行，每首独立按各自歌名+歌手抓取，不串台）
    var rows = document.querySelectorAll(
      '#music-standalone-screen li, #music-standalone-screen div, [class*="queue"] li, [class*="queue"] div, [class*="sheet"] div'
    );
    for (var k = 0; k < rows.length; k++) {
      var row = rows[k];
      if (!isVisible(row)) continue;
      var rr = row.getBoundingClientRect();
      if (rr.width < 220 || rr.height < 44 || rr.height > 92) continue;
      // 排除外层大容器（只处理叶子列表行）
      if (row.querySelectorAll('div').length > 10) continue;

      var lines = (row.innerText || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      if (lines.length < 2) continue;
      if (/^(新歌榜|热歌榜|最近收听|播放队列)/.test(lines[0])) continue;
      if (/正在同步榜单/.test(lines[1])) continue;

      var coverBox = findCoverBoxInRow(row);
      if (!coverBox) continue;

      var rowTitle = lines[0];
      var rowArtist = lines[1].split(/[·•-]/)[0].trim();
      if (/^\d{1,2}:\d{2}$/.test(rowArtist)) rowArtist = '';
      var rKey = makeSongKey(rowTitle, rowArtist);
      if (!rKey) continue;

      if (!needsCover(coverBox) && coverBox.dataset.extCoverKey !== rKey) {
        var natImg = coverBox.tagName === 'IMG' ? coverBox : coverBox.querySelector('img');
        if (natImg && isValidCoverUrl(natImg.src)) saveCover(rowTitle, rowArtist, natImg.src);
        continue;
      }
      if (needsCover(coverBox) || coverBox.dataset.extCoverKey !== rKey) {
        (function (target, key, t, art) {
          enqueueCoverFetch(t, art, function (url) {
            applyCoverToEl(target, url, key);
          });
        })(coverBox, rKey, rowTitle, rowArtist);
      }
    }
  }

  // ------------------------------------------------------------
  // 8. 单人歌词页隐藏底部歌名歌手 + 外语双语只亮外语
  // ------------------------------------------------------------
  function hasChinese(s) { return /[\u4e00-\u9fff]/.test(s || ''); }
  function hasForeign(s) { return /[A-Za-z\u3040-\u30ff\uac00-\ud7af]{2,}/.test(s || ''); }

  function syncLyricsEnhancement() {
    var musicScr = document.getElementById('music-standalone-screen') ||
      document.querySelector('[id*="music"][id*="screen"]');
    if (!musicScr || !isVisible(musicScr)) return;

    // 判断是否处于歌词页面：页面中部存在多个纵向排列的歌词文本行且无大黑胶圆盘
    var lyricsWrap = musicScr.querySelector(
      '.lyrics-container, .lyric-list, #music-lyrics-panel, .player-lyrics, [class*="lyric"], [id*="lyric"]'
    );
    var lyricsVisible = !!(lyricsWrap && isVisible(lyricsWrap) && lyricsWrap.getBoundingClientRect().height > 150);
    var isTogether = !!(window.__extTogetherState && window.__extTogetherState.status === 'active');

    if (lyricsVisible && !isTogether) {
      musicScr.classList.add('ext-solo-lyrics-active');
      var heartBtn = findHeartButton(musicScr);
      if (heartBtn && heartBtn.parentElement) {
        var sibs = heartBtn.parentElement.children;
        for (var s = 0; s < sibs.length; s++) {
          if (sibs[s] !== heartBtn && !sibs[s].contains(heartBtn) && (sibs[s].textContent || '').trim()) {
            sibs[s].classList.add('ext-hide-in-solo-lyrics');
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
  // 9. 通知过滤（屏蔽 [system-display:...]）+ 强制唯一 ID 防多条覆盖
  // ------------------------------------------------------------
  var notifSeq = 1;
  function isSystemDisplayText(str) {
    if (!str) return false;
    return /\[system-display:/i.test(String(str));
  }

  function patchLocalNotifications() {
    var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (!ln || typeof ln.schedule !== 'function' || ln.__extPatchedV4) return;
    var origSchedule = ln.schedule.bind(ln);
    ln.schedule = function (options) {
      if (options && Array.isArray(options.notifications)) {
        var filtered = [];
        for (var i = 0; i < options.notifications.length; i++) {
          var n = options.notifications[i];
          if (!n) continue;
          if (isSystemDisplayText(n.body) || isSystemDisplayText(n.title)) continue;
          var uniqueId = ((Date.now() % 100000000) * 10 + (notifSeq++ % 10)) | 0;
          if (uniqueId <= 0) uniqueId = notifSeq + 1000;
          filtered.push(Object.assign({}, n, { id: uniqueId }));
        }
        if (filtered.length === 0) return Promise.resolve({ notifications: [] });
        options = Object.assign({}, options, { notifications: filtered });
      }
      return origSchedule(options);
    };
    ln.__extPatchedV4 = true;
  }

  // ------------------------------------------------------------
  // 10. 启动与监听
  // ------------------------------------------------------------
  var timer = null;
  function runAll() {
    timer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { patchLocalNotifications(); } catch (e) {}
    try { syncFloatingPlayer(); } catch (e) {}
    try { syncMusicScreenCovers(); } catch (e) {}
    try { syncLyricsEnhancement(); } catch (e) {}
  }

  function scheduleRun() {
    if (timer) return;
    timer = setTimeout(runAll, 240);
  }

  function initCharNetAvatarAndMusicEnrich() {
    runAll();
    if (!window.__extMusicObsV4) {
      window.__extMusicObsV4 = true;
      var obs = new MutationObserver(scheduleRun);
      obs.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
      });
      setInterval(runAll, 1000);
    }
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
