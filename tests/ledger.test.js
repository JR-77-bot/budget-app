import { describe, it, expect } from 'vitest';
import { computeLedger, refillFor } from '../src/logic/ledger.js';

const pot = (id, extra = {}) => ({ id, name: id, createdMonth: '2026-12', ...extra });
const refill = (potId, fromMonth, euro) => ({ id: `${potId}-${fromMonth}`, potId, fromMonth, amountCents: euro * 100 });
let n = 0;
const exp = (potId, date, euro, credit = false) => ({ id: `e${n++}`, potId, date, amountCents: Math.round(euro * 100), credit });
const close = (month, pots) => ({ month, closedAt: `${month}-28`, pots });

function run({ pots = [pot('L')], refills = [refill('L', '2026-12', 250)], expenses = [], closings = [], until = '2027-01' }) {
  return computeLedger({ pots, refills, expenses, closings, startMonth: '2026-12', untilMonth: until });
}

describe('Grundrechnung', () => {
  it('Verfügbar = Übertrag + Auffüllung, Rest = Verfügbar − Ausgaben + Gutschriften', () => {
    const l = run({ expenses: [exp('L', '2026-12-03', 100), exp('L', '2026-12-10', 20.5), exp('L', '2026-12-11', 5, true)] });
    const d = l['2026-12'].pots.L;
    expect(d.available).toBe(25000);
    expect(d.spent).toBe(12050);
    expect(d.credits).toBe(500);
    expect(d.rest).toBe(13450);
  });

  it('offener Monat überträgt den ganzen Rest', () => {
    const l = run({ expenses: [exp('L', '2026-12-03', 200)] });
    expect(l['2027-01'].pots.L.carryIn).toBe(5000);
    expect(l['2027-01'].pots.L.available).toBe(30000);
  });

  it('rechnet in Cent ohne Rundungsfehler', () => {
    const expenses = Array.from({ length: 10 }, (_, i) => exp('L', '2026-12-05', 0.1));
    const l = run({ expenses });
    expect(l['2026-12'].pots.L.spent).toBe(100);
  });
});

describe('Beispiel aus dem Auftrag', () => {
  it('Übertrag 30, Auffüllung 250, Ausgaben 210 → Rest 70, Rückbuchung 50 → Übertrag 20', () => {
    // November-Übertrag von 30 € erzeugen: Start im November mit Auffüllung 30, nichts ausgegeben
    const l = computeLedger({
      pots: [pot('L', { createdMonth: '2026-11' })],
      refills: [refill('L', '2026-11', 30), refill('L', '2026-12', 250)],
      expenses: [exp('L', '2026-12-04', 210)],
      closings: [close('2026-11', {}), close('2026-12', { L: { payoutCents: 5000 } })],
      startMonth: '2026-11',
      untilMonth: '2027-01',
    });
    const d = l['2026-12'].pots.L;
    expect(d.carryIn).toBe(3000);
    expect(d.available).toBe(28000);
    expect(d.rest).toBe(7000);
    expect(d.payout).toBe(5000);
    expect(d.carryOut).toBe(2000);
    expect(l['2027-01'].pots.L.available).toBe(2000 + 25000);
  });
});

describe('Minus', () => {
  it('ein Minus wird übertragen', () => {
    const l = run({
      expenses: [exp('L', '2026-12-03', 280)],
      closings: [close('2026-12', { L: { payoutCents: 0 } })],
    });
    expect(l['2026-12'].pots.L.rest).toBe(-3000);
    expect(l['2026-12'].pots.L.carryOut).toBe(-3000);
    expect(l['2027-01'].pots.L.available).toBe(22000);
  });

  it('bei Minus ist keine Rückbuchung möglich', () => {
    const l = run({
      expenses: [exp('L', '2026-12-03', 280)],
      closings: [close('2026-12', { L: { payoutCents: 1000 } })],
    });
    expect(l['2026-12'].pots.L.payout).toBe(0);
    expect(l['2026-12'].pots.L.carryOut).toBe(-3000);
  });

  it('„Auf 0 zurücksetzen“ gleicht das Minus vom Girokonto aus', () => {
    const l = run({
      expenses: [exp('L', '2026-12-03', 280)],
      closings: [close('2026-12', { L: { resetToZero: true } })],
    });
    const d = l['2026-12'].pots.L;
    expect(d.carryOut).toBe(0);
    expect(d.compensation).toBe(3000);
    expect(d.payout).toBe(0);
    expect(l['2027-01'].pots.L.available).toBe(25000);
  });
});

