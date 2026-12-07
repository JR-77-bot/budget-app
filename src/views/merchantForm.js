// Formular: Händler-Vorlage anlegen / bearbeiten / löschen.
import { h, svg, toast } from '../ui/dom.js';
import { openSheet, confirmSheet } from '../ui/sheet.js';
import { field } from '../ui/components.js';
import { UI, potColor } from '../ui/icons.js';
import { normalizeName } from '../logic/speech.js';
import { batch, newId, put } from '../db.js';
import { refresh, activePots, activeMerchants, potById, state } from '../store.js';

/**
 * merchant: bestehender Händler oder null.
 * preset: { name, potId } für neue Händler.
 * onSaved(merchant): wird nach dem Speichern aufgerufen.
 */
export function openMerchantForm(merchant = null, { preset = {}, onSaved } = {}) {
  const isNew = !merchant;
  let potId = merchant ? merchant.potId : preset.potId ?? null;
  if (potId && potById(potId)?.deletedMonth) potId = null;

  const nameInput = h('input', { class: 'input', type: 'text', value: merchant?.name || preset.name || '', placeholder: 'z. B. Rossmann', autocomplete: 'off' });
  const aliasInput = h('input', {
    class: 'input', type: 'text', value: (merchant?.aliases || []).join(', '),
    placeholder: 'z. B. Medpax, Med Pex', autocomplete: 'off', autocapitalize: 'words',
  });
  const potRow = h('div', { class: 'chips' });
  const error = h('p', { class: 'form-error', hidden: true });

  function paint() {
    const chip = (label, selected, onclick, color) => {
      const el = h('button', { type: 'button', class: `chip${selected ? ' selected' : ''}`, 'aria-pressed': String(selected), onclick },
        color ? h('span', { class: 'chip-dot' }) : null, label);
      if (color) el.style.setProperty('--c', color);
      return el;
    };
    potRow.replaceChildren(
      chip('Noch keiner', potId === null, () => { potId = null; paint(); }),
      ...activePots().map((p) => chip(p.name, p.id === potId, () => { potId = p.id; paint(); }, potColor(p))));
  }
  paint();

  async function save() {
    const name = nameInput.value.trim().replace(/\s+/g, ' ');
    if (!name) return showError('Bitte gib einen Namen ein.');
    const clash = activeMerchants().find((m) => m.id !== merchant?.id && normalizeName(m.name) === normalizeName(name));
    if (clash && isNew) return showError(`Es gibt schon den Händler „${clash.name}“.`);
    if (clash) return merge(clash);
    const aliases = aliasInput.value.split(/[,;\n]/).map((a) => a.trim()).filter(Boolean);
    const record = { ...(merchant || {}), id: merchant?.id || newId(), name, potId, aliases, deleted: false };
    await put('merchants', record);
    sheet.close();
    await refresh();
    toast(isNew ? `Händler „${name}“ angelegt` : 'Gespeichert');
    onSaved?.(record);
  }

  /** Umbenennen auf einen vorhandenen Namen: beide Händler zusammenführen. */
  async function merge(target) {
    const moved = state.data.expenses.filter((e) => e.merchantId === merchant.id);
    const ok = await confirmSheet({
      title: `Mit „${target.name}“ zusammenführen?`,
      text: `Es gibt schon den Händler „${target.name}“. ${moved.length
        ? `${moved.length === 1 ? 'Die eine Ausgabe' : `Die ${moved.length} Ausgaben`} von „${merchant.name}“ ${moved.length === 1 ? 'gehört' : 'gehören'} danach zu ${target.name}. `
        : ''}„${merchant.name}“ wird zur Sprech-Variante von ${target.name}.`,
      confirmLabel: 'Zusammenführen',
    });
    if (!ok) return;
    const known = new Set([target.name, ...(target.aliases || [])].map(normalizeName));
    const extra = [merchant.name, ...(merchant.aliases || []), ...aliasInput.value.split(/[,;\n]/)]
      .map((a) => a.trim()).filter((a) => a && !known.has(normalizeName(a)) && known.add(normalizeName(a)));
    await batch([
      ...moved.map((e) => ({ store: 'expenses', put: { ...e, merchantId: target.id } })),
      { store: 'merchants', put: { ...target, potId: target.potId || potId, aliases: [...(target.aliases || []), ...extra] } },
      { store: 'merchants', put: { ...merchant, deleted: true } },
    ]);
    sheet.close();
    await refresh();
    toast(`Zusammengeführt mit ${target.name}`);
    onSaved?.(target);
  }

  async function del() {
    const count = state.data.expenses.filter((e) => e.merchantId === merchant.id).length;
    const ok = await confirmSheet({
      title: `„${merchant.name}“ löschen?`,
      text: count
        ? `Die ${count} erfassten Ausgaben bleiben erhalten und zeigen weiter den Namen „${merchant.name}“.`
        : 'Die Vorlage verschwindet aus der Schnelleingabe und der Spracherkennung.',
      confirmLabel: 'Löschen', danger: true,
    });
    if (!ok) return;
    await put('merchants', { ...merchant, deleted: true });
    sheet.close();
    await refresh();
    toast(`Händler „${merchant.name}“ gelöscht`);
  }

  function showError(text) {
    error.textContent = text;
    error.hidden = false;
  }

  const sheet = openSheet({
    badge: isNew ? 'Neuer Händler' : 'Händler bearbeiten',
    title: isNew ? 'Händler anlegen' : merchant.name,
    body: h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); save(); } },
      field('Name', nameInput),
      field('Standard-Topf', potRow, 'Wählst du diesen Händler, landet die Ausgabe automatisch in diesem Topf.'),
      field('Sprech-Varianten (optional)', aliasInput, 'Andere Schreibweisen, wie die Spracherkennung den Namen versteht. Mit Komma trennen.'),
      error,
      merchant ? h('button', { type: 'button', class: 'btn btn-text-danger', onclick: del }, svg(UI.trash), 'Händler löschen') : null,
      h('button', { type: 'submit', hidden: true })),
    actions: [
      h('button', { class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Abbrechen'),
      h('button', { class: 'btn btn-primary', onclick: save }, isNew ? 'Anlegen' : 'Speichern'),
    ],
  });
  return sheet;
}
