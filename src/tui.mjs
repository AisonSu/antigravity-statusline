// Zero-dependency bilingual interactive live-preview TUI configurator & spacious 2-column layout designer.
import {
  ALL_WIDGETS,
  applyPreset,
  buildDefaultTwoLineRows,
  DEFAULT_CONFIG,
  DEFAULT_WIDGET_OPTIONS,
  TITLE_PRESETS,
  VALID_COST_SCOPES,
  VALID_LANGUAGES,
  VALID_LAYOUTS,
  VALID_QUOTA_MODES,
  VALID_STYLE_MODES,
  VALID_VCS_PATH_STYLES,
} from './config.mjs';
import { displayWidth, renderStatusLine } from './statusline.mjs';
import {
  B,
  CAP_PRESETS,
  CAPSULE_CAP_KEYS,
  DIM,
  getTheme,
  PILL_CAP_KEYS,
  POWERLINE_ARROW_PRESETS,
  R,
  resolveColor,
  THEMES,
  VALID_BAR_STYLES,
  VALID_PRESETS,
  VALID_SEPARATORS,
  VALID_THEMES,
  WIDGET_COLOR_CHOICES,
} from './themes.mjs';
import { renderTitle } from './title.mjs';

const CYAN = '\x1b[38;2;125;207;255m';
const PURPLE = '\x1b[38;2;187;154;247m';
const GREEN = '\x1b[38;2;158;206;106m';
const GOLD = '\x1b[38;2;224;175;104m';
const SLATE = '\x1b[38;2;139;149;191m';
const MUTED = '\x1b[38;2;86;95;137m';
const BORDER = '\x1b[38;2;58;68;102m';
const HAIRLINE = '\x1b[38;2;42;50;78m';
const WHITE = '\x1b[38;2;232;238;255m';
const SEL_LEFT_BG = '\x1b[48;2;27;35;58m';
const SEL_RIGHT_BG = '\x1b[48;2;34;30;58m';
const TAB_BADGE_BG = '\x1b[48;2;28;33;54m';

const TITLE_KEYS = Object.keys(TITLE_PRESETS);
const ARROW_KEYS = Object.keys(POWERLINE_ARROW_PRESETS);
const CAP_KEYS = Object.keys(CAP_PRESETS);

const UI_TEXT = {
  zh: {
    header: 'antigravity-statusline · 交互式实时配置器',
    headerTag: '零闪烁原生 TUI',
    scene: '预览场景 [p]',
    tabTitle: '标签页标题',
    leftPaneTitle: '配置项',
    leftHintActive: '←/→ 切换',
    leftHintIdle: 'Tab 聚焦',
    rightTitleLayout: '可视化自由排版设计器 [v]',
    rightTitleWidgets: '挂件开关与配色 [w]',
    rightSwitchToWidgets: '[w] 挂件',
    rightSwitchToLayout: '[v] 排版',
    rows: {
      preset: '布局预设',
      theme: '配色主题',
      styleMode: '视觉风格',
      decor: '边角/箭头',
      barStyle: '进度条样式',
      separator: '分隔符',
      layout: '排版模式',
      quotaMode: '配额模式',
      language: '界面语言',
      titlePreset: '窗口标题模板',
      costScope: '费用统计范围',
      vcsDirty: 'Git 脏状态',
      vcsPathStyle: '目录路径样式',
      globalBold: '全局加粗',
      layoutEditor: '自由排版设计器...',
      widgets: '挂件开关与配色...',
    },
    decorAuto: '自动',
    layoutEditorHint: 'Enter / v 自定义 1-3 行',
    widgetsHint: (n) => `Enter / w 开关 ${n} 个挂件`,
    mainHelp:
      '[↑/↓] 移动   [←/→] 切换   [Tab / v / w] 切右栏   [p] 场景   [s] 保存安装   [r] 重置   [q] 退出',
    widgetsTitle: '挂件开关与单挂件配色（Space 开关 · c 切换配色 · Tab/Esc 返回）',
    widgetsHelp: '[↑/↓] 移动   [Space] 开关   [c] 配色   [v] 排版   [Tab/b] 左栏   [s] 保存   [q] 退出',
    layoutTitle: '可视化自由排版设计器（1-3 行 · 左右挪动 · 排序 · 单挂件配色）',
    layoutHelp:
      '[↑/↓] 选中   [[/]] 排序   [←/→] 左↔右   [1/2/3] 跨行   [a/d] 增删   [c] 配色   [Tab/b] 左栏   [s] 保存',
    rowLabel: (i) => `第 ${i + 1} 行`,
    emptySlot: '(空)',
    defaultColor: 'theme',
    on: '开启',
    off: '关闭',
    savedMsg: '已保存并写入配置！按 q 退出。',
    resetMsg: '已恢复默认配置（按 s 保存生效）。',
  },
  en: {
    header: 'antigravity-statusline · Interactive Configurator',
    headerTag: 'Zero-Flicker Live TUI',
    scene: 'Preview [p]',
    tabTitle: 'Tab Title',
    leftPaneTitle: 'Settings',
    leftHintActive: '←/→ change',
    leftHintIdle: 'Tab focus',
    rightTitleLayout: 'Visual Layout Designer [v]',
    rightTitleWidgets: 'Widgets & Colors [w]',
    rightSwitchToWidgets: '[w] Widgets',
    rightSwitchToLayout: '[v] Layout',
    rows: {
      preset: 'Preset',
      theme: 'Theme',
      styleMode: 'Style Mode',
      decor: 'Caps / Arrows',
      barStyle: 'Progress Bar',
      separator: 'Separator',
      layout: 'Layout',
      quotaMode: 'Quota Mode',
      language: 'Language',
      titlePreset: 'Title Template',
      costScope: 'Cost Rollup',
      vcsDirty: 'Git Dirty',
      vcsPathStyle: 'VCS Path',
      globalBold: 'Global Bold',
      layoutEditor: 'Layout Designer...',
      widgets: 'Widgets & Colors...',
    },
    decorAuto: 'auto',
    layoutEditorHint: 'Enter / v customize 1-3 rows',
    widgetsHint: (n) => `Enter / w toggle ${n} widgets`,
    mainHelp:
      '[↑/↓] Move   [←/→] Change   [Tab / v / w] Right Pane   [p] Scene   [s] Save   [r] Reset   [q] Quit',
    widgetsTitle: 'Widgets & Per-Widget Colors (Space toggle · c color · Tab/Esc back)',
    widgetsHelp: '[↑/↓] Move   [Space] Toggle   [c] Color   [v] Layout   [Tab/b] Left   [s] Save   [q] Quit',
    layoutTitle: 'Visual Multi-Row Layout Designer (1-3 rows · reorder · align · colors)',
    layoutHelp:
      '[↑/↓] Select   [[/]] Order   [←/→] L↔R   [1/2/3] Row   [a/d] Add/Del   [c] Color   [Tab/b] Left   [s] Save',
    rowLabel: (i) => `Row ${i + 1}`,
    emptySlot: '(empty)',
    defaultColor: 'theme',
    on: 'on',
    off: 'off',
    savedMsg: 'Saved & installed! Press q to exit.',
    resetMsg: 'Reset to defaults (press s to save).',
  },
};

