// Routen planen (BRouter), Höhenprofil, speichern, GPX an die Uhr, Navigation.
// Routing braucht Internet: die Wegpunkte gehen an brouter.de (Server-Logs ca. 2 Wochen).
'use strict';

const BROUTER_URL = 'https://brouter.de/brouter';
const BROUTER_PROFIL = 'hiking-mountain';
const ABWEICHUNG_M = 40; // ab hier gilt man als „vom Weg ab“

// Gehzeit nach DIN 33466: 4 km/h waagrecht, 300 Hm/h hoch, 500 Hm/h runter
function gehzeitS(laengeM, aufM, abM) {
  const horizontal = laengeM / 4000;
  const vertikal = aufM / 300 + abM / 500;
  return Math.round((Math.max(horizontal, vertikal) + Math.min(horizontal, vertikal) / 2) * 3600);
}

// Höhenmeter mit 3-m-Schwelle gegen Rauschen
function hoehenmeter(hoehen) {
  let auf = 0, ab = 0;
  const h = hoehen.filter(Number.isFinite);
  if (h.length < 2) return { auf: 0, ab: 0 };
  let basis = h[0];
  for (const x of h) {
    if (x - basis >= 3) { auf += x - basis; basis = x; }
    else if (basis - x >= 3) { ab += basis - x; basis = x; }
  }
  return { auf: Math.round(auf), ab: Math.round(ab) };
}

