import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPreset, DEFAULT_CONFIG, TITLE_PRESETS } from '../src/config.mjs';
import { displayWidth, renderStatusLine, stripAnsi } from '../src/statusline.mjs';
import { VALID_BAR_STYLES, VALID_PRESETS, VALID_THEMES } from '../src/themes.mjs';
import { renderTitle } from '../src/title.mjs';
import { createPreviewScenes, renderTuiFrame } from '../src/tui.mjs';

const now = new Date('2026-12-15T14:00:00').getTime();
const curHour = Math.floor(now / 3600_000);

function makeStore(rate5hPerHr = 10, rateDayPct = 12) {
  return {
    _meta: { planTier: 'Ultra', sessions: {}, modelStats: {}, kappa: { gemini: 4.5 } },
    'gemini-5h': {
      v: 6,
      lastTs: now - 5_000,
      lastActiveTs: now - 5_000,
      sessionStartTs: now - 20 * 60_000,
      autoStartTs: null,
      avgSessionSec: 2.5 * 3600,
      lastKEff: 1,
      consecutiveCacheMisses: 0,
      lastRem: 0.77,
      lastResetAtMs: now + 3 * 3600_000,
      lastState: 'active',
      lastModelKey: 'neon-high',
      fastBurn: (rate5hPerHr / 100) * (10 / 60),
      fastSec: 600,
      medBurn: (rate5hPerHr / 100) * (45 / 60),
      medSec: 2700,
      pendingSec: 0,
      totalActiveSec: 3600,
      totalBurn: 0.15,
      histRate: null,
      hedgeW: [0.25, 0.45, 0.3],
      evalTs: now - 30_000,
      evalRem: 0.77,
      evalPreds: null,
      lastDeltaBurn: 0,
      censored: false,
    },
    'gemini-weekly': {
      v: 6,
      lastTs: now - 5_000,
      firstTrackedMs: now - 96 * 3600_000,
      lastRem: 0.57,
      lastResetAtMs: now + 3 * 86400_000,
      hourly: [
        [curHour - 72, rateDayPct / 100],
        [curHour - 48, rateDayPct / 100],
        [curHour - 24, rateDayPct / 100],
        [curHour - 4, rateDayPct / 100],
      ],
      histRate: rateDayPct / 100 / 86400,
      hedgeW: [0.25, 0.45, 0.3],
      cusumPos: 0,
      cusumNeg: 0,
      regimeBoostUntil: 0,
      evalQueue: [],
      evalHour: curHour,
      evalRem: 0.57,
      censored: false,
    },
  };
}

const samplePayload = {
  model: { display_name: 'Gemini 4 Neon (High)' },
  workspace: { current_dir: 'D:\\code\\agy-statusline' },
  context_window: { total_input_tokens: 189000, context_window_size: 1048576, used_percentage: 24 },
  quota: {
    'gemini-5h': { remaining_fraction: 0.77, reset_in_seconds: 2 * 3600 + 39 * 60 },
    'gemini-weekly': { remaining_fraction: 0.57, reset_in_seconds: 3 * 86400 + 7 * 3600 },
  },
  agent_state: 'idle',
  cycle_mode: 'auto',
  terminal_width: 135,
};

