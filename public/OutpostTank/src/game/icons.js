// Hand-drawn inline SVG icon set (angular, to sit with the low-poly models). 24×24, filled.
// The nine upgrade icons are keyed by the `icon` field in config.js.

const PATHS = {
  shield: 'M12 2l9 3.5V12c0 5-4 8.5-9 10-5-1.500-9-5-9-10V5.500zM12 5L6 7.300V12c0 3.200 2.400 5.600 6 6.900z',
  bullet: 'M12 2l4 5v9H8V7zM8 18h8v4H8z',
  watch: 'M10 2h4v3h-4zM12 6l7 4v7l-7 5-7-5v-7zm-1 3v6l5 2 .8-1.9-3.800-1.500V9z',
  twin: 'M5 2h4v12H5zM15 2h4v12h-4zM3 15h18v4l-3 3H6l-3-3z',
  cone: 'M9 22l1-7h4l1 7zM10 13L3 5l3-2 6 9zM14 13l7-8-3-2-6 9zM11 2h2v8h-2z',
  cross: 'M11 1h2v7h-2zM11 16h2v7h-2zM1 11h7v2H1zM16 11h7v2h-7zM12 9l3 3-3 3-3-3z',
  tracks: 'M5 7h14l4 5-4 5H5l-4-5zm1 3l-2 2 2 2 2-2zm6 0l-2 2 2 2 2-2zm6 0l-2 2 2 2 2-2z',
  crate: 'M3 3h18v18H3zm3 3v2.500L15.500 18H18v-2.500L8.500 6zm6 0l6 6V6zm-6 6v6h6z',
  magnet: 'M3 3h6v10l3 2 3-2V3h6v11l-4 7H7l-4-7zM3 7v2h6V7zm12 0v2h6V7z',
  coin: 'M8 2h8l6 6v8l-6 6H8l-6-6V8zm1 4L6 9v6l3 3h6l3-3V9l-3-3zm2 2h2v8h-2z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  close: 'M5 2.500l7 7 7-7L21.500 5l-7 7 7 7-2.500 2.500-7-7-7 7L2.500 19l7-7-7-7z',
  wrench: 'M15 2a7 7 0 00-6.500 9.500L2 18l4 4 6.500-6.500A7 7 0 0022 9l-4.500 4-5-1.500L11 6.500 15.500 2z',
  warn: 'M12 2l11 20H1zm-1.300 7v6h2.600V9zm0 8v2.600h2.600V17z',
  robot: 'M11 2h2v4h5l3 3v10l-3 3H6l-3-3V9l3-3h5zM7 11v3h3v-3zm7 0v3h3v-3zm-6 6v2h8v-2z',
  hangar: 'M2 22V10l5-6h10l5 6v12h-4V12H6v10zM8 14h8v2H8zm0 4h8v2H8z',
  clock: 'M8 2h8l6 6v8l-6 6H8l-6-6V8zm3 4v7l5 3 1.200-2-3.700-2V6z',
  check: 'M2 13l3.500-3.500L10 14 18.500 5 22 8.500 10 21z',
  sound: 'M3 9h4l6-5v16l-6-5H3zM16 8l2-2 3 3v6l-3 3-2-2 2-2v-4z',
  mute: 'M3 9h4l6-5v16l-6-5H3zM15 9.500l1.500-1.500 2 2.500 2-2.500L22 9.500 20 12l2 2.500-1.500 1.500-2-2.500-2 2.500-1.500-1.500 2-2.500z',
};

export const icon = (name, cls = '') =>
  `<svg class="fk-ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${PATHS[name]}"/></svg>`;
