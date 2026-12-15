// ============================================================
// MiniPhone 完整整合扩展补丁 (ext_music_patch.js - v21 修复版)
// ============================================================
(function () {
  if (window.__extMusicPatchV21Loaded) return;
  window.__extMusicPatchV21Loaded = true;

  var DEFAULT_AVATAR = 'https://i.postimg.cc/Y96LPskq/o-o-2.jpg';
  var DEFAULT_SVG_PREFIX = 'data:image/svg+xml';
  var DEFAULT_LOCKSCREEN_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAAOMklEQVR42u3cfXAU533A8X322b3dO91Kx1tAQxjP+J/0H9zUBpsIvWEst4babpK2EGzALwHzauykk7Sd6TTpX03HTcbGCBtsIGAEGAiedpzEccKLQCY4g2M68d9uANtgIulO97p3u8/TP9ZlFAkaISR6yn0///lF9t3xfHd/z+6eRDabN4BaZfIRgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAYDCLj+BGaa2r+eUJIfgzIoCxX/Ra6zAMbdu2bbuaG/B93zAMKSUlEMDYLH2llG3bruuaplEs+n19fVLK6nyppml+7nNTDcMolcqVSkUpVZ0vlQAmxtIPw9B1XdeNpdOZEye63z937oMPPjj9yzPxeFwpVW2Tj1LKcZyvfuXLnud9+a8enjFjhuPYAwM5rQ0p2exd53PLZvN8CsNFR/143Pnkk8s/3L1n/4EDV678Lp1OJxIJ13WV1qJao81ms1LKyZMnf/GLf7rmqdUL2tqkJbPZvBBsDwhgxAd+z/OuXLnyw9179ry298KFC8lk0rZty7LCMKzyTbCUUmsdBEGhUBDCbG9rWb16VVtrS7lcCcLQYiIigD94hcfz6n78k7eeefYbn376u7pknes41b/ur1dCNpvVWi9etGjby52O42QyA5bF3EsA1x97giDo3Lr1pZe3F4vFZDIZBMGEW/pDMjAMo6+vr62t9ZvPPtPa2pxO0wABXOvYL4QwTXPVU2sOHTrc2NgYbSsn1rX267VqWVYmk5GWtXvXjj/vuC+dyVoWsxABDBKGKplMPPHk6h8dOdLY2Fgul4cvJtM0pZSVSiUMw+p8F47jGIZxzYHNsqxyuVwulw8fPDBv3j25XJ7zAAFcXf1hQ4P35ps/XfHY4w0NDcPXdzRP53K5fL4wefKkhoYGQ2ujys4DWqmLH32staqvr3ddd3gG0XlgflPTgX2vBaGKTnoEkGf1JxLx0788s2TpslgsJoS45roxDGPx4gf+5Atf+NK8e+bMuUspZZrVcnFdG4YwjHK5vG//67lcrmvfgQ8//DCVSkkph0xxlmX19vY+/PBDr2x7qVj0TZMAaj4ApVQ87n5t2fKjx45NmjQpCIIh435/Ot2x8N7169cuaG+bEO8onU7v3LX7hc1bisWi67pDepZSptPpQwcPtLY05/OFGr9VXOsBhGFYV5foPnlqydJlnucNGX6klL7vd9y3cOeObUKY0S0C0zSrdnKIXn803B89dnztuo3RZmZwA1LKgYGBBe3tXXt3F4ul6jmPGTwO/f/xBIEphNG59eXhu0bbti9e/OiZTRt37XwlDFUYhkIIy7KiAKqTZVmWZWmtK0Fw74L2npPHY7FYqfR7qzy6zXf8xIlTp95JJuuqdkNPALdm+nff/vmx7u7uIYd/0zQzmcyyZUs3rF8bPVI2gUYFIYRtWUEQTJ06pXPLC/G4G9U7+F/QWm/e0un7nAGMmr72L6V5qqdnyDFSCFEul6dPn/5S5+Z4PD5BH7K3LCsIgoX3Lnhm09P9/f2DA1ZKJRKJc+fOfXqlt8qf7iaAcVz9juP09va9+eaP6+vrhxz+8/n815983HGcIAhGfYzUY8S4idvASqmVKx69/fbbfd+/mrHW2rKsvr6+I0fecN1YLU9BZm1vAIxSyS8UCkPGg0qlMmPGjMdWLhdCjHryUUqN1WQ/6q+hRTezU6nUsq8tyWQyg9+LECIMw4FstpYP/zX9fYAwDJPJutcPHrp8+fKUKVMGX/1USsXj8VgsZtzEpVXTNIvFYhCENzU9CaHCsL6+PpraRz2JeZ435GejrfDhwz9as3qV53lBENTmTTGrxs8A5XJ5yK0iKWVfX9+mpzfE4/EgCEbxvEC0+o8dP7F23QbLsgxtjPoYGw1jra3Nr25/ObobfaPLNDrqL13yN5tf7Mxms9E1osFbHc4ARm03IK6zPYiN7ogYTT6/+MXR5SufiEbtm1lhWhuWJQ8fPmJoY8uLz496R+66zjV3MjwKweNQ11vHetSPlBYKhY2bvqG1HqtvTjbOmNG1b//cuXPWr1sz2pOS5s+UAG7dd3NLpZLjOGN1dUUbhuM46XSGj5cAJsDqdxynva314KHDjY2NN9+AaZqlUimZTLa2zI/+ks+ZAKr7Lqxtb9+2NQzDrn0H4om4vokpKLpY6Xnevq49LS3NVfUIKgHg2ktWay2l3Pnqtjlz7oouL456H2yaZqFQaGlpbp7fFIYhv+SHACZMA6aUGzesG8Nntln9BDDBGhirTbBpmkw+BDDxGuBLtwbPAgEEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAQAEABAAQAAAAYAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAgAIAAAAIACAAEwEcAAgAIACAAgAAAAgAIACAAgAAAAgAIACAAgAAAAgAIAJiYLD6CsaW1Hu//hRCCz5kAqnHpCyFuwepUSpkmp24CqL7VbxjGwMCAKaUxPucBrQ3LkvF4nAYIoOrGnjAMn1y1prv7ZF1dnVJq7CcfwzCEEQTB1s4XF7S30QABVFEAQRCsWbvh0KHDU6ZM6evrH6c5SAgRBMGyR1a8vn9vS0szDRDAOM7ZI1/9pmn6vn/8RPfUqVMNw7DtcfxUXde9dOlS98meGwpAKXULducEMPGYpjl826q1TiQSN3QGME3Tdd3+/n7PS4ahGtcX7Pt+KtVwQz+VSCSklMMb4ARS6wEUCoUwDAc3oJSKx+M975x+/LEVsVjs6u72/xhLlFKJRGLz899/dMXjH3308TWX2tiMQKZZLBQfWbb0sZXLlVJSyhHuzk+d6unv77csa/ALE0IUCgWlVC1fV7Vq+dhfqQTz5t0zefLkSqUihIgWh9badd133/2VEMI0zZEsZdM0lVILF9578PV9J0+eSiQS47IJFkJrbVnWurVPRY2NZOFGeb/36/d7e3tnzpxZqVSu/td8329tbfG8ZBAEBFBzhBBBEN49d67jOKVSafDR1DTNYrH4/rn/unvunBEeaKMGmuc3Nc9vupVXXUc44/3mNx/U1dWFYXj170sp8/n8HbNnJ5N1/f0Z27Z5FKLmhGFoWfKuO+8slUpXp2GttZQyl8t9/wfPXz0tjHCpKaWC8Tfy1R+GoZTyzLu/euM//tPzvMHnpSAIUqnUHbNnVyrBSAongD/KM0DgecnWluZSqTR4SYVhmEqljh07fvTYccuyro4NI2nAGn8jXP1KqSjI7/3bc9L8vVvUQohKpTJt2rT585sqlaCW9wA1fQaQUhaL/oMP/uVtt902pIFoJ7DskRVnz75n2/bIGzCq5jKuEMK27dVr1h89eqy+vmHI/JPL5ZYu+du6uni0/yGAGj0J+L4/a9bM5Y8+ksvlBk8C0XZTKfUP//hPp3resW07OqBW+dV0rbXWulKpRPPYc//+g7fe+tmkSZMGb3P/913PWrliebkc1PiVUJHN5o3avolrWVZ/f//9f7Eok8kMvoIZ/aNcLmdZ1q4d2++/v2PwAF2l1zSsz65qZDKZTc/+XVfX/s9/fubgY79hGLZt9/b2/v23v/Xtb30znR64+iMEUKOCIEil6v/1e8/983e+O2vWrMHTTtRAEASlUqmtrWXj+nV33DE7lUpV7XvJ5/O+7+/es/fVHbsuXbrc0FA/ZHiLLnB5ntd9/GgqlQqCoMYfriaAzy4pBkGw4elNb7/98yGXC6OZQQiRyWSSyaRt201fmnfnnX828ksxt0ylUunad6BUKn1y6VKyri4Wiw25HRG9YCHEls0vdHQsLBZL3AkmgM+2jK7r5nK5u+c1FQoF13WHNBBtHMMwVEoViyXfL1Xnnqbe84QQjhMLw2tsV2Kx2Pnz5//lu99h+CEAY/glc9d1jh49/sSq1cIwrtlAdPg0hRDVeuCMXvPwpR/d1b5y5cpDDz24ZfML0d0xvllGAENXT0OD95Of/uzpTc8ODAx4nhfddZro7yvaxuTz+UUPPPDS1i3RvMfq5zKoMXzIyWSyHfctPN1zsqPjvgsXLoRhOPIbT9X5jqSU/f3pcrm8a8crO3dsV0rV+IV/zgB/+DwQj8d939/SuXVv177z588nk0nXdaObANV/QogWt5RSKZXNZk3TbGlp3rhhXXtb68BAjsmHAEb6rfNkMvHxJ5f37Hnttb1d//3b37qO47quaZq2bVVxBdr3y1ob2eyA67qtrS1Prf76gvZ20zSz2VwtP/NDADd8bTTaFruuc/Hix0feeKOn5/TZ9876frm3t09Kszpfsyll4/TpiURi8eJF85uaOjoWRkuf774QwOgzcBwnHnfy+WKxWDj73q/PnHk3+r0M1Tb5KKUcx/nrr37Fdd1p06ZobWSzea11deZKABMsA8uypJSO41T5kbRUKmutfd8XQjDzEMDYP2pWbcd+Y9iVH357nME3wsZpzIjuKPFRGNwHAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAgAIACAAAACAAEABAAQAEAAAAEABAAQAEAAwB+l/wHt6z1F19/C3wAAAABJRU5ErkJggg==';
  var LOCKSCREEN_ICON_KEY = 'uwu_lockscreen_icon';
  function getIdleLockscreenIcon() {
    try { return localStorage.getItem(LOCKSCREEN_ICON_KEY) || DEFAULT_LOCKSCREEN_ICON; } catch (e) { return DEFAULT_LOCKSCREEN_ICON; }
  }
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
  // 锁屏/控制中心「运行中」头像：可自选图片（保存在本机），不选就用小手机图标
  function setupLockscreenIconPicker() {
    var statusEl = document.getElementById('keep-alive-status');
    if (!statusEl || document.getElementById('lockscreen-icon-row')) return;
    var host = statusEl.parentElement;
    if (!host) return;
    var row = document.createElement('div');
    row.id = 'lockscreen-icon-row';
    row.className = 'kkt-item-subtitle';
    row.style.cssText = 'display:flex;align-items:center;gap:10px;margin-top:8px;';
    var img = document.createElement('img');
    img.style.cssText = 'width:34px;height:34px;border-radius:8px;object-fit:cover;border:1px solid rgba(0,0,0,.08);';
    var pick = document.createElement('button');
    pick.type = 'button'; pick.textContent = '更换锁屏头像';
    pick.style.cssText = 'border:0;background:#f0f0f2;border-radius:14px;padding:5px 12px;font-size:12px;color:#333;';
    var reset = document.createElement('button');
    reset.type = 'button'; reset.textContent = '恢复默认';
    reset.style.cssText = 'border:0;background:transparent;font-size:12px;color:#999;padding:5px 4px;';
    var file = document.createElement('input');
    file.type = 'file'; file.accept = 'image/*'; file.style.display = 'none';
    function refresh() {
      img.src = getIdleLockscreenIcon();
      var custom = false;
      try { custom = !!localStorage.getItem(LOCKSCREEN_ICON_KEY); } catch (e) {}
      reset.style.display = custom ? '' : 'none';
    }
    function applyNow() {
      try { if (navigator.mediaSession) navigator.mediaSession.metadata = null; } catch (e) {}
      try { syncLockscreenMediaSession(); } catch (e) {}
    }
    pick.addEventListener('click', function (e) { e.stopPropagation(); file.click(); });
    reset.addEventListener('click', function (e) {
      e.stopPropagation();
      try { localStorage.removeItem(LOCKSCREEN_ICON_KEY); } catch (err) {}
      refresh(); applyNow();
      if (typeof showToast === 'function') showToast('已恢复默认锁屏头像');
    });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          try {
            var size = 256, c = document.createElement('canvas');
            c.width = size; c.height = size;
            var ctx = c.getContext('2d');
            var side = Math.min(im.width, im.height);
            ctx.drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, size, size);
            localStorage.setItem(LOCKSCREEN_ICON_KEY, c.toDataURL('image/png'));
            refresh(); applyNow();
            if (typeof showToast === 'function') showToast('锁屏头像已更换');
          } catch (err) {
            if (typeof showToast === 'function') showToast('图片处理失败，换一张试试');
          }
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(f);
    });
    row.appendChild(img); row.appendChild(pick); row.appendChild(reset); row.appendChild(file);
    host.appendChild(row);
    refresh();
  }
  setInterval(function () { try { setupLockscreenIconPicker(); } catch (e) {} }, 2000);

  function syncLockscreenMediaSession() {
    if (!navigator.mediaSession || typeof MediaMetadata === 'undefined') return;
    var cur = (window.MusicPlayer && typeof window.MusicPlayer.current === 'function') ? window.MusicPlayer.current() : null;
    var status = (window.MusicPlayer && window.MusicPlayer.state && window.MusicPlayer.state.status) || 'idle';
    try {
      if (cur && (status === 'playing' || status === 'paused' || status === 'buffering')) {
        var cov = isDirectImageUrl(cur.cover) ? cur.cover : getCoverCache(cur.name, cur.artist);
        var artUrl = isDirectImageUrl(cov) ? cov : getIdleLockscreenIcon();
        var md = navigator.mediaSession.metadata;
        if (!md || md.title !== cur.name || md.artist !== cur.artist || (!md.artwork || !md.artwork[0] || md.artwork[0].src !== artUrl)) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: cur.name, artist: cur.artist || 'Morri：', album: cur.album || 'Music',
            artwork: [{ src: artUrl, sizes: '512x512', type: (String(artUrl).indexOf('data:image/png') === 0 ? 'image/png' : 'image/jpeg') }]
          });
        }
        navigator.mediaSession.playbackState = (status === 'paused') ? 'paused' : 'playing';
      } else {
        var curMd = navigator.mediaSession.metadata;
        if (!curMd || /UwU/i.test(String(curMd.title || '')) || (curMd.title === 'Morri：' && (!curMd.artwork || !curMd.artwork[0] || curMd.artwork[0].src !== getIdleLockscreenIcon()))) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: 'Morri：', artist: '运行中', album: '',
            artwork: [{ src: getIdleLockscreenIcon(), sizes: '512x512', type: 'image/png' }]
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
              var __sj = -1;
              for (var __q = 0; __q < cleanedMsgs.length; __q++) { if (cleanedMsgs[__q] && cleanedMsgs[__q].role === 'system') { __sj = __q; break; } }
              cleanedMsgs.splice(__sj + 1, 0, { role: 'system', content: extraRules });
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
  var ORDER_TAG_GLOBAL_RE = /(?:[\[［]\s*[^\[\]］]+?(?:为[^\[\]］]+?下单了|向[^\[\]］]+?发起了代付请求)\s*[:：]\s*[^\[\]］]+?[\]］]|【\s*[^【】]+?(?:为[^【】]+?下单了|向[^【】]+?发起了代付请求)\s*[:：]\s*[^【】]+?】)/g;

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
          var m = inner.match(/(?:[\[［]\s*[^\[\]］]+?(?:为[^\[\]］]+?下单了|向[^\[\]］]+?发起了代付请求)\s*[:：]\s*[^\[\]］]+?[\]］]|【\s*[^【】]+?(?:为[^【】]+?下单了|向[^【】]+?发起了代付请求)\s*[:：]\s*[^【】]+?】)/);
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
    if (msg.forwardCard) return '[聊天记录]';
    if (msg.vote || /^\[[^\[\]]{0,40}?发起了投票[：:]/.test(String(msg.content || '').trim())) return '[投票]';
    if (msg.qn || /^\[[^\[\]]{0,40}?发起了(?:单向|双向)?问卷[：:]/.test(String(msg.content || '').trim())) return '[问卷]';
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
    if (t.closest('#chat-room-screen') || t.id === 'message-input') return;   // 聊天输入栏不要加这个底部留白，否则输入栏会被顶到屏幕上半部分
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
      new Promise(function (ok) { setTimeout(ok, 6000, null); })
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
    var data = (window.MusicPlayer && window.MusicPlayer.state && window.MusicPlayer.state.lyric) || [];
    var foreignCnt = 0, cnOnlyCnt = 0, pairs = 0, kind = [];
    for (var i = 0; i < lines.length; i++) {
      var t = (lines[i].textContent || '').trim();
      var f = /[A-Za-z\u3040-\u30ff\uac00-\ud7af]{2,}/.test(t), c = /[\u4e00-\u9fff]/.test(t);
      kind[i] = (f && !c) ? 'f' : ((c && !f) ? 'c' : '');
      if (kind[i] === 'f') foreignCnt++;
      else if (kind[i] === 'c') cnOnlyCnt++;
    }
    // 真正的双语歌词：外文行和紧跟着的中文行时间戳相同。只有"有英文行 + 有中文行"不算
    for (var j = 0; j + 1 < lines.length; j++) {
      if (kind[j] === 'f' && kind[j + 1] === 'c' && data[j] && data[j + 1] && Math.abs(data[j].time - data[j + 1].time) < 0.02) pairs++;
    }
    var bilingual = foreignCnt >= 3 && cnOnlyCnt >= 3 && pairs >= 3 && pairs >= foreignCnt * 0.6;
    for (var k = 0; k < lines.length; k++) {
      if (bilingual && kind[k] === 'f') { lines[k].setAttribute('data-ext-foreign', '1'); lines[k].removeAttribute('data-ext-cn'); }
      else if (bilingual && kind[k] === 'c') { lines[k].setAttribute('data-ext-cn', '1'); lines[k].removeAttribute('data-ext-foreign'); }
      else { lines[k].removeAttribute('data-ext-cn'); lines[k].removeAttribute('data-ext-foreign'); }
    }
    if (bilingual) box.setAttribute('data-ext-bilingual', '1');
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

  var shareBusyUntil = 0;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function saveAndShare(href, name) {
    var P = plugins();
    if (!P.Filesystem || !P.Share) return Promise.reject(new Error('缺少 Filesystem/Share 插件'));
    var safe = String(name || ('export_' + Date.now())).replace(/[\\\/:*?"<>|]/g, '_');
    return toBlob(href).then(toBase64).then(function (b64) {
      return P.Filesystem.writeFile({ path: safe, data: b64, directory: 'CACHE' });
    }).then(function (r) {
      var doShare = function () { return P.Share.share({ title: safe, url: r.uri, dialogTitle: '保存文件' }); };
      shareBusyUntil = Date.now() + 60000;
      var release = function () { shareBusyUntil = 0; };
      // 上一个分享面板还没完全关掉时会报 "Can't share while sharing is in progress"，等一下再试
      return doShare().catch(function (e) {
        if (/in progress/i.test(String((e && e.message) || e || ''))) {
          return wait(1500).then(doShare).catch(function (e2) {
            if (/in progress/i.test(String((e2 && e2.message) || e2 || ''))) return wait(3000).then(doShare);
            throw e2;
          });
        }
        throw e;
      }).then(function (v) { release(); return v; }, function (e) { release(); throw e; });
    });
  }

  // 图片：弹出预览层，长按图片即可「存储到照片」；也可以点按钮走分享面板
  function showImageSaveOverlay(href, name) {
    return toBlob(href).then(function (blob) {
      return new Promise(function (resolve, reject) {
        var fr = new FileReader();
        fr.onload = function () { resolve(String(fr.result)); };
        fr.onerror = function () { reject(fr.error); };
        fr.readAsDataURL(blob);
      });
    }).then(function (dataUrl) {
      var old = document.getElementById('ext-img-save-ov'); if (old) old.remove();
      var ov = document.createElement('div');
      ov.id = 'ext-img-save-ov';
      ov.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:200000;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
      var img = document.createElement('img');
      img.src = dataUrl; img.alt = name || '';
      img.style.cssText = 'max-width:86%;max-height:62%;object-fit:contain;border-radius:10px;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto;';
      var tip = document.createElement('div');
      tip.textContent = '长按图片，选择「存储到照片」';
      tip.style.cssText = 'color:#fff;font-size:15px;margin-top:18px;text-align:center;';
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:12px;margin-top:18px;';
      function mk(label, primary, fn) {
        var b = document.createElement('button');
        b.textContent = label; b.type = 'button';
        b.style.cssText = 'border:0;border-radius:12px;padding:11px 22px;font-size:15px;font-weight:600;' + (primary ? 'background:#fff;color:#111;' : 'background:rgba(255,255,255,.18);color:#fff;');
        b.addEventListener('click', fn);
        return b;
      }
      row.appendChild(mk('分享 / 存到文件', true, function () {
        saveAndShare(href, name).catch(function (e) {
          var msg = String((e && e.message) || e || '');
          if (/cancel/i.test(msg)) return;
          toast('分享失败，请长按图片保存');
        });
      }));
      row.appendChild(mk('关闭', false, function () { ov.remove(); }));
      ov.appendChild(img); ov.appendChild(tip); ov.appendChild(row);
      document.body.appendChild(ov);
    });
  }

  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var a = this, name = a.getAttribute('download');
    if (name !== null && isNative() && /^(blob:|data:)/.test(a.href || '')) {
      var isImg = /\.(png|jpe?g|webp|gif)$/i.test(name || a.download || '') || /^data:image\//.test(a.href || '') || (blobMap[a.href] && /^image\//.test(blobMap[a.href].type || ''));
      if (isImg) {
        showImageSaveOverlay(a.href, name || a.download).catch(function (e) {
          console.warn('图片预览失败:', e);
          saveAndShare(a.href, name || a.download).catch(function (e2) { toast('保存失败：' + String((e2 && e2.message) || e2 || '').slice(0, 40)); });
        });
        return;
      }
      if (Date.now() < shareBusyUntil) { toast('上一个保存还没完成，请稍等'); return; }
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
            var has = cNow.history.slice(Math.max(len0, 0)).some(function (m) { return typeof m.content === 'string' && /下单了[：:]/.test(m.content) && (m.timestamp || 0) >= od.createdAt - 15000; });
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
      return ok;
    };
    wrapped.__diag = true;
    window.shopCheckout = wrapped;
    return true;
  }
  var n = 0, t = setInterval(function () { if (hook() || ++n > 40) clearInterval(t); }, 500);
})();

// ============================================================
// 代付小票：状态（需付款 → 已付款 / 已过期 / 已拒绝）+ 点开看详情（15 分钟内有效）
// ============================================================
(function () {
  if (window.__payCardV2) return;
  window.__payCardV2 = true;
  var PAY_TTL = 15 * 60 * 1000;

  var css = document.createElement('style');
  css.textContent =
    '.receipt-bubble.pay-request{cursor:pointer}' +
    '.receipt-bubble.pay-request.is-paid .receipt-total-price::before{content:"已付款"!important}' +
    '.receipt-bubble.pay-request.is-expired .receipt-total-price::before{content:"已过期"!important}' +
    '.receipt-bubble.pay-request.is-rejected .receipt-total-price::before{content:"已拒绝"!important}' +
    '#pay-detail-ov{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}' +
    '#pay-detail-ov .pd-sheet{width:100%;max-width:520px;max-height:88%;overflow:auto;background:#f7f7f7;border-radius:18px 18px 0 0;padding:26px 20px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box;color:#222;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}' +
    '.pd-state{display:flex;align-items:center;justify-content:center;gap:8px;font-size:18px;font-weight:700}' +
    '.pd-dot{width:26px;height:26px;border-radius:50%;background:#ffd02e;display:inline-flex;align-items:center;justify-content:center;font-size:15px}' +
    '.pd-dot.gray{background:#bbb;color:#fff}' +
    '.pd-amt{text-align:center;font-size:46px;font-weight:800;margin:14px 0 2px}' +
    '.pd-amt small{font-size:26px;margin-right:4px}' +
    '.pd-sub{text-align:center;color:#888;font-size:14px}' +
    '.pd-timer b{display:inline-block;background:#444;color:#fff;border-radius:4px;padding:1px 6px;margin:0 2px}' +
    '.pd-items{background:#fff;border-radius:12px;padding:6px 14px;margin:18px 0 12px}' +
    '.pd-item{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #f0f0f0;font-size:14px}' +
    '.pd-item:last-child{border-bottom:none}.pd-item span:first-child{flex:1;word-break:break-all}' +
    '.pd-notice{background:#fff5d6;color:#9a6b1d;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.7}' +
    '.pd-notice p{margin:0}.pd-notice .t{font-size:14px;margin-bottom:4px}' +
    '.pd-btn{display:block;width:100%;margin-top:18px;padding:14px 0;border:none;border-radius:12px;background:#ffe34a;color:#222;font-size:17px;font-weight:700}';
  document.head.appendChild(css);

  function curChat() {
    try { return (currentChatType === 'private') ? db.characters.find(function (c) { return c.id === currentChatId; }) : null; } catch (e) { return null; }
  }
  function parsePay(content) {
    var m = String(content || '').match(/发起了代付请求[：:]\s*([\d.,]+)\s*[|｜]([\s\S]*?)\]?\s*$/);
    if (!m) return null;
    var items = m[2].replace(/\]\s*$/, '').split(/,\s*|，\s*/).filter(Boolean).map(function (x) {
      var q = x.match(/^(.+?)\s*x(\d+)$/i);
      return q ? { name: q[1], qty: q[2] } : { name: x, qty: '1' };
    });
    return { amount: Number(m[1].replace(/,/g, '')).toFixed(2), items: items };
  }
  function statusOf(msg) {
    if (msg.payStatus === 'paid') return 'paid';
    if (msg.payStatus === 'rejected') return 'rejected';
    if (msg.payStatus === 'expired') return 'expired';
    if (Date.now() - (msg.timestamp || 0) > PAY_TTL) return 'expired';
    return 'pending';
  }
  // 超时后才被「同意代付」的，不算数：还原成已过期
  function settle(chat, msg) {
    var changed = false;
    if (msg.payStatus === 'paid' && !msg.payPaidAt) { msg.payPaidAt = Date.now(); changed = true; }
    if (msg.payStatus === 'paid' && msg.payPaidAt && msg.payPaidAt - (msg.timestamp || 0) > PAY_TTL) {
      msg.payStatus = 'expired'; changed = true; notifyExpired(chat, msg, true);
    } else if (!msg.payStatus && Date.now() - (msg.timestamp || 0) > PAY_TTL) {
      msg.payStatus = 'expired'; changed = true; notifyExpired(chat, msg, false);
    }
    return changed;
  }
  function notifyExpired(chat, msg, wasLate) {
    if (msg.payExpireNotified) return;
    msg.payExpireNotified = true;
    var text = '[system: 之前那条代付请求已经超过15分钟，订单自动取消了，现在不能再支付。' + (wasLate ? '你刚才的代付没有生效，对方没有被扣款。' : '') + '如果还想要，需要重新下单。不必复述这条提示。]';
    chat.history.push({ id: 'msg_payexp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), role: 'user', content: text, parts: [{ type: 'text', text: text }], timestamp: Date.now() });
  }

  var scanning = false;
  function scan() {
    if (scanning) return; scanning = true;
    try {
      var chat = curChat();
      var area = document.getElementById('message-area');
      if (!chat || !area) return;
      var dirty = false;
      area.querySelectorAll('.receipt-bubble.pay-request').forEach(function (b) {
        var w = b.closest('.message-wrapper'); if (!w) return;
        var msg = (chat.history || []).find(function (m) { return m.id === w.dataset.id; });
        if (!msg) return;
        if (settle(chat, msg)) dirty = true;
        var st = statusOf(msg);
        b.classList.toggle('is-paid', st === 'paid');
        b.classList.toggle('is-expired', st === 'expired');
        b.classList.toggle('is-rejected', st === 'rejected');
        var t = b.querySelector('.pay-status-text');
        var label = { pending: '待支付', paid: '已付款', expired: '已过期', rejected: '已拒绝' }[st];
        if (t && t.textContent !== label) t.textContent = label;
        if (st !== 'pending') { var ac = b.querySelector('.receipt-actions'); if (ac) ac.remove(); }
      });
      if (dirty && typeof saveData === 'function') { try { saveData(); } catch (e) {} }
    } catch (e) {} finally { scanning = false; }
  }
  var tmr = null;
  new MutationObserver(function () { clearTimeout(tmr); tmr = setTimeout(scan, 120); }).observe(document.body, { childList: true, subtree: true });
  setInterval(function () { if (!document.hidden) scan(); }, 10000);

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var clock = null;
  function closeDetail() { var o = document.getElementById('pay-detail-ov'); if (o) o.remove(); clearInterval(clock); }
  function openDetail(msg) {
    var info = parsePay(msg.content); if (!info) return;
    closeDetail();
    var st = statusOf(msg);
    var ov = document.createElement('div'); ov.id = 'pay-detail-ov';
    var head, sub = '';
    if (st === 'paid') { head = '<div class="pd-state"><span class="pd-dot">✓</span>支付成功</div>'; sub = '他人代付'; }
    else if (st === 'expired') { head = '<div class="pd-state"><span class="pd-dot gray">!</span>已过期</div>'; sub = '代付订单超过15分钟未付款，已自动取消，不能再支付'; }
    else if (st === 'rejected') { head = '<div class="pd-state"><span class="pd-dot gray">×</span>已拒绝</div>'; sub = '对方拒绝了这次代付'; }
    else { head = '<div class="pd-state">需付款</div>'; sub = '<span class="pd-timer">支付剩余时间 <b id="pd-mm">--</b>:<b id="pd-ss">--</b></span>'; }
    var items = info.items.map(function (i) { return '<div class="pd-item"><span>' + esc(i.name) + '</span><span>x' + esc(i.qty) + '</span></div>'; }).join('');
    ov.innerHTML = '<div class="pd-sheet">' + head +
      '<div class="pd-amt"><small>¥</small>' + info.amount + '</div><div class="pd-sub">' + sub + '</div>' +
      '<div class="pd-items">' + items + '</div>' +
      '<div class="pd-notice"><p class="t">付款须知</p><p>1.代付订单创建成功后15分钟内未付款，订单会自动取消，你可以重新下单。</p><p>2.当代付订单退款成功后，实付金额将原路退还代付人。</p></div>' +
      '<button class="pd-btn" type="button">' + (st === 'pending' ? '等待好友代付' : '完成') + '</button></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.className === 'pd-btn') closeDetail(); });
    if (st === 'pending') {
      var tick = function () {
        var left = Math.max(0, PAY_TTL - (Date.now() - msg.timestamp));
        var mm = document.getElementById('pd-mm'), ss = document.getElementById('pd-ss');
        if (!mm) return;
        mm.textContent = String(Math.floor(left / 60000)).padStart(2, '0');
        ss.textContent = String(Math.floor(left / 1000) % 60).padStart(2, '0');
        if (left <= 0) { closeDetail(); scan(); openDetail(msg); }
      };
      tick(); clock = setInterval(tick, 1000);
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.receipt-bubble.pay-request');
    if (!b || e.target.closest('.receipt-action-btn')) return;
    var chat = curChat(), w = b.closest('.message-wrapper');
    if (!chat || !w) return;
    var msg = (chat.history || []).find(function (m) { return m.id === w.dataset.id; });
    if (!msg) return;
    if (typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode) return;
    e.stopPropagation();
    settle(chat, msg);
    openDetail(msg);
  }, true);
  setTimeout(scan, 1500);
})();

// ============================================================
// 多选 → 转发聊天记录（微信样式卡片 + 详情页 + 引用样式）
// ============================================================
(function () {
  if (window.__fwdV1) return;
  window.__fwdV1 = true;

  var css = document.createElement('style');
  css.textContent =
    '.fwd-card{width:236px;max-width:100%;background:#fff;border-radius:10px;padding:10px 12px 6px;box-sizing:border-box;cursor:pointer;color:#222;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.08)}' +
    '.fwd-card .fc-title{font-size:15px;font-weight:600;line-height:1.35;margin-bottom:6px;word-break:break-all}' +
    '.fwd-card .fc-line{font-size:12.5px;line-height:1.45;color:#888;word-break:break-all;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden}' +
    '.fwd-card .fc-line.hid{display:none}' +
    '.fwd-card .fc-foot{font-size:11px;color:#aaa;border-top:1px solid #eee;margin-top:7px;padding-top:4px}' +
    '.fwd-detail{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100001;background:#fff;display:flex;flex-direction:column;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:#222}' +
    '.fwd-detail .fd-head{padding:calc(env(safe-area-inset-top) + 8px) 16px 10px;background:#f0f0f0;display:flex;align-items:center;gap:8px;min-height:44px}' +
    '.fwd-detail .fd-back{font-size:26px;line-height:1;padding:4px 10px 4px 0;border:none;background:none;color:#222}' +
    '.fwd-detail .fd-tt{flex:1;text-align:center;margin-right:30px}.fwd-detail .fd-tt b{display:block;font-size:17px}.fwd-detail .fd-tt small{color:#888;font-size:12px}' +
    '.fwd-detail .fd-list{flex:1;overflow:auto;padding:6px 18px calc(24px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}' +
    '.fd-row{display:flex;gap:12px;padding:14px 0 0}.fd-av{width:42px;height:42px;border-radius:6px;object-fit:cover;flex:none;background:#ddd}.fd-av.sp{visibility:hidden}' +
    '.fd-main{flex:1;min-width:0;padding-bottom:14px;border-bottom:1px solid #eee}' +
    '.fd-top{display:flex;justify-content:space-between;font-size:13px;color:#999}' +
    '.fd-txt{font-size:16px;line-height:1.5;margin-top:3px;word-break:break-all;white-space:pre-wrap}' +
    '.fd-img{max-width:70%;max-height:260px;border-radius:6px;margin-top:6px;display:block}.fd-st{max-width:140px;max-height:140px}' +
    '.fd-quote{margin-top:6px;border-left:3px solid #ddd;padding:1px 0 1px 10px;color:#999;font-size:14px;line-height:1.45;word-break:break-all}' +
    '#fwd-pick{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100002;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}' +
    '#fwd-pick .fp-sheet{width:100%;max-width:520px;max-height:75%;background:#fff;border-radius:16px 16px 0 0;display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom)}' +
    '#fwd-pick .fp-h{padding:16px;text-align:center;font-weight:700;border-bottom:1px solid #eee}' +
    '#fwd-pick .fp-l{overflow:auto}#fwd-pick .fp-i{display:flex;align-items:center;gap:12px;padding:10px 16px;border-bottom:1px solid #f4f4f4}' +
    '#fwd-pick .fp-i img{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#ddd}' +
    '#fwd-btn{width:auto;padding:8px 16px}' +
    '.fwd-detail .fwd-card{background:#f3f3f3;box-shadow:none;width:auto;max-width:270px;margin-top:6px}.fwd-detail .fwd-card .fc-foot{border-top-color:#e3e3e3}';
  document.head.appendChild(css);

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function srcChat() { try { return currentChatType === 'private' ? db.characters.find(function (c) { return c.id === currentChatId; }) : null; } catch (e) { return null; } }
  function otherName(c) { return c.remarkName || c.realName || c.name || 'TA'; }
  function unwrap(t) { var m = String(t || '').trim().match(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+)\]$/); return (m ? m[1] : String(t || '')).replace(/\[发送时间:.*?\]/g, '').trim(); }

  function toItem(chat, m) {
    var raw = String(m.content || '').trim();
    var it = { who: m.role === 'user' ? 'me' : 'ai', t: m.timestamp || Date.now(), kind: 'text', text: '' };
    var mt, nested = null;
    if (m.forwardCard) { try { nested = JSON.parse(JSON.stringify(m.forwardCard)); } catch (e) {} }
    else if (m.role !== 'user') { var fm0 = raw.match(/<([^>\n]+?)转发的聊天记录>([\s\S]+?)<\/[^>\n]+?转发的聊天记录>/); if (fm0) nested = cardFromAi(chat, fm0[2]); }
    if (nested) { it.kind = 'forward'; it.text = '[聊天记录]'; it.card = nested; }
    else if ((mt = raw.match(/\[(?:.+?)发送的表情包[：:](.+?)\]/)) || (mt = raw.match(/\[(?:.*?的)?表情包[：:](.+?)\]/))) {
      it.kind = 'sticker';
      var src = m.stickerData || '';
      if (!src) { try { var st = (db.myStickers || []).find(function (s) { return s.name === mt[1].trim(); }); if (st) src = st.data; } catch (e) {} }
      it.img = src; it.text = '[表情包]';
    } else if ((mt = raw.match(/\[(?:.+?)的语音[：:]([\s\S]+?)\]/))) {
      var d = 0; try { d = typeof calculateVoiceDuration === 'function' ? calculateVoiceDuration(mt[1].trim()) : Math.max(1, Math.round(mt[1].length / 4)); } catch (e) { d = 1; }
      it.kind = 'voice'; it.text = '[语音] ' + d + '"';
    } else if (/^(https?:\/\/[^\s]+\.(?:jpg|jpeg|png|gif|webp|bmp|svg)|data:image\/[a-z]+;base64,)/i.test(raw)) {
      it.kind = 'image'; it.img = raw; it.text = '[图片]';
    } else if ((mt = raw.match(/\[(?:.+?)发来的照片\/视频[：:]([\s\S]+?)\]/))) {
      it.kind = 'text'; it.text = '[图片] ' + mt[1].trim();
    } else if (/下单了[：:]|发起了代付请求[：:]/.test(raw)) { it.text = '[外卖]';
    } else if (/转账[：:]/.test(raw)) { it.text = '[转账]';
    } else if (/红包/.test(raw) && /^\[/.test(raw)) { it.text = '[红包]';
    } else if (/送来的礼物|送来了礼物/.test(raw)) { it.text = '[礼物]';
    } else if (m.vote) { it.text = '[投票] ' + (m.vote.title || '');
    } else if (m.qn) { it.text = '[问卷] ' + (m.qn.title || '');
    } else { it.text = unwrap(raw); }
    if (m.quote && m.quote.content) {
      var qn = m.quote.senderId === 'user_me' ? (chat.myName || '我') : otherName(chat);
      it.quote = qn + '：' + unwrap(m.quote.content).slice(0, 80);
    }
    return it;
  }

  function buildCard(chat, ids) {
    var list = (chat.history || []).filter(function (m) { return ids.indexOf(m.id) >= 0 && !m.isThinking && !m.isStatusUpdate && !/^\[system/i.test(String(m.content || '')); });
    if (!list.length) return null;
    var myN = chat.myName || '我';
    var net = chat.charNickname || chat.realName || chat.name || 'TA';       // 对方的网名
    var shown = chat.remarkName || net;                                          // 我给对方的备注名；没有就用网名
    var firstMe = list[0].role === 'user';                                       // 谁先发的第一句，谁的名字在前
    return {
      title: (firstMe ? myN + '与' + shown : shown + '与' + myN) + '的聊天记录',
      myName: myN, otherName: shown, myAvatar: chat.myAvatar || '', otherAvatar: chat.avatar || '',
      items: list.map(function (m) { return toItem(chat, m); })
    };
  }
  function previewLine(card, it) { return (it.name || (it.who === 'me' ? card.myName : card.otherName)) + ': ' + it.text; }

  function asText(card) {
    return card.items.map(function (it) {
      if (it.kind === 'forward' && it.card) return (it.name || (it.who === 'me' ? card.myName : card.otherName)) + ': [聊天记录] ' + it.card.title + '\n' + asText(it.card).split('\n').map(function (l) { return '  ' + l; }).join('\n');
      return previewLine(card, it) + (it.quote ? '（引用 ' + it.quote + '）' : '');
    }).join('\n');
  }

  // ---------- AI 转发给我的聊天记录：按好友/备注规则显示名字 ----------
  function findFriend(n) {
    var cs = db.characters || [];
    return cs.find(function (c) { return [c.realName, c.charNickname, c.name].filter(Boolean).indexOf(n) >= 0; }) ||
           cs.find(function (c) { return c.remarkName && c.remarkName === n; });
  }
  function mapName(raw, chat) {
    var n = String(raw || '').trim();
    if (n === chat.myName || n === '我') return { name: chat.myName || '我', avatar: chat.myAvatar || '' };
    if (n === chat.realName || n === chat.remarkName || n === chat.charNickname) return { name: chat.remarkName || chat.realName || n, avatar: chat.avatar || '' };  // 发给我的人：只显示备注名
    var f = findFriend(n);
    if (f) {
      var nick = f.charNickname || f.realName || f.name || n, rem = f.remarkName;
      return { name: rem && rem !== nick ? nick + '（' + rem + '）' : nick, avatar: f.avatar || '' };
    }
    return { name: n, avatar: '' };
  }
  function cardFromAi(chat, body) {
    var lines = String(body || '').split('\n').filter(function (l) { return l.trim(); });
    var items = [], names = [];
    lines.forEach(function (l) {
      var m = l.match(/^([^：:]+)[：:]([\s\S]+)$/);
      var who = m ? mapName(m[1], chat) : null;
      var it = { who: who && who.name === (chat.myName || '我') ? 'me' : 'ai', t: Date.now(), kind: 'text', text: (m ? m[2] : l).trim(), name: who ? who.name : '', avatar: who ? who.avatar : '' };
      if (!m && items.length) { it.name = items[items.length - 1].name; it.avatar = items[items.length - 1].avatar; }
      if (it.name && names.indexOf(it.name) < 0) names.push(it.name);
      items.push(it);
    });
    if (!items.length) return null;
    var title = names.length >= 3 ? '群聊的聊天记录' : names.length === 2 ? names[0] + '与' + names[1] + '的聊天记录' : (names[0] || '聊天') + '的聊天记录';
    return { title: title, myName: chat.myName || '我', otherName: chat.remarkName || chat.realName || 'TA', myAvatar: chat.myAvatar || '', otherAvatar: chat.avatar || '', items: items };
  }

  // ---------- 卡片渲染 ----------
  function cardHtml(card) {
    var lines = card.items.slice(0, 6).map(function (it) { return '<div class="fc-line">' + esc(previewLine(card, it)) + '</div>'; }).join('');
    return '<div class="fc-title">' + esc(card.title) + '</div>' + lines + '<div class="fc-foot">聊天记录</div>';
  }
  // 预览最多 3 行：前面的句子占满就少显示；后面还有内容时，最后一句加「…」
  function fitCards() {
    document.querySelectorAll('.fwd-card:not([data-fit="1"])').forEach(function (el) {
      if (!el.clientWidth) return;
      var lines = el.querySelectorAll('.fc-line'); if (!lines.length) return;
      var total = (el.__card && el.__card.items.length) || lines.length;
      var lh = parseFloat(getComputedStyle(lines[0]).lineHeight) || 18, used = 0, shown = 0;
      for (var i = 0; i < lines.length; i++) {
        lines[i].style.webkitLineClamp = 'unset';
        var n = Math.max(1, Math.round(lines[i].getBoundingClientRect().height / lh));
        if (used + n <= 3) { used += n; shown++; }
        else {
          if (shown === 0) { lines[i].style.webkitLineClamp = '3'; shown = 1; used = 3; }
          break;
        }
      }
      for (var j = 0; j < lines.length; j++) if (j >= shown) lines[j].classList.add('hid');
      if (total > shown) { var last = lines[shown - 1]; if (last && !/…$/.test(last.textContent)) last.textContent += '…'; }
      el.setAttribute('data-fit', '1');
    });
  }

  // ---------- 详情页 ----------
  function fmtDate(ts) { var d = new Date(ts); return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; }
  function hm(ts) { var d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function openDetail(card, nested) {
    if (!nested) document.querySelectorAll('.fwd-detail').forEach(function (n) { n.remove(); });
    var ov = document.createElement('div'); ov.className = 'fwd-detail'; if (!nested) ov.id = 'fwd-detail'; ov.style.zIndex = 100001 + document.querySelectorAll('.fwd-detail').length;
    var prev = null;
    var rows = card.items.map(function (it, idx) {
      var name = it.name || (it.who === 'me' ? card.myName : card.otherName);
      var av = it.avatar != null ? it.avatar : (it.who === 'me' ? card.myAvatar : card.otherAvatar);
      var same = prev === name; prev = name;
      var body;
      if (it.kind === 'sticker' && it.img) body = '<img class="fd-img fd-st" src="' + esc(it.img) + '">';
      else if (it.kind === 'image' && it.img) body = '<img class="fd-img" data-view="1" src="' + esc(it.img) + '">';
      else if (it.kind === 'forward' && it.card) body = '<div class="fwd-card" data-nest="' + idx + '">' + cardHtml(it.card) + '</div>';
      else body = '<div class="fd-txt">' + esc(it.text) + '</div>';
      if (it.quote) body += '<div class="fd-quote">' + esc(it.quote) + '</div>';
      return '<div class="fd-row"><img class="fd-av' + (same ? ' sp' : '') + '" src="' + esc(av) + '"><div class="fd-main"><div class="fd-top"><span>' + esc(name) + '</span><span>' + hm(it.t) + '</span></div>' + body + '</div></div>';
    }).join('');
    ov.innerHTML = '<div class="fd-head"><button class="fd-back" type="button">‹</button><div class="fd-tt"><b>' + esc(card.title) + '</b><small>' + fmtDate(card.items[0].t) + '</small></div></div><div class="fd-list">' + rows + '</div>';
    document.body.appendChild(ov);
    ov.querySelector('.fd-back').addEventListener('click', function () { ov.remove(); });
    ov.querySelectorAll('.fwd-card').forEach(function (el) { el.__card = card.items[+el.getAttribute('data-nest')].card; });
    ov.addEventListener('click', function (e) {
      var nc = e.target.closest && e.target.closest('.fwd-card');
      if (nc && nc.__card) { e.preventDefault(); e.stopPropagation(); var nowT = Date.now(); if (window.__fwdNestT && nowT - window.__fwdNestT < 700) return; window.__fwdNestT = nowT; openDetail(nc.__card, true); return; }
      var im = e.target; if (im && im.getAttribute && im.getAttribute('data-view') && typeof openImageViewer === 'function') openImageViewer(im.src);
    });
  }

  // ---------- 替换气泡里的转发卡片 ----------
  function hook() {
    if (typeof window.createMessageBubbleElement !== 'function' || window.createMessageBubbleElement.__fwdHook) return false;
    var orig = window.createMessageBubbleElement;
    window.createMessageBubbleElement = function (message) {
      var w = orig.apply(this, arguments);
      try {
        if (w && message && !message.forwardCard && message.role === 'assistant') {
          var tEl = w.querySelector('.forwarded-chat-title'), ch = srcChat();
          if (tEl && ch) {
            var names = [], seen = {};
            String(message.content || '').split('\n').forEach(function (ln) {
              var mm = ln.match(/^([^：:<>]{1,30})[：:]/); if (mm && !seen[mm[1].trim()]) { seen[mm[1].trim()] = 1; names.push(mm[1].trim()); }
            });
            var net2 = ch.charNickname || ch.realName || ch.name || '', rem = ch.remarkName || '';
            var fmt = function (n) { return (n === net2 || n === ch.realName) ? ((rem && rem !== net2) ? net2 + '（' + rem + '）' : net2) : n; };
            if (names.length) tEl.textContent = (names.length > 1 ? fmt(names[0]) + '与' + fmt(names[1]) : fmt(names[0])) + '的聊天记录';
          }
        }
        if (w && message && !message.forwardCard && message.role !== 'user') {
          var oldAi = w.querySelector('.forwarded-chat-card');
          var aiChat = srcChat();
          var fm = aiChat && String(message.content || '').match(/<([^>\n]+?)转发的聊天记录>([\s\S]+?)<\/[^>\n]+?转发的聊天记录>/);
          if (oldAi && fm) {
            var aiCard = cardFromAi(aiChat, fm[2]);
            if (aiCard) {
              var el2 = document.createElement('div'); el2.className = 'fwd-card'; el2.innerHTML = cardHtml(aiCard); el2.__card = aiCard;
              el2.addEventListener('click', function (e) { if (typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode) return; e.stopPropagation(); openDetail(aiCard); });
              oldAi.parentNode.replaceChild(el2, oldAi);
            }
          }
        }
        if (w && message && message.forwardCard) {
          var old = w.querySelector('.forwarded-chat-card');
          if (old) {
            var card = message.forwardCard;
            var el = document.createElement('div'); el.className = 'fwd-card'; el.innerHTML = cardHtml(card); el.__card = card;
            el.addEventListener('click', function (e) { if (typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode) return; e.stopPropagation(); openDetail(card); });
            old.parentNode.replaceChild(el, old);
          }
        }
      } catch (e) {}
      return w;
    };
    window.createMessageBubbleElement.__fwdHook = true;
    return true;
  }
  var hn = 0, ht = setInterval(function () { if (hook() || ++hn > 60) clearInterval(ht); }, 500);
  var ft = null;
  new MutationObserver(function () { clearTimeout(ft); ft = setTimeout(fitCards, 80); }).observe(document.body, { childList: true, subtree: true });
  setInterval(function () { if (!document.hidden) fitCards(); }, 2000);

  // ---------- 发送到目标聊天 ----------
  async function sendTo(target, card) {
    var tag = target.realName + '转发的聊天记录';
    var content = '<' + tag + '>\n' + asText(card) + '\n</' + tag + '>';
    var now = Date.now();
    var msg = { id: 'msg_' + now + '_fw' + Math.random().toString(36).slice(2, 5), role: 'user', content: content, parts: [{ type: 'text', text: content }], timestamp: now, forwardCard: card };
    if (!Array.isArray(target.history)) target.history = [];
    target.history.push(msg);
    if (currentChatId === target.id && currentChatType === 'private' && typeof addMessageBubble === 'function') { try { addMessageBubble(msg, target.id, 'private'); } catch (e) {} }
    try { await saveData(); } catch (e) {}
    try { if (typeof renderChatList === 'function') renderChatList(); } catch (e) {}
  }

  function pick(card) {
    var old = document.getElementById('fwd-pick'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'fwd-pick';
    var chars = (db.characters || []).slice();
    ov.innerHTML = '<div class="fp-sheet"><div class="fp-h">转发给</div><div class="fp-l">' + chars.map(function (c, i) {
      return '<div class="fp-i" data-i="' + i + '"><img src="' + esc(c.avatar || '') + '"><span>' + esc(otherName(c)) + (c.id === currentChatId ? '（当前聊天）' : '') + '</span></div>';
    }).join('') + '</div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', async function (e) {
      if (e.target === ov) return ov.remove();
      var row = e.target.closest('.fp-i'); if (!row) return;
      var t = chars[+row.getAttribute('data-i')]; ov.remove();
      await sendTo(t, card);
      if (typeof exitMultiSelectMode === 'function') exitMultiSelectMode();
      if (typeof showToast === 'function') showToast('已转发给 ' + otherName(t));
    });
  }

  window.__fwdOpen = function () { onForward(); };
  window.__fwdSendTo = sendTo;
  window.__fwdToItem = toItem;
  function onForward() {
    var chat = srcChat();
    var ids = typeof selectedMessageIds !== 'undefined' ? Array.from(selectedMessageIds) : [];
    if (!chat) return typeof showToast === 'function' && showToast('转发目前只支持私聊');
    if (!ids.length) return typeof showToast === 'function' && showToast('请先选择消息');
    var card = buildCard(chat, ids);
    if (!card) return typeof showToast === 'function' && showToast('没有可转发的消息');
    pick(card);
  }

  setInterval(function () {
    var bar = document.getElementById('multi-select-bar');
    if (!bar || document.getElementById('fwd-btn')) return;
    var del = document.getElementById('delete-selected-btn'); if (!del) return;
    var b = document.createElement('button'); b.id = 'fwd-btn'; b.type = 'button'; b.className = 'btn btn-primary'; b.textContent = '转发';
    b.addEventListener('click', onForward);
    b.className = 'msb'; b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M14 5l6 6-6 6"/><path d="M20 11H9a5 5 0 0 0-5 5v2"/></svg><span>转发</span>';
    del.className = 'msb danger'; del.removeAttribute('style'); del.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/></svg><span>删除</span>';
    del.parentNode.insertBefore(b, del);
    var rt = document.createElement('div'); rt.style.cssText = 'display:flex;align-items:center'; bar.appendChild(rt); rt.appendChild(b); rt.appendChild(del);
  }, 1000);
})();

// ============================================================
// 商店「匿名送达」：Ta 要等东西送到才知道，而且不知道是谁送的
// ============================================================
(function () {
  if (window.__shopAnonV1) return;
  window.__shopAnonV1 = true;
  window.__shopAnon = false;

  function activeType() { var a = document.querySelector('.delivery-option-card.active'); return a ? a.dataset.type : 'timed'; }
  function injectToggle() {
    var modal = document.getElementById('shop-delivery-modal'); if (!modal) return;
    var row = document.getElementById('shop-anon-row');
    if (!row) {
      var anchor = document.getElementById('shop-coupon-row') || document.getElementById('shop-pay-summary'); if (!anchor) return;
      row = document.createElement('div'); row.id = 'shop-anon-row';
      row.style.cssText = 'margin-top:14px;padding:10px 12px;border-radius:10px;background:#f6f6f6;display:flex;align-items:center;gap:10px;font-size:13px;color:#444';
      row.innerHTML = '<div style="flex:1"><div style="font-weight:600">匿名送达</div><div style="font-size:12px;color:#888;margin-top:2px">开启后：Ta 要等东西送到才知道，而且不确定是不是你送的</div></div><input type="checkbox" id="shop-anon-ck" style="width:20px;height:20px">';
      anchor.parentNode.insertBefore(row, anchor);
      row.querySelector('input').addEventListener('change', function (e) { window.__shopAnon = e.target.checked; });
    }
    var t = activeType();
    var self = typeof shopState !== 'undefined' && shopState.recipient === 'self';
    var show = !self && t !== 'pay-for-me' && t !== 'pickup';
    row.style.display = show ? 'flex' : 'none';
    if (!show) { var ck = row.querySelector('input'); if (ck) ck.checked = false; window.__shopAnon = false; }
  }
  setInterval(function () { if (!document.hidden) injectToggle(); }, 800);

  function hook() {
    if (typeof window.shopCheckout !== 'function' || window.shopCheckout.__anon) return false;
    var orig = window.shopCheckout;
    var w = async function (opts) {
      var anon = !!window.__shopAnon && opts && opts.recipientId && opts.recipientId !== 'self' && opts.deliveryType !== 'pay-for-me' && opts.deliveryType !== 'pickup';
      var ch0 = (db.characters || []).find(function (c) { return opts && c.id === opts.recipientId; });
      var len0 = ch0 && Array.isArray(ch0.history) ? ch0.history.length : 0;
      var ok = await orig.apply(this, arguments);
      if (ok && anon) {
        try {
          var ch = (db.characters || []).find(function (c) { return c.id === opts.recipientId; });
          var od = ((db.shopBag && db.shopBag.orders) || []).find(function (o) { return o.recipientId === opts.recipientId && Date.now() - o.createdAt < 30000; });
          if (ch && od) {
            od.anon = true; od.anonNotified = false;
            (ch.history || []).slice(len0).forEach(function (m) {
              var c = String(m.content || '');
              if (/下单了[：:]/.test(c) || /^\[system: .*买下了你购物车里想要的东西/.test(c)) m.isContextDisabled = true;
            });
            await saveData();
          }
        } catch (e) {}
      }
      window.__shopAnon = false;
      var ck = document.getElementById('shop-anon-ck'); if (ck) ck.checked = false;
      return ok;
    };
    w.__anon = true; w.__diag = orig.__diag;
    window.shopCheckout = w;
    return true;
  }
  var n = 0, t = setInterval(function () { if ((window.shopCheckout && window.shopCheckout.__diag) && hook() || ++n > 80) clearInterval(t); }, 500);

  var NAMES = { timed: '外卖', instant: '即时送达的外卖', standard: '快递' };
  async function reveal() {
    try {
      var orders = (db.shopBag && db.shopBag.orders) || [], dirty = false;
      orders.forEach(function (o) {
        if (!o.anon || o.anonNotified) return;
        if (Date.now() - o.createdAt < o.eta) return;
        var ch = (db.characters || []).find(function (c) { return c.id === o.recipientId; });
        o.anonNotified = true; dirty = true;
        if (!ch) return;
        var names = (o.items || []).map(function (i) { return i.name + ' x' + i.qty; }).join('、');
        var text = '[system: 刚刚有一份' + (NAMES[o.deliveryType] || '快递') + '送到了你手上：' + names + '。单子上没有留寄件人，你不确定是谁送的——可以按你的人设自然反应：可能来问问用户是不是TA送的，也可能猜是别人送的。不必复述这条提示。]';
        if (!Array.isArray(ch.history)) ch.history = [];
        ch.history.push({ id: 'msg_anon_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), role: 'user', content: text, parts: [{ type: 'text', text: text }], timestamp: Date.now() });
      });
      if (dirty) await saveData();
    } catch (e) {}
  }
  setInterval(reveal, 20000); setTimeout(reveal, 4000);
})();


// ============================================================
// 多选「选择到这里」：从上一次选的那条，一直选到当前屏幕底部那条（删除/转发/截图都适用）
// ============================================================
(function () {
  if (window.__rangeSelV1) return;
  window.__rangeSelV1 = true;
  var css = document.createElement('style');
  css.textContent =
    '#range-sel-pill{position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:9999;display:none;align-items:center;gap:6px;padding:9px 16px;border-radius:20px;background:rgba(255,255,255,.96);color:#2a6df4;font-size:15px;box-shadow:0 2px 10px rgba(0,0,0,.18);border:none}' +
    '#range-sel-pill.show{display:flex}';
  document.head.appendChild(css);

  var last = null;
  function hookToggle() {
    if (typeof window.toggleMessageSelection !== 'function' || window.toggleMessageSelection.__rs) return false;
    var o = window.toggleMessageSelection;
    window.toggleMessageSelection = function (id) { last = id; return o.apply(this, arguments); };
    window.toggleMessageSelection.__rs = true;
    return true;
  }
  var n = 0, ht = setInterval(function () { if (hookToggle() || ++n > 60) clearInterval(ht); }, 500);

  var pill = document.createElement('button');
  pill.id = 'range-sel-pill'; pill.type = 'button'; pill.innerHTML = '<span>↑</span><span>选择到这里</span>';
  document.body.appendChild(pill);

  function inMode() { try { return typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode; } catch (e) { return false; } }
  function refresh() {
    var show = false;
    try { show = inMode() && typeof selectedMessageIds !== 'undefined' && selectedMessageIds.size > 0; } catch (e) {}
    pill.classList.toggle('show', show);
    if (!show) last = null;
  }
  setInterval(function () { if (!document.hidden) refresh(); }, 500);

  pill.addEventListener('click', function () {
    var area = document.getElementById('message-area'); if (!area) return;
    var ws = Array.prototype.slice.call(area.querySelectorAll('.message-wrapper[data-id]'));
    if (!ws.length) return;
    var ids = ws.map(function (w) { return w.dataset.id; });
    var pr = pill.getBoundingClientRect();
    // 终点：按钮上方最后一条
    var end = -1;
    for (var i = 0; i < ws.length; i++) { if (ws[i].getBoundingClientRect().top < pr.top) end = i; }
    if (end < 0) return;
    // 起点：上一次点选的那条；没有就用已选里最靠近终点的一条
    var start = last ? ids.indexOf(last) : -1;
    if (start < 0) {
      for (var k = end; k >= 0; k--) { if (selectedMessageIds.has(ids[k])) { start = k; break; } }
      if (start < 0) for (var k2 = end + 1; k2 < ids.length; k2++) { if (selectedMessageIds.has(ids[k2])) { start = k2; break; } }
    }
    if (start < 0) return;
    var a = Math.min(start, end), b = Math.max(start, end), saved = last;
    for (var j = a; j <= b; j++) {
      var w = ws[j];
      if (w.classList.contains('system-notification') && !w.dataset.id) continue;
      if (!selectedMessageIds.has(ids[j])) toggleMessageSelection(ids[j]);
    }
    last = saved;
  });
})();

// ============================================================
// 环境与天气增强：标题旁加开关，平时收起，打开才展开里面的设置
// ============================================================
(function () {
  if (window.__wxFoldV1) return;
  window.__wxFoldV1 = true;
  var css = document.createElement('style');
  css.textContent = '#ext-weather-enhance-card .wx-head-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-right:16px}' +
    '#ext-weather-enhance-card .wx-head-row>div:first-child{flex:1;min-width:0}';
  document.head.appendChild(css);
  setInterval(function () {
    var card = document.getElementById('ext-weather-enhance-card');
    if (!card || card.dataset.wxFold) return;
    var head = card.firstElementChild; if (!head) return;
    card.dataset.wxFold = '1';
    var body = document.createElement('div'); body.id = 'ext-wx-body'; body.style.display = 'none';
    Array.prototype.slice.call(card.children).slice(1).forEach(function (el) { body.appendChild(el); });
    card.appendChild(body);
    var row = document.createElement('div'); row.className = 'wx-head-row';
    card.insertBefore(row, head); row.appendChild(head);
    var sw = document.createElement('button'); sw.type = 'button'; sw.className = 'ext-toggle';
    sw.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var on = !sw.classList.contains('on');
      sw.classList.toggle('on', on); body.style.display = on ? 'block' : 'none';
    });
    row.appendChild(sw);
  }, 600);
})();

// ============================================================
// 聊天设置：开关 / 主按钮统一成黑色
// ============================================================
(function () {
  var css = document.createElement('style');
  css.textContent =
    '#chat-settings-screen input:checked + .kkt-slider,#group-settings-screen input:checked + .kkt-slider{background-color:#2a3032!important}' +
    '#chat-settings-screen .ext-toggle.on,#chat-settings-screen .ext-toggle.yellow.on{background:#2a3032!important}' +
    '#chat-settings-screen .btn-primary,#group-settings-screen .btn-primary{background:#2a3032!important;color:#fff!important;border-color:#2a3032!important}';
  document.head.appendChild(css);
  // 以前被写成 100-100 的回复条数：回到默认
  var n = 0, t = setInterval(function () {
    try {
      if (typeof db !== 'undefined' && Array.isArray(db.characters) && db.characters.length) {
        var dirty = false;
        db.characters.forEach(function (c) {
          if ((c.replyCountMin > 20) || (c.replyCountMax > 20)) { c.replyCountMin = 3; c.replyCountMax = 8; dirty = true; }
        });
        if (dirty && typeof saveData === 'function') saveData();
        clearInterval(t);
      }
    } catch (e) {}
    if (++n > 40) clearInterval(t);
  }, 1000);
})();

// ============================================================
// 聊天设置：把「通话中断时保存记录」挪到「消息顶部弹窗」下面，样式和它一样
// ============================================================
(function () {
  setInterval(function () {
    try {
      var banner = document.getElementById('ext-msg-banner-row');
      var cb = document.getElementById('setting-save-call-on-interrupt');
      if (!banner || !cb) return;
      var row = document.getElementById('ext-call-save-row');
      if (!row) {
        row = document.createElement('div'); row.id = 'ext-call-save-row'; row.className = banner.className; row.style.cssText = banner.style.cssText;
        row.innerHTML = '<div style="flex:1;min-width:0;"><div class="kkt-item-label" style="font-size:14px;">通话中断时保存记录</div><div style="font-size:11px;color:#8c9398;margin-top:2px;">闪退、退后台或刷新导致通话中断时，仍自动保存记录并生成总结</div></div><button type="button" class="ext-toggle"></button>';
        row.querySelector('.ext-toggle').addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          cb.checked = !cb.checked;
          cb.dispatchEvent(new Event('change', { bubbles: true }));
        });
        banner.insertAdjacentElement('afterend', row);
        var grp = document.getElementById('call-extra-settings'); if (grp) grp.style.display = 'none';
      }
      row.querySelector('.ext-toggle').classList.toggle('on', !!cb.checked);
    } catch (e) {}
  }, 500);
})();


// ============================================================
// 桌面图标：匿名箱/音乐图标偶尔显示成文字（图片还没装上）→ 立即补上默认图标
// 切回前台防黑屏：强制重绘一次
// ============================================================
(function () {
  function customUrl(key) { try { var m = JSON.parse(localStorage.getItem('uwu_ext_custom_icons') || '{}'); return m && m[key]; } catch (e) { return ''; } }
  function fixIcons() {
    [['app-ohni', 'ohni', window.__PIXEL_MAIL_SVG], ['app-music', 'music', window.__MUSIC_ICON_SVG]].forEach(function (a) {
      document.querySelectorAll('[data-id="' + a[0] + '"] img, #' + a[0] + '-item img').forEach(function (im) {
        im.alt = '';
        var src = im.getAttribute('src');
        var fb = a[2];
        if ((!src || (im.complete && im.naturalWidth === 0)) && (customUrl(a[1]) || fb)) {
          if (!im.__fbTried) { im.__fbTried = 1; im.src = customUrl(a[1]) || fb; }
          else if (fb && im.src !== fb) im.src = fb;
        }
        if (!im.__fbBound) { im.__fbBound = 1; im.addEventListener('error', function () { if (fb && im.src !== fb) im.src = fb; }); }
      });
    });
  }
  var tm = null;
  function watch() {
    var hs = document.getElementById('home-screen');
    if (!hs || hs.__iconObs) return !!hs;
    hs.__iconObs = true;
    new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(fixIcons, 60); }).observe(hs, { childList: true, subtree: true });
    fixIcons();
    return true;
  }
  var n = 0, t = setInterval(function () { if (watch() || ++n > 60) clearInterval(t); }, 500);

  function kick() {
    var b = document.body; if (!b) return;
    b.style.willChange = 'transform'; b.style.transform = 'translateZ(0)';
    requestAnimationFrame(function () { b.style.transform = ''; b.style.willChange = ''; });
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
    fixIcons();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    kick(); setTimeout(kick, 250); setTimeout(kick, 900);
    setTimeout(function () { var ps = document.querySelector('.phone-screen'); if (ps && ps.offsetHeight === 0) location.reload(); }, 1500);
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) kick(); });
})();

