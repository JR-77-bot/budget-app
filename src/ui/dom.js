// Kleiner Helfer zum Bauen von HTML-Elementen ohne Framework.

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [prop, val] of Object.entries(v)) {
          if (prop.startsWith('--')) el.style.setProperty(prop, val);
          else el.style[prop] = val;
        }
      }
      else if (k === 'html') el.innerHTML = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Fügt ein SVG-Icon (als Text) in ein Element ein. */
export function svg(markup, cls = 'icon') {
  const span = document.createElement('span');
  span.className = cls;
  span.innerHTML = markup;
  return span;
}

let toastTimer;
export function toast(text, action) {
  let el = document.getElementById('toast');
  if (!el) {
    el = h('div', { id: 'toast', class: 'toast', role: 'status' });
    document.body.append(el);
  }
  el.replaceChildren(h('span', null, text));
  if (action) el.append(h('button', { class: 'toast-action', onclick: () => { el.classList.remove('show'); action.run(); } }, action.label));
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 8000 : 2600);
}

/**
 * Auswahl-Tipp, der auch auf dem iPhone sicher ankommt: reagiert auf „click“ und zusätzlich
 * auf das Loslassen des Fingers (wenn er sich kaum bewegt hat). Pro Berührung läuft die Aktion nur einmal.
 */
let swallowClickUntil = 0;
// Nach einem schon behandelten Tipp den nachfolgenden „click“ derselben Berührung schlucken,
// sonst träfe er womöglich einen Knopf, der gerade neu an derselben Stelle erschienen ist.
document.addEventListener('click', (e) => {
  if (Date.now() < swallowClickUntil) { swallowClickUntil = 0; e.stopPropagation(); e.preventDefault(); }
}, true);

export function onTap(el, fn) {
  let start = null;
  el.addEventListener('pointerdown', (e) => { start = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', (e) => {
    if (start && Math.abs(e.clientX - start.x) < 10 && Math.abs(e.clientY - start.y) < 10) {
      swallowClickUntil = Date.now() + 700;
      fn(e);
    }
    start = null;
  });
  el.addEventListener('pointercancel', () => { start = null; });
  el.addEventListener('click', fn);
  return el;
}

/**
 * Knopfgruppe zum Auswählen (Farbe, Symbol, Topf …). Die Knöpfe werden einmal gebaut und
 * bleiben stehen; beim Wählen wechselt nur die Markierung.
 * items: [{ key, el }], selected(): aktueller key, choose(key): Auswahl setzen
 */
export function choiceGroup(container, items, { selected, choose, onUpdate }) {
  const update = () => {
    const cur = selected();
    for (const { key, el } of items) {
      const on = key === cur;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', String(on));
    }
    onUpdate?.(cur);
  };
  for (const { key, el } of items) {
    el.type = 'button';
    onTap(el, () => { if (selected() !== key) { choose(key); update(); } });
  }
  container.replaceChildren(...items.map((i) => i.el));
  update();
  return update;
}
