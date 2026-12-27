/* Mehr Tiefe je Firma: Zusammenhänge, Zahlen, Ausblick, Konkurrenz, Meinungen. Alles kommt aus tiefe.json.
   Fehlt die Datei oder eine Firma darin, bleibt die Seite einfach kürzer. Schaubilder tragen die Klasse "schau" und werden nicht vorgelesen. */
const Tiefe = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const tag = s => { const [, m, d] = s.split('-').map(Number); return `${d}. ${MON[m - 1]}`; };
  const zahl = (n, k = 1) => n.toLocaleString('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k });
  const p = t => `<p>${esc(t)}</p>`, box = (id, t, x) => `<section class="block box tief" id="t-${id}"><h2>${t}</h2>${x}</section>`;
  const punkte = l => `<ul>${l.map(([t, ...x]) => `<li><b>${esc(t)}</b>${x.map(y => `<span>${esc(y)}</span>`).join('')}</li>`).join('')}</ul>`;
  const quellen = l => `<details class="belege schau"><summary>Quellen</summary>${l.map(q => /^https:\/\//.test(q.url) ? `<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.name)}</a>` : '').join('')}</details>`;
  let T = null, namen = {}, termine = [], aktien = new Set(), zinsen = new Set();
  const link = i => namen[i] ? `<a href="#${esc(i)}">${esc(namen[i])}</a>` : '';

  /* ---- Zwei Firmen an denselben Tagen: Balken nach links heißt gefallen, nach rechts gestiegen ---- */
  function paar(k, id) {
    const x = T.paare[k], max = 16, balken = n => (w, i) => `<div class="z"><small>${esc(n[i])}</small><span class="bahn"><i class="f${i} ${w < 0 ? 'ab' : 'auf'}${Math.abs(w) > max ? ' offen' : ''}" style="--w:${Math.min(1, Math.abs(w) / max).toFixed(3)}"></i></span><b>${w > 0 ? '+' : '−'}${zahl(Math.abs(w), Number.isInteger(w) && Math.abs(w) !== 14 ? 0 : 1)} %</b></div>`;
    return box('dran', 'Was hängt womit zusammen?', p(x.intro)
      + (x.ereignisse.length ? `<div class="tage">${x.ereignisse.map((e, i) => `<details class="auf-t" ${i ? '' : 'open'}><summary><p class="wann-t">${tag(e.datum)}</p><h3>${esc(e.titel)}</h3><div class="schau">${e.werte.map(balken(e.namen || x.namen)).join('')}</div></summary>${p(e.satz)}</details>`).join('')}</div>` : '')
      + `<div class="merke"><h3>Zum Merken</h3>${p(x.merke)}</div>`
      + `<div class="tage">${x.kette.map(e => `<details class="auf-t"><summary><h3>${esc(e.titel)}</h3></summary>${p(e.text)}<div class="wege schau">${e.ids.map(link).join('')}</div></details>`).join('')}</div>` + quellen(x.quellen));
  }

  /* ---- Zahlen: eine Reihe zur Zeit, Umschalter darüber. Gestreift ist eine Prognose, Verluste hängen unter der Nulllinie ---- */
  const WER = { firma: 'Prognose der Firma', markt: 'Schätzung des Marktes' };
  function saeulen(r) {
    const max = Math.max(...r.werte.map(w => w[1])), min = Math.min(0, ...r.werte.map(w => w[1])), weit = Math.max(0, max) - min || 1, h = n => (n / weit).toFixed(3), kurz = n => zahl(n, r.stellen ?? (Math.max(max, -min) >= 200 || r.werte.every(w => Number.isInteger(w[1])) ? 0 : 1)), art = r.werte.find(w => w[2])?.[2];
    return `<p class="einheit schau">${esc(r.einheit)}</p><div class="saeulen schau" role="img" aria-label="${esc(r.name + ', ' + r.einheit + ': ' + r.werte.map(w => `${w[0]} ${kurz(w[1])}${w[2] ? ' (Prognose)' : ''}`).join(', '))}">${r.werte.map(w => `<div class="${w[2] ? 'plan' : ''}"><b>${kurz(w[1])}</b><i class="${w[1] < 0 ? 'minus' : ''}" style="--h:${h(Math.abs(w[1]))};--u:${h(w[1] < 0 ? w[1] - min : -min)}"></i><small>${esc(w[0])}</small></div>`).join('')}</div>${art ? `<p class="legende schau"><i></i>${esc(r.wer || WER[art])}${r.werte.at(-1)[3] ? `, plus oder minus ${kurz(r.werte.at(-1)[3])}` : ''}</p>` : ''}${p(r.satz)}`;
  }
  const zahlen = z => box('zahlen', esc(z.titel || 'Die Zahlen'), `<div class="wahlleiste schau" role="tablist" aria-label="Welche Zahl?">${z.reihen.map((r, i) => `<button type="button" role="tab" id="tz${i}" aria-controls="tr${i}" aria-selected="${!i}" ${i ? 'tabindex="-1"' : ''}>${esc(r.name)}</button>`).join('')}</div>${z.reihen.map((r, i) => `<div class="reihe" role="tabpanel" id="tr${i}" aria-labelledby="tz${i}" ${i ? 'hidden' : ''}>${saeulen(r)}</div>`).join('')}`);

  /* Was nicht sicher belegt ist, fehlt in den Daten und dann auch hier */
  function ausblickTeil(a) {
    const z = a.zuletzt, n = a.naechstes, zeile = (t, w, klein, neu) => w ? `<div class="${neu ? 'neu' : ''}"><dt>${t}${klein ? `<small>${esc(klein)}</small>` : ''}</dt><dd>${esc(w)}</dd></div>` : '';
    const l = z || n.firma || n.markt; return `${l ? '<dl class="schau">' : ''}${z ? zeile('Letztes Mal erwartet', zahl(z.erwartet, a.stellen)) + zeile('Gemeldet', zahl(z.gemeldet, a.stellen)) : ''}${zeile('Die Firma sagt jetzt', n.firma, n.firmaHinweis, true)}${zeile(esc(n.wer || 'Der Markt erwartet'), n.markt, n.marktHinweis)}${l ? '</dl>' : ''}${a.einheit || n.quartal ? `<p class="einheit schau">${esc(a.einheit || 'Umsatz in Milliarden Dollar')}. ${n.quartal ? `Das neue Quartal geht ${esc(n.quartal)}.` : ''}</p>` : ''}`;
  }
  const ausblick = a => box('ausblick', 'Was wird erwartet?', ausblickTeil(a) + p(a.satz) + '<h3>Darauf schauen viele</h3>' + punkte(a.fragen) + '<h3>Was heißt das für andere?</h3>' + p(a.andere));

  /* ---- Konkurrenz: eine Tabelle, die eigene Firma ist hervorgehoben ---- */
  function konkurrenz(k, id) {
    const v = T.vergleiche[k], kgv = v.zeilen.some(z => z.kgv != null), leer = x => x == null ? '–' : x < 0 ? '−' + -x : x;
    return box('konkurrenz', 'Die Konkurrenz', `<table class="schau"><thead><tr><th scope="col">Firma</th><th scope="col">Umsatz</th><th scope="col">Plus im Jahr, %</th><th scope="col">Bleibt übrig, %</th>${kgv ? '<th scope="col">KGV</th>' : ''}</tr></thead><tbody>${v.zeilen.map(z => `<tr class="${z.id === id ? 'ich' : ''}"><th scope="row">${z.id === id ? esc(z.name) : link(z.id) || esc(z.name)}</th><td>${z.umsatz == null ? '–' : zahl(z.umsatz)}</td><td>${leer(z.plus)}</td><td>${leer(z.bleibt)}</td>${kgv ? `<td>${leer(z.kgv)}</td>` : ''}</tr>`).join('')}</tbody></table><p class="einheit schau">${esc(v.einheit || 'Umsatz in Milliarden Dollar')}. ${esc(v.stand)}</p>${punkte(v.lesen)}
      ${v.anteil ? `<h3>${esc(v.anteil.titel)}</h3>${p(v.anteil.satz)}<ul class="anteile schau">${v.anteil.werte.map(([n, w]) => `<li><span>${esc(n)}</span><i style="--w:${(w / v.anteil.werte[0][1]).toFixed(3)}"></i><b>${w} %</b></li>`).join('')}</ul>` : ''}` + quellen(v.quellen));
  }
  /* ---- Nur bei ETFs und Anlagen ohne eigene Quartalszahlen ---- */
  // Letzter gemeldeter Umsatz im Vergleich zum selben Quartal im Jahr davor. Zuerst zählt die geprüfte Zahl aus der Tabelle der Branche
  function plusImJahr(i) {
    const f = T.anlagen[i], fest = T.vergleiche[f?.vergleich]?.zeilen.find(z => z.id === i)?.plus; if (fest != null) return fest;
    const w = f?.zahlen.reihen.find(r => r.name === 'Umsatz')?.werte.filter(x => !x[2]) || [], jetzt = w.at(-1), [m, j] = (jetzt?.[0] || '').split(' '), vor = w.find(x => x[0] === `${m} ${j - 1}`);
    return vor && vor[1] > 0 ? Math.round(100 * (jetzt[1] / vor[1] - 1)) : null;
  }
  const wannZahlen = i => { const t = termine.find(t => t.firma === i); return !t ? 'offen' : (t.ungefaehr || tag(t.datum)).replace(/(Januar|Februar|August|September|Oktober|November|Dezember)$/, x => `${x.slice(0, 3)}.`).replace(/ (?=\S+$)/, '\u00a0'); };
  const groesste = f => box('firmen', 'Wie lief es bei großen Firmen darin?', `<table class="schau firmen"><thead><tr><th scope="col">Firma</th><th scope="col">Umsatz, Plus im Jahr</th><th scope="col">Nächste Zahlen</th></tr></thead><tbody>${f.ids.filter(i => namen[i]).map(i => { const x = plusImJahr(i); return `<tr><th scope="row">${link(i)}</th><td>${x == null ? '–' : `${x < 0 ? '−' : x ? '+' : ''}${Math.abs(x)} %`}</td><td>${esc(wannZahlen(i))}</td></tr>`; }).join('')}</tbody></table><p class="einheit schau">Letztes gemeldetes Quartal gegenüber dem Vorjahr. Tippe auf eine Firma, um alle Zahlen zu sehen.</p>${p(f.satz)}`);
  const halt = h => box('halt', 'Wovon hängt es ab?', p(h.satz) + punkte(h.punkte));
  const aehnlich = (v, id) => box('konkurrenz', 'Was ist ähnlich?', `<table class="schau aehnlich"><thead><tr>${v.spalten.map(s => `<th scope="col">${esc(s)}</th>`).join('')}</tr></thead><tbody>${v.zeilen.map(([i, n, ...x]) => `<tr class="${i === id ? 'ich' : ''}"><th scope="row">${i === id ? esc(n) : link(i) || esc(n)}</th>${x.map(y => `<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</tbody></table>${punkte(v.lesen)}`);
  const meinungen = m => box('meinungen', 'Was denken andere?', `<h3>Wer zuversichtlich ist, sagt</h3>${punkte(m.dafuer)}<h3>Wer skeptisch ist, sagt</h3>${punkte(m.dagegen)}${m.privat ? `<h3>Was private Anleger tun</h3>${p(m.privat)}${m.privatHinweis ? p(m.privatHinweis) : ''}` : ''}`);

  function seite(id) {
    const f = T?.anlagen[id]; if (!f) return '';
    return (f.paar ? paar(f.paar, id) : '') + zahlen(f.zahlen) + (f.firmen ? groesste(f.firmen) : '') + (f.halt ? halt(f.halt) : '') + ausblick(f.ausblick) + (f.aehnlich ? aehnlich(f.aehnlich, id) : f.vergleich ? konkurrenz(f.vergleich, id) : '') + meinungen(f.meinungen) + `<div class="belegbox">${quellen(f.quellen).replace('>Quellen<', '>Quellen zu Zahlen und Meinungen<')}</div>`;
  }
  /* Worauf du achten kannst: gibt es für jede wählbare Aktie und für alles, was Tiefe hat */
  const achten = id => T?.achten?.[id] ? `<section class="block box tief achten"><h2>Worauf du achten kannst</h2>${p(aktien.has(id) ? 'Daran merkst du, ob es bei der Firma gut oder schlecht läuft. Ein Zeichen allein sagt noch wenig.' : zinsen.has(id) ? 'Daran merkst du, ob bald mehr oder weniger Zinsen dazukommen.' : 'Das bewegt den Kurs oft stark. Ein Zeichen allein sagt noch wenig.')}${punkte(T.achten[id])}</section>` : '';
  /* Auf der Seite eines Termins: was erwartet wird und wen es noch trifft */
  function termin(id) {
    const f = T?.anlagen[id]; if (!f) return '';
    return ausblick(f.ausblick) + `<div class="wege allein schau"><a href="#${esc(id)}">Alle Zahlen zu ${esc(namen[id])}</a></div><div class="belegbox">${quellen(f.quellen).replace('>Quellen<', '>Quellen zu den Erwartungen<')}</div>`;
  }
  const sprung = id => `<div class="sprung schau">${[['dran', 'Zusammenhänge'], ['zahlen', 'Zahlen'], ['firmen', 'Große Firmen'], ['halt', 'Abhängigkeit'], ['ausblick', 'Erwartungen'], ['konkurrenz', T.anlagen[id].aehnlich ? 'Ähnliches' : 'Konkurrenz'], ['meinungen', 'Meinungen']].filter(([i]) => (i !== 'dran' || T.anlagen[id].paar) && (i !== 'konkurrenz' || T.anlagen[id].vergleich || T.anlagen[id].aehnlich) && (!['firmen', 'halt'].includes(i) || T.anlagen[id][i])).map(([i, t]) => `<button type="button" data-zu="t-${i}">${t}</button>`).join('')}</div>`;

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
  return { laden(t, anlagen, dates) { T = t; termine = dates || []; aktien = new Set(anlagen.filter(a => a.gruppe.startsWith('aktie')).map(a => a.id)); zinsen = new Set(anlagen.filter(a => a.gruppe === 'zins').map(a => a.id)); namen = Object.fromEntries(anlagen.filter(a => !a.ruht).map(a => [a.id, a.titel])); }, seite, achten, termin, sprung, vom: id => T?.anlagen?.[id]?.vom };
})();