// ============================================================
// 微信样式长按菜单（贴着气泡）+ 输入栏贴键盘 + 隐藏调试框
// ============================================================
(function () {
  if (window.__wxMenuV1) return;
  window.__wxMenuV1 = true;
  var css = document.createElement('style');
  css.textContent =
    '#kb-debug{display:none!important}' +
    '.context-menu.wx-menu{position:fixed;background:#4c4c4c;border:0;border-radius:10px;padding:8px 4px;min-width:0;box-shadow:0 6px 24px rgba(0,0,0,.28);backdrop-filter:none;-webkit-backdrop-filter:none;display:grid;grid-template-columns:repeat(5,52px);gap:2px 0;overflow:visible;animation:none}' +
    '.wx-menu .wx-it{width:52px;padding:6px 0 4px;display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;font-size:11px;line-height:1.1;cursor:pointer;user-select:none;-webkit-user-select:none;border-radius:6px}' +
    '.wx-menu .wx-it:active{background:rgba(255,255,255,.14)}' +
    '.wx-menu .wx-it svg{width:22px;height:22px;stroke:#fff;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}' +
    '.wx-menu .wx-it.danger{color:#ff8a80}.wx-menu .wx-it.danger svg{stroke:#ff8a80}' +
    '.wx-menu .wx-arrow{position:absolute;width:12px;height:12px;background:#4c4c4c;transform:rotate(45deg);border-radius:2px}' +
    '#multi-select-bar[data-ms=fwd] #delete-selected-btn{display:none!important}#multi-select-bar[data-ms=del] #fwd-btn{display:none!important}' +
    '#multi-select-bar{gap:12px}#multi-select-bar #select-count{flex:1}' +
    '#multi-select-bar .msb{background:none!important;box-shadow:none!important;border:0!important;width:auto!important;display:flex;flex-direction:column;align-items:center;gap:3px;padding:2px 16px!important;font-size:11px;color:#222;cursor:pointer}' +
    '#multi-select-bar .msb svg{width:24px;height:24px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}' +
    '#multi-select-bar .msb.danger{color:#e5484d}#multi-select-bar .msb:disabled{opacity:.35}';
  document.head.appendChild(css);

  function P(d) { return '<svg viewBox="0 0 24 24">' + d + '</svg>'; }
  var ICON = {
    copy: P('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    forward: P('<path d="M14 5l6 6-6 6"/><path d="M20 11H9a5 5 0 0 0-5 5v2"/>'),
    star: P('<path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/>'),
    trash: P('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>'),
    multi: P('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>'),
    quote: P('<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>'),
    edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    undo: P('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>'),
    photo: P('<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10.5" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>'),
    plus: P('<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>'),
    bug: P('<rect x="8" y="8" width="8" height="11" rx="4"/><path d="M9 6l1.5 2M15 6l-1.5 2M4 12h4M16 12h4M5 18l3-2M19 18l-3-2"/>'),
    branch: P('<circle cx="6" cy="5.5" r="2"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7.5v9M18 11c0 4-6 2-12 6"/>'),
    select: P('<path d="M5 6h14M5 12h8M5 18h11"/><path d="M17 10v5"/>'),
    starOn: '<svg viewBox="0 0 24 24" style="fill:#fff"><path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    other: P('<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>')
  };
  function iconFor(label) {
    if (/复制/.test(label)) return ICON.copy;
    if (/转发/.test(label)) return ICON.forward;
    if (/取消收藏/.test(label)) return ICON.starOn;
    if (/收藏/.test(label)) return ICON.star;
    if (/删除/.test(label)) return ICON.trash;
    if (/多选/.test(label)) return ICON.multi;
    if (/选字/.test(label)) return ICON.select;
    if (/引用/.test(label)) return ICON.quote;
    if (/编辑/.test(label)) return ICON.edit;
    if (/撤回/.test(label)) return ICON.undo;
    if (/照片/.test(label)) return ICON.photo;
    if (/新增/.test(label)) return ICON.plus;
    if (/调试/.test(label)) return ICON.bug;
    if (/分支/.test(label)) return ICON.branch;
    return ICON.other;
  }
  function shortLabel(l) { return l === '从这里创建分支' ? '建分支' : l; }

  function setMsMode(m) { var bar = document.getElementById('multi-select-bar'); if (bar) bar.setAttribute('data-ms', m); }
  (function () {
    var ox = window.exitMultiSelectMode;
    if (typeof ox === 'function') window.exitMultiSelectMode = function () { var bar = document.getElementById('multi-select-bar'); if (bar) bar.removeAttribute('data-ms'); return ox.apply(this, arguments); };
  })();
  function plainText(msg) {
    var t = String(msg.content || '');
    var m = t.match(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+)\]$/); if (m) t = m[1];
    return t.replace(/\[发送时间:.*?\]/g, '').trim();
  }
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); return true; } } catch (e) {}
    try { var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;left:-999px;top:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true; } catch (e) {}
    return false;
  }
  function msgOf(id) {
    try { var ch = currentChatType === 'private' ? db.characters.find(function (c) { return c.id === currentChatId; }) : db.groups.find(function (g) { return g.id === currentChatId; }); return ch && ch.history.find(function (m) { return m.id === id; }); } catch (e) { return null; }
  }

  function install() {
    if (typeof window.createContextMenu !== 'function' || window.createContextMenu.__wx) return false;
    var orig = window.createContextMenu;
    window.createContextMenu = function (items, x, y) {
      var wrap = null;
      try { var el = document.elementFromPoint(x, y); wrap = el && el.closest && el.closest('#message-area .message-wrapper'); } catch (e) {}
      if (!wrap) return orig.apply(this, arguments);
      var id = wrap.dataset.id, msg = msgOf(id);
      var has = function (l) { return items.some(function (i) { return i.label === l; }); };
      var list = [];
      var favIt = null; try { favIt = window.__favMenuFor ? window.__favMenuFor(id) : null; } catch (e) {}
      var canCopy = msg && !msg.isWithdrawn && has('引用') && plainText(msg) && !/^\[.*?(的语音|的表情包|发来的照片|转账|礼物)/.test(plainText(msg));
      if (canCopy) list.push({ label: '复制', action: function () { showToast(copyText(plainText(msg)) ? '已复制' : '复制失败'); } });
      if (has('引用') && typeof window.__fwdOpen === 'function') list.push({ label: '转发', action: function () { enterMultiSelectMode(id); setMsMode('fwd'); } });
      items.forEach(function (it) {
        if (it.label === '删除') return;
        if (it.label === '引用' && window.__quoteSelectable && window.__quoteSelectable(id)) { list.push(it); list.push({ label: '选字引用', action: function () { window.__quoteOpenSelect(id); } }); return; }
        if (it.label === '从这里创建分支' || /调试/.test(it.label)) return;
        list.push(it);
      });
      if (favIt) list.push(favIt);
      list.push({ label: '删除', danger: true, action: function () { enterMultiSelectMode(id); setMsMode('del'); } });
      items.forEach(function (it) { if (it.label === '从这里创建分支' || /调试/.test(it.label)) list.push(it); });

      var old = document.querySelector('.context-menu'); if (old) old.remove();
      var menu = document.createElement('div'); menu.className = 'context-menu wx-menu';
      menu.style.visibility = 'hidden';
      var cols = 5;
      menu.style.gridTemplateColumns = 'repeat(' + Math.min(cols, list.length) + ',52px)';
      list.forEach(function (it) {
        var d = document.createElement('div'); d.className = 'wx-it' + (it.danger ? ' danger' : '');
        d.innerHTML = iconFor(it.label) + '<span>' + shortLabel(it.label) + '</span>';
        d.addEventListener('click', function (e) { e.stopPropagation(); menu.remove(); try { it.action(); } catch (er) {} });
        menu.appendChild(d);
      });
      var arrow = document.createElement('div'); arrow.className = 'wx-arrow'; menu.appendChild(arrow);
      document.body.appendChild(menu);

      var anchor = wrap.querySelector('.message-bubble-row .message-bubble, .message-bubble-row, .message-bubble') || wrap;
      var r = anchor.getBoundingClientRect();
      var mw = menu.offsetWidth, mh = menu.offsetHeight, W = window.innerWidth, H = window.innerHeight;
      var topSafe = 64, gap = 10;
      var left = r.left + r.width / 2 - mw / 2; left = Math.max(8, Math.min(W - mw - 8, left));
      var top, above = true;
      if (r.top - mh - gap >= topSafe) top = r.top - mh - gap;
      else if (r.bottom + mh + gap <= H - 8) { top = r.bottom + gap; above = false; }
      else { top = Math.max(topSafe, Math.min(H - mh - 8, y - mh / 2)); arrow.style.display = 'none'; }
      menu.style.left = left + 'px'; menu.style.top = top + 'px';
      var ax = Math.max(14, Math.min(mw - 14, r.left + r.width / 2 - left));
      arrow.style.left = (ax - 6) + 'px';
      if (above) arrow.style.bottom = '-5px'; else arrow.style.top = '-5px';
      menu.style.visibility = 'visible';
      var close = function () { menu.remove(); document.removeEventListener('touchstart', onOut, true); document.removeEventListener('click', onOut, true); };
      var onOut = function (e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('touchstart', onOut, true); document.removeEventListener('click', onOut, true); } };
      setTimeout(function () { document.addEventListener('touchstart', onOut, true); document.addEventListener('click', onOut, true); }, 350);
      var ma = document.getElementById('message-area'); if (ma) ma.addEventListener('scroll', close, { once: true, passive: true });
    };
    window.createContextMenu.__wx = true;
    return true;
  }
  var n = 0, t = setInterval(function () { if (install() || ++n > 60) clearInterval(t); }, 500);

  // ---------- 输入栏贴着键盘 ----------
  var lastKb = 0;
  function barEls() {
    var inp = document.getElementById('message-input');
    var bar = inp ? (inp.closest('.chat-input-container, .chat-input-wrapper, .chat-input-bar, .input-area') || inp.parentElement) : null;
    return { bar: bar, pin: document.getElementById('ext-pinned-panel-bar'), panel: document.getElementById('chat-expansion-panel'), area: document.getElementById('message-area') };
  }
  function curY(el) { var m = /translateY\((-?[\d.]+)px\)/.exec(el.style.transform || ''); return m ? parseFloat(m[1]) : 0; }
  function fix() {
    if (!lastKb) return;
    var act = document.activeElement; if (!act || act.id !== 'message-input') return;
    var e = barEls(); if (!e.bar) return;
    var target = window.innerHeight - lastKb, rb = e.bar.getBoundingClientRect().bottom;
    var dy = target - rb;
    if (Math.abs(dy) < 3 || Math.abs(dy) > 120) return;
    [e.bar, e.pin, e.panel].forEach(function (el) { if (el) { el.style.transform = 'translateY(' + (curY(el) + dy) + 'px)'; } });
    if (e.area) { e.area.style.paddingBottom = ((parseFloat(e.area.style.paddingBottom) || 12) - dy) + 'px'; e.area.scrollTop = e.area.scrollHeight; }
  }
  function schedule(h) { return; lastKb = h || lastKb; [120, 420, 800].forEach(function (d) { setTimeout(fix, d); }); }
  var kn = 0, kt = setInterval(function () {
    var k = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Keyboard;
    if (k && typeof k.addListener === 'function') {
      clearInterval(kt);
      k.addListener('keyboardWillShow', function (i) { schedule(i && i.keyboardHeight); });
      k.addListener('keyboardDidShow', function (i) { schedule(i && i.keyboardHeight); });
      k.addListener('keyboardWillHide', function () { lastKb = 0; });
    } else if (++kn > 20) clearInterval(kt);
  }, 500);
})();

