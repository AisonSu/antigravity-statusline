#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { DEFAULT_AGY_DIR, DEFAULT_CONFIG_FILE, loadConfig } from './config.mjs';
import { ENGINE_ID, readFacts, resolveLogPaths } from './fact-log.mjs';
import { renderStatusLine, stripAnsi } from './statusline.mjs';
import { B, R } from './themes.mjs';
import { createPreviewScenes } from './tui.mjs';

const GREEN = '\x1b[92m';
const YELLOW = '\x1b[93m';
const RED = '\x1b[91m';
const CYAN = '\x1b[96m';
const GRAY = '\x1b[90m';

export function runDoctorChecks() {
  const results = [];
  const ok = (name, detail) => results.push({ level: 'ok', name, detail });
  const warn = (name, detail) => results.push({ level: 'warn', name, detail });
  const fail = (name, detail) => results.push({ level: 'fail', name, detail });

  // 1. Node.js version
  const major = Number(process.versions.node.split('.')[0]);
  if (major >= 18) ok('Node.js', `v${process.versions.node} (>= 18)`);
  else fail('Node.js', `v${process.versions.node} (requires >= 18)`);

  // 2. Config file
  const cfgExists = fs.existsSync(DEFAULT_CONFIG_FILE);
  const cfg = loadConfig(DEFAULT_CONFIG_FILE);
  const enabledCount = Object.values(cfg.widgets || {}).filter((v) => v !== false).length;
  if (cfgExists) {
    ok(
      'Config',
      `${DEFAULT_CONFIG_FILE} (preset=${cfg.preset}, theme=${cfg.theme}, layout=${cfg.layout}, lang=${cfg.language}, rows=${cfg.rows.length}, widgets=${enabledCount})`,
    );
  } else {
    warn('Config', `Using built-in defaults (run \`npm run config\` to save ${DEFAULT_CONFIG_FILE})`);
  }

  // 3. Antigravity settings.json
  const settingsPath = path.join(DEFAULT_AGY_DIR, 'settings.json');
  if (!fs.existsSync(settingsPath)) {
    warn('agy settings.json', `Not found at ${settingsPath} — run \`npm run config\` to install`);
  } else {
    try {
      const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      const slCmd = settings.statusLine?.command || '';
      const slEnabled = settings.statusLine?.enabled !== false;
      if (!slCmd) {
        warn('statusLine hook', 'Not configured in settings.json — run `npm run config`');
      } else if (process.platform === 'win32' && /^node\s+"[^"\s]+"/.test(slCmd)) {
        fail('statusLine hook', `Windows cmd /c quote hazard in "${slCmd}" — re-run \`node src/setup.mjs\` to fix`);
      } else if (!slEnabled) {
        warn('statusLine hook', `Configured (${slCmd}) but disabled — run \`/statusline enable\` in agy`);
      } else {
        ok('statusLine hook', `${slCmd}`);
      }

      const titleCmd = settings.title?.command || '';
      if (titleCmd && settings.title?.enabled !== false) {
        ok('title hook', titleCmd);
      } else {
        warn('title hook', 'Not enabled (optional — run `npm run config` to enable dynamic tab titles)');
      }

      if (Array.isArray(settings.usageIndicators) && settings.usageIndicators.includes('context')) {
        warn('usageIndicators', 'Still contains "context" (may show duplicate ctx on divider)');
      } else {
        ok('usageIndicators', 'Clean (no duplicate context indicator)');
      }
    } catch (err) {
      fail('agy settings.json', `Invalid JSON: ${err.message}`);
    }
  }

  // 4. Compaction override & Terminal capabilities
  const compactOverride = process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE;
  ok('Compaction ceiling', compactOverride ? `AGY_CLI_AUTO_COMPACT_OVERRIDE=${compactOverride}` : 'Server default (auto-detected from payload)');

  const colorTerm = process.env.COLORTERM || '';
  const hasTrueColor = /truecolor|24bit/i.test(colorTerm) || Boolean(process.env.WT_SESSION) || Boolean(process.env.TERM_PROGRAM);
  if (hasTrueColor) {
    ok('Terminal color', `TrueColor likely supported (cols=${process.stdout.columns || 'non-TTY'})`);
  } else {
    warn('Terminal color', `COLORTERM unset; if colors look flat, try --theme ansi`);
  }

  // 5. Quota Fact Log & Disposable View health
  const { logFile, viewFile } = resolveLogPaths(cfg.rateStateFile);
  if (fs.existsSync(logFile)) {
    const sizeKb = (fs.statSync(logFile).size / 1024).toFixed(1);
    const facts = readFacts(logFile, 0);
    let viewTag = 'missing';
    let viewHealthy = false;
    if (fs.existsSync(viewFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(viewFile, 'utf8'));
        viewTag = parsed?.engineId || 'unknown';
        viewHealthy = viewTag === ENGINE_ID;
      } catch {
        viewTag = 'corrupt';
      }
    }
    if (viewHealthy) {
      ok('Quota fact log', `${facts.length} facts (${sizeKb} KiB), view engine=${viewTag}`);
    } else {
      warn('Quota fact log', `${facts.length} facts (${sizeKb} KiB), view=${viewTag} (expected ${ENGINE_ID}) — run \`npx antigravity-statusline replay\``);
    }
  } else {
    warn('Quota fact log', `Not initialized yet (${logFile}) — created on first live agy render`);
  }

  // 6. Live render benchmark
  const scene = createPreviewScenes()[0];
  const t0 = performance.now();
  const rendered = renderStatusLine({ ...scene.payload, terminal_width: 120 }, cfg, Date.now(), structuredClone(scene.store));
  const elapsedMs = performance.now() - t0;
  const plainLines = stripAnsi(rendered).trimEnd().split('\n');
  if (plainLines.length > 0 && plainLines[0].trim().length > 0) {
    ok('Render smoke test', `${elapsedMs.toFixed(1)}ms (${plainLines.length} row${plainLines.length > 1 ? 's' : ''})`);
  } else {
    fail('Render smoke test', 'Rendered empty output');
  }

  return { results, rendered };
}

export function printDoctorReport() {
  const { results, rendered } = runDoctorChecks();
  console.log(`\n${CYAN}${B}antigravity-statusline doctor${R}\n`);
  let hasFail = false;
  for (const r of results) {
    const icon = r.level === 'ok' ? `${GREEN}✔${R}` : r.level === 'warn' ? `${YELLOW}⚠${R}` : `${RED}✖${R}`;
    if (r.level === 'fail') hasFail = true;
    console.log(`  ${icon} ${B}${r.name.padEnd(20)}${R} ${r.detail}`);
  }
  console.log(`\n${GRAY}  Live render sample (120 col):${R}`);
  console.log(rendered);
  return hasFail ? 1 : 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  process.exitCode = printDoctorReport();
}
