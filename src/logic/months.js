// Hilfsfunktionen rund um Monate. Ein Monat wird als Text "JJJJ-MM" gespeichert, z. B. "2026-12".

const MONTH_NAMES = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

const pad = (n) => String(n).padStart(2, '0');

export function monthKeyOf(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** Monat eines Datums im Format "JJJJ-MM-TT". */
export function monthOfDate(isoDate) {
  return isoDate.slice(0, 7);
}

export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** Alle Monate von a bis b (beide eingeschlossen). */
export function monthRange(a, b) {
  const out = [];
  for (let k = a; k <= b; k = addMonths(k, 1)) out.push(k);
  return out;
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function monthName(key) {
  return MONTH_NAMES[Number(key.split('-')[1]) - 1];
}

export function firstDayOf(key) {
  return `${key}-01`;
}

export function lastDayOf(key) {
  const [y, m] = key.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  return `${key}-${pad(days)}`;
}

export function formatDate(isoDate) {
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

const maxKey = (a, b) => (a > b ? a : b);

/**
 * Der Monat, den das Dashboard zeigt: der Kalendermonat, oder der Monat
 * nach dem zuletzt abgeschlossenen, falls der schon weiter ist.
 */
export function currentMonth({ calendarMonth, startMonth, closedMonths }) {
  let m = maxKey(calendarMonth, startMonth);
  const lastClosed = [...closedMonths].sort().pop();
  if (lastClosed) m = maxKey(m, addMonths(lastClosed, 1));
  return m;
}

/** Ältester noch offener Monat, der schon begonnen hat (kann abgeschlossen werden). */
export function closableMonth({ calendarMonth, startMonth, closedMonths }) {
  const closed = new Set(closedMonths);
  for (let m = startMonth; m <= calendarMonth; m = addMonths(m, 1)) {
    if (!closed.has(m)) return m;
  }
  return null;
}