// ============================================================
// 微信式引用：选几个字引用、引用框样式、AI 知道原话和片段
// ============================================================
(function () {
  if (window.__quoteV1) return;
  window.__quoteV1 = true;
  var css = document.createElement('style');
  css.textContent =
    '#reply-preview-bar{margin:0 12px 6px!important;padding:7px 10px!important;background:#e9e9e9!important;border:0!important;border-radius:8px!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' +
    '#reply-preview-bar .reply-preview-content{border-left:0!important;padding-left:0!important}#reply-preview-bar .reply-preview-name,#reply-preview-bar .reply-preview-text{display:none!important}' +
    '#reply-preview-bar .qb{font-size:14px;color:#666;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-all}' +
    '.qb-img{height:36px;max-width:64px;object-fit:cover;border-radius:3px;vertical-align:middle}' +
    '.qd-img{height:18px;max-width:30px;object-fit:cover;border-radius:2px;vertical-align:middle}' +
    '.q-file{display:inline-flex;align-items:center;gap:4px;vertical-align:middle}.q-file svg{width:18px;height:18px}' +
    '.qf{display:inline-block;width:.55em;overflow:hidden;vertical-align:bottom;opacity:.5;-webkit-mask-image:linear-gradient(90deg,#000,transparent);mask-image:linear-gradient(90deg,#000,transparent)}' +
    '#cancel-reply-btn{width:20px!important;height:20px!important;min-width:20px;border-radius:50%!important;background:#aaa!important;color:#fff!important;font-size:14px!important;line-height:20px!important;padding:0!important;flex:none}' +
    '#qsel{position:fixed;inset:0;z-index:100003;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}' +
    '#qsel .qs-sheet{width:100%;max-width:520px;background:#fff;border-radius:16px 16px 0 0;padding:14px 16px calc(14px + env(safe-area-inset-bottom));box-sizing:border-box}' +
    '#qsel .qs-h{text-align:center;font-weight:700;margin-bottom:4px}#qsel .qs-t{text-align:center;color:#999;font-size:12px;margin-bottom:10px}' +
    '#qsel .qs-body{max-height:42vh;overflow:auto;font-size:17px;line-height:1.7;word-break:break-all;background:#f6f6f6;border-radius:10px;padding:10px 12px;-webkit-user-select:none;user-select:none}' +
    '#qsel .qs-body span.on{background:#cfe5ff;border-radius:2px}' +
    '#qsel .qs-btns{display:flex;gap:10px;margin-top:12px}#qsel .qs-btns button{flex:1;padding:11px;border-radius:10px;border:0;font-size:15px;background:#eee;color:#222}#qsel .qs-btns .ok{background:#222;color:#fff}#qsel .qs-btns .ok:disabled{opacity:.35}';
  document.head.appendChild(css);

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function curChat() { try { return currentChatType === 'private' ? db.characters.find(function (c) { return c.id === currentChatId; }) : db.groups.find(function (g) { return g.id === currentChatId; }); } catch (e) { return null; } }
  function msgIn(chat, id) { return chat && (chat.history || []).find(function (m) { return m.id === id; }); }
  function unwrap(t) { var m = String(t || '').trim().match(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+)\]$/); return (m ? m[1] : String(t || '')).replace(/\[发送时间:.*?\]/g, '').trim(); }
  function describe(chat, msg) {
    if (msg.fileCard) return { kind: 'file', text: '[檔案] ' + (msg.fileCard.name || ''), name: msg.fileCard.name || '' };
    var it = null;
    try { if (window.__fwdToItem) it = window.__fwdToItem(chat, msg); } catch (e) {}
    if (!it) it = { kind: 'text', text: unwrap(msg.content) };
    if (it.kind === 'text' && /^\[|^<[^>]+转发的聊天记录>/.test(String(msg.content || '').trim()) && it.text !== unwrap(msg.content)) it.kind = 'other';
    return it;
  }
  window.__quoteSelectable = function (id) {
    var ch = curChat(), m = msgIn(ch, id); if (!m || m.isWithdrawn) return false;
    var d = describe(ch, m); var t = unwrap(m.content);
    return d.kind === 'text' && !/^\[/.test(t) && !m.forwardCard && !m.vote && !m.qn && t.length >= 2;
  };
  function fileIconHtml(id) {
    var el = document.querySelector('#message-area .message-wrapper[data-id="' + id + '"] .wx-file-icon');
    return '<span class="q-file">' + (el ? el.innerHTML : '<svg viewBox="0 0 24 24" fill="none" stroke="#4a90e2" stroke-width="1.8"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>') + '</span>';
  }
  // 生成引用内容（输入栏和气泡共用）：thumb = 缩略图 class
  function bodyHtml(chat, q, imgCls) {
    var orig = q.messageId ? msgIn(chat, q.messageId) : null;
    if (q.part) {
      var full = q.full || '', after = (q.pe != null && q.pe < Array.from(full).length) ? Array.from(full)[q.pe] : '';
      return esc(q.part) + (after ? '<span class="qf">' + esc(after) + '</span>' : '');
    }
    if (orig) {
      var d = describe(chat, orig);
      if ((d.kind === 'sticker' || d.kind === 'image') && d.img) return '<img class="' + imgCls + '" src="' + esc(d.img) + '">';
      if (d.kind === 'file') return '[檔案] ' + fileIconHtml(orig.id);
      if (d.kind === 'forward' || orig.forwardCard) return '[聊天记录]';
      if (d.kind !== 'text') return esc(d.text);
    }
    return esc(q.content);
  }

  // ---------- 输入栏上的引用框 ----------
  function paintBar() {
    var bar = document.getElementById('reply-preview-bar'); if (!bar || typeof currentQuoteInfo === 'undefined' || !currentQuoteInfo) return;
    var box = bar.querySelector('.reply-preview-content'); if (!box) return;
    var chat = curChat(), q = currentQuoteInfo;
    var old = box.querySelector('.qb'); if (old) old.remove();
    var qb = document.createElement('div'); qb.className = 'qb';
    qb.innerHTML = esc(q.senderName) + '：' + bodyHtml(chat, { messageId: q.id, part: q.part, full: q.full, pe: q.pe, content: q.content }, 'qb-img');
    box.appendChild(qb);
  }
  var oq = window.startQuoteReply;
  if (typeof oq === 'function') {
    window.startQuoteReply = function (id, opt) {
      oq.call(this, id);
      try {
        var chat = curChat(), m = msgIn(chat, id); if (!m || !currentQuoteInfo) return;
        var d = describe(chat, m);
        if (d.kind === 'file') currentQuoteInfo.content = '[文件：' + (d.name || '') + ']';
        else if (m.forwardCard || d.kind === 'forward') currentQuoteInfo.content = '[聊天记录]';
        else if (d.kind === 'image') currentQuoteInfo.content = '[图片]';
        if (opt && opt.part) { currentQuoteInfo.part = opt.part; currentQuoteInfo.pe = opt.pe; currentQuoteInfo.content = opt.part.slice(0, 200); }
        currentQuoteInfo.full = unwrap(m.content).slice(0, 600);
        currentQuoteInfo.kind = d.kind;
        paintBar();
      } catch (e) {}
    };
  }
  // 发送时把片段信息一起存进消息
  var oa = window.addMessageBubble;
  if (typeof oa === 'function') {
    window.addMessageBubble = function (message) {
      try {
        if (message && message.role === 'user' && message.quote && typeof currentQuoteInfo !== 'undefined' && currentQuoteInfo && currentQuoteInfo.id === message.quote.messageId && message.quote.full == null) {
          message.quote.full = currentQuoteInfo.full || ''; message.quote.kind = currentQuoteInfo.kind || 'text';
          if (currentQuoteInfo.part) { message.quote.part = currentQuoteInfo.part; message.quote.pe = currentQuoteInfo.pe; }
        }
      } catch (e) {}
      return oa.apply(this, arguments);
    };
  }

  // ---------- 气泡下面的引用框 ----------
  function hookBubble() {
    if (typeof window.createMessageBubbleElement !== 'function' || window.createMessageBubbleElement.__qHook) return false;
    var orig = window.createMessageBubbleElement;
    window.createMessageBubbleElement = function (message) {
      var w = orig.apply(this, arguments);
      try {
        if (w && message && message.quote) {
          var qd = w.querySelector('.quoted-message'), chat = curChat();
          if (qd && chat && !qd.dataset.qv) {
            qd.dataset.qv = '1';
            var nm = (qd.querySelector('.quoted-sender') || {}).textContent || '';
            nm = nm.replace(/^回复\s*/, '');
            qd.innerHTML = '<span class="quoted-sender">' + esc(nm) + '</span><span class="quoted-text">' + bodyHtml(chat, message.quote, 'qd-img') + '</span>';
          }
        }
      } catch (e) {}
      return w;
    };
    window.createMessageBubbleElement.__qHook = true;
    return true;
  }
  var hn = 0, ht = setInterval(function () { if (hookBubble() || ++hn > 80) clearInterval(ht); }, 400);

  // ---------- 选字引用面板 ----------
  window.__quoteOpenSelect = function (id) {
    var chat = curChat(), m = msgIn(chat, id); if (!m) return;
    var chars = Array.from(unwrap(m.content)); if (!chars.length) return;
    var old = document.getElementById('qsel'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'qsel';
    ov.innerHTML = '<div class="qs-sheet"><div class="qs-h">选择要引用的文字</div><div class="qs-t">点一下起点，再点一下终点</div><div class="qs-body"></div><div class="qs-btns"><button type="button" class="cc">取消</button><button type="button" class="all">全选</button><button type="button" class="ok" disabled>引用</button></div></div>';
    var body = ov.querySelector('.qs-body'), a = -1, b = -1, spans = [];
    chars.forEach(function (c, i) { var sp = document.createElement('span'); sp.textContent = c; sp.dataset.i = i; body.appendChild(sp); spans.push(sp); });
    function paint() { var lo = Math.min(a, b), hi = Math.max(a, b); spans.forEach(function (sp, i) { sp.classList.toggle('on', a >= 0 && i >= lo && i <= hi); }); ov.querySelector('.ok').disabled = a < 0; }
    body.addEventListener('click', function (e) {
      var sp = e.target.closest('span'); if (!sp || !body.contains(sp)) return; var i = +sp.dataset.i;
      if (a < 0 || (a >= 0 && b !== a)) { a = i; b = i; } else { b = i; }
      paint();
    });
    ov.querySelector('.cc').addEventListener('click', function () { ov.remove(); });
    ov.querySelector('.all').addEventListener('click', function () { a = 0; b = chars.length - 1; paint(); });
    ov.querySelector('.ok').addEventListener('click', function () {
      var lo = Math.min(a, b), hi = Math.max(a, b); ov.remove();
      window.startQuoteReply(id, { part: chars.slice(lo, hi + 1).join(''), pe: hi + 1 });
    });
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  };

  // ---------- 给 AI 的提示：原话 + 选中的片段 + 离现在多久 ----------
  window.__quoteFull = function (chat, msg) { var q = msg.quote || {}; return q.full ? q.full : q.content; };
  window.__quoteNote = function (chat, msg) {
    try {
      var q = msg.quote || {}, note = '';
      if (q.part) note += '\n[system: 用户引用这句话时，只特别圈选了其中的片段“' + q.part + '”，整句原话是“' + (q.full || q.content) + '”。请主要针对这个片段回应，同时你清楚整句话原本的意思。]';
      var hist = chat.history || [], oi = q.messageId ? hist.findIndex(function (m) { return m.id === q.messageId; }) : -1, ci = hist.indexOf(msg);
      if (oi >= 0 && ci >= 0) {
        note += (ci - oi > 40)
          ? '\n[system: 被引用的这句话是较早之前的消息，你不一定记得自己说过，但现在能看到原文，按内容自然回应即可。]'
          : '\n[system: 被引用的是最近几轮里的话，你应该记得。]';
      }
      return note;
    } catch (e) { return ''; }
  };
})();

// ============================================================
// 长按引用框 → 「定位到原文位置」
// ============================================================
(function () {
  if (window.__quoteLocV1) return;
  window.__quoteLocV1 = true;
  var css = document.createElement('style');
  css.textContent =
    '#q-loc{position:fixed;z-index:100004;background:#f7f7f7;color:#111;border-radius:12px;padding:14px 22px;font-size:16px;box-shadow:0 6px 22px rgba(0,0,0,.18);white-space:nowrap}' +
    '#q-loc .qa{position:absolute;bottom:-6px;width:12px;height:12px;background:#f7f7f7;transform:rotate(45deg);border-radius:2px}' +
    '@keyframes qflash{0%,55%{background:rgba(128,128,128,.16)}100%{background:transparent}}' +
    '.message-wrapper.q-flash{animation:qflash 2.2s ease-out;border-radius:10px}';
  document.head.appendChild(css);
  function curChat() { try { return currentChatType === 'private' ? db.characters.find(function (c) { return c.id === currentChatId; }) : db.groups.find(function (g) { return g.id === currentChatId; }); } catch (e) { return null; } }
  function plain(m) { var t = String(m.content || '').trim().match(/^\[[^\[\]：:]+?的消息[：:]\s*([\s\S]+)\]$/); return t ? t[1] : String(m.content || ''); }
  function targetId(wrap) {
    var chat = curChat(); if (!chat) return null;
    var me = (chat.history || []).find(function (m) { return m.id === wrap.dataset.id; }); if (!me || !me.quote) return null;
    var q = me.quote;
    if (q.messageId && (chat.history || []).some(function (m) { return m.id === q.messageId; })) return q.messageId;
    var key = String(q.full || q.content || '').replace(/\s+/g, ''); if (key.length < 2) return null;
    var idx = chat.history.indexOf(me), found = null;
    for (var i = idx - 1; i >= 0; i--) { if (plain(chat.history[i]).replace(/\s+/g, '').indexOf(key) >= 0) { found = chat.history[i].id; break; } }
    return found;
  }
  function locate(id, tries) {
    var area = document.getElementById('message-area'); if (!area) return;
    var chat = curChat(); tries = tries || 0;
    var idx = chat && chat.history ? chat.history.findIndex(function (m) { return m.id === id; }) : -1;
    if (idx < 0) { if (tries < 6) return setTimeout(function () { locate(id, tries + 1); }, 300); if (typeof showToast === 'function') showToast('找不到原文'); return; }
    function find(i) { return area.querySelector('.message-wrapper[data-id="' + chat.history[i].id + '"]'); }
    var size = (typeof MESSAGES_PER_PAGE !== 'undefined') ? MESSAGES_PER_PAGE : 20;
    var need = Math.ceil((chat.history.length - idx) / size);
    try { var g = 0; while (currentPage < need && g++ < 400) { currentPage++; renderMessages(true, false); } } catch (e) {}
    var el = find(idx);
    if (!el) {            // 这条本身不显示（系统消息等）：定位到最近的可见消息
      for (var d = 1; d < 40 && !el; d++) { if (idx + d < chat.history.length) el = find(idx + d); if (!el && idx - d >= 0) el = find(idx - d); }
    }
    if (!el) { if (tries < 6) return setTimeout(function () { locate(id, tries + 1); }, 300); if (typeof showToast === 'function') showToast('找不到原文'); return; }
    area.style.scrollBehavior = 'auto';
    el.scrollIntoView({ block: 'center' });
    setTimeout(function () { area.style.scrollBehavior = ''; }, 50);
    el.classList.remove('q-flash'); void el.offsetWidth; el.classList.add('q-flash');
    setTimeout(function () { el.classList.remove('q-flash'); }, 2400);
  }
  window.__locateMsg = locate;
  function closePop() { var o = document.getElementById('q-loc'); if (o) o.remove(); }
  function show(qd, x) {
    closePop();
    var wrap = qd.closest('.message-wrapper'); if (!wrap) return;
    var id = targetId(wrap);
    var pop = document.createElement('div'); pop.id = 'q-loc'; pop.innerHTML = '定位到原文位置<div class="qa"></div>';
    document.body.appendChild(pop);
    var r = qd.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2));
    pop.style.left = left + 'px'; pop.style.top = Math.max(8, r.top - h - 10) + 'px';
    pop.querySelector('.qa').style.left = Math.max(10, Math.min(w - 22, x - left - 6)) + 'px';
    pop.addEventListener('click', function (e) { e.stopPropagation(); closePop(); if (id) locate(id); else if (typeof showToast === 'function') showToast('找不到原文'); });
    setTimeout(function () {
      var off = function (e) { if (!pop.contains(e.target)) { closePop(); document.removeEventListener('touchstart', off, true); document.removeEventListener('click', off, true); } };
      document.addEventListener('touchstart', off, true); document.addEventListener('click', off, true);
    }, 300);
  }
  var timer = null, fired = false, sx = 0, sy = 0;
  function bind() {
    var area = document.getElementById('message-area'); if (!area || area.__qlBound) return !!area;
    area.__qlBound = true;
    area.addEventListener('touchstart', function (e) {
      fired = false; var qd = e.target.closest && e.target.closest('.quoted-message'); if (!qd) return;
      e.stopPropagation(); var t = e.touches[0]; sx = t.clientX; sy = t.clientY;
      clearTimeout(timer);
      timer = setTimeout(function () { fired = true; show(qd, sx); }, 450);
    }, true);
    area.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (Math.abs(t.clientX - sx) > 8 || Math.abs(t.clientY - sy) > 8) clearTimeout(timer); }, true);
    area.addEventListener('touchend', function (e) { clearTimeout(timer); if (fired) { e.preventDefault(); setTimeout(function () { fired = false; }, 400); } }, true);
    area.addEventListener('contextmenu', function (e) {
      var qd = e.target.closest && e.target.closest('.quoted-message'); if (!qd) return;
      e.preventDefault(); e.stopPropagation(); show(qd, e.clientX);
    }, true);
    area.addEventListener('click', function (e) { if (fired && e.target.closest && e.target.closest('.quoted-message')) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
    return true;
  }
  var n = 0, t = setInterval(function () { bind(); if (++n > 200) clearInterval(t); }, 1000);
})();

