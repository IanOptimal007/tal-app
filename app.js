{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const still = matchMedia('(prefers-reduced-motion: reduce)');
/* Breites Fenster (MacBook): Landschaft über den ganzen Bildschirm, Inhalte als Karte rechts */
const breitMq = matchMedia('(min-width:960px) and (min-height:540px)');
const breit = () => breitMq.matches;
const klasseBreit = () => document.documentElement.classList.toggle('breit', breit());
klasseBreit();
const TABS = ['heute', 'termine', 'anlagen', 'wissen'];
const MONATE = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const WOCHENTAGE = ['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
let D, L, F, B, tab = 'heute', offen = null, blatt = false, ausApp = false, vorschau = null, vorschauTag = null;
const merke = {};                       // Scrollposition je Bereich

/* ---------- Gemerktes: nur auf diesem Gerät. Geht das nicht, gilt es bis zum Schließen ---------- */
const Speicher = {
  notiz: {}, dauerhaft: true,
  lies(k) { try { return JSON.parse(localStorage.getItem('talapp-' + k)) ?? this.notiz[k]; } catch { this.dauerhaft = false; return this.notiz[k]; } },
  merke(k, w) { this.notiz[k] = w; try { localStorage.setItem('talapp-' + k, JSON.stringify(w)); } catch { this.dauerhaft = false; } }
};

/* ---------- Datum ---------- */
const tag = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };
const heute = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const abstand = s => Math.round((tag(s) - heute()) / 864e5);
const datum = s => { const d = tag(s); return `${d.getDate()}. ${MONATE[d.getMonth()]}`; };
const datumJahr = s => datum(s) + (tag(s).getFullYear() === new Date().getFullYear() ? '' : ' ' + tag(s).getFullYear()); // Jahr nur, wenn es nicht das heutige ist
const inTagen = s => { const n = abstand(s); return n <= 0 ? 'Heute' : n === 1 ? 'Morgen' : `In ${n} Tagen`; };
const wann = t => t.ungefaehr ? esc(t.ungefaehr) : datumJahr(t.datum);  // "ungefaehr" ersetzt das Datum, solange es keinen festen Tag gibt
const naehe = s => Math.min(1, Math.max(.03, (30 - abstand(s)) / 30)).toFixed(3); // Linie: leer bei 30 Tagen, voll am Tag selbst
const kommende = () => D.termine.filter(t => passt(t) && abstand(t.datum) >= 0).sort((a, b) => tag(a.datum) - tag(b.datum));

/* ---------- Auswahl der Anlagen ---------- */
/* Bleibt nur auf diesem Gerät. Termine nennen unter "fuer" ihre Anlagen als Liste, Nachrichten je Anlage einen eigenen Satz */
const auswahl = () => { const g = Speicher.lies('auswahl'); return Array.isArray(g) ? g.filter(i => D.anlagen.some(a => a.id === i)) : []; };
const fuer = x => Array.isArray(x?.fuer) ? x.fuer : Object.keys(x?.fuer || {});
const meine = x => { const g = auswahl(), f = fuer(x); return D.anlagen.filter(a => g.includes(a.id) && f.includes(a.id)); };
const passt = x => meine(x).length > 0;
const GRUPPEN = { etf: 'ETFs', gold: 'Gold', aktie: 'Einzelne Aktien' };
/* Drei Längen für Nachrichten. Auch das bleibt nur auf dem Gerät */
const LAENGEN = { kurz: ['Kurz', 'Ein Satz und was er für deine Anlagen heißt.'], normal: ['Normal', 'Was passiert ist und was es bedeutet.'], genau: ['Genau', 'Dazu Hintergrund, Unsicheres und Quellen.'] };
const laenge = () => { const l = Speicher.lies('laenge'); return Object.hasOwn(LAENGEN, l) ? l : 'normal'; };
const laengeWahl = () => { const l = laenge(); return `<div class="laenge"><div class="stufen" role="radiogroup" aria-label="Länge der Nachrichten" style="--i:${Object.keys(LAENGEN).indexOf(l)}"><i aria-hidden="true"></i>${Object.entries(LAENGEN).map(([k, [n]]) => `<button type="button" role="radio" aria-checked="${k === l}" tabindex="${k === l ? 0 : -1}" data-laenge="${k}">${n}</button>`).join('')}</div><p class="leise">${LAENGEN[l][1]}</p></div>`; };
function setzeLaenge(l) {
  Speicher.merke('laenge', l);
  document.querySelectorAll('.laenge').forEach(e => {
    e.querySelector('.stufen').style.setProperty('--i', Object.keys(LAENGEN).indexOf(l)); e.querySelector('p').textContent = LAENGEN[l][1];
    e.querySelectorAll('[data-laenge]').forEach(b => { const an = b.dataset.laenge === l; b.setAttribute('aria-checked', an); b.tabIndex = an ? 0 : -1; });
  });
  zeichneNachrichten();
  const t = $('n-text'), n = t && D.nachrichten.find(x => x.id === offen); if (!n) return;
  Extra.stopp(); t.innerHTML = nachricht(n);
  if (!still.matches) for (const [i, e] of [...t.children].entries()) e.animate({ opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, { duration: 340, delay: Math.min(i, 5) * 35, easing: 'ease-out', fill: 'backwards' });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-laenge]'); if (b) setzeLaenge(b.dataset.laenge); });
document.addEventListener('keydown', e => {
  const b = e.target.closest?.('[data-laenge]'), s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!b || !s) return;
  e.preventDefault(); e.stopPropagation();
  const k = Object.keys(LAENGEN), l = k[(k.indexOf(b.dataset.laenge) + s + k.length) % k.length], r = b.closest('.stufen'); setzeLaenge(l); r.querySelector(`[data-laenge=${l}]`).focus();
}, true);

const waehler = () => { const g = auswahl(); return `<div class="wahl"><p>Tippe an, was du hast. Du siehst dann nur, was dazu passt.</p>
  <label class="suche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></svg><input type="search" placeholder="Suchen, zum Beispiel Gold" aria-label="Anlage suchen" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>
  <p class="fehlt" role="status" hidden></p>
  ${Object.entries(GRUPPEN).map(([gr, name]) => `<section><h3>${name}</h3><div class="liste">${D.anlagen.filter(a => a.gruppe === gr).map(a => `<button type="button" role="checkbox" aria-checked="${g.includes(a.id)}" data-wahl="${esc(a.id)}"><span><b>${esc(a.titel)}</b><small>${esc(a.kurz)}</small></span><i aria-hidden="true"></i></button>`).join('')}</div></section>`).join('')}
  <div class="hinweis"><b>Deine Anlage ist nicht dabei?</b><p>Dann kann dir die App dazu noch nichts zeigen. Es gibt bisher diese ${D.anlagen.length}.</p></div>
  <p class="leise">Deine Auswahl bleibt auf diesem Gerät und lässt sich jederzeit ändern. Die Reihenfolge ist alphabetisch und sagt nichts über Qualität.</p>
  <button type="button" class="fertig" data-wahl-fertig ${g.length ? '' : 'disabled'}>Fertig</button></div>`; };
const einfach = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9€]/g, '');
document.addEventListener('input', e => {
  const w = e.target.closest('.wahl'); if (!w || e.target.type !== 'search') return;
  const wort = e.target.value.trim(), s = einfach(wort); let da = 0;
  w.querySelectorAll('[data-wahl]').forEach(b => { const a = D.anlagen.find(x => x.id === b.dataset.wahl), ja = !s || einfach(a.titel + a.kurz).includes(s) || a.suche.split(' ').some(t => einfach(t).startsWith(s)) || einfach(a.suche).includes(s); b.hidden = !ja; da += ja; });
  w.querySelectorAll('section').forEach(x => { x.hidden = !x.querySelector('[data-wahl]:not([hidden])'); });
  const f = w.querySelector('.fehlt'); f.hidden = da > 0; f.textContent = da ? '' : `„${wort}“ gibt es hier noch nicht. Dazu kann dir die App noch nichts zeigen.`;
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('.suche input')) e.target.blur(); });
document.addEventListener('click', e => {
  const k = e.target.closest('[data-wahl]'), w = e.target.closest('.wahl'); if (!w) return;
  if (k) { k.setAttribute('aria-checked', k.getAttribute('aria-checked') !== 'true'); w.querySelector('[data-wahl-fertig]').disabled = !w.querySelector('[aria-checked=true]'); return; }
  if (!e.target.closest('[data-wahl-fertig]')) return;
  Speicher.merke('auswahl', [...w.querySelectorAll('[aria-checked=true]')].map(b => b.dataset.wahl));
  mehrNews = false; zeichne();
  if (offen) { schliessen(); return; }
  if (breit()) $('heute-karte').scrollTop = 0; else scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
  $('heute-titel').focus({ preventScroll: true });
});

