#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyPreset,
  DEFAULT_AGY_DIR,
  DEFAULT_CONFIG_FILE,
  loadConfig,
  saveConfig,
  serializeConfig,
  TITLE_PRESETS,
  VALID_COST_SCOPES,
  VALID_LANGUAGES,
  VALID_LAYOUTS,
  VALID_QUOTA_MODES,
  VALID_VCS_PATH_STYLES,
} from './config.mjs';
import { normalizeLanguage } from './i18n.mjs';
import { loadUserThemes } from './plugins.mjs';
import { listThemeIds, VALID_BAR_STYLES, VALID_PRESETS, VALID_SEPARATORS } from './themes.mjs';
import { runInteractiveTui } from './tui.mjs';

const SRC_DIR = path.dirname(fileURLToPath(import.meta.url));
const SETTINGS_FILE = path.join(DEFAULT_AGY_DIR, 'settings.json');
const INSTALLED_RUNTIME_DIR = path.join(DEFAULT_AGY_DIR, 'antigravity-statusline');

function formatNodeCommand(scriptPath) {
  return /\s/.test(scriptPath) ? `node "${scriptPath}"` : `node ${scriptPath}`;
}

export function isEphemeralCachePath(dirPath) {
  const norm = String(dirPath || '').replace(/\\/g, '/').toLowerCase();
  return (
    norm.includes('/_npx/') ||
    norm.includes('/npm-cache/') ||
    norm.includes('/pnpm/dlx/') ||
    norm.includes('/bunx-') ||
    norm.includes('/.npm/_npx/')
  );
}

function readOwnVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(SRC_DIR, '..', 'package.json'), 'utf8'));
    return typeof pkg.version === 'string' && pkg.version.trim() ? pkg.version.trim() : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function mirrorRuntimeToHome(srcDir, targetDir = INSTALLED_RUNTIME_DIR) {
  const targetSrc = path.join(targetDir, 'src');
  fs.mkdirSync(targetSrc, { recursive: true });
  for (const file of fs.readdirSync(srcDir)) {
    if (!file.endsWith('.mjs')) continue;
    fs.copyFileSync(path.join(srcDir, file), path.join(targetSrc, file));
  }
  fs.writeFileSync(
    path.join(targetDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'antigravity-statusline-runtime',
        version: readOwnVersion(),
        private: true,
        type: 'module',
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
  return targetSrc;
}

function resolveRuntimeScripts(forceCopy = false) {
  const shouldMirror = forceCopy || isEphemeralCachePath(SRC_DIR);
  const runtimeSrcDir = shouldMirror ? mirrorRuntimeToHome(SRC_DIR) : SRC_DIR;
  return {
    mirrored: shouldMirror,
    statuslineScript: path.join(runtimeSrcDir, 'statusline.mjs').replace(/\\/g, '/'),
    titleScript: path.join(runtimeSrcDir, 'title.mjs').replace(/\\/g, '/'),
  };
}

function printHelp() {
  console.log(`Usage: node src/setup.mjs [options]

Run with no options in an interactive terminal to open the bilingual live-preview TUI & layout designer.

Options:
  --preset <name>            ${VALID_PRESETS.join(' | ')}
  --theme <name>             ${listThemeIds().join(' | ')}
  --bar <style>              ${VALID_BAR_STYLES.join(' | ')}
  --sep <style>              ${VALID_SEPARATORS.join(' | ')}
  --layout <mode>            ${VALID_LAYOUTS.join(' | ')}
  --mode <quotaMode>         ${VALID_QUOTA_MODES.join(' | ')}
  --lang <lang>              ${VALID_LANGUAGES.join(' | ')}
  --cost-scope <scope>       ${VALID_COST_SCOPES.join(' | ')}
  --vcs-path <style>         ${VALID_VCS_PATH_STYLES.join(' | ')}
  --no-vcs-dirty             Disable Git dirty / ahead-behind indicator
  --title-template <tpl>     Template or preset (${Object.keys(TITLE_PRESETS).join(' | ')})
  --no-title                 Do not configure dynamic terminal title
  --install-copy             Copy runtime into ~/.gemini/antigravity-cli/antigravity-statusline (auto for npx)
  --sync-runtime             Refresh mirrored runtime files only (preserves statusline.config.json & settings.json)
  --config-only              Only save statusline.config.json without touching settings.json
  --export <file>            Export current config to JSON file
  --import <file>            Import config from JSON file
  --uninstall                Remove statusLine and title from Antigravity CLI settings.json
  -h, --help                 Show this help message`);
}

function installToAgySettings(enableTitle = true, forceCopy = false) {
  const { mirrored, statuslineScript, titleScript } = resolveRuntimeScripts(forceCopy);
  let settings = {};
  try {
    settings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  } catch {
    settings = {};
  }

  settings.statusLine = {
    type: 'command',
    command: formatNodeCommand(statuslineScript),
    enabled: true,
  };
  if (enableTitle) {
    settings.title = {
      type: 'command',
      command: formatNodeCommand(titleScript),
      enabled: true,
    };
  }
  if (Array.isArray(settings.usageIndicators) && settings.usageIndicators.includes('context')) {
    settings.usageIndicators = settings.usageIndicators.filter((x) => x !== 'context');
  }

  fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
  return { mirrored, statuslineScript };
}

function uninstallFromAgySettings() {
  let settings = {};
  try {
    settings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  } catch {
    return;
  }
  delete settings.statusLine;
  delete settings.title;
  fs.writeFileSync(SETTINGS_FILE, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
  try {
    fs.rmSync(INSTALLED_RUNTIME_DIR, { recursive: true, force: true });
  } catch {
    // Non-fatal
  }
}

async function main() {
  loadUserThemes();
  const args = process.argv.slice(2);

  if (args.length === 0 && process.stdin.isTTY && process.stdout.isTTY) {
    const initial = loadConfig(DEFAULT_CONFIG_FILE);
    await runInteractiveTui(initial, (cfg) => {
      saveConfig(cfg, DEFAULT_CONFIG_FILE);
      installToAgySettings(true);
      return cfg.language === 'zh'
        ? `已保存配置并写入 ${SETTINGS_FILE}（按 q 退出）`
        : `Saved config & updated ${SETTINGS_FILE} — run /statusline enable if needed.`;
    });
    return;
  }

  if (args.includes('--sync-runtime')) {
    const targetSrc = mirrorRuntimeToHome(SRC_DIR);
    console.log(`Synced runtime v${readOwnVersion()} -> ${path.dirname(targetSrc)} (config & settings untouched)`);
    return;
  }

  let cfg = loadConfig(DEFAULT_CONFIG_FILE);
  let enableTitle = true;
  let configOnly = false;
  let forceCopy = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-h' || a === '--help') {
      printHelp();
      return;
    } else if (a === '--export' && args[i + 1]) {
      const target = args[++i];
      fs.writeFileSync(target, `${JSON.stringify(serializeConfig(cfg), null, 2)}\n`, 'utf8');
      console.log(`Exported config -> ${target}`);
      return;
    } else if (a === '--import' && args[i + 1]) {
      const src = args[++i];
      const imported = JSON.parse(fs.readFileSync(src, 'utf8'));
      const saved = saveConfig(imported, DEFAULT_CONFIG_FILE);
      console.log(`Imported config from ${src} -> ${DEFAULT_CONFIG_FILE}`);
      console.log(`  preset=${saved.preset}, theme=${saved.theme}, layout=${saved.layout}, quotaMode=${saved.quotaMode}`);
      return;
    } else if (a === '--uninstall') {
      uninstallFromAgySettings();
      console.log(`Removed statusLine & title from ${SETTINGS_FILE}`);
      return;
    } else if (a === '--preset' && args[i + 1]) {
      const p = args[++i].toLowerCase();
      if (!VALID_PRESETS.includes(p)) {
        console.error(`Invalid --preset "${p}". Valid: ${VALID_PRESETS.join(', ')}`);
        process.exit(1);
      }
      cfg = applyPreset(cfg, p);
    } else if (a === '--theme' && args[i + 1]) {
      const t = args[++i].toLowerCase();
      const validThemes = listThemeIds();
      if (!validThemes.includes(t)) {
        console.error(`Invalid --theme "${t}". Valid: ${validThemes.join(', ')}`);
        process.exit(1);
      }
      cfg.theme = t;
    } else if (a === '--bar' && args[i + 1]) {
      const b = args[++i].toLowerCase();
      if (!VALID_BAR_STYLES.includes(b)) {
        console.error(`Invalid --bar "${b}". Valid: ${VALID_BAR_STYLES.join(', ')}`);
        process.exit(1);
      }
      cfg.barStyle = b;
    } else if (a === '--sep' && args[i + 1]) {
      const s = args[++i].toLowerCase();
      if (!VALID_SEPARATORS.includes(s)) {
        console.error(`Invalid --sep "${s}". Valid: ${VALID_SEPARATORS.join(', ')}`);
        process.exit(1);
      }
      cfg.separator = s;
    } else if (a === '--layout' && args[i + 1]) {
      const l = args[++i].toLowerCase();
      if (!VALID_LAYOUTS.includes(l)) {
        console.error(`Invalid --layout "${l}". Valid: ${VALID_LAYOUTS.join(', ')}`);
        process.exit(1);
      }
      cfg.layout = l;
    } else if (a === '--mode' && args[i + 1]) {
      const m = args[++i].toLowerCase();
      if (!VALID_QUOTA_MODES.includes(m)) {
        console.error(`Invalid --mode "${m}". Valid: ${VALID_QUOTA_MODES.join(', ')}`);
        process.exit(1);
      }
      cfg.quotaMode = m;
    } else if (a === '--lang' && args[i + 1]) {
      const rawLang = args[++i];
      const l = normalizeLanguage(rawLang);
      if (!l || !VALID_LANGUAGES.includes(l)) {
        console.error(`Invalid --lang "${rawLang}". Valid: ${VALID_LANGUAGES.join(', ')}`);
        process.exit(1);
      }
      cfg.language = l;
    } else if (a === '--cost-scope' && args[i + 1]) {
      const sc = args[++i].toLowerCase();
      if (!VALID_COST_SCOPES.includes(sc)) {
        console.error(`Invalid --cost-scope "${sc}". Valid: ${VALID_COST_SCOPES.join(', ')}`);
        process.exit(1);
      }
      cfg.widgetOptions = { ...(cfg.widgetOptions || {}), costScope: sc };
    } else if (a === '--vcs-path' && args[i + 1]) {
      const vp = args[++i].toLowerCase();
      if (!VALID_VCS_PATH_STYLES.includes(vp)) {
        console.error(`Invalid --vcs-path "${vp}". Valid: ${VALID_VCS_PATH_STYLES.join(', ')}`);
        process.exit(1);
      }
      cfg.widgetOptions = { ...(cfg.widgetOptions || {}), vcsPathStyle: vp };
    } else if (a === '--no-vcs-dirty') {
      cfg.widgetOptions = { ...(cfg.widgetOptions || {}), vcsDirty: false };
    } else if (a === '--title-template' && args[i + 1]) {
      const tpl = args[++i];
      cfg.titleTemplate = TITLE_PRESETS[tpl] || tpl;
    } else if (a === '--no-title') {
      enableTitle = false;
    } else if (a === '--install-copy') {
      forceCopy = true;
    } else if (a === '--config-only') {
      configOnly = true;
    }
  }

  const savedCfg = saveConfig(cfg, DEFAULT_CONFIG_FILE);
  console.log(`Saved config -> ${DEFAULT_CONFIG_FILE}`);
  console.log(
    `  preset=${savedCfg.preset}, theme=${savedCfg.theme}, layout=${savedCfg.layout}, bar=${savedCfg.barStyle}, quotaMode=${savedCfg.quotaMode}, lang=${savedCfg.language}`,
  );

  if (configOnly) return;

  const { mirrored, statuslineScript } = installToAgySettings(enableTitle, forceCopy);
  if (mirrored) {
    console.log(`Installed permanent runtime -> ${path.dirname(statuslineScript)}`);
  }
  console.log(`Updated Antigravity CLI settings -> ${SETTINGS_FILE}`);
  console.log('Restart agy or run `/statusline enable` (and `/title on`) in open sessions.');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main();
}
