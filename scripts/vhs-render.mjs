#!/usr/bin/env node
// Pure scene printer executed inside a real `vhs` (ttyd + xterm.js) PTY session.
// Emits 100% live ANSI output from `renderStatusLine()`, `renderTitle()`, and `renderTuiFrame()`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyPreset, DEFAULT_CONFIG } from '../src/config.mjs';
import { STATUS_I18N } from '../src/i18n.mjs';
import { computeStatsFromDataset, renderStatsDashboard } from '../src/stats.mjs';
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

// 100% synthetic anonymized dataset for `stats` showcases (ZERO personal usage/titles/spend).
function makeSyntheticStats(nowMs) {
  const DAY = 86400_000;
  const HR = 3600_000;
  const MIN = 60_000;
  const events = [];
  const toolCounts = { read: 412, edit: 318, run: 244, tool: 68, find: 42 };

  // Deterministic pseudo-random helper so captures are 100% reproducible across runs.
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const conversations = [];
  const dayColdRates = [0.08, 0.16, 0.48, 0.54, 0.42, 0.18, 0.11, 0.05];
  // 1) Rich daytime/evening background activity (one conversation per block so no fake overnight warm 1h+ jumps).
  let bgId = 0;
  for (let d = 0; d < 14; d++) {
    const dayStart = nowMs - (14 - d) * DAY;
    const activeHours = d % 7 >= 5 ? [14, 15, 16, 17, 18, 20, 21] : [9, 10, 11, 13, 14, 15, 16, 17, 19, 20, 21, 22];
    for (const h of activeHours) {
      const evs = [];
      const nTurns = 3 + Math.floor(rand() * 4);
      let t = dayStart + h * HR + 60_000;
      for (let k = 0; k < nTurns; k++) {
        t += 40_000;
        const ctx = 380_000 + Math.floor(rand() * 240_000);
        const cacheRead = Math.floor(ctx * 0.96);
        const model = k % 3 === 0 ? 'gemini-4-neon-high' : 'gemini-4-helium-xhigh';
        evs.push({ tsMs: Math.round(t), model, inUncached: ctx - cacheRead, cacheRead, outTok: 1200 + Math.floor(rand() * 1400) });
      }
      bgId++;
      conversations.push({
        fullId: `demo-bg-${bgId}`,
        id: `bg${String(bgId).padStart(6, '0')}`,
        source: 'cli',
        mtimeMs: nowMs,
        signature: `bg${bgId}`,
        events: evs,
        toolCounts: bgId === 1 ? toolCounts : {},
        altIds: [`demo-bg-${bgId}`],
      });
    }
  }
  // 2) Exact 3–30m cold-rate series across the last 8 days (one session per day so no overnight warm 1h+ jumps).
  for (let d = 0; d < dayColdRates.length; d++) {
    const dayStart = nowMs - (dayColdRates.length - d) * DAY;
    const totalPairs = 24;
    const coldRate = dayColdRates[d];
    const dayGapEvs = [];
    let t = dayStart + 1 * HR;
    for (let i = 0; i < totalPairs; i++) {
      const gap = i % 4 === 0 ? 4 * MIN : i % 4 === 1 ? 8 * MIN : i % 4 === 2 ? 12 * MIN : 18 * MIN;
      const gapBoost = i % 4 === 0 ? 0.55 : i % 4 === 1 ? 0.85 : i % 4 === 2 ? 1.0 : 1.65;
      dayGapEvs.push({ tsMs: Math.round(t), model: 'gemini-4-helium-xhigh', inUncached: 12_000, cacheRead: 310_000, outTok: 900 });
      t += gap;
      const cold = rand() < Math.min(0.95, coldRate * gapBoost);
      dayGapEvs.push({
        tsMs: Math.round(t),
        model: 'gemini-4-helium-xhigh',
        inUncached: cold ? 305_000 : 12_000,
        cacheRead: cold ? 15_000 : 310_000,
        outTok: 1000,
      });
      t += 2 * MIN;
    }
    conversations.push({
      fullId: `demo-gap-${d}`,
      id: `gp00000${d}`,
      source: 'cli',
      mtimeMs: nowMs,
      signature: `gp${d}`,
      events: dayGapEvs,
      toolCounts: {},
      altIds: [`demo-gap-${d}`],
    });
  }
  // 3) Dedicated isolated long-gap sessions (separate session per pair so only the exact gap is measured).
  const longGaps = [
    [2 * MIN, 20, 1],
    [45 * MIN, 12, 5],
    [95 * MIN, 12, 11],
  ];
  let gt = nowMs - 22 * DAY;
  longGaps.forEach(([gap, count, coldCnt], gi) => {
    for (let k = 0; k < count; k++) {
      const start = gt + k * (gap + 5 * HR);
      const cold = k < coldCnt;
      conversations.push({
        fullId: `demo-lg-${gi}-${k}`,
        id: `lg${gi}${String(k).padStart(5, '0')}`,
        source: 'cli',
        mtimeMs: nowMs,
        signature: `lg${gi}-${k}`,
        events: [
          { tsMs: Math.round(start), model: 'gemini-4-helium-xhigh', inUncached: 12_000, cacheRead: 310_000, outTok: 900 },
          {
            tsMs: Math.round(start + gap),
            model: 'gemini-4-helium-xhigh',
            inUncached: cold ? 305_000 : 12_000,
            cacheRead: cold ? 15_000 : 310_000,
            outTok: 1000,
          },
        ],
        toolCounts: {},
        altIds: [`demo-lg-${gi}-${k}`],
      });
    }
  });
  // 4) Add Claude Opus + Hydrogen variety + one >100% compact overshoot
  const extraEvents = [];
  for (let i = 0; i < 16; i++) {
    extraEvents.push({ tsMs: nowMs - (i + 1) * 5 * HR, model: i % 2 === 0 ? 'claude-opus-5-5-high' : 'gemini-4-hydrogen-low', inUncached: 14_000, cacheRead: 190_000, outTok: 1600 });
  }
  extraEvents.push({ tsMs: nowMs - 2 * HR, model: 'gemini-4-helium-xhigh', inUncached: 12_000, cacheRead: 782_000, outTok: 1100 });
  conversations.push(
    { fullId: 'demo-0004-66778899', id: 'demo0004', source: 'cli', mtimeMs: nowMs, signature: 's4', events: extraEvents, toolCounts: {}, altIds: ['demo-0004-66778899'] },
  );

  // Align synthetic `facts` with realistic variable drops over the last 30h (`~$0.52` 5h / `~$2.11` 7d)
  const r5 = nowMs + 3.5 * HR;
  const rW = nowMs + 5 * DAY;
  const facts = [];
  const stepDrops = [0.012, 0.025, 0.018, 0.032, 0.014, 0.028, 0.011, 0.030, 0.015, 0.024, 0.016, 0.021, 0.013, 0.020];
  let rem5 = 0.94;
  let remW = 0.88;
  for (let i = 0; i < 14; i++) {
    const ts = nowMs - (14 - i) * 2.1 * HR;
    rem5 = Math.max(0.18, Number((rem5 - stepDrops[i] * 0.65).toFixed(4)));
    remW = Math.max(0.50, Number((remW - stepDrops[i] * 0.16).toFixed(4)));
    facts.push([Math.round(ts), 'demo0001', 'g', 'Ultra', rem5, r5, remW, rW, 1, i % 4 === 0 ? 2 : 0, 0, 320, 94]);
  }
  const dataset = {
    loadedAtMs: nowMs,
    conversations,
    quotaEnv: {
      store: {
        'gemini-5h': { lastRem: rem5, lastResetAtMs: r5 },
        'gemini-weekly': { lastRem: remW, lastResetAtMs: rW },
      },
      lastFacts: { demo0001: facts[facts.length - 1] },
    },
    facts,
  };
  return computeStatsFromDataset(dataset, { nowMs, days: 90, timeZone: 'UTC' });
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
  // Showcase v0.2.0 cold-cache USD loss (`COLD! -$1.84`), silent refill badge (`↑+8%`), and turns-to-compact (`~4t`/`~4轮`)
  const coldSc = makeScene(0);
  coldSc.payload.agent_state = 'tool_use';
  coldSc.payload.context_window = {
    total_input_tokens: 610_000,
    context_window_size: 1_048_576,
    used_percentage: 78,
    current_usage: { input_tokens: 590_000, cache_read_input_tokens: 20_000, output_tokens: 600 },
  };
  coldSc.store['gemini-weekly'] = {
    ...coldSc.store['gemini-weekly'],
    lastRefill: { ts: now - 120_000, deltaPct: 8 },
  };

  // Seed a tiny temp transcript so `~4t` / `~4轮` renders 100% live via `readTranscriptTelemetry()`
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-vhs-ctx-'));
  const tPath = path.join(tmpDir, 'transcript.jsonl');
  const ctxLines = [520_000, 560_000, 600_000, 640_000].map((c, idx) =>
    JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: new Date(now - (4 - idx) * 60_000).toISOString(), input_tokens: 15_000, cache_read_tokens: c - 15_000, output_tokens: 600 }),
  );
  fs.writeFileSync(tPath, ctxLines.join('\n') + '\n', 'utf8');
  const hudSc = makeScene(0);
  hudSc.payload.transcript_path = tPath;
  hudSc.payload.conversation_id = 'vhs-ctx-demo-001';
  hudSc.payload.context_window = {
    total_input_tokens: 640_000,
    context_window_size: 1_048_576,
    used_percentage: 81,
    current_usage: { input_tokens: 15_000, cache_read_input_tokens: 625_000, output_tokens: 600 },
  };
  hudSc.store['gemini-weekly'] = {
    ...hudSc.store['gemini-weekly'],
    lastRefill: { ts: now - 120_000, deltaPct: 8 },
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
  pillCfg.layout = 'custom';
  pillCfg.rows = [{ left: ['state', 'model', 'vcs'], right: ['context', 'cache', 'quota'] }];
  const hudCfg = applyPreset({ ...DEFAULT_CONFIG, language: lang }, 'hud-2line');
  hudCfg.styleMode = 'pill';
  hudCfg.theme = 'tokyo-night';
  hudCfg.caps = null;

  out += '\n';
  out += section('CLEAN', CYAN, 'tokyo-night · plain · 1-line auto', renderStatusLine({ ...sc.payload, terminal_width: width }, cleanCfg, now, structuredClone(sc.store)));
  out += section('POWERLINE', PURPLE, 'catppuccin · powerline arrows', renderStatusLine({ ...sc.payload, terminal_width: width }, plCfg, now, structuredClone(sc.store)));
  out += section('BLOCKS', GOLD, 'catppuccin · 0-font solid blocks', renderStatusLine({ ...sc.payload, terminal_width: width }, blocksCfg, now, structuredClone(sc.store)));
  out += section('PILL', BLUE, `colorblind · ${STATUS_I18N[lang]?.cacheCold || 'COLD!'} -$USD loss · ↑+8% refill`, renderStatusLine({ ...coldSc.payload, terminal_width: width }, pillCfg, now, structuredClone(coldSc.store)));
  out += section('HUD-2LINE + PILL', GREEN, 'tokyo-night · turns-to-compact · ↑+8% refill', renderStatusLine({ ...hudSc.payload, terminal_width: width }, hudCfg, now, structuredClone(hudSc.store)));
  fs.rmSync(tmpDir, { recursive: true, force: true });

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
} else if (scene === 'stats-cache' || scene === 'stats-rhythm') {
  const stats = makeSyntheticStats(now);
  const tab = scene === 'stats-cache' ? 1 : 2;
  const width = Math.max(98, Math.min(116, cols - 4));
  out += renderStatsDashboard(stats, {
    width,
    height: rows,
    tab,
    lang,
    themeId: 'tokyo-night',
    planPriceUsd: 100,
    interactive: true,
  }).trimEnd();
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
