/* Die Arbeiter im Tal. hack und bau arbeiten an ihrem Platz, zug und frau gehen auf einer Bahn durchs Bild.
   Die Bilder kommen aus dem Zweig werkstatt (arbeiter.py, laeufer.py) und enthalten Schatten und Licht der Tageszeit schon.
   Arbeiter.start({canvas, ordner, stimmung, breit, plan, still}) / stop()
   plan kommt aus landschaften.json (ausbau.arbeiter), geschrieben von packen.py. Alle Orte sind Anteile des Handybilds.
   Platz: lage, raster, ms je Bild. Ein Ablauf ist mehrmals "schlag" (Bilder von 0 bis schlag), dann "rest" bis zum Ende.
   Bahn:  kasten um den Anker, takt (ms je Bild), weg (Weg je Gangzyklus), bahn [[Ort, x, y], ...], maske = was davor steht.
   mund: Ort des Mundes je Bild, dort entstehen die Atemwolken. */
const Arbeiter = (() => {
  const OBEN = .53, HOCH = .43;                                  // Streifen der Leinwand, Anteile der Bildhöhe
  const R = Math.random, REIHE = ['frau', 'bau', 'hack', 'zug'], MASS = { frau: .56, bau: .80, hack: .94, zug: 1 };
  let o = {}, c, g, b, h, vor, an = false, letzte = 0, schluessel = '', leute = [], wolken = [], spaene = [], puff = null, schein = null, buehne = null, boden = null;
  const lade = s => new Promise(ok => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = () => ok(null); i.src = s; });
  const zeit = () => o.stimmung.split('-')[0], links = () => o.breit ? -.86 : -.06 - (o.schub || 0), rechts = () => o.breit ? 1.8 : 1.06;
  function hole() {                                              // Bilder zur Tageszeit laden, erst dann tauschen
    const k = `${o.ordner}/${o.stimmung}/${o.breit}`; if (k === schluessel) return; schluessel = k; leute = []; wolken = []; spaene = []; boden = null; leer();
    lade(`${o.ordner}/leben/schatten-${o.stimmung}.webp`).then(i => { if (schluessel === k) { boden = i; if (!an) male(0); } });
    for (const [name, p] of Object.entries(o.plan || {})) if (p.stimmungen.includes(o.stimmung))
      Promise.all([lade(`${o.ordner}/arbeiter/${name}-${o.stimmung}.webp`), p.maske ? lade(`${o.ordner}/arbeiter/${p.maske}`) : null]).then(([i, m]) => {
        if (!i || schluessel !== k) return;
        const l = { name, p, i, m, n: 0, t: R() * 400, da: o.still ? 1 : 0, atem: .5 + R() * 2 };
        if (p.bahn) { l.start = ort(p, p.weg < 0 ? rechts() : links()); l.ende = p.halt === undefined ? ort(p, p.weg < 0 ? links() - p.kasten[2] : rechts()) : ort(p, p.halt); l.w = l.start; l.pause = name === 'zug' ? 2.5 + R() * 5 : 1 + R() * 3; if (o.still) { l.w = ort(p, p.stand); l.pause = 0; } }
        else { l.runden = 1 + R() * p.runden[1] | 0; l.art = 's'; }
        leute.push(l); leute.sort((x, y) => REIHE.indexOf(x.name) - REIHE.indexOf(y.name)); if (!an) male(0);
      });
  }
  /* ---- Bahn: Ort auf dem Weg <-> Stelle im Bild */
  function ort(p, x) { const q = p.bahn; for (let i = 1; i < q.length; i++) if (x <= q[i][1] || i === q.length - 1) { const [a, u] = q[i - 1], [d, v] = q[i]; return a + (d - a) * (x - u) / (v - u); } }
  function stelle(p, w) { const q = p.bahn, s = q[1][0] - q[0][0], i = Math.max(0, Math.min(q.length - 2, Math.floor((w - q[0][0]) / s))), t = (w - q[i][0]) / s; return [q[i][1] + (q[i + 1][1] - q[i][1]) * t, q[i][2] + (q[i + 1][2] - q[i][2]) * t]; }
  /* ---- Ablauf */
  function weiter(l, dt) {
    const p = l.p; let halt = 0;
    if (p.bahn) {
      if (l.pause > 0) { l.pause -= dt / 1000; if (l.pause <= 0) { l.w = l.start; l.n = 0; l.t = 0; } return; }
      l.t += dt; while (l.t >= p.takt && halt++ < 8) { l.t -= p.takt; l.n = (l.n + 1) % p.ms; l.w += p.weg / p.ms; }        // der Ort springt genau mit dem Bild, so rutscht kein Fuss
      if (p.weg < 0 ? l.w < l.ende : l.w > l.ende) l.pause = p.pause[0] + R() * (p.pause[1] - p.pause[0]);
      return;
    }
    l.t -= dt;
    while (l.t <= 0 && halt++ < 8) {
      l.n++;
      if (l.art === 's' && l.n >= (l.runden > 0 ? p.schlag : p.bis)) { if (l.runden-- > 0) l.n = 0; else { l.art = 'r'; l.n = p.rest; } }
      else if (l.art === 'r' && l.n >= p.ms.length) { l.art = 's'; l.n = 0; l.runden = p.runden[0] + R() * (p.runden[1] - p.runden[0] + 1) | 0; }
      l.t += p.ms[l.n] * (l.n === 0 ? .6 + R() * .9 : 1);
      if (l.n === p.treffer && p.funke) splitter(l.art === 'r' || l.runden <= 0 ? 9 : 5, p.funke);
    }
  }
  function splitter(n, [x, y]) { for (let k = 0; k < n; k++) spaene.push({ x: x + (R() - .5) * .012, y: y - R() * .004, u: (R() - .45) * .17, v: -.07 - R() * .13, d: R() * 6, r: (R() - .5) * 26, l: .0022 + R() * .0034, t: 0, z: y + .030 + R() * .022, f: R() < .5 ? '#d9ad78' : '#b98650' }); }
  function spanbild(dt) {
    spaene = spaene.filter(s => (s.t += dt) < 1.5);
    for (const s of spaene) {
      if (s.y < s.z || s.v < 0) { s.v += .62 * dt; s.x += s.u * dt; s.y += s.v * dt; s.d += s.r * dt; }
      g.save(); g.translate(s.x * b, s.y * h); g.rotate(s.d); g.globalAlpha = Math.min(1, (1.5 - s.t) * 3) * (zeit() === 'mittag' ? 1 : .7); g.fillStyle = s.f; g.fillRect(-s.l * b, -.0009 * b, 2 * s.l * b, .0018 * b); g.restore();
    }
  }
  /* ---- Atem und Laternenschein */
  function fleck(farben) { const s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), v = q.createRadialGradient(32, 32, 0, 32, 32, 32); farben.forEach(([a, f]) => v.addColorStop(a, f)); q.fillStyle = v; q.fillRect(0, 0, 64, 64); return s; }
  function atme(l, dt, x, y) {
    l.atem -= dt; if (l.atem > 0) return; if (l.hauch === undefined) l.hauch = 7;
    const s = MASS[l.name], r = l.p.blick; wolken.push({ x: x + r * .004 * s, y, u: r * (.012 + R() * .006) * s, v: -(.004 + R() * .004) * s, r: .0030 * s, w: (.0095 + R() * .004) * s, t: 0, l: 1.3 + R() * .5, a: .20 });
    if (--l.hauch > 0) l.atem = .055; else { l.hauch = undefined; l.atem = l.name === 'hack' ? 1.7 + R() * .6 : 2.3 + R() * .9; }
  }
  function wolkenbild(dt) {
    puff ||= fleck([[0, 'rgba(255,255,255,1)'], [.5, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]); const k = { morgen: .8, mittag: .9, abend: .75, nacht: .45 }[zeit()];
    wolken = wolken.filter(q => (q.t += dt) < q.l);
    for (const q of wolken) { const t = q.t / q.l, f = Math.exp(-q.t * 1.6); q.x += q.u * f * dt * 2; q.y += q.v * dt; const r = (q.r + q.w * Math.sqrt(t)) * b; g.globalAlpha = q.a * k * Math.min(1, t * 9) * (1 - t) ** 1.4; g.drawImage(puff, q.x * b - r, q.y * h - r, 2 * r, 2 * r); }
    g.globalAlpha = 1;
  }
  function glanz(x, y, r, a, fl = 1) { schein ||= fleck([[0, 'rgba(255,190,110,1)'], [.35, 'rgba(255,150,70,.42)'], [1, 'rgba(255,120,40,0)']]); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(schein, (x - r) * b, y * h - r * b * fl, 2 * r * b, 2 * r * b * fl); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  /* ---- Zeichnen */
  function leer() { if (g) g.clearRect(-vor * b, OBEN * h, c.clientWidth, HOCH * h + 1); }
  function laeufer(l, dt) {
    const p = l.p; if (l.pause > 0) return; const [u, v] = stelle(p, l.w), [dx, dy, w, z] = p.kasten, x = u + dx, y = v + dy, [sp, bw, bh] = p.raster, licht = p.licht?.includes(o.stimmung) && p.lampe?.[l.n], hell = zeit() === 'nacht' ? 1 : .6;
    if (x > rechts() + .02 || x + w < links() - .02) return;
    // Erst auf eine eigene kleine Flaeche, dann wegnehmen, was davor steht
    const pr = Math.min(devicePixelRatio || 1, o.breit ? 2 : 3), m = Math.ceil(w * b * pr), n = Math.ceil(z * h * pr); buehne ||= document.createElement('canvas'); if (buehne.width < m || buehne.height < n) { buehne.width = Math.max(m, buehne.width); buehne.height = Math.max(n, buehne.height); }
    const q = buehne.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, m, n); q.imageSmoothingQuality = 'high'; q.drawImage(l.i, l.n % sp * bw, Math.floor(l.n / sp) * bh, bw, bh, 0, 0, m, n);
    if (l.m) { const [a, d, e, f] = p.davor; q.globalCompositeOperation = 'destination-out'; q.drawImage(l.m, (a - x) * b * pr, (d - y) * h * pr, e * b * pr, f * h * pr); }
    const frei = !(p.halt !== undefined && u > p.halt - .13);
    if (licht && frei) glanz(u + licht[0], v + .004, .075, .42 * hell, .30);
    g.globalAlpha = l.da; g.drawImage(buehne, 0, 0, m, n, x * b, y * h, w * b, z * h); g.globalAlpha = 1;
    if (licht && frei) glanz(u + licht[0], v + licht[1], .026, .75 * hell);
    if (dt && frei) atme(l, dt / 1000, u + p.mund[l.n][0], v + p.mund[l.n][1]);
  }
  function male(dt) {
    leer(); if (!g) return;
    if (boden) g.drawImage(boden, .36 * b, .70 * h, .24 * b, .20 * h);          // Schatten des Briefkastens liegt unter allen, der Kasten selbst (leben.js) steht davor
    for (const l of leute) {
      if (dt) { weiter(l, dt); l.da = Math.min(1, l.da + dt / 700); }
      if (l.p.bahn) { laeufer(l, dt); continue; }
      const [x, y, w, z] = l.p.lage, [sp, bw, bh] = l.p.raster; g.globalAlpha = l.da; g.drawImage(l.i, l.n % sp * bw, Math.floor(l.n / sp) * bh, bw, bh, x * b, y * h, w * b, z * h); g.globalAlpha = 1;
      if (dt && l.p.mund) atme(l, dt / 1000, ...l.p.mund[l.n]);
    }
    if (dt) { spanbild(dt / 1000); wolkenbild(dt / 1000); }
  }
  function lauf(t) { if (!an) return; requestAnimationFrame(lauf); if (t - letzte < 15) return; const dt = letzte ? Math.min(t - letzte, 100) : 0; letzte = t; male(dt); }
  function mass() {
    const p = Math.min(devicePixelRatio || 1, o.breit ? 2 : 3), W = c.clientWidth; h = c.clientHeight / HOCH; b = o.breit ? W / 2.55 : W; vor = o.breit ? .8 : o.schub || 0;
    const w = Math.round(W * p), z = Math.round(c.clientHeight * p); if (c.width !== w || c.height !== z) { c.width = w; c.height = z; }
    g = c.getContext('2d'); g.setTransform(p, 0, 0, p, vor * b * p, -OBEN * h * p); g.imageSmoothingQuality = 'high'; if (!an) male(0);
  }
  return {
    start(opt) { o = opt; c = opt.canvas; mass(); hole(); if (o.still) { an = false; wolken = []; spaene = []; leute.forEach(l => { l.n = 0; l.da = 1; if (l.p.bahn) { l.w = ort(l.p, l.p.stand); l.pause = 0; } }); male(0); } else if (!an) { an = true; letzte = 0; requestAnimationFrame(lauf); } },
    stop() { an = false; }, weg() { an = false; schluessel = ''; leute = []; if (c) leer(); }, mass: () => c && mass(),
    zeig(n, orte = {}) { an = false; wolken = []; leute.forEach(l => { l.da = 1; if (l.p.bahn) { l.n = n % l.p.ms; l.pause = 0; l.w = ort(l.p, orte[l.name] ?? l.p.stand); } else l.n = Math.min(n, l.p.ms.length - 1); }); male(0); }, da: () => leute.length
  };
})();
