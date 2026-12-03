import type { Answer, FailKind, Flight } from '../db/types';

export interface QuestionStat { questionId: number; attempts: number; correct: number; rate: number; avgSeconds: number | null }
export interface Summary {
  flights: number;
  landings: number;
  successRate: number; // 0..100
  answered: number;
  correct: number;
  accuracy: number; // 0..100
  bestAnswerTime: number | null;
  bestAnswerTimeL2: number | null;
  landingsL2: number;
  bestAvg: number | null;
  avgAnswerSeconds: number | null;
  currentStreak: number;
  bestStreak: number;
  failKinds: { kind: FailKind; count: number }[];
  failPhases: { phase: string; count: number }[];
  perQuestion: QuestionStat[];
  /** Antwortzeit der gelandeten Flüge, chronologisch (max. 20) */
  trend: { date: string; answerTime: number }[];
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function summarize(flights: Flight[], answers: Answer[], questionIds: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9]): Summary {
  const done = flights.filter((f) => f.endedAt != null || f.success);
  const chrono = [...done].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const landed = chrono.filter((f) => f.success);
  const answered = done.reduce((s, f) => s + f.answered, 0);
  const correct = done.reduce((s, f) => s + f.correct, 0);

  const lvl = (f: Flight) => f.level ?? 1;
  let best: number | null = null, bestAvg: number | null = null, bestL2: number | null = null;
  for (const f of landed) {
    if (lvl(f) === 2) { if (f.answerTime > 0 && (bestL2 == null || f.answerTime < bestL2)) bestL2 = f.answerTime; continue; }
    if (f.answerTime > 0 && (best == null || f.answerTime < best)) best = f.answerTime;
    const avg = f.answered ? f.answerTime / f.answered : null;
    if (avg != null && avg > 0 && (bestAvg == null || avg < bestAvg)) bestAvg = avg;
  }

  let cur = 0, bestStreak = 0, run = 0;
  for (const f of chrono) { run = f.success ? run + 1 : 0; bestStreak = Math.max(bestStreak, run); }
  for (let i = chrono.length - 1; i >= 0 && chrono[i].success; i--) cur++;

  const kinds = new Map<FailKind, number>();
  const phases = new Map<string, number>();
  for (const f of chrono) {
    if (f.success) continue;
    const k = f.failKind ?? 'unknown';
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
    const p = f.reachedPhase || '–';
    phases.set(p, (phases.get(p) ?? 0) + 1);
  }

  const perQuestion: QuestionStat[] = questionIds.map((qid) => {
    const list = answers.filter((a) => a.questionId === qid);
    const ok = list.filter((a) => a.correct).length;
    const secs = list.filter((a) => a.correct).map((a) => a.seconds);
    return {
      questionId: qid, attempts: list.length, correct: ok, rate: pct(ok, list.length),
      avgSeconds: secs.length ? round1(secs.reduce((s, x) => s + x, 0) / secs.length) : null,
    };
  });

  const answerSecs = answers.filter((a) => a.correct).map((a) => a.seconds);

  return {
    flights: done.length,
    landings: landed.length,
    successRate: pct(landed.length, done.length),
    answered, correct, accuracy: pct(correct, answered),
    bestAnswerTime: best, bestAnswerTimeL2: bestL2, landingsL2: landed.filter((f) => lvl(f) === 2).length, bestAvg: bestAvg != null ? round1(bestAvg) : null,
    avgAnswerSeconds: answerSecs.length ? round1(answerSecs.reduce((s, x) => s + x, 0) / answerSecs.length) : null,
    currentStreak: cur, bestStreak,
    failKinds: [...kinds].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count),
    failPhases: [...phases].map(([phase, count]) => ({ phase, count })).sort((a, b) => b.count - a.count),
    perQuestion,
    trend: landed.filter((f) => lvl(f) === 1).slice(-20).map((f) => ({ date: f.startedAt, answerTime: f.answerTime })),
  };
}

export const FAIL_LABEL: Record<FailKind, string> = {
  wrong: 'Falsche Antwort',
  timeout: 'Zeit abgelaufen',
  runway: 'Piste verlassen',
  corridor: 'Platzrunde verlassen',
  taxi: 'Rollweg verlassen',
  nolanding: 'Keine Landung',
  quit: 'Selbst beendet',
  unknown: 'Abgebrochen',
};

export function fmtSeconds(sec: number | null | undefined): string {
  if (sec == null || !isFinite(sec)) return '–';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m > 0 ? `${m}:${s.toFixed(1).padStart(4, '0')} min` : `${s.toFixed(1)} s`;
}

function round1(n: number) { return Math.round(n * 10) / 10; }
