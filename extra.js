/* Zusatzinhalte: Firmen in mehreren Anlagen, Tagebuch, Vorlesen.
   Braucht firmen.json. Fehlt die Datei, bleibt der Bereich einfach weg. */
const Extra = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let daten = null;

  /* ---- Firmen, die in mehreren eigenen Anlagen stecken. Nur Namen, keine Anteile ---- */
  const orte = (f, g) => [...(f.aktie && g.includes(f.aktie) ? [f.aktie] : []), ...f.in.filter(i => g.includes(i))];
  const doppelt = g => daten ? { firmen: daten.firmen.filter(f => orte(f, g).length > 1).sort((a, b) => !!(b.aktie && g.includes(b.aktie)) - !!(a.aktie && g.includes(a.aktie))), paare: daten.paare.filter(p => p.von.every(i => g.includes(i))) } : { firmen: [], paare: [] };
  const doppeltQuellen = () => daten?.quellen || [];
  function doppeltSeite(g, anlagen) {
    const d = doppelt(g), name = i => anlagen.find(a => a.id === i).titel;
    if (!d.firmen.length) return '<div class="block"><p>Bei deiner Auswahl haben wir keine große Firma gefunden, die mehrfach vorkommt.</p></div>';
    return `<div class="block"><p>Diese großen Firmen stecken in mehreren deiner Anlagen. Bewegt sich eine davon, spürst du es an mehreren Stellen. Das ist weder gut noch schlecht.</p></div>
      ${d.paare.length ? `<div class="block box"><h2>So hängen deine ETFs zusammen</h2>${d.paare.map(p => `<p class="paar">${esc(p.text)}</p>`).join('')}</div>` : ''}
      <div class="block box"><h2>Diese Firmen kommen mehrfach vor</h2><ul class="mehrfach">${d.firmen.map(f => `<li><b>${esc(f.name)}</b><small>${esc(f.was)}</small><div class="chips">${orte(f, g).map(i => `<span>${i === f.aktie ? 'Einzelne Aktie' : esc(name(i))}</span>`).join('')}</div></li>`).join('')}</ul></div>
      <div class="block"><p>Hier stehen nur bekannte große Firmen, nicht alle. Manche ETFs bilden einen Index nach, ohne jede Aktie selbst zu besitzen.</p></div>`;
  }
  /* Auf der Seite einer Anlage: wo sie bei den eigenen Anlagen noch vorkommt */
  function auchIn(id, g, anlagen) {
    const f = daten?.firmen.find(x => x.aktie === id), wo = f ? f.in.filter(i => g.includes(i)) : [];
    if (wo.length) return `<div class="block box"><h2>Steckt auch in deinen ETFs</h2><div class="chips">${wo.map(i => `<span>${esc(anlagen.find(a => a.id === i).titel)}</span>`).join('')}</div></div>`;
    const p = daten && g.includes(id) ? daten.paare.filter(x => x.von.includes(id) && x.von.every(i => g.includes(i))) : [];
    return p.length ? `<div class="block box"><h2>So hängen deine ETFs zusammen</h2>${p.map(x => `<p class="paar">${esc(x.text)}</p>`).join('')}</div>` : '';
  }

  /* ---- Tagebuch: jeden Abend ein Satz, von der Aktualisierung geschrieben ---- */
  const TAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], MON = ['Jan.', 'Feb.', 'März', 'April', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
  const SYMBOL = { ruhig: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 3.5v2M12 18.500v2M3.5 12h2M18.5 12h2M6 6l1.4 1.400M16.6 16.600L18 18M18 6l-1.4 1.400M7.4 16.600L6 18"/></svg>', bewegt: '<svg viewBox="0 0 24 24"><path d="M7.5 15.500a4 4 0 0 1 .4-8 5 5 0 0 1 9.3 1.5 3.3 3.3 0 0 1-.4 6.500zM9 18.500l-.8 1.800M12.5 18.500l-.8 1.800M16 18.500l-.8 1.8"/></svg>' };
  let alle = false;
  function tagebuch(t) {
    if (!t?.length) return '';
    const r = t.filter(x => x.lage !== 'bewegt').length;
    return `<section class="tagebuch" id="tagebuch"><h2>Tagebuch vom Tal</h2><p>${t.length < 5 ? 'Jeden Börsentag ein Satz. So siehst du später, wie es war.' : `${r} von ${t.length} Tagen waren ruhig.`}</p>
      ${t.length < 5 ? '' : `<div class="punkte" aria-hidden="true">${[...t].reverse().map(x => `<i class="${x.lage === 'bewegt' ? 'minus' : 'plus'}"></i>`).join('')}</div>`}
      <ol>${t.slice(0, alle ? 400 : 5).map(x => { const [j, m, d] = x.datum.split('-').map(Number), w = new Date(j, m - 1, d); return `<li class="${x.lage === 'bewegt' ? 'bewegt' : ''}">${SYMBOL[x.lage] || SYMBOL.ruhig}<div><b>${TAG[w.getDay()]}, ${d}. ${MON[m - 1]}</b><span>${esc(x.satz)}</span></div></li>`; }).join('')}</ol>
      ${t.length > 5 && !alle ? '<button type="button" class="mehr" id="tb-mehr">Alle Tage zeigen</button>' : ''}</section>`;
  }

  /* ---- Vorlesen: fertige Tonaufnahmen aus stimme/, sonst die Stimme des Geräts ----
     Jeder Absatz ist eine Datei. Fehlt eine davon, liest das Gerät die ganze Seite, damit kein Satz verloren geht. Der Name ist die Prüfsumme des Textes, genau wie in werkzeug/stimme.py */
  const kann = 'speechSynthesis' in window, ton = new Audio(); let knopf = null, liste = null, reihe = [], pause = 0;
  ton.preload = 'auto';
  const holeListe = () => fetch('stimme/liste.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(l => { if (l) liste = new Set(l.dateien); }).catch(() => {});
  holeListe();
  const glatt = t => t.replace(/[\s\u00ad]+/g, ' ').trim();
  function summe(t) {
    const b = new TextEncoder().encode(glatt(t)); let h = 0x811c9dc5, g = 0x01000193;
    for (const x of b) { h = Math.imul(h ^ x, 0x01000193) >>> 0; g = Math.imul(g ^ x, 0x85ebca6b) >>> 0; }
    return h.toString(16).padStart(8, '0') + g.toString(16).padStart(8, '0');
  }
  const knopfHtml = '<button type="button" class="vorlesen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3.500L12 18V6L7.500 10zM15.500 9.500a3.500 3.500 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/></svg><span>Vorlesen</span></button>';
  function stopp() {
    clearTimeout(pause); reihe = []; ton.pause(); if (kann) speechSynthesis.cancel();
    if (knopf) { knopf.classList.remove('an'); knopf.querySelector('span').textContent = 'Vorlesen'; knopf = null; }
    document.querySelectorAll('.liest').forEach(e => e.classList.remove('liest'));
  }
  function weiter() {
    document.querySelectorAll('.liest').forEach(e => e.classList.remove('liest'));
    const x = reihe.shift(); if (!x) return stopp();
    x.e.classList.add('liest'); ton.src = `stimme/${x.s}.mp3`; ton.play().catch(e => { if (e.name !== 'AbortError') stopp(); });
    ton.onended = () => { pause = setTimeout(weiter, /^H\d$/.test(x.e.tagName) ? 320 : 480); }; ton.onerror = weiter;
  }
  function geraet(b, teile) {
    if (!kann) return stopp();
    const st = speechSynthesis.getVoices().filter(v => /^de/i.test(v.lang)), stimme = st.find(v => /premium|enhanced|erweitert|siri/i.test(v.name)) || st.find(v => /anna|helena|petra/i.test(v.name)) || st[0];
    const saetze = teile.map(x => /[.!?:]$/.test(x.t) ? x.t : x.t + '.').join(' ').match(/[^.!?]+[.!?]*/g) || [];           // satzweise, sonst bricht der Browser nach 15 Sekunden ab
    saetze.forEach((s, i) => { const u = new SpeechSynthesisUtterance(s.trim()); u.lang = 'de-DE'; u.rate = .96; if (stimme) u.voice = stimme; if (i === saetze.length - 1) u.onend = () => { if (knopf === b) stopp(); }; speechSynthesis.speak(u); });
  }
  const AUS = '.besuchszeit,.trifft,.grund,.schau,.kennungen,.zurueck,.vorlesen,.wahl,.ki,.verweise,.ansteht,.mehrfach,.mehrdazu,.quellen,.fertig,.band,svg,.chips,.tagebuch,.stand,.schluss,.marke,script,.art';
  function absaetze(o) {
    return [...o.querySelectorAll('h1,h2,h3,p,li,li>b,li>span,dt,dd')].filter(x => !x.closest(AUS) && !(x.tagName === 'LI' && x.children.length) && x.offsetParent !== null && !x.closest('details:not([open]) > :not(summary)'))
      .map(e => ({ e, t: glatt(e.dataset.lies || e.textContent) })).filter(x => x.t).map(x => ({ ...x, s: summe(x.t) }));
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('.vorlesen'); if (!b) return;
    const war = knopf === b; stopp(); if (war) return;
    const alle_ = absaetze(b.closest('#detail, .tafel, #status')), da = liste ? alle_.filter(x => liste.has(x.s)) : [];
    knopf = b; b.classList.add('an'); b.querySelector('span').textContent = 'Stopp';
    if (da.length && da.length === alle_.length) { reihe = da; weiter(); } else geraet(b, alle_);
  });
  addEventListener('pagehide', stopp);
  return {
    laden(d) { daten = d; }, stecktIn: (aktie, etf) => !!daten?.firmen.some(f => f.aktie === aktie && f.in.includes(etf)), doppelt, doppeltSeite, doppeltQuellen, auchIn, tagebuch, alleTage() { alle = true; }, knopf: knopfHtml, stopp, absaetze, neueAusgabe: holeListe, hatTon: x => !!liste?.has(x)
  };
})();
