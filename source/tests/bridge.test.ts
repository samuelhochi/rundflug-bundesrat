import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FlightDB, setDB } from '../src/db/db';
import { allAnswers, allFlights } from '../src/db/repository';
import { attachStatsBridge, type LegacyBG } from '../src/bridge/legacy';

function fakeBG(): LegacyBG {
  const calls: string[] = [];
  return {
    config: { version: '3.0.0', title: 't', phases: { downwind: { label: 'Downwind' } } },
    questions: [], categories: {},
    stats: {
      data: {},
      startRun: () => calls.push('start'),
      recordAnswer: () => calls.push('answer'),
      finishRun: () => { calls.push('finish'); return { ok: true }; },
      reset: () => calls.push('reset'),
    },
    settings: { get: () => undefined, set: () => undefined, values: {}, onChange: () => undefined },
    store: { state: { screen: 'game', phase: 'downwind' } as never, on: () => undefined },
    ui: { openPage: vi.fn(), backToMenu: vi.fn(), renderStats: vi.fn(), renderSettings: vi.fn(), toast: vi.fn() },
    game: { failInfo: null, toMenu: vi.fn() },
  } as LegacyBG;
}

const flush = () => new Promise((r) => setTimeout(r, 60));
let n = 0;
beforeEach(() => { setDB(new FlightDB('bridge-' + ++n)); });

describe('Brücke zum Spiel', () => {
  it('ruft die Originalfunktionen auf und speichert zusätzlich in der Datenbank', async () => {
    const BG = fakeBG();
    attachStatsBridge(BG);
    BG.stats.startRun();
    BG.stats.recordAnswer(1, true, 3.5);
    BG.stats.recordAnswer(2, false, 20);
    BG.game!.failInfo = { kind: 'timeout' };
    const res = BG.stats.finishRun(false, 'Crosswind');
    expect(res).toEqual({ ok: true }); // Rückgabewert des Spiels bleibt erhalten
    await flush();
    const [f] = await allFlights();
    expect(f).toMatchObject({ success: false, correct: 1, answered: 2, failKind: 'timeout', reachedPhase: 'Crosswind' });
    expect(await allAnswers()).toHaveLength(2);
  });

  it('speichert Level und Schwierigkeit', async () => {
    const BG = fakeBG();
    BG.settings.get = (k: string) => (k === 'difficulty' ? 'schwer' : undefined);
    attachStatsBridge(BG);
    BG.stats.startRun(2);
    BG.stats.finishRun(true, 'Rollen zum Vorfeld');
    await flush();
    const [f] = await allFlights();
    expect(f).toMatchObject({ level: 2, difficulty: 'schwer', success: true });
  });

  it('speichert einen über «Beenden» verlassenen Flug als selbst beendet', async () => {
    const BG = fakeBG();
    const toMenu = BG.game!.toMenu as ReturnType<typeof vi.fn>;
    attachStatsBridge(BG);
    BG.stats.startRun();
    BG.game!.toMenu();
    expect(toMenu).toHaveBeenCalled();
    await flush();
    const [f] = await allFlights();
    expect(f).toMatchObject({ success: false, failKind: 'quit', reachedPhase: 'Downwind' });
  });
});
