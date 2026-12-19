// 构建时追加：商城「当场购买」+ 亲属卡通知只带店名和金额。任何一处锚点找不到就让构建失败。
const fs = require('fs');
function edit(file, from, to) {            // from: 字符串（按原文匹配）或 RegExp
  const s = fs.readFileSync(file, 'utf8');
  if (from instanceof RegExp) {
    if (!from.test(s)) throw new Error('修补失败：' + file + ' ' + from);
    fs.writeFileSync(file, s.replace(from, to));
    return;
  }
  if (!s.includes(from)) throw new Error('修补失败：' + file + ' ' + from);
  fs.writeFileSync(file, s.split(from).join(to));
}
const SHOP = 'www/js/modules/shop.js', SHOPHTML = 'www/js/modules/shop_html.js', WL = 'www/ext/wallet.js';

// 1) 结账弹窗：多一个「当场购买」选项（只有买给自己时才显示，见 direct_buy.js）
edit(SHOPHTML, '<div class="delivery-option-card" data-type="pickup" onclick="selectDeliveryOption(\'pickup\')">',
  '<div class="delivery-option-card" data-type="direct" style="display:none" onclick="selectDeliveryOption(\'direct\')">\n' +
  '                    <div class="delivery-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"></path><path d="M4 9v11h16V9"></path><path d="M9 20v-6h6v6"></path></svg></div>\n' +
  '                    <div class="delivery-info">\n' +
  '                        <div class="delivery-title">当场购买</div>\n' +
  '                        <div class="delivery-desc">现买现结，物品直接放进「我的物品」</div>\n' +
  '                    </div>\n' +
  '                    <div class="delivery-check"></div>\n' +
  '                </div>\n' +
  '                <div class="delivery-option-card" data-type="pickup" onclick="selectDeliveryOption(\'pickup\')">');

// 2) 结账：买给自己时允许 direct；付款时带上「给 Ta 看的店名」；付完立刻完成订单并入库
edit(SHOP, "isSelf ? (opts.deliveryType === 'instant' || opts.deliveryType === 'standard' ?",
  "isSelf ? (opts.deliveryType === 'instant' || opts.deliveryType === 'standard' || opts.deliveryType === 'direct' ?");
edit(SHOP, "cat: '购物', charId: target ? target.id : null, kind: 'shop'",
  "cat: '购物', charId: target ? target.id : null, kind: 'shop', pub: isSelf ? window.__shopPubLabel(entries, payAmount, total) : undefined");
edit(SHOP, /(recipientId: 'self', deliveryType: deliveryType, payCard: payCard[^\n]*?\}, couponInfo\)\);)/,
  "$1 if (deliveryType === 'direct') window.__shopDirectDone(od);");
edit(SHOP, "'下单成功，可以在右上角「我的」里查看物流'",
  "(deliveryType === 'direct' ? '已付款，物品已放进「我的物品」' : '下单成功，可以在右上角「我的」里查看物流')");

// 3) 订单：当场购买 1 秒就算送达；配送方式显示「当场购买」
edit(SHOP, 'const SHOP_ETA = { timed:', 'const SHOP_ETA = { direct: 1000, timed:');
edit(SHOP, "pickup: '门店自提', standard: '普通快递' }", "pickup: '门店自提', standard: '普通快递', direct: '当场购买' }");
fs.appendFileSync(SHOP, '\n' + fs.readFileSync('direct_buy.js', 'utf8') + '\n');

// 4) 钱包：亲属卡被刷时，如果带了 pub（店名），给 Ta 的通知和 Ta 钱包流水里只写店名和金额，不写商品
edit(WL, "sub: info.title || '', amount: -amount, cat: '亲属卡', unread: true",
  "sub: (info.pub != null ? info.pub : info.title) || '', amount: -amount, cat: '亲属卡', unread: true");
edit(WL, "${info.title ? '（' + info.title + '）' : ''}，Ta 已收到扣款通知",
  "${info.pub != null ? '（在' + info.pub + '）' : (info.title ? '（' + info.title + '）' : '')}，Ta 已收到扣款通知");
edit(WL, "刚刚被使用，消费 ${fmt(amount)}${info.title ? '（' + info.title + '）' : ''}；本月已用",
  "刚刚被使用，消费 ${fmt(amount)}${info.pub != null ? '，商户：' + info.pub + '（你只收到了商户名和金额，并不知道具体买了什么，不要编造或断言Ta买了什么，可以自然地好奇、调侃或直接问）' : (info.title ? '（' + info.title + '）' : '')}；本月已用");
edit(WL, '刷卡时你会收到扣款通知，按人设自然回应。',
  '刷卡时你会收到扣款通知（有时只会写明商户名和金额，不会写买了什么，别凭空断定Ta买了什么），按人设自然回应。');
console.log('direct_buy_patch 完成');
