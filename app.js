// Pfälzerwald-Entdecker – Schritt 1: Karte anzeigen
'use strict';

// Grober Rahmen um den Pfälzerwald (mit etwas Rand)
const PFAELZERWALD = L.latLngBounds([48.95, 7.35], [49.65, 8.25]);

const map = L.map('map', {
  maxBounds: PFAELZERWALD.pad(0.3),
  minZoom: 9,
  maxZoom: 18,
});

map.fitBounds(PFAELZERWALD);

// OSM-Standardkacheln – nur normales Anschauen, kein Vorab-Laden
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>',
}).addTo(map);

L.control.scale({ imperial: false }).addTo(map);

// Nebel + erfundene Test-Strecke
const fog = createFog(map, { radiusM: 75 });
fog.addStrecke(TEST_STRECKE);
