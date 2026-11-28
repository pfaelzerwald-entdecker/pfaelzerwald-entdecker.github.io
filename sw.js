// Service Worker: App-Dateien für den Offline-Start zwischenspeichern.
// Kartenkacheln werden NICHT von hier gespeichert (OSM-Nutzungsregeln:
// kein Vorab-Laden / Offline-Sammeln fremder Kacheln).
'use strict';

const VERSION = 'v7';
const CACHE = `pwe-app-${VERSION}`;

const APP_DATEIEN = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'fog.js',
  'gpx.js',
  'db.js',
  'stats.js',
  'standort.js',
  'orte.js',
  'planer.js',
  'live.js',
  'data/orte.json',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'vendor/leaflet/leaflet.js',
  'vendor/leaflet/leaflet.css',
  'vendor/leaflet/images/layers.png',
  'vendor/leaflet/images/layers-2x.png',
  'vendor/leaflet/images/marker-icon.png',
  'vendor/leaflet/images/marker-icon-2x.png',
  'vendor/leaflet/images/marker-shadow.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(APP_DATEIEN)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('pwe-app-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Android „Teilen“ → App: Dateien kurz ablegen, dann App öffnen.
// Die App holt sie dort ab, importiert sie und löscht die Ablage wieder.
const SHARE_CACHE = 'pwe-geteilt';

async function geteiltAnnehmen(req) {
  const daten = await req.formData();
  const dateien = daten.getAll('gpx').filter(f => f && typeof f !== 'string');
  const ablage = await caches.open(SHARE_CACHE);
  let i = 0;
  for (const f of dateien) {
    await ablage.put(`geteilt/${Date.now()}-${i++}`, new Response(f, {
      headers: { 'x-dateiname': encodeURIComponent(f.name || 'geteilt.gpx') },
    }));
  }
  return Response.redirect('./?geteilt=1', 303);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/share-target')) {
    event.respondWith(geteiltAnnehmen(req).catch(() => Response.redirect('./?geteilt=fehler', 303)));
    return;
  }
  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return; // fremde Server (Kacheln) normal laden

  // Erst Netz (damit Updates ankommen), bei Offline aus dem Zwischenspeicher
  event.respondWith(
    fetch(req)
      .then(antwort => {
        if (antwort.ok) {
          const kopie = antwort.clone();
          caches.open(CACHE).then(c => c.put(req, kopie));
        }
        return antwort;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then(treffer => treffer || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
        .then(treffer => treffer || new Response('Offline', { status: 503 })))
  );
});
