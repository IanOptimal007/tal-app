/* Auswahl der Anlagen: Suche nach Name, Kürzel, WKN und ISIN, auch mit Tippfehlern, dazu Gruppen zum Aufklappen.
   Verschiedene ETFs auf denselben Index führen zur selben Seite. Alles passiert auf dem Gerät */
const Wahl = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let alle = [], anlagen = [], gruppen = {}, gewaehlt = () => [], fertig = () => {}, entwurf = new Set(), auf = new Set(), register = [];

  /* ---- Suche ---- */
  // ä und ae, ß und ss gelten als gleich, Satzzeichen zählen nicht
  const glatt = t => String(t).toLowerCase().replace(/ß/g, 'ss').replace(/\bs ?(&|und|and|n) ?p\b/g, 'sp').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/&/g, ' ').replace(/([aou])e/g, '$1').replace(/[^a-z0-9€]+/g, ' ').trim();
  const kurzform = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const FUELL = new Set(['etf', 'etfs', 'etc', 'etcs', 'etp', 'etn', 'aktie', 'aktien', 'ucits', 'acc', 'dist', 'fond', 'fonds', 'ag', 'inc', 'se', 'der', 'die', 'das', 'von', 'auf']);
  function bereite() {
    register = anlagen.map(a => ({
      a, titel: glatt(a.titel), titelWoerter: glatt(a.titel).split(' '), eng: glatt(a.titel).replace(/ /g, ''),
      woerter: [...new Set(glatt(`${a.suche} ${a.kurz}`).split(' '))].filter(w => w.length > 1 && !FUELL.has(w)),
      produkte: (a.kennungen || []).map(k => ({ k, text: glatt(k.name).split(' '), codes: [k.isin, k.wkn, ...(k.kuerzel || [])].filter(Boolean).map(kurzform) }))
    }));
  }
  /* Abstand zweier Wörter in Tippfehlern, auch vertauschte Buchstaben zählen als einer. Bricht ab, wenn es mehr als max werden */
  function fehler(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let v = [], z = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const n = [i]; let klein = i;
      for (let j = 1; j <= b.length; j++) {
        n[j] = Math.min(z[j] + 1, n[j - 1] + 1, z[j - 1] + (a[i - 1] !== b[j - 1]));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], v[j - 2] + 1);
        klein = Math.min(klein, n[j]);
      }
      if (klein > max) return max + 1;
      v = z; z = n;
    }
    return z[b.length];
  }
  const nah = (s, w) => { const max = s.length < 4 ? 0 : s.length < 7 ? 1 : 2; if (!max || /^\d+$/.test(s)) return 9; return Math.min(fehler(s, w, max) > max ? 9 : fehler(s, w, max), w.length > s.length ? (fehler(s, w.slice(0, s.length), max) > max ? 9 : fehler(s, w.slice(0, s.length), max) + .5) : 9); };
  function punkteWort(s, r) {
    let p = 0;
    for (const w of r.titelWoerter) p = Math.max(p, w === s ? 80 : w.startsWith(s) ? 74 : 0);
    for (const w of r.woerter) p = Math.max(p, w === s ? 66 : w.startsWith(s) ? 58 : s.length > 3 && w.includes(s) ? 40 : 0);
    if (p < 50) for (const x of r.produkte) if (x.text.some(w => w === s || (s.length > 2 && w.startsWith(s)))) p = Math.max(p, 48);
    if (!p) for (const [l, hoch] of [[[...r.titelWoerter, r.eng], 34], [r.woerter, 26]]) for (const w of l) { const n = nah(s, w); if (n < 3) p = Math.max(p, hoch - n * 6); }   // Tippfehler: der Name zählt mehr
    return p;
  }
  function suche(text) {
    const g = glatt(text), eng = g.replace(/ /g, ''), code = kurzform(text), alle = g.split(' ').filter(Boolean);
    if (!g) return [];
    const wichtig = alle.filter(w => !FUELL.has(w)), woerter = wichtig.length ? wichtig : alle, aus = [];
    for (const r of register) {
      let p = 0, produkt = null;
      for (const x of r.produkte) for (const c of x.codes) {
        const q = c === code ? 100 : c.length > 5 && code.length > (c.length === 12 ? 4 : 2) && /\d/.test(code) && c.startsWith(code) ? 90 : 0;
        if (q > p) { p = q; produkt = x.k; }
      }
      if (p < 96) {
        const t = r.titel === g ? 98 : r.eng === eng ? 96 : r.titel.startsWith(g) ? 88 : r.eng.startsWith(eng) && eng.length > 1 ? 86 : 0;
        if (t > p) { p = t; produkt = null; }
      }
      if (p < 86) {
        const einzeln = woerter.map(w => punkteWort(w, r));
        let q = einzeln.every(Boolean) ? einzeln.reduce((a, b) => a + b) / einzeln.length : 0, x = null;
        // Ein ganzer Produktname, zum Beispiel „iShares Core MSCI World“
        if (woerter.length > 1) for (const y of r.produkte) { const n = woerter.filter(w => y.text.some(v => v.startsWith(w))).length; if (n === woerter.length && q < 72) { q = 72 - (y.text.length - n) / 10; x = y.k; } }
        if (!q && eng.length > 4) { const n = nah(eng, r.eng); if (n < 3) q = 32 - n * 6; }
        if (q > p) { p = q; produkt = x; }
      }
      if (p) aus.push({ a: r.a, p, produkt });
    }
    aus.sort((x, y) => y.p - x.p || x.a.titel.length - y.a.titel.length);
    const top = aus[0]?.p || 0;
    return aus.filter(x => x.p > (top >= 96 ? 60 : top >= 70 ? 36 : 0)).slice(0, 12);
  }

  /* ---- Anzeige ---- */
  const zeile = (a, produkt) => `<button type="button" role="checkbox" aria-checked="${entwurf.has(a.id)}" data-wahl="${esc(a.id)}"><span><b>${esc(a.titel)}</b><small>${esc(a.kurz)}</small>${produkt && produkt.name !== a.titel ? `<small class="treffer">Gefunden über: ${esc(produkt.name)}</small>` : ''}</span><i aria-hidden="true"></i></button>`;
  const zahl = g => { const n = anlagen.filter(a => a.gruppe === g && entwurf.has(a.id)).length; return n ? `${n} gewählt` : String(anlagen.filter(a => a.gruppe === g).length); };
  const chips = () => { const l = anlagen.filter(a => entwurf.has(a.id)); return l.length ? `<h3>Das hast du gewählt</h3><div class="gewaehlt">${l.map(a => `<button type="button" data-weg="${esc(a.id)}" aria-label="${esc(a.titel)} entfernen">${esc(a.titel)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>`).join('')}</div>` : ''; };
  const knopf = () => entwurf.size ? `Fertig, ${entwurf.size === 1 ? 'eine Anlage' : `${entwurf.size} Anlagen`}` : 'Fertig';
  const gruppe = ([g, name]) => `<section class="gruppe${auf.has(g) ? ' auf' : ''}" data-gr="${g}"><h3><button type="button" data-gruppe="${g}" aria-expanded="${auf.has(g)}"><span>${esc(name)}</span><small>${zahl(g)}</small></button></h3><div class="falte"><div class="liste">${anlagen.filter(a => a.gruppe === g).map(a => zeile(a)).join('')}</div></div></section>`;
  const html = () => `<div class="wahl"><p>Such deine Anlagen oder klapp eine Gruppe auf. Du siehst dann nur, was dazu passt.</p>
    <label class="suche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></svg><input type="search" placeholder="Name, Kürzel, WKN oder ISIN" aria-label="Anlage suchen, nach Name, Kürzel, WKN oder ISIN" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>
    <div class="deine">${chips()}</div>
    <p class="fehlt" role="status" hidden></p><div class="liste ergebnis" hidden></div>
    <div class="gruppen">${Object.entries(gruppen).filter(([g]) => anlagen.some(a => a.gruppe === g)).map(gruppe).join('')}</div>
    <p class="leise">Hier stehen die ${alle.filter(a => !a.ruht).length} Anlagen, die private Anleger besonders oft haben: Aktien, ETFs, Gold und Krypto. Deine Auswahl bleibt auf diesem Gerät${Post.gibtEs ? ', solange du keine Mitteilungen einschaltest,' : ''} und lässt sich jederzeit ändern. Die Reihenfolge ist alphabetisch und sagt nichts über Qualität.</p>
    <div class="fuss"><button type="button" class="fertig" data-wahl-fertig ${entwurf.size ? '' : 'disabled'}>${knopf()}</button></div></div>`;
  /* Nach jedem Tippen nur das ändern, was sich geändert hat. So bleibt alles an seinem Platz */
  function zeichne(w) {
    w.querySelectorAll('[data-wahl]').forEach(b => b.setAttribute('aria-checked', entwurf.has(b.dataset.wahl)));
    w.querySelectorAll('[data-gr]').forEach(s => { s.querySelector('h3 small').textContent = zahl(s.dataset.gr); });
    w.querySelector('.deine').innerHTML = chips(); const f = w.querySelector('.fertig'); f.disabled = !entwurf.size; f.textContent = knopf();
  }
  function ergebnis(w, text) {
    const t = text.trim(), l = suche(t), e = w.querySelector('.ergebnis'), f = w.querySelector('.fehlt'), code = kurzform(t);
    e.innerHTML = l.map(x => zeile(x.a, x.produkt)).join(''); e.hidden = !l.length; w.querySelector('.gruppen').hidden = !!t; w.querySelector('.deine').hidden = !!t;
    const unscharf = l.length && l[0].p < 36;
    f.hidden = !t || (l.length > 0 && !unscharf);
    f.textContent = !t ? '' : unscharf ? `„${t}“ haben wir nicht genau gefunden. Meinst du vielleicht das hier?`
      : /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(code) ? `Die ISIN ${code} kennt die App noch nicht. Such nach dem Index oder der Firma, zum Beispiel „MSCI World“.`
      : `„${t}“ gibt es hier noch nicht. Dazu kann dir die App noch nichts zeigen.`;
  }
  document.addEventListener('input', e => { const w = e.target.closest('.wahl'); if (w && e.target.type === 'search') ergebnis(w, e.target.value); });
  // Am Handy rückt das Suchfeld nach oben, damit die Treffer über der Tastatur zu sehen sind
  document.addEventListener('input', e => { const f = e.target.closest?.('.suche'); if (f && e.target.value && innerWidth < 960 && f.getBoundingClientRect().top > 60) f.scrollIntoView({ block: 'start' }); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('.suche input')) e.target.blur(); });
  document.addEventListener('click', e => {
    const w = e.target.closest('.wahl'); if (!w) return;
    const k = e.target.closest('[data-wahl]'), x = e.target.closest('[data-weg]'), g = e.target.closest('[data-gruppe]');
    if (k) { const i = k.dataset.wahl; entwurf.has(i) ? entwurf.delete(i) : entwurf.add(i); zeichne(w); }
    else if (x) { entwurf.delete(x.dataset.weg); zeichne(w); w.querySelector('.gewaehlt button')?.focus({ preventScroll: true }); }
    else if (g) { const s = g.closest('section'), an = s.classList.toggle('auf'); g.setAttribute('aria-expanded', an); an ? auf.add(g.dataset.gruppe) : auf.delete(g.dataset.gruppe); }
    else if (e.target.closest('[data-wahl-fertig]')) fertig(anlagen.filter(a => entwurf.has(a.id)).map(a => a.id));
  });

  /* ---- Auf der Seite einer Anlage: welche Kennungen dazugehören. Beispiele, keine Auswahl nach Qualität ---- */
  function kennungen(a) {
    const l = a.kennungen || []; if (!l.length) return '';
    const aktie = a.gruppe.startsWith('aktie'), eine = k => `<li><b>${esc(k.name)}</b><span>${[k.isin && `ISIN ${k.isin}`, k.wkn && `WKN ${k.wkn}`, k.kuerzel?.length && `Kürzel ${k.kuerzel.join(', ')}`].filter(Boolean).map(esc).join(' · ')}</span></li>`;
    return `<div class="block box kennungen"><h2>${aktie ? 'Kennungen' : 'Dazu gehören zum Beispiel'}</h2>${aktie ? '' : `<p>Für ${l.length === 1 ? 'dieses Produkt' : 'diese Produkte'} gilt die Erklärung auf dieser Seite. Die Liste ist nicht vollständig und keine Empfehlung.</p>`}<ul>${l.map(eine).join('')}</ul></div>`;
  }
  return {
    laden(o) { ({ anlagen: alle, gruppen, gewaehlt, fertig } = o); this.neu(); },
    // Was ruht, kann man nicht neu wählen. Wer es schon hat, behält es und findet es hier
    neu() { entwurf = new Set(gewaehlt()); auf = new Set(); anlagen = alle.filter(a => !a.ruht || entwurf.has(a.id)); bereite(); }, html, kennungen, suche
  };
})();
