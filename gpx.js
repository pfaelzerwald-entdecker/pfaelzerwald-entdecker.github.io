// GPX-Datei einlesen → Tour-Objekt
'use strict';

const ERDRADIUS_M = 6371008.8;

function abstandM(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * ERDRADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * @param {string} text  Inhalt der GPX-Datei
 * @param {string} dateiname
 * @returns {{name:string, datum:string|null, punkte:number[][], laengeM:number, hoehenmeterAuf:number|null, dauerS:number|null}}
 */
function parseGpx(text, dateiname) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('Keine gültige GPX-Datei');
  }

  // Trackpunkte, sonst Routenpunkte
  let knoten = doc.getElementsByTagNameNS('*', 'trkpt');
  if (!knoten.length) knoten = doc.getElementsByTagNameNS('*', 'rtept');
  if (!knoten.length) throw new Error('Keine Streckenpunkte in der Datei');

  const punkte = [];
  const hoehen = [];
  let ersteZeit = null;
  let letzteZeit = null;
  for (const k of knoten) {
    const lat = parseFloat(k.getAttribute('lat'));
    const lon = parseFloat(k.getAttribute('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    punkte.push([lat, lon]);
    const ele = k.getElementsByTagNameNS('*', 'ele')[0];
    hoehen.push(ele ? parseFloat(ele.textContent) : NaN);
    const t = k.getElementsByTagNameNS('*', 'time')[0];
    if (t) {
      if (!ersteZeit) ersteZeit = t.textContent.trim();
      letzteZeit = t.textContent.trim();
    }
  }
  if (punkte.length < 2) throw new Error('Zu wenige Streckenpunkte');

  if (!ersteZeit) {
    const meta = doc.getElementsByTagNameNS('*', 'metadata')[0];
    const t = meta && meta.getElementsByTagNameNS('*', 'time')[0];
    if (t) ersteZeit = t.textContent.trim();
  }

  let laengeM = 0;
  for (let i = 1; i < punkte.length; i++) laengeM += abstandM(punkte[i - 1], punkte[i]);

  // Höhenmeter bergauf, mit 3 m Schwelle gegen GPS-Rauschen
  let hoehenmeterAuf = null;
  const gueltig = hoehen.filter(Number.isFinite);
  if (gueltig.length > 1) {
    hoehenmeterAuf = 0;
    let basis = gueltig[0];
    for (const h of gueltig) {
      if (h - basis >= 3) { hoehenmeterAuf += h - basis; basis = h; }
      else if (h < basis) basis = h;
    }
    hoehenmeterAuf = Math.round(hoehenmeterAuf);
  }

  const nameEl = doc.getElementsByTagNameNS('*', 'trk')[0]?.getElementsByTagNameNS('*', 'name')[0]
    || doc.getElementsByTagNameNS('*', 'name')[0];
  const name = (nameEl && nameEl.textContent.trim()) || dateiname.replace(/\.gpx$/i, '');

  const datum = ersteZeit && !isNaN(Date.parse(ersteZeit)) ? new Date(ersteZeit).toISOString() : null;

  // Dauer = erste bis letzte Zeitangabe der Strecke (inkl. Pausen)
  let dauerS = null;
  if (ersteZeit && letzteZeit) {
    const d = (Date.parse(letzteZeit) - Date.parse(ersteZeit)) / 1000;
    if (Number.isFinite(d) && d > 0) dauerS = Math.round(d);
  }

  return { name, datum, punkte, laengeM: Math.round(laengeM), hoehenmeterAuf, dauerS };
}
