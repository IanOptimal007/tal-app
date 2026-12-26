/* Nur für Mitteilungen. Speichert nichts und fängt keine Aufrufe ab, damit die Seite immer aktuell bleibt.
   Alle Geräte bekommen dieselbe Nachricht. Erst hier, auf dem Gerät, wird nachgesehen, ob sie zur eigenen Auswahl passt */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

/* Die Seite legt hier Kennungen und Themen der gewählten Anlagen ab (Post.auswahl), denn localStorage ist von hier aus nicht lesbar */
const auswahl = () => new Promise(gut => {
  const o = indexedDB.open('talapp-post', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('k');
  o.onerror = () => gut(null);
  o.onsuccess = () => {
    const db = o.result, fertig = w => { db.close(); gut(Array.isArray(w) && w.length ? w : null); };
    try { const r = db.transaction('k').objectStore('k').get('auswahl'); r.onsuccess = () => fertig(r.result); r.onerror = () => fertig(null); } catch { fertig(null); }
  };
});

/* w: das Wichtige von heute. t Titel, s ein Satz, z Ziel in der App, f Anlagen und Themen, die es betrifft */
function text(n, meine) {
  const w = Array.isArray(n.data?.w) ? n.data.w : [];
  if (!w.length || !meine) return { titel: n.title || 'Heute ist etwas wichtig', satz: n.body || 'Schau nach, ob es deine Anlagen betrifft.', ziel: '#heute' };
  const m = w.filter(x => x.f.some(k => meine.includes(k)));
  if (!m.length) return { titel: 'Nichts Wichtiges für deine Anlagen', satz: `„${w[0].t}“ betrifft deine Auswahl nicht direkt.`, ziel: '#heute' };
  return { titel: 'Wichtig für deine Anlagen', satz: (m[0].s || m[0].t) + (m.length > 1 ? ' In der App steht noch mehr Wichtiges.' : ''), ziel: m[0].z, marke: true };
}
self.addEventListener('push', e => e.waitUntil((async () => {
  // Neuere iPhones reichen die Mitteilung fertig herein (e.notification), alle anderen als Daten
  let n = e.notification; if (!n) try { n = e.data.json().notification; } catch {}
  const t = text(n || {}, await auswahl());
  if (t.marke) self.navigator.setAppBadge?.(1).catch(() => {});
  // Es muss immer etwas erscheinen, sonst schaltet das iPhone die Mitteilungen ab
  await self.registration.showNotification(t.titel, { body: t.satz, lang: 'de', icon: 'icon-192.png', tag: 'tal-app', data: { ziel: t.ziel } });
})()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ziel = /^#[\w-]+$/.test(e.notification.data?.ziel || '') ? e.notification.data.ziel : '#heute', da = self.registration.scope;
  e.waitUntil((async () => {
    // Unter derselben Adresse laufen andere Seiten: nur Fenster dieser App
    const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(x => x.url.startsWith(da));
    if (!c) return self.clients.openWindow(da + ziel);
    const f = await c.focus().catch(() => null); (f || c).postMessage({ ziel });
  })());
});
