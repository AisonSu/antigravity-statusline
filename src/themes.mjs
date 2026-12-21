// Color themes (ANSI-16 + 24-bit TrueColor), per-widget color resolver, progress bars, separators, and presets.

export const R = '\x1b[0m';
export const B = '\x1b[1m';
export const DIM = '\x1b[2m';

function fgRgb(r, g, b) {
  return `\x1b[38;2;${r};${g};${b}m`;
}
function bgRgb(r, g, b) {
  return `\x1b[48;2;${r};${g};${b}m`;
}

export function hexToFg(hex) {
  const m = String(hex || '').trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (!m) return '';
  const n = parseInt(m[1], 16);
  return fgRgb((n >> 16) & 255, (n >> 8) & 255, n & 255);
}

export function hexToBg(hex) {
  const m = String(hex || '').trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (!m) return '';
  const n = parseInt(m[1], 16);
  return bgRgb((n >> 16) & 255, (n >> 8) & 255, n & 255);
}

export const WIDGET_COLOR_CHOICES = [
  '', // theme default
  'ok',
  'info',
  'warn',
  'danger',
  'accent',
  'dir',
  'branch',
  'cost',
  'text',
  'muted',
  '#ff79c6',
  '#50fa7b',
  '#8be9fd',
  '#ffb86c',
  '#bd93f9',
];

