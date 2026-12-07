import { describe, it, expect } from 'vitest';
import { buildBackup, validateBackup, expensesToCSV, backupFileName } from '../src/logic/backup.js';

const data = {
  pots: [{ id: 'L', name: 'Lebensmittel', createdMonth: '2026-12' }, { id: 'A', name: 'Apotheke; "Online"', createdMonth: '2026-12' }],
  refills: [{ id: 'L@2026-12', potId: 'L', fromMonth: '2026-12', amountCents: 25000 }],
  merchants: [{ id: 'm1', name: 'Lidl', potId: 'L', aliases: [] }],
  expenses: [
    { id: 'e2', date: '2026-12-05', amountCents: 500, credit: true, potId: 'L', merchantId: null, note: 'Pfand' },
    { id: 'e1', date: '2026-12-02', amountCents: 2350, credit: false, potId: 'L', merchantId: 'm1', note: '' },
    { id: 'e3', date: '2026-12-03', amountCents: 899, credit: false, potId: 'A', merchantId: null, note: 'Zeile 1\nZeile 2' },
  ],
  closings: [{ month: '2026-12', closedAt: '2026-12-31T20:00:00.000Z', pots: { L: { payoutCents: 1000, resetToZero: false } } }],
  meta: { startMonth: '2026-12', createdAt: '2026-12-01T10:00:00.000Z' },
};

describe('Backup', () => {
  it('Export und Import ergeben dieselben Daten', () => {
    const json = JSON.stringify(buildBackup(data, new Date('2026-12-31T21:00:00Z')));
    const r = validateBackup(json);
    expect(r.ok).toBe(true);
    expect(r.data.expenses).toEqual(data.expenses);
    expect(r.data.closings).toEqual(data.closings);
    expect(r.data.meta).toContainEqual({ key: 'startMonth', value: '2026-12' });
    expect(r.summary).toMatchObject({ pots: 2, merchants: 1, expenses: 3, closings: 1, exportedAt: '2026-12-31T21:00:00.000Z' });
  });

  it('Dateiname mit Datum', () => {
    expect(backupFileName(new Date('2026-12-31T10:00:00Z'))).toBe('budget-backup-2026-12-31.json');
  });

  it.each([
    ['kein JSON', 'hallo', 'kein JSON'],
    ['fremde Datei', JSON.stringify({ foo: 1 }), 'keine Backup-Datei'],
    ['neuere Version', JSON.stringify({ format: 'budget-app-backup', version: 99, data: {} }), 'neueren Version'],
    ['Teil fehlt', JSON.stringify({ format: 'budget-app-backup', version: 1, data: { pots: [] } }), 'unvollständig'],
  ])('lehnt ab: %s', (_, input, msg) => {
    const r = validateBackup(input);
    expect(r.ok).toBe(false);
    expect(r.error).toContain(msg);
  });

  it('lehnt beschädigte Beträge ab (Kommazahl statt Cent)', () => {
    const b = buildBackup(data);
    b.data.expenses[0].amountCents = 23.5;
    const r = validateBackup(b);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('Ausgaben');
  });

  it('lehnt Backup ohne Startmonat ab', () => {
    const b = buildBackup({ ...data, meta: {} });
    expect(validateBackup(b).ok).toBe(false);
  });
});

describe('CSV für Excel', () => {
  const csv = expensesToCSV(data);
  const lines = csv.replace(/^﻿/, '').trim().split('\r\n');

  it('beginnt mit BOM und Kopfzeile', () => {
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines[0]).toBe('Datum;Monat;Topf;Händler;Betrag (€);Art;Notiz');
  });

  it('nach Datum sortiert, deutsches Zahlenformat, Gutschrift negativ', () => {
    expect(lines[1]).toBe('02.12.2026;2026-12;Lebensmittel;Lidl;23,50;Ausgabe;');
    expect(lines[3]).toBe('05.12.2026;2026-12;Lebensmittel;;-5,00;Gutschrift;Pfand');
  });

  it('Sonderzeichen werden korrekt maskiert', () => {
    expect(csv).toContain('"Apotheke; ""Online"""');
    expect(csv).toContain('"Zeile 1\nZeile 2"');
  });
});
