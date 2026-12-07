// Töpfe verwalten: anlegen, bearbeiten, sortieren, löschen.
import { h, svg } from '../ui/dom.js';
import { headline, potIconBadge, cardTitle, topBar, emptyState } from '../ui/components.js';
import { UI } from '../ui/icons.js';
import { formatCents } from '../logic/money.js';
import { refillFor } from '../logic/ledger.js';
import { state, activePots } from '../store.js';
import { openPotForm, movePot } from './potForm.js';
import { back, switchTo } from '../router.js';

/** Umschalter oben auf den Verwaltungsseiten. */
export function manageTabs(active) {
  const tabs = [['toepfe', 'Töpfe'], ['haendler', 'Händler'], ['daten', 'Daten']];
  return h('div', { class: 'segmented manage-tabs', role: 'tablist' },
    tabs.map(([key, label]) => h('button', {
      class: `seg${key === active ? ' selected' : ''}`, role: 'tab', 'aria-selected': String(key === active),
      onclick: () => key !== active && switchTo(key),
    }, label)));
}

export function potsView() {
  const pots = activePots();
  const total = pots.reduce((s, p) => s + refillFor(state.data.refills, p.id, state.current), 0);

  return h('main', { class: 'view' },
    topBar({ back }),
    manageTabs('toepfe'),
    h('section', { class: 'hero hero-small' },
      headline('Deine ', 'Budgettöpfe', '', { tag: 'h1' }),
      h('p', { class: 'hero-sub' }, `Zusammen ${formatCents(total)} Auffüllung pro Monat`)),
    h('section', { class: 'list' },
      pots.length ? pots.map((p, i) => row(p, i, pots.length)) : emptyState('Noch keine Töpfe.')),
    h('div', { class: 'dash-footer' },
      h('button', { class: 'btn btn-primary btn-block', onclick: () => openPotForm() }, svg(UI.plus), 'Neuer Topf')));
}

function row(pot, i, count) {
  const refill = refillFor(state.data.refills, pot.id, state.current);
  return h('div', { class: 'card list-row' },
    potIconBadge(pot),
    h('button', { class: 'list-main', onclick: () => openPotForm(pot) },
      cardTitle(i, pot.name),
      h('div', { class: 'muted small' }, refill ? `${formatCents(refill)} pro Monat` : 'Noch keine Auffüllung')),
    h('div', { class: 'order-btns' },
      h('button', { class: 'icon-btn small', 'aria-label': 'Nach oben', disabled: i === 0, onclick: () => movePot(pot, -1) }, svg(UI.up)),
      h('button', { class: 'icon-btn small', 'aria-label': 'Nach unten', disabled: i === count - 1, onclick: () => movePot(pot, 1) }, svg(UI.down))));
}
