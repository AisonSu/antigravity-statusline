import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { normalizeLanguage, VALID_LANGUAGES } from './i18n.mjs';
import { PRESETS, VALID_BAR_STYLES, VALID_PRESETS, VALID_SEPARATORS, VALID_THEMES } from './themes.mjs';

export { VALID_LANGUAGES };

export const DEFAULT_AGY_DIR = path.join(os.homedir(), '.gemini', 'antigravity-cli');
export const DEFAULT_CONFIG_FILE = path.join(DEFAULT_AGY_DIR, 'statusline.config.json');
export const DEFAULT_RATE_FILE = path.join(DEFAULT_AGY_DIR, 'quota-rate.json');

export const VALID_QUOTA_MODES = ['rate', 'eta', 'hybrid', 'off'];
export const VALID_LAYOUTS = ['auto', 'two-line', 'custom'];
export const VALID_STYLE_MODES = ['plain', 'pill', 'blocks', 'powerline', 'capsule'];
export const VALID_COST_SCOPES = ['session', 'session+today', 'all'];
export const VALID_VCS_PATH_STYLES = ['name', 'parent'];

export const ALL_WIDGETS = [
  'state',
  'model',
  'agent',
  'mode',
  'vim',
  'sandbox',
  'vcs',
  'context',
  'cache',
  'quota',
  'cost',
  'activity',
  'duration',
  'clock',
  'subagents',
  'artifacts',
  'queued',
  'custom',
];

export const TITLE_PRESETS = {
  default: '{icon} {dir} · {title}',
  telemetry: '{icon} {dir} ({ctx}) · {title}',
  quota: '{icon} {dir} [{5h}] · {title}',
  compact: '{icon} {dir}',
};

export function detectDefaultLanguage() {
  const envLocale = process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || '';
  if (envLocale) {
    return normalizeLanguage(envLocale) || 'en';
  }
  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale || '';
    return normalizeLanguage(intlLocale) || 'en';
  } catch {
    return 'en';
  }
}

export const DEFAULT_WIDGET_OPTIONS = {
  costScope: 'session+today', // 'session' | 'session+today' | 'all'
  vcsDirty: true,
  vcsPathStyle: 'name', // 'name' | 'parent'
  globalBold: false,
};

export const DEFAULT_CONFIG = {
  preset: 'clean',
  theme: 'tokyo-night',
  barStyle: 'line',
  separator: 'dot',
  layout: 'auto',
  styleMode: 'plain',
  quotaMode: 'rate',
  language: detectDefaultLanguage(),
  indent: 2,
  leftWidgets: [...PRESETS.clean.leftWidgets],
  rightWidgets: [...PRESETS.clean.rightWidgets],
  rows: PRESETS.clean.rows.map((r) => ({ left: [...r.left], right: [...r.right] })),
  // Individual widget visibility overrides (true = enabled when present in layout)
  widgets: {
    state: true,
    model: true,
    agent: true,
    mode: true,
    vim: true,
    sandbox: true,
    vcs: true,
    context: true,
    cache: true,
    quota: true,
    cost: false, // opt-in (great for API/PAYG or tracking subscription API-equivalent spend)
    activity: false, // opt-in live tool activity summary from transcript
    duration: false, // opt-in session elapsed time
    clock: false, // opt-in wall-clock HH:MM
    subagents: true,
    artifacts: true,
    queued: true,
    custom: true,
  },
  widgetColors: {},
  widgetOptions: { ...DEFAULT_WIDGET_OPTIONS },
  titleTemplate: TITLE_PRESETS.default,
  customWidgets: [],
  plugins: [],
  caps: null, // optional [left, right] for capsule mode, e.g. ["", ""]
  powerlineArrows: null, // optional [leftArrow, rightArrow], e.g. ["", ""]
  customBar: null, // optional { fill, empty } or { steps }
  customTheme: null, // optional inline theme override { fg: { ... } }
  timeZone: '', // optional IANA timezone for `stats` (empty = OS local)
  planPriceUsd: 0, // optional monthly subscription price for ROI ratio in `stats`
  budget7d: 0, // optional 7-day API-equivalent budget target in `stats`
  budget30d: 0, // optional 30-day API-equivalent budget target in `stats`
  rateStateFile: DEFAULT_RATE_FILE,
};

