# Roadmap – was die App wirklich braucht

Stand 28.11.2026. V1 kann: Karte, Nebel, GPX-Import (Datei + Teilen), Statistik,
Backup, Live-Standort. Das ist nur das Fundament.

## Ehrliche Grenzen (Web-App ohne Server)
- **Aufzeichnen bleibt Sache der Uhr.** Der Browser stoppt GPS bei ausgeschaltetem Bildschirm.
- **Routen planen braucht Internet** (externer Routing-Dienst). Navigation entlang einer geplanten
  Route geht dann auch ohne Netz, solange der Bildschirm an ist.
- **Kein automatischer Import** aus Zepp/Strava (bräuchte Server bzw. kostenpflichtige API).
- Fremde Dienste nur nach Prüfung von Lizenz und Nutzungsregeln.

## Paket A – Richtige Wanderkarte ✅ (28.11.2026)
1. Topo-Karte mit Höhenlinien und Schummerung (z. B. OpenTopoMap), umschaltbar zur OSM-Karte.
2. Markierte Wanderwege als Ebene (Pfälzerwald-Markierungen, Prädikatswege; z. B. Waymarked Trails).
3. Orte zum Antippen: Burgen, Gipfel, PWV-Hütten (mit Öffnungszeiten aus OSM), Aussichtspunkte,
   Quellen, Parkplätze. Einmal aus OSM gezogen und in der App mitgeliefert.
4. Kompass / Blickrichtung am Standort-Punkt.

## Paket B – Planen und Navigieren ✅ 1–5 (28.11.2026), offen: 6 „Nebel-Runde“
Dazu gebaut: **Live aufdecken** (👣-Knopf, läuft auch bei Navigation automatisch) –
deckt bei offener App und Bildschirm an live auf, speichert eine „Live-Spur“
(zählt nicht in der Statistik; die vollständige Aufzeichnung bleibt die Uhr).

1. Route planen: Start, Zwischenpunkte, Ziel antippen → Weg folgt echten Pfaden (z. B. BRouter,
   Profil Wandern bzw. Trailrunning).
2. Höhenprofil, km, Höhenmeter, geschätzte Gehzeit; Rundtour-Modus.
3. Routen speichern, umbenennen, löschen.
4. **Route an die Uhr:** GPX-Export → Zepp-App → Amazfit navigiert (Bildschirm-Handy bleibt in der Tasche).
5. Navigation in der App: Route + Standort, Rest-km, Warnung (Vibration) beim Abweichen.
6. **„Nebel-Runde“:** Rundtour mit gewünschter Länge vorschlagen, die möglichst viel neuen Nebel aufdeckt.

## Paket C – Entdecken (die eigentliche Motivation)
1. Nebel als Raster (z. B. 50-m-Felder) → erlaubt echte Zahlen: „Pfälzerwald 3,2 % erkundet“.
2. Prozent erkundet je Gemeinde / Gebiet, Rangliste der Gebiete.
3. Sammelziele automatisch abhaken (Burg/Gipfel/Hütte im Umkreis der Tour): „12 von 47 Burgen“.
4. Wanderwege abhaken: „Pfälzer Waldpfad 34 % gelaufen“.
5. Erfolge, Wochenziele, Serien (Wochen in Folge aktiv).

## Paket D – Offline im Wald
1. Eigene Offline-Karte Pfälzerwald (OSM-Extrakt → PMTiles), einmal laden, dann ohne Netz.
2. Orte und markierte Wege ebenfalls offline.

## Paket E – Trainingsdaten
1. FIT-Import: Herzfrequenz, echte Bewegungszeit, ggf. Schritte.
2. Tour-Detailseite: Karte, Höhenprofil, Tempo, Pausen.
3. Modus Wandern / Trailrunning, Statistik danach filtern.
