import { useState } from 'react';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { isIOS, isStandalone } from '../pwa/register';

const KEY = 'bg3.installHint.dismissed';

export function InstallSteps() {
  return (
    <ol className="tw-m-0 tw-flex tw-flex-col tw-gap-1.5 tw-pl-5 tw-text-[14px] tw-leading-snug">
      <li>Unten in Safari auf <b>Teilen</b> <Share size={14} aria-hidden="true" className="tw-inline tw-align-[-2px]" /> tippen (evtl. zuerst auf «…»).</li>
      <li><b>Zum Home-Bildschirm</b> <PlusSquare size={14} aria-hidden="true" className="tw-inline tw-align-[-2px]" /> wählen.</li>
      <li>Mit <b>Hinzufügen</b> bestätigen – das Spiel startet dann wie eine App im Vollbild.</li>
    </ol>
  );
}

/** Kompakter Hinweis oben links im Hauptmenü (nur iPhone/iPad in Safari, nicht installiert, nicht weggeklickt). */
export function InstallHint({ visible }: { visible: boolean }) {
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem(KEY); } catch { return false; } });
  const [open, setOpen] = useState(false);
  if (!visible || hidden || isStandalone() || !isIOS()) return null;
  const close = () => { setHidden(true); try { localStorage.setItem(KEY, '1'); } catch { /* ignorieren */ } };
  if (!open) {
    return (
      <div className="app-glass app-install">
        <button type="button" className="app-install-pill" onClick={() => setOpen(true)} aria-expanded="false">
          <Smartphone size={16} aria-hidden="true" />Als App installieren
        </button>
      </div>
    );
  }
  return (
    <div className="app-glass app-install is-open" role="dialog" aria-label="Als App installieren">
      <div className="tw-flex tw-items-start tw-gap-2">
        <b className="tw-flex-1 tw-text-[15px]">Als App installieren</b>
        <button type="button" className="app-icon-btn" onClick={() => setOpen(false)} aria-label="Hinweis einklappen"><X size={18} /></button>
      </div>
      <InstallSteps />
      <button type="button" className="tw-self-start tw-border-0 tw-bg-transparent tw-p-0 tw-text-[13px] tw-font-bold app-muted tw-min-h-[44px]" onClick={close}>Nicht mehr anzeigen</button>
    </div>
  );
}
