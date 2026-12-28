#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, TITLE_PRESETS } from './config.mjs';
import { TITLE_I18N } from './i18n.mjs';
import { detectVcsInfo } from './vcs.mjs';

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(''));
  });
}

function formatStateIcon(data, lang = 'en') {
  const dict = TITLE_I18N[lang] || TITLE_I18N.en;
  if (data.tool_confirmation_pending) return `⚠️ ${dict.confirm}`;
  switch (data.agent_state) {
    case 'idle':
    case undefined:
      return '🟢';
    case 'working':
      return '⚡';
    case 'tool_use':
      return '🔧';
    case 'thinking':
      return '💭';
    case 'reviewing':
      return '👀';
    case 'authenticating':
      return '🔑';
    case 'initializing':
      return '⏳';
    case 'error':
      return `❌ ${dict.error}`;
    default:
      return '🔵';
  }
}

function formatConversationTitle(rawTitle, maxLen = 36) {
  if (typeof rawTitle !== 'string') return '';
  const cleaned = rawTitle.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const chars = Array.from(cleaned);
  if (chars.length <= maxLen) return cleaned;
  return `${chars.slice(0, maxLen - 1).join('')}…`;
}

function pickQuotaPct(quota, suffix) {
  if (!quota || typeof quota !== 'object') return '';
  const hit = Object.entries(quota).find(([k, v]) => v && !v.disabled && k.toLowerCase().endsWith(suffix));
  if (!hit || typeof hit[1].remaining_fraction !== 'number') return '';
  return `${Math.round(hit[1].remaining_fraction * 100)}%`;
}

export function renderTitle(data = {}, cfg = loadConfig()) {
  const icon = formatStateIcon(data, cfg.language);
  const currentDir = data.workspace?.current_dir || data.cwd || '';
  const dir = currentDir ? path.basename(path.resolve(currentDir)) || currentDir : 'agy';
  const branch = currentDir ? detectVcsInfo(currentDir, data.vcs?.type || '').branch : '';
  const title = formatConversationTitle(data.conversation_title);
  const model = String(data.model?.display_name || data.model?.id || '')
    .replace(/^Gemini\s+\d+(?:\.\d+)?\s+/i, '')
    .trim();
  const ctxPct =
    typeof data.context_window?.used_percentage === 'number'
      ? `${Math.round(data.context_window.used_percentage)}%`
      : '';
  const q5 = pickQuotaPct(data.quota, '5h');
  const q7 = pickQuotaPct(data.quota, 'weekly');

  const tpl = cfg.titleTemplate || TITLE_PRESETS.default;
  const tokens = {
    '{icon}': icon,
    '{state}': data.agent_state || 'idle',
    '{dir}': dir,
    '{branch}': branch,
    '{model}': model,
    '{ctx}': ctxPct,
    '{5h}': q5,
    '{7d}': q7,
    '{title}': title,
  };

  let out = tpl;
  for (const [k, v] of Object.entries(tokens)) {
    out = out.replaceAll(k, v);
  }

  // Clean up dangling empty brackets/separators when optional fields (title/ctx/quota) are absent.
  out = out
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/\s+·\s*$/g, '')
    .replace(/^\s*·\s+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return `${out || `${icon} agy`}\n`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const raw = await readStdin();
  let data = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = {};
    }
  }
  process.stdout.write(renderTitle(data, loadConfig()));
}
