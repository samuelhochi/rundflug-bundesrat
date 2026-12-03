/**
 * Brücke zwischen dem bestehenden Spiel (klassisches JavaScript, Namensraum window.BG)
 * und der neuen App-Hülle. Die Spiellogik selbst wird nicht verändert: Die Hülle hängt sich
 * nur an die vorhandenen Statistik-Aufrufe an und speichert die Daten zusätzlich in IndexedDB.
 */
import { addAnswer, closeOpenFlights, finishFlight, migrateLegacy, startFlight } from '../db/repository';
import type { FailKind } from '../db/types';

export interface LegacyQuestion { id: number; phase: string; tower: string; category: string; num?: number; level?: number }
export interface LegacyBG {
  started?: boolean;
  config: { version: string; title: string; phases: Record<string, { label: string }> };
  questions: LegacyQuestion[];
  questions2?: LegacyQuestion[];
  categories: Record<string, { label: string; color: string }>;
  stats: {
    data: Record<string, unknown>;
    startRun: (level?: number) => void;
    recordAnswer: (qid: number, correct: boolean, seconds: number) => void;
    finishRun: (success: boolean, phase: string) => unknown;
    reset: () => void;
  };
  settings: {
    get: (k: string) => unknown;
    set: (k: string, v: unknown) => void;
    values: Record<string, unknown>;
    onChange: (fn: (k: string, v: unknown) => void) => void;
  };
  store: { state: { screen: string }; on: (e: string, fn: (c: Record<string, unknown>) => void) => void };
  ui: {
    openPage: (n: string) => void;
    backToMenu: () => void;
    renderStats: () => void;
    renderSettings: () => void;
    toast: (m: string) => void;
    updateSoundBtn?: () => void;
  };
  game?: { failInfo?: { kind?: string } | null; toMenu: () => void };
}

declare global {
  interface Window { BG?: LegacyBG }
}

export function getBG(): LegacyBG | null {
  return window.BG && window.BG.stats && window.BG.ui ? window.BG : null;
}

let currentFlight: Promise<string> | null = null;
const KNOWN: FailKind[] = ['wrong', 'timeout', 'runway', 'corridor', 'taxi', 'nolanding'];

/** Hängt die Datenbank an die bestehende Statistik an. */
export function attachStatsBridge(BG: LegacyBG): void {
  const s = BG.stats;
  const version = BG.config.version;
  // Einmalige Übernahme der alten Daten (localStorage bleibt erhalten)
  migrateLegacy(s.data as never).catch((e) => console.warn('Migration', e));
  closeOpenFlights().catch(() => undefined);

  const origStart = s.startRun.bind(s);
  const origAnswer = s.recordAnswer.bind(s);
  const origFinish = s.finishRun.bind(s);

  s.startRun = (level?: number) => {
    origStart(level);
    const difficulty = String(BG.settings.get('difficulty') || 'leicht');
    currentFlight = startFlight(version, { level: level || 1, difficulty }).catch((e) => { console.warn(e); return ''; });
  };
  s.recordAnswer = (qid, correct, seconds) => {
    origAnswer(qid, correct, seconds);
    const p = currentFlight;
    if (p) p.then((uid) => { if (uid) return addAnswer(uid, Number(qid), !!correct, Number(seconds) || 0); }).catch((e) => console.warn(e));
  };
  s.finishRun = (success, phase) => {
    const res = origFinish(success, phase);
    const p = currentFlight;
    currentFlight = null;
    const k = BG.game?.failInfo?.kind as FailKind | undefined;
    const kind: FailKind = success ? 'unknown' : k && KNOWN.includes(k) ? k : 'unknown';
    if (p) p.then((uid) => { if (uid) return finishFlight(uid, !!success, String(phase || ''), success ? null : kind); }).catch((e) => console.warn(e));
    return res;
  };

  // Rundflug über «Beenden» verlassen → als «Selbst beendet» speichern
  if (BG.game) {
    const g = BG.game;
    const origToMenu = g.toMenu.bind(g);
    g.toMenu = () => {
      const p = currentFlight;
      if (p) {
        currentFlight = null;
        p.then((uid) => { if (uid) return finishFlight(uid, false, phaseLabel(BG), 'quit'); }).catch(() => undefined);
      }
      origToMenu();
    };
  }
}

function phaseLabel(BG: LegacyBG): string {
  const st = BG.store.state as unknown as { phase?: string };
  return (st.phase && BG.config.phases[st.phase]?.label) || '–';
}
