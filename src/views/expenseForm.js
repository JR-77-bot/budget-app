// Formular: Ausgabe erfassen, bearbeiten, löschen.
import { h, svg, toast } from '../ui/dom.js';
import { openSheet, confirmSheet } from '../ui/sheet.js';
import { field } from '../ui/components.js';
import { UI, potColor } from '../ui/icons.js';
import { centsToInput, formatCents, parseAmountInput } from '../logic/money.js';
import { firstDayOf, lastDayOf, monthLabel, monthOfDate, todayISO } from '../logic/months.js';
import { batch, newId, put, remove } from '../db.js';
import { state, refresh, activePots, potById, merchantById, isClosed } from '../store.js';

/**
 * Öffnet das Formular.
 * expense: bestehende Ausgabe (bearbeiten) oder null (neu)
 * preset: { merchantId, potId, amountCents, credit, note, date } für neue Ausgaben
 */
export function openExpenseForm(expense = null, preset = {}) {
  const isNew = !expense;
  const src = expense || preset;
  let credit = !!src.credit;
  let merchantId = src.merchantId ?? null;
  const usablePot = (id) => (id && potById(id) && !potById(id).deletedMonth ? id : null);
  // Neu: Standard-Topf des Händlers hat Vorrang. Bearbeiten: gespeicherter Topf bleibt.
  let potId = isNew
    ? usablePot(merchantId && merchantById(merchantId)?.potId) ?? src.potId ?? null
    : src.potId;
  if (isNew && !potId && !merchantId && activePots().length === 1) potId = activePots()[0].id;

  const amountInput = h('input', {
    class: 'input input-amount', type: 'text', inputmode: 'decimal', placeholder: '0,00', autocomplete: 'off',
    value: src.amountCents ? centsToInput(src.amountCents) : '', 'aria-label': 'Betrag in Euro', enterkeyhint: 'done',
  });
  const dateInput = h('input', {
    class: 'input', type: 'date', value: src.date || todayISO(),
    min: firstDayOf(state.startMonth), max: lastDayOf(state.current),
  });
  const noteInput = h('input', { class: 'input', type: 'text', value: src.note || '', placeholder: 'optional', autocomplete: 'off', enterkeyhint: 'done' });
  const error = h('p', { class: 'form-error', hidden: true });

  const kindRow = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Art' });
  const merchantRow = h('div', { class: 'chips' });
  let merchantsOpen = false;
  const potRow = h('div', { class: 'chips' });
  const potHint = h('span', { class: 'field-hint' });

  function paint() {
    kindRow.replaceChildren(
      ...[[false, 'Ausgabe'], [true, 'Gutschrift']].map(([val, label]) =>
        h('button', {
          type: 'button', class: `seg${credit === val ? ' selected' : ''}`, role: 'radio', 'aria-checked': String(credit === val),
          onclick: () => { credit = val; paint(); },
        }, label)));

    // Eingeklappt: nur der gewählte Händler und „ändern“. Ausgeklappt: alle Händler.
    const sel = merchantId ? merchantById(merchantId) : null;
    const colorOf = (m) => (m?.potId ? potColor(potById(m.potId)) : null);
    merchantRow.replaceChildren(...(merchantsOpen
      ? [chip('Kein Händler', merchantId === null, () => { merchantId = null; merchantsOpen = false; paint(); }),
        ...state.data.merchants.map((m) => chip(m.name, m.id === merchantId, () => {
          merchantId = m.id;
          if (usablePot(m.potId)) potId = m.potId;
          merchantsOpen = false;
          paint();
        }, colorOf(m)))]
      : [chip(sel ? sel.name : 'Kein Händler', true, () => { merchantsOpen = true; paint(); }, colorOf(sel)),
        h('button', { type: 'button', class: 'link-btn', onclick: () => { merchantsOpen = true; paint(); } }, sel ? 'ändern' : 'auswählen')]));

    const pots = activePots();
    const current = potId ? potById(potId) : null;
    if (current?.deletedMonth) pots.push(current); // alte Ausgabe in gelöschtem Topf
    potRow.replaceChildren(...pots.map((p) => chip(p.name, p.id === potId, () => { potId = p.id; paint(); }, potColor(p))));

    const m = merchantId ? merchantById(merchantId) : null;
    potHint.textContent = m && !m.potId ? `${m.name} hat noch keinen Topf. Deine Wahl wird gemerkt.` : '';
    potHint.hidden = !potHint.textContent;
  }
  paint();

  async function save() {
    let cents = parseAmountInput(amountInput.value);
    if (cents == null || cents === 0) return showError('Bitte gib einen Betrag ein, z. B. 23,50.');
    if (cents < 0) { credit = true; cents = -cents; }
    if (!potId) return showError('Bitte wähle einen Topf.');
    const date = dateInput.value;
    if (!date) return showError('Bitte wähle ein Datum.');
    const month = monthOfDate(date);
    if (month < state.startMonth) return showError(`Die App beginnt mit ${monthLabel(state.startMonth)}. Frühere Daten gehen nicht.`);
    if (month > state.current) return showError(`${monthLabel(month)} hat noch nicht begonnen.`);

    // Abgeschlossener Monat betroffen? Kurz nachfragen.
    const touched = [...new Set([month, expense && monthOfDate(expense.date)].filter(Boolean))].filter(isClosed);
    if (touched.length) {
      const ok = await confirmSheet({
        title: `${touched.map(monthLabel).join(' und ')} ist schon abgeschlossen`,
        text: 'Trotzdem speichern? Die App rechnet den Monat und alle Folgemonate automatisch neu.',
        confirmLabel: 'Speichern',
      });
      if (!ok) return;
    }

    const now = new Date().toISOString();
    const record = {
      ...(expense || {}),
      id: expense?.id || newId(),
      date, amountCents: cents, credit, potId,
      merchantId, note: noteInput.value.trim(),
      createdAt: expense?.createdAt || now, updatedAt: now,
    };
    const ops = [{ store: 'expenses', put: record }];
    const m = merchantId ? merchantById(merchantId) : null;
    if (m && !m.potId) ops.push({ store: 'merchants', put: { ...m, potId } });
    await batch(ops);
    sheet.close();
    await refresh();
    const pot = potById(potId);
    toast(`${credit ? 'Gutschrift' : 'Ausgabe'} ${formatCents(cents)} · ${pot.name}${m && !m.potId ? ' (gemerkt)' : ''}`);
  }

  async function del() {
    const ok = await confirmSheet({
      title: 'Ausgabe löschen?',
      text: `${formatCents(expense.amountCents)} vom ${expense.date.split('-').reverse().join('.')}${isClosed(monthOfDate(expense.date)) ? '. Der Monat ist abgeschlossen und wird neu berechnet.' : '.'}`,
      confirmLabel: 'Löschen', danger: true,
    });
    if (!ok) return;
    await remove('expenses', expense.id);
    sheet.close();
    await refresh();
    toast('Ausgabe gelöscht', { label: 'Rückgängig', run: async () => { await put('expenses', expense); await refresh(); } });
  }

  function showError(text) {
    error.textContent = text;
    error.hidden = false;
  }

  const sheet = openSheet({
    badge: isNew ? 'Neue Ausgabe' : 'Ausgabe bearbeiten',
    title: isNew ? 'Ausgabe erfassen' : (merchantById(merchantId)?.name || 'Ausgabe'),
    body: h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); save(); } },
      h('div', { class: 'amount-row' }, amountInput, h('span', { class: 'amount-euro' }, '€')),
      kindRow,
      field('Topf', potRow, potHint),
      field('Händler', merchantRow),
      field('Datum', dateInput),
      field('Notiz', noteInput),
      error,
      expense ? h('button', { type: 'button', class: 'btn btn-text-danger', onclick: del }, svg(UI.trash), 'Ausgabe löschen') : null,
      h('button', { type: 'submit', hidden: true })),
    actions: [
      h('button', { class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Abbrechen'),
      h('button', { class: 'btn btn-primary', onclick: save }, 'Speichern'),
    ],
  });

  // Direkt im Tipp öffnen, damit iOS die Tastatur zeigt
  if (isNew && !src.amountCents) amountInput.focus();
  return sheet;
}

function chip(label, selected, onclick, color) {
  const el = h('button', { type: 'button', class: `chip${selected ? ' selected' : ''}`, 'aria-pressed': String(selected), onclick },
    color ? h('span', { class: 'chip-dot' }) : null, label);
  if (color) el.style.setProperty('--c', color);
  return el;
}
