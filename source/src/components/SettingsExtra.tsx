import { useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, Wifi, WifiOff } from 'lucide-react';
import type { LegacyBG } from '../bridge/legacy';
import { usePwa } from '../hooks';
import { applyUpdate, checkForUpdate, isIOS, isStandalone } from '../pwa/register';
import { applyTheme, type ThemeMode } from '../theme';
import { Card, RowButton, Section, Segmented } from './ui';
import { InstallSteps } from './InstallHint';

export function SettingsExtra({ BG }: { BG: LegacyBG }) {
  const [theme, setTheme] = useState<ThemeMode>(((BG.settings.get('theme') as ThemeMode) || 'system'));
  const pwa = usePwa();
  const [busy, setBusy] = useState(false);
  const standalone = isStandalone();

  const changeTheme = (m: ThemeMode) => { setTheme(m); BG.settings.set('theme', m); applyTheme(m); };
  const check = async () => {
    setBusy(true);
    const r = await checkForUpdate();
    setBusy(false);
    BG.ui.toast(r === 'update' ? 'Neue Version wird geladen …' : r === 'current' ? 'Du hast die neuste Version' : 'Update-Prüfung nicht möglich');
  };

  return (
    <div className="tw-flex tw-flex-col tw-gap-4">
      <Section title="Darstellung">
        <Segmented<ThemeMode> label="Erscheinungsbild" value={theme} onChange={changeTheme}
          options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Hell' }, { value: 'dark', label: 'Dunkel' }]} />
        <p className="muted small tw-m-0">Gilt für Menüs und Seiten. Die Flugszene bleibt bei Tageslicht.</p>
      </Section>

      <Section title="App">
        <Card className="tw-flex tw-items-center tw-gap-3 tw-p-3">
          <span className="app-row-icon" aria-hidden="true">{pwa.offline ? <WifiOff size={20} /> : <Wifi size={20} />}</span>
          <span className="tw-flex tw-flex-col">
            <b className="tw-text-[16px]">{pwa.ready ? 'Offline bereit' : pwa.supported ? 'Offline-Daten werden geladen …' : 'Offline nicht verfügbar'}</b>
            <small className="tw-text-[13px] app-muted">{pwa.offline ? 'Du bist offline – das Spiel läuft trotzdem.' : 'Nach dem ersten Laden funktioniert das Spiel auch ohne Internet.'}</small>
          </span>
        </Card>
        {pwa.updateReady
          ? <RowButton icon={<Download size={20} />} title="Update installieren" desc="Eine neue Version ist bereit" onClick={applyUpdate} />
          : <RowButton icon={<RefreshCw size={20} className={busy ? 'tw-animate-spin' : ''} />} title="Nach Updates suchen" desc={'Installierte Version ' + BG.config.version} onClick={check} disabled={busy || !pwa.ready} />}
        {!standalone && (
          <Card className="tw-p-3">
            <div className="tw-mb-2 tw-flex tw-items-center tw-gap-2"><Smartphone size={18} aria-hidden="true" /><b className="tw-text-[16px]">Auf dem Home-Bildschirm installieren</b></div>
            {isIOS() ? <InstallSteps /> : <p className="tw-m-0 tw-text-[14px]">Öffne die Seite auf dem iPhone in Safari und wähle <Share size={14} aria-label="Teilen" className="tw-inline tw-align-[-2px]" /> → «Zum Home-Bildschirm».</p>}
          </Card>
        )}
      </Section>
    </div>
  );
}