// ============================================================
// 收藏（来自 qzz）：Menu 里的收藏页 + 长按菜单「收藏」（可多选）+ 分享卡片
// ============================================================
(function () {
  if (window.__favV1) return;
  window.__favV1 = true;
  var FAV_HTML = "<div id=\"favorites-screen\" class=\"screen\">\n    <header class=\"fvx-hd\">\n        <button class=\"fvx-back\" id=\"fav-cancel-btn\" type=\"button\" aria-label=\"返回\"><svg viewBox=\"0 0 24 24\" width=\"24\" height=\"24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 5l-7 7 7 7\"/></svg></button>\n        <h1>收藏</h1>\n        <button class=\"fvx-hd-r\" id=\"fav-add-btn\" type=\"button\" aria-label=\"添加\"><svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9.2\"/><path d=\"M12 7.6v8.8M7.6 12h8.8\"/></svg></button>\n    </header>\n    <div class=\"fvx-search\">\n        <svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"M21 21l-4.3-4.3\"/></svg>\n        <input type=\"text\" id=\"fav-search-input\" autocomplete=\"off\" placeholder=\"搜索\">\n        <button type=\"button\" id=\"fav-search-clear\" aria-label=\"清除\">&times;</button>\n    </div>\n    <div class=\"fvx-tabs\" id=\"fav-kind-tabs\">\n        <button type=\"button\" class=\"fav-tab\" data-k=\"photo\">图片与视频</button>\n        <button type=\"button\" class=\"fav-tab\" data-k=\"file\">文件</button>\n        <button type=\"button\" class=\"fav-tab\" data-k=\"chat\">聊天记录</button>\n        <button type=\"button\" class=\"fav-tab\" data-k=\"voice\">语音</button>\n        <button type=\"button\" class=\"fvx-morebtn\" id=\"fav-more-btn\" aria-label=\"展开\"><svg viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 9l6 6 6-6\"/></svg></button>\n    </div>\n    <div class=\"fvx-panel-mask\" id=\"fav-panel-mask\"></div><div class=\"fvx-panel\" id=\"fav-panel\"></div>\n    <main class=\"fvx-results\" id=\"fav-results-container\"></main>\n</div>";
  var css = document.createElement('style');
  css.textContent =
    '#multi-select-bar #fav-btn{display:none!important}' +
    '#multi-select-bar[data-ms=fav] #fav-btn{display:flex!important}' +
    '#multi-select-bar[data-ms=fav] #fwd-btn,#multi-select-bar[data-ms=fav] #delete-selected-btn{display:none!important}';
  document.head.appendChild(css);

  function curChat() { try { return currentChatType === 'private' ? db.characters.find(function (c) { return c.id === currentChatId; }) : db.groups.find(function (g) { return g.id === currentChatId; }); } catch (e) { return null; } }

  window.__favMenuFor = function (id) {
    if (typeof window.favMenuItems !== 'function') return null;
    var chat = curChat(); if (!chat) return null;
    var msg = (chat.history || []).find(function (m) { return m.id === id; }); if (!msg) return null;
    var arr = window.favMenuItems(chat, msg); if (!arr || !arr.length) return null;
    var it = arr[0];
    if (it.label === '收藏') return { label: '收藏', action: function () { enterMultiSelectMode(id); var b = document.getElementById('multi-select-bar'); if (b) b.setAttribute('data-ms', 'fav'); } };
    return { label: it.label, action: it.action };
  };

  function boot() {
    var more = document.getElementById('more-screen');
    if (more && !document.getElementById('favorites-screen')) {
      var box = document.createElement('div'); box.innerHTML = FAV_HTML;
      var scr = box.firstElementChild; if (scr) more.parentNode.insertBefore(scr, more.nextSibling);
    }
    if (document.getElementById('favorites-screen') && window.FavoritesSystem) { try { window.FavoritesSystem.init(); } catch (e) {} return true; }
    return false;
  }
  var bn = 0, bt = setInterval(function () { if (boot() || ++bn > 120) clearInterval(bt); }, 500);

  // Menu 里的「收藏」入口
  document.addEventListener('click', function (e) {
    var it = e.target.closest && e.target.closest('.menu-item[data-action="star"]'); if (!it) return;
    if (!window.FavoritesSystem) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    boot(); window.FavoritesSystem.open();
  }, true);

  // 收藏页点一条 → 跳到聊天里的原文
  function ensureJump() {
    var S = window.SearchSystem; if (!S) return false;
    if (typeof S.jumpToMessage !== 'function') S.jumpToMessage = function (chatId, type, msgId) {
      try { openChatRoom(chatId, type); } catch (e) {}
      setTimeout(function () { if (window.__locateMsg) window.__locateMsg(msgId); }, 700);
    };
    return true;
  }
  var jn = 0, jt = setInterval(function () { if (ensureJump() || ++jn > 60) clearInterval(jt); }, 500);

  // 多选底栏的「收藏」按钮
  setInterval(function () {
    var fb = document.getElementById('fwd-btn'); if (!fb || document.getElementById('fav-btn')) return;
    var b = document.createElement('button'); b.id = 'fav-btn'; b.type = 'button'; b.className = 'msb';
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg><span>收藏</span>';
    b.addEventListener('click', function () { if (window.FavoritesSystem && window.FavoritesSystem.confirmSelect) window.FavoritesSystem.confirmSelect(); });
    fb.parentNode.insertBefore(b, fb);
  }, 1000);

  // 分享到聊天里的收藏卡片
  function hook() {
    if (typeof window.createMessageBubbleElement !== 'function' || window.createMessageBubbleElement.__favHook) return false;
    var orig = window.createMessageBubbleElement;
    window.createMessageBubbleElement = function (message) {
      var w = orig.apply(this, arguments);
      try {
        if (w && message && message.favCard && Array.isArray(message.favCard.items) && window.FavoritesSystem && window.FavoritesSystem.buildShareCard && !w.querySelector('.fav-share-card')) {
          var bub = w.querySelector('.message-bubble');
          if (bub) bub.parentNode.replaceChild(window.FavoritesSystem.buildShareCard(message), bub);
        }
      } catch (e) {}
      return w;
    };
    window.createMessageBubbleElement.__favHook = true;
    return true;
  }
  var hn = 0, ht = setInterval(function () { if (hook() || ++hn > 80) clearInterval(ht); }, 400);
})();

