#!/usr/bin/env node
import { applyPreset, DEFAULT_CONFIG } from './config.mjs';
import { renderStatusLine, stripAnsi } from './statusline.mjs';
import { VALID_BAR_STYLES, VALID_PRESETS } from './themes.mjs';
import { createPreviewScenes, renderTuiFrame } from './tui.mjs';

const args = process.argv.slice(2);
const lang = args.some((a) => a === 'en' || a === '--en') ? 'en' : 'zh';
const showPresets = args.includes('--presets') || args.includes('--all');
const showTui = args.includes('--tui') || args.includes('--all');
const now = Date.now();
const scenes = createPreviewScenes(now);

if (!showPresets && !showTui) {
  for (const mode of ['rate', 'eta', 'hybrid']) {
    console.log(`\n==================== Quota Mode: ${mode} (${lang}) ====================`);
    for (const sc of [scenes[0], scenes[1], scenes[3]]) {
      const cfg = { ...DEFAULT_CONFIG, quotaMode: mode, language: lang };
      const out = renderStatusLine({ ...sc.payload, terminal_width: sc.cols }, cfg, now, structuredClone(sc.store));
      console.log(`[${sc.name}]`);
      console.log(stripAnsi(out).trimEnd());
    }
  }
}

if (showPresets) {
  console.log(`\n==================== 5 Presets (${lang}) ====================`);
  const sc = scenes[2]; // Swarm + Vim + Artifacts + Cost
  for (const preset of VALID_PRESETS) {
    const cfg = { ...applyPreset({ ...DEFAULT_CONFIG, language: lang }, preset), widgets: { ...DEFAULT_CONFIG.widgets, cost: true } };
    const out = renderStatusLine({ ...sc.payload, terminal_width: 126 }, cfg, now, structuredClone(sc.store));
    console.log(`[Preset: ${preset} | theme=${cfg.theme} | bar=${cfg.barStyle} | style=${cfg.styleMode}]`);
    console.log(stripAnsi(out).trimEnd());
  }

  console.log(`\n==================== 6 Progress Bar Styles ====================`);
  for (const barStyle of VALID_BAR_STYLES) {
    const cfg = { ...DEFAULT_CONFIG, barStyle, language: lang };
    const out = renderStatusLine({ ...scenes[0].payload, terminal_width: 126 }, cfg, now, structuredClone(scenes[0].store));
    console.log(`[bar=${barStyle.padEnd(7)}] ${stripAnsi(out).trim()}`);
  }
}

if (showTui) {
  console.log(`\n==================== Interactive TUI Frame Preview ====================`);
  const frame = renderTuiFrame({
    cfg: { ...DEFAULT_CONFIG, language: lang },
    scenes,
    sceneIdx: 2,
    cursor: 0,
    page: 'main',
    statusMsg: '',
  });
  console.log(stripAnsi(frame));
}
