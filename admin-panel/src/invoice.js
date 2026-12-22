import { subOf, gstOf, oid } from './lib';
/** GST tax invoice for one order, as a PDF (A4). */
export async function invoicePdf(o, r = {}) {
  const { jsPDF } = await import('jspdf'); const autoTable = (await import('jspdf-autotable')).default;
  const d = new jsPDF({ unit: 'mm', format: 'a4' }), W = 210, rs = (n) => 'Rs. ' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const inv = 'INV-' + (r.code || 'DQ') + '-' + String(o.id).padStart(5, '0'), dt = new Date(o.createdAt);
  d.setFillColor(29, 92, 69); d.rect(0, 0, W, 34, 'F'); d.setTextColor(255); d.setFont('helvetica', 'bold'); d.setFontSize(20); d.text(r.name || 'Restaurant', 14, 17);
  d.setFont('helvetica', 'normal'); d.setFontSize(9.5); d.text([r.address, r.phone && 'Phone: ' + r.phone, r.gstin && 'GSTIN: ' + r.gstin].filter(Boolean).join('   |   ') || 'Tax invoice', 14, 25);
  d.setFontSize(22); d.setFont('helvetica', 'bold'); d.text('INVOICE', W - 14, 20, { align: 'right' });
  d.setTextColor(40); d.setFontSize(10); d.setFont('helvetica', 'normal');
  d.text([`Invoice no: ${inv}`, `Order: ${oid(o)}   Table: ${o.tableNo}`], 14, 46); d.text([`Date: ${dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}  ${dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`, `Payment: ${o.payMethod === 'COINS' ? 'Rewards' : o.payMethod || 'Cash'}${o.paid ? ' (paid)' : ' (pending)'}${o.payRef ? '  Ref ' + o.payRef : ''}`], W - 14, 46, { align: 'right' });
  const sub = subOf(o), gst = gstOf(o);
  autoTable(d, { startY: 60, head: [['#', 'Item', 'Qty', 'Rate', 'Amount']], body: o.items.map((l, i) => [i + 1, l.name + (l.note ? '\n  Note: ' + l.note : ''), l.qty, rs(l.price), rs(l.price * l.qty)]),
    theme: 'striped', headStyles: { fillColor: [29, 92, 69], textColor: 255, fontStyle: 'bold' }, styles: { fontSize: 10, cellPadding: 2.6 }, columnStyles: { 0: { cellWidth: 10 }, 2: { halign: 'center', cellWidth: 16 }, 3: { halign: 'right', cellWidth: 32 }, 4: { halign: 'right', cellWidth: 34 } }, margin: { left: 14, right: 14 } });
  let y = d.lastAutoTable.finalY + 8; const row = (l, v, b = false) => { d.setFont('helvetica', b ? 'bold' : 'normal'); d.setFontSize(b ? 12 : 10); d.text(l, 120, y); d.text(v, W - 14, y, { align: 'right' }); y += b ? 8 : 6; };
  row('Subtotal', rs(sub)); row('CGST (2.5%)', rs(gst / 2)); row('SGST (2.5%)', rs(gst / 2));
  if (o.couponDiscount > 0) row('Coupon ' + o.couponCode, '- ' + rs(o.couponDiscount)); if (o.coinsUsed > 0) row('Coins used (' + o.coinsUsed + ')', '- ' + rs(o.coinsUsed / 10));
  d.setDrawColor(200); d.line(120, y - 2, W - 14, y - 2); y += 3; row('Total', rs(o.total), true);
  if (o.note) { d.setFont('helvetica', 'italic'); d.setFontSize(9); d.setTextColor(110); d.text('Order note: ' + o.note, 14, y + 4); }
  d.setTextColor(120); d.setFont('helvetica', 'normal'); d.setFontSize(9); d.text('Thank you for dining with us. This is a computer-generated invoice.', W / 2, 285, { align: 'center' });
  d.save(inv + '.pdf');
}
