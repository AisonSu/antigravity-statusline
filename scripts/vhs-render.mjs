#!/usr/bin/env node
// Pure scene printer executed inside a real `vhs` (ttyd + xterm.js) PTY session.
// Emits 100% live ANSI output from `renderStatusLine()`, `renderTitle()`, and `renderTuiFrame()`.
import { applyPreset, DEFAULT_CONFIG } from '../src/config.mjs';
import { STATUS_I18N } from '../src/i18n.mjs';
import { renderStatusLine, displayWidth } from '../src/statusline.mjs';
import { B, DIM, R } from '../src/themes.mjs';
import { renderTitle } from '../src/title.mjs';
import { createPreviewScenes, renderTuiFrame } from '../src/tui.mjs';

const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const lang = getArg('--lang', 'en');
const scene = getArg('--scene', 'tui');
const holdMs = Number(getArg('--hold', '4000'));
const cycleQuota = args.includes('--cycle-quota');
const now = Date.UTC(2026, 11, 20, 14, 0, 0);
const cols = process.stdout.columns || 126;
const rows = process.stdout.rows || 34;

function makeScene(idx = 0) {
  const sc = createPreviewScenes(now)[idx];
  sc.payload.workspace = { current_dir: 'D:/demo/my-workspace' };
  return sc;
}

const CYAN = '\x1b[38;2;125;207;255m';
const PURPLE = '\x1b[38;2;187;154;247m';
const GREEN = '\x1b[38;2;158;206;106m';
const GOLD = '\x1b[38;2;224;175;104m';
const BLUE = '\x1b[38;2;86;180;233m';
const MUTED = '\x1b[38;2;86;95;137m';

let out = '\x1b[?25l\x1b[2J\x1b[H';

