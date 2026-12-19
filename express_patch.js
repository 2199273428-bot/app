// 构建时追加：快递面单卡片 + 结账收件信息 + 美团风格选品提示。
// 和 fix_patch.js 一样：任何一处锚点找不到就让构建失败，避免“以为改了其实没改”。
const fs = require('fs');
const read = f => fs.readFileSync(f, 'utf8');
function edit(file, from, to) {            // from: RegExp 或 字符串（字符串按原文匹配）
  const s = read(file);
  const hit = typeof from === 'string' ? s.includes(from) : (from.lastIndex = 0, from.test(s));
  if (!hit) throw new Error('修补失败：' + file + ' ' + from);
  if (typeof from === 'string') fs.writeFileSync(file, s.split(from).join(typeof to === 'function' ? to(from) : to));
  else fs.writeFileSync(file, s.replace(from, to));
}
const add = (file, text) => fs.appendFileSync(file, '\n' + text + '\n');

const CHAT = 'www/js/modules/chat_render.js', SHOP = 'www/js/modules/shop.js', SHOPHTML = 'www/js/modules/shop_html.js';

// 1) 渲染：普通快递 → 面单卡片；其它（外卖/自提）仍走原来的小票
add(CHAT, read('express_card.js'));
edit(CHAT, /\} else if \(shopOrderMatchNew\) \{/, () =>
  `} else if (shopOrderMatchNew && /快递/.test(shopOrderMatchNew[3])) {\n        bubbleElement = window.__expressWaybill(message, shopOrderMatchNew, timestamp);\n    } else if (shopOrderMatchNew) {`);
// 面单自带时间，不再叠加外部时间戳
edit(CHAT, /!bubbleElement\.classList\.contains\('receipt-bubble'\)/g, () => `!bubbleElement.classList.contains('receipt-bubble') && !bubbleElement.classList.contains('exp-bubble')`);

// 2) 样式：同 receipt_card.css 的挂法（shop.css 末尾 + <head> 最末尾，保证加载顺序最靠后）
const css = read('express_card.css');
add('www/css/modules/shop.css', css);
edit('www/index.html', /<\/head>/i, () => '<style id="ext-express-card">\n' + css + '\n</style>\n</head>');

// 3) 结账弹窗：收件人 / 电话 / 地址
const field = 'width:100%;padding:9px 10px;border:1px solid #ddd;border-radius:8px;outline:none;font-size:14px;box-sizing:border-box;background:#fff;color:#222;';
edit(SHOPHTML, '<div id="shop-coupon-row"', () => `<div id="shop-address-section" style="margin-top:14px;">
                <p style="color:#666;font-size:14px;margin:0 0 8px;">收件信息：</p>
                <input type="text" id="shop-addr-name" placeholder="收件人姓名" maxlength="30" style="${field}margin-bottom:8px;">
                <input type="tel" id="shop-addr-phone" placeholder="收件人电话" maxlength="20" style="${field}margin-bottom:8px;">
                <textarea id="shop-addr-detail" rows="2" placeholder="收货地址（省市区、街道、门牌号）" maxlength="120" style="${field}resize:none;"></textarea>
                <div id="shop-exp-extra" style="display:none;margin-top:12px;">
                    <p style="color:#666;font-size:14px;margin:0 0 8px;">快递面单（寄件人 / 备注）：</p>
                    <input type="text" id="shop-exp-sender" placeholder="寄件人（商店名称）" maxlength="30" style="${field}margin-bottom:8px;">
                    <input type="text" id="shop-exp-saddr" placeholder="寄件地址（商店地址，可不填）" maxlength="80" style="${field}margin-bottom:8px;">
                    <textarea id="shop-exp-remark" rows="3" placeholder="备注（想写什么都行，清空则面单不显示备注）" maxlength="200" style="${field}resize:none;"></textarea>
                </div>
            </div>
            <div id="shop-coupon-row"`);
edit(SHOP, "let pickupCode = '';", m => `${m}\n    const __addr = window.__shopReadAddr(recipientId, deliveryType);\n    if (__addr === false) return;`);
edit(SHOP, 'recipientId, deliveryType, pickupCode, couponId: shopState.couponId', () => 'recipientId, deliveryType, pickupCode, addr: __addr, couponId: shopState.couponId');
// 收件信息跟着消息走（面单卡片读它），同时记进订单（订单详情里显示）
edit(SHOP, 'shopPushUserMsg(target, content);', () => 'shopPushUserMsg(target, content, opts.addr ? { shopInfo: opts.addr } : null);');
edit(SHOP, 'payCard: payCard }, couponInfo)', () => 'payCard: payCard, addr: opts.addr }, couponInfo)');
edit(SHOP, 'bagged: !isSelf,', m => `addr: o.addr || null,\n        ${m}`);
edit(SHOP, /\$\{row\('收货人', o\.recipientId === 'self' \? '自己' : shopEsc\(o\.recipientName\)\)\}/, m =>
  m + `\n            \${o.addr ? row('收件人', shopEsc(o.addr.name)) + row('联系电话', shopEsc(o.addr.phone)) + row('收货地址', shopEsc(o.addr.address)) : ''}`);
add(SHOP, read('express_addr.js'));

// 4) 选品提示：外卖 / 百货按美团外卖、美团闪购的店名和商品风格来生成（仍是 AI 生成，不是美团真实数据）
edit(SHOP, '食堂：外卖、食物、饮料、零食。', () => '食堂：外卖、食物、饮料、零食。店铺名和菜品参考美团外卖里常见的风格（连锁品牌或街边小店，如奶茶咖啡、快餐简餐、粉面小吃、烧烤、水果甜品），菜名带口味/规格。');
edit(SHOP, '百货市场：日用品、礼物、数码、服饰。', () => '百货市场：日用品、礼物、数码、服饰。参考美团闪购的品类与店铺风格（便利店、超市、数码配件、服饰鞋包、鲜花、母婴、宠物用品等），店名像真实的门店名。');
console.log('express_patch 完成');
