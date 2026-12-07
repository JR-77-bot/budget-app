// Meldet den Service Worker an (Offline-Betrieb) und zeigt „Neue Version verfügbar“.
import { toast } from './ui/dom.js';

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  // Neu laden nur, wenn du auf „Aktualisieren“ getippt hast – nicht beim ersten Einrichten.
  // Die neue Version übernimmt sofort; die laufende Seite lädt sie erst nach dem Tipp.
  const hadController = !!navigator.serviceWorker.controller;
  let updateRequested = false;
  const offerReload = () => toast('Neue Version verfügbar', { label: 'Aktualisieren', run: () => location.reload() });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updateRequested) { updateRequested = false; location.reload(); return; }
    if (hadController) offerReload();
  });

  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offerUpdate = (worker) =>
      toast('Neue Version verfügbar', {
        label: 'Aktualisieren',
        run: () => { updateRequested = true; worker.postMessage('skipWaiting'); },
      });

    // Ältere Versionen warten noch auf den Tipp
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    // Beim Zurückkehren in die App nach Updates schauen (nur wenn online)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {});
    });
  }).catch((err) => console.warn('Service Worker nicht registriert', err));
}
