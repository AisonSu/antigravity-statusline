#!/usr/bin/env node
// Captures 100% genuine terminal PNG screenshots using `vhs` (ttyd + xterm.js + real Nerd Font).
// Requires `vhs`, `ttyd`, and a Chromium/Edge browser (`ROD_BROWSER` auto-falls back to Edge on Windows).
//
// Usage:
//   node scripts/generate-vhs.mjs                # capture all 10 languages (30 real terminal PNGs)
//   node scripts/generate-vhs.mjs --lang en,ja   # capture specific languages
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VALID_LANGUAGES } from '../src/i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = path.join(ROOT, 'assets');
const RENDERER = path.join(ROOT, 'scripts', 'vhs-render.mjs').replaceAll('\\', '/');

const THEME_JSON = JSON.stringify({
  name: 'TokyoNight',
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
  background: '#0f111a',
  foreground: '#c0caf5',
  selectionBackground: '#283457',
  cursor: '#c0caf5',
});

function outputPathFor(lang, base) {
  if (lang === 'en') return path.join(ASSETS_DIR, `${base}.png`);
  if (lang === 'zh') return path.join(ASSETS_DIR, `${base}-zh.png`);
  return path.join(ASSETS_DIR, lang, `${base}.png`);
}

function findBrowser() {
  if (process.env.ROD_BROWSER && fs.existsSync(process.env.ROD_BROWSER)) return process.env.ROD_BROWSER;
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p)) || '';
}

function runTape(lang, scene, width, height, fontSize, outFile, browserPath) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const tapeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-vhs-'));
  const tapePath = path.join(tapeDir, `${lang}-${scene}.tape`);
  const posixOut = outFile.replaceAll('\\', '/');
  const shell = process.platform === 'win32' ? 'pwsh' : 'bash';
  const tape = [
    `Set Shell "${shell}"`,
    `Set FontFamily "JetBrainsMono Nerd Font Mono"`,
    `Set FontSize ${fontSize}`,
    `Set Width ${width}`,
    `Set Height ${height}`,
    `Set Padding 18`,
    `Set WindowBar Colorful`,
    `Set WindowBarSize 34`,
    `Set BorderRadius 12`,
    `Set LineHeight 1.18`,
    `Set CursorBlink false`,
    `Set Theme ${THEME_JSON}`,
    `Hide`,
    `Type "node ${RENDERER} --lang ${lang} --scene ${scene} --hold 5000"`,
    `Enter`,
    `Sleep 1.2s`,
    `Show`,
    `Sleep 0.3s`,
    `Screenshot "${posixOut}"`,
    ``,
  ].join('\n');
  fs.writeFileSync(tapePath, tape, 'utf8');

  const env = { ...process.env, COLORTERM: 'truecolor' };
  delete env.NO_COLOR;
  if (browserPath) env.ROD_BROWSER = browserPath;

  const res = spawnSync('vhs', [tapePath], { env, encoding: 'utf8' });
  fs.rmSync(tapeDir, { recursive: true, force: true });
  if (res.status !== 0) {
    throw new Error(`vhs failed for ${lang}/${scene}: ${res.stderr || res.stdout}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  let targets = VALID_LANGUAGES;
  const langIdx = args.indexOf('--lang');
  if (langIdx >= 0 && args[langIdx + 1]) {
    targets = args[langIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);
    for (const l of targets) {
      if (!VALID_LANGUAGES.includes(l)) {
        console.error(`Unknown --lang "${l}". Valid: ${VALID_LANGUAGES.join(', ')}`);
        process.exit(1);
      }
    }
  }

  const browserPath = findBrowser();
  let scenes = [
    { name: 'tui-designer', scene: 'tui', width: 1320, height: 760, fontSize: 14 },
    { name: 'themes-styles', scene: 'themes', width: 1320, height: 590, fontSize: 14 },
    { name: 'adaptive-width', scene: 'adaptive', width: 1320, height: 560, fontSize: 14 },
    { name: 'stats-cache', scene: 'stats-cache', width: 1320, height: 880, fontSize: 14 },
    { name: 'stats-rhythm', scene: 'stats-rhythm', width: 1320, height: 670, fontSize: 14 },
  ];
  const sceneIdx = args.indexOf('--scene');
  if (sceneIdx >= 0 && args[sceneIdx + 1]) {
    const wanted = new Set(args[sceneIdx + 1].split(',').map((s) => s.trim()).filter(Boolean));
    scenes = scenes.filter((s) => wanted.has(s.scene) || wanted.has(s.name));
  }

  let count = 0;
  for (const lang of targets) {
    for (const s of scenes) {
      const out = outputPathFor(lang, s.name);
      runTape(lang, s.scene, s.width, s.height, s.fontSize, out, browserPath);
      count++;
      console.log(`[vhs] ${lang}/${s.name}.png`);
    }
  }
  console.log(`Captured ${count} real terminal PNG screenshots via vhs.`);
}

main();