export function createPreviewScenes(now = Date.now()) {
  const curHour = Math.floor(now / 3600_000);
  const makeStore = (rate5, rateDay, rem5, remW) => ({
    _meta: { planTier: 'Ultra', sessions: {}, modelStats: {}, kappa: { gemini: 4.5 } },
    'gemini-5h': {
      v: 6, lastTs: now - 10_000, lastActiveTs: now - 10_000, sessionStartTs: now - 25 * 60_000,
      autoStartTs: now - 10 * 60_000, avgSessionSec: 2.5 * 3600, lastKEff: 1, consecutiveCacheMisses: 0,
      lastRem: rem5, lastResetAtMs: now + 3 * 3600_000, lastState: 'active', lastModelKey: 'neon-high',
      fastBurn: (rate5 / 100) * (10 / 60), fastSec: 600, medBurn: (rate5 / 100) * (45 / 60), medSec: 2700,
      pendingSec: 0, totalActiveSec: 3600, totalBurn: 0.15, histRate: null, hedgeW: [0.25, 0.45, 0.3],
      evalTs: now - 60_000, evalRem: rem5, evalPreds: null, lastDeltaBurn: 0, censored: false,
    },
    'gemini-weekly': {
      v: 6, lastTs: now - 10_000, firstTrackedMs: now - 96 * 3600_000, lastRem: remW,
      lastResetAtMs: now + 3 * 86400_000,
      hourly: [[curHour - 72, rateDay / 100], [curHour - 48, rateDay / 100], [curHour - 24, rateDay / 100], [curHour - 4, rateDay / 100]],
      histRate: rateDay / 100 / 86400, hedgeW: [0.25, 0.45, 0.3], cusumPos: 0, cusumNeg: 0, regimeBoostUntil: 0,
      evalQueue: [], evalHour: curHour, evalRem: remW, censored: false,
    },
  });

  return [
    {
      name: 'Normal (126 col)',
      cols: 126,
      store: makeStore(8.5, 12, 0.77, 0.57),
      payload: {
        model: { display_name: 'Gemini 4 Neon (High)' },
        workspace: { current_dir: process.cwd() },
        conversation_title: 'Build interactive TUI',
        context_window: {
          total_input_tokens: 189000, context_window_size: 1048576, used_percentage: 24,
          current_usage: { input_tokens: 10000, cache_read_input_tokens: 179000, output_tokens: 450 },
        },
        quota: {
          'gemini-5h': { remaining_fraction: 0.77, reset_in_seconds: 2 * 3600 + 39 * 60 },
          'gemini-weekly': { remaining_fraction: 0.57, reset_in_seconds: 3 * 86400 + 7 * 3600 },
        },
        cost: { total_usd: 12.4, today_usd: 46.8, month_usd: 920.5, estimated: true },
        activity: { edit: 6, run: 4, read: 9 },
        session_duration_sec: 42 * 60,
        git_dirty: { dirty: true, modified: 2, untracked: 1, ahead: 1, behind: 0 },
        agent_state: 'idle',
        cycle_mode: 'auto',
      },
    },
    {
      name: 'High Burn + Cold Cache (126 col)',
      cols: 126,
      store: makeStore(29, 22, 0.38, 0.24),
      payload: {
        model: { display_name: 'Gemini 4 Neon (XHigh)' },
        workspace: { current_dir: process.cwd() },
        conversation_title: 'Debug production latency',
        context_window: {
          total_input_tokens: 709000, context_window_size: 1048576, used_percentage: 90,
          current_usage: { input_tokens: 650000, cache_read_input_tokens: 59000, output_tokens: 900 },
        },
        quota: {
          'gemini-5h': { remaining_fraction: 0.38, reset_in_seconds: 3 * 3600 },
          'gemini-weekly': { remaining_fraction: 0.24, reset_in_seconds: 2 * 86400 + 2 * 3600 },
        },
        cost: { total_usd: 28.5, subagent_usd: 4.5, today_usd: 82.0, month_usd: 1450 },
        activity: { run: 11, edit: 8 },
        session_duration_sec: 115 * 60,
        git_dirty: { dirty: true, modified: 5, untracked: 0, ahead: 2, behind: 0 },
        agent_state: 'working',
        cycle_mode: 'auto',
        pending_input_count: 1,
      },
    },
    {
      name: 'Swarm + Vim + Artifacts (126 col)',
      cols: 126,
      store: makeStore(24, 16, 0.62, 0.48),
      payload: {
        model: { display_name: 'Gemini 4 Neon (High)' },
        workspace: { current_dir: process.cwd() },
        conversation_title: 'Refactor auth middleware',
        context_window: {
          total_input_tokens: 310000, context_window_size: 1048576, used_percentage: 39,
          current_usage: { input_tokens: 20000, cache_read_input_tokens: 290000, output_tokens: 500 },
        },
        quota: {
          'gemini-5h': { remaining_fraction: 0.62, reset_in_seconds: 3 * 3600 + 15 * 60 },
          'gemini-weekly': { remaining_fraction: 0.48, reset_in_seconds: 4 * 86400 },
        },
        subagents: [
          { name: 'research', status: 'running' },
          { name: 'test', status: 'running' },
          { name: 'verify', status: 'running' },
        ],
        artifact_count: 2,
        vim: { mode: 'NORMAL' },
        sandbox: { enabled: true },
        cost: { total_usd: 14.2, subagent_usd: 6.2, today_usd: 54.0 },
        activity: { agent: 3, edit: 5, run: 7 },
        session_duration_sec: 68 * 60,
        agent_state: 'tool_use',
        cycle_mode: 'plan',
      },
    },
    {
      name: 'Narrow Split Pane (84 col)',
      cols: 84,
      store: makeStore(8.5, 12, 0.77, 0.57),
      payload: {
        model: { display_name: 'Gemini 4 Neon (High)' },
        workspace: { current_dir: process.cwd() },
        conversation_title: 'Split terminal view',
        context_window: {
          total_input_tokens: 189000, context_window_size: 1048576, used_percentage: 24,
          current_usage: { input_tokens: 10000, cache_read_input_tokens: 179000, output_tokens: 450 },
        },
        quota: {
          'gemini-5h': { remaining_fraction: 0.77, reset_in_seconds: 2 * 3600 + 39 * 60 },
          'gemini-weekly': { remaining_fraction: 0.57, reset_in_seconds: 3 * 86400 + 7 * 3600 },
        },
        cost: { total_usd: 12.4, today_usd: 46.8, estimated: true },
        session_duration_sec: 30 * 60,
        agent_state: 'working',
        cycle_mode: 'auto',
      },
    },
  ];
}

