# Änderungen

Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/). Versionen nach [SemVer](https://semver.org/lang/de/).

## [3.5.1] – 2026-12-06

### Geändert
- Level 2: Artikel der Bundesverfassung in Fragen und Antworten einheitlich mit «BV» bezeichnet (z. B. «Artikel 144 BV»).

## [3.5.0] – 2026-12-03

### Geändert
- Piste 30/12 verkürzt von 640 m auf 440 m (an beiden Enden je 100 m). Rollweg, Startposition, Wende am Pistenende und Markierungen sind angepasst.
- Platzrunden kompakter: Downwind 200 m kürzer, Upwind und Final je 200 m kürzer (davon 100 m durch die kürzere Piste), Crosswind und Base je 250 m kürzer. Die Flugzeit vom Start bis zur Landung ist rund 30 Sekunden kürzer (gemessen: 262 statt 291 Sekunden in Level 1).
- Level 2: Nach der Landung auf Piste 12 rollt die HB-TDD über den Rollweg bei der Schwelle 30 zum Vorfeld.

## [3.3.1] – 2026-12-03

### Geändert
- Desktop: Spielfläche im Hochformat 19 : 12 (Höhe : Breite) statt 19,5 : 9 – breiter, mittig, so hoch wie das Fenster.
- Hauptmenü auf dem Desktop: Das Hintergrundbild wird automatisch so skaliert, dass Tower und Flugzeug zwischen Titel und Knöpfen vollständig sichtbar bleiben (auch bei 1280 × 720).

## [3.3.0] – 2026-12-03

### Neu
- **Level 2 – Linksplatzrunde Piste 12:** Nach der Landung in Level 1 hält die HB-TDD auf der Piste an. Mit «Weiter zu Level 2» rollt sie zum Pistenende, wendet um 180°, richtet sich auf Piste 12 aus und startet zu einer Linksplatzrunde (Start, Upwind, Crosswind, Downwind, Base, Final) mit sechs neuen Funksprüchen: Fragen 1–5 behandeln je einen der fünf Nachweise (Föderalismus/Subsidiarität, Gewaltenteilung, Aufgabenteilung Art. 184, Vernehmlassung, freie Willensbildung), Frage 6 die direktdemokratische Befehlskette. Danach Landung auf Piste 12 und Rollen zum Vorfeld.
- **Schwierigkeitsstufen** (Einstellungen): Level 2 wird freigeschaltet, wenn in Level 1 jede Antwort schneller war als Leicht 10 s, Mittel 6 s oder Schwer 3 s. Eine schwerere Stufe schaltet die leichteren mit frei.
- Zwischenbildschirm «Level 1 geschafft!» mit Antwortzeit, langsamster Antwort und Schwierigkeit; Alternative «Zum Vorfeld rollen und beenden».
- Hinweis nach der Landung, wenn Level 2 knapp verpasst wurde (langsamste Antwort).
- Statistik: Level und Schwierigkeit je Rundflug, Bestzeit Level 2, Trefferquote auch für die Level-2-Fragen, Fragenübersicht mit beiden Levels.

## [3.2.0] – 2026-12-03

### Neu
- Desktop und breite Fenster: Die Spielfläche wird immer im festen Hochformat angezeigt – mittig, so hoch wie das Fenster, mit unscharfem Hintergrundbild links und rechts. Auf dem iPhone bleibt alles unverändert.
- Der Hinweis «iPhone im Hochformat halten» erscheint nur noch auf Touch-Geräten.

## [3.1.1] – 2026-12-03

### Behoben
- Blauer Rand (ca. 1 cm) am unteren Bildschirmrand in der installierten iPhone-App: Spielfläche und 3D-Grafik nutzen jetzt die volle Bildschirmhöhe.
- Titel und Untertitel im Hauptmenü wieder sichtbar.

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
