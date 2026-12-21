// Zero-dependency bilingual interactive live-preview TUI configurator & multi-row layout designer.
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
  DIM,
  getTheme,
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

const CYAN = '\x1b[96m';
const GREEN = '\x1b[92m';
const YELLOW = '\x1b[93m';
const GRAY = '\x1b[90m';
const WHITE = '\x1b[97m';

const TITLE_KEYS = Object.keys(TITLE_PRESETS);

const UI_TEXT = {
  zh: {
    header: 'antigravity-statusline · 交互式实时配置器',
    headerTag: '(零依赖原生 TUI)',
    scene: '预览场景 [p]',
    tabTitle: '标签页标题',
    rows: {
      preset: '布局预设',
      theme: '配色主题',
      barStyle: '进度条样式',
      separator: '分隔符',
      styleMode: '视觉风格',
      layout: '排版模式',
      quotaMode: '配额模式',
      language: '界面语言',
      titlePreset: '窗口标题模板',
      costScope: '费用统计范围',
      vcsDirty: 'Git 脏状态标记',
      vcsPathStyle: '目录路径样式',
      globalBold: '全局加粗',
      layoutEditor: '自由排版设计器...',
      widgets: '挂件开关与配色...',
    },
    layoutEditorHint: '按 Enter / v 自定义 1-3 行、左右对齐与排序',
    widgetsHint: (n) => `按 Enter / w 开关 ${n} 个挂件并微调单挂件配色`,
    mainHelp:
      '[↑/↓] 移动  [←/→/Space] 切换  [v] 自由排版  [w] 挂件  [p] 场景  [s] 保存安装  [r] 重置  [q] 退出',
    widgetsTitle: '挂件开关与单挂件配色（Space 开关 · c 切换配色 · b/Esc 返回）',
    widgetsHelp: '[↑/↓] 移动  [Space] 开关  [c] 单挂件配色  [v] 自由排版  [p] 场景  [s] 保存  [b/Esc] 返回',
    layoutTitle: '可视化自由排版设计器（1-3 行 · 左右挪动 · 排序 · 单挂件配色）',
    layoutHelp:
      '[↑/↓] 选中  [[/]] 调顺序  [←/→/Tab] 左右互移  [1/2/3] 跨行  [a] 添加  [d] 移除  [c] 配色  [b/Esc] 返回',
    rowLabel: (i) => `第 ${i + 1} 行`,
    leftTag: '左段',
    rightTag: '右段',
    emptySlot: '(空)',
    defaultColor: '跟随主题',
    on: '开启',
    off: '关闭',
    savedMsg: '已保存并写入配置！按 q 退出。',
    resetMsg: '已恢复默认配置（按 s 保存生效）。',
  },
  en: {
    header: 'antigravity-statusline · Interactive Configurator',
    headerTag: '(0-dependency live TUI)',
    scene: 'Preview Scene [p]',
    tabTitle: 'Tab Title',
    rows: {
      preset: 'Preset',
      theme: 'Theme',
      barStyle: 'Progress Bar',
      separator: 'Separator',
      styleMode: 'Style Mode',
      layout: 'Layout',
      quotaMode: 'Quota Mode',
      language: 'Language',
      titlePreset: 'Title Template',
      costScope: 'Cost Rollup',
      vcsDirty: 'Git Dirty Flag',
      vcsPathStyle: 'VCS Path Style',
      globalBold: 'Global Bold',
      layoutEditor: 'Layout Designer...',
      widgets: 'Widgets & Colors...',
    },
    layoutEditorHint: 'Press Enter / v to customize 1-3 rows, order & alignment',
    widgetsHint: (n) => `Press Enter / w to toggle ${n} widgets & per-widget colors`,
    mainHelp:
      '[↑/↓] Move  [←/→/Space] Change  [v] Layout  [w] Widgets  [p] Scene  [s] Save & Install  [r] Reset  [q] Quit',
    widgetsTitle: 'Widgets & Per-Widget Colors (Space toggle · c color · b/Esc back)',
    widgetsHelp: '[↑/↓] Move  [Space] Toggle  [c] Color  [v] Layout  [p] Scene  [s] Save  [b/Esc] Back',
    layoutTitle: 'Visual Multi-Row Layout Designer (1-3 rows · reorder · align · colors)',
    layoutHelp:
      '[↑/↓] Select  [[/]] Reorder  [←/→/Tab] Left/Right  [1/2/3] Row  [a] Add  [d] Remove  [c] Color  [b/Esc] Back',
    rowLabel: (i) => `Row ${i + 1}`,
    leftTag: 'LEFT',
    rightTag: 'RIGHT',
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
        workspace: { current_dir: 'D:\\code\\agy-statusline' },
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
        workspace: { current_dir: 'D:\\code\\agy-statusline' },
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
        workspace: { current_dir: 'D:\\code\\agy-statusline' },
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
        workspace: { current_dir: 'D:\\code\\agy-statusline' },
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
  // Prune trailing completely empty rows
  while (rows.length > 1 && rows[rows.length - 1].left.length === 0 && rows[rows.length - 1].right.length === 0) {
    rows.pop();
  }
  cfg.layout = rows.length > 1 ? 'custom' : cfg.layout;
  syncLegacySides(cfg);
  return { rowIdx: Math.min(targetRowIdx, rows.length - 1), side: slot.side, idx: rows[Math.min(targetRowIdx, rows.length - 1)][slot.side].length - 1, widget: item };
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
  if (totalSlots <= 1) return; // keep at least 1 widget
  arr.splice(slot.idx, 1);
  while (rows.length > 1 && rows[rows.length - 1].left.length === 0 && rows[rows.length - 1].right.length === 0) {
    rows.pop();
  }
  syncLegacySides(cfg);
}

function formatColorBadge(colorSpec, theme, t) {
  if (!colorSpec) return `${DIM}${GRAY}${t.defaultColor}${R}`;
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

export function renderTuiFrame(state, termCols = process.stdout.columns || 120) {
  const { cfg, scenes, sceneIdx, cursor, page, statusMsg } = state;
  const t = UI_TEXT[cfg.language] || UI_TEXT.en;
  const theme = getTheme(cfg.theme);
  const wOpts = cfg.widgetOptions || DEFAULT_WIDGET_OPTIONS;
  const sc = scenes[sceneIdx];
  const now = Date.now();
  const availWidth = Math.max(64, termCols - 4);
  const boxInner = Math.min(sc.cols, availWidth - 2);
  const previewLine = renderStatusLine(
    { ...sc.payload, terminal_width: boxInner },
    cfg,
    now,
    structuredClone(sc.store),
  ).trimEnd();
  const previewTitle = renderTitle(sc.payload, cfg).trimEnd();
  const hrWidth = Math.max(60, Math.min(availWidth, boxInner + 2));

  const out = [];
  out.push(`${CYAN}${B}  ${t.header}${R}  ${GRAY}${t.headerTag}${R}`);
  out.push(`${GRAY}  ${'─'.repeat(hrWidth)}${R}`);
  out.push(`${GRAY}  ${t.scene}: ${WHITE}${sc.name}${R}   ${GRAY}${t.tabTitle}:${R} ${WHITE}${previewTitle}${R}`);
  out.push(`${GRAY}  ┌${'─'.repeat(boxInner)}┐${R}`);
  for (const line of previewLine.split('\n')) {
    const w = displayWidth(line);
    const padRight = Math.max(0, boxInner - w);
    out.push(`${GRAY}  │${R}${line}${' '.repeat(padRight)}${GRAY}│${R}`);
  }
  out.push(`${GRAY}  └${'─'.repeat(boxInner)}┘${R}`);
  out.push('');

  if (page === 'main') {
    const rows = [
      { label: t.rows.preset, val: `${cfg.preset} (${VALID_PRESETS.join(' | ')})` },
      { label: t.rows.theme, val: `${cfg.theme} — ${THEMES[cfg.theme]?.name || cfg.theme}` },
      { label: t.rows.barStyle, val: `${cfg.barStyle} (${VALID_BAR_STYLES.join(' | ')})` },
      { label: t.rows.separator, val: `${cfg.separator} (${VALID_SEPARATORS.join(' | ')})` },
      { label: t.rows.styleMode, val: `${cfg.styleMode} (${VALID_STYLE_MODES.join(' | ')})` },
      { label: t.rows.layout, val: `${cfg.layout} (${VALID_LAYOUTS.join(' | ')})` },
      { label: t.rows.quotaMode, val: `${cfg.quotaMode} (${VALID_QUOTA_MODES.join(' | ')})` },
      { label: t.rows.language, val: `${cfg.language} (${VALID_LANGUAGES.join(' | ')})` },
      { label: t.rows.titlePreset, val: `${getTitlePresetKey(cfg.titleTemplate)} → ${cfg.titleTemplate}` },
      { label: t.rows.costScope, val: `${wOpts.costScope || 'session+today'} (${VALID_COST_SCOPES.join(' | ')})` },
      { label: t.rows.vcsDirty, val: wOpts.vcsDirty !== false ? t.on : t.off },
      { label: t.rows.vcsPathStyle, val: `${wOpts.vcsPathStyle || 'name'} (${VALID_VCS_PATH_STYLES.join(' | ')})` },
      { label: t.rows.globalBold, val: wOpts.globalBold ? t.on : t.off },
      { label: t.rows.layoutEditor, val: t.layoutEditorHint },
      { label: t.rows.widgets, val: t.widgetsHint(ALL_WIDGETS.length) },
    ];
    for (let i = 0; i < rows.length; i++) {
      const sel = i === cursor;
      const ptr = sel ? `${CYAN}▸${R}` : ' ';
      const padCols = Math.max(1, 18 - displayWidth(rows[i].label));
      const lblText = `${rows[i].label}${' '.repeat(padCols)}`;
      const lbl = sel ? `${WHITE}${B}${lblText}${R}` : `${GRAY}${lblText}${R}`;
      const val = sel ? `${YELLOW}${rows[i].val}${R}` : `${WHITE}${rows[i].val}${R}`;
      out.push(`  ${ptr} ${lbl} ${val}`);
    }
    out.push('');
    out.push(`${GRAY}  ${t.mainHelp}${R}`);
  } else if (page === 'layout') {
    out.push(`  ${YELLOW}${B}${t.layoutTitle}${R}`);
    const rows = ensureEditableRows(cfg);
    const slots = flattenLayoutSlots(cfg);
    const clampedCursor = Math.max(0, Math.min(slots.length - 1, cursor));
    let flatIdx = 0;

    for (let ri = 0; ri < rows.length; ri++) {
      const leftStr = (rows[ri].left || []).join(' · ') || t.emptySlot;
      const rightStr = (rows[ri].right || []).join(' · ') || t.emptySlot;
      out.push(`  ${CYAN}${B}${t.rowLabel(ri)}${R}  ${GRAY}[${t.leftTag}] ${WHITE}${leftStr}${GRAY}   ║   [${t.rightTag}] ${WHITE}${rightStr}${R}`);
      for (const side of ['left', 'right']) {
        const arr = rows[ri][side] || [];
        for (let idx = 0; idx < arr.length; idx++) {
          const w = arr[idx];
          const sel = flatIdx === clampedCursor;
          const ptr = sel ? `${CYAN}▸${R}` : ' ';
          const sideBadge = side === 'left' ? `${CYAN}L${R}` : `${YELLOW}R${R}`;
          const enabledMark = cfg.widgets?.[w] === false ? `${GRAY}(off)${R}` : `${GREEN}●${R}`;
          const colBadge = formatColorBadge(cfg.widgetColors?.[w], theme, t);
          out.push(
            `    ${ptr} ${GRAY}R${ri + 1}·${sideBadge}${R} ${enabledMark} ${sel ? WHITE + B : ''}${w.padEnd(13)}${R} ${colBadge}`,
          );
          flatIdx++;
        }
      }
    }
    out.push('');
    out.push(`${GRAY}  ${t.layoutHelp}${R}`);
  } else {
    out.push(`  ${YELLOW}${B}${t.widgetsTitle}${R}`);
    for (let i = 0; i < ALL_WIDGETS.length; i++) {
      const w = ALL_WIDGETS[i];
      const on = cfg.widgets?.[w] !== false;
      const sel = i === cursor;
      const ptr = sel ? `${CYAN}▸${R}` : ' ';
      const box = on ? `${GREEN}[x]${R}` : `${GRAY}[ ]${R}`;
      const loc = findWidgetLocation(cfg, w);
      const colBadge = formatColorBadge(cfg.widgetColors?.[w], theme, t);
      out.push(
        `  ${ptr} ${box} ${sel ? WHITE + B : ''}${w.padEnd(12)}${R} ${DIM}${GRAY}(${loc.padEnd(4)})${R}  ${colBadge}`,
      );
    }
    out.push('');
    out.push(`${GRAY}  ${t.widgetsHelp}${R}`);
  }

  if (statusMsg) {
    out.push(`  ${GREEN}${statusMsg}${R}`);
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
    cursor: 0,
    page: 'main',
    statusMsg: '',
  };
  if (!state.cfg.widgetColors) state.cfg.widgetColors = {};
  if (!state.cfg.widgetOptions) state.cfg.widgetOptions = { ...DEFAULT_WIDGET_OPTIONS };
  ensureEditableRows(state.cfg);

  const MAIN_ITEMS = 15;
  let resizeTimer = null;

  const draw = () => {
    const cols = process.stdout.columns || 120;
    const rowsCap = Math.max(12, (process.stdout.rows || 40) - 1);
    const allLines = renderTuiFrame(state, cols).split('\n');
    let lines = allLines;
    if (allLines.length > rowsCap) {
      // Preserve header+preview (top 8 lines) and footer help bar (bottom 2 lines), windowing the middle around cursor
      const head = allLines.slice(0, 8);
      const footCount = state.statusMsg ? 3 : 2;
      const foot = allLines.slice(-footCount);
      const bodyAll = allLines.slice(8, -footCount);
      const budget = Math.max(3, rowsCap - head.length - foot.length);
      const selIdx = Math.max(0, bodyAll.findIndex((l) => l.includes('▸')));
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
      switch (state.cursor) {
        case 0: {
          const nextPreset = cycle(VALID_PRESETS, cfg.preset, dir);
          state.cfg = applyPreset(cfg, nextPreset);
          break;
        }
        case 1:
          cfg.theme = cycle(VALID_THEMES, cfg.theme, dir);
          break;
        case 2:
          cfg.barStyle = cycle(VALID_BAR_STYLES, cfg.barStyle, dir);
          break;
        case 3:
          cfg.separator = cycle(VALID_SEPARATORS, cfg.separator, dir);
          break;
        case 4:
          cfg.styleMode = cycle(VALID_STYLE_MODES, cfg.styleMode, dir);
          break;
        case 5: {
          cfg.layout = cycle(VALID_LAYOUTS, cfg.layout, dir);
          if (cfg.layout === 'two-line' && (!Array.isArray(cfg.rows) || cfg.rows.length < 2)) {
            cfg.rows = buildDefaultTwoLineRows(cfg.leftWidgets, cfg.rightWidgets);
          }
          break;
        }
        case 6:
          cfg.quotaMode = cycle(VALID_QUOTA_MODES, cfg.quotaMode, dir);
          break;
        case 7:
          cfg.language = cycle(VALID_LANGUAGES, cfg.language, dir);
          break;
        case 8: {
          const curK = getTitlePresetKey(cfg.titleTemplate);
          const nextK = cycle(TITLE_KEYS, curK, dir);
          cfg.titleTemplate = TITLE_PRESETS[nextK];
          break;
        }
        case 9:
          cfg.widgetOptions.costScope = cycle(VALID_COST_SCOPES, cfg.widgetOptions.costScope || 'session+today', dir);
          break;
        case 10:
          cfg.widgetOptions.vcsDirty = cfg.widgetOptions.vcsDirty === false;
          break;
        case 11:
          cfg.widgetOptions.vcsPathStyle = cycle(VALID_VCS_PATH_STYLES, cfg.widgetOptions.vcsPathStyle || 'name', dir);
          break;
        case 12:
          cfg.widgetOptions.globalBold = !cfg.widgetOptions.globalBold;
          break;
        case 13:
          state.page = 'layout';
          state.cursor = 0;
          break;
        case 14:
          state.page = 'widgets';
          state.cursor = 0;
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
        if (key === '\x1b[A' || key === 'k') {
          state.cursor = (state.cursor - 1 + MAIN_ITEMS) % MAIN_ITEMS;
        } else if (key === '\x1b[B' || key === 'j') {
          state.cursor = (state.cursor + 1) % MAIN_ITEMS;
        } else if (key === '\x1b[D' || key === 'h') {
          applyMainChange(-1);
        } else if (key === '\x1b[C' || key === 'l' || key === ' ' || key === '\r') {
          applyMainChange(1);
        } else if (key === 'v' || key === 'V') {
          state.page = 'layout';
          state.cursor = 0;
        } else if (key === 'w' || key === 'W') {
          state.page = 'widgets';
          state.cursor = 0;
        }
      } else if (state.page === 'layout') {
        const slots = flattenLayoutSlots(state.cfg);
        state.cursor = Math.max(0, Math.min(slots.length - 1, state.cursor));
        const curSlot = slots[state.cursor];

        if (key === '\x1b' || key === 'b' || key === 'B') {
          state.page = 'main';
          state.cursor = 13;
        } else if (key === '\x1b[A' || key === 'k') {
          state.cursor = (state.cursor - 1 + slots.length) % slots.length;
        } else if (key === '\x1b[B' || key === 'j') {
          state.cursor = (state.cursor + 1) % slots.length;
        } else if (curSlot && (key === '[' || key === '\x1b[1;2A')) {
          const updated = reorderLayoutItem(state.cfg, curSlot, -1);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.cursor = idx;
        } else if (curSlot && (key === ']' || key === '\x1b[1;2B')) {
          const updated = reorderLayoutItem(state.cfg, curSlot, 1);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.cursor = idx;
        } else if (curSlot && (key === '\t' || key === '\x1b[D' || key === '\x1b[C')) {
          const updated = moveLayoutItemSide(state.cfg, curSlot);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.cursor = idx;
        } else if (curSlot && (key === '1' || key === '2' || key === '3')) {
          const updated = moveLayoutItemRow(state.cfg, curSlot, Number(key) - 1);
          const nextSlots = flattenLayoutSlots(state.cfg);
          const idx = nextSlots.findIndex(
            (s) => s.rowIdx === updated.rowIdx && s.side === updated.side && s.idx === updated.idx,
          );
          if (idx >= 0) state.cursor = idx;
        } else if (key === 'a' || key === 'A') {
          const added = addNextUnusedWidget(state.cfg, curSlot?.rowIdx ?? 0, curSlot?.side ?? 'right');
          if (added) {
            const nextSlots = flattenLayoutSlots(state.cfg);
            const idx = nextSlots.findIndex((s) => s.widget === added);
            if (idx >= 0) state.cursor = idx;
          }
        } else if (curSlot && (key === 'd' || key === 'D' || key === '\x7f' || key === '\b')) {
          removeLayoutItem(state.cfg, curSlot);
          const nextSlots = flattenLayoutSlots(state.cfg);
          state.cursor = Math.max(0, Math.min(nextSlots.length - 1, state.cursor));
        } else if (curSlot && (key === 'c' || key === 'C')) {
          cycleWidgetColor(curSlot.widget);
        } else if (curSlot && (key === ' ' || key === '\r')) {
          state.cfg.widgets[curSlot.widget] = state.cfg.widgets[curSlot.widget] === false;
        }
        state.statusMsg = '';
      } else {
        if (key === '\x1b' || key === 'b' || key === 'B') {
          state.page = 'main';
          state.cursor = 14;
        } else if (key === 'v' || key === 'V') {
          state.page = 'layout';
          state.cursor = 0;
        } else if (key === '\x1b[A' || key === 'k') {
          state.cursor = (state.cursor - 1 + ALL_WIDGETS.length) % ALL_WIDGETS.length;
        } else if (key === '\x1b[B' || key === 'j') {
          state.cursor = (state.cursor + 1) % ALL_WIDGETS.length;
        } else if (key === ' ' || key === '\r') {
          const w = ALL_WIDGETS[state.cursor];
          state.cfg.widgets[w] = state.cfg.widgets[w] === false;
          // Auto-add to row 1 right if enabling a widget not present in any row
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
          cycleWidgetColor(ALL_WIDGETS[state.cursor]);
          state.statusMsg = '';
        }
      }

      draw();
    };

    process.stdin.on('data', onData);
  });
}