function cycle(list, current, dir = 1) {
  const idx = list.indexOf(current);
  if (idx === -1) return list[0];
  return list[(idx + dir + list.length) % list.length];
}

function getTitlePresetKey(tpl) {
  return TITLE_KEYS.find((k) => TITLE_PRESETS[k] === tpl) || 'custom';
}

function getArrowPresetKey(arrows) {
  if (!Array.isArray(arrows) || arrows.length !== 2) return 'arrow';
  return ARROW_KEYS.find((k) => POWERLINE_ARROW_PRESETS[k][0] === arrows[0] && POWERLINE_ARROW_PRESETS[k][1] === arrows[1]) || 'custom';
}

function getCapPresetKey(caps, styleMode) {
  if (!Array.isArray(caps) || caps.length !== 2) {
    return styleMode === 'capsule' ? 'brackets' : 'pad';
  }
  return (
    CAP_KEYS.find((k) => {
      const p = CAP_PRESETS[k];
      return Array.isArray(p) && p[0] === caps[0] && p[1] === caps[1];
    }) || 'custom'
  );
}

function formatDecorValue(cfg, t) {
  if (cfg.styleMode === 'powerline') {
    const k = getArrowPresetKey(cfg.powerlineArrows);
    const pair = POWERLINE_ARROW_PRESETS[k];
    return pair && pair[0] ? `${k} (${pair[0]} ${pair[1]})` : k;
  }
  if (cfg.styleMode === 'pill') {
    const k = getCapPresetKey(cfg.caps, 'pill');
    const pair = CAP_PRESETS[k];
    return pair ? `${k} (${pair[0]} ${pair[1]})` : 'pad · 0-font';
  }
  if (cfg.styleMode === 'capsule') {
    const k = getCapPresetKey(cfg.caps, 'capsule');
    const pair = CAP_PRESETS[k];
    return pair ? `${k} (${pair[0]} ${pair[1]})` : k;
  }
  return `${MUTED}${t.decorAuto}${R}`;
}

function formatThemeShort(themeId) {
  if (themeId === 'colorblind') return 'colorblind (Okabe-Ito)';
  if (themeId === 'catppuccin') return 'catppuccin (Mocha)';
  return themeId;
}

export function fitAnsiWidth(str, targetCols) {
  if (targetCols <= 0) return '';
  const w = displayWidth(str);
  if (w <= targetCols) {
    return `${str}${R}${' '.repeat(targetCols - w)}`;
  }
  const budget = Math.max(1, targetCols - 1);
  let out = '';
  let used = 0;
  let i = 0;
  while (i < str.length) {
    if (str[i] === '\x1b' && str[i + 1] === '[') {
      const end = str.indexOf('m', i + 2);
      if (end !== -1) {
        out += str.slice(i, end + 1);
        i = end + 1;
        continue;
      }
    }
    const cp = str.codePointAt(i);
    const ch = String.fromCodePoint(cp);
    const cw = displayWidth(ch);
    if (used + cw > budget) break;
    out += ch;
    used += cw;
    i += ch.length;
  }
  const pad = Math.max(0, targetCols - used - 1);
  return `${out}${R}…${' '.repeat(pad)}`;
}

function applyRowBg(str, bgAnsi) {
  if (!bgAnsi) return str;
  return `${bgAnsi}${str.replace(/\x1b\[0?m/g, `${R}${bgAnsi}`)}${R}`;
}

/**
 * Renders a crisp space-between row (left content flush left, right content flush right)
 * with optional full-width highlight background + left accent bar (`▎`).
 */
function formatSplitRow(leftAnsi, rightAnsi, colW, { bg = '', bar = '', padL = 2, padR = 2 } = {}) {
  const prefix = bar ? `${bar} ` : ' '.repeat(padL);
  const suffix = ' '.repeat(padR);
  const prefixW = displayWidth(prefix);
  const innerW = Math.max(8, colW - prefixW - padR);
  const rw = displayWidth(rightAnsi);
  const lw = displayWidth(leftAnsi);

  let middle;
  if (!rightAnsi) {
    middle = fitAnsiWidth(leftAnsi, innerW);
  } else if (lw + rw + 2 <= innerW) {
    const gap = innerW - lw - rw;
    middle = `${leftAnsi}${' '.repeat(gap)}${rightAnsi}`;
  } else {
    const maxL = Math.max(6, innerW - Math.min(rw, Math.floor(innerW * 0.55)) - 2);
    const lFit = fitAnsiWidth(leftAnsi, maxL).trimEnd();
    const rem = Math.max(4, innerW - displayWidth(lFit) - 2);
    const rFit = fitAnsiWidth(rightAnsi, rem).trimEnd();
    const gap = Math.max(1, innerW - displayWidth(lFit) - displayWidth(rFit));
    middle = `${lFit}${' '.repeat(gap)}${rFit}`;
  }

  const line = fitAnsiWidth(`${prefix}${middle}${suffix}`, colW);
  return bg ? applyRowBg(line, bg) : line;
}

