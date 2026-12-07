// Die Rechenlogik der App. Übertrag und Rest werden nie gespeichert,
// sondern immer aus Töpfen, Auffüllungen, Ausgaben und Abschlüssen neu berechnet.
//
// Pro Topf und Monat:
//   Verfügbar = Übertrag aus dem Vormonat + Auffüllung
//   Rest      = Verfügbar − Ausgaben + Gutschriften
//   Übertrag  = Rest − Rückbuchung   (bei „Auf 0 zurücksetzen“: 0)

import { monthOfDate, monthRange } from './months.js';

/** Gültige Auffüllung eines Topfs in einem Monat (die neueste mit "ab Monat" ≤ Monat). */
export function refillFor(refills, potId, month) {
  let best = null;
  for (const r of refills) {
    if (r.potId !== potId || r.fromMonth > month) continue;
    if (!best || r.fromMonth > best.fromMonth) best = r;
  }
  return best ? best.amountCents : 0;
}

/** Ist der Topf in diesem Monat noch vorhanden (nicht gelöscht)? */
export function potExistsIn(pot, month) {
  return !pot.deletedMonth || month < pot.deletedMonth;
}

function emptyTotals() {
  return {
    carryIn: 0, refill: 0, available: 0, spent: 0, credits: 0,
    rest: 0, payout: 0, compensation: 0, carryOut: 0,
  };
}

/**
 * Rechnet alle Monate von startMonth bis untilMonth durch.
 * Rückgabe: { [monat]: { closed, pots: { [topfId]: Zeile }, totals } }
 */
export function computeLedger({ pots, refills, expenses, closings, startMonth, untilMonth }) {
  const months = monthRange(startMonth, untilMonth);
  const closingByMonth = new Map(closings.map((c) => [c.month, c]));

  // Ausgaben nach Monat und Topf vorsortieren
  const sums = new Map(); // "monat|topf" → { spent, credits, count }
  for (const e of expenses) {
    const key = `${monthOfDate(e.date)}|${e.potId}`;
    let s = sums.get(key);
    if (!s) sums.set(key, (s = { spent: 0, credits: 0, count: 0 }));
    if (e.credit) s.credits += e.amountCents;
    else s.spent += e.amountCents;
    s.count += 1;
  }

  const carry = new Map();
  const result = {};

  for (const month of months) {
    const closing = closingByMonth.get(month);
    const rows = {};
    const totals = emptyTotals();

    for (const pot of pots) {
      if (!potExistsIn(pot, month)) {
        carry.set(pot.id, 0);
        continue;
      }
      const carryIn = carry.get(pot.id) || 0;
      const refill = refillFor(refills, pot.id, month);
      const s = sums.get(`${month}|${pot.id}`) || { spent: 0, credits: 0, count: 0 };
      const available = carryIn + refill;
      const rest = available - s.spent + s.credits;

      let payout = 0;
      let compensation = 0;
      let carryOut = rest;
      let resetToZero = false;

      if (closing) {
        const c = (closing.pots && closing.pots[pot.id]) || {};
        resetToZero = !!c.resetToZero;
        if (resetToZero) {
          payout = Math.max(rest, 0);
          compensation = Math.max(-rest, 0);
          carryOut = 0;
        } else {
          // Rückbuchung höchstens so groß wie ein positiver Rest (auch nach späteren Änderungen)
          payout = Math.min(Math.max(c.payoutCents || 0, 0), Math.max(rest, 0));
          carryOut = rest - payout;
        }
      }

      carry.set(pot.id, carryOut);
      const row = {
        potId: pot.id, carryIn, refill, available,
        spent: s.spent, credits: s.credits, count: s.count,
        rest, payout, compensation, resetToZero, carryOut,
      };
      rows[pot.id] = row;
      for (const k of Object.keys(totals)) totals[k] += row[k];
    }

    result[month] = { month, closed: !!closing, closedAt: closing?.closedAt ?? null, pots: rows, totals };
  }

  return result;
}

/** Soll der Topf in diesem Monat angezeigt werden? */
export function potVisibleIn(pot, month, row) {
  if (!potExistsIn(pot, month)) return false;
  if (!pot.createdMonth || pot.createdMonth <= month) return true;
  return !!row && (row.count > 0 || row.available !== 0);
}
