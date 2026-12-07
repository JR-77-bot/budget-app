// Liest gesprochenen oder diktierten Text wie „Lidl 23,50 €“ oder
// „dreiundzwanzig Euro fünfzig bei Aldi“ und erkennt Betrag und Händler.

// ---------- Zahlwörter ----------

const SMALL = {
  null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7,
  acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15,
  sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19,
};
const TENS = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
const UNIT_PREFIX = { ein: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 };

function below100(w) {
  if (w in SMALL) return SMALL[w];
  if (w in TENS) return TENS[w];
  const i = w.indexOf('und');
  if (i > 0) {
    const u = UNIT_PREFIX[w.slice(0, i)];
    const t = TENS[w.slice(i + 3)];
    if (u != null && t != null) return u + t;
  }
  return null;
}

function below1000(w) {
  const i = w.indexOf('hundert');
  if (i < 0) return below100(w);
  const left = w.slice(0, i);
  const right = w.slice(i + 7).replace(/^und/, '');
  const h = left ? UNIT_PREFIX[left] ?? SMALL[left] : 1;
  if (h == null || h > 9) return null;
  const r = right ? below100(right) : 0;
  return r == null ? null : h * 100 + r;
}

/** „dreiundzwanzig“ → 23, „einhundertzwanzig“ → 120, „zweitausend“ → 2000. Sonst null. */
export function germanNumber(word) {
  const w = word.toLowerCase();
  const i = w.indexOf('tausend');
  if (i < 0) return below1000(w);
  const left = w.slice(0, i);
  const right = w.slice(i + 7).replace(/^und/, '');
  const t = left ? below1000(left) : 1;
  const r = right ? below1000(right) : 0;
  return t == null || r == null ? null : t * 1000 + r;
}

// ---------- Text zerlegen ----------

const CREDIT_WORDS = new Set(['gutschrift', 'erstattung', 'rückerstattung', 'erstattet', 'zurück', 'zurückbekommen', 'retoure', 'pfand']);
const FILLER = new Set([
  'bei', 'beim', 'im', 'in', 'von', 'vom', 'für', 'an', 'am', 'auf', 'und', 'ich', 'habe', 'hab', 'gerade', 'heute',
  'ausgegeben', 'bezahlt', 'gezahlt', 'gekauft', 'eingekauft', 'einkauf', 'einkaufen', 'macht', 'gemacht', 'für',
  'euro', 'eur', 'cent', 'ct', 'komma', 'minus', 'plus', 'den', 'dem', 'der', 'die', 'das', 'mal', 'so', 'etwa', 'ca',
]);

function tokenize(text) {
  return String(text)
    .replace(/[€]/g, ' euro ')
    .replace(/(\d)\s*[:]\s*(\d{2})\b/g, '$1,$2') // „23:50“ (Uhrzeit-Diktat) → 23,50
    .replace(/(\d)([a-zäöüß])/gi, '$1 $2')
    .replace(/([a-zäöüß])(\d)/gi, '$1 $2')
    .replace(/[!?;"„“”'()]/g, ' ')
    .replace(/(^|\s)[-–](?=\s*\d)/g, '$1 minus ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.,]+|[.,]+$/g, ''))
    .filter(Boolean);
}

/** Wandelt ein Wort in eine Zahl um (Ziffern oder Zahlwort), sonst null. */
function numberOf(token) {
  if (/^\d+$/.test(token)) return { value: Number(token), decimal: false, digits: token };
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(token)) { // 1.234,56
    const [i, f = ''] = token.replace(/\./g, '').split(',');
    return { value: Number(i) + Number((f + '00').slice(0, 2)) / 100, decimal: !!f };
  }
  if (/^\d+[.,]\d{1,2}$/.test(token)) {
    const [i, f] = token.split(/[.,]/);
    return { value: Number(i) + Number((f + '0').slice(0, 2)) / 100, decimal: true };
  }
  const g = germanNumber(token);
  return g == null ? null : { value: g, decimal: false, word: true };
}

const isWord = (t, ...words) => words.includes(t.toLowerCase());

/**
 * Sucht den Betrag in der Wortliste.
 * Gibt { cents, used: Set(Indizes) } zurück oder null.
 */
function findAmount(tokens) {
  const lower = tokens.map((t) => t.toLowerCase());
  const nums = tokens.map(numberOf);

  for (let i = 0; i < tokens.length; i++) {
    const n = nums[i];
    if (!n) continue;
    const used = new Set([i]);
    let cents = Math.round(n.value * 100);
    let j = i + 1;

    if (!n.decimal) {
      if (lower[j] === 'komma' && nums[j + 1] && !nums[j + 1].decimal) {
        // „23 komma 50“ / „23 komma 5“
        const d = nums[j + 1];
        const frac = d.digits ? Number((d.digits + '0').slice(0, 2)) : d.value < 10 ? d.value * 10 : d.value;
        if (frac < 100) { cents += frac; used.add(j).add(j + 1); j += 2; }
      } else if (isWord(lower[j] || '', 'euro', 'eur')) {
        used.add(j); j += 1;
        if (lower[j] === 'und') j += 1;
        const c = nums[j];
        if (c && !c.decimal && c.value < 100) {
          cents += c.value; used.add(j);
          if (isWord(lower[j + 1] || '', 'cent', 'ct')) used.add(j + 1);
          if (lower[j - 1] === 'und') used.add(j - 1);
        }
      } else if (isWord(lower[j] || '', 'cent', 'ct') && n.value < 100) {
        cents = n.value; used.add(j);
      } else if (nums[j] && !nums[j].decimal && nums[j].value < 100 && n.value < 10000) {
        // „dreiundzwanzig fünfzig“ / „8 99“
        cents += nums[j].value; used.add(j);
      }
    } else if (isWord(lower[j] || '', 'euro', 'eur')) {
      used.add(j);
    }
    // Einheit direkt dahinter mitnehmen („23,50 Euro“ ist oben schon behandelt)
    return { cents, used };
  }
  return null;
}

// ---------- Händler abgleichen ----------

export function normalizeName(s) {
  return String(s).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[éèê]/g, 'e').replace(/[àá]/g, 'a')
    .replace(/[^a-z0-9]/g, '');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/**
 * Klang-Schreibweise: Laute, die die Spracherkennung leicht verwechselt, werden gleich geschrieben
 * (d/t, b/p, g/k, f/v/w, s/z/c, m/n, doppelte Buchstaben). So wird „Anti“ zu „anti“ und „Aldi“ zu „alti“.
 */
export function phonetic(n) {
  return n
    .replace(/x/g, 'ks').replace(/chs/g, 'ks').replace(/er$/, 'a') // „Medpex“ ≈ „Med Pecks“, „Edeker“ ≈ „Edeka“
    .replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/dt/g, 't').replace(/ie/g, 'i').replace(/y/g, 'i')
    .replace(/ae/g, 'e').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/h(?![aeiou])/g, '')
    .replace(/[dt]/g, 't').replace(/[bp]/g, 'p').replace(/[gkq]/g, 'k').replace(/[vfw]/g, 'f')
    .replace(/[zcs]/g, 's').replace(/[mn]/g, 'n')
    .replace(/(.)\1+/g, '$1');
}