function sanitizeRows(rows, fallbackLeft, fallbackRight) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return [{ left: [...fallbackLeft], right: [...fallbackRight] }];
  }
  const cleaned = [];
  for (const r of rows.slice(0, 3)) {
    if (!r || typeof r !== 'object') continue;
    const left = Array.isArray(r.left) ? r.left.filter((x) => typeof x === 'string' && x.trim()) : [];
    const right = Array.isArray(r.right) ? r.right.filter((x) => typeof x === 'string' && x.trim()) : [];
    if (left.length > 0 || right.length > 0) cleaned.push({ left, right });
  }
  return cleaned.length > 0 ? cleaned : [{ left: [...fallbackLeft], right: [...fallbackRight] }];
}

export function buildDefaultTwoLineRows(leftWidgets, rightWidgets) {
  const all = [...new Set([...(leftWidgets || []), ...(rightWidgets || [])])];
  const r1L = ['state', 'model', 'agent', 'mode', 'vim', 'sandbox'].filter((w) => all.includes(w));
  const r1R = ['vcs', 'activity', 'subagents', 'artifacts', 'queued', 'duration', 'custom'].filter((w) =>
    all.includes(w),
  );
  const r2L = ['context', 'cache'].filter((w) => all.includes(w));
  const r2R = ['quota', 'cost', 'clock'].filter((w) => all.includes(w));
  // Preserve any inline text: widgets on row 1 right
  for (const w of all) {
    if (w.startsWith('text:') && !r1R.includes(w)) r1R.push(w);
  }
  return [
    { left: r1L, right: r1R },
    { left: r2L, right: r2R },
  ];
}

export function applyPreset(baseConfig, presetName) {
  const preset = PRESETS[presetName];
  if (!preset) return baseConfig;
  const rows = Array.isArray(preset.rows)
    ? preset.rows.map((r) => ({ left: [...r.left], right: [...r.right] }))
    : [{ left: [...preset.leftWidgets], right: [...preset.rightWidgets] }];
  const widgets = { ...(baseConfig.widgets || DEFAULT_CONFIG.widgets) };
  if (Array.isArray(preset.enableWidgets)) {
    for (const w of preset.enableWidgets) widgets[w] = true;
  }
  return {
    ...baseConfig,
    preset: presetName,
    theme: preset.theme,
    barStyle: preset.barStyle,
    separator: preset.separator,
    layout: preset.layout,
    styleMode: preset.styleMode,
    caps: preset.caps ?? null,
    powerlineArrows: preset.powerlineArrows ?? null,
    leftWidgets: [...preset.leftWidgets],
    rightWidgets: [...preset.rightWidgets],
    rows,
    widgets,
  };
}