/* ===== 微信风格搜索页（快速搜索 / 结果分组 / 聊天记录详情） ===== */
;(function () {
  if (window.__wxsV1) return; window.__wxsV1 = true;

  var CSS = [
    '#search-history-screen{--wbg:#ededed;--wsec:#fff;--wline:#e5e5e5;--wtx:#1a1a1a;--wsub:#737373;--wmut:#b2b2b2;--wlk:#576b95;--wgr:#06ae56;--wbox:#fff;--wdiv:#c9c9c9;--wchev:#c5c5c7;--wclr:#b2b2b2;--wclrx:#fff;--wtit:#b1b1b1;--wsat:env(safe-area-inset-top,0px);background:var(--wbg)!important;padding:0!important;}',
    '@media (prefers-color-scheme:dark){#search-history-screen{--wbg:#111;--wsec:#191919;--wline:#303030;--wtx:rgba(255,255,255,.8);--wsub:#7f7f7f;--wmut:#5f5f5f;--wlk:#7d90a9;--wgr:#07c160;--wbox:#191919;--wdiv:#343434;--wchev:#5f5f5f;--wclr:#8a8a8a;--wclrx:#191919;--wtit:#b1b1b1}}',
    '.wxs{display:flex;flex-direction:column;flex:1;min-height:0;height:100%;background:var(--wbg);color:var(--wtx);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Helvetica Neue",sans-serif;-webkit-tap-highlight-color:transparent}',
    '.wxs button{font-family:inherit;-webkit-appearance:none;appearance:none}',
    '.wxs-hd{display:flex;align-items:center;flex:none;background:var(--wbg);padding:max(0px,calc(var(--wsat) - 1px)) 0 10px 8px}',
    '.wxs[data-m="r"] .wxs-hd,.wxs[data-m="d"] .wxs-hd{padding-top:calc(var(--wsat) + 5px)}',
    '.wxs-back{display:none;flex:none;width:33px;height:36px;padding:0;border:0;background:none;color:var(--wtx);align-items:center;justify-content:center}',
    '.wxs[data-m="r"] .wxs-back,.wxs[data-m="d"] .wxs-back{display:flex}',
    '.wxs-back svg{width:11px;height:19px}',
    '.wxs-box{flex:1;min-width:0;height:36px;border-radius:6px;background:var(--wbox);display:flex;align-items:center;padding:0 9.7px 0 11px;box-sizing:border-box}',
    '.wxs-box>svg{flex:none;width:16px;height:16px;margin-right:11px;color:var(--wmut)}',
    '.wxs-chip{flex:none;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--wgr);font-size:16px;margin-right:5px}',
    '#search-history-screen .wxs-in{flex:1;min-width:0;width:auto;height:36px;border:0!important;outline:0!important;background:transparent!important;color:var(--wtx)!important;font-size:16px;padding:0!important;margin:0!important;border-radius:0!important;box-shadow:none!important;-webkit-appearance:none;appearance:none}',
    '.wxs-in::placeholder{color:var(--wmut)}',
    '.wxs-clr{display:none;flex:none;width:16px;height:16px;margin-left:8px;padding:0;border:0;border-radius:50%;background:var(--wclr);align-items:center;justify-content:center}',
    '.wxs-clr.on{display:flex}',
    '.wxs-clr svg{width:8px;height:8px}',
    '.wxs-cancel{flex:none;border:0;background:none;color:var(--wlk);font-size:15.8px;height:36px;padding:0 9.7px 0 12px;margin:0;white-space:nowrap}',
    '.wxs-bd{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:env(safe-area-inset-bottom,0px)}',
    '.wxs-grid,.wxs-cell{pointer-events:none!important;-webkit-user-select:none;user-select:none}',
    '.wxs-cell input{display:none!important}',
    '.wxs-qt{text-align:center;font-size:13px;line-height:18px;color:var(--wtit);margin-top:38px}',
    '.wxs-grid{width:300px;margin:14px auto 0;display:flex;flex-wrap:wrap}',
    '.wxs-cell{position:relative;width:100px;height:48px;display:flex;align-items:center;justify-content:center;color:var(--wlk);font-size:14.6px;white-space:nowrap;cursor:pointer}',
    '.wxs-cell:active{opacity:.5}',
    '.wxs-cell::after{content:"";position:absolute;right:0;top:14.5px;height:19px;width:.5px;background:var(--wdiv)}',
    '.wxs-cell:nth-child(3n)::after,.wxs-cell:last-child::after{display:none}',
    '.wxs-cell input{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;border:0;padding:0;margin:0;font-size:16px}',
    '.wxs-sec{background:var(--wsec)}',
    '.wxs-sec.bd{border-top:.5px solid var(--wline);border-bottom:.5px solid var(--wline)}',
    '.wxs-st{height:34px;line-height:38px;padding:0 16px;font-size:12.7px;color:var(--wsub);position:relative;box-sizing:border-box}',
    '.wxs-st::after,.wxs-r::after,.wxs-d::after{content:"";position:absolute;left:16px;right:0;bottom:0;height:.5px;background:var(--wline)}',
    '.wxs-sec.bd .wxs-st{height:42px;line-height:44px}',
    '.wxs-r{position:relative;display:flex;align-items:flex-start;height:83px;padding:0 17px 0 16px;box-sizing:border-box;cursor:pointer}',
    '.wxs-r.one{height:65px}',
    '.wxs-r:active,.wxs-d:active,.wxs-ct:active{background:rgba(128,128,128,.12)}',
    '.wxs-av{flex:none;width:37.5px;height:37.5px;margin-top:11.3px;border-radius:4px;object-fit:cover;background:#d9d9d9;overflow:hidden;display:flex;align-items:center;justify-content:center}',
    '.wxs-av img{width:100%;height:100%;object-fit:cover;display:block}',
    '.wxs-av.fav{background:#07c160;color:#fff}',
    '.wxs-av.fav svg{width:20px;height:20px}',
    '.wxs-tx{flex:1;min-width:0;margin-left:12.6px;padding-top:10px}',
    '.wxs-l1{display:flex;align-items:center;justify-content:space-between}',
    '.wxs-nm{flex:1;min-width:0;font-size:15.6px;line-height:22px;color:var(--wtx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.wxs-tm{flex:none;margin-left:10px;font-size:12.5px;line-height:22px;color:var(--wmut)}',
    '.wxs-pv{font-size:14px;line-height:23px;color:var(--wsub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.wxs-ct2{font-size:13px;line-height:17px;color:var(--wmut)}',
    '.wxs-ct2 b{font-weight:400;color:var(--wgr)}',
    '.wxs-h{color:var(--wgr)}',
    '.wxs-ct{position:relative;display:flex;align-items:center;height:53px;padding:0 17px 0 16px;box-sizing:border-box;background:var(--wsec);cursor:pointer}',
    '.wxs-ct .wxs-av2{flex:none;width:30px;height:30px;border-radius:4px;overflow:hidden;background:#d9d9d9;margin-right:13px}',
    '.wxs-ct .wxs-av2 img{width:100%;height:100%;object-fit:cover;display:block}',
    '.wxs-ct span{flex:1;min-width:0;font-size:15.6px;color:var(--wtx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.wxs-ct svg{flex:none;width:7px;height:12px;color:var(--wchev)}',
    '.wxs-gap{height:6.7px;background:var(--wbg)}',
    '.wxs-d{position:relative;display:flex;align-items:flex-start;height:60.3px;padding:0 17px 0 16px;box-sizing:border-box;cursor:pointer}',
    '.wxs-d::after{left:60px}',
    '.wxs-d .wxs-av2{flex:none;width:30px;height:30px;margin-top:13.3px;border-radius:4px;overflow:hidden;background:#d9d9d9}',
    '.wxs-d .wxs-av2 img{width:100%;height:100%;object-fit:cover;display:block}',
    '.wxs-d .wxs-tx{margin-left:13px;padding-top:13px}',
    '.wxs-d .wxs-nm{font-size:11.5px;line-height:19px;color:var(--wsub)}',
    '.wxs-d .wxs-tm{line-height:19px}',
    '.wxs-d .wxs-pv{font-size:14px;line-height:19px;color:var(--wtx)}',
    '.wxs-empty{text-align:center;color:var(--wmut);font-size:14px;padding-top:64px}',
    '#wxs-sheet{position:fixed;inset:0;z-index:100050;background:rgba(0,0,0,.4);display:flex;align-items:flex-end}',
    '#wxs-sheet .wxs-sh{width:100%;background:#ededed;padding-bottom:env(safe-area-inset-bottom,0px)}',
    '#wxs-sheet button{display:block;width:100%;border:0;background:#fff;color:#1a1a1a;font-size:17px;padding:16px 0;border-bottom:.5px solid #e5e5e5}',
    '#wxs-sheet button.cc{margin-top:8px;border:0}',
    '@media (prefers-color-scheme:dark){#wxs-sheet .wxs-sh{background:#111}#wxs-sheet button{background:#191919;color:rgba(255,255,255,.85);border-color:#303030}}'
  ].join('\n');

  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="7"/><line x1="15.8" y1="15.8" x2="21" y2="21"/></svg>';
  var ICON_BACK = '<svg viewBox="0 0 11 19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9.5 1.5 2 9.5 9.5 17.5"/></svg>';
  var ICON_X = '<svg viewBox="0 0 8 8" fill="none" stroke="var(--wclrx)" stroke-width="1.5" stroke-linecap="round"><line x1="1" y1="1" x2="7" y2="7"/><line x1="7" y1="1" x2="1" y2="7"/></svg>';
  var ICON_CHEV = '<svg viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 1 6 6 1 11"/></svg>';
  var ICON_STAR = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>';

  var CATS = [
    ['日期', 'date'], ['图片与视频', 'img'], ['文件', 'file'],
    ['链接', 'link'], ['音乐与音频', 'voice'], ['交易', 'trade'],
    ['小程序', 'none'], ['视频号', 'none'], ['名片', 'none'],
    ['位置', 'none'], ['笔记', 'none'], ['商品与小店', 'none'],
    ['礼物', 'gift'], ['表情', 'sticker']
  ];

  var S = { kw: '', scope: null, scopeType: null, cat: null, mode: 'q' };
  var root = null, inp = null, bd = null, clr = null, chips = null, timer = null;

  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function p2(n) { return n < 10 ? '0' + n : '' + n; }
  function flat(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); }

  // ---------- 时间 ----------
  function wxTime(ts) {
    var d = new Date(ts), n = new Date();
    var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var n0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    var diff = Math.round((n0 - d0) / 86400000);
    if (diff === 0) return p2(d.getHours()) + ':' + p2(d.getMinutes());
    if (diff === 1) return '昨天';
    if (diff > 1 && diff < 7) return '星期' + '日一二三四五六'.charAt(d.getDay());
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  }
  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }

  // ---------- 文本处理 ----------
  function hl(text, kw) {
    text = String(text == null ? '' : text);
    if (!kw) return esc(text);
    var low = text.toLowerCase(), k = kw.toLowerCase(), out = '', i = 0, j;
    while ((j = low.indexOf(k, i)) >= 0) {
      out += esc(text.slice(i, j)) + '<span class="wxs-h">' + esc(text.slice(j, j + k.length)) + '</span>';
      i = j + k.length;
    }
    return out + esc(text.slice(i));
  }
  function snippet(text, kw) {
    text = flat(text);
    var pre = '';
    if (kw) {
      var i = text.toLowerCase().indexOf(kw.toLowerCase());
      if (i > 10) { text = text.slice(i - 10); pre = '...'; }
    }
    return pre + hl(text, kw).replace(/^\.\.\./, '...');
  }

  function plain(content) {
    var t = String(content || '').trim();
    var m = t.match(/^\[.*?：([\s\S]*)\]$/);
    if (m && m[1]) t = m[1].trim();
    return t.replace(/\[发送时间:.*?\]$/, '').trim();
  }

  // 把一条消息归类：{k, text, pre}
  function classify(msg, statusRe) {
    if (!msg || msg.isThinking) return null;
    if (msg.role === 'system' || msg.isSystem) return null;
    var c = String(msg.content || '').replace(/\[system(?:-display)?:[\s\S]*?\]/g, '').trim();
    if (!c && !msg.fileCard && !msg.forwardCard && !msg.stickerData) return null;
    if (/\[[^\]]*?(?:接收|退回)[^\]]*?的转账\]|\[[^\]]*?更新状态为：[^\]]*?\]|\[[^\]]*?已接收礼物\]|\[[^\]]*?邀请[^\]]*?加入了群聊\]|\[[^\]]*?修改群名为：[^\]]*?\]|的代付请求\]|拍了拍|^<thinking>/.test(c)) return null;
    if (msg.isWithdrawn) {
      var o = plain(msg.originalContent || '');
      if (!o) return null;
      return { k: 'text', text: o, pre: '[已撤回] ' };
    }
    if (msg.fileCard && msg.fileCard.name) return { k: 'file', text: msg.fileCard.name, pre: '[文件] ' };
    if (msg.forwardCard) return { k: 'fwd', text: String(msg.forwardCard.title || '聊天记录'), pre: '[聊天记录] ' };
    if (msg.stickerData || /\[.*?(的表情包|发送的表情包)：.*?\]/.test(c)) return { k: 'sticker', text: '', pre: '[表情]' };
    if (/\[.*?送来的礼物：.*?\]|\[.*?向.*?送来了礼物：.*?\]/.test(c)) return { k: 'gift', text: '', pre: '[礼物]' };
    if (/\[.*?的转账：.*?元.*?\]|\[.*?给你转账：.*?元.*?\]|\[.*?向.*?转账：.*?元.*?\]/.test(c)) return { k: 'trade', text: plain(c), pre: '[转账] ' };
    var vm = c.match(/\[.*?的语音：([\s\S]*?)\]/);
    if (vm) return { k: 'voice', text: flat(vm[1]), pre: '[语音] ' };
    var isImg = /\[.*?发来了一张图片：\]|\[.*?发来的照片\/视频：.*?\]/.test(c) || /^(https?:\/\/[^\s]+\.(?:jpg|jpeg|png|gif|webp|bmp|svg)|data:image\/)/i.test(c) || (msg.parts && msg.parts.some(function (p) { return p && p.type === 'image'; }));
    if (isImg) return { k: 'img', text: '', pre: '[图片]' };
    if ((msg.parts && msg.parts.some(function (p) { return p && p.type === 'html'; })) || /<[a-z][\s\S]*>/i.test(c)) return null;
    if (msg.isStatusUpdate && statusRe) return null;
    var t = c;
    if (statusRe) { try { t = t.replace(statusRe, ''); } catch (e) {} }
    t = plain(t);
    if (!t) return null;
    if (/https?:\/\/\S+/i.test(t)) return { k: 'link', text: t, pre: '' };
    return { k: 'text', text: t, pre: '' };
  }

  // ---------- 搜索 ----------
  function nameOfChat(chat, type) { return type === 'private' ? (chat.remarkName || chat.name || '') : (chat.name || '群聊'); }
  function allChats() {
    var out = [];
    (db.characters || []).forEach(function (c) { out.push({ chat: c, type: 'private' }); });
    (db.groups || []).forEach(function (g) { out.push({ chat: g, type: 'group' }); });
    return out;
  }
  var CATK = { '图片与视频': 'img', '文件': 'file', '链接': 'link', '音乐与音频': 'voice', '交易': 'trade', '礼物': 'gift', '表情': 'sticker' };

  function collect() {
    var kw = S.kw.toLowerCase(), cat = S.cat, groups = [];
    allChats().forEach(function (e) {
      if (S.scope && e.chat.id !== S.scope) return;
      var chat = e.chat; if (!chat.history || !chat.history.length) return;
      var statusRe = null;
      if (e.type === 'private' && chat.statusPanel && chat.statusPanel.regexPattern) { try { statusRe = new RegExp(chat.statusPanel.regexPattern, 'g'); } catch (x) {} }
      var rows = [];
      chat.history.forEach(function (m) {
        var snapRe = statusRe;
        if (m && m.statusSnapshot && m.statusSnapshot.regex) { try { snapRe = new RegExp(m.statusSnapshot.regex, 'g'); } catch (x) {} }
        var info = classify(m, snapRe);
        if (!info) return;
        if (cat) {
          if (cat.k === 'date') { if (dayKey(m.timestamp) !== cat.day) return; }
          else if (info.k !== cat.k) return;
        } else {
          if (info.k === 'sticker' || info.k === 'gift' || info.k === 'img' || info.k === 'trade') return;
        }
        if (kw && (info.text || '').toLowerCase().indexOf(kw) < 0) return;
        rows.push({ msg: m, info: info });
      });
      if (!rows.length) return;
      rows.sort(function (a, b) { return b.msg.timestamp - a.msg.timestamp; });
      groups.push({ chat: chat, type: e.type, name: nameOfChat(chat, e.type), rows: rows, at: rows[0].msg.timestamp });
    });
    groups.sort(function (a, b) { return b.at - a.at; });
    return groups;
  }

  // ---------- 头像 / 名字 ----------
  function senderOf(g, msg) {
    var chat = g.chat;
    if (msg.role === 'user') {
      return { name: chat.myName || (chat.me && chat.me.nickname) || '我', av: g.type === 'private' ? (chat.myAvatar || '') : ((chat.me && chat.me.avatar) || '') };
    }
    if (g.type === 'private') return { name: g.name, av: chat.avatar || '' };
    var mem = (chat.members || []).filter(function (m) { return m.id === msg.senderId; })[0];
    return { name: mem ? (mem.groupNickname || mem.name || '成员') : '成员', av: (mem && mem.avatar) || chat.avatar || '' };
  }
  function img(src) { return src ? '<img src="' + esc(src) + '" alt="" onerror="this.style.display=\'none\'">' : ''; }

  // ---------- 跳转 ----------
  function jump(g, msg) {
    try { if (inp) inp.blur(); } catch (e) {}
    try { if (typeof isInMultiSelectMode !== 'undefined' && isInMultiSelectMode && typeof exitMultiSelectMode === 'function') exitMultiSelectMode(); } catch (e) {}
    try {
      openChat(g); setTimeout(function () { if (window.__locateMsg) window.__locateMsg(msg.id); }, 600);
    } catch (e) {}
  }
  function openChat(g) {
    var err = null;
    try { openChatRoom(g.chat.id, g.type); } catch (e) { err = e; }
    // openChatRoom 在切换页面之前先画消息，画消息出错就会停在半路（白屏）；这里兜底强制切过去
    setTimeout(function () {
      var scr = document.getElementById('chat-room-screen');
      if (!scr || scr.classList.contains('active')) { if (!err) return; }
      try { currentChatId = g.chat.id; currentChatType = g.type; } catch (e) {}
      try { switchScreen('chat-room-screen'); } catch (e) {}
      try { currentPage = 1; renderMessages(false, true); } catch (e2) {
        if (typeof showToast === 'function') showToast('部分消息显示失败：' + String((e2 && e2.message) || e2).slice(0, 40));
      }
    }, 350);
    if (err && typeof console !== 'undefined') console.error(err);
  }

  // ---------- 长按：转发 / 复制 ----------
  function press(el, onLong, onTap) {
    var t = null, lp = false, sx = 0, sy = 0;
    function cancel() { clearTimeout(t); t = null; }
    el.addEventListener('touchstart', function (e) { var p = e.touches[0]; sx = p.clientX; sy = p.clientY; lp = false; cancel(); t = setTimeout(function () { t = null; lp = true; onLong(); }, 450); }, { passive: true });
    el.addEventListener('touchmove', function (e) { var p = e.touches[0]; if (Math.abs(p.clientX - sx) > 8 || Math.abs(p.clientY - sy) > 8) cancel(); }, { passive: true });
    el.addEventListener('touchend', cancel); el.addEventListener('touchcancel', cancel);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.addEventListener('click', function () { if (lp) { lp = false; return; } onTap(); });
  }
  function fwdCardOf(g, msg) {
    var chat = g.chat, item = window.__fwdToItem(chat, msg);
    var myN = chat.myName || '我', shown = chat.remarkName || chat.charNickname || chat.realName || chat.name || 'TA';
    return { title: (msg.role === 'user' ? myN + '与' + shown : shown + '与' + myN) + '的聊天记录', myName: myN, otherName: shown, myAvatar: chat.myAvatar || '', otherAvatar: chat.avatar || '', items: [item] };
  }
  function pickTarget(g, msg) {
    if (g.type !== 'private' || typeof window.__fwdToItem !== 'function' || typeof window.__fwdSendTo !== 'function') { if (typeof showToast === 'function') showToast('转发目前只支持私聊'); return; }
    var card = fwdCardOf(g, msg), chars = (db.characters || []).slice();
    var old = document.getElementById('fwd-pick'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'fwd-pick';
    ov.innerHTML = '<div class="fp-sheet"><div class="fp-h">转发给</div><div class="fp-l">' + chars.map(function (c, i) {
      return '<div class="fp-i" data-i="' + i + '"><img src="' + esc(c.avatar || '') + '"><span>' + esc(c.remarkName || c.name || c.realName || '') + '</span></div>';
    }).join('') + '</div></div>';
    document.body.appendChild(ov);
    ov.style.zIndex = '100060';
    ov.addEventListener('click', async function (e) {
      if (e.target === ov) return ov.remove();
      var row = e.target.closest('.fp-i'); if (!row) return;
      var tg = chars[+row.getAttribute('data-i')]; ov.remove();
      try { await window.__fwdSendTo(tg, card); if (typeof showToast === 'function') showToast('已转发给 ' + (tg.remarkName || tg.name || tg.realName)); } catch (er) {}
    });
  }
  function copyTxt(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); if (typeof showToast === 'function') showToast('已复制'); return; } } catch (e) {}
    try { var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;left:-999px'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); if (typeof showToast === 'function') showToast('已复制'); } catch (e) {}
  }
  function rowMenu(g, msg, info) {
    var old = document.getElementById('wxs-sheet'); if (old) old.remove();
    var m = document.createElement('div'); m.id = 'wxs-sheet';
    m.innerHTML = '<div class="wxs-sh"><button type="button" data-a="fwd">转发</button>' + (info.text ? '<button type="button" data-a="copy">复制</button>' : '') + '<button type="button" data-a="cc" class="cc">取消</button></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) {
      if (e.target === m) { m.remove(); return; }
      var b = e.target.closest('button[data-a]'); if (!b) return; var a = b.getAttribute('data-a'); m.remove();
      if (a === 'fwd') pickTarget(g, msg); else if (a === 'copy') copyTxt(info.text);
    });
  }

  // ---------- 渲染 ----------
  function setMode(m) { S.mode = m; if (root) root.setAttribute('data-m', m); }

  function paintChips() {
    chips.innerHTML = '';
    var names = [];
    if (S.scope) {
      var f = allChats().filter(function (e) { return e.chat.id === S.scope; })[0];
      if (f) names.push(nameOfChat(f.chat, f.type));
    }
    if (S.cat) names.push(S.cat.label);
    names.forEach(function (n) { var s = document.createElement('span'); s.className = 'wxs-chip'; s.textContent = n; chips.appendChild(s); });
    inp.placeholder = names.length ? '' : '搜索';
    clr.classList.toggle('on', !!(inp.value || names.length));
  }

  function renderQuick() {
    setMode('q');
    var h = ['<div class="wxs-qt">快速搜索聊天内容</div><div class="wxs-grid">'];
    CATS.forEach(function (c, i) { h.push('<div class="wxs-cell">' + c[0] + '</div>'); });
    h.push('</div>');
    bd.innerHTML = h.join('');
  }

  function emptyHtml() { return '<div class="wxs-empty">无搜索结果</div>'; }

  function rowHtml(g) {
    var n = g.rows.length, top = g.rows[0];
    var pv = (top.info.pre || '') + (top.info.text || '');
    var pvh = top.info.text ? esc(top.info.pre || '') + snippet(top.info.text, S.kw) : esc(top.info.pre || '');
    var h = '<div class="wxs-r' + (n > 1 ? '' : ' one') + '">' +
      '<div class="wxs-av">' + img(g.chat.avatar) + '</div>' +
      '<div class="wxs-tx"><div class="wxs-l1"><div class="wxs-nm">' + hl(g.name, S.kw) + '</div><div class="wxs-tm">' + esc(wxTime(top.msg.timestamp)) + '</div></div>' +
      '<div class="wxs-pv">' + pvh + '</div>' +
      (n > 1 ? '<div class="wxs-ct2">共 <b>' + n + '</b> 则相关聊天记录</div>' : '') + '</div></div>';
    return h;
  }

  function favRows() {
    if (!S.kw || S.scope || S.cat || !window.FavoritesSystem || !window.FavoritesSystem.searchRows) return [];
    try { return window.FavoritesSystem.searchRows(S.kw) || []; } catch (e) { return []; }
  }

  function renderResults(groups) {
    setMode('r');
    var favs = favRows();
    if (!groups.length && !favs.length) { bd.innerHTML = emptyHtml(); return; }
    var h = [];
    if (groups.length) {
      h.push('<div class="wxs-sec"><div class="wxs-st">聊天记录</div>');
      groups.forEach(function (g, i) { h.push(rowHtml(g).replace('<div class="wxs-r', '<div data-g="' + i + '" class="wxs-r')); });
      h.push('</div>');
    }
    if (favs.length) {
      h.push('<div class="wxs-sec" style="margin-top:' + (groups.length ? 8 : 0) + 'px"><div class="wxs-st">收藏</div>');
      favs.forEach(function (f, i) {
        h.push('<div data-f="' + i + '" class="wxs-r"><div class="wxs-av fav">' + ICON_STAR + '</div><div class="wxs-tx"><div class="wxs-l1"><div class="wxs-nm">' + hl(f.title, S.kw) + '</div><div class="wxs-tm">' + esc(wxTime(f.at)) + '</div></div><div class="wxs-pv">' + snippet(f.text, S.kw) + '</div></div></div>');
      });
      h.push('</div>');
    }
    bd.innerHTML = h.join('');
    [].forEach.call(bd.querySelectorAll('[data-g]'), function (el) {
      var g = groups[+el.getAttribute('data-g')];
      press(el, function () { if (g.rows.length === 1) rowMenu(g, g.rows[0].msg, g.rows[0].info); }, function () {
        if (g.rows.length === 1) { jump(g, g.rows[0].msg); return; }
        S.scope = g.chat.id; S.scopeType = g.type; refresh();
      });
    });
    [].forEach.call(bd.querySelectorAll('[data-f]'), function (el) {
      el.addEventListener('click', function () {
        var f = favs[+el.getAttribute('data-f')];
        try { window.FavoritesSystem.openDetail(f.coll); } catch (e) {}
      });
    });
  }

  function renderDetail(groups) {
    setMode('d');
    var g = groups[0];
    if (!g) {
      var f = allChats().filter(function (e) { return e.chat.id === S.scope; })[0];
      bd.innerHTML = emptyHtml(); return;
    }
    var h = ['<div class="wxs-ct" id="wxs-ct"><div class="wxs-av2">' + img(g.chat.avatar) + '</div><span>' + esc(g.name) + '</span>' + ICON_CHEV + '</div>',
      '<div class="wxs-gap"></div><div class="wxs-sec bd"><div class="wxs-st">相关聊天记录</div>'];
    g.rows.forEach(function (r, i) {
      var s = senderOf(g, r.msg);
      var body = r.info.text ? esc(r.info.pre || '') + snippet(r.info.text, S.kw) : esc(r.info.pre || '');
      h.push('<div class="wxs-d" data-i="' + i + '"><div class="wxs-av2">' + img(s.av) + '</div><div class="wxs-tx"><div class="wxs-l1"><div class="wxs-nm">' + esc(s.name) + '</div><div class="wxs-tm">' + esc(wxTime(r.msg.timestamp)) + '</div></div><div class="wxs-pv">' + body + '</div></div></div>');
    });
    h.push('</div>');
    bd.innerHTML = h.join('');
    bd.querySelector('#wxs-ct').addEventListener('click', function () { openChat(g); });
    [].forEach.call(bd.querySelectorAll('.wxs-d'), function (el) {
      var r = g.rows[+el.getAttribute('data-i')];
      press(el, function () { rowMenu(g, r.msg, r.info); }, function () { jump(g, r.msg); });
    });
  }

  function refresh() {
    paintChips();
    if (!S.kw && !S.cat) { S.scope = null; paintChips(); renderQuick(); bd.scrollTop = 0; return; }
    var groups = collect();
    if (S.scope) renderDetail(groups); else renderResults(groups);
    bd.scrollTop = 0;
  }

  // ---------- 构建 ----------
  function build() {
    var scr = document.getElementById('search-history-screen');
    if (!scr || !window.SearchSystem) return false;
    if (!document.getElementById('wxs-style')) {
      var st = document.createElement('style'); st.id = 'wxs-style'; st.textContent = CSS; document.head.appendChild(st);
    }
    scr.innerHTML = '<div class="wxs" data-m="q"><div class="wxs-hd"><button type="button" class="wxs-back" id="wxs-back">' + ICON_BACK + '</button>' +
      '<div class="wxs-box">' + ICON_SEARCH + '<span id="wxs-chips" style="display:contents"></span><input class="wxs-in" id="search-history-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="搜索">' +
      '<button type="button" class="wxs-clr" id="wxs-clr">' + ICON_X + '</button></div>' +
      '<button type="button" class="wxs-cancel" id="search-cancel-btn">取消</button></div>' +
      '<div class="wxs-bd" id="search-results-container"></div></div>';
    root = scr.querySelector('.wxs'); inp = scr.querySelector('#search-history-input'); bd = scr.querySelector('#search-results-container');
    clr = scr.querySelector('#wxs-clr'); chips = scr.querySelector('#wxs-chips');

    inp.addEventListener('input', function () {
      S.kw = inp.value.trim();
      clearTimeout(timer); timer = setTimeout(refresh, 120);
      paintChips();
    });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { clearTimeout(timer); S.kw = inp.value.trim(); refresh(); inp.blur(); }
      else if (e.key === 'Backspace' && !inp.value) {
        if (S.scope) { S.scope = null; refresh(); }
        else if (S.cat) { S.cat = null; refresh(); }
      }
    });
    clr.addEventListener('click', function () { inp.value = ''; S.kw = ''; S.scope = null; S.cat = null; refresh(); inp.focus(); });
    scr.querySelector('#wxs-back').addEventListener('click', function () {
      if (S.scope) { S.scope = null; refresh(); }
      else { inp.value = ''; S.kw = ''; S.cat = null; refresh(); }
    });
    scr.querySelector('#search-cancel-btn').addEventListener('click', function () { window.SearchSystem.closeSearchScreen(); });
    bd.addEventListener('scroll', function () { if (document.activeElement === inp) inp.blur(); }, { passive: true });

    var SS = window.SearchSystem;
    SS.init = function () {};
    SS.open = function () {
      S.kw = ''; S.scope = null; S.cat = null; inp.value = '';
      refresh();
      switchScreen('search-history-screen');
      setTimeout(function () { try { inp.focus(); } catch (e) {} }, 120);
    };
    SS.closeSearchScreen = function () { try { inp.blur(); } catch (e) {} switchScreen('more-screen'); };
    SS.performSearch = function (kw) { inp.value = kw || ''; S.kw = flat(kw); refresh(); };
    refresh();
    return true;
  }
  var n = 0, t = setInterval(function () { if (build() || ++n > 80) clearInterval(t); }, 250);
})();