/* ---------- Landschaft ---------- */
/* Echte Jahreszeit bestimmt Uhrzeiten und Schnee. Fehlen ihre Bilder noch, kommen sie vom Standard. */
function jahreszeit() {
  const m = new Date().getMonth() + 1;
  return Object.values(L.jahreszeiten).find(j => j.monate.includes(m)) || L.jahreszeiten[L.standard];
}
const bilder = j => j.bereit ? j : L.jahreszeiten[L.standard];
function tageszeit(s, h = new Date().getHours()) {
  return h >= s.nacht || h < s.morgen ? 'nacht' : h >= s.abend ? 'abend' : h >= s.mittag ? 'mittag' : 'morgen';
}
const lageJetzt = () => vorschau?.[1] || (alt() ? 'ruhig' : D.tageslage);
const zeitJetzt = () => vorschau?.[0] || tageszeit(jahreszeit().stunden);

/* Besondere Tage aus tage.json. Der erste passende Eintrag gewinnt */
function imZeitraum(z) {
  if (!z?.von || !z.bis) return false;
  const d = new Date(), n = v => String(v).padStart(2, '0');
  const jetzt = `${n(d.getMonth() + 1)}-${n(d.getDate())} ${n(d.getHours())}:${n(d.getMinutes())}`;
  const von = z.von.length < 6 ? z.von + ' 00:00' : z.von, bis = z.bis.length < 6 ? z.bis + ' 23:59' : z.bis;
  return von <= bis ? jetzt >= von && jetzt <= bis : jetzt >= von || jetzt <= bis;
}
const besonders = () => vorschauTag ? B.tage.find(t => t.id === vorschauTag) : B.tage.find(imZeitraum);
const GRUSS = { morgen: 'Guten Morgen', mittag: 'Hallo', abend: 'Guten Abend', nacht: 'Gute Nacht' };
const alt = () => -abstand(D.stand) > 5; // Nach fünf Tagen ohne neue Nachrichten: ruhiges Bild, keine Marke „Viel los“

let Himmelszeit = null;
let bild = '';                           // Pfad des aktuellen Bildes, auch für das Band der anderen Seiten
function landschaft() {
  const j = jahreszeit(), b = bilder(j);
  const zeit = zeitJetzt(), lage = lageJetzt(), fest = besonders();
  const weit = breit() && b.weit, name = `${zeit}-${lage}`, pfad = `${weit || b.ordner}/${name}.jpg`, h = b.himmel[name];
  $('gruss').textContent = fest?.gruss || GRUSS[zeit];
  $('lage').textContent = fest?.ueberschrift ? fest.ueberschrift : !frisch() ? 'Schön, dass du da bist.' : D.heute.ueberschrift;
  Wetter.opt = { schnee: !!j.schnee, sturm: lage === 'bewegt', nacht: zeit === 'nacht', rauch: b.rauch, breit: !!weit, dorf: b.dorf };
  Himmelszeit = { zeit, klar: lage !== 'bewegt', breit: !!weit, schlitten: !!fest?.schlitten && (zeit === 'abend' || zeit === 'nacht') };
  $('luft').style.setProperty('--maske', b.himmelmaske ? `url("${new URL((weit || b.ordner) + '/' + b.himmelmaske, document.baseURI)}")` : 'none');
  Wetter.feuer = !!fest?.feuerwerk && (zeit === 'abend' || zeit === 'nacht');
  if ($('schluss')) $('schluss').textContent = schluss();
  Wetter.dach = !!(j.schnee && b.dach);
  haus(b); leuchten();
  if (bild === pfad) return;
  bild = pfad;
  Leben.bild(b.ordner, name);
  SchneeHaus.bild(Wetter.dach ? `${b.dach}/dach-${name}.webp` : '');
  document.documentElement.style.setProperty('--himmel', h.farbe);
  Leiste.neu(pfad, h.farbe);
  document.documentElement.style.setProperty('--quer', `url("${new URL(`${b.weit || b.ordner}/${name}.jpg`, document.baseURI)}")`);
  document.querySelectorAll('.band img').forEach(i => { i.src = pfad; });
  const scene = $('scene'), neu = document.createElement('div'), img = new Image();
  neu.style.setProperty('--h', h.schatten);
  neu.style.setProperty('--a', h.staerke);
  img.alt = '';
  neu.append(img);
  scene.append(neu);
  img.onload = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    neu.classList.add('an');
    setTimeout(() => { while (scene.contains(neu) && scene.firstChild !== neu) scene.firstChild.remove(); }, 1300);
  }));
  img.onerror = () => { neu.remove(); if (bild === pfad) bild = ''; };
  img.src = pfad;
}
/* Die Leiste hinter der Uhr hat immer die Farbe dessen, was direkt darunter steht: Himmel, Bild oder weiße Seite */
const Leiste = {
  oben: '#4a4c84', reihe: null, jetzt: '',
  neu(pfad, farbe) {
    this.oben = farbe; this.reihe = null; const i = new Image();
    i.onload = () => {
      try {
        const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 1; c.height = 145;
        g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 1, 145); const d = g.getImageData(0, 0, 1, 145).data;
        if (!pfad.includes(bild) || breit()) return;
        this.reihe = [...Array(145).keys()].map(y => [d[y * 4], d[y * 4 + 1], d[y * 4 + 2]]);
      } catch {}
      this.setze();
    };
    i.src = pfad; this.setze();
  },
  farbe() {
    if (breit()) return this.oben;
    const auf = offen && !Voll.an ? $('detail').scrollTop : scrollY;
    if (!offen && tab === 'heute') return $('boden').getBoundingClientRect().top <= 6 ? '#ffffff' : this.zeile(Math.max(0, scrollY) * (still.matches ? 1 : .68) / Math.min(innerWidth, 480) * 100) || this.oben;
    const b = innerWidth > 480 ? 480 : innerWidth, y = Math.max(0, auf), z = this.zeile((b * .23 + y - Math.min(y, 230) * (still.matches ? 0 : .3)) / b * 100), q = y / 230;
    if (!z) return q > .5 ? '#ffffff' : this.oben;
    const st = [[0, 0], [.32, 0], [.5, .2], [.71, .6], [.88, .93], [.98, 1], [9, 1]]; let w = 1;
    for (let k = 1; k < st.length; k++) if (q <= st[k][0]) { const [a, u] = st[k - 1], [c, v] = st[k]; w = u + (v - u) * (q - a) / (c - a); break; }
    return '#' + z.match(/\w\w/g).map(x => Math.round(parseInt(x, 16) * (1 - w) + 255 * w).toString(16).padStart(2, '0')).join('');
  },
  zeile(y) { const z = this.reihe?.[Math.max(0, Math.min(144, Math.round(y)))]; return z ? '#' + z.map(x => x.toString(16).padStart(2, '0')).join('') : ''; },
  setze() {
    if (Intro.an) return; const f = this.farbe(); if (f === this.jetzt) return; this.jetzt = f;
    document.querySelector('meta[name=theme-color]').content = f; document.documentElement.style.backgroundColor = breit() ? '' : f; document.documentElement.style.setProperty('--leiste', f);
  }
};
const band = () => `<div class="band" aria-hidden="true"><img alt="" src="${esc(bild)}"></div>`;

