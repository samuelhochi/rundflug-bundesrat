# Änderungen

Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/). Versionen nach [SemVer](https://semver.org/lang/de/).

## [3.0.0] – 2026-12-02

### Neu
- **Installierbare iPhone-Web-App (PWA):** Service Worker speichert alle Spieldateien (ca. 5 MB) beim ersten Besuch; danach läuft das Spiel vollständig offline – auch die 3D-Grafik.
- **Update-Hinweis:** Eine neue Version wird im Hintergrund geladen und erst nach Tippen auf «Aktualisieren» aktiv (kein Wechsel mitten im Rundflug).
- **Untere Navigationsleiste** (Liquid-Glass-Stil) mit Start, Anleitung, Statistik, Optionen, Info – nur in Menü und Seiten, nicht im Flug.
- **Lokale Datenbank (IndexedDB/Dexie):** Jeder Rundflug und jede Antwort wird gespeichert (Datum, Ergebnis, Phase, Abbruchgrund, Antwortzeiten).
- **Neue Flugstatistik** mit Übersicht (Rundflüge, Landungen, Erfolgs- und Trefferquote, Ø Antwortzeit, Bestzeit, Landeserie), Verlaufsdiagramm, Abbruchgründen und -phasen, Trefferquote je Funkspruch und vollständigem Verlauf.
- **Datensicherung:** Export als JSON-Datei (über das iOS-Teilen-Menü, z. B. in «Dateien» oder iCloud), Import mit Duplikatprüfung, Löschen mit Bestätigung.
- **Hell-/Dunkelmodus** (System, Hell, Dunkel) für Menüs und Seiten.
- **App-Bereich in den Optionen:** Offline-Status, Update-Prüfung, Installationsanleitung.
- Kompakter Installationshinweis im Hauptmenü (nur Safari auf iPhone/iPad, ausblendbar).
- Maskierbares App-Icon, erweitertes Manifest.
- Automatisierte Tests (Vitest, 16 Tests) und ein E2E-Smoke-Test im iPhone-Format.

### Geändert
- Three.js wird lokal aus `vendor/` geladen (vorher CDN) – Voraussetzung für den Offline-Betrieb; CDN bleibt Ersatzquelle.
- Versionsnummer 3.0.0.

### Unverändert
- Spielablauf, Fragen, Antworten, Flugphysik, Grafik, Ton und Sprachausgabe.
- Bisherige Statistik in `localStorage` bleibt erhalten; die letzten 10 Rundflüge werden einmalig in die neue Datenbank übernommen.

## [2.3.0] – 2026-12-01
- Funk: Pilot beginnt mit «Hotel Bravo Tango Delta Delta», Tower mit «Lima Sierra Zulu Kilo»; Platzrunden-Begriffe in angepasster Lautschrift; männliche Pilotenstimme.
- Verbesserter Propeller-Effekt im Cockpit, kein Rauch beim Motorstart, Funkrauschen 30 % leiser.
- «Bilaterale III» durchgehend in Anführungszeichen, Credits-Foto, Frage 9 überarbeitet.
