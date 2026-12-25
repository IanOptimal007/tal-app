/* Mehr Tiefe je Firma: Zusammenhänge, Zahlen, Ausblick, Konkurrenz, Meinungen. Alles kommt aus tiefe.json.
   Fehlt die Datei oder eine Firma darin, bleibt die Seite einfach kürzer. Schaubilder tragen die Klasse "schau" und werden nicht vorgelesen. */
const Tiefe = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const tag = s => { const [, m, d] = s.split('-').map(Number); return `${d}. ${MON[m - 1]}`; };
  const zahl = (n, k = 1) => n.toLocaleString('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k });
  const p = t => `<p>${esc(t)}</p>`, box = (id, t, x) => `<section class="block box tief" id="t-${id}"><h2>${t}</h2>${x}</section>`;
  const punkte = l => `<ul>${l.map(([t, x]) => `<li><b>${esc(t)}</b><span>${esc(x)}</span></li>`).join('')}</ul>`;
  const quellen = l => `<details class="belege schau"><summary>Quellen</summary>${l.map(q => /^https:\/\//.test(q.url) ? `<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.name)}</a>` : '').join('')}</details>`;
  let T = null, namen = {};
  const link = i => namen[i] ? `<a href="#${esc(i)}">${esc(namen[i])}</a>` : '';

  /* ---- Zwei Firmen an denselben Tagen: Balken nach links heißt gefallen, nach rechts gestiegen ---- */
  function paar(k, id) {
    const x = T.paare[k], max = 16, balken = (w, i) => `<div class="z"><small>${esc(x.namen[i])}</small><span class="bahn"><i class="f${i} ${w < 0 ? 'ab' : 'auf'}${Math.abs(w) > max ? ' offen' : ''}" style="--w:${Math.min(1, Math.abs(w) / max).toFixed(3)}"></i></span><b>${w > 0 ? '+' : '−'}${zahl(Math.abs(w), Number.isInteger(w) && Math.abs(w) !== 14 ? 0 : 1)} %</b></div>`;
    return box('dran', 'Was hängt womit zusammen?', p(x.intro)
      + `<div class="tage">${x.ereignisse.map((e, i) => `<details class="auf-t" ${i ? '' : 'open'}><summary><p class="wann-t">${tag(e.datum)}</p><h3>${esc(e.titel)}</h3><div class="schau">${e.werte.map(balken).join('')}</div></summary>${p(e.satz)}</details>`).join('')}</div>`
      + `<div class="merke"><h3>Zum Merken</h3>${p(x.merke)}</div>`
      + `<div class="tage">${x.kette.map(e => `<details class="auf-t"><summary><h3>${esc(e.titel)}</h3></summary>${p(e.text)}<div class="wege schau">${e.ids.map(link).join('')}</div></details>`).join('')}</div>` + quellen(x.quellen));
  }

  /* ---- Zahlen: eine Reihe zur Zeit, Umschalter darüber. Gestreift ist eine Prognose ---- */
  const WER = { firma: 'Prognose der Firma', markt: 'Schätzung des Marktes' };
  function saeulen(r) {
    const max = Math.max(...r.werte.map(w => w[1])), kurz = n => zahl(n, max >= 200 || r.werte.every(w => Number.isInteger(w[1])) ? 0 : 1), art = r.werte.find(w => w[2])?.[2];
    return `<p class="einheit schau">${esc(r.einheit)}</p><div class="saeulen schau" role="img" aria-label="${esc(r.name + ', ' + r.einheit + ': ' + r.werte.map(w => `${w[0]} ${kurz(w[1])}${w[2] ? ' (Prognose)' : ''}`).join(', '))}">${r.werte.map(w => `<div class="${w[2] ? 'plan' : ''}"><b>${kurz(w[1])}</b><i style="--h:${(w[1] / max).toFixed(3)}"></i><small>${esc(w[0])}</small></div>`).join('')}</div>${art ? `<p class="legende schau"><i></i>${WER[art]}${r.werte.at(-1)[3] ? `, plus oder minus ${kurz(r.werte.at(-1)[3])}` : ''}</p>` : ''}${p(r.satz)}`;
  }
  const zahlen = z => box('zahlen', 'Die Zahlen', `<div class="wahlleiste schau" role="tablist" aria-label="Welche Zahl?">${z.reihen.map((r, i) => `<button type="button" role="tab" id="tz${i}" aria-controls="tr${i}" aria-selected="${!i}" ${i ? 'tabindex="-1"' : ''}>${esc(r.name)}</button>`).join('')}</div>${z.reihen.map((r, i) => `<div class="reihe" role="tabpanel" id="tr${i}" aria-labelledby="tz${i}" ${i ? 'hidden' : ''}>${saeulen(r)}</div>`).join('')}`);

  const ausblickTeil = a => `<dl class="schau"><div><dt>Letztes Mal erwartet</dt><dd>${zahl(a.zuletzt.erwartet)}</dd></div><div><dt>Gemeldet</dt><dd>${zahl(a.zuletzt.gemeldet)}</dd></div><div class="neu"><dt>Die Firma sagt jetzt</dt><dd>${esc(a.naechstes.firma)}</dd></div><div><dt>Der Markt erwartet${a.naechstes.marktHinweis ? `<small>${esc(a.naechstes.marktHinweis)}</small>` : ''}</dt><dd>${esc(a.naechstes.markt)}</dd></div></dl><p class="einheit schau">Umsatz in Milliarden Dollar. Das neue Quartal geht ${esc(a.naechstes.quartal)}.</p>`;
  const ausblick = a => box('ausblick', 'Was wird erwartet?', ausblickTeil(a) + p(a.satz) + '<h3>Darauf schauen viele</h3>' + punkte(a.fragen) + '<h3>Was heißt das für andere?</h3>' + p(a.andere));

  /* ---- Konkurrenz: eine Tabelle, die eigene Firma ist hervorgehoben ---- */
  function konkurrenz(k, id) {
    const v = T.vergleiche[k];
    return box('konkurrenz', 'Die Konkurrenz', `<table class="schau"><thead><tr><th scope="col">Firma</th><th scope="col">Umsatz</th><th scope="col">Plus im Jahr, %</th><th scope="col">Bleibt übrig, %</th><th scope="col">KGV</th></tr></thead><tbody>${v.zeilen.map(z => `<tr class="${z.id === id ? 'ich' : ''}"><th scope="row">${z.id === id ? esc(z.name) : link(z.id) || esc(z.name)}</th><td>${zahl(z.umsatz)}</td><td>${z.plus}</td><td>${z.bleibt}</td><td>${z.kgv}</td></tr>`).join('')}</tbody></table><p class="einheit schau">Umsatz in Milliarden Dollar. ${esc(v.stand)}</p>${punkte(v.lesen)}
      <h3>${esc(v.anteil.titel)}</h3>${p(v.anteil.satz)}<ul class="anteile schau">${v.anteil.werte.map(([n, w]) => `<li><span>${esc(n)}</span><i style="--w:${(w / v.anteil.werte[0][1]).toFixed(3)}"></i><b>${w} %</b></li>`).join('')}</ul>` + quellen(v.quellen));
  }
  const meinungen = m => box('meinungen', 'Was denken andere?', `<h3>Wer zuversichtlich ist, sagt</h3>${punkte(m.dafuer)}<h3>Wer skeptisch ist, sagt</h3>${punkte(m.dagegen)}<h3>Was private Anleger tun</h3>${p(m.privat)}${p(m.privatHinweis)}`);

  function seite(id) {
    const f = T?.anlagen[id]; if (!f) return '';
    return paar(f.paar, id) + zahlen(f.zahlen) + ausblick(f.ausblick) + konkurrenz(f.vergleich, id) + meinungen(f.meinungen) + `<div class="belegbox">${quellen(f.quellen).replace('>Quellen<', '>Quellen zu Zahlen und Meinungen<')}</div>`;
  }
  /* Auf der Seite eines Termins: was erwartet wird und wen es noch trifft */
  function termin(id) {
    const f = T?.anlagen[id]; if (!f) return '';
    return ausblick(f.ausblick) + `<div class="wege allein schau"><a href="#${esc(id)}">Alle Zahlen zu ${esc(namen[id])}</a></div><div class="belegbox">${quellen(f.quellen).replace('>Quellen<', '>Quellen zu den Erwartungen<')}</div>`;
  }
  const sprung = `<div class="sprung schau">${[['dran', 'Zusammenhänge'], ['zahlen', 'Zahlen'], ['ausblick', 'Erwartungen'], ['konkurrenz', 'Konkurrenz'], ['meinungen', 'Meinungen']].map(([i, t]) => `<button type="button" data-zu="t-${i}">${t}</button>`).join('')}</div>`;

  function waehle(b, fokus) {
    for (const x of b.parentNode.children) { const an = x === b; x.setAttribute('aria-selected', an); x.tabIndex = an ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !an; }
    if (fokus) b.focus();
  }
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-zu]'), t = e.target.closest('.wahlleiste button');
    if (s) document.getElementById(s.dataset.zu)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    if (t) { Extra.stopp(); waehle(t); }
  });
  // Pfeiltasten wechseln hier die Zahl und nicht den Bereich der App
  addEventListener('keydown', e => {
    const b = e.target.closest?.('.wahlleiste button'), n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!b || !n) return;
    e.stopImmediatePropagation(); e.preventDefault(); const l = [...b.parentNode.children]; waehle(l[(l.indexOf(b) + n + l.length) % l.length], true);
  }, true);
  return { laden(t, anlagen) { T = t; namen = Object.fromEntries(anlagen.map(a => [a.id, a.titel])); }, seite, termin, sprung };
})();
