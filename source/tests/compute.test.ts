import { describe, expect, it } from 'vitest';
import { fmtSeconds, summarize } from '../src/stats/compute';
import type { Answer, Flight } from '../src/db/types';

const f = (i: number, success: boolean, extra: Partial<Flight> = {}): Flight => ({
  uid: 'u' + i, startedAt: `2026-12-0${i}T10:00:00.000Z`, endedAt: `2026-12-0${i}T10:07:00.000Z`, success,
  reachedPhase: success ? 'Rollen zurück' : 'Downwind', correct: success ? 9 : 4, answered: success ? 9 : 5,
  answerTime: success ? 40 + i : 20, failKind: success ? null : 'wrong', appVersion: '3.0.0', origin: 'spiel', ...extra,
});

describe('summarize', () => {
  it('liefert leere Werte ohne Daten', () => {
    const s = summarize([], []);
    expect(s.flights).toBe(0);
    expect(s.successRate).toBe(0);
    expect(s.bestAnswerTime).toBeNull();
    expect(s.perQuestion).toHaveLength(9);
  });

  it('berechnet Quoten, Bestzeit und Serien', () => {
    const flights = [f(1, true), f(2, false), f(3, true), f(4, true)];
    const s = summarize(flights, []);
    expect(s.flights).toBe(4);
    expect(s.landings).toBe(3);
    expect(s.successRate).toBe(75);
    expect(s.correct).toBe(31);
    expect(s.answered).toBe(32);
    expect(s.accuracy).toBe(97);
    expect(s.bestAnswerTime).toBe(41);
    expect(s.currentStreak).toBe(2);
    expect(s.bestStreak).toBe(2);
    expect(s.failKinds).toEqual([{ kind: 'wrong', count: 1 }]);
    expect(s.failPhases).toEqual([{ phase: 'Downwind', count: 1 }]);
    expect(s.trend.map((t) => t.answerTime)).toEqual([41, 43, 44]);
  });

  it('ignoriert laufende Flüge', () => {
    const s = summarize([f(1, false, { endedAt: null, failKind: null })], []);
    expect(s.flights).toBe(0);
  });

  it('wertet Antworten je Frage aus', () => {
    const a = (q: number, correct: boolean, seconds: number): Answer => ({ flightUid: 'u1', questionId: q, correct, seconds, at: '' });
    const s = summarize([], [a(1, true, 4), a(1, true, 6), a(1, false, 20), a(2, false, 3)]);
    expect(s.perQuestion[0]).toEqual({ questionId: 1, attempts: 3, correct: 2, rate: 67, avgSeconds: 5 });
    expect(s.perQuestion[1].rate).toBe(0);
    expect(s.perQuestion[2].attempts).toBe(0);
    expect(s.avgAnswerSeconds).toBe(5);
  });
});

describe('Level 2', () => {
  it('trennt Bestzeiten und zählt Landungen in Level 2', () => {
    const flights = [f(1, true), f(2, true, { level: 2, answerTime: 20, answered: 6, correct: 6 }), f(3, true, { level: 2, answerTime: 18, answered: 6, correct: 6 })];
    const s = summarize(flights, []);
    expect(s.landings).toBe(3);
    expect(s.landingsL2).toBe(2);
    expect(s.bestAnswerTime).toBe(41);
    expect(s.bestAnswerTimeL2).toBe(18);
    expect(s.trend).toHaveLength(1);
  });
});

describe('fmtSeconds', () => {
  it('formatiert wie das Spiel', () => {
    expect(fmtSeconds(null)).toBe('–');
    expect(fmtSeconds(7.25)).toBe('7.3 s');
    expect(fmtSeconds(75.5)).toBe('1:15.5 min');
  });
});
