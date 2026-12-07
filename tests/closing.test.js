import { describe, it, expect } from 'vitest';
import { closePot, previewClosing, payoutAll, closingRecord } from '../src/logic/closing.js';
import { computeLedger } from '../src/logic/ledger.js';

describe('ein Topf abschließen', () => {
  it('Beispiel: Rest 70, Rückbuchung 50 → Übertrag 20', () => {
    expect(closePot(7000, { payoutCents: 5000 })).toEqual({ payout: 5000, compensation: 0, carryOut: 2000, resetToZero: false });
  });
  it('ohne Rückbuchung geht alles in den nächsten Monat', () => {
    expect(closePot(7000)).toMatchObject({ payout: 0, carryOut: 7000 });
  });
  it('Rückbuchung höchstens so groß wie der Rest', () => {
    expect(closePot(7000, { payoutCents: 9999 })).toMatchObject({ payout: 7000, carryOut: 0 });
  });
  it('Minus wird übertragen, keine Rückbuchung möglich', () => {
    expect(closePot(-3000, { payoutCents: 1000 })).toEqual({ payout: 0, compensation: 0, carryOut: -3000, resetToZero: false });
  });
  it('Minus auf 0 setzen → Ausgleich vom Girokonto', () => {
    expect(closePot(-3000, { resetToZero: true })).toEqual({ payout: 0, compensation: 3000, carryOut: 0, resetToZero: true });
  });
  it('„Auf 0“ bei positivem Rest wird ignoriert (dafür gibt es „Alles zurückbuchen“)', () => {
    expect(closePot(5000, { resetToZero: true })).toMatchObject({ payout: 0, carryOut: 5000, resetToZero: false });
  });
});

describe('ganzer Monat', () => {
  const rows = [
    { potId: 'L', rest: 7000, spent: 21000, credits: 0 },
    { potId: 'A', rest: -3000, spent: 9000, credits: 500 },
    { potId: 'C', rest: 0, spent: 4000, credits: 0 },
  ];

  it('Zusammenfassung', () => {
    const { totals } = previewClosing(rows, { L: { payoutCents: 5000 }, A: { resetToZero: true } });
    expect(totals).toEqual({ payout: 5000, compensation: 3000, carryOut: 2000, netSpent: 33500 });
  });

  it('„Alles zurückbuchen“ betrifft nur positive Reste', () => {
    const choices = payoutAll(rows, { A: { resetToZero: true } });
    const { pots, totals } = previewClosing(rows, choices);
    expect(pots.L.payout).toBe(7000);
    expect(pots.A).toMatchObject({ compensation: 3000, carryOut: 0 });
    expect(totals.carryOut).toBe(0);
  });

  it('gespeicherter Abschluss ergibt in der Monatsrechnung dieselben Zahlen', () => {
    const pots = [{ id: 'L' }, { id: 'A' }];
    const refills = [{ potId: 'L', fromMonth: '2026-12', amountCents: 28000 }, { potId: 'A', fromMonth: '2026-12', amountCents: 6000 }];
    const expenses = [
      { potId: 'L', date: '2026-12-02', amountCents: 21000, credit: false },
      { potId: 'A', date: '2026-12-02', amountCents: 9000, credit: false },
    ];
    const base = { pots, refills, expenses, startMonth: '2026-12', untilMonth: '2027-01' };
    const open = computeLedger({ ...base, closings: [] })['2026-12'];
    const r = Object.values(open.pots).map((x) => ({ potId: x.potId, rest: x.rest, spent: x.spent, credits: x.credits }));
    const choices = { L: { payoutCents: 5000 }, A: { resetToZero: true } };
    const record = closingRecord('2026-12', r, choices, new Date('2026-12-31T20:00:00Z'));
    const preview = previewClosing(r, choices);

    const closed = computeLedger({ ...base, closings: [record] });
    expect(closed['2026-12'].totals.payout).toBe(preview.totals.payout);
    expect(closed['2026-12'].totals.compensation).toBe(preview.totals.compensation);
    expect(closed['2026-12'].totals.carryOut).toBe(preview.totals.carryOut);
    expect(closed['2027-01'].pots.L.carryIn).toBe(2000);
    expect(closed['2027-01'].pots.A.carryIn).toBe(0);
  });
});
