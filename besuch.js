/* Seit deinem letzten Besuch: merkt sich auf dem Gerät, wann die Startseite zuletzt zu sehen war und welche Ausgabe da stand.
   Neu ist, was danach dazukam und zu den eigenen Anlagen passt. Das zählt über mehrere Ausgaben, anders als `neuAb`, das nur die letzte meint.
   Gespeichert wird nur `talapp-besuch`: Zeit und Ausgabe dieses und des vorigen Besuchs. Was gelesen ist, steht wie immer in `talapp-gelesen` */
const Besuch = (() => {
  const PAUSE = 30 * 6e4;          // so lange weg, und es ist ein neuer Besuch
  let app, b = null, probe = null, frueher = null;
  const TAG = /^\d{4}-\d\d-\d\d$/, zwei = n => String(n).padStart(2, '0'), alsTag = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  const gut = x => x && Number.isFinite(x.zeit) && TAG.test(x.stand) ? x : null;
  const gemerkt = () => { const x = gut(app.speicher.lies('besuch')); return x && { ...x, davor: gut(x.davor) }; };
  const merke = () => app.speicher.merke('besuch', b);

  function start(o) {
    app = o; const x = gemerkt();
    if (x && Math.abs(Date.now() - x.zeit) <= PAUSE) b = x;
    if (x) return;
    // Wer die App schon vorher hatte: Der Fakt des Tages kennt den letzten Tag. Sicher gesehen ist dann die Ausgabe vom Abend davor
    const m = /^(\d{4})-(\d+)-(\d+)$/.exec(o.speicher.lies('fakt')?.tag || ''), t = m && new Date(m[1], m[2] - 1, m[3], 12);
    if (t && alsTag(t) < alsTag(new Date())) frueher = { zeit: +t, stand: alsTag(new Date(m[1], m[2] - 1, m[3] - 1)) };
  }
  /* Die App ist zu sehen. Ein neuer Besuch beginnt erst auf der Startseite, denn nur dort steht, was neu ist. Gibt true zurück, wenn er gerade beginnt */
  function da() {
    if (!app || document.hidden) return false;
    const n = Date.now(), hier = app.zuSehen();
    if (b && Math.abs(n - b.zeit) <= PAUSE) { b.zeit = n; if (hier) b.stand = app.stand(); merke(); return false; }
    if (!hier) return false;
    const x = gemerkt() || b;
    b = { zeit: n, stand: app.stand(), davor: x ? Math.abs(n - x.zeit) <= PAUSE ? x.davor : { zeit: x.zeit, stand: x.stand } : frueher };
    merke(); return true;
  }
  // Nur beim Weggehen, nicht wenn eine längst verlassene Seite irgendwann geschlossen wird
  const weg = () => { if (b && Math.abs(Date.now() - b.zeit) <= PAUSE) { b.zeit = Date.now(); merke(); } };
  const davor = () => probe || b?.davor || null;
  const neuer = s => !!davor() && s > davor().stand;

  function wann() {
    const d = new Date(davor().zeit), n = -app.abstand(alsTag(d));
    return n <= 0 ? `heute um ${d.getHours()}:${zwei(d.getMinutes())} Uhr` : n === 1 ? 'gestern' : n < 7 ? `am ${app.wochentag(d)}` : `am ${app.datumJahr(alsTag(d))}`;
  }
  /* Alles Neue, das Wichtigste zuerst. `ziel` ist die Seite dazu, `marke` der Eintrag unter „gelesen“ */
  const liste = () => davor() ? app.quellen(neuer) : [];
  const offene = () => { const g = app.speicher.liste('gelesen'); return liste().filter(e => e.marke && !g.includes(e.marke)); };
  const gelesen = ziel => liste().filter(e => e.marke && e.ziel === ziel).map(e => e.marke);

  const WORT = ['', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  const wort = n => WORT[n] || String(n), gross = t => t.replace(/^./, c => c.toUpperCase());
  /* Der Hinweis über dem Tagesstatus. s ist der Status: Was dort schon steht, wird hier nicht noch einmal gesagt */
  function html(s) {
    if (!davor()) return '';
    const l = liste(), von = art => l.filter(e => e.art === art), kopf = `Seit deinem letzten Besuch ${wann()}`;
    if (!l.length) return s.stufe ? `<p class="besuch leer">${kopf} gibt es nichts Neues für deine Anlagen.</p>` : '';
    const u = offene(), lesbar = l.filter(e => e.marke);
    if (!u.length && s.fertig && lesbar.length === l.length) return '';
    const n = von('nachricht'), z = von('zahlen'), t = von('termin'), d = von('daraus'), f = von('frueher'), w = n.filter(e => e.stufe === 3).length;
    const einzige = n.length === 1, teile = [
      n.length && `${wort(n.length)}${einzige && w ? ' wichtige' : ''} neue Nachricht${einzige ? '' : 'en'}`,
      z.length && (z.length > 3 ? `neue Zahlen bei ${wort(z.length)} deiner Anlagen` : `neue Zahlen bei ${app.reihe(z.map(e => e.titel))}`),
      t.length && (t.length > 1 ? `${wort(t.length)} geänderte Termine` : 'ein geänderter Termin'),
      von('woche').length && 'ein neuer Wochenüberblick',
      d.length && (d.length > 1 ? `Rückblicke auf ${wort(d.length)} frühere Nachrichten` : 'ein Rückblick auf eine frühere Nachricht'),
      f.length && (f.length > 1 ? `${wort(f.length)} ältere Meldungen` : 'eine ältere Meldung')].filter(Boolean);
    const saetze = [`${gross(app.reihe(teile))}.`];
    if (!u.length && lesbar.length) saetze.push('Du hast alles davon gelesen.');
    else {
      if (w && !einzige) saetze.push(w === n.length ? 'Alle Nachrichten sind wichtig für dich.' : `${gross(wort(w))} der Nachrichten ${w > 1 ? 'sind' : 'ist'} wichtig für dich.`);
      if (u.length < lesbar.length) saetze.push(`${gross(wort(lesbar.length - u.length))} davon hast du schon gelesen.`);
    }
    const nur = l.length === 1 && l[0], innen = `<b>${kopf}</b><span>${app.esc(saetze.join(' '))}</span>`;
    if (nur && nur.x === s.x) return `<p class="besuch">${innen}</p>`;           // steht direkt darunter
    return `<a class="besuch" href="#${nur && nur.ziel ? app.esc(nur.ziel) : 'seit'}">${innen}<span class="mehrlesen">${nur ? 'Ansehen' : 'Alles Neue ansehen'}</span></a>`;
  }
  return { start, da, weg, davor, neuer, wann, liste, offene, gelesen, html, vorschau(tag) { probe = TAG.test(tag) ? { zeit: +new Date(tag + 'T12:00'), stand: tag } : null; } };
})();
