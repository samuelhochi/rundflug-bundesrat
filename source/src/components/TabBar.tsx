import { BarChart3, BookOpen, Home, Info, Settings } from 'lucide-react';
import type { LegacyBG } from '../bridge/legacy';

const TABS = [
  { id: 'menu', label: 'Start', Icon: Home },
  { id: 'howto', label: 'Anleitung', Icon: BookOpen },
  { id: 'stats', label: 'Statistik', Icon: BarChart3 },
  { id: 'settings', label: 'Optionen', Icon: Settings },
  { id: 'credits', label: 'Info', Icon: Info },
] as const;

export const TAB_SCREENS = new Set(['menu', 'howto', 'stats', 'settings', 'credits', 'sources', 'review']);

export function TabBar({ BG, screen }: { BG: LegacyBG; screen: string }) {
  if (!TAB_SCREENS.has(screen)) return null;
  const go = (id: string) => {
    if (id === screen) {
      const body = document.querySelector('#screen-' + id + ' .page-body');
      body?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (id === 'menu') BG.ui.backToMenu(); else BG.ui.openPage(id);
  };
  return (
    <nav className="app-tabbar app-glass" aria-label="Hauptnavigation">
      {TABS.map(({ id, label, Icon }) => {
        const active = screen === id;
        return (
          <button key={id} type="button" className={'app-tab' + (active ? ' is-active' : '')} aria-current={active ? 'page' : undefined} onClick={() => go(id)}>
            <Icon size={22} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
