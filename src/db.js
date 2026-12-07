// Datenspeicher: IndexedDB im Browser. Alle Daten bleiben auf dem Gerät.
import { openDB } from 'idb';
import { monthKeyOf } from './logic/months.js';

export const STORES = ['pots', 'refills', 'merchants', 'expenses', 'closings', 'meta'];

let dbPromise;

export function db() {
  if (!dbPromise) {
    dbPromise = openDB('budget-app', 1, {
      upgrade(d) {
        d.createObjectStore('pots', { keyPath: 'id' });
        d.createObjectStore('refills', { keyPath: 'id' }).createIndex('potId', 'potId');
        d.createObjectStore('merchants', { keyPath: 'id' });
        const ex = d.createObjectStore('expenses', { keyPath: 'id' });
        ex.createIndex('date', 'date');
        ex.createIndex('potId', 'potId');
        d.createObjectStore('closings', { keyPath: 'month' });
        d.createObjectStore('meta', { keyPath: 'key' });
      },
    });
  }
  return dbPromise;
}

export const newId = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

export async function loadAll() {
  const d = await db();
  const [pots, refills, merchants, expenses, closings, meta] = await Promise.all(STORES.map((s) => d.getAll(s)));
  return { pots, refills, merchants, expenses, closings, meta: Object.fromEntries(meta.map((m) => [m.key, m.value])) };
}

export async function put(store, value) {
  return (await db()).put(store, value);
}

export async function remove(store, key) {
  return (await db()).delete(store, key);
}

export async function setMeta(key, value) {
  return put('meta', { key, value });
}

/** Mehrere Änderungen in einem Rutsch (alles oder nichts). ops: [{store, put}|{store, delete}] */
export async function batch(ops) {
  const d = await db();
  const stores = [...new Set(ops.map((o) => o.store))];
  const tx = d.transaction(stores, 'readwrite');
  for (const o of ops) {
    if ('put' in o) tx.objectStore(o.store).put(o.put);
    else tx.objectStore(o.store).delete(o.delete);
  }
  await tx.done;
}

// ---------- Startdaten beim allerersten Öffnen ----------

const SEED_MERCHANTS = [
  ['Lidl', true, ['Liddl', 'Lidel']],
  ['Aldi', true, []],
  ['Edeka', true, ['Edecka']],
  ['Shop Apotheke', false, ['Shopapotheke', 'Shop-Apotheke']],
  ['Aponeo', false, ['Apo Neo']],
  ['Medpex', false, ['Medpax', 'Med Pex']],
  ['Christa Tönnies', false, ['Christa Tönnis']],
  ['Café Gut Hasport', false, ['Gut Hasport', 'Cafe Gut Hasport']],
  ['Ulla Grashorn', false, []],
  ['Adima', false, []],
  ['Ugi Müller', false, ['Uggi Müller']],
];

export async function seedIfEmpty(now = new Date()) {
  const d = await db();
  if (await d.get('meta', 'startMonth')) return false;
  const startMonth = monthKeyOf(now);
  const potId = newId();
  const ops = [
    { store: 'meta', put: { key: 'startMonth', value: startMonth } },
    { store: 'meta', put: { key: 'createdAt', value: now.toISOString() } },
    {
      store: 'pots',
      put: { id: potId, name: 'Lebensmittel', color: 'green', icon: 'basket', order: 0, createdMonth: startMonth, deletedMonth: null },
    },
    ...SEED_MERCHANTS.map(([name, food, aliases]) => ({
      store: 'merchants',
      put: { id: newId(), name, potId: food ? potId : null, aliases },
    })),
  ];
  await batch(ops);
  return true;
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* nicht unterstützt */
  }
  return false;
}

/** Ersetzt ALLE Daten durch die eines Backups – in einem Schritt (alles oder nichts). */
export async function replaceAll(data) {
  const d = await db();
  const tx = d.transaction(STORES, 'readwrite');
  for (const s of STORES) {
    const store = tx.objectStore(s);
    store.clear();
    for (const item of data[s]) store.put(item);
  }
  await tx.done;
}

export async function isPersisted() {
  try {
    return !!(await navigator.storage?.persisted?.());
  } catch {
    return false;
  }
}
