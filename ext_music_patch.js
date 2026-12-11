// ============================================================
// MiniPhone 完整整合扩展补丁 (ext_music_patch.js - v21 修复版)
// ============================================================
(function () {
  if (window.__extMusicPatchV21Loaded) return;
  window.__extMusicPatchV21Loaded = true;

  var DEFAULT_AVATAR = 'https://i.postimg.cc/Y96LPskq/o-o-2.jpg';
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

  function escHtml(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function getCurrentChatIdSafe() {
    if (typeof currentChatId !== 'undefined' && currentChatId) return String(currentChatId);
    if (window.currentChatId) return String(window.currentChatId);
    return '';
  }

  function getCurrentPrivateChat() {
    if (typeof db === 'undefined' || !Array.isArray(db.characters)) return null;
    var cid = getCurrentChatIdSafe();
    if (cid) {
      var hit = db.characters.find(function (c) { return c && String(c.id) === cid; });
      if (hit) return hit;
    }
    var setScr = document.getElementById('chat-settings-screen');
    if (setScr && setScr.classList.contains('active')) {
      var dsId = setScr.dataset.charId || setScr.dataset.id || '';
      if (dsId) {
        var hit2 = db.characters.find(function (c) { return c && String(c.id) === String(dsId); });
        if (hit2) return hit2;
      }
      var nameNode = setScr.querySelector('.char-name, .setting-char-name, h2, h3');
      var dispName = nameNode ? (nameNode.textContent || '').trim() : '';
      if (dispName) {
        var hit3 = db.characters.find(function (c) {
          return c && [c.remarkName, c.realName, c.name, c.charNickname].some(function (n) { return n && String(n).trim() === dispName; });
        });
        if (hit3) return hit3;
      }
    }
    return null;
  }

  function getCharNetAvatar(charObj) {
    if (!charObj) return '';
    // 清空过（空字符串）= 默认头像；从没设置过 = 角色头像
    if (typeof charObj.netAvatar === 'string') return charObj.netAvatar.trim() || DEFAULT_AVATAR;
    return charObj.avatar || '';
  }

  // ------------------------------------------------------------
  // 1. 样式补丁（恢复外卖小票原生样式与完整宽度、禁用卡片图片放大、多选时间条）
  // ------------------------------------------------------------
  function injectPatchStyles() {
    if (document.getElementById('ext-music-patch-v21-style')) return;
    var style = document.createElement('style');
    style.id = 'ext-music-patch-v21-style';
    style.textContent = [
      '#chat-room-screen, #chat-screen, #message-area { overflow-x: hidden !important; max-width: 100vw !important; }',
      '#message-area { overflow-y: auto !important; -webkit-overflow-scrolling: touch !important; touch-action: pan-y !important; }',

      /* 卡片内部图片（含邀请一起听头像、音乐封面、名片头像）彻底禁止手势放大 */
      '.wx-music-card img, .wx-tog-invite-card img, .wx-card-bubble img, .wx-loc-card img, .wx-file-card img,',
      '[class*="order-card"] img, [class*="receipt"] img, .shop-order-card img, .vote-poll img, .qn-card img {',
      '  pointer-events: none !important;',
      '}',

      '#chat-room-screen .chat-input-area, #chat-room-screen .chat-input-bar, #chat-room-screen .chat-footer,',
      '#chat-room-screen .input-container, #chat-room-screen .input-wrapper, #chat-room-screen [class*="input-bar"],',
      '#chat-room-screen [class*="input-area"], #chat-room-screen [class*="input-wrap"], #chat-room-screen [class*="chat-bottom"],',
      '#chat-room-screen [id*="input-bar"], #chat-room-screen [id*="input-area"], #chat-room-screen [id*="chat-input"] { z-index: 20 !important; }',

      '#ohni-standalone-screen { overflow-y: auto !important; -webkit-overflow-scrolling: touch !important; }',
      '#ohni-standalone-screen > div, #ohni-standalone-screen .ohni-app, #ohni-standalone-screen .ohni-body, #ohni-standalone-screen .ohni-scroll {',
      '  flex: 1 !important; min-height: 0 !important; overflow-y: auto !important; -webkit-overflow-scrolling: touch !important; }',

      '.mp-lumen:not(:has(.mp-together-stage)):has(#ovo-stage-lyrics:not([hidden])) .mp-meta-row { display: none !important; }',
      '#ovo-lumen-lyrics[data-ext-bilingual="1"] .mp-lyric-line[data-ext-cn="1"] { font-size: 13.5px !important; font-weight: 400 !important; color: rgba(255,255,255,0.36) !important; }',
      '#ovo-lumen-lyrics[data-ext-bilingual="1"] .mp-lyric-line[data-ext-foreign="1"]:has(+ .mp-lyric-line[data-ext-cn="1"][data-active]) { font-size: 18px !important; font-weight: 700 !important; color: #ffffff !important; }',

      '#music-floating-ball .music-float-title { max-width: 124px !important; overflow: hidden !important; white-space: nowrap !important; text-overflow: clip !important; display: inline-block !important; vertical-align: middle !important; }',
      '.music-song-duration { display: none !important; }',
      '.ext-fb-marquee-track { display: inline-flex !important; white-space: nowrap !important; }',
      '.ext-fb-marquee-track.is-scrolling { animation: extFbMarquee var(--ext-fb-dur, 9s) linear infinite; }',
      '.ext-fb-marquee-seg { display: inline-block; white-space: nowrap; }',
      '.ext-fb-marquee-track.is-scrolling .ext-fb-marquee-seg { padding-right: 26px; }',
      '@keyframes extFbMarquee { 0%, 12% { transform: translateX(0); } 88%, 100% { transform: translateX(-50%); } }',

      '.ext-q-del-btn, .ext-pl-addq-btn { width: 28px; height: 28px; border: none; background: transparent; color: var(--c-music-accent, #8c9398); font-size: 17px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; cursor: pointer; flex-shrink: 0; }',
      '.ext-q-del-btn:active, .ext-pl-addq-btn:active { background: rgba(128,128,128,0.16); }',
      '.ext-unread-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: #ff3b30; color: #ffffff; font-size: 11px; font-weight: 600; line-height: 1; margin-top: 4px; }'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ------------------------------------------------------------
  // 2. 角色「网络头像」（修复切换角色串号、闪烁及无法保存的 Bug）
  // ------------------------------------------------------------
  function openNetAvatarEditor(charObj, previewImgEl) {
    if (!charObj) return;
    var oldOv = document.getElementById('ext-net-avatar-ov');
    if (oldOv) oldOv.remove();

    var ov = document.createElement('div');
    ov.id = 'ext-net-avatar-ov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:20px;';
    var curVal = (charObj.netAvatar && String(charObj.netAvatar).trim()) || '';
    var fallbackAv = DEFAULT_AVATAR;

    ov.innerHTML =
      '<div style="width:100%;max-width:340px;background:#fff;border-radius:16px;padding:18px;box-sizing:border-box;box-shadow:0 12px 32px rgba(0,0,0,0.18);">' +
        '<div style="font-size:16px;font-weight:600;color:#111;margin-bottom:4px;">设置网络头像</div>' +
        '<div style="font-size:12px;color:#888;margin-bottom:14px;">用于网易云音乐及一起听邀请卡片上的头像</div>' +
        '<div style="display:flex;justify-content:center;margin-bottom:14px;">' +
          '<img id="ext-na-preview" src="' + escHtml(curVal || getCharNetAvatar(charObj) || fallbackAv) + '" style="width:68px;height:68px;border-radius:50%;object-fit:cover;background:#f2f3f5;border:1px solid rgba(0,0,0,0.08);" />' +
        '</div>' +
        '<input id="ext-na-url" type="text" placeholder="粘贴图片链接（https://...）" value="' + escHtml(curVal) + '" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #e5e6eb;border-radius:10px;font-size:13px;outline:none;margin-bottom:10px;color:#111;" />' +
        '<div style="display:flex;gap:8px;margin-bottom:14px;">' +
          '<label style="flex:1;text-align:center;padding:8px 0;background:#f5f6f8;border-radius:8px;font-size:13px;color:#333;cursor:pointer;">' +
            '相册上传<input id="ext-na-file" type="file" accept="image/*" style="display:none;" />' +
          '</label>' +
          '<button id="ext-na-clear" type="button" style="padding:8px 14px;background:#f5f6f8;border:none;border-radius:8px;font-size:13px;color:#666;cursor:pointer;">清空</button>' +
        '</div>' +
        '<div style="display:flex;gap:10px;">' +
          '<button id="ext-na-cancel" type="button" style="flex:1;padding:10px 0;background:#f2f3f5;border:none;border-radius:10px;font-size:14px;color:#555;">取消</button>' +
          '<button id="ext-na-save" type="button" style="flex:1;padding:10px 0;background:#1f2329;border:none;border-radius:10px;font-size:14px;color:#fff;font-weight:500;">保存</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(ov);
    var urlInput = ov.querySelector('#ext-na-url');
    var prevImg = ov.querySelector('#ext-na-preview');
    var fileInput = ov.querySelector('#ext-na-file');

    urlInput.addEventListener('input', function () {
      prevImg.src = urlInput.value.trim() || fallbackAv;
    });
    fileInput.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        urlInput.value = ev.target.result || '';
        prevImg.src = urlInput.value || fallbackAv;
      };
      reader.readAsDataURL(f);
    });
    ov.querySelector('#ext-na-clear').onclick = function () { urlInput.value = ''; prevImg.src = fallbackAv; };
    ov.querySelector('#ext-na-cancel').onclick = function () { ov.remove(); };
    ov.querySelector('#ext-na-save').onclick = function () {
      var nextUrl = urlInput.value.trim();
      charObj.netAvatar = nextUrl;
      if (typeof saveData === 'function') saveData();
      var finalSrc = getCharNetAvatar(charObj) || DEFAULT_AVATAR;
      if (previewImgEl) {
        previewImgEl.dataset.boundSrc = finalSrc;
        previewImgEl.src = finalSrc;
      }
      syncCharNetAvatarToUI();
      ov.remove();
      if (typeof showToast === 'function') showToast('已保存角色网络头像');
    };
  }

  function injectNetAvatarSettingRow() {
    var settingsScreen = document.getElementById('chat-settings-screen');
    if (!settingsScreen || !settingsScreen.classList.contains('active')) return;
    var activeChar = getCurrentPrivateChat();
    if (!activeChar) return;

    var displaySrc = getCharNetAvatar(activeChar) || DEFAULT_AVATAR;
    var existingRow = document.getElementById('ext-char-net-avatar-row');
    if (existingRow) {
      // 始终更新绑定的角色 ID，防止切换角色后点击打开上一个角色的弹窗
      existingRow.dataset.charId = String(activeChar.id);
      var img = existingRow.querySelector('img');
      if (img && img.dataset.boundSrc !== displaySrc) {
        img.dataset.boundSrc = displaySrc;
        img.src = displaySrc;
      }
      return;
    }

    var realNameLabel = Array.from(settingsScreen.querySelectorAll('div, span, label')).find(function (el) {
      return el.children.length === 0 && (el.textContent || '').trim() === '角色真名';
    });
    if (!realNameLabel) return;
    var realNameRow = realNameLabel.closest('.kkt-item, .setting-item, .settings-item, .form-group') || realNameLabel.parentElement;
    if (!realNameRow || !realNameRow.parentElement) return;

    var row = document.createElement('div');
    row.id = 'ext-char-net-avatar-row';
    row.className = 'kkt-item';
    row.dataset.charId = String(activeChar.id);
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;min-height:50px;padding:10px 16px;border-bottom:1px solid rgba(0,0,0,0.06);cursor:pointer;';
    row.innerHTML =
      '<span style="font-size:14px;font-weight:400;">角色的网络头像</span>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' +
        '<img data-bound-src="' + escHtml(displaySrc) + '" src="' + escHtml(displaySrc) + '" style="width:30px;height:30px;border-radius:50%;object-fit:cover;background:#e5e6eb;" />' +
        '<span style="font-size:14px;color:#c0c4cc;">›</span>' +
      '</div>';

    row.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var targetChar = (typeof db !== 'undefined' && Array.isArray(db.characters))
        ? db.characters.find(function (c) { return c && String(c.id) === String(row.dataset.charId); })
        : getCurrentPrivateChat();
      if (targetChar) openNetAvatarEditor(targetChar, row.querySelector('img'));
    });
    realNameRow.parentElement.insertBefore(row, realNameRow);
  }

  function syncCharNetAvatarToUI() {
    var activeChar = getCurrentPrivateChat();
    if (!activeChar) return;
    var netAv = getCharNetAvatar(activeChar);
    if (!netAv) return;

    document.querySelectorAll('#message-area .message-wrapper').forEach(function (wrap) {
      if (wrap.classList.contains('user')) return;
      var togAv = wrap.querySelector('.wx-tog-invite-ava');
      if (togAv && togAv.dataset.boundSrc !== netAv) {
        togAv.dataset.boundSrc = netAv;
        togAv.src = netAv;
      }
    });

    var musicScr = document.getElementById('music-standalone-screen');
    if (musicScr && musicScr.classList.contains('active')) {
      var avas = musicScr.querySelectorAll('.mp-together-avatars:not(.is-waiting) .mp-together-ava img');
      if (avas.length >= 2 && avas[1].dataset.boundSrc !== netAv) {
        avas[1].dataset.boundSrc = netAv;
        avas[1].src = netAv;
      }
    }
  }

  // 在捕获阶段拦截卡片内图片的点击，彻底防止一起听卡片、音乐卡片等内部图片被放大
  function blockCardImageZoom() {
    if (window.__extBlockCardImgZoomBound) return;
    window.__extBlockCardImgZoomBound = true;
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;
      var card = target.closest(
        '.wx-tog-invite-card, .wx-music-card, .wx-card-bubble, .wx-loc-card, .wx-file-card, ' +
        '.shop-order-card, [class*="order-card"], [class*="receipt"], .vote-poll, .qn-card'
      );
      if (!card) return;
      // 只要点击落在卡片内的图片或缩略图容器上，拦截向全局看图器的冒泡，但保留卡片本身的点击打开功能
      if (target.tagName === 'IMG' || target.closest('.wx-tog-invite-ava, .wx-music-thumb, .wx-card-avatar, .wx-loc-map')) {
        e.stopImmediatePropagation();
        card.click();
      }
    }, true);
  }

  // ------------------------------------------------------------
  // 3. 统一封面解析与全局缓存
  // ------------------------------------------------------------
  var COVER_CACHE_KEY = 'ext_ovo_cover_map_v21';
  var coverMap = {};
  try { coverMap = JSON.parse(localStorage.getItem(COVER_CACHE_KEY) || '{}') || {}; } catch (e) { coverMap = {}; }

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
    var kLoose = norm(name) ? (norm(name) + '||_') : '';
    if (!k1) return;
    var changed = false;
    if (coverMap[k1] !== url) { coverMap[k1] = url; changed = true; }
    if (changed) {
      try {
        var keys = Object.keys(coverMap);
        if (keys.length > 600) {
          for (var i = 0; i < 120; i++) delete coverMap[keys[i]];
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

  function fetchRealCoverFast(name, artist, existingCover) {
    if (isDirectImageUrl(existingCover)) return Promise.resolve(existingCover);
    var cached = getCoverCache(name, artist);
    if (cached) return Promise.resolve(cached);

    var cleanArtist = String(artist || '').split(/[\/·•,|]/)[0].trim();
    var q = (String(name || '') + ' ' + cleanArtist).trim();
    if (!q) return Promise.resolve('');

    var tasks = [
      fetch('https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&entity=song&limit=3')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var res = d && d.results;
          if (!Array.isArray(res) || !res.length) return '';
          var targetN = norm(name);
          var hit = res.find(function (it) { return norm(it.trackName) === targetN && (!artist || norm(it.artistName).indexOf(norm(artist)) >= 0); });
          var art = hit && hit.artworkUrl100;
          return isDirectImageUrl(art) ? art.replace('100x100bb', '400x400bb') : '';
        })
        .catch(function () { return ''; })
    ];

    if (window.MusicProviders && typeof window.MusicProviders.run === 'function') {
      tasks.push(
        window.MusicProviders.run('search', q, 'netease', { page: 1 })
          .then(function (res) {
            var list = (res && res.tracks) || [];
            var hit = list.find(function (t) { return isDirectImageUrl(t.cover) && norm(t.name) === norm(name) && (!artist || norm(String(t.artist)).indexOf(norm(artist)) >= 0); });
            return hit ? hit.cover : '';
          })
          .catch(function () { return ''; })
      );
    }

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
    if (isDirectImageUrl(existingCover)) {
      putCoverCache(name, artist, existingCover);
      if (callback) callback(existingCover);
      return;
    }
    var hit = getCoverCache(name, artist);
    if (hit) { if (callback) callback(hit); return; }
    if (inflightCover[key]) { if (callback) inflightCover[key].push(callback); return; }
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
              syncCoverIntoLibraryAndDom(tk.name, tk.artist, url);
              for (var i = 0; i < cbs.length; i++) { try { cbs[i](url); } catch (e) {} }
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

  function syncCoverIntoLibraryAndDom(name, artist, url) {
    var targetKey = songCacheKey(name, artist);
    if (typeof db !== 'undefined' && db && db.musicLibrary && Array.isArray(db.musicLibrary.tracks)) {
      db.musicLibrary.tracks.forEach(function (t) {
        if (t && !isDirectImageUrl(t.cover) && songCacheKey(t.name, t.artist) === targetKey) t.cover = url;
      });
    }
    var cur = (window.MusicPlayer && typeof window.MusicPlayer.current === 'function') ? window.MusicPlayer.current() : null;
    if (cur && songCacheKey(cur.name, cur.artist) === targetKey) {
      cur.cover = url;
      var vinylImg = document.querySelector('#music-standalone-screen .mp-vinyl-cover img');
      if (vinylImg && vinylImg.src !== url) vinylImg.src = url;
      var pillImg = document.querySelector('#music-standalone-screen .music-pill-vinyl img');
      if (pillImg && pillImg.src !== url) pillImg.src = url;
      syncLockscreenMediaSession();
    }
  }

  window.__extGetUnifiedCover = function (name, artist, fallbackCover) {
    if (isDirectImageUrl(fallbackCover)) { putCoverCache(name, artist, fallbackCover); return fallbackCover; }
    return getCoverCache(name, artist) || fallbackCover || '';
  };
  window.__extRequestTrackCover = requestTrackCover;
  window.__extBackfillTrackListCovers = function (tracks, onAnyUpdated) {
    if (!Array.isArray(tracks)) return;
    tracks.forEach(function (t) {
      if (!t) return;
      if (isDirectImageUrl(t.cover)) putCoverCache(t.name, t.artist, t.cover);
      else {
        var hit = getCoverCache(t.name, t.artist);
        if (hit) t.cover = hit;
        else requestTrackCover(t.name, t.artist, t.cover, function (url) { t.cover = url; if (onAnyUpdated) onAnyUpdated(t, url); });
      }
    });
  };

  function scanVisibleMusicCovers() {
    var scr = document.getElementById('music-standalone-screen');
    if (!scr || !scr.classList.contains('active')) return;
    var cur = (window.MusicPlayer && typeof window.MusicPlayer.current === 'function') ? window.MusicPlayer.current() : null;
    if (cur) {
      var vinylImg = scr.querySelector('.mp-vinyl-cover img');
      var hitCur = isDirectImageUrl(cur.cover) ? cur.cover : getCoverCache(cur.name, cur.artist);
      if (hitCur) { cur.cover = hitCur; if (vinylImg && vinylImg.src !== hitCur) vinylImg.src = hitCur; }
      else requestTrackCover(cur.name, cur.artist, cur.cover, function (url) { cur.cover = url; var v = document.querySelector('#music-standalone-screen .mp-vinyl-cover img'); if (v) v.src = url; });
    }
    scr.querySelectorAll('.music-song, .sp-detail-row').forEach(function (row) {
      var img = row.querySelector('.music-song-cover img, img');
      if (!img || isDirectImageUrl(img.getAttribute('src') || '')) return;
      var titleEl = row.querySelector('.music-song-title, .sp-detail-sname');
      var artEl = row.querySelector('.music-song-artist, .sp-detail-sart');
      var title = titleEl ? titleEl.textContent.trim() : '';
      var artist = artEl ? artEl.textContent.split(/[·•]/)[0].trim() : '';
      if (!title) return;
      var cached = getCoverCache(title, artist);
      if (cached) img.src = cached;
      else if (row.dataset.extCovReq !== '1') {
        row.dataset.extCovReq = '1';
        requestTrackCover(title, artist, '', function (url) { if (img) img.src = url; });
      }
    });
  }

  // ------------------------------------------------------------
  // 4. 锁屏媒体控件 & 锁屏通知格式化（分享音乐统一显示 [音乐]）
  // ------------------------------------------------------------
  function syncLockscreenMediaSession() {
    if (!navigator.mediaSession || typeof MediaMetadata === 'undefined') return;
    var cur = (window.MusicPlayer && typeof window.MusicPlayer.current === 'function') ? window.MusicPlayer.current() : null;
    var status = (window.MusicPlayer && window.MusicPlayer.state && window.MusicPlayer.state.status) || 'idle';
    try {
      if (cur && (status === 'playing' || status === 'paused' || status === 'buffering')) {
        var cov = isDirectImageUrl(cur.cover) ? cur.cover : getCoverCache(cur.name, cur.artist);
        var artUrl = isDirectImageUrl(cov) ? cov : IDLE_LOCKSCREEN_ICON;
        var md = navigator.mediaSession.metadata;
        if (!md || md.title !== cur.name || md.artist !== cur.artist || (!md.artwork || !md.artwork[0] || md.artwork[0].src !== artUrl)) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: cur.name, artist: cur.artist || 'Morri：', album: cur.album || 'Music',
            artwork: [{ src: artUrl, sizes: '512x512', type: 'image/jpeg' }]
          });
        }
        navigator.mediaSession.playbackState = (status === 'paused') ? 'paused' : 'playing';
      } else {
        var curMd = navigator.mediaSession.metadata;
        if (!curMd || /UwU/i.test(String(curMd.title || '')) || (curMd.title === 'Morri：' && (!curMd.artwork || !curMd.artwork[0] || curMd.artwork[0].src !== IDLE_LOCKSCREEN_ICON))) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: 'Morri：', artist: '运行中', album: '',
            artwork: [{ src: IDLE_LOCKSCREEN_ICON, sizes: '512x512', type: 'image/jpeg' }]
          });
        }
      }
    } catch (e) {}
  }

  function formatLockscreenBody(rawBody) {
    if (!rawBody) return '';
    var s = String(rawBody).trim();
    if (/\[system(?:-display)?:/i.test(s)) return '';
    if (/^距离上次聊天已经过去/.test(s)) return '';
    if (/^(?:旁白|系统提示|系统消息)\s*[:：]/.test(s)) return '';
    if (/^[\(（]\s*旁白[\s\S]*[\)）]$/.test(s)) return '';
    if (/^(?:OK\s*)?(?:继续播放音乐|暂停了音乐|切到了下一首|切到了上一首|搜索并播放了|搜索并添加了)/.test(s)) return '';
    if (/已加入一起听$|退出了与你的一起听$|拒绝了你的邀请$|通过名片添加了.*为好友$|删除了\s*\d*\s*条消息$|暂停了你的亲属卡$|恢复了你的亲属卡$|解除了你的亲属卡$/.test(s)) return '';

    if (/邀请你一起听|@@MUSIC_TOGETHER\b/i.test(s)) return '[邀请你一起听]';
    if (/分享了歌曲|@@MUSIC_SHARE\b|^《[^》]+》\s*[-–—]\s*.+$|^\[音乐(?:\s+[^\]]+)?\]$/i.test(s)) return '[音乐]';
    if (/送给[^\]]+?礼物|赠送了礼物|您有一份礼物|^一份[“"「].+[”"」].*¥\d+/i.test(s)) return '[礼物]';
    if (/为你下单了|为[^\]]+?下单了[：:]|^\[?[^\[\]]*?下单了[：:]/.test(s)) return '[外卖]';
    var fcMatch = s.match(/亲属卡(?:邀请)?[：:]?\s*([0-9.]+\s*元)?[；;，,\s]*(?:留言[：:]\s*([\s\S]+?))?\]?$/);
    if (fcMatch && /亲属卡/.test(s)) {
      var lines = ['[亲属卡]'];
      if (fcMatch[1]) lines.push(fcMatch[1].trim());
      if (fcMatch[2]) lines.push('留言：' + fcMatch[2].replace(/\]$/, '').trim());
      return lines.join('\n');
    }
    if (/FAMILY_/i.test(s)) return '[亲属卡]';
    if (/转账/.test(s)) return '[转账]';
    if (/红包/.test(s)) return '[红包]';
    return s;
  }

  var notifSeq = 1;
  function patchNotifications() {
    var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (ln && typeof ln.schedule === 'function' && !ln.__extPatchedV21) {
      var origSchedule = ln.schedule.bind(ln);
      ln.schedule = function (options) {
        if (options && Array.isArray(options.notifications)) {
          var out = [];
          for (var i = 0; i < options.notifications.length; i++) {
            var n = options.notifications[i];
            if (!n || /\[system(?:-display)?:/i.test(String(n.title || ''))) continue;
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
      ln.__extPatchedV21 = true;
    }
  }

  // ------------------------------------------------------------
  // 5. 隐私隔离 + 撤回消息防重复发上一轮内容 + 音乐分享克制规则
  // ------------------------------------------------------------
  function isInActiveTogether() {
    return !!(window.__extTogetherState && window.__extTogetherState.status === 'active' && window.__extTogetherState.charId);
  }

  function scrubSoloMusicLeakFromPrompt(text) {
    if (!text || typeof text !== 'string') return text;
    var s = text;
    s = s.replace(/【(?:Music 控歌|对方音乐主页与听歌品味|Music听歌动态|Music互动记录|当前播放器实时状态|听歌状态|音乐状态|音乐播放器)[^】]*】[\s\S]*?(?=\n【|$)/g, '');
    s = s.split('\n').filter(function (line) {
      if (/(?:播放器|听歌状态|音乐状态).*(?:静止模式|暂停|正在播放|最后一条|循环|未播放)/.test(line)) return false;
      if (/^(?:[-•*]\s*)?(?:当前播放|最近收听|最后听过|正在循环|听歌记录)\s*[:：]/.test(line.trim())) return false;
      return true;
    }).join('\n');
    return s;
  }

  function enforceSoloMusicPrivacyAndLock() {
    if (typeof window.__extExecMusicCmd === 'function' && !window.__extExecMusicCmd.__soloLocked) {
      var origExec = window.__extExecMusicCmd;
      window.__extExecMusicCmd = function () { if (!isInActiveTogether()) return; return origExec.apply(this, arguments); };
      window.__extExecMusicCmd.__soloLocked = true;
    }
    if (typeof window.getPublicMusicSummaryForAI === 'function' && !window.getPublicMusicSummaryForAI.__soloLocked) {
      var origPub = window.getPublicMusicSummaryForAI;
      window.getPublicMusicSummaryForAI = function () { if (!isInActiveTogether()) return ''; return origPub.apply(this, arguments); };
      window.getPublicMusicSummaryForAI.__soloLocked = true;
    }
    if (!window.__extSoloPrivacyStringifyHooked) {
      window.__extSoloPrivacyStringifyHooked = true;
      var prevStringify = JSON.stringify;
      var inHook = false;
      JSON.stringify = function (val) {
        if (!inHook && val && typeof val === 'object' && val.model && Array.isArray(val.messages) && val.messages.length > 0) {
          inHook = true;
          try {
            var activeTog = isInActiveTogether();
            var cleanedMsgs = val.messages.map(function (m) {
              if (!m || typeof m.content !== 'string') return m;
              var c = m.content;
              if (!activeTog) {
                if (/（Music听歌动态）|\(Music听歌动态\)/.test(c)) return null;
                c = scrubSoloMusicLeakFromPrompt(c);
              }
              return c !== m.content ? Object.assign({}, m, { content: c }) : m;
            }).filter(Boolean);

            var extraRules =
              '【消息撤回严格规范】：如果你要撤回上一轮已经发出去的某句话，直接输出撤回指令即可（或直接自然接话），绝对禁止在当前轮把上一轮那句要撤回的话重新发一遍再撤回本轮！\n' +
              '【音乐分享与一起听克制规则】：日常聊天请以自然对话为主。除非用户明确要求你推荐歌曲、分享音乐，或主动提出想一起听歌，否则不要主动发送 @@MUSIC_SHARE@@ 或 @@MUSIC_TOGETHER@@ 指令。';
            if (!cleanedMsgs.some(function (m) { return m && typeof m.content === 'string' && m.content.indexOf('【消息撤回严格规范】') >= 0; })) {
              cleanedMsgs.splice(Math.max(0, cleanedMsgs.length - 1), 0, { role: 'system', content: extraRules });
            }
            val = Object.assign({}, val, { messages: cleanedMsgs });
          } catch (e) {} finally { inHook = false; }
        }
        return prevStringify.apply(this, arguments);
      };
    }
  }

  // ------------------------------------------------------------
  // 6. 下单卡片完整还原（保留原版小票样式与完整宽度，仅剥离外层文字壳）
  // ------------------------------------------------------------
  var ORDER_TAG_GLOBAL_RE = /[\[【［]\s*[^\[\]】］]+?(?:为[^\[\]】］]+?下单了|向[^\[\]】］]+?发起了代付请求)\s*[:：]\s*[^\[\]】］]+?[\]】］]/g;

  function normalizeOrderTagFormat(tagStr) {
    var clean = tagStr.replace(/^[\[【［]/, '').replace(/[\]】］]$/, '').trim();
    var m = clean.match(/^([^：:]+?(?:为[^：:]+?下单了|向[^：:]+?发起了代付请求))\s*[:：]\s*(.+)$/);
    if (!m) return '[' + clean + ']';
    var prefix = m[1].trim();
    var body = m[2].trim();
    var parts = body.split(/[|｜]/).map(function (s) { return s.trim(); }).filter(Boolean);
    var isPayRequest = /发起了代付请求$/.test(prefix);
    if (isPayRequest) {
      // 代付请求本来就是「金额|商品清单」两段，不能补成 下单 的三段格式，否则小票会把“即时送达”当成金额
      if (parts.length >= 3 && /^(?:即时送达|30分钟后送达|普通快递[^|]*|自提口令[^|]*)$/.test(parts[0])) parts.shift();
      if (parts.length >= 1) parts[0] = parts[0].replace(/[^\d.]/g, '') || parts[0];
    } else if (parts.length === 2) {
      var amt = parts[0].replace(/[^\d.]/g, '') || '38';
      parts = ['即时送达', amt, parts[1]];
    } else if (parts.length >= 3) {
      parts[1] = parts[1].replace(/[^\d.]/g, '') || parts[1];
    }
    return '[' + prefix + '：' + parts.join('|') + ']';
  }

  function normalizeOrderMessageInHistory(chat) {
    if (!chat || !Array.isArray(chat.history)) return false;
    var changed = false;
    var charName = chat.remarkName || chat.realName || chat.name || 'TA';
    var myName = chat.myName || '我';

    for (var i = chat.history.length - 1; i >= Math.max(0, chat.history.length - 80); i--) {
      var m = chat.history[i];
      if (!m || typeof m.content !== 'string' || m.role === 'system') continue;
      var raw = m.content.trim();
      var inner = raw.replace(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+?)\]$/, '$1').trim();

      if (/^(?:即时送达|30分钟后送达|普通快递[^|]*|自提口令[^|]*)\s*\|\s*\d+(?:\.\d+)?\s*\|\s*.+$/.test(inner)) {
        m.content = normalizeOrderTagFormat('[' + charName + '为' + myName + '下单了：' + inner + ']');
        if (Array.isArray(m.parts)) m.parts = [{ type: 'text', text: m.content }];
        changed = true;
        continue;
      }

      var matches = inner.match(ORDER_TAG_GLOBAL_RE);
      if (!matches || !matches.length) continue;

      var restText = inner.replace(ORDER_TAG_GLOBAL_RE, '').trim();
      var cleanTags = matches.map(function (t) { return normalizeOrderTagFormat(t); });

      if (!restText && cleanTags.length === 1 && raw === cleanTags[0]) continue;

      var insertItems = [];
      if (restText) {
        insertItems.push(Object.assign({}, m, {
          content: '[' + (chat.realName || charName) + '的消息：' + restText + ']',
          parts: [{ type: 'text', text: '[' + (chat.realName || charName) + '的消息：' + restText + ']' }]
        }));
      }
      cleanTags.forEach(function (tagStr, idx) {
        insertItems.push({
          id: (restText || idx > 0) ? ('msg_ord_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 5)) : m.id,
          role: m.role,
          content: tagStr,
          parts: [{ type: 'text', text: tagStr }],
          timestamp: (m.timestamp || Date.now()) + idx + (restText ? 1 : 0)
        });
      });

      chat.history.splice.apply(chat.history, [i, 1].concat(insertItems));
      changed = true;
    }
    return changed;
  }

  function hookOrderCardRendering() {
    if (typeof window.createMessageBubbleElement === 'function' && !window.createMessageBubbleElement.__orderHookedV21) {
      var origCreate = window.createMessageBubbleElement;
      window.createMessageBubbleElement = function (message) {
        if (message && typeof message.content === 'string' && message.role !== 'system') {
          var inner = message.content.trim().replace(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+?)\]$/, '$1').trim();
          var m = inner.match(/[\[【［]\s*[^\[\]】］]+?(?:为[^\[\]】］]+?下单了|向[^\[\]】］]+?发起了代付请求)\s*[:：]\s*[^\[\]】］]+?[\]】］]/);
          if (m && inner === m[0]) {
            message.content = normalizeOrderTagFormat(m[0]);
            if (Array.isArray(message.parts)) message.parts = [{ type: 'text', text: message.content }];
          }
        }
        return origCreate.apply(this, arguments);
      };
      window.createMessageBubbleElement.__orderHookedV21 = true;
    }
  }
    // ------------------------------------------------------------
  // 7. 聊天列表外显精准标签（[邀请你一起听] [音乐] [外卖] [礼物] [转账] [红包] [亲属卡]）
  // ------------------------------------------------------------
  function formatSpecialChatListPreview(msg) {
    if (!msg) return '';
    if (msg.musicTogether) return '[邀请你一起听]';
    if (msg.musicShare) return '[音乐]';
    // 檔案 / 名片 / 位置 的预览只由 chat_list.js（fix_patch.js）生成，这里不再改写，避免来回覆盖
    if (msg.fileCard || msg.contactCard || msg.location) return '';

    var raw = String(msg.content || msg.text || '').trim();
    var inner = raw.replace(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+?)\]$/, '$1').trim();

    // 亲属卡优先拦截（覆盖原生/其他补丁的“2000元；留言：...”格式），列表统一只显示 [亲属卡]
    if (
      msg.familyCard ||
      msg.type === 'family_card' ||
      msg.cardType === 'family_card' ||
      /亲属卡|FAMILY_/i.test(inner) ||
      /^\d+(?:\.\d+)?\s*元\s*[；;，,]\s*留言\s*[:：]/.test(inner)
    ) {
      return '[亲属卡]';
    }

    if (window.__chatListSpecialSummary && window.__chatListSpecialSummary(msg)) return '';
    if (!inner) return '';

    if (/邀请你一起听|@@MUSIC_TOGETHER\b/i.test(inner)) return '[邀请你一起听]';
    if (/分享了歌曲|@@MUSIC_SHARE\b/i.test(inner)) return '[音乐]';
    if (/为你下单了|为[^\[\]]+?下单了[：:]|发起了代付请求|即时送达|30分钟后送达|普通快递|自提口令/.test(inner)) return '[外卖]';
    if (/送给[^\[\]]+?礼物|赠送了礼物|您有一份礼物|@@GIFT\b/i.test(inner)) return '[礼物]';
    if (/转账/.test(inner)) return '[转账]';
    if (/红包/.test(inner)) return '[红包]';
    return '';
  }

  function rewriteChatListSpecialLabels() {
    var container = document.getElementById('chat-list-container') || document.querySelector('.chat-list');
    if (!container || typeof db === 'undefined' || !Array.isArray(db.characters)) return;

    container.querySelectorAll('[data-id], [data-chat-id]').forEach(function (item) {
      var cid = String(item.dataset.id || item.dataset.chatId || '');
      if (!cid) return;
      var ch = db.characters.find(function (c) { return c && String(c.id) === cid; });
      if (!ch || !Array.isArray(ch.history) || !ch.history.length) return;

      var targetLabel = '';
      for (var i = ch.history.length - 1; i >= 0; i--) {
        var m = ch.history[i];
        if (!m || m.isHidden || m.hideInChat || m.isMusicMemory) continue;
        if (m.role === 'system' && /^\[system:/i.test(String(m.content || ''))) continue;
        targetLabel = formatSpecialChatListPreview(m);
        break;
      }

      var candidates = item.querySelectorAll('[class*="preview"], [class*="last-msg"], [class*="last-message"], [class*="subtitle"], [class*="desc"], [class*="msg"]');
      for (var j = 0; j < candidates.length; j++) {
        var c = candidates[j];
        if (c.children.length === 0 && !c.closest('[class*="time"], [class*="badge"], [class*="unread"], [class*="name"], [class*="title"]')) {
          var resolved = targetLabel;
          if (!resolved && /^\d+(?:\.\d+)?\s*元\s*[；;，,]\s*留言\s*[:：]/.test((c.textContent || '').trim())) {
            resolved = '[亲属卡]';
          }
          if (resolved && c.textContent !== resolved) c.textContent = resolved;
          break;
        }
      }
    });
  }

  // 空时间戳自动移除
  function dropEmptyDividers() {
    var area = document.getElementById('message-area'); if (!area) return;
    area.querySelectorAll('.time-divider').forEach(function (d) {
      var n = d.nextElementSibling;
      while (n && !n.classList.contains('time-divider') && getComputedStyle(n).display === 'none') n = n.nextElementSibling;
      if (!n || n.classList.contains('time-divider')) d.remove();
    });
  }
  var areaEl = document.getElementById('message-area');
  if (areaEl) new MutationObserver(function () { setTimeout(dropEmptyDividers, 30); }).observe(areaEl, { childList: true });

  // AI 隔了很久主动发消息时，也插入真实的时间提示（可多选删除）
  var origAdd = window.addMessageBubble;
  if (typeof origAdd === 'function') window.addMessageBubble = function (msg, chatId, chatType) {
    try {
      var chat = (chatType === 'group' ? db.groups : db.characters).find(function (c) { return c.id === chatId; });
      var i = chat ? chat.history.indexOf(msg) : -1;
      if (i > 0 && msg.role === 'assistant' && db.apiSettings.timePerceptionEnabled && Date.now() - msg.timestamp < 5000) {
        var gap = msg.timestamp - chat.history[i - 1].timestamp;
        if (gap > 30 * 60 * 1000) {
          var note = { id: 'msg_visual_timesense_' + msg.timestamp, role: 'system', content: '[system-display:距离上次聊天已经过去 ' + formatTimeGap(gap) + ']', parts: [], timestamp: msg.timestamp - 2 };
          chat.history.splice(i, 0, note);
          chat.lastUserMessageTimestamp = msg.timestamp;
          origAdd.call(this, note, chatId, chatType);
        }
      }
    } catch (e) {}
    return origAdd.apply(this, arguments);
  };

  // 键盘弹出时把聊天设置里的输入框顶上来
  document.addEventListener('focusin', function (e) {
    var t = e.target, scr = t.closest && t.closest('#chat-settings-screen, #group-settings-screen, .screen.active');
    if (!scr || !t.matches('textarea, input[type="text"]')) return;
    var box = t.parentElement;
    while (box && box !== scr && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    box = box || scr;
    box.style.paddingBottom = '50vh';
    setTimeout(function () { box.scrollTop += t.getBoundingClientRect().top - window.innerHeight * 0.22; }, 350);
    t.addEventListener('blur', function () { box.style.paddingBottom = ''; }, { once: true });
  });

  // 直连网易云（走原生请求，避开跨域）
  function netease(path) {
    var http = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
    if (!http) return Promise.resolve(null);
    return Promise.race([
      http.get({ url: 'https://music.163.com' + path, headers: { Referer: 'https://music.163.com/' } })
        .then(function (r) { return typeof r.data === 'string' ? JSON.parse(r.data) : r.data; }),
      new Promise(function (ok) { setTimeout(ok, 2500, null); })
    ]).catch(function () { return null; });
  }
  window.__neteaseRandomPlaylists = function () {
    return netease('/api/personalized/playlist?limit=30').then(function (d) {
      return ((d && d.result) || []).sort(function () { return Math.random() - 0.5; }).slice(0, 4);
    });
  };
  var mp = window.MusicProviders;
  if (mp && mp.run) {
    var origRun = mp.run;
    mp.run = async function (op) {
      var res = await origRun.apply(this, arguments);
      if (op === 'search' && res && res.tracks) {
        var list = res.tracks.filter(function (t) { return t.platform === 'netease' && /^\d+$/.test(String(t.id)); });
        var d = list.length && await Promise.race([netease('/api/song/detail?ids=[' + list.map(function (t) { return t.id; }).join(',') + ']'), new Promise(function (ok) { setTimeout(ok, 700, null); })]);
        ((d && d.songs) || []).forEach(function (s) {
          list.forEach(function (t) { if (String(t.id) === String(s.id) && s.album && s.album.picUrl) t.cover = s.album.picUrl.replace(/^http:/, 'https:') + '?param=300y300'; });
        });
      }
      return res;
    };
  }

  // 桌面重绘后，匿名信/音乐仍可点开
  document.addEventListener('click', function (e) {
    var item = e.target.closest && e.target.closest('#home-screen [data-id="app-ohni"], #home-screen [data-id="app-music"]');
    if (!item || (typeof isHomeEditMode !== 'undefined' && isHomeEditMode)) return;
    e.preventDefault();
    if (item.dataset.id === 'app-music') { if (window.openMusicStandaloneApp) window.openMusicStandaloneApp(); return; }
    var scr = document.getElementById('ohni-standalone-screen');
    if (!scr) return;
    scr.classList.add('active'); document.body.classList.add('ohni-full');
    if (window.OhNi && window.OhNi.render) window.OhNi.render();
  });

  // ------------------------------------------------------------
  // 11. 音乐卡片点击确认 + 队列按钮 + 悬浮球 + 双语歌词 + iOS 存储持久化
  // ------------------------------------------------------------
  function enhanceMusicCardsAndQueue() {
    var msgArea = document.getElementById('message-area');
    if (msgArea) {
      msgArea.querySelectorAll('.wx-music-card').forEach(function (card) {
        var img = card.querySelector('.wx-music-cover');
        var titleEl = card.querySelector('.wx-music-title');
        if (!img || !titleEl) return;
        var curSrc = img.getAttribute('src') || '';
        var sp = titleEl.textContent.trim().split(/\s*[-–—]\s*/);
        var tName = sp[0].trim(), tArt = (sp[1] || '').trim();
        if (!tName) return;

        if (isDirectImageUrl(curSrc)) { putCoverCache(tName, tArt, curSrc); return; }
        var hit = getCoverCache(tName, tArt);
        if (hit) { img.src = hit; return; }
        if (!curSrc || curSrc.indexOf('data:image/svg') === 0 || img.naturalWidth === 0) img.src = VINYL_FALLBACK_SVG;
        if (card.dataset.extCardCovReq !== '1') {
          card.dataset.extCardCovReq = '1';
          requestTrackCover(tName, tArt, curSrc, function (url) { if (img) img.src = url; });
        }
      });
    }

    if (!window.__extMusicCardClickConfirmBound) {
      window.__extMusicCardClickConfirmBound = true;
      document.addEventListener('click', function (e) {
        var card = e.target && e.target.closest ? e.target.closest('#message-area .wx-music-card') : null;
        if (!card) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();

        var titleEl = card.querySelector('.wx-music-title');
        var sp = (titleEl ? titleEl.textContent.trim() : '这首歌曲').split(/\s*[-–—]\s*/);
        var tName = sp[0].trim(), tArt = (sp[1] || '').trim();
        var covImg = card.querySelector('.wx-music-cover');
        var covSrc = (covImg && isDirectImageUrl(covImg.src)) ? covImg.src : getCoverCache(tName, tArt);
        if (covSrc) putCoverCache(tName, tArt, covSrc);

        var old = document.getElementById('ext-wx-jump-confirm');
        if (old) old.remove();
        var ov = document.createElement('div');
        ov.id = 'ext-wx-jump-confirm';
        ov.style.cssText = 'position:fixed;inset:0;z-index:100020;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:24px;';
        ov.innerHTML =
          '<div style="width:100%;max-width:300px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 8px 28px rgba(0,0,0,0.18);text-align:center;">' +
            '<div style="padding:26px 20px 24px;font-size:16px;font-weight:500;color:#191919;line-height:1.5;">是否跳转到音乐播放《' + escHtml(tName) + '》？</div>' +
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
          if (typeof window.__playMusicByMeta === 'function') window.__playMusicByMeta({ name: tName, artist: tArt, cover: covSrc });
        };
      }, true);
    }

    var sheetHead = document.querySelector('#music-standalone-screen .music-sheet-head');
    var headTitle = sheetHead ? sheetHead.querySelector('h3') : null;
    var sheetBody = document.querySelector('#music-standalone-screen .music-sheet-body');
    if (sheetBody && headTitle && /^播放队列/.test((headTitle.textContent || '').trim())) {
      if (!sheetHead.querySelector('[data-ext-clear-queue]')) {
        var clrBtn = document.createElement('button');
        clrBtn.type = 'button'; clrBtn.className = 'music-clear-link'; clrBtn.setAttribute('data-ext-clear-queue', '1');
        clrBtn.style.marginRight = '8px'; clrBtn.textContent = '清空';
        clrBtn.onclick = function (e) {
          e.preventDefault(); e.stopPropagation();
          if (typeof db !== 'undefined' && db && db.musicLibrary) {
            db.musicLibrary.queue = [];
            if (window.MusicLibrary && typeof window.MusicLibrary.save === 'function') window.MusicLibrary.save();
          }
          sheetBody.innerHTML = '<div style="text-align:center;padding:24px;color:var(--c-music-accent);">播放列表已清空</div>';
          headTitle.textContent = '播放队列 (0)';
        };
        var closeIconBtn = sheetHead.querySelector('[data-act="close-sheet"]');
        if (closeIconBtn) sheetHead.insertBefore(clrBtn, closeIconBtn);
      }
      sheetBody.querySelectorAll('.music-song[data-play-key]').forEach(function (row) {
        if (row.querySelector('.ext-q-del-btn')) return;
        var k = row.getAttribute('data-play-key');
        var delBtn = document.createElement('button');
        delBtn.type = 'button'; delBtn.className = 'ext-q-del-btn'; delBtn.textContent = '×';
        delBtn.onclick = function (e) {
          e.preventDefault(); e.stopPropagation();
          if (typeof db !== 'undefined' && db && db.musicLibrary && Array.isArray(db.musicLibrary.queue)) {
            db.musicLibrary.queue = db.musicLibrary.queue.filter(function (x) { return x !== k; });
            if (window.MusicLibrary && typeof window.MusicLibrary.save === 'function') window.MusicLibrary.save();
            headTitle.textContent = '播放队列 (' + db.musicLibrary.queue.length + ')';
          }
          row.remove();
        };
        row.appendChild(delBtn);
      });
    }
  }

  function enhanceFloatingBall() {
    var ball = document.getElementById('music-floating-ball');
    if (!ball || ball.hidden) return;
    var cur = (window.MusicPlayer && typeof window.MusicPlayer.current === 'function') ? window.MusicPlayer.current() : null;
    if (!cur) return;
    var img = ball.querySelector('.music-float-cover-wrap img');
    if (img) {
      var cov = isDirectImageUrl(cur.cover) ? cur.cover : getCoverCache(cur.name, cur.artist);
      if (isDirectImageUrl(cov) && img.src !== cov) img.src = cov;
    }
    var titleEl = ball.querySelector('.music-float-title');
    if (!titleEl) return;
    var fullLabel = cur.artist ? (cur.name + ' - ' + cur.artist) : cur.name;
    if (titleEl.dataset.extFbText === fullLabel && titleEl.querySelector('.ext-fb-marquee-track')) return;
    titleEl.dataset.extFbText = fullLabel;
    titleEl.textContent = '';
    var track = document.createElement('span'); track.className = 'ext-fb-marquee-track';
    var seg1 = document.createElement('span'); seg1.className = 'ext-fb-marquee-seg'; seg1.textContent = fullLabel;
    track.appendChild(seg1); titleEl.appendChild(track);
    requestAnimationFrame(function () {
      var boxW = titleEl.clientWidth || 124, textW = seg1.scrollWidth || 0;
      if (textW > boxW + 2) {
        var seg2 = document.createElement('span'); seg2.className = 'ext-fb-marquee-seg'; seg2.textContent = fullLabel;
        track.appendChild(seg2);
        track.style.setProperty('--ext-fb-dur', Math.max(6, Math.min(20, Math.round((textW + 26) / 24))) + 's');
        track.classList.add('is-scrolling');
      }
    });
  }

  function markBilingualLyrics() {
    var box = document.getElementById('ovo-lumen-lyrics');
    if (!box) return;
    var lines = box.querySelectorAll('.mp-lyric-line');
    if (lines.length < 4) return;
    var foreignCnt = 0, cnOnlyCnt = 0;
    for (var i = 0; i < lines.length; i++) {
      var t = (lines[i].textContent || '').trim();
      var f = /[A-Za-z\u3040-\u30ff\uac00-\ud7af]{2,}/.test(t), c = /[\u4e00-\u9fff]/.test(t);
      if (f && !c) { foreignCnt++; lines[i].setAttribute('data-ext-foreign', '1'); lines[i].removeAttribute('data-ext-cn'); }
      else if (c && !f) { cnOnlyCnt++; lines[i].setAttribute('data-ext-cn', '1'); lines[i].removeAttribute('data-ext-foreign'); }
      else { lines[i].removeAttribute('data-ext-cn'); lines[i].removeAttribute('data-ext-foreign'); }
    }
    if (foreignCnt >= 3 && cnOnlyCnt >= 3) box.setAttribute('data-ext-bilingual', '1');
    else box.removeAttribute('data-ext-bilingual');
  }

  function setupIosStoragePersist() {
    if (navigator.storage) {
      navigator.storage.persist = async function () { localStorage.setItem('ext_ios_storage_persisted', '1'); return true; };
      navigator.storage.persisted = async function () { return localStorage.getItem('ext_ios_storage_persisted') === '1'; };
    }
  }

  // ------------------------------------------------------------
  // 12. 轻量调度器
  // ------------------------------------------------------------
  var timer = null;
  function runLightweightSync() {
    timer = null;
    try { injectNetAvatarSettingRow(); } catch (e) {}
    try { syncCharNetAvatarToUI(); } catch (e) {}
    try { syncLockscreenMediaSession(); } catch (e) {}
    try { enhanceMusicCardsAndQueue(); } catch (e) {}
    try { scanVisibleMusicCovers(); } catch (e) {}
    try { enhanceFloatingBall(); } catch (e) {}
    try { markBilingualLyrics(); } catch (e) {}
    try { rewriteChatListSpecialLabels(); } catch (e) {}
    try {
      var chat = getCurrentPrivateChat();
      if (chat && normalizeOrderMessageInHistory(chat)) {
        if (typeof saveData === 'function') saveData();
        if (window.__rerenderKeepPosition) window.__rerenderKeepPosition();
      }
    } catch (e) {}
  }

  function scheduleRun(delay) {
    if (timer) return;
    timer = setTimeout(runLightweightSync, delay || 160);
  }

  function initCharNetAvatarAndMusicEnrich() {
    try { injectPatchStyles(); } catch (e) {}
    try { patchNotifications(); } catch (e) {}
    try { setupIosStoragePersist(); } catch (e) {}
    try { enforceSoloMusicPrivacyAndLock(); } catch (e) {}
    try { hookOrderCardRendering(); } catch (e) {}
    try { blockCardImageZoom(); } catch (e) {}

    var origRenderChatList = window.renderChatList;
    if (typeof origRenderChatList === 'function' && !origRenderChatList.__extPreviewWrapped) {
      window.renderChatList = function () {
        var r = origRenderChatList.apply(this, arguments);
        setTimeout(rewriteChatListSpecialLabels, 10);
        return r;
      };
      window.renderChatList.__extPreviewWrapped = true;
    }

    setTimeout(function () {
      runLightweightSync();
      if (!window.__extV21Bound) {
        window.__extV21Bound = true;
        window.addEventListener('ovo-music-change', function () { scheduleRun(80); });
        document.addEventListener('click', function () { scheduleRun(120); }, { passive: true });
        setInterval(runLightweightSync, 4500);
      }
    }, 300);
  }

  window.initCharNetAvatarAndMusicEnrich = initCharNetAvatarAndMusicEnrich;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCharNetAvatarAndMusicEnrich);
  } else {
    initCharNetAvatarAndMusicEnrich();
  }
})();

