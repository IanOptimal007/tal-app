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
  liste(k) { const l = this.lies(k); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; },   // auch wenn etwas Unlesbares gespeichert ist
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
/* Nachrichten und Termine gelten für einzelne Anlagen (fuer) und für Themen (themen). Themen mit g- meinen eine ganze Gruppe */
const themenVon = a => [...(a.themen || []), 'g-' + a.gruppe];
const nennt = (x, id) => Array.isArray(x.fuer) ? x.fuer.includes(id) : Object.hasOwn(x.fuer || {}, id);
const thema = (x, a) => { const t = Array.isArray(x.themen) ? x.themen : Object.keys(x.themen || {}); return themenVon(a).find(k => t.includes(k)); };
const trifft = (x, a) => nennt(x, a.id) || !!thema(x, a);
const satzFuer = (n, a) => n.fuer?.[a.id] ?? n.themen?.[thema(n, a)] ?? '';   // eigener Satz geht vor, sonst der Satz zum Thema
const weite = x => D.anlagen.filter(a => trifft(x, a)).length;                 // wie viele Anlagen betroffen sind: wenige heißt genauer
const meine = x => { const g = auswahl(); return D.anlagen.filter(a => g.includes(a.id) && trifft(x, a)); };
const passt = x => meine(x).length > 0;
/* Wie wichtig etwas ist, hängt von der Anlage ab: 3 wichtig, 2 gut zu wissen, 1 Randnotiz. `wichtig` nennt die Anlagen und Themen, für die es wichtig ist,
   für alle anderen ist es höchstens gut zu wissen. `ueber` nennt die Firmen, um die es geht: Wer sie nur über einen ETF hat, für den ist es eine Randnotiz,
   außer der ETF steht selbst unter `wichtig`. Dieselbe Regel steht für die Mitteilungen in werkzeug/melden.py */
const nurDrin = (x, a) => !!x.ueber && !x.ueber.includes(a.id) && !a.gruppe.startsWith('aktie');
const stufeBei = (x, a) => Array.isArray(x.wichtig) && x.wichtig.some(k => k === a.id || themenVon(a).includes(k)) ? 3 : nurDrin(x, a) ? 1 : Array.isArray(x.wichtig) ? Math.min(x.gewicht ?? 2, 2) : x.gewicht ?? (x.wichtig ? 3 : 2);
const stufe = x => Math.max(0, ...meine(x).map(a => stufeBei(x, a)));
const amRand = x => { const m = meine(x); return m.length > 0 && m.every(a => nurDrin(x, a) && stufeBei(x, a) < 3); };   // nur über einen ETF dabei
/* Warum man das sieht: „Betrifft Nvidia“ oder „Betrifft deinen DAX, SAP steckt darin“. Dass die Firma drinsteckt, steht nur da, wenn es in firmen.json belegt ist */
function grund(x) {
  const m = meine(x).sort((a, b) => nurDrin(x, a) - nurDrin(x, b)); if (!m.length) return '';
  const name = a => nurDrin(x, a) && a.bei.startsWith('beim ') ? 'deinen ' + a.bei.slice(5) : a.titel;
  const firma = m.every(a => nurDrin(x, a)) && D.anlagen.filter(a => x.ueber.includes(a.id) && m.every(e => Extra.stecktIn(a.id, e.id)));
  const wen = m.length > 3 ? `${m.slice(0, 2).map(name).join(', ')} und ${m.length - 2} weitere` : reihe(m.map(name));
  return `Betrifft ${wen}${firma?.length ? `, ${reihe(firma.map(a => a.titel))} steck${firma.length > 1 ? 'en' : 't'} darin` : ''}`;
}
const GRUPPEN = { welt: 'Welt und Mischung', region: 'Länder und Regionen', dividende: 'Dividende', thema: 'Branchen und Themen', zins: 'Anleihen und Geldmarkt', rohstoff: 'Gold und Rohstoffe', krypto: 'Krypto', 'aktie-de': 'Aktien aus Deutschland', 'aktie-eu': 'Aktien aus Europa', 'aktie-us': 'Aktien aus den USA', 'aktie-asien': 'Aktien aus Asien und Australien' };

function gewaehlt(ids) {
  Speicher.merke('auswahl', ids); Post.neueAuswahl();
  mehrNews = false; zeichne();
  if (offen) { schliessen(); return; }
  if (breit()) $('heute-karte').scrollTop = 0; else scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
  $('heute-titel').focus({ preventScroll: true });
}

/* ---------- Landschaft ---------- */
/* Echte Jahreszeit bestimmt Uhrzeiten und Schnee. Fehlen ihre Bilder noch, kommen sie vom Standard. */
function jahreszeit() {
  const m = new Date().getMonth() + 1;
  return Object.values(L.jahreszeiten).find(j => j.monate.includes(m)) || L.jahreszeiten[L.standard];
}
const bilder = j => ausgebaut(j.bereit ? j : L.jahreszeiten[L.standard]);
/* Ab dem Tag in ausbau.ab gelten die Bilder mit dem Dorf und den Arbeitern. Vorher ansehen: #bild-mittag-ruhig-dorf */
let vorschauDorf = false;
const ausgebaut = j => j.ausbau && (vorschauDorf || abstand(j.ausbau.ab) <= 0) ? { ...j, ...j.ausbau } : j;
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
let Leute = null;                        // die Arbeiter im Bild, siehe arbeiter.js
let bild = '';                           // Pfad des aktuellen Bildes, auch für das Band der anderen Seiten
function landschaft() {
  const j = jahreszeit(), b = bilder(j);
  const zeit = zeitJetzt(), lage = lageJetzt(), fest = besonders();
  const weit = breit() && b.weit, wo = weit || b.handy?.ordner || b.ordner, schub = weit ? 0 : b.handy?.schub || 0, name = `${zeit}-${lage}`, pfad = `${wo}/${name}.jpg`, h = b.himmel[name];
  $('gruss').textContent = fest?.gruss || GRUSS[zeit];
  ueberschrift();
  Wetter.opt = { schnee: !!j.schnee, sturm: lage === 'bewegt', nacht: zeit === 'nacht', rauch: b.rauch, breit: !!weit, schub, dorf: b.dorf };
  Himmelszeit = { zeit, klar: lage !== 'bewegt', breit: !!weit, schub, schlitten: !!fest?.schlitten && (zeit === 'abend' || zeit === 'nacht') };
  $('luft').style.setProperty('--maske', b.himmelmaske ? `url("${new URL(wo + '/' + b.himmelmaske, document.baseURI)}")` : 'none');
  Wetter.feuer = !!(fest?.feuerwerk && b.feuer) && (zeit === 'abend' || zeit === 'nacht') ? weit ? `${b.feuer}/weit` : b.handy ? `${wo}/feuer` : b.feuer : '';
  document.documentElement.classList.toggle('feuerwerk', !!Wetter.feuer);
  if (Wetter.feuer) for (const [n, f] of [['fern', `${wo}/${b.himmelmaske}`], ['nah', `${Wetter.feuer}/vorn.webp`]]) $('feuer-' + n).style.setProperty('--' + n, `url("${new URL(f, document.baseURI)}")`);
  if ($('schluss')) $('schluss').textContent = schluss();
  Wetter.dach = !!(j.schnee && b.dach);
  document.documentElement.style.setProperty('--schub', schub * 100 + '%');   // Handybild zeigt etwas mehr von links, alles darauf rückt mit
  haus(b); leuchten();
  Leute = b.arbeiter ? { ordner: b.ordner, stimmung: name, plan: b.arbeiter, breit: !!weit, schub } : null;
  if (bild === pfad) return;
  bild = pfad;
  Leben.bild(b.ordner, name);
  SchneeHaus.bild(Wetter.dach ? `${b.dach}/dach-${name}.webp` : '');
  document.documentElement.style.setProperty('--himmel', h.farbe);
  Leiste.neu(h.farbe);
  if (!vorschau) Speicher.merke('himmel', { stunden: j.stunden, farben: Object.fromEntries(Object.keys(j.stunden).map(z => [z, b.himmel[`${z}-${lage}`].farbe])) });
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
/* Von Farbe a nach b, w von 0 bis 1 */
const mische = (a, b, w) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - w) + parseInt(b.slice(i, i + 2), 16) * w).toString(16).padStart(2, '0')).join('');
/* Hinter der Uhr: ganz oben der Himmel der Tageszeit, beim Scrollen weich so weiß wie der Inhalt, der gerade darunter ankommt.
   Das iPhone nimmt die Farbe für seinen Streifen von einem festen, deckenden Element am oberen Rand (.uhrband). Nicht jede Version merkt,
   wenn sich nur die Farbe ändert, sicher aber, wenn dort eins dazukommt oder verschwindet. Darum ändert sich das Band selbst und melde() stößt es an */
const Leiste = {
  oben: '', start: '', jetzt: '', uhr: 0,
  neu(farbe) { this.oben = farbe; this.start ||= farbe; this.setze(); },
  /* Wie weiß ist es unter dem Band? Startseite: die Karte kommt an. Andere Seiten: so wie der Verlauf über dem Bergband (.band::after) */
  weiss() {
    if (Intro.an) return 0;
    const uhr = document.querySelector('.uhrband').offsetHeight, s = Math.max(0, offen && !Voll.an ? $('detail').scrollTop : scrollY);
    if (!offen && tab === 'heute') return Math.max(0, Math.min(1, (uhr + 100 - $('boden').getBoundingClientRect().top) / 95));
    const q = s / 230, st = [[0, 0], [.32, 0], [.5, .2], [.71, .6], [.88, .93], [.98, 1]];
    for (let k = 1; k < st.length; k++) if (q <= st[k][0]) { const [a, u] = st[k - 1], [c, v] = st[k]; return u + (v - u) * (q - a) / (c - a); }
    return 1;
  },
  setze() {
    if (!this.oben) return;
    let f = this.oben; if (!breit()) { f = mische(f, '#ffffff', this.weiss()); if (blatt) f = mische(f, '#0c1822', .5); } // offenes Blatt: gleich abgedunkelt wie die Seite
    if (f === this.jetzt) return; this.jetzt = f;
    document.querySelector('meta[name=theme-color]').content = f; document.documentElement.style.backgroundColor = breit() ? '' : f; document.documentElement.style.setProperty('--band', f);
    this.melde();
  },
  /* Ein zweites Band in derselben Farbe kommt kurz dazu und geht wieder. Zu sehen ist davon nichts */
  melde() {
    if (this.uhr || breit()) return;
    this.uhr = setTimeout(() => {
      this.uhr = 0; const b = document.createElement('div'); b.className = 'uhrband'; b.setAttribute('aria-hidden', 'true'); document.body.append(b);
      setTimeout(() => b.remove(), 250);
    }, 200);
  },
  /* Beim Scrollen läuft das Band unten weich aus. Ganz oben nur ganz kurz, dort steht das Bild frei */
  decke() {
    const s = offen && !Voll.an ? $('detail').scrollTop : scrollY;
    document.documentElement.style.setProperty('--deckt', Math.max(0, Math.min(1, (s - 8) / 60)).toFixed(3)); this.setze();
  }
};
const band = () => `<div class="band" aria-hidden="true"><img alt="" src="${esc(bild)}"></div>`;

