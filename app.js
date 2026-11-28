// Pfälzerwald-Entdecker – Karte, Nebel, GPX-Import, Tourenliste
'use strict';

// Grober Rahmen um den Pfälzerwald (mit etwas Rand)
const PFAELZERWALD = L.latLngBounds([48.95, 7.35], [49.65, 8.25]);

// Keine harte Kartengrenze: die ließ auf hohen Handy-Bildschirmen die Karte
// immer in die Mitte zurückspringen.
const map = L.map('map', {
  minZoom: 7,
  maxZoom: 18,
});

// Letzte Ansicht merken, sonst Pfälzerwald zeigen
const ANSICHT_KEY = 'pwe-ansicht';
try {
  const a = JSON.parse(localStorage.getItem(ANSICHT_KEY));
  if (a && Number.isFinite(a.lat) && Number.isFinite(a.lng) && Number.isFinite(a.z)) map.setView([a.lat, a.lng], a.z);
  else map.fitBounds(PFAELZERWALD);
} catch (e) {
  map.fitBounds(PFAELZERWALD);
}
map.on('moveend', () => {
  const c = map.getCenter();
  try { localStorage.setItem(ANSICHT_KEY, JSON.stringify({ lat: c.lat, lng: c.lng, z: map.getZoom() })); } catch (e) { /* egal */ }
});

// ---------- Kartenebenen ----------
// Alle Kacheln nur normal beim Anschauen laden – kein Vorab-Laden / Massen-Download.
const OSM_ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>';
const CC_BY_SA = '<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>';

const basisKarten = {
  'Topo-Karte': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    subdomains: 'abc',
    maxNativeZoom: 17,
    maxZoom: 18,
    attribution: `Kartendaten: ${OSM_ATTR}, SRTM | Kartendarstellung: © <a href="https://opentopomap.org">OpenTopoMap</a> (${CC_BY_SA})`,
  }),
  'OSM-Karte': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: OSM_ATTR,
  }),
};

// Markierte Wanderwege über dem Nebel, damit man sieht, wohin Wege führen
map.createPane('wanderwege');
map.getPane('wanderwege').style.zIndex = 360;
map.getPane('wanderwege').style.pointerEvents = 'none';
const wanderwege = L.tileLayer('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', {
  pane: 'wanderwege',
  maxZoom: 18,
  opacity: 0.75,
  attribution: `Wanderwege: © <a href="https://hiking.waymarkedtrails.org">waymarkedtrails.org</a> (${CC_BY_SA})`,
});

const EBENEN_KEY = 'pwe-ebenen';
let ebenenWahl = { basis: 'Topo-Karte', wanderwege: true };
try { Object.assign(ebenenWahl, JSON.parse(localStorage.getItem(EBENEN_KEY)) || {}); } catch (e) { /* egal */ }
function ebenenMerken() {
  try { localStorage.setItem(EBENEN_KEY, JSON.stringify(ebenenWahl)); } catch (e) { /* egal */ }
}
(basisKarten[ebenenWahl.basis] || basisKarten['Topo-Karte']).addTo(map);
if (ebenenWahl.wanderwege) wanderwege.addTo(map);

const ebenenSchalter = L.control.layers(basisKarten, { 'Markierte Wanderwege': wanderwege }, { position: 'topright' }).addTo(map);
map.on('baselayerchange', e => { ebenenWahl.basis = e.name; ebenenMerken(); });
map.on('overlayadd overlayremove', e => {
  if (e.layer === wanderwege) { ebenenWahl.wanderwege = e.type === 'overlayadd'; ebenenMerken(); }
});

L.control.scale({ imperial: false }).addTo(map);
map.attributionControl.setPrefix(false);

createOrte(map, ebenenSchalter);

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

const standort = createStandort(map, melden);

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
  nebelZeichnen();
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
      t.hoehenmeterAuf != null ? `${t.hoehenmeterAuf} Hm` : null,
      t.dauerS ? dauerText(t.dauerS) : null].filter(Boolean).join(' · ');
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
  statistikAnzeigen();
}

