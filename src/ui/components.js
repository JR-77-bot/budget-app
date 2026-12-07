// Wiederkehrende Bausteine der Oberfläche.
import { h, svg } from './dom.js';
import { UI, potColor, potIcon, NEGATIVE } from './icons.js';
import { formatCents } from '../logic/money.js';

export const pill = (text, { star = false, color } = {}) =>
  h('div', { class: 'pill', style: color ? { color } : null }, star ? svg(UI.star, 'pill-star') : null, text);

/** Überschrift mit einem kursiven Serifen-Schlüsselwort: headline("Noch ", "482,30 €", " übrig") */
export const headline = (before, keyword, after = '', { negative = false, tag = 'h1' } = {}) =>
  h(tag, { class: 'headline' }, before, h('em', { class: negative ? 'neg' : null }, keyword), after);

export const money = (cents, { colorNegative = true } = {}) =>
  h('span', { class: `money${colorNegative && cents < 0 ? ' neg' : ''}` }, formatCents(cents));

export const potIconBadge = (pot) => {
  const el = svg(potIcon(pot), 'card-icon');
  el.style.color = potColor(pot);
  return el;
};

/** "01 — Lebensmittel" */
export const cardTitle = (index, name) =>
  h('h3', { class: 'card-title' }, index != null ? `${String(index + 1).padStart(2, '0')} — ` : '', name);

export function progressBar(spent, available, color) {
  const over = spent > available;
  const pct = available > 0 ? Math.min(100, (spent / available) * 100) : spent > 0 ? 100 : 0;
  return h('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100 },
    h('div', { class: 'progress-fill', style: { width: `${pct}%`, background: over ? NEGATIVE : color } }));
}

export const stat = (label, cents, { strong = false } = {}) =>
  h('div', { class: `stat${strong ? ' stat-strong' : ''}` },
    h('div', { class: 'stat-label' }, label),
    money(cents));

export const topBar = ({ back, title, right } = {}) =>
  h('header', { class: 'topbar' },
    back ? h('button', { class: 'icon-btn', 'aria-label': 'Zurück', onclick: back }, svg(UI.back)) : h('span', { class: 'icon-btn-spacer' }),
    title ? h('div', { class: 'topbar-title' }, title) : h('span'),
    right || h('span', { class: 'icon-btn-spacer' }));

export const field = (label, input, hint) =>
  h('label', { class: 'field' },
    h('span', { class: 'field-label' }, label),
    input,
    hint ? h('span', { class: 'field-hint' }, hint) : null);

export const emptyState = (text) => h('div', { class: 'empty' }, text);
