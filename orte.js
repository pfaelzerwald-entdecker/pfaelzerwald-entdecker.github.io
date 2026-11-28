// Orte aus OpenStreetMap (data/orte.json, einmalig per Overpass erzeugt – siehe tools/).
// Es werden nur Orte im sichtbaren Bereich gezeichnet, damit das Handy flüssig bleibt.
'use strict';

const ORT_ARTEN = {
  burg:      { name: 'Burgen',            symbol: '🏰', abZoom: 12, an: true },
  huette:    { name: 'Hütten',            symbol: '🛖', abZoom: 12, an: true },
  turm:      { name: 'Aussichtstürme',    symbol: '🗼', abZoom: 12, an: true },
  aussicht:  { name: 'Aussichtspunkte',   symbol: '👁️', abZoom: 14, an: true },
  gipfel:    { name: 'Gipfel',            symbol: '⛰️', abZoom: 14, an: true },
  quelle:    { name: 'Quellen',           symbol: '💧', abZoom: 15, an: false },
  parkplatz: { name: 'Wanderparkplätze',  symbol: '🅿️', abZoom: 13, an: false },
};

const TAGE = { Mo: 'Mo', Tu: 'Di', We: 'Mi', Th: 'Do', Fr: 'Fr', Sa: 'Sa', Su: 'So', PH: 'Feiertag', SH: 'Schulferien' };
const MONATE_OSM = { Jan: 'Jan', Feb: 'Feb', Mar: 'Mär', Apr: 'Apr', May: 'Mai', Jun: 'Jun', Jul: 'Jul', Aug: 'Aug', Sep: 'Sep', Oct: 'Okt', Nov: 'Nov', Dec: 'Dez' };

function oeffnungszeitenText(oh) {
  return oh
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)\b/g, m => TAGE[m])
    .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, m => MONATE_OSM[m])
    .replace(/\boff\b/g, 'geschlossen')
    .replace(/;\s*/g, '\n');
}

function sichereUrl(u) {
  if (!u) return null;
  const url = /^https?:\/\//i.test(u) ? u : 'https://' + u;
  try {
    const p = new URL(url);
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.href : null;
  } catch (e) { return null; }
}

function ortPopup(o) {
  const art = ORT_ARTEN[o.k];
  const box = document.createElement('div');
  box.className = 'ort-popup';
  const h = document.createElement('strong');
  h.textContent = `${art.symbol} ${o.n}`;
  box.append(h);

  const zeilen = [];
  if (o.k === 'huette' && o.art) zeilen.push(o.art === 'Schutzhütte' ? 'Schutzhütte (nicht bewirtschaftet)' : 'Bewirtschaftet');
  if (o.ele) zeilen.push(`Höhe: ${o.ele} m`);
  if (o.op) zeilen.push(o.op);
  for (const z of zeilen) {
    const p = document.createElement('div');
    p.textContent = z;
    box.append(p);
  }
  if (o.oh) {
    const p = document.createElement('div');
    p.className = 'ort-oh';
    p.textContent = 'Geöffnet: ' + oeffnungszeitenText(o.oh);
    box.append(p);
    const hinweis = document.createElement('div');
    hinweis.className = 'ort-klein';
    hinweis.textContent = 'Angaben aus OSM, ohne Gewähr.';
    box.append(hinweis);
  }
  const links = document.createElement('div');
  links.className = 'ort-links';
  const web = sichereUrl(o.web);
  if (web) {
    const a = document.createElement('a');
    a.href = web; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Webseite';
    links.append(a);
  }
  const typ = { n: 'node', w: 'way', r: 'relation' }[o.id[0]];
  const osm = document.createElement('a');
  osm.href = `https://www.openstreetmap.org/${typ}/${o.id.slice(1)}`;
  osm.target = '_blank'; osm.rel = 'noopener noreferrer'; osm.textContent = 'In OSM ansehen';
  links.append(osm);
  box.append(links);
  return box;
}

function createOrte(map, ebenenSchalter) {
  const ORTE_KEY = 'pwe-orte-an';
  let gewaehlt = {};
  for (const [k, a] of Object.entries(ORT_ARTEN)) gewaehlt[k] = a.an;
  try { Object.assign(gewaehlt, JSON.parse(localStorage.getItem(ORTE_KEY)) || {}); } catch (e) { /* egal */ }

  let orte = [];
  const gruppen = {};
  const marker = new Map(); // id -> L.marker

  for (const [k, a] of Object.entries(ORT_ARTEN)) {
    gruppen[k] = L.layerGroup();
    if (gewaehlt[k]) gruppen[k].addTo(map);
    ebenenSchalter.addOverlay(gruppen[k], `${a.symbol} ${a.name}`);
  }

  function icon(k) {
    return L.divIcon({
      className: 'ort-icon',
      html: `<span>${ORT_ARTEN[k].symbol}</span>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      popupAnchor: [0, -12],
    });
  }

  function aktualisieren() {
    const zoom = map.getZoom();
    const bereich = map.getBounds().pad(0.3);
    const sichtbar = new Set();
    for (const o of orte) {
      const art = ORT_ARTEN[o.k];
      if (!map.hasLayer(gruppen[o.k]) || zoom < art.abZoom) continue;
      if (!bereich.contains([o.lat, o.lon])) continue;
      sichtbar.add(o.id);
      if (!marker.has(o.id)) {
        const m = L.marker([o.lat, o.lon], { icon: icon(o.k), title: o.n, keyboard: false });
        m.bindPopup(() => ortPopup(o), {
          maxWidth: 240,
          autoPanPaddingTopLeft: L.point(64, 20),
          autoPanPaddingBottomRight: L.point(64, 40),
        });
        marker.set(o.id, { m, k: o.k });
      }
      const { m, k } = marker.get(o.id);
      if (!gruppen[k].hasLayer(m)) gruppen[k].addLayer(m);
    }
    for (const [id, { m, k }] of marker) {
      if (!sichtbar.has(id) && !m.isPopupOpen()) gruppen[k].removeLayer(m);
    }
  }

  map.on('moveend zoomend', aktualisieren);
  map.on('overlayadd overlayremove', e => {
    const k = Object.keys(gruppen).find(x => gruppen[x] === e.layer);
    if (!k) return;
    gewaehlt[k] = e.type === 'overlayadd';
    try { localStorage.setItem(ORTE_KEY, JSON.stringify(gewaehlt)); } catch (err) { /* egal */ }
    aktualisieren();
  });

  fetch('data/orte.json')
    .then(r => r.json())
    .then(d => { orte = d.orte || []; aktualisieren(); })
    .catch(() => { /* ohne Orte weiterarbeiten */ });
}
