import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PRESETS, VALID_BAR_STYLES, VALID_PRESETS, VALID_SEPARATORS, VALID_THEMES } from './themes.mjs';

export const DEFAULT_AGY_DIR = path.join(os.homedir(), '.gemini', 'antigravity-cli');
export const DEFAULT_CONFIG_FILE = path.join(DEFAULT_AGY_DIR, 'statusline.config.json');
export const DEFAULT_RATE_FILE = path.join(DEFAULT_AGY_DIR, 'quota-rate.json');

export const VALID_QUOTA_MODES = ['rate', 'eta', 'hybrid', 'off'];
export const VALID_LANGUAGES = ['zh', 'en'];
export const VALID_LAYOUTS = ['auto', 'two-line'];
export const VALID_STYLE_MODES = ['plain', 'powerline', 'capsule'];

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
    return /^zh\b/i.test(envLocale.replace('_', '-')) ? 'zh' : 'en';
  }
  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale || '';
    return /^zh\b/i.test(intlLocale) ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

export const DEFAULT_CONFIG = {
  preset: 'clean',
  theme: 'ansi',
  barStyle: 'line',
  separator: 'dot',
  layout: 'auto',
  styleMode: 'plain',
  quotaMode: 'rate',
  language: detectDefaultLanguage(),
  indent: 2,
  leftWidgets: [...PRESETS.clean.leftWidgets],
  rightWidgets: [...PRESETS.clean.rightWidgets],
  // Individual widget visibility overrides (true = enabled when present in left/rightWidgets)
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
    cost: false, // opt-in (great for API/PAYG or tracking session spend)
    subagents: true,
    artifacts: true,
    queued: true,
    custom: true,
  },
  titleTemplate: TITLE_PRESETS.default,
  customWidgets: [],
  rateStateFile: DEFAULT_RATE_FILE,
};

export function applyPreset(baseConfig, presetName) {
  const preset = PRESETS[presetName];
  if (!preset) return baseConfig;
  return {
    ...baseConfig,
    preset: presetName,
    theme: preset.theme,
    barStyle: preset.barStyle,
    separator: preset.separator,
    layout: preset.layout,
    styleMode: preset.styleMode,
    leftWidgets: [...preset.leftWidgets],
    rightWidgets: [...preset.rightWidgets],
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

  // Start with preset base if user specified a preset, then layer explicit user overrides on top.
  let base = { ...DEFAULT_CONFIG, widgets: { ...DEFAULT_CONFIG.widgets } };
  if (fileCfg.preset && VALID_PRESETS.includes(fileCfg.preset)) {
    base = applyPreset(base, fileCfg.preset);
  }

  const merged = {
    ...base,
    ...fileCfg,
    widgets: { ...base.widgets, ...(fileCfg.widgets && typeof fileCfg.widgets === 'object' ? fileCfg.widgets : {}) },
  };

  // Backward compatibility with v1 boolean flags (showBar, showModel, showMode, showVcs, showSandbox)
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
  if (envTheme && VALID_THEMES.includes(envTheme)) merged.theme = envTheme;
  const envBar = process.env.AGY_STATUSLINE_BAR?.trim().toLowerCase();
  if (envBar && VALID_BAR_STYLES.includes(envBar)) merged.barStyle = envBar;
  const envSep = process.env.AGY_STATUSLINE_SEP?.trim().toLowerCase();
  if (envSep && VALID_SEPARATORS.includes(envSep)) merged.separator = envSep;

  const envMode = process.env.AGY_STATUSLINE_QUOTA_MODE?.trim().toLowerCase();
  if (envMode && VALID_QUOTA_MODES.includes(envMode)) merged.quotaMode = envMode;
  else if (!VALID_QUOTA_MODES.includes(merged.quotaMode)) merged.quotaMode = DEFAULT_CONFIG.quotaMode;

  const envLang = process.env.AGY_STATUSLINE_LANG?.trim().toLowerCase();
  if (envLang && VALID_LANGUAGES.includes(envLang)) merged.language = envLang;
  else if (!VALID_LANGUAGES.includes(merged.language)) merged.language = DEFAULT_CONFIG.language;

  if (!VALID_THEMES.includes(merged.theme)) merged.theme = 'ansi';
  if (!VALID_BAR_STYLES.includes(merged.barStyle)) merged.barStyle = 'line';
  if (!VALID_SEPARATORS.includes(merged.separator)) merged.separator = 'dot';
  if (!VALID_LAYOUTS.includes(merged.layout)) merged.layout = 'auto';
  if (!VALID_STYLE_MODES.includes(merged.styleMode)) merged.styleMode = 'plain';

  if (process.env.AGY_STATUSLINE_RATE_FILE) {
    merged.rateStateFile = process.env.AGY_STATUSLINE_RATE_FILE;
  }

  merged.indent = Number.isInteger(merged.indent) && merged.indent >= 0 && merged.indent <= 8 ? merged.indent : 2;
  if (!Array.isArray(merged.leftWidgets)) merged.leftWidgets = [...DEFAULT_CONFIG.leftWidgets];
  if (!Array.isArray(merged.rightWidgets)) merged.rightWidgets = [...DEFAULT_CONFIG.rightWidgets];
  if (!Array.isArray(merged.customWidgets)) merged.customWidgets = [];
  if (typeof merged.titleTemplate !== 'string' || !merged.titleTemplate.trim()) {
    merged.titleTemplate = TITLE_PRESETS.default;
  }

  return merged;
}

export function serializeConfig(cfg) {
  return {
    preset: VALID_PRESETS.includes(cfg.preset) ? cfg.preset : 'clean',
    theme: VALID_THEMES.includes(cfg.theme) ? cfg.theme : 'ansi',
    barStyle: VALID_BAR_STYLES.includes(cfg.barStyle) ? cfg.barStyle : 'line',
    separator: VALID_SEPARATORS.includes(cfg.separator) ? cfg.separator : 'dot',
    layout: VALID_LAYOUTS.includes(cfg.layout) ? cfg.layout : 'auto',
    styleMode: VALID_STYLE_MODES.includes(cfg.styleMode) ? cfg.styleMode : 'plain',
    quotaMode: VALID_QUOTA_MODES.includes(cfg.quotaMode) ? cfg.quotaMode : 'rate',
    language: VALID_LANGUAGES.includes(cfg.language) ? cfg.language : detectDefaultLanguage(),
    indent: cfg.indent ?? 2,
    leftWidgets: Array.isArray(cfg.leftWidgets) ? cfg.leftWidgets : [...DEFAULT_CONFIG.leftWidgets],
    rightWidgets: Array.isArray(cfg.rightWidgets) ? cfg.rightWidgets : [...DEFAULT_CONFIG.rightWidgets],
    widgets: { ...DEFAULT_CONFIG.widgets, ...(cfg.widgets || {}) },
    titleTemplate: cfg.titleTemplate || TITLE_PRESETS.default,
    ...(Array.isArray(cfg.customWidgets) && cfg.customWidgets.length > 0 ? { customWidgets: cfg.customWidgets } : {}),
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
  };
  const toSave = serializeConfig(next);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, `${JSON.stringify(toSave, null, 2)}\n`, 'utf8');
  return toSave;
}