function windowLines(lines, selIdx, maxRows) {
  if (lines.length <= maxRows) {
    const padded = [...lines];
    while (padded.length < maxRows) padded.push('');
    return padded;
  }
  const focus = selIdx >= 0 ? selIdx : 0;
  const start = Math.max(0, Math.min(lines.length - maxRows, focus - Math.floor(maxRows / 2)));
  return lines.slice(start, start + maxRows);
}

export function ensureEditableRows(cfg) {
  if (!Array.isArray(cfg.rows) || cfg.rows.length === 0) {
    cfg.rows =
      cfg.layout === 'two-line'
        ? buildDefaultTwoLineRows(cfg.leftWidgets, cfg.rightWidgets)
        : [{ left: [...(cfg.leftWidgets || [])], right: [...(cfg.rightWidgets || [])] }];
  }
  return cfg.rows;
}

function syncLegacySides(cfg) {
  const rows = ensureEditableRows(cfg);
  cfg.leftWidgets = [...new Set(rows.flatMap((r) => r.left || []))];
  cfg.rightWidgets = [...new Set(rows.flatMap((r) => r.right || []))];
}

export function flattenLayoutSlots(cfg) {
  const rows = ensureEditableRows(cfg);
  const slots = [];
  for (let ri = 0; ri < rows.length; ri++) {
    for (const side of ['left', 'right']) {
      const arr = rows[ri][side] || [];
      for (let idx = 0; idx < arr.length; idx++) {
        slots.push({ rowIdx: ri, side, idx, widget: arr[idx] });
      }
    }
  }
  return slots;
}

export function reorderLayoutItem(cfg, slot, delta) {
  const rows = ensureEditableRows(cfg);
  const arr = rows[slot.rowIdx]?.[slot.side];
  if (!Array.isArray(arr)) return slot;
  const nextIdx = slot.idx + delta;
  if (nextIdx < 0 || nextIdx >= arr.length) return slot;
  [arr[slot.idx], arr[nextIdx]] = [arr[nextIdx], arr[slot.idx]];
  cfg.layout = rows.length > 1 ? 'custom' : cfg.layout;
  syncLegacySides(cfg);
  return { ...slot, idx: nextIdx };
}

export function moveLayoutItemSide(cfg, slot) {
  const rows = ensureEditableRows(cfg);
  const fromArr = rows[slot.rowIdx]?.[slot.side];
  const targetSide = slot.side === 'left' ? 'right' : 'left';
  const toArr = rows[slot.rowIdx]?.[targetSide];
  if (!Array.isArray(fromArr) || !Array.isArray(toArr)) return slot;
  const [item] = fromArr.splice(slot.idx, 1);
  if (!item) return slot;
  toArr.push(item);
  cfg.layout = rows.length > 1 ? 'custom' : cfg.layout;
  syncLegacySides(cfg);
  return { rowIdx: slot.rowIdx, side: targetSide, idx: toArr.length - 1, widget: item };
}

export function moveLayoutItemRow(cfg, slot, targetRowIdx) {
  if (targetRowIdx < 0 || targetRowIdx > 2) return slot;
  const rows = ensureEditableRows(cfg);
  while (rows.length <= targetRowIdx) {
    rows.push({ left: [], right: [] });
  }
  const fromArr = rows[slot.rowIdx]?.[slot.side];
  if (!Array.isArray(fromArr)) return slot;
  const [item] = fromArr.splice(slot.idx, 1);
  if (!item) return slot;
  rows[targetRowIdx][slot.side].push(item);
  while (rows.length > 1 && rows[rows.length - 1].left.length === 0 && rows[rows.length - 1].right.length === 0) {
    rows.pop();
  }
  cfg.layout = rows.length > 1 ? 'custom' : cfg.layout;
  syncLegacySides(cfg);
  return {
    rowIdx: Math.min(targetRowIdx, rows.length - 1),
    side: slot.side,
    idx: rows[Math.min(targetRowIdx, rows.length - 1)][slot.side].length - 1,
    widget: item,
  };
}

export function addNextUnusedWidget(cfg, targetRowIdx = 0, targetSide = 'right') {
  const rows = ensureEditableRows(cfg);
  const used = new Set(rows.flatMap((r) => [...(r.left || []), ...(r.right || [])]));
  const next = ALL_WIDGETS.find((w) => !used.has(w));
  if (!next) return null;
  const rIdx = Math.max(0, Math.min(rows.length - 1, targetRowIdx));
  rows[rIdx][targetSide].push(next);
  cfg.widgets[next] = true;
  syncLegacySides(cfg);
  return next;
}

export function removeLayoutItem(cfg, slot) {
  const rows = ensureEditableRows(cfg);
  const arr = rows[slot.rowIdx]?.[slot.side];
  if (!Array.isArray(arr)) return;
  const totalSlots = flattenLayoutSlots(cfg).length;
  if (totalSlots <= 1) return;
  arr.splice(slot.idx, 1);
  while (rows.length > 1 && rows[rows.length - 1].left.length === 0 && rows[rows.length - 1].right.length === 0) {
    rows.pop();
  }
  syncLegacySides(cfg);
}

function formatColorBadge(colorSpec, theme, t) {
  if (!colorSpec) return `${MUTED}${t.defaultColor}${R}`;
  const ansi = resolveColor(colorSpec, theme);
  return `${ansi}■ ${colorSpec}${R}`;
}

function findWidgetLocation(cfg, w) {
  const rows = ensureEditableRows(cfg);
  for (let ri = 0; ri < rows.length; ri++) {
    if (rows[ri].left.includes(w)) return `R${ri + 1}·L`;
    if (rows[ri].right.includes(w)) return `R${ri + 1}·R`;
  }
  return '—';
}

function buildMainMenuRows(cfg, t, includeNavRows = false) {
  const wOpts = cfg.widgetOptions || DEFAULT_WIDGET_OPTIONS;
  const base = [
    { label: t.rows.preset, val: cfg.preset },
    { label: t.rows.theme, val: formatThemeShort(cfg.theme) },
    { label: t.rows.styleMode, val: cfg.styleMode },
    { label: t.rows.decor, val: formatDecorValue(cfg, t) },
    { label: t.rows.barStyle, val: cfg.barStyle },
    { label: t.rows.separator, val: cfg.separator },
    { label: t.rows.layout, val: cfg.layout, gapBefore: true },
    { label: t.rows.quotaMode, val: cfg.quotaMode },
    { label: t.rows.language, val: cfg.language === 'zh' ? 'zh · 中文' : 'en · English' },
    { label: t.rows.titlePreset, val: getTitlePresetKey(cfg.titleTemplate) },
    { label: t.rows.costScope, val: wOpts.costScope || 'session+today', gapBefore: true },
    { label: t.rows.vcsDirty, val: wOpts.vcsDirty !== false ? t.on : t.off },
    { label: t.rows.vcsPathStyle, val: wOpts.vcsPathStyle || 'name' },
    { label: t.rows.globalBold, val: wOpts.globalBold ? t.on : t.off },
  ];
  if (includeNavRows) {
    base.push({ label: t.rows.layoutEditor, val: t.layoutEditorHint });
    base.push({ label: t.rows.widgets, val: t.widgetsHint(ALL_WIDGETS.length) });
  }
  return base;
}