test('statusline: renders all 3 quota modes distinctly (zh & en)', () => {
  const outRate = stripAnsi(renderStatusLine(samplePayload, { ...DEFAULT_CONFIG, quotaMode: 'rate', language: 'zh' }, now, makeStore(8, 12)));
  const outEta = stripAnsi(renderStatusLine(samplePayload, { ...DEFAULT_CONFIG, quotaMode: 'eta', language: 'zh' }, now, makeStore(8, 12)));
  const outEtaEn = stripAnsi(renderStatusLine(samplePayload, { ...DEFAULT_CONFIG, quotaMode: 'eta', language: 'en' }, now, makeStore(8, 12)));
  const outHybridSafe = stripAnsi(renderStatusLine(samplePayload, { ...DEFAULT_CONFIG, quotaMode: 'hybrid', language: 'en' }, now, makeStore(8, 12)));

  assert.match(outRate, /%\/h/);
  assert.match(outRate, /%\/d/);
  assert.doesNotMatch(outRate, /~/);

  assert.match(outEta, /~.*完/);
  assert.doesNotMatch(outEta, /%\/h/);

  assert.match(outEtaEn, /● READY/);
  assert.match(outEtaEn, /7d /);
  assert.match(outEtaEn, /~.* left/);

  // Hybrid when safe looks calm like rate mode
  assert.match(outHybridSafe, /%\/h/);
  assert.match(outHybridSafe, /7d /);
  assert.doesNotMatch(outHybridSafe, /!~/);

  // Hybrid when tight shows !~ETA warning
  const tightPayload = {
    ...samplePayload,
    quota: {
      'gemini-5h': { remaining_fraction: 0.35, reset_in_seconds: 3 * 3600 },
      'gemini-weekly': { remaining_fraction: 0.25, reset_in_seconds: 3 * 86400 },
    },
  };
  const tightStore = makeStore(35, 25);
  tightStore['gemini-5h'].lastRem = 0.35;
  tightStore['gemini-weekly'].lastRem = 0.25;
  const outHybridWarn = stripAnsi(renderStatusLine(tightPayload, { ...DEFAULT_CONFIG, quotaMode: 'hybrid' }, now, tightStore));
  assert.match(outHybridWarn, /!~/);
});

test('statusline: responsive layout never exceeds terminal width across 72..150 cols', () => {
  for (const mode of ['rate', 'eta', 'hybrid']) {
    for (const cols of [72, 84, 96, 108, 120, 135, 150]) {
      const out = renderStatusLine(
        { ...samplePayload, terminal_width: cols, pending_input_count: 1 },
        { ...DEFAULT_CONFIG, quotaMode: mode },
        now,
        makeStore(12, 14),
      );
      const lines = out.trimEnd().split('\n');
      assert.ok(lines.length === 1 || lines.length === 2, `Expected 1 or 2 lines at cols=${cols}`);
      for (const line of lines) {
        assert.ok(displayWidth(line) <= cols - 2, `Overflow at mode=${mode} cols=${cols}: width=${displayWidth(line)}`);
      }
    }
  }
});

test('statusline: fixed-width state across all agent states (zh and en)', () => {
  for (const lang of ['zh', 'en']) {
    const widths = new Set();
    for (const st of ['idle', 'working', 'tool_use', 'thinking', 'reviewing', 'error']) {
      const out = stripAnsi(
        renderStatusLine({ ...samplePayload, agent_state: st, terminal_width: 140 }, { ...DEFAULT_CONFIG, language: lang }, now, makeStore()),
      );
      const firstSeg = out.trim().split(' · ')[0];
      widths.add(displayWidth(firstSeg));
    }
    assert.equal(widths.size, 1, `All states in lang=${lang} should share identical display width`);
  }
});

test('title: formats emoji states, templates, and truncates long titles', () => {
  assert.equal(
    renderTitle({ workspace: { current_dir: 'D:\\code\\agy-statusline' }, conversation_title: 'Fix bug', agent_state: 'idle' }, { language: 'zh', titleTemplate: TITLE_PRESETS.default }).trim(),
    '🟢 agy-statusline · Fix bug',
  );
  assert.equal(
    renderTitle({ workspace: { current_dir: 'D:\\code\\agy-statusline' }, tool_confirmation_pending: true }, { language: 'zh', titleTemplate: TITLE_PRESETS.default }).trim(),
    '⚠️ 确认! agy-statusline',
  );
  assert.equal(
    renderTitle({ workspace: { current_dir: 'D:\\code\\agy-statusline' }, tool_confirmation_pending: true }, { language: 'en', titleTemplate: TITLE_PRESETS.default }).trim(),
    '⚠️ Confirm! agy-statusline',
  );
  assert.equal(
    renderTitle(
      { workspace: { current_dir: 'D:\\code\\agy-statusline' }, conversation_title: 'Auth', context_window: { used_percentage: 42 }, agent_state: 'working' },
      { language: 'en', titleTemplate: TITLE_PRESETS.telemetry },
    ).trim(),
    '⚡ agy-statusline (42%) · Auth',
  );
});

