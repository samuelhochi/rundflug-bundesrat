# Architektur

**Hybrid:** Das bestehende Spiel bleibt unverändertes klassisches JavaScript mit Three.js (Namensraum `window.BG`). Eine neue **App-Hülle** in React/TypeScript ergänzt alles, was eine iPhone-App ausmacht. So bleiben Spiellogik und Grafik unangetastet, und es gibt keine riskante Neuentwicklung.

```
index.html ──► vendor/three.min.js, js/*.js  (Spiel, BG.*)
          └──► app/shell.js (React-Hülle, ES-Modul)
                  ├─ bridge/legacy.ts   hängt sich an BG.stats (startRun, recordAnswer, finishRun) und BG.game.toMenu
                  ├─ db/ (Dexie)        IndexedDB: flights, answers, meta; Migration, Sicherung
                  ├─ stats/compute.ts   reine Berechnungsfunktionen (getestet)
                  ├─ components/        TabBar, StatsView, SettingsExtra, InstallHint, UpdateBanner
                  ├─ pwa/register.ts    Service-Worker-Registrierung, Update-Erkennung
                  └─ theme.ts           Hell/Dunkel
sw.js  ◄── source/scripts/build-sw.mjs  (Precache-Liste + Inhalts-Hash)
```

Technik: React 18, TypeScript 5, Vite 5, Tailwind CSS 3 (Präfix `tw-`, ohne Preflight – das Spiel-CSS bleibt unberührt), Lucide-Icons, Dexie 4, Vitest + Testing Library + fake-indexeddb.

Erweitern: Neue Bildschirme als React-Komponente in `source/src/components/` anlegen und in `main.tsx` einhängen; neue Datenfelder über eine neue Dexie-Schema-Version (`this.version(2).stores(…)`) mit Upgrade-Funktion.
