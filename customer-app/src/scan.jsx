import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, Image as ImageIcon, QrCode, X } from 'lucide-react';
export const scanOf = (t) => { try { const u = new URL(t), n = u.searchParams.get('table'), r = u.searchParams.get('r'); if (n && r && /^\d{1,3}$/.test(n) && /^[A-Za-z0-9]{4,12}$/.test(r)) return { t: n, r: r.toUpperCase() }; } catch {} return null; };

export function ScanPanel({ onFound }) {
  const [scan, setScan] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), v = useRef(), f = useRef();
  useEffect(() => {
    if (!scan) return; let stream, raf, stop = false; const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); if (stop) { stream.getTracks().forEach(t => t.stop()); return; }
        v.current.srcObject = stream; await v.current.play();
        const tick = () => { if (stop) return; const el = v.current;
          if (el && el.readyState === el.HAVE_ENOUGH_DATA) { c.width = el.videoWidth; c.height = el.videoHeight; x.drawImage(el, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), r = jsQR(d.data, d.width, d.height);
            if (r) { const t = scanOf(r.data); if (t) { setScan(false); onFound(t); return; } setMsg("That QR code isn't a DineQbit table code."); } }
          raf = requestAnimationFrame(tick); }; tick();
      } catch { setMsg('Camera is not available here (it needs HTTPS or localhost). Choose a photo of the QR code from your gallery, or scan it with your phone camera app.'); setScan(false); }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); stream && stream.getTracks().forEach(t => t.stop()); };
  }, [scan]);
  const fromFile = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return; setMsg(''); setBusy(true);
    try {
      const url = URL.createObjectURL(file), img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; }); URL.revokeObjectURL(url); let found = null;
      for (const max of [1400, 900, 2200]) { const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * sc), h = Math.round(img.naturalHeight * sc), c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); const r = jsQR(x.getImageData(0, 0, w, h).data, w, h); if (r) { found = r.data; break; } }
      if (!found) setMsg('No QR code found in that photo. Try a clearer, closer picture of the table QR code.'); else { const t = scanOf(found); t ? onFound(t) : setMsg("That QR code isn't a DineQbit table code."); }
    } catch { setMsg('Could not read that image. Please choose another photo.'); }
    setBusy(false);
  };
  return <div className="col" style={{ gap: 12 }}>
    {scan ? <><div className="scanbox"><video ref={v} playsInline muted /><i className="scanline" /><span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" /></div>
      <p className="sub center">Point your camera at the QR code on your table</p><button className="btn block" onClick={() => setScan(false)}><X className="ico" />Cancel</button></>
      : <><button className="btn primary lg block" onClick={() => { setMsg(''); setScan(true); }}><Camera className="ico" />Scan with camera</button>
        <button className="btn lg block" disabled={busy} onClick={() => f.current.click()}><ImageIcon className="ico" />{busy ? 'Reading photo…' : 'Choose from gallery'}</button></>}
    <input ref={f} type="file" accept="image/*" hidden onChange={fromFile} />{msg && <p className="err-text">{msg}</p>}</div>;
}
export function ScanGate({ onFound, name }) {
  return <div className="shell gate page"><div className="gate-ic"><QrCode strokeWidth={1.5} /></div><h1 className="display">{name || 'DineQbit'}</h1><h2>Scan your table's QR code</h2>
    <p className="sub">The QR code on your table opens the menu so you can order and pay from your phone.</p><ScanPanel onFound={onFound} />
    <div className="steps3">{['Scan', 'Order', 'Pay', 'Enjoy'].map((s, i) => <span key={s}><i>{i + 1}</i>{s}</span>)}</div></div>;
}
