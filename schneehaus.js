/* Schnee zum Anfassen.
   SchneeHaus.start({dach:canvas, kante:canvas, sturm, nacht, rand}) / stop()
   SchneeHaus.bild(pfad)          Dach ohne Schnee passend zum aktuellen Bild (webp mit Durchsicht)
   SchneeHaus.klopf(x, y)         Antippen, Anteile des Landschaftsbildes; true = Dach getroffen
   SchneeHaus.wisch(x)            Schnee auf der Karte an Stelle x (Pixel) abstreifen
   Der Schnee waechst nur nach, solange es laeuft. */
const SchneeHaus = (() => {
  const R = Math.random, LAGE = [.24, .50, .64, .19034];          // Ausschnitt im Bild: links, oben, Breite, Hoehe
  const ECK = { rl: [.3457, .536], rr: [.7404, .5357], el: [.4396, .6807], er: [.8624, .665] }; // First und Traufe, vorne
  const B = 200, H = 86, N = B * H;
  let o = {}, an = false, letzte = 0, frei = null, pfad = '', c, x, k, y, b, h, kb, kh, T = 0, ruettel = 0;
  const deck = new Float32Array(N).fill(1), ziel = new Float32Array(N).fill(-1), rausch = new Float32Array(N), U = new Float32Array(N), V = new Float32Array(N);
  const maske = document.createElement('canvas'); maske.width = B; maske.height = H; const mx = maske.getContext('2d'), md = mx.createImageData(B, H);
  const puffer = document.createElement('canvas'), px = puffer.getContext('2d');
  /* Farbe der Schneekante je Bild, damit der Restschnee dick aufliegt statt zu schweben */
  const FARBE = {'morgen-ruhig': [163, 167, 182], 'morgen-bewegt': [148, 154, 166], 'mittag-ruhig': [197, 205, 216], 'mittag-bewegt': [167, 176, 185], 'abend-ruhig': [131, 116, 144], 'abend-bewegt': [100, 97, 125], 'nacht-ruhig': [50, 89, 138], 'nacht-bewegt': [43, 63, 92]};
  const hoch = document.createElement('canvas'); hoch.width = B; hoch.height = H; const hx = hoch.getContext('2d'), hd = hx.createImageData(B, H);
  const form = document.createElement('canvas'), fx = form.getContext('2d');
  let neuBild = 0, brocken = [], hoehe = [], fluse = [], weich, klump, geaendert = true, voll = true;
  /* weiches Rauschen fuer fleckiges Zuschneien */
  (() => {
    const g = (n, s) => { const a = Array.from({ length: (n + 2) * (n + 2) }, R); return (u, v) => { u *= n; v *= n * .5; const i = u | 0, j = v | 0, f = u - i, q = v - j, w = n + 2, F = f * f * (3 - 2 * f), Q = q * q * (3 - 2 * q); return (a[j * w + i] * (1 - F) + a[j * w + i + 1] * F) * (1 - Q) + (a[(j + 1) * w + i] * (1 - F) + a[(j + 1) * w + i + 1] * F) * Q; }; };
    const a = g(9), d = g(22), e = g(60);
    for (let j = 0, i = 0; j < H; j++) for (let q = 0; q < B; q++, i++) {
      rausch[i] = .52 * a(q / B, j / H) + .32 * d(q / B, j / H) + .16 * e(q / B, j / H);
      const X = LAGE[0] + LAGE[2] * q / B, Y = LAGE[1] + LAGE[3] * j / H;
      const v = Math.min(1.1, Math.max(0, (Y - ECK.rl[1]) / (ECK.el[1] - .008 - ECK.rl[1]))), l = ECK.rl[0] + (ECK.el[0] - ECK.rl[0]) * v, r = ECK.rr[0] + (ECK.er[0] - ECK.rr[0]) * v;
      V[i] = v; U[i] = Math.min(1, Math.max(0, (X - l) / (r - l)));
    }
  })();
  function sprites() {
    const m = (n, f) => { const s = document.createElement('canvas'); s.width = s.height = n; f(s.getContext('2d'), n); return s; };
    weich = m(64, (g, n) => { const v = g.createRadialGradient(n/2, n/2, 0, n/2, n/2, n/2); v.addColorStop(0, 'rgba(255,255,255,.55)'); v.addColorStop(.5, 'rgba(255,255,255,.22)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, n, n); });
    klump = m(48, (g, n) => { g.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, r = n * (.33 + R() * .13); g.lineTo(n/2 + Math.cos(a) * r, n/2 + Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 6; const v = g.createLinearGradient(0, 0, 0, n); v.addColorStop(0, '#fff'); v.addColorStop(1, '#b9c8de'); g.fillStyle = g.strokeStyle = v; g.fill(); g.stroke(); });
  }
  const ton = () => o.nacht ? .62 : 1;                             // nachts leuchtet fallender Schnee nicht grell
  function mass() {
    const p = Math.min(devicePixelRatio || 1, 2);
    const auf = (e) => { const w = e.clientWidth, z = e.clientHeight; if (e.width !== Math.round(w * p) || e.height !== Math.round(z * p)) { e.width = Math.round(w * p); e.height = Math.round(z * p); } const g = e.getContext('2d'); g.setTransform(p, 0, 0, p, 0, 0); return [g, w, z]; };
    if (c) [x, b, h] = auf(c);
    if (k) { [y, kb, kh] = auf(k); const n = Math.ceil(kb / 3) + 1; if (hoehe.length !== n) hoehe = new Array(n).fill(0); }
    puffer.width = Math.round(LAGE[2] * b * p); puffer.height = Math.round(LAGE[3] * h * p); form.width = puffer.width; form.height = puffer.height; geaendert = true;
  }
  /* ---- Dach ---- */
  function klopf(X, Y) {
    if (!frei || !an) return false;
    const v = (Y - ECK.rl[1]) / (ECK.el[1] - ECK.rl[1]), vv = Math.min(1, Math.max(0, v)), l = ECK.rl[0] + (ECK.el[0] - ECK.rl[0]) * vv, r = ECK.rr[0] + (ECK.er[0] - ECK.rr[0]) * vv, u = (X - l) / (r - l);
    if (v < -.12 || v > 1.12 || u < -.05 || u > 1.05) return false;
    ruettel = 1; voll = false; let weg = 0; const breit = .21 + R() * .05;
    for (let i = 0; i < N; i++) {
      const d = Math.abs(U[i] - u) + (rausch[i] - .5) * .20; if (d > breit || deck[i] < .02) continue;
      const wann = T + .07 + Math.sqrt(Math.max(0, V[i] - .02)) * .55 + (d / breit) ** 2 * .16 + rausch[i] * .10; // rutscht oben an, beschleunigt nach unten
      if (ziel[i] < 0 || wann < ziel[i]) { ziel[i] = wann; weg += deck[i]; }
    }
    const menge = Math.min(1, weg / 3000), s = b / 390;
    for (let i = 0; i < 80 * menge; i++) {
      const q = u + (R() - .5) * 2 * breit * .95; if (q < 0 || q > 1) continue;
      const ex = (ECK.el[0] + (ECK.er[0] - ECK.el[0]) * q) * b, ey = (ECK.el[1] + (ECK.er[1] - ECK.el[1]) * q) * h, f = R();
      const vor = .42 * R();                                       // kommt auf dem Dach ins Rutschen und faellt ueber die Traufe
      brocken.push({ t: -(.16 + R() * .62), x: ex, y: ey - 2 * s, vx: (16 + R() * 22) * s, vy: (30 + 45 * R()) * s, r: (f < .55 ? 1.4 + R() * 2.4 : 3 + R() * 4.2) * s, a: R() * 6.28, d: (R() - .5) * 7, boden: ey + (54 + R() * 20) * s, art: 0, vor });
    }
    for (let i = 0; i < 26 * menge; i++) {
      const q = u + (R() - .5) * 2 * breit; if (q < 0 || q > 1) continue;
      brocken.push({ t: -(.10 + R() * .7), x: (ECK.el[0] + (ECK.er[0] - ECK.el[0]) * q) * b, y: (ECK.el[1] + (ECK.er[1] - ECK.el[1]) * q) * h - R() * 26 * s, vx: (6 + R() * 20) * s, vy: (12 + R() * 24) * s, r: (9 + R() * 15) * s, l: 1.1 + R() * 1.1, art: 1 });
    }
    return true;
  }
  /* Restschnee bekommt eine Seitenflaeche nach vorne links und einen weichen Schatten auf dem Holz */
  function dicke(pw, ph) {
    const f = FARBE[(pfad.match(/dach-(\w+-\w+)\./) || [])[1]] || [200, 212, 230], e = pw / 250;
    fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, pw, ph); fx.drawImage(frei, 0, 0, pw, ph); fx.globalCompositeOperation = 'source-in'; fx.drawImage(hoch, 0, 0, pw, ph);
    const farbe = t => { fx.fillStyle = t; fx.fillRect(0, 0, pw, ph); };
    px.globalCompositeOperation = 'source-atop'; farbe('#05070f');
    for (const [q, d] of [[12.5, .14], [10, .19], [7.8, .24]]) { px.globalAlpha = d; px.drawImage(form, -q * .62 * e, q * e); }
    px.globalAlpha = 1;
    for (let i = 8; i > 0; i--) {                                  // von unten (dunkel) nach oben (hell)
      const q = i / 8; if (i % 2 === 0) { const l = .94 - .36 * q; farbe(`rgb(${f.map(v => Math.round(v * l)).join()})`); }
      px.drawImage(form, -3.6 * q * e, 6 * q * e);
    }
  }
  function dach(dt) {
    x.clearRect(0, 0, b, h);
    if (!frei) return;
    if (!voll) {
      const tempo = dt / (o.sturm ? 38 : 65); let alle = true, rutscht = false;
      for (let i = 0; i < N; i++) {
        if (ziel[i] > 0) { alle = false; rutscht = true; if (T >= ziel[i]) { deck[i] = 0; if (T > ziel[i] + .9) ziel[i] = -1; } }
        else if (deck[i] < 1) { deck[i] = Math.min(1, deck[i] + tempo); alle = false; }
      }
      if (rutscht || alle || (neuBild += dt) > .12) { neuBild = 0;
      const a = md.data;
      for (let i = 0; i < N; i++) { let w = deck[i] <= 0 ? 1 : (rausch[i] * 1.15 + .02 - deck[i]) * 5 + .5; w = w < 0 ? 0 : w > 1 ? 1 : w; if (deck[i] >= 1) w = 0; a[i * 4 + 3] = w * 255; const z = Math.min(1, Math.max(0, (deck[i] - .5) * 2.2)); hd.data[i * 4 + 3] = (1 - w) * z * 255; }
      mx.putImageData(md, 0, 0); hx.putImageData(hd, 0, 0); voll = alle;
      const pw = puffer.width, ph = puffer.height;
      px.globalCompositeOperation = 'source-over'; px.clearRect(0, 0, pw, ph); px.imageSmoothingQuality = 'high'; px.drawImage(maske, 0, 0, pw, ph);
      px.globalCompositeOperation = 'source-in'; px.drawImage(frei, 0, 0, pw, ph);
      dicke(pw, ph);
      }
    }
    if (!voll) x.drawImage(puffer, LAGE[0] * b, LAGE[1] * h, LAGE[2] * b, LAGE[3] * h);
    const s = b / 390, neu = [];
    for (const p of brocken) {
      p.t += dt; if (p.t < 0) { neu.push(p); continue; }
      if (p.art) { const q = p.t / p.l; if (q >= 1) continue; neu.push(p); p.x += p.vx * dt; p.y += p.vy * dt; const r = p.r * (.6 + q * 1.5); x.globalAlpha = Math.sin(Math.PI * Math.min(1, q * 1.15 + .06)) * .85 * ton(); x.drawImage(weich, p.x - r, p.y - r, r * 2, r * 2); continue; }
      p.vy += 300 * s * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.d * dt;
      if (p.y >= p.boden) { if (p.r > 2.6 * s) neu.push({ t: 0, x: p.x, y: p.boden, vx: (R() - .5) * 22 * s, vy: -7 * s, r: p.r * 2.1, l: .7 + R() * .5, art: 1 }); continue; }
      neu.push(p); x.globalAlpha = .96 * ton(); x.setTransform(x.getTransform().translate(p.x, p.y).rotate(p.a * 57.3)); x.drawImage(klump, -p.r, -p.r, p.r * 2, p.r * 2); const f = c.width / b; x.setTransform(f, 0, 0, f, 0, 0);
    }
    brocken = neu; x.globalAlpha = 1;
    if (ruettel > 0) { ruettel = Math.max(0, ruettel - dt * 3.4); o.ruettel?.(Math.sin(T * 62) * 1.5 * ruettel); }
  }
  /* ---- Schnee auf der Oberkante der weissen Karte ---- */
  const bogen = q => { const r = o.rand || 32, d = q < r ? r - q : q > kb - r ? q - kb + r : 0; return kh - (o.tiefe || 34) + r - Math.sqrt(Math.max(0, r * r - d * d)); };
  const MAX = 13;
  function wisch(X) {
    const s = 34; let n = 0;
    for (let i = 0; i < hoehe.length; i++) { const d = Math.abs(i * 3 - X) / s; if (d < 1 && hoehe[i] > .6) { const w = hoehe[i] * (1 - d * d); hoehe[i] -= w; if (R() < .8) { n++; fluse.push({ x: i * 3, y: bogen(i * 3) - hoehe[i], vx: (R() - .5) * 90 + (i * 3 - X) * 1.1, vy: -50 - R() * 80, r: 1 + R() * 2.2, frei: 1 }); } } }
    return n > 0;
  }
  function kante(dt) {
    y.clearRect(0, 0, kb, kh);
    const rate = o.sturm ? 34 : 20;
    if (R() < rate * dt) fluse.push({ x: 8 + R() * (kb - 16), y: -4, vx: o.sturm ? 16 : 5, vy: 34 + R() * 26, r: 1 + R() * 1.3 });
    const neu = [];
    for (const f of fluse) {
      if (f.frei) f.vy += 420 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      const i = Math.round(f.x / 3); if (i < 0 || i >= hoehe.length) continue;
      if (f.y >= bogen(f.x) - hoehe[i] && f.vy > 0) {
        if (!f.frei) { const steil = Math.min(1, Math.min(f.x, kb - f.x) / 26); for (let d = -5; d <= 5; d++) { const j = i + d; if (hoehe[j] !== undefined) hoehe[j] = Math.min(MAX * steil * (.72 + .28 * Math.sin(j * .19 + 1) * Math.sin(j * .067)), hoehe[j] + .30 * f.r * Math.exp(-d * d / 7)); } }
        continue;
      }
      neu.push(f); y.globalAlpha = .95; y.fillStyle = '#fff'; y.beginPath(); y.arc(f.x, f.y, f.r, 0, 6.3); y.fill();
    }
    fluse = neu.slice(-260); y.globalAlpha = 1;
    for (let i = 1; i < hoehe.length - 1; i++) { const m = (hoehe[i - 1] + hoehe[i + 1]) / 2 - hoehe[i]; hoehe[i] += m * Math.min(1, dt * .8); } // Schnee setzt sich
    y.beginPath(); y.moveTo(0, kh); for (let i = 0; i < hoehe.length; i++) y.lineTo(i * 3, bogen(i * 3) - hoehe[i]); y.lineTo(kb, kh);
    for (let i = hoehe.length - 1; i >= 0; i--) y.lineTo(i * 3, bogen(i * 3) + Math.min(3, hoehe[i] * .35)); y.closePath();
    const v = y.createLinearGradient(0, kh - (o.tiefe || 34) - MAX, 0, kh - (o.tiefe || 34) + 6); v.addColorStop(0, '#fff'); v.addColorStop(.55, '#f6f9fd'); v.addColorStop(1, '#dfe8f3'); y.fillStyle = v; y.fill();
  }
  function lauf(t) {
    if (!an) return; requestAnimationFrame(lauf); if (t - letzte < 15) return;
    const dt = letzte ? Math.min(t - letzte, 60) / 1000 : 0; letzte = t; T += dt;
    if (x) dach(dt); if (y) kante(dt);
  }
  return {
    bild(p) { if (p === pfad) return; pfad = p; if (!p) { frei = null; return; } const i = new Image(); i.onload = () => { if (pfad === p) frei = i; }; i.onerror = () => { if (pfad === p) frei = null; }; i.src = p; },
    start(opt) { o = opt; c = opt.dach; k = opt.kante; if (!weich) sprites(); mass(); if (!an) { an = true; letzte = 0; requestAnimationFrame(lauf); } },
    stop() { an = false; }, mass, klopf, wisch, laeuft: () => an,
    vorlauf(s) { for (let q = 0; q < s; q += .05) { T += .05; if (x) dach(.05); if (y) kante(.05); } }   // nur zum Testen
  };
})();
