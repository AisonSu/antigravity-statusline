import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { applyPreset, DEFAULT_CONFIG, TITLE_PRESETS } from '../src/config.mjs';
import { runDoctorChecks } from '../src/doctor.mjs';
import { loadPlugins, loadUserThemes } from '../src/plugins.mjs';
import { isEphemeralCachePath } from '../src/setup.mjs';
import { displayWidth, renderStatusLine, renderStatusLineJson, stripAnsi } from '../src/statusline.mjs';
import { VALID_BAR_STYLES, VALID_PRESETS, VALID_THEMES } from '../src/themes.mjs';
import { renderTitle } from '../src/title.mjs';
import {
  addNextUnusedWidget,
  createPreviewScenes,
  flattenLayoutSlots,
  moveLayoutItemRow,
  moveLayoutItemSide,
  removeLayoutItem,
  renderTuiFrame,
  reorderLayoutItem,
} from '../src/tui.mjs';

const now = new Date('2026-12-15T14:00:00').getTime();
const curHour = Math.floor(now / 3600_000);

function makeStore(rate5hPerHr = 10, rateDayPct = 12) {
  return {
    _meta: { planTier: 'Ultra', sessions: {}, kappa: { gemini: 4.5 } },
    'gemini-5h': {
      v: 7,
      lastTs: now - 5_000,
      lastActiveTs: now - 5_000,
      sessionStartTs: now - 20 * 60_000,
      autoStartTs: null,
      avgSessionSec: 2.5 * 3600,
      lastKEff: 1,
      consecutiveCacheMisses: 0,
      lastRem: 0.77,
      lastResetAtMs: now + 3 * 3600_000,
      pendingUp: null,
      lastState: 'active',
      fastBurn: (rate5hPerHr / 100) * (10 / 60),
      fastSec: 600,
      medBurn: (rate5hPerHr / 100) * (45 / 60),
      medSec: 2700,
      pendingSec: 0,
      totalActiveSec: 3600,
      totalBurn: 0.15,
      hedgeW: [0.25, 0.45, 0.3],
      evalTs: now - 30_000,
      evalRem: 0.77,
      evalPreds: null,
      censored: false,
    },
    'gemini-weekly': {
      v: 7,
      lastTs: now - 5_000,
      firstTrackedMs: now - 96 * 3600_000,
      lastRem: 0.57,
      lastResetAtMs: now + 3 * 86400_000,
      pendingUp: null,
      hourly: [
        [curHour - 72, rateDayPct / 100],
        [curHour - 48, rateDayPct / 100],
        [curHour - 24, rateDayPct / 100],
        [curHour - 4, rateDayPct / 100],
      ],
      priorRate: rateDayPct / 100 / 24,
      cycBurn: (rateDayPct / 100) * 3,
      cycPhi: 72,
      lastPhiH: curHour,
      hasBurned: true,
      censored: false,
    },
  };
}

