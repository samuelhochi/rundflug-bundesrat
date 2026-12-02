import { useEffect, useState } from 'react';
import { allAnswers, allFlights, onDataChange } from './db/repository';
import type { Answer, Flight } from './db/types';
import { getPwa, onPwa, type PwaState } from './pwa/register';

/** Welcher Bildschirm des Spiels ist offen? (menu, stats, settings, … oder game) */
export function useOpenScreen(): string {
  const read = () => {
    const open = document.querySelector('.screen.is-open');
    const s = document.body.dataset.screen || '';
    if (s === 'game' || s === 'loading') return s;
    return open ? open.id.replace('screen-', '') : s;
  };
  const [v, setV] = useState(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setV(read()));
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
    document.querySelectorAll('.screen').forEach((el) => mo.observe(el, { attributes: true, attributeFilter: ['class'] }));
    return () => mo.disconnect();
  }, []);
  return v;
}

export function useFlightData(): { flights: Flight[]; answers: Answer[]; loading: boolean; error: string | null; reload: () => void } {
  const [data, setData] = useState<{ flights: Flight[]; answers: Answer[] }>({ flights: [], answers: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => onDataChange(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    let alive = true;
    Promise.all([allFlights(), allAnswers()])
      .then(([flights, answers]) => { if (alive) { setData({ flights, answers }); setError(null); } })
      .catch((e) => { if (alive) setError('Die lokale Datenbank ist nicht verfügbar (' + (e?.message || e) + ').'); })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [tick]);
  return { ...data, loading, error, reload: () => setTick((t) => t + 1) };
}

export function usePwa(): PwaState {
  const [s, setS] = useState(getPwa);
  useEffect(() => onPwa(setS), []);
  return s;
}