test('statusline: all 5 presets, 7 themes, 6 bars, and Antigravity-native widgets render cleanly', () => {
  const richPayload = {
    ...samplePayload,
    agent: { name: 'reviewer' },
    vim: { mode: 'INSERT' },
    sandbox: { enabled: true },
    artifact_count: 3,
    cost: { total_usd: 1.42, subagent_usd: 0.25 },
    subagents: [{ name: 'research', status: 'running' }, { name: 'test', status: 'running' }],
    context_window: {
      total_input_tokens: 500000,
      context_window_size: 1048576,
      used_percentage: 64,
      current_usage: { input_tokens: 460000, cache_read_input_tokens: 40000, output_tokens: 500 },
    },
    terminal_width: 140,
  };

  // Cold-cache alert + cost + vim + artifacts + agent + custom static widget
  const cfgRich = {
    ...DEFAULT_CONFIG,
    language: 'en',
    widgets: { ...DEFAULT_CONFIG.widgets, cost: true },
    customWidgets: [{ label: 'env', text: 'prod', color: 'warn' }],
  };
  const outRich = stripAnsi(renderStatusLine(richPayload, cfgRich, now, makeStore()));
  assert.match(outRich, /COLD!/);
  assert.match(outRich, /@reviewer/);
  assert.match(outRich, /INS/);
  assert.match(outRich, /\$1\.42/);
  assert.match(outRich, /env:prod/);

  for (const preset of VALID_PRESETS) {
    const out = stripAnsi(renderStatusLine(richPayload, applyPreset({ ...DEFAULT_CONFIG, language: 'en' }, preset), now, makeStore()));
    assert.ok(out.trim().length > 10, `Preset ${preset} rendered empty`);
  }
  for (const theme of VALID_THEMES) {
    const out = renderStatusLine(richPayload, { ...DEFAULT_CONFIG, theme, language: 'en' }, now, makeStore());
    assert.ok(out.includes('\x1b['), `Theme ${theme} should emit ANSI color sequences`);
  }
  for (const barStyle of VALID_BAR_STYLES) {
    const out = stripAnsi(renderStatusLine(richPayload, { ...DEFAULT_CONFIG, barStyle, language: 'en' }, now, makeStore()));
    assert.ok(out.includes('64%'), `Bar style ${barStyle} should keep percentage`);
  }
});

test('tui: renders live preview frame cleanly for both main and widgets pages', () => {
  const scenes = createPreviewScenes(now);
  const mainFrame = stripAnsi(renderTuiFrame({ cfg: { ...DEFAULT_CONFIG, language: 'en' }, scenes, sceneIdx: 2, cursor: 0, page: 'main', statusMsg: '' }));
  const widgetFrame = stripAnsi(renderTuiFrame({ cfg: { ...DEFAULT_CONFIG, language: 'en' }, scenes, sceneIdx: 0, cursor: 1, page: 'widgets', statusMsg: '' }));
  assert.match(mainFrame, /Interactive Configurator/);
  assert.match(mainFrame, /Preset/);
  assert.match(widgetFrame, /Widgets/);
  assert.match(widgetFrame, /\[x\]/);
});

test('cost-estimator: falls back to local list-price estimate (~$X.XX) when agy omits data.cost', () => {
  const noCostPayload = {
    ...samplePayload,
    cost: undefined,
    context_window: {
      total_input_tokens: 189000,
      context_window_size: 1048576,
      used_percentage: 24,
      current_usage: { input_tokens: 100000, cache_read_input_tokens: 200000, output_tokens: 2000 },
    },
  };
  const out = stripAnsi(
    renderStatusLine(noCostPayload, { ...DEFAULT_CONFIG, language: 'en', widgets: { ...DEFAULT_CONFIG.widgets, cost: true } }, now, makeStore()),
  );
  assert.match(out, /~\$\d+\.\d{2}/);
});
