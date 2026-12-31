#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyPreset,
  buildDefaultTwoLineRows,
  loadConfig,
  VALID_LANGUAGES,
  VALID_QUOTA_MODES,
} from './config.mjs';
import { computeStepUsd, readTranscriptTelemetry } from './cost-estimator.mjs';
import { resolveCustomWidgets } from './custom-widgets.mjs';
import { evaluateWithFactLog } from './fact-log.mjs';
import { normalizeLanguage, STATUS_I18N } from './i18n.mjs';
import { loadPlugins, loadUserThemes, runPluginWidget } from './plugins.mjs';
import { evaluateQuotaRates, resolveResetTiming } from './rate-engine.mjs';
import {
  B,
  DIM,
  getTheme,
  R,
  renderProgressBar,
  resolveColor,
  SEPARATOR_STYLES,
  VALID_BAR_STYLES,
  VALID_PRESETS,
  VALID_SEPARATORS,
} from './themes.mjs';
import { detectGitDirtyStatus, detectVcsInfo } from './vcs.mjs';

const I18N = STATUS_I18N;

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

export function stripAnsi(str) {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

export function displayWidth(str) {
  const plain = stripAnsi(str);
  let width = 0;
  for (const ch of plain) {
    const code = ch.codePointAt(0) ?? 0;
    width +=
      code >= 0x1100 &&
      (code <= 0x115f ||
        (code >= 0x2e80 && code <= 0xa4cf) ||
        (code >= 0xac00 && code <= 0xd7a3) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0xfe10 && code <= 0xfe6f) ||
        (code >= 0xff01 && code <= 0xff60) ||
        (code >= 0x1f300 && code <= 0x1faff))
        ? 2
        : 1;
  }
  return width;
}

function formatTokens(tokens) {
  if (!Number.isFinite(tokens) || tokens <= 0) return '0K';
  const k = tokens / 1000;
  if (k >= 100) return `${Math.round(k)}K`;
  return `${k.toFixed(1).replace(/\.0$/, '')}K`;
}

function formatUsdShort(val) {
  if (!Number.isFinite(val) || val < 0.005) return '';
  if (val >= 1000) return `$${(val / 1000).toFixed(1)}K`;
  if (val >= 100) return `$${Math.round(val)}`;
  if (val >= 10) return `$${val.toFixed(1)}`;
  return `$${val.toFixed(2)}`;
}

function formatDuration(seconds, compact = false) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const s = Math.floor(seconds);
  if (s < 60) return '<1m';
  if (compact) {
    if (s >= 86400) {
      const d = s / 86400;
      return d >= 10 ? `${Math.round(d)}d` : `${d.toFixed(1).replace(/\.0$/, '')}d`;
    }
    if (s >= 3600) {
      const h = s / 3600;
      return h >= 10 ? `${Math.round(h)}h` : `${h.toFixed(1).replace(/\.0$/, '')}h`;
    }
    return `${Math.round(s / 60)}m`;
  }
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (days > 0) return hours > 0 ? `${days}d${hours}h` : `${days}d`;
  if (hours > 0) return mins > 0 ? `${hours}h${mins}m` : `${hours}h`;
  return `${mins}m`;
}

function formatRateText(ratePct, unit) {
  if (!Number.isFinite(ratePct) || ratePct < 0.1) return '';
  const num = ratePct >= 10 ? `${Math.round(ratePct)}` : ratePct.toFixed(1).replace(/\.0$/, '');
  return `${num}%/${unit}`;
}

function formatCoarseRange(etaSec, etaRange) {
  if (!Number.isFinite(etaSec) || etaSec <= 0) return '';
  if (Array.isArray(etaRange) && etaRange.length === 2) {
    const [lo, hi] = etaRange;
    if (lo >= 86400 && hi >= 86400) {
      const d1 = lo >= 10 * 86400 ? Math.round(lo / 86400) : Math.round((lo / 86400) * 2) / 2;
      const d2 = hi >= 10 * 86400 ? Math.round(hi / 86400) : Math.round((hi / 86400) * 2) / 2;
      if (d2 > d1) return `${d1}-${d2}d`;
      return `${d1}d`;
    }
    if (lo >= 3600 && hi < 48 * 3600) {
      const h1 = lo >= 6 * 3600 ? Math.round(lo / 3600) : Math.round((lo / 3600) * 2) / 2;
      const h2 = hi >= 6 * 3600 ? Math.round(hi / 3600) : Math.round((hi / 3600) * 2) / 2;
      if (h2 > h1) return `${h1}-${h2}h`;
      return `${h1}h`;
    }
  }
  return formatDuration(etaSec, true);
}

function truncateText(str, maxCols) {
  if (!str || !Number.isFinite(maxCols) || maxCols <= 0) return str;
  if (displayWidth(str) <= maxCols) return str;
  let out = '';
  let w = 0;
  for (const ch of str) {
    const cw = displayWidth(ch);
    if (w + cw + 1 > maxCols) break;
    out += ch;
    w += cw;
  }
  return `${out}…`;
}

function joinFlex(left, right, innerWidth, minGap = 2) {
  if (!left && !right) return '';
  if (!left) {
    const rw = displayWidth(right);
    if (rw > innerWidth) return null;
    return `${' '.repeat(innerWidth - rw)}${right}`;
  }
  if (!right) {
    return displayWidth(left) <= innerWidth ? left : null;
  }
  const gap = innerWidth - displayWidth(left) - displayWidth(right);
  if (gap < minGap) return null;
  return `${left}${' '.repeat(gap)}${right}`;
}

function pickQuotaPair(quota, model) {
  if (!quota || typeof quota !== 'object') return { fiveH: null, weekly: null };
  const entries = Object.entries(quota).filter(([, v]) => v && !v.disabled);
  if (entries.length === 0) return { fiveH: null, weekly: null };

  const modelName = `${model?.id ?? ''} ${model?.display_name ?? ''}`.toLowerCase();
  const preferPrefix = /(claude|gpt|sonnet|opus|haiku|\bo[134]\b)/.test(modelName) ? '3p-' : 'gemini-';

  const pickBySuffix = (suffix, fallbackRegex) => {
    const exact = entries.find(([k]) => k === `${preferPrefix}${suffix}`);
    if (exact) return { key: exact[0], bucket: exact[1] };
    const any = entries.find(([k]) => fallbackRegex.test(k));
    return any ? { key: any[0], bucket: any[1] } : null;
  };

  return {
    fiveH: pickBySuffix('5h', /(?:^|-)5h$/i),
    weekly: pickBySuffix('weekly', /(?:^|-)week(?:ly)?$/i),
  };
}

