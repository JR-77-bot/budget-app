// Startseite: Restbudget des Monats und eine Karte pro Topf.
import { h, svg, toast } from '../ui/dom.js';
import { pill, headline, money, potIconBadge, cardTitle, progressBar, stat } from '../ui/components.js';
import { UI, potColor } from '../ui/icons.js';
import { formatCents } from '../logic/money.js';
import { monthLabel, monthName } from '../logic/months.js';
import { state, potsForMonth } from '../store.js';
import { openPotForm } from './potForm.js';
import { go } from '../router.js';

export function dashboardView() {
  const month = state.current;
  const m = state.ledger[month];
  const items = potsForMonth(month);
  const t = m.totals;

  const hero = h('section', { class: 'hero' },
    pill(monthLabel(month), { star: true }),
    t.rest >= 0
      ? headline('Noch ', formatCents(t.rest), ' übrig')
      : headline('Schon ', formatCents(-t.rest), ' drüber', { negative: true }),
    h('p', { class: 'hero-sub' },
      `${formatCents(t.available)} verfügbar · ${formatCents(t.spent - t.credits)} ausgegeben`));

  // Hinweis, wenn ein früherer Monat noch nicht abgeschlossen ist
  const pending = state.closable && state.closable < month
    ? h('button', { class: 'card card-notice', onclick: () => toast('Der Monatsabschluss kommt in Etappe 4.') },
      svg(UI.lock, 'notice-icon'),
      h('div', null,
        h('div', { class: 'notice-title' }, `${monthName(state.closable)} ist noch offen`),
        h('div', { class: 'muted small' }, 'Tippe hier, um den Monat abzuschließen.')),
      svg(UI.next, 'chev'))
    : null;

  const cards = items.length
    ? items.map(({ pot, row }, i) => potCard(pot, row, i))
    : [h('div', { class: 'card empty-card' },
      h('p', { class: 'muted' }, 'Noch keine Töpfe angelegt.'),
      h('button', { class: 'btn btn-primary', onclick: () => openPotForm() }, svg(UI.plus), 'Topf anlegen'))];

  const footer = h('div', { class: 'dash-footer' },
    h('button', { class: 'btn btn-ghost btn-block', onclick: () => openPotForm() }, svg(UI.plus), 'Neuer Topf'),
    state.closable === month
      ? h('button', { class: 'btn btn-ghost btn-block', onclick: () => toast('Der Monatsabschluss kommt in Etappe 4.') }, svg(UI.lock), `${monthName(month)} abschließen`)
      : null);

  return h('main', { class: 'view view-dashboard' }, hero, pending, h('section', { class: 'cards' }, cards), footer);
}

function potCard(pot, row, index) {
  const color = potColor(pot);
  const net = row.spent - row.credits;
  const needsRefill = row.refill === 0 && row.available === 0 && row.count === 0;

  return h('article', {
    class: `card pot-card${row.rest < 0 ? ' is-negative' : ''}`,
    tabindex: 0, role: 'button',
    'aria-label': `${pot.name}: Rest ${formatCents(row.rest)}`,
    onclick: () => go(`topf/${pot.id}`),
    onkeydown: (e) => { if (e.key === 'Enter') go(`topf/${pot.id}`); },
  },
  h('div', { class: 'card-top' }, potIconBadge(pot),
    h('div', { class: 'card-rest' }, h('span', { class: 'stat-label' }, row.rest < 0 ? 'Minus' : 'Rest'), money(row.rest))),
  cardTitle(index, pot.name),
  needsRefill
    ? h('button', {
      class: 'link-btn', onclick: (e) => { e.stopPropagation(); openPotForm(pot); },
    }, 'Monatliche Auffüllung eintragen →')
    : [
      progressBar(net, row.available, color),
      h('div', { class: 'stats' },
        stat('Verfügbar', row.available),
        stat('Ausgegeben', net),
        row.carryIn ? stat('davon Übertrag', row.carryIn) : stat('Auffüllung', row.refill)),
    ]);
}