if (scene === 'tui') {
  const sc = makeScene(0);
  const cfg = applyPreset({ ...DEFAULT_CONFIG, language: lang, quotaMode: 'hybrid' }, 'hud-2line');
  cfg.styleMode = 'pill';
  cfg.theme = 'tokyo-night';
  cfg.caps = null; // default pad · 0-font
  out += renderTuiFrame({ cfg, scenes: [sc], sceneIdx: 0, page: 'main', cursor: 2 }, cols, rows);
} else if (scene === 'themes') {
  const sc = makeScene(0);
  const coldSc = makeScene(0);
  coldSc.payload.agent_state = 'tool_use';
  coldSc.payload.context_window = {
    ...coldSc.payload.context_window,
    current_usage: { input_tokens: 180_000, cache_read_input_tokens: 9_000, output_tokens: 450 },
  };
  const width = Math.min(cols, 126);

  const section = (label, col, desc, rendered) =>
    `  ${col}${B}${label}${R}  ${MUTED}${desc}${R}\n${rendered.trimEnd()}\n\n`;

  const cleanCfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'clean');
  const plCfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'powerline');
  const blocksCfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'blocks');
  const pillCfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'capsule');
  pillCfg.styleMode = 'pill';
  pillCfg.theme = 'colorblind';
  pillCfg.caps = null;
  const hudCfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'hud-2line');
  hudCfg.styleMode = 'pill';
  hudCfg.theme = 'tokyo-night';
  hudCfg.caps = null;

  out += '\n';
  out += section('CLEAN', CYAN, 'tokyo-night · plain · 1-line auto', renderStatusLine({ ...sc.payload, terminal_width: width }, cleanCfg, now, structuredClone(sc.store)));
  out += section('POWERLINE', PURPLE, 'catppuccin · powerline arrows', renderStatusLine({ ...sc.payload, terminal_width: width }, plCfg, now, structuredClone(sc.store)));
  out += section('BLOCKS', GOLD, 'catppuccin · 0-font solid blocks', renderStatusLine({ ...sc.payload, terminal_width: width }, blocksCfg, now, structuredClone(sc.store)));
  out += section('PILL', BLUE, `colorblind (Okabe-Ito) · pad · 0-font · ${STATUS_I18N[lang]?.cacheCold || 'COLD!'}`, renderStatusLine({ ...coldSc.payload, terminal_width: width }, pillCfg, now, structuredClone(coldSc.store)));
  out += section('HUD-2LINE + PILL', GREEN, 'tokyo-night · Row 1 bg-cells · Row 2 plain', renderStatusLine({ ...sc.payload, terminal_width: width }, hudCfg, now, structuredClone(sc.store)));

  const tCfg = { ...DEFAULT_CONFIG, language: lang, titleTemplate: '{icon} {dir} ({ctx}) · {title}' };
  const t1 = renderTitle({ ...sc.payload, agent_state: 'idle', conversation_title: 'API' }, tCfg).trimEnd();
  const t2 = renderTitle({ ...sc.payload, tool_confirmation_pending: true, conversation_title: 'RM' }, tCfg).trimEnd();
  const t3 = renderTitle({ ...sc.payload, agent_state: 'working', conversation_title: 'TUI' }, tCfg).trimEnd();
  const t4 = renderTitle({ ...sc.payload, agent_state: 'error', conversation_title: 'Build' }, tCfg).trimEnd();
  const padDw = (s, w) => `${s}${' '.repeat(Math.max(0, w - displayWidth(s)))}`;
  const colW = Math.max(displayWidth(t1), displayWidth(t3)) + 3;
  out += `  ${GOLD}${B}TAB TITLES${R}  ${MUTED}renderTitle()${R}\n`;
  out += `  ${DIM}│${R} ${padDw(t1, colW)}${DIM}│${R} ${t2}\n`;
  out += `  ${DIM}│${R} ${padDw(t3, colW)}${DIM}│${R} ${t4}\n`;
} else if (scene === 'adaptive') {
  const sc = makeScene(0);
  const cfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'clean');
  const widths = [
    { w: Math.min(cols, 126), label: `${Math.min(cols, 126)} col`, note: 'Single-line flex' },
    { w: 100, label: '100 col', note: 'Auto 2-row (full model)' },
    { w: 76, label: '76 col', note: 'Narrow split · auto 2-row' },
  ];
  out += '\n';
  for (const item of widths) {
    out += `  ${CYAN}${B}${item.label}${R}  ${MUTED}${item.note}${R}\n`;
    out += `  ${MUTED}${'─'.repeat(Math.max(10, item.w - 2))}${R}\n`;
    out += renderStatusLine({ ...sc.payload, terminal_width: item.w }, cfg, now, structuredClone(sc.store)).trimEnd() + '\n\n';
  }
  const sDict = STATUS_I18N[lang] || STATUS_I18N.en;
  out += `  ${GREEN}${B}STATE SLOT (0px JITTER)${R}  ${MUTED}symmetric 1ch capsule + exterior slot padding${R}\n`;
  const capCfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'capsule');
  capCfg.styleMode = 'capsule';
  capCfg.theme = 'tokyo-night';
  capCfg.caps = ['[', ']'];
  for (const st of ['idle', 'working', 'tool_use', 'error']) {
    const p = { ...sc.payload, agent_state: st, terminal_width: Math.min(cols, 120) };
    const line = renderStatusLine(p, capCfg, now, structuredClone(sc.store)).trimEnd();
    out += `${line}\n`;
  }
  out += `  ${MUTED}(${Object.values(sDict.states).slice(0, 6).join(' · ')})${R}\n`;
} else if (scene === 'banner-strip') {
  const sc = makeScene(0);
  const cfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'clean');
  const width = Math.min(cols, 126);
  out += renderStatusLine({ ...sc.payload, terminal_width: width }, cfg, now, structuredClone(sc.store)).trimEnd();
} else if (scene === 'quota-cycle') {
  const buildQuotaLine = (mode) => {
    const isTight = mode === 'hybrid';
    const sc = makeScene(isTight ? 1 : 0);
    const cfg = {
      ...DEFAULT_CONFIG,
      language: lang,
      theme: 'tokyo-night',
      styleMode: 'plain',
      quotaMode: mode,
      layout: 'custom',
      indent: 0,
      rows: [{ left: ['quota'], right: [] }],
    };
    return `\x1b[2J\x1b[H${renderStatusLine({ ...sc.payload, terminal_width: 80 }, cfg, now, structuredClone(sc.store)).trimEnd()}`;
  };
  process.stdout.write('\x1b[?25l' + buildQuotaLine('rate'));
  if (cycleQuota) {
    setTimeout(() => process.stdout.write(buildQuotaLine('hybrid')), 1800);
    setTimeout(() => process.stdout.write(buildQuotaLine('eta')), 3600);
    setTimeout(() => process.exit(0), 6000);
  }
  out = '';
}

if (out) process.stdout.write(out);
// Hold PTY open quietly without returning to shell prompt while VHS captures Screenshot.
if (!cycleQuota && holdMs > 0) setTimeout(() => process.exit(0), holdMs);