function buildQuotaItem(label, kind, picked, rateOut, nowMs) {
  if (!picked?.bucket) return null;
  const bucket = picked.bucket;
  let pct = null;
  let remFraction = null;
  if (typeof bucket.remaining_fraction === 'number') {
    remFraction = Math.max(0, Math.min(1, bucket.remaining_fraction));
    pct = Math.round(remFraction * 100);
  } else if (typeof bucket.remaining_amount === 'number') {
    pct = Math.round(bucket.remaining_amount);
  }
  if (pct === null) return null;

  const { resetSec } = rateOut ?? resolveResetTiming(bucket, nowMs);
  return {
    label,
    kind,
    pct,
    remFraction,
    resetSec,
    etaSec: rateOut?.etaSec ?? null,
    etaRange: rateOut?.etaRange ?? null,
    ratePct: kind === '5h' ? (rateOut?.ratePerHourPct ?? null) : (rateOut?.ratePerDayPct ?? null),
    rateUnit: kind === '5h' ? 'h' : 'd',
    uncertain: Boolean(rateOut?.uncertain),
    refillDeltaPct: rateOut?.refillBadge?.deltaPct ?? 0,
  };
}

function renderQuotaItem(item, theme, { quotaMode = 'rate', lang = 'zh', compactDuration = false, dropSuffix = false } = {}) {
  if (!item || quotaMode === 'off') return '';
  const c = theme.fg;
  const dict = I18N[lang] || I18N.zh;
  const { label, pct, remFraction, resetSec, etaSec, etaRange, ratePct, rateUnit } = item;
  // Show reset countdown even when rounded pct === 100 if window is already ticking (< 0.9999)
  const isTicking = pct < 100 || (remFraction !== null && remFraction < 0.9999);
  const resetStr = isTicking && Number.isFinite(resetSec) && resetSec > 0 ? formatDuration(resetSec, compactDuration) : '';

  const willExhaustEarly =
    Number.isFinite(etaSec) && etaSec > 0 && Number.isFinite(resetSec) && resetSec > 0 && etaSec < resetSec;
  const warnColor = willExhaustEarly
    ? etaSec < 3600 || etaSec < resetSec * 0.5
      ? c.danger
      : c.warn
    : c.muted;

  let metricFormatted = '';
  let joiner = `${c.muted}/${R}`;

  if (remFraction !== null && remFraction <= 0) {
    metricFormatted = `${c.danger}${dropSuffix ? dict.emptyShort : dict.empty}${R}`;
  } else if (quotaMode === 'rate') {
    joiner = compactDuration ? `${c.muted}·${R}` : `${c.muted} · ${R}`;
    const rateText = formatRateText(ratePct, rateUnit);
    if (rateText) {
      metricFormatted = `${willExhaustEarly ? warnColor : c.text}${rateText}${R}`;
    }
  } else if (quotaMode === 'hybrid') {
    joiner = compactDuration ? `${c.muted}·${R}` : `${c.muted} · ${R}`;
    const rateText = formatRateText(ratePct, rateUnit);
    if (willExhaustEarly) {
      const etaShort = formatDuration(etaSec, true);
      metricFormatted = `${warnColor}${rateText ? `${rateText}!~${etaShort}` : `!~${etaShort}`}${R}`;
    } else if (rateText) {
      metricFormatted = `${c.text}${rateText}${R}`;
    }
  } else {
    if (Number.isFinite(etaSec) && etaSec > 0) {
      if (etaSec > 30 * 86400) {
        metricFormatted = `${c.muted}${dict.plenty}${R}`;
      } else {
        const body = compactDuration ? formatDuration(etaSec, true) : formatCoarseRange(etaSec, etaRange);
        const prefix = dropSuffix ? '' : dict.etaPrefix || '';
        const suffix = dropSuffix ? '' : dict.etaSuffix || '';
        metricFormatted = dropSuffix ? `${warnColor}${body}${R}` : `${warnColor}${prefix}~${body}${suffix}${R}`;
      }
    }
  }

  const pctColor = pct <= 15 ? c.danger : pct <= 40 ? c.warn : c.ok;
  const pctText = `${pctColor}${B}${pct}%${R}`;
  const refillText = !dropSuffix && item.refillDeltaPct >= 1 ? `${c.ok}↑+${item.refillDeltaPct}%${R}` : '';

  const innerParts = [];
  if (resetStr) innerParts.push(`${c.muted}${resetStr}${R}`);
  if (metricFormatted) innerParts.push(metricFormatted);
  const tail = innerParts.length > 0 ? `${c.muted}(${R}${innerParts.join(joiner)}${c.muted})${R}` : '';

  return `${c.muted}${label} ${R}${pctText}${refillText}${tail}`;
}

function getMaxStateWidth(lang = 'zh') {
  const states = (I18N[lang] || I18N.zh).states;
  let maxW = 0;
  for (const val of Object.values(states)) {
    const w = displayWidth(val);
    if (w > maxW) maxW = w;
  }
  return maxW;
}

function formatState(data, theme, lang = 'zh') {
  const c = theme.fg;
  const dict = (I18N[lang] || I18N.zh).states;
  let label = dict.idle;
  let color = c.ok;
  let bold = '';
  let alert = false;

  if (data.tool_confirmation_pending) {
    label = dict.confirm;
    color = c.warn;
    bold = B;
  } else {
    switch (data.agent_state) {
      case 'idle':
      case undefined:
        label = dict.idle;
        color = c.ok;
        break;
      case 'working':
        label = dict.working;
        color = c.info;
        break;
      case 'tool_use':
        label = dict.tool_use;
        color = c.accent;
        break;
      case 'thinking':
        label = dict.thinking;
        color = c.warn;
        break;
      case 'reviewing':
        label = dict.reviewing;
        color = c.dir;
        break;
      case 'authenticating':
        label = dict.authenticating;
        color = c.warn;
        break;
      case 'initializing':
        label = dict.initializing;
        color = c.muted;
        break;
      case 'error':
        label = dict.error;
        color = c.danger;
        alert = true;
        break;
      default:
        label = dict.default;
        color = c.text;
        break;
    }
  }

  const slotPad = Math.max(0, getMaxStateWidth(lang) - displayWidth(label));
  return { text: `${color}${bold}● ${label}${R}`, alert, slotPad, isState: true };
}

function renderModel(model, theme, level = 'full', colorOverride = '') {
  if (!model) return '';
  let name = String(model.display_name || model.id || '').trim();
  if (!name) return '';
  const effort = model.effort ? String(model.effort) : '';
  const hasEffortInName = effort && name.toLowerCase().includes(`(${effort.toLowerCase()})`);
  if (effort && !hasEffortInName) name = `${name} (${effort})`;
  if (level === 'short' || level === 'tiny') {
    name = name
      .replace(/^Gemini\s+\d+(?:\.\d+)?\s+/i, '')
      .replace(/^Gemini\s+/i, '')
      .replace(/^Claude\s+/i, '')
      .replace(/^Orchestrator\s*/i, 'Orch ');
  }
  if (level === 'tiny') {
    name = name
      .replace(/\s*\(xhigh\)/i, '(XH)')
      .replace(/\s*\(high\)/i, '(H)')
      .replace(/\s*\(medium\)/i, '(M)')
      .replace(/\s*\(low\)/i, '(L)')
      .replace(/\s*\(max\)/i, '(MAX)');
  }
  return `${colorOverride || theme.fg.accent}${name.trim()}${R}`;
}

