import { raw } from '../../lib/html.js';

const svg = (paths, strokeWidth = 2) =>
  raw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`);

export const Icon = Object.freeze({
  dumbbell: svg('<path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/>'),
  home: svg('<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>'),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1.5A3 3 0 0 0 8 10.4M16 6h3v1.5a3 3 0 0 1-3 2.9M12 13v4M8.5 20h7M10 17h4"/>'),
  arrowUp: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 2.2),
  arrowDown: svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 2.2),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 2.2),
  play: svg('<path d="M8 5.5v13l10.5-6.5z"/>'),
  user: svg('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
  logo: svg('<path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/>', 2.6),
  chart: svg('<path d="M4 19h16M5 15l4-5 4 3 6-7"/>'),
  clock: svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>', 2.2),
  next: svg('<path d="M9 5l7 7-7 7"/>', 2.2),
  up: svg('<path d="M6 15l6-6 6 6"/>', 2.2),
  down: svg('<path d="M6 9l6 6 6-6"/>', 2.2),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 2.2),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7"/>', 2.4),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  cloud: svg('<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>'),
  calendar: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
});
