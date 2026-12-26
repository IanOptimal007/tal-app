/* Mitteilungen am Morgen: anmelden, abmelden, Adresse des Geräts verschlüsselt abgeben. Gesendet wird mit werkzeug/melden.py.
   Nur wer Mitteilungen einschaltet, gibt dafür die Kennungen seiner Anlagen ab, damit nur Passendes kommt */
const Post = (() => {
  /* Öffentliche Schlüssel, erzeugt mit `melden.py`. Sind sie leer, ist alles rund um Mitteilungen unsichtbar */
  const VAPID = 'BFulddYh7KZHlQbaQiIGpWM_hrLP-UG2HgZhz98uUDNgD-neY5fdNQhV-qIHDv_POpXt-NaWer-gsKNBnfExblA',
    BOX = 'BCJIdSXHFhegOyu0kO5zAzb5j4ejjVsClVI5D2KfCgUsrys_Q-snLkSiLMVIssT2ZObYyl31aQ7SUIBtROa8fdM';
  const KANAELE = ['https://ntfy.adminforge.de', 'https://ntfy.hostux.net'].map(x => x + '/talapp-3f8b61d0c95e4a27');
  const e = new TextEncoder();
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const alsApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const apfel = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const kann = () => !!VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!crypto.subtle;
  let speicher, auswahl, an = false, bereit = false, sagt = '', arbeitet = false;

  const anmeldung = async () => (await navigator.serviceWorker.getRegistration('./'))?.pushManager.getSubscription();
  async function abonniere() {
    await navigator.serviceWorker.register('sw.js');
    const r = await navigator.serviceWorker.ready, s = await r.pushManager.getSubscription(), k = s?.options?.applicationServerKey;
    if (s && k && b64(k) !== VAPID) await s.unsubscribe(); else if (s) return s;
    return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: un(VAPID) });
  }
  /* Nur wer den geheimen Schlüssel hat, kann das lesen. Die Abgabestelle sieht nur Unlesbares */
  async function abgeben(sub, weg) {
    const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', e.encode(sub.endpoint)))].map(x => x.toString(16).padStart(2, '0')).join('');
    const alt = speicher.lies('post'), a = [...auswahl()].sort(), am = Date.now();
    if (!weg && alt?.id === id && String(alt.a) === String(a) && am - alt.am < 7 * 864e5) return;
    const kurve = { name: 'ECDH', namedCurve: 'P-256' }, ich = await crypto.subtle.generateKey(kurve, false, ['deriveBits']), box = await crypto.subtle.importKey('raw', un(BOX), kurve, false, []);
    const roh = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: box }, ich.privateKey, 256), 'HKDF', false, ['deriveKey']);
    const aes = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: e.encode('tal-app'), info: e.encode('geraet') }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const { endpoint, keys } = sub.toJSON(), n = crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: n }, aes, e.encode(JSON.stringify(weg ? { endpoint, am, weg: true } : { endpoint, am, keys, a })));
    const post = JSON.stringify({ id, k: b64(await crypto.subtle.exportKey('raw', ich.publicKey)), n: b64(n), c: b64(c) });
    for (const kanal of KANAELE) try { if ((await fetch(kanal, { method: 'POST', body: post })).ok) { speicher.merke('post', weg ? null : { id, am, a }); return; } } catch {}
    throw new Error('Nicht abgegeben');
  }
  async function ein() {
    if (await Notification.requestPermission() !== 'granted') return false;       // muss direkt nach dem Antippen kommen
    const s = await abonniere();
    try { await abgeben(s); } catch (x) { await s.unsubscribe(); throw x; }       // sonst stünde der Schalter auf an, und es käme nie etwas
    return an = true;
  }
  async function aus() {
    const s = await anmeldung(); an = false; if (!s) return;
    await abgeben(s, true).catch(() => {});       // klappt das nicht, fällt das Gerät beim nächsten Versand heraus
    await s.unsubscribe();
  }

  /* Nach einer geänderten Auswahl. Ohne Netz holt es der nächste Start nach */
  async function neueAuswahl() { if (an) try { const s = await anmeldung(); if (s) await abgeben(s); } catch {} }

  async function start(o) {
    ({ speicher, auswahl } = o);
    const marke = () => { if (!document.hidden) navigator.clearAppBadge?.().catch(() => {}); };
    if (alsApp()) { marke(); document.addEventListener('visibilitychange', marke); }
    navigator.serviceWorker?.addEventListener('message', x => { if (/^#[\w-]+$/.test(x.data?.ziel || '')) o.oeffne(x.data.ziel); });
    if (!kann()) return;
    try {
      let s = await anmeldung();
      if (s && b64(s.options?.applicationServerKey || un(VAPID)) !== VAPID) s = await abonniere();
      an = !!s && Notification.permission === 'granted';
      if (an) abgeben(s).catch(() => {});
    } catch {}
    bereit = true; zeichne();
  }

  const satz = () => sagt ? `<p class="sagt" role="status">${sagt}</p>` : '';
  /* Frage auf der Startseite: nur in der gespeicherten App und nur, bis jemand geantwortet hat */
  const frage = () => {
    if (!bereit || !alsApp()) return '';
    if (sagt) return `<section class="bescheid" aria-label="Mitteilungen">${satz()}</section>`;
    if (an || Notification.permission === 'denied' || speicher.lies('bescheid')) return '';
    return '<section class="bescheid" aria-label="Mitteilungen"><h3>Soll die App dir Bescheid sagen?</h3><p>Nur wenn es etwas Wichtiges zu deinen Anlagen gibt. Höchstens einmal am Tag, morgens gegen 8&nbsp;Uhr.</p><p>Dafür werden deine Auswahl und die Adresse deines Geräts verschlüsselt gespeichert, ohne Namen.</p><div><button type="button" data-post="ein" class="ja">Ja, gern</button><button type="button" data-post="nein">Nein, danke</button></div></section>';
  };
  const einstellung = () => {
    const kopf = '<div class="begriffe bescheid" id="mitteilungen"><h2>Mitteilungen</h2>';
    if (VAPID && apfel && !alsApp()) return kopf + '<p>Auf dem iPhone geht das nur, wenn die App auf dem Home-Bildschirm liegt. Wie das geht, steht gleich hier drunter. Öffne sie dann dort, wähl deine Anlagen noch einmal aus und schalte die Mitteilungen hier ein.</p></div>';
    if (!kann()) return '';
    if (Notification.permission === 'denied') return kopf + '<p>Mitteilungen sind in den Einstellungen deines Geräts oder Browsers ausgeschaltet. Dort kannst du sie für die Tal-App wieder erlauben.</p></div>';
    return kopf + `<label class="schalter"><span>Bescheid sagen, wenn es Wichtiges zu deinen Anlagen gibt</span><input type="checkbox" role="switch" data-post="schalter" ${an ? 'checked' : ''} ${bereit ? '' : 'disabled'}></label>${satz()}
      <p>Höchstens einmal am Tag, morgens gegen 8&nbsp;Uhr.</p>
      <p>Ist nichts wichtig für das, was du ausgewählt hast, kommt nichts.</p>
      <p><b>Das wird dafür gespeichert:</b> welche Anlagen du ausgewählt hast und die Adresse, über die dein Gerät Mitteilungen bekommt. Verschlüsselt und ohne Namen. Ohne Mitteilungen bleibt deine Auswahl nur auf deinem Gerät. Schaltest du sie aus, wird beides innerhalb eines Tages aus der Liste gelöscht.</p></div>`;
  };
  /* Beide Stellen stehen fest in der Seite und werden nur hier gefüllt. So bleibt alles andere unberührt */
  const TEIL = { frage, schalter: einstellung }, platz = t => `<div data-bescheid="${t}">${TEIL[t]()}</div>`;
  const zeichne = () => document.querySelectorAll('[data-bescheid]').forEach(x => {
    const dort = x.contains(document.activeElement); x.innerHTML = TEIL[x.dataset.bescheid](); if (dort) x.querySelector('input')?.focus({ preventScroll: true });
  });
  async function klick(el) {
    const was = el.dataset.post; if (arbeitet) return;
    if (was === 'nein') { speicher.merke('bescheid', 'nein'); sagt = ''; zeichne(); return; }
    arbeitet = true; el.disabled = true; sagt = '';
    try {
      if (was === 'schalter' && !el.checked) { await aus(); sagt = 'Mitteilungen sind aus.'; }
      else if (await ein()) sagt = 'Alles klar. Gibt es Wichtiges zu deinen Anlagen, hörst du morgens von der App.';
      else sagt = 'In Ordnung, dann bleibt es still.';
      speicher.merke('bescheid', an ? 'ja' : 'nein');
    } catch (x) { console.error(x); sagt = 'Das hat gerade nicht geklappt. Versuch es später noch einmal, unter „Wissen“.'; }
    arbeitet = false; zeichne();
    setTimeout(() => { sagt = ''; }, 6000);       // beim nächsten Zeichnen ist der Satz weg
  }
  document.addEventListener('click', x => { const b = x.target.closest('button[data-post]'); if (b) klick(b); });
  document.addEventListener('change', x => { if (x.target.dataset?.post === 'schalter') klick(x.target); });
  return { start, neueAuswahl, platz, gibtEs: !!VAPID };
})();
