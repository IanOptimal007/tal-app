/* Nur für Mitteilungen. Speichert nichts und fängt keine Aufrufe ab, damit die Seite immer aktuell bleibt.
   Neuere iPhones zeigen die Mitteilung selbst an, ohne diese Datei. Alle anderen Geräte brauchen sie */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let n = {}; try { n = e.data.json().notification || {}; } catch {}
  self.navigator.setAppBadge?.(1).catch(() => {});
  let ziel = ''; try { ziel = new URL(n.navigate).hash; } catch {}
  e.waitUntil(self.registration.showNotification(n.title || 'Wichtig für deine Anlagen', { body: n.body || 'Schau kurz in die App.', lang: 'de', icon: 'icon-192.png', tag: 'tal-app', data: { ziel } }));
});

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
