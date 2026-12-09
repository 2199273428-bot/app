// ============================================================
// MiniPhone 扩展补丁 (ext_music_patch.js)
// 修复：封面渲染/队列隔离/排版重叠/通知过滤与防覆盖/歌词页/梯子限流
// ============================================================
(function () {
  if (window.__extMusicPatchV3Loaded) return;
  window.__extMusicPatchV3Loaded = true;

  // ------------------------------------------------------------
  // 1. 样式补丁（仅限外层防横滑 + 单人歌词页隐藏歌名歌手 + 双语高亮）
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v3-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v3-style';
    style.textContent = [
      /* 聊天页仅限制最外层不横向滚动，绝不干涉消息行/头像/图片/表情包定位 */
      '#chat-room-screen, #chat-screen, #message-area {',
      '  overflow-x: hidden !important;',
      '  max-width: 100vw !important;',
      '}',

      /* 单人听歌切到歌词页时，隐藏底部歌名和歌手，保留爱心与播放控件 */
      '#music-standalone-screen.ext-solo-lyrics-active .player-song-title,',
      '#music-standalone-screen.ext-solo-lyrics-active .player-song-artist,',
      '#music-standalone-screen.ext-solo-lyrics-active .music-player-title,',
      '#music-standalone-screen.ext-solo-lyrics-active .music-player-artist,',
      '#music-standalone-screen.ext-solo-lyrics-active .song-title-text,',
      '#music-standalone-screen.ext-solo-lyrics-active .song-artist-text,',
      '#music-standalone-screen.ext-solo-lyrics-active [data-role="player-title"],',
      '#music-standalone-screen.ext-solo-lyrics-active [data-role="player-artist"],',
      '#music-standalone-screen.ext-solo-lyrics-active .ext-hide-in-solo-lyrics {',
      '  display: none !important;',
      '}',

      /* 外语歌双语歌词：中文翻译强制保持暗色，高亮仅保留在外语原文 */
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
  // 2. 通用工具：iOS 固定定位可见性判断 + 歌曲唯一键 + 持久化缓存
  // ------------------------------------------------------------
  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    var cs = window.getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') {
      return false;
    }
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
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

  var COVER_STORE_KEY = 'ext_song_cover_cache_v3';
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
    var exactKey = makeSongKey(title, artist);
    if (!exactKey) return;
    if (coverCache[exactKey] === url) return;
    coverCache[exactKey] = url;
    try {
      var keys = Object.keys(coverCache);
      if (keys.length > 300) {
        for (var i = 0; i < 60; i++) delete coverCache[keys[i]];
      }
      localStorage.setItem(COVER_STORE_KEY, JSON.stringify(coverCache));
    } catch (e) {}
  }

  function getCachedCover(title, artist) {
    var exactKey = makeSongKey(title, artist);
    if (exactKey && isValidCoverUrl(coverCache[exactKey])) return coverCache[exactKey];
    // 仅在没有传入歌手时，允许按纯歌名回退，防止队列不同歌手串台
    if (!artist) {
      var tOnly = normText(title);
      if (tOnly && isValidCoverUrl(coverCache[tOnly])) return coverCache[tOnly];
    }
    return '';
  }

  // ------------------------------------------------------------
  // 3. 限流封面抓取队列（防止并发打满梯子带宽导致音乐卡顿）
  // ------------------------------------------------------------
  var fetchQueue = [];
  var inflightKeys = {};
  var failedKeys = {};
  var activeFetches = 0;
  var MAX_CONCURRENT_FETCH = 2;

  function enqueueCoverFetch(title, artist, onDone) {
    var key = makeSongKey(title, artist);
    if (!key) return;
    var cached = getCachedCover(title, artist);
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
    if (activeFetches >= MAX_CONCURRENT_FETCH || fetchQueue.length === 0) return;
    var task = fetchQueue.shift();
    activeFetches++;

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
        activeFetches = Math.max(0, activeFetches - 1);
        setTimeout(drainFetchQueue, 260);
      });
  }

  // ------------------------------------------------------------
  // 4. 封面写入 DOM 辅助函数（适配 img 或背景图容器）
  // ------------------------------------------------------------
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
      var innerImg = el.querySelector('img');
      if (innerImg) {
        if (innerImg.src !== url) innerImg.src = url;
        innerImg.style.objectFit = 'cover';
        innerImg.style.width = '100%';
        innerImg.style.height = '100%';
        innerImg.style.display = 'block';
      } else {
        el.style.backgroundImage = 'url("' + url.replace(/"/g, '\\"') + '")';
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      }
      // 隐藏默认的绿胶/黑胶 SVG 占位图标
      var svgs = el.querySelectorAll('svg');
      for (var i = 0; i < svgs.length; i++) {
        svgs[i].style.opacity = '0';
      }
    }
  }

  function needsCover(el) {
    if (!el) return false;
    if (el.tagName === 'IMG') {
      return !isValidCoverUrl(el.getAttribute('src') || el.src);
    }
    var img = el.querySelector('img');
    if (img) return !isValidCoverUrl(img.getAttribute('src') || img.src);
    var bg = window.getComputedStyle(el).backgroundImage || '';
    return !bg || bg === 'none' || bg.indexOf('data:image/svg') >= 0;
  }

  // ------------------------------------------------------------
  // 5. AI 分享音乐卡片：提取/补齐封面并在点击时写入缓存
  // ------------------------------------------------------------
  function enrichSharedMusicCards() {
    var cards = document.querySelectorAll(
      '.music-card, .song-share-card, .share-music-card, [data-type="music"], [data-msg-type="music"]'
    );
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        var titleEl = card.querySelector('.music-title, .song-title, .card-title, h4, strong');
        var artistEl = card.querySelector('.music-artist, .song-artist, .card-subtitle, .author');
        var coverEl = card.querySelector('img, .music-cover, .song-cover, .cover');
        var title = titleEl ? titleEl.textContent.trim() : '';
        var artist = artistEl ? artistEl.textContent.replace(/^by\s+/i, '').trim() : '';
        if (!title || /耳机分你一半|一起听歌/.test(title)) return;

        var key = makeSongKey(title, artist);
        // 若卡片本身已有有效封面，直接记入缓存
        if (coverEl) {
          var existingSrc = coverEl.tagName === 'IMG' ? coverEl.src : '';
          if (isValidCoverUrl(existingSrc)) {
            saveCover(title, artist, existingSrc);
          } else {
            enqueueCoverFetch(title, artist, function (url) {
              applyCoverToEl(coverEl, url, key);
            });
          }
        }

        if (!card.dataset.extMusicClickBound) {
          card.dataset.extMusicClickBound = '1';
          card.addEventListener('click', function () {
            var c = getCachedCover(title, artist);
            if (c) saveCover(title, artist, c);
            setTimeout(syncMusicUI, 350);
          }, true);
        }
      })(cards[i]);
    }
  }

  // ------------------------------------------------------------
  // 6. 同步音乐页所有封面（黑胶、迷你条、最近收听、播放队列各自独立）
  // ------------------------------------------------------------
  function parseRowSongInfo(row) {
    var titleEl = row.querySelector('.song-name, .song-title, .track-title, .music-title, .title');
    var subEl = row.querySelector('.song-artist, .song-meta, .track-artist, .music-artist, .artist, .subtitle');
    var title = titleEl ? titleEl.textContent.trim() : '';
    var artist = '';
    if (subEl) {
      artist = subEl.textContent.trim().split(/[·•-]/)[0].trim();
    }
    if (!title) {
      var lines = (row.innerText || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      if (lines.length >= 1) title = lines[0];
      if (lines.length >= 2) artist = lines[1].split(/[·•-]/)[0].trim();
    }
    return { title: title, artist: artist };
  }

  function syncMusicUI() {
    var musicScreen = document.getElementById('music-standalone-screen') ||
      document.querySelector('.music-standalone-screen, #music-screen');

    // A. 优化音频预加载，减轻梯子卡顿
    var audios = document.querySelectorAll('audio');
    for (var a = 0; a < audios.length; a++) {
      if (audios[a].preload !== 'auto') audios[a].preload = 'auto';
    }

    if (!musicScreen || !isVisible(musicScreen)) return;

    // B. 全屏黑胶播放器封面（严格匹配当前播放页显示的歌名与歌手）
    var fullTitleEl = musicScreen.querySelector(
      '.player-song-title, .music-player-title, #music-player-title, .full-player-title'
    );
    var fullArtistEl = musicScreen.querySelector(
      '.player-song-artist, .music-player-artist, #music-player-artist, .full-player-artist'
    );
    var vinylCoverEl = musicScreen.querySelector(
      '.vinyl-cover, .vinyl-center, .vinyl-disc img, .player-cover, #music-player-cover, .disc-cover'
    );
    if (fullTitleEl && vinylCoverEl && isVisible(vinylCoverEl)) {
      var fTitle = fullTitleEl.textContent.trim();
      var fArtist = fullArtistEl ? fullArtistEl.textContent.trim() : '';
      var fKey = makeSongKey(fTitle, fArtist);
      if (fKey && (needsCover(vinylCoverEl) || vinylCoverEl.dataset.extCoverKey !== fKey)) {
        enqueueCoverFetch(fTitle, fArtist, function (url) {
          applyCoverToEl(vinylCoverEl, url, fKey);
        });
      }
    }

    // C. 底部迷你播放条封面
    var miniBar = musicScreen.querySelector('.mini-player, .music-mini-bar, #music-mini-player');
    if (miniBar && isVisible(miniBar)) {
      var miniCoverEl = miniBar.querySelector('img, .mini-cover, .mini-disc, .cover');
      var miniText = (miniBar.innerText || '').trim();
      var parts = miniText.split(/\s*[-–—]\s*/);
      var mTitle = (parts[0] || '').trim();
      var mArtist = (parts[1] || '').split(/\s+/)[0] || '';
      var mKey = makeSongKey(mTitle, mArtist);
      if (miniCoverEl && mKey && (needsCover(miniCoverEl) || miniCoverEl.dataset.extCoverKey !== mKey)) {
        enqueueCoverFetch(mTitle, mArtist, function (url) {
          applyCoverToEl(miniCoverEl, url, mKey);
        });
      }
    }

    // D. 最近收听 & 播放队列：逐行独立按各自歌名+歌手抓取，绝不串台
    var listItems = musicScreen.querySelectorAll(
      '.recent-item, .recent-song-item, .queue-item, .playlist-item, .music-list-item, .song-row'
    );
    for (var i = 0; i < listItems.length; i++) {
      (function (row) {
        if (!isVisible(row)) return;
        var coverEl = row.querySelector('img, .song-cover, .track-cover, .item-cover, .cover');
        if (!coverEl) return;
        var info = parseRowSongInfo(row);
        var rKey = makeSongKey(info.title, info.artist);
        if (!rKey) return;

        // 若该行原生已经有正确封面（例如网易云自有封面），记入缓存不覆盖
        if (!needsCover(coverEl) && coverEl.dataset.extCoverKey !== rKey) {
          var nativeSrc = coverEl.tagName === 'IMG' ? coverEl.src : '';
          if (isValidCoverUrl(nativeSrc)) saveCover(info.title, info.artist, nativeSrc);
          return;
        }
        if (needsCover(coverEl) || coverEl.dataset.extCoverKey !== rKey) {
          enqueueCoverFetch(info.title, info.artist, function (url) {
            applyCoverToEl(coverEl, url, rKey);
          });
        }
      })(listItems[i]);
    }
  }

  // ------------------------------------------------------------
  // 7. 单人歌词页隐藏歌名歌手 + 外语双语歌词只亮外语
  // ------------------------------------------------------------
  function hasChinese(str) {
    return /[\u4e00-\u9fff]/.test(str || '');
  }
  function hasForeign(str) {
    return /[A-Za-z\u3040-\u30ff\uac00-\ud7af]{2,}/.test(str || '');
  }

  function syncLyricsEnhancement() {
    var musicScreen = document.getElementById('music-standalone-screen') ||
      document.querySelector('.music-standalone-screen, #music-screen');
    if (!musicScreen || !isVisible(musicScreen)) return;

    var lyricsWrap = musicScreen.querySelector(
      '.lyrics-container, .lyric-list, #music-lyrics-panel, .player-lyrics, [class*="lyric"]'
    );
    var lyricsVisible = !!(lyricsWrap && isVisible(lyricsWrap) && lyricsWrap.getBoundingClientRect().height > 120);
    var isTogether = !!(window.__extTogetherState && window.__extTogetherState.status === 'active');

    // 单人且处于歌词页时，加标记隐藏底部歌名和歌手
    if (lyricsVisible && !isTogether) {
      musicScreen.classList.add('ext-solo-lyrics-active');
      // 兜底识别：如果歌名/歌手没有标准 class，通过相对位置（爱心按钮左侧的文字块）精准隐藏
      var heartBtn = musicScreen.querySelector('.like-btn, .fav-btn, [class*="heart"], [class*="like"]');
      if (heartBtn && heartBtn.parentElement) {
        var siblings = heartBtn.parentElement.children;
        for (var s = 0; s < siblings.length; s++) {
          var sib = siblings[s];
          if (sib !== heartBtn && !sib.contains(heartBtn) && sib.textContent.trim()) {
            sib.classList.add('ext-hide-in-solo-lyrics');
          }
        }
      }
    } else {
      musicScreen.classList.remove('ext-solo-lyrics-active');
    }

    if (!lyricsVisible) return;

    // 外语双语歌词高亮修正：仅在检测到页面同时存在纯外语行和中文翻译行时触发
    var lines = Array.prototype.slice.call(
      lyricsWrap.querySelectorAll('p, li, .lyric-line, .lrc-line, div[data-time]')
    ).filter(function (el) {
      return el.children.length === 0 || el.classList.contains('lyric-line') || el.classList.contains('lrc-line');
    });
    if (lines.length < 4) return;

    var foreignLineCount = 0;
    var pureCnLineCount = 0;
    for (var j = 0; j < lines.length; j++) {
      var txt = (lines[j].textContent || '').trim();
      if (hasForeign(txt) && !hasChinese(txt)) foreignLineCount++;
      else if (hasChinese(txt) && !hasForeign(txt)) pureCnLineCount++;
    }
    // 只有外语+中文双语对照的歌曲才介入，纯中文歌不干预
    if (foreignLineCount < 3 || pureCnLineCount < 3) return;

    for (var k = 0; k < lines.length; k++) {
      var line = lines[k];
      var text = (line.textContent || '').trim();
      var isCnOnly = hasChinese(text) && !hasForeign(text);
      var isActive = line.classList.contains('active') ||
        line.classList.contains('current') ||
        line.classList.contains('highlight');

      if (isCnOnly) {
        line.classList.add('ext-lyric-cn-dim');
        line.classList.remove('ext-lyric-foreign-active');
        // 如果原生把高亮跳到了中文翻译行，把高亮拉回紧挨着的上一行外语原文
        if (isActive && k > 0) {
          var prev = lines[k - 1];
          if (prev && hasForeign(prev.textContent)) {
            prev.classList.add('ext-lyric-foreign-active');
          }
        }
      } else {
        line.classList.remove('ext-lyric-cn-dim');
        if (isActive) {
          line.classList.add('ext-lyric-foreign-active');
        } else {
          // 除非下一行中文正处于 active，否则移除强制高亮
          var next = lines[k + 1];
          var nextIsActiveCn = next &&
            hasChinese(next.textContent) && !hasForeign(next.textContent) &&
            (next.classList.contains('active') || next.classList.contains('current') || next.classList.contains('highlight'));
          if (!nextIsActiveCn) {
            line.classList.remove('ext-lyric-foreign-active');
          }
        }
      }
    }
  }

  // ------------------------------------------------------------
  // 8. 通知过滤（屏蔽 [system-display:...]）+ 强制唯一 ID 防止多条消息互相覆盖
  // ------------------------------------------------------------
  var notifSeq = 1;
  function isSystemDisplayText(str) {
    if (!str) return false;
    var s = String(str).trim();
    return /^\[system-display:/i.test(s) || /\[system-display:[^\]]*\]/i.test(s);
  }

  function patchLocalNotifications() {
    var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (!ln || typeof ln.schedule !== 'function' || ln.__extPatched) return;

    var origSchedule = ln.schedule.bind(ln);
    ln.schedule = function (options) {
      if (options && Array.isArray(options.notifications)) {
        var filtered = [];
        for (var i = 0; i < options.notifications.length; i++) {
          var n = options.notifications[i];
          if (!n) continue;
          if (isSystemDisplayText(n.body) || isSystemDisplayText(n.title)) {
            continue; // 彻底拦截 [system-display:...] 系统提示
          }
          // 强制分配正整数唯一 ID，避免同一秒内多条消息因 ID 相同在 iOS 上被覆盖合并
          var uniqueId = ((Date.now() % 100000000) * 10 + (notifSeq++ % 10)) | 0;
          if (uniqueId <= 0) uniqueId = notifSeq + 1000;
          filtered.push(Object.assign({}, n, { id: uniqueId }));
        }
        if (filtered.length === 0) {
          return Promise.resolve({ notifications: [] });
        }
        options = Object.assign({}, options, { notifications: filtered });
      }
      return origSchedule(options);
    };
    ln.__extPatched = true;
  }

  // ------------------------------------------------------------
  // 9. 启动与监听
  // ------------------------------------------------------------
  var rafTimer = null;
  function runAllTasks() {
    rafTimer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { patchLocalNotifications(); } catch (e) {}
    try { enrichSharedMusicCards(); } catch (e) {}
    try { syncMusicUI(); } catch (e) {}
    try { syncLyricsEnhancement(); } catch (e) {}
  }

  function scheduleRun() {
    if (rafTimer) return;
    rafTimer = setTimeout(runAllTasks, 220);
  }

  function initCharNetAvatarAndMusicEnrich() {
    runAllTasks();
    if (!window.__extMusicObserverBound) {
      window.__extMusicObserverBound = true;
      var obs = new MutationObserver(scheduleRun);
      obs.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
      });
      setInterval(function () {
        try { patchLocalNotifications(); } catch (e) {}
        try { syncLyricsEnhancement(); } catch (e) {}
      }, 600);
    }
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
