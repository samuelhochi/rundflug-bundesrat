# Datenmodell

Alle Daten liegen ausschliesslich auf dem Gerät. Kein Konto, kein Server, keine Übertragung.

## IndexedDB-Datenbank `rundflug-bundesrat` (Dexie, Schema-Version 1)

### Tabelle `flights` – ein Eintrag pro Rundflug
| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | Zahl (auto) | interner Schlüssel |
| `uid` | Text, eindeutig | Rundflug-ID (für Import ohne Duplikate) |
| `startedAt` | ISO-Datum | Start des Rundflugs (Index) |
| `endedAt` | ISO-Datum / null | Ende; `null` solange der Flug läuft |
| `success` | ja/nein | gelandet (Index) |
| `reachedPhase` | Text | erreichte Flugphase |
| `correct`, `answered` | Zahl | richtige / beantwortete Funksprüche |
| `answerTime` | Sekunden | Summe der Antwortzeiten |
| `failKind` | Text / null | `wrong`, `timeout`, `runway`, `corridor`, `taxi`, `nolanding`, `quit`, `unknown` |
| `appVersion` | Text | Spielversion |
| `origin` | Text | `spiel`, `migration` (aus Version 2), `import` |

### Tabelle `answers` – ein Eintrag pro beantworteten Funkspruch
| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | Zahl (auto) | interner Schlüssel |
| `flightUid` | Text | gehört zu `flights.uid` (Index) |
| `questionId` | Zahl 1–9 | Frage (Index) |
| `correct` | ja/nein | richtig beantwortet |
| `seconds` | Sekunden | Antwortzeit (bei Zeitüberschreitung = Zeitlimit) |
| `at` | ISO-Datum | Zeitpunkt |

### Tabelle `meta` – Schlüssel/Wert
`legacyMigrated` (Datum der Übernahme aus Version 2), `legacyTotals` (alte Gesamtzahlen).

## localStorage (unverändert aus Version 2)
- `bg3.stats.v1` – bisherige Zusammenfassung (wird vom Ergebnisbildschirm weiter genutzt).
- `bg3.settings.v1` – Einstellungen; neu zusätzlich `theme` (`system` | `light` | `dark`).
- `bg3.installHint.dismissed` – Installationshinweis ausgeblendet.

## Sicherungsdatei (JSON)
```json
{ "format": "rundflug-bundesrat-backup", "version": 1, "exportedAt": "…", "appVersion": "3.0.0",
  "flights": [ … ], "answers": [ … ], "settings": { … } }
```
Import prüft Format, Version und Felder; vorhandene `uid` werden übersprungen.

## Statistiken (berechnet in `source/src/stats/compute.ts`)
Rundflüge, Landungen, Erfolgsquote, Trefferquote, Ø Antwortzeit (richtige Antworten), Bestzeit und bester Schnitt (gelandete Flüge), aktuelle und beste Landeserie, Abbruchgründe, Abbruchphasen, Trefferquote und Ø Zeit je Frage, Verlauf der Antwortzeit (letzte 20 Landungen).
