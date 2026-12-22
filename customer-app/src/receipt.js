export async function receipt(o, name, cfg = {}) {
  const { jsPDF } = await import('jspdf'); const d = new jsPDF({ unit: 'mm', format: 'a5' }), W = 148, rs = (n) => 'Rs. ' + Number(n).toLocaleString('en-IN'); let y = 16;
  const t = (s, x, op = {}, sz = 10, b = false) => { d.setFont('helvetica', b ? 'bold' : 'normal'); d.setFontSize(sz); d.text(String(s), x, y, op); };
  const dt = new Date(o.createdAt), ds = dt.getDate() + '/' + (dt.getMonth() + 1) + '/' + dt.getFullYear() + ' ' + String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
  t(name || 'DineQbit', W / 2, { align: 'center' }, 16, true); y += 6; if (cfg.address) { t(cfg.address, W / 2, { align: 'center' }, 8); y += 5; } t('Payment receipt', W / 2, { align: 'center' }); y += 9;
  t('Order #DQ' + String(o.id).padStart(4, '0') + '   Table ' + o.tableNo, 12); t(ds, W - 12, { align: 'right' }); y += 4; d.line(12, y, W - 12, y); y += 7;
  const sub = o.items.reduce((s, l) => s + l.price * l.qty, 0);
  o.items.forEach((l) => { t(l.qty + ' x ' + String(l.name).slice(0, 38), 12); t(rs(l.price * l.qty), W - 12, { align: 'right' }); y += 5; if (l.note) { t('   ' + String(l.note).slice(0, 50), 12, {}, 8); y += 4; } y += 1; });
  y += 1; d.line(12, y, W - 12, y); y += 7;
  t('Subtotal', 12); t(rs(sub), W - 12, { align: 'right' }); y += 6; t('GST (5%)', 12); t(rs(o.total + (o.discount || 0) - sub), W - 12, { align: 'right' }); y += 6;
  if (o.couponDiscount > 0) { t('Coupon ' + o.couponCode, 12); t('- ' + rs(o.couponDiscount), W - 12, { align: 'right' }); y += 6; }
  if (o.coinsUsed > 0) { t('Coins used (' + o.coinsUsed + ')', 12); t('- ' + rs(o.coinsUsed / 10), W - 12, { align: 'right' }); y += 6; }
  t('Total paid', 12, {}, 12, true); t(rs(o.total), W - 12, { align: 'right' }, 12, true); y += 9;
  t('Payment: ' + (o.payMethod === 'UPI' ? 'UPI' : o.payMethod === 'COINS' ? 'Coins' : 'Cash') + (o.payRef ? '   |   Ref ' + o.payRef : ''), 12); y += 14;
  t('Thank you for dining with us!', W / 2, { align: 'center' }, 11, true);
  d.save('receipt-DQ' + String(o.id).padStart(4, '0') + '.pdf');
}