function panelZeigen(an) {
  if (an) { statistikZeigen(false); document.dispatchEvent(new CustomEvent('panels-schliessen')); }
  el.panel.hidden = !an;
  el.tourenKnopf.setAttribute('aria-expanded', String(an));
}

// ---------- Statistik ----------
const st = {
  panel: document.getElementById('statistik-panel'),
  knopf: document.getElementById('statistik-knopf'),
  zu: document.getElementById('statistik-zu'),
  segment: document.querySelectorAll('.segment button'),
  titel: document.getElementById('st-titel'),
  km: document.getElementById('st-km'),
  hm: document.getElementById('st-hm'),
  zeit: document.getElementById('st-zeit'),
  schritte: document.getElementById('st-schritte'),
  anzahl: document.getElementById('st-anzahl'),
  balken: document.getElementById('st-balken'),
  tabelle: document.getElementById('st-tabelle'),
  leer: document.getElementById('st-leer'),
  schrittRegler: document.getElementById('schrittlaenge'),
  schrittWert: document.getElementById('schritt-wert'),
};

const SCHRITT_KEY = 'pwe-schrittlaenge';
let stArt = 'woche';
let stAuswahl = null; // key des gewählten Zeitraums (null = aktueller)

function schrittlaenge() {
  try {
    const v = parseInt(localStorage.getItem(SCHRITT_KEY), 10);
    if (v >= 50 && v <= 130) return v;
  } catch (e) { /* kein Speicher */ }
  return 75;
}

const zahl = n => n.toLocaleString('de-DE');

function kachelnFuellen(p) {
  st.titel.textContent = p.lang;
  st.km.textContent = km(p.laengeM);
  st.hm.textContent = `${zahl(p.hoehenmeterAuf)} m`;
  st.zeit.textContent = dauerText(p.dauerS);
  st.schritte.textContent = zahl(schritteSchaetzen(p.laengeM, schrittlaenge()));
  st.anzahl.textContent = zahl(p.anzahl);
}

function statistikAnzeigen() {
  if (st.panel.hidden) return;
  const anzahlBalken = { tag: 14, woche: 12, monat: 12, jahr: 5 }[stArt];
  // Live-Spuren nur für den Nebel, nicht für die Statistik (die echte Aufzeichnung kommt von der Uhr)
  const { perioden, gesamt } = statistik(touren.filter(t => !t.live), stArt, anzahlBalken);
  const auswahl = perioden.find(p => p.key === stAuswahl) || perioden[0];
  kachelnFuellen(auswahl);

  // Balken: älteste links, neueste rechts
  const sichtbar = perioden.slice(0, anzahlBalken).reverse();
  const max = Math.max(1, ...sichtbar.map(p => p.laengeM));
  st.balken.replaceChildren(...sichtbar.map(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'balken-spalte' + (p.key === auswahl.key ? ' gewaehlt' : '');
    b.title = `${p.lang}: ${km(p.laengeM)}`;
    b.setAttribute('aria-label', `${p.lang}: ${km(p.laengeM)}`);
    b.setAttribute('aria-pressed', String(p.key === auswahl.key));
    const saeule = document.createElement('span');
    saeule.className = 'saeule';
    saeule.style.height = p.laengeM ? `${Math.max(3, (p.laengeM / max) * 100)}%` : '0';
    const wert = document.createElement('span');
    wert.className = 'balken-wert';
    wert.textContent = p.laengeM && p.key === auswahl.key ? (p.laengeM / 1000).toFixed(1) : '';
    const flaeche = document.createElement('span');
    flaeche.className = 'balken-flaeche';
    flaeche.append(wert, saeule);
    const label = document.createElement('span');
    label.className = 'balken-label';
    label.textContent = p.kurz;
    b.append(flaeche, label);
    b.addEventListener('click', () => { stAuswahl = p.key; statistikAnzeigen(); });
    return b;
  }));

  // Tabelle: nur Zeiträume mit Touren + Gesamt
  const mitTouren = perioden.filter(p => p.anzahl > 0);
  const zeile = (p, gesamtZeile) => {
    const tr = document.createElement('tr');
    if (gesamtZeile) tr.className = 'gesamt';
    else if (p.key === auswahl.key) tr.className = 'gewaehlt';
    for (const text of [gesamtZeile ? 'Gesamt' : p.lang, (p.laengeM / 1000).toFixed(1),
      zahl(p.hoehenmeterAuf), dauerText(p.dauerS), zahl(p.anzahl)]) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.append(td);
    }
    if (!gesamtZeile) tr.addEventListener('click', () => { stAuswahl = p.key; statistikAnzeigen(); });
    return tr;
  };
  st.tabelle.replaceChildren(...mitTouren.map(p => zeile(p, false)),
    ...(touren.length ? [zeile(gesamt, true)] : []));
  st.leer.hidden = touren.length > 0;
}

