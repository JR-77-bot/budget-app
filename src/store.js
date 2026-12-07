// Zentraler Zustand: lädt alle Daten und berechnet daraus, was die Oberfläche braucht.
import { loadAll } from './db.js';
import { computeLedger, potVisibleIn } from './logic/ledger.js';
import { addMonths, closableMonth, currentMonth, monthKeyOf } from './logic/months.js';

export const state = {
  ready: false,
  data: null,
  calendarMonth: null,
  startMonth: null,
  current: null, // Monat, den das Dashboard zeigt
  closable: null, // ältester offener Monat, der abgeschlossen werden kann
  firstOpen: null, // erster nicht abgeschlossener Monat
  ledger: {},
};

const listeners = new Set();
export const subscribe = (fn) => listeners.add(fn);

export async function refresh() {
  const data = await loadAll();
  const calendarMonth = monthKeyOf(new Date());
  const startMonth = data.meta.startMonth || calendarMonth;
  const closedMonths = data.closings.map((c) => c.month);
  const current = currentMonth({ calendarMonth, startMonth, closedMonths });
  const lastClosed = [...closedMonths].sort().pop();

  data.pots.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  data.merchants.sort((a, b) => a.name.localeCompare(b.name, 'de'));

  Object.assign(state, {
    ready: true,
    data,
    calendarMonth,
    startMonth,
    current,
    closable: closableMonth({ calendarMonth, startMonth, closedMonths }),
    firstOpen: lastClosed ? addMonths(lastClosed, 1) : startMonth,
    ledger: computeLedger({ ...data, startMonth, untilMonth: current }),
  });
  listeners.forEach((fn) => fn());
}

export const isClosed = (month) => !!state.ledger[month]?.closed;
export const potById = (id) => state.data.pots.find((p) => p.id === id);
export const merchantById = (id) => state.data.merchants.find((m) => m.id === id);

/** Töpfe, die es aktuell gibt (nicht gelöscht). */
export function activePots() {
  return state.data.pots.filter((p) => !p.deletedMonth);
}

/** Händler, die nicht gelöscht sind. */
export function activeMerchants() {
  return state.data.merchants.filter((m) => !m.deleted);
}

/** Töpfe mit ihren Zahlen für einen Monat. */
export function potsForMonth(month) {
  const m = state.ledger[month];
  if (!m) return [];
  return state.data.pots
    .filter((p) => potVisibleIn(p, month, m.pots[p.id]))
    .map((p) => ({ pot: p, row: m.pots[p.id] }))
    .filter((x) => x.row);
}