function buildSplitLayoutLines(cfg, theme, t, cursor, isFocused, colW) {
  const rows = ensureEditableRows(cfg);
  const slots = flattenLayoutSlots(cfg);
  const clampedCursor = Math.max(0, Math.min(slots.length - 1, cursor));
  const lines = [];
  let flatIdx = 0;
  let selLineIdx = 0;

  for (let ri = 0; ri < rows.length; ri++) {
    if (ri > 0) lines.push(''); // clean vertical breathing room between Row 1 and Row 2!
    const countL = (rows[ri].left || []).length;
    const countR = (rows[ri].right || []).length;
    const rowHeaderLeft = `${ri === 0 ? CYAN : GREEN}${B}${t.rowLabel(ri)}${R}`;
    const rowHeaderRight = `${MUTED}L:${countL} · R:${countR}${R}`;
    lines.push(formatSplitRow(rowHeaderLeft, rowHeaderRight, colW, { padL: 1, padR: 1 }));

    for (const side of ['left', 'right']) {
      const arr = rows[ri][side] || [];
      for (let idx = 0; idx < arr.length; idx++) {
        const w = arr[idx];
        const sel = flatIdx === clampedCursor;
        if (sel) selLineIdx = lines.length;
        const sideBadge = side === 'left' ? `${CYAN}R${ri + 1}·L${R}` : `${GOLD}R${ri + 1}·R${R}`;
        const isOff = cfg.widgets?.[w] === false;
        const dot = isOff ? `${MUTED}○${R}` : `${GREEN}●${R}`;
        const name = sel && isFocused ? `${WHITE}${B}${w}${R}` : isOff ? `${MUTED}${w}${R}` : `${SLATE}${w}${R}`;
        const leftPart = `${sideBadge}  ${dot} ${name}`;
        const rightPart = formatColorBadge(cfg.widgetColors?.[w], theme, t);

        lines.push(
          formatSplitRow(leftPart, rightPart, colW, {
            bg: sel && isFocused ? SEL_RIGHT_BG : '',
            bar: sel && isFocused ? `${PURPLE}▎${R}` : sel ? `${MUTED}·${R}` : '',
            padL: 2,
            padR: 1,
          }),
        );
        flatIdx++;
      }
    }
  }
  return { lines, selLineIdx };
}

function buildSplitWidgetLines(cfg, theme, t, cursor, isFocused, colW) {
  const clamped = Math.max(0, Math.min(ALL_WIDGETS.length - 1, cursor));
  const lines = [];
  for (let i = 0; i < ALL_WIDGETS.length; i++) {
    const w = ALL_WIDGETS[i];
    const on = cfg.widgets?.[w] !== false;
    const sel = i === clamped;
    const box = on ? `${GREEN}[x]${R}` : `${MUTED}[ ]${R}`;
    const loc = findWidgetLocation(cfg, w);
    const name = sel && isFocused ? `${WHITE}${B}${w}${R}` : on ? `${SLATE}${w}${R}` : `${MUTED}${w}${R}`;
    const leftPart = `${box} ${name} ${MUTED}${loc}${R}`;
    const rightPart = formatColorBadge(cfg.widgetColors?.[w], theme, t);
    lines.push(
      formatSplitRow(leftPart, rightPart, colW, {
        bg: sel && isFocused ? SEL_RIGHT_BG : '',
        bar: sel && isFocused ? `${PURPLE}▎${R}` : sel ? `${MUTED}·${R}` : '',
        padL: 2,
        padR: 1,
      }),
    );
  }
  return { lines, selLineIdx: clamped };
}