function statistikZeigen(an) {
  if (an) { panelZeigen(false); document.dispatchEvent(new CustomEvent('panels-schliessen')); }
  st.panel.hidden = !an;
  st.knopf.setAttribute('aria-expanded', String(an));
  if (an) statistikAnzeigen();
}

st.knopf.addEventListener('click', () => statistikZeigen(st.panel.hidden));
st.zu.addEventListener('click', () => statistikZeigen(false));
st.segment.forEach(b => b.addEventListener('click', () => {
  stArt = b.dataset.art;
  stAuswahl = null;
  st.segment.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  statistikAnzeigen();
}));
st.schrittRegler.value = schrittlaenge();
st.schrittWert.textContent = st.schrittRegler.value + ' cm';
st.schrittRegler.addEventListener('input', () => {
  st.schrittWert.textContent = st.schrittRegler.value + ' cm';
  try { localStorage.setItem(SCHRITT_KEY, st.schrittRegler.value); } catch (e) { /* egal */ }
  statistikAnzeigen();
});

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

// ---------- Über „Teilen“ empfangene Dateien ----------
async function geteilteImportieren() {
  const param = new URLSearchParams(location.search).get('geteilt');
  if (!param) return;
  history.replaceState(null, '', location.pathname); // Parameter aus der Adresse entfernen
  if (param === 'fehler') { melden('Geteilte Datei konnte nicht angenommen werden.'); return; }
  if (!('caches' in window)) return;
  const ablage = await caches.open('pwe-geteilt');
  const eintraege = await ablage.keys();
  const dateien = [];
  for (const req of eintraege) {
    const antwort = await ablage.match(req);
    const name = decodeURIComponent(antwort.headers.get('x-dateiname') || 'geteilt.gpx');
    dateien.push(new File([await antwort.blob()], name));
    await ablage.delete(req);
  }
  if (dateien.length) await dateienImportieren(dateien);
  else melden('Keine Datei empfangen.');
}

// ---------- Backup ----------
const BACKUP_KEY = 'pwe-letztes-backup';
const bk = {
  speichern: document.getElementById('backup-speichern'),
  laden: document.getElementById('backup-datei'),
  info: document.getElementById('backup-info'),
};

function backupInfoZeigen() {
  let letztes = null;
  try { letztes = localStorage.getItem(BACKUP_KEY); } catch (e) { /* egal */ }
  bk.info.textContent = letztes
    ? `Letztes Backup: ${datumText(letztes)}`
    : 'Noch kein Backup gespeichert.';
}

