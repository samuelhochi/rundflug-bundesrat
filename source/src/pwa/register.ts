/** Registrierung des Service Workers (Offline-Betrieb) und Update-Erkennung. */
type Listener = (s: PwaState) => void;
export interface PwaState { supported: boolean; ready: boolean; updateReady: boolean; offline: boolean; error?: string }

let state: PwaState = { supported: 'serviceWorker' in navigator, ready: false, updateReady: false, offline: !navigator.onLine };
const listeners = new Set<Listener>();
let waiting: ServiceWorker | null = null;
let reg: ServiceWorkerRegistration | null = null;
/** Nur neu laden, wenn der Spieler «Aktualisieren» getippt hat (nicht beim ersten Besuch). */
let userRequestedUpdate = false;

function set(p: Partial<PwaState>) { state = { ...state, ...p }; listeners.forEach((l) => l(state)); }
export function getPwa(): PwaState { return state; }
export function onPwa(l: Listener): () => void { listeners.add(l); return () => listeners.delete(l); }

export function registerSW(): void {
  window.addEventListener('online', () => set({ offline: false }));
  window.addEventListener('offline', () => set({ offline: true }));
  if (!state.supported) return;
  // Kein Service Worker im lokalen Testmodus mit ?nosw
  if (/[?&]nosw\b/.test(location.search)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !userRequestedUpdate) return; reloading = true; location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { scope: './' }).then((r) => {
      reg = r;
      const track = (w: ServiceWorker | null) => {
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) { waiting = w; set({ updateReady: true }); }
          if (w.state === 'activated') set({ ready: true });
        });
      };
      if (r.waiting && navigator.serviceWorker.controller) { waiting = r.waiting; set({ updateReady: true }); }
      track(r.installing);
      r.addEventListener('updatefound', () => track(r.installing));
      navigator.serviceWorker.ready.then(() => set({ ready: true }));
      // Beim Zurückkehren in die App nach Updates suchen
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => undefined); });
    }).catch((e) => set({ error: String(e && e.message ? e.message : e) }));
  });
}

export function applyUpdate(): void {
  userRequestedUpdate = true;
  if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
  else location.reload();
}

export async function checkForUpdate(): Promise<'update' | 'current' | 'unavailable'> {
  if (!reg) return 'unavailable';
  try { await reg.update(); } catch { return 'unavailable'; }
  return reg.waiting || reg.installing ? 'update' : 'current';
}

export function isStandalone(): boolean {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
}
export function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