/* Schnee und Rauch (winter.js) laufen nur, solange die Landschaft zu sehen ist */
const Wetter = {
  opt: null, uhr: 0, stand: '', feuer: false, dach: false,
  sichtbar() { if (breit()) return !!this.opt && !still.matches && !document.hidden; return this.opt && !still.matches && !document.hidden && tab === 'heute' && !offen && !blatt && scrollY < $('hero').offsetHeight - 34; },
  pruefe() {
    this.feuer && this.sichtbar() ? Feuerwerk.start($('feuer')) : Feuerwerk.stop();
    if (this.sichtbar() && !Intro.an) Himmel.start({ canvas: $('luft'), ...Himmelszeit }); else Himmel.stop();
    if (still.matches) { Winter.leer(); schneeStop(true); stehbild(); return; }
    if (!this.sichtbar()) { Winter.stop(); schneeStop(!this.dach); return; }
    const neu = JSON.stringify(this.opt);
    if (this.uhr || (Winter.laeuft() && neu === this.stand)) return;
    // kurz warten, damit nach einem Stopp nie zwei Schleifen zugleich laufen
    this.uhr = setTimeout(() => { this.uhr = 0; if (this.sichtbar()) { this.stand = JSON.stringify(this.opt); Winter.start($('snow'), this.opt); schneeStart(); } }, 60);
  }
};

/* ---------- Das Haus lebt ---------- */
const schluss = () => 'Das war alles für heute. ' + (['abend', 'nacht'].includes(zeitJetzt()) ? 'Hab einen schönen Abend.' : 'Genieß deinen Tag.');
function haus(b) {
  const f = b.flaechen; $('haus').hidden = !f; if (!f) return;
  for (const [id, r] of [['h-haus', Wetter.dach && !still.matches && f.haus], ['h-schneemann', f.schneemann]]) {
    const s = $(id).style; $(id).hidden = !r; if (!r) continue;
    [s.left, s.top, s.width, s.height] = r.map(v => (v * 100).toFixed(2) + '%');
  }
  if (f.schneemann) $('blase').style.bottom = ((1 - f.schneemann[1]) * 100).toFixed(2) + '%';
}
/* Höchstens eine Sache leuchtet: beim Feuerwerk bleibt die Glühbirne ruhig */
const leuchten = () => $('lampe').classList.toggle('an', !Wetter.feuer && !faktHeute().gelesen);

/* Schnee zum Anfassen (schneehaus.js) läuft immer zusammen mit Winter */
function schneeStart() {
  if (!Wetter.dach) { schneeStop(true); stehbild(); return; }
  steht = '';
  Leben.start({ canvas: $('leben'), nacht: Wetter.opt.nacht, klar: !Wetter.opt.sturm, stimmung: `${zeitJetzt()}-${lageJetzt()}`, breit: Wetter.opt.breit, vorn: 'bilder/winter/vorn.webp' });
  SchneeHaus.start({ dach: $('dach'), kante: $('kante'), sturm: Wetter.opt.sturm, nacht: Wetter.opt.nacht, rand: 32, tiefe: 34, ruettel: v => { $('scene').style.transform = v ? `translateX(${v.toFixed(2)}px)` : ''; } });
}
function schneeStop(leer) {
  if (!stehUhr) Leben.stop();
  SchneeHaus.stop(); $('scene').style.transform = '';
  if (leer) for (const c of [$('dach'), $('kante')]) c.getContext('2d').clearRect(0, 0, c.width, c.height);
}
/* Ohne Animation wird der Briefkasten nur einmal gezeichnet: Leben läuft einen Augenblick und hält an, lange bevor der Fuchs käme */
let steht = '', stehUhr = 0;
function stehbild() {
  const stand = `${zeitJetzt()}-${lageJetzt()}`;
  if (stehUhr || steht === stand || document.hidden || tab !== 'heute') return;
  const i = new Image(); i.src = `${bilder(jahreszeit()).ordner}/leben/kasten-${stand}.webp`;
  stehUhr = 1;
  i.decode().catch(() => {}).then(() => {
    Leben.start({ canvas: $('leben'), nacht: false, klar: false, stimmung: stand, breit: Wetter.opt.breit });
    stehUhr = setTimeout(() => { stehUhr = 0; Leben.stop(); steht = stand; Wetter.pruefe(); }, 250);
  });
}
$('h-haus').onclick = e => {
  const r = $('tief').getBoundingClientRect(), t = $('tief').getBoundingClientRect();
  if (!e.detail) { SchneeHaus.klopf(.6, .6); return; } // Tastatur
  if (Leben.fenster((e.clientX - r.left) / r.width, (e.clientY - t.top) / t.height)) return;
  SchneeHaus.klopf((e.clientX - r.left) / r.width, Math.min(.66, (e.clientY - t.top) / t.height));
};
/* Über die Kartenkante streichen. Nur zuhören, nie aufhalten: das Scrollen bleibt normal */
let strich = null;
function streiche(x, y, neu) {
  if (!SchneeHaus.laeuft()) return;
  const r = $('kante').getBoundingClientRect();
  if (y < r.top + 12 || y > r.top + 64) { strich = null; return; }
  const X = x - r.left, von = neu || strich === null ? X : strich, n = Math.max(1, Math.ceil(Math.abs(X - von) / 18));
  for (let i = 1; i <= n; i++) SchneeHaus.wisch(von + (X - von) * i / n);
  strich = X;
}
for (const [art, neu] of [['touchstart', true], ['touchmove', false]]) $('v-heute').addEventListener(art, e => streiche(e.touches[0].clientX, e.touches[0].clientY, neu), { passive: true });
$('v-heute').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') streiche(e.clientX, e.clientY, true); });
$('v-heute').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.buttons) streiche(e.clientX, e.clientY, false); });

let satz = -1, blaseUhr = 0;
$('h-schneemann').onclick = () => {
  const s = B.schneemann, b = $('blase');
  if (satz < 0) satz = Speicher.lies('schneemann') ?? -1;
  satz = (satz + 1) % s.length; Speicher.merke('schneemann', satz);
  b.textContent = s[satz]; b.classList.add('an');
  clearTimeout(blaseUhr); blaseUhr = setTimeout(() => b.classList.remove('an'), 4200);
};

