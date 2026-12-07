// Archiv: abgeschlossene Monate, Monatsdetails und Jahresübersicht.
import { h, svg, toast } from '../ui/dom.js';
import { pill, headline, potIconBadge, cardTitle, topBar, emptyState, money } from '../ui/components.js';
import { UI, potColor } from '../ui/icons.js';
import { confirmSheet } from '../ui/sheet.js';
import { formatCents } from '../logic/money.js';
import { addMonths, monthLabel, monthName } from '../logic/months.js';
import { remove } from '../db.js';
import { state, refresh, potsForMonth } from '../store.js';
import { back, go, switchTo } from '../router.js';
import { summaryLine } from './closing.js';

const closedMonths = () => Object.values(state.ledger).filter((m) => m.closed).map((m) => m.month).sort().reverse();

// ---------- Liste ----------

export function archiveView() {
  const months = closedMonths();
  const year = (months[0] || state.current).slice(0, 4);
  return h('main', { class: 'view' },
    topBar({ back }),
    h('section', { class: 'hero hero-small' },
      pill('Archiv'),
      headline('Abgeschlossene ', 'Monate'),
      h('p', { class: 'hero-sub' }, 'Tippe einen Monat an, um die Töpfe im Detail zu sehen.')),
    h('button', { class: 'card card-notice', onclick: () => go(`jahr/${year}`) },
      svg(UI.archive, 'notice-icon'),
      h('div', null, h('div', { class: 'notice-title' }, `Jahresübersicht ${year}`), h('div', { class: 'muted small' }, 'Ausgaben pro Monat und Topf')),
      svg(UI.next, 'chev')),
    months.length
      ? h('section', { class: 'cards' }, months.map(monthCard))
      : emptyState('Noch kein Monat abgeschlossen. Den Monatsabschluss findest du unten auf dem Dashboard.'));
}

function monthCard(month) {
  const t = state.ledger[month].totals;
  return h('button', { class: 'card month-card', onclick: () => go(`archiv/${month}`) },
    h('div', { class: 'month-card-head' },
      h('h3', { class: 'card-title' }, monthLabel(month)),
      svg(UI.next, 'chev')),
    h('div', { class: 'stats' },
      statBlock('Ausgaben', t.spent - t.credits),
      statBlock('Zurück', t.payout),
      statBlock('Übertrag', t.carryOut)));
}

const statBlock = (label, cents) => h('div', { class: 'stat' }, h('div', { class: 'stat-label' }, label), money(cents));

// ---------- Ein Monat ----------

export function archiveMonthView(month, flag) {
  const m = state.ledger[month];
  if (!m || !m.closed) return h('main', { class: 'view' }, topBar({ back }), emptyState('Dieser Monat ist nicht abgeschlossen.'));
  const t = m.totals;
  const items = potsForMonth(month);
  const isLatest = closedMonths()[0] === month;
  const fresh = flag === 'neu';

  async function undo() {
    const ok = await confirmSheet({
      title: 'Abschluss rückgängig machen?',
      text: `${monthLabel(month)} ist danach wieder offen. Deine Rückbuchungen für diesen Monat werden verworfen.`,
      confirmLabel: 'Rückgängig machen', danger: true,
    });
    if (!ok) return;
    await remove('closings', month);
    await refresh();
    toast(`${monthLabel(month)} ist wieder offen`);
    switchTo('');
  }

  return h('main', { class: 'view' },
    topBar({ back: fresh ? () => switchTo('') : back }),
    h('section', { class: 'hero hero-small' },
      pill(fresh ? '✓ Abgeschlossen' : 'Archiv'),
      headline(`${monthName(month)} `, month.slice(0, 4)),
      fresh ? h('p', { class: 'hero-sub' }, `Der ${monthName(addMonths(month, 1))} startet mit Übertrag plus Auffüllung.`) : null),
    fresh ? backupHint() : null,
    h('section', { class: 'card summary-card' },
      h('h3', { class: 'card-title' }, 'Zusammenfassung'),
      summaryLine('Zurück aufs Girokonto', t.payout, { strong: true }),
      t.compensation ? summaryLine('Minus vom Girokonto ausgeglichen', t.compensation) : null,
      summaryLine('Tatsächliche Ausgaben', t.spent - t.credits),
      summaryLine('Auffüllung', t.refill),
      summaryLine(`Übertrag in den ${monthName(addMonths(month, 1))}`, t.carryOut)),
    h('h2', { class: 'section-title' }, 'Töpfe'),
    h('section', { class: 'cards' }, items.map(({ pot, row }, i) =>
      h('button', { class: `card archive-pot${row.rest < 0 ? ' is-negative' : ''}`, onclick: () => go(`topf/${pot.id}/${month}`) },
        h('div', { class: 'card-top' }, potIconBadge(pot), svg(UI.next, 'chev')),
        cardTitle(i, pot.deletedMonth ? `${pot.name} (gelöscht)` : pot.name),
        h('div', { class: 'ledger-table' },
          ledgerRow('Übertrag aus Vormonat', row.carryIn),
          ledgerRow('Auffüllung', row.refill),
          ledgerRow('Ausgaben', -(row.spent - row.credits)),
          ledgerRow('Rest', row.rest, true),
          row.payout ? ledgerRow('Zurück aufs Girokonto', -row.payout) : null,
          row.compensation ? ledgerRow('Ausgleich vom Girokonto', row.compensation) : null,
          ledgerRow('Übertrag', row.carryOut, true))))),
    isLatest
      ? h('div', { class: 'dash-footer' }, h('button', { class: 'btn btn-ghost btn-block', onclick: undo }, 'Abschluss rückgängig machen'))
      : null);
}

