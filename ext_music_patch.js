// ============================================================
// MiniPhone 扩展补丁 v8
// 修复：GD封面JSON解包+秒开缓存 / 教程页零延迟注入 / 转发保留表情包
//       亲属卡金额与留言独立分行 / 下单卡片编辑保存后自动还原小票
// ============================================================
(function () {
  if (window.__extMusicPatchV8Loaded) return;
  window.__extMusicPatchV8Loaded = true;

  var DEFAULT_SVG_PREFIX = 'data:image/svg+xml';

  // ------------------------------------------------------------
  // 1. 样式补丁
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v8-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v8-style';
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
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 封面真实地址解包 + 多路极速缓存（解决 GD Studio pic JSON 导致绿胶）
  // ------------------------------------------------------------
  var COVER_CACHE_KEY = 'ext_ovo_cover_map_v8';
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

  // 排除默认 SVG 以及返回 JSON 的 gdstudio types=pic 伪图片链接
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

  // 解包 GD Studio types=pic JSON 接口，拿到真实的 .jpg 地址
  function resolveGdPicJson(picApiUrl) {
    return fetch(picApiUrl)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var real = d && (d.url || (d.data && d.data.url));
        return isDirectImageUrl(real) ? real.replace(/^http:/, 'https:') : '';
      })
      .catch(function () { return ''; });
  }

  // 并行竞速抓取真实高清专辑封面（最快 300ms 内返回）
  function fetchRealCoverFast(name, artist, existingCover) {
    if (isDirectImageUrl(existingCover)) return Promise.resolve(existingCover);

    var tasks = [];
    if (existingCover && /gdstudio\.xyz\/api\.php\?.*types=pic/i.test(existingCover)) {
      tasks.push(resolveGdPicJson(existingCover));
    }

    var q = (String(name || '') + ' ' + String(artist || '')).trim();
    if (q) {
      // 1) iTunes 高清封面（全球 CDN，直连与梯子均极快）
      tasks.push(
        fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&entity=song&limit=1')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var art = d && d.results && d.results[0] && d.results[0].artworkUrl100;
            return isDirectImageUrl(art) ? art.replace('100x100bb', '400x400bb') : '';
          })
          .catch(function () { return ''; })
      );

      // 2) 网易云公开接口（国内直连秒出）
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
      var settled = 0;
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; resolve(''); }
      }, 3200);

      tasks.forEach(function (p) {
        p.then(function (url) {
          if (!done && isDirectImageUrl(url)) {
            done = true;
            clearTimeout(timer);
            resolve(url);
          }
        }).finally(function () {
          settled++;
          if (!done && settled >= tasks.length) {
            done = true;
            clearTimeout(timer);
            resolve('');
          }
        });
      });
    });
  }

  var pendingCoverTasks = [];
  var inflightCover = {};
  var noCoverSet = {};
  var coverWorkerBusy = false;

  function requestTrackCover(name, artist, existingCover, callback) {
    var key = songCacheKey(name, artist);
    if (!key) return;
    var hit = getCoverCache(name, artist);
    if (hit) {
      if (callback) callback(hit);
      return;
    }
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
        if (hitCur) {
          curTrack.cover = hitCur;
          changed = true;
        } else {
          requestTrackCover(curTrack.name, curTrack.artist, curTrack.cover);
        }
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
        if (hit) {
          t.cover = hit;
          changed = true;
        } else {
          requestTrackCover(t.name, t.artist, t.cover);
        }
      }
    }

    if (changed) {
      window.dispatchEvent(new CustomEvent('ovo-music-change', { detail: { structural: true } }));
    }
  }

  // ------------------------------------------------------------
  // 3. 悬浮球 (#music-floating-ball)：封面 + 「歌名 - 作者」滑动轮播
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
  // 4. 外语双语歌词高亮标记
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
  // 5. 教程页面零延迟注入「系统消息通知」（消除 800ms 延迟闪烁）
  // ------------------------------------------------------------
  function ensureTutorialNotifyCardImmediate() {
    if (document.getElementById('ext-tutorial-banner-card')) return;
    var importBtn = Array.from(document.querySelectorAll('button, .btn, [role="button"], div')).find(function (el) {
      return el.children.length <= 1 && (el.textContent || '').trim() === '导入数据';
    });
    if (!importBtn || !importBtn.parentElement) return;

    var cfg = { enabled: true, showPreview: true };
    try {
      var raw = localStorage.getItem('ext_ios_sys_notify_cfg');
      if (raw) cfg = JSON.parse(raw);
    } catch (e) {}

    var card = document.createElement('div');
    card.id = 'ext-tutorial-banner-card';
    card.style.cssText = 'margin:16px 0 8px 0;width:100%;';
    card.innerHTML =
      '<div style="font-size:13px;color:#8e8e93;margin:0 0 8px 4px;">系统消息通知</div>' +
      '<div style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.04);">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">' +
          '<span style="font-size:15px;color:#111111;">启用系统通知</span>' +
          '<input id="ext-banner-enable-chk" type="checkbox" ' + (cfg.enabled ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:#111111;cursor:pointer;" />' +
        '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">' +
          '<div>' +
            '<div style="font-size:15px;color:#111111;">显示消息预览</div>' +
            '<div style="font-size:12px;color:#8e8e93;margin-top:2px;">关闭后隐藏发送人名字与具体消息内容</div>' +
          '</div>' +
          '<input id="ext-banner-preview-chk" type="checkbox" ' + (cfg.showPreview ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:#111111;cursor:pointer;" />' +
        '</div>' +
        '<div style="display:flex;gap:10px;padding:12px 16px;">' +
          '<button id="ext-req-notify-btn" type="button" style="flex:1;height:38px;border-radius:8px;border:1px solid #d1d1d6;background:#ffffff;font-size:14px;color:#111111;font-weight:500;cursor:pointer;">申请通知权限</button>' +
          '<button id="ext-test-notify-btn" type="button" style="flex:1;height:38px;border-radius:8px;border:none;background:#dce8f8;font-size:14px;color:#1c4e80;font-weight:500;cursor:pointer;">测试锁屏通知</button>' +
        '</div>' +
      '</div>';

    importBtn.parentElement.insertBefore(card, importBtn.nextSibling);

    card.querySelector('#ext-banner-enable-chk').addEventListener('change', function (e) {
      cfg.enabled = !!e.target.checked;
      try { localStorage.setItem('ext_ios_sys_notify_cfg', JSON.stringify(cfg)); } catch (err) {}
    });
    card.querySelector('#ext-banner-preview-chk').addEventListener('change', function (e) {
      cfg.showPreview = !!e.target.checked;
      try { localStorage.setItem('ext_ios_sys_notify_cfg', JSON.stringify(cfg)); } catch (err) {}
    });
    card.querySelector('#ext-req-notify-btn').addEventListener('click', async function () {
      var plugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
      var ok = false;
      if (plugin) {
        try {
          var res = await plugin.requestPermissions();
          ok = !!(res && res.display === 'granted');
        } catch (err) {}
      }
      if (typeof showToast === 'function') showToast(ok ? '系统通知权限已开启' : '请在手机设置 → 小手机 → 通知中允许');
    });
    card.querySelector('#ext-test-notify-btn').addEventListener('click', async function () {
      var plugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
      if (plugin) {
        try {
          await plugin.schedule({
            notifications: [{
              id: Math.floor(100000 + Math.random() * 1900000000),
              title: '小手机',
              body: '这是一条锁屏测试消息',
              schedule: { at: new Date(Date.now() + 150) }
            }]
          });
          if (typeof showToast === 'function') showToast('已发送，请立即锁屏查看');
        } catch (err) {}
      }
    });
  }

  // ------------------------------------------------------------
  // 6. 转发表情包保留表情包身份（不再变成 [图片]）
  // ------------------------------------------------------------
  function findStickerInfoByUrl(url) {
    if (!url) return null;
    var clean = String(url).trim();
    if (typeof db !== 'undefined' && db) {
      var pools = [db.stickers, db.stickerGroups, db.customStickers];
      var hitObj = null;
      function scan(arr) {
        if (!Array.isArray(arr) || hitObj) return;
        for (var i = 0; i < arr.length; i++) {
          var it = arr[i];
          if (!it) continue;
          if (Array.isArray(it.stickers)) scan(it.stickers);
          else if (Array.isArray(it.items)) scan(it.items);
          else if ((it.url || it.data || it.src) === clean) {
            hitObj = { name: String(it.name || it.tag || '表情').trim(), url: clean };
            return;
          }
        }
      }
      for (var p = 0; p < pools.length; p++) scan(pools[p]);
      if (hitObj) return hitObj;
    }
    // 从聊天历史和当前 DOM 中匹配表情包
    if (typeof db !== 'undefined' && db && Array.isArray(db.characters)) {
      for (var c = 0; c < db.characters.length; c++) {
        var h = db.characters[c].history || [];
        for (var m = 0; m < h.length; m++) {
          if (h[m] && (h[m].stickerUrl === clean || (h[m].type === 'sticker' && (h[m].content === clean || h[m].image === clean)))) {
            return { name: h[m].stickerName || '表情', url: clean };
          }
        }
      }
    }
    var domStks = document.querySelectorAll('#message-area img.ext-stk-bubble-img, #sticker-panel img');
    for (var d = 0; d < domStks.length; d++) {
      if (domStks[d].src === clean) {
        return { name: domStks[d].alt || '表情', url: clean };
      }
    }
    return null;
  }

  function bindForwardStickerInterceptor() {
    if (window.__extFwdStickerBound) return;
    window.__extFwdStickerBound = true;

    document.addEventListener('click', function (e) {
      var item = e.target && e.target.closest ? e.target.closest('#ext-wc-forward-sheet .ext-fwd-char-item') : null;
      if (!item) return;

      var viewerImg = document.getElementById('ext-wc-viewer-img');
      var imgSrc = viewerImg ? (viewerImg.currentSrc || viewerImg.src) : '';
      var stkInfo = findStickerInfoByUrl(imgSrc);
      if (!stkInfo) return; // 普通照片放行给原逻辑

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
      var newMsg = {
        id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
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

      if (typeof saveData === 'function') saveData();
      var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
      if (curId === String(targetId) && typeof addMessageBubble === 'function') {
        addMessageBubble(newMsg, targetChar.id, 'private');
      }
      if (typeof renderChatList === 'function') renderChatList();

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
  // 7. 下单卡片编辑保存后自动还原为小票卡片 + AI 分享音乐卡片补全封面
  // ------------------------------------------------------------
  function repairEditedOrderCardsAndMusicCards() {
    if (typeof db !== 'undefined' && db && Array.isArray(db.characters)) {
      var curId = String((typeof currentChatId !== 'undefined' && currentChatId) || window.currentChatId || '');
      var chat = db.characters.find(function (c) { return c && String(c.id) === curId; });
      if (chat && Array.isArray(chat.history)) {
        var repaired = false;
        var charName = chat.remarkName || chat.realName || chat.name || 'TA';
        var myName = chat.myName || '我';
        for (var i = chat.history.length - 1; i >= Math.max(0, chat.history.length - 30); i--) {
          var m = chat.history[i];
          if (!m || typeof m.content !== 'string') continue;
          var txt = m.content.trim();
          // 识别编辑保存后剥落外层壳子的下单指令：即时送达|68|暖心早午餐... x1
          if (/^(?:即时送达|30分钟后送达|普通快递[^|]*|自提口令[^|]*)\|\d+(?:\.\d+)?\|.+$/.test(txt)) {
            m.content = '[' + charName + '为' + myName + '下单了：' + txt + ']';
            if (Array.isArray(m.parts)) m.parts = [{ type: 'text', text: m.content }];
            repaired = true;
          }
        }
        if (repaired) {
          if (typeof saveData === 'function') saveData();
          if (typeof renderMessages === 'function') {
            try { renderMessages(false, true); } catch (e) {}
          }
        }
      }
    }

    // AI 分享的音乐卡片补全右侧封面
    var msgArea = document.getElementById('message-area');
    if (msgArea) {
      var cards = msgArea.querySelectorAll('.wx-music-card');
      for (var c = 0; c < cards.length; c++) {
        var card = cards[c];
        if (card.dataset.extCardCovDone === '1') continue;
        var img = card.querySelector('.wx-music-cover');
        var titleEl = card.querySelector('.wx-music-title');
        if (!img || !titleEl) continue;
        var curSrc = img.getAttribute('src') || '';
        if (isDirectImageUrl(curSrc)) {
          card.dataset.extCardCovDone = '1';
          continue;
        }
        var rawTitle = titleEl.textContent.trim();
        var sp = rawTitle.split(/\s*[-–—]\s*/);
        var tName = sp[0].trim();
        var tArt = (sp[1] || '').trim();
        if (!tName) continue;

        card.dataset.extCardCovDone = '1';
        (function (targetImg, n, a, oldSrc) {
          requestTrackCover(n, a, oldSrc, function (url) {
            if (targetImg) targetImg.src = url;
          });
        })(img, tName, tArt, curSrc);
      }
    }
  }

  // ------------------------------------------------------------
  // 8. 锁屏通知格式化：亲属卡金额与留言单独分行 + 拦截 [system-display:...]
  // ------------------------------------------------------------
  function formatLockscreenBody(rawBody) {
    if (!rawBody) return '';
    var s = String(rawBody).trim();
    if (/\[system-display:/i.test(s)) return '';

    // 亲属卡邀请：拆成 [亲属卡]、金额、留言 各自单独一行
    var fcMatch = s.match(/亲属卡(?:邀请)?[：:]?\s*([0-9.]+\s*元)?[；;，,\s]*(?:留言[：:]\s*([\s\S]+?))?\]?$/);
    if (fcMatch && (/亲属卡/.test(s))) {
      var lines = ['[亲属卡]'];
      if (fcMatch[1]) lines.push(fcMatch[1].trim());
      if (fcMatch[2]) lines.push('留言：' + fcMatch[2].replace(/\]$/, '').trim());
      return lines.join('\n');
    }
    // 兼容已被截断前缀的「5000元；留言：xxx」格式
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
    if (ln && typeof ln.schedule === 'function' && !ln.__extPatchedV8) {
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
      ln.__extPatchedV8 = true;
    }
  }

  // ------------------------------------------------------------
  // 9. 调度执行（同步响应 DOM 变化，杜绝教程页闪烁）
  // ------------------------------------------------------------
  var timer = null;
  function runAllTasks() {
    timer = null;
    try { injectPatchStyles(); } catch (e) {}
    try { ensureTutorialNotifyCardImmediate(); } catch (e) {}
    try { patchNotifications(); } catch (e) {}
    try { bindForwardStickerInterceptor(); } catch (e) {}
    try { scanLibraryMissingCovers(); } catch (e) {}
    try { enhanceFloatingBall(); } catch (e) {}
    try { markBilingualLyrics(); } catch (e) {}
    try { repairEditedOrderCardsAndMusicCards(); } catch (e) {}
  }

  function scheduleRun() {
    // 教程页卡片必须零延迟同步检查
    try { ensureTutorialNotifyCardImmediate(); } catch (e) {}
    if (timer) return;
    timer = setTimeout(runAllTasks, 60);
  }

  function initCharNetAvatarAndMusicEnrich() {
    runAllTasks();
    if (!window.__extV8Bound) {
      window.__extV8Bound = true;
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