function formatMode(cycleMode, theme, colorOverride = '') {
  if (!cycleMode) return '';
  const c = theme.fg;
  if (colorOverride) return `${colorOverride}${cycleMode}${R}`;
  switch (cycleMode) {
    case 'auto':
      return `${c.warn}auto${R}`;
    case 'accept-edits':
      return `${c.ok}accept-edits${R}`;
    case 'plan':
      return `${c.info}plan${R}`;
    default:
      return `${c.text}${cycleMode}${R}`;
  }
}

function formatVimMode(vim, theme, colorOverride = '') {
  const m = vim?.mode;
  if (!m) return '';
  const c = theme.fg;
  const upper = String(m).toUpperCase();
  if (upper === 'INSERT') return `${colorOverride || c.ok}${B}INS${R}`;
  if (upper === 'NORMAL') return `${colorOverride || c.info}${B}NOR${R}`;
  if (upper === 'VISUAL LINE') return `${colorOverride || c.accent}${B}V-L${R}`;
  if (upper === 'VISUAL') return `${colorOverride || c.accent}${B}VIS${R}`;
  return `${colorOverride || c.text}${upper.slice(0, 3)}${R}`;
}

function formatCacheHealth(cacheHitRatio, ctxTokens, theme, lang, compact = false, coldExtraUsd = 0) {
  if (cacheHitRatio === null || !Number.isFinite(cacheHitRatio)) return '';
  const c = theme.fg;
  const dict = I18N[lang] || I18N.zh;
  const pct = Math.round(cacheHitRatio * 100);
  if (cacheHitRatio < 0.25 && ctxTokens >= 80_000) {
    const lossStr = coldExtraUsd >= 0.05 ? ` -${formatUsdShort(coldExtraUsd)}` : '';
    return { text: `${c.danger}${B}${dict.cacheCold}${lossStr}${R}`, alert: true };
  }
  const color = pct >= 80 ? c.ok : pct >= 50 ? c.warn : c.danger;
  return compact ? `${c.muted}c${color}${pct}%${R}` : `${c.muted}${dict.cacheLabel} ${color}${pct}%${R}`;
}

function formatCost(cost, theme, { compact = false, scope = 'session+today', lang = 'zh', colorOverride = '' } = {}) {
  if (!cost || typeof cost.total_usd !== 'number' || cost.total_usd < 0.005) return '';
  const c = theme.fg;
  const dict = I18N[lang] || I18N.zh;
  const prefix = cost.estimated ? '~' : '';
  const mainCol = colorOverride || c.cost;
  const total = formatUsdShort(cost.total_usd);
  const sub =
    !compact && typeof cost.subagent_usd === 'number' && cost.subagent_usd >= 0.01
      ? `${c.muted}+${cost.subagent_usd.toFixed(2)}${R}`
      : '';

  let rollup = '';
  if (scope !== 'session') {
    const parts = [];
    if (typeof cost.today_usd === 'number' && cost.today_usd > cost.total_usd + 0.05) {
      parts.push(
        compact ? `${dict.todayLabel}${formatUsdShort(cost.today_usd)}` : `${dict.todayLabel} ${formatUsdShort(cost.today_usd)}`,
      );
    }
    if (scope === 'all' && !compact && typeof cost.month_usd === 'number' && cost.month_usd > (cost.today_usd || cost.total_usd) + 0.5) {
      parts.push(`30d ${formatUsdShort(cost.month_usd)}`);
    }
    if (parts.length > 0) {
      rollup = `${c.muted}(${parts.join('·')})${R}`;
    }
  }

  return `${mainCol}${prefix}${total}${R}${sub}${rollup}`;
}

function formatActivity(toolCounts, theme, compact = false, colorOverride = '') {
  if (!toolCounts || typeof toolCounts !== 'object') return '';
  const entries = Object.entries(toolCounts)
    .filter(([, n]) => Number.isFinite(n) && n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, compact ? 2 : 3);
  if (entries.length === 0) return '';
  const c = theme.fg;
  const col = colorOverride || c.info;
  const shortMap = { edit: 'e', run: 'r', read: 'rd', find: 'f', agent: 'ag', tool: 't' };
  const body = entries
    .map(([k, n]) => (compact ? `${shortMap[k] || k[0]}${n}` : `${k}×${n}`))
    .join('·');
  return `${col}${body}${R}`;
}

function formatSubagents(subagents, theme, compact = false, colorOverride = '') {
  if (!Array.isArray(subagents)) return '';
  const running = subagents.filter((s) => s && s.status === 'running');
  if (running.length === 0) return '';
  const c = theme.fg;
  const col = colorOverride || c.info;
  if (compact) return `${col}S${running.length}${R}`;
  const names = running
    .map((s) => s.name || s.role || '')
    .filter(Boolean)
    .slice(0, 2);
  const tail = names.length > 0 && running.length <= 3 ? `${c.muted}(${names.join(',')})${R}` : '';
  return `${col}sub:${running.length}${R}${tail}`;
}

