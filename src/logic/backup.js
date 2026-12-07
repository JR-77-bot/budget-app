// Datensicherung: Backup-Datei (JSON) erstellen und prüfen, Ausgaben als CSV für Excel.
import { formatDate, monthOfDate } from './months.js';

export const BACKUP_FORMAT = 'budget-app-backup';
export const BACKUP_VERSION = 1;
const STORES = ['pots', 'refills', 'merchants', 'expenses', 'closings'];

/** Komplette Sicherung aller Daten. */
export function buildBackup(data, now = new Date()) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: {
      pots: data.pots, refills: data.refills, merchants: data.merchants,
      expenses: data.expenses, closings: data.closings,
      meta: Object.entries(data.meta || {}).map(([key, value]) => ({ key, value })),
    },
  };
}

export function backupFileName(now = new Date()) {
  const d = now.toISOString().slice(0, 10);
  return `budget-backup-${d}.json`;
}

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isInt = (v) => Number.isInteger(v);
const isMonth = (v) => typeof v === 'string' && /^\d{4}-\d{2}$/.test(v);
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * Prüft eine eingelesene Backup-Datei gründlich, bevor irgendetwas überschrieben wird.
 * Rückgabe: { ok: true, data, summary } oder { ok: false, error }
 */
export function validateBackup(json) {
  let obj = json;
  if (typeof json === 'string') {
    try { obj = JSON.parse(json); } catch { return { ok: false, error: 'Die Datei ist keine gültige Backup-Datei (kein JSON).' }; }
  }
  if (!obj || obj.format !== BACKUP_FORMAT) return { ok: false, error: 'Das ist keine Backup-Datei dieser App.' };
  if (obj.version > BACKUP_VERSION) return { ok: false, error: 'Die Datei stammt aus einer neueren Version der App. Bitte erst die App aktualisieren.' };
  const d = obj.data;
  if (!d || typeof d !== 'object') return { ok: false, error: 'Die Backup-Datei ist unvollständig.' };
  for (const s of [...STORES, 'meta']) {
    if (!Array.isArray(d[s])) return { ok: false, error: `Die Backup-Datei ist unvollständig (${s} fehlt).` };
  }
  const bad = (what) => ({ ok: false, error: `Die Backup-Datei ist beschädigt (${what}).` });
  if (!d.pots.every((p) => isStr(p.id) && isStr(p.name))) return bad('Töpfe');
  if (!d.refills.every((r) => isStr(r.id) && isStr(r.potId) && isMonth(r.fromMonth) && isInt(r.amountCents))) return bad('Auffüllungen');
  if (!d.merchants.every((m) => isStr(m.id) && isStr(m.name))) return bad('Händler');
  if (!d.expenses.every((e) => isStr(e.id) && isDate(e.date) && isInt(e.amountCents) && isStr(e.potId))) return bad('Ausgaben');
  if (!d.closings.every((c) => isMonth(c.month) && c.pots && typeof c.pots === 'object')) return bad('Monatsabschlüsse');
  if (!d.meta.every((m) => isStr(m.key))) return bad('Einstellungen');
  const start = d.meta.find((m) => m.key === 'startMonth');
  if (!start || !isMonth(start.value)) return bad('Startmonat');

  return {
    ok: true,
    data: d,
    summary: {
      exportedAt: obj.exportedAt || null,
      pots: d.pots.filter((p) => !p.deletedMonth).length,
      merchants: d.merchants.filter((m) => !m.deleted).length,
      expenses: d.expenses.length,
      closings: d.closings.length,
    },
  };
}

// ---------- CSV ----------

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const euro = (cents) => (cents / 100).toFixed(2).replace('.', ',');

/**
 * Ausgaben als CSV (Semikolon, Dezimalkomma), so öffnet Excel sie mit deutscher Einstellung direkt.
 * Gutschriften stehen mit negativem Betrag drin.
 */
export function expensesToCSV(data) {
  const pot = new Map(data.pots.map((p) => [p.id, p.name]));
  const merchant = new Map(data.merchants.map((m) => [m.id, m.name]));
  const header = ['Datum', 'Monat', 'Topf', 'Händler', 'Betrag (€)', 'Art', 'Notiz'];
  const rows = [...data.expenses]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((e) => [
      formatDate(e.date), monthOfDate(e.date), pot.get(e.potId) || '', merchant.get(e.merchantId) || '',
      euro(e.credit ? -e.amountCents : e.amountCents), e.credit ? 'Gutschrift' : 'Ausgabe', e.note || '',
    ]);
  // BOM vorne, damit Excel Umlaute richtig erkennt
  return `﻿${[header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n')}\r\n`;
}
