/* Silvester: Feuerwerk über dem Dorf und weit hinten bei den Bergen. Schnee, Dorf und Berge leuchten in der Farbe der Explosion mit.
   Feuerwerk.start({licht, fern, nah, ordner, breit, bereich, text}) / stop() / mass()
   licht, fern, nah: Leinwände. fern liegt hinter den Bergen (Maske himmel.webp), nah hinter Bäumen und Häusern (Maske vorn.webp), beides im CSS.
   ordner: licht.jpg, acht in 3D gerechnete Graubilder (oben Tal, unten Berge, je vier Lichter von links nach rechts), aus feuerlicht.py im Zweig werkstatt.
   bereich(): sichtbarer Teil als [links, rechts] in Handybild-Breiten. text(): Rechtecke der Überschrift, dort wird das Feuerwerk zarter.
   Orte: x in Handybild-Breiten, y als Anteil der Höhe. Gerechnet wird in Handybild-Breiten (Höhe = 1,45).
   Zum Testen: Feuerwerk.jetzt('weide', .5, .28, false) und Feuerwerk.finale() */
const Feuerwerk = (() => {
  const R = Math.random, zw = (a, e) => a + R() * (e - a), wahl = l => l[R() * l.length | 0], PI2 = Math.PI * 2, HOCH = 1.45;
  const F = { gold: [255, 190, 96], silber: [226, 234, 255], rot: [255, 66, 58], gruen: [84, 244, 128], blau: [84, 128, 255], violett: [186, 96, 255], orange: [255, 132, 44], rosa: [255, 104, 172], tuerkis: [74, 226, 232] };
  const BUNT = ['rot', 'gruen', 'blau', 'violett', 'orange', 'rosa', 'tuerkis'], PAARE = [['rot', 'gold'], ['blau', 'silber'], ['violett', 'tuerkis'], ['gruen', 'gold'], ['rosa', 'silber'], ['tuerkis', 'rosa'], ['orange', 'violett'], ['blau', 'rot']];
  const LAMPEN = [-.5, .15, .85, 1.45];                      // Orte der gerechneten Lichter, wie ORTE in feuerlicht.py
  let o = null, an = false, lauf = 0, letzte = 0, T = 0, b = 1, h = 1, vor = 0, guete = 1, langsam = 0, nr = 0;
  let raketen = [], blumen = [], glut = [], rauch = [], spaeter = [], naechste = 0, zuletzt = { x: 9, art: '' }, texte = [], textIn = 0;
  let karten = null, kartenVon = '', kc = null, kg = null, gl = null, L = null;

  /* ---------- Stempel: weiche Lichtpunkte und Rauch, je Farbe einmal gezeichnet ---------- */
  const leinwand = (w, z) => { const k = document.createElement('canvas'); k.width = w; k.height = z; return k; }, stempel = {};
  const rgb = (f, a) => `rgba(${f[0] | 0},${f[1] | 0},${f[2] | 0},${a})`;
  const hell = (f, q) => f.map(v => v + (255 - v) * q);
  function punkt(name) {
    if (stempel[name]) return stempel[name];
    const f = F[name], k = leinwand(64, 64), g = k.getContext('2d'), v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, hell(f, .85), 1], [.10, hell(f, .55), .85], [.24, f, .34], [.5, f, .10], [1, f, 0]].forEach(([p, c, a]) => v.addColorStop(p, rgb(c, a)));
    g.fillStyle = v; g.fillRect(0, 0, 64, 64); return stempel[name] = k;
  }
  function schein(name) {                                    // sehr weich, für das Leuchten in der Luft
    const n = 's' + name; if (stempel[n]) return stempel[n];
    const f = F[name], k = leinwand(128, 128), g = k.getContext('2d'), v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i++) v.addColorStop(i / 10, rgb(f, (1 - i / 10) ** 2.4)); g.fillStyle = v; g.fillRect(0, 0, 128, 128); return stempel[n] = k;
  }
  function wolke(name, i) {                                  // Rauch: viele weiche Ballen übereinander, eingefärbt
    const n = `w${name}${i}`; if (stempel[n]) return stempel[n];
    if (name !== 'grau') { const w = wolke('grau', i), k = leinwand(128, 128), g = k.getContext('2d'); g.drawImage(w, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rgb(hell(F[name], .15), 1); g.fillRect(0, 0, 128, 128); return stempel[n] = k; }
    const k = leinwand(128, 128), g = k.getContext('2d');
    for (let q = 0; q < 60; q++) { const w = R() * PI2, d = 44 * Math.sqrt(R()), r = zw(6, 19), x = 64 + Math.cos(w) * d, y = 64 + Math.sin(w) * d * .8, v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, 'rgba(150,160,185,.17)'); v.addColorStop(1, 'rgba(150,160,185,0)'); g.fillStyle = v; g.fillRect(0, 0, 128, 128); }
    return stempel[n] = k;
  }

  /* ---------- Sterne: Jede Gruppe fliegt nach einer Formel (Luftwiderstand k, Fallen g), dadurch kennt jeder Funke seinen Schweif ohne Gedächtnis ---------- */
  function gruppe(e, p) {
    const n = Math.max(6, Math.round(p.n * (e.fern ? .5 : 1) * (.55 + .45 * guete)));
    const q = { t0: 0, k: 2.3, fall: .05, d: 1.9, schweif: .22, teile: 3, w: 1, f: 'gold', f2: null, blink: 0, knister: 0, kopf: 1, ...p, n, vx: new Float32Array(n), vy: new Float32Array(n), ph: new Float32Array(n), ox: null, oy: null };
    const ziele = [];
    for (let i = 0; i < n; i++) {
      let x, y, z;
      if (p.form) [x, y, z] = p.form(i, n);
      else { const s = 1 - 2 * (i + .5) / n, w = i * 2.39996 + R() * .35, r = Math.sqrt(1 - s * s); x = r * Math.cos(w); y = s; z = r * Math.sin(w); const m = zw(1 - (p.streu ?? .08), 1); x *= m; y *= m; z *= m; [y, z] = [y * .92 - z * .39, y * .39 + z * .92]; }
      ziele.push([x * (1 + z * .12), y * (1 + z * .12), z]);
    }
    ziele.sort((u, v) => u[2] - v[2]);                       // hinten zuerst, vorn heller
    ziele.forEach(([x, y], i) => { q.vx[i] = x * p.r * e.m * q.k; q.vy[i] = y * p.r * e.m * q.k; q.ph[i] = R(); });
    q.g = q.fall * e.m * q.k; return q;
  }
  const ring = (kipp, dreh) => (i, n) => { const w = i / n * PI2, x = Math.cos(w), y = Math.sin(w) * kipp; return [x * Math.cos(dreh) - y * Math.sin(dreh), x * Math.sin(dreh) + y * Math.cos(dreh), Math.sin(w) * .8]; };
  const kern = f => ({ n: 26, r: .42, f, k: 2.6, d: 1.5, schweif: .1, streu: .5, w: .9 });
  const SORTEN = {
    kugel(e, [a, c]) { return [gruppe(e, { n: 128, r: 1, f: a, f2: c, d: 2.3, schweif: .30, teile: 4 }), gruppe(e, { ...kern(c) })]; },
    chrysantheme(e, [a, c]) { return [gruppe(e, { n: 104, r: 1.1, f: 'gold', f2: a, k: 1.9, d: 2.8, schweif: .62, teile: 5, w: .85 }), gruppe(e, { n: 44, r: .55, f: c, d: 1.9, schweif: .2 })]; },
    weide(e) { return [gruppe(e, { n: 100, r: 1.12, f: 'gold', f2: 'orange', k: 1.55, fall: .115, d: 4.3, schweif: 1.05, teile: 6, w: .72, streu: .35, kopf: .7, flimmer: 1 })]; },
    palme(e, [a]) { return [gruppe(e, { n: 16, r: 1.18, f: 'gold', f2: 'gold', k: 1.7, fall: .13, d: 2.7, schweif: .75, teile: 5, w: 1.8, streu: .22, kopf: 1.1, flimmer: 1 }), gruppe(e, { n: 20, r: .4, f: a, d: 1.3, schweif: .1 })]; },
    ring(e, [a, c]) { const w = zw(-.7, .7); return [gruppe(e, { n: 58, r: 1.15, f: a, d: 2.2, schweif: .16, form: ring(zw(.28, .5), w) }), gruppe(e, { n: 80, r: .62, f: c, d: 2.1, schweif: .22 })]; },
    knister(e, [a]) { return [gruppe(e, { n: 96, r: 1, f: a, f2: 'gold', d: 1.8, schweif: .3 }), gruppe(e, { n: 60, r: .96, t0: .25, f: 'gold', d: 2.9, schweif: .04, w: .6, knister: 1, kopf: 0, streu: .5 })]; },
    blink(e, [a]) { return [gruppe(e, { n: 40, r: .8, f: a, d: 1.4, schweif: .16 }), gruppe(e, { n: 82, r: 1.08, f: 'silber', k: 1.9, fall: .07, d: 3.6, schweif: .03, streu: .45, blink: 1, w: .8 })]; },
    teiler(e, [a, c]) { e.teilt = { t: .62, f: c }; return [gruppe(e, { n: 15, r: .92, f: a, k: 1.7, d: .72, schweif: .34, w: 1.7, kopf: 1.6, streu: .06, bleibt: 1 })]; },
    mehrfach(e, [a, c]) { e.nach = { t: .75, n: 6, f: [a, c] }; return [gruppe(e, { n: 54, r: .85, f: a, f2: 'silber', d: 1.6, schweif: .18 })]; }
  };
  const NAH = ['kugel', 'kugel', 'chrysantheme', 'chrysantheme', 'weide', 'weide', 'palme', 'ring', 'knister', 'blink', 'teiler', 'mehrfach'], FERN = ['kugel', 'kugel', 'kugel', 'chrysantheme', 'weide', 'ring', 'knister', 'palme'];

  function platzen(x, y, m, fern, art, farben, leise) {
    const e = { x, y, m, fern, art, t: 0, f: farben[0], c: art === 'weide' ? 'gold' : farben[0], leise };
    e.gruppen = SORTEN[art](e, farben); e.d = Math.max(...e.gruppen.map(g => g.t0 + g.d)); if (e.nach) e.d = Math.max(e.d, 1.2);
    if (art === 'weide' || art === 'palme') e.f = 'gold';
    blumen.push(e);
    if (!leise) for (let i = 0; i < (fern ? 2 : 4); i++) rauch.push({ x: x + zw(-.4, .4) * m, y: y + zw(-.4, .35) * m * 1.5, r: m * zw(.45, .8), s: R() * PI2, n: R() * 3 | 0, t: -zw(.15, .5), d: zw(5, 8.5), fern, f: e.f });
    if (rauch.length > 46) rauch.splice(0, rauch.length - 46);
  }
  /* Rakete: steigt aus dem Dorf oder hinter dem Bergkamm auf und wird oben langsamer */
  function rakete(x, y, m, fern, art, farben) {
    const start = fern ? y + zw(.16, .26) : .60 * HOCH, schraeg = zw(-.05, .05) * (fern ? .4 : 1);
    raketen.push({ x0: x - schraeg, x, y0: start, y, m, fern, art, farben, t: 0, d: fern ? zw(.8, 1.2) : zw(1.15, 1.65), w: R() * 9, zick: R() < .3 ? .004 : .0012 });
  }
  function los(fern, wunsch = {}) {
    const [li, re] = o.bereich(); let x = 0;
    for (let i = 0; i < 8; i++) { x = zw(li + .1, re - .1); if (Math.abs(x - zuletzt.x) > .24) break; }
    let art = wahl(fern ? FERN : NAH); if (art === zuletzt.art) art = wahl(fern ? FERN : NAH);
    zuletzt = { x, art }; const tief = R();                  // je weiter weg, desto kleiner und tiefer
    const m = fern ? .045 + .055 * (1 - tief) : zw(.155, .245) * (o.breit ? 1.12 : 1) * (art === 'weide' ? 1.12 : 1), y = fern ? zw(.215, .245) + .075 * tief : zw(.20, .345);
    rakete(wunsch.x ?? x, (wunsch.y ?? y) * HOCH, wunsch.m ?? m, fern, wunsch.art ?? art, wunsch.farben ?? wahl(PAARE));
  }
  /* Leuchtkugeln aus dem Dorf: kleine bunte Sterne, die nacheinander zwischen den Dächern aufsteigen */
  function leuchtkugeln() {
    const [li] = o.bereich(), x = wahl([-.44, -.2, .05, .13, .19].filter(q => q > li + .02)) ?? .13, n = 5 + R() * 5 | 0, f = wahl(BUNT), g = wahl([...BUNT, 'silber']);
    for (let i = 0; i < n; i++) dann(i * zw(.32, .42), () => { glut.push({ x, y: .555 * HOCH, u: zw(-.035, .035), v: -zw(.30, .37), g: .20, t: 0, d: zw(1.25, 1.6), w: 2.1, f: i % 2 ? f : g, fern: false, licht: .22 }); });
  }
  const dann = (t, fn) => spaeter.push({ t: T + t, fn });
  function finale() { const n = o.breit ? 13 : 10; for (let i = 0; i < n; i++) dann(i * .42 + zw(0, .3), () => los(i % 3 === 1)); dann(n * .42 + .5, () => { los(false, { art: 'weide', m: .21 }); los(false, { art: 'weide' }); }); return n * .42 + 2; }
  /* Regie: Es wird zufällig ausgesucht, was kommt und wie lange danach Ruhe ist. In der ersten Stunde des Jahres ist mehr los */
  function regie() {
    const d = new Date(), voll = d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 ? .4 : 1, z = R(); let dauer = 0;
    if (z < .27) los(false);
    else if (z < .47) { los(true); if (R() < .5) dann(zw(.2, 1.4), () => los(true)); }
    else if (z < .60) { los(false); dann(zw(.15, .9), () => los(false)); }
    else if (z < .73) { const n = 3 + R() * 4 | 0; for (let i = 0; i < n; i++) dann(i * zw(.18, .5), () => los(true)); dauer = 1.5; }
    else if (z < .86) { los(false); dann(zw(.3, 1), () => los(true)); dann(zw(.8, 1.8), () => los(false)); if (R() < .5) dann(zw(1.2, 2.4), () => los(true)); dauer = 1.5; }
    else if (z < .94) { leuchtkugeln(); if (R() < .5) dann(zw(1, 2.5), () => los(true)); dauer = 2; }
    else dauer = finale() + zw(3, 6);
    naechste = dauer + (.9 + Math.min(12, -Math.log(1 - R()) * 4.2)) * voll;   // meist kurz, manchmal lange still
  }

  /* ---------- Zeichnen ---------- */
  const flug = (q, i, t, e) => { const a = Math.exp(-q.k * t), s = (1 - a) / q.k; return [e.x + (q.ox ? q.ox[i] : 0) + q.vx[i] * s, e.y + (q.oy ? q.oy[i] : 0) + q.vy[i] * s + q.g / q.k * (t - s)]; };
  function sterne(g, e, q, strich) {
    const t = e.t - q.t0; if (t <= 0 || t >= q.d) return;
    const u = t / q.d, kraft = (q.bleibt ? 1 : u < .5 ? 1 : ((1 - u) / .5) ** 1.35), name = q.f2 && u > .42 ? q.f2 : q.f, heiss = Math.max(0, 1 - t / .22) * (e.leise ? .3 : 1), misch = q.f2 ? Math.min(1, Math.max(0, (u - .32) / .2)) : 0;
    const f = hell(F[q.f].map((v, i) => v + (F[q.f2 || q.f][i] - v) * misch), heiss * .8), w = strich * q.w * (e.fern ? .62 : e.leise ? .6 : 1), p = punkt(name);
    if (q.knister) {                                         // kurze weiße Blitze, jeder für sich
      if (u < .3) return; const s = b * .018 * (e.fern ? .4 : 1);
      for (let i = 0; i < q.n; i++) if (R() < .17 * Math.min(1, (1 - u) * 2.5)) { const [x, y] = flug(q, i, t, e), r = s * zw(.5, 1.25); g.globalAlpha = zw(.6, 1); g.drawImage(punkt(R() < .6 ? 'silber' : 'gold'), (x + zw(-.02, .02) * e.m * 5) * b - r, (y + zw(-.02, .02) * e.m * 5) * b - r, 2 * r, 2 * r); }
      return;
    }
    const lagen = 3, je = Math.ceil(q.n / lagen);
    if (!q.blink) for (let l = 0; l < lagen; l++) {          // drei Tiefen, jede in einem Zug: das hält die Zahl der Zeichenbefehle klein
      const tiefe = .5 + .25 * l;
      for (let s = 0; s < q.teile; s++) {
        const t1 = Math.max(0, t - q.schweif * s / q.teile), t2 = Math.max(0, t - q.schweif * (s + 1) / q.teile); if (t1 <= 0) break;
        const a = kraft * tiefe * (1 - s / q.teile) ** 1.5 * (q.flimmer && s ? zw(.7, 1.05) : 1);
        g.beginPath(); for (let i = l * je; i < Math.min(q.n, (l + 1) * je); i++) { const A = flug(q, i, t1, e), B = flug(q, i, t2, e); g.moveTo(A[0] * b, A[1] * b); g.lineTo(B[0] * b, B[1] * b); }
        if (s < 2 && !e.fern && guete > .6) { g.strokeStyle = rgb(f, (a * .2).toFixed(3)); g.lineWidth = w * 3.6; g.stroke(); }
        g.strokeStyle = rgb(s ? f : hell(f, .35), Math.min(1, a).toFixed(3)); g.lineWidth = w * (1 - .45 * s / q.teile); g.stroke();
      }
    }
    if (q.kopf) for (let i = 0; i < q.n; i++) {
      let a = kraft * (.45 + .5 * i / q.n); if (q.blink) a = (t * 5.2 * (.8 + .4 * q.ph[i]) + q.ph[i]) % 1 < .26 && t > .25 ? kraft : 0; else if (u > .45) a *= .55 + .45 * Math.sin(t * 24 + q.ph[i] * 40);
      if (a < .03) continue; const [x, y] = flug(q, i, t, e), r = w * (q.blink ? 6 : 4.8) * q.kopf * (1 + heiss * .8); g.globalAlpha = Math.min(1, a); g.drawImage(p, x * b - r, y * b - r, 2 * r, 2 * r);
    }
    g.globalAlpha = 1;
    // Glitzernde Reste, die aus langen Schweifen fallen
    if (q.flimmer && u > .12) for (let i = 0; i < q.n * (e.fern ? .15 : .5); i++) { const j = R() * q.n | 0, [x, y] = flug(q, j, Math.max(0, t - q.schweif * zw(.2, 1.25)), e), r = b * .0052 * (e.fern ? .5 : 1) * zw(.5, 1.2); g.globalAlpha = kraft * zw(.3, 1); g.drawImage(punkt('gold'), x * b - r, y * b - r, 2 * r, 2 * r); } g.globalAlpha = 1;
  }
  /* Wie hell leuchtet eine Explosion gerade? Kurzer Blitz, dann das Glühen der Sterne */
  const leuchtet = e => { const u = e.t / e.d; return (1.15 * Math.exp(-e.t * 7) + .72 * Math.min(1, e.t * 6) * Math.max(0, 1 - u) ** 1.25) * (e.leise ? .35 : 1); };
  const lampen = Array.from({ length: 8 }, () => [0, 0, 0]);
  function lichtDazu(x, name, kraft, fern, m) {
    const f = F[name], s = LAMPEN.map(q => Math.exp(-(((x - q) / .42) ** 2))), sum = s.reduce((a, c) => a + c, 0) || 1;
    const tal = kraft * (fern ? .13 * m / .07 : m / .17), berg = kraft * (fern ? .85 * Math.sqrt(m / .07) : .6 * m / .2);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const v = (f[k] + (255 - f[k]) * .12) / 255 * s[i] / sum; lampen[i][k] += v * tal; lampen[i + 4][k] += v * berg; }
  }
  function beleuchte() {                                     // Lichtbild einfärben und aufaddieren
    const c = o.licht; if (!L) return; L.globalCompositeOperation = 'copy'; let erste = true, leer = true;
    if (karten) lampen.forEach((f, i) => {
      const s = Math.max(...f); if (s < .012) return; leer = false;
      kg.globalCompositeOperation = 'copy'; kg.drawImage(karten[i], 0, 0); kg.globalCompositeOperation = 'source-in'; kg.fillStyle = rgb(f.map(v => v / s * 255), 1); kg.fillRect(0, 0, kc.width, kc.height);
      L.globalCompositeOperation = erste ? 'copy' : 'lighter'; L.globalAlpha = i > 3 ? .8 * (1 - Math.exp(-s * 1.15)) : .9 * (1 - Math.exp(-s * 1.15)); L.drawImage(kc, 0, 0); erste = false;
    });
    L.globalAlpha = 1; if (leer) { L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, c.width, c.height); }
    for (const f of lampen) f[0] = f[1] = f[2] = 0;
  }
  function ladeKarten() {
    const src = `${o.ordner}/licht.jpg`; if (kartenVon === src) return; kartenVon = src; karten = null; const i = new Image();
    i.onload = () => {
      if (kartenVon !== src) return; const w = i.naturalWidth / 4, z = i.naturalHeight / 2, neu = [];
      for (let n = 0; n < 8; n++) { const k = leinwand(w, z), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(i, n % 4 * w, (n / 4 | 0) * z, w, z, 0, 0, w, z); const d = g.getImageData(0, 0, w, z), p = d.data; for (let q = 0; q < p.length; q += 4) { const a = p[q]; p[q] = p[q + 1] = p[q + 2] = 255; p[q + 3] = a < 4 ? 0 : a; } const f = leinwand(w, z); f.getContext('2d').putImageData(d, 0, 0); neu.push(f); }
      kc = leinwand(w, z); kg = kc.getContext('2d'); if (o) { o.licht.width = w; o.licht.height = z; } L = o?.licht.getContext('2d'); karten = neu;
    };
    i.onerror = () => { if (kartenVon === src) kartenVon = ''; }; i.src = src;
  }
  function schritt(dt) {
    T += dt; const jetzt = spaeter.filter(s => s.t <= T); spaeter = spaeter.filter(s => s.t > T); jetzt.forEach(s => s.fn());
    if ((naechste -= dt) <= 0) regie();
    raketen = raketen.filter(r => {
      r.t += dt; const u = Math.min(1, r.t / r.d), s = 1 - (1 - u) ** 1.9; r.px = r.x0 + (r.x - r.x0) * s + Math.sin(r.t * 17 + r.w) * r.zick * (1 - u); r.py = r.y0 + (r.y - r.y0) * s;
      if (u >= 1) { platzen(r.px, r.py, r.m, r.fern, r.art, r.farben); return false; }
      if (R() < dt * (r.fern ? 26 : 85) * guete) glut.push({ x: r.px, y: r.py + .004, u: zw(-.018, .018), v: zw(.0, .05), g: .07, t: 0, d: zw(.35, .95), w: r.fern ? .5 : .9, f: 'gold', fern: r.fern });
      return true;
    });
    glut = glut.filter(p => { p.t += dt; p.v += p.g * dt; p.x += p.u * dt; p.y += p.v * dt; return p.t < p.d; });
    for (const e of [...blumen]) {
      e.t += dt;
      if (e.teilt && e.t > e.teilt.t) {                      // jeder Stern zerspringt in vier
        const q = e.gruppen[0], z = e.teilt, n = q.n * 4, neu = gruppe(e, { n: n / ((e.fern ? .5 : 1) * (.55 + .45 * guete)), r: .34, t0: z.t, f: z.f, k: 2.4, d: 1.5, schweif: .28, w: 1 }); neu.ox = new Float32Array(neu.n); neu.oy = new Float32Array(neu.n);
        for (let i = 0; i < neu.n; i++) { const j = Math.min(q.n - 1, i / 4 | 0), [x, y] = flug(q, j, z.t, e), w = q.ph[j] * 6 + i % 4 * Math.PI / 2; neu.ox[i] = x - e.x; neu.oy[i] = y - e.y; neu.vx[i] = Math.cos(w) * .34 * e.m * neu.k; neu.vy[i] = Math.sin(w) * .34 * e.m * neu.k; }
        e.gruppen.push(neu); q.d = z.t; e.d = z.t + 1.5; e.teilt = null;
      }
      if (e.nach && e.t > e.nach.t) { const z = e.nach; e.nach = null; for (let i = 0; i < z.n; i++) { const w = i / z.n * PI2 + zw(-.3, .3); dann(zw(0, .5), () => platzen(e.x + Math.cos(w) * e.m * .95, e.y + Math.sin(w) * e.m * .8, e.m * .42, e.fern, 'kugel', [z.f[i % 2], 'silber'], true)); } }
    }
    blumen = blumen.filter(e => e.t < e.d); rauch = rauch.filter(r => (r.t += dt) < r.d);
  }
  function male() {
    const strich = Math.max(.8, b / 390) * 1.05, G = [gl[0], gl[1]];
    for (const g of G) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.setTransform(g.p, 0, 0, g.p, vor * b * g.p, 0); g.lineCap = 'round'; }
    const hellste = blumen.map(e => [e, leuchtet(e)]);
    for (const r of rauch) {                                 // zieht mit dem Wind weg und leuchtet in der Farbe der nächsten Explosion auf
      if (r.t < 0) continue; const g = G[r.fern ? 0 : 1], u = r.t / r.d, gr = r.r * (1 + 1.1 * u) * b, x = (r.x + (.018 + .02 * u) * r.t * (r.fern ? .4 : 1)) * b, y = (r.y + .004 * r.t) * b, a = Math.min(1, r.t * 1.6) * (1 - u) ** 1.4;
      let l = 0, f = r.f; for (const [e, k] of hellste) if (e.fern === r.fern) { const v = k * Math.exp(-((Math.hypot(e.x - r.x, e.y - r.y) / (e.m * 1.9)) ** 2)); if (v > l) { l = v; f = e.f; } }
      g.save(); g.translate(x, y); g.rotate(r.s + u * .5); g.globalAlpha = a * .36; g.drawImage(wolke('grau', r.n), -gr, -gr, 2 * gr, 2 * gr); if (l > .03) { g.globalAlpha = Math.min(1, a * l * .5); g.drawImage(wolke(f, r.n), -gr, -gr, 2 * gr, 2 * gr); } g.restore();
    }
    for (const g of G) g.globalCompositeOperation = 'lighter';
    for (const [e, k] of hellste) {
      const g = G[e.fern ? 0 : 1], x = e.x * b, y = e.y * b; lichtDazu(e.x, e.f, k, e.fern, e.m);
      let r = e.m * b * (e.fern ? 3.6 : 3.1); g.globalAlpha = Math.min(.5, k * (e.fern ? .42 : .30)); g.drawImage(schein(e.f), x - r, y - r, 2 * r, 2 * r);
      if (!e.fern) { G[0].globalAlpha = Math.min(.3, k * .16); r *= 1.7; G[0].drawImage(schein(e.f), x - r, y - r, 2 * r, 2 * r); }        // färbt auch den Himmel dahinter
      if (e.t < .2) { r = e.m * b * (.45 + e.t * 3) * (e.leise ? .7 : 1); g.globalAlpha = (1 - e.t / .2) ** 1.4 * (e.leise ? .4 : 1); g.drawImage(punkt('silber'), x - r, y - r, 2 * r, 2 * r); }
      g.globalAlpha = 1; for (const q of e.gruppen) sterne(g, e, q, strich);
    }
    for (const r of raketen) {
      const g = G[r.fern ? 0 : 1], u = r.t / r.d, x = r.px * b, y = r.py * b, l = (r.fern ? .018 : .062) * (1 - u * .75) * b, v = g.createLinearGradient(x, y, x, y + l), a = r.fern ? .7 : .85; v.addColorStop(0, `rgba(255,226,170,${a})`); v.addColorStop(1, 'rgba(255,150,60,0)');
      g.strokeStyle = v; g.lineWidth = strich * (r.fern ? .8 : 1.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * (r.x - r.x0) / (r.y0 - r.y), y + l); g.stroke(); const s = strich * (r.fern ? 2.6 : 5.5) * zw(.8, 1.15); g.globalAlpha = .9; g.drawImage(punkt('gold'), x - s, y - s, 2 * s, 2 * s); g.globalAlpha = 1;
      if (!r.fern) lichtDazu(r.x, 'gold', .06, false, .16);
    }
    for (const p of glut) { const g = G[p.fern ? 0 : 1], s = strich * p.w * 3.4, q = 1 - p.t / p.d; g.globalAlpha = Math.min(1, q * 1.6) * (p.licht ? 1 : zw(.45, 1)); g.drawImage(punkt(p.f), p.x * b - s, p.y * b - s, 2 * s, 2 * s); if (p.licht) { g.globalAlpha = q * .5; g.strokeStyle = rgb(F[p.f], .6); g.lineWidth = strich * 1.3; g.beginPath(); g.moveTo(p.x * b, p.y * b); g.lineTo((p.x - p.u * .09) * b, (p.y - p.v * .09) * b); g.stroke(); lichtDazu(p.x, p.f, p.licht * q, false, .16); } }
    for (const g of G) {                                     // hinter der Überschrift zarter, damit sie immer lesbar bleibt
      g.globalAlpha = .62; g.globalCompositeOperation = 'destination-out'; g.setTransform(g.p, 0, 0, g.p, 0, 0);
      for (const [x, y, w, z] of texte) g.drawImage(schleier(), x - 44, y - 34, w + 88, z + 68); g.globalAlpha = 1;
    }
  }
  function schleier() {                                      // weiches Rechteck
    if (stempel.schleier) return stempel.schleier; const k = leinwand(96, 64), g = k.getContext('2d'), d = g.createImageData(96, 64), s = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    for (let y = 0; y < 64; y++) for (let x = 0; x < 96; x++) d.data[(y * 96 + x) * 4 + 3] = 255 * s(Math.min(x, 95 - x) / 15) * s(Math.min(y, 63 - y) / 17); g.putImageData(d, 0, 0); return stempel.schleier = k;
  }
  function bild(t, meiner) {
    if (!an || meiner !== lauf) return; requestAnimationFrame(z => bild(z, meiner));
    const roh = letzte ? t - letzte : 16; letzte = t; const dt = Math.min(roh, 60) / 1000; nr++;
    // Kommt das Gerät nicht nach, wird erst die Auflösung kleiner, dann die Zahl der Funken
    langsam += roh > 27 && roh < 400 ? 1 : -.6; if (langsam < 0) langsam = 0; if (langsam > 45 && guete > .45) { guete -= .2; langsam = 0; mass(); }
    if ((textIn -= dt) <= 0) { textIn = 1; texte = lagen(); }
    schritt(dt); male(); if (nr % 2) beleuchte(); else for (const f of lampen) f[0] = f[1] = f[2] = 0;
  }
  function lagen() { const r = o.nah.getBoundingClientRect(), q = r.width / (o.nah.clientWidth || 1) || 1; return o.text().map(t => [(t.left - r.left) / q, (t.top - r.top) / q, t.width / q, t.height / q]); }
  function mass() {
    if (!o) return; const W = o.nah.clientWidth, z = o.nah.clientHeight, p = Math.min(devicePixelRatio || 1, o.breit ? 1.5 : 2) * (guete > .7 ? 1 : .75); h = z; b = o.breit ? W / 2.55 : W; vor = o.breit ? .8 : o.schub || 0; textIn = 0;
    gl = [o.fern, o.nah].map(c => { const w = Math.round(W * p), y = Math.round(z * p); if (c.width !== w || c.height !== y) { c.width = w; c.height = y; } const g = c.getContext('2d'); g.p = p; return g; });
  }
  const leer = () => { for (const c of [o.licht, o.fern, o.nah]) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); } };
  return {
    start(opt) { if (an && o.breit === opt.breit && o.ordner === opt.ordner) return; if (an) this.stop(); o = opt; an = true; ladeKarten(); if (karten) { o.licht.width = kc.width; o.licht.height = kc.height; L = o.licht.getContext('2d'); } mass(); letzte = 0; langsam = 0; naechste = .5; const n = ++lauf; requestAnimationFrame(t => bild(t, n)); },
    stop() { if (!an) return; an = false; lauf++; raketen = []; blumen = []; glut = []; rauch = []; spaeter = []; leer(); },
    mass() { if (an) mass(); }, laeuft: () => an,
    jetzt(art, x, y, fern = false, farben = wahl(PAARE), m = fern ? .08 : .21) { platzen(x, y * HOCH, m, fern, art, farben); }, finale: () => finale(), ruhe(s) { naechste = s; }, guete: () => guete
  };
})();
