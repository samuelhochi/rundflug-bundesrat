/* config.js – zentrale Spielkonfiguration
 * Koordinatensystem der Spielwelt (Meter):
 *   X = Pistenachse in Startrichtung 30 (Kurs 300°), Schwelle Piste 30 bei X=0
 *   Z = links der Pistenachse (Kurs 210°), Y = Höhe über Grund
 * Die Platzrunde ist eine vereinfachte Spielsimulation – keine Navigationshilfe für reale Flüge.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});

  BG.config = {
    version: '3.5.1',
    title: '"Bilaterale III" – Rundflug mit Bundesrat',
    callsign: 'HB-TDD',
    callsignSpoken: 'Hotel Bravo Tango Delta Delta',
    tower: 'LSZK',
    towerSpoken: 'Lima Sierra Zulu Kilo',
    airfield: 'LSZK Speck-Fehraltorf',
    runwayHeading: 300, // Kompasskurs Piste 30
    fieldElevationFt: 1748,

    timeLimit: 20, // Sekunden pro Funkspruch (Standard; pro Frage überschreibbar)
    warnBelow: 5,

    document: {
      title: '«Bundesrat, Sie lüüged mich aa!»',
      subtitle: 'Schreiben an den Bundesrat',
      author: 'Samuel Hochstrasser',
      date: '01.09.2026',
      version: 'V1.7',
      file: 'assets/documents/Bundesrat_Sie_luegen_mich_an_01.09.2026_V1.7.pdf',
    },

    credits: {
      publisher: 'Samuel Hochstrasser · Heimat und Werte',
      concept: 'Samuel Hochstrasser',
      software: 'Entwickelt mit KI-Unterstützung (Claude, Anthropic) nach Konzept des Herausgebers',
      illustrations: 'Menü- und Titelbilder: KI-generierte Cartoon-Illustrationen (Vorlagen des Herausgebers). Spielgrafik: prozedural in Echtzeit gezeichnet.',
      website: 'https://www.heimat-werte.ch',
    },

    // Flugphasen – Anzeige, Kamera
    phases: {
      fuel: { label: 'Tanken & Einsteigen', short: 'Vorfeld' },
      engine: { label: 'Motorstart', short: 'Cockpit' },
      taxi: { label: 'Rollen zur Piste 30', short: 'Taxiing' },
      takeoff: { label: 'Start Piste 30', short: 'Take-off' },
      upwind: { label: 'Upwind', short: 'Steigflug' },
      crosswind: { label: 'Crosswind', short: 'Querabflug' },
      downwind: { label: 'Downwind', short: 'Gegenanflug' },
      base: { label: 'Base', short: 'Queranflug' },
      final: { label: 'Final', short: 'Endanflug' },
      landing: { label: 'Landung Piste 30', short: 'Landung' },
      taxiback: { label: 'Rollen zum Vorfeld', short: 'Vorfeld' },
      // Level 2
      turnaround: { label: 'Wenden am Pistenende', short: 'Wenden' },
      takeoff12: { label: 'Start Piste 12', short: 'Take-off' },
      landing12: { label: 'Landung Piste 12', short: 'Landung' },
    },

    // Schwierigkeitsstufen: Level 2 wird freigeschaltet, wenn in Level 1 jede Antwort schneller als die Grenze war
    difficulties: {
      leicht: { label: 'Leicht', limit: 10 },
      mittel: { label: 'Mittel', limit: 6 },
      schwer: { label: 'Schwer', limit: 3 },
    },
    difficultyOrder: ['leicht', 'mittel', 'schwer'],

    // Geometrie Flugfeld (Weltkoordinaten)
    field: {
      runwayStart: 100, // Pistenschwelle 30 (x), Piste 440 m: x = 100 … 540, Schwelle 12 bei x = 540
      runwayLength: 440,
      runwayWidth: 32,
      parking: { x: 330, z: -100, heading: Math.PI }, // Tankstelle, Nase Richtung Schwelle 30
    },

    // Rollweg zur Piste 30: kurz, die letzten Meter im rechten Winkel zur Piste, dann Ausrichten auf Kurs 300° (Startposition)
    taxiRoute: [[330, -100], [250, -100], [158, -100], [151.9, -98.8], [146.7, -95.3], [143.2, -90.1], [142.0, -84.0], [142, -40], [142, -16], [142, -9], [142.7, -5.6], [144.6, -2.6], [147.6, -0.7], [151.0, 0.0], [164, 0]],
    // befestigter Rollweg (Belag endet am Pistenrand z = −16)
    taxiPaved: [[330, -100], [250, -100], [158, -100], [151.9, -98.8], [146.7, -95.3], [143.2, -90.1], [142.0, -84.0], [142, -40], [142, -16]],
    taxiBackPaved: [[421, -16], [425, -58], [400, -90], [350, -100], [330, -100]],
    // Platzrunde (Rechtsplatzrunde gemäss Skizze): Start → Upwind → Crosswind → Downwind → Base → Final → Piste
    patternRoute: [
      [170, 0], [1550, 0], [1550, -1000], [-1750, -1000], [-1750, 0], [100, 0], [380, 0],
    ],
    // Zurückrollen zum Vorfeld nach der Landung
    taxiBackRoute: [
      [300, 0], [385, 0], [418, -22], [425, -58], [400, -90], [350, -100], [330, -100],
    ],

    // Fragepunkte (Wegpunkte) auf der Platzrunde: Segmentindex + Anteil am Segment
    patternTriggers: {
      q5: { seg: 0, at: 0.45, name: 'Funkpunkt Upwind' },
      q6: { seg: 1, at: 0.25, name: 'Funkpunkt Crosswind' },
      q7: { seg: 2, at: 0.45, name: 'Funkpunkt Downwind' },
      q8: { seg: 3, at: 0.2, name: 'Funkpunkt Base' },
      q9: { seg: 4, at: 0.2, name: 'Funkpunkt Final' },
    },
    turnNames: ['Crosswind-Kurve', 'Downwind-Kurve', 'Base-Kurve', 'Final-Kurve', 'Pistenschwelle 30', 'Ausrollen'],

    // ---------- Level 2: Wenden am Ende der Piste 30, Start Piste 12, Linksplatzrunde (gespiegelt, gleiche Seite des Flugplatzes) ----------
    level2: {
      // nach der Landung auf Piste 30 bis zum Halt auf der Piste ausrollen
      stopRoute: [[300, 0], [400, 0]],
      // langsam zum Pistenende rollen, 180°-Wende (Rechtskurve) und auf die Pistenachse zurück
      backtrackRoute: [[400, 0], [515, 0], [519.5, -0.6], [523.1, -2.8], [525, -7], [523.1, -11.2], [519.5, -13.4], [515, -14], [502, -12.5], [488, -6], [476, -1.2], [468, 0], [464, 0]],
      // Linksplatzrunde Piste 12: Start → Upwind → Crosswind → Downwind → Base → Final → Piste 12
      patternRoute: [[460, 0], [-910, 0], [-910, -1000], [2390, -1000], [2390, 0], [540, 0], [260, 0]],
      // nach der Landung: über den Rollweg zurück zum Vorfeld
      // nach der Landung über den Rollweg bei der Schwelle 30 zum Vorfeld
      taxiBackRoute: [[520, 0], [200, 0], [160, -1.5], [147, -7], [142, -18], [142, -84], [143.2, -90.1], [146.7, -95.3], [151.9, -98.8], [158, -100], [250, -100], [330, -100]],
      triggers: {
        q2: { seg: 0, at: 0.45, name: 'Funkpunkt Upwind' },
        q3: { seg: 1, at: 0.25, name: 'Funkpunkt Crosswind' },
        q4: { seg: 2, at: 0.45, name: 'Funkpunkt Downwind' },
        q5: { seg: 3, at: 0.2, name: 'Funkpunkt Base' },
        q6: { seg: 4, at: 0.2, name: 'Funkpunkt Final' },
      },
      turnNames: ['Crosswind-Kurve', 'Downwind-Kurve', 'Base-Kurve', 'Final-Kurve', 'Pistenschwelle 12', 'Ausrollen'],
    },

    flight: {
      taxiSpeed: 8.2, // m/s
      rotateSpeed: 24,
      liftoffSpeed: 26.5,
      climbSpeed: 31,
      downwindSpeed: 38,
      baseSpeed: 32,
      finalSpeed: 29,
      patternAlt: 300, // m über Grund
      maxBankDeg: 30,
      groundSteerRate: 0.62, // rad/s bei voller Auslenkung
      corridor: { warn: 280, fail: 520, hard: 900, failTime: 6 },
      finalCorridor: { warn: 110, fail: 240, hard: 420, failTime: 5 },
      taxiCorridor: { warn: 11, fail: 22, hard: 40, failTime: 3.5 },
      runwayCorridor: { warn: 9, fail: 16, hard: 30, failTime: 1.2 },
      wrongWayDeg: 115,
      wrongWayTime: 7,
    },

    graphics: {
      low: { pixelRatio: 1, fieldRadius: 2600, treeCount: 140, drawDist: 9000, clouds: 10 },
      medium: { pixelRatio: 1.5, fieldRadius: 3400, treeCount: 240, drawDist: 13000, clouds: 16 },
      high: { pixelRatio: 2, fieldRadius: 4200, treeCount: 360, drawDist: 18000, clouds: 22 },
    },
  };
})();
