// Formular: Topf anlegen / bearbeiten / löschen.
import { h, svg, toast } from '../ui/dom.js';
import { openSheet, confirmSheet } from '../ui/sheet.js';
import { field } from '../ui/components.js';
import { COLORS, COLOR_NAMES, POT_ICONS, POT_ICON_NAMES, UI } from '../ui/icons.js';
import { centsToInput, formatCents, parseAmountInput } from '../logic/money.js';
import { refillFor } from '../logic/ledger.js';
import { monthLabel, monthOfDate } from '../logic/months.js';
import { batch, newId } from '../db.js';
import { state, refresh, activePots, activeMerchants } from '../store.js';

export function openPotForm(pot = null) {
  const isNew = !pot;
  const month = state.current;
  const currentRefill = pot ? refillFor(state.data.refills, pot.id, month) : 0;
  const usedColors = new Set(activePots().map((p) => p.color));
  let color = pot?.color || Object.keys(COLORS).find((c) => !usedColors.has(c)) || 'violet';
  let icon = pot?.icon || 'coins';

  const nameInput = h('input', { class: 'input', type: 'text', value: pot?.name || '', placeholder: 'z. B. Apotheke', autocomplete: 'off', enterkeyhint: 'next' });
  const refillInput = h('input', {
    class: 'input input-money', type: 'text', inputmode: 'decimal', placeholder: '0,00',
    value: currentRefill ? centsToInput(currentRefill) : '', enterkeyhint: 'done',
  });
  const error = h('p', { class: 'form-error', hidden: true });

  const colorRow = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Farbe' });
  const iconGrid = h('div', { class: 'icon-grid', role: 'radiogroup', 'aria-label': 'Symbol' });

  function paint() {
    colorRow.replaceChildren(...Object.entries(COLORS).map(([key, hex]) =>
      h('button', {
        type: 'button', class: `swatch${key === color ? ' selected' : ''}`, style: { '--c': hex },
        role: 'radio', 'aria-checked': String(key === color), 'aria-label': COLOR_NAMES[key],
        onclick: () => { color = key; paint(); },
      })));
    iconGrid.replaceChildren(...POT_ICON_NAMES.map((key) => {
      const b = h('button', {
        type: 'button', class: `icon-choice${key === icon ? ' selected' : ''}`, role: 'radio', 'aria-checked': String(key === icon),
        'aria-label': key, onclick: () => { icon = key; paint(); },
      }, svg(POT_ICONS[key]));
      b.style.color = key === icon ? COLORS[color] : '';
      return b;
    }));
  }
  paint();

  async function save() {
    const name = nameInput.value.trim();
    const raw = refillInput.value.trim();
    const refill = raw ? parseAmountInput(raw) : 0;
    if (!name) return showError('Bitte gib dem Topf einen Namen.');
    if (refill == null || refill < 0) return showError('Die Auffüllung ist kein gültiger Betrag, z. B. 250 oder 250,00.');
    const clash = activePots().find((p) => p.id !== pot?.id && p.name.toLowerCase() === name.toLowerCase());
    if (clash) return showError(`Es gibt schon einen Topf „${clash.name}“.`);

    const id = pot?.id || newId();
    const ops = [];
    const order = pot ? pot.order : Math.max(-1, ...state.data.pots.map((p) => p.order ?? 0)) + 1;
    ops.push({ store: 'pots', put: { ...(pot || {}), id, name, color, icon, order, createdMonth: pot?.createdMonth || month, deletedMonth: pot?.deletedMonth ?? null } });
    if (isNew ? refill > 0 : refill !== currentRefill) {
      ops.push({ store: 'refills', put: { id: `${id}@${month}`, potId: id, fromMonth: month, amountCents: refill } });
    }
    await batch(ops);
    sheet.close();
    await refresh();
    toast(isNew ? `Topf „${name}“ angelegt` : 'Gespeichert');
  }

  function showError(text) {
    error.textContent = text;
    error.hidden = false;
  }

  const refillHint = pot && state.firstOpen < month
    ? `Gilt ab ${monthLabel(month)}. Frühere Monate behalten ihren Wert.`
    : `Gilt ab ${monthLabel(month)}. Abgeschlossene Monate behalten ihren alten Wert.`;

  const sheet = openSheet({
    badge: isNew ? 'Neuer Topf' : 'Topf bearbeiten',
    title: isNew ? 'Topf anlegen' : pot.name,
    body: h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); save(); } },
      field('Name', nameInput),
      field('Farbe', colorRow),
      field('Symbol', iconGrid),
      field('Monatliche Auffüllung (€)', refillInput, refillHint),
      error,
      pot ? h('button', { type: 'button', class: 'btn btn-text-danger', onclick: () => deletePot(pot, sheet) }, svg(UI.trash), 'Topf löschen') : null,
      h('button', { type: 'submit', hidden: true })),
    actions: [
      h('button', { class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Abbrechen'),
      h('button', { class: 'btn btn-primary', onclick: save }, isNew ? 'Anlegen' : 'Speichern'),
    ],
  });
  if (isNew) setTimeout(() => nameInput.focus(), 300);
}

async function deletePot(pot, sheet) {
  const from = state.firstOpen; // erster noch offener Monat
  const openExpenses = state.data.expenses.filter((e) => e.potId === pot.id && monthOfDate(e.date) >= from);
  const sum = openExpenses.reduce((s, e) => s + (e.credit ? -e.amountCents : e.amountCents), 0);
  const merchants = activeMerchants().filter((m) => m.potId === pot.id);

  const parts = ['Ausgaben aus abgeschlossenen Monaten bleiben im Archiv erhalten.'];
  if (openExpenses.length) parts.push(`${openExpenses.length} Ausgabe${openExpenses.length === 1 ? '' : 'n'} aus dem offenen Monat (${formatCents(sum)}) ${openExpenses.length === 1 ? 'wird' : 'werden'} mit gelöscht.`);
  if (merchants.length) parts.push(`${merchants.map((m) => m.name).join(', ')} ${merchants.length === 1 ? 'hat' : 'haben'} danach keinen Standard-Topf mehr.`);

  const ok = await confirmSheet({
    title: `„${pot.name}“ löschen?`,
    text: parts.join(' '),
    confirmLabel: 'Löschen',
    danger: true,
  });
  if (!ok) return;

  await batch([
    { store: 'pots', put: { ...pot, deletedMonth: from } },
    ...openExpenses.map((e) => ({ store: 'expenses', delete: e.id })),
    ...merchants.map((m) => ({ store: 'merchants', put: { ...m, potId: null } })),
  ]);
  sheet.close();
  await refresh();
  toast(`Topf „${pot.name}“ gelöscht`);
}

/** Reihenfolge ändern: dir = -1 (nach oben) oder +1 (nach unten) */
export async function movePot(pot, dir) {
  const list = activePots();
  const i = list.findIndex((p) => p.id === pot.id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await batch(list.map((p, k) => ({ store: 'pots', put: { ...p, order: k } })));
  await refresh();
}
