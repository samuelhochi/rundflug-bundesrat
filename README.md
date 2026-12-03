# "Bilaterale III" – Rundflug mit Bundesrat

Politisches Flug- und Wissensspiel als **installierbare iPhone-Web-App (PWA)** im Hochformat – offline spielbar, ohne Konto, ohne Server, ohne laufende Kosten. Der Spieler fliegt die Cessna **HB-TDD** eine komplette Platzrunde um das Flugfeld **LSZK Speck-Fehraltorf** und beantwortet neun Funksprüche des Towers zu Bundesverfassung, direkter Demokratie und dynamischer Rechtsübernahme.

Grundlage: Schreiben «Bundesrat, Sie lüüged mich aa!» von Samuel Hochstrasser, 01.09.2026, V1.7 (`assets/documents/`).

## Veröffentlichung auf GitHub Pages

Kurzfassung (Details: [`docs/VEROEFFENTLICHUNG.md`](docs/VEROEFFENTLICHUNG.md)):

1. Im Ordner `source/` einmalig `npm install`, danach bei Änderungen an der App-Hülle `npm run build` (erzeugt `app/` und `sw.js`).
2. Den Inhalt des Projektordners (ohne `source/node_modules/`) ins Repository hochladen.
3. *Settings → Pages → Deploy from a branch*, Branch `main`, Ordner `/ (root)`.

Das Spiel ist bereits fertig gebaut im Ordner enthalten – für reine Inhaltsänderungen an `js/`, `css/`, `assets/` muss nur `npm run build` erneut laufen, damit der Service Worker die neue Version erkennt.

Weitere Anleitungen: [Benutzeranleitung](docs/BENUTZERANLEITUNG.md) · [Installation auf dem iPhone](docs/IPHONE-INSTALLATION.md) · [Datenmodell](docs/DATENMODELL.md) · [Architektur](docs/ARCHITEKTUR.md) · [Bekannte Einschränkungen](docs/EINSCHRAENKUNGEN.md) · [Änderungen](CHANGELOG.md)

Die 3D-Grafik nutzt die freie Bibliothek **Three.js r128** (MIT-Lizenz), lokal in `vendor/` mitgeliefert (Ersatzquelle cdnjs). Ohne WebGL startet das Spiel automatisch in der 2D-Darstellung.

## Spielablauf (ca. 7 Minuten)

| Frage | Phase | Perspektive |
|---|---|---|
| 1 | Tanken | Aussen → Cockpit |
| 2 | Motorstart | Cockpit |
| 3 | Taxiing (aktiv steuern) | Aussen |
| 4 | Start Piste 30 | Cockpit |
| 5 | Upwind → Crosswind | Aussen |
| 6 | Crosswind → Downwind | Aussen |
| 7 | Downwind → Base | Aussen |
| 8 | Base → Final | Aussen → Cockpit |
| 9 | Landung Piste 30 | Cockpit → Aussen |

Steuerung: Pfeiltasten ◀ ▶ (Touch, beidseitig mit den Daumen) bzw. ← → / A D auf der Tastatur, Antworten auch mit 1 / 2 / 3.


### Level 2 – Linksplatzrunde Piste 12 (ca. 4 Minuten)

Freigeschaltet, wenn in Level 1 jede Antwort schneller war als die gewählte Schwierigkeit (Leicht 10 s, Mittel 6 s, Schwer 3 s). Nach der Landung wendet die HB-TDD am Ende der Piste 30 und startet auf Piste 12.

| Frage | Phase |
|---|---|
| 1 | Start Piste 12 |
| 2 | Upwind |
| 3 | Crosswind (Linkskurve) |
| 4 | Downwind |
| 5 | Base |
| 6 | Final, Landung Piste 12 |

## Projektstruktur

