/* Leben im Tal: Licht in den Fenstern, Briefkasten, Fuchs und Sternschnuppe.
   Leben.start({canvas, nacht, klar, stimmung}) / stop()      stimmung: z. B. "abend-ruhig"
   Leben.bild(ordner, name)      laedt licht-, kasten- und brief-Bild passend zur Landschaft
   Leben.fenster(x, y)           Antippen, Anteile des Bildes; true = Fenster getroffen, Licht wechselt
   Leben.brief(ja)               liegt ein ungelesener Brief im Kasten?
   Leben.fuchs()                 Fuchs sofort kommen lassen (zum Testen) */
const Leben = (() => {
  const R = Math.random, FUCHS = 'bilder/fuchs.webp', LICHT = [.18, .55, .74, .31], KASTEN = [.36, .70, .24, .20];
  // Fenster: Mitte x, y, halbe Breite, halbe Hoehe und der Streifen, den ihr Licht erreicht
  const FENSTER = [{ x: .392, y: .702, b: .052, h: .042, von: 0, bis: .452 }, { x: .528, y: .714, b: .080, h: .046, von: .452, bis: .612 }, { x: .738, y: .706, b: .062, h: .046, von: .612, bis: 1 }];
  const TON = { morgen: ['#ffb48c', .20], mittag: ['#8fb4e8', .06], abend: ['#a87a9c', .55], nacht: ['#5c6ea6', .85] };
  let o = {}, c, g, b, h, W = 0, vor = 0, vorn = null, vornPfad = '', buehne = null, an = false, letzte = 0, T = 0, schluessel = '', pic = {}, streifen = [], post = false, gemischt = true;
  const zu = [0, 0, 0], ziel = [0, 0, 0];                       // 0 = wie im Bild, 1 = umgeschaltet
  let tier = null, naechster = 14 + R() * 16, spuren = [], stern = null, sternIn = 9 + R() * 14, fuchsBild = null, getoent = null, tonStand = '';
  const lade = (s, fertig) => { const i = new Image(); i.onload = () => fertig(i); i.onerror = () => fertig(null); i.src = s; };
  function bild(ordner, name) {
    if (schluessel === ordner + name) return; const k = schluessel = ordner + name; pic = {}; streifen = [];
    for (const art of ['licht', 'kasten', 'brief']) lade(`${ordner}/leben/${art}-${name}.webp`, i => { if (schluessel !== k) return; pic[art] = i; if (art === 'licht' && i) schneide(i); });
  }
  function schneide(i) {                                         // ein Lichtbild je Fenster, weich ueberblendet
    streifen = FENSTER.map((f, n) => {
      const s = document.createElement('canvas'); s.width = i.width; s.height = i.height; const q = s.getContext('2d'), w = i.width, p = v => (v - LICHT[0]) / LICHT[2], r = .05 / LICHT[2];
      q.drawImage(i, 0, 0); q.globalCompositeOperation = 'destination-in'; const v = q.createLinearGradient(0, 0, w, 0), z = t => Math.min(1, Math.max(0, t));
      if (n) { v.addColorStop(z(p(f.von) - r), 'rgba(0,0,0,0)'); v.addColorStop(z(p(f.von) + r), '#000'); } else v.addColorStop(0, '#000');
      if (n < 2) { v.addColorStop(z(p(f.bis) - r), '#000'); v.addColorStop(z(p(f.bis) + r), 'rgba(0,0,0,0)'); } else v.addColorStop(1, '#000');
      q.fillStyle = v; q.fillRect(0, 0, w, i.height); return s;
    });
  }
  function toene() {                                              // Fuchs in die Farbe der Tageszeit tauchen
    const t = (o.stimmung || 'mittag').split('-')[0]; if (!fuchsBild || tonStand === t) return; tonStand = t;
    getoent = document.createElement('canvas'); getoent.width = fuchsBild.width; getoent.height = fuchsBild.height; const q = getoent.getContext('2d');
    q.drawImage(fuchsBild, 0, 0); q.globalCompositeOperation = 'multiply'; const [f, s] = TON[t] || TON.mittag; q.globalAlpha = s; q.fillStyle = f; q.fillRect(0, 0, getoent.width, getoent.height);
    if (t === 'nacht' || t === 'abend') { q.globalAlpha = t === 'nacht' ? .10 : 0; q.fillStyle = '#3a4c74'; q.fillRect(0, 0, getoent.width, getoent.height); }
    q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(fuchsBild, 0, 0);
  }
  function komm() {
    if (tier) return; const r = R() < .5 ? -1 : 1;                // -1 laeuft nach links
    tier = { r, x: r < 0 ? (o.breit ? 1.5 : 1.12) : (o.breit ? -.78 : -.12 - vor), y: .905 + R() * .012, t: 0, halt: .28 + R() * .4, steht: 0, war: false, weg: 0 };
  }
  function fuchs(dt) {
    if (!tier) { naechster -= dt; if (naechster <= 0) { komm(); naechster = 110 + R() * 130; } }
    spuren = spuren.filter(s => (s.a -= dt / 22) > 0);
    for (const s of spuren) { g.globalAlpha = Math.min(.34, s.a * .5) * (o.nacht ? .8 : 1); g.fillStyle = o.nacht ? '#0f2140' : '#6f86ab'; g.beginPath(); g.ellipse(s.x * b, s.y * h, 1.5 * b / 390, .8 * b / 390, 0, 0, 6.3); g.fill(); }
    g.globalAlpha = 1; if (!tier || !getoent) return;
    const s = b / 390 * (o.breit ? .82 : 1), B = 74 * s, H = B * 150 / 210; tier.t += dt; let i;
    if (tier.steht > 0) { tier.steht -= dt; i = 12 + Math.floor((3.6 - Math.max(0, tier.steht)) / 3.6 * 17.99); i = Math.min(29, Math.max(12, i)); }
    else {
      const v = (tier.eilig ? 74 : 35) * s; tier.x += tier.r * v * dt / b; tier.weg += v * dt / s; i = Math.floor(tier.weg / 3.1) % 12;
      if (tier.weg - (tier.spur || 0) > 7) { tier.spur = tier.weg; tier.seite = !tier.seite; spuren.push({ x: tier.x + tier.r * .02, y: tier.y + (tier.seite ? .0012 : -.0012), a: 1 }); }
      if (!tier.war && (tier.r < 0 ? tier.x < tier.halt : tier.x > tier.halt)) { tier.war = true; tier.steht = 3.6; }
      if (tier.x < (o.breit ? -.85 : -.16 - vor) || tier.x > (o.breit ? 1.6 : 1.16)) { tier = null; return; }
    }
    const X = tier.x * b, Y = tier.y * h, k = b / 390, m = Math.ceil(B * 1.2), n = Math.ceil(H * 1.25), pr = Math.min(devicePixelRatio || 1, 2);
    if (!buehne) buehne = document.createElement('canvas'); if (buehne.width !== m * pr) { buehne.width = m * pr; buehne.height = n * pr; }
    const q = buehne.getContext('2d'); q.setTransform(pr, 0, 0, pr, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, m, n);
    q.globalAlpha = .20; q.fillStyle = '#1b2c4c'; q.beginPath(); q.ellipse(m / 2, n * .86, B * .30, B * .035, 0, 0, 6.3); q.fill(); q.globalAlpha = 1;
    q.save(); q.translate(m / 2, n * .86); if (tier.r > 0) q.scale(-1, 1); q.drawImage(getoent, i % 6 * 210, Math.floor(i / 6) * 150, 210, 150, -B / 2, -H * .935, B, H); q.restore();
    if (vorn) { q.globalCompositeOperation = 'destination-out'; q.drawImage(vorn, -.8 * b - (X - m / 2), -(Y - n * .86), 2.55 * b, h); }   // Bäume davor verdecken ihn
    g.drawImage(buehne, X - m / 2, Y - n * .86, m, n);
  }
  function schnuppe(dt) {
    if (!o.nacht || !o.klar) { stern = null; return; }
    if (!stern) { sternIn -= dt; if (sternIn <= 0) { const r = R() < .5 ? -1 : 1; stern = { t: 0, x: (r < 0 ? .45 + R() * .5 : .05 + R() * .5) - (o.breit ? R() * .6 : 0), y: (o.breit ? .23 : .19) + R() * .06, r, w: .42 + R() * .2, l: .75 + R() * .35 }; sternIn = 28 + R() * 45; } return; }
    stern.t += dt; const q = stern.t / stern.l; if (q >= 1) { stern = null; return; }
    const d = .40 * b, x = stern.x * b + stern.r * Math.cos(stern.w) * d * q, y = stern.y * h + Math.sin(stern.w) * d * q, l = 62 * b / 390 * Math.min(1, q * 4), a = Math.sin(Math.PI * Math.min(1, q * 1.05)) ** .7;
    const v = g.createLinearGradient(x, y, x - stern.r * Math.cos(stern.w) * l, y - Math.sin(stern.w) * l); v.addColorStop(0, `rgba(255,255,255,${.95 * a})`); v.addColorStop(.3, `rgba(200,222,255,${.45 * a})`); v.addColorStop(1, 'rgba(180,210,255,0)');
    g.strokeStyle = v; g.lineWidth = 1.7 * b / 390; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - stern.r * Math.cos(stern.w) * l, y - Math.sin(stern.w) * l); g.stroke();
    g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x, y, 1.5 * b / 390, 0, 6.3); g.fill();
  }
  function lauf(t) {
    if (!an) return; requestAnimationFrame(lauf); if (t - letzte < 15) return;
    const dt = letzte ? Math.min(t - letzte, 60) / 1000 : 0; letzte = t; T += dt; g.clearRect(-vor * b, 0, W, h);
    streifen.forEach((s, i) => { zu[i] += Math.sign(ziel[i] - zu[i]) * Math.min(Math.abs(ziel[i] - zu[i]), dt * 4.5); if (zu[i] > .01) { g.globalAlpha = zu[i]; g.drawImage(s, LICHT[0] * b, LICHT[1] * h, LICHT[2] * b, LICHT[3] * h); } }); g.globalAlpha = 1;
    const k = post ? pic.brief || pic.kasten : pic.kasten; if (k) g.drawImage(k, KASTEN[0] * b, KASTEN[1] * h, KASTEN[2] * b, KASTEN[3] * h);
    schnuppe(dt); fuchs(dt);
  }
  function mass() { const p = Math.min(devicePixelRatio || 1, o.breit ? 2 : 3); W = c.clientWidth; h = c.clientHeight; b = o.breit ? W / 2.55 : W; vor = o.breit ? .8 : o.schub || 0; const w = Math.round(W * p), z = Math.round(h * p); if (c.width !== w || c.height !== z) { c.width = w; c.height = z; } g = c.getContext('2d'); g.setTransform(p, 0, 0, p, vor * b * p, 0); g.imageSmoothingQuality = 'high'; }
  return {
    bild, mass: () => c && mass(), brief(ja) { post = !!ja; }, laeuft: () => an,
    fenster(x, y) { const i = FENSTER.findIndex(f => Math.abs(x - f.x) < f.b && Math.abs(y - f.y) < f.h); if (i < 0 || !streifen.length) return false; ziel[i] = ziel[i] ? 0 : 1; return true; },
    tippFuchs(x, y) { if (!tier || Math.abs(x - tier.x) > .12 || y > tier.y + .02 || y < tier.y - .11) return false; tier.steht = 0; tier.war = true; tier.eilig = true; return true; },
    fuchs() { tier = null; komm(); }, stern() { sternIn = 0; },
    start(opt) { o = opt; c = opt.canvas; mass(); const v = opt.vorn || ''; if (v !== vornPfad) { vornPfad = v; vorn = null; if (v) lade(v, i => { if (vornPfad === v) vorn = i; }); } if (!fuchsBild) lade(FUCHS, i => { fuchsBild = i; toene(); }); toene(); if (!an) { an = true; letzte = 0; requestAnimationFrame(lauf); } }, stop() { an = false; }
  };
})();
