// Statistik: Touren nach Tag / Woche / Monat / Jahr zusammenfassen.
'use strict';

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

function tagStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

// ISO-Kalenderwoche (Montag als Wochenbeginn)
function isoWoche(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const tag = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - tag);
  const jahr = t.getUTCFullYear();
  const woche = Math.ceil(((t - Date.UTC(jahr, 0, 1)) / 86400000 + 1) / 7);
  return { jahr, woche };
}

/** Beginn des Zeitraums, in dem d liegt */
function periodeStart(d, art) {
  const t = tagStart(d);
  if (art === 'tag') return t;
  if (art === 'woche') { t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t; }
  if (art === 'monat') return new Date(t.getFullYear(), t.getMonth(), 1);
  return new Date(t.getFullYear(), 0, 1);
}

/** Beginn des vorherigen Zeitraums */
function periodeZurueck(start, art) {
  const d = new Date(start);
  if (art === 'tag') d.setDate(d.getDate() - 1);
  else if (art === 'woche') d.setDate(d.getDate() - 7);
  else if (art === 'monat') d.setMonth(d.getMonth() - 1);
  else d.setFullYear(d.getFullYear() - 1);
  return d;
}

function periodeKey(start) {
  return `${start.getFullYear()}-${start.getMonth() + 1}-${start.getDate()}`;
}

/** Beschriftung: lang (Kacheln, Tabelle) und kurz (Balken) */
function periodeLabel(start, art) {
  const j = start.getFullYear();
  if (art === 'tag') {
    return {
      lang: start.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }),
      kurz: start.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }),
    };
  }
  if (art === 'woche') {
    const { jahr, woche } = isoWoche(start);
    return { lang: `KW ${woche} / ${jahr}`, kurz: `KW${woche}` };
  }
  if (art === 'monat') return { lang: `${MONATE[start.getMonth()]} ${j}`, kurz: MONATE[start.getMonth()] };
  return { lang: String(j), kurz: String(j) };
}

function leereSumme() {
  return { laengeM: 0, hoehenmeterAuf: 0, dauerS: 0, anzahl: 0, ohneHm: 0, ohneDauer: 0 };
}

function addieren(s, t) {
  s.laengeM += t.laengeM || 0;
  if (t.hoehenmeterAuf != null) s.hoehenmeterAuf += t.hoehenmeterAuf; else s.ohneHm++;
  if (t.dauerS != null) s.dauerS += t.dauerS; else s.ohneDauer++;
  s.anzahl++;
}

/**
 * @returns {{perioden: Array, gesamt: object, ohneDatum: number}}
 *   perioden: neueste zuerst, lückenlos von heute bis zur ältesten Tour
 *   (mindestens `mindestens` Stück, damit das Diagramm gefüllt ist)
 */
function statistik(touren, art, mindestens = 12) {
  const summen = new Map();
  const gesamt = leereSumme();
  let ohneDatum = 0;
  let aeltester = null;

  for (const t of touren) {
    addieren(gesamt, t);
    if (!t.datum) { ohneDatum++; continue; }
    const start = periodeStart(new Date(t.datum), art);
    const key = periodeKey(start);
    if (!summen.has(key)) summen.set(key, leereSumme());
    addieren(summen.get(key), t);
    if (!aeltester || start < aeltester) aeltester = start;
  }

  const perioden = [];
  let start = periodeStart(new Date(), art);
  // Obergrenze gegen Endlosschleifen bei sehr alten Daten
  for (let i = 0; i < 2000; i++) {
    if (i >= mindestens && (!aeltester || start < aeltester)) break;
    const key = periodeKey(start);
    perioden.push({ key, start, ...periodeLabel(start, art), ...(summen.get(key) || leereSumme()) });
    start = periodeZurueck(start, art);
  }
  return { perioden, gesamt, ohneDatum };
}

function schritteSchaetzen(laengeM, schrittlaengeCm) {
  return Math.round(laengeM / (schrittlaengeCm / 100));
}

function dauerText(s) {
  if (!s) return '0 min';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}