const sampleDir = path.resolve('code', 'agy-statusline');
const samplePayload = {
  model: { display_name: 'Gemini 4 Neon (High)' },
  workspace: { current_dir: sampleDir },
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

  assert.match(outEta, /可用 ~.*d|可用 ~.*h/);
  assert.doesNotMatch(outEta, /%\/h/);

  assert.match(outEtaEn, /● Ready/);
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
    renderTitle({ workspace: { current_dir: sampleDir }, conversation_title: 'Fix bug', agent_state: 'idle' }, { language: 'zh', titleTemplate: TITLE_PRESETS.default }).trim(),
    '🟢 agy-statusline · Fix bug',
  );
  assert.equal(
    renderTitle({ workspace: { current_dir: sampleDir }, tool_confirmation_pending: true }, { language: 'zh', titleTemplate: TITLE_PRESETS.default }).trim(),
    '⚠️ 确认! agy-statusline',
  );
  assert.equal(
    renderTitle({ workspace: { current_dir: sampleDir }, tool_confirmation_pending: true }, { language: 'en', titleTemplate: TITLE_PRESETS.default }).trim(),
    '⚠️ Allow! agy-statusline',
  );
  assert.equal(
    renderTitle(
      { workspace: { current_dir: sampleDir }, conversation_title: 'Auth', context_window: { used_percentage: 42 }, agent_state: 'working' },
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

test('statusline: custom 3-row layout, inline text, per-widget hex colors, and new telemetry widgets', () => {
  const customCfg = {
    ...DEFAULT_CONFIG,
    layout: 'custom',
    language: 'zh',
    rows: [
      { left: ['state', 'model', 'text:PROD'], right: ['vcs', 'activity'] },
      { left: ['context', 'cache'], right: ['quota', 'cost'] },
      { left: ['duration'], right: ['clock'] },
    ],
    widgets: { ...DEFAULT_CONFIG.widgets, cost: true, activity: true, duration: true, clock: true },
    widgetColors: { model: '#ff79c6', 'text:PROD': 'danger' },
    widgetOptions: { costScope: 'all', vcsDirty: true, vcsPathStyle: 'parent', globalBold: false },
  };
  const repoSubdir = path.join(process.cwd(), 'src');
  const expectedParentDir = `${path.basename(process.cwd())}/src`;
  const payload = {
    ...samplePayload,
    workspace: { current_dir: repoSubdir },
    cost: { total_usd: 12.4, today_usd: 68.5, month_usd: 1460, estimated: true },
    activity: { edit: 6, run: 4 },
    session_duration_sec: 42 * 60,
    git_dirty: { dirty: true, modified: 2, untracked: 1, ahead: 1, behind: 0 },
    terminal_width: 120,
  };
  const raw = renderStatusLine(payload, customCfg, now, makeStore());
  const plain = stripAnsi(raw);
  const lines = plain.trimEnd().split('\n');
  assert.equal(lines.length, 3, 'Custom 3-row layout should render 3 lines');
  assert.ok(raw.includes('\x1b[38;2;255;121;198m'), 'Hex color override #ff79c6 should emit 24-bit ANSI');
  assert.match(lines[0], /PROD/);
  assert.ok(lines[0].includes(expectedParentDir), `Expected "${expectedParentDir}" in "${lines[0]}"`);
  assert.match(lines[0], /\*↑1/);
  assert.match(lines[0], /edit×6/);
  assert.match(lines[1], /~\$12\.4\(今日 \$68\.5·30d \$1\.5K\)/);
  assert.match(lines[2], /⏱\s*42m/);
  assert.match(lines[2], /\d{2}:\d{2}/);
});

test('statusline: shows active 5h reset countdown even when rounded pct is 100%', () => {
  const tickingPayload = {
    ...samplePayload,
    quota: {
      'gemini-5h': { remaining_fraction: 0.996, reset_in_seconds: 4 * 3600 + 34 * 60 },
      'gemini-weekly': { remaining_fraction: 0.99995, reset_in_seconds: 7 * 86400 },
    },
  };
  const store = makeStore(0, 0);
  store['gemini-5h'].lastRem = 0.996;
  store['gemini-5h'].fastBurn = 0;
  store['gemini-5h'].medBurn = 0;
  const out = stripAnsi(renderStatusLine(tickingPayload, { ...DEFAULT_CONFIG, language: 'zh' }, now, store));
  assert.match(out, /5h 100%\(4h34m\)/);
});

test('tui: bilingual 2-column split-pane (wide), 1-column fallback (narrow), and layout mutations', () => {
  const cfg = structuredClone({ ...DEFAULT_CONFIG, language: 'zh' });
  const scenes = createPreviewScenes(now);

  // Wide terminal (>= 104 cols) -> spacious borderless 2-column split-pane cockpit
  const mainZh = stripAnsi(renderTuiFrame({ cfg, scenes, sceneIdx: 0, cursor: 0, page: 'main', statusMsg: '' }, 122, 34));
  const layoutZh = stripAnsi(renderTuiFrame({ cfg, scenes, sceneIdx: 0, cursor: 0, page: 'layout', statusMsg: '' }, 122, 34));
  assert.match(mainZh, /交互式实时配置器/);
  assert.match(mainZh, /╭─+/);
  assert.match(mainZh, /配置项/);
  assert.match(mainZh, /可视化自由排版设计器 \[v\]/);
  assert.match(layoutZh, /第 1 行/);

  // Every 2-column body row should share exact identical display width
  const splitLines = layoutZh.split('\n');
  const ruleIdx = splitLines.findIndex((l) => l.includes('────') && l.includes('    '));
  assert.ok(ruleIdx > 0, 'Expected split-pane hairline divider row');
  const expectedWidth = displayWidth(splitLines[ruleIdx]);
  for (let i = ruleIdx + 1; i < ruleIdx + 11; i++) {
    assert.equal(displayWidth(splitLines[i]), expectedWidth, `Row ${i} width mismatch`);
  }

  // Narrow terminal (< 104 cols) -> graceful 1-column fallback
  const narrowLayoutZh = stripAnsi(renderTuiFrame({ cfg, scenes, sceneIdx: 0, cursor: 0, page: 'layout', statusMsg: '' }, 90, 34));
  assert.match(narrowLayoutZh, /可视化自由排版设计器/);

  // Reorder within Row 1 Left
  const slot0 = flattenLayoutSlots(cfg)[0];
  assert.equal(slot0.widget, 'state');
  const moved = reorderLayoutItem(cfg, slot0, 1);
  assert.equal(cfg.rows[0].left[1], 'state');

  // Move side Left -> Right
  const flipped = moveLayoutItemSide(cfg, moved);
  assert.equal(flipped.side, 'right');
  assert.ok(cfg.rows[0].right.includes('state'));

  // Move to Row 2 -> creates Row 2 and switches layout to custom
  const toRow2 = moveLayoutItemRow(cfg, flipped, 1);
  assert.equal(cfg.rows.length, 2);
  assert.equal(cfg.layout, 'custom');
  assert.ok(cfg.rows[1].right.includes('state'));

  // Add unused widget and remove it
  const added = addNextUnusedWidget(cfg, 1, 'left');
  assert.ok(added);
  removeLayoutItem(cfg, toRow2);
  assert.ok(!cfg.rows[1]?.right?.includes('state'));
});

test('styles: pill (shaded 24-bit cards + alert highlight), blocks (state-colored + semantic right), and powerline arrows', () => {
  const alertPayload = {
    ...samplePayload,
    agent_state: 'working',
    context_window: {
      total_input_tokens: 500000,
      context_window_size: 1048576,
      used_percentage: 64,
      current_usage: { input_tokens: 460000, cache_read_input_tokens: 40000, output_tokens: 500 },
    },
    terminal_width: 140,
  };

  // Pill mode (0 Nerd Font): emits 24-bit bg + crimson alertBg for COLD! on single-row pill layout
  const pillCfg = {
    ...applyPreset({ ...DEFAULT_CONFIG, language: 'en' }, 'capsule'),
    rows: [{ left: ['state', 'model', 'vcs'], right: ['context', 'cache', 'quota'] }],
  };
  const pillRaw = renderStatusLine({ ...alertPayload, terminal_width: 150 }, pillCfg, now, makeStore());
  assert.ok(pillRaw.includes('\x1b[48;2;28;36;54m'), 'Pill mode should emit dark surface 24-bit bg');
  assert.ok(pillRaw.includes('\x1b[48;2;74;30;18m'), 'Pill mode should emit crimson alertBg on COLD!');
  assert.match(stripAnsi(pillRaw), /COLD!/);

  // Blocks mode (0 Nerd Font): dynamic working state bg (cyan) + no Nerd Font arrows
  const blocksCfg = applyPreset({ ...DEFAULT_CONFIG, language: 'en' }, 'blocks');
  const blocksRaw = renderStatusLine({ ...alertPayload, terminal_width: 150 }, blocksCfg, now, makeStore());
  assert.ok(blocksRaw.includes('\x1b[48;2;137;220;235m'), 'Blocks mode should color working state segment cyan');
  assert.ok(!stripAnsi(blocksRaw).includes(''), 'Blocks mode must not emit Nerd Font arrows');

  // Powerline mode with slant arrows
  const plCfg = { ...applyPreset({ ...DEFAULT_CONFIG, language: 'en' }, 'powerline'), powerlineArrows: ['', ''] };
  const plRaw = renderStatusLine(alertPayload, plCfg, now, makeStore());
  assert.ok(stripAnsi(plRaw).includes(''), 'Powerline mode should emit configured slant arrow');

  // Multi-row background-filled styles automatically layer: Row 1 pills + Row 2 clean plain (0 vertical adhesion)
  const layeredCfg = {
    ...applyPreset({ ...DEFAULT_CONFIG, language: 'en' }, 'hud-2line'),
    styleMode: 'pill',
  };
  const layeredRawLines = renderStatusLine(alertPayload, layeredCfg, now, makeStore()).trimEnd().split('\n');
  assert.equal(layeredRawLines.length, 2, '2-row pill HUD should stay compact at 2 rows');
  assert.ok(layeredRawLines[0].includes('\x1b[48;2;'), 'Row 1 should render shaded pills');
  assert.ok(!layeredRawLines[1].includes('\x1b[48;2;'), 'Row 2 should automatically render clean plain without bg adhesion');
});

test('doctor: runs environment and live render smoke checks cleanly', () => {
  const { results, rendered } = runDoctorChecks();
  assert.ok(results.length >= 4);
  assert.ok(results.some((r) => r.name === 'Node.js' && r.level === 'ok'));
  assert.ok(results.some((r) => r.name === 'Render smoke test' && r.level === 'ok'));
  assert.ok(stripAnsi(rendered).trim().length > 10);
});

test('extensibility: loads JS plugins, fault-isolates broken widgets, custom JSON themes & glyphs', async () => {
  const loadedThemes = loadUserThemes(path.resolve('examples/themes'));
  assert.ok(loadedThemes.includes('dracula-pill'));

  const { widgets, loadedIds, errors } = await loadPlugins(
    { plugins: [path.resolve('examples/plugins/sys-info.mjs')], autoLoadPlugins: false },
    path.resolve('examples/plugins'),
  );
  assert.deepEqual(errors, []);
  assert.ok(loadedIds.includes('sys-info'));
  assert.ok(typeof widgets.mem?.render === 'function');

  // Inject a deliberately crashing widget to prove fault isolation
  widgets.broken = {
    id: 'broken',
    render() {
      throw new Error('boom');
    },
  };

  const cfg = {
    ...DEFAULT_CONFIG,
    theme: 'dracula-pill',
    styleMode: 'capsule',
    layout: 'custom',
    rows: [{ left: ['state', 'mem', 'broken'], right: ['context', 'branchGuard'] }],
  };
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-plugin-test-'));
  try {
    fs.mkdirSync(path.join(tmpRepo, '.git'), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, '.git', 'HEAD'), 'ref: refs/heads/main\n', 'utf8');
    const raw = renderStatusLine(
      { ...samplePayload, workspace: { current_dir: tmpRepo } },
      cfg,
      now,
      makeStore(),
      widgets,
    );
    const plain = stripAnsi(raw);
    assert.match(plain, /RAM \d+%/);
    assert.match(plain, /MAIN/);
    assert.match(plain, /\(● /); // custom caps ["(", ")"] from dracula-pill.json
    assert.match(plain, /▓|░/); // customBar from dracula-pill.json
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});

test('headless: renderStatusLineJson emits structured telemetry snapshot', () => {
  const snap = renderStatusLineJson(
    {
      ...samplePayload,
      cost: { total_usd: 4.2, today_usd: 15.5, estimated: true },
      activity: { edit: 3, run: 2 },
      session_duration_sec: 1200,
    },
    { ...DEFAULT_CONFIG, widgets: { ...DEFAULT_CONFIG.widgets, cost: true, activity: true, duration: true } },
    now,
    makeStore(10, 12),
  );
  assert.equal(snap.agent.state, 'idle');
  assert.equal(snap.context.usedPct, 24);
  assert.equal(snap.quota.fiveH.remainingPct, 77);
  assert.equal(snap.quota.weekly.remainingPct, 57);
  assert.ok(snap.quota.fiveH.ratePct > 0);
  assert.equal(snap.cost.total_usd, 4.2);
  assert.equal(snap.activity.edit, 3);
  assert.equal(snap.durationSec, 1200);
});

test('setup: detects ephemeral npx/dlx/bunx cache paths vs permanent local clones', () => {
  assert.equal(isEphemeralCachePath('C:\\Users\\foo\\AppData\\Local\\npm-cache\\_npx\\123\\node_modules\\agy-statusline\\src'), true);
  assert.equal(isEphemeralCachePath('/home/u/.npm/_npx/abc/node_modules/agy-statusline/src'), true);
  assert.equal(isEphemeralCachePath('D:\\code\\agy-statusline\\src'), false);
});

test('v0.2.0 HUD: cold-cache USD loss, silent refill badge, turns-to-compact, and circadian TZ alignment', async () => {
  // 1. Cold-cache USD loss badge when >= 80K context & < 25% hit
  const coldLossPayload = {
    ...samplePayload,
    terminal_width: 140,
    model: { id: 'gemini-4-neon', display_name: 'Gemini 4 Neon' },
    context_window: {
      total_input_tokens: 600_000,
      context_window_size: 1_048_576,
      used_percentage: 76,
      current_usage: { input_tokens: 580_000, cache_read_input_tokens: 20_000, output_tokens: 500 },
    },
  };
  const coldJson = renderStatusLineJson(coldLossPayload, { ...DEFAULT_CONFIG, language: 'zh' }, now, makeStore());
  assert.equal(coldJson.cache.cold, true);
  assert.ok(coldJson.cache.coldLossUsd > 1.0, `Expected coldLossUsd > $1, got ${coldJson.cache.coldLossUsd}`);
  const coldLine = stripAnsi(renderStatusLine(coldLossPayload, { ...DEFAULT_CONFIG, language: 'zh', styleMode: 'plain' }, now, makeStore()));
  assert.match(coldLine, /缓存冷! -\$\d/);

  // 2. Silent partial refill badge (`↑+X%`) from hysteresis-confirmed store jump
  const { evaluateQuotaRates, buildCircadianProfile } = await import('../src/rate-engine.mjs');
  const rstW = now + 5 * 86400_000;
  const store = {};
  const qIn = (rem) => ({ weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: rem, reset_time: new Date(rstW).toISOString() } } });
  evaluateQuotaRates(store, qIn(0.80), { sessionId: 'r1', agentState: 'working', timeZone: 'Asia/Shanghai' }, now - 300_000);
  evaluateQuotaRates(store, qIn(0.88), { sessionId: 'r1', agentState: 'working', timeZone: 'Asia/Shanghai' }, now - 180_000);
  evaluateQuotaRates(store, qIn(0.88), { sessionId: 'r1', agentState: 'working', timeZone: 'Asia/Shanghai' }, now - 100_000);
  const confirmed = evaluateQuotaRates(store, qIn(0.88), { sessionId: 'r1', agentState: 'working', timeZone: 'Asia/Shanghai' }, now - 10_000);
  assert.equal(confirmed.weekly.refillBadge?.deltaPct, 8);
  const refillLine = stripAnsi(
    renderStatusLine({ ...samplePayload, terminal_width: 140, quota: { 'gemini-weekly': { remaining_fraction: 0.88, reset_time: new Date(rstW).toISOString() } } }, { ...DEFAULT_CONFIG, language: 'zh', styleMode: 'plain' }, now, store),
  );
  assert.ok(refillLine.includes('↑+8%'), `Expected silent refill badge ↑+8%, got: ${refillLine}`);

  // 3. Circadian profile respects explicit timeZone shift (UTC-8 vs UTC+8)
  const hEpoch = Math.floor(Date.UTC(2026, 11, 20, 12, 0, 0) / 3600_000);
  const profLA = buildCircadianProfile([[hEpoch, 0.05]], null, 'America/Los_Angeles');
  const profSH = buildCircadianProfile([[hEpoch, 0.05]], null, 'Asia/Shanghai');
  assert.notDeepEqual(profLA, profSH);

  // 4. Context turns-to-compact estimate via incremental transcript tail
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-ctxvel-'));
  try {
    const tPath = path.join(tmpDir, 'transcript.jsonl');
    const lines = [500_000, 520_000, 540_000, 560_000].map((c, idx) =>
      JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: new Date(now - (4 - idx) * 60_000).toISOString(), input_tokens: 20_000, cache_read_tokens: c - 20_000, output_tokens: 500 }),
    );
    fs.writeFileSync(tPath, lines.join('\n') + '\n', 'utf8');
    const velPayload = {
      ...samplePayload,
      terminal_width: 140,
      transcript_path: tPath,
      conversation_id: 'ctxvel-test-001',
      context_window: { total_input_tokens: 560_000, context_window_size: 1_048_576, used_percentage: 71 },
    };
    const velLine = stripAnsi(renderStatusLine(velPayload, { ...DEFAULT_CONFIG, language: 'zh', styleMode: 'plain' }, now, makeStore()));
    assert.match(velLine, /~\d+轮/, `Expected turns-to-compact (~N轮), got: ${velLine}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