export function loadConfig(configPath = process.env.AGY_STATUSLINE_CONFIG || DEFAULT_CONFIG_FILE) {
  let fileCfg = {};
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') fileCfg = parsed;
  } catch {
    // Missing or unreadable config -> use defaults.
  }

  let base = {
    ...DEFAULT_CONFIG,
    widgets: { ...DEFAULT_CONFIG.widgets },
    widgetColors: {},
    widgetOptions: { ...DEFAULT_WIDGET_OPTIONS },
  };
  if (fileCfg.preset && VALID_PRESETS.includes(fileCfg.preset)) {
    base = applyPreset(base, fileCfg.preset);
  }

  const merged = {
    ...base,
    ...fileCfg,
    widgets: { ...base.widgets, ...(fileCfg.widgets && typeof fileCfg.widgets === 'object' ? fileCfg.widgets : {}) },
    widgetColors: {
      ...(fileCfg.widgetColors && typeof fileCfg.widgetColors === 'object' ? fileCfg.widgetColors : {}),
    },
    widgetOptions: {
      ...DEFAULT_WIDGET_OPTIONS,
      ...(fileCfg.widgetOptions && typeof fileCfg.widgetOptions === 'object' ? fileCfg.widgetOptions : {}),
    },
  };

  // Backward compatibility with v1 boolean flags
  if (fileCfg.showBar === false) merged.barStyle = 'none';
  if (fileCfg.showModel === false) merged.widgets.model = false;
  if (fileCfg.showMode === false) merged.widgets.mode = false;
  if (fileCfg.showVcs === false) merged.widgets.vcs = false;
  if (fileCfg.showSandbox === false) merged.widgets.sandbox = false;

  // Environment variable overrides
  const envPreset = process.env.AGY_STATUSLINE_PRESET?.trim().toLowerCase();
  if (envPreset && VALID_PRESETS.includes(envPreset)) {
    Object.assign(merged, applyPreset(merged, envPreset));
  }
  const envTheme = process.env.AGY_STATUSLINE_THEME?.trim().toLowerCase();
  if (envTheme) merged.theme = envTheme;
  const envBar = process.env.AGY_STATUSLINE_BAR?.trim().toLowerCase();
  if (envBar && VALID_BAR_STYLES.includes(envBar)) merged.barStyle = envBar;
  const envSep = process.env.AGY_STATUSLINE_SEP?.trim().toLowerCase();
  if (envSep && VALID_SEPARATORS.includes(envSep)) merged.separator = envSep;

  const envMode = process.env.AGY_STATUSLINE_QUOTA_MODE?.trim().toLowerCase();
  if (envMode && VALID_QUOTA_MODES.includes(envMode)) merged.quotaMode = envMode;
  else if (!VALID_QUOTA_MODES.includes(merged.quotaMode)) merged.quotaMode = DEFAULT_CONFIG.quotaMode;

  const envLang = normalizeLanguage(process.env.AGY_STATUSLINE_LANG);
  if (envLang) merged.language = envLang;
  else {
    const normCfgLang = normalizeLanguage(merged.language);
    merged.language = normCfgLang || DEFAULT_CONFIG.language;
  }

  if (typeof merged.theme !== 'string' || !merged.theme.trim()) merged.theme = 'ansi';
  if (!VALID_BAR_STYLES.includes(merged.barStyle)) merged.barStyle = 'line';
  if (!VALID_SEPARATORS.includes(merged.separator)) merged.separator = 'dot';
  if (!VALID_LAYOUTS.includes(merged.layout)) merged.layout = 'auto';
  if (!VALID_STYLE_MODES.includes(merged.styleMode)) merged.styleMode = 'plain';
  if (!Array.isArray(merged.plugins)) merged.plugins = [];
  if (!VALID_COST_SCOPES.includes(merged.widgetOptions.costScope)) {
    merged.widgetOptions.costScope = DEFAULT_WIDGET_OPTIONS.costScope;
  }
  if (!VALID_VCS_PATH_STYLES.includes(merged.widgetOptions.vcsPathStyle)) {
    merged.widgetOptions.vcsPathStyle = DEFAULT_WIDGET_OPTIONS.vcsPathStyle;
  }

  if (process.env.AGY_STATUSLINE_RATE_FILE) {
    merged.rateStateFile = process.env.AGY_STATUSLINE_RATE_FILE;
  }

  merged.indent = Number.isInteger(merged.indent) && merged.indent >= 0 && merged.indent <= 8 ? merged.indent : 2;
  if (!Array.isArray(merged.leftWidgets)) merged.leftWidgets = [...DEFAULT_CONFIG.leftWidgets];
  if (!Array.isArray(merged.rightWidgets)) merged.rightWidgets = [...DEFAULT_CONFIG.rightWidgets];

  // If file didn't explicitly define `rows`, derive sensibly from layout/preset
  if (Array.isArray(fileCfg.rows) && fileCfg.rows.length > 0) {
    merged.rows = sanitizeRows(fileCfg.rows, merged.leftWidgets, merged.rightWidgets);
  } else if (merged.layout === 'two-line' && (!Array.isArray(merged.rows) || merged.rows.length < 2)) {
    merged.rows = buildDefaultTwoLineRows(merged.leftWidgets, merged.rightWidgets);
  } else {
    merged.rows = sanitizeRows(merged.rows, merged.leftWidgets, merged.rightWidgets);
  }

  if (!Array.isArray(merged.customWidgets)) merged.customWidgets = [];
  if (typeof merged.titleTemplate !== 'string' || !merged.titleTemplate.trim()) {
    merged.titleTemplate = TITLE_PRESETS.default;
  }
  merged.timeZone = typeof merged.timeZone === 'string' ? merged.timeZone.trim() : '';
  merged.planPriceUsd = Number.isFinite(Number(merged.planPriceUsd)) && Number(merged.planPriceUsd) > 0 ? Number(merged.planPriceUsd) : 0;
  merged.budget7d = Number.isFinite(Number(merged.budget7d)) && Number(merged.budget7d) > 0 ? Number(merged.budget7d) : 0;
  merged.budget30d = Number.isFinite(Number(merged.budget30d)) && Number(merged.budget30d) > 0 ? Number(merged.budget30d) : 0;

  return merged;
}

