// Monatsabschluss: pro Topf Rückbuchung aufs Girokonto, Übertrag, Minus.
import { h, svg, toast } from '../ui/dom.js';
import { pill, headline, potIconBadge, cardTitle, topBar, emptyState, money, stat } from '../ui/components.js';
import { UI } from '../ui/icons.js';
import { confirmSheet } from '../ui/sheet.js';
import { centsToInput, formatCents, parseAmountInput } from '../logic/money.js';
import { addMonths, monthLabel, monthName } from '../logic/months.js';
import { closingRecord, payoutAll, previewClosing } from '../logic/closing.js';
import { put } from '../db.js';
import { state, refresh, potsForMonth } from '../store.js';
import { back, go } from '../router.js';

// Eingaben bleiben erhalten, solange man auf der Seite bleibt
let draft = { month: null, choices: {} };

export function closingView(month = state.closable) {
  if (!month || month !== state.closable) {
    return h('main', { class: 'view' }, topBar({ back }),
      emptyState(state.closable
        ? `Zuerst ist ${monthLabel(state.closable)} dran.`
        : 'Gerade gibt es keinen Monat zum Abschließen. Ein Monat lässt sich abschließen, sobald er begonnen hat.'));
  }
  if (draft.month !== month) draft = { month, choices: {} };

  const items = potsForMonth(month);
  const rows = items.map(({ row }) => ({ potId: row.potId, rest: row.rest, spent: row.spent, credits: row.credits }));
  const next = monthName(addMonths(month, 1));

  const cardsEl = h('section', { class: 'cards' });
  const summaryEl = h('section', { class: 'card summary-card' });

  function update() {
    const preview = previewClosing(rows, draft.choices);
    cardsEl.replaceChildren(...items.map(({ pot, row }, i) => potCard(pot, row, i, preview.pots[pot.id])));
    summaryEl.replaceChildren(
      h('h3', { class: 'card-title' }, 'Zusammenfassung'),
      summaryLine('Zurück aufs Girokonto', preview.totals.payout, { strong: true }),
      preview.totals.compensation ? summaryLine('Minus vom Girokonto ausgeglichen', preview.totals.compensation) : null,
      summaryLine(`Ausgaben im ${monthName(month)}`, preview.totals.netSpent),
      summaryLine(`Übertrag in den ${next}`, preview.totals.carryOut));
  }

  function potCard(pot, row, index, res) {
    const restEl = h('div', { class: 'card-rest' }, h('span', { class: 'stat-label' }, row.rest < 0 ? 'Minus' : 'Rest'), money(row.rest));
    let control;
    if (row.rest > 0) {
      const input = h('input', {
        class: 'input input-money', type: 'text', inputmode: 'decimal', placeholder: '0,00',
        value: res.payout ? centsToInput(res.payout) : '', 'aria-label': `Rückbuchung ${pot.name}`,
        onchange: () => {
          const v = input.value.trim() ? parseAmountInput(input.value) : 0;
          if (v == null || v < 0) { toast('Bitte einen gültigen Betrag eingeben.'); input.value = ''; return; }
          if (v > row.rest) toast(`Höchstens ${formatCents(row.rest)} – mehr ist nicht übrig.`);
          draft.choices[pot.id] = { payoutCents: Math.min(v, row.rest) };
          update();
        },
      });
      control = [
        h('label', { class: 'field' },
          h('span', { class: 'field-label' }, 'Zurück aufs Girokonto (€)'),
          h('div', { class: 'payout-row' }, input,
            h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: () => { draft.choices[pot.id] = { payoutCents: row.rest }; update(); } }, 'Alles'))),
        h('p', { class: 'carry-line' }, `Übertrag in den ${next}: `, money(res.carryOut)),
      ];
    } else if (row.rest < 0) {
      const reset = !!res.resetToZero;
      const set = (v) => { draft.choices[pot.id] = { resetToZero: v }; update(); };
      control = [
        h('div', { class: 'segmented', role: 'radiogroup' },
          h('button', { type: 'button', class: `seg${!reset ? ' selected' : ''}`, onclick: () => set(false) }, 'Minus übertragen'),
          h('button', { type: 'button', class: `seg${reset ? ' selected' : ''}`, onclick: () => set(true) }, 'Auf 0 setzen')),
        h('p', { class: 'carry-line' }, reset
          ? [`Du gleichst ${formatCents(-row.rest)} vom Girokonto aus. Der Topf startet im ${next} ohne Minus.`]
          : [`Das Minus geht in den ${next}: `, money(row.rest)]),
      ];
    } else {
      control = h('p', { class: 'carry-line' }, 'Genau aufgebraucht – nichts zu buchen.');
    }

    return h('article', { class: `card${row.rest < 0 ? ' is-negative' : ''}` },
      h('div', { class: 'card-top' }, potIconBadge(pot), restEl),
      cardTitle(index, pot.name),
      h('div', { class: 'stats' },
        stat('Verfügbar', row.available),
        stat('Ausgegeben', row.spent - row.credits),
        stat('Übertrag rein', row.carryIn)),
      h('div', { class: 'closing-control' }, control));
  }

  async function finish() {
    const preview = previewClosing(rows, draft.choices);
    const ok = await confirmSheet({
      title: `${monthName(month)} abschließen?`,
      text: `Zurück aufs Girokonto: ${formatCents(preview.totals.payout)}. Übertrag in den ${next}: ${formatCents(preview.totals.carryOut)}.`
        + (preview.totals.compensation ? ` Vom Girokonto ausgeglichen: ${formatCents(preview.totals.compensation)}.` : '')
        + ' Ausgaben lassen sich danach weiterhin ändern; die App rechnet dann neu.',
      confirmLabel: 'Abschließen',
    });
    if (!ok) return;
    await put('closings', closingRecord(month, rows, draft.choices));
    draft = { month: null, choices: {} };
    await refresh();
    go(`archiv/${month}/neu`);
  }

  update();
  return h('main', { class: 'view' },
    topBar({ back }),
    h('section', { class: 'hero hero-small' },
      pill('Monatsabschluss'),
      headline(`${monthName(month)} `, 'abschließen'),
      h('p', { class: 'hero-sub' }, `Was übrig ist, kannst du aufs Girokonto zurückbuchen. Der Rest geht in den ${next}.`)),
    items.some(({ row }) => row.rest > 0)
      ? h('button', { class: 'btn btn-ghost btn-block closing-all', onclick: () => { draft.choices = payoutAll(rows, draft.choices); update(); } }, svg(UI.wallet), 'Alles zurückbuchen')
      : null,
    items.length ? cardsEl : emptyState('In diesem Monat gibt es keine Töpfe.'),
    summaryEl,
    h('div', { class: 'dash-footer' },
      h('button', { class: 'btn btn-primary btn-block', onclick: finish }, svg(UI.lock), `${monthName(month)} abschließen`)));
}

export function summaryLine(label, cents, { strong = false } = {}) {
  return h('div', { class: `summary-line${strong ? ' strong' : ''}` }, h('span', null, label), money(cents));
}