/* Schnee und Rauch (winter.js) laufen nur, solange die Landschaft zu sehen ist */
const Wetter = {
  opt: null, uhr: 0, stand: '', feuer: '', dach: false,
  sichtbar() { if (breit()) return !!this.opt && !still.matches && !document.hidden; return this.opt && !still.matches && !document.hidden && tab === 'heute' && !offen && !blatt && scrollY < $('hero').offsetHeight - 34; },
  pruefe() {
    if (this.feuer && this.sichtbar() && !Intro.an) Feuerwerk.start({ licht: $('feuer-licht'), fern: $('feuer-fern'), nah: $('feuer-nah'), ordner: this.feuer, breit: this.opt.breit, schub: this.opt.schub,
      bereich: feuerBereich, text: () => ['gruss', 'lage'].map(i => { const r = document.createRange(); r.selectNodeContents($(i)); return r.getBoundingClientRect(); }) });
    else Feuerwerk.stop();
    if (this.sichtbar() && !Intro.an) Himmel.start({ canvas: $('luft'), ...Himmelszeit }); else Himmel.stop();
    if (!Leute) Arbeiter.weg(); else if (still.matches || (this.sichtbar() && !Intro.an)) Arbeiter.start({ canvas: $('arbeiter'), ...Leute, still: still.matches }); else Arbeiter.stop();
    if (still.matches) { Winter.leer(); schneeStop(true); stehbild(); return; }
    if (!this.sichtbar()) { Winter.stop(); schneeStop(!this.dach); return; }
    const neu = JSON.stringify(this.opt);
    if (this.uhr || (Winter.laeuft() && neu === this.stand)) return;
    // kurz warten, damit nach einem Stopp nie zwei Schleifen zugleich laufen
    this.uhr = setTimeout(() => { this.uhr = 0; if (this.sichtbar()) { this.stand = JSON.stringify(this.opt); Winter.start($('snow'), this.opt); schneeStart(); } }, 60);
  }
};

/* Sichtbarer Teil der Landschaft in Handybild-Breiten: Am MacBook verdeckt rechts die Karte einen Teil, dort soll keine Rakete verschwendet werden */
function feuerBereich() {
  if (!breit()) { const s = Wetter.opt.schub; return [-s, 1 - s]; }
  const r = $('tief').getBoundingClientRect(), k = ['boden', 'v-termine', 'v-anlagen', 'v-wissen'].map(i => $(i).getBoundingClientRect()).find(q => q.width);
  return [Math.max(-.8, -r.left / r.width), Math.min(1.75, ((k ? k.left : innerWidth) - r.left) / r.width)];
}

/* ---------- Das Haus lebt ---------- */
const schluss = () => 'Das war alles für heute. ' + ({ abend: 'Hab einen schönen Abend.', nacht: 'Gute Nacht.' }[zeitJetzt()] || 'Genieß deinen Tag.');
function haus(b) {
  const f = b.flaechen; $('haus').hidden = !f; if (!f) return;
  for (const [id, r] of [['h-haus', Wetter.dach && !still.matches && f.haus], ['h-schneemann', f.schneemann]]) {
    const s = $(id).style; $(id).hidden = !r; if (!r) continue;
    [s.left, s.top, s.width, s.height] = r.map(v => (v * 100).toFixed(2) + '%');
  }
  if (f.schneemann) $('blase').style.bottom = ((1 - f.schneemann[1]) * 100).toFixed(2) + '%';
}
/* Die Glocke führt immer zu den Mitteilungen (#neu). Nur bei Neuem zu den eigenen Anlagen hat sie einen dezenten goldenen Schein, beim Feuerwerk bleibt sie ruhig */
function leuchten() {
  const neu = ungelesen().length > 0;
  $('glocke').classList.toggle('neu', neu && !Wetter.feuer);
  $('glocke').setAttribute('aria-label', neu ? 'Neue Mitteilungen zu deinen Anlagen' : 'Mitteilungen');
}

/* Schnee zum Anfassen (schneehaus.js) läuft immer zusammen mit Winter */
function schneeStart() {
  if (!Wetter.dach) { schneeStop(true); stehbild(); return; }
  steht = '';
  Leben.start({ canvas: $('leben'), nacht: Wetter.opt.nacht, klar: !Wetter.opt.sturm, stimmung: `${zeitJetzt()}-${lageJetzt()}`, breit: Wetter.opt.breit, schub: Wetter.opt.schub, vorn: bilder(jahreszeit()).vorn });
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
  const name = `${zeitJetzt()}-${lageJetzt()}`, stand = `${bilder(jahreszeit()).ordner}/leben/kasten-${name}.webp`;
  if (stehUhr || steht === stand || document.hidden || tab !== 'heute') return;
  const i = new Image(); i.src = stand;
  stehUhr = 1;
  i.decode().catch(() => {}).then(() => {
    Leben.start({ canvas: $('leben'), nacht: false, klar: false, stimmung: name, breit: Wetter.opt.breit, schub: Wetter.opt.schub });
    stehUhr = setTimeout(() => { stehUhr = 0; Leben.stop(); steht = stand; Wetter.pruefe(); }, 250);
  });
}
$('h-haus').onclick = e => {
  const r = $('tief').getBoundingClientRect(), t = $('tief').getBoundingClientRect();
  if (!e.detail) { SchneeHaus.klopf(.6, .6); return; } // Tastatur
  if (Leben.fenster((e.clientX - r.left) / r.width - Wetter.opt.schub, (e.clientY - t.top) / t.height)) return;
  SchneeHaus.klopf((e.clientX - r.left) / r.width - Wetter.opt.schub, Math.min(.66, (e.clientY - t.top) / t.height));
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
  const passend = sturm ? alle.filter(f => f.sturm) : alle, g = Speicher.liste('fakten');
  const f = !Speicher.dauerhaft ? passend[Math.abs(Math.round((heute() - tag('2026-12-24')) / 864e5)) % passend.length]
    : passend.find(x => !g.includes(x.id)) || passend.find(x => x.id === g.find(i => passend.some(y => y.id === i))) || passend[0];
  Speicher.merke('fakt', { tag: tagKey(), id: f.id });
  return { f, gelesen: false };
}
const quelle = q => /^https:\/\//.test(q?.url) ? `<div class="quellen">Quelle<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.name)}</a></div>` : '';
/* Neues seit der letzten Ausgabe zu den eigenen Anlagen. Gelesen ist es, sobald es in der Glocke stand oder geöffnet wurde. Das bleibt auf dem Gerät */
let zuletztNeu = [];
/* Eine Ausgabe trägt bei jeder neuen Nachricht `seit` ein, den Tag, an dem sie zum ersten Mal hier stand. Das Ereignis kann älter sein */
const neuHier = n => (n.seit || n.datum) >= D.neuAb;
const seitBesuch = n => Besuch.neuer(n.seit || n.datum);     // neu seit dem letzten Besuch (besuch.js), auch über mehrere Ausgaben
const ungelesen = () => { const g = Speicher.liste('gesehen'); return nachrichten().filter(n => (neuHier(n) || seitBesuch(n)) && !amRand(n) && !g.includes(n.id)); };
function gesehen(liste) {
  const alt = Speicher.liste('gesehen').filter(i => D.nachrichten.some(n => n.id === i));
  Speicher.merke('gesehen', [...new Set([...alt, ...liste.map(n => n.id)])]); leuchten();
}
function neuesBlatt() {
  const u = ungelesen(); if (u.length) zuletztNeu = u;
  const liste = zuletztNeu.filter(passt);
  if (!liste.length) {
    const letzte = nachrichten().filter(n => !amRand(n)).sort((a, b) => a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0).slice(0, ZEIGE);
    return `<h2 id="bl-titel" tabindex="-1">Gerade nichts Neues.</h2><p class="leise">${letzte.length ? 'Das waren die letzten Mitteilungen.' : auswahl().length ? 'Sobald es etwas zu deinen Anlagen gibt, steht es hier.' : 'Wähle zuerst deine Anlagen aus. Dann steht hier, was es dazu Neues gibt.'}</p>${letzte.length ? `<div class="liste">${letzte.map(n => newsKarte(n)).join('')}</div>` : ''}`;
  }
  const mehr = liste.length - ZEIGE;
  return `<p class="art">Neu zu deinen Anlagen</p><h2 id="bl-titel" tabindex="-1">Das ist neu</h2><div class="liste">${liste.slice(0, ZEIGE).map(n => newsKarte(n)).join('')}</div>
    ${mehr > 0 ? `<p class="leise mehrdazu">${mehr === 1 ? 'Eine weitere Nachricht findest' : `${mehr} weitere Nachrichten findest`} du unter „Heute“.</p>` : ''}`;
}
/* Wer die Glocke antippt, sieht nur, was noch neu ist. Der Weg zurück von einer Nachricht zeigt dagegen wieder dieselbe Liste */
$('glocke').addEventListener('click', () => { zuletztNeu = []; });
/* Ein Blatt für beides, es heißt wie seine Adresse: #neu (Glocke) oder #fakt (Karte unter „Wissen“) */
function oeffneBlatt(art) {
  if (blatt) return;
  const neu = art === 'neu' && neuesBlatt(), { f } = faktHeute(), b = $('blatt'); blatt = art;
  b.getAnimations({ subtree: true }).forEach(a => a.cancel());
  b.innerHTML = `<div class="tafel">${neu || `<p class="art">Fakt des Tages</p><h2 id="bl-titel" tabindex="-1">${esc(f.titel)}</h2><p>${esc(f.text)}</p>
    <div class="mit"><h3>Kurz gesagt</h3><p>${esc(f.mitnehmen)}</p></div>${quelle(f.quelle)}`}${neu && !zuletztNeu.length ? '' : Extra.knopf}<button type="button" class="fertig" id="bl-zu">Schließen</button></div>`;
  b.hidden = false; b.scrollTop = 0; hintergrund(true); $('nav').inert = true; Leiste.setze();
  $('bl-zu').onclick = schliessen;
  if (!still.matches) {
    b.animate({ opacity: [0, 1] }, { duration: 260 });
    b.firstChild.animate({ transform: ['translateY(40px) scale(.96)', 'none'] }, { duration: 460, easing: 'cubic-bezier(.22,.8,.24,1)' });
  }
  $('bl-titel').focus({ preventScroll: true });
  if (neu) gesehen(zuletztNeu);
  else {
    Speicher.merke('fakt', { tag: tagKey(), id: f.id, gelesen: true });
    Speicher.merke('fakten', [...Speicher.liste('fakten').filter(i => i !== f.id), f.id]);
    zeichneFakten();
  }
  Wetter.pruefe();
}
function blattZu() {
  if (!blatt) return;
  const b = $('blatt'), von = blatt === 'fakt' ? 'faktkarte' : 'glocke'; blatt = false; Extra.stopp(); hintergrund(false); $('nav').inert = false;
  const ende = () => { if (!blatt) { b.hidden = true; b.innerHTML = ''; Leiste.setze(); } };
  if (still.matches) ende(); else b.animate({ opacity: [1, 0] }, { duration: 220, fill: 'forwards' }).onfinish = e => { ende(); e.target.cancel(); };
  $(von)?.focus({ preventScroll: true });
  Wetter.pruefe();
}
$('blatt').addEventListener('click', e => { if (e.target === $('blatt')) schliessen(); });
let alleFakten = false;
function zeichneFakten() {
  const { f } = faktHeute();
  $('faktheute').innerHTML = `<h2>Fakt des Tages</h2><a class="karte" id="faktkarte" href="#fakt"><h3>${esc(f.titel)}</h3><p>${esc(f.text)}</p></a>`;
  const g = Speicher.liste('fakten').map(i => F.fakten.find(f => f.id === i)).filter(Boolean).reverse();
  $('fakten').innerHTML = '<h2>Deine Fakten</h2>' + (g.length ? '' : '<p class="leise">Hier sammeln sich die Fakten, die du schon gelesen hast.</p>')
    + g.slice(0, alleFakten ? 99 : 5).map((f, i) => `<div class="begriff"><button type="button" id="k${i}" aria-expanded="false" aria-controls="m${i}">${esc(f.titel)}</button><div class="falte" id="m${i}"><div><p>${esc(f.text)}</p><p><b>Kurz gesagt:</b> ${esc(f.mitnehmen)}</p>${quelle(f.quelle)}</div></div></div>`).join('')
    + (g.length > 5 && !alleFakten ? '<button type="button" class="mehr" id="mehr">Alle zeigen</button>' : '');
  if ($('mehr')) $('mehr').onclick = () => { alleFakten = true; zeichneFakten(); };
}

