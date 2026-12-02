/** Hell/Dunkel-Darstellung. Gespeichert in den bestehenden Spieleinstellungen (Schlüssel «theme»). */
export type ThemeMode = 'system' | 'light' | 'dark';

const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  return mq && mq.matches ? 'dark' : 'light';
}

export function applyTheme(mode: ThemeMode): void {
  const t = resolveTheme(mode);
  document.documentElement.dataset.theme = t;
  document.documentElement.style.colorScheme = t;
}

export function watchSystemTheme(get: () => ThemeMode): void {
  if (!mq) return;
  const fn = () => { if (get() === 'system') applyTheme('system'); };
  if (mq.addEventListener) mq.addEventListener('change', fn); else mq.addListener(fn);
}
