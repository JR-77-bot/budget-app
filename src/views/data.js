// Daten: Backup exportieren/importieren, CSV für Excel, Speicherstatus.
import { h, svg, toast } from '../ui/dom.js';
import { headline, topBar } from '../ui/components.js';
import { UI } from '../ui/icons.js';
import { confirmSheet } from '../ui/sheet.js';
import { backupFileName, buildBackup, expensesToCSV, validateBackup } from '../logic/backup.js';
import { formatDate } from '../logic/months.js';
import { isPersisted, replaceAll, setMeta } from '../db.js';
import { state, refresh } from '../store.js';
import { back } from '../router.js';
import { manageTabs } from './pots.js';
import { checkForUpdate } from '../sw-register.js';

async function searchUpdate(btn) {
  btn.disabled = true;
  btn.textContent = 'Suche …';
  let result = 'unavailable';
  try { result = await checkForUpdate(); } catch { /* offline */ }
  if (result === 'updating') { btn.textContent = 'Neue Version wird geladen …'; return; }
  btn.disabled = false;
  btn.textContent = 'Nach Update suchen';
  toast(result === 'latest' ? 'Du hast schon die neueste Version.'
    : navigator.onLine ? 'Suche nicht möglich. Bitte später nochmal versuchen.' : 'Kein Internet. Bitte später nochmal versuchen.');
}

const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** Datei über das iOS-Teilen-Menü weitergeben, sonst herunterladen. */
async function shareFile(name, content, type) {
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] }); // nur die Datei: ein Titel erscheint in manchen Apps als zusätzlicher Text
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') return false; // abgebrochen
    }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

async function exportBackup() {
  const now = new Date();
  const json = JSON.stringify(buildBackup(state.data, now), null, 1);
  const done = await shareFile(backupFileName(now), json, 'application/json');
  if (done) {
    await setMeta('lastBackup', now.toISOString());
    await refresh();
    toast('Backup erstellt');
  }
}

async function exportCSV() {
  if (!state.data.expenses.length) return toast('Noch keine Ausgaben zum Exportieren.');
  const name = `budget-ausgaben-${new Date().toISOString().slice(0, 10)}.csv`;
  await shareFile(name, expensesToCSV(state.data), 'text/csv');
}

function pickBackupFile() {
  const input = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    const result = validateBackup(await file.text());
    if (!result.ok) return toast(result.error);
    const s = result.summary;
    const ok = await confirmSheet({
      title: 'Alle Daten ersetzen?',
      text: `Das Backup${s.exportedAt ? ` vom ${formatDate(s.exportedAt.slice(0, 10))}` : ''} enthält ${n(s.pots, 'Topf', 'Töpfe')}, `
        + `${n(s.merchants, 'Händler', 'Händler')}, ${n(s.expenses, 'Ausgabe', 'Ausgaben')} und ${n(s.closings, 'abgeschlossenen Monat', 'abgeschlossene Monate')}. `
        + 'Alles, was jetzt in der App ist, wird dadurch überschrieben. Das lässt sich nicht rückgängig machen.',
      confirmLabel: 'Ersetzen', danger: true,
    });
    if (!ok) return;
    await replaceAll(result.data);
    await refresh();
    toast('Backup wiederhergestellt');
  });
  document.body.append(input);
  input.click();
}

export function dataView() {
  const last = state.data.meta.lastBackup;
  const persistEl = h('span', null, '…');
  isPersisted().then((p) => {
    persistEl.textContent = p ? 'Dauerhafter Speicher ist aktiv.' : 'Dauerhafter Speicher ist nicht bestätigt. Am besten die App vom Homescreen nutzen und regelmäßig ein Backup machen.';
  });

  const action = (icon, title, text, onclick, primary = false) =>
    h('button', { class: `card data-action${primary ? ' primary' : ''}`, onclick },
      svg(icon, 'notice-icon'),
      h('div', null, h('div', { class: 'notice-title' }, title), h('div', { class: 'muted small' }, text)),
      svg(UI.next, 'chev'));

  return h('main', { class: 'view' },
    topBar({ back }),
    manageTabs('daten'),
    h('section', { class: 'hero hero-small' },
      headline('Deine ', 'Daten'),
      h('p', { class: 'hero-sub' }, 'Alles liegt nur auf diesem iPhone. Ein Backup schützt dich, falls das iPhone verloren geht oder Safari Daten löscht.')),
    h('section', { class: 'cards' },
      action(UI.archive, 'Backup erstellen', last ? `Letztes Backup: ${formatDate(last.slice(0, 10))}` : 'Noch kein Backup erstellt. Speichern z. B. in iCloud Drive.', exportBackup, true),
      action(UI.wallet, 'Backup wiederherstellen', 'Backup-Datei auswählen. Die App fragt vor dem Überschreiben nach.', pickBackupFile),
      action(UI.book, 'Ausgaben als CSV', 'Für Excel oder Numbers: alle Ausgaben mit Datum, Topf und Händler.', exportCSV)),
    h('section', { class: 'card info-card' },
      h('h3', { class: 'card-title' }, 'Speicher'),
      h('p', { class: 'muted small' }, persistEl),
      h('p', { class: 'muted small' }, `${state.data.expenses.length} Ausgaben · ${state.data.closings.length} abgeschlossene Monate · seit ${formatDate(`${state.startMonth}-01`).slice(3)}`)),
    h('section', { class: 'card info-card' },
      h('h3', { class: 'card-title' }, 'App-Version'),
      h('p', { class: 'muted small' }, `Version vom ${__APP_VERSION__} Uhr`),
      h('button', { class: 'btn btn-ghost btn-block', onclick: (e) => searchUpdate(e.currentTarget) }, 'Nach Update suchen')));
}

