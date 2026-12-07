// Einfache Navigation über den Teil nach dem # in der Adresse (#/topf/123).
// So funktioniert auch die Zurück-Wischgeste am iPhone.

let render = () => {};
let navigatedInApp = false;

export const onRoute = (fn) => { render = fn; };

export function currentRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || '', params: parts.slice(1) };
}

export function go(path) {
  navigatedInApp = true;
  location.hash = `#/${path}`;
}

/** Wechseln ohne neuen Eintrag in der Zurück-Historie (z. B. Reiter). */
export function switchTo(path) {
  location.replace(`#/${path}`);
}

/** Zurück: in der App-Historie, sonst zur Startseite. */
export function back() {
  if (navigatedInApp && history.length > 1) history.back();
  else location.replace('#/');
}

window.addEventListener('hashchange', () => render({ newPage: true }));
