import { call } from './api';
import {useEffect, useState} from 'react';

const SUPPORT_EMAIL = 'dineqbit@gmail.com'; // used until the server answers

const DOCS = {
  Terms: [['Orders', 'The restaurant prepares and serves your food and is responsible for its quality, prices, taxes and allergen information. Tell staff about any allergy.'],
    ['Photos and menu content', 'Restaurants add their own menu text and photos, and must own them or have permission to use them.'],
    ['Fair use', 'Do not place false orders, use another table’s QR code or misuse games, reviews or rewards.'],
    ['Availability', 'DineQbit may be interrupted at times. You can always order with the staff.']],
  'Refund policy': [['Before preparation', 'If you want to cancel, tell the staff at once. Once food is being prepared, cancellation is at the restaurant’s discretion.'],
    ['When a refund applies', 'If you paid and the order was cancelled, not served, charged twice or wrongly, ask the restaurant for a refund.'],
    ['How to claim', 'Payments go to the restaurant. Show the staff your order number and payment reference. The restaurant decides and makes the refund. If it is not resolved, write to customer care below.'],
    ['Your legal rights', 'This policy does not limit your rights under consumer law.']],
  'Privacy notice': [['What we collect', 'Your birth date if you add it (for the birthday gift), name, email and phone number if you create an account; your table number, orders, reviews, game names and payment reference numbers; your network address in server logs; and a random ID stored in your browser.'],
    ['Why', 'To take and serve your order, keep your order history, handle payments and refunds, run rewards and games, keep the service secure and help staff reach you about your visit.'],
    ['Who can see it', 'The restaurant you order from, and the providers that host DineQbit, its database and its email. Fonts load from Google Fonts, so Google receives your network address. Other players see your name and table number in online games. We do not sell your data.'],
    ['How long', 'Account details stay until you delete your account. Order records stay as long as the restaurant needs them for accounts and legal duties. Copies can remain in backups and logs for a limited time.'],
    ['Children', 'If you are under 18, create an account or share details only with your parent or guardian’s permission. A parent can ask us to delete a child’s data.'],
    ['Your choices', 'You can order without an account. You can edit your details or delete your account from your profile, which also withdraws your consent. To see or correct other data, or to complain, write to customer care below.']],
  'Browser storage': [['What we store', 'DineQbit keeps your login, table session, cart, theme, sound setting, game scores and a random device ID in your browser’s storage.'],
    ['No tracking', 'We do not use advertising or analytics trackers. You can clear this storage in your browser settings; you will be logged out.']],
};

export default function Legal() {
  const [care, setCare] = useState({ email: SUPPORT_EMAIL, phone: '' }), [shop, setShop] = useState('');
  useEffect(() => { call('/api/support').then(c => c?.email && setCare(c)).catch(() => {}); call('/api/config').then(c => setShop(c.phone || '')).catch(() => {}); }, []);
  const tel = (p) => <a href={'tel:' + p.replace(/[^+0-9]/g, '')}>{p}</a>;
  const [open, setOpen] = useState(null);
  const link = { background: 'none', border: 0, padding: 0, font: 'inherit', color: 'inherit', textDecoration: 'underline', cursor: 'pointer' };
  const contact = <>Customer care: <a href={'mailto:' + care.email}>{care.email}</a>{care.phone && <> · {tel(care.phone)}</>}{shop && <><br />Restaurant: {tel(shop)}</>}</>;
  return <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>
    <p>By continuing you accept DineQbit’s <button type="button" style={link} onClick={() => setOpen('Terms')}>Terms</button> and <button type="button" style={link} onClick={() => setOpen('Privacy notice')}>Privacy notice</button>.</p>
    <p>{contact}</p>
    <p>{['Refund policy', 'Browser storage'].map(k => <button key={k} type="button" style={{ ...link, marginRight: 14 }} onClick={() => setOpen(k)}>{k}</button>)}</p>
    <p>© {new Date().getFullYear()} DineQbit. All rights reserved.</p>
    {open && <div onClick={() => setOpen(null)} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.55)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label={open} className="card pad" onClick={e => e.stopPropagation()} style={{ color: 'var(--ink)', width: '100%', maxWidth: 480, maxHeight: '80vh', overflowY: 'auto', textAlign: 'left', fontSize: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3>DineQbit {open}</h3>
          <button type="button" aria-label="Close" onClick={() => setOpen(null)} style={{ ...link, textDecoration: 'none', fontSize: 26, padding: '0 6px' }}>×</button></div>
        {DOCS[open].map(([h, p]) => <div key={h}><b>{h}</b><p>{p}</p></div>)}
        <p>{contact}</p></div></div>}
  </div>;
}
