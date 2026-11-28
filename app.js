// Pfälzerwald-Entdecker – Karte, Nebel, GPX-Import, Tourenliste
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

// Breite des aufgedeckten Streifens je Wegseite (Meter), im Browser gemerkt
const RADIUS_KEY = 'pwe-radius';
function radiusLaden() {
  try {
    const v = parseInt(localStorage.getItem(RADIUS_KEY), 10);
    if (v >= 10 && v <= 100) return v;
  } catch (e) { /* kein Speicher verfügbar */ }
  return 30;
}
function radiusMerken(v) {
  try { localStorage.setItem(RADIUS_KEY, String(v)); } catch (e) { /* egal */ }
}

const fog = createFog(map, { radiusM: radiusLaden() });

// ---------- Elemente ----------
const el = {
  datei: document.getElementById('gpx-datei'),
  tourenKnopf: document.getElementById('touren-knopf'),
  panel: document.getElementById('touren-panel'),
  panelZu: document.getElementById('panel-zu'),
  liste: document.getElementById('touren-liste'),
  leer: document.getElementById('touren-leer'),
  meldung: document.getElementById('meldung'),
  radius: document.getElementById('radius'),
  radiusWert: document.getElementById('radius-wert'),
};

el.radius.value = radiusLaden();
el.radiusWert.textContent = el.radius.value + ' m';
el.radius.addEventListener('input', () => {
  const v = parseInt(el.radius.value, 10);
  el.radiusWert.textContent = v + ' m';
  fog.setRadius(v);
  radiusMerken(v);
});

let touren = [];

// ---------- Hilfen ----------
function km(m) {
  return (m / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
}

function datumText(iso) {
  if (!iso) return 'ohne Datum';
  return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

let meldungTimer = null;
function melden(text) {
  el.meldung.textContent = text;
  el.meldung.hidden = false;
  clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => { el.meldung.hidden = true; }, 4000);
}

function neueId() {
  return (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random().toString(16).slice(2);
}

// ---------- Anzeige ----------
function anzeigen() {
  touren.sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
  fog.setStrecken(touren.map(t => t.punkte));
  el.tourenKnopf.textContent = `Touren (${touren.length})`;
  el.leer.hidden = touren.length > 0;

  el.liste.replaceChildren(...touren.map(t => {
    const li = document.createElement('li');

    const info = document.createElement('button');
    info.type = 'button';
    info.className = 'tour-info';
    const name = document.createElement('strong');
    name.textContent = t.name;
    const details = document.createElement('span');
    details.textContent = [datumText(t.datum), km(t.laengeM),
      t.hoehenmeterAuf != null ? `${t.hoehenmeterAuf} Hm` : null].filter(Boolean).join(' · ');
    info.append(name, details);
    info.addEventListener('click', () => {
      map.fitBounds(L.latLngBounds(t.punkte), { padding: [30, 30] });
      panelZeigen(false);
    });

    const weg = document.createElement('button');
    weg.type = 'button';
    weg.className = 'knopf-klein';
    weg.textContent = 'Löschen';
    weg.setAttribute('aria-label', `${t.name} löschen`);
    weg.addEventListener('click', async () => {
      if (!confirm(`Tour „${t.name}“ wirklich löschen?`)) return;
      await Touren.loeschen(t.id);
      touren = touren.filter(x => x.id !== t.id);
      anzeigen();
      melden('Tour gelöscht.');
    });

    li.append(info, weg);
    return li;
  }));
}

function panelZeigen(an) {
  el.panel.hidden = !an;
  el.tourenKnopf.setAttribute('aria-expanded', String(an));
}

// ---------- Import ----------
function istDoppelt(neu) {
  return touren.some(t => t.datum === neu.datum && Math.abs(t.laengeM - neu.laengeM) < 50);
}

async function dateienImportieren(dateien) {
  let ok = 0, doppelt = 0;
  const fehler = [];
  let letzte = null;
  for (const datei of dateien) {
    try {
      const tour = parseGpx(await datei.text(), datei.name);
      if (istDoppelt(tour)) { doppelt++; continue; }
      tour.id = neueId();
      tour.importiertAm = new Date().toISOString();
      await Touren.speichern(tour);
      touren.push(tour);
      letzte = tour;
      ok++;
    } catch (e) {
      fehler.push(`${datei.name}: ${e.message}`);
    }
  }
  anzeigen();
  if (letzte) map.fitBounds(L.latLngBounds(letzte.punkte), { padding: [30, 30] });

  const teile = [];
  if (ok) teile.push(`${ok} Tour${ok === 1 ? '' : 'en'} importiert`);
  if (doppelt) teile.push(`${doppelt} schon vorhanden`);
  if (fehler.length) teile.push(`Fehler – ${fehler.join('; ')}`);
  melden(teile.join(' · ') || 'Nichts importiert.');
}

// ---------- Ereignisse ----------
el.datei.addEventListener('change', async () => {
  const dateien = [...el.datei.files];
  el.datei.value = '';
  if (dateien.length) await dateienImportieren(dateien);
});
el.tourenKnopf.addEventListener('click', () => panelZeigen(el.panel.hidden));
el.panelZu.addEventListener('click', () => panelZeigen(false));

// ---------- Offline-Fähigkeit ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service Worker:', e));
  });
}

// ---------- Start ----------
Touren.alle()
  .then(liste => { touren = liste; anzeigen(); })
  .catch(e => melden('Datenbank-Fehler: ' + e.message));