function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

/** Ähnlichkeit nach Schreibweise oder Klang – der bessere Wert zählt. */
function soundsLike(a, b) {
  const direct = similarity(a, b);
  if (a.length < 3 || b.length < 3) return direct;
  return Math.max(direct, similarity(phonetic(a), phonetic(b)));
}

/** Alle Händler mit ihrer besten Ähnlichkeit zu den Wörtern, beste zuerst. */
function scoreMerchants(words, merchants) {
  const windows = [];
  for (let len = 1; len <= Math.min(4, words.length); len++) {
    for (let i = 0; i + len <= words.length; i++) windows.push(normalizeName(words.slice(i, i + len).join('')));
  }
  return merchants.map((m) => {
    let score = 0;
    const names = [m.name, ...(m.aliases || [])].map(normalizeName).filter(Boolean);
    for (const n of names) {
      for (const w of windows) {
        let sc = soundsLike(w, n);
        // Teil eines längeren Namens gesagt („Hasport“ für „Café Gut Hasport“)
        if (sc < 0.8 && w.length >= 5 && n.includes(w)) sc = 0.8;
        if (sc > score) score = sc;
      }
    }
    return { merchant: m, score };
  }).sort((a, b) => b.score - a.score);
}

/** Vorschläge „Meintest du …?“ für einen unbekannten Namen. */
export function suggestMerchants(name, merchants, max = 3, min = 0.45) {
  if (!name) return [];
  return scoreMerchants(name.split(/\s+/), merchants).filter((x) => x.score >= min).slice(0, max).map((x) => x.merchant);
}

/**
 * Bester Händler für die übrigen Wörter. Vergleicht jede Wortgruppe (1–4 Wörter)
 * mit Name und Sprech-Varianten, tolerant gegenüber kleinen Abweichungen.
 */
export function matchMerchant(words, merchants, threshold = 0.74) {
  if (!words.length) return null;
  const best = scoreMerchants(words, merchants)[0];
  return best && best.score >= threshold ? best : null;
}

// ---------- Gesamt ----------

/**
 * „Lidl 23,50 €“ → { amountCents: 2350, merchant, merchantScore, unknownName, credit, text }
 */
export function parseUtterance(text, merchants) {
  const tokens = tokenize(text);
  const amount = findAmount(tokens);
  const rest = tokens.filter((_, i) => !amount || !amount.used.has(i));
  const lowerRest = rest.map((t) => t.toLowerCase());

  const credit = lowerRest.some((t) => CREDIT_WORDS.has(t)) || lowerRest.includes('minus');
  const words = rest.filter((t, i) => !FILLER.has(lowerRest[i]) && !CREDIT_WORDS.has(lowerRest[i]) && !numberOf(t));

  const match = matchMerchant(words, merchants);
  const unknownName = !match && words.length
    ? words.map((w) => (w === w.toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w)).join(' ')
    : null;

  return {
    text: String(text).trim(),
    amountCents: amount ? amount.cents : null,
    merchant: match?.merchant ?? null,
    merchantScore: match?.score ?? 0,
    unknownName,
    credit,
  };
}
