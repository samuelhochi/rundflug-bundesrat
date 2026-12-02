import { beforeEach, describe, expect, it } from 'vitest';
import { FlightDB, setDB } from '../src/db/db';
import {
  addAnswer, allAnswers, allFlights, BackupError, clearAll, closeOpenFlights, exportBackup,
  finishFlight, importBackup, migrateLegacy, parseBackup, startFlight,
} from '../src/db/repository';

let n = 0;
beforeEach(() => { setDB(new FlightDB('test-' + ++n)); });

describe('Rundflüge speichern', () => {
  it('speichert Start, Antworten und Abschluss', async () => {
    const uid = await startFlight('3.0.0');
    await addAnswer(uid, 1, true, 4.24);
    await addAnswer(uid, 2, false, 20);
    await finishFlight(uid, false, 'Upwind', 'wrong');
    const [f] = await allFlights();
    expect(f).toMatchObject({ uid, success: false, correct: 1, answered: 2, answerTime: 24.2, failKind: 'wrong', reachedPhase: 'Upwind' });
    expect(f.endedAt).not.toBeNull();
    expect(await allAnswers()).toHaveLength(2);
  });

  it('markiert offene Flüge als selbst beendet', async () => {
    await startFlight('3.0.0');
    expect(await closeOpenFlights()).toBe(1);
    const [f] = await allFlights();
    expect(f.failKind).toBe('quit');
  });

  it('löscht alles', async () => {
    const uid = await startFlight('3.0.0');
    await addAnswer(uid, 1, true, 3);
    await clearAll();
    expect(await allFlights()).toHaveLength(0);
    expect(await allAnswers()).toHaveLength(0);
  });
});

describe('Migration aus Version 2', () => {
  const legacy = {
    runs: 14, landings: 3,
    lastRuns: [
      { success: true, correct: 9, total: 51.2, date: '2026-11-30T10:00:00.000Z', phase: 'Rollen zurück' },
      { success: false, correct: 3, total: 12, date: '2026-11-29T10:00:00.000Z', phase: 'Crosswind' },
    ],
  };
  it('übernimmt die letzten Rundflüge genau einmal', async () => {
    expect(await migrateLegacy(legacy)).toBe(2);
    expect(await migrateLegacy(legacy)).toBe(0);
    const fl = await allFlights();
    expect(fl).toHaveLength(2);
    expect(fl[0]).toMatchObject({ success: true, answerTime: 51.2, origin: 'migration' });
  });
  it('funktioniert ohne Altdaten', async () => {
    expect(await migrateLegacy(null)).toBe(0);
  });
});

describe('Sicherung', () => {
  it('exportiert und importiert ohne Duplikate', async () => {
    const uid = await startFlight('3.0.0');
    await addAnswer(uid, 1, true, 5);
    await finishFlight(uid, true, 'Rollen zurück', null);
    const backup = await exportBackup('3.0.0', { volume: 0.5 });
    const text = JSON.stringify(backup);

    // Gleiche Datenbank: nichts Neues
    expect(await importBackup(parseBackup(text))).toEqual({ flights: 0, answers: 0 });

    // Neues Gerät: alles wiederhergestellt
    setDB(new FlightDB('restore-' + n));
    expect(await importBackup(parseBackup(text))).toEqual({ flights: 1, answers: 1 });
    const [f] = await allFlights();
    expect(f).toMatchObject({ uid, success: true, origin: 'import' });
    expect(backup.settings).toEqual({ volume: 0.5 });
  });

  it('lehnt ungültige Dateien ab', () => {
    expect(() => parseBackup('kein json')).toThrow(BackupError);
    expect(() => parseBackup('{"format":"anders"}')).toThrow(/keine Sicherung/);
    expect(() => parseBackup('{"format":"rundflug-bundesrat-backup","version":2}')).toThrow(/version/i);
    expect(() => parseBackup('{"format":"rundflug-bundesrat-backup","version":1,"flights":[{"uid":1}],"answers":[]}')).toThrow(/ungültige Rundflüge/);
  });
});
