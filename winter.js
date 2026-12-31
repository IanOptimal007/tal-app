/* Schneefall in drei Tiefen und Rauch aus dem Schornstein.
   Winter.start(canvas, {schnee, sturm, nacht, rauch:[x,y]}) / Winter.stop()
   Positionen in Anteilen des Bildes. Zeichnet nur, solange es läuft. */
const Winter = (() => {
  let c, x, b, h, u, vor, o = {}, an = false, letzte = 0, T = 0, flocken = [], puffs = [], sprite, rauchBild;
  const R = Math.random;
  function bilder() {                                   // einmal vorzeichnen, danach nur noch stempeln
    const mach = (n, stufen) => { const k = document.createElement('canvas'); k.width = k.height = n; const g = k.getContext('2d'), v = g.createRadialGradient(n/2, n/2, 0, n/2, n/2, n/2); stufen.forEach(([p, a]) => v.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = v; g.fillRect(0, 0, n, n); return k; };
    sprite = [mach(16, [[0, 1], [.55, .95], [1, 0]]), mach(32, [[0, 1], [.4, .85], [1, 0]]), mach(64, [[0, .75], [.35, .5], [1, 0]])];
    rauchBild = mach(96, [[0, .5], [.45, .24], [1, 0]]);
  }
  // hinten: viele, klein, langsam. Mitte: normal. Vorne: wenige, groß, unscharf, schnell
  const EBENEN = [{ n: 230, r: [1, 1.8], v: [.045, .07], a: .75, w: .5 }, { n: 125, r: [1.9, 3.4], v: [.085, .13], a: .9, w: 1 }, { n: 18, r: [5, 10], v: [.17, .25], a: .5, w: 1.8 }];
  const zwischen = ([a, e]) => a + R() * (e - a);
  function neu() {
    flocken = [];
    EBENEN.forEach((e, i) => { const n = Math.round(e.n * (o.sturm ? 1.5 : 1) * (o.breit ? 2.1 : 1)); for (let k = 0; k < n; k++) flocken.push({ i, x: R() * 1.2 - .1, y: R(), r: zwischen(e.r), v: zwischen(e.v), s: R() * 6.28, f: .5 + R() * .9 }); });
    flocken.sort((p, q) => p.i - q.i);
    puffs = Array.from({ length: 11 }, (_, k) => ({ t: k / 11, s: R() * 6.28 }));
  }
  function mass() { const p = Math.min(devicePixelRatio || 1, o.breit ? 1.5 : 2); b = c.clientWidth; h = c.clientHeight; u = o.breit ? b / 2.55 : b; vor = (o.breit ? .8 : o.schub || 0) * u; if (c.width !== Math.round(b * p) || c.height !== Math.round(h * p)) { c.width = Math.round(b * p); c.height = Math.round(h * p); } x = c.getContext('2d'); x.setTransform(p, 0, 0, p, 0, 0); }
  function bild(t) {
    if (!an) return; requestAnimationFrame(bild);
    if (t - letzte < 15) return;
    const dt = letzte ? Math.min(t - letzte, 60) / 1000 : 0; letzte = t; T += dt;
    x.clearRect(0, 0, b, h);
    const boe = (o.sturm ? .055 : .012) + Math.sin(T * .31) * .012 + Math.sin(T * .83 + 1) * (o.sturm ? .02 : .006);   // Wind kommt in Böen
    const quellen = o.rauch ? [[o.rauch[0], o.rauch[1], 1], ...(o.dorf || []).filter(d => o.breit || d[0] > 0)] : [];
    quellen.forEach(([qx, qy, gr], nr) => { for (const p of puffs) {
      if (!nr) { p.t += dt / 9; if (p.t > 1) { p.t -= 1; p.s = R() * 6.28; } }
      const q = (p.t + nr * .37) % 1, g = (7 + 40 * q) * u / 390 * gr;
      x.globalAlpha = Math.min(1, q * 9) * (1 - q) ** 1.5 * (o.nacht ? .42 : .85) * (nr ? .7 : 1);
      x.drawImage(rauchBild, vor + (qx + (Math.sin(p.s + q * 4) * .012 * q + (boe * 2.6 + .03) * q * q) * gr) * u - g, (qy - .15 * q * gr) * h - g, g * 2, g * 2);
    } });
    if (o.schnee) for (const f of flocken) {
      const e = EBENEN[f.i];
      f.y += f.v * (o.sturm ? 1.25 : 1) * dt; f.x += boe * e.w * dt * 1.6;
      if (f.y > 1.03) { f.y = -.03; f.x = R() * 1.2 - .1; } if (f.x > 1.1) f.x -= 1.2; if (f.x < -.1) f.x += 1.2;
      const oben = Math.min(1, Math.max(.22, (f.y - (o.breit ? .2 : .10)) * 5));             // hinter der Überschrift zarter
      x.globalAlpha = e.a * oben * (o.nacht ? .8 : 1);
      const r = f.r * (o.breit ? 1.25 : b / 390), px = (f.x + Math.sin(T * f.f + f.s) * .008 * e.w) * b;
      x.drawImage(sprite[f.i], px - r, f.y * h - r, r * 2, r * 2);
    }
    x.globalAlpha = 1;
  }
  return {
    start(canvas, opt = {}) { const anders = JSON.stringify(opt) !== JSON.stringify(o); c = canvas; o = opt; if (!sprite) bilder(); mass(); if (!flocken.length || anders) neu(); if (!an) { an = true; letzte = 0; requestAnimationFrame(bild); } },
    stop() { an = false; }, leer() { an = false; if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); }, mass() { if (c) mass(); }, laeuft: () => an
  };
})();
