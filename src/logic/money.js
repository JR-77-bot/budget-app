// Beträge werden intern immer als ganze Cent gespeichert (2350 = 23,50 €).

const fmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const fmtPlain = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 2350 → "23,50 €" */
export function formatCents(cents) {
  return fmt.format(cents / 100).replace('-', '−');
}

/** 2350 → "23,50" (für Eingabefelder) */
export function centsToInput(cents) {
  return fmtPlain.format(cents / 100).replace(/\./g, '');
}

/**
 * Liest einen getippten Betrag: "23,50", "23.50", "1.234,56", "23", "23,5 €".
 * Gibt Cent zurück oder null, wenn es keine gültige Zahl ist.
 */
export function parseAmountInput(text) {
  if (text == null) return null;
  let s = String(text).trim().replace(/€|eur(o)?/gi, '').replace(/\s/g, '');
  if (!s) return null;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  let intPart;
  let fracPart = '';
  if (lastComma >= 0 && lastComma > lastDot) {
    intPart = s.slice(0, lastComma).replace(/\./g, '');
    fracPart = s.slice(lastComma + 1);
  } else if (lastDot >= 0) {
    const after = s.slice(lastDot + 1);
    // "1.234" ist Tausenderpunkt, "23.50" bzw. "23.5" ist Dezimalpunkt
    if (after.length === 3 && s.indexOf('.') === lastDot && lastComma < 0) {
      intPart = s.replace(/\./g, '');
    } else {
      intPart = s.slice(0, lastDot).replace(/[.,]/g, '');
      fracPart = after;
    }
  } else {
    intPart = s;
  }
  if (!/^\d*$/.test(intPart) || !/^\d{0,2}$/.test(fracPart)) return null;
  if (!intPart && !fracPart) return null;
  const cents = Number(intPart || '0') * 100 + Number((fracPart + '00').slice(0, 2));
  return neg ? -cents : cents;
}
