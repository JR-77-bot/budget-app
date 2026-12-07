// Einstiegspunkt der App.
import './styles/fonts.css';
import './styles/app.css';
import { seedIfEmpty, requestPersistentStorage } from './db.js';
import { state, refresh, subscribe } from './store.js';
import { onRoute, currentRoute } from './router.js';
import { h } from './ui/dom.js';
import { dashboardView } from './views/dashboard.js';
import { potsView } from './views/pots.js';
import { merchantsView } from './views/merchants.js';
import { dataView } from './views/data.js';
import { potDetailView } from './views/potDetail.js';
import { dock } from './views/dock.js';
import { closingView } from './views/closing.js';
import { archiveView, archiveMonthView, yearView } from './views/archive.js';
import { registerServiceWorker } from './sw-register.js';

const root = document.getElementById('app');

function viewFor(route) {
  switch (route.name) {
    case 'toepfe': return potsView();
    case 'haendler': return merchantsView();
    case 'daten': return dataView();
    case 'abschluss': return closingView(route.params[0]);
    case 'archiv': return route.params[0] ? archiveMonthView(route.params[0], route.params[1]) : archiveView();
    case 'jahr': return yearView(route.params[0]);
    case 'topf': return potDetailView(route.params[0], route.params[1]);
    default: return dashboardView();
  }
}

function render({ newPage = false } = {}) {
  if (!state.ready) return;
  const route = currentRoute();
  const scroll = window.scrollY;
  root.replaceChildren(viewFor(route), dock(route));
  window.__booted = true;
  window.scrollTo(0, newPage ? 0 : scroll);
}

async function start() {
  try {
    await seedIfEmpty();
    subscribe(() => render());
    onRoute(render);
    await refresh();
    requestPersistentStorage();
    registerServiceWorker();
  } catch (err) {
    console.error(err);
    root.replaceChildren(h('main', { class: 'view' },
      h('section', { class: 'hero' },
        h('h1', { class: 'headline' }, 'Die App konnte nicht starten.'),
        h('p', { class: 'hero-sub' }, 'Der Speicher des Browsers ist nicht erreichbar. Im privaten Safari-Modus geht das nicht.'),
        h('p', { class: 'muted small' }, String(err?.message || err)))));
  }
}

// Wird die App nach Tagen wieder geöffnet, kann ein neuer Monat begonnen haben.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.ready) refresh();
});

start();
