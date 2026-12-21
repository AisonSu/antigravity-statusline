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
import { VALID_BAR_STYLES, VALID_PRESETS, VALID_SEPARATORS, VALID_THEMES } from './themes.mjs';
import { runInteractiveTui } from './tui.mjs';

const SRC_DIR = path.dirname(fileURLToPath(import.meta.url));
const STATUSLINE_SCRIPT = path.join(SRC_DIR, 'statusline.mjs').replace(/\\/g, '/');
const TITLE_SCRIPT = path.join(SRC_DIR, 'title.mjs').replace(/\\/g, '/');
const SETTINGS_FILE = path.join(DEFAULT_AGY_DIR, 'settings.json');

function formatNodeCommand(scriptPath) {
  return /\s/.test(scriptPath) ? `node "${scriptPath}"` : `node ${scriptPath}`;
}

function printHelp() {
  console.log(`Usage: node src/setup.mjs [options]

Run with no options in an interactive terminal to open the bilingual live-preview TUI & layout designer.

Options:
  --preset <name>            ${VALID_PRESETS.join(' | ')}
  --theme <name>             ${VALID_THEMES.join(' | ')}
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
  --config-only              Only save statusline.config.json without touching settings.json
  --export <file>            Export current config to JSON file
  --import <file>            Import config from JSON file
  --uninstall                Remove statusLine and title from Antigravity CLI settings.json
  -h, --help                 Show this help message`);
}

function installToAgySettings(enableTitle = true) {
  let settings = {};
  try {
    settings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  } catch {
    settings = {};
  }

  settings.statusLine = {
    type: 'command',
    command: formatNodeCommand(STATUSLINE_SCRIPT),
    enabled: true,
  };
  if (enableTitle) {
    settings.title = {
      type: 'command',
      command: formatNodeCommand(TITLE_SCRIPT),
      enabled: true,
    };
  }
  if (Array.isArray(settings.usageIndicators) && settings.usageIndicators.includes('context')) {
    settings.usageIndicators = settings.usageIndicators.filter((x) => x !== 'context');
  }

  fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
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
}

async function main() {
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

  let cfg = loadConfig(DEFAULT_CONFIG_FILE);
  let enableTitle = true;
  let configOnly = false;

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
      if (!VALID_THEMES.includes(t)) {
        console.error(`Invalid --theme "${t}". Valid: ${VALID_THEMES.join(', ')}`);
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
      const l = args[++i].toLowerCase();
      if (!VALID_LANGUAGES.includes(l)) {
        console.error(`Invalid --lang "${l}". Valid: ${VALID_LANGUAGES.join(', ')}`);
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

  installToAgySettings(enableTitle);
  console.log(`Updated Antigravity CLI settings -> ${SETTINGS_FILE}`);
  console.log('Restart agy or run `/statusline enable` (and `/title on`) in open sessions.');
}

main();
