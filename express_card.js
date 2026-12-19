// 快递面单卡片（普通快递订单专用；外卖/即时送达仍是原来的小票）
// 由 express_patch.js 追加到 www/js/modules/chat_render.js 末尾，供渲染分支调用。
(function () {
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hash = str => { let h = 2166136261 >>> 0; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h || 1; };
  const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

  // 单号和条码都由消息 id 决定：每张卡片各不相同，但重绘/重进聊天不会变
  function waybillNo(seed) {
    const r = rng(hash('no:' + seed));
    let d = ''; for (let i = 0; i < 11; i++) d += Math.floor(r() * 10);
    return d.slice(0, 3) + ' ' + d.slice(3, 7) + ' ' + d.slice(7);
  }
  function barcode(seed, vertical) {
    const r = rng(hash('bar:' + seed + (vertical ? 'v' : 'h')));
    const total = 160, thick = 40;
    let x = 0, black = true, out = '';
    while (x < total) {
      let w = 1 + Math.floor(r() * 3.6);
      if (x + w > total) w = total - x;
      if (black) out += vertical
        ? `<rect x="0" y="${x}" width="${thick}" height="${w}"/>`
        : `<rect x="${x}" y="0" width="${w}" height="${thick}"/>`;
      x += w; black = !black;
    }
    const vb = vertical ? `0 0 ${thick} ${total}` : `0 0 ${total} ${thick}`;
    return `<svg viewBox="${vb}" preserveAspectRatio="none" shape-rendering="crispEdges" fill="#000" aria-hidden="true">${out}</svg>`;
  }

  const LOGO = `<svg class="exp-logo" viewBox="0 0 72 52" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 17h10M0 27h13M3 37h10"/>
    <path d="M22 18l8-11h22l8 11"/><rect x="20" y="18" width="42" height="30" rx="7"/>
    <path d="M41 7v11"/>
    <circle cx="33" cy="30" r="1.6" fill="#111"/><circle cx="49" cy="30" r="1.6" fill="#111"/>
    <path d="M36 36q5 5 10 0"/>
    <ellipse cx="28" cy="35" rx="3.5" ry="2.4" fill="#f4a3b0" stroke="none"/><ellipse cx="54" cy="35" rx="3.5" ry="2.4" fill="#f4a3b0" stroke="none"/>
  </svg>`;

  // message: 聊天里的这条消息；match: shopOrderMatchNew（[1]=下单人 [2]=收件角色）；timestamp: 下单时间
  window.__expressWaybill = function (message, match, timestamp) {
    const info = (message && message.shopInfo) || {};
    const seed = (message && (message.id || message.timestamp)) || timestamp;
    const d = new Date(timestamp);
    const time = `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}\u2003${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    const sd = info.sender || {};
    const sender = sd.name || match[1] || '';          // 商店下单：商店名；没填过就用下单人名字
    const sAddr = sd.address || '';
    const rcpt = info.name || match[2] || '';
    const remark = info.remark != null ? info.remark : '此件包裹，装满了偏爱。本次派送不接受拒收，幸福必须签收。拆开有惊喜，签收有好运。';
    const el = document.createElement('div');
    el.className = 'exp-bubble';
    el.innerHTML = `
      <div class="exp-head">${LOGO}<div class="exp-brand"><b>幸福速递</b><i>Happy Express</i></div></div>
      <div class="exp-time">${esc(time)}</div>
      <div class="exp-bar-h">${barcode(seed, false)}</div>
      <div class="exp-no">${waybillNo(seed)}</div>
      <div class="exp-body">
        <div class="exp-left">
          <div class="exp-row exp-hub"><span class="exp-tag exp-sq">集</span><b>宇宙好运集散中心</b></div>
          <div class="exp-row"><span class="exp-tag exp-dark">收</span><div class="exp-col">
            <b class="exp-big">${esc(rcpt)}</b>
            <p>${esc(info.address || '暂无收货地址')}</p>
          </div></div>
          <div class="exp-row"><span class="exp-tag exp-ring">寄</span><div class="exp-col">
            <b class="exp-big">${esc(sender)}</b>
            ${sAddr ? `<p>${esc(sAddr)}</p>` : ''}
          </div></div>
          ${remark ? `<div class="exp-remark"><b>备注：</b><p>${esc(remark).replace(/\n/g, '<br>')}</p></div>` : ''}
        </div>
        <div class="exp-right">${barcode(seed, true)}</div>
      </div>`;
    return el;
  };
})();
