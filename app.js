{
const main = document.getElementById('main');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/(\d\.) (?=[A-ZÄÖÜ])/g, '$1\u00a0').replace(/(\d) (?=Prozent)/g, '$1\u00a0');
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
let D, erster = true;

/* Die Auswahl bleibt nur auf diesem Gerät. Geht das Speichern nicht, gilt sie bis zum Schließen. */
const Auswahl = {
  ids: [], dauerhaft: true,
  lade() {
    try {
      const w = JSON.parse(localStorage.getItem('klarsee-auswahl'));
      if (Array.isArray(w)) this.ids = w.filter(i => D.anlagen.some(a => a.id === i));
    } catch { this.dauerhaft = false; }
  },
  wechsle(id) {
    this.ids = this.ids.includes(id) ? this.ids.filter(i => i !== id) : [...this.ids, id];
    try { localStorage.setItem('klarsee-auswahl', JSON.stringify(this.ids)); this.dauerhaft = true; } catch { this.dauerhaft = false; }
  }
};

const tag = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };
const datum = s => { const d = tag(s); return `${d.getDate()}. ${MONATE[d.getMonth()]} ${d.getFullYear()}`; };
const alter = s => Math.floor((Date.now() - tag(s)) / 864e5);
const absaetze = l => l.map(t => `<p>${esc(t)}</p>`).join('');
const geteilt = (kopf, blatt, klasse = '') => `<div class="geteilt"><div class="kopf">${kopf}</div><div class="blatt ${klasse}">${blatt}</div></div>`;
const NUR = 'Klarsee erklärt nur, was passiert ist. Nichts hier ist eine Empfehlung.';

function start() {
  return { titel: 'Klarsee (Testversion)', html: `<div class="start">
    <div class="kopf"><h1 tabindex="-1">Verstehen, was mit deinen Anlagen passiert.</h1></div>
    <div class="fuss"><p>Ohne Konto. Ohne Empfehlungen.</p><a class="knopf" href="#auswahl">Anlagen auswählen</a></div></div>` };
}

function auswahl() {
  const zeile = a => `<li data-suche="${esc(`${a.name} ${a.kurz}`.toLowerCase())}"><button type="button" role="checkbox" aria-checked="${Auswahl.ids.includes(a.id)}" data-id="${esc(a.id)}">
    <span><b>${esc(a.name)}</b><small>${esc(a.kurz)}${a.text ? '' : ' · Text kommt bald'}</small></span><i aria-hidden="true"></i></button></li>`;
  const gruppe = (art, name) => `<section class="gruppe"><h2>${name}</h2><ul class="wahl">${D.anlagen.filter(a => a.art === art).map(zeile).join('')}</ul></section>`;
  return { titel: 'Anlagen auswählen · Klarsee', html: geteilt(
    `<h1 tabindex="-1">Welche Anlagen hast du?</h1><p id="ort"></p>`,
    `<label class="suche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.500 4.500"/></svg><input id="suche" type="search" placeholder="Suchen" aria-label="Anlagen durchsuchen" autocomplete="off" spellcheck="false"></label>
    ${gruppe('etf', 'ETFs')}${gruppe('aktie', 'Aktien')}
    <p class="klein" id="nichts" role="status" hidden>Diese Anlage gibt es in der Testversion noch nicht.</p>
    <p class="klein">Bei ETFs zählt der Index, der im Namen steht. Der Anbieter ist egal. Die Liste zeigt weit verbreitete Anlagen. Sie sagt nichts über ihre Qualität.</p>
    <div class="weiter"><a class="knopf" id="weiter" href="#morgen"></a></div>`), danach() {
      const stand = () => {
        const n = Auswahl.ids.length, w = document.getElementById('weiter');
        w.textContent = n ? `Weiter mit ${n} ${n === 1 ? 'Anlage' : 'Anlagen'}` : 'Wähle mindestens eine Anlage';
        w.setAttribute('aria-disabled', String(!n));
        if (n) w.href = '#morgen'; else w.removeAttribute('href');
        document.getElementById('ort').textContent = Auswahl.dauerhaft ? 'Deine Auswahl bleibt auf diesem Gerät.' : 'Dein Browser kann die Auswahl nicht speichern. Sie gilt, bis du die Seite schließt.';
      };
      stand();
      main.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
        Auswahl.wechsle(b.dataset.id);
        b.setAttribute('aria-checked', String(Auswahl.ids.includes(b.dataset.id)));
        stand();
      }));
      const norm = s => s.toLowerCase().replace(/[^a-z0-9äöüß€]/g, '');
      document.getElementById('suche').addEventListener('input', e => {
        const q = norm(e.target.value);
        let n = 0;
        main.querySelectorAll('.gruppe').forEach(g => {
          let hier = 0;
          g.querySelectorAll('li').forEach(li => { li.hidden = !norm(li.dataset.suche).includes(q); hier += !li.hidden; });
          g.hidden = !hier; n += hier;
        });
        document.getElementById('nichts').hidden = n > 0;
      });
    } };
}

