/* Dezentes Feuerwerk über dem Tal. Feuerwerk.start(canvas) / Feuerwerk.stop()
   Positionen in Anteilen des Bildes. Zeichnet nur, solange es läuft. */
const Feuerwerk = (() => {
  let c, x, b, h, an = false, lauf = 0, letzte = 0, naechste = 0, raketen = [], funken = [];
  const R = Math.random, zw = (a, e) => a + R() * (e - a);
  const FARBEN = ['255,214,140', '255,236,200', '244,170,170', '170,214,236'];
  function mass() { const p = Math.min(devicePixelRatio || 1, 2); b = c.clientWidth; h = c.clientHeight; c.width = Math.round(b * p); c.height = Math.round(h * p); x = c.getContext('2d'); x.setTransform(p, 0, 0, p, 0, 0); }
  function platzen(r) {
    const n = 64, v = zw(.16, .23);
    for (let i = 0; i < n; i++) { const w = i / n * 6.283 + zw(-.05, .05), s = v * (i % 3 ? zw(.82, 1) : zw(.3, .65)); funken.push({ x: r.x, y: r.ziel, vx: Math.cos(w) * s, vy: Math.sin(w) * s / 1.45, t: 0, d: zw(1.5, 2.3), f: r.f }); }
  }
  function bild(t, nr) {
    if (!an || nr !== lauf) return; requestAnimationFrame(z => bild(z, nr));
    const dt = letzte ? Math.min(t - letzte, 50) / 1000 : 0; letzte = t;
    x.clearRect(0, 0, b, h); x.lineCap = 'round';
    if ((naechste -= dt) < 0 && raketen.length < 2) { naechste = zw(1.3, 3); raketen.push({ x: zw(.12, .88), y: .5, ziel: zw(.2, .33), f: FARBEN[R() * FARBEN.length | 0] }); }
    raketen = raketen.filter(r => { r.y -= .3 * dt; if (r.y <= r.ziel) { platzen(r); return false; } x.strokeStyle = `rgba(${r.f},.4)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(r.x * b, r.y * h); x.lineTo(r.x * b, (r.y + .014) * h); x.stroke(); return true; });
    funken = funken.filter(f => {
      f.t += dt; if (f.t > f.d) return false;
      const br = Math.exp(-1.7 * dt); f.vx *= br; f.vy = f.vy * br + .014 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      const q = 1 - f.t / f.d; x.strokeStyle = `rgba(${f.f},${(Math.min(1, q * 1.5) * .9).toFixed(3)})`; x.lineWidth = 1.7 * b / 390;
      x.beginPath(); x.moveTo(f.x * b, f.y * b * 1.45); x.lineTo((f.x - f.vx * .2) * b, (f.y - f.vy * .2) * b * 1.45); x.stroke(); return true;
    });
  }
  return {
    start(canvas) { if (an) return; c = canvas; mass(); an = true; letzte = 0; naechste = .4; const nr = ++lauf; requestAnimationFrame(t => bild(t, nr)); },
    stop() { if (!an) return; an = false; raketen = []; funken = []; x.clearRect(0, 0, b, h); },
    mass() { if (an) mass(); }, laeuft: () => an
  };
})();
