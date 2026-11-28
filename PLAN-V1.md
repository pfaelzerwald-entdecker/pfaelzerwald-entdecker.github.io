# Plan Version 1 (Entwurf – wartet auf Freigabe)

## Ziel V1
Eine Tour von der Uhr landet in der App, und auf der Karte ist der Nebel entlang
der Strecke weg. Mehr nicht.

## Wie kommt die Tour in die App? (Prüfergebnis)

**Weg A – Zepp → Strava → Strava-API: vorerst nein.**
- Laut Drittquellen (Terra-Blog 09/2026, Strava-Forum 10/2026) braucht die
  Strava-API seit Juni 2026 ein **Strava-Abo**. Offiziell noch nicht bestätigt →
  Nutzer prüft selbst (siehe offene Fragen).
- Laut offizieller Strava-Doku braucht der Login einen geheimen `client_secret`.
  Ohne eigenen Server stünde der in öffentlichem Code (Notlösung: nur lokal eintippen).
- Laut Drittquelle dürfen API-Daten nur ca. 7 Tage gespeichert werden – passt nicht
  zu „Touren dauerhaft aufheben“.
- Ob der Browser die API direkt aufrufen darf (CORS): unbekannt.

**Weg B – GPX-Datei → App: ja, kostenlos, ohne Server.**
- **Hauptweg (bestätigt):** Uhr → Zepp-App → Training → Export als **GPX** →
  Datei in der App öffnen bzw. „Teilen“ an die App. Zepp bietet GPX, TCX und FIT;
  V1 liest **GPX** (einfachstes Format). TCX/FIT evtl. später.
- Ersatzweg: Zepp → (Sync) Strava → Strava-Webseite → Aktivität → „GPX exportieren“.
- Alte Touren: Strava „Meine Daten herunterladen“ (Gesamtexport, kostenlos).
- In der App zwei Wege:
  1. Knopf „GPX importieren“ (Datei-Auswahl) – funktioniert immer.
  2. Android „Teilen“ → Pfälzerwald-Entdecker (Web Share Target) – nur wenn die App
     über Chrome installiert ist; muss am echten Handy getestet werden.

## Umfang V1
1. Grundgerüst PWA (installierbar, startet offline).
2. GPX importieren (Datei-Auswahl + Teilen), Strecke auslesen.
3. Touren in IndexedDB speichern, Liste mit Datum/Länge, löschen.
4. Karte (OSM) mit Nebel; um jede Strecke ca. 75 m aufgedeckt.
5. Backup: alles als Datei exportieren und wieder importieren.

Nicht in V1: Prozent erkundet, Sammelziele, Modi, Höhenmeter, Wochenziele,
Offline-Karte.

## Schritte (jeder einzeln prüfbar)
1. Ordner, Git lokal, `.gitignore` (keine GPX/Backups), leere Seite mit Karte.
2. Nebel-Ebene über der Karte + eine erfundene Test-Strecke.
3. GPX-Import per Datei-Auswahl, Speichern in IndexedDB.
4. PWA: Manifest, Service Worker, Installieren testen.
5. Teilen-Ziel (Share Target) – Test am Handy.
6. Backup Export/Import.
7. Erst nach OK: auf GitHub Pages stellen.

## Offene Fragen an den Nutzer
1. ~~Zepp GPX-Export?~~ **Geklärt:** ja, GPX/TCX/FIT möglich.
2. **Strava-API:** Auf strava.com/settings/api nachsehen, ob dort „nur für Abonnenten“
   steht. (Nur zur Info – V1 braucht die API nicht.)
3. **Karte V1:** Online-OSM-Kacheln (einfach, braucht Netz) oder gleich Offline-Karte
   (PMTiles, mehr Aufwand)? Vorschlag: V1 online, Offline in V1.1.
4. **GitHub Pages kostenlos = öffentliches Repo.** Okay, wenn keine Touren und keine
   persönlichen Daten drin sind? (Die Touren bleiben nur auf dem Handy.)