export function renderTuiFrame(state, termCols = process.stdout.columns || 120, termRows = process.stdout.rows || 36) {
  const { cfg, scenes, sceneIdx, page, statusMsg } = state;
  const t = UI_TEXT[cfg.language] || UI_TEXT.en;
  const theme = getTheme(cfg.theme);
  const sc = scenes[sceneIdx];
  const now = Date.now();
  const availWidth = Math.max(64, termCols - 4);
  const boxInner = Math.min(Math.max(sc.cols, 118), availWidth - 2);
  const previewLine = renderStatusLine(
    { ...sc.payload, terminal_width: boxInner },
    cfg,
    now,
    structuredClone(sc.store),
  ).trimEnd();
  const previewTitle = renderTitle(sc.payload, cfg).trimEnd();
  const totalW = boxInner + 2;

  const mainCursor = state.mainCursor ?? (page === 'main' ? state.cursor ?? 0 : 0);
  const layoutCursor = state.layoutCursor ?? (page === 'layout' ? state.cursor ?? 0 : 0);
  const widgetsCursor = state.widgetsCursor ?? (page === 'widgets' ? state.cursor ?? 0 : 0);
  const rightTab = page === 'widgets' ? 'widgets' : page === 'layout' ? 'layout' : state.rightTab || 'layout';

  const out = [];
  // Top brand header (space-between)
  out.push(
    `  ${formatSplitRow(`${CYAN}${B}${t.header}${R}`, `${GREEN}${t.headerTag}${R}`, totalW, { padL: 0, padR: 0 })}`,
  );
  // Scene + Tab Title bar (space-between)
  const titleBadge = applyRowBg(` ${WHITE}${previewTitle}${R} `, TAB_BADGE_BG);
  out.push(
    `  ${formatSplitRow(
      `${MUTED}${t.scene}:${R} ${WHITE}${sc.name}${R}`,
      `${MUTED}${t.tabTitle}:${R} ${titleBadge}`,
      totalW,
      { padL: 0, padR: 0 },
    )}`,
  );

  // Rounded Live Preview Card with generous top/bottom breathing room
  out.push(`  ${BORDER}╭${'─'.repeat(boxInner)}╮${R}`);
  out.push(`  ${BORDER}│${R}${' '.repeat(boxInner)}${BORDER}│${R}`);
  const previewRows = previewLine.split('\n');
  for (let i = 0; i < previewRows.length; i++) {
    const line = previewRows[i];
    const w = displayWidth(line);
    const padRight = Math.max(0, boxInner - w);
    out.push(`  ${BORDER}│${R}${line}${' '.repeat(padRight)}${BORDER}│${R}`);
  }
  out.push(`  ${BORDER}│${R}${' '.repeat(boxInner)}${BORDER}│${R}`);
  out.push(`  ${BORDER}╰${'─'.repeat(boxInner)}╯${R}`);
  out.push(''); // clean vertical breathing room between preview card and columns

  const useSplit = termCols >= 104 && totalW >= 98;
  const helpLine = page === 'main' ? t.mainHelp : page === 'layout' ? t.layoutHelp : t.widgetsHelp;

  if (useSplit) {
    const gutter = '    '; // 4-space open breathable gutter (no double box walls!)
    const leftW = Math.floor((totalW - gutter.length) * 0.48);
    const rightW = totalW - gutter.length - leftW;
    const panelBodyRows = Math.max(10, Math.min(18, termRows - previewRows.length - (statusMsg ? 12 : 11)));

    // Left Column: Borderless Space-Between Settings with Section Breathing Gaps & Full-Row Highlight
    const leftFocused = page === 'main';
    const menuRows = buildMainMenuRows(cfg, t, false);
    const clampedMain = Math.max(0, Math.min(menuRows.length - 1, mainCursor));
    const leftHeader = formatSplitRow(
      leftFocused ? `${CYAN}${B}${t.leftPaneTitle}${R}` : `${SLATE}${t.leftPaneTitle}${R}`,
      leftFocused ? `${MUTED}${t.leftHintActive}${R}` : `${MUTED}${t.leftHintIdle}${R}`,
      leftW,
      { padL: 1, padR: 1 },
    );
    const leftRule = `${leftFocused ? BORDER : HAIRLINE}${'─'.repeat(leftW)}${R}`;

    const leftLinesAll = [];
    let leftSelLineIdx = 0;
    for (let i = 0; i < menuRows.length; i++) {
      const row = menuRows[i];
      if (row.gapBefore) leftLinesAll.push('');
      const sel = i === clampedMain;
      if (sel) leftSelLineIdx = leftLinesAll.length;
      const lbl = sel && leftFocused ? `${WHITE}${B}${row.label}${R}` : `${SLATE}${row.label}${R}`;
      const val = sel && leftFocused ? `${GOLD}${B}◂ ${row.val} ▸${R}` : `${GOLD}${row.val}${R}`;
      leftLinesAll.push(
        formatSplitRow(lbl, val, leftW, {
          bg: sel && leftFocused ? SEL_LEFT_BG : '',
          bar: sel && leftFocused ? `${CYAN}▎${R}` : sel ? `${MUTED}·${R}` : '',
          padL: 2,
          padR: 1,
        }),
      );
    }
    const leftBody = windowLines(leftLinesAll, leftSelLineIdx, panelBodyRows).map((l) => fitAnsiWidth(l, leftW));

    // Right Column: Visual Layout Designer OR Widgets & Colors (Borderless Space-Between)
    const rightFocused = page === 'layout' || page === 'widgets';
    const rightMainTitle = rightTab === 'widgets' ? t.rightTitleWidgets : t.rightTitleLayout;
    const rightAltSwitch = rightTab === 'widgets' ? t.rightSwitchToLayout : t.rightSwitchToWidgets;
    const rightHeader = formatSplitRow(
      rightFocused ? `${PURPLE}${B}${rightMainTitle}${R}` : `${PURPLE}${rightMainTitle}${R}`,
      `${MUTED}${rightAltSwitch}${R}`,
      rightW,
      { padL: 1, padR: 1 },
    );
    const rightRule = `${rightFocused ? BORDER : HAIRLINE}${'─'.repeat(rightW)}${R}`;

    const rightData =
      rightTab === 'widgets'
        ? buildSplitWidgetLines(cfg, theme, t, widgetsCursor, rightFocused, rightW)
        : buildSplitLayoutLines(cfg, theme, t, layoutCursor, rightFocused, rightW);
    const rightBody = windowLines(rightData.lines, rightData.selLineIdx, panelBodyRows).map((l) =>
      fitAnsiWidth(l, rightW),
    );

    out.push(`  ${leftHeader}${gutter}${rightHeader}`);
    out.push(`  ${leftRule}${gutter}${rightRule}`);
    for (let i = 0; i < panelBodyRows; i++) {
      out.push(`  ${leftBody[i]}${gutter}${rightBody[i]}`);
    }
    out.push('');
    out.push(`  ${HAIRLINE}${'─'.repeat(totalW)}${R}`);
    out.push(`  ${MUTED}${fitAnsiWidth(helpLine, totalW)}${R}`);
  } else {
    // Graceful single-column fallback for narrow split terminals (< 104 cols)
    if (page === 'main') {
      const menuRows = buildMainMenuRows(cfg, t, true);
      const clampedMain = Math.max(0, Math.min(menuRows.length - 1, mainCursor));
      for (let i = 0; i < menuRows.length; i++) {
        const sel = i === clampedMain;
        const lbl = sel ? `${WHITE}${B}${menuRows[i].label}${R}` : `${SLATE}${menuRows[i].label}${R}`;
        const val = sel ? `${GOLD}${B}◂ ${menuRows[i].val} ▸${R}` : `${GOLD}${menuRows[i].val}${R}`;
        out.push(
          `  ${formatSplitRow(lbl, val, totalW, {
            bg: sel ? SEL_LEFT_BG : '',
            bar: sel ? `${CYAN}▎${R}` : '',
            padL: 2,
            padR: 2,
          })}`,
        );
      }
    } else if (page === 'layout') {
      out.push(`  ${PURPLE}${B}${t.layoutTitle}${R}`);
      const { lines } = buildSplitLayoutLines(cfg, theme, t, layoutCursor, true, totalW);
      for (const l of lines) out.push(`  ${l}`);
    } else {
      out.push(`  ${PURPLE}${B}${t.widgetsTitle}${R}`);
      const { lines } = buildSplitWidgetLines(cfg, theme, t, widgetsCursor, true, totalW);
      for (const l of lines) out.push(`  ${l}`);
    }
    out.push('');
    out.push(`  ${MUTED}${helpLine}${R}`);
  }

  if (statusMsg) {
    out.push(`  ${GREEN}${B}${statusMsg}${R}`);
  }
  return out.join('\n');
}

