// Service Worker: App-Dateien für den Offline-Start zwischenspeichern.
// Kartenkacheln werden NICHT von hier gespeichert (OSM-Nutzungsregeln:
// kein Vorab-Laden / Offline-Sammeln fremder Kacheln).
'use strict';

const VERSION = 'v2';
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

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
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
