import { getDB } from './db';
import type { Answer, BackupFile, FailKind, Flight } from './types';

export const uid = (): string =>
  (globalThis.crypto && 'randomUUID' in globalThis.crypto)
    ? globalThis.crypto.randomUUID()
    : 'f-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

const listeners = new Set<() => void>();
export function onDataChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function changed(): void {
  listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
}

/* ---------------- Rundflüge ---------------- */

export async function startFlight(appVersion: string, meta: { level?: number; difficulty?: string } = {}): Promise<string> {
  const f: Flight = {
    uid: uid(), startedAt: new Date().toISOString(), endedAt: null, success: false,
    reachedPhase: '', correct: 0, answered: 0, answerTime: 0, failKind: null, appVersion, origin: 'spiel',
    level: meta.level ?? 1, difficulty: meta.difficulty,
  };
  await getDB().flights.add(f);
  changed();
  return f.uid;
}

export async function addAnswer(flightUid: string, questionId: number, correct: boolean, seconds: number): Promise<void> {
  const db = getDB();
  await db.transaction('rw', db.flights, db.answers, async () => {
    await db.answers.add({ flightUid, questionId, correct, seconds: round1(seconds), at: new Date().toISOString() });
    const f = await db.flights.where('uid').equals(flightUid).first();
    if (f && f.id != null) {
      await db.flights.update(f.id, {
        answered: f.answered + 1,
        correct: f.correct + (correct ? 1 : 0),
        answerTime: round1(f.answerTime + seconds),
      });
    }
  });
  changed();
}

export async function finishFlight(flightUid: string, success: boolean, reachedPhase: string, failKind: FailKind | null): Promise<void> {
  const db = getDB();
  const f = await db.flights.where('uid').equals(flightUid).first();
  if (!f || f.id == null) return;
  await db.flights.update(f.id, { success, reachedPhase, failKind: success ? null : failKind ?? 'unknown', endedAt: new Date().toISOString() });
  changed();
}

/** Abgebrochene Flüge (Spiel beendet ohne Abschluss) nachträglich als «quit» markieren. */
export async function closeOpenFlights(except?: string): Promise<number> {
  const db = getDB();
  const open = await db.flights.filter((f) => f.endedAt == null && f.uid !== except).toArray();
  for (const f of open) {
    await db.flights.update(f.id!, { endedAt: f.startedAt, success: false, failKind: 'quit', reachedPhase: f.reachedPhase || '–' });
  }
  if (open.length) changed();
  return open.length;
}

export async function allFlights(): Promise<Flight[]> {
  return getDB().flights.orderBy('startedAt').reverse().toArray();
}
export async function allAnswers(): Promise<Answer[]> {
  return getDB().answers.toArray();
}

export async function clearAll(): Promise<void> {
  const db = getDB();
  await db.transaction('rw', db.flights, db.answers, async () => {
    await db.flights.clear();
    await db.answers.clear();
  });
  changed();
}

/* ---------------- Migration aus localStorage (Version 2.x) ---------------- */

interface LegacyStats {
  runs?: number; landings?: number; correctTotal?: number; answeredTotal?: number;
  lastRuns?: { success: boolean; correct: number; total: number; date: string; phase?: string }[];
  wrongByQuestion?: Record<string, number>;
}

/**
 * Übernimmt die bisherigen «letzten Rundflüge» (max. 10) aus localStorage einmalig in die Datenbank.
 * Der localStorage-Eintrag bleibt unverändert erhalten (keine Daten gehen verloren).
 */
export async function migrateLegacy(legacy: LegacyStats | null | undefined): Promise<number> {
  const db = getDB();
  const done = await db.meta.get('legacyMigrated');
  if (done?.value) return 0;
  let n = 0;
  if (legacy && Array.isArray(legacy.lastRuns)) {
    const rows: Flight[] = legacy.lastRuns
      .filter((r) => r && r.date)
      .map((r) => ({
        uid: 'legacy-' + r.date, startedAt: r.date, endedAt: r.date, success: !!r.success,
        reachedPhase: r.phase || '', correct: r.correct || 0, answered: r.success ? 9 : Math.min(9, (r.correct || 0) + 1),
        answerTime: r.total || 0, failKind: r.success ? null : 'unknown', appVersion: '2.x', origin: 'migration' as const,
      }));
    for (const row of rows) {
      const exists = await db.flights.where('uid').equals(row.uid).count();
      if (!exists) { await db.flights.add(row); n++; }
    }
  }
  await db.meta.put({ key: 'legacyMigrated', value: new Date().toISOString() });
  await db.meta.put({ key: 'legacyTotals', value: legacy ? { runs: legacy.runs ?? 0, landings: legacy.landings ?? 0 } : null });
  if (n) changed();
  return n;
}

export async function getLegacyTotals(): Promise<{ runs: number; landings: number } | null> {
  const m = await getDB().meta.get('legacyTotals');
  return (m?.value as { runs: number; landings: number } | null) ?? null;
}

/* ---------------- Sicherung ---------------- */

export async function exportBackup(appVersion: string, settings?: Record<string, unknown>): Promise<BackupFile> {
  const flights = (await allFlights()).map(({ id: _id, ...f }) => f);
  const answers = (await allAnswers()).map(({ id: _id, ...a }) => a);
  return { format: 'rundflug-bundesrat-backup', version: 1, exportedAt: new Date().toISOString(), appVersion, flights, answers, settings };
}

export class BackupError extends Error {}

export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new BackupError('Die Datei ist keine gültige Sicherung (kein JSON).'); }
  const b = data as Partial<BackupFile>;
  if (!b || b.format !== 'rundflug-bundesrat-backup') throw new BackupError('Die Datei ist keine Sicherung dieses Spiels.');
  if (b.version !== 1) throw new BackupError('Diese Sicherungsversion wird nicht unterstützt.');
  if (!Array.isArray(b.flights) || !Array.isArray(b.answers)) throw new BackupError('Die Sicherung ist unvollständig.');
  for (const f of b.flights) {
    if (typeof f.uid !== 'string' || typeof f.startedAt !== 'string' || typeof f.success !== 'boolean') throw new BackupError('Die Sicherung enthält ungültige Rundflüge.');
  }
  for (const a of b.answers) {
    if (typeof a.flightUid !== 'string' || typeof a.questionId !== 'number' || typeof a.correct !== 'boolean') throw new BackupError('Die Sicherung enthält ungültige Antworten.');
  }
  return b as BackupFile;
}

/** Fügt eine Sicherung zusammen (bestehende Rundflüge mit gleicher ID werden übersprungen). */
export async function importBackup(b: BackupFile): Promise<{ flights: number; answers: number }> {
  const db = getDB();
  let nf = 0, na = 0;
  await db.transaction('rw', db.flights, db.answers, async () => {
    const existing = new Set((await db.flights.toArray()).map((f) => f.uid));
    const fresh = new Set<string>();
    for (const f of b.flights) {
      if (existing.has(f.uid)) continue;
      await db.flights.add({ ...f, origin: f.origin === 'spiel' ? 'import' : f.origin });
      fresh.add(f.uid); nf++;
    }
    for (const a of b.answers) {
      if (!fresh.has(a.flightUid)) continue;
      await db.answers.add({ ...a }); na++;
    }
  });
  changed();
  return { flights: nf, answers: na };
}

function round1(n: number): number { return Math.round(n * 10) / 10; }
