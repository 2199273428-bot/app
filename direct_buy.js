// 「当场购买」：现买现结，不产生配送，物品直接进「我的物品」。由 direct_buy_patch.js 追加到 www/js/modules/shop.js 末尾。
// 用亲属卡付款时，Ta 只会收到「店名 + 金额」，不会知道买了什么（商品明细只留在我自己的订单和钱包流水里）。
(function () {
  const $ = id => document.getElementById(id);
  const NOTE = '当场购买：现买现结，不产生配送，物品立刻放进「我的物品」。用亲属卡付款时，Ta 只会收到店名和金额，不会知道买了什么。';

  // 亲属卡通知里给 Ta 看的「商户」：按店铺名汇总；多家店时分别列出各自金额（优惠券按比例摊到每家）
  window.__shopPubLabel = function (entries, pay, total) {
    const by = new Map();
    (entries || []).forEach(e => {
      const it = e.item || {};
      const name = String(it.shop || '').trim() || '商店';
      by.set(name, (by.get(name) || 0) + (parseFloat(it.price) || 0) * (e.quantity || 1));
    });
    const names = Array.from(by.keys());
    if (names.length <= 1) return '「' + (names[0] || '商店') + '」';
    const ratio = total > 0 ? pay / total : 1;
    let left = Math.round(pay * 100) / 100;
    return names.map((n, i) => {
      const a = i === names.length - 1 ? left : Math.round(by.get(n) * ratio * 100) / 100;
      left = Math.round((left - a) * 100) / 100;
      return '「' + n + '」¥' + a.toFixed(2);
    }).join('、');
  };

  // 付款成功后：订单当场完成，物品立刻入库（不触发确认收货红包）
  window.__shopDirectDone = function (od) {
    od.createdAt -= 5000;                 // 送达时间只有 1 秒，往前挪一点，保证一生成就是「已完成」
    shopConfirmOrder(od, false);
  };

  function curType() { const a = document.querySelector('.delivery-option-card.active'); return a ? a.dataset.type : ''; }

  // 只有买给自己时才有「当场购买」；选中它时换掉提示文字和按钮，并收起收件信息
  function syncDirectUI() {
    try {
      const isSelf = shopState.recipient === 'self';
      const card = document.querySelector('.delivery-option-card[data-type="direct"]');
      if (card) card.style.display = isSelf ? '' : 'none';
      if (!isSelf && curType() === 'direct') { selectDeliveryOption('timed'); return; }
      const direct = curType() === 'direct';
      const note = $('shop-self-note');
      if (note) { if (note.dataset.orig == null) note.dataset.orig = note.textContent; note.textContent = direct ? NOTE : note.dataset.orig; }
      const btn = $('shop-delivery-confirm');
      if (btn && isSelf) btn.textContent = direct ? '确认付款' : '确认购买';
      const box = $('shop-address-section');
      if (direct && box) box.style.display = 'none';
    } catch (e) { }
  }
  const _sync = syncShopDeliveryUI;
  syncShopDeliveryUI = function () { const r = _sync.apply(this, arguments); syncDirectUI(); return r; };
  const _sel = window.selectDeliveryOption;
  window.selectDeliveryOption = function () { const r = _sel.apply(this, arguments); syncDirectUI(); return r; };
  if (typeof window.__shopSyncAddr === 'function') {
    const _addr = window.__shopSyncAddr;
    window.__shopSyncAddr = function () { const r = _addr.apply(this, arguments); syncDirectUI(); return r; };
  }

  // 订单详情 / 列表：当场购买没有物流
  const _tl = shopOrderTimeline;
  shopOrderTimeline = function (o, now) {
    if (o && o.deliveryType === 'direct') {
      return [
        { t: o.createdAt, text: '订单提交成功，已付款', sub: o.payCard ? '支付方式：' + o.payCard : '', done: true },
        { t: o.createdAt + 1000, text: '当场购买，物品已放进「我的物品」', done: true }
      ];
    }
    return _tl.apply(this, arguments);
  };
  const _eta = shopOrderEtaText;
  shopOrderEtaText = function (o, stage, now) {
    if (o && o.deliveryType === 'direct') return shopClock(o.createdAt) + ' 当场购买';
    return _eta.apply(this, arguments);
  };
})();