export function serializeConfig(cfg) {
  const leftWidgets = Array.isArray(cfg.leftWidgets) ? cfg.leftWidgets : [...DEFAULT_CONFIG.leftWidgets];
  const rightWidgets = Array.isArray(cfg.rightWidgets) ? cfg.rightWidgets : [...DEFAULT_CONFIG.rightWidgets];
  const rows = sanitizeRows(cfg.rows, leftWidgets, rightWidgets);
  const widgetColors = {};
  if (cfg.widgetColors && typeof cfg.widgetColors === 'object') {
    for (const [k, v] of Object.entries(cfg.widgetColors)) {
      if (typeof v === 'string' && v.trim()) widgetColors[k] = v.trim();
    }
  }
  return {
    preset: VALID_PRESETS.includes(cfg.preset) ? cfg.preset : 'clean',
    theme: typeof cfg.theme === 'string' && cfg.theme.trim() ? cfg.theme.trim() : 'ansi',
    barStyle: VALID_BAR_STYLES.includes(cfg.barStyle) ? cfg.barStyle : 'line',
    separator: VALID_SEPARATORS.includes(cfg.separator) ? cfg.separator : 'dot',
    layout: VALID_LAYOUTS.includes(cfg.layout) ? cfg.layout : 'auto',
    styleMode: VALID_STYLE_MODES.includes(cfg.styleMode) ? cfg.styleMode : 'plain',
    quotaMode: VALID_QUOTA_MODES.includes(cfg.quotaMode) ? cfg.quotaMode : 'rate',
    language: VALID_LANGUAGES.includes(cfg.language) ? cfg.language : detectDefaultLanguage(),
    indent: cfg.indent ?? 2,
    leftWidgets,
    rightWidgets,
    rows,
    widgets: { ...DEFAULT_CONFIG.widgets, ...(cfg.widgets || {}) },
    ...(Object.keys(widgetColors).length > 0 ? { widgetColors } : {}),
    widgetOptions: { ...DEFAULT_WIDGET_OPTIONS, ...(cfg.widgetOptions || {}) },
    titleTemplate: cfg.titleTemplate || TITLE_PRESETS.default,
    ...(Array.isArray(cfg.customWidgets) && cfg.customWidgets.length > 0 ? { customWidgets: cfg.customWidgets } : {}),
    ...(Array.isArray(cfg.plugins) && cfg.plugins.length > 0 ? { plugins: cfg.plugins } : {}),
    ...(Array.isArray(cfg.caps) && cfg.caps.length === 2 ? { caps: cfg.caps } : {}),
    ...(Array.isArray(cfg.powerlineArrows) && cfg.powerlineArrows.length === 2
      ? { powerlineArrows: cfg.powerlineArrows }
      : {}),
    ...(cfg.customBar && typeof cfg.customBar === 'object' ? { customBar: cfg.customBar } : {}),
    ...(cfg.customTheme && typeof cfg.customTheme === 'object' ? { customTheme: cfg.customTheme } : {}),
    ...(typeof cfg.timeZone === 'string' && cfg.timeZone.trim() ? { timeZone: cfg.timeZone.trim() } : {}),
    ...(Number(cfg.planPriceUsd) > 0 ? { planPriceUsd: Number(cfg.planPriceUsd) } : {}),
    ...(Number(cfg.budget7d) > 0 ? { budget7d: Number(cfg.budget7d) } : {}),
    ...(Number(cfg.budget30d) > 0 ? { budget30d: Number(cfg.budget30d) } : {}),
  };
}

export function saveConfig(partial, configPath = DEFAULT_CONFIG_FILE) {
  const current = loadConfig(configPath);
  let next = { ...current };
  if (partial.preset && partial.preset !== current.preset && VALID_PRESETS.includes(partial.preset)) {
    next = applyPreset(next, partial.preset);
  }
  next = {
    ...next,
    ...partial,
    widgets: { ...next.widgets, ...(partial.widgets || {}) },
    widgetColors: { ...(next.widgetColors || {}), ...(partial.widgetColors || {}) },
    widgetOptions: { ...(next.widgetOptions || DEFAULT_WIDGET_OPTIONS), ...(partial.widgetOptions || {}) },
  };
  const toSave = serializeConfig(next);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, `${JSON.stringify(toSave, null, 2)}\n`, 'utf8');
  return toSave;
}