describe('Rückbuchung', () => {
  it('alles zurückbuchen → Übertrag 0', () => {
    const l = run({
      expenses: [exp('L', '2026-12-03', 200)],
      closings: [close('2026-12', { L: { payoutCents: 5000 } })],
    });
    expect(l['2026-12'].pots.L.carryOut).toBe(0);
    expect(l['2026-12'].totals.payout).toBe(5000);
  });

  it('Rückbuchung wird auf den Rest begrenzt', () => {
    const l = run({
      expenses: [exp('L', '2026-12-03', 200)],
      closings: [close('2026-12', { L: { payoutCents: 9000 } })],
    });
    expect(l['2026-12'].pots.L.payout).toBe(5000);
    expect(l['2026-12'].pots.L.carryOut).toBe(0);
  });

  it('negative Rückbuchung wird als 0 behandelt', () => {
    const l = run({ closings: [close('2026-12', { L: { payoutCents: -500 } })] });
    expect(l['2026-12'].pots.L.payout).toBe(0);
  });
});

describe('nachträgliche Änderung', () => {
  it('eine nachgetragene Ausgabe im abgeschlossenen Monat ändert die Folgemonate', () => {
    const base = {
      closings: [close('2026-12', { L: { payoutCents: 2000 } })],
      until: '2027-02',
    };
    const vorher = run({ ...base, expenses: [exp('L', '2026-12-03', 200)] });
    expect(vorher['2027-01'].pots.L.carryIn).toBe(3000);

    const nachher = run({ ...base, expenses: [exp('L', '2026-12-03', 200), exp('L', '2026-12-20', 10)] });
    expect(nachher['2026-12'].pots.L.rest).toBe(4000);
    expect(nachher['2026-12'].pots.L.payout).toBe(2000);
    expect(nachher['2027-01'].pots.L.carryIn).toBe(2000);
    expect(nachher['2027-02'].pots.L.carryIn).toBe(2000 + 25000);
  });

  it('wird der Rest nachträglich kleiner als die Rückbuchung, sinkt die Rückbuchung mit', () => {
    const closings = [close('2026-12', { L: { payoutCents: 5000 } })];
    const l = run({ closings, expenses: [exp('L', '2026-12-03', 200), exp('L', '2026-12-04', 30)] });
    expect(l['2026-12'].pots.L.rest).toBe(2000);
    expect(l['2026-12'].pots.L.payout).toBe(2000);
    expect(l['2027-01'].pots.L.carryIn).toBe(0);
  });

  it('gelöschte Ausgabe → Folgemonat bekommt wieder mehr Übertrag', () => {
    const closings = [close('2026-12', { L: { payoutCents: 0 } })];
    const mit = run({ closings, expenses: [exp('L', '2026-12-03', 100)] });
    const ohne = run({ closings, expenses: [] });
    expect(mit['2027-01'].pots.L.carryIn).toBe(15000);
    expect(ohne['2027-01'].pots.L.carryIn).toBe(25000);
  });
});

describe('Auffüllung ändern', () => {
  it('neue Auffüllung gilt ab ihrem Monat, alte Monate behalten den alten Wert', () => {
    const refills = [refill('L', '2026-12', 250), refill('L', '2027-02', 300)];
    expect(refillFor(refills, 'L', '2026-12')).toBe(25000);
    expect(refillFor(refills, 'L', '2027-01')).toBe(25000);
    expect(refillFor(refills, 'L', '2027-02')).toBe(30000);
    expect(refillFor(refills, 'L', '2026-11')).toBe(0);
  });
});

describe('Töpfe löschen', () => {
  it('gelöschter Topf zählt ab dem Löschmonat nicht mehr, Historie bleibt', () => {
    const l = run({
      pots: [pot('L'), pot('A', { deletedMonth: '2027-01' })],
      refills: [refill('L', '2026-12', 250), refill('A', '2026-12', 50)],
      expenses: [exp('A', '2026-12-05', 10)],
      closings: [close('2026-12', {})],
    });
    expect(l['2026-12'].pots.A.spent).toBe(1000);
    expect(l['2027-01'].pots.A).toBeUndefined();
    expect(l['2027-01'].totals.available).toBe(50000); // nur Lebensmittel: 250 Übertrag + 250 Auffüllung
  });
});

describe('Summen', () => {
  it('Monatssummen über alle Töpfe', () => {
    const l = run({
      pots: [pot('L'), pot('A')],
      refills: [refill('L', '2026-12', 250), refill('A', '2026-12', 100)],
      expenses: [exp('L', '2026-12-03', 50), exp('A', '2026-12-03', 120)],
      closings: [close('2026-12', { L: { payoutCents: 20000 }, A: { resetToZero: true } })],
    });
    const t = l['2026-12'].totals;
    expect(t.available).toBe(35000);
    expect(t.spent).toBe(17000);
    expect(t.rest).toBe(18000);
    expect(t.payout).toBe(20000);
    expect(t.compensation).toBe(2000);
    expect(t.carryOut).toBe(0);
  });
});