function resolveCompactOverride(rawWindowSize) {
  const raw = process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE?.trim();
  if (!raw) return 0;
  if (raw.endsWith('%') && rawWindowSize > 0) {
    const p = parseFloat(raw.slice(0, -1));
    return Number.isFinite(p) && p > 0 ? (p / 100) * rawWindowSize : 0;
  }
  const mMatch = raw.match(/^([\d.]+)\s*m$/i);
  if (mMatch) return parseFloat(mMatch[1]) * 1_000_000;
  const kMatch = raw.match(/^([\d.]+)\s*k$/i);
  if (kMatch) return parseFloat(kMatch[1]) * 1000;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function resolveContextData(ctx) {
  const rawSize = ctx?.context_window_size ?? 0;
  const pctRaw = ctx?.used_percentage;
  const pct = typeof pctRaw === 'number' && Number.isFinite(pctRaw) ? pctRaw : 0;

  let usedTokens = 0;
  if (typeof ctx?.total_input_tokens === 'number' && ctx.total_input_tokens > 0) {
    usedTokens = ctx.total_input_tokens;
  } else if (ctx?.current_usage) {
    const u = ctx.current_usage;
    usedTokens =
      (u.input_tokens ?? 0) +
      (u.output_tokens ?? 0) +
      (u.cache_creation_input_tokens ?? 0) +
      (u.cache_read_input_tokens ?? 0);
  }

  let compactWindow = 0;
  if (usedTokens > 0 && pct > 0) {
    compactWindow = usedTokens / (pct / 100);
    if (rawSize > 0 && compactWindow > rawSize) compactWindow = rawSize;
  }
  if (compactWindow <= 0) compactWindow = resolveCompactOverride(rawSize);
  if (usedTokens === 0 && compactWindow > 0 && pct > 0) usedTokens = (pct / 100) * compactWindow;

  return { usedTokens, compactWindow, pct };
}

function renderContext(ctxData, theme, barStyle, barLen = 8, colorOverride = '', customBar = null, turnsToCompact = null, lang = 'zh') {
  const c = theme.fg;
  const dict = I18N[lang] || I18N.zh;
  const { usedTokens, compactWindow, pct } = ctxData;
  const barColor = pct >= 90 ? c.danger : pct >= 60 ? c.warn : colorOverride || c.info;
  const pctColor = pct >= 90 ? c.danger : pct >= 60 ? c.warn : c.muted;
  const usedRaw = formatTokens(usedTokens);
  const totalStr = compactWindow > 0 ? formatTokens(compactWindow) : '?';
  const usedStr = totalStr.endsWith('K') && usedRaw.endsWith('K') ? usedRaw.slice(0, -1) : usedRaw;
  const pctStr = pct >= 10 || pct === 0 ? `${Math.round(pct)}%` : `${pct.toFixed(1).replace(/\.0$/, '')}%`;
  const etaTail =
    barLen >= 6 && Number.isInteger(turnsToCompact) && turnsToCompact >= 1 && turnsToCompact <= 20
      ? ` ${turnsToCompact <= 2 ? c.danger : c.warn}~${turnsToCompact}${dict.turnsUnit || 't'}${R}`
      : '';

  const nums = `${c.text}${usedStr}${c.muted}/${totalStr}${R} ${pctColor}${pctStr}${R}${etaTail}`;
  const bar = renderProgressBar(pct, barLen, barStyle, barColor, c.muted, customBar);
  return bar ? `${bar} ${nums}` : nums;
}

function renderVcs(dirLabel, vcsInfo, gitDirty, theme, maxCols = Infinity, colorOverride = '') {
  if (!dirLabel) return '';
  const c = theme.fg;
  const dirCol = colorOverride || c.dir;
  const branch = vcsInfo?.branch || '';
  if (!branch) return `${dirCol}${truncateText(dirLabel, maxCols)}${R}`;

  let suffixPlain = '';
  let suffixStyled = '';
  if (gitDirty) {
    if (gitDirty.dirty) {
      suffixPlain += '*';
      suffixStyled += `${c.warn}*${R}`;
    }
    if (gitDirty.ahead > 0) {
      suffixPlain += `↑${gitDirty.ahead}`;
      suffixStyled += `${c.ok}↑${gitDirty.ahead}${R}`;
    }
    if (gitDirty.behind > 0) {
      suffixPlain += `↓${gitDirty.behind}`;
      suffixStyled += `${c.danger}↓${gitDirty.behind}${R}`;
    }
  }
  const wtPlain = vcsInfo?.isWorktree ? ' wt' : '';
  const wtStyled = vcsInfo?.isWorktree ? `${c.muted} wt${R}` : '';

  const fullPlain = `${dirLabel}(${branch}${suffixPlain}${wtPlain})`;
  if (displayWidth(fullPlain) <= maxCols) {
    return `${dirCol}${dirLabel}${c.muted}(${c.branch}${branch}${suffixStyled}${wtStyled}${c.muted})${R}`;
  }
  const extraW = displayWidth(suffixPlain) + 2;
  const branchBudget = Math.max(6, Math.floor((maxCols - extraW) * 0.55));
  const dirBudget = Math.max(4, maxCols - extraW - Math.min(displayWidth(branch), branchBudget));
  return `${dirCol}${truncateText(dirLabel, dirBudget)}${c.muted}(${c.branch}${truncateText(branch, branchBudget)}${suffixStyled}${c.muted})${R}`;
}

function resolveStateTone(data) {
  if (data.tool_confirmation_pending) return 'warn';
  switch (data.agent_state) {
    case 'idle':
    case undefined:
      return 'ok';
    case 'working':
      return 'info';
    case 'tool_use':
      return 'accent';
    case 'thinking':
    case 'authenticating':
      return 'warn';
    case 'reviewing':
      return 'info';
    case 'initializing':
      return 'muted';
    case 'error':
      return 'danger';
    default:
      return 'ok';
  }
}

function reinjectBg(str, bgAnsi, defaultFg = '') {
  if (!bgAnsi) return str;
  const restore = `${R}${bgAnsi}${defaultFg}`;
  return `${bgAnsi}${defaultFg}${str.replace(/\x1b\[0?m/g, restore)}${R}`;
}

function normalizeSeg(seg) {
  if (!seg) return null;
  if (typeof seg === 'string') return { text: seg, alert: false, slotPad: 0, isState: false };
  return seg.text ? { text: seg.text, alert: Boolean(seg.alert), slotPad: seg.slotPad || 0, isState: Boolean(seg.isState) } : null;
}

function centerPad(str, extra) {
  if (extra <= 0) return ` ${str} `;
  const left = 1 + Math.floor(extra / 2);
  const right = 1 + Math.ceil(extra / 2);
  return `${' '.repeat(left)}${str}${' '.repeat(right)}`;
}

function joinSegments(parts, theme, cfg, side = 'left', stateTone = 'ok', roomy = true) {
  const clean = parts.map(normalizeSeg).filter(Boolean);
  if (clean.length === 0) return '';

  if (cfg.styleMode === 'blocks' || cfg.styleMode === 'powerline') {
    const isBlocks = cfg.styleMode === 'blocks';
    const leftPalette = theme.powerlineBg;
    const rightPalette = theme.powerlineRightBg || leftPalette;
    const arrows = isBlocks ? ['', ''] : cfg.powerlineArrows || theme.powerlineArrows || ['', ''];
    const [leftArrow, rightArrow] = arrows;
    const statePal = theme.stateBg?.[stateTone] || leftPalette[0];

    if (side === 'left') {
      let out = '';
      for (let i = 0; i < clean.length; i++) {
        const seg = clean[i];
        const isAlert = seg.alert;
        const alertPal = theme.stateBg?.danger || leftPalette[i % leftPalette.length];
        const pal = isAlert ? alertPal : i === 0 ? statePal : leftPalette[i % leftPalette.length];
        const nextIsAlert = i + 1 < clean.length && clean[i + 1].alert;
        const nextPal =
          i + 1 < clean.length
            ? nextIsAlert
              ? alertPal
              : leftPalette[(i + 1) % leftPalette.length]
            : null;
        const plain = stripAnsi(seg.text);
        const bold = i === 0 || isAlert ? B : '';
        // Center state glyphs symmetrically inside solid ribbon blocks so padding never looks lopsided.
        const padded = seg.isState ? centerPad(plain, seg.slotPad) : ` ${plain} `;
        out += `${pal.bg}${pal.fg}${bold}${padded}${R}`;
        if (leftArrow) {
          out += nextPal ? `${nextPal.bg}${pal.edge}${leftArrow}${R}` : `${pal.edge}${leftArrow}${R}`;
        }
      }
      return out;
    }

    let out = '';
    let prevBg = '';
    for (let i = 0; i < clean.length; i++) {
      const seg = clean[i];
      const pal = rightPalette[i % rightPalette.length];
      const isAlert = seg.alert;
      const segBg = isAlert && theme.pill?.alertBg ? theme.pill.alertBg : pal.bg;
      const segEdge = isAlert && theme.pill?.alertEdge ? theme.pill.alertEdge : pal.edge;
      if (rightArrow) {
        out += `${prevBg}${segEdge}${rightArrow}${R}`;
      }
      // Preserve inner semantic colors (green/yellow/red quota, cold-cache alert, cost) on dark right surfaces!
      out += reinjectBg(` ${seg.text} `, segBg, pal.fg);
      prevBg = segBg;
    }
    return `${out}${R}`;
  }

  if (cfg.styleMode === 'pill') {
    const pill = theme.pill || { bg: '\x1b[100m', edge: '\x1b[90m', alertBg: '\x1b[41m', alertEdge: '\x1b[31m' };
    const customCaps = cfg.caps || theme.caps || null;
    const hasRoundCaps = Array.isArray(customCaps) && customCaps.length === 2 && customCaps[0] && customCaps[1];
    const gap = roomy ? '  ' : ' ';
    return clean
      .map((seg) => {
        const alert = seg.alert;
        const bg = alert ? pill.alertBg || pill.bg : pill.bg;
        const edge = alert ? pill.alertEdge || pill.edge : pill.edge;
        const extPad = seg.slotPad > 0 ? ' '.repeat(seg.slotPad) : '';
        if (hasRoundCaps) {
          const isNerdFillCap = customCaps[0] === '' || customCaps[0] === '' || customCaps[0] === '';
          if (isNerdFillCap) {
            return `${edge}${customCaps[0]}${R}${reinjectBg(seg.text, bg, theme.fg.text)}${edge}${customCaps[1]}${R}${extPad}`;
          }
          return `${theme.fg.muted}${customCaps[0]}${R}${reinjectBg(` ${seg.text} `, bg, theme.fg.text)}${theme.fg.muted}${customCaps[1]}${R}${extPad}`;
        }
        return `${reinjectBg(` ${seg.text} `, bg, theme.fg.text)}${extPad}`;
      })
      .join(gap);
  }

  if (cfg.styleMode === 'capsule') {
    const m = theme.fg.muted;
    const [capL, capR] = cfg.caps || theme.caps || ['[', ']'];
    return clean
      .map((seg) => {
        const extPad = seg.slotPad > 0 ? ' '.repeat(seg.slotPad) : '';
        return `${m}${capL}${R}${seg.text}${m}${capR}${R}${extPad}`;
      })
      .join(roomy ? '  ' : ' ');
  }

  const rawSep = SEPARATOR_STYLES[cfg.separator] ?? ' · ';
  const sep = `${theme.fg.muted}${rawSep === '' ? ' · ' : rawSep}${R}`;
  return clean.map((seg) => (seg.slotPad > 0 ? `${seg.text}${' '.repeat(seg.slotPad)}` : seg.text)).join(sep);
}

/**
 * Computes the canonical telemetry snapshot once (shared by ANSI HUD, plugins, and `--json` headless output).
 */
export function collectTelemetrySnapshot(data = {}, cfg = loadConfig(), nowMs = Date.now(), externalStore = null) {
  const dict = I18N[cfg.language] || I18N.zh;
  const enabled = cfg.widgets || {};
  const wOpts = cfg.widgetOptions || {};

  const currentDir = data.workspace?.current_dir || data.cwd || '';
  let dirLabel = '';
  if (currentDir) {
    const resolved = path.resolve(currentDir);
    const base = path.basename(resolved) || resolved;
    if (wOpts.vcsPathStyle === 'parent') {
      const parent = path.basename(path.dirname(resolved));
      dirLabel = parent && parent !== base ? `${parent}/${base}` : base;
    } else {
      dirLabel = base;
    }
  }
  const vcsInfo = currentDir
    ? detectVcsInfo(currentDir, data.vcs?.type || '')
    : { type: '', branch: '', root: '', isWorktree: false };
  const gitDirty =
    enabled.vcs !== false && wOpts.vcsDirty !== false && vcsInfo.type === 'git' && vcsInfo.root && !externalStore
      ? detectGitDirtyStatus(vcsInfo.root, nowMs)
      : data.git_dirty || null;

  const runningSubagents = Array.isArray(data.subagents)
    ? data.subagents.filter((s) => s && s.status === 'running').length
    : 0;
  const pendingInput = data.pending_input_count ?? 0;

  const ctxData = resolveContextData(data.context_window);
  const cu = data.context_window?.current_usage;
  const cacheTotal = (cu?.input_tokens ?? 0) + (cu?.cache_read_input_tokens ?? 0);
  const cacheHitRatio = cacheTotal >= 20_000 ? (cu?.cache_read_input_tokens ?? 0) / cacheTotal : null;
  const modelId = data.model?.id || data.model?.display_name || '';
  const coldExtraUsd =
    cacheHitRatio !== null && cacheHitRatio < 0.25 && ctxData.usedTokens >= 80_000 && (cu?.input_tokens ?? 0) > 0
      ? Math.max(0, computeStepUsd(modelId, cu.input_tokens, 0, 0) - computeStepUsd(modelId, 0, cu.input_tokens, 0))
      : 0;

  const { fiveH, weekly } = pickQuotaPair(data.quota, data.model);
  const metaInput = {
    sessionId: data.conversation_id || data.session_id || 'default',
    agentState: data.agent_state,
    model: data.model,
    planTier: data.plan_tier,
    runningSubagents,
    taskCount: data.task_count ?? 0,
    ctxTokens: ctxData.usedTokens,
    cacheHitRatio,
    timeZone: cfg.timeZone || '',
  };

  let rateRes;
  if (externalStore) {
    rateRes = evaluateQuotaRates(externalStore, { fiveH, weekly }, metaInput, nowMs);
  } else {
    // v0.2.0: immutable append-only fact log (`quota-log.jsonl`) + disposable replayable view (`quota-view.json`).
    const fTiming = fiveH?.bucket ? resolveResetTiming(fiveH.bucket, nowMs) : null;
    const wTiming = weekly?.bucket ? resolveResetTiming(weekly.bucket, nowMs) : null;
    rateRes = evaluateWithFactLog(
      cfg.rateStateFile,
      { fiveH, weekly },
      {
        ...metaInput,
        fiveHResetAtMs: fTiming?.resetAtMs,
        weeklyResetAtMs: wTiming?.resetAtMs,
      },
      nowMs,
    );
  }

  const quotaItems = [
    buildQuotaItem('5h', '5h', fiveH, rateRes.fiveH, nowMs),
    buildQuotaItem(dict.weeklyLabel, 'weekly', weekly, rateRes.weekly, nowMs),
  ].filter(Boolean);

  const customResolved =
    enabled.custom !== false && Array.isArray(cfg.customWidgets) && cfg.customWidgets.length > 0
      ? resolveCustomWidgets(cfg.customWidgets, nowMs)
      : [];

  const needTranscript = enabled.cost !== false || enabled.activity !== false || enabled.duration !== false || enabled.context !== false;
  const telemetry = needTranscript ? readTranscriptTelemetry(data, nowMs) : null;
  const deltaPerTurn = telemetry?.ctxDeltaPerTurn || 0;
  const turnsToCompact =
    ctxData.compactWindow > 0 && ctxData.pct >= 65 && ctxData.pct < 100 && deltaPerTurn >= 500
      ? Math.max(1, Math.ceil((ctxData.compactWindow - ctxData.usedTokens) / deltaPerTurn))
      : null;

  let resolvedCost = null;
  if (enabled.cost !== false) {
    const hasOfficial = data.cost && typeof data.cost.total_usd === 'number' && data.cost.total_usd >= 0.005;
    if (hasOfficial) {
      resolvedCost = {
        ...data.cost,
        today_usd: data.cost.today_usd ?? telemetry?.cost?.today_usd,
        month_usd: data.cost.month_usd ?? telemetry?.cost?.month_usd,
      };
    } else {
      resolvedCost = telemetry?.cost || null;
    }
  }

  const toolCounts = data.activity || telemetry?.toolCounts || null;
  const durationSec =
    typeof data.session_duration_sec === 'number' ? data.session_duration_sec : (telemetry?.durationSec ?? null);

  return {
    nowMs,
    dirLabel,
    vcsInfo,
    gitDirty,
    runningSubagents,
    pendingInput,
    ctxData,
    turnsToCompact,
    cacheHitRatio,
    coldExtraUsd,
    rateRes,
    quotaItems,
    customResolved,
    resolvedCost,
    toolCounts,
    durationSec,
  };
}

/**
 * Headless structured telemetry output for `--json` CLI mode and external tools (tmux, Waybar, VS Code, etc.).
 */
export function renderStatusLineJson(data = {}, cfg = loadConfig(), nowMs = Date.now(), externalStore = null) {
  const snap = collectTelemetrySnapshot(data, cfg, nowMs, externalStore);
  const fiveHItem = snap.quotaItems.find((q) => q.kind === '5h') || null;
  const weeklyItem = snap.quotaItems.find((q) => q.kind === 'weekly') || null;
  const formatQuota = (item) =>
    item
      ? {
          remainingPct: item.pct,
          remainingFraction: item.remFraction,
          resetSec: item.resetSec,
          ratePct: item.ratePct,
          rateUnit: item.rateUnit,
          etaSec: item.etaSec,
          etaRange: item.etaRange,
          willExhaustEarly: Boolean(
            Number.isFinite(item.etaSec) &&
              item.etaSec > 0 &&
              Number.isFinite(item.resetSec) &&
              item.resetSec > 0 &&
              item.etaSec < item.resetSec,
          ),
        }
      : null;

  return {
    timestamp: nowMs,
    agent: {
      state: data.tool_confirmation_pending ? 'confirm' : data.agent_state || 'idle',
      confirmPending: Boolean(data.tool_confirmation_pending),
      cycleMode: data.cycle_mode || null,
      name: data.agent?.name || null,
      runningSubagents: snap.runningSubagents,
      pendingInputs: snap.pendingInput,
    },
    model: {
      id: data.model?.id || null,
      displayName: data.model?.display_name || null,
      effort: data.model?.effort || null,
    },
    context: {
      usedTokens: snap.ctxData.usedTokens,
      compactWindow: snap.ctxData.compactWindow,
      usedPct: snap.ctxData.pct,
      turnsToCompact: snap.turnsToCompact,
    },
    cache: {
      hitRatio: snap.cacheHitRatio,
      cold: Boolean(snap.cacheHitRatio !== null && snap.cacheHitRatio < 0.25 && snap.ctxData.usedTokens >= 80_000),
      coldLossUsd: snap.coldExtraUsd > 0 ? Number(snap.coldExtraUsd.toFixed(4)) : 0,
    },
    quota: {
      fiveH: formatQuota(fiveHItem),
      weekly: formatQuota(weeklyItem),
    },
    cost: snap.resolvedCost,
    vcs: {
      dir: snap.dirLabel,
      type: snap.vcsInfo.type || null,
      branch: snap.vcsInfo.branch || null,
      isWorktree: Boolean(snap.vcsInfo.isWorktree),
      dirty: snap.gitDirty,
    },
    activity: snap.toolCounts,
    durationSec: snap.durationSec,
  };
}

export function renderStatusLine(
  data = {},
  cfg = loadConfig(),
  nowMs = Date.now(),
  externalStore = null,
  pluginWidgets = null,
) {
  const theme = getTheme(cfg.theme, cfg.customTheme);
  const c = theme.fg;
  const enabled = cfg.widgets || {};
  const wColors = cfg.widgetColors || {};
  const wOpts = cfg.widgetOptions || {};
  const customBar = cfg.customBar || theme.customBar || null;

  const snap = collectTelemetrySnapshot(data, cfg, nowMs, externalStore);
  const {
    dirLabel,
    vcsInfo,
    gitDirty,
    pendingInput,
    ctxData,
    turnsToCompact,
    cacheHitRatio,
    coldExtraUsd,
    quotaItems,
    customResolved,
    resolvedCost,
    toolCounts,
    durationSec,
  } = snap;

  // Lazy plugin context object constructed only if a plugin widget is invoked
  let pluginCtx = null;
  const getPluginCtx = () => {
    if (!pluginCtx) {
      pluginCtx = {
        data,
        context: ctxData,
        cache: {
          hitRatio: cacheHitRatio,
          cold: Boolean(cacheHitRatio !== null && cacheHitRatio < 0.25 && ctxData.usedTokens >= 80_000),
        },
        quota: {
          fiveH: quotaItems.find((q) => q.kind === '5h') || null,
          weekly: quotaItems.find((q) => q.kind === 'weekly') || null,
        },
        rate: snap.rateRes,
        cost: resolvedCost,
        vcs: { dir: dirLabel, ...vcsInfo, dirty: gitDirty },
        activity: toolCounts,
        durationSec,
        theme,
        lang: cfg.language,
        ansi: { R, B, DIM, resolveColor, renderProgressBar, formatDuration, displayWidth },
      };
    }
    return pluginCtx;
  };

  const renderWidget = (name, opt) => {
    if (!name) return '';
    // Inline static text segment: "text:PROD"
    if (name.startsWith('text:')) {
      const txt = name.slice(5);
      if (!txt) return '';
      const col = resolveColor(wColors[name], theme) || c.text;
      return `${col}${txt}${R}`;
    }
    if (enabled[name] === false) return '';
    const colOverride = resolveColor(wColors[name], theme);
    const wrapBold = (s) => {
      if (!s || !wOpts.globalBold) return s;
      if (typeof s === 'string') return `${B}${s}${R}`;
      return { ...s, text: `${B}${s.text}${R}` };
    };

    switch (name) {
      case 'state':
        return wrapBold(formatState(data, theme, cfg.language));
      case 'model':
        return wrapBold(renderModel(data.model, theme, opt.model, colOverride));
      case 'agent':
        return data.agent?.name ? wrapBold(`${colOverride || c.info}@${data.agent.name}${R}`) : '';
      case 'mode':
        return wrapBold(formatMode(data.cycle_mode, theme, colOverride));
      case 'vim':
        return wrapBold(formatVimMode(data.vim, theme, colOverride));
      case 'sandbox':
        return data.sandbox?.enabled ? wrapBold(`${colOverride || c.ok}sbx${R}`) : '';
      case 'vcs':
        return wrapBold(renderVcs(dirLabel, vcsInfo, gitDirty, theme, opt.maxVcs, colOverride));
      case 'context':
        return wrapBold(renderContext(ctxData, theme, cfg.barStyle, opt.barLen, colOverride, customBar, turnsToCompact, cfg.language));
      case 'cache':
        return wrapBold(formatCacheHealth(cacheHitRatio, ctxData.usedTokens, theme, cfg.language, opt.compactBadges, opt.dropSuffix ? 0 : coldExtraUsd));
      case 'quota': {
        if (cfg.quotaMode === 'off') return '';
        const dot = `${c.muted} · ${R}`;
        const items = quotaItems
          .map((q) => ({
            text: renderQuotaItem(q, theme, { ...opt, quotaMode: cfg.quotaMode, lang: cfg.language }),
            alert:
              cfg.quotaMode === 'hybrid' &&
              Number.isFinite(q.etaSec) &&
              q.etaSec > 0 &&
              Number.isFinite(q.resetSec) &&
              q.resetSec > 0 &&
              q.etaSec < q.resetSec,
          }))
          .filter((x) => x.text);
        if (items.length === 0) return '';
        return wrapBold({ text: items.map((x) => x.text).join(dot), alert: items.some((x) => x.alert) });
      }
      case 'cost':
        return wrapBold(
          formatCost(resolvedCost, theme, {
            compact: opt.compactBadges,
            scope: wOpts.costScope || 'session+today',
            lang: cfg.language,
            colorOverride: colOverride,
          }),
        );
      case 'activity':
        return wrapBold(formatActivity(toolCounts, theme, opt.compactBadges, colOverride));
      case 'duration':
        return Number.isFinite(durationSec) && durationSec >= 60
          ? wrapBold(`${colOverride || c.muted}⏱ ${formatDuration(durationSec, true)}${R}`)
          : '';
      case 'clock': {
        const d = new Date(nowMs);
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return wrapBold(`${colOverride || c.muted}${hh}:${mm}${R}`);
      }
      case 'subagents':
        return wrapBold(formatSubagents(data.subagents, theme, opt.compactBadges, colOverride));
      case 'artifacts':
        return (data.artifact_count ?? 0) > 0
          ? wrapBold(`${colOverride || c.muted}${opt.compactBadges ? 'A' : 'art:'}${c.text}${data.artifact_count}${R}`)
          : '';
      case 'queued':
        return pendingInput > 0
          ? wrapBold(`${colOverride || c.accent}${opt.compactBadges ? `Q${pendingInput}` : `Q:${pendingInput}`}${R}`)
          : '';
      case 'custom': {
        if (customResolved.length === 0) return '';
        return wrapBold(
          customResolved
            .map((cw) => {
              const col = colOverride || c[cw.color] || c.info;
              return cw.label ? `${c.muted}${cw.label}:${col}${cw.value}${R}` : `${col}${cw.value}${R}`;
            })
            .join(' '),
        );
      }
      default: {
        // Plugin widget lookup: supports both `myWidget` and `plugin:myWidget`
        if (pluginWidgets && typeof pluginWidgets === 'object') {
          const pid = name.startsWith('plugin:') ? name.slice(7) : name;
          const pDef = pluginWidgets[pid];
          if (pDef) {
            const fidelity = opt.barLen >= 8 ? 'full' : opt.compactBadges && opt.dropSuffix ? 'micro' : 'compact';
            const res = runPluginWidget(pDef, getPluginCtx(), { ...opt, fidelity, lang: cfg.language });
            if (!res || !res.text) return '';
            const col = colOverride || resolveColor(res.color, theme) || (res.urgency === 'danger' ? c.danger : res.urgency === 'warn' ? c.warn : '');
            const boldPrefix = res.urgency === 'danger' ? B : '';
            const text = col ? `${col}${boldPrefix}${res.text}${R}` : res.text;
            return wrapBold({ text, alert: res.urgency === 'danger' });
          }
        }
        return '';
      }
    }
  };

  const indent = ' '.repeat(cfg.indent ?? 2);
  const cols = Number.isFinite(data.terminal_width) && data.terminal_width > 0 ? data.terminal_width : 100;
  const innerWidth = Math.max(40, cols - (cfg.indent ?? 2) - 3);

  const stateTone = resolveStateTone(data);

  const buildFlexRow = (leftNames, rightNames, opt, rowStyleOverride = null) => {
    const rowCfg = rowStyleOverride ? { ...cfg, styleMode: rowStyleOverride } : cfg;
    const roomy = !opt.compactBadges;
    const leftParts = leftNames.map((w) => renderWidget(w, opt)).filter(Boolean);
    const rightParts = rightNames.map((w) => renderWidget(w, opt)).filter(Boolean);
    const left = joinSegments(leftParts, theme, rowCfg, 'left', stateTone, roomy);
    let right = '';
    if (
      rowCfg.styleMode === 'plain' &&
      rightParts.length >= 2 &&
      rightNames[0] === 'context' &&
      enabled.context !== false
    ) {
      const ctxPart = normalizeSeg(renderWidget('context', opt))?.text || '';
      const rest = rightNames.slice(1).map((w) => renderWidget(w, opt)).filter(Boolean);
      const restJoined = joinSegments(rest, theme, rowCfg, 'right', stateTone, roomy);
      right = restJoined ? `${ctxPart}${c.muted} │ ${R}${restJoined}` : ctxPart;
    } else {
      right = joinSegments(rightParts, theme, rowCfg, 'right', stateTone, roomy);
    }
    return joinFlex(left, right, innerWidth, 2);
  };

  const TIERS = [
    { model: 'full', barLen: 8, compactDuration: false, dropSuffix: false, compactBadges: false, maxVcs: Infinity },
    { model: 'full', barLen: 6, compactDuration: true, dropSuffix: false, compactBadges: true, maxVcs: 30 },
    { model: 'short', barLen: 6, compactDuration: true, dropSuffix: false, compactBadges: true, maxVcs: 26 },
    { model: 'tiny', barLen: 6, compactDuration: true, dropSuffix: false, compactBadges: true, maxVcs: 24 },
    { model: 'tiny', barLen: 4, compactDuration: true, dropSuffix: true, compactBadges: true, maxVcs: 20 },
    { model: 'tiny', barLen: 0, compactDuration: true, dropSuffix: true, compactBadges: true, maxVcs: 16 },
  ];

  const renderAdaptiveRow = (leftNames, rightNames, rowStyleOverride = null) => {
    const rowCfg = rowStyleOverride ? { ...cfg, styleMode: rowStyleOverride } : cfg;
    for (const tier of TIERS) {
      const line = buildFlexRow(leftNames, rightNames, tier, rowStyleOverride);
      if (line !== null) return line;
    }
    const fallbackOpt = { model: 'tiny', barLen: 0, compactDuration: true, dropSuffix: true, compactBadges: true, maxVcs: 14 };
    const allParts = [...leftNames, ...rightNames].map((w) => renderWidget(w, fallbackOpt)).filter(Boolean);
    return joinSegments(allParts, theme, rowCfg, 'left', stateTone, false);
  };

  // Multi-row background-filled styles (pill / blocks / powerline) automatically layer:
  // Row 1 keeps the styled capsules/blocks while Row 2+ renders clean plain telemetry
  // so adjacent rows never weld together vertically and terminal lineHeight breathes naturally.
  const resolveRowStyle = (row, idx) => {
    if (row?.styleMode) return row.styleMode;
    if (idx > 0 && ['pill', 'blocks', 'powerline'].includes(cfg.styleMode)) {
      return 'plain';
    }
    return null;
  };

  // Mode 1: Custom freeform 1..3 rows (respects user-designed rows with per-row 6-tier compaction!)
  if (cfg.layout === 'custom' && Array.isArray(cfg.rows) && cfg.rows.length > 0) {
    const rendered = cfg.rows
      .map((r, idx) => renderAdaptiveRow(r.left || [], r.right || [], resolveRowStyle(r, idx)))
      .filter((line) => stripAnsi(line).trim().length > 0);
    if (rendered.length > 0) {
      return rendered.map((l) => `${indent}${l}`).join('\n') + '\n';
    }
  }

  // Mode 2: Auto 1-line with 6-tier compaction, falling back to balanced 2-row HUD when narrow
  if (cfg.layout === 'auto') {
    const r0 = Array.isArray(cfg.rows) && cfg.rows.length === 1 ? cfg.rows[0] : null;
    const singleLeft = r0 ? r0.left : cfg.leftWidgets;
    const singleRight = r0 ? r0.right : cfg.rightWidgets;
    for (const tier of TIERS) {
      const line = buildFlexRow(singleLeft, singleRight, tier);
      if (line !== null) return `${indent}${line}\n`;
    }
  }

  // Mode 3: Balanced 2-row layout (forced by `two-line` / `hud-2line` or narrow `auto` fallback)
  const twoLineRows =
    Array.isArray(cfg.rows) && cfg.rows.length >= 2
      ? cfg.rows.slice(0, 3)
      : buildDefaultTwoLineRows(cfg.leftWidgets, cfg.rightWidgets);

  const renderedRows = twoLineRows
    .map((r, idx) => renderAdaptiveRow(r.left || [], r.right || [], resolveRowStyle(r, idx)))
    .filter((line) => stripAnsi(line).trim().length > 0);

  return renderedRows.map((l) => `${indent}${l}`).join('\n') + '\n';
}

function parseCliArgs(argv) {
  const overrides = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => argv[++i];
    if (arg === '--json') {
      overrides.json = true;
    } else if (arg === '--preset' && argv[i + 1]) {
      const p = next().toLowerCase();
      if (VALID_PRESETS.includes(p)) overrides.preset = p;
    } else if (arg === '--theme' && argv[i + 1]) {
      overrides.theme = next().toLowerCase();
    } else if (arg === '--bar' && argv[i + 1]) {
      const b = next().toLowerCase();
      if (VALID_BAR_STYLES.includes(b)) overrides.barStyle = b;
    } else if (arg === '--sep' && argv[i + 1]) {
      const s = next().toLowerCase();
      if (VALID_SEPARATORS.includes(s)) overrides.separator = s;
    } else if (arg === '--mode' && argv[i + 1]) {
      const m = next().toLowerCase();
      if (VALID_QUOTA_MODES.includes(m)) overrides.quotaMode = m;
    } else if (arg.startsWith('--mode=')) {
      const m = arg.slice(7).toLowerCase();
      if (VALID_QUOTA_MODES.includes(m)) overrides.quotaMode = m;
    } else if (arg === '--lang' && argv[i + 1]) {
      const l = normalizeLanguage(next());
      if (l && VALID_LANGUAGES.includes(l)) overrides.language = l;
    } else if (arg.startsWith('--lang=')) {
      const l = normalizeLanguage(arg.slice(7));
      if (l && VALID_LANGUAGES.includes(l)) overrides.language = l;
    }
  }
  return overrides;
}

export async function runStatusLineCli(argv = process.argv.slice(2)) {
  const raw = await readStdin();
  let data = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = {};
    }
  }
  loadUserThemes();
  let cfg = loadConfig();
  const cli = parseCliArgs(argv);
  const asJson = Boolean(cli.json);
  delete cli.json;
  if (cli.preset) cfg = applyPreset(cfg, cli.preset);
  cfg = { ...cfg, ...cli };

  if (asJson) {
    process.stdout.write(`${JSON.stringify(renderStatusLineJson(data, cfg), null, 2)}\n`);
    return;
  }

  const { widgets: pluginWidgets } = await loadPlugins(cfg);
  process.stdout.write(renderStatusLine(data, cfg, Date.now(), null, pluginWidgets));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  await runStatusLineCli();
}
