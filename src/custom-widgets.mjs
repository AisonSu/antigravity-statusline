import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_CACHE_FILE = path.join(os.homedir(), '.gemini', 'antigravity-cli', 'statusline-custom-cache.json');

function loadCache(cacheFile) {
  try {
    return JSON.parse(fs.readFileSync(cacheFile, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveCache(cacheFile, cache) {
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify(cache), 'utf8');
  } catch {
    // Non-fatal
  }
}

/**
 * Evaluates user-defined custom widgets (static text or TTL-cached shell commands).
 * Each entry: { id?, label?, text?, command?, ttlSec?: 30, color?: 'info'|'ok'|'warn'|'accent'|'muted' }
 */
export function resolveCustomWidgets(customWidgets, nowMs = Date.now(), cacheFile = DEFAULT_CACHE_FILE) {
  if (!Array.isArray(customWidgets) || customWidgets.length === 0) return [];
  const results = [];
  let cache = null;
  let dirty = false;

  for (let i = 0; i < customWidgets.length; i++) {
    const w = customWidgets[i];
    if (!w || typeof w !== 'object') continue;

    if (typeof w.text === 'string' && w.text.trim()) {
      results.push({ label: w.label || '', value: w.text.trim(), color: w.color || 'info' });
      continue;
    }

    if (typeof w.command === 'string' && w.command.trim()) {
      if (!cache) cache = loadCache(cacheFile);
      const key = w.id || `cmd_${i}_${w.command.slice(0, 32)}`;
      const ttlMs = Math.max(5, Number(w.ttlSec) || 30) * 1000;
      const cached = cache[key];

      if (cached && typeof cached.ts === 'number' && nowMs - cached.ts < ttlMs) {
        if (cached.val) results.push({ label: w.label || '', value: cached.val, color: w.color || 'info' });
        continue;
      }

      let val = cached?.val || '';
      try {
        const out = execSync(w.command, {
          encoding: 'utf8',
          timeout: 800,
          stdio: ['ignore', 'pipe', 'ignore'],
          windowsHide: true,
        });
        val = out.replace(/\s+/g, ' ').trim().slice(0, 32);
      } catch {
        // Keep stale value or empty on timeout/error so statusline never breaks.
      }
      cache[key] = { ts: nowMs, val };
      dirty = true;
      if (val) results.push({ label: w.label || '', value: val, color: w.color || 'info' });
    }
  }

  if (dirty && cache) saveCache(cacheFile, cache);
  return results;
}
