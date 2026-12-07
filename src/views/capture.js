// „Ausgabe erfassen“: sprechen, diktieren oder Händler antippen.
//
// Weg 1 (immer): Textfeld, in das man mit dem Mikrofon der iPhone-Tastatur diktiert.
// Weg 2 (wenn Safari es kann): großer Mikrofon-Knopf mit der Spracherkennung des Browsers.
import { h, svg } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { UI, potColor } from '../ui/icons.js';
import { formatCents } from '../logic/money.js';
import { parseUtterance } from '../logic/speech.js';
import { state, potById, activeMerchants } from '../store.js';
import { openExpenseForm } from './expenseForm.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const speechUsable = () => !!Recognition && sessionStorage.getItem('speechUnavailable') !== '1';

/** Händler, die oft genutzt werden, zuerst. */
function merchantsByUse() {
  const count = new Map();
  for (const e of state.data.expenses) if (e.merchantId) count.set(e.merchantId, (count.get(e.merchantId) || 0) + 1);
  return activeMerchants().sort((a, b) => (count.get(b.id) || 0) - (count.get(a.id) || 0) || a.name.localeCompare(b.name, 'de'));
}

export function openCapture(preset = {}) {
  let recognition = null;

  const pick = (merchant) => {
    sheet.close();
    openExpenseForm(null, { ...preset, merchantId: merchant?.id ?? null });
  };

  // ---------- Textfeld (Weg 1) ----------
  const input = h('input', {
    class: 'input input-speech', type: 'text', placeholder: 'z. B. Lidl 23,50', autocomplete: 'off',
    autocapitalize: 'sentences', enterkeyhint: 'go', 'aria-label': 'Ausgabe sprechen oder tippen',
    oninput: () => preview(),
  });
  const preview = () => {
    const text = input.value.trim();
    if (!text) { previewEl.replaceChildren(); return; }
    previewEl.replaceChildren(...describe(parseUtterance(text, activeMerchants())));
  };
  const previewEl = h('div', { class: 'speech-preview', 'aria-live': 'polite' });
  const status = h('p', { class: 'speech-status', 'aria-live': 'polite' });

  function submit(text = input.value) {
    const r = parseUtterance(text, activeMerchants());
    // Ohne Betrag nur weiter, wenn ein bekannter Händler erkannt wurde
    if (r.amountCents == null && !r.merchant) {
      status.textContent = 'Das habe ich nicht verstanden. Sag z. B. „Lidl 23,50“.';
      return;
    }
    stopListening();
    sheet.close();
    openExpenseForm(null, {
      ...preset,
      merchantId: r.merchant?.id ?? null,
      amountCents: r.amountCents ?? undefined,
      credit: r.credit,
    }, { recognized: r.text, newMerchantName: r.unknownName });
  }

  const form = h('form', { class: 'speech-form', onsubmit: (e) => { e.preventDefault(); submit(); } },
    input,
    h('button', { type: 'submit', class: 'speech-go', 'aria-label': 'Weiter' }, svg(UI.next)));

  // ---------- Mikrofon-Knopf (Weg 2) ----------
  const micBtn = speechUsable()
    ? h('button', { type: 'button', class: 'mic-btn', 'aria-label': 'Sprechen', onclick: () => (recognition ? stopListening() : startListening()) },
      svg(UI.mic, 'mic-icon'))
    : null;
  const micLabel = micBtn ? h('div', { class: 'mic-label' }, 'Tippen und sprechen') : null;

  // Die Spracherkennung in iPhone-Homescreen-Apps ist unzuverlässig: Manchmal startet sie,
  // hört aber nichts, oder sie meldet sich gar nicht. Deshalb gibt es Zeitgrenzen, und
  // nach zwei Fehlversuchen schaltet die App für diese Sitzung auf das Tastatur-Diktat um.
  let timers = [];
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  function startListening() {
    let rec;
    try {
      rec = new Recognition();
      rec.lang = 'de-DE';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
    } catch {
      return giveUpSpeech();
    }
    recognition = rec;
    let finalText = '';
    let alive = false; // hat die Erkennung überhaupt reagiert?
    const markAlive = () => { alive = true; };
    rec.onstart = markAlive;
    rec.onaudiostart = markAlive;
    rec.onresult = (e) => {
      alive = true;
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else interim += t;
      }
      input.value = (finalText + interim).trim();
      preview();
    };
    let hardError = false;
    rec.onerror = (e) => {
      if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(e.error)) hardError = true;
      else if (e.error === 'no-speech') status.textContent = 'Nichts gehört. Tippe nochmal aufs Mikrofon oder nutze das Feld.';
      else if (e.error === 'network') status.textContent = 'Die Spracherkennung braucht Internet. Nutze das Mikrofon der Tastatur.';
    };
    rec.onend = () => {
      if (recognition !== rec) return;
      clearTimers();
      recognition = null;
      setListening(false);
      if (hardError) return giveUpSpeech();
      const heard = (finalText || input.value).trim();
      if (!heard) { failed(); return; }
      failures = 0;
      const r = parseUtterance(heard, activeMerchants());
      if (r.amountCents != null) submit(heard);
      else {
        input.value = heard;
        preview();
        status.textContent = 'Betrag fehlt. Ergänze ihn im Feld oder sprich nochmal.';
      }
    };
    try {
      rec.start();
    } catch {
      recognition = null;
      return giveUpSpeech();
    }
    setListening(true);
    status.textContent = '';
    // Reagiert nicht innerhalb von 4 Sekunden → abbrechen
    timers.push(setTimeout(() => {
      if (recognition === rec && !alive) {
        stopListening();
        if (!failed()) status.textContent = 'Die Spracherkennung reagiert nicht. Tippe nochmal oder nutze das Feld.';
      }
    }, 4000));
    // Spätestens nach 12 Sekunden beenden
    timers.push(setTimeout(() => { if (recognition === rec) try { rec.stop(); } catch { /* schon beendet */ } }, 12000));
  }

  let failures = 0;
  /** Zählt einen Fehlversuch. Beim zweiten wird auf das Tastatur-Diktat umgeschaltet. */
  function failed() {
    failures += 1;
    if (failures >= 2) { giveUpSpeech(); return true; }
    status.textContent = 'Nichts gehört. Tippe nochmal aufs Mikrofon oder nutze das Feld.';
    return false;
  }

  function stopListening() {
    clearTimers();
    const rec = recognition;
    recognition = null;
    if (rec) {
      rec.onend = null;
      try { rec.abort(); } catch { /* schon beendet */ }
    }
    setListening(false);
  }

  function setListening(on) {
    if (!micBtn) return;
    micBtn.classList.toggle('listening', on);
    micLabel.textContent = on ? 'Ich höre zu …' : 'Tippen und sprechen';
  }

  // Ohne Spracherkennung still auf das Diktat-Feld zurückfallen
  function giveUpSpeech() {
    sessionStorage.setItem('speechUnavailable', '1');
    clearTimers();
    recognition = null;
    micBtn?.remove();
    micLabel?.remove();
    status.textContent = 'Die Spracherkennung klappt hier nicht. Tippe ins Feld und nutze das Mikrofon der Tastatur (unten links bzw. rechts).';
  }

  // ---------- Händler-Kacheln ----------
  const tiles = merchantsByUse().map((m) => {
    const pot = m.potId ? potById(m.potId) : null;
    const ok = pot && !pot.deletedMonth;
    const tile = h('button', { class: 'merchant-tile', onclick: () => pick(m) },
      h('span', { class: 'merchant-name' }, m.name),
      h('span', { class: 'merchant-pot' }, ok ? h('span', { class: 'chip-dot' }) : null, ok ? pot.name : 'noch kein Topf'));
    if (ok) tile.style.setProperty('--c', potColor(pot));
    return tile;
  });

  const sheet = openSheet({
    badge: 'Ausgabe erfassen',
    title: 'Was hast du ausgegeben?',
    body: h('div', { class: 'capture' },
      micBtn ? h('div', { class: 'mic-wrap' }, micBtn, micLabel) : null,
      form,
      h('p', { class: 'field-hint' }, micBtn
        ? 'Oder ins Feld tippen und mit dem Mikrofon der Tastatur diktieren.'
        : 'Ins Feld tippen und mit dem Mikrofon der Tastatur diktieren, z. B. „Lidl 23,50“.'),
      previewEl,
      status,
      h('div', { class: 'capture-divider' }, h('span', null, 'oder Händler antippen')),
      h('div', { class: 'merchant-grid' }, tiles),
      h('button', { class: 'btn btn-ghost btn-block', onclick: () => pick(null) }, svg(UI.plus), 'Ohne Händler erfassen')),
    onClose: () => stopListening(),
  });
  // Ohne Mikrofon-Knopf gleich ins Feld, damit die Tastatur mit Diktat-Taste kommt
  if (!micBtn) input.focus();
  return sheet;
}

/** Kurze Vorschau: „Lidl · Lebensmittel · 23,50 €“ */
function describe(r) {
  const parts = [];
  if (r.merchant) {
    const pot = r.merchant.potId ? potById(r.merchant.potId) : null;
    parts.push(h('span', { class: 'pv pv-ok' }, r.merchant.name));
    if (pot && !pot.deletedMonth) parts.push(h('span', { class: 'pv' }, pot.name));
  } else if (r.unknownName) {
    parts.push(h('span', { class: 'pv pv-new' }, `Neu: ${r.unknownName}`));
  }
  if (r.amountCents != null) parts.push(h('span', { class: 'pv pv-ok' }, `${r.credit ? 'Gutschrift ' : ''}${formatCents(r.amountCents)}`));
  else parts.push(h('span', { class: 'pv pv-missing' }, 'Betrag fehlt'));
  return parts;
}