/* ---------- Startbildschirm ---------- */
/* Bei jedem Öffnen: Der Spruch schwebt Zeile für Zeile auf Schwarz ein, das Schwarz zieht nach unten ab und im Haus gehen die Lichter an.
   Alles passiert auf der echten Startseite: Das Nachtbild liegt deckungsgleich auf der Landschaft */
const Intro = {
  an: false, uhr: 0, lauf: null,
  // Lichter: Startzeit in Sekunden und Stellen im Nachtbild (x, y, Breite, Höhe in Prozent)
  lichter: [[1, [[37.2, 61.8, 5, 4]]], [1.4, [[37.8, 71, 7, 7]]], [1.8, [[53, 71.7, 12, 9]]], [2.2, [[70, 71.5, 14, 10]]],
    [2.5, [[26.8, 66.6], [28.4, 64], [30.3, 60.8], [32.3, 58], [34.3, 55.5]]], [2.7, [[35, 57.2], [36.8, 60.5], [38.6, 63], [40.2, 65.6], [41.5, 67.4]]],
    [2.9, [[42.6, 69.1], [45.5, 69.1], [48.8, 69], [52, 69], [55.2, 68.9], [59, 68.6]]], [3.05, [[62.5, 68.6], [66, 68.3], [70.5, 68.1], [75, 67.9], [79, 67.9], [83, 67.5]]],
    [3.2, [[24.8, 77, 10, 9]]], [3.35, null]],
  tempo: t => .3 + t * .4,                        // Sekunden nach dem Abziehen des Schwarz
  klasse: document.documentElement.classList,
  zeige() {
    this.an = true; this.klasse.remove('hoch', 'flott', 'los', 'spricht'); this.klasse.add('start'); scrollTo(0, 0); hintergrund(true); $('nav').inert = true;
    // Erst mit geladener Schrift, damit die Buchstaben nicht mitten im Schweben wechseln
    this.gesprochen = Promise.race([document.fonts.load('700 80px Inter', 'Do less'), new Promise(ok => setTimeout(ok, 700))]).catch(() => {})
      .then(() => { this.klasse.add('spricht'); return new Promise(ok => setTimeout(ok, 850)); });
  },
  async spiele() {
    if (still.matches) { this.fertig(); return; }
    clearTimeout(this.uhr); if (!this.an) this.zeige(); Wetter.pruefe();
    const lauf = this.lauf = {}, w = ausgebaut(L.jahreszeiten.winter), n = $('nachtbild'), g = $('nachtboden');
    const pano = !!(breit() && w.weit), wo = pano ? w.weit : w.handy?.ordner || w.ordner, schub = (w.handy?.schub || 0) * 100, hell = `${wo}/nacht-ruhig.jpg`, aus = `${wo}/${w.dunkel}`;
    const px = pano ? v => (v + 80) / 2.55 : v => v + schub, pb = pano ? v => v / 2.55 : v => v;
    n.innerHTML = g.innerHTML = '';
    const laden = s => new Promise((ok, nein) => { const i = new Image(); i.onload = () => i.decode().then(ok, ok); i.onerror = nein; i.src = s; });
    try { await Promise.race([Promise.all([hell, aus, bild].map(laden)), new Promise((_, nein) => setTimeout(nein, 6000))]); await this.gesprochen; } catch { if (this.lauf === lauf) this.ende(true); return; }
    if (this.lauf !== lauf) return;
    const schicht = (ziel, src, t, stellen) => {
      const i = document.createElement('i'); i.style.backgroundImage = `url("${src}")`; i.style.setProperty('--b', `url("${new URL(src, document.baseURI)}")`); i.style.animationDelay = t + 's';
      if (stellen) { const m = stellen.map(([x, y, b = 3.2, h = 2.4]) => `radial-gradient(${pb(b)}% ${h}% at ${px(x)}% ${y}%,#000 45%,transparent)`).join(','); i.style.webkitMaskImage = m; i.style.maskImage = m; }
      ziel.append(i);
    };
    schicht(n, aus, 0); schicht(g, aus, 0);
    for (const [t, stellen] of [...w.dorflichter.filter(d => pano || d[1][0][0] > 0), ...this.lichter.map(l => w.lichterbaum && l[0] === 3.2 ? [3.2, [w.lichterbaum]] : l)]) { schicht(n, hell, this.tempo(t), stellen); if (!stellen) schicht(g, hell, this.tempo(t)); }
    // Alles liegt fertig gemalt unter dem Schwarz, erst dann zieht es ab: beide Bilder erscheinen im selben Moment
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
    if (this.lauf !== lauf) return;
    this.klasse.add('los');
    this.uhr = setTimeout(() => this.ende(), 2250);
  },
  ende(flott) {                                   // Karte und Leiste fahren hoch, die Nacht blendet in die Tageszeit über
    if (!this.an || this.klasse.contains('hoch')) return;
    clearTimeout(this.uhr); this.lauf = null;
    if (flott) this.klasse.add('flott');
    this.klasse.add('hoch');
    this.uhr = setTimeout(() => this.fertig(), flott ? 1000 : 2050);
  },
  fertig() {
    this.klasse.remove('start', 'spricht', 'los', 'hoch', 'flott'); $('nachtbild').innerHTML = $('nachtboden').innerHTML = '';
    this.an = false; Leiste.jetzt = ''; Leiste.setze(); hintergrund(false); $('nav').inert = false;
    if (location.hash === '#willkommen') try { history.replaceState(null, '', '#heute'); } catch {}
    Wetter.pruefe();
  }
};
addEventListener('click', e => { if (Intro.an) { e.preventDefault(); e.stopPropagation(); if (D) Intro.ende(true); } }, true);
addEventListener('keydown', e => { if (Intro.an && ['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); if (D) Intro.ende(true); } });

/* Tiefe beim Scrollen: Landschaft, Band und Text bewegen sich verschieden schnell */
let wartet = false;
const schiebe = (e, y) => { if (e) e.style.transform = y ? `translate3d(0,${y.toFixed(1)}px,0)` : ''; };
function tiefe() {
  wartet = false; Leiste.decke();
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

/* Der einzige Hinweis auf KI in der ganzen App, klein und ganz unten bei „Wissen“ (so gewünscht). Nirgends sonst wiederholen, pruefen.py achtet darauf */
const kiHinweis = '<p class="nennung ki">Texte und Stimme sind mit KI gemacht. Die App erklärt nur und empfiehlt nichts. <a href="#w-ki">Mehr dazu</a></p>';
const stand = () => `<p class="stand">Stand: ${esc(D.standText)}</p>`;
const ersteWahl = '<a class="karte" href="#auswahl"><h3>Anlagen auswählen</h3><p>Danach steht hier, was dazu passt.</p></a>';
const reihe = l => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' und ' + l.at(-1);

/* Ein Satz zur Lage der eigenen Anlagen. Er zählt nur zusammen, was bei den Anlagen steht, und wertet nichts */
function lageSatz(g) {
  const los = g.filter(a => a.vielLos), gross = t => t.replace(/^./, c => c.toUpperCase());
  if (!los.length) return g.length === 1 ? `${gross(g[0].bei)} war es zuletzt ruhig.` : 'Bei deinen Anlagen war es zuletzt ruhig.';
  if (los.length === g.length && g.length > 1) return 'Bei all deinen Anlagen war zuletzt viel los.';
  if (los.length > 3) return `Bei ${los.length} deiner ${g.length} Anlagen war zuletzt viel los.`;
  return `${gross(reihe(los.map(a => a.bei)))} war zuletzt viel los${los.length < g.length ? ', sonst war es ruhig' : ''}.`;
}
/* Reihenfolge: erst Neues aus der letzten Ausgabe, dann Neues seit dem letzten Besuch, dann nach Gewicht, bei Gleichstand das, was genau zu einzelnen Anlagen gehört, dann das Datum */
const neuDrin = n => neuHier(n) && stufe(n) > 1;
const nachrichten = () => D.nachrichten.filter(passt).sort((a, b) => neuDrin(b) - neuDrin(a) || seitBesuch(b) - seitBesuch(a) || stufe(b) - stufe(a) || amRand(a) - amRand(b) || weite(a) - weite(b) || (a.datum < b.datum ? 1 : -1));
const frisch = () => -abstand(D.stand) <= 1;       // abends geschrieben, am nächsten Tag gelesen
const ZEIGE = 3;
let mehrNews = false;
/* Eher gut oder schlecht: `wirkung` stuft jede Nachricht je Anlage ein, mit einem Satz warum. Die eigene Kennung geht vor, sonst gilt das Thema.
   Auf der Karte stehen nur die Einstufungen, auf der Seite ganz oben auch die Gründe. Der Name steht für das Vorlesen in einem eigenen Teil */
const WIRKUNG = {
  gut: ['Eher gut für', '<path d="M4 12.5l5 5L20 6.5"/>'],
  schlecht: ['Eher schlecht für', '<path d="M12 5v14M5.500 12.500L12 19l6.500-6.500"/>'],
  gemischt: ['Gut und schlecht für', '<path d="M4 8.500h15M15 4.500l4 4-4 4M20 15.500H5M9 11.500l-4 4 4 4"/>'],
  unklar: ['Noch unklar für', '<path d="M8.500 9a3.500 3.500 0 1 1 5 3.200c-1 .5-1.500 1.200-1.500 2.300M12 18.600v.1"/>'],
  klein: ['Kaum spürbar für', '<path d="M6 12h12"/>']
};
const wirkungBei = (n, a) => { const l = n.wirkung || [], von = k => l.find(w => w.fuer.includes(k)); return von(a.id) || von(themenVon(a).find(von)); };
/* Je Einstufung die eigenen Anlagen und die Gründe. Zuerst, wofür die Nachricht am wichtigsten ist, dann in der Reihenfolge oben */
function wirkungen(n) {
  const l = {};
  for (const a of meine(n)) { const w = wirkungBei(n, a); if (WIRKUNG[w?.lage]) { const e = l[w.lage] ??= { lage: w.lage, stufe: 0, gruende: new Map() }; e.stufe = Math.max(e.stufe, stufeBei(n, a)); e.gruende.set(w, [...(e.gruende.get(w) || []), a]); } }
  return Object.keys(WIRKUNG).map(k => l[k]).filter(Boolean).sort((a, b) => b.stufe - a.stufe);
}
const wirkungZeichen = l => `<i aria-hidden="true"><svg viewBox="0 0 24 24">${WIRKUNG[l][1]}</svg></i>`;
const wirkungKurz = n => wirkungen(n).map(e => {
  const m = [...e.gruende.values()].flat().map(a => a.titel);
  return `<span class="wirkung w-${e.lage}">${wirkungZeichen(e.lage)}<span>${WIRKUNG[e.lage][0]} ${esc(m.length > 3 ? `${m.slice(0, 2).join(', ')} und ${m.length - 2} weitere` : reihe(m))}</span></span>`;
}).join('');
const namen = m => `<ul class="namen">${m.map((a, i) => `<li data-lies="${esc(a.titel)}">${i && i === m.length - 1 ? 'und ' : ''}${esc(a.titel)}${i < m.length - 2 ? ',' : ''}</li>`).join(' ')}</ul>`;
function wirkungBox(n) {
  const l = wirkungen(n); if (!l.length) return '';
  return `<div class="block box deutung">${l.map(e => `<section class="w-${e.lage}"><div class="wirkung">${wirkungZeichen(e.lage)}<h2>${WIRKUNG[e.lage][0]}</h2></div>${[...e.gruende].map(([w, m]) => `<div class="weshalb">${namen(m)}${p(w.satz)}</div>`).join('')}</section>`).join('')}</div>`;
}
/* Ändert die Nachricht auf Dauer etwas, oder bewegt sie vor allem kurz den Kurs? Eine Antwort je Nachricht, für alle gleich */
const DAUER = { ja: ['Ändert langfristig eher etwas', 'Eher ja.'], nein: ['Ändert langfristig eher nichts', 'Eher nein.'], offen: ['Langfristig noch offen', 'Das ist noch offen.'] };
const dauerKurz = n => DAUER[n.langfristig?.lage] ? `<span class="wirkung dauer"><i aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/></svg></i><span>${DAUER[n.langfristig.lage][0]}</span></span>` : '';
const dauerBox = n => DAUER[n.langfristig?.lage] ? `<div class="block box dauer"><h2>Ändert das langfristig etwas?</h2><p class="antwort">${DAUER[n.langfristig.lage][1]}</p>${p(n.langfristig.satz)}</div>` : '';
const newsKarte = (n, dazu = '') => `<a class="karte news" href="#${esc(n.id)}"><small>${datum(n.datum)}${dazu}</small><h3>${esc(n.titel)}</h3><p>${esc(n.kurz)}</p><span class="trifft">${esc(grund(n))}</span>${wirkungKurz(n)}${dauerKurz(n)}</a>`;

/* ---------- Tagesstatus ---------- */
/* Sagt nur, ob sich das Lesen heute lohnt, nie, was man mit seinem Geld tun soll.
   Stufe 3 Wichtig, 2 Gut zu wissen, 1 Ruhig, 0 kein frischer Stand. Zuerst zählt der heutige Termin, dann die oberste neue Nachricht.
   Ohne frische Nachrichten steht nie „Ruhig“ da. Termine gelten auch dann, ihr Datum steht fest. */
const heuteDran = () => kommende().filter(t => abstand(t.datum) === 0 && !t.ungefaehr);
const schluessel = x => `${x.id} ${x.datum}`;    // mit Datum, damit eine wiederverwendete Kennung wieder als ungelesen gilt
const istGelesen = x => Speicher.liste('gelesen').includes(schluessel(x));
function gelesen(neu) {
  const da = [...D.nachrichten, ...D.termine].map(schluessel);   // was hier nicht mehr steht, fällt nach 70 Tagen weg
  Speicher.merke('gelesen', [...new Set([...Speicher.liste('gelesen').filter(k => da.includes(k) || abstand(k.slice(-10)) > -70), ...neu])]);
}
/* Woraus sich „Seit deinem letzten Besuch“ zusammensetzt. neuer(tag) sagt, ob etwas nach dem letzten Besuch dazukam */
function neuesSeit(neuer) {
  const da = new Set(D.nachrichten.map(n => n.id)), g = D.anlagen.filter(a => auswahl().includes(a.id)), w = wochen()[0];
  return [
    ...nachrichten().filter(n => neuer(n.seit || n.datum)).map(x => ({ art: 'nachricht', x, stufe: stufe(x), ziel: x.id, marke: schluessel(x) })).sort((a, b) => b.stufe - a.stufe),
    ...g.map(a => ({ art: 'zahlen', x: a, titel: a.titel, ziel: a.id, datum: Tiefe.vom(a.id) })).filter(e => e.datum && neuer(e.datum)).map(e => ({ ...e, marke: `${e.ziel} ${e.datum}` })),
    ...(D.geaendert || []).filter(x => neuer(x.datum)).map(x => ({ art: 'termin', x, termin: D.termine.find(t => t.id === x.ziel), ziel: x.ziel, marke: `geaendert ${x.ziel} ${x.datum}` })).filter(e => e.termin && passt(e.termin)),
    ...(w && neuer(w.datum) ? [{ art: 'woche', x: w, ziel: w.id, marke: schluessel(w) }] : []),
    ...daraus().filter(e => neuer(e.geprueft) && passt(e.damals) && !amRand(e.damals)).map(x => ({ art: 'daraus', x, ziel: x.id, marke: `${x.id} ${x.geprueft}` })),
    // Steht nicht mehr auf der Startseite, ist aber im Rückblick noch belegt
    ...D.rueckblick.filter(e => !da.has(e.id) && neuer(e.seit || e.datum) && passt(e)).sort((a, b) => weite(a) - weite(b)).map(x => ({ art: 'frueher', x }))
  ];
}
function besuchSeite() {
  const l = Besuch.liste(), von = (art, s) => l.filter(e => e.art === art && (!s || e.stufe === s)), fertig = Speicher.liste('gelesen');
  const teil = (t, h) => h.length ? `<div class="block neues"><h2>${t}</h2><div class="liste">${h.join('')}</div></div>` : '';
  const schon = e => fertig.includes(e.marke) ? '<i class="schon">Schon gelesen</i>' : '', news = e => newsKarte(e.x, schon(e));
  const kurz = (e, datumText, titel, satz) => `<a class="karte news" href="#${esc(e.ziel)}"><small>${datumText}${schon(e)}</small><h3>${esc(titel)}</h3>${p(satz)}</a>`;
  const alt = von('frueher').slice(0, 10).sort((a, b) => a.x.datum < b.x.datum ? 1 : -1);
  return teil('Wichtig für dich', von('nachricht', 3).map(news)) + teil('Gut zu wissen', von('nachricht', 2).map(news))
    + teil('Neue Zahlen', von('zahlen').map(e => kurz(e, datum(e.datum), e.titel, 'Die Zahlen auf dieser Seite wurden erneuert.')))
    + teil('Das hat sich geändert', von('termin').map(e => kurz(e, datum(e.x.datum), e.termin.titel, e.x.warum)))
    + teil('Die Woche im Überblick', von('woche').map(e => kurz(e, zeitraum(e.x), e.x.titel, e.x.kurz)))
    + teil('Was wurde daraus?', von('daraus').map(e => kurz(e, `Nachricht vom ${datum(e.x.damals.datum)}`, e.x.damals.titel, e.x.kurz)))
    + teil('Am Rande', von('nachricht', 1).map(news))
    + (alt.length ? box('Was sonst noch war', `<ul class="rueck">${alt.map(({ x }) => `<li><b>${x.stand ? 'Stand ' : ''}${datumJahr(x.datum)}</b><span>${esc(x.satz)}</span><a href="${esc(x.quelle.url)}" target="_blank" rel="noopener noreferrer">Quelle: ${esc(x.quelle.name)}</a></li>`).join('')}</ul>`) : '')
    + `<div class="block"><p class="leise">Wann du zuletzt hier warst, weiß nur dieses Gerät.</p></div>`;
}
function status() {
  const lies = istGelesen;
  const alle = [...heuteDran().map(x => ({ x, termin: true, stufe: stufe(x) })).filter(e => e.stufe > 1), ...(frisch() ? nachrichten().filter(neuDrin).map(x => ({ x, stufe: stufe(x) })) : [])];
  const hoch = alle.filter(e => e.stufe === 3), e = hoch.find(e => !lies(e.x)) || hoch[0] || alle[0];
  return e ? { ...e, fertig: lies(e.x) } : { stufe: frisch() ? 1 : 0 };
}
const ZEICHEN = { 3: '<path d="M12 6.5v7M12 17.200v.1"/>', 2: '<path d="M12 11v6.500M12 7v.1"/>', 1: '<path d="M7 12.500l3.500 3.500L17 8.500"/>', 0: '<path d="M12 7v5.200l3.300 2"/>' };
function zeichneStatus() {
  const z = $('status'); if (!z) return;
  const s = status(), { x } = s, g = D.anlagen.filter(a => auswahl().includes(a.id));
  const neu = Besuch.liste(), wartet = Besuch.offene().some(e => e.x !== x && e.stufe !== 1);   // seit dem letzten Besuch liegt noch etwas anderes da
  const titel = { 3: 'Heute wichtig.', 2: 'Gut zu wissen.', 1: 'Heute ist es ruhig.', 0: neu.length ? 'Heute noch nichts Neues.' : 'Noch nichts Neues.' }[s.stufe];
  const saetze = s.fertig ? [wartet ? 'Das hast du schon gelesen.' : 'Das hast du schon gelesen. Mehr brauchst du heute nicht.'] : { 3: ['Nimm dir heute kurz Zeit zum Lesen.'], 2: ['Lies es, wenn du eine Minute hast.'],
    1: [wartet ? 'Heute ist nichts Wichtiges dazugekommen.' : 'Du brauchst heute nichts zu lesen.', lageSatz(g)], 0: [`Der letzte Stand ist vom ${datum(D.stand)}.`, 'Ob heute etwas wichtig ist, steht hier, sobald neue Nachrichten geprüft sind.'] }[s.stufe];
  $('besuch').innerHTML = Besuch.html(s);
  z.innerHTML = `<div class="stufe"><svg viewBox="0 0 24 24" aria-hidden="true">${ZEICHEN[s.fertig ? 1 : s.stufe]}</svg><h2 id="heute-titel" tabindex="-1">${titel}</h2></div>${saetze.map(p).join('')}
    ${x ? `<a class="karte dunkel ziel" href="#${esc(x.id)}"><h3>${esc(s.termin ? x.heute : x.titel)}</h3><p>${esc(s.termin ? x.zeile : x.kurz)}</p><p class="trifft">${esc(grund(x))}</p>${s.termin ? '' : wirkungKurz(x) + dauerKurz(x)}<span class="mehrlesen">${s.fertig ? 'Noch einmal lesen' : s.termin ? 'Zum Termin' : 'Zur Nachricht'}</span></a>` : ''}
    <div class="leistung">${Extra.knopf}</div>`;
  $('dran').innerHTML = heuteDran().filter(t => t !== x).map(t => `<a class="karte heutedran" href="#${esc(t.id)}"><h3>${esc(t.heute)}</h3><p>${esc(t.zeile)}</p><p class="trifft">${esc(grund(t))}</p></a>`).join('');
  ueberschrift(); zeichneNachrichten();
}
/* Über dem Tal steht nie etwas von Ruhe, wenn darunter etwas zum Lesen wartet */
function ueberschrift() {
  const fest = besonders();
  $('lage').textContent = fest?.ueberschrift || (!frisch() || (D.tageslage === 'ruhig' && (status().stufe > 1 || Besuch.offene().some(e => e.stufe !== 1))) ? 'Schön, dass du da bist.' : D.heute.ueberschrift);
}
function zeichneNachrichten() {
  const z = $('news'); if (!z) return;
  const s = status(), alle = nachrichten().filter(n => n !== s.x), rest = alle.length - ZEIGE;   // was oben im Status steht, kommt hier nicht noch einmal
  z.hidden = !alle.length;
  const t = !frisch() ? 'Das war zuletzt wichtig' : alle.some(neuHier) ? 'Mehr zu deinen Anlagen' : 'Das war in den Tagen davor';
  const x = !frisch() && s.stufe ? `Die Nachrichten sind vom ${datum(D.stand)}. Neue kommen, sobald sie geprüft sind.` : '';
  z.innerHTML = `<h2>${t}</h2>${x ? `<p>${x}</p>` : ''}<div class="liste">${alle.slice(0, mehrNews ? 99 : ZEIGE).map(n => newsKarte(n, istGelesen(n) ? '<i class="schon">Schon gelesen</i>' : seitBesuch(n) ? '<i class="frisch">Neu für dich</i>' : '')).join('')}</div>${rest > 0 && !mehrNews ? `<button type="button" class="aendern" id="n-mehr">${rest === 1 ? 'Eine weitere Nachricht' : `${rest} weitere Nachrichten`}</button>` : ''}`;
  if ($('n-mehr')) $('n-mehr').onclick = () => {
    mehrNews = true; zeichneNachrichten(); const k = [...z.querySelectorAll('.karte')].slice(ZEIGE); k[0]?.focus({ preventScroll: true });
    if (!still.matches) k.forEach((e, i) => e.animate({ opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, { duration: 420, delay: i * 45, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' }));
  };
}

function zeichne() {
  const gewaehlt = auswahl(), g = D.anlagen.filter(a => gewaehlt.includes(a.id)), k = kommende();
  $('heute-karte').innerHTML = !gewaehlt.length ? `<h2 id="heute-titel" tabindex="-1">Welche Anlagen hast du?</h2>${Wahl.html()}<p class="schluss" id="schluss" hidden></p>`
    : `<div id="besuch"></div><section id="status" aria-label="Status für heute"></section><div id="dran"></div>${wochenKarte()}
    <section id="news" aria-label="Nachrichten"></section>${darausKarten()}${Post.platz('frage')}${stand()}<p class="schluss" id="schluss">${schluss()}</p>`;
  if (gewaehlt.length) zeichneStatus(); else ueberschrift();
  $('gleich').innerHTML = k[0] ? `<a href="#${esc(k[0].id)}"><small>Als Nächstes</small><b>${k[0].ungefaehr ? esc(k[0].ungefaehr) : `${datum(k[0].datum)}, ${inTagen(k[0].datum).replace(/^./, c => c.toLowerCase())}`}</b> <span>${esc(k[0].titel)}</span></a>` : '';

  const gross = k[0], hinweis = t => t.unbestaetigt ? marke('Noch offen') : stufe(t) === 3 ? marke('Wichtig') : '';
  const neu = (D.geaendert || []).filter(g => -abstand(g.datum) <= 30 && passt(D.termine.find(t => t.id === g.ziel))).slice(0, 3);
  const anders = neu.length ? `<section class="anders" aria-label="Das hat sich geändert"><h2>Das hat sich geändert</h2>${neu.map(g => `<a class="karte" href="#${esc(g.ziel)}"><h3>${esc(g.titel)}</h3>
    <dl><div class="war"><dt>Vorher</dt><dd>${esc(g.vorher)}</dd></div><div><dt>Jetzt</dt><dd>${esc(g.jetzt)}</dd></div></dl><p>${esc(g.warum)}</p></a>`).join('')}</section>` : '';
  $('v-termine').innerHTML = `${band()}<h1>Was jetzt kommt.</h1><div class="liste">${gross ? `
    <a class="karte dunkel" href="#${esc(gross.id)}"><p class="gross">${wann(gross)}</p><div class="kopf"><h3>${esc(gross.titel)}</h3>${hinweis(gross)}</div><p>${esc(gross.zeile)}</p>${gross.ungefaehr ? '' : `<p class="count">${inTagen(gross.datum)}</p><span class="naehe" aria-hidden="true" style="--n:${naehe(gross.datum)}"><i></i></span>`}</a>
    ${anders}${k.filter(t => t !== gross).map(t => `<a class="karte" href="#${esc(t.id)}"><div class="kopf"><h3>${wann(t)}</h3>${hinweis(t)}</div><p>${esc(t.titel)}</p>${amRand(t) ? `<p class="trifft">${esc(grund(t))}</p>` : ''}</a>`).join('')}`
    : gewaehlt.length ? '<p>Gerade steht nichts an.</p>' : ersteWahl}</div>${stand()}`;

  const dop = Extra.doppelt(gewaehlt);
  $('v-anlagen').innerHTML = `${band()}<h1>Deine Anlagen.</h1><div class="liste">${!g.length ? ersteWahl : g.map(a => karte(a, a.vielLos && !alt() ? marke('Viel los') : '')).join('')}${dop.firmen.length ? karte({ id: 'doppelt', titel: 'Steckt mehrfach drin', zeile: dop.firmen.length === 1 ? `${dop.firmen[0].name} steckt in mehreren deiner Anlagen.` : dop.firmen.length === 2 ? `${reihe(dop.firmen.map(f => f.name))} stecken in mehreren deiner Anlagen.` : `${dop.firmen.slice(0, 2).map(f => f.name).join(', ')} und andere Firmen stecken in mehreren deiner Anlagen.` }).replace('karte', 'karte dunkel') : ''}</div>${g.length ? '<a class="aendern" href="#auswahl">Auswahl ändern</a>' : ''}${stand()}`;

  const w = D.wissen;
  $('v-wissen').innerHTML = `${band()}<h1>Gut zu wissen.</h1><div class="liste">${karte(w.sturm).replace('karte', 'karte dunkel')}</div>
    <section class="faktheute" id="faktheute" aria-label="Fakt des Tages"></section>
    <div class="begriffe"><h2>Begriffe</h2>${w.begriffe.map((b, i) => `<div class="begriff"><button type="button" id="b${i}" aria-expanded="false" aria-controls="f${i}">${esc(b.frage)}</button><div class="falte" id="f${i}"><p>${esc(b.antwort)}</p></div></div>`).join('')}</div>
    <div class="begriffe" id="fakten"></div>
    ${Extra.tagebuch(D.tagebuch)}
    ${Post.platz('schalter')}
    <div class="begriffe"><div class="mitbild"><img src="icon-192.png" alt="" width="64" height="64"><h2>${esc(w.handy.titel)}</h2></div>${w.handy.anleitungen.map((a, i) => `<div class="begriff"><button type="button" id="h${i}" aria-expanded="false" aria-controls="g${i}">${esc(a.frage)}</button><div class="falte" id="g${i}"><ol>${a.schritte.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div></div>`).join('')}</div>
    ${stand()}
    <p class="nennung">Neues kommt von Sonntag bis Freitag spät am Abend, sobald es geprüft ist.</p>
    <p class="nennung">Fuchs: PixelMannen (CC0), Animation: tomkranis (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>), glTF: AsoboStudio und scurest, bearbeitet.</p>
    ${kiHinweis}`;
  if ($('tb-mehr')) $('tb-mehr').onclick = () => { Extra.alleTage(); zeichne(); };
  zeichneFakten(); leuchten();
}
$('v-wissen').addEventListener('click', e => {
  const b = e.target.closest('.begriff > button'); if (!b) return;
  b.setAttribute('aria-expanded', b.parentNode.classList.toggle('auf'));
});

/* ---------- Wochenüberblick ---------- */
/* Einmal in der Woche: was passiert ist, wie es zusammenspielt und worüber man sich deshalb informieren könnte. Für alle derselbe Text, neueste Woche zuerst.
   Auf der Startseite steht er höchstens zwei Wochen, falls eine Ausgabe ausfällt */
const wochen = () => (D.wochen || []).filter(w => abstand(w.datum) <= 0);
const zeitraum = w => `${w.von.slice(5, 7) === w.bis.slice(5, 7) ? `${tag(w.von).getDate()}.` : datum(w.von)} bis ${datum(w.bis)}`;
function wochenKarte() {
  const w = wochen()[0]; if (!w || -abstand(w.datum) >= 14) return '';
  return `<section id="woche" aria-label="Wochenüberblick"><h2>Die Woche im Überblick</h2><a class="karte news" href="#${esc(w.id)}"><small>${zeitraum(w)}</small><h3>${esc(w.titel)}</h3><p>${esc(w.kurz)}</p><span class="mehrlesen">Zum Überblick</span></a></section>`;
}
function wocheSeite(w) {
  const g = auswahl(), extern = q => `<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer"><small>Artikel zum Nachlesen</small><b>${esc(q.name)}</b></a>`;
  const ereignis = e => `<li><small>${datum(e.datum)}</small><b>${esc(e.titel)}</b><span>${esc(e.satz)}</span>${D.nachrichten.some(n => n.id === e.nachricht) ? `<a href="#${esc(e.nachricht)}" aria-label="Mehr dazu: ${esc(e.titel)}">Mehr dazu</a>` : `<a href="${esc(e.quelle.url)}" target="_blank" rel="noopener noreferrer">Quelle: ${esc(e.quelle.name)}</a>`}</li>`;
  const blick = b => {
    const ziele = (b.anlagen || []).map(i => D.anlagen.find(a => a.id === i && (!a.ruht || g.includes(i)))).filter(Boolean);
    return `<div class="block box blick"><span class="art">${b.seit < w.datum ? `Thema seit dem ${datum(b.seit)}` : 'Neues Thema'}</span><h2>${esc(b.titel)}</h2>${p(b.warum)}${b.bisher ? `<h3>Was vorher war</h3>${p(b.bisher)}` : ''}
      <h3>Was dagegen spricht</h3>${p(b.dagegen)}<h3>Worauf du achten kannst</h3>${p(b.achten)}
      <div class="verweise">${ziele.map(a => `<a href="#${esc(a.id)}"><small>${g.includes(a.id) ? 'In deiner Auswahl' : 'In der App nachlesen'}</small><b>${esc(a.titel)}</b></a>`).join('')}${(b.artikel || []).map(extern).join('')}</div></div>`;
  };
  const frueher = wochen().filter(x => x.datum < w.datum).slice(0, 7);
  return box('Was ist passiert?', `<ul class="rueck ereignisse">${w.ereignisse.map(ereignis).join('')}</ul>`)
    + `<div class="block box meins"><h2>So hängt es zusammen</h2>${w.zusammen.map(z => `<div><h3>${esc(z.titel)}</h3>${p(z.text)}</div>`).join('')}</div>`
    + `<div class="block"><h2>Darüber kannst du dich informieren</h2>${p(w.blick.length ? 'Diese Themen fallen durch die Ereignisse der Woche auf.' : w.ruhig)}</div>`
    + w.blick.map(blick).join('')
    + (frueher.length ? `<div class="block box ansteht"><h2>Frühere Wochen</h2><div class="verweise">${frueher.map(x => `<a href="#${esc(x.id)}"><small>${zeitraum(x)}</small><b>${esc(x.titel)}</b></a>`).join('')}</div></div>` : '')
    + quellen(w.quellen);
}

/* ---------- Was wurde daraus? ---------- */
/* Rund vier Wochen nach einer wichtigen Nachricht: was damals hier stand, wörtlich, und was seitdem belegt passiert ist.
   Auf der Startseite steht ein Ergebnis eine Woche lang, danach führt der Rückblick der Anlage hin. In den Tagesstatus kommt es nie */
const FAZIT = { ja: ['War wirklich wichtig', 'Ja.'], teils: ['War zum Teil wichtig', 'Zum Teil.'], nein: ['War weniger wichtig als gedacht', 'Weniger als gedacht.'], offen: ['Ist noch offen', 'Das ist noch offen.'] };
const daraus = () => (D.daraus || []).filter(e => FAZIT[e.fazit] && abstand(e.geprueft) <= 0);
const darausZu = id => daraus().find(e => e.damals.id === id);
const fazitKurz = e => `<span class="wirkung dauer"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4.500 12a7.500 7.500 0 1 0 2.500-5.600M4.500 4.500v4h4M12 8v4.300l2.800 1.700"/></svg></i><span>${FAZIT[e.fazit][0]}</span></span>`;
function darausKarten() {
  const l = daraus().filter(e => -abstand(e.geprueft) < 7 && passt(e.damals) && !amRand(e.damals)).slice(0, 2);
  return l.length ? `<section id="daraus" aria-label="Was wurde daraus?"><h2>Was wurde daraus?</h2><div class="liste">${l.map(e => `<a class="karte news" href="#${esc(e.id)}"><small>Nachricht vom ${datum(e.damals.datum)}</small><h3>${esc(e.damals.titel)}</h3><p>${esc(e.kurz)}</p><span class="trifft">${esc(grund(e.damals))}</span>${fazitKurz(e)}</a>`).join('')}</div></section>` : '';
}
function darausSeite(e) {
  const n = e.damals, frueher = daraus().filter(x => x !== e && passt(x.damals)).slice(0, 5);
  return `<div class="block box dauer"><h2>War das wirklich wichtig?</h2><p class="antwort">${FAZIT[e.fazit][1]}</p>${p(e.warum)}<p class="klein">Gefragt ist, ob sich für die Firma oder Anlage etwas geändert hat. Wie es weitergeht, sagt das nicht.</p></div>`
    + block('Was ist seitdem passiert?', e.passiert)
    + `<div class="block box meins damals"><h2>Das stand damals hier</h2><div>${p(n.kurz)}${p(n.bedeutet)}</div><div><h3>Ändert das langfristig etwas?</h3><p class="antwort">${DAUER[n.langfristig.lage][1]}</p>${p(n.langfristig.satz)}</div>${
      wirkungen(n).map(w => `<div><h3>${WIRKUNG[w.lage][0]}</h3>${[...w.gruende].map(([g, m]) => namen(m) + p(g.satz)).join('')}</div>`).join('')}</div>`
    + (frueher.length ? `<div class="block box ansteht"><h2>Auch nachgesehen</h2><div class="verweise">${frueher.map(x => `<a href="#${esc(x.id)}"><small>Nachricht vom ${datum(x.damals.datum)}</small><b>${esc(x.damals.titel)}</b></a>`).join('')}</div></div>` : '')
    + quellen([...e.quellen, ...n.quellen.filter(q => !e.quellen.some(x => x.url === q.url))]);
}

/* ---------- Einzelseiten ---------- */
const block = (t, x) => `<div class="block"><h2>${t}</h2><p>${esc(x)}</p></div>`;
const box = (t, x) => `<div class="block box"><h2>${t}</h2>${x}</div>`;
const p = x => `<p>${esc(x)}</p>`;
const quellen = q => q?.length ? `<div class="quellen">${q.length > 1 ? 'Quellen' : 'Quelle'}${q.map(x => /^https:\/\//.test(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>` : '').join('')}</div>` : '';

/* Eine Nachricht: für alle gleich, dazu je eigener Anlage ein Satz */
function nachricht(n) {
  const k = kette(n), m = meine(n).filter(a => !k.drin.includes(a));   // was in der Kette steht, kommt nicht noch einmal
  const spaeter = darausZu(n.id);
  return (spaeter ? `<div class="block box ansteht"><h2>Was wurde daraus?</h2><div class="verweise"><a href="#${esc(spaeter.id)}"><small>Nachgesehen am ${datum(spaeter.geprueft)}</small><b>${FAZIT[spaeter.fazit][0]}</b></a></div></div>` : '') + wirkungBox(n) + dauerBox(n) + block('Was ist passiert?', n.passiert) + block('Was bedeutet das?', n.bedeutet) + k.html
    + (k.html && !m.length ? '' : m.length ? `<div class="block box meins"><h2>Für deine Anlagen</h2>${m.map(a => `<div><h3>${esc(a.titel)}</h3>${p(satzFuer(n, a))}</div>`).join('')}</div>` : '<div class="block box"><p>Diese Nachricht betrifft keine der Anlagen, die du ausgewählt hast.</p></div>')
    + haengtDran(n) + quellen(n.quellen);
}
/* Kettenreaktion: wie eins zum anderen führt, von der Nachricht bis zu den eigenen Anlagen. Gezeigt werden nur Wege, die dort ankommen.
   Teilt sich ein Weg, beginnt der nächste noch einmal bei der Stelle, an der er abzweigt */
function kette(n) {
  const k = n.kette || [], ort = a => (k.find(s => s.fuer?.includes(a.id)) || (nennt(n, a.id) ? null : k.find(s => s.fuer?.includes(thema(n, a)))))?.id;
  const drin = meine(n).filter(ort), von = s => drin.filter(a => ort(a) === s.id), folgt = s => k.filter(x => x.nach === s.id);
  if (!drin.length) return { html: '', drin };
  const zeigt = s => von(s).length > 0 || folgt(s).some(zeigt), offen = drin.length < 4 ? 'open' : '';
  const schritt = s => {
    const m = von(s), kopf = `<h3>${esc(s.titel)}</h3>`;
    return `<div class="schritt${m.length ? ' dein' : ''}">${s.weil ? `<p class="weil">${esc(s.weil)}</p>` : ''}${s.mehr ? `<details class="auf-t"><summary>${kopf}</summary>${p(s.mehr)}</details>` : kopf}${
      m.map(a => `<details class="auf-t anlage" ${offen}><summary><h3>${esc(a.titel)}</h3></summary>${p(satzFuer(n, a))}</details>`).join('')}</div>`;
  };
  const wege = [[k[0]]];
  for (const w of wege) for (let s = w[0]; s;) {   // wege wächst dabei: Abzweigungen kommen direkt dahinter, die späteste zuerst
    // Ein Schritt ohne eigene Anlagen am Ende (weder fuer noch Folgen) schließt den Weg ab, wenn davor eigene stehen
    const l = folgt(s).filter(x => zeigt(x) || (von(s).length && !x.fuer && !folgt(x).length));
    if (w.length === 1 && w.ab) { w.push(w.ab); s = w.ab; continue; }
    wege.splice(wege.indexOf(w) + 1, 0, ...l.slice(1).map(x => Object.assign([s], { ab: x }))); if (l[0]) w.push(l[0]); s = l[0];
  }
  return { drin, html: `<div class="block box kette"><h2>So hängt es zusammen</h2>${wege.map(w => `<div class="weg">${w.map((s, i) => w.ab && !i ? `<div class="schritt ab"><h3>${esc(s.titel)}</h3></div>` : schritt(s)).join('')}</div>`).join('')}</div>` };
}
const RUHT = 'Diese Anlage kann man nicht mehr neu auswählen, weil sie seltener vorkommt. Bei dir bleibt sie. Nachrichten dazu siehst du weiter, der Text über die Lage wird aber nicht mehr regelmäßig erneuert.';
/* Zusammenhänge: Firmen mit eigenem Satz zu dieser Nachricht, die man nicht ausgewählt hat. Höchstens drei */
function haengtDran(n) {
  const g = auswahl(), l = D.anlagen.filter(a => a.gruppe.startsWith('aktie') && !a.ruht && n.fuer?.[a.id] && !g.includes(a.id)).sort((a, b) => Object.keys(n.fuer).indexOf(a.id) - Object.keys(n.fuer).indexOf(b.id)).slice(0, 3);
  return l.length ? `<div class="block box meins"><h2>Wer hängt noch dran?</h2>${l.map(a => `<div><h3><a href="#${esc(a.id)}">${esc(a.titel)}</a></h3>${p(n.fuer[a.id])}</div>`).join('')}</div>` : '';
}
/* Rückblick: was bei einer Anlage in den letzten Wochen los war. Aktuelle Nachrichten kommen von selbst dazu,
   ältere stehen in rueckblick.json. Was für diese Anlage wichtig ist, geht vor, danach, was nur wenige betrifft. Ohne Ereignis bleibt der feste Satz. */
function rueckblick(a) {
  const da = new Set(D.nachrichten.map(n => n.id)), neueste = (x, y) => x.datum < y.datum ? 1 : x.datum > y.datum ? -1 : 0;
  const alle = [...D.nachrichten.map(n => ({ ...n, satz: n.kurz, seite: true })), ...D.rueckblick.filter(e => !da.has(e.id))]
    .filter(e => trifft(e, a) && tag(D.stand) - tag(e.datum) < 61 * 864e5);
  if (!alle.length) return box('Was war zuletzt?', p(a.zuletzt));
  return box('Was war in den letzten Wochen?', `<ul class="rueck">${alle.sort((x, y) => (stufeBei(y, a) === 3) - (stufeBei(x, a) === 3) || weite(x) - weite(y) || neueste(x, y)).slice(0, 5).sort(neueste).map(e => `<li><b>${e.stand ? 'Stand ' : ''}${datumJahr(e.datum)}</b><span>${esc(e.satz)}</span>${e.seite
    ? `<a href="#${esc(e.id)}" aria-label="Mehr dazu: ${esc(e.titel)}">Mehr dazu</a>` : `<a href="${esc(e.quelle.url)}" target="_blank" rel="noopener noreferrer">Quelle: ${esc(e.quelle.name)}</a>`}${darausZu(e.id) ? `<a href="#${esc(darausZu(e.id).id)}" aria-label="Was wurde daraus: ${esc(darausZu(e.id).damals.titel)}">Was wurde daraus?</a>` : ''}</li>`).join('')}</ul>`);
}
const wannText = t => { const d = tag(t.datum); return (t.ungefaehr || `${WOCHENTAGE[d.getDay()]}, ${datumJahr(t.datum)}${t.uhrzeit ? `, ${t.uhrzeit}` : ''}`) + (t.unbestaetigt ? ' (nicht bestätigt)' : ''); };
const grundZeile = x => passt(x) ? `<p class="grund">${esc(grund(x))}</p>` : '';
function seite(id) {
  if (id === 'auswahl') return ['anlagen', 'Welche Anlagen hast du?', Wahl.html()];
  if (id === 'seit') return Besuch.liste().length ? ['heute', 'Das ist neu für dich', besuchSeite(), `<p class="wann besuchszeit">Seit deinem letzten Besuch ${esc(Besuch.wann())}</p>`] : null;
  if (id === 'doppelt') return ['anlagen', 'Steckt mehrfach drin', Extra.doppeltSeite(auswahl(), D.anlagen) + quellen(Extra.doppeltQuellen())];
  const w = wochen().find(x => x.id === id); if (w) return ['heute', w.titel, wocheSeite(w), `<p class="wann">${zeitraum(w)}</p>`];
  const e = daraus().find(x => x.id === id);
  if (e) { const z = x => `${datum(x)} ${x.slice(0, 4)}`; return ['heute', e.damals.titel, `<div id="was-text">${darausSeite(e)}</div>`, `${grundZeile(e.damals)}<p class="wann">Nachricht vom ${z(e.damals.datum)}, nachgesehen am ${z(e.geprueft)}</p>`]; }
  const n = D.nachrichten.find(x => x.id === id), t = D.termine.find(x => x.id === id), a = D.anlagen.find(x => x.id === id);
  const s = D.wissen.sturm, ki = D.wissen.ki;
  if (n) return ['heute', n.titel, `<div id="n-text">${nachricht(n)}</div>`, `${grundZeile(n)}<p class="wann">${datumJahr(n.datum)}</p>`];
  if (t) { const m = meine(t); return ['termine', t.titel,
    (g => g ? box('Das hat sich geändert', `<dl><div class="war"><dt>Vorher</dt><dd>${esc(g.vorher)}</dd></div><div><dt>Jetzt</dt><dd>${esc(g.jetzt)}</dd></div></dl>${p(g.warum)}`) : '')((D.geaendert || []).find(g => g.ziel === id && -abstand(g.datum) <= 90))
    + block('Worum geht es?', t.worum) + box('Wenn es ruhig läuft', p(t.gut)) + box('Wenn es anders kommt', p(t.wenigerGut)) + Tiefe.termin(t.firma)
    + (m.length ? box('Das betrifft bei dir', `<div class="chips">${m.map(a => `<span>${esc(a.titel)}</span>`).join('')}</div>`) : '') + quellen(t.quellen),
    `${grundZeile(t)}<p class="wann" data-lies="${esc(wannText(t))}">${esc(wannText(t))}${t.ungefaehr ? '' : abstand(t.datum) >= 0 ? `<br>${inTagen(t.datum)}` : '<br>Schon vorbei'}</p>`]; }
  if (a) {
    const termine = D.termine.filter(x => trifft(x, a) && abstand(x.datum) >= 0).sort((x, y) => weite(x) - weite(y) || (x.datum > y.datum ? 1 : -1)).slice(0, 4).sort((x, y) => x.datum > y.datum ? 1 : -1);
    const zeile = (x, d) => `<a href="#${esc(x.id)}"><small>${d}</small><b>${esc(x.titel)}</b></a>`;
    const tf = Tiefe.seite(id);
    return ['anlagen', a.titel, block('Wie ist die Lage?', a.zeile) + (a.ruht ? `<p class="leise ruht">${esc(RUHT)}</p>` : '') + (tf ? Tiefe.sprung(id) : '') + box('Was ist das?', p(a.was)) + Tiefe.achten(id) + tf + box('Was steckt drin?', p(a.drin))
      + (a.kosten ? box('Was kostet das im Jahr?', p(a.kosten)) : '') + (a.ausschuettung ? box('Wird etwas ausgezahlt?', p(a.ausschuettung)) : '')
      + rueckblick(a)
      + `<div class="block box ansteht"><h2>Was steht an?</h2>${termine.length ? `<div class="verweise">${termine.map(x => zeile(x, wann(x) + (x.unbestaetigt && !x.ungefaehr ? ', noch offen' : ''))).join('')}</div>` : '<p>Gerade steht kein Termin fest.</p>'}</div>`
      + box('Warum schwankt es?', p(a.schwankt)) + Extra.auchIn(id, auswahl(), D.anlagen) + Wahl.kennungen(a) + quellen(a.quellen) + `<p class="stand">Stand: ${esc(D.standText)}</p>`];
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
  d.innerHTML = `${band()}<button type="button" class="zurueck" id="zurueck">${breit() ? 'Schließen' : 'Zurück'}</button><h1 id="d-titel" tabindex="-1">${esc(inhalt[1])}</h1>${inhalt[3] || ''}${id === 'auswahl' ? '' : `<div class="leistung">${Extra.knopf}</div>`}${inhalt[4] || ''}${inhalt[2]}`;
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
  zeichneStatus();                      // erst beim Schließen, damit sich neben der offenen Seite nichts verschiebt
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
  Extra.stopp();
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
  if (!D) return;                       // noch nicht geladen: nach dem Laden läuft weg() ohnehin
  const h = location.hash.slice(1), v = h.match(/^bild-(morgen|mittag|abend|nacht)-(ruhig|bewegt)(-dorf)?$/);
  if (blatt !== h) blattZu();
  if (h === 'willkommen') { zu(); zeige('heute'); Intro.spiele(); return; }
  if (h === 'fakt' || h === 'neu') { zu(); zeige(h === 'fakt' ? 'wissen' : 'heute'); oeffneBlatt(h); return; }
  const fest = h.startsWith('tag-') && B.tage.find(t => 'tag-' + t.id === h);
  if (fest) { vorschauTag = fest.id; if (fest.feuerwerk) { vorschau = ['nacht', 'ruhig']; vorschauDorf = true; } zu(); zeige('heute'); landschaft(); Wetter.pruefe(); return; } // z. B. #tag-silvester
  if (h.startsWith('besuch-')) { Besuch.vorschau(h.slice(7)); zu(); zeige('heute'); if (auswahl().length) zeichneStatus(); leuchten(); return; } // Vorschau: letzter Besuch an diesem Tag, z. B. #besuch-2026-12-23
  if (v) { vorschau = [v[1], v[2]]; vorschauDorf = !!v[3]; zu(); zeige('heute'); landschaft(); Wetter.pruefe(); return; } // Vorschau aller Bilder, z. B. #bild-abend-bewegt
  if (h === 'auswahl' && offen !== h) Wahl.neu();
  const inhalt = seite(h);
  if (inhalt) {
    if (offen === h) return;
    if (!offen || inhalt[0] !== tab) zeige(inhalt[0]);
    oeffne(h, inhalt); const n = D.nachrichten.find(x => x.id === h); if (n) gesehen([n]);
    const x = n || D.termine.find(x => x.id === h && abstand(x.datum) === 0); gelesen([...(x ? [schluessel(x)] : []), ...Besuch.gelesen(h)]);
  } else { zu(); zeige(TABS.includes(h) ? h : 'heute'); }
  besucht();
}
/* Beginnt gerade ein neuer Besuch, steht oben, was seit dem letzten dazukam */
function besucht() { if (Besuch.da() && auswahl().length) { zeichneStatus(); leuchten(); } }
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
for (const [o, e] of [[document, 'visibilitychange'], [window, 'pageshow']]) o.addEventListener(e, () => { if (D && !document.hidden) Leiste.melde(); });
addEventListener('orientationchange', () => setTimeout(() => Leiste.melde(), 400));
// Andere Tageszeit als beim Laden: neu laden, das iPhone behält hinter der Uhr sonst die alte Farbe. Nie, während jemand liest, zuhört oder auswählt
let verlassen = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) verlassen = Date.now();
  if (document.hidden || !D || breit() || vorschau || Leiste.oben === Leiste.start || offen || blatt || Intro.an || !auswahl().length || document.querySelector('.vorlesen.an')) return;
  if (Date.now() - verlassen < 144e5) try { sessionStorage.setItem('talapp-ohne-start', '1'); } catch {}
  location.reload();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) Besuch.weg(); auffrischen(); if (D) besucht(); holeNeues(); });
still.addEventListener('change', () => { if (D) landschaft(); tiefe(); Wetter.pruefe(); });
addEventListener('resize', () => { if (Winter.laeuft()) Winter.mass(); if (SchneeHaus.laeuft()) SchneeHaus.mass(); if (Leben.laeuft()) Leben.mass(); Arbeiter.mass(); Feuerwerk.mass(); if (Himmel.laeuft()) Himmel.mass(); });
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
addEventListener('keydown', e => { if (!breit() || blatt || Intro.an || e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input')) return; const n = TABS.indexOf(tab) + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] || 0); if (n !== TABS.indexOf(tab) && TABS[n]) location.hash = TABS[n]; });
setInterval(() => { auffrischen(); if (D) besucht(); }, 60000);

/* Bleibt die App im Hintergrund offen, holt sie beim Zurückkommen die neue Ausgabe. Nie, während jemand liest oder auswählt */
let geholt = Date.now(), festeSeiten = [];
const setze = (d, rueck) => {
  d.rueckblick = rueck?.ereignisse || [];
  // Feste Seite und tägliche Lage gehören zusammen
  d.anlagen = festeSeiten.map(x => { const g = d.lage[x.id] || {}; return { ...x, ...g, quellen: [...(g.quellen || []), ...x.quellen] }; });
  D = d;
};
async function holeNeues() {
  const darf = () => D && !document.hidden && !offen && !blatt && !document.querySelector('.vorlesen.an') && auswahl().length;
  if (!darf() || Date.now() - geholt < 6e5) return;
  geholt = Date.now();
  try {
    const [d, r] = await Promise.all([lade('inhalt.json'), lade('rueckblick.json')]);
    if (d.stand === D.stand || !darf()) return;
    setze(d, r); Extra.neueAusgabe(); Besuch.da(); zeichne();
  } catch { /* Kein Netz: Der alte Stand bleibt mit seinem Datum stehen */ }
}

/* Eine Mitteilung wurde angetippt, während die App offen war. Kennt sie die Nachricht noch nicht, lädt sie sich neu */
function ausMitteilung(ziel) {
  const kennt = ziel === '#heute' ? frisch() : !!seite(ziel.slice(1));
  if (location.hash !== ziel) location.hash = ziel;
  if (!kennt) location.reload();
}

const lade = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
// Dieselbe Bedingung steht in index.html: Startbildschirm bei jedem Öffnen der Startseite, nicht bei Links auf eine einzelne Seite
const auftakt = document.documentElement.classList.contains('start');
if (auftakt) Intro.zeige(); else $('zoom').classList.add('heran');
Promise.all([...['inhalt', 'landschaften', 'fakten', 'tage', 'anlagen'].map(f => lade(f + '.json')), lade('firmen.json').catch(() => null), lade('rueckblick.json').catch(() => null), lade('tiefe.json').catch(() => null)]).then(([d, l, f, b, a, firmen, rueck, tief]) => {
  festeSeiten = a.anlagen; setze(d, rueck);
  Extra.laden(firmen); Tiefe.laden(tief, d.anlagen, d.termine); Wahl.laden({ anlagen: d.anlagen, gruppen: GRUPPEN, gewaehlt: auswahl, fertig: gewaehlt }); L = l; F = f; B = b;
  Besuch.start({ speicher: Speicher, esc, reihe, abstand, datumJahr, wochentag: d => WOCHENTAGE[d.getDay()], stand: () => D.stand, zuSehen: () => tab === 'heute' && (!offen || breit()), quellen: neuesSeit }); auffrischen(); weg();
  Post.start({ speicher: Speicher, auswahl, oeffne: ausMitteilung });
  if (auftakt && location.hash !== '#willkommen') Intro.spiele();
}).catch(e => {
  console.error(e); Intro.ende(true);
  $('heute-karte').innerHTML = '<div class="fehler"><h2>Gerade klappt es nicht.</h2><p>Bitte öffne die Seite gleich noch einmal.</p></div>';
});
}

/* Quer gehaltenes Handy: Bild bis ganz an den Rand, auch neben der Kamera */
{
  const q = matchMedia('(orientation:landscape) and (max-height:500px) and (pointer:coarse)');
  const um = () => { if (q.matches) Extra.stopp(); };
  q.addEventListener('change', um); um();
}
