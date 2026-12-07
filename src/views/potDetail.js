// Ein Topf im Detail: Zahlen des Monats und seine Ausgaben.
import { h, svg } from '../ui/dom.js';
import { pill, headline, money, potIconBadge, progressBar, stat, topBar, emptyState } from '../ui/components.js';
import { UI, potColor } from '../ui/icons.js';
import { formatCents } from '../logic/money.js';
import { formatDate, monthLabel, monthOfDate } from '../logic/months.js';
import { state, potById, merchantById } from '../store.js';
import { openPotForm } from './potForm.js';
import { openExpenseForm } from './expenseForm.js';
import { back } from '../router.js';

export function potDetailView(potId, month = state.current) {
  const pot = potById(potId);
  const row = state.ledger[month]?.pots[potId];
  if (!pot || !row) {
    return h('main', { class: 'view' }, topBar({ back }), emptyState('Diesen Topf gibt es nicht mehr.'));
  }
  const net = row.spent - row.credits;
  const expenses = state.data.expenses
    .filter((e) => e.potId === potId && monthOfDate(e.date) === month)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || '').localeCompare(a.createdAt || '')));

  const editBtn = pot.deletedMonth ? null
    : h('button', { class: 'icon-btn', 'aria-label': 'Topf bearbeiten', onclick: () => openPotForm(pot) }, svg(UI.edit));

  return h('main', { class: 'view' },
    topBar({ back, right: editBtn }),
    h('section', { class: 'hero hero-small' },
      pill(`${pot.name} · ${monthLabel(month)}`),
      row.rest >= 0
        ? headline('Noch ', formatCents(row.rest), ' übrig')
        : headline('Schon ', formatCents(-row.rest), ' drüber', { negative: true })),
    h('section', { class: 'card' },
      h('div', { class: 'card-top' }, potIconBadge(pot)),
      progressBar(net, row.available, potColor(pot)),
      h('div', { class: 'stats stats-2' },
        stat('Übertrag', row.carryIn),
        stat('Auffüllung', row.refill),
        stat('Verfügbar', row.available, { strong: true }),
        stat('Ausgegeben', net, { strong: true }))),
    h('h2', { class: 'section-title' }, 'Ausgaben'),
    expenses.length
      ? h('section', { class: 'card expense-list' }, expenses.map((e) => expenseRow(e, { onClick: (x) => openExpenseForm(x) })))
      : emptyState('In diesem Monat noch keine Ausgaben.'));
}

export function expenseRow(e, { onClick } = {}) {
  const merchant = e.merchantId ? merchantById(e.merchantId) : null;
  const title = merchant?.name || e.note || 'Ausgabe';
  return h('button', { class: 'expense-row', onclick: onClick ? () => onClick(e) : null, disabled: !onClick },
    h('div', { class: 'expense-main' },
      h('div', { class: 'expense-title' }, title),
      h('div', { class: 'muted small' }, formatDate(e.date), merchant && e.note ? ` · ${e.note}` : '')),
    h('div', { class: `expense-amount${e.credit ? ' credit' : ''}` }, e.credit ? `+${formatCents(e.amountCents)}` : money(-e.amountCents, { colorNegative: false })));
}
