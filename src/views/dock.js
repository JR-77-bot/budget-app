// Leiste unten im Daumenbereich: Archiv · Ausgabe erfassen · Töpfe.
import { h, svg, toast } from '../ui/dom.js';
import { openCapture } from './capture.js';
import { UI } from '../ui/icons.js';
import { go } from '../router.js';

export function dock(route) {
  const manage = route.name === 'toepfe' || route.name === 'haendler';
  // Im Topf-Detail wird der Topf gleich vorausgewählt
  const addExpense = () => openCapture(route.name === 'topf' && !route.params[1] ? { potId: route.params[0] } : {});
  return h('nav', { class: 'dock', 'aria-label': 'Hauptnavigation' },
    h('button', { class: `dock-btn${route.name === 'archiv' ? ' active' : ''}`, 'aria-label': 'Archiv', onclick: () => toast('Das Archiv kommt in Etappe 4.') }, svg(UI.archive)),
    h('button', { class: 'dock-main', onclick: addExpense }, svg(UI.mic), 'Ausgabe erfassen'),
    h('button', {
      class: `dock-btn${manage ? ' active' : ''}`, 'aria-label': 'Töpfe und Händler verwalten',
      onclick: () => (manage ? null : go('toepfe')),
    }, svg(UI.pots)));
}
