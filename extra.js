/* Zusatzinhalte: der Wald (was steckt drin), die Jahre im Rückblick, Tagebuch, Vorlesen.
   Braucht drin.json und jahre.json. Fehlt etwas davon, bleibt der Bereich einfach weg. */
const Extra = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FARBEN = ['#17323d', '#2d7f86', '#d39a3a', '#b9583f', '#7b6aa6'], REST = '#aebac0';
  const zahl = (v, n = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });
  let drin = null, jahre = null;

  /* ---- Der Wald: 100 Bäume, jeder ein Prozent. Gerundet so, dass es immer genau 100 sind ---- */
  function baeume(teile) {
    const n = teile.map(t => Math.floor(t[1])); let rest = 100 - n.reduce((a, b) => a + b, 0);
    teile.map((t, i) => [t[1] - n[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { n[i]++; rest--; } });
    return n;
  }
  const istRest = name => /^(Andere|Alles andere|Die anderen)/.test(name);
  function wald(id) {
    const d = drin?.anlagen?.[id];
    if (!d) return id === drin?.doppelt?.id ? doppelt() : '';
    const n = baeume(d.teile), farbe = i => istRest(d.teile[i][0]) ? REST : FARBEN[i % FARBEN.length];
    let k = 0, b = '';
    n.forEach((z, i) => { for (let j = 0; j < z; j++, k++) { const x = k % 20, y = k / 20 | 0; b += `<use href="#tanne" x="${x * 20 + (y % 2 ? 5 : 0) + 1}" y="${y * 23}" fill="${farbe(i)}" data-t="${i}" style="--k:${k}"/>`; } });
    const satz = d.satz.replace('{n1}', n[1]).replace('{n}', n[0]);
    return `<div class="block box wald"><h2>Was steckt drin?</h2><p>${esc(satz)}</p>
      <svg viewBox="0 0 406 118" role="img" aria-label="${esc(d.teile.map((t, i) => `${t[0]}: ${n[i]} von 100`).join(', '))}"><defs><path id="tanne" d="M9 0l5 7h-2.4l4.4 6h-2.6l4.6 6H10.4v3H7.6v-3H0l4.6-6H2l4.4-6H4z"/></defs>${b}</svg>
      <div class="legende">${d.teile.map((t, i) => `<button type="button" data-t="${i}" aria-pressed="false"><i style="background:${farbe(i)}"></i><span>${esc(t[0])}${t[2] ? `<small>${esc(t[2])}</small>` : ''}</span><b>${n[i]}</b></button>`).join('')}</div>
      ${d.firmen ? `<h3>Die größten Firmen darin</h3><ul class="firmen">${d.firmen.map(f => `<li><b>${esc(f[0])}</b><span>${esc(f[1])}</span><em>${zahl(f[2])}&nbsp;%</em></li>`).join('')}</ul>` : ''}
      <p class="klein">Stand: ${esc(d.stand)}. Die Bäume sind gerundet. <a href="${esc(d.quelle.url)}" target="_blank" rel="noopener noreferrer">${esc(d.quelle.name)}</a></p></div>`;
  }
  function doppelt() {
    const d = drin.doppelt, namen = { 'a-world': 'MSCI World', 'a-allworld': 'FTSE All-World', 'a-sp500': 'S&P 500', 'a-dax': 'DAX', 'a-dividende': 'Dividenden-ETF' };
    const wo = Object.entries(drin.anlagen).map(([k, a]) => [namen[k], a.firmen?.find(f => f[0] === d.firma)?.[2]]).filter(x => x[1]);
    return wo.length ? `<div class="block box"><h2>${esc(d.firma)} steckt auch in ETFs</h2><p>${esc(d.text)}</p><ul class="firmen">${wo.map(w => `<li><b>${esc(w[0])}</b><span>Etwa ${Math.round(w[1])} von 100 Bäumen sind ${esc(d.firma)}</span><em>${zahl(w[1])}&nbsp;%</em></li>`).join('')}</ul></div>` : '';
  }

  /* ---- Die Jahre ---- */
  function zeitraeume(n) { const J = jahre.jahre, r = []; for (let i = 0; i + n <= J.length; i++) r.push([J.slice(i, i + n).reduce((p, x) => p * (1 + x / 100), 1) - 1, jahre.von + i]); return r; }
  const kopf = () => { const J = jahre.jahre, p = J.filter(x => x > 0).length; return { n: J.length, p, m: J.length - p }; };
  const jahreKarte = () => jahre ? { id: 'w-jahre', titel: 'Die Börsenjahre im Rückblick', zeile: `${kopf().p} von ${kopf().n} Börsenjahren endeten im Plus. Probier es aus.` } : null;
  function jahreSeite() {
    if (!jahre) return null;
    const J = jahre.jahre, H = 150, max = 45, null_ = H * .53, s = 100 / J.length, k = kopf();
    const st = J.map((v, i) => { const h = Math.max(1.2, Math.abs(v) / max * H * .47); return `<rect data-j="${i}" x="${(i * s + s * .14).toFixed(2)}%" width="${(s * .72).toFixed(2)}%" y="${(v > 0 ? null_ - h : null_).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" class="${v > 0 ? 'plus' : 'minus'}" style="--k:${i}"/>`; }).join('');
    return ['wissen', 'Die Börsenjahre im Rückblick', `<div class="block"><p>So viel hat der MSCI World in jedem einzelnen Jahr seit ${jahre.von} gewonnen oder verloren. ${k.p} Jahre endeten im Plus, ${k.m} im Minus.</p></div>
      <div class="block box jahre"><h2>Jedes Jahr ein Balken</h2><p class="lies" id="j-text" role="status">Tippe auf ein Jahr.</p>
        <svg id="j-bild" height="${H}" width="100%" role="img" aria-label="${k.p} von ${k.n} Jahren im Plus"><line x1="0" x2="100%" y1="${null_}" y2="${null_}"/>${st}</svg>
        <div class="achse"><span>${jahre.von}</span><span>${jahre.von + Math.round(J.length / 2)}</span><span>${jahre.von + J.length - 1}</span></div>
        <div class="legende still"><span><i style="background:#2d7f86"></i>Plus</span><span><i style="background:#c8694c"></i>Minus</span></div></div>
      <div class="block box jahre"><h2>Kurze und lange Zeiträume</h2><p>Zieh den Regler. Du siehst, wie oft es früher am Ende ein Plus war.</p>
        <output id="j-dauer" class="riesig" for="j-regler">10 Jahre</output><input type="range" id="j-regler" min="1" max="20" value="10" aria-label="Anzahl der Jahre">
        <div id="j-punkte" class="punkte" aria-hidden="true"></div><p id="j-ergebnis" class="ergebnis" role="status"></p></div>
      <div class="block box"><h2>Ehrlich dazu gesagt</h2><p>Das ist der Blick zurück, keine Garantie für später. Gerechnet ist in Dollar und mit Dividenden, ohne Kosten, Steuern und ohne die steigenden Preise. In Euro sehen einzelne Jahre anders aus. Und eine einzelne Aktie wie Nvidia ist etwas anderes als der ganze Weltmarkt.</p></div>
      <div class="quellen">Quellen${jahre.quellen.map(q => `<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.name)}</a>`).join('')}</div>`];
  }
  function regler() {
    const r = document.getElementById('j-regler'); if (!r) return;
    const n = +r.value, z = zeitraeume(n), p = z.filter(x => x[0] > 0).length, schl = z.reduce((a, b) => b[0] < a[0] ? b : a);
    r.style.setProperty('--w', (n - 1) / 19); document.getElementById('j-dauer').textContent = n === 1 ? '1 Jahr' : n + ' Jahre';
    document.getElementById('j-punkte').innerHTML = z.map(x => `<i class="${x[0] > 0 ? 'plus' : 'minus'}"></i>`).join('');
    const w = Math.round(Math.abs(schl[0]) * 100), ende = schl[1] + n - 1;
    document.getElementById('j-ergebnis').textContent = `${p === z.length ? 'Alle' : p + ' von'} ${z.length} Zeiträume${p === z.length ? '' : 'n'} endeten im Plus. ` + (schl[0] < 0 ? `Der schlechteste, ${n === 1 ? 'das Jahr ' + schl[1] : schl[1] + ' bis ' + ende}, brachte ein Minus von ${w} Prozent.` : `Selbst der schlechteste, ${schl[1]} bis ${ende}, brachte noch ein Plus von ${w} Prozent.`);
  }
  document.addEventListener('input', e => { if (e.target.id === 'j-regler') regler(); });
  const zeigJahr = e => {
    const svg = e.target.closest?.('#j-bild'); if (!svg) return;
    const r = svg.getBoundingClientRect(), i = Math.min(jahre.jahre.length - 1, Math.max(0, (e.clientX - r.left) / r.width * jahre.jahre.length | 0)), v = jahre.jahre[i], j = jahre.von + i;
    svg.querySelectorAll('.an').forEach(x => x.classList.remove('an')); svg.querySelector(`[data-j="${i}"]`)?.classList.add('an'); svg.classList.add('wahl');
    document.getElementById('j-text').innerHTML = `<b>${j}: ${v > 0 ? '+' : '−'}${zahl(Math.abs(v))} Prozent.</b> ${esc(jahre.ereignisse[j] || '')}`;
  };
  document.addEventListener('click', zeigJahr); document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) zeigJahr(e); });
  document.addEventListener('click', e => {
    const b = e.target.closest('.legende button'); if (!b) return;
    const w = b.closest('.wald'), an = b.getAttribute('aria-pressed') === 'true';
    w.querySelectorAll('.legende button').forEach(x => x.setAttribute('aria-pressed', x === b && !an));
    w.querySelectorAll('use').forEach(u => { u.style.opacity = an || u.dataset.t === b.dataset.t ? '' : .16; });
  });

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
  fetch('stimme/liste.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(l => { if (l) liste = new Set(l.dateien); }).catch(() => {});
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
  const AUS = '.zurueck,.vorlesen,.wahl,.quellen,.fertig,.band,svg,.legende,.firmen,.klein,.chips,.tagebuch,.stand,.schluss,.achse,input,output,.marke,script,.art,#j-text,#j-ergebnis';
  function absaetze(o) {
    return [...o.querySelectorAll('h1,h2,h3,p,li,li>b,li>span,dt,dd')].filter(x => !x.closest(AUS) && !(x.tagName === 'LI' && x.children.length) && x.offsetParent !== null)
      .map(e => ({ e, t: glatt(e.dataset.lies || e.textContent) })).filter(x => x.t).map(x => ({ ...x, s: summe(x.t) }));
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('.vorlesen'); if (!b) return;
    const war = knopf === b; stopp(); if (war) return;
    const alle_ = absaetze(b.closest('#detail, .tafel, #heute-karte')), da = liste ? alle_.filter(x => liste.has(x.s)) : [];
    knopf = b; b.classList.add('an'); b.querySelector('span').textContent = 'Stopp';
    if (da.length && da.length === alle_.length) { reihe = da; weiter(); } else geraet(b, alle_);
  });
  addEventListener('pagehide', stopp);
  return {
    laden(d, j) { drin = d; jahre = j; }, wald, jahreKarte, jahreSeite, regler, tagebuch, alleTage() { alle = true; }, knopf: knopfHtml, stopp, zeitraeume, baeume, absaetze, hatTon: x => !!liste?.has(x)
  };
})();