function ledgerRow(label, cents, strong = false) {
  return h('div', { class: `ledger-row${strong ? ' strong' : ''}` }, h('span', null, label), money(cents));
}

function backupHint() {
  return h('div', { class: 'card card-notice backup-hint' },
    svg(UI.archive, 'notice-icon'),
    h('div', null,
      h('div', { class: 'notice-title' }, 'Jetzt Backup erstellen?'),
      h('div', { class: 'muted small' }, 'Sichere deine Daten, z. B. in iCloud Drive.')),
    h('button', { class: 'btn btn-ghost btn-small', onclick: () => toast('Das Backup kommt in Etappe 5.') }, 'Backup'));
}

// ---------- Jahresübersicht ----------

export function yearView(year = state.current.slice(0, 4)) {
  const firstYear = Number(state.startMonth.slice(0, 4));
  const lastYear = Number(state.current.slice(0, 4));
  const y = Math.min(Math.max(Number(year) || lastYear, firstYear), lastYear);
  const months = Object.keys(state.ledger).filter((k) => k.startsWith(`${y}-`)).sort();

  // Töpfe, die in diesem Jahr vorkommen
  const potIds = new Set();
  months.forEach((k) => potsForMonth(k).forEach(({ pot }) => potIds.add(pot.id)));
  const pots = state.data.pots.filter((p) => potIds.has(p.id));

  const net = (k, id) => { const r = state.ledger[k].pots[id]; return r ? r.spent - r.credits : 0; };
  const monthTotal = (k) => pots.reduce((s, p) => s + net(k, p.id), 0);
  const potTotal = (id) => months.reduce((s, k) => s + net(k, id), 0);
  const yearTotal = months.reduce((s, k) => s + monthTotal(k), 0);
  const yearPayout = months.reduce((s, k) => s + state.ledger[k].totals.payout, 0);

  const head = h('tr', null, h('th', { class: 'sticky' }, 'Monat'),
    pots.map((p) => { const th = h('th', null, h('span', { class: 'chip-dot' }), p.name); th.style.setProperty('--c', potColor(p)); return th; }),
    h('th', null, 'Summe'));
  const body = months.map((k) => h('tr', { onclick: () => state.ledger[k].closed && go(`archiv/${k}`), class: state.ledger[k].closed ? 'clickable' : '' },
    h('th', { class: 'sticky' }, monthName(k).slice(0, 3), state.ledger[k].closed ? null : h('span', { class: 'tag' }, 'offen')),
    pots.map((p) => h('td', null, cell(net(k, p.id)))),
    h('td', { class: 'sum' }, cell(monthTotal(k)))));
  const foot = h('tr', { class: 'total' }, h('th', { class: 'sticky' }, 'Jahr'),
    pots.map((p) => h('td', null, cell(potTotal(p.id)))),
    h('td', { class: 'sum' }, cell(yearTotal)));

  const nav = h('div', { class: 'year-nav' },
    h('button', { class: 'icon-btn', 'aria-label': 'Vorjahr', disabled: y <= firstYear, onclick: () => switchTo(`jahr/${y - 1}`) }, svg(UI.back)),
    h('span', { class: 'year-label' }, String(y)),
    h('button', { class: 'icon-btn', 'aria-label': 'Folgejahr', disabled: y >= lastYear, onclick: () => switchTo(`jahr/${y + 1}`) }, svg(UI.next)));

  return h('main', { class: 'view' },
    topBar({ back }),
    h('section', { class: 'hero hero-small' },
      pill('Jahresübersicht'),
      headline(`${formatCents(yearTotal)} `, 'ausgegeben'),
      h('p', { class: 'hero-sub' }, `im Jahr ${y} · ${formatCents(yearPayout)} zurück aufs Girokonto`)),
    nav,
    months.length
      ? h('div', { class: 'card table-card' }, h('div', { class: 'table-scroll' },
        h('table', { class: 'year-table' }, h('thead', null, head), h('tbody', null, body), h('tfoot', null, foot))))
      : emptyState('Für dieses Jahr gibt es noch keine Daten.'),
    h('p', { class: 'field-hint table-hint' }, 'Ausgaben abzüglich Gutschriften. Bei vielen Töpfen seitlich wischen.'));
}

const cell = (cents) => (cents ? formatCents(cents) : '–');
