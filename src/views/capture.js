// „Ausgabe erfassen“: Händler antippen → direkt Betrag eingeben.
// (Die Spracheingabe kommt in Etappe 3 hier dazu.)
import { h, svg } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { UI, potColor } from '../ui/icons.js';
import { state, potById } from '../store.js';
import { openExpenseForm } from './expenseForm.js';

/** Händler, die oft genutzt werden, zuerst. */
function merchantsByUse() {
  const count = new Map();
  for (const e of state.data.expenses) if (e.merchantId) count.set(e.merchantId, (count.get(e.merchantId) || 0) + 1);
  return [...state.data.merchants].sort((a, b) => (count.get(b.id) || 0) - (count.get(a.id) || 0) || a.name.localeCompare(b.name, 'de'));
}

export function openCapture(preset = {}) {
  const pick = (merchant) => {
    sheet.close();
    openExpenseForm(null, { ...preset, merchantId: merchant?.id ?? null });
  };

  const tiles = merchantsByUse().map((m) => {
    const pot = m.potId ? potById(m.potId) : null;
    const tile = h('button', { class: 'merchant-tile', onclick: () => pick(m) },
      h('span', { class: 'merchant-name' }, m.name),
      h('span', { class: 'merchant-pot' }, pot && !pot.deletedMonth ? h('span', { class: 'chip-dot' }) : null, pot && !pot.deletedMonth ? pot.name : 'noch kein Topf'));
    if (pot) tile.style.setProperty('--c', potColor(pot));
    return tile;
  });

  const sheet = openSheet({
    badge: 'Schnelleingabe',
    title: 'Wo hast du eingekauft?',
    body: h('div', { class: 'capture' },
      h('div', { class: 'merchant-grid' }, tiles),
      h('button', { class: 'btn btn-ghost btn-block', onclick: () => pick(null) }, svg(UI.plus), 'Ohne Händler erfassen')),
  });
  return sheet;
}

