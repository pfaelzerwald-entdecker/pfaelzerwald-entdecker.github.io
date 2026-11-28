# Daten

`orte.json` – Burgen, Gipfel, Hütten, Aussichtspunkte/-türme, Quellen und Wanderparkplätze
im Bereich Pfälzerwald (Rahmen 48,95–49,65 N / 7,35–8,25 O).

- Quelle: © OpenStreetMap-Mitwirkende, lizenziert unter der
  [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  Diese Datei ist eine abgeleitete Datenbank und steht ebenfalls unter der ODbL.
- Erzeugt einmalig über die öffentliche Overpass API (keine Abfragen zur Laufzeit der App).

## Aktualisieren

```
curl --data-urlencode "data@tools/orte.overpassql" -o orte-raw.json https://overpass-api.de/api/interpreter
python tools/orte_aufbereiten.py orte-raw.json data/orte.json
```

Danach in `sw.js` die `VERSION` hochzählen.
