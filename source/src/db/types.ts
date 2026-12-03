/** Datenmodell der lokalen Spieldatenbank (IndexedDB über Dexie). */

export type FailKind = 'wrong' | 'timeout' | 'runway' | 'corridor' | 'taxi' | 'nolanding' | 'quit' | 'unknown';
export type FlightOrigin = 'spiel' | 'migration' | 'import';

/** Ein Rundflug (Start bis Landung oder Abbruch). */
export interface Flight {
  id?: number;
  /** Eindeutige ID für Import/Export ohne Duplikate */
  uid: string;
  startedAt: string; // ISO
  endedAt: string | null; // ISO, null = läuft noch / abgebrochen ohne Abschluss
  success: boolean;
  reachedPhase: string;
  correct: number;
  answered: number;
  /** Summe der Antwortzeiten in Sekunden */
  answerTime: number;
  failKind: FailKind | null;
  appVersion: string;
  origin: FlightOrigin;
  /** Level 1 (Platzrunde Piste 30) oder 2 (Linksplatzrunde Piste 12); fehlt bei älteren Einträgen = 1 */
  level?: number;
  /** Schwierigkeitsstufe beim Flug: leicht | mittel | schwer */
  difficulty?: string;
}

/** Eine einzelne Antwort auf einen Funkspruch. */
export interface Answer {
  id?: number;
  flightUid: string;
  questionId: number;
  correct: boolean;
  seconds: number;
  at: string; // ISO
}

/** Schlüssel/Wert-Tabelle für Metadaten (z. B. Migrationsstatus). */
export interface Meta {
  key: string;
  value: unknown;
}

/** Format der Sicherungsdatei. */
export interface BackupFile {
  format: 'rundflug-bundesrat-backup';
  version: 1;
  exportedAt: string;
  appVersion: string;
  flights: Omit<Flight, 'id'>[];
  answers: Omit<Answer, 'id'>[];
  settings?: Record<string, unknown>;
}
