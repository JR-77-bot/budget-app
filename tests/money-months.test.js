import { describe, it, expect } from 'vitest';
import { parseAmountInput, formatCents, centsToInput } from '../src/logic/money.js';
import { addMonths, monthRange, monthLabel, currentMonth, closableMonth, lastDayOf } from '../src/logic/months.js';

describe('Beträge lesen', () => {
  it.each([
    ['23,50', 2350], ['23.50', 2350], ['23,5', 2350], ['23', 2300], ['23,50 €', 2350],
    ['1.234,56', 123456], ['1.234', 123400], [' 8,99 ', 899], ['0,99', 99], [',5', 50],
  ])('%s → %i Cent', (text, cents) => {
    expect(parseAmountInput(text)).toBe(cents);
  });

  it.each(['', 'abc', '23,505', '12a'])('%s ist ungültig', (text) => {
    expect(parseAmountInput(text)).toBeNull();
  });
});

describe('Beträge anzeigen', () => {
  it('deutsches Format', () => {
    expect(formatCents(2350)).toBe('23,50 €');
    expect(formatCents(123456)).toBe('1.234,56 €');
    expect(formatCents(-500)).toBe('−5,00 €');
    expect(centsToInput(123456)).toBe('1234,56');
  });
});

describe('Monate', () => {
  it('rechnet über den Jahreswechsel', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(monthRange('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(monthLabel('2026-12')).toBe('Dezember 2026');
    expect(lastDayOf('2027-02')).toBe('2027-02-28');
  });

  it('aktueller Monat springt nach dem Abschluss weiter', () => {
    const base = { calendarMonth: '2026-12', startMonth: '2026-12' };
    expect(currentMonth({ ...base, closedMonths: [] })).toBe('2026-12');
    expect(currentMonth({ ...base, closedMonths: ['2026-12'] })).toBe('2027-01');
    expect(currentMonth({ calendarMonth: '2027-02', startMonth: '2026-12', closedMonths: ['2026-12'] })).toBe('2027-02');
  });

  it('abschließbar ist der älteste offene, schon begonnene Monat', () => {
    expect(closableMonth({ calendarMonth: '2026-12', startMonth: '2026-12', closedMonths: [] })).toBe('2026-12');
    expect(closableMonth({ calendarMonth: '2026-12', startMonth: '2026-12', closedMonths: ['2026-12'] })).toBeNull();
    expect(closableMonth({ calendarMonth: '2027-02', startMonth: '2026-12', closedMonths: ['2026-12'] })).toBe('2027-01');
  });
});
