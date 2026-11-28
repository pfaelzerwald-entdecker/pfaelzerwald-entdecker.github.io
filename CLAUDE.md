# Pfälzerwald-Entdecker

Private Fog-of-War-Karte zum Wandern und (später) Trailrunning im Pfälzerwald.
Die Karte ist vernebelt; jede gelaufene Strecke deckt einen Streifen auf.
Ziel: Motivation, mehr Sport zu machen und möglichst viel Pfälzerwald zu erkunden.

## Arbeitsweise mit dem Nutzer

- Antworten auf **Deutsch**, kurz, kleine Schritte, nach jeder Aktion prüfen.
- **Nichts kaufen**, keine Abos, keine kostenpflichtigen Dienste.
- Am Ende jeder Antwort sagen, ob der Nutzer am PC/Handy etwas anklicken muss –
  wenn ja: Schritt für Schritt was, wo, wie (er liest oft am Handy mit).
- Nichts auf GitHub hochladen, pushen oder veröffentlichen ohne ausdrückliches OK.

## Datenschutz (wichtig – Repo kann öffentlich werden)

- Kein Wohnort, keine PLZ, keine Namen, keine E-Mail im Code, in Doku oder Commits.
  Nur „Region Pfälzerwald“.
- **Keine echten Touren (GPX/FIT) und keine Backups ins Repo** – sie beginnen an der
  Haustür. `.gitignore` sperrt `*.gpx`, `*.fit`, `*.tcx`, Backup-Dateien.
- Testdaten nur erfunden (Strecken, die nicht am Wohnort beginnen).
- Zugangsdaten (z. B. API-Schlüssel) nie ins Repo; falls nötig nur lokal im Browser.

## Technische Entscheidungen

- **Web-App (PWA)**: installierbar auf Android, offline nutzbar. Kein App Store,
  nicht öffentlich anbieten. Hosting kostenlos, z. B. GitHub Pages.
- **Daten nur lokal** im Browser (IndexedDB), mit Export/Import als Backup-Datei.
  Kein eigener Server.
- **Aufzeichnung mit der Uhr** (Amazfit Balance 2, Zepp-App), nicht live im Browser
  (Browser-GPS stoppt bei ausgeschaltetem Bildschirm).
- **Touren-Import per GPX-Datei** (Weg B): Datei-Auswahl in der App (sicherer Weg) und
  Android „Teilen“ → PWA (Web Share Target, Komfort). Strava-API (Weg A) vorerst
  nicht: laut Drittquellen seit 06/2026 nur mit Strava-Abo, braucht `client_secret`,
  und API-Daten dürfen nur kurz gespeichert werden.
- **Karte: OpenStreetMap** (ODbL). Quellenangabe immer sichtbar: „© OpenStreetMap-Mitwirkende“.
  - Offline später über eigenen Ausschnitt Pfälzerwald (Geofabrik-Extrakt → PMTiles).
  - **Keine Massenabfrage / kein Vorab-Laden fremder Tile-Server.**
    Online-OSM-Kacheln nur normal beim Anschauen (Tile Usage Policy beachten).
  - Wanderwege, Gipfel, Burgen, PWV-Hütten aus OSM-Daten.
- **Keine Inhalte von Komoot, Outdooractive o. Ä.** Andere Quellen nur nach Lizenzprüfung.
- Möglichst wenige Abhängigkeiten, kein großer Build-Prozess nötig.

## Spätere Features (nicht in V1)

- Prozent erkundet pro Gebiet
- Sammelziele: Burgen, Gipfel, PWV-Hütten
- Wege abhaken
- Modus Wandern / Trailrunning
- Höhenmeter, Wochenziele
- Offline-Karte (PMTiles)
- eventuell GPX-Routen auf die Uhr laden

## Stand

Plan für Version 1: siehe `PLAN-V1.md`. V1 Schritte 1–7 gebaut, dazu Statistik-Seite
und einstellbare Nebelbreite (Standard 30 m je Wegseite). Weitere Pakete: `ROADMAP.md`
(A Wanderkarte ✅: Topo-Karte, Waymarked-Trails-Wanderwege, Orte aus OSM, Kompass;
B Planen ✅: BRouter-Planer, Höhenprofil, Gehzeit, Routen speichern, GPX an Uhr, Navigation,
Live aufdecken).

- Routing: BRouter-Server brouter.de, Profil `hiking-mountain`, CORS erlaubt, keine API-Bedingungen
  gefunden – nur bei Bedarf abfragen (nicht automatisch). Server protokolliert Koordinaten ca. 2 Wochen.

- Kartendienste (Lizenz geprüft 28.11.2026): OpenTopoMap (CC-BY-SA, keine Massendownloads),
  Waymarked Trails Overlay (CC-BY-SA 3.0 DE, moderate Zugriffe, Referer nicht unterdrücken).
- Orte: `data/orte.json` (ODbL), einmalig per Overpass erzeugt, siehe `data/README.md`.
  Overpass nie zur Laufzeit der App abfragen.

- Repo (öffentlich): https://github.com/pfaelzerwald-entdecker/pfaelzerwald-entdecker.github.io
  (eigene Organisation, damit die Adresse neutral ist)
- App: https://pfaelzerwald-entdecker.github.io/ (GitHub Pages, Branch `main`, Wurzel)
- Lokal testen: `python -m http.server 8080` im Projektordner.
- Bei Änderungen an App-Dateien `VERSION` in `sw.js` hochzählen und neue Dateien in `APP_DATEIEN` eintragen.
