#!/usr/bin/env node
// Unified CLI entry point for `npx antigravity-statusline` and direct command usage.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.mjs';
import { printDoctorReport } from '../src/doctor.mjs';
import { replayLogToView } from '../src/fact-log.mjs';
import { runStatusLineCli } from '../src/statusline.mjs';

const BIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(BIN_DIR, '..');
const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith('-') ? args[0].toLowerCase() : '';

function forwardScript(relPath, extraArgs = []) {
  const res = spawnSync(process.execPath, [path.join(ROOT_DIR, relPath), ...extraArgs], {
    stdio: 'inherit',
  });
  process.exit(res.status ?? 0);
}

if (cmd === 'doctor') {
  process.exit(printDoctorReport());
} else if (cmd === 'config' || cmd === 'setup') {
  forwardScript('src/setup.mjs', args.slice(1));
} else if (cmd === 'update') {
  forwardScript('src/update.mjs', args.slice(1));
} else if (cmd === 'replay') {
  const cfg = loadConfig();
  const res = replayLogToView(cfg.rateStateFile);
  console.log(
    `Replayed ${res.factCount} raw facts -> ${res.viewFile} (engine=${res.engineId}, ${res.elapsedMs}ms)`,
  );
} else if (cmd === 'stats') {
  forwardScript('src/stats.mjs', args.slice(1));
} else if (cmd === 'preview') {
  forwardScript('src/preview.mjs', args.length > 1 ? args.slice(1) : ['--all']);
} else if (cmd === 'benchmark') {
  forwardScript('benchmarks/benchmark.mjs', args.slice(1));
} else if (cmd === 'title') {
  forwardScript('src/title.mjs', args.slice(1));
} else if (cmd === 'render') {
  await runStatusLineCli(args.slice(1));
} else if (args.includes('-h') || args.includes('--help')) {
  console.log(`antigravity-statusline — Adaptive Terminal HUD & Smart Quota Pace Engine for Google Antigravity CLI

Usage:
  antigravity-statusline                  Open interactive live-preview TUI (or render when stdin is piped)
  antigravity-statusline render [--json]  Render ANSI status line or headless JSON telemetry from stdin
  antigravity-statusline config [flags]   Open TUI or apply CLI setup flags (--preset, --theme, --mode, ...)
  antigravity-statusline update [flags]   Check or update installed runtime without overwriting user config
  antigravity-statusline replay           Rebuild disposable quota view cleanly from quota-log.jsonl
  antigravity-statusline stats [flags]    Show local agy usage, dual-pool quotas, heatmap & 24h circadian rhythm
  antigravity-statusline doctor           Run environment, settings.json, and render latency diagnostics
  antigravity-statusline preview [flags]  Preview presets, themes, bars, and TUI frames
  antigravity-statusline benchmark        Run 30-day head-to-head quota rate benchmarks (--synthetic supported)
  antigravity-statusline title            Render dynamic terminal title from stdin JSON`);
} else if (!process.stdin.isTTY || args.includes('--json')) {
  // Fast path when invoked by agy with piped stdin JSON, or headless `--json`
  await runStatusLineCli(args);
} else {
  // Interactive terminal with no subcommand -> launch setup / live TUI configurator
  forwardScript('src/setup.mjs', args);
}