function routeGpx(route) {
  const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
  const pkte = route.coords.map(([lat, lon, ele]) =>
    `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}">${Number.isFinite(ele) ? `<ele>${ele.toFixed(1)}</ele>` : ''}</trkpt>`).join('\n      ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Pfaelzerwald-Entdecker" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(route.name)}</name></metadata>
  <trk>
    <name>${esc(route.name)}</name>
    <trkseg>
      ${pkte}
    </trkseg>
  </trk>
</gpx>
`;
}

function dateiname(name) {
  return (name || 'route').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'route';
}

function createPlaner(map, { melden, standort, live }) {
  const $ = id => document.getElementById(id);
  const ui = {
    knopf: $('planer-knopf'),
    panel: $('planer-panel'),
    zu: $('planer-zu'),
    hinweis: $('planer-hinweis'),
    werte: $('planer-werte'),
    km: $('pl-km'), auf: $('pl-auf'), ab: $('pl-ab'), zeit: $('pl-zeit'),
    profil: $('pl-profil'),
    profilInfo: $('pl-profil-info'),
    zurueck: $('pl-zurueck'), rund: $('pl-rund'), neu: $('pl-neu'),
    speichern: $('pl-speichern'), gpx: $('pl-gpx'), nav: $('pl-nav'),
    liste: $('pl-liste'), anzahl: $('pl-anzahl'),
    navLeiste: $('nav-leiste'), navText: $('nav-text'), navEnde: $('nav-ende'),
  };

  let aktiv = false;
  let punkte = [];          // Wegpunkte (L.LatLng)
  let marker = [];          // L.marker je Wegpunkt
  let route = null;         // { coords:[[lat,lon,ele]], laengeM, aufM, abM, dauerS, kumM:[] }
  let name = null;          // Name, falls geladen/gespeichert
  let routeId = null;
  let abbruch = null;
  const linie = L.polyline([], { color: '#1a4fd6', weight: 5, opacity: 0.85 });
  const linieRand = L.polyline([], { color: '#fff', weight: 9, opacity: 0.8 });
  const profilPunkt = L.circleMarker([0, 0], { radius: 7, color: '#fff', weight: 2, fillColor: '#1a4fd6', fillOpacity: 1, interactive: false });

  // ---------- Wegpunkte ----------
  function punktIcon(i, n) {
    const art = i === 0 ? 'start' : (i === n - 1 ? 'ziel' : 'zwischen');
    return L.divIcon({ className: `wegpunkt wegpunkt-${art}`, html: `<span>${i === 0 ? 'S' : (i === n - 1 ? 'Z' : i)}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
  }

  function markerNeuZeichnen() {
    marker.forEach(m => map.removeLayer(m));
    marker = punkte.map((p, i) => {
      const m = L.marker(p, { icon: punktIcon(i, punkte.length), draggable: true, keyboard: false, zIndexOffset: 1000 });
      m.on('dragend', () => { punkte[i] = m.getLatLng(); berechnen(); });
      m.on('click', () => {
        // Antippen eines Zwischenpunkts entfernt ihn
        if (punkte.length > 2 || i === punkte.length - 1) { punkte.splice(i, 1); markerNeuZeichnen(); berechnen(); }
      });
      return m.addTo(map);
    });
  }

  function punktDazu(e) {
    if (!aktiv || navigation) return;
    punkte.push(e.latlng);
    markerNeuZeichnen();
    berechnen();
  }

  // ---------- Route berechnen ----------
  async function berechnen() {
    name = null; routeId = null;
    if (abbruch) abbruch.abort();
    if (punkte.length < 2) { route = null; anzeigen(); return; }
    abbruch = new AbortController();
    const lonlats = punkte.map(p => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join('|');
    const url = `${BROUTER_URL}?lonlats=${encodeURIComponent(lonlats)}&profile=${BROUTER_PROFIL}&alternativeidx=0&format=geojson`;
    ui.hinweis.textContent = 'Route wird berechnet …';
    ui.hinweis.hidden = false;
    try {
      const antwort = await fetch(url, { signal: abbruch.signal });
      if (!antwort.ok) throw new Error((await antwort.text()).slice(0, 120) || `Fehler ${antwort.status}`);
      const geo = await antwort.json();
      const f = geo.features && geo.features[0];
      if (!f) throw new Error('Keine Route gefunden');
      const coords = f.geometry.coordinates.map(([lon, lat, ele]) => [lat, lon, Number.isFinite(ele) ? ele : NaN]);
      route = routeAus(coords);
      anzeigen();
    } catch (e) {
      if (e.name === 'AbortError') return;
      route = null;
      anzeigen();
      melden(navigator.onLine ? `Route nicht berechenbar: ${e.message}` : 'Kein Internet – Routen planen braucht eine Verbindung.');
    }
  }

  function routeAus(coords) {
    const kumM = [0];
    for (let i = 1; i < coords.length; i++) kumM.push(kumM[i - 1] + abstandM(coords[i - 1], coords[i]));
    const laengeM = Math.round(kumM[kumM.length - 1] || 0);
    const { auf, ab } = hoehenmeter(coords.map(c => c[2]));
    return { coords, kumM, laengeM, aufM: auf, abM: ab, dauerS: gehzeitS(laengeM, auf, ab) };
  }

  // ---------- Anzeige ----------
  function anzeigen() {
    ui.hinweis.hidden = !!route;
    if (!route) ui.hinweis.textContent = punkte.length ? 'Tippe einen weiteren Punkt auf die Karte.' : 'Tippe auf die Karte, um den Startpunkt zu setzen.';
    ui.werte.hidden = !route;
    const latlngs = route ? route.coords.map(c => [c[0], c[1]]) : [];
    linie.setLatLngs(latlngs);
    linieRand.setLatLngs(latlngs);
    if (route) {
      if (!map.hasLayer(linieRand)) { linieRand.addTo(map); linie.addTo(map); }
      ui.km.textContent = km(route.laengeM);
      ui.auf.textContent = `${route.aufM} m`;
      ui.ab.textContent = `${route.abM} m`;
      ui.zeit.textContent = dauerText(route.dauerS);
      profilZeichnen();
    } else {
      map.removeLayer(linie); map.removeLayer(linieRand);
    }
    for (const b of [ui.speichern, ui.gpx, ui.nav]) b.disabled = !route;
    ui.zurueck.disabled = !punkte.length;
    ui.rund.disabled = punkte.length < 2;
    ui.neu.disabled = !punkte.length && !route;
  }

  // ---------- Höhenprofil ----------
  const PW = 300, PH = 80;
  function profilZeichnen() {
    const hoehen = route.coords.map(c => c[2]);
    const gueltig = hoehen.filter(Number.isFinite);
    if (gueltig.length < 2) { ui.profil.innerHTML = ''; ui.profilInfo.textContent = 'Keine Höhendaten.'; return; }
    const min = Math.min(...gueltig), max = Math.max(...gueltig);
    const spanne = Math.max(20, max - min);
    const gesamt = route.laengeM || 1;
    const x = d => (d / gesamt) * PW;
    const y = h => PH - 4 - ((h - min) / spanne) * (PH - 12);
    let pfad = '';
    route.coords.forEach((c, i) => {
      if (!Number.isFinite(c[2])) return;
      pfad += `${pfad ? 'L' : 'M'}${x(route.kumM[i]).toFixed(1)},${y(c[2]).toFixed(1)}`;
    });
    ui.profil.innerHTML =
      `<svg viewBox="0 0 ${PW} ${PH}" preserveAspectRatio="none" aria-hidden="true">` +
      `<path d="${pfad}L${PW},${PH}L0,${PH}Z" class="profil-flaeche"/>` +
      `<path d="${pfad}" class="profil-linie" vector-effect="non-scaling-stroke"/>` +
      `</svg><div class="profil-cursor" hidden></div>` +
      `<span class="profil-max">${Math.round(max)} m</span><span class="profil-min">${Math.round(min)} m</span>`;
    ui.profilInfo.textContent = 'Profil antippen oder darüberfahren für Details.';
  }

  function profilZeigen(ev) {
    if (!route) return;
    const r = ui.profil.getBoundingClientRect();
    const anteil = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    const d = anteil * route.laengeM;
    let i = route.kumM.findIndex(k => k >= d);
    if (i < 0) i = route.coords.length - 1;
    const c = route.coords[i];
    const cursor = ui.profil.querySelector('.profil-cursor');
    if (cursor) { cursor.hidden = false; cursor.style.left = `${anteil * 100}%`; }
    ui.profilInfo.textContent = `bei ${km(route.kumM[i])} · ${Number.isFinite(c[2]) ? Math.round(c[2]) + ' m Höhe' : 'Höhe unbekannt'}`;
    profilPunkt.setLatLng([c[0], c[1]]);
    if (!map.hasLayer(profilPunkt)) profilPunkt.addTo(map);
  }
  function profilVerlassen() {
    const cursor = ui.profil.querySelector('.profil-cursor');
    if (cursor) cursor.hidden = true;
    map.removeLayer(profilPunkt);
  }
  ui.profil.addEventListener('pointermove', profilZeigen);
  ui.profil.addEventListener('pointerdown', profilZeigen);
  ui.profil.addEventListener('pointerleave', profilVerlassen);

  // ---------- Panel ----------
  function zeigen(an) {
    aktiv = an;
    ui.panel.hidden = !an;
    ui.knopf.setAttribute('aria-expanded', String(an));
    map.getContainer().classList.toggle('planen', an);
    if (an) { listeAnzeigen(); anzeigen(); }
  }

  ui.knopf.addEventListener('click', () => {
    if (!aktiv) document.dispatchEvent(new CustomEvent('panels-schliessen'));
    zeigen(!aktiv);
  });
  ui.zu.addEventListener('click', () => zeigen(false));
  document.addEventListener('panels-schliessen', () => { if (aktiv && !navigation) zeigen(false); });
  map.on('click', punktDazu);

  ui.zurueck.addEventListener('click', () => { punkte.pop(); markerNeuZeichnen(); berechnen(); });
  ui.rund.addEventListener('click', () => { punkte.push(punkte[0]); markerNeuZeichnen(); berechnen(); });
  ui.neu.addEventListener('click', () => {
    punkte = []; markerNeuZeichnen(); route = null; name = null; routeId = null; anzeigen();
  });

  // ---------- Speichern / Laden ----------
  async function listeAnzeigen() {
    const alle = (await Routen.alle()).sort((a, b) => b.erstellt.localeCompare(a.erstellt));
    ui.anzahl.textContent = alle.length;
    ui.liste.replaceChildren(...alle.map(r => {
      const li = document.createElement('li');
      const info = document.createElement('button');
      info.type = 'button';
      info.className = 'tour-info';
      const n = document.createElement('strong');
      n.textContent = r.name;
      const d = document.createElement('span');
      d.textContent = `${km(r.laengeM)} · ↑ ${r.aufM} m · ${dauerText(r.dauerS)}`;
      info.append(n, d);
      info.addEventListener('click', () => laden(r));
      const weg = document.createElement('button');
      weg.type = 'button';
      weg.className = 'knopf-klein';
      weg.textContent = 'Löschen';
      weg.addEventListener('click', async () => {
        if (!confirm(`Route „${r.name}“ löschen?`)) return;
        await Routen.loeschen(r.id);
        listeAnzeigen();
      });
      li.append(info, weg);
      return li;
    }));
  }

  function laden(r) {
    if (abbruch) abbruch.abort();
    punkte = r.punkte.map(p => L.latLng(p[0], p[1]));
    markerNeuZeichnen();
    route = routeAus(r.coords);
    name = r.name; routeId = r.id;
    anzeigen();
    map.fitBounds(linie.getBounds(), { padding: [30, 30] });
  }

  ui.speichern.addEventListener('click', async () => {
    if (!route) return;
    const vorschlag = name || `Route ${new Date().toLocaleDateString('de-DE')} (${km(route.laengeM)})`;
    const eingabe = prompt('Name der Route:', vorschlag);
    if (eingabe === null) return;
    name = eingabe.trim() || vorschlag;
    routeId = routeId || neueId();
    await Routen.speichern({
      id: routeId, name, erstellt: new Date().toISOString(),
      punkte: punkte.map(p => [p.lat, p.lng]),
      coords: route.coords.map(c => [c[0], c[1], Number.isFinite(c[2]) ? Math.round(c[2] * 10) / 10 : null]),
      laengeM: route.laengeM, aufM: route.aufM, abM: route.abM, dauerS: route.dauerS,
    });
    melden('Route gespeichert.');
    listeAnzeigen();
  });

  // ---------- GPX an die Uhr ----------
  ui.gpx.addEventListener('click', async () => {
    if (!route) return;
    const r = { ...route, name: name || `Route ${km(route.laengeM)}` };
    const datei = new File([routeGpx(r)], `${dateiname(r.name)}.gpx`, { type: 'application/gpx+xml' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [datei] })) {
        await navigator.share({ files: [datei], title: r.name });
        return;
      }
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(datei);
    a.download = datei.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    melden('GPX gespeichert (Ordner „Downloads“). In der Zepp-App als Route importieren.');
  });

  // ---------- Navigation ----------
  let navigation = false;
  let liveDurchNavigation = false;
  let vomWeg = false;
  let wachHalten = null;

  function naechsterPunkt(ll) {
    // Kleinster Abstand zur Route (auf Segmente projiziert, flach genähert)
    const breite = Math.cos(ll.lat * Math.PI / 180);
    let best = { d: Infinity, kum: 0 };
    const c = route.coords;
    for (let i = 1; i < c.length; i++) {
      const ax = c[i - 1][1] * breite, ay = c[i - 1][0], bx = c[i][1] * breite, by = c[i][0];
      const px = ll.lng * breite, py = ll.lat;
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / ((dx * dx + dy * dy) || 1e-12)));
      const qx = ax + t * dx, qy = ay + t * dy;
      const d = Math.hypot(px - qx, py - qy) * 111320;
      if (d < best.d) best = { d, kum: route.kumM[i - 1] + t * (route.kumM[i] - route.kumM[i - 1]), i };
    }
    return best;
  }

  function navUpdate(ll) {
    if (!navigation || !route) return;
    const n = naechsterPunkt(ll);
    const rest = Math.max(0, route.laengeM - n.kum);
    // Rest-Höhenmeter ab aktueller Stelle
    const restAuf = hoehenmeter(route.coords.slice(n.i || 0).map(c => c[2])).auf;
    const ab = n.d > ABWEICHUNG_M;
    if (ab !== vomWeg) {
      vomWeg = ab;
      if (navigator.vibrate) navigator.vibrate(ab ? [300, 150, 300] : [100]);
    }
    ui.navLeiste.classList.toggle('vom-weg', ab);
    ui.navText.textContent = rest < 30
      ? 'Ziel erreicht! 🎉'
      : `Noch ${km(rest)} · ↑ ${restAuf} m${ab ? ` · ⚠ ${Math.round(n.d)} m neben der Route` : ''}`;
  }

  async function wachHaltenAn() {
    try { if ('wakeLock' in navigator) wachHalten = await navigator.wakeLock.request('screen'); } catch (e) { /* egal */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (navigation && document.visibilityState === 'visible') wachHaltenAn();
  });

  ui.nav.addEventListener('click', () => {
    if (!route) return;
    navigation = true;
    vomWeg = false;
    ui.panel.hidden = true;
    ui.navLeiste.hidden = false;
    ui.navText.textContent = 'Warte auf Standort …';
    standort.starten();
    const p = standort.position();
    if (p) navUpdate(p);
    wachHaltenAn();
    if (live && !live.istAn()) { live.starten(); liveDurchNavigation = true; }
  });
  ui.navEnde.addEventListener('click', () => {
    navigation = false;
    ui.navLeiste.hidden = true;
    ui.navLeiste.classList.remove('vom-weg');
    if (wachHalten) { wachHalten.release().catch(() => {}); wachHalten = null; }
    if (live && liveDurchNavigation) live.stoppen();
    liveDurchNavigation = false;
    zeigen(true);
  });
  standort.beiPosition(navUpdate);

  return { zeigen };
}