// ============================================================
// iOS 原生导出补丁：WKWebView 里 <a download> 不会真的保存文件，
// 这里把带 download 的 blob/data 链接改成「写入缓存 + 系统分享面板（可存储到“文件”）」
// ============================================================
(function () {
  if (window.__nativeDownloadHooked) return;
  window.__nativeDownloadHooked = true;

  var blobMap = {};
  var origCreate = URL.createObjectURL;
  URL.createObjectURL = function (obj) {
    var u = origCreate.apply(URL, arguments);
    try { if (obj instanceof Blob) blobMap[u] = obj; } catch (e) {}
    return u;
  };

  function cap() { return window.Capacitor; }
  function isNative() { var c = cap(); return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform()); }
  function plugins() { var c = cap(); return (c && c.Plugins) || {}; }
  function toast(m) { try { if (typeof showToast === 'function') showToast(m); } catch (e) {} }

  function toBlob(href) {
    if (blobMap[href]) return Promise.resolve(blobMap[href]);
    return fetch(href).then(function (r) { return r.blob(); });
  }
  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result).split(',')[1] || ''); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }

  function saveAndShare(href, name) {
    var P = plugins();
    if (!P.Filesystem || !P.Share) return Promise.reject(new Error('缺少 Filesystem/Share 插件'));
    var safe = String(name || ('export_' + Date.now())).replace(/[\\\/:*?"<>|]/g, '_');
    return toBlob(href).then(toBase64).then(function (b64) {
      return P.Filesystem.writeFile({ path: safe, data: b64, directory: 'CACHE' });
    }).then(function (r) {
      return P.Share.share({ title: safe, url: r.uri, dialogTitle: '保存文件' });
    });
  }

  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var a = this, name = a.getAttribute('download');
    if (name !== null && isNative() && /^(blob:|data:)/.test(a.href || '')) {
      saveAndShare(a.href, name || a.download).catch(function (e) {
        var msg = String((e && e.message) || e || '');
        if (/cancel/i.test(msg)) return;
        console.warn('原生导出失败:', e);
        toast('保存失败：' + msg.slice(0, 40));
      });
      return;
    }
    return origClick.apply(this, arguments);
  };
})();

