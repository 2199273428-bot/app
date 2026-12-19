// 结账时的「收件信息」（收件人 / 电话 / 地址）。由 express_patch.js 追加到 www/js/modules/shop.js 末尾。
// 外卖（定时/即时送达）和快递（普通快递）都必须填；门店自提、让Ta买单不需要。
(function () {
  const $ = id => document.getElementById(id);
  const needAddr = t => t === 'timed' || t === 'instant' || t === 'standard';
  const curType = () => { const a = document.querySelector('.delivery-option-card.active'); return a ? a.dataset.type : 'timed'; };
  const book = () => { const b = getShopBag(); if (!b.addrBook || typeof b.addrBook !== 'object') b.addrBook = {}; return b.addrBook; };
  const rid = () => shopState.recipient || 'self';

  window.__shopSyncAddr = function () {
    const box = $('shop-address-section');
    if (box) box.style.display = needAddr(curType()) ? 'block' : 'none';
    const ex = $('shop-exp-extra');                      // 寄件人 / 备注：只有快递面单用得到
    if (ex) ex.style.display = curType() === 'standard' ? 'block' : 'none';
  };
  const DEFAULT_REMARK = '此件包裹，装满了偏爱。本次派送不接受拒收，幸福必须签收。拆开有惊喜，签收有好运。';

  // 每个收件对象（自己 / 每个角色）各记住自己上一次填的收件信息
  function prefill() {
    const n = $('shop-addr-name'), p = $('shop-addr-phone'), a = $('shop-addr-detail');
    if (!n || !p || !a) return;
    const id = rid();
    const saved = book()[id] || {};
    const target = id !== 'self' ? shopChars().find(c => c.id === id) : null;
    const me = shopChars().find(c => c.id === currentChatId);
    n.value = saved.name || (target ? shopCharName(target) : ((me && me.myName) || ''));
    p.value = saved.phone || '';
    a.value = saved.address || '';
    // 商店寄件人（名称 / 地址）和备注：全局记住上一次填的
    const b = getShopBag();
    const sd = b.expSender || {};
    if ($('shop-exp-sender')) $('shop-exp-sender').value = sd.name != null ? sd.name : 'UwU MART';
    if ($('shop-exp-saddr')) $('shop-exp-saddr').value = sd.address || '';
    if ($('shop-exp-remark')) $('shop-exp-remark').value = b.expRemark != null ? b.expRemark : DEFAULT_REMARK;
  }

  // 返回 null = 这种配送方式不需要；false = 没填好（已提示）；否则 {name, phone, address}
  window.__shopReadAddr = function (recipientId, type) {
    if (!needAddr(type)) return null;
    const name = ($('shop-addr-name').value || '').trim();
    const phone = ($('shop-addr-phone').value || '').trim();
    const address = ($('shop-addr-detail').value || '').trim();
    if (!name) { alert('请填写收件人姓名'); return false; }
    if (!/^\+?[\d\-\s]{6,20}$/.test(phone)) { alert('请填写正确的收件人电话'); return false; }
    if (!address) { alert('请填写收货地址'); return false; }
    const info = { name: name, phone: phone, address: address };
    if (type === 'standard') {
      const sender = { name: ($('shop-exp-sender').value || '').trim() || 'UwU MART', address: ($('shop-exp-saddr').value || '').trim() };
      const remark = ($('shop-exp-remark').value || '').trim();
      const bag = getShopBag(); bag.expSender = sender; bag.expRemark = remark;
      info.sender = sender; info.remark = remark;
    }
    book()[recipientId || 'self'] = info;
    return info;
  };

  const _open = openCartDeliveryModal;
  openCartDeliveryModal = function () { const r = _open.apply(this, arguments); prefill(); window.__shopSyncAddr(); return r; };
  const _pick = selectShopRecipient;
  selectShopRecipient = function () { const r = _pick.apply(this, arguments); prefill(); window.__shopSyncAddr(); return r; };
  const _sel = window.selectDeliveryOption;
  window.selectDeliveryOption = function () { const r = _sel.apply(this, arguments); window.__shopSyncAddr(); return r; };
})();