function morgen() {
  const meine = D.anlagen.filter(a => Auswahl.ids.includes(a.id)), mit = meine.filter(a => a.text), ohne = meine.filter(a => !a.text);
  const h = new Date().getHours(), gruss = h >= 5 && h < 11 ? 'Guten Morgen.' : h >= 11 && h < 18 ? 'Guten Tag.' : 'Guten Abend.';
  const karte = a => `<a class="karte" href="#anlage/${esc(a.id)}"><h2>${esc(a.name)}</h2><p>${esc(a.text.satz)}</p>
    <div class="mehr"><span>${datum(a.text.datum)} · ${a.text.quellen.length} Quellen</span><b>Mehr</b></div></a>`;
  return { titel: 'Dein Morgen · Klarsee', html: geteilt(
    `<h1 tabindex="-1">${gruss}</h1><p>Das ist zu deinen Anlagen passiert. Stand:&nbsp;${datum(D.stand).replaceAll(" ", "&nbsp;")}.</p>`,
    `${alter(D.stand) > 1 ? `<p class="hinweis">Diese Texte sind vom ${datum(D.stand)}. In der Testversion kommen noch nicht jeden Morgen neue.</p>` : ''}
    ${mit.length ? `<div class="karten">${mit.map(karte).join('')}</div>` : '<p class="hinweis">Zu deiner Auswahl gibt es in der Testversion noch keinen Text.</p>'}
    ${ohne.length ? `<section class="bald"><h2>Noch ohne Text</h2><ul>${ohne.map(a => `<li>${esc(a.name)}<span>kommt bald</span></li>`).join('')}</ul></section>` : ''}
    <div class="ende"><a href="#auswahl">Auswahl ändern</a><p class="klein">${NUR}</p></div>`) };
}

function anlage(a) {
  const t = a.text;
  return { titel: `${a.name} · Klarsee`, html: geteilt(
    `<a class="zurueck" href="#morgen">Dein Morgen</a><h1 tabindex="-1">${esc(a.name)}</h1><p>${datum(t.datum)}</p>`,
    `<section><h2>Was ist passiert</h2>${absaetze(t.passiert)}</section>
    <section><h2>Was heißt das</h2>${absaetze(t.heisst)}</section>
    <section><h2>Quellen</h2><ul class="quellen">${t.quellen.map(q => `<li><a href="${esc(D.quellen[q].url)}" target="_blank" rel="noopener noreferrer">${esc(D.quellen[q].name)}</a></li>`).join('')}</ul></section>
    <p class="klein">Alle lesen hier denselben Text. ${NUR}</p>`, 'lesen') };
}

let hoehe = 0, vorher = '';                    // Scrollstand von „Dein Morgen“, damit Zurück an derselben Stelle landet
function zeige() {
  const ziel = location.hash.slice(1), id = ziel.startsWith('anlage/') && ziel.slice(7);
  const a = id && D.anlagen.find(x => x.id === id && x.text);
  const name = a ? 'anlage' : ziel === 'auswahl' ? 'auswahl' : Auswahl.ids.length ? 'morgen' : 'start';
  const s = a ? anlage(a) : { auswahl, morgen, start }[name]();
  main.innerHTML = s.html;
  document.title = s.titel;
  s.danach?.();
  scrollTo(0, name === 'morgen' && vorher === 'anlage' ? hoehe : 0);
  vorher = name;
  if (!erster) main.querySelector('h1').focus({ preventScroll: true });
  erster = false;
}
main.addEventListener('click', e => { if (e.target.closest('.karte')) hoehe = scrollY; });

fetch('anlagen.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
  D = d;
  Auswahl.lade();
  addEventListener('hashchange', zeige);
  zeige();
}).catch(() => { main.innerHTML = '<p class="ohne" role="alert">Die Texte konnten nicht geladen werden. Bitte lade die Seite neu.</p>'; });
}