// ============================================================
// 【临时诊断】商城下单后，弹窗显示聊天记录/页面里到底有没有小票（排查完可删除这一段）
// ============================================================
(function () {
  if (window.__shopDiagHooked) return;
  window.__shopDiagHooked = true;
  function hook() {
    if (typeof window.shopCheckout !== 'function' || window.shopCheckout.__diag) return false;
    var orig = window.shopCheckout;
    var wrapped = async function (opts) {
      var arr0 = db.characters;
      var c0 = (arr0 || []).find(function (c) { return opts && c.id === opts.recipientId; });
      var len0 = c0 && c0.history ? c0.history.length : -1;
      // 间谍：记录谁把这个聊天的 history 换掉/清空了（诊断完会还原）
      var spyLog = [], t0 = Date.now(), spyH = null;
      function st() { try { return String(new Error().stack || '').split('\n').slice(2, 5).map(function (x) { return x.slice(0, 70); }).join(' < '); } catch (e) { return '?'; } }
      try {
        if (c0) {
          spyH = c0.history = Array.isArray(c0.history) ? c0.history : [];
          var cur = spyH;
          Object.defineProperty(c0, 'history', { configurable: true, enumerable: true,
            get: function () { return cur; },
            set: function (v) { spyLog.push('[' + (Date.now() - t0) + 'ms] history被重新赋值 新长度=' + (v && v.length) + ' @ ' + st()); cur = v; } });
          ['splice', 'shift', 'pop'].forEach(function (m) {
            Object.defineProperty(spyH, m, { configurable: true, enumerable: false, writable: true,
              value: function () { spyLog.push('[' + (Date.now() - t0) + 'ms] ' + m + ' @ ' + st()); return Array.prototype[m].apply(this, arguments); } });
          });
        }
      } catch (e) { spyLog.push('spy安装失败 ' + e.message); }
      var ok = await orig.apply(this, arguments);
      var lenAfter = c0 && c0.history ? c0.history.length : -1;
      // ===== 兜底：付款/订单都成功了，但聊天里没有小票 → 按订单补写一条 =====
      var patched = '否', hadBefore = '?';
      try {
        if (ok && opts && opts.recipientId && opts.recipientId !== 'self' && opts.deliveryType !== 'pay-for-me') {
          var cNow = (db.characters || []).find(function (c) { return c.id === opts.recipientId; });
          var od = ((db.shopBag && db.shopBag.orders) || []).find(function (o) { return o.recipientId === opts.recipientId && Date.now() - o.createdAt < 20000; });
          if (cNow && od) {
            if (!Array.isArray(cNow.history)) cNow.history = [];
            var has = cNow.history.some(function (m) { return typeof m.content === 'string' && /下单了[：:]/.test(m.content) && (m.timestamp || 0) >= od.createdAt - 15000; });
            hadBefore = has;
            if (!has) {
              var dn = { instant: '即时送达', standard: '普通快递，预计2-4天送达' }[od.deliveryType] || '30分钟后送达';
              if (od.deliveryType === 'pickup') dn = '自提口令: ' + (od.pickupCode || '');
              var itemsStr = (od.items || []).map(function (i) { return i.name + ' x' + i.qty; }).join(', ');
              var content = '[' + cNow.myName + '为' + cNow.realName + '下单了：' + dn + '|' + Number(od.paid != null ? od.paid : od.total).toFixed(2) + '|' + itemsStr + ']';
              var now = Date.now();
              var msg = { id: 'msg_' + now + '_fb' + Math.random().toString(36).slice(2, 5), role: 'user', content: content, parts: [{ type: 'text', text: content }], timestamp: now };
              cNow.history.push(msg);
              patched = '是(已补写)';
              if (currentChatId === cNow.id && currentChatType === 'private' && typeof addMessageBubble === 'function') { try { addMessageBubble(msg, cNow.id, 'private'); } catch (e) {} }
              try { await saveData(); } catch (e) { patched = '补写后保存失败:' + e.message; }
              try { if (typeof shopRefreshChatList === 'function') shopRefreshChatList(); } catch (e) {}
            } else { patched = '不需要(已有)'; }
          } else { patched = '找不到订单/角色'; }
        }
      } catch (e) { patched = '补写出错:' + e.message; }
      var arrSame = (arr0 === db.characters);
      var c1now = (db.characters || []).find(function (c) { return opts && c.id === opts.recipientId; });
      var objSame = (c0 === c1now);
      var sameIdCount = (db.characters || []).filter(function (c) { return opts && c.id === opts.recipientId; }).length;
      if (ok && opts && opts.recipientId && opts.recipientId !== 'self') {
        // 不阻塞下单流程：等页面跳回聊天、渲染完成后再弹诊断
        setTimeout(async function () {
          try {
            try { if (c0) { var keep = c0.history; Object.defineProperty(c0, 'history', { value: keep, writable: true, enumerable: true, configurable: true }); if (spyH) ['splice', 'shift', 'pop'].forEach(function (m) { try { delete spyH[m]; } catch (e) {} }); } } catch (e) {}
            var chat = (db.characters || []).find(function (c) { return c.id === opts.recipientId; });
            var h = chat && chat.history ? chat.history : [];
            var last = h.length ? String(h[h.length - 1].content || '').slice(0, 60) : '(无)';
            var area = document.getElementById('message-area');
            var dom = area ? area.querySelectorAll('.receipt-bubble, .wx-order-card, [data-order-card]').length : -1;
            var wrappers = area ? area.querySelectorAll('.message-wrapper').length : -1;
            var inDb = false;
            try { var saved = await dexieDB.characters.get(opts.recipientId); inDb = !!(saved && (saved.history || []).some(function (m) { return /下单了|代付请求/.test(String(m.content || '')); })); } catch (e) { inDb = 'err:' + e.message; }
            alert('【诊断3】\n下单前条数: ' + len0 + ' → 下单后(原对象): ' + lenAfter +
              '\n数组没被替换: ' + arrSame + ' / 角色对象没被替换: ' + objSame + ' / 同id个数: ' + sameIdCount +
              '\n聊天记录条数(现在): ' + h.length + '\n最后一条: ' + last +
              '\n页面卡片数: ' + dom + ' / 气泡数: ' + wrappers +
              '\n当前聊天id==收件人: ' + (currentChatId === opts.recipientId) +
              '\n数据库里有小票: ' + inDb + '\n兜底补写: ' + patched +
              '\n下单函数: ' + (typeof window.shopPushUserMsg === 'function' ? ('len' + String(window.shopPushUserMsg).length + (/history\.push/.test(String(window.shopPushUserMsg)) ? ' 含push' : ' 无push')) : '不存在') +
              '\n订单类型: ' + (opts && opts.deliveryType) + ' / 兜底前已有小票: ' + hadBefore + '\n最后3条: ' + h.slice(-3).map(function (m) { return (m.role || '?') + ':' + String(m.content || '').slice(0, 50); }).join(' | ') + '\n下单函数源码: ' + (typeof window.shopPushUserMsg === 'function' ? String(window.shopPushUserMsg).replace(/\s+/g, ' ').slice(0, 640) : '无') + '\n间谍记录: ' + (spyLog.length ? spyLog.join('\n').slice(0, 700) : '无') +
              '\n当前页面: ' + Array.prototype.map.call(document.querySelectorAll('.screen.active'), function (s) { return s.id; }).join(','));
          } catch (e) { alert('诊断出错: ' + e.message); }
        }, 2500);
      }
      return ok;
    };
    wrapped.__diag = true;
    window.shopCheckout = wrapped;
    return true;
  }
  var n = 0, t = setInterval(function () { if (hook() || ++n > 40) clearInterval(t); }, 500);
})();