/* ---------- Fakt des Tages ---------- */
/* Jeden Tag der wichtigste noch nicht gelesene. Bei "bewegt" einer, der bei fallenden Kursen hilft */
const tagKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function faktHeute() {
  const sturm = lageJetzt() === 'bewegt', m = Speicher.lies('fakt'), alle = F.fakten;
  const da = m?.tag === tagKey() && alle.find(f => f.id === m.id);
  if (da && (m.gelesen || !sturm || da.sturm)) return { f: da, gelesen: !!m.gelesen };
  const passend = sturm ? alle.filter(f => f.sturm) : alle, g = Speicher.lies('fakten') || [];
  const f = !Speicher.dauerhaft ? passend[Math.abs(Math.round((heute() - tag('2026-12-24')) / 864e5)) % passend.length]
    : passend.find(x => !g.includes(x.id)) || passend.find(x => x.id === g.find(i => passend.some(y => y.id === i))) || passend[0];
  Speicher.merke('fakt', { tag: tagKey(), id: f.id });
  return { f, gelesen: false };
}
const quelle = q => /^https:\/\//.test(q?.url) ? `<div class="quellen">Quelle<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.name)}</a></div>` : '';
/* Das Blatt heißt wie seine Adresse (#fakt) */
function oeffneBlatt() {
  if (blatt) return;
  const { f } = faktHeute(), b = $('blatt'); blatt = 'fakt';
  b.getAnimations({ subtree: true }).forEach(a => a.cancel());
  b.innerHTML = `<div class="tafel"><p class="art">Fakt des Tages</p><h2 id="bl-titel" tabindex="-1">${esc(f.titel)}</h2><p>${esc(f.text)}</p>
    <div class="mit"><h3>Kurz gesagt</h3><p>${esc(f.mitnehmen)}</p></div>${quelle(f.quelle)}${Extra.knopf}<button type="button" class="fertig" id="bl-zu">Schließen</button></div>`;
  b.hidden = false; hintergrund(true); $('nav').inert = true;
  $('bl-zu').onclick = schliessen;
  if (!still.matches) {
    b.animate({ opacity: [0, 1] }, { duration: 260 });
    b.firstChild.animate({ transform: ['translateY(40px) scale(.96)', 'none'] }, { duration: 460, easing: 'cubic-bezier(.22,.8,.24,1)' });
  }
  $('bl-titel').focus({ preventScroll: true });
  Speicher.merke('fakt', { tag: tagKey(), id: f.id, gelesen: true });
  Speicher.merke('fakten', [...(Speicher.lies('fakten') || []).filter(i => i !== f.id), f.id]);
  zeichneFakten(); leuchten(); Wetter.pruefe();
}
function blattZu() {
  if (!blatt) return;
  const b = $('blatt'); blatt = false; Extra.stopp(); hintergrund(false); $('nav').inert = false;
  const ende = () => { if (!blatt) { b.hidden = true; b.innerHTML = ''; } };
  if (still.matches) ende(); else b.animate({ opacity: [1, 0] }, { duration: 220, fill: 'forwards' }).onfinish = e => { ende(); e.target.cancel(); };
  $('lampe').focus({ preventScroll: true });
  Wetter.pruefe();
}
$('blatt').addEventListener('click', e => { if (e.target === $('blatt')) schliessen(); });
let alleFakten = false;
function zeichneFakten() {
  const g = (Speicher.lies('fakten') || []).map(i => F.fakten.find(f => f.id === i)).filter(Boolean).reverse();
  $('fakten').innerHTML = '<h2>Deine Fakten</h2>' + (g.length ? '' : '<p class="leise">Hier sammeln sich die Fakten, die du schon gelesen hast.</p>')
    + g.slice(0, alleFakten ? 99 : 5).map((f, i) => `<div class="begriff"><button type="button" id="k${i}" aria-expanded="false" aria-controls="m${i}">${esc(f.titel)}</button><div class="falte" id="m${i}"><div><p>${esc(f.text)}</p><p><b>Kurz gesagt:</b> ${esc(f.mitnehmen)}</p>${quelle(f.quelle)}</div></div></div>`).join('')
    + (g.length > 5 && !alleFakten ? '<button type="button" class="mehr" id="mehr">Alle zeigen</button>' : '');
  if ($('mehr')) $('mehr').onclick = () => { alleFakten = true; zeichneFakten(); };
}

