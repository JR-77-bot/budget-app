// Monatsabschluss: aus dem Rest jedes Topfs und deinen Entscheidungen
// (Rückbuchung, „Auf 0 setzen“) die Vorschau und den zu speichernden Abschluss berechnen.

/**
 * Ergebnis für einen Topf.
 * rest: Rest des Topfs in Cent; choice: { payoutCents, resetToZero }
 */
export function closePot(rest, choice = {}) {
  if (rest < 0) {
    // Bei Minus keine Rückbuchung: übertragen oder vom Girokonto ausgleichen
    return choice.resetToZero
      ? { payout: 0, compensation: -rest, carryOut: 0, resetToZero: true }
      : { payout: 0, compensation: 0, carryOut: rest, resetToZero: false };
  }
  const payout = Math.min(Math.max(Math.round(choice.payoutCents || 0), 0), rest);
  return { payout, compensation: 0, carryOut: rest - payout, resetToZero: false };
}

/**
 * Vorschau für alle Töpfe eines Monats.
 * rows: [{ potId, rest, spent, credits }], choices: { [potId]: { payoutCents, resetToZero } }
 */
export function previewClosing(rows, choices) {
  const pots = {};
  const totals = { payout: 0, compensation: 0, carryOut: 0, netSpent: 0 };
  for (const r of rows) {
    const res = closePot(r.rest, choices[r.potId]);
    pots[r.potId] = res;
    totals.payout += res.payout;
    totals.compensation += res.compensation;
    totals.carryOut += res.carryOut;
    totals.netSpent += r.spent - r.credits;
  }
  return { pots, totals };
}

/** „Alles zurückbuchen“: jeder positive Rest komplett aufs Girokonto. */
export function payoutAll(rows, choices) {
  const next = { ...choices };
  for (const r of rows) {
    if (r.rest > 0) next[r.potId] = { ...next[r.potId], payoutCents: r.rest, resetToZero: false };
  }
  return next;
}

/** Datensatz, der gespeichert wird (nur die Entscheidungen, keine Ergebnisse). */
export function closingRecord(month, rows, choices, now = new Date()) {
  const pots = {};
  for (const r of rows) {
    const res = closePot(r.rest, choices[r.potId]);
    pots[r.potId] = { payoutCents: res.payout, resetToZero: res.resetToZero };
  }
  return { month, closedAt: now.toISOString(), pots };
}