export async function runInteractiveTui(initialCfg, onSave) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Interactive TUI requires a TTY terminal. Pass CLI flags (e.g. --mode rate) in non-interactive shells.');
  }

  const state = {
    cfg: structuredClone(initialCfg),
    scenes: createPreviewScenes(),
    sceneIdx: 0,
    mainCursor: 0,
    layoutCursor: 0,
    widgetsCursor: 0,
    rightTab: 'layout',
    page: 'main',
    statusMsg: '',
  };
  if (!state.cfg.widgetColors) state.cfg.widgetColors = {};
  if (!state.cfg.widgetOptions) state.cfg.widgetOptions = { ...DEFAULT_WIDGET_OPTIONS };
  ensureEditableRows(state.cfg);

  const isWideNow = () => (process.stdout.columns || 120) >= 104;
  const mainCount = () => (isWideNow() ? 14 : 16);
  let resizeTimer = null;

  const draw = () => {
    const cols = process.stdout.columns || 120;
    const rowsCap = Math.max(14, (process.stdout.rows || 36) - 1);
    const allLines = renderTuiFrame(state, cols, rowsCap).split('\n');
    let lines = allLines;
    if (allLines.length > rowsCap) {
      const head = allLines.slice(0, 8);
      const footCount = state.statusMsg ? 3 : 2;
      const foot = allLines.slice(-footCount);
      const bodyAll = allLines.slice(8, -footCount);
      const budget = Math.max(3, rowsCap - head.length - foot.length);
      const selIdx = Math.max(0, bodyAll.findIndex((l) => l.includes('▎')));
      const start = Math.max(0, Math.min(bodyAll.length - budget, selIdx - Math.floor(budget / 2)));
      lines = [...head, ...bodyAll.slice(start, start + budget), ...foot];
    }
    // Atomic synchronized paint without full-screen clear (\x1b[2J) -> 0% flicker on Windows Terminal / ConPTY.
    const body = lines.map((line) => `${line}\x1b[K`).join('\r\n');
    process.stdout.write(`\x1b[?2026h\x1b[H${body}\x1b[J\x1b[?2026l`);
  };

  const onResize = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      draw();
    }, 16);
  };

  const cleanup = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    process.stdout.off('resize', onResize);
    try {
      process.stdin.setRawMode(false);
    } catch {
      // Ignore
    }
    process.stdin.pause();
    process.stdout.write('\x1b[?25h\x1b[?1049l');
  };

  const cycleWidgetColor = (widgetName) => {
    if (!state.cfg.widgetColors) state.cfg.widgetColors = {};
    const cur = state.cfg.widgetColors[widgetName] || '';
    const next = cycle(WIDGET_COLOR_CHOICES, cur, 1);
    if (next) state.cfg.widgetColors[widgetName] = next;
    else delete state.cfg.widgetColors[widgetName];
  };

  const cycleDecor = (cfg, dir) => {
    if (cfg.styleMode === 'powerline') {
      const cur = getArrowPresetKey(cfg.powerlineArrows);
      const next = cycle(ARROW_KEYS, cur, dir);
      cfg.powerlineArrows = [...POWERLINE_ARROW_PRESETS[next]];
    } else if (cfg.styleMode === 'pill') {
      const cur = getCapPresetKey(cfg.caps, 'pill');
      const next = cycle(PILL_CAP_KEYS, cur, dir);
      cfg.caps = CAP_PRESETS[next] ? [...CAP_PRESETS[next]] : null;
    } else if (cfg.styleMode === 'capsule') {
      const cur = getCapPresetKey(cfg.caps, 'capsule');
      const next = cycle(CAPSULE_CAP_KEYS, cur, dir);
      cfg.caps = CAP_PRESETS[next] ? [...CAP_PRESETS[next]] : null;
    }
  };

  return new Promise((resolve) => {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J\x1b[H');
    process.stdout.on('resize', onResize);
    draw();

    const applyMainChange = (dir) => {
      const { cfg } = state;
      if (!cfg.widgetOptions) cfg.widgetOptions = { ...DEFAULT_WIDGET_OPTIONS };
      switch (state.mainCursor) {
        case 0: {
          const nextPreset = cycle(VALID_PRESETS, cfg.preset, dir);
          state.cfg = applyPreset(cfg, nextPreset);
          break;
        }
        case 1:
          cfg.theme = cycle(VALID_THEMES, cfg.theme, dir);
          break;
        case 2:
          cfg.styleMode = cycle(VALID_STYLE_MODES, cfg.styleMode, dir);
          cfg.caps = null;
          break;
        case 3:
          cycleDecor(cfg, dir);
          break;
        case 4:
          cfg.barStyle = cycle(VALID_BAR_STYLES, cfg.barStyle, dir);
          break;
        case 5:
          cfg.separator = cycle(VALID_SEPARATORS, cfg.separator, dir);
          break;
        case 6: {
          cfg.layout = cycle(VALID_LAYOUTS, cfg.layout, dir);
          if (cfg.layout === 'two-line' && (!Array.isArray(cfg.rows) || cfg.rows.length < 2)) {
            cfg.rows = buildDefaultTwoLineRows(cfg.leftWidgets, cfg.rightWidgets);
          }
          break;
        }
        case 7:
          cfg.quotaMode = cycle(VALID_QUOTA_MODES, cfg.quotaMode, dir);
          break;
        case 8:
          cfg.language = cycle(VALID_LANGUAGES, cfg.language, dir);
          break;
        case 9: {
          const curK = getTitlePresetKey(cfg.titleTemplate);
          const nextK = cycle(TITLE_KEYS, curK, dir);
          cfg.titleTemplate = TITLE_PRESETS[nextK];
          break;
        }
        case 10:
          cfg.widgetOptions.costScope = cycle(VALID_COST_SCOPES, cfg.widgetOptions.costScope || 'session+today', dir);
          break;
        case 11:
          cfg.widgetOptions.vcsDirty = cfg.widgetOptions.vcsDirty === false;
          break;
        case 12:
          cfg.widgetOptions.vcsPathStyle = cycle(VALID_VCS_PATH_STYLES, cfg.widgetOptions.vcsPathStyle || 'name', dir);
          break;
        case 13:
          cfg.widgetOptions.globalBold = !cfg.widgetOptions.globalBold;
          break;
        case 14:
          state.page = 'layout';
          state.rightTab = 'layout';
          break;
        case 15:
          state.page = 'widgets';
          state.rightTab = 'widgets';
          break;
      }
      state.statusMsg = '';
    };

    const onData = (key) => {
      const t = UI_TEXT[state.cfg.language] || UI_TEXT.en;

      if (key === '\x03' || key === 'q' || key === 'Q') {
        cleanup();
        process.stdin.off('data', onData);
        resolve({ saved: false, cfg: state.cfg });
        return;
      }

      if (key === 'p' || key === 'P') {
        state.sceneIdx = (state.sceneIdx + 1) % state.scenes.length;
        draw();
        return;
      }

      if (key === 's' || key === 'S') {
        const msg = onSave(state.cfg);
        state.statusMsg = msg || t.savedMsg;
        draw();
        return;
      }

      if (key === 'r' || key === 'R') {
        state.cfg = structuredClone(DEFAULT_CONFIG);
        state.statusMsg = t.resetMsg;
        draw();
        return;
      }

      if (state.page === 'main') {
        const total = mainCount();
        state.mainCursor = Math.min(state.mainCursor, total - 1);
        if (key === '\x1b[A' || key === 'k') {
          state.mainCursor = (state.mainCursor - 1 + total) % total;
        } else if (key === '\x1b[B' || key === 'j') {
          state.mainCursor = (state.mainCursor + 1) % total;
        } else if (key === '\x1b[D' || key === 'h') {
          applyMainChange(-1);
        } else if (key === '\x1b[C' || key === 'l' || key === ' ' || key === '\r') {
          applyMainChange(1);
        } else if (key === '\t') {
          state.page = state.rightTab || 'layout';
        } else if (key === 'v' || key === 'V') {
          state.page = 'layout';
          state.rightTab = 'layout';
        } else if (key === 'w' || key === 'W') {
          state.page = 'widgets';
          state.rightTab = 'widgets';
        }
      } else if (state.page === 'layout') {
        const slots = flattenLayoutSlots(state.cfg);
        state.layoutCursor = Math.max(0, Math.min(slots.length - 1, state.layoutCursor));
        const curSlot = slots[state.layoutCursor];

        if (key === '\t' || key === '\x1b' || key === 'b' || key === 'B') {
          state.page = 'main';
        } else if (key === 'w' || key === 'W') {
          state.page = 'widgets';
          state.rightTab = 'widgets';
        } else if (key === '\x1b[A' || key === 'k') {
          state.layoutCursor = (state.layoutCursor - 1 + slots.length) % slots.length;
        } else if (key === '\x1b[B' || key === 'j') {
          state.layoutCursor = (state.layoutCursor + 1) % slots.length;
        } else if (curSlot && (key === '[' || key === '\x1b[1;2A')) {
          const updated = reorderLayoutItem(state.cfg, curSlot, -1);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.layoutCursor = idx;
        } else if (curSlot && (key === ']' || key === '\x1b[1;2B')) {
          const updated = reorderLayoutItem(state.cfg, curSlot, 1);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.layoutCursor = idx;
        } else if (curSlot && (key === '\x1b[D' || key === '\x1b[C')) {
          const updated = moveLayoutItemSide(state.cfg, curSlot);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.layoutCursor = idx;
        } else if (curSlot && (key === '1' || key === '2' || key === '3')) {
          const updated = moveLayoutItemRow(state.cfg, curSlot, Number(key) - 1);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.layoutCursor = idx;
        } else if (key === 'a' || key === 'A') {
          const added = addNextUnusedWidget(state.cfg, curSlot?.rowIdx ?? 0, curSlot?.side ?? 'right');
          if (added) {
            const nextSlots = flattenLayoutSlots(state.cfg);
            const idx = nextSlots.findIndex((s) => s.widget === added);
            if (idx >= 0) state.layoutCursor = idx;
          }
        } else if (curSlot && (key === 'd' || key === 'D' || key === '\x7f' || key === '\b')) {
          removeLayoutItem(state.cfg, curSlot);
          const nextSlots = flattenLayoutSlots(state.cfg);
          state.layoutCursor = Math.max(0, Math.min(nextSlots.length - 1, state.layoutCursor));
        } else if (curSlot && (key === 'c' || key === 'C')) {
          cycleWidgetColor(curSlot.widget);
        } else if (curSlot && (key === ' ' || key === '\r')) {
          state.cfg.widgets[curSlot.widget] = state.cfg.widgets[curSlot.widget] === false;
        }
        state.statusMsg = '';
      } else {
        if (key === '\t' || key === '\x1b' || key === 'b' || key === 'B') {
          state.page = 'main';
        } else if (key === 'v' || key === 'V') {
          state.page = 'layout';
          state.rightTab = 'layout';
        } else if (key === '\x1b[A' || key === 'k') {
          state.widgetsCursor = (state.widgetsCursor - 1 + ALL_WIDGETS.length) % ALL_WIDGETS.length;
        } else if (key === '\x1b[B' || key === 'j') {
          state.widgetsCursor = (state.widgetsCursor + 1) % ALL_WIDGETS.length;
        } else if (key === ' ' || key === '\r') {
          const w = ALL_WIDGETS[state.widgetsCursor];
          state.cfg.widgets[w] = state.cfg.widgets[w] === false;
          if (state.cfg.widgets[w] !== false) {
            const rows = ensureEditableRows(state.cfg);
            const present = rows.some((r) => r.left.includes(w) || r.right.includes(w));
            if (!present) {
              rows[rows.length - 1].right.push(w);
              syncLegacySides(state.cfg);
            }
          }
          state.statusMsg = '';
        } else if (key === 'c' || key === 'C') {
          cycleWidgetColor(ALL_WIDGETS[state.widgetsCursor]);
          state.statusMsg = '';
        }
      }

      draw();
    };

    process.stdin.on('data', onData);
  });
}
