import { RefreshCw } from 'lucide-react';
import { usePwa } from '../hooks';
import { applyUpdate } from '../pwa/register';

export function UpdateBanner({ visible }: { visible: boolean }) {
  const pwa = usePwa();
  if (!visible || !pwa.updateReady) return null;
  return (
    <div className="app-glass app-update" role="status">
      <span className="tw-flex-1 tw-text-[14px]"><b>Neue Version verfügbar.</b></span>
      <button type="button" className="app-pill" onClick={applyUpdate}><RefreshCw size={16} aria-hidden="true" />Aktualisieren</button>
    </div>
  );
}
