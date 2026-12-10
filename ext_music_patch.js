// ============================================================
// MiniPhone 完整整合扩展补丁 (ext_music_patch.js)
// ============================================================
(function () {
  if (window.__extMusicPatchV18Loaded) return;
  window.__extMusicPatchV18Loaded = true;

  var DEFAULT_SVG_PREFIX = 'data:image/svg+xml';
  var IDLE_LOCKSCREEN_ICON = 'https://i.postimg.cc/WbKN356r/IMG-9990.jpg';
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
  // 1. 样式补丁（输入栏层级、匿名箱滚动、双语歌词、悬浮球轮播、队列按钮）
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v18-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v18-style';
    style.textContent = [
      '#chat-room-screen, #chat-screen, #message-area {',
      '  overflow-x: hidden !important;',
      '  max-width: 100vw !important;',
      '}',

      /* 输入栏层级：高于消息列表(1)，低于弹窗遮罩 */
      '#chat-room-screen .chat-input-area,',
      '#chat-room-screen .chat-input-bar,',
      '#chat-room-screen .chat-footer,',
      '#chat-room-screen .input-container,',
      '#chat-room-screen .input-wrapper,',
      '#chat-room-screen [class*="input-bar"],',
      '#chat-room-screen [class*="input-area"],',
      '#chat-room-screen [class*="input-wrap"],',
      '#chat-room-screen [class*="chat-bottom"],',
      '#chat-room-screen [id*="input-bar"],',
      '#chat-room-screen [id*="input-area"],',
      '#chat-room-screen [id*="chat-input"] {',
      '  z-index: 20 !important;',
      '}',

      /* 修复匿名箱（Oh!匿）无法下滑滚动 */
      '#ohni-standalone-screen {',
      '  overflow-y: auto !important;',
      '  -webkit-overflow-scrolling: touch !important;',
      '}',
      '#ohni-standalone-screen > div,',
      '#ohni-standalone-screen .ohni-app,',
      '#ohni-standalone-screen .ohni-body,',
      '#ohni-standalone-screen .ohni-scroll {',
      '  flex: 1 !important;',
      '  min-height: 0 !important;',
      '  overflow-y: auto !important;',
      '  -webkit-overflow-scrolling: touch !important;',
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
  // 2. 封面真实地址解包 + 精确双键缓存 + 4路并发抓取（含全球曲库）
  // ------------------------------------------------------------
  var COVER_CACHE_KEY = 'ext_ovo_cover_map_v18';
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
    return a ? (n + '||' + a) : (n + '||_');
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
    if (!k1) return;
    if (coverMap[k1] !== url) {
      coverMap[k1] = url;
      try {
        var keys = Object.keys(coverMap);
        if (keys.length > 500) {
          for (var i = 0; i < 100; i++) delete coverMap[keys[i]];
        }
        localStorage.setItem(COVER_CACHE_KEY, JSON.stringify(coverMap));
      } catch (e) {}
    }
  }

  function getCoverCache(name, artist) {
    var k1 = songCacheKey(name, artist);
    if (k1 && isDirectImageUrl(coverMap[k1])) return coverMap[k1];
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
    var cleanArtist = String(artist || '').split(/[\/·•,|]/)[0].trim();
    var q = (String(name || '') + ' ' + cleanArtist).trim();
    if (q) {
      tasks.push(
        fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&entity=song&limit=3')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var res = d && d.results;
            if (!Array.isArray(res) || !res.length) return '';
            var targetN = norm(name);
            var hit = res.find(function (it) { return norm(it.trackName) === targetN; }) || res[0];
            var art = hit && hit.artworkUrl100;
            return isDirectImageUrl(art) ? art.replace('100x100bb', '400x400bb') : '';
          })
          .catch(function () { return ''; })
      );
      if (window.MusicProviders && typeof window.MusicProviders.run === 'function') {
        tasks.push(
          window.MusicProviders.run('search', q, 'netease', { page: 1 })
            .then(function (res) {
              var list = (res && res.tracks) || [];
              var hit = list.find(function (t) { return isDirectImageUrl(t.cover); });
              return hit ? hit.cover : '';
            })
            .catch(function () { return ''; })
        );
      }
    }
    if (!tasks.length) return Promise.resolve('');
    return new Promise(function (resolve) {
      var settled = 0, done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(''); } }, 3500);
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

  var pendingCoverTasks = [], inflightCover = {}, noCoverSet = {}, activeCoverWorkers = 0;

  function requestTrackCover(name, artist, existingCover, callback) {
    var key = songCacheKey(name, artist);
    if (!key) return;
    var hit = getCoverCache(name, artist);
    if (hit) { if (callback) callback(hit); return; }
    if (inflightCover[key]) {
      if (callback) inflightCover[key].push(callback);
      return;
    }
    if (noCoverSet[key]) return;
    inflightCover[key] = callback ? [callback] : [];
    pendingCoverTasks.push({ name: name, artist: artist, existingCover: existingCover || '', key: key });
    processNextCoverTask();
  }

  function processNextCoverTask() {
    while (activeCoverWorkers < 4 && pendingCoverTasks.length > 0) {
      var task = pendingCoverTasks.shift();
      activeCoverWorkers++;
      (function (tk) {
        fetchRealCoverFast(tk.name, tk.artist, tk.existingCover)
          .then(function (url) {
            var cbs = inflightCover[tk.key] || [];
            if (isDirectImageUrl(url)) {
              putCoverCache(tk.name, tk.artist, url);
              syncCoverIntoLibrary(tk.name, tk.artist, url);
              for (var i = 0; i < cbs.length; i++) {
                try { cbs[i](url); } catch (e) {}
              }
            } else {
              noCoverSet[tk.key] = true;
            }
          })
          .finally(function () {
            delete inflightCover[tk.key];
            activeCoverWorkers--;
            processNextCoverTask();
          });
      })(task);
    }
  }

  function syncCoverIntoLibrary(name, artist, url) {
    var updated = false;
    var targetKey = songCacheKey(name, artist);
    if (typeof db !== 'undefined' && db && db.musicLibrary && Array.isArray(db.musicLibrary.tracks)) {
      var list = db.musicLibrary.tracks;
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        if (!t || isDirectImageUrl(t.cover)) continue;
        if (songCacheKey(t.name, t.artist) === targetKey) {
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
  // 3. 锁屏媒体控件：播歌显示真实封面，待机保活显示「Morri：」+ 指定图标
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
        var artUrl = isDirectImageUrl(cov) ? cov : IDLE_LOCKSCREEN_ICON;
        var md = navigator.mediaSession.metadata;
        var needUpdate = !md || md.title !== cur.name || md.artist !== cur.artist ||
          (!md.artwork || !md.artwork[0] || md.artwork[0].src !== artUrl);
        if (needUpdate) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: cur.name,
            artist: cur.artist || 'Morri：',
            album: cur.album || 'Music',
            artwork: [{ src: artUrl, sizes: '512x512', type: 'image/jpeg' }]
          });
        }
        navigator.mediaSession.playbackState = (status === 'paused') ? 'paused' : 'playing';
      } else {
        var curMd = navigator.mediaSession.metadata;
        var needIdleUpdate = !curMd || /UwU/i.test(String(curMd.title || '')) ||
          (curMd.title === 'Morri：' && (!curMd.artwork || !curMd.artwork[0] || curMd.artwork[0].src !== IDLE_LOCKSCREEN_ICON));
        if (needIdleUpdate) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: 'Morri：',
            artist: '运行中',
            album: '',
            artwork: [{ src: IDLE_LOCKSCREEN_ICON, sizes: '512x512', type: 'image/jpeg' }]
          });
        }
      }
    } catch (e) {}
  }

  // ------------------------------------------------------------
  // 4. 严格隔离：非“一起听”状态下彻底禁止 AI 感知听歌与控制播放器
  //    但保留（Music一起听记忆）以便退出一起听后 404 聊天仍记得一起听对话
  // ------------------------------------------------------------
  function isInActiveTogether() {
    return !!(window.__extTogetherState && window.__extTogetherState.status === 'active' && window.__extTogetherState.charId);
  }

  function enforceSoloMusicPrivacyAndLock() {
    if (typeof window.__extExecMusicCmd === 'function' && !window.__extExecMusicCmd.__soloLocked) {
      var origExec = window.__extExecMusicCmd;
      window.__extExecMusicCmd = function (action, paramStr, chat, notices) {
        if (!isInActiveTogether()) {
          return;
        }
        return origExec.apply(this, arguments);
      };
      window.__extExecMusicCmd.__soloLocked = true;
    }

    if (typeof window.getPublicMusicSummaryForAI === 'function' && !window.getPublicMusicSummaryForAI.__soloLocked) {
      var origPub = window.getPublicMusicSummaryForAI;
      window.getPublicMusicSummaryForAI = function () {
        if (!isInActiveTogether()) return '';
        return origPub.apply(this, arguments);
      };
      window.getPublicMusicSummaryForAI.__soloLocked = true;
    }

    if (!window.__extSoloPrivacyStringifyHooked) {
      window.__extSoloPrivacyStringifyHooked = true;
      var prevStringify = JSON.stringify;
      var inPrivacyHook = false;
      JSON.stringify = function (val) {
        if (!inPrivacyHook && val && typeof val === 'object' && Array.isArray(val.messages) && val.messages.length > 0 && val.model) {
          inPrivacyHook = true;
          try {
            if (!isInActiveTogether()) {
              var cleanedMsgs = val.messages.filter(function (m) {
                if (!m || typeof m.content !== 'string') return true;
                if (/Music 控歌|对方音乐主页与听歌品味|Music听歌动态|Music互动记录|当前播放器实时状态/.test(m.content)) {
                  return false;
                }
                return true;
              });
              val = Object.assign({}, val, { messages: cleanedMsgs });
            }
          } catch (e) {} finally {
            inPrivacyHook = false;
          }
        }
        return prevStringify.apply(this, arguments);
      };
    }
  }

  // ------------------------------------------------------------
  // 5. AI 分享卡片微信样式跳转确认 + 封面 + 队列切歌不丢列表 + 歌单添加
  // ------------------------------------------------------------
  function enhanceMusicCardsAndQueue() {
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

    // 拦截点击聊天里的音乐分享卡片：弹出微信样式确认弹窗后再跳转播放
    if (!window.__extMusicCardClickConfirmBound) {
      window.__extMusicCardClickConfirmBound = true;
      document.addEventListener('click', function (e) {
        var card = e.target && e.target.closest ? e.target.closest('#message-area .wx-music-card') : null;
        if (!card) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        var titleEl = card.querySelector('.wx-music-title');
        var rawTitle = titleEl ? titleEl.textContent.trim() : '这首歌曲';
        var sp = rawTitle.split(/\s*[-–—]\s*/);
        var tName = sp[0].trim();
        var tArt = (sp[1] || '').trim();
        var covImg = card.querySelector('.wx-music-cover');
        var covSrc = covImg ? covImg.src : '';

        var old = document.getElementById('ext-wx-jump-confirm');
        if (old) old.remove();
        var ov = document.createElement('div');
        ov.id = 'ext-wx-jump-confirm';
        ov.style.cssText = 'position:fixed;inset:0;z-index:100020;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:24px;';
        ov.innerHTML =
          '<div style="width:100%;max-width:300px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 8px 28px rgba(0,0,0,0.18);text-align:center;">' +
            '<div style="padding:26px 20px 24px;font-size:16px;font-weight:500;color:#191919;line-height:1.5;">是否跳转到音乐播放《' + tName.replace(/</g, '&lt;') + '》？</div>' +
            '<div style="display:flex;border-top:1px solid #e5e5e5;height:48px;">' +
              '<button type="button" id="ext-jump-cancel" style="flex:1;border:0;background:transparent;font-size:16px;font-weight:500;color:#191919;border-right:1px solid #e5e5e5;cursor:pointer;">取消</button>' +
              '<button type="button" id="ext-jump-ok" style="flex:1;border:0;background:transparent;font-size:16px;font-weight:600;color:#576b95;cursor:pointer;">继续</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(ov);
        ov.querySelector('#ext-jump-cancel').onclick = function () { ov.remove(); };
        ov.addEventListener('click', function (ev) { if (ev.target === ov) ov.remove(); });
        ov.querySelector('#ext-jump-ok').onclick = function () {
          ov.remove();
          if (typeof window.__playMusicByMeta === 'function') {
            window.__playMusicByMeta({ name: tName, artist: tArt, cover: covSrc });
          }
        };
      }, true);
    }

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

        var allRows = songRow.parentElement.querySelectorAll('.music-song');
        for (var i = 0; i < allRows.length; i++) {
          allRows[i].toggleAttribute('data-playing', allRows[i] === songRow);
        }

        if (window.MusicPlayer && typeof window.MusicPlayer.play === 'function') {
          void window.MusicPlayer.play(key, { queue: fullQueue, index: fullQueue.indexOf(key) });
        }
      }, true);
    }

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
  // 6. 下单卡片修复：兼容正文+下单标签混写自动拆分成两条气泡，杜绝空白气泡
  // ------------------------------------------------------------
  function repairEditedOrderCards() {
    if (typeof db === 'undefined' || !db || !Array.isArray(db.characters)) return;
    var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
    var chat = db.characters.find(function (c) { return c && String(c.id) === curId; });
    if (!chat || !Array.isArray(chat.history)) return;

    var repaired = false;
    var charName = chat.remarkName || chat.realName || chat.name || 'TA';
    var myName = chat.myName || '我';
    var orderTagRe = /[\[【［]\s*[^\[\]】］]+?(?:为[^\[\]】］]+?下单了|向[^\[\]】］]+?发起了代付请求)\s*[:：]\s*[^\[\]】］]+?[\]】］]/;

    for (var i = chat.history.length - 1; i >= Math.max(0, chat.history.length - 120); i--) {
      var m = chat.history[i];
      if (!m || typeof m.content !== 'string' || m.role === 'system') continue;
      var txt = m.content.trim();

      if (/^(?:即时送达|30分钟后送达|普通快递[^|]*|自提口令[^|]*)\s*\|\s*\d+(?:\.\d+)?\s*\|\s*.+$/.test(txt)) {
        m.content = '[' + charName + '为' + myName + '下单了：' + txt + ']';
        if (Array.isArray(m.parts)) m.parts = [{ type: 'text', text: m.content }];
        repaired = true;
        continue;
      }

      var inner = txt.replace(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+?)\]$/, '$1').trim();
      var match = inner.match(orderTagRe);
      if (match) {
        var orderTag = match[0].replace(/^[\[【［]/, '[').replace(/[\]】］]$/, ']');
        var restText = inner.replace(match[0], '').trim();
        if (restText) {
          m.content = '[' + (chat.realName || charName) + '的消息：' + restText + ']';
          if (Array.isArray(m.parts)) m.parts = [{ type: 'text', text: m.content }];
          var newOrderMsg = {
            id: 'msg_ord_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            role: m.role,
            content: orderTag,
            parts: [{ type: 'text', text: orderTag }],
            timestamp: (m.timestamp || Date.now()) + 1
          };
          chat.history.splice(i + 1, 0, newOrderMsg);
          repaired = true;
        } else if (txt !== orderTag) {
          m.content = orderTag;
          if (Array.isArray(m.parts)) m.parts = [{ type: 'text', text: orderTag }];
          repaired = true;
        }
      }
    }

    if (repaired) {
      if (typeof saveData === 'function') saveData();
      if (typeof renderMessages === 'function') {
        try { renderMessages(false, true); } catch (e) {}
      }
    }
  }

  // ------------------------------------------------------------
  // 7. 锁屏通知格式化 & 拦截 system / 时间间隔 / 旁白提示弹窗
  // ------------------------------------------------------------
  function formatLockscreenBody(rawBody) {
    if (!rawBody) return '';
    var s = String(rawBody).trim();

    if (/\[system(?:-display)?:/i.test(s)) return '';
    if (/^距离上次聊天已经过去/.test(s)) return '';
    if (/^(?:旁白|系统提示|系统消息)\s*[:：]/.test(s)) return '';
    if (/^[\(（]\s*旁白[\s\S]*[\)）]$/.test(s)) return '';
    if (/^(?:OK\s*)?(?:继续播放音乐|暂停了音乐|切到了下一首|切到了上一首|搜索并播放了|搜索并添加了)/.test(s)) return '';
    if (/已加入一起听$|退出了与你的一起听$|拒绝了你的邀请$|通过名片添加了.*为好友$|删除了\s*\d*\s*条消息$|暂停了你的亲属卡$|恢复了你的亲属卡$|解除了你的亲属卡$/.test(s)) return '';

    if (/邀请你一起听/.test(s)) {
      return '[邀请你一起听]';
    }

    var shareSongMatch = s.match(/分享了歌曲[：:]\s*《?([^》\-–—\]\n]+?)》?\s*(?:[-–—]\s*([^\]\n]+?))?\]?$/);
    if (shareSongMatch) {
      var sName = shareSongMatch[1].trim();
      var sArt = (shareSongMatch[2] || '').trim();
      return sArt ? ('[音乐 ' + sName + '-' + sArt + ']') : ('[音乐 ' + sName + ']');
    }

    if (/送给[^\]]+?礼物|赠送了礼物|您有一份礼物|^一份[“"「].+[”"」].*¥\d+/i.test(s)) {
      return '[礼物]';
    }

    if (/为你下单了|为[^\]]+?下单了[：:]|^\[?[^\[\]]*?下单了[：:]/.test(s)) {
      return '[外卖]';
    }

    var fcMatch = s.match(/亲属卡(?:邀请)?[：:]?\s*([0-9.]+\s*元)?[；;，,\s]*(?:留言[：:]\s*([\s\S]+?))?\]?$/);
    if (fcMatch && /亲属卡/.test(s)) {
      var lines = ['[亲属卡]'];
      if (fcMatch[1]) lines.push(fcMatch[1].trim());
      if (fcMatch[2]) lines.push('留言：' + fcMatch[2].replace(/\]$/, '').trim());
      return lines.join('\n');
    }
    var fcSplitMatch = s.match(/^([0-9.]+\s*元)[；;，,\s]+(留言[：:][\s\S]+)$/);
    if (fcSplitMatch) {
      return '[亲属卡]\n' + fcSplitMatch[1].trim() + '\n' + fcSplitMatch[2].trim();
    }

    if (/FAMILY_/i.test(s)) return '[亲属卡]';
    if (/转账/.test(s)) return '[转账]';
    if (/红包/.test(s)) return '[红包]';
    return s;
  }

  var notifSeq = 1;
  function patchNotifications() {
    var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (ln && typeof ln.schedule === 'function' && !ln.__extPatchedV18) {
      var origSchedule = ln.schedule.bind(ln);
      ln.schedule = function (options) {
        if (options && Array.isArray(options.notifications)) {
          var out = [];
          for (var i = 0; i < options.notifications.length; i++) {
            var n = options.notifications[i];
            if (!n) continue;
            if (/\[system(?:-display)?:/i.test(String(n.title || ''))) continue;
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
      ln.__extPatchedV18 = true;
    }
  }

  // ------------------------------------------------------------
  // 8. 悬浮球 (#music-floating-ball)：封面 + 「歌名 - 作者」滑动轮播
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
  // 9. 外语双语歌词高亮标记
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
  // 10. 聊天列表未读红点 + 表情库直接查原名转发 + 双向时间间隔 + iOS 备份/持久化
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

  function lookupStickerInLibrary(url) {
    if (!url) return null;
    var clean = String(url).trim();

    if (typeof window.__extGetStickersForChar === 'function') {
      try {
        var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
        var curChat = (typeof db !== 'undefined' && Array.isArray(db.characters))
          ? db.characters.find(function (c) { return c && String(c.id) === curId; })
          : null;
        var fullList = window.__extGetStickersForChar(curChat) || [];
        for (var i = 0; i < fullList.length; i++) {
          if (fullList[i] && String(fullList[i].url || '').trim() === clean) {
            return { name: fullList[i].name || '表情', url: clean };
          }
        }
      } catch (e) {}
    }

    if (typeof db !== 'undefined' && db) {
      var foundName = '';
      function scanLib(arr) {
        if (!Array.isArray(arr) || foundName) return;
        for (var i = 0; i < arr.length; i++) {
          var it = arr[i];
          if (!it) continue;
          if (Array.isArray(it.stickers)) scanLib(it.stickers);
          else if (Array.isArray(it.items)) scanLib(it.items);
          else if (Array.isArray(it.list)) scanLib(it.list);
          else {
            var u = String(it.url || it.data || it.src || it.image || it.img || '').trim();
            if (u === clean) {
              foundName = String(it.name || it.tag || it.title || '表情').trim();
              return;
            }
          }
        }
      }
      scanLib(db.stickers);
      scanLib(db.stickerGroups);
      scanLib(db.stickerPacks);
      scanLib(db.customStickers);
      if (!foundName && Array.isArray(db.characters)) {
        for (var c = 0; c < db.characters.length && !foundName; c++) {
          scanLib(db.characters[c].stickers);
          scanLib(db.characters[c].stickerList);
        }
      }
      if (foundName) return { name: foundName, url: clean };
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
    if (window.__extFwdUnifiedV18Bound) return;
    window.__extFwdUnifiedV18Bound = true;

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
      var stkInfo = lookupStickerInLibrary(imgSrc);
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
          timestamp: Date.now(),
          time: Date.now()
        };
      } else {
        newMsg = {
          id: msgId,
          role: 'user',
          sender: 'user',
          type: 'image',
          content: imgSrc,
          image: imgSrc,
          imgUrl: imgSrc,
          url: imgSrc,
          parts: [{ type: 'image', image: imgSrc, url: imgSrc }],
          timestamp: Date.now(),
          time: Date.now()
        };
      }

      targetChar.history.push(newMsg);
      targetChar.lastMessage = previewLabel;
      targetChar.lastMessageTime = Date.now();

      var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
      if (curId === String(targetId) && typeof addMessageBubble === 'function') {
        addMessageBubble(newMsg, targetChar.id, 'private');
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
    if (window.__extBackupAndPersistV18Bound) return;
    window.__extBackupAndPersistV18Bound = true;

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
  // 11. 桌面图标排序持久化（落点坐标重排防弹回）
  // ------------------------------------------------------------
  function setupHomeIconPersistence() {
    if (window.__extHomeIconOrderV18Bound) return;
    window.__extHomeIconOrderV18Bound = true;

    function getIconKey(el) {
      if (!el) return '';
      if (el.id) return el.id;
      if (el.dataset && el.dataset.id) return 'did:' + el.dataset.id;
      var nm = el.querySelector('.app-name');
      return nm ? ('name:' + nm.textContent.trim()) : '';
    }

    function applySavedHomeOrder() {
      try {
        var saved = JSON.parse(localStorage.getItem('ext_home_icon_order_v18') || 'null');
        if (!Array.isArray(saved) || !saved.length) return;
        var grids = document.querySelectorAll('#home-screen .app-grid, #home-screen .desktop-grid, .home-grid');
        grids.forEach(function (grid) {
          var children = Array.from(grid.children);
          if (children.length < 2) return;
          var map = {};
          children.forEach(function (ch) {
            var k = getIconKey(ch);
            if (k) map[k] = ch;
          });
          saved.forEach(function (k) {
            if (map[k] && map[k].parentElement === grid) {
              grid.appendChild(map[k]);
            }
          });
        });
      } catch (e) {}
    }

    function saveCurrentHomeOrder(grid) {
      try {
        if (!grid) grid = document.querySelector('#home-screen .app-grid, #home-screen .desktop-grid, .home-grid');
        if (!grid) return;
        var keys = Array.from(grid.children).map(getIconKey).filter(Boolean);
        if (keys.length >= 2) {
          localStorage.setItem('ext_home_icon_order_v18', JSON.stringify(keys));
        }
      } catch (e) {}
    }

    document.addEventListener('touchend', function (e) {
      var draggedItem = e.target && e.target.closest ? e.target.closest('#app-ohni-item, #app-music-item, [data-id="app-ohni"], [data-id="app-music"]') : null;
      var touch = e.changedTouches && e.changedTouches[0];
      if (draggedItem && touch && draggedItem.parentElement) {
        var grid = draggedItem.parentElement;
        var hitEls = document.elementsFromPoint ? document.elementsFromPoint(touch.clientX, touch.clientY) : [];
        var dropTarget = hitEls.find(function (el) {
          return el !== draggedItem && el.parentElement === grid && !draggedItem.contains(el);
        });
        if (dropTarget) {
          var rect = dropTarget.getBoundingClientRect();
          if (touch.clientX > rect.left + rect.width / 2) {
            dropTarget.insertAdjacentElement('afterend', draggedItem);
          } else {
            dropTarget.insertAdjacentElement('beforebegin', draggedItem);
          }
          saveCurrentHomeOrder(grid);
        }
        setTimeout(applySavedHomeOrder, 60);
        setTimeout(applySavedHomeOrder, 260);
      } else if (e.target && e.target.closest && e.target.closest('#home-screen')) {
        setTimeout(function () { saveCurrentHomeOrder(); }, 120);
      }
    }, true);

    setTimeout(applySavedHomeOrder, 300);
    setTimeout(applySavedHomeOrder, 1000);
    window.__extApplySavedHomeOrder = applySavedHomeOrder;
  }

  // ------------------------------------------------------------
  // 12. 切后台黑屏恢复 + 教程秒注入 + 自定义菜单刷新 + 加载更早消息/调试滚动修复 + 匿名箱收提问API
  // ------------------------------------------------------------
  function unlockAndRepaintMessageArea() {
    var area = document.getElementById('message-area');
    if (!area) return;
    area.style.overflowY = 'auto';
    area.style.touchAction = 'pan-y';
    area.style.pointerEvents = 'auto';
    area.style.webkitTransform = 'translateZ(0)';
    void area.offsetHeight;
    area.style.webkitTransform = '';
    if (typeof scheduleUpgradeBubbles === 'function') scheduleUpgradeBubbles();
  }

  function setupResumeRecoveryAndUiTriggers() {
    if (window.__extResumeAndTriggersV18Bound) return;
    window.__extResumeAndTriggersV18Bound = true;

    // 切后台切回防黑屏恢复
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        setTimeout(function () {
          var hasVisibleScreen = !!document.querySelector('.screen.active, #home-screen, #chat-list-screen');
          if (!hasVisibleScreen || (document.body && document.body.innerText.trim().length === 0)) {
            location.reload();
          }
        }, 250);
      }
    });

    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      // 教程按钮秒触发系统通知卡片注入
      var navBtn = target.closest('button, [role="tab"], [data-screen], .nav-item, .tab-item');
      if (navBtn && /教程/.test(navBtn.textContent || '')) {
        requestAnimationFrame(function () {
          if (typeof injectTutorialBannerSettings === 'function') injectTutorialBannerSettings();
        });
      }

      // 自定义菜单点「完成」立即取消隐藏并重绘扩展面板
      var cmDone = target.closest('.ext-cm-done');
      if (cmDone) {
        setTimeout(function () {
          var panel = document.getElementById('chat-expansion-panel');
          if (panel) {
            panel.classList.remove('ext-hide-pages');
            panel.style.display = '';
          }
          if (typeof window.__extRenderCustomPanelPages === 'function') {
            window.__extRenderCustomPanelPages();
          }
        }, 30);
      }

      // 加载更早消息 / 退出消息调试窗后解除滚动锁定并强制重绘上方下单卡片
      var actionBtn = target.closest('button, [role="button"], .load-more-btn, [id*="load-more"], [class*="modal"] button');
      if (actionBtn) {
        var bTxt = (actionBtn.textContent || '').trim();
        if (/加载更早|更早消息|关闭|取消|保存|完成|确定/.test(bTxt) || actionBtn.closest('[id*="debug"], [class*="debug"], [id*="edit-msg"]')) {
          setTimeout(unlockAndRepaintMessageArea, 40);
          setTimeout(unlockAndRepaintMessageArea, 240);
        }
      }

      // 匿名箱（Oh!匿）点击「收提问」单次防抖调用 API 生成提问（兼容 user 与 AI 提问箱）
      var ohniBtn = target.closest('#ohni-standalone-screen button, #ohni-standalone-screen [role="button"]');
      if (ohniBtn && /收提问/.test((ohniBtn.textContent || '').trim())) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        void triggerOhniReceiveQuestionsApi(ohniBtn);
      }
    }, true);
  }

  async function triggerOhniReceiveQuestionsApi(btnEl) {
    if (window.__ohniApiBusy) return;
    window.__ohniApiBusy = true;
    var origText = btnEl.textContent;
    btnEl.textContent = '接收中…';

    try {
      var ohniScr = document.getElementById('ohni-standalone-screen');
      var headerText = ohniScr ? (ohniScr.textContent || '') : '';
      var chars = (typeof db !== 'undefined' && Array.isArray(db.characters)) ? db.characters : [];
      var targetChar = chars.find(function (c) {
        return c && [c.remarkName, c.realName, c.name, c.charNickname].filter(Boolean).some(function (n) {
          return headerText.indexOf(n) >= 0;
        });
      }) || null;

      var isUserBox = !targetChar || /我的提问箱|user/i.test(headerText) ||
        (db && db.userProfile && db.userProfile.name && headerText.indexOf(db.userProfile.name + ' 的提问箱') >= 0);

      var ownerName = isUserBox
        ? ((db && db.userProfile && db.userProfile.name) || (chars[0] && chars[0].myName) || '我')
        : (targetChar.realName || targetChar.name || 'TA');

      var charContext = chars.slice(0, 5).map(function (c) {
        return (c.realName || c.name) + '（' + String(c.persona || '').slice(0, 120) + '）';
      }).join('；');

      var prompt = isUserBox
        ? '你是匿名提问箱（Oh!匿）的访客生成器。当前提问箱主人是「' + ownerName + '」，她认识的朋友有：' + (charContext || '几位神秘好友') + '。\n请模拟2个不同的路人网友或暗中关注她的熟人，向「' + ownerName + '」的提问箱投递2条匿名提问（口语化、有好奇心或八卦感，每条25字以内）。\n严格只返回JSON数组格式，例如：[{"sender":"匿名网友#1024","question":"最近有没有偷偷心动的人呀？"},{"sender":"路过的猫","question":"熬夜的时候一般都在干嘛？"}]'
        : '你是匿名提问箱（Oh!匿）的访客生成器。当前提问箱主人是角色「' + ownerName + '」（人设：' + String(targetChar.persona || '').slice(0, 300) + '）。\n请模拟2个不同的粉丝或网友向「' + ownerName + '」的提问箱投递2条匿名提问（贴合角色身份，每条25字以内）。\n严格只返回JSON数组格式，例如：[{"sender":"匿名网友#2048","question":"平时休息日最喜欢去哪里？"},{"sender":"神秘访客","question":"可以分享一下最近的歌单吗？"}]';

      var globalApi = (typeof db !== 'undefined' && db.apiSettings) ? db.apiSettings : {};
      var baseUrl = String(globalApi.url || globalApi.apiUrl || globalApi.endpoint || localStorage.getItem('apiUrl') || '').trim();
      var apiKey = String(globalApi.key || globalApi.apiKey || globalApi.token || localStorage.getItem('apiKey') || '').trim();
      var model = String(globalApi.model || localStorage.getItem('apiModel') || 'gpt-4o-mini').trim();

      if (!baseUrl) {
        if (typeof showToast === 'function') showToast('请先在 API 设置中配置接口地址');
        return;
      }
      if (!/\/chat\/completions\/?$/i.test(baseUrl)) {
        baseUrl = baseUrl.replace(/\/+$/, '') + (/\/v1$/i.test(baseUrl) ? '/chat/completions' : '/v1/chat/completions');
      }

      var resp = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: 'Bearer ' + apiKey } : {})
        },
        body: JSON.stringify({
          model: model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.85
        })
      });
      if (!resp.ok) throw new Error('API 请求失败 (' + resp.status + ')');
      var data = await resp.json();
      var raw = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
      var cleanJson = raw.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').replace(/```json|```/gi, '').trim();
      var arrMatch = cleanJson.match(/\[[\s\S]*\]/);
      var items = JSON.parse(arrMatch ? arrMatch[0] : cleanJson);

      if (!Array.isArray(items) || !items.length) throw new Error('未解析到提问内容');

      var targetOwnerId = isUserBox ? 'user' : String(targetChar.id);
      var nowTs = Date.now();
      var newEntries = items.map(function (it, idx) {
        var senderName = it.sender || ('匿名网友#' + Math.floor(1000 + Math.random() * 9000));
        var qText = String(it.question || '').trim();
        return {
          id: 'q_' + nowTs + '_' + idx,
          boxId: targetOwnerId,
          targetId: targetOwnerId,
          charId: isUserBox ? '' : targetOwnerId,
          to: ownerName,
          toName: ownerName,
          from: senderName,
          sender: senderName,
          author: senderName,
          question: qText,
          text: qText,
          content: qText,
          answer: '',
          reply: '',
          status: 'pending',
          answered: false,
          createdAt: nowTs + idx,
          timestamp: nowTs + idx,
          time: nowTs + idx
        };
      });

      if (typeof db !== 'undefined' && db) {
        Object.keys(db).forEach(function (k) {
          if (/ohni|ask|anon|box/i.test(k) && db[k] && typeof db[k] === 'object') {
            if (Array.isArray(db[k].questions)) db[k].questions = newEntries.concat(db[k].questions);
            else if (Array.isArray(db[k].inbox)) db[k].inbox = newEntries.concat(db[k].inbox);
            else if (Array.isArray(db[k])) db[k] = newEntries.concat(db[k]);
          }
        });
        if (!db.ohniData) db.ohniData = { questions: [] };
        db.ohniData.questions = newEntries.concat(db.ohniData.questions || []);
      }

      try {
        for (var lsIdx = 0; lsIdx < localStorage.length; lsIdx++) {
          var lsKey = localStorage.key(lsIdx);
          if (!lsKey || !/ohni|ask|anon|box/i.test(lsKey)) continue;
          var parsed = JSON.parse(localStorage.getItem(lsKey) || 'null');
          if (!parsed || typeof parsed !== 'object') continue;
          var touched = false;
          if (Array.isArray(parsed)) {
            parsed = newEntries.concat(parsed);
            touched = true;
          } else {
            if (Array.isArray(parsed.questions)) { parsed.questions = newEntries.concat(parsed.questions); touched = true; }
            if (Array.isArray(parsed.inbox)) { parsed.inbox = newEntries.concat(parsed.inbox); touched = true; }
            if (parsed.boxes && parsed.boxes[targetOwnerId]) {
              var bx = parsed.boxes[targetOwnerId];
              if (Array.isArray(bx.inbox)) { bx.inbox = newEntries.concat(bx.inbox); touched = true; }
              if (Array.isArray(bx.questions)) { bx.questions = newEntries.concat(bx.questions); touched = true; }
            }
          }
          if (touched) localStorage.setItem(lsKey, JSON.stringify(parsed));
        }
      } catch (e) {}

      if (typeof saveData === 'function') await saveData();
      if (window.OhniApp && typeof window.OhniApp.render === 'function') window.OhniApp.render();
      else if (typeof window.renderOhni === 'function') window.renderOhni();
      else if (typeof window.initOhni === 'function') window.initOhni();

      if (typeof showToast === 'function') showToast('收到 ' + items.length + ' 条新匿名提问');
    } catch (err) {
      if (typeof showToast === 'function') showToast((err && err.message) || '收提问失败');
    } finally {
      window.__ohniApiBusy = false;
      if (btnEl) btnEl.textContent = origText;
    }
  }

  // ------------------------------------------------------------
  // 13. 轻量定时同步（无全局 MutationObserver，防止卡顿）
  // ------------------------------------------------------------
  var timer = null;
  function runAllTasks() {
    timer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { syncLockscreenMediaSession(); } catch (e) {}
    try { enhanceMusicCardsAndQueue(); } catch (e) {}
    try { repairEditedOrderCards(); } catch (e) {}
    try { trackAndRenderUnreadBadges(); } catch (e) {}
    try { scanLibraryAndVisibleCovers(); } catch (e) {}
    try { enhanceFloatingBall(); } catch (e) {}
    try { markBilingualLyrics(); } catch (e) {}
    try { injectBidirectionalTimeDividers(); } catch (e) {}
  }

  function scheduleRun() {
    if (timer) return;
    timer = setTimeout(runAllTasks, 120);
  }

  function initCharNetAvatarAndMusicEnrich() {
    try { injectPatchStyles(); } catch (e) {}
    try { patchNotifications(); } catch (e) {}
    try { setupIosBackupAndStoragePersist(); } catch (e) {}
    try { enforceSoloMusicPrivacyAndLock(); } catch (e) {}
    try { bindForwardUnifiedInterceptor(); } catch (e) {}
    try { setupHomeIconPersistence(); } catch (e) {}
    try { setupResumeRecoveryAndUiTriggers(); } catch (e) {}

    setTimeout(function () {
      runAllTasks();
      if (!window.__extV18Bound) {
        window.__extV18Bound = true;
        window.addEventListener('ovo-music-change', scheduleRun);
        setInterval(runAllTasks, 2200);
      }
    }, 500);
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();
