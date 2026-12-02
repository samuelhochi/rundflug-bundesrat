import Dexie, { type Table } from 'dexie';
import type { Answer, Flight, Meta } from './types';

export class FlightDB extends Dexie {
  flights!: Table<Flight, number>;
  answers!: Table<Answer, number>;
  meta!: Table<Meta, string>;

  constructor(name = 'rundflug-bundesrat') {
    super(name);
    // Schema v1 – Indizes nur auf Feldern, nach denen gesucht wird.
    this.version(1).stores({
      flights: '++id, &uid, startedAt, success',
      answers: '++id, flightUid, questionId, [flightUid+questionId]',
      meta: 'key',
    });
  }
}

let instance: FlightDB | null = null;
export function getDB(): FlightDB {
  if (!instance) instance = new FlightDB();
  return instance;
}
/** Nur für Tests: eigene Datenbank setzen */
export function setDB(db: FlightDB): void {
  instance = db;
}
