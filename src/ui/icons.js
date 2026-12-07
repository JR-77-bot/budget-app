// Schlichte Linien-Icons (selbst gezeichnet, 24×24).

const wrap = (inner) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

// Symbole, die man einem Topf geben kann
export const POT_ICONS = {
  basket: wrap('<path d="M2.5 9.5h19"/><path d="M4 9.5l1.6 9.2A1.5 1.5 0 0 0 7.1 20h9.8a1.5 1.5 0 0 0 1.5-1.3L20 9.5"/><path d="M8 9.5 11 4"/><path d="M16 9.5 13 4"/><path d="M9 13.5v3M12 13.5v3M15 13.5v3"/>'),
  pill: wrap('<g transform="rotate(-45 12 12)"><rect x="3" y="8.5" width="18" height="7" rx="3.5"/><path d="M12 8.5v7"/></g>'),
  cup: wrap('<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8z"/><path d="M17 9.5h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3v2.5M12 3v2.5"/><path d="M4 21h13"/>'),
  home: wrap('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h14V9"/><path d="M10 20v-6h4v6"/>'),
  car: wrap('<path d="M3 13l2-5.5A2 2 0 0 1 6.9 6h10.2a2 2 0 0 1 1.9 1.5L21 13v4.5a.5.5 0 0 1-.5.5H18v-2H6v2H3.5a.5.5 0 0 1-.5-.5V13z"/><path d="M3 13h18"/><path d="M6.5 15.5h1M16.5 15.5h1"/>'),
  gift: wrap('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8.5h14V12"/><path d="M12 8v12.5"/><path d="M12 8C10.5 5 7 4 7 6.5S10 8 12 8zm0 0c1.5-3 5-4 5-1.5S14 8 12 8z"/>'),
  heart: wrap('<path d="M12 20s-7.5-4.6-9-9.2C1.9 7.4 4.2 4.5 7.3 4.5c2 0 3.6 1.2 4.7 2.9 1.1-1.7 2.7-2.9 4.7-2.9 3.1 0 5.4 2.9 4.3 6.3C19.5 15.4 12 20 12 20z"/>'),
  sparkle: wrap('<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8L11 3z"/><path d="M18.5 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z"/>'),
  shirt: wrap('<path d="M8 3.5 4 5.5 2.5 10l3 1.5v9h13v-9l3-1.5L20 5.5l-4-2c-.5 1.5-2 2.5-4 2.5s-3.5-1-4-2.5z"/>'),
  bag: wrap('<path d="M5 7.5h14l-1 13H6l-1-13z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>'),
  leaf: wrap('<path d="M5 19C5 10 11 5 20 5c0 9-5 15-14 15"/><path d="M5 19c3-4 6-7 10-9"/>'),
  book: wrap('<path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h13v-4"/>'),
  coins: wrap('<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 12v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6"/>'),
  paw: wrap('<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="5.5" r="1.8"/><circle cx="16" cy="6.5" r="1.8"/><circle cx="18.5" cy="11" r="1.8"/><path d="M8.5 17.5c0-3 2.2-5.5 4.5-5.5s4 2 4 4.5-1.5 3.5-3.2 3.5c-1.2 0-1.8-.6-2.8-.6s-1.6.6-2.5.6c-1.1 0-1-1.2-1-2.5z"/>'),
  plane: wrap('<path d="M10.5 13.5 3 11l1.5-1.5 8 .5 4-4c1-1 2.8-1.5 3.5-.8.7.7.2 2.5-.8 3.5l-4 4 .5 8L14.2 22l-2.5-7.5"/><path d="M7 17l-2 2"/>'),
  phone: wrap('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
};

export const POT_ICON_NAMES = Object.keys(POT_ICONS);

// Bedien-Icons
export const UI = {
  plus: wrap('<path d="M12 5v14M5 12h14"/>'),
  mic: wrap('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>'),
  back: wrap('<path d="M15 5l-7 7 7 7"/>'),
  next: wrap('<path d="M9 5l7 7-7 7"/>'),
  archive: wrap('<rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5v10.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5"/><path d="M10 12.5h4"/>'),
  pots: wrap('<circle cx="8" cy="8" r="4"/><circle cx="16.5" cy="9.5" r="3"/><circle cx="10" cy="17" r="3.5"/><circle cx="17.5" cy="17.5" r="2"/>'),
  settings: wrap('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  trash: wrap('<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6 7l1 13h10l1-13"/>'),
  edit: wrap('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
  up: wrap('<path d="M6 14l6-6 6 6"/>'),
  down: wrap('<path d="M6 10l6 6 6-6"/>'),
  close: wrap('<path d="M6 6l12 12M18 6 6 18"/>'),
  check: wrap('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 2l1.9 5.6L21.5 9.5l-5.6 1.9L14 17l-1.9-5.6L6.5 9.5l5.6-1.9L14 2z"/><path fill="currentColor" d="M6 14l.9 2.6L9.5 17.5l-2.6.9L6 21l-.9-2.6L2.5 17.5l2.6-.9L6 14z"/></svg>',
  wallet: wrap('<path d="M4 7.5V18a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2 2 2 0 0 1 2-2h12V3"/><circle cx="16.5" cy="14.5" r="1"/>'),
  lock: wrap('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>'),
};

// Akzentfarben (sparsam einsetzen)
export const COLORS = {
  violet: '#B96BEB',
  green: '#4FC46D',
  indigo: '#7F87F8',
  mint: '#62E0C2',
  amber: '#E3B661',
  rose: '#E87FA2',
};
export const COLOR_NAMES = { violet: 'Violett', green: 'Grün', indigo: 'Blau-Violett', mint: 'Mint', amber: 'Bernstein', rose: 'Rosé' };
export const NEGATIVE = '#E0686F';

export const potColor = (pot) => COLORS[pot?.color] || COLORS.violet;
export const potIcon = (pot) => POT_ICONS[pot?.icon] || POT_ICONS.coins;
