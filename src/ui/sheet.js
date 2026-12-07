// Fenster, das von unten hereinfährt (für Formulare und Rückfragen).
import { h, svg } from './dom.js';
import { UI } from './icons.js';

const stack = [];

// Die iPhone-Tastatur verkleinert nur den sichtbaren Bereich. Wir merken uns ihre Höhe,
// damit das Fenster von unten darüber bleibt.
if (window.visualViewport) {
  const vv = window.visualViewport;
  const update = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', `${Math.round(kb)}px`);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
}

export function openSheet({ title, badge, body, actions, onClose, wide = false }) {
  const panel = h('div', { class: `sheet${wide ? ' sheet-wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '' },
    h('div', { class: 'sheet-grip' }),
    h('div', { class: 'sheet-head' },
      h('div', null,
        badge ? h('div', { class: 'pill pill-small' }, badge) : null,
        title ? h('h2', { class: 'sheet-title' }, title) : null),
      h('button', { class: 'icon-btn', 'aria-label': 'Schließen', onclick: () => close() }, svg(UI.close))),
    h('div', { class: 'sheet-body' }, body),
    actions ? h('div', { class: 'sheet-actions' }, actions) : null,
  );
  const backdrop = h('div', { class: 'sheet-backdrop', onclick: (e) => { if (e.target === backdrop) close(); } }, panel);
  document.body.append(backdrop);
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => backdrop.classList.add('open'));

  let closed = false;
  function close(result) {
    if (closed) return;
    closed = true;
    stack.splice(stack.indexOf(api), 1);
    backdrop.classList.remove('open');
    setTimeout(() => backdrop.remove(), 260);
    if (!stack.length) document.body.classList.remove('no-scroll');
    onClose?.(result);
  }
  const api = { close, panel };
  stack.push(api);
  return api;
}

export function closeAllSheets() {
  [...stack].forEach((s) => s.close());
}

/** Rückfrage mit zwei Knöpfen. Liefert true/false. */
export function confirmSheet({ title, text, confirmLabel = 'Ja', cancelLabel = 'Abbrechen', danger = false }) {
  return new Promise((resolve) => {
    let answer = false;
    const s = openSheet({
      title,
      body: h('p', { class: 'muted' }, text),
      actions: [
        h('button', { class: 'btn btn-ghost', onclick: () => s.close() }, cancelLabel),
        h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, onclick: () => { answer = true; s.close(); } }, confirmLabel),
      ],
      onClose: () => resolve(answer),
    });
  });
}

/** Text in Absätze: erlaubt string oder Element. */
export const para = (text) => h('p', { class: 'muted' }, text);
