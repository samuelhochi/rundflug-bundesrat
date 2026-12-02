/**
 * App-Hülle für «"Bilaterale III" – Rundflug mit Bundesrat».
 * Ergänzt das bestehende Spiel um Navigation, Datenbank-Statistik, Datensicherung,
 * Hell/Dunkel-Modus und Offline-Betrieb – ohne die Spiellogik zu verändern.
 */
import './styles.css';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { attachStatsBridge, getBG, type LegacyBG } from './bridge/legacy';
import { StatsView } from './components/StatsView';
import { SettingsExtra } from './components/SettingsExtra';
import { TabBar, TAB_SCREENS } from './components/TabBar';
import { InstallHint } from './components/InstallHint';
import { UpdateBanner } from './components/UpdateBanner';
import { useOpenScreen } from './hooks';
import { registerSW } from './pwa/register';
import { applyTheme, watchSystemTheme, type ThemeMode } from './theme';

function Shell({ BG }: { BG: LegacyBG }) {
  const screen = useOpenScreen();
  const withTabs = TAB_SCREENS.has(screen);
  useEffect(() => {
    if (withTabs) document.body.dataset.tabbar = '1'; else delete document.body.dataset.tabbar;
  }, [withTabs]);
  return (
    <>
      <UpdateBanner visible={withTabs} />
      <InstallHint visible={screen === 'menu'} />
      <TabBar BG={BG} screen={screen} />
    </>
  );
}

function start(BG: LegacyBG) {
  const theme = () => ((BG.settings.get('theme') as ThemeMode) || 'system');
  applyTheme(theme());
  watchSystemTheme(theme);

  attachStatsBridge(BG);

  // Statistikseite: React statt der bisherigen HTML-Liste
  let statsRoot: ReturnType<typeof createRoot> | null = null;
  BG.ui.renderStats = () => {
    const el = document.getElementById('stats-body');
    if (!el) return;
    if (!statsRoot) { el.innerHTML = ''; statsRoot = createRoot(el); statsRoot.render(<StatsView BG={BG} />); }
  };

  // Einstellungen: zusätzliche Abschnitte unter den bestehenden Einstellungen
  const sb = document.getElementById('settings-body');
  if (sb && !document.getElementById('settings-extra')) {
    const extra = document.createElement('div');
    extra.id = 'settings-extra';
    sb.after(extra);
    createRoot(extra).render(<SettingsExtra BG={BG} />);
  }

  const host = document.createElement('div');
  host.id = 'app-shell';
  (document.getElementById('app') || document.body).appendChild(host);
  createRoot(host).render(<Shell BG={BG} />);

  registerSW();
}

const BG = getBG();
if (BG) start(BG);
else console.warn('App-Hülle: Spiel nicht gefunden – nur Offline-Funktion aktiv.'), registerSW();
