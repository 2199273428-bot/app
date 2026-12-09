              // ============================================================
              // 2. 样式修复（防卡片滑动白屏 / 禁聊天页左右滑 / 悬浮球轮播）+ 音乐封面精准同步
              // ============================================================
              function injectChatAndMusicFixStyles() {
                if (document.getElementById('ext-chat-music-fixes')) return;
                var st = document.createElement('style');
                st.id = 'ext-chat-music-fixes';
                st.textContent =
                  /* 问题2：修复外卖/下单等卡片在 iOS 上下滑动时 GPU 丢层变白 */
                  '#chat-room-screen [class*="card"], #chat-room-screen [class*="order"], #chat-room-screen [class*="delivery"], #chat-room-screen [class*="takeout"], #chat-room-screen [class*="waimai"], #chat-room-screen [class*="transfer"], #chat-room-screen [class*="music"], #chat-room-screen [class*="listen"] {' +
                    '-webkit-transform: translate3d(0, 0, 0); transform: translate3d(0, 0, 0);' +
                    '-webkit-backface-visibility: hidden; backface-visibility: hidden;' +
                    'contain: none !important; content-visibility: visible !important;' +
                  '}' +
                  /* 问题3：锁定聊天页横向溢出，禁止图片/表情包撑宽导致左右滑动 */
                  'html, body, #chat-room-screen {' +
                    'overflow-x: hidden !important; max-width: 100vw !important; overscroll-behavior-x: none !important;' +
                  '}' +
                  '#chat-room-screen .chat-messages, #chat-room-screen .messages-container, #chat-room-screen [class*="message-list"], #chat-room-screen [class*="chat-body"], #chat-room-screen [id*="chat-messages"] {' +
                    'overflow-x: hidden !important; max-width: 100% !important; touch-action: pan-y !important; overscroll-behavior-x: none !important;' +
                  '}' +
                  '#chat-room-screen .message-row, #chat-room-screen [class*="message-item"], #chat-room-screen [class*="msg-row"], #chat-room-screen [class*="message-wrapper"] {' +
                    'max-width: 100% !important; box-sizing: border-box !important; overflow-x: clip !important;' +
                  '}' +
                  '#chat-room-screen img[data-ext-photo="1"], #chat-room-screen [class*="sticker"] img, #chat-room-screen [class*="emoji"] img, #chat-room-screen [class*="message"] img:not(.avatar) {' +
                    'max-width: min(62vw, 220px) !important; height: auto !important; box-sizing: border-box !important;' +
                  '}' +
                  /* 问题5：悬浮音乐器歌名+歌手横向无缝轮播 */
                  '@keyframes ext-float-marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }' +
                  '.ext-float-marquee-wrap {' +
                    'overflow: hidden !important; white-space: nowrap !important; text-overflow: clip !important; display: block !important; max-width: 125px;' +
                    '-webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%);' +
                    'mask-image: linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%);' +
                  '}' +
                  '.ext-float-marquee-track {' +
                    'display: inline-block !important; white-space: nowrap !important; will-change: transform; animation: ext-float-marquee 11s linear infinite;' +
                  '}';
                document.head.appendChild(st);
              }
              injectChatAndMusicFixStyles();

              function cleanExactKey(str) {
                if (!str) return '';
                return String(str).replace(/\s+/g, '').trim().toLowerCase();
              }

              function normalizeSongKey(title) {
                if (!title) return '';
                return String(title)
                  .split('·')[0]
                  .replace(/\s+/g, '')
                  .trim()
                  .toLowerCase();
              }

              function buildSongCacheKey(title, artist) {
                var t = cleanExactKey(title);
                var a = cleanExactKey(artist ? String(artist).split('·')[0] : '');
                return a ? (t + '::' + a) : t;
              }

              function getPersistentCoverCache() {
                try {
                  return JSON.parse(localStorage.getItem('ext_song_cover_cache_v2') || '{}');
                } catch (e) { return {}; }
              }

              function savePersistentCover(title, artist, coverUrl) {
                if (!title || !coverUrl) return;
                var fullKey = buildSongCacheKey(title, artist);
                var exactTitle = cleanExactKey(title);
                try {
                  var cache = getPersistentCoverCache();
                  if (fullKey) cache[fullKey] = coverUrl;
                  if (exactTitle && !cache['title::' + exactTitle]) cache['title::' + exactTitle] = coverUrl;
                  localStorage.setItem('ext_song_cover_cache_v2', JSON.stringify(cache));
                } catch (e) {}
                injectCoverIntoMusicStorage(title, artist, coverUrl);
              }

              function lookupPersistentCover(title, artist) {
                if (!title) return '';
                var cache = getPersistentCoverCache();
                var fullKey = buildSongCacheKey(title, artist);
                if (fullKey && cache[fullKey]) return cache[fullKey];
                var exactTitle = cleanExactKey(title);
                // 若带歌手名，避免把翻唱/伴奏/不同歌手版本错配成同一张封面
                if (!artist && exactTitle && cache['title::' + exactTitle]) return cache['title::' + exactTitle];
                if (exactTitle && cache[exactTitle]) return cache[exactTitle];
                return '';
              }

              // 后台按需补抓缺失封面（带并发限制，防止队列 30 首歌同时请求）
              window.__extCoverFetching = window.__extCoverFetching || {};
              window.__extCoverFetchActive = window.__extCoverFetchActive || 0;
              function queueFetchMissingCover(title, artist) {
                if (!title || typeof fetchSongCoverAndLyrics !== 'function') return;
                var reqKey = buildSongCacheKey(title, artist);
                if (!reqKey || window.__extCoverFetching[reqKey]) return;
                if (window.__extCoverFetchActive >= 2) return;
                window.__extCoverFetching[reqKey] = 1;
                window.__extCoverFetchActive++;
                fetchSongCoverAndLyrics(title, artist || '').then(function(meta) {
                  if (meta && meta.cover) {
                    savePersistentCover(title, artist || '', meta.cover);
                    setTimeout(syncAllMusicCovers, 80);
                  }
                }).catch(function() {}).finally(function() {
                  window.__extCoverFetchActive = Math.max(0, window.__extCoverFetchActive - 1);
                });
              }

              function injectCoverIntoMusicStorage(title, artist, coverUrl) {
                if (!title || !coverUrl) return;
                var targetTitle = cleanExactKey(title);
                var targetArtist = cleanExactKey(artist ? String(artist).split('·')[0] : '');
                if (!targetTitle) return;
                try {
                  for (var i = 0; i < localStorage.length; i++) {
                    var k = localStorage.key(i);
                    if (!k || k.indexOf('ext_song_cover_cache') === 0) continue;
                    if (!/music|song|recent|play|queue|track|audio|listen/i.test(k)) continue;
                    var val = localStorage.getItem(k);
                    if (!val || (val[0] !== '[' && val[0] !== '{')) continue;
                    var parsed = JSON.parse(val);
                    var changed = false;

                    var patchItem = function(item) {
                      if (!item || typeof item !== 'object') return;
                      var itemName = item.name || item.title || item.songName || item.musicName || '';
                      var itemArtist = item.artist || item.singer || item.author || '';
                      if (itemName && cleanExactKey(itemName) === targetTitle) {
                        if (targetArtist && itemArtist && cleanExactKey(itemArtist).indexOf(targetArtist) < 0 && targetArtist.indexOf(cleanExactKey(itemArtist)) < 0) {
                          return;
                        }
                        if (item.cover !== coverUrl || item.pic !== coverUrl) {
                          item.cover = coverUrl;
                          item.pic = coverUrl;
                          item.img = coverUrl;
                          item.albumPic = coverUrl;
                          changed = true;
                        }
                      }
                    };

                    if (Array.isArray(parsed)) {
                      parsed.forEach(patchItem);
                    } else if (parsed && typeof parsed === 'object') {
                      patchItem(parsed);
                      ['recent', 'recentList', 'recentSongs', 'queue', 'playlist', 'playList', 'history', 'list', 'songs'].forEach(function(prop) {
                        if (Array.isArray(parsed[prop])) parsed[prop].forEach(patchItem);
                      });
                    }
                    if (changed) localStorage.setItem(k, JSON.stringify(parsed));
                  }
                } catch (e) {}
              }

              // 精准识别当前播放的歌名与歌手（支持全屏黑胶页、迷你条、window.currentSong）
              function detectCurrentPlayingMeta() {
                var title = '';
                var artist = '';
                var cover = '';

                if (window.currentSong && typeof window.currentSong === 'object') {
                  title = String(window.currentSong.name || window.currentSong.title || window.currentSong.songName || '').trim();
                  artist = String(window.currentSong.artist || window.currentSong.singer || '').trim();
                  cover = String(window.currentSong.cover || window.currentSong.pic || '').trim();
                }

                var musicScreen = document.getElementById('music-standalone-screen');
                if (musicScreen && musicScreen.offsetParent !== null) {
                  // 扫描全屏播放页左下角歌曲标题（字号 >= 18px）和紧跟其下的歌手名
                  var candidates = Array.from(musicScreen.querySelectorAll('h1, h2, h3, div, span, p')).filter(function(el) {
                    if (el.offsetParent === null || el.children.length > 0) return false;
                    if (el.closest('li, [class*="queue"], [class*="recent"], [class*="rank"], [class*="playlist"], [class*="modal"], [class*="sheet"], button')) return false;
                    var r = el.getBoundingClientRect();
                    return r.top > window.innerHeight * 0.58 && r.top < window.innerHeight * 0.85 && r.left < window.innerWidth * 0.65 && r.height > 10;
                  });
                  var titleEl = candidates.find(function(el) {
                    var fs = parseFloat(window.getComputedStyle(el).fontSize || '0');
                    var t = (el.textContent || '').trim();
                    return fs >= 18 && t && t.length <= 45 && !/^\d{2}:\d{2}$/.test(t) && !/^(推荐|我的|排行榜|最近收听|播放队列)$/.test(t);
                  });
                  if (titleEl) {
                    title = (titleEl.textContent || '').trim();
                    var tr = titleEl.getBoundingClientRect();
                    var artistEl = candidates.find(function(el) {
                      if (el === titleEl) return false;
                      var er = el.getBoundingClientRect();
                      var t = (el.textContent || '').trim();
                      return er.top >= tr.bottom - 4 && er.top <= tr.bottom + 36 && Math.abs(er.left - tr.left) < 24 && t && !/^\d{2}:\d{2}$/.test(t);
                    });
                    if (artistEl) artist = (artistEl.textContent || '').trim();
                  }
                }

                if (!title) {
                  var floatBall = document.querySelector('#music-floating-ball, .music-float, #floating-music-ball, [id*="music-float"], [class*="music-float"]');
                  if (floatBall) {
                    var rawFt = (floatBall.dataset.extOrigText || floatBall.textContent || '').replace(/[×✕xX]/g, '').trim();
                    if (rawFt) {
                      var seg = rawFt.split(' - ');
                      title = seg[0].trim();
                      if (seg[1]) artist = seg[1].trim();
                    }
                  }
                }

                if (title) {
                  window.__extLastPlayingMeta = { title: title, artist: artist };
                } else if (window.__extLastPlayingMeta) {
                  title = window.__extLastPlayingMeta.title;
                  artist = window.__extLastPlayingMeta.artist;
                }
                return { title: title, artist: artist, cover: cover };
              }

              function applyCoverToThumbBox(box, coverUrl, isRound) {
                if (!box) return;
                var overlay = box.querySelector('.ext-thumb-cover-img');
                var innerSvg = box.querySelector('svg');
                if (coverUrl) {
                  if (window.getComputedStyle(box).position === 'static') box.style.position = 'relative';
                  box.style.overflow = 'hidden';
                  if (isRound) box.style.borderRadius = '50%';
                  if (innerSvg) innerSvg.style.opacity = '0';
                  if (!overlay) {
                    overlay = document.createElement('img');
                    overlay.className = 'ext-thumb-cover-img';
                    overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none;z-index:5;display:block;';
                    box.appendChild(overlay);
                  }
                  if (overlay.src !== coverUrl) overlay.src = coverUrl;
                } else {
                  if (innerSvg) innerSvg.style.opacity = '';
                  if (overlay) overlay.remove();
                }
              }

              // 从队列/最近收听单行中提取「歌名」和「歌手」
              function extractRowTitleAndArtist(row) {
                var leaves = Array.from(row.querySelectorAll('div, span, p, h4, h5')).filter(function(el) {
                  if (el.offsetParent === null || el.children.length > 0) return false;
                  if (el.closest('button')) return false;
                  var t = (el.textContent || '').trim();
                  return t && t.length <= 60 && !/^(\.\.\.|…|×|✕|\d+)$/.test(t);
                });
                leaves.sort(function(a, b) {
                  return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
                });
                var title = leaves[0] ? (leaves[0].textContent || '').trim() : '';
                var artist = leaves[1] ? (leaves[1].textContent || '').trim().split('·')[0].trim() : '';
                return { title: title, artist: artist };
              }

              function syncAllMusicCovers() {
                var meta = detectCurrentPlayingMeta();
                var curTitle = meta.title;
                var curArtist = meta.artist;
                var activeCover = lookupPersistentCover(curTitle, curArtist) || (meta.cover && meta.cover.indexOf('http') === 0 ? meta.cover : '');
                if (curTitle && !activeCover) {
                  queueFetchMissingCover(curTitle, curArtist);
                }

                var musicScreen = document.getElementById('music-standalone-screen');
                if (musicScreen && musicScreen.offsetParent !== null) {
                  // 1) 全屏黑胶盘心封面（兼容 div / svg / img 任意容器，按屏幕居中圆形精准锁定）
                  var discCandidates = Array.from(musicScreen.querySelectorAll('div, svg, img')).filter(function(el) {
                    if (el.id === 'ext-vinyl-center-cover' || el.offsetParent === null) return false;
                    if (el.closest('li, [class*="queue"], [class*="recent"], [class*="rank"], [class*="modal"], [class*="sheet"], [class*="profile"], [class*="mine"]')) return false;
                    var r = el.getBoundingClientRect();
                    if (r.width < 150 || r.width > 370 || Math.abs(r.width - r.height) > 24) return false;
                    var centerX = r.left + r.width / 2;
                    return Math.abs(centerX - window.innerWidth / 2) <= 55 && r.top >= 50 && r.bottom <= window.innerHeight * 0.74;
                  });
                  discCandidates.sort(function(a, b) {
                    return b.getBoundingClientRect().width - a.getBoundingClientRect().width;
                  });

                  var mainDisc = discCandidates[0] || null;
                  if (mainDisc && (mainDisc.tagName === 'SVG' || mainDisc.tagName === 'IMG')) {
                    if (mainDisc.parentElement) mainDisc = mainDisc.parentElement;
                  }

                  if (mainDisc) {
                    var centerImg = mainDisc.querySelector('#ext-vinyl-center-cover');
                    if (activeCover) {
                      if (window.getComputedStyle(mainDisc).position === 'static') mainDisc.style.position = 'relative';
                      if (!centerImg) {
                        centerImg = document.createElement('img');
                        centerImg.id = 'ext-vinyl-center-cover';
                        centerImg.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:48%;height:48%;border-radius:50%;object-fit:cover;pointer-events:none;z-index:20;box-shadow:0 0 0 2px rgba(0,0,0,0.45);display:block;';
                        mainDisc.appendChild(centerImg);
                      }
                      if (centerImg.src !== activeCover) centerImg.src = activeCover;
                    } else if (centerImg) {
                      centerImg.remove();
                    }
                  }

                  // 2) 底部迷你播放条左侧小圆盘
                  var allDivs = Array.from(musicScreen.querySelectorAll('div'));
                  var miniDisc = allDivs.find(function(el) {
                    if (el.offsetParent === null) return false;
                    var r = el.getBoundingClientRect();
                    return r.top > window.innerHeight * 0.76 && r.left < 90 && r.width >= 32 && r.width <= 54 && Math.abs(r.width - r.height) <= 5;
                  });
                  if (miniDisc) applyCoverToThumbBox(miniDisc, activeCover, true);

                  // 3) 「播放队列」与「最近收听」逐行按（歌名+歌手）精准匹配封面，缺封面的自动后台补抓
                  var rows = allDivs.concat(Array.from(musicScreen.querySelectorAll('li'))).filter(function(row) {
                    if (row.offsetParent === null) return false;
                    if (row.closest('[class*="rank"], [class*="profile"], [class*="mine"]')) return false;
                    var r = row.getBoundingClientRect();
                    return r.height >= 48 && r.height <= 90 && r.width >= 220;
                  });
                  rows.forEach(function(row) {
                    var r = row.getBoundingClientRect();
                    var thumb = Array.from(row.querySelectorAll('div, img')).find(function(el) {
                      if (el === row || el.classList.contains('ext-thumb-cover-img')) return false;
                      var tr = el.getBoundingClientRect();
                      return tr.width >= 36 && tr.width <= 58 && Math.abs(tr.width - tr.height) <= 6 && (tr.left - r.left) >= 0 && (tr.left - r.left) <= 36;
                    });
                    if (!thumb) return;

                    var info = extractRowTitleAndArtist(row);
                    if (!info.title) return;

                    var rowCover = lookupPersistentCover(info.title, info.artist);
                    if (rowCover) {
                      if (thumb.tagName === 'IMG') {
                        if (thumb.src !== rowCover) thumb.src = rowCover;
                        thumb.style.objectFit = 'cover';
                      } else {
                        applyCoverToThumbBox(thumb, rowCover, false);
                      }
                    } else {
                      // 清除可能残留的错误覆盖图，并触发后台抓取该歌真实封面
                      if (thumb.tagName !== 'IMG') applyCoverToThumbBox(thumb, '', false);
                      queueFetchMissingCover(info.title, info.artist);
                    }
                  });
                }

                // 4) 桌面悬浮音乐器：同步左侧黑胶封面 + 歌名歌手横向轮播（保持原样式与右侧叉号）
                var floatSelectors = [
                  '#music-floating-ball', '.music-float', '#floating-music-ball', '#music-mini-ball',
                  '[id*="music-float"]', '[class*="music-float"]'
                ];
                document.querySelectorAll(floatSelectors.join(',')).forEach(function(box) {
                  if (box.offsetParent === null) return;
                  var br = box.getBoundingClientRect();
                  var boxCover = activeCover || lookupPersistentCover(curTitle, curArtist);

                  // 4a. 左侧黑胶小圆盘
                  var leftDisc = Array.from(box.querySelectorAll('div, img')).find(function(el) {
                    if (el === box || el.classList.contains('ext-thumb-cover-img') || el.closest('button, [class*="close"], [class*="del"]')) return false;
                    var er = el.getBoundingClientRect();
                    return er.width >= 26 && er.width <= 48 && Math.abs(er.width - er.height) <= 5 && (er.left - br.left) <= 18;
                  });
                  if (leftDisc) {
                    if (leftDisc.tagName === 'IMG') {
                      if (boxCover) {
                        if (!leftDisc.dataset.extOrig) leftDisc.dataset.extOrig = leftDisc.src;
                        if (leftDisc.src !== boxCover) leftDisc.src = boxCover;
                        leftDisc.style.objectFit = 'cover';
                        leftDisc.style.borderRadius = '50%';
                      } else if (leftDisc.dataset.extOrig) {
                        leftDisc.src = leftDisc.dataset.extOrig;
                      }
                    } else {
                      applyCoverToThumbBox(leftDisc, boxCover, true);
                    }
                  }

                  // 4b. 中间歌名 + 歌手滑动轮播（仅在展开胶囊状态 width > 90 时生效）
                  if (br.width > 90 && curTitle) {
                    var labelEl = Array.from(box.querySelectorAll('span, div, p')).find(function(el) {
                      if (el === box || el === leftDisc || el.classList.contains('ext-float-marquee-track')) return false;
                      if (el.closest('button, [class*="close"], [class*="del"]')) return false;
                      if (el.querySelector('img, svg, button')) return false;
                      var t = (el.textContent || '').trim();
                      return t && t !== '×' && t !== '✕' && t !== 'x' && t !== 'X';
                    });
                    if (labelEl) {
                      var displayStr = curArtist ? (curTitle + ' - ' + curArtist) : curTitle;
                      if (labelEl.dataset.extMarqueeStr !== displayStr) {
                        labelEl.dataset.extMarqueeStr = displayStr;
                        box.dataset.extOrigText = displayStr;
                        labelEl.classList.add('ext-float-marquee-wrap');
                        labelEl.innerHTML =
                          '<span class="ext-float-marquee-track">' +
                            displayStr.replace(/</g, '&lt;') + '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;' +
                            displayStr.replace(/</g, '&lt;') + '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;' +
                          '</span>';
                      }
                    }
                  }
                });
              }

              function tagGenuineChatPhotos() {
                var chatEl = document.getElementById('chat-room-screen');
                if (!chatEl) return;
                chatEl.querySelectorAll('img').forEach(function(img) {
                  if (img.dataset.extPhoto === '1') return;
                  if (
                    img.classList.contains('avatar') ||
                    img.closest('[class*="avatar"], [class*="sticker"], [class*="emoji"], [class*="card"], [class*="listen"], [class*="music"], [class*="song"], [class*="file"], [class*="location"], [class*="voice"], [class*="redpacket"], [class*="transfer"], [class*="input"], [class*="footer"], [class*="header"], [class*="toolbar"], [class*="share"], [class*="together"], button')
                  ) return;

                  img.dataset.extPhoto = '1';
                });
              }

              function showOpenMusicConfirmModal(onConfirm) {
                var old = document.getElementById('ext-open-music-confirm');
                if (old) old.remove();

                var ov = document.createElement('div');
                ov.id = 'ext-open-music-confirm';
                ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;padding:24px;';
                ov.innerHTML =
                  '<div style="width:100%;max-width:300px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 8px 28px rgba(0,0,0,0.18);">' +
                    '<div style="padding:32px 20px;text-align:center;font-size:17px;font-weight:500;color:#111111;line-height:1.45;">' +
                      '将离开聊天页面并打开音乐' +
                    '</div>' +
                    '<div style="display:flex;border-top:1px solid rgba(0,0,0,0.08);height:50px;">' +
                      '<button id="ext-om-cancel" type="button" style="flex:1;background:transparent;border:none;border-right:1px solid rgba(0,0,0,0.08);font-size:17px;font-weight:500;color:#111111;cursor:pointer;">取消</button>' +
                      '<button id="ext-om-continue" type="button" style="flex:1;background:transparent;border:none;font-size:17px;font-weight:600;color:#576b95;cursor:pointer;">继续</button>' +
                    '</div>' +
                  '</div>';

                document.body.appendChild(ov);
                ov.querySelector('#ext-om-cancel').onclick = function() { ov.remove(); };
                ov.querySelector('#ext-om-continue').onclick = function() {
                  ov.remove();
                  if (typeof onConfirm === 'function') onConfirm();
                };
              }

              function enrichSharedMusicCards() {
                var cards = document.querySelectorAll('[class*="music-card"], [class*="song-card"], [class*="share-music"]');
                cards.forEach(async function(card) {
                  if (!card.dataset.extConfirmHooked) {
                    card.dataset.extConfirmHooked = '1';
                    card.addEventListener('click', function(e) {
                      if (card.dataset.extBypassConfirm === '1') {
                        card.dataset.extBypassConfirm = '';
                        return;
                      }
                      e.preventDefault();
                      e.stopPropagation();
                      e.stopImmediatePropagation();
                      showOpenMusicConfirmModal(function() {
                        var titleEl = card.querySelector('.song-title, .music-title, [class*="title"]');
                        var artistEl = card.querySelector('.song-artist, .music-artist, [class*="artist"], [class*="singer"]');
                        var sharedTitle = titleEl ? (titleEl.textContent || '').trim() : '';
                        var sharedArtist = artistEl ? (artistEl.textContent || '').trim() : '';
                        var coverEl = card.querySelector('img.music-cover, img.song-cover, [class*="cover"] img, img');
                        var cov = card.dataset.extCover || (coverEl && coverEl.src && coverEl.src.indexOf('http') === 0 ? coverEl.src : '');
                        var lrc = card.dataset.lyrics || '';
                        if (sharedTitle && cov) savePersistentCover(sharedTitle, sharedArtist, cov);

                        card.dataset.extBypassConfirm = '1';
                        card.click();

                        var guardCount = 0;
                        var guardTimer = setInterval(function() {
                          guardCount++;
                          if (sharedTitle && cov) injectCoverIntoMusicStorage(sharedTitle, sharedArtist, cov);
                          if (window.currentSong && lrc && !window.currentSong.lyrics) {
                            window.currentSong.lyrics = lrc;
                            if (typeof window.renderLyrics === 'function') window.renderLyrics(lrc);
                          }
                          syncAllMusicCovers();
                          if (guardCount >= 12) clearInterval(guardTimer);
                        }, 250);
                      });
                    }, true);
                  }

                  if (card.dataset.extMusicEnriched === '1') return;
                  var titleEl = card.querySelector('.song-title, .music-title, [class*="title"]');
                  var artistEl = card.querySelector('.song-artist, .music-artist, [class*="artist"], [class*="singer"]');
                  var coverEl = card.querySelector('img.music-cover, img.song-cover, [class*="cover"] img, img');
                  var title = titleEl ? (titleEl.textContent || '').trim() : '';
                  var artist = artistEl ? (artistEl.textContent || '').trim() : '';
                  if (!title) return;

                  card.dataset.extMusicEnriched = '1';
                  var meta = await fetchSongCoverAndLyrics(title, artist);
                  if (meta.cover) {
                    card.dataset.extCover = meta.cover;
                    savePersistentCover(title, artist, meta.cover);
                    if (coverEl) {
                      coverEl.src = meta.cover;
                      coverEl.style.objectFit = 'cover';
                    }
                  }
                  if (meta.lyrics) {
                    card.dataset.lyrics = meta.lyrics;
                  }
                });
              }

              function initCharNetAvatarAndMusicEnrich() {
                if (window.__extCharNetAvatarInited) return;
                window.__extCharNetAvatarInited = true;
                var timer = null;
                function runTasks() {
                  timer = null;
                  if (typeof injectTutorialBannerSettings === 'function') {
                    injectTutorialBannerSettings();
                  }
                  var active = document.activeElement;
                  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
                  if (document.getElementById('ext-wc-img-viewer')) return;

                  var settingsEl = document.getElementById('chat-settings-screen');
                  if (settingsEl && settingsEl.offsetParent !== null) {
                    injectNetAvatarSettingRow();
                  }
                  var chatEl = document.getElementById('chat-room-screen');
                  if (chatEl && chatEl.offsetParent !== null) {
                    tagGenuineChatPhotos();
                    syncCharNetAvatarToMusicUI();
                    enrichSharedMusicCards();
                  }
                  var musicEl = document.getElementById('music-standalone-screen');
                  if (musicEl && musicEl.offsetParent !== null) {
                    syncCharNetAvatarToMusicUI();
                  }
                  syncAllMusicCovers();
                }
                new MutationObserver(function() {
                  if (!document.getElementById('ext-tutorial-banner-card') && typeof injectTutorialBannerSettings === 'function') {
                    injectTutorialBannerSettings();
                  }
                  if (!timer) {
                    timer = setTimeout(runTasks, 250);
                  }
                }).observe(document.body, { childList: true, subtree: true });
                setInterval(syncAllMusicCovers, 900);
              }
              initCharNetAvatarAndMusicEnrich();
