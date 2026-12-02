# Änderungen

Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/). Versionen nach [SemVer](https://semver.org/lang/de/).

## [3.1.0] – 2026-12-02

### Geändert
- Antworten lassen sich erst wählen, wenn der Tower die Frage fertig gesprochen hat (vorher ausgegraut; gilt auch für die Tasten 1–3).
- Neues Hintergrundbild im Hauptmenü (Flugzeug HB-TDD vor dem Tower). Titel und Untertitel stehen im Himmel, die Knöpfe sind kompakter und liegen unterhalb des Flugzeugs – Flugzeug und Tower bleiben auf allen iPhone-Grössen frei.
- Neue Cockpit-Illustration: Frontscheibe freigestellt für die 3D-Aussicht, Instrumente, Bildschirme und beide Steuerhörner weiterhin animiert.
- Flugzeug-Symbol auf dem Ladebildschirm und auf «Rundflug starten» entfernt.

## [3.0.0] – 2026-12-02

### Neu
- **Installierbare iPhone-Web-App (PWA):** Service Worker speichert alle Spieldateien (ca. 5 MB) beim ersten Besuch; danach läuft das Spiel vollständig offline – auch die 3D-Grafik.
- **Update-Hinweis:** Eine neue Version wird im Hintergrund geladen und erst nach Tippen auf «Aktualisieren» aktiv (kein Wechsel mitten im Rundflug).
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
- Navigation weiterhin über das bestehende Hauptmenü (eine zusätzliche untere Navigationsleiste wurde auf Wunsch wieder entfernt).
- Beim ersten Öffnen lädt die Seite nicht mehr automatisch neu (nur nach «Aktualisieren»).

### Unverändert
- Spielablauf, Fragen, Antworten, Flugphysik, Grafik, Ton und Sprachausgabe.
- Bisherige Statistik in `localStorage` bleibt erhalten; die letzten 10 Rundflüge werden einmalig in die neue Datenbank übernommen.

## [2.3.0] – 2026-12-01
- Funk: Pilot beginnt mit «Hotel Bravo Tango Delta Delta», Tower mit «Lima Sierra Zulu Kilo»; Platzrunden-Begriffe in angepasster Lautschrift; männliche Pilotenstimme.
- Verbesserter Propeller-Effekt im Cockpit, kein Rauch beim Motorstart, Funkrauschen 30 % leiser.
- «Bilaterale III» durchgehend in Anführungszeichen, Credits-Foto, Frage 9 überarbeitet.