/* ---------- Erster Start ---------- */
/* Alles passiert auf der echten Startseite: Das Nachtbild liegt deckungsgleich auf der Landschaft */
const Intro = {
  an: false, uhr: 0, lauf: null,
  // Lichter: Startzeit in Sekunden und Stellen im Nachtbild (x, y, Breite, Höhe in Prozent)
  lichter: [[1, [[37.2, 61.8, 5, 4]]], [1.4, [[37.8, 71, 7, 7]]], [1.8, [[53, 71.7, 12, 9]]], [2.2, [[70, 71.5, 14, 10]]],
    [2.5, [[26.8, 66.6], [28.4, 64], [30.3, 60.8], [32.3, 58], [34.3, 55.5]]], [2.7, [[35, 57.2], [36.8, 60.5], [38.6, 63], [40.2, 65.6], [41.5, 67.4]]],
    [2.9, [[42.6, 69.1], [45.5, 69.1], [48.8, 69], [52, 69], [55.2, 68.9], [59, 68.6]]], [3.05, [[62.5, 68.6], [66, 68.3], [70.5, 68.1], [75, 67.9], [79, 67.9], [83, 67.5]]],
    [3.2, [[24.8, 77, 10, 9]]], [3.35, null]],
  klasse: document.documentElement.classList,
  zeige() { this.an = true; this.klasse.remove('hoch', 'flott', 'los'); this.klasse.add('start'); scrollTo(0, 0); hintergrund(true); $('nav').inert = true; },
  async spiele() {
    if (still.matches) { this.fertig(); return; }
    clearTimeout(this.uhr); this.zeige(); Wetter.pruefe();
    const lauf = this.lauf = {}, w = L.jahreszeiten.winter, n = $('nachtbild'), g = $('nachtboden');
    const wo = breit() && w.weit || w.ordner, hell = `${wo}/nacht-ruhig.jpg`, aus = `${wo}/${w.dunkel}`, pano = wo !== w.ordner;
    const px = pano ? v => (v + 80) / 2.55 : v => v, pb = pano ? v => v / 2.55 : v => v;
    n.innerHTML = g.innerHTML = '';
    const laden = s => new Promise((ok, nein) => { const i = new Image(); i.onload = () => i.decode().then(ok, ok); i.onerror = nein; i.src = s; });
    try { await Promise.race([Promise.all([hell, aus, bild].map(laden)), new Promise((_, nein) => setTimeout(nein, 6000))]); } catch { if (this.lauf === lauf) this.ende(true); return; }
    if (this.lauf !== lauf) return;
    const schicht = (ziel, src, t, stellen) => {
      const i = document.createElement('i'); i.style.backgroundImage = `url("${src}")`; i.style.setProperty('--b', `url("${new URL(src, document.baseURI)}")`); i.style.animationDelay = t + 's';
      if (stellen) { const m = stellen.map(([x, y, b = 3.2, h = 2.4]) => `radial-gradient(${pb(b)}% ${h}% at ${px(x)}% ${y}%,#000 45%,transparent)`).join(','); i.style.webkitMaskImage = m; i.style.maskImage = m; }
      ziel.append(i);
    };
    schicht(n, aus, 0); schicht(g, aus, 0);
    for (const [t, stellen] of pano ? [...w.dorflichter, ...this.lichter] : this.lichter) { schicht(n, hell, t, stellen); if (!stellen) schicht(g, hell, t); }
    // Alles liegt fertig gemalt unter der dunklen Decke, erst dann geht sie auf: beide Bilder erscheinen im selben Moment
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
    if (this.lauf !== lauf) return;
    this.klasse.add('los');
    this.uhr = setTimeout(() => this.ende(), 4400);
  },
  ende(flott) {                                   // Karte und Leiste fahren hoch, die Nacht blendet in die Tageszeit über
    if (!this.an || this.klasse.contains('hoch')) return;
    clearTimeout(this.uhr); this.lauf = null;
    if (flott) this.klasse.add('flott');
    this.klasse.add('hoch');
    this.uhr = setTimeout(() => this.fertig(), flott ? 1000 : 2050);
  },
  fertig() {
    this.klasse.remove('start', 'los', 'hoch', 'flott'); $('nachtbild').innerHTML = $('nachtboden').innerHTML = '';
    if (D) Speicher.merke('willkommen', true);
    this.an = false; hintergrund(false); $('nav').inert = false;
    if (location.hash === '#willkommen') try { history.replaceState(null, '', '#heute'); } catch {}
    Wetter.pruefe();
  }
};
addEventListener('click', e => { if (Intro.an) { e.preventDefault(); e.stopPropagation(); Intro.ende(true); } }, true);
addEventListener('keydown', e => { if (Intro.an && ['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); Intro.ende(true); } });

/* Tiefe beim Scrollen: Landschaft, Band und Text bewegen sich verschieden schnell */
let wartet = false;
const schiebe = (e, y) => { if (e) e.style.transform = y ? `translate3d(0,${y.toFixed(1)}px,0)` : ''; };
function tiefe() {
  wartet = false; Leiste.setze();
  if (breit()) { Wetter.pruefe(); return; }
  const s = still.matches ? 0 : Math.max(0, scrollY);
  if (offen) schiebe($('detail').querySelector('.band img'), still.matches ? 0 : Math.max(0, Math.min(Voll.an ? scrollY : $('detail').scrollTop, 230)) * .3);
  else if (tab === 'heute') {
    const q = Math.min(s, $('hero').offsetHeight);
    schiebe($('tief'), q * .32);
    schiebe($('sky'), q * .45);
    $('sky').style.opacity = q ? Math.max(0, 1 - q / 190) : '';
  } else schiebe($('v-' + tab).querySelector('.band img'), Math.min(s, 230) * .3);
  Wetter.pruefe();
}
const rollt = () => { if (!wartet) { wartet = true; requestAnimationFrame(tiefe); } };
addEventListener('scroll', rollt, { passive: true });
$('detail').addEventListener('scroll', rollt, { passive: true });

/* ---------- Bereiche ---------- */
const karte = (e, extra = '') => `<a class="karte" href="#${esc(e.id)}"><div class="kopf"><h3>${esc(e.titel)}</h3>${extra}</div><p>${esc(e.zeile)}</p></a>`;
const marke = t => `<span class="marke">${t}</span>`;

const kiHinweis = '<a class="ki" href="#w-ki"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l1.700 5.300L19 11l-5.300 1.700L12 18l-1.700-5.300L5 11l5.300-1.700zM18.500 16.500l.7 1.800 1.800.7-1.800.7-.7 1.800-.7-1.800-1.800-.7 1.800-.7z"/></svg><span>Texte und Stimme sind mit KI gemacht</span></a>';
const stand = () => `<p class="stand">Stand: ${esc(D.standText)}<br>Testversion. Hier wird nur erklärt und nichts empfohlen.</p>`;
const ersteWahl = '<a class="karte" href="#auswahl"><h3>Anlagen auswählen</h3><p>Danach steht hier, was dazu passt.</p></a>';
const reihe = l => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' und ' + l.at(-1);

/* Ein Satz zur Lage der eigenen Anlagen. Er zählt nur zusammen, was bei den Anlagen steht, und wertet nichts */
function lageSatz(g) {
  const los = g.filter(a => a.vielLos), gross = t => t.replace(/^./, c => c.toUpperCase()), wann = frisch() ? 'zuletzt' : `bis zum ${datum(D.stand)}`;
  if (!los.length) return g.length === 1 ? `${gross(g[0].bei)} war es ${wann} ruhig.` : `Bei deinen Anlagen war es ${wann} ruhig.`;
  if (los.length === g.length && g.length > 1) return `Bei all deinen Anlagen war ${wann} viel los.`;
  if (los.length > 3) return `Bei ${los.length} deiner ${g.length} Anlagen war ${wann} viel los.`;
  return `${gross(reihe(los.map(a => a.bei)))} war ${wann} viel los${los.length < g.length ? ', sonst war es ruhig' : ''}.`;
}
/* Reihenfolge: erst Neues, dann nach Gewicht, bei Gleichstand das, was genau zu einzelnen Anlagen gehört, dann das Datum */
const neuDrin = n => n.datum >= D.neuAb && n.gewicht > 1;
const nachrichten = () => D.nachrichten.filter(passt).sort((a, b) => neuDrin(b) - neuDrin(a) || b.gewicht - a.gewicht || fuer(a).length - fuer(b).length || (a.datum < b.datum ? 1 : -1));
const frisch = () => -abstand(D.stand) <= 1;       // abends geschrieben, am nächsten Tag gelesen
const ZEIGE = 3;
let mehrNews = false;
const newsKarte = n => `<a class="karte news" href="#${esc(n.id)}"><small>${datum(n.datum)}</small><h3>${esc(n.titel)}</h3><p>${esc(n.kurz)}</p><span class="trifft">${(m => esc(m.length > 3 ? `${m.slice(0, 2).map(a => a.titel).join(', ')} und ${m.length - 2} weitere` : reihe(m.map(a => a.titel))))(meine(n))}</span></a>`;
function zeichneNachrichten() {
  const z = $('news'); if (!z) return;
  const alle = nachrichten(), neu = alle.some(neuDrin), rest = alle.length - ZEIGE;
  const [t, x] = !alle.length ? ['Heute nichts Wichtiges', 'Zu deinen Anlagen gibt es gerade keine Nachricht mit guter Quelle.']
    : !frisch() ? ['Das war zuletzt wichtig', `Die Nachrichten sind vom ${datum(D.stand)}. Neue kommen, sobald sie geprüft sind.`]
    : neu ? ['Das Wichtigste zu deinen Anlagen', ''] : ['Heute nichts Wichtiges', 'Das war in den Tagen davor.'];
  z.innerHTML = `<h2>${t}</h2>${x ? `<p>${x}</p>` : ''}<div class="liste">${alle.slice(0, mehrNews ? 99 : ZEIGE).map(newsKarte).join('')}</div>${rest > 0 && !mehrNews ? `<button type="button" class="aendern" id="n-mehr">${rest === 1 ? 'Eine weitere Nachricht' : `${rest} weitere Nachrichten`}</button>` : ''}`;
  if ($('n-mehr')) $('n-mehr').onclick = () => {
    mehrNews = true; zeichneNachrichten(); const k = [...z.querySelectorAll('.karte')].slice(ZEIGE); k[0]?.focus({ preventScroll: true });
    if (!still.matches) k.forEach((e, i) => e.animate({ opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, { duration: 420, delay: i * 45, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' }));
  };
}

function zeichne() {
  const gewaehlt = auswahl(), g = D.anlagen.filter(a => gewaehlt.includes(a.id)), k = kommende(), dran = k.filter(t => abstand(t.datum) === 0 && !t.ungefaehr);
  $('heute-karte').innerHTML = !gewaehlt.length ? `<h2 id="heute-titel" tabindex="-1">Welche Anlagen hast du?</h2>${waehler()}${kiHinweis}<p class="schluss" id="schluss" hidden></p>`
    : `<h2 id="heute-titel" class="lagesatz" tabindex="-1">${esc(lageSatz(g))}</h2>${kiHinweis}
    ${dran.map(t => `<a class="karte dunkel heutedran" href="#${esc(t.id)}"><h3>${esc(t.heute)}</h3><p>Tippe hier, dort steht mehr dazu.</p></a>`).join('')}
    ${laengeWahl()}<section id="news" aria-label="Nachrichten"></section>${stand()}<p class="schluss" id="schluss">${schluss()}</p>`;
  zeichneNachrichten();
  $('gleich').innerHTML = k[0] ? `<a href="#${esc(k[0].id)}"><small>Als Nächstes</small><b>${k[0].ungefaehr ? esc(k[0].ungefaehr) : `${datum(k[0].datum)}, ${inTagen(k[0].datum).replace(/^./, c => c.toLowerCase())}`}</b><span>${esc(k[0].titel)}</span></a>` : '';

  const gross = k[0], hinweis = t => t.unbestaetigt ? marke('Noch offen') : t.wichtig ? marke('Wichtig') : '';
  const neu = (D.geaendert || []).filter(g => -abstand(g.datum) <= 30 && passt(D.termine.find(t => t.id === g.ziel))).slice(0, 3);
  const anders = neu.length ? `<section class="anders" aria-label="Das hat sich geändert"><h2>Das hat sich geändert</h2>${neu.map(g => `<a class="karte" href="#${esc(g.ziel)}"><h3>${esc(g.titel)}</h3>
    <dl><div class="war"><dt>Vorher</dt><dd>${esc(g.vorher)}</dd></div><div><dt>Jetzt</dt><dd>${esc(g.jetzt)}</dd></div></dl><p>${esc(g.warum)}</p></a>`).join('')}</section>` : '';
  $('v-termine').innerHTML = `${band()}<h1>Was jetzt kommt.</h1><div class="liste">${gross ? `
    <a class="karte dunkel" href="#${esc(gross.id)}"><p class="gross">${wann(gross)}</p><div class="kopf"><h3>${esc(gross.titel)}</h3>${hinweis(gross)}</div><p>${esc(gross.zeile)}</p>${gross.ungefaehr ? '' : `<p class="count">${inTagen(gross.datum)}</p><span class="naehe" aria-hidden="true" style="--n:${naehe(gross.datum)}"><i></i></span>`}</a>
    ${anders}${k.filter(t => t !== gross).map(t => `<a class="karte" href="#${esc(t.id)}"><div class="kopf"><h3>${wann(t)}</h3>${hinweis(t)}</div><p>${esc(t.titel)}</p></a>`).join('')}`
    : gewaehlt.length ? '<p>Gerade steht nichts an.</p>' : ersteWahl}</div>${stand()}`;

  const dop = Extra.doppelt(gewaehlt);
  $('v-anlagen').innerHTML = `${band()}<h1>Deine Anlagen.</h1><div class="liste">${!g.length ? ersteWahl : g.map(a => karte(a, a.vielLos && !alt() ? marke('Viel los') : '')).join('')}${dop.firmen.length ? karte({ id: 'doppelt', titel: 'Steckt mehrfach drin', zeile: dop.firmen.length === 1 ? `${dop.firmen[0].name} steckt in mehreren deiner Anlagen.` : dop.firmen.length === 2 ? `${reihe(dop.firmen.map(f => f.name))} stecken in mehreren deiner Anlagen.` : `${dop.firmen.slice(0, 2).map(f => f.name).join(', ')} und andere Firmen stecken in mehreren deiner Anlagen.` }).replace('karte', 'karte dunkel') : ''}</div>${g.length ? '<a class="aendern" href="#auswahl">Auswahl ändern</a>' : ''}${stand()}`;

  const w = D.wissen;
  $('v-wissen').innerHTML = `${band()}<h1>Gut zu wissen.</h1><div class="liste">${karte(w.sturm).replace('karte', 'karte dunkel')}${karte(w.ki)}</div>
    <div class="begriffe"><h2>Begriffe</h2>${w.begriffe.map((b, i) => `<div class="begriff"><button type="button" id="b${i}" aria-expanded="false" aria-controls="f${i}">${esc(b.frage)}</button><div class="falte" id="f${i}"><p>${esc(b.antwort)}</p></div></div>`).join('')}</div>
    <div class="begriffe" id="fakten"></div>
    ${Extra.tagebuch(D.tagebuch)}
    <div class="begriffe"><div class="mitbild"><img src="icon-192.png" alt="" width="64" height="64"><h2>${esc(w.handy.titel)}</h2></div>${w.handy.anleitungen.map((a, i) => `<div class="begriff"><button type="button" id="h${i}" aria-expanded="false" aria-controls="g${i}">${esc(a.frage)}</button><div class="falte" id="g${i}"><ol>${a.schritte.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div></div>`).join('')}</div>
    ${stand()}
    <p class="nennung">Fuchs: PixelMannen (CC0), Animation: tomkranis (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>), glTF: AsoboStudio und scurest, bearbeitet.</p>`;
  if ($('tb-mehr')) $('tb-mehr').onclick = () => { Extra.alleTage(); zeichne(); };
  zeichneFakten();
}
$('v-wissen').addEventListener('click', e => {
  const b = e.target.closest('.begriff > button'); if (!b) return;
  b.setAttribute('aria-expanded', b.parentNode.classList.toggle('auf'));
});

/* ---------- Einzelseiten ---------- */
const block = (t, x) => `<div class="block"><h2>${t}</h2><p>${esc(x)}</p></div>`;
const box = (t, x) => `<div class="block box"><h2>${t}</h2>${x}</div>`;
const p = x => `<p>${esc(x)}</p>`;
const quellen = q => q?.length ? `<div class="quellen">${q.length > 1 ? 'Quellen' : 'Quelle'}${q.map(x => /^https:\/\//.test(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>` : '').join('')}</div>` : '';

/* Eine Nachricht: gemeinsamer Teil in der gewählten Länge, dazu je eigener Anlage ein Satz */
function nachricht(n) {
  const l = laenge(), m = meine(n);
  const saetze = m.length ? `<div class="block box meins"><h2>Für deine Anlagen</h2>${m.map(a => `<div><h3>${esc(a.titel)}</h3>${p(n.fuer[a.id])}</div>`).join('')}</div>` : `<div class="block box"><p>Diese Nachricht betrifft keine der Anlagen, die du ausgewählt hast.</p></div>`;
  if (l === 'kurz') return `<div class="block einsatz">${p(n.kurz)}</div>${saetze}`;
  const mitte = block('Was ist passiert?', n.passiert) + block('Was bedeutet das?', n.bedeutet) + saetze;
  return l === 'normal' ? mitte + '<p class="leise mehrdazu">Hintergrund, Unsicheres und Quellen stehen unter „Genau“.</p>'
    : mitte + box('Hintergrund', p(n.hintergrund)) + box('Was ist sicher?', `<span class="art">Steht fest</span>${p(n.fest)}<span class="art">Noch offen</span>${p(n.offen)}`) + quellen(n.quellen);
}
const wannText = t => { const d = tag(t.datum); return (t.ungefaehr || `${WOCHENTAGE[d.getDay()]}, ${datumJahr(t.datum)}${t.uhrzeit ? `, ${t.uhrzeit}` : ''}`) + (t.unbestaetigt ? ' (nicht bestätigt)' : ''); };
function seite(id) {
  if (id === 'auswahl') return ['anlagen', 'Welche Anlagen hast du?', waehler()];
  if (id === 'doppelt') return ['anlagen', 'Steckt mehrfach drin', Extra.doppeltSeite(auswahl(), D.anlagen) + quellen(Extra.doppeltQuellen())];
  const n = D.nachrichten.find(x => x.id === id), t = D.termine.find(x => x.id === id), a = D.anlagen.find(x => x.id === id);
  const s = D.wissen.sturm, ki = D.wissen.ki;
  if (n) return ['heute', n.titel, `<div id="n-text">${nachricht(n)}</div>`, `<p class="wann">${datumJahr(n.datum)}</p>`, laengeWahl()];
  if (t) { const m = meine(t); return ['termine', t.titel,
    (g => g ? box('Das hat sich geändert', `<dl><div class="war"><dt>Vorher</dt><dd>${esc(g.vorher)}</dd></div><div><dt>Jetzt</dt><dd>${esc(g.jetzt)}</dd></div></dl>${p(g.warum)}`) : '')((D.geaendert || []).find(g => g.ziel === id && -abstand(g.datum) <= 90))
    + block('Worum geht es?', t.worum) + box('Wenn es ruhig läuft', p(t.gut)) + box('Wenn es anders kommt', p(t.wenigerGut))
    + (m.length ? box('Das betrifft bei dir', `<div class="chips">${m.map(a => `<span>${esc(a.titel)}</span>`).join('')}</div>`) : '') + quellen(t.quellen),
    `<p class="wann" data-lies="${esc(wannText(t))}">${esc(wannText(t))}${t.ungefaehr ? '' : abstand(t.datum) >= 0 ? `<br>${inTagen(t.datum)}` : '<br>Schon vorbei'}</p>`]; }
  if (a) {
    const news = D.nachrichten.filter(x => fuer(x).includes(id)).sort((x, y) => fuer(x).length - fuer(y).length || (x.datum < y.datum ? 1 : -1)).slice(0, 3);
    const termine = D.termine.filter(x => fuer(x).includes(id) && abstand(x.datum) >= 0).sort((x, y) => fuer(x).length - fuer(y).length || (x.datum > y.datum ? 1 : -1)).slice(0, 4).sort((x, y) => x.datum > y.datum ? 1 : -1);
    const zeile = (x, d) => `<a href="#${esc(x.id)}"><small>${d}</small><b>${esc(x.titel)}</b></a>`;
    return ['anlagen', a.titel, block('Wie ist die Lage?', a.zeile) + box('Was ist das?', p(a.was)) + box('Was steckt drin?', p(a.drin))
      + (a.kosten ? box('Was kostet das im Jahr?', p(a.kosten)) : '') + (a.ausschuettung ? box('Wird etwas ausgezahlt?', p(a.ausschuettung)) : '')
      + box('Was war zuletzt?', p(a.zuletzt) + (news.length ? `<div class="verweise">${news.map(x => zeile(x, datum(x.datum))).join('')}</div>` : ''))
      + `<div class="block box ansteht"><h2>Was steht an?</h2>${termine.length ? `<div class="verweise">${termine.map(x => zeile(x, wann(x) + (x.unbestaetigt && !x.ungefaehr ? ', noch offen' : ''))).join('')}</div>` : '<p>Gerade steht kein Termin fest.</p>'}</div>`
      + box('Warum schwankt es?', p(a.schwankt)) + Extra.auchIn(id, auswahl(), D.anlagen) + quellen(a.quellen) + `<p class="stand">Stand: ${esc(D.standText)}</p>`];
  }
  if (id === ki.id) return ['wissen', ki.titel, ki.teile.map(x => box(esc(x.titel), p(x.text))).join('')];
  if (id === s.id) return ['wissen', s.titel, `<div class="block">${p(s.einleitung)}</div>`
    + box('Was dann passiert', `<ul>${s.regeln.map(r => `<li><b>${esc(r.titel)}</b><span>${esc(r.text)}</span></li>`).join('')}</ul>`)
    + `<div class="block">${p(s.schluss)}</div>`];
  return null;
}

/* Die Karte wächst zur ganzen Seite und schrumpft beim Schließen zurück */
function ausschnitt(id) {
  const k = document.querySelector(`#v-${tab} a[href="#${CSS.escape(id)}"]`), d = $('detail').getBoundingClientRect();
  if (!k) return 'inset(12% 6% 12% 6% round 26px)';
  const r = k.getBoundingClientRect(), g = v => Math.max(0, v).toFixed(1) + 'px';
  if (r.bottom < 0 || r.top > d.height) return 'inset(40% 6% 40% 6% round 26px)';
  return `inset(${g(r.top)} ${g(d.right - r.right)} ${g(d.bottom - r.bottom)} ${g(r.left - d.left)} round 26px)`;
}
/* Geöffnete Seiten scrollen am Handy als ganze Seite. Nur dann färbt das iPhone die Leiste hinter der Uhr mit */
history.scrollRestoration = 'manual';
const Voll = {
  an: false, start: 0, pos: null,
  ein(id) {
    if (this.an || breit() || !offen || (id && offen !== id)) return;
    const d = $('detail'), s = d.scrollTop; this.start = scrollY; this.an = true;
    document.documentElement.classList.add('voll'); scrollTo(0, s); tiefe();
  },
  aus() {
    if (!this.an) return; const s = this.pos ?? scrollY; this.an = false; this.pos = null;
    document.documentElement.classList.remove('voll'); $('detail').style.top = this.start + 'px'; $('detail').scrollTop = s; scrollTo(0, this.start);
  }
};
function hintergrund(aus) { for (const t of TABS) $('v-' + t).inert = aus; }
let anim = null;
function oeffne(id, inhalt) {
  const d = $('detail'), war = offen; offen = id;
  anim?.cancel(); anim = null; rollt();
  d.innerHTML = `${band()}<button type="button" class="zurueck" id="zurueck">${breit() ? 'Schließen' : 'Zurück'}</button><h1 id="d-titel" tabindex="-1">${esc(inhalt[1])}</h1>${inhalt[3] || ''}${id === 'auswahl' ? '' : `<div class="leistung">${Extra.knopf}${id === D.wissen.ki.id ? '' : '<a class="ki klein" href="#w-ki">Mit KI gemacht</a>'}</div>`}${inhalt[4] || ''}${inhalt[2]}`;
  Extra.stopp();
  document.querySelectorAll('.karte.offen').forEach(k => k.classList.remove('offen')); document.querySelector(`#v-${tab} a.karte[href="#${CSS.escape(id)}"]`)?.classList.add('offen');
  d.style.top = breit() ? '' : scrollY + 'px'; d.hidden = false; d.scrollTop = 0; if (Voll.an) scrollTo(0, 0); if (!breit()) hintergrund(true);
  $('zurueck').onclick = schliessen;
  if (!still.matches && breit()) {
    if (!war) d.animate({ opacity: [0, 1], transform: ['translateX(40px) scale(.98)', 'none'] }, { duration: 460, easing: 'cubic-bezier(.22,.8,.24,1)' });
    for (const [i, e] of [...d.children].slice(1).entries()) e.animate({ opacity: [0, 1], transform: ['translateY(12px)', 'none'] }, { duration: 360, delay: 60 + Math.min(i, 5) * 35, easing: 'ease-out', fill: 'backwards' });
  } else if (!still.matches && !war) {
    d.animate({ clipPath: [ausschnitt(id), 'inset(0px 0px 0px 0px round 0px)'] }, { duration: 460, easing: 'cubic-bezier(.22,.8,.24,1)' }).onfinish = () => Voll.ein(id);
    for (const [i, e] of [...d.children].slice(1).entries()) e.animate({ opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, { duration: 380, delay: 90 + Math.min(i, 5) * 35, easing: 'ease-out', fill: 'backwards' });
  }
  if (still.matches || war) Voll.ein(id);
  $('d-titel').focus({ preventScroll: true });
  Wetter.pruefe();
}
function zu() {
  if (!offen) return;
  Voll.aus();
  const d = $('detail'), id = offen; offen = null; rollt(); hintergrund(false); Extra.stopp(); document.querySelectorAll('.karte.offen').forEach(k => k.classList.remove('offen'));
  const ende = () => { if (!offen) { d.hidden = true; d.innerHTML = ''; } };
  document.querySelector(`#v-${tab} a[href="#${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  if (still.matches) ende();
  else {
    anim = breit() ? d.animate({ opacity: [1, 0], transform: ['none', 'translateX(30px) scale(.985)'] }, { duration: 240, easing: 'ease-in', fill: 'forwards' }) : d.animate({ clipPath: ['inset(0px 0px 0px 0px round 0px)', ausschnitt(id)], opacity: [1, 1, 0] }, { duration: 360, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    anim.onfinish = () => { ende(); anim?.cancel(); anim = null; };
  }
  Wetter.pruefe();
}
function schliessen() {
  const vorher = location.hash; if (Voll.an) Voll.pos = scrollY;
  if (breit()) { history.replaceState(null, '', '#' + tab); weg(); return; }
  if (!ausApp) { location.hash = tab; return; }
  history.back();
  setTimeout(() => { if (location.hash === vorher && (offen || blatt)) location.hash = tab; }, 250);
}

/* ---------- Wege durch die App ---------- */
function zeige(neu) {
  const i = TABS.indexOf(neu);
  $('pill').style.transform = `translateX(${i * 100}%)`;
  document.querySelectorAll('#nav a').forEach((a, n) => n === i ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (neu === tab && !$('v-' + neu).hidden) return;
  const richtung = i > TABS.indexOf(tab) ? 1 : -1;
  merke[tab] = Voll.an ? Voll.start : scrollY; tab = neu; rollt();
  for (const t of TABS) $('v-' + t).hidden = t !== neu && !(breit() && t === 'heute');
  document.documentElement.dataset.tab = neu;
  if (Voll.an) Voll.start = merke[neu] || 0; else scrollTo(0, merke[neu] || 0);
  if (!still.matches) (breit() && neu === 'heute' ? $('boden') : $('v-' + neu)).animate({ opacity: [0, 1], transform: [`translateX(${richtung * 22}px)`, 'none'] }, { duration: 360, easing: 'cubic-bezier(.22,.8,.24,1)' });
  if (!still.matches) [...$('v-' + neu).querySelectorAll('.karte')].slice(0, 8).forEach((k, n) => k.animate({ opacity: [0, 1], transform: ['translateY(12px)', 'none'] }, { duration: 420, delay: 60 + n * 45, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' }));
  tiefe();
}
function weg() {
  const h = location.hash.slice(1), v = h.match(/^bild-(morgen|mittag|abend|nacht)-(ruhig|bewegt)$/);
  if (blatt !== h) blattZu();
  if (h === 'willkommen') { zu(); zeige('heute'); Intro.spiele(); return; }
  if (h === 'fakt') { zu(); zeige('heute'); oeffneBlatt(); return; }
  const fest = h.startsWith('tag-') && B.tage.find(t => 'tag-' + t.id === h);
  if (fest) { vorschauTag = fest.id; vorschau = fest.feuerwerk ? ['nacht', 'ruhig'] : vorschau; zu(); zeige('heute'); landschaft(); Wetter.pruefe(); return; } // z. B. #tag-silvester
  if (v) { vorschau = [v[1], v[2]]; zu(); zeige('heute'); landschaft(); Wetter.pruefe(); return; } // Vorschau aller Bilder, z. B. #bild-abend-bewegt
  const inhalt = seite(h);
  if (inhalt) {
    if (offen === h) return;
    if (!offen || inhalt[0] !== tab) zeige(inhalt[0]);
    oeffne(h, inhalt);
  } else { zu(); zeige(TABS.includes(h) ? h : 'heute'); }
}
addEventListener('hashchange', weg);
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  if (a.closest('#nav')) {
    const ziel = a.hash.slice(1);
    if (ziel === tab && !offen) { e.preventDefault(); scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); }
  } else ausApp = true;
});
addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey) document.documentElement.classList.add('tastatur'); if (e.key === 'Escape' && (offen || blatt)) schliessen(); });
addEventListener('pointerdown', () => document.documentElement.classList.remove('tastatur'), true);
document.addEventListener('touchstart', () => {}, { passive: true }); // lässt :active auf dem iPhone wirken

/* ---------- Start ---------- */
let gezeichnet = '';
function auffrischen() {
  if (!D) return;
  landschaft();
  if (gezeichnet !== String(heute())) { gezeichnet = String(heute()); zeichne(); }
  Wetter.pruefe();
}
document.addEventListener('visibilitychange', auffrischen);
still.addEventListener('change', () => { if (D) landschaft(); tiefe(); Wetter.pruefe(); });
addEventListener('resize', () => { if (Winter.laeuft()) Winter.mass(); if (SchneeHaus.laeuft()) SchneeHaus.mass(); if (Leben.laeuft()) Leben.mass(); Feuerwerk.mass(); if (Himmel.laeuft()) Himmel.mass(); });
/* Fenster wird breit oder schmal: Bilder, Leinwände und Seiten neu ordnen */
breitMq.addEventListener('change', () => {
  Voll.aus(); klasseBreit(); $('detail').style.top = ''; if (!D) return; const o = offen;
  if (o) { offen = null; $('detail').hidden = true; $('detail').innerHTML = ''; hintergrund(false); }
  for (const t of TABS) $('v-' + t).hidden = t !== tab && !(breit() && t === 'heute');
  $('tief').style.transform = ''; Winter.stop(); schneeStop(true); Himmel.stop(); bild = ''; landschaft(); tiefe(); Wetter.pruefe();
  if (o) { const i = seite(o); if (i) oeffne(o, i); }
});
/* Maus bewegt die Landschaft ganz leicht, Pfeiltasten wechseln den Bereich */
let zx = 0, zy = 0, ax = 0, ay = 0, schwebt = false;
function schwebe() { if (!breit()) { schwebt = false; return; } ax += (zx - ax) * .06; ay += (zy - ay) * .06; $('tief').style.transform = `translate3d(${ax.toFixed(2)}px,${ay.toFixed(2)}px,0)`; schwebt = Math.abs(zx - ax) + Math.abs(zy - ay) > .05; if (schwebt) requestAnimationFrame(schwebe); }
addEventListener('pointermove', e => { if (!breit() || still.matches || e.pointerType !== 'mouse') return; zx = (.5 - e.clientX / innerWidth) * 16; zy = (.5 - e.clientY / innerHeight) * 9; if (!schwebt) { schwebt = true; requestAnimationFrame(schwebe); } });
addEventListener('keydown', e => { if (!breit() || blatt || Intro.an || e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input, [data-laenge]')) return; const n = TABS.indexOf(tab) + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] || 0); if (n !== TABS.indexOf(tab) && TABS[n]) location.hash = TABS[n]; });
setInterval(auffrischen, 60000);

const lade = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
// Beim allerersten Öffnen sofort dunkel, damit vorher nichts aufblitzt
const erster = location.hash === '#willkommen' || (!Speicher.lies('willkommen') && ['', '#', '#heute'].includes(location.hash));
if (erster && !still.matches) Intro.zeige(); else $('zoom').classList.add('heran');
Promise.all([...['inhalt', 'landschaften', 'fakten', 'tage'].map(f => lade(f + '.json')), lade('firmen.json').catch(() => null)]).then(([d, l, f, b, firmen]) => {
  Extra.laden(firmen); D = d; L = l; F = f; B = b; auffrischen(); weg();
  if (erster && location.hash !== '#willkommen') Intro.spiele();
}).catch(e => {
  console.error(e); Intro.ende(true);
  $('heute-karte').innerHTML = '<div class="fehler"><h2>Gerade klappt es nicht.</h2><p>Bitte öffne die Seite gleich noch einmal.</p></div>';
});
}

/* Quer gehaltenes Handy: Bild bis ganz an den Rand, auch neben der Kamera */
{
  const q = matchMedia('(orientation:landscape) and (max-height:500px) and (pointer:coarse)'), v = document.querySelector('meta[name=viewport]');
  const um = () => { v.content = 'width=device-width, initial-scale=1' + (q.matches ? ', viewport-fit=cover' : ''); if (q.matches) Extra.stopp(); };
  q.addEventListener('change', um); um();
}
