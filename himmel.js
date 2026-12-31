/* Der Himmel lebt: Polarlicht in klaren Nächten, Vögel am Tag, ein Schlitten an Heiligabend.
   Himmel.start({canvas, zeit, klar, breit, schlitten}) / stop(). Die Berge und Bäume deckt eine Maske im CSS ab.
   Himmel.jetzt('licht' | 'voegel' | 'schlitten') zum Testen */
const Himmel = (() => {
  const R = Math.random; let c, g, b, h, W, vor, o = {}, an = false, letzte = 0, T = R() * 100, licht = 0, lichtIn = 5, lichtAn = 0, schwarm = null, schwarmIn = 12 + R() * 20, fahrt = null, fahrtIn = 7, glanz = [];
  const klein = document.createElement('canvas'); klein.width = 300; klein.height = 84; const k = klein.getContext('2d');
  const n1 = x => { const i = Math.floor(x), f = x - i, q = f * f * (3 - 2 * f), r = v => { const s = Math.sin(v * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); }; return r(i) * (1 - q) + r(i + 1) * q; };
  function polarlicht(dt) {
    const mag = o.zeit === 'nacht' && o.klar;
    if (!mag) { licht = Math.max(0, licht - dt / 3); }
    else if (lichtAn > 0) { lichtAn -= dt; licht = Math.min(1, licht + dt / 6); if (lichtAn <= 0) lichtIn = 40 + R() * 40; }
    else { licht = Math.max(0, licht - dt / 8); lichtIn -= dt; if (lichtIn <= 0) lichtAn = 34 + R() * 20; }
    if (licht < .01) return;
    k.clearRect(0, 0, 300, 84); k.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 2; s++) for (let x = 0; x < 300; x += 2) {
      const u = x / 300 * (o.breit ? 2.5 : 1), a = n1(u * 2.1 + T * .045 + s * 31), strahl = .55 + .45 * n1(u * 46 + T * (.5 + s * .2) + s * 9), kraft = Math.max(0, a - .34) * 1.75 * strahl;
      if (kraft < .02) continue;
      const fuss = 58 + 13 * Math.sin(u * 3.4 + T * .10 + s * 2) + 7 * Math.sin(u * 8.3 - T * .16), hoch = (30 + 26 * n1(u * 5 + T * .12 + s * 5)), v = k.createLinearGradient(0, fuss + 4, 0, fuss - hoch);
      v.addColorStop(0, 'rgba(90,240,180,0)'); v.addColorStop(.14, `rgba(110,245,190,${.50 * kraft})`); v.addColorStop(.5, `rgba(70,190,190,${.24 * kraft})`); v.addColorStop(1, 'rgba(150,90,220,0)');
      k.fillStyle = v; k.fillRect(x, fuss - hoch, 2.4, hoch + 4);
    }
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = licht * (o.breit ? 1 : .8); g.imageSmoothingQuality = 'high'; g.drawImage(klein, -vor * b, h * .05, W, h * .36); g.restore();
  }
  function voegel(dt) {
    if (!['morgen', 'mittag', 'abend'].includes(o.zeit) || !o.klar) { schwarm = null; return; }
    if (!schwarm) { if ((schwarmIn -= dt) > 0) return; const r = R() < .5 ? -1 : 1; schwarm = { r, x: r < 0 ? 1 + (o.breit ? .3 : .1) : -(o.breit ? vor : .1 + vor), y: .33 + R() * .05, v: .034 + R() * .012, t: Array.from({ length: 5 + R() * 4 | 0 }, (_, i) => ({ x: -(i + 1 >> 1) * .026 - R() * .008, y: (i + 1 >> 1) * (i % 2 ? .010 : -.007) + R() * .004, s: R() * 6, f: 5.5 + R() * 1.6 })) }; }
    schwarm.x += schwarm.r * schwarm.v * dt; schwarm.y -= dt * .0006; if (schwarm.x < -vor - .3 || schwarm.x > W / b - vor + .3) { schwarm = null; schwarmIn = 35 + R() * 50; return; }
    g.strokeStyle = o.zeit === 'mittag' ? 'rgba(38,52,74,.72)' : 'rgba(48,40,62,.7)'; g.lineCap = g.lineJoin = 'round'; const s = (o.breit ? 5.2 : 4) * Math.min(1.3, b / 390);
    g.lineWidth = Math.max(.9, s * .24);
    for (const p of schwarm.t) { const gl = Math.sin(T * .7 + p.s) > .55 ? .25 : Math.sin(T * p.f + p.s), x = (schwarm.x + p.x * schwarm.r) * b, y = (schwarm.y + p.y) * h + Math.sin(T + p.s) * 1.2; g.beginPath(); g.moveTo(x - s, y - s * .5 * gl); g.quadraticCurveTo(x - s * .45, y - s * .42 * gl - s * .12, x, y); g.quadraticCurveTo(x + s * .45, y - s * .42 * gl - s * .12, x + s, y - s * .5 * gl); g.stroke(); }
  }
  function rentier(q, t) {                                                    // Schattenriss, schaut nach rechts, etwa 20 Einheiten lang
    const l = Math.sin(t); q.beginPath(); q.ellipse(0, 0, 6.6, 2.9, -.08, 0, 6.3); q.fill();
    q.beginPath(); q.moveTo(4.2, -1.8); q.lineTo(8.2, -7); q.lineTo(12.4, -6.1); q.lineTo(12.6, -4.9); q.lineTo(9.7, -4.4); q.lineTo(6.4, 1.2); q.fill();
    q.lineWidth = 1.15; q.beginPath();
    for (const [x, d, s] of [[4.6, 1, 1], [3.4, 1, -1], [-4.6, -1, 1], [-3.6, -1, -1]]) { const a = d * (3 + 2.4 * l * s); q.moveTo(x, 1); q.lineTo(x + a, 4.6); q.lineTo(x + a * (1.2 + .5 * l * s) - d * 1.2, 8); }
    q.moveTo(-6.3, -1.2); q.lineTo(-8, -2.6); q.stroke();
    q.lineWidth = .75; q.beginPath(); for (const s of [0, 1.6]) { q.moveTo(8.6 + s * .5, -7); q.quadraticCurveTo(6.6 + s, -9.5, 7.6 + s, -13); q.moveTo(7.2 + s, -10); q.lineTo(9.5 + s, -12.3); q.moveTo(7.5 + s * .8, -8.8); q.lineTo(5.3 + s, -10.8); } q.stroke();
  }
  function schlitten(dt) {
    if (!o.schlitten) { fahrt = null; return; }
    if (!fahrt) { if ((fahrtIn -= dt) > 0) return; fahrt = { t: 0 }; }
    fahrt.t += dt; const d = o.breit ? 19 : 14, q = fahrt.t / d; if (q > 1) { fahrt = null; fahrtIn = 55 + R() * 40; return; }
    const li = .20, re = (o.breit ? W / b - vor : 1.02) + .42, ort = u => { const e = 1 - Math.max(0, 1 - u) ** 2.4; return [(li + (re - li) * u) * b, (.475 - (o.breit ? .245 : .205) * e + .05 * u * u + .005 * Math.sin(T * 1.3 + u * 20)) * h]; };   // steigt hinter dem Berg auf
    const s = (o.breit ? 1.35 : 1.0) * Math.min(1.35, b / 390), len = (re - li) * b;
    for (const f of glanz) { f.t += dt; f.y += 5 * dt; } glanz = glanz.filter(f => f.t < f.d);
    if (R() < dt * 34) { const [x, y] = ort(q - 20 * s / len); glanz.push({ x: x - R() * 14 * s, y: y + (2 + R() * 8) * s, t: 0, d: .8 + R() * 1.7, r: .5 + R() * 1.1 }); }
    for (const f of glanz) { g.globalAlpha = Math.sin(Math.PI * f.t / f.d) * .85; g.fillStyle = '#ffe7a8'; g.beginPath(); g.arc(f.x, f.y, f.r * s, 0, 6.3); g.fill(); } g.globalAlpha = 1;
    const farbe = o.zeit === 'nacht' ? '#050a1c' : '#241f3c';
    g.fillStyle = g.strokeStyle = farbe; g.lineCap = g.lineJoin = 'round';
    const an_ = u => { const [x, y] = ort(u), [x2, y2] = ort(u + .004); return [x, y, Math.atan2(y2 - y, x2 - x)]; };
    // heller Schein dahinter, damit der Schattenriss lesbar bleibt
    { const [x, y] = ort(q + 34 * s / len), v = g.createRadialGradient(x, y, 0, x, y, 78 * s); v.addColorStop(0, o.zeit === 'nacht' ? 'rgba(150,180,235,.34)' : 'rgba(255,225,190,.35)'); v.addColorStop(1, 'rgba(150,180,235,0)'); g.fillStyle = v; g.fillRect(x - 80 * s, y - 80 * s, 160 * s, 160 * s); g.fillStyle = farbe; }
    g.lineWidth = .6 * s; g.beginPath(); { const [x, y] = ort(q + 9 * s / len), [x2, y2] = ort(q + 84 * s / len); g.moveTo(x, y - 1 * s); g.lineTo(x2, y2 - 2 * s); } g.stroke();
    for (let i = 0; i < 3; i++) { const [x, y, w] = an_(q + (30 + i * 25) * s / len); g.save(); g.translate(x, y); g.rotate(w); g.scale(s, s); rentier(g, T * 7 + i * 1.9); g.restore(); }
    const [x, y, w] = an_(q); g.save(); g.translate(x, y); g.rotate(w); g.scale(s, s);
    g.beginPath(); g.moveTo(-13, -8); g.quadraticCurveTo(-13, 3, -6, 3.4); g.lineTo(5, 3.4); g.quadraticCurveTo(10, 3, 10.5, -3); g.quadraticCurveTo(7, -1, 4, -3); g.lineTo(-7, -3); g.quadraticCurveTo(-9, -8, -13, -8); g.fill();
    g.lineWidth = 1.1; g.beginPath(); g.moveTo(-13, 6.6); g.lineTo(8, 6.6); g.quadraticCurveTo(14, 6.4, 13, 1.6); g.moveTo(-7, 3); g.lineTo(-7, 6.6); g.moveTo(4, 3); g.lineTo(4, 6.6); g.stroke();
    g.beginPath(); g.ellipse(-6.5, -7.5, 5.4, 5.6, -.3, 0, 6.3); g.fill();
    g.beginPath(); g.ellipse(2.2, -6.2, 3.4, 4.4, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(3, -11.6, 2.3, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(.8, -12.6); g.quadraticCurveTo(1.5, -17, -3.2, -15.4); g.lineTo(5, -12.8); g.fill(); g.beginPath(); g.arc(-3.4, -15.1, 1, 0, 6.3); g.fill();
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(3.4, -7.6); g.lineTo(8, -7); g.stroke(); g.restore();
  }
  function lauf(t) {
    if (!an) return; requestAnimationFrame(lauf); if (t - letzte < 24) return;
    const dt = letzte ? Math.min(t - letzte, 80) / 1000 : 0; letzte = t; T += dt; g.clearRect(-vor * b, 0, W, h);
    polarlicht(dt); voegel(dt); schlitten(dt);
  }
  function mass() { const p = Math.min(devicePixelRatio || 1, o.breit ? 1.5 : 2); W = c.clientWidth; h = c.clientHeight; b = o.breit ? W / 2.55 : W; vor = o.breit ? .8 : o.schub || 0; const w = Math.round(W * p), z = Math.round(h * p); if (c.width !== w || c.height !== z) { c.width = w; c.height = z; } g = c.getContext('2d'); g.setTransform(p, 0, 0, p, vor * b * p, 0); }
  return {
    start(opt) { o = opt; c = opt.canvas; mass(); if (!an) { an = true; letzte = 0; requestAnimationFrame(lauf); } }, stop() { an = false; }, mass: () => c && mass(), laeuft: () => an,
    jetzt(w) { if (w === 'licht') { lichtAn = 60; licht = 1; } if (w === 'voegel') { schwarm = null; schwarmIn = 0; } if (w === 'schlitten') { fahrt = null; fahrtIn = 0; o.schlitten = true; } }
  };
})();