// ============================================================
// 兼容自定义 CSS：底栏「发现」按钮在运行时被改成 data-target="uwu-community-screen"，
// 而主题里写的是 [data-target="phone-screen"]，导致图标/文字/顺序全部失效。
// 这里把含 nav-item + phone-screen 的规则复制一份给新的 target。
// ============================================================
(function () {
  if (window.__navCssFixV1) return;
  window.__navCssFixV1 = true;
  var RE = /\[data-target=(["'])phone-screen\1\]/g, NEW = '[data-target="uwu-community-screen"]';
  var seen = new WeakMap();
  function collect(rules, out) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      try {
        if (r.type === 1) { var t = r.cssText; if (t.indexOf('nav-item') >= 0 && t.indexOf('phone-screen') >= 0 && t.indexOf('uwu-community-screen') < 0) { var s = r.selectorText || ''; if (RE.test(s)) { RE.lastIndex = 0; out.push(t.replace(RE, NEW)); } RE.lastIndex = 0; } }
        else if (r.cssRules && r.cssRules.length && r.type !== 1) { var sub = []; collect(r.cssRules, sub); if (sub.length && r.conditionText !== undefined) out.push('@media ' + r.conditionText + '{' + sub.join('\n') + '}'); else sub.forEach(function (x) { out.push(x); }); }
      } catch (e) {}
    }
  }
  function run() {
    var sheets = document.styleSheets;
    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i], rules;
      try { rules = sh.cssRules; } catch (e) { continue; }
      if (!rules) continue;
      var len = rules.length, prev = seen.get(sh);
      if (prev === len) continue;
      var out = []; collect(rules, out);
      seen.set(sh, len);
      out.forEach(function (t) { try { sh.insertRule(t, sh.cssRules.length); } catch (e) {} });
      if (out.length) seen.set(sh, sh.cssRules.length);
    }
  }
  var tm = null;
  function later() { clearTimeout(tm); tm = setTimeout(run, 250); }
  try { new MutationObserver(later).observe(document.head, { childList: true, subtree: true, characterData: true }); } catch (e) {}
  setTimeout(run, 500); setTimeout(run, 2000); setTimeout(run, 5000);
  // 朋友圈页：底栏看不见，但还能点
  var st = document.createElement('style');
  st.textContent = 'body.uwu-comm-active #global-bottom-nav,#uwu-community-screen.active ~ #global-bottom-nav{opacity:0!important;transition:opacity .2s}body.uwu-comm-active #global-bottom-nav .nav-item{pointer-events:auto!important}';
  document.head.appendChild(st);
})();

