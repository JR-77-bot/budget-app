// Meldet den Service Worker an (Offline-Betrieb) und zeigt „Neue Version verfügbar“.
import { toast } from './ui/dom.js';

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  // Neu laden nur, wenn du auf „Aktualisieren“ getippt hast – nicht beim ersten Einrichten.
  let updateRequested = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!updateRequested) return;
    updateRequested = false;
    location.reload();
  });

  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offerUpdate = (worker) =>
      toast('Neue Version verfügbar', {
        label: 'Aktualisieren',
        run: () => { updateRequested = true; worker.postMessage('skipWaiting'); },
      });

    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
      });
    });
    // Beim Zurückkehren in die App nach Updates schauen (nur wenn online)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {});
    });
  }).catch((err) => console.warn('Service Worker nicht registriert', err));
}
