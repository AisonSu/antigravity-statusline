// Minimal zero-dependency plugin & custom JSON theme loader for antigravity-statusline.
// Fault-isolated: a broken plugin or malformed theme file can NEVER crash the status line.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerCustomTheme } from './themes.mjs';

export const DEFAULT_AGY_DIR = path.join(os.homedir(), '.gemini', 'antigravity-cli');
export const DEFAULT_PLUGINS_DIR = path.join(DEFAULT_AGY_DIR, 'statusline-plugins');
export const DEFAULT_THEMES_DIR = path.join(DEFAULT_AGY_DIR, 'statusline-themes');

/**
 * Loads user JSON theme packs from ~/.gemini/antigravity-cli/statusline-themes/*.json
 * (or a custom directory) and registers them into the active theme registry.
 */
export function loadUserThemes(themesDir = DEFAULT_THEMES_DIR) {
  const loaded = [];
  let entries;
  try {
    entries = fs.readdirSync(themesDir);
  } catch {
    return loaded;
  }
  for (const file of entries) {
    if (!file.endsWith('.json')) continue;
    const fullPath = path.join(themesDir, file);
    try {
      const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      const id = String(raw?.id || path.basename(file, '.json')).trim().toLowerCase();
      if (id && registerCustomTheme(id, raw)) {
        loaded.push(id);
      }
    } catch {
      // Fault-isolated: skip invalid theme file
    }
  }
  return loaded;
}

function collectPluginPaths(cfg, pluginsDir = DEFAULT_PLUGINS_DIR) {
  const paths = [];
  const seen = new Set();
  const add = (p) => {
    if (!p || typeof p !== 'string') return;
    const resolved = path.resolve(p);
    if (seen.has(resolved)) return;
    try {
      if (fs.statSync(resolved).isFile()) {
        seen.add(resolved);
        paths.push(resolved);
      }
    } catch {
      // Missing plugin file -> ignore gracefully
    }
  };

  if (Array.isArray(cfg?.plugins)) {
    for (const p of cfg.plugins) add(p);
  }
  if (cfg?.autoLoadPlugins !== false) {
    try {
      for (const file of fs.readdirSync(pluginsDir)) {
        if (file.endsWith('.mjs')) add(path.join(pluginsDir, file));
      }
    } catch {
      // No plugins directory yet -> fast exit
    }
  }
  return paths;
}

/**
 * Dynamically imports configured / auto-discovered ESM plugins (`*.mjs`).
 * Each plugin may export `default` (or named `{ id, widgets, themes }`).
 */
export async function loadPlugins(cfg = {}, pluginsDir = DEFAULT_PLUGINS_DIR) {
  const widgets = Object.create(null);
  const loadedIds = [];
  const errors = [];

  const files = collectPluginPaths(cfg, pluginsDir);
  if (files.length === 0) return { widgets, loadedIds, errors };

  for (const filePath of files) {
    try {
      const mod = await import(pathToFileURL(filePath).href);
      const plugin = mod?.default && typeof mod.default === 'object' ? mod.default : mod;
      if (!plugin || typeof plugin !== 'object') continue;
      const pid = String(plugin.id || path.basename(filePath, '.mjs')).trim();
      loadedIds.push(pid);

      if (plugin.themes && typeof plugin.themes === 'object') {
        for (const [tid, tdef] of Object.entries(plugin.themes)) {
          registerCustomTheme(String(tid).toLowerCase(), tdef);
        }
      }

      if (plugin.widgets && typeof plugin.widgets === 'object') {
        for (const [wid, def] of Object.entries(plugin.widgets)) {
          if (typeof def === 'function') {
            widgets[wid] = { id: wid, pluginId: pid, render: def };
          } else if (def && typeof def.render === 'function') {
            widgets[wid] = { id: wid, pluginId: pid, render: def.render };
          }
        }
      }
    } catch (err) {
      errors.push({ file: filePath, error: err?.message || String(err) });
    }
  }

  return { widgets, loadedIds, errors };
}

/**
 * Safely invokes a plugin widget render function inside a fault boundary.
 */
export function runPluginWidget(widgetDef, ctx, opt) {
  if (!widgetDef || typeof widgetDef.render !== 'function') return null;
  try {
    const res = widgetDef.render(ctx, opt);
    if (res == null || res === false) return null;
    if (typeof res === 'string') return { text: res, color: '', urgency: 'normal' };
    if (typeof res === 'object' && typeof res.text === 'string') {
      return {
        text: res.text,
        color: typeof res.color === 'string' ? res.color : '',
        urgency: typeof res.urgency === 'string' ? res.urgency : 'normal',
      };
    }
    return null;
  } catch {
    return null;
  }
}