// 暂停回复：iOS 打包后 fetch 走原生网络层，AbortController 不一定能打断请求；
// 这里让带 signal 的 fetch 在被中止时立刻 reject，暂停按钮才会真的有反应。
(function () {
  window.__webFetchBad = window.__webFetchBad || {};
  function wrapFetch() {
    var of = window.fetch;
    if (typeof of !== 'function' || of.__abortRace) return;
    var w = function (input, init) {
      var sig = init && init.signal;
      var self = this, args = arguments, p;
      var hasSig = !!(sig && typeof sig.addEventListener === 'function');
      var webFetch = window.CapacitorWebFetch;
      var origin = '';
      var mode = 'native';
      if (hasSig && typeof webFetch === 'function') {
        try { origin = new URL(typeof input === 'string' ? input : (input && input.url) || '', location.href).origin; } catch (e0) {}
      }
      if (hasSig && origin && typeof webFetch === 'function' && !window.__webFetchBad[origin]) {
        // 带取消信号的请求（AI 调用）先走 WebView 自带 fetch：它支持真正取消；
        // 如果被跨域等拦住，就记下这个站点，改回原来的原生网络。
        mode = 'web';
        p = webFetch.call(window, input, init).catch(function (err) {
          if (err && err.name === 'AbortError') throw err;
          if (sig.aborted) throw err;
          window.__webFetchBad[origin] = 1;
          mode = 'native-fallback';
          return of.apply(self, args);
        });
      } else {
        p = of.apply(self, args);
      }
      if (!hasSig) return p;
      return new Promise(function (resolve, reject) {
        function onAbort() {
          var err;
          try { err = new DOMException('The operation was aborted.', 'AbortError'); }
          catch (e) { err = new Error('The operation was aborted.'); err.name = 'AbortError'; }
          reject(err);
        }
        if (sig.aborted) { onAbort(); return; }
        sig.addEventListener('abort', onAbort, { once: true });
        p.then(function (r) { sig.removeEventListener('abort', onAbort); resolve(r); },
               function (e) { sig.removeEventListener('abort', onAbort); reject(e); });
      });
    };
    w.__abortRace = true;
    window.fetch = w;
  }
  wrapFetch();
  document.addEventListener('DOMContentLoaded', wrapFetch);
  setTimeout(wrapFetch, 1500);
  setInterval(wrapFetch, 5000);
})();
