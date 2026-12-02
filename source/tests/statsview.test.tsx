import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FlightDB, setDB } from '../src/db/db';
import { finishFlight, startFlight, addAnswer } from '../src/db/repository';
import { StatsView } from '../src/components/StatsView';
import type { LegacyBG } from '../src/bridge/legacy';

const BG = {
  config: { version: '3.0.0', title: 't', phases: { taxi: { label: 'Rollen' } } },
  questions: Array.from({ length: 9 }, (_, i) => ({ id: i + 1, phase: 'taxi', tower: 'Frage ' + (i + 1) + '?', category: 'bv' })),
  categories: {},
  stats: { data: {}, startRun: vi.fn(), recordAnswer: vi.fn(), finishRun: vi.fn(), reset: vi.fn() },
  settings: { get: () => undefined, set: vi.fn(), values: {}, onChange: vi.fn() },
  store: { state: { screen: 'page' }, on: vi.fn() },
  ui: { openPage: vi.fn(), backToMenu: vi.fn(), renderStats: vi.fn(), renderSettings: vi.fn(), toast: vi.fn() },
} as unknown as LegacyBG;

describe('Statistikansicht', () => {
  it('zeigt einen leeren Zustand', async () => {
    setDB(new FlightDB('view-empty'));
    render(<StatsView BG={BG} />);
    expect(await screen.findByText(/Noch keine Rundflüge gespeichert/)).toBeTruthy();
  });

  it('zeigt Kennzahlen und wechselt die Ansicht', async () => {
    setDB(new FlightDB('view-data'));
    const uid = await startFlight('3.0.0');
    await addAnswer(uid, 1, true, 4);
    await finishFlight(uid, true, 'Rollen zurück', null);
    render(<StatsView BG={BG} />);
    expect(await screen.findByRole('group', { name: /Landungen: 1/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Funksprüche' }));
    expect(await screen.findByText('Frage 1?')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Verlauf' }));
    expect(await screen.findByText('Gelandet')).toBeTruthy();
  });
});
