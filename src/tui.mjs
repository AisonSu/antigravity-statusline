// Zero-dependency interactive live-preview TUI configurator for agy-statusline.
import { ALL_WIDGETS, applyPreset, DEFAULT_CONFIG, TITLE_PRESETS, VALID_LANGUAGES, VALID_LAYOUTS, VALID_QUOTA_MODES, VALID_STYLE_MODES } from './config.mjs';
import { displayWidth, renderStatusLine } from './statusline.mjs';
import { B, DIM, R, THEMES, VALID_BAR_STYLES, VALID_PRESETS, VALID_SEPARATORS, VALID_THEMES } from './themes.mjs';
import { renderTitle } from './title.mjs';

const CYAN = '\x1b[96m';
const GREEN = '\x1b[92m';
const YELLOW = '\x1b[93m';
const GRAY = '\x1b[90m';
const WHITE = '\x1b[97m';

const TITLE_KEYS = Object.keys(TITLE_PRESETS);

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
        cost: { total_usd: 0.42, subagent_usd: 0 },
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
        cost: { total_usd: 2.85, subagent_usd: 0.45 },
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
        cost: { total_usd: 1.24, subagent_usd: 0.62 },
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

export function renderTuiFrame(state, termCols = process.stdout.columns || 120) {
  const { cfg, scenes, sceneIdx, cursor, page, statusMsg } = state;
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
  out.push(`${CYAN}${B}  agy-statusline · Interactive Configurator${R}  ${GRAY}(0-dependency live TUI)${R}`);
  out.push(`${GRAY}  ${'─'.repeat(hrWidth)}${R}`);
  out.push(`${GRAY}  Preview Scene [p]: ${WHITE}${sc.name}${R}   ${GRAY}Tab Title:${R} ${WHITE}${previewTitle}${R}`);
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
      { key: 'preset', label: 'Preset', val: `${cfg.preset} (${VALID_PRESETS.join(' | ')})` },
      { key: 'theme', label: 'Theme', val: `${cfg.theme} — ${THEMES[cfg.theme]?.name || cfg.theme}` },
      { key: 'barStyle', label: 'Progress Bar', val: `${cfg.barStyle} (${VALID_BAR_STYLES.join(' | ')})` },
      { key: 'separator', label: 'Separator', val: `${cfg.separator} (${VALID_SEPARATORS.join(' | ')})` },
      { key: 'styleMode', label: 'Style Mode', val: `${cfg.styleMode} (${VALID_STYLE_MODES.join(' | ')})` },
      { key: 'layout', label: 'Layout', val: `${cfg.layout} (${VALID_LAYOUTS.join(' | ')})` },
      { key: 'quotaMode', label: 'Quota Mode', val: `${cfg.quotaMode} (${VALID_QUOTA_MODES.join(' | ')})` },
      { key: 'language', label: 'Language', val: `${cfg.language} (${VALID_LANGUAGES.join(' | ')})` },
      { key: 'titlePreset', label: 'Title Template', val: `${getTitlePresetKey(cfg.titleTemplate)} → ${cfg.titleTemplate}` },
      { key: 'widgets', label: 'Widgets...', val: `Press Enter / w to toggle ${ALL_WIDGETS.length} widgets` },
    ];
    for (let i = 0; i < rows.length; i++) {
      const sel = i === cursor;
      const ptr = sel ? `${CYAN}▸${R}` : ' ';
      const lbl = sel ? `${WHITE}${B}${rows[i].label.padEnd(16)}${R}` : `${GRAY}${rows[i].label.padEnd(16)}${R}`;
      const val = sel ? `${YELLOW}${rows[i].val}${R}` : `${WHITE}${rows[i].val}${R}`;
      out.push(`  ${ptr} ${lbl} ${val}`);
    }
    out.push('');
    out.push(`${GRAY}  [↑/↓] Move  [←/→/Space] Change  [w] Widgets  [p] Scene  [s] Save & Install  [r] Reset  [q] Quit${R}`);
  } else {
    out.push(`  ${YELLOW}${B}Widgets (Space to toggle, Esc / b to go back)${R}`);
    for (let i = 0; i < ALL_WIDGETS.length; i++) {
      const w = ALL_WIDGETS[i];
      const on = cfg.widgets?.[w] !== false;
      const sel = i === cursor;
      const ptr = sel ? `${CYAN}▸${R}` : ' ';
      const box = on ? `${GREEN}[x]${R}` : `${GRAY}[ ]${R}`;
      const side = cfg.leftWidgets.includes(w) ? 'left' : 'right';
      out.push(`  ${ptr} ${box} ${sel ? WHITE + B : ''}${w.padEnd(12)}${R} ${DIM}${GRAY}(${side})${R}`);
    }
    out.push('');
    out.push(`${GRAY}  [↑/↓] Move  [Space/Enter] Toggle  [p] Scene  [s] Save & Install  [b/Esc] Back  [q] Quit${R}`);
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

  const MAIN_ITEMS = 10;

  const draw = () => {
    process.stdout.write('\x1b[2J\x1b[H\x1b[?25l');
    process.stdout.write(`${renderTuiFrame(state, process.stdout.columns || 120)}\n`);
  };

  const cleanup = () => {
    process.stdout.off('resize', draw);
    try {
      process.stdin.setRawMode(false);
    } catch {
      // Ignore
    }
    process.stdin.pause();
    process.stdout.write('\x1b[?25h\n');
  };

  return new Promise((resolve) => {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdout.on('resize', draw);
    draw();

    const applyMainChange = (dir) => {
      const { cfg } = state;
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
        case 5:
          cfg.layout = cycle(VALID_LAYOUTS, cfg.layout, dir);
          break;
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
          state.page = 'widgets';
          state.cursor = 0;
          break;
      }
      state.statusMsg = '';
    };

    const onData = (key) => {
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
        state.statusMsg = msg || 'Saved & installed! Press q to exit.';
        draw();
        return;
      }

      if (key === 'r' || key === 'R') {
        state.cfg = structuredClone(DEFAULT_CONFIG);
        state.statusMsg = 'Reset to defaults (press s to save).';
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
        } else if (key === 'w' || key === 'W') {
          state.page = 'widgets';
          state.cursor = 0;
        }
      } else {
        if (key === '\x1b' || key === 'b' || key === 'B') {
          state.page = 'main';
          state.cursor = 9;
        } else if (key === '\x1b[A' || key === 'k') {
          state.cursor = (state.cursor - 1 + ALL_WIDGETS.length) % ALL_WIDGETS.length;
        } else if (key === '\x1b[B' || key === 'j') {
          state.cursor = (state.cursor + 1) % ALL_WIDGETS.length;
        } else if (key === ' ' || key === '\r') {
          const w = ALL_WIDGETS[state.cursor];
          state.cfg.widgets[w] = state.cfg.widgets[w] === false;
          state.statusMsg = '';
        }
      }

      draw();
    };

    process.stdin.on('data', onData);
  });
}
