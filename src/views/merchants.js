// Händler-Vorlagen verwalten.
import { h, svg } from '../ui/dom.js';
import { headline, topBar, emptyState } from '../ui/components.js';
import { UI, potColor } from '../ui/icons.js';
import { activeMerchants, potById } from '../store.js';
import { openMerchantForm } from './merchantForm.js';
import { back } from '../router.js';
import { manageTabs } from './pots.js';

export function merchantsView() {
  const list = activeMerchants();
  return h('main', { class: 'view' },
    topBar({ back }),
    manageTabs('haendler'),
    h('section', { class: 'hero hero-small' },
      headline('Deine ', 'Händler', '', { tag: 'h1' }),
      h('p', { class: 'hero-sub' }, 'Jeder Händler hat einen Standard-Topf. Die Spracheingabe erkennt Name und Sprech-Varianten.')),
    h('section', { class: 'card expense-list' },
      list.length ? list.map(row) : emptyState('Noch keine Händler.')),
    h('div', { class: 'dash-footer' },
      h('button', { class: 'btn btn-primary btn-block', onclick: () => openMerchantForm() }, svg(UI.plus), 'Neuer Händler')));
}

function row(m) {
  const pot = m.potId ? potById(m.potId) : null;
  const potOk = pot && !pot.deletedMonth;
  const dot = h('span', { class: 'chip-dot' });
  if (potOk) dot.style.setProperty('--c', potColor(pot));
  return h('button', { class: 'expense-row', onclick: () => openMerchantForm(m) },
    h('div', { class: 'expense-main' },
      h('div', { class: 'expense-title' }, m.name),
      h('div', { class: 'muted small merchant-meta' },
        potOk ? [dot, pot.name] : 'noch kein Topf',
        m.aliases?.length ? ` · auch: ${m.aliases.join(', ')}` : '')),
    svg(UI.next, 'chev'));
}
