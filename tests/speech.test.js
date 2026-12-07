import { describe, it, expect } from 'vitest';
import { parseUtterance, germanNumber, suggestMerchants } from '../src/logic/speech.js';

const merchants = [
  { id: 'lidl', name: 'Lidl', aliases: ['Liddl'] },
  { id: 'aldi', name: 'Aldi', aliases: [] },
  { id: 'edeka', name: 'Edeka', aliases: [] },
  { id: 'shop', name: 'Shop Apotheke', aliases: ['Shopapotheke'] },
  { id: 'aponeo', name: 'Aponeo', aliases: [] },
  { id: 'medpex', name: 'Medpex', aliases: ['Medpax'] },
  { id: 'christa', name: 'Christa Tönnies', aliases: [] },
  { id: 'cafe', name: 'Café Gut Hasport', aliases: [] },
  { id: 'ulla', name: 'Ulla Grashorn', aliases: [] },
  { id: 'adima', name: 'Adima', aliases: [] },
  { id: 'ugi', name: 'Ugi Müller', aliases: [] },
];

const p = (text) => parseUtterance(text, merchants);

describe('Zahlwörter', () => {
  it.each([
    ['eins', 1], ['zwölf', 12], ['zwanzig', 20], ['dreiundzwanzig', 23], ['neunundneunzig', 99],
    ['hundert', 100], ['einhundertzwanzig', 120], ['zweihundertfünfzig', 250], ['tausend', 1000],
    ['eintausendzweihundert', 1200], ['dreißig', 30],
  ])('%s → %i', (w, n) => expect(germanNumber(w)).toBe(n));

  it('kein Zahlwort → null', () => {
    expect(germanNumber('lidl')).toBeNull();
    expect(germanNumber('und')).toBeNull();
  });
});

describe('Beispiele aus dem Auftrag', () => {
  it.each([
    ['Lidl 23,50 €', 'lidl', 2350],
    ['Lidl 23,50', 'lidl', 2350],
    ['Lidl 23,50 Euro', 'lidl', 2350],
    ['23 Euro 50 bei Aldi', 'aldi', 2350],
    ['Edeka 12 Euro', 'edeka', 1200],
    ['Shop Apotheke 8,99', 'shop', 899],
    ['Lidl dreiundzwanzig fünfzig', 'lidl', 2350],
  ])('„%s“', (text, merchant, cents) => {
    const r = p(text);
    expect(r.merchant?.id).toBe(merchant);
    expect(r.amountCents).toBe(cents);
    expect(r.credit).toBe(false);
  });
});

describe('weitere Sprechweisen', () => {
  it.each([
    ['lidl 23.50', 'lidl', 2350],
    ['23,50€ Lidl', 'lidl', 2350],
    ['Bei Edeka 7 Euro und 30 Cent', 'edeka', 730],
    ['dreiundzwanzig Euro fünfzig bei Aldi', 'aldi', 2350],
    ['Aldi zwölf Euro', 'aldi', 1200],
    ['Edeka 50 Cent', 'edeka', 50],
    ['Edeka 4 komma 5', 'edeka', 450],
    ['Lidl 23:50', 'lidl', 2350],
    ['Medpax 19,95', 'medpex', 1995],
    ['Medpex neunzehn fünfundneunzig', 'medpex', 1995],
    ['Shopapotheke 8,99', 'shop', 899],
    ['shop-apotheke 8,99', 'shop', 899],
    ['Café Gut Hasport 6,40', 'cafe', 640],
    ['Cafe gut Hasport 6,40', 'cafe', 640],
    ['Hasport 6,40', 'cafe', 640],
    ['Christa Tönnis 15 Euro', 'christa', 1500],
    ['Ugi Müller 30', 'ugi', 3000],
    ['Uggi Mueller 30', 'ugi', 3000],
    ['Ulla Grashorn 1.234,56', 'ulla', 123456],
    ['Aponeo einhundertzwanzig Euro', 'aponeo', 12000],
    ['Liddel 5', 'lidl', 500],
    ['ich habe bei Lidl 23,50 ausgegeben', 'lidl', 2350],
    // Verhörer der Spracherkennung
    ['Anti 12,99', 'aldi', 1299],
    ['Alti 12,99', 'aldi', 1299],
    ['Edeker 5', 'edeka', 500],
    ['Ettecka 5', 'edeka', 500],
    ['Liedl 5', 'lidl', 500],
    ['Med Pecks 9,90', 'medpex', 990],
  ])('„%s“', (text, merchant, cents) => {
    const r = p(text);
    expect(r.merchant?.id).toBe(merchant);
    expect(r.amountCents).toBe(cents);
  });
});

describe('Sonderfälle', () => {
  it('Gutschrift wird erkannt', () => {
    const r = p('Gutschrift Aponeo 12,99');
    expect(r.credit).toBe(true);
    expect(r.merchant.id).toBe('aponeo');
    expect(r.amountCents).toBe(1299);
  });

  it('Erstattung wird erkannt', () => {
    expect(p('Erstattung Medpex 5 Euro').credit).toBe(true);
  });

  it('unbekannter Händler wird als Name angeboten', () => {
    const r = p('Rossmann 4,95');
    expect(r.merchant).toBeNull();
    expect(r.unknownName).toBe('Rossmann');
    expect(r.amountCents).toBe(495);
  });

  it('mehrwortiger unbekannter Händler', () => {
    const r = p('bei bäckerei schmidt 3,20');
    expect(r.unknownName).toBe('Bäckerei Schmidt');
  });

  it('nur Händler, kein Betrag', () => {
    const r = p('Lidl');
    expect(r.merchant.id).toBe('lidl');
    expect(r.amountCents).toBeNull();
  });

  it('nur Betrag, kein Händler', () => {
    const r = p('23,50');
    expect(r.merchant).toBeNull();
    expect(r.unknownName).toBeNull();
    expect(r.amountCents).toBe(2350);
  });

  it('ähnliche, aber andere Namen werden nicht verwechselt', () => {
    expect(p('Adidas 30').merchant).toBeNull();
    expect(p('Rewe 30').merchant).toBeNull();
    expect(p('Rossmann 30').merchant).toBeNull();
    expect(p('Penny 30').merchant).toBeNull();
    expect(p('Netto 30').merchant).toBeNull();
    expect(p('dm 30').merchant).toBeNull();
  });

  it('Teil eines Namens trifft den Händler', () => {
    expect(p('Apotheke 30').merchant.id).toBe('shop');
  });

  it('Vorschläge für unbekannte Namen', () => {
    expect(suggestMerchants('Aldo', merchants)[0].id).toBe('aldi');
    expect(suggestMerchants('Rossmann', merchants)).toEqual([]);
  });

  it('gelernte Sprech-Variante wird erkannt', () => {
    const learned = merchants.map((m) => (m.id === 'adima' ? { ...m, aliases: ['Adina'] } : m));
    expect(parseUtterance('Adina 7', learned).merchant.id).toBe('adima');
  });
});
