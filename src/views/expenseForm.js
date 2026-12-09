// Formular: Ausgabe erfassen, bearbeiten, löschen.
import { h, svg, toast, onTap } from '../ui/dom.js';
import { openSheet, confirmSheet } from '../ui/sheet.js';
import { field } from '../ui/components.js';
import { UI, potColor } from '../ui/icons.js';
import { centsToInput, formatCents, parseAmountInput } from '../logic/money.js';
import { firstDayOf, lastDayOf, monthLabel, monthOfDate, todayISO } from '../logic/months.js';
import { batch, newId, put, remove } from '../db.js';
import { normalizeName, suggestMerchants } from '../logic/speech.js';
import { state, refresh, activePots, activeMerchants, potById, merchantById, isClosed } from '../store.js';

/**
 * Öffnet das Formular.
 * expense: bestehende Ausgabe (bearbeiten) oder null (neu)
 * preset: { merchantId, potId, amountCents, credit, note, date } für neue Ausgaben
 * opts.recognized: erkannter Sprachtext (zeigt die Bestätigungskarte)
 * opts.newMerchantName: unbekannter Händler aus der Spracheingabe
 */
export function openExpenseForm(expense = null, preset = {}, opts = {}) {
  const { recognized = null } = opts;
  // Gehörter, aber unbekannter Name (z. B. „Anti“). Wählt man dann einen bestehenden Händler,
  // merkt sich die App das Wort als Sprech-Variante.
  const heardName = opts.newMerchantName || null;
  let newMerchantName = heardName;
  const suggestions = heardName ? suggestMerchants(heardName, activeMerchants()) : [];
  // Gibt es einen ähnlichen Händler, wird nicht automatisch ein neuer angelegt.
  let saveNewMerchant = suggestions.length === 0;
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
      ? [chip('Kein Händler', merchantId === null && !newMerchantName, () => { merchantId = null; newMerchantName = null; merchantsOpen = false; paint(); }),
        ...activeMerchants().map((m) => chip(m.name, m.id === merchantId, () => {
          merchantId = m.id;
          newMerchantName = null;
          if (usablePot(m.potId)) potId = m.potId;
          merchantsOpen = false;
          paint();
        }, colorOf(m)))]
      : newMerchantName
        ? [...(suggestions.length ? [h('span', { class: 'chips-label' }, 'Meintest du'),
          ...suggestions.map((m) => chip(m.name, false, () => {
            merchantId = m.id;
            newMerchantName = null;
            if (usablePot(m.potId)) potId = m.potId;
            paint();
          }, colorOf(m))), h('span', { class: 'chips-label' }, 'oder')] : []),
          chip(`Neu: ${newMerchantName}`, true, () => { merchantsOpen = true; paint(); }),
          onTap(h('button', { type: 'button', class: 'link-btn' }, 'ändern'), () => { merchantsOpen = true; paint(); }),
          h('label', { class: 'check-row' },
            h('input', { type: 'checkbox', checked: saveNewMerchant, onchange: (e) => { saveNewMerchant = e.target.checked; paint(); } }),
            h('span', null, `„${newMerchantName}“ als Händler-Vorlage speichern (mit dem gewählten Topf)`))]
        : [chip(sel ? sel.name : 'Kein Händler', true, () => { merchantsOpen = true; paint(); }, colorOf(sel)),
          onTap(h('button', { type: 'button', class: 'link-btn' }, sel ? 'ändern' : 'auswählen'), () => { merchantsOpen = true; paint(); })]));

    const pots = activePots();
    const current = potId ? potById(potId) : null;
    if (current?.deletedMonth) pots.push(current); // alte Ausgabe in gelöschtem Topf
    potRow.replaceChildren(...pots.map((p) => chip(p.name, p.id === potId, () => { potId = p.id; paint(); }, potColor(p))));

    const m = merchantId ? merchantById(merchantId) : null;
    potHint.textContent = m && !m.potId ? `${m.name} hat noch keinen Topf. Deine Wahl wird gemerkt.`
      : !m && newMerchantName && saveNewMerchant ? `Wird der Standard-Topf für ${newMerchantName}.` : '';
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
    // Falsch verstandenes Wort als Sprech-Variante lernen
    let learned = null;
    if (m && heardName) {
      const known = [m.name, ...(m.aliases || [])].map(normalizeName);
      if (!known.includes(normalizeName(heardName))) learned = heardName;
    }
    if (m && (!m.potId || learned)) {
      ops.push({ store: 'merchants', put: { ...m, potId: m.potId || potId, aliases: learned ? [...(m.aliases || []), learned] : m.aliases || [] } });
    }
    // Unbekannter Händler aus der Spracheingabe → neue Vorlage
    let created = null;
    if (!m && newMerchantName && saveNewMerchant) {
      const existing = activeMerchants().find((x) => normalizeName(x.name) === normalizeName(newMerchantName));
      if (existing) record.merchantId = existing.id;
      else {
        created = { id: newId(), name: newMerchantName, potId, aliases: [], deleted: false };
        record.merchantId = created.id;
        ops.push({ store: 'merchants', put: created });
      }
    } else if (!m && newMerchantName && !record.note) {
      record.note = newMerchantName; // Name wenigstens als Notiz behalten
    }
    await batch(ops);
    sheet.close();
    await refresh();
    const pot = potById(potId);
    toast(created
      ? `Händler „${created.name}“ angelegt · ${formatCents(cents)}`
      : learned ? `Gespeichert · „${learned}“ wird künftig als ${m.name} erkannt`
      : `${credit ? 'Gutschrift' : 'Ausgabe'} ${formatCents(cents)} · ${pot.name}${m && !m.potId ? ' (gemerkt)' : ''}`);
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
    badge: recognized ? 'Erkannt' : isNew ? 'Neue Ausgabe' : 'Ausgabe bearbeiten',
    title: recognized ? 'Stimmt das so?' : isNew ? 'Ausgabe erfassen' : (merchantById(merchantId)?.name || 'Ausgabe'),
    body: h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); save(); } },
      recognized ? h('div', { class: 'recognized' }, svg(UI.mic, 'recognized-icon'), h('span', null, `„${recognized}“`)) : null,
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
  if (isNew && !src.amountCents && !recognized) amountInput.focus();
  return sheet;
}

function chip(label, selected, onclick, color) {
  const el = onTap(h('button', { type: 'button', class: `chip${selected ? ' selected' : ''}`, 'aria-pressed': String(selected) },
    color ? h('span', { class: 'chip-dot' }) : null, label), onclick);
  if (color) el.style.setProperty('--c', color);
  return el;
}
