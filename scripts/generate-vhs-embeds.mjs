#!/usr/bin/env node
// Captures real `vhs` 1-line terminal PNG strips into a temp dir and invokes `generate-svgs.mjs`
// to embed them verbatim (base64 <image>) inside `banner.svg` and `quota-engine.svg`.
// Zero fake status-bar text anywhere in ANY SVG!
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VALID_LANGUAGES } from '../src/i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RENDERER = path.join(ROOT, 'scripts', 'vhs-render.mjs').replaceAll('\\', '/');
const SVG_GEN = path.join(ROOT, 'scripts', 'generate-svgs.mjs');

function makeTheme(bg) {
  return JSON.stringify({
    name: 'Strip',
    black: '#15161e',
    red: '#f7768e',
    green: '#9ece6a',
    yellow: '#e0af68',
    blue: '#7aa2f7',
    magenta: '#bb9af7',
    cyan: '#7dcfff',
    white: '#a9b1d6',
    brightBlack: '#414868',
    brightRed: '#f7768e',
    brightGreen: '#9ece6a',
    brightYellow: '#e0af68',
    brightBlue: '#7aa2f7',
    brightMagenta: '#bb9af7',
    brightCyan: '#7dcfff',
    brightWhite: '#c0caf5',
    background: bg,
    foreground: '#c0caf5',
    selectionBackground: '#283457',
    cursor: bg,
  });
}

function findBrowser() {
  if (process.env.ROD_BROWSER && fs.existsSync(process.env.ROD_BROWSER)) return process.env.ROD_BROWSER;
  return (
    [
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ].find((p) => fs.existsSync(p)) || ''
  );
}

function runVhs(tapeContent, env) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-vhse-'));
  const tp = path.join(tmp, 'run.tape');
  fs.writeFileSync(tp, tapeContent, 'utf8');
  const res = spawnSync('vhs', [tp], { env, encoding: 'utf8' });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (res.status !== 0) throw new Error(`vhs failed: ${res.stderr || res.stdout}`);
}

function main() {
  const args = process.argv.slice(2);
  let targets = VALID_LANGUAGES;
  const idx = args.indexOf('--lang');
  if (idx >= 0 && args[idx + 1]) {
    targets = args[idx + 1].split(',').map((s) => s.trim()).filter(Boolean);
  }

  const embedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-embed-'));
  const browser = findBrowser();
  const env = { ...process.env, COLORTERM: 'truecolor' };
  delete env.NO_COLOR;
  if (browser) env.ROD_BROWSER = browser;
  const shell = process.platform === 'win32' ? 'pwsh' : 'bash';

  try {
    for (const lang of targets) {
      const langDir = path.join(embedDir, lang);
      fs.mkdirSync(langDir, { recursive: true });
      const bOut = path.join(langDir, 'banner-strip.png').replaceAll('\\', '/');
      const rOut = path.join(langDir, 'quota-rate.png').replaceAll('\\', '/');
      const hOut = path.join(langDir, 'quota-hybrid.png').replaceAll('\\', '/');
      const eOut = path.join(langDir, 'quota-eta.png').replaceAll('\\', '/');

      // 1) Banner 1-line real clean HUD strip (matching inner box bg #0d0f18)
      runVhs(
        [
          `Set Shell "${shell}"`,
          `Set FontFamily "JetBrainsMono Nerd Font Mono"`,
          `Set FontSize 14`,
          `Set Width 1140`,
          `Set Height 46`,
          `Set Padding 10`,
          `Set LineHeight 1.1`,
          `Set CursorBlink false`,
          `Set Theme ${makeTheme('#0d0f18')}`,
          `Hide`,
          `Type "node ${RENDERER} --lang ${lang} --scene banner-strip --hold 4000"`,
          `Enter`,
          `Sleep 1.1s`,
          `Show`,
          `Sleep 0.25s`,
          `Screenshot "${bOut}"`,
          ``,
        ].join('\n'),
        env,
      );

      // 2) Single VHS session cycles rate -> hybrid -> eta strips (matching card bg #141827)
      runVhs(
        [
          `Set Shell "${shell}"`,
          `Set FontFamily "JetBrainsMono Nerd Font Mono"`,
          `Set FontSize 14`,
          `Set Width 580`,
          `Set Height 42`,
          `Set Padding 8`,
          `Set LineHeight 1.1`,
          `Set CursorBlink false`,
          `Set Theme ${makeTheme('#141827')}`,
          `Hide`,
          `Type "node ${RENDERER} --lang ${lang} --scene quota-cycle --cycle-quota"`,
          `Enter`,
          `Sleep 1.1s`,
          `Show`,
          `Sleep 0.25s`,
          `Screenshot "${rOut}"`,
          `Sleep 1.8s`,
          `Screenshot "${hOut}"`,
          `Sleep 1.8s`,
          `Screenshot "${eOut}"`,
          ``,
        ].join('\n'),
        env,
      );

      console.log(`[embed] ${lang} strips captured`);
    }

    const genArgs = [SVG_GEN, '--embed-dir', embedDir];
    if (idx >= 0 && args[idx + 1]) genArgs.push('--lang', targets.join(','));
    const g = spawnSync(process.execPath, genArgs, { stdio: 'inherit' });
    if (g.status !== 0) process.exit(g.status || 1);
  } finally {
    fs.rmSync(embedDir, { recursive: true, force: true });
  }
}

main();
