# "Bilaterale III" – Rundflug mit Bundesrat

Politisches Flug- und Wissensspiel für das iPhone (Hochformat). Der Spieler fliegt die Cessna **HB-TDD** eine komplette Platzrunde um das Flugfeld **LSZK Speck-Fehraltorf** und beantwortet neun Funksprüche des Towers zu Bundesverfassung, direkter Demokratie und dynamischer Rechtsübernahme.

Grundlage: Schreiben «Bundesrat, Sie lüüged mich aa!» von Samuel Hochstrasser, 01.09.2026, V1.7 (`assets/documents/`).

## Veröffentlichung auf GitHub Pages

1. Neues Repository anlegen und den gesamten Inhalt dieses Ordners hochladen (inkl. `.nojekyll`).
2. *Settings → Pages → Source: Deploy from a branch*, Branch `main`, Ordner `/ (root)`.
3. Nach ca. einer Minute ist das Spiel unter `https://<benutzer>.github.io/<repository>/` erreichbar.
4. Auf dem iPhone in Safari öffnen → *Teilen → Zum Home-Bildschirm* für Vollbild-Betrieb.

Keine Installation, keine Anmeldung, keine kostenpflichtigen Dienste. Läuft vollständig im Browser. Die 3D-Grafik nutzt die freie Bibliothek **Three.js r128** (MIT-Lizenz), die beim Start kostenlos von cdnjs geladen wird (Ersatzquelle jsDelivr). Ohne WebGL oder ohne Internet startet das Spiel automatisch in der 2D-Darstellung.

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

## Projektstruktur

```
index.html              Einstieg, alle Bildschirme
manifest.webmanifest    Web-App-Manifest (Home-Bildschirm)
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
js/statistics.js        Flugstatistik (LocalStorage)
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
* Testmodus: `index.html?debug=1&ts=4&ap=1&autostart=1` (4-fache Zeit, Autopilot, Direktstart); `&render=2d` erzwingt die 2D-Darstellung, `&quality=high` die höchste Grafikstufe.
* Unabhängiges, politisches Spiel. Keine offizielle Anwendung des Bundesrates oder des Flugfeldes LSZK. Vereinfachte Platzrunde – keine Navigationshilfe für reale Flüge.