function heuteText() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function backupSpeichern() {
  const daten = {
    app: 'pfaelzerwald-entdecker',
    format: 1,
    exportiertAm: new Date().toISOString(),
    einstellungen: { radiusM: radiusLaden(), schrittlaengeCm: schrittlaenge() },
    touren: await Touren.alle(),
    routen: await Routen.alle(),
  };
  const blob = new Blob([JSON.stringify(daten)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pfaelzerwald-backup-${heuteText()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  try { localStorage.setItem(BACKUP_KEY, daten.exportiertAm); } catch (e) { /* egal */ }
  backupInfoZeigen();
  melden(`Backup mit ${daten.touren.length} Touren und ${daten.routen.length} Routen gespeichert (Ordner „Downloads“).`);
}

function istTour(t) {
  return t && typeof t.id === 'string' && Array.isArray(t.punkte) && t.punkte.length >= 2 &&
    t.punkte.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) &&
    Number.isFinite(t.laengeM);
}

async function backupLaden(datei) {
  let daten;
  try {
    daten = JSON.parse(await datei.text());
  } catch (e) {
    melden('Das ist keine Backup-Datei.');
    return;
  }
  if (!daten || daten.app !== 'pfaelzerwald-entdecker' || !Array.isArray(daten.touren)) {
    melden('Das ist keine Backup-Datei vom Pfälzerwald-Entdecker.');
    return;
  }
  // Zusammenführen: vorhandene Touren bleiben, nur neue kommen dazu
  let neu = 0, vorhanden = 0, kaputt = 0;
  for (const t of daten.touren) {
    if (!istTour(t)) { kaputt++; continue; }
    if (touren.some(x => x.id === t.id) || istDoppelt(t)) { vorhanden++; continue; }
    const tour = {
      id: t.id, name: String(t.name || 'Tour'), datum: t.datum || null, punkte: t.punkte,
      laengeM: t.laengeM, hoehenmeterAuf: t.hoehenmeterAuf ?? null, dauerS: t.dauerS ?? null,
      importiertAm: t.importiertAm || new Date().toISOString(),
    };
    await Touren.speichern(tour);
    touren.push(tour);
    neu++;
  }
  // Geplante Routen (ab Backup-Format mit „routen“)
  let neueRouten = 0;
  if (Array.isArray(daten.routen)) {
    const vorhandeneRouten = new Set((await Routen.alle()).map(r => r.id));
    for (const r of daten.routen) {
      const ok = r && typeof r.id === 'string' && Array.isArray(r.coords) && r.coords.length >= 2 &&
        Array.isArray(r.punkte) && Number.isFinite(r.laengeM);
      if (!ok || vorhandeneRouten.has(r.id)) continue;
      await Routen.speichern({
        id: r.id, name: String(r.name || 'Route'), erstellt: String(r.erstellt || new Date().toISOString()),
        punkte: r.punkte, coords: r.coords, laengeM: r.laengeM,
        aufM: r.aufM || 0, abM: r.abM || 0, dauerS: r.dauerS || 0,
      });
      neueRouten++;
    }
  }
  anzeigen();
  const teile = [`${neu} ${neu === 1 ? 'Tour' : 'Touren'} übernommen`];
  if (neueRouten) teile.push(`${neueRouten} ${neueRouten === 1 ? 'Route' : 'Routen'} übernommen`);
  if (vorhanden) teile.push(`${vorhanden} schon vorhanden`);
  if (kaputt) teile.push(`${kaputt} fehlerhaft übersprungen`);
  melden(teile.join(' · '));
}

bk.speichern.addEventListener('click', () => backupSpeichern().catch(e => melden('Backup-Fehler: ' + e.message)));
bk.laden.addEventListener('change', async () => {
  const datei = bk.laden.files[0];
  bk.laden.value = '';
  if (datei) await backupLaden(datei);
});
backupInfoZeigen();

// ---------- Planer ----------
document.addEventListener('panels-schliessen', () => {
  if (!el.panel.hidden) panelZeigen(false);
  if (!st.panel.hidden) statistikZeigen(false);
});
// ---------- Live aufdecken ----------
var liveAktuell = null; // var: wird evtl. vor dieser Zeile von anzeigen() gelesen
function nebelZeichnen() {
  const strecken = touren.map(t => t.punkte);
  if (liveAktuell && liveAktuell.punkte.length >= 2 && !touren.includes(liveAktuell)) strecken.push(liveAktuell.punkte);
  fog.setStrecken(strecken);
}
const live = createLive(map, {
  melden,
  standort,
  beiAenderung(laufend, fertig) {
    liveAktuell = laufend;
    if (fertig && !touren.some(t => t.id === fertig.id)) touren.push(fertig);
    if (fertig || laufend === null) anzeigen();
    else nebelZeichnen();
  },
});

createPlaner(map, { melden, standort, live });

// ---------- Start ----------
Touren.alle()
  .then(liste => { touren = liste; anzeigen(); })
  .then(geteilteImportieren)
  .catch(e => melden('Fehler: ' + e.message));