export function resolveColor(spec, theme) {
  if (!spec || typeof spec !== 'string') return '';
  const trimmed = spec.trim();
  if (!trimmed) return '';
  if (theme?.fg?.[trimmed]) return theme.fg[trimmed];
  if (/^#?[0-9a-fA-F]{6}$/.test(trimmed)) return hexToFg(trimmed);
  return '';
}

export const THEMES = {
  ansi: {
    name: 'ANSI 16 (Terminal Native)',
    fg: {
      muted: '\x1b[90m',
      text: '\x1b[97m',
      ok: '\x1b[92m',
      info: '\x1b[96m',
      warn: '\x1b[93m',
      danger: '\x1b[91m',
      accent: '\x1b[95m',
      dir: '\x1b[94m',
      branch: '\x1b[96m',
      cost: '\x1b[93m',
    },
    pill: {
      bg: '\x1b[100m',
      edge: '\x1b[90m',
      alertBg: '\x1b[41m',
      alertEdge: '\x1b[31m',
    },
    stateBg: {
      ok: { bg: '\x1b[42m', fg: '\x1b[30m', edge: '\x1b[32m' },
      info: { bg: '\x1b[46m', fg: '\x1b[30m', edge: '\x1b[36m' },
      accent: { bg: '\x1b[45m', fg: '\x1b[97m', edge: '\x1b[35m' },
      warn: { bg: '\x1b[43m', fg: '\x1b[30m', edge: '\x1b[33m' },
      danger: { bg: '\x1b[41m', fg: '\x1b[97m', edge: '\x1b[31m' },
      muted: { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
    },
    powerlineBg: [
      { bg: '\x1b[42m', fg: '\x1b[30m', edge: '\x1b[32m' },
      { bg: '\x1b[45m', fg: '\x1b[97m', edge: '\x1b[35m' },
      { bg: '\x1b[44m', fg: '\x1b[97m', edge: '\x1b[34m' },
      { bg: '\x1b[46m', fg: '\x1b[30m', edge: '\x1b[36m' },
    ],
    powerlineRightBg: [
      { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
      { bg: '\x1b[40m', fg: '\x1b[97m', edge: '\x1b[30m' },
    ],
  },
  // Okabe-Ito colorblind-safe palette (distinguishable under deuteranopia, protanopia, tritanopia)
  colorblind: {
    name: 'Colorblind-Safe (Okabe-Ito)',
    fg: {
      muted: fgRgb(138, 146, 158),
      text: fgRgb(236, 240, 244),
      ok: fgRgb(0, 158, 115), // bluish green
      info: fgRgb(86, 180, 233), // sky blue
      warn: fgRgb(230, 159, 0), // orange
      danger: fgRgb(213, 94, 0), // vermilion
      accent: fgRgb(204, 121, 167), // reddish purple
      dir: fgRgb(86, 180, 233),
      branch: fgRgb(240, 228, 66), // yellow
      cost: fgRgb(230, 159, 0),
    },
    pill: {
      bg: bgRgb(28, 36, 54),
      edge: fgRgb(28, 36, 54),
      alertBg: bgRgb(74, 30, 18),
      alertEdge: fgRgb(74, 30, 18),
    },
    stateBg: {
      ok: { bg: bgRgb(0, 158, 115), fg: fgRgb(14, 18, 22), edge: fgRgb(0, 158, 115) },
      info: { bg: bgRgb(86, 180, 233), fg: fgRgb(14, 18, 22), edge: fgRgb(86, 180, 233) },
      accent: { bg: bgRgb(204, 121, 167), fg: fgRgb(14, 18, 22), edge: fgRgb(204, 121, 167) },
      warn: { bg: bgRgb(230, 159, 0), fg: fgRgb(14, 18, 22), edge: fgRgb(230, 159, 0) },
      danger: { bg: bgRgb(213, 94, 0), fg: fgRgb(255, 255, 255), edge: fgRgb(213, 94, 0) },
      muted: { bg: bgRgb(58, 66, 78), fg: fgRgb(236, 240, 244), edge: fgRgb(58, 66, 78) },
    },
    powerlineBg: [
      { bg: bgRgb(0, 158, 115), fg: fgRgb(14, 18, 22), edge: fgRgb(0, 158, 115) },
      { bg: bgRgb(204, 121, 167), fg: fgRgb(14, 18, 22), edge: fgRgb(204, 121, 167) },
      { bg: bgRgb(86, 180, 233), fg: fgRgb(14, 18, 22), edge: fgRgb(86, 180, 233) },
      { bg: bgRgb(230, 159, 0), fg: fgRgb(14, 18, 22), edge: fgRgb(230, 159, 0) },
    ],
    powerlineRightBg: [
      { bg: bgRgb(34, 41, 56), fg: fgRgb(236, 240, 244), edge: fgRgb(34, 41, 56) },
      { bg: bgRgb(48, 56, 72), fg: fgRgb(236, 240, 244), edge: fgRgb(48, 56, 72) },
    ],
  },
  'tokyo-night': {
    name: 'Tokyo Night',
    fg: {
      muted: fgRgb(86, 95, 137),
      text: fgRgb(192, 202, 245),
      ok: fgRgb(158, 206, 106),
      info: fgRgb(125, 207, 255),
      warn: fgRgb(224, 175, 104),
      danger: fgRgb(247, 118, 142),
      accent: fgRgb(187, 154, 247),
      dir: fgRgb(122, 162, 247),
      branch: fgRgb(115, 218, 202),
      cost: fgRgb(255, 158, 100),
    },
    pill: {
      bg: bgRgb(32, 39, 62),
      edge: fgRgb(32, 39, 62),
      alertBg: bgRgb(76, 28, 42),
      alertEdge: fgRgb(76, 28, 42),
    },
    stateBg: {
      ok: { bg: bgRgb(158, 206, 106), fg: fgRgb(22, 24, 34), edge: fgRgb(158, 206, 106) },
      info: { bg: bgRgb(125, 207, 255), fg: fgRgb(22, 24, 34), edge: fgRgb(125, 207, 255) },
      accent: { bg: bgRgb(187, 154, 247), fg: fgRgb(22, 24, 34), edge: fgRgb(187, 154, 247) },
      warn: { bg: bgRgb(224, 175, 104), fg: fgRgb(22, 24, 34), edge: fgRgb(224, 175, 104) },
      danger: { bg: bgRgb(247, 118, 142), fg: fgRgb(22, 24, 34), edge: fgRgb(247, 118, 142) },
      muted: { bg: bgRgb(65, 72, 104), fg: fgRgb(192, 202, 245), edge: fgRgb(65, 72, 104) },
    },
    powerlineBg: [
      { bg: bgRgb(158, 206, 106), fg: fgRgb(22, 24, 34), edge: fgRgb(158, 206, 106) },
      { bg: bgRgb(187, 154, 247), fg: fgRgb(22, 24, 34), edge: fgRgb(187, 154, 247) },
      { bg: bgRgb(122, 162, 247), fg: fgRgb(22, 24, 34), edge: fgRgb(122, 162, 247) },
      { bg: bgRgb(115, 218, 202), fg: fgRgb(22, 24, 34), edge: fgRgb(115, 218, 202) },
    ],
    powerlineRightBg: [
      { bg: bgRgb(36, 40, 59), fg: fgRgb(192, 202, 245), edge: fgRgb(36, 40, 59) },
      { bg: bgRgb(52, 59, 88), fg: fgRgb(192, 202, 245), edge: fgRgb(52, 59, 88) },
    ],
  },
  catppuccin: {
    name: 'Catppuccin Mocha',
    fg: {
      muted: fgRgb(108, 112, 134),
      text: fgRgb(205, 214, 244),
      ok: fgRgb(166, 227, 161),
      info: fgRgb(137, 220, 235),
      warn: fgRgb(249, 226, 175),
      danger: fgRgb(243, 139, 168),
      accent: fgRgb(203, 166, 247),
      dir: fgRgb(137, 180, 250),
      branch: fgRgb(148, 226, 213),
      cost: fgRgb(250, 179, 135),
    },
    pill: {
      bg: bgRgb(43, 46, 68),
      edge: fgRgb(43, 46, 68),
      alertBg: bgRgb(80, 32, 48),
      alertEdge: fgRgb(80, 32, 48),
    },
    stateBg: {
      ok: { bg: bgRgb(166, 227, 161), fg: fgRgb(30, 30, 46), edge: fgRgb(166, 227, 161) },
      info: { bg: bgRgb(137, 220, 235), fg: fgRgb(30, 30, 46), edge: fgRgb(137, 220, 235) },
      accent: { bg: bgRgb(203, 166, 247), fg: fgRgb(30, 30, 46), edge: fgRgb(203, 166, 247) },
      warn: { bg: bgRgb(249, 226, 175), fg: fgRgb(30, 30, 46), edge: fgRgb(249, 226, 175) },
      danger: { bg: bgRgb(243, 139, 168), fg: fgRgb(30, 30, 46), edge: fgRgb(243, 139, 168) },
      muted: { bg: bgRgb(69, 71, 90), fg: fgRgb(205, 214, 244), edge: fgRgb(69, 71, 90) },
    },
    powerlineBg: [
      { bg: bgRgb(166, 227, 161), fg: fgRgb(30, 30, 46), edge: fgRgb(166, 227, 161) },
      { bg: bgRgb(203, 166, 247), fg: fgRgb(30, 30, 46), edge: fgRgb(203, 166, 247) },
      { bg: bgRgb(137, 180, 250), fg: fgRgb(30, 30, 46), edge: fgRgb(137, 180, 250) },
      { bg: bgRgb(148, 226, 213), fg: fgRgb(30, 30, 46), edge: fgRgb(148, 226, 213) },
    ],
    powerlineRightBg: [
      { bg: bgRgb(49, 50, 68), fg: fgRgb(205, 214, 244), edge: fgRgb(49, 50, 68) },
      { bg: bgRgb(69, 71, 90), fg: fgRgb(205, 214, 244), edge: fgRgb(69, 71, 90) },
    ],
  },
  gruvbox: {
    name: 'Gruvbox Dark',
    fg: {
      muted: fgRgb(146, 131, 116),
      text: fgRgb(235, 219, 178),
      ok: fgRgb(184, 187, 38),
      info: fgRgb(131, 165, 152),
      warn: fgRgb(250, 189, 47),
      danger: fgRgb(251, 73, 52),
      accent: fgRgb(211, 134, 155),
      dir: fgRgb(131, 165, 152),
      branch: fgRgb(142, 192, 124),
      cost: fgRgb(254, 128, 25),
    },
    pill: {
      bg: bgRgb(50, 48, 47),
      edge: fgRgb(50, 48, 47),
      alertBg: bgRgb(82, 32, 28),
      alertEdge: fgRgb(82, 32, 28),
    },
    stateBg: {
      ok: { bg: bgRgb(184, 187, 38), fg: fgRgb(40, 40, 40), edge: fgRgb(184, 187, 38) },
      info: { bg: bgRgb(131, 165, 152), fg: fgRgb(40, 40, 40), edge: fgRgb(131, 165, 152) },
      accent: { bg: bgRgb(211, 134, 155), fg: fgRgb(40, 40, 40), edge: fgRgb(211, 134, 155) },
      warn: { bg: bgRgb(250, 189, 47), fg: fgRgb(40, 40, 40), edge: fgRgb(250, 189, 47) },
      danger: { bg: bgRgb(251, 73, 52), fg: fgRgb(255, 255, 255), edge: fgRgb(251, 73, 52) },
      muted: { bg: bgRgb(80, 73, 69), fg: fgRgb(235, 219, 178), edge: fgRgb(80, 73, 69) },
    },
    powerlineBg: [
      { bg: bgRgb(184, 187, 38), fg: fgRgb(40, 40, 40), edge: fgRgb(184, 187, 38) },
      { bg: bgRgb(215, 153, 33), fg: fgRgb(40, 40, 40), edge: fgRgb(215, 153, 33) },
      { bg: bgRgb(131, 165, 152), fg: fgRgb(40, 40, 40), edge: fgRgb(131, 165, 152) },
      { bg: bgRgb(142, 192, 124), fg: fgRgb(40, 40, 40), edge: fgRgb(142, 192, 124) },
    ],
    powerlineRightBg: [
      { bg: bgRgb(60, 56, 54), fg: fgRgb(235, 219, 178), edge: fgRgb(60, 56, 54) },
      { bg: bgRgb(80, 73, 69), fg: fgRgb(235, 219, 178), edge: fgRgb(80, 73, 69) },
    ],
  },
  nord: {
    name: 'Nord Frost',
    fg: {
      muted: fgRgb(108, 122, 146),
      text: fgRgb(229, 233, 240),
      ok: fgRgb(163, 190, 140),
      info: fgRgb(136, 192, 208),
      warn: fgRgb(235, 203, 139),
      danger: fgRgb(191, 97, 106),
      accent: fgRgb(180, 142, 173),
      dir: fgRgb(129, 161, 193),
      branch: fgRgb(143, 188, 187),
      cost: fgRgb(208, 135, 112),
    },
    pill: {
      bg: bgRgb(46, 52, 64),
      edge: fgRgb(46, 52, 64),
      alertBg: bgRgb(78, 38, 44),
      alertEdge: fgRgb(78, 38, 44),
    },
    stateBg: {
      ok: { bg: bgRgb(163, 190, 140), fg: fgRgb(46, 52, 64), edge: fgRgb(163, 190, 140) },
      info: { bg: bgRgb(136, 192, 208), fg: fgRgb(46, 52, 64), edge: fgRgb(136, 192, 208) },
      accent: { bg: bgRgb(180, 142, 173), fg: fgRgb(46, 52, 64), edge: fgRgb(180, 142, 173) },
      warn: { bg: bgRgb(235, 203, 139), fg: fgRgb(46, 52, 64), edge: fgRgb(235, 203, 139) },
      danger: { bg: bgRgb(191, 97, 106), fg: fgRgb(236, 239, 244), edge: fgRgb(191, 97, 106) },
      muted: { bg: bgRgb(67, 76, 94), fg: fgRgb(236, 239, 244), edge: fgRgb(67, 76, 94) },
    },
    powerlineBg: [
      { bg: bgRgb(163, 190, 140), fg: fgRgb(46, 52, 64), edge: fgRgb(163, 190, 140) },
      { bg: bgRgb(180, 142, 173), fg: fgRgb(46, 52, 64), edge: fgRgb(180, 142, 173) },
      { bg: bgRgb(129, 161, 193), fg: fgRgb(46, 52, 64), edge: fgRgb(129, 161, 193) },
      { bg: bgRgb(136, 192, 208), fg: fgRgb(46, 52, 64), edge: fgRgb(136, 192, 208) },
    ],
    powerlineRightBg: [
      { bg: bgRgb(59, 66, 82), fg: fgRgb(229, 233, 240), edge: fgRgb(59, 66, 82) },
      { bg: bgRgb(67, 76, 94), fg: fgRgb(236, 239, 244), edge: fgRgb(67, 76, 94) },
    ],
  },
  monochrome: {
    name: 'Monochrome Minimal',
    fg: {
      muted: '\x1b[90m',
      text: '\x1b[37m',
      ok: '\x1b[97m',
      info: '\x1b[37m',
      warn: '\x1b[93m',
      danger: '\x1b[91m',
      accent: '\x1b[97m',
      dir: '\x1b[37m',
      branch: '\x1b[90m',
      cost: '\x1b[37m',
    },
    pill: {
      bg: '\x1b[100m',
      edge: '\x1b[90m',
      alertBg: '\x1b[41m',
      alertEdge: '\x1b[31m',
    },
    stateBg: {
      ok: { bg: '\x1b[47m', fg: '\x1b[30m', edge: '\x1b[37m' },
      info: { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
      accent: { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
      warn: { bg: '\x1b[43m', fg: '\x1b[30m', edge: '\x1b[33m' },
      danger: { bg: '\x1b[41m', fg: '\x1b[97m', edge: '\x1b[31m' },
      muted: { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
    },
    powerlineBg: [
      { bg: '\x1b[47m', fg: '\x1b[30m', edge: '\x1b[37m' },
      { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
      { bg: '\x1b[40m', fg: '\x1b[37m', edge: '\x1b[30m' },
      { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
    ],
    powerlineRightBg: [
      { bg: '\x1b[40m', fg: '\x1b[37m', edge: '\x1b[30m' },
      { bg: '\x1b[100m', fg: '\x1b[97m', edge: '\x1b[90m' },
    ],
  },
};

export const VALID_THEMES = Object.keys(THEMES);

function normalizeThemeColor(val, isBg = false) {
  if (typeof val !== 'string' || !val.trim()) return '';
  if (val.startsWith('\x1b[')) return val;
  return isBg ? hexToBg(val) : hexToFg(val);
}

/**
 * Registers a custom JSON or plugin theme (supports `#RRGGBB` hex or raw ANSI escapes).
 * Missing slots inherit cleanly from `THEMES['tokyo-night']`.
 */
export function registerCustomTheme(id, def) {
  if (!id || !def || typeof def !== 'object') return false;
  const base = THEMES[def.extends] || THEMES['tokyo-night'];
  const fg = { ...base.fg };
  if (def.fg && typeof def.fg === 'object') {
    for (const [k, v] of Object.entries(def.fg)) {
      const resolved = normalizeThemeColor(v, false);
      if (resolved) fg[k] = resolved;
    }
  }
  let powerlineBg = base.powerlineBg;
  if (Array.isArray(def.powerlineBg) && def.powerlineBg.length > 0) {
    const mapped = def.powerlineBg
      .map((slot) => {
        if (!slot || typeof slot !== 'object') return null;
        const bg = normalizeThemeColor(slot.bg, true);
        const fgc = normalizeThemeColor(slot.fg, false);
        const edge = normalizeThemeColor(slot.edge || slot.bg, false);
        return bg && fgc && edge ? { bg, fg: fgc, edge } : null;
      })
      .filter(Boolean);
    if (mapped.length > 0) powerlineBg = mapped;
  }
  THEMES[id] = {
    name: typeof def.name === 'string' && def.name.trim() ? def.name.trim() : id,
    fg,
    pill: base.pill,
    stateBg: base.stateBg,
    powerlineBg,
    powerlineRightBg: base.powerlineRightBg,
    ...(Array.isArray(def.caps) && def.caps.length === 2 ? { caps: def.caps } : {}),
    ...(Array.isArray(def.powerlineArrows) && def.powerlineArrows.length === 2 ? { powerlineArrows: def.powerlineArrows } : {}),
    ...(def.customBar && typeof def.customBar === 'object' ? { customBar: def.customBar } : {}),
  };
  if (!VALID_THEMES.includes(id)) VALID_THEMES.push(id);
  return true;
}

export function listThemeIds() {
  return Object.keys(THEMES);
}

export const BAR_STYLES = {
  line: { fill: '━', empty: '─' },
  block: { fill: '█', empty: '░' },
  pill: { fill: '▰', empty: '▱' },
  braille: { steps: ['⣀', '⣀', '⣤', '⣶', '⣿'] },
  dots: { fill: '●', empty: '○' },
  none: null,
};

export const VALID_BAR_STYLES = Object.keys(BAR_STYLES);

export const SEPARATOR_STYLES = {
  dot: ' · ',
  pipe: ' │ ',
  slash: ' ╱ ',
  powerline: '',
  space: '  ',
};

export const VALID_SEPARATORS = Object.keys(SEPARATOR_STYLES);

export const POWERLINE_ARROW_PRESETS = {
  arrow: ['', ''],
  slant: ['', ''],
  round: ['', ''],
  flat: ['', ''],
};

export const CAP_PRESETS = {
  pad: null, // shaded pill with 1-cell padding (0 Nerd Font required)
  round: ['', ''],
  slant: ['', ''],
  brackets: ['[', ']'],
  parens: ['(', ')'],
  angles: ['⟨', '⟩'],
  thin: ['', ''],
};

export const PILL_CAP_KEYS = ['pad', 'round', 'slant'];
export const CAPSULE_CAP_KEYS = ['brackets', 'parens', 'angles', 'thin'];

export const PRESETS = {
  clean: {
    description: 'Balanced 1-line Tokyo Night flex HUD (default)',
    theme: 'tokyo-night',
    barStyle: 'line',
    separator: 'dot',
    layout: 'auto', // 'auto' | 'two-line' | 'custom'
    styleMode: 'plain', // 'plain' | 'pill' | 'blocks' | 'powerline' | 'capsule'
    leftWidgets: ['state', 'model', 'agent', 'mode', 'vim', 'sandbox', 'vcs'],
    rightWidgets: ['context', 'cache', 'quota', 'cost', 'activity', 'duration', 'subagents', 'artifacts', 'queued', 'custom'],
    rows: [
      {
        left: ['state', 'model', 'agent', 'mode', 'vim', 'sandbox', 'vcs'],
        right: ['context', 'cache', 'quota', 'cost', 'activity', 'duration', 'subagents', 'artifacts', 'queued', 'custom'],
      },
    ],
  },
  minimal: {
    description: 'Ultra-clean, low-noise essentials only',
    theme: 'monochrome',
    barStyle: 'none',
    separator: 'space',
    layout: 'auto',
    styleMode: 'plain',
    leftWidgets: ['state', 'model', 'vcs'],
    rightWidgets: ['context', 'quota'],
    rows: [
      {
        left: ['state', 'model', 'vcs'],
        right: ['context', 'quota'],
      },
    ],
  },
  blocks: {
    description: 'Vivid flat color-block ribbon (0 Nerd Font needed)',
    theme: 'catppuccin',
    barStyle: 'pill',
    separator: 'space',
    layout: 'auto',
    styleMode: 'blocks',
    leftWidgets: ['state', 'model', 'mode', 'vcs'],
    rightWidgets: ['context', 'cache', 'quota', 'cost', 'subagents', 'queued'],
    rows: [
      {
        left: ['state', 'model', 'mode', 'vcs'],
        right: ['context', 'cache', 'quota', 'cost', 'subagents', 'queued'],
      },
    ],
  },
  powerline: {
    description: 'Segmented Nerd-Font Powerline arrows with vivid state colors',
    theme: 'catppuccin',
    barStyle: 'pill',
    separator: 'powerline',
    layout: 'auto',
    styleMode: 'powerline',
    leftWidgets: ['state', 'model', 'mode', 'vcs'],
    rightWidgets: ['context', 'cache', 'quota', 'cost', 'subagents', 'queued'],
    rows: [
      {
        left: ['state', 'model', 'mode', 'vcs'],
        right: ['context', 'cache', 'quota', 'cost', 'subagents', 'queued'],
      },
    ],
  },
  capsule: {
    description: 'Dark-surface shaded HUD pills with braille progress (0 Nerd Font)',
    theme: 'colorblind',
    barStyle: 'braille',
    separator: 'space',
    layout: 'auto',
    styleMode: 'pill',
    leftWidgets: ['state', 'model', 'mode', 'vim', 'vcs'],
    rightWidgets: ['context', 'cache', 'quota', 'cost', 'activity', 'subagents', 'queued'],
    rows: [
      {
        left: ['state', 'model', 'mode', 'vim', 'vcs'],
        right: ['context', 'cache', 'quota', 'cost', 'activity', 'subagents', 'queued'],
      },
    ],
  },
  'hud-2line': {
    description: 'Dedicated balanced 2-row telemetry cockpit',
    theme: 'tokyo-night',
    barStyle: 'line',
    separator: 'dot',
    layout: 'two-line',
    styleMode: 'plain',
    enableWidgets: ['cost', 'activity'],
    leftWidgets: ['state', 'model', 'agent', 'mode', 'vim', 'sandbox', 'vcs', 'subagents', 'artifacts', 'queued'],
    rightWidgets: ['context', 'cache', 'quota', 'cost', 'activity', 'duration', 'custom'],
    rows: [
      {
        left: ['state', 'model', 'agent', 'mode', 'vim', 'sandbox'],
        right: ['vcs', 'activity', 'subagents', 'artifacts', 'queued', 'duration', 'custom'],
      },
      {
        left: ['context', 'cache'],
        right: ['quota', 'cost', 'clock'],
      },
    ],
  },
};

export const VALID_PRESETS = Object.keys(PRESETS);

export function getTheme(name, inlineOverride = null) {
  const base = THEMES[name] || THEMES.ansi;
  if (!inlineOverride || typeof inlineOverride !== 'object') return base;
  const fg = { ...base.fg };
  if (inlineOverride.fg && typeof inlineOverride.fg === 'object') {
    for (const [k, v] of Object.entries(inlineOverride.fg)) {
      const resolved = normalizeThemeColor(v, false);
      if (resolved) fg[k] = resolved;
    }
  }
  return {
    ...base,
    fg,
    ...(Array.isArray(inlineOverride.caps) && inlineOverride.caps.length === 2 ? { caps: inlineOverride.caps } : {}),
    ...(Array.isArray(inlineOverride.powerlineArrows) && inlineOverride.powerlineArrows.length === 2
      ? { powerlineArrows: inlineOverride.powerlineArrows }
      : {}),
    ...(inlineOverride.customBar && typeof inlineOverride.customBar === 'object'
      ? { customBar: inlineOverride.customBar }
      : {}),
  };
}

export function renderProgressBar(pct, len, barStyle = 'line', fillColor = '', emptyColor = '', customBar = null) {
  const style = customBar && (customBar.fill || customBar.steps) ? customBar : BAR_STYLES[barStyle];
  if (!style || len <= 0) return '';
  const clamped = Math.max(0, Math.min(100, pct));

  if (style.steps) {
    const totalSub = len * 4;
    let filledSub = Math.round((clamped / 100) * totalSub);
    if (clamped > 0 && clamped < 100 && filledSub >= totalSub) filledSub = totalSub - 1;
    let out = '';
    for (let i = 0; i < len; i++) {
      const cell = Math.max(0, Math.min(4, filledSub - i * 4));
      out += cell > 0 ? `${fillColor}${style.steps[cell]}` : `${emptyColor}${style.steps[0]}`;
    }
    return `${out}${R}`;
  }

  let filled = Math.round((clamped / 100) * len);
  if (len >= 4 && clamped > 0 && clamped < 100) {
    filled = Math.min(len - 1, filled);
  }
  const empty = Math.max(0, len - filled);
  return `${fillColor}${style.fill.repeat(filled)}${emptyColor}${style.empty.repeat(empty)}${R}`;
}