```
index.html              Einstieg, alle Bildschirme
manifest.webmanifest    Web-App-Manifest (Home-Bildschirm, Icons)
sw.js                   Service Worker (Offline) – automatisch erzeugt
app/shell.js, shell.css App-Hülle (React) – automatisch erzeugt aus source/
vendor/three.min.js     Three.js r128 (lokal, für Offline-Betrieb)
source/                 Quellcode der App-Hülle: React, TypeScript, Vite, Tailwind, Dexie, Tests
docs/                   Anleitungen und Dokumentation
css/style.css           Gestaltung (Safe Areas iPhone, Button-Zustände)
js/util.js              Mathe-, Farb- und Speicherhilfen
js/config.js            zentrale Konfiguration: Phasen, Routen, Wegpunkte, Flugparameter, Credits
js/questions.js         Fragen, Antworten, Quellen, Zeitlimits, Flugphasen, Quellenseite
js/state.js             zentrale Zustandsverwaltung + Ereignisbus
js/engine.js            Game Loop (requestAnimationFrame, fester Physik-Zeitschritt)
js/physics.js           Flugphysik (Rollen, Kurvenflug mit Querneigung, Steig-/Sinkflug, Landung)
js/controls.js          Touch- und Tastatursteuerung
js/navigation.js        Routen, Wegpunkte, Richtungspfeil, Flugkorridor, Autopilot-Lenkung
js/camera.js            Kameramodi und Überblendung
js/scene.js             3D-Szene (Three.js): Toon-Shading, Flugfeld, Gebäude, Landschaft, Alpenpanorama, Wolken, Kamera
js/hbtdd.js             3D-Modell der Cessna 172 HB-TDD (Proportionen nach C172 Skyhawk)
js/scene2d.js           2D-Ersatzdarstellung ohne WebGL (bildbasiert)
js/aircraft.js          2D-Flugzeugsprites für die Ersatzdarstellung
js/world.js             Geodaten: See, Wälder, Dörfer, Strassen
js/cockpit.js           dynamisches Cockpit (Yoke, PFD, MFD, Rundinstrumente, Propeller)
js/minimap.js           Übersichtskarte / Navigationsbildschirm
js/animation.js         Zeitleisten und Partikel
js/audio.js             Motor-Synthese, Soundeffekte, Funkrauschen, Sprachausgabe
js/statistics.js        Spielstatistik (LocalStorage; wird zusätzlich in IndexedDB gespeichert)
js/settings.js          Einstellungen (LocalStorage)
js/game.js              Spielregie (Ablauf, Fragen, Autopilot, Game Over, Landung)
js/ui.js                Benutzeroberfläche, Seiten
js/main.js              Start, Vorladen, Fehlerbehandlung
assets/images/          Titel- und Menübilder, App-Icons
assets/audio/           Soundeffekte (WAV); Motor wird live synthetisiert
assets/documents/       Schreiben an den Bundesrat (PDF)
```

## Anpassen

* **Fragen, Antworten, Erklärungen, Quellen, Zeitlimit pro Frage:** `js/questions.js` (`timeLimit` pro Frage optional).
* **Allgemeines Zeitlimit, Flugparameter, Wegpunkte der Fragen, Routen, Credits:** `js/config.js`.
* Die Antwortreihenfolge wird bei jedem Durchgang zufällig gemischt.

## Hinweise

* Sprachausgabe über die Web Speech API (deutsche Stimme des Geräts). Ohne Sprachausgabe läuft das Spiel mit Text weiter.
* Auf dem iPhone ist Web-Audio bei aktiviertem Stumm-Schalter lautlos.
* Lokaler Test ohne Service Worker: `index.html?nosw`.
* Testmodus: `index.html?debug=1&ts=4&ap=1&autostart=1` (4-fache Zeit, Autopilot, Direktstart); `&render=2d` erzwingt die 2D-Darstellung, `&quality=high` die höchste Grafikstufe.
* Unabhängiges, politisches Spiel. Keine offizielle Anwendung des Bundesrates oder des Flugfeldes LSZK. Vereinfachte Platzrunde – keine Navigationshilfe für reale Flüge.
