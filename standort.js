// Live-Standort: blauer Punkt + Genauigkeitskreis, Knopf zum Zentrieren/Folgen.
// Funktioniert nur, solange die App offen und der Bildschirm an ist.
'use strict';

function createStandort(map, melden) {
  let watchId = null;
  let folgen = false;
  let erstePosition = true;
  const kreis = L.circle([0, 0], { radius: 1, weight: 1, color: '#1a73e8', fillColor: '#1a73e8', fillOpacity: 0.12, interactive: false });
  const punkt = L.circleMarker([0, 0], { radius: 8, weight: 3, color: '#fff', fillColor: '#1a73e8', fillOpacity: 1, interactive: false });

  const Knopf = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const b = L.DomUtil.create('button', 'standort-knopf');
      b.type = 'button';
      b.title = 'Mein Standort';
      b.setAttribute('aria-label', 'Mein Standort anzeigen');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="currentColor" stroke-width="2"/></svg>';
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, 'click', klick);
      this._b = b;
      return b;
    },
  });
  const knopf = new Knopf().addTo(map);

  function zustand(z) {
    // z: 'aus' | 'an' | 'folgen'
    knopf._b.dataset.zustand = z;
  }
  zustand('aus');

  function position(pos) {
    const ll = [pos.coords.latitude, pos.coords.longitude];
    kreis.setLatLng(ll).setRadius(pos.coords.accuracy || 1);
    punkt.setLatLng(ll);
    if (!map.hasLayer(kreis)) { kreis.addTo(map); punkt.addTo(map); }
    if (erstePosition) {
      erstePosition = false;
      map.setView(ll, Math.max(map.getZoom(), 15));
    } else if (folgen) {
      map.panTo(ll, { animate: true });
    }
  }

  function fehler(err) {
    const texte = {
      1: 'Standort nicht erlaubt. Bitte in Chrome für diese App den Standort erlauben.',
      2: 'Standort gerade nicht verfügbar (kein GPS-Empfang?).',
      3: 'Standort-Suche dauert zu lange.',
    };
    melden(texte[err.code] || 'Standort-Fehler.');
    if (err.code === 1) stoppen();
  }

  function starten() {
    if (!('geolocation' in navigator)) { melden('Dieses Gerät kann keinen Standort liefern.'); return; }
    erstePosition = true;
    folgen = true;
    zustand('folgen');
    watchId = navigator.geolocation.watchPosition(position, fehler, {
      enableHighAccuracy: true, maximumAge: 5000, timeout: 20000,
    });
  }

  function stoppen() {
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    folgen = false;
    map.removeLayer(kreis);
    map.removeLayer(punkt);
    zustand('aus');
  }

  // 1. Tippen: Standort an + folgen. Wenn verschoben: wieder zentrieren + folgen.
  // Tippen während „folgen“: ausschalten.
  function klick() {
    if (watchId == null) { starten(); return; }
    if (folgen) { stoppen(); return; }
    folgen = true;
    zustand('folgen');
    if (map.hasLayer(punkt)) map.panTo(punkt.getLatLng());
  }

  // Wer die Karte selbst verschiebt, beendet das Folgen (Punkt bleibt sichtbar)
  map.on('dragstart', () => {
    if (folgen) { folgen = false; zustand('an'); }
  });
}
