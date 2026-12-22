import { call } from './api';
import { TK } from './session';
let device = localStorage.getItem('dq_device');
if (!device) { device = Date.now().toString(36) + Math.random().toString(36).slice(2); localStorage.setItem('dq_device', device); }
const beat = () => { const t = sessionStorage.getItem('dq_table'); if (!t || document.hidden) return;
  call(`/api/floor/${t}/here`, { method: 'POST', body: JSON.stringify({ device }), headers: { 'X-Customer-Token': localStorage.getItem(TK()) || '' } }).then(r => { if (r?.message) show(r.message); }).catch(() => {}); };
function show(text) { const b = document.createElement('button'); b.textContent = text + ' (tap to close)'; b.setAttribute('role', 'alert'); b.style.cssText = 'position:fixed;left:12px;right:12px;top:12px;z-index:9999;padding:16px;border:0;border-radius:14px;background:#14402f;color:#fff;font:600 15px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.35)'; b.onclick = () => b.remove(); document.body.appendChild(b); navigator.vibrate?.(300); }
setTimeout(beat, 2000); setInterval(beat, 20000);
