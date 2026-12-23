// Keeps the table and orders if the phone reloads or closes the tab (for 3 hours).
const KEYS = ['dq_table', 'dq_rest', 'dq_order', 'dq_orders', 'dq_end', 'dq_screen'];
try {
  const q = new URLSearchParams(location.search), saved = JSON.parse(localStorage.getItem('dq_keep') || 'null');
  const sameRest = !q.get('r') || q.get('r').toUpperCase() === saved?.data.dq_rest, sameTable = !q.get('table') || q.get('table') === saved?.data.dq_table;
  if (saved && !sessionStorage.getItem('dq_table') && sameRest && sameTable && Date.now() - saved.at < 3 * 3600e3) Object.entries(saved.data).forEach(([k, v]) => sessionStorage.setItem(k, v));
  const save = () => { const data = {}; KEYS.forEach(k => { const v = sessionStorage.getItem(k); if (v !== null) data[k] = v; }); localStorage.setItem('dq_keep', JSON.stringify({ at: Date.now(), data })); };
  setInterval(save, 2000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);
} catch { /* storage blocked: nothing to keep */ }
