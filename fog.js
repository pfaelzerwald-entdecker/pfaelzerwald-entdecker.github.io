// Nebel-Ebene: Canvas über der Karte, entlang der Strecken freigeradiert.
'use strict';

const NEBEL_FARBE = 'rgba(38, 44, 40, 0.78)';
const STRECKEN_FARBE = '#ff5a1f';
const ERDUMFANG_M = 40075016.686;

/**
 * Erzeugt die Nebel-Ebene.
 * @param {L.Map} map
 * @param {{radiusM?: number}} opts  radiusM = aufgedeckter Streifen je Seite in Metern
 */
function createFog(map, opts = {}) {
  let radiusM = opts.radiusM ?? 30;
  const strecken = []; // Liste von Arrays aus [lat, lon]

  // Eigene Kartenebene über den Kacheln (200), unter Markierungen/Standort (400+)
  const pane = map.createPane('nebel');
  pane.style.zIndex = 350;
  pane.style.pointerEvents = 'none';
  const canvas = document.createElement('canvas');
  canvas.className = 'fog-canvas';
  pane.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  function meterZuPixel(m) {
    const lat = map.getCenter().lat * Math.PI / 180;
    const meterProPixel = ERDUMFANG_M * Math.cos(lat) / Math.pow(2, map.getZoom() + 8);
    return m / meterProPixel;
  }

  function pfad(punkte) {
    ctx.beginPath();
    punkte.forEach((p, i) => {
      const pt = map.latLngToContainerPoint(p);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
  }

  function zeichnen() {
    const size = map.getSize();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== size.x * dpr || canvas.height !== size.y * dpr) {
      canvas.width = size.x * dpr;
      canvas.height = size.y * dpr;
      canvas.style.width = size.x + 'px';
      canvas.style.height = size.y + 'px';
    }
    // Die Ebene wandert beim Verschieben mit – Canvas an die Bildschirmecke zurücksetzen
    L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.x, size.y);

    // 1. Alles vernebeln
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = NEBEL_FARBE;
    ctx.fillRect(0, 0, size.x, size.y);

    const r = meterZuPixel(radiusM);

    // 2. Streifen entlang der Strecken ausradieren (weicher Rand)
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = Math.max(2, r * 0.6);
    ctx.lineWidth = Math.max(2, r * 2 * 0.8);
    for (const s of strecken) { pfad(s); ctx.stroke(); }

    // 3. Gelaufene Wege farbig markieren (heller Rand + kräftige Linie)
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    const breite = map.getZoom() >= 14 ? 4 : 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = breite + 3;
    for (const s of strecken) { pfad(s); ctx.stroke(); }
    ctx.strokeStyle = STRECKEN_FARBE;
    ctx.lineWidth = breite;
    for (const s of strecken) { pfad(s); ctx.stroke(); }
  }

  map.on('move zoom resize viewreset', zeichnen);
  // Bei animiertem Zoom Nebel kurz ausblenden, sonst passt er nicht zur Karte
  map.on('zoomanim', () => { canvas.style.opacity = '0'; });
  map.on('zoomend', () => { zeichnen(); canvas.style.opacity = '1'; });

  zeichnen();

  return {
    addStrecke(punkte) { strecken.push(punkte); zeichnen(); },
    setRadius(m) { radiusM = m; zeichnen(); },
    setStrecken(liste) { strecken.length = 0; strecken.push(...liste); zeichnen(); },
    clear() { strecken.length = 0; zeichnen(); },
    redraw: zeichnen,
  };
}
