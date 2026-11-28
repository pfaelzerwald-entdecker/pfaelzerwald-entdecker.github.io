// Live aufdecken: Während die App offen ist (Bildschirm an), deckt der eigene Weg den Nebel auf.
// Die Spur wird laufend als „Live-Spur“ gespeichert. Sie zählt NICHT in der Statistik –
// die vollständige Aufzeichnung kommt weiterhin von der Uhr (GPX-Import).
'use strict';

const LIVE_MAX_GENAUIGKEIT_M = 35; // ungenauere GPS-Punkte ignorieren
const LIVE_MIN_ABSTAND_M = 5;      // erst ab 5 m Bewegung einen neuen Punkt speichern

function createLive(map, { melden, standort, beiAenderung }) {
  let aktiv = false;
  let spur = null;          // Tour-Objekt mit live: true
  let seitSpeichern = 0;
  let wachHalten = null;

  const Knopf = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const b = L.DomUtil.create('button', 'live-knopf');
      b.type = 'button';
      b.title = 'Live aufdecken';
      b.setAttribute('aria-label', 'Live aufdecken ein- oder ausschalten');
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span aria-hidden="true">👣</span>';
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, 'click', () => (aktiv ? stoppen() : starten()));
      this._b = b;
      return b;
    },
  });
  const knopf = new Knopf().addTo(map);

  async function wachHaltenAn() {
    try { if ('wakeLock' in navigator) wachHalten = await navigator.wakeLock.request('screen'); } catch (e) { /* egal */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (aktiv && document.visibilityState === 'visible') wachHaltenAn();
  });

  async function speichern(t = spur) {
    seitSpeichern = 0;
    if (!t || t.punkte.length < 2) return;
    let laenge = 0;
    for (let i = 1; i < t.punkte.length; i++) laenge += abstandM(t.punkte[i - 1], t.punkte[i]);
    t.laengeM = Math.round(laenge);
    t.dauerS = Math.round((Date.now() - Date.parse(t.datum)) / 1000);
    try { await Touren.speichern(t); } catch (e) { /* nächster Versuch beim nächsten Punkt */ }
  }

  function position(ll, genauigkeit) {
    if (!aktiv || !spur) return;
    if (genauigkeit > LIVE_MAX_GENAUIGKEIT_M) return;
    const p = [Math.round(ll.lat * 1e6) / 1e6, Math.round(ll.lng * 1e6) / 1e6];
    const letzter = spur.punkte[spur.punkte.length - 1];
    if (letzter && abstandM(letzter, p) < LIVE_MIN_ABSTAND_M) return;
    spur.punkte.push(p);
    beiAenderung(spur);
    if (++seitSpeichern >= 10) speichern();
  }
  standort.beiPosition(position);

  function starten() {
    if (aktiv) return;
    aktiv = true;
    const jetzt = new Date();
    spur = {
      id: neueId(),
      live: true,
      name: `Live-Spur ${jetzt.toLocaleDateString('de-DE')} ${jetzt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`,
      datum: jetzt.toISOString(),
      punkte: [],
      laengeM: 0,
      hoehenmeterAuf: null,
      dauerS: 0,
    };
    knopf._b.setAttribute('aria-pressed', 'true');
    standort.starten();
    const p = standort.position();
    wachHaltenAn();
    melden('Live aufdecken an – Bildschirm bleibt an. Bei ausgeschaltetem Bildschirm stoppt das GPS.');
    if (p) position(p, 0);
  }

  async function stoppen() {
    if (!aktiv) return;
    aktiv = false;
    knopf._b.setAttribute('aria-pressed', 'false');
    if (wachHalten) { wachHalten.release().catch(() => {}); wachHalten = null; }
    const fertig = spur;
    spur = null;
    if (fertig && fertig.punkte.length >= 2) {
      await speichern(fertig);
      beiAenderung(null, fertig);
      melden(`Live-Spur gespeichert (${km(fertig.laengeM)}). Zählt nicht in der Statistik.`);
    } else {
      beiAenderung(null, null);
      melden('Live aufdecken aus.');
    }
  }

  return { starten, stoppen, istAn: () => aktiv };
}
