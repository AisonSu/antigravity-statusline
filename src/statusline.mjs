#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPreset, loadConfig, VALID_LANGUAGES, VALID_QUOTA_MODES } from './config.mjs';
import { estimateSessionCostUsd } from './cost-estimator.mjs';
import { resolveCustomWidgets } from './custom-widgets.mjs';
import { evaluateQuotaRates, loadRateStore, resolveResetTiming, saveRateStore } from './rate-engine.mjs';
import { B, getTheme, R, renderProgressBar, SEPARATOR_STYLES, VALID_BAR_STYLES, VALID_PRESETS, VALID_SEPARATORS, VALID_THEMES } from './themes.mjs';
import { detectVcsInfo } from './vcs.mjs';

const I18N = {
  zh: {
    states: {
      confirm: '确认',
      idle: '待命',
      working: '运行',
      tool_use: '工具',
      thinking: '思考',
      reviewing: '审查',
      authenticating: '认证',
      initializing: '启动',
      error: '报错',
      default: '等待',
    },
    weeklyLabel: '周',
    empty: '已用完',
    emptyShort: '空',
    plenty: '充裕',
    etaSuffix: '完',
    cacheCold: '冷缓存!',
    cacheLabel: '缓存',
  },
  en: {
    states: {
      confirm: 'ALLOW',
      idle: 'READY',
      working: 'WORK ',
      tool_use: 'TOOL ',
      thinking: 'THINK',
      reviewing: 'CHECK',
      authenticating: 'AUTH ',
      initializing: 'INIT ',
      error: 'ERROR',
      default: 'WAIT ',
    },
    weeklyLabel: '7d',
    empty: 'empty',
    emptyShort: '0',
    plenty: 'plenty',
    etaSuffix: ' left',
    cacheCold: 'COLD!',
    cacheLabel: 'cache',
  },
};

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
  };
}

function renderQuotaItem(item, theme, { quotaMode = 'rate', lang = 'zh', compactDuration = false, dropSuffix = false } = {}) {
  if (!item || quotaMode === 'off') return '';
  const c = theme.fg;
  const dict = I18N[lang] || I18N.zh;
  const { label, pct, remFraction, resetSec, etaSec, etaRange, ratePct, rateUnit } = item;
  const resetStr =
    pct < 100 && Number.isFinite(resetSec) && resetSec > 0 ? formatDuration(resetSec, compactDuration) : '';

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
        const suffix = dropSuffix ? '' : dict.etaSuffix;
        metricFormatted = dropSuffix ? `${warnColor}${body}${R}` : `${warnColor}~${body}${suffix}${R}`;
      }
    }
  }

  const pctColor = pct <= 15 ? c.danger : pct <= 40 ? c.warn : c.ok;
  const pctText = `${pctColor}${B}${pct}%${R}`;

  const innerParts = [];
  if (resetStr) innerParts.push(`${c.muted}${resetStr}${R}`);
  if (metricFormatted) innerParts.push(metricFormatted);
  const tail = innerParts.length > 0 ? `${c.muted}(${R}${innerParts.join(joiner)}${c.muted})${R}` : '';

  return `${c.muted}${label} ${R}${pctText}${tail}`;
}

function formatState(data, theme, lang = 'zh') {
  const c = theme.fg;
  const dict = (I18N[lang] || I18N.zh).states;
  let label = dict.idle;
  let color = c.ok;
  let bold = '';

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
        break;
      default:
        label = dict.default;
        color = c.text;
        break;
    }
  }

  return `${color}${bold}● ${label}${R}`;
}

function renderModel(model, theme, level = 'full') {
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
  return `${theme.fg.accent}${name.trim()}${R}`;
}

function formatMode(cycleMode, theme) {
  if (!cycleMode) return '';
  const c = theme.fg;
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

function formatVimMode(vim, theme) {
  const m = vim?.mode;
  if (!m) return '';
  const c = theme.fg;
  const upper = String(m).toUpperCase();
  if (upper === 'INSERT') return `${c.ok}${B}INS${R}`;
  if (upper === 'NORMAL') return `${c.info}${B}NOR${R}`;
  if (upper === 'VISUAL LINE') return `${c.accent}${B}V-L${R}`;
  if (upper === 'VISUAL') return `${c.accent}${B}VIS${R}`;
  return `${c.text}${upper.slice(0, 3)}${R}`;
}

function formatCacheHealth(cacheHitRatio, ctxTokens, theme, lang, compact = false) {
  if (cacheHitRatio === null || !Number.isFinite(cacheHitRatio)) return '';
  const c = theme.fg;
  const dict = I18N[lang] || I18N.zh;
  const pct = Math.round(cacheHitRatio * 100);
  if (cacheHitRatio < 0.25 && ctxTokens >= 80_000) {
    return `${c.danger}${B}${dict.cacheCold}${R}`;
  }
  const color = pct >= 80 ? c.ok : pct >= 50 ? c.warn : c.danger;
  return compact ? `${c.muted}c${color}${pct}%${R}` : `${c.muted}${dict.cacheLabel} ${color}${pct}%${R}`;
}

function formatCost(cost, theme, compact = false) {
  if (!cost || typeof cost.total_usd !== 'number' || cost.total_usd < 0.005) return '';
  const c = theme.fg;
  const prefix = cost.estimated ? '~' : '';
  const total = cost.total_usd >= 10 ? cost.total_usd.toFixed(1) : cost.total_usd.toFixed(2);
  const sub = !compact && typeof cost.subagent_usd === 'number' && cost.subagent_usd >= 0.01
    ? `${c.muted}+${cost.subagent_usd.toFixed(2)}${R}`
    : '';
  return `${c.cost}${prefix}$${total}${R}${sub}`;
}

function formatSubagents(subagents, theme, compact = false) {
  if (!Array.isArray(subagents)) return '';
  const running = subagents.filter((s) => s && s.status === 'running');
  if (running.length === 0) return '';
  const c = theme.fg;
  if (compact) return `${c.info}S${running.length}${R}`;
  const names = running
    .map((s) => s.name || s.role || '')
    .filter(Boolean)
    .slice(0, 2);
  const tail = names.length > 0 && running.length <= 3 ? `${c.muted}(${names.join(',')})${R}` : '';
  return `${c.info}sub:${running.length}${R}${tail}`;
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

function renderContext(ctxData, theme, barStyle, barLen = 8) {
  const c = theme.fg;
  const { usedTokens, compactWindow, pct } = ctxData;
  const barColor = pct >= 90 ? c.danger : pct >= 60 ? c.warn : c.info;
  const pctColor = pct >= 90 ? c.danger : pct >= 60 ? c.warn : c.muted;
  const usedRaw = formatTokens(usedTokens);
  const totalStr = compactWindow > 0 ? formatTokens(compactWindow) : '?';
  const usedStr = totalStr.endsWith('K') && usedRaw.endsWith('K') ? usedRaw.slice(0, -1) : usedRaw;
  const pctStr = pct >= 10 || pct === 0 ? `${Math.round(pct)}%` : `${pct.toFixed(1).replace(/\.0$/, '')}%`;

  const nums = `${c.text}${usedStr}${c.muted}/${totalStr}${R} ${pctColor}${pctStr}${R}`;
  const bar = renderProgressBar(pct, barLen, barStyle, barColor, c.muted);
  return bar ? `${bar} ${nums}` : nums;
}

function renderVcs(dirName, branch, theme, maxCols = Infinity) {
  if (!dirName) return '';
  const c = theme.fg;
  if (!branch) return `${c.dir}${truncateText(dirName, maxCols)}${R}`;
  const full = `${dirName}(${branch})`;
  if (displayWidth(full) <= maxCols) {
    return `${c.dir}${dirName}${c.muted}(${c.branch}${branch}${c.muted})${R}`;
  }
  const branchBudget = Math.max(6, Math.floor((maxCols - 2) * 0.55));
  const dirBudget = Math.max(4, maxCols - 2 - Math.min(displayWidth(branch), branchBudget));
  return `${c.dir}${truncateText(dirName, dirBudget)}${c.muted}(${c.branch}${truncateText(branch, branchBudget)}${c.muted})${R}`;
}

function joinSegments(parts, theme, cfg, side = 'left') {
  const clean = parts.filter(Boolean);
  if (clean.length === 0) return '';

  if (cfg.styleMode === 'powerline') {
    const palette = theme.powerlineBg;
    if (side === 'left') {
      let out = '';
      for (let i = 0; i < clean.length; i++) {
        const pal = palette[i % palette.length];
        const nextPal = i + 1 < clean.length ? palette[(i + 1) % palette.length] : null;
        const text = stripAnsi(clean[i]);
        out += `${pal.bg}${pal.fg} ${text} `;
        out += nextPal ? `${nextPal.bg}${pal.edge}` : `${R}${pal.edge}${R}`;
      }
      return out;
    }
    // Right-aligned powerline segments (left-pointing arrows )
    let out = '';
    for (let i = 0; i < clean.length; i++) {
      const pal = palette[(clean.length - 1 - i) % palette.length];
      const prevBg = i > 0 ? palette[(clean.length - i) % palette.length].bg : R;
      const text = stripAnsi(clean[i]);
      out += `${prevBg}${pal.edge}${pal.bg}${pal.fg} ${text} `;
    }
    return `${out}${R}`;
  }

  if (cfg.styleMode === 'capsule') {
    const m = theme.fg.muted;
    return clean.map((p) => `${m}[${R}${p}${m}]${R}`).join(' ');
  }

  const rawSep = SEPARATOR_STYLES[cfg.separator] ?? ' · ';
  const sep = `${theme.fg.muted}${rawSep === '' ? ' · ' : rawSep}${R}`;
  return clean.join(sep);
}

export function renderStatusLine(data = {}, cfg = loadConfig(), nowMs = Date.now(), externalStore = null) {
  const theme = getTheme(cfg.theme);
  const c = theme.fg;
  const dict = I18N[cfg.language] || I18N.zh;
  const enabled = cfg.widgets || {};

  const currentDir = data.workspace?.current_dir || data.cwd || '';
  const dirName = currentDir ? path.basename(path.resolve(currentDir)) || currentDir : '';
  const vcsInfo = currentDir ? detectVcsInfo(currentDir, data.vcs?.type || '') : { type: '', branch: '' };

  const runningSubagents = Array.isArray(data.subagents)
    ? data.subagents.filter((s) => s && s.status === 'running').length
    : 0;
  const pendingInput = data.pending_input_count ?? 0;

  const ctxData = resolveContextData(data.context_window);
  const cu = data.context_window?.current_usage;
  const cacheTotal = (cu?.input_tokens ?? 0) + (cu?.cache_read_input_tokens ?? 0);
  const cacheHitRatio = cacheTotal >= 20_000 ? (cu?.cache_read_input_tokens ?? 0) / cacheTotal : null;

  const { fiveH, weekly } = pickQuotaPair(data.quota, data.model);
  const rateStore = externalStore ?? loadRateStore(cfg.rateStateFile);
  const rateRes = evaluateQuotaRates(
    rateStore,
    { fiveH, weekly },
    {
      sessionId: data.conversation_id || data.session_id || 'default',
      agentState: data.agent_state,
      model: data.model,
      planTier: data.plan_tier,
      runningSubagents,
      taskCount: data.task_count ?? 0,
      ctxTokens: ctxData.usedTokens,
      cacheHitRatio,
    },
    nowMs,
  );
  if (!externalStore && rateRes.dirty) {
    saveRateStore(cfg.rateStateFile, rateStore);
  }

  const quotaItems = [
    buildQuotaItem('5h', '5h', fiveH, rateRes.fiveH, nowMs),
    buildQuotaItem(dict.weeklyLabel, 'weekly', weekly, rateRes.weekly, nowMs),
  ].filter(Boolean);

  const customResolved =
    enabled.custom !== false && Array.isArray(cfg.customWidgets) && cfg.customWidgets.length > 0
      ? resolveCustomWidgets(cfg.customWidgets, nowMs)
      : [];

  let resolvedCost = null;
  if (enabled.cost !== false) {
    const hasOfficial = data.cost && typeof data.cost.total_usd === 'number' && data.cost.total_usd >= 0.005;
    resolvedCost = hasOfficial ? data.cost : estimateSessionCostUsd(data, nowMs);
  }

  const renderWidget = (name, opt) => {
    if (enabled[name] === false) return '';
    switch (name) {
      case 'state':
        return formatState(data, theme, cfg.language);
      case 'model':
        return renderModel(data.model, theme, opt.model);
      case 'agent':
        return data.agent?.name ? `${c.info}@${data.agent.name}${R}` : '';
      case 'mode':
        return formatMode(data.cycle_mode, theme);
      case 'vim':
        return formatVimMode(data.vim, theme);
      case 'sandbox':
        return data.sandbox?.enabled ? `${c.ok}sbx${R}` : '';
      case 'vcs':
        return renderVcs(dirName, vcsInfo.branch, theme, opt.maxVcs);
      case 'context':
        return renderContext(ctxData, theme, cfg.barStyle, opt.barLen);
      case 'cache':
        return formatCacheHealth(cacheHitRatio, ctxData.usedTokens, theme, cfg.language, opt.compactBadges);
      case 'quota': {
        if (cfg.quotaMode === 'off') return '';
        const dot = `${c.muted} · ${R}`;
        return quotaItems
          .map((q) => renderQuotaItem(q, theme, { ...opt, quotaMode: cfg.quotaMode, lang: cfg.language }))
          .filter(Boolean)
          .join(dot);
      }
      case 'cost':
        return formatCost(resolvedCost, theme, opt.compactBadges);
      case 'subagents':
        return formatSubagents(data.subagents, theme, opt.compactBadges);
      case 'artifacts':
        return (data.artifact_count ?? 0) > 0
          ? `${c.muted}${opt.compactBadges ? 'A' : 'art:'}${c.text}${data.artifact_count}${R}`
          : '';
      case 'queued':
        return pendingInput > 0 ? `${c.accent}${opt.compactBadges ? `Q${pendingInput}` : `Q:${pendingInput}`}${R}` : '';
      case 'custom': {
        if (customResolved.length === 0) return '';
        return customResolved
          .map((cw) => {
            const col = c[cw.color] || c.info;
            return cw.label ? `${c.muted}${cw.label}:${col}${cw.value}${R}` : `${col}${cw.value}${R}`;
          })
          .join(' ');
      }
      default:
        return '';
    }
  };

  const indent = ' '.repeat(cfg.indent ?? 2);
  const cols = Number.isFinite(data.terminal_width) && data.terminal_width > 0 ? data.terminal_width : 100;
  const innerWidth = Math.max(40, cols - (cfg.indent ?? 2) - 3);

  const buildSingleLine = (opt) => {
    const leftParts = cfg.leftWidgets.map((w) => renderWidget(w, opt)).filter(Boolean);
    const rightParts = cfg.rightWidgets.map((w) => renderWidget(w, opt)).filter(Boolean);
    const left = joinSegments(leftParts, theme, cfg, 'left');
    // For plain style, keep a distinct pipe between context and remaining metrics
    let right = '';
    if (cfg.styleMode === 'plain' && rightParts.length >= 2 && cfg.rightWidgets[0] === 'context' && enabled.context !== false) {
      const ctxPart = renderWidget('context', opt);
      const rest = cfg.rightWidgets.slice(1).map((w) => renderWidget(w, opt)).filter(Boolean);
      const restJoined = joinSegments(rest, theme, cfg, 'right');
      right = restJoined ? `${ctxPart}${c.muted} │ ${R}${restJoined}` : ctxPart;
    } else {
      right = joinSegments(rightParts, theme, cfg, 'right');
    }
    return joinFlex(left, right, innerWidth, 2);
  };

  if (cfg.layout !== 'two-line') {
    const singleLineTiers = [
      { model: 'full', barLen: 8, compactDuration: false, dropSuffix: false, compactBadges: false, maxVcs: Infinity },
      { model: 'full', barLen: 6, compactDuration: true, dropSuffix: false, compactBadges: true, maxVcs: 30 },
      { model: 'short', barLen: 6, compactDuration: true, dropSuffix: false, compactBadges: true, maxVcs: 26 },
      { model: 'tiny', barLen: 6, compactDuration: true, dropSuffix: false, compactBadges: true, maxVcs: 24 },
      { model: 'tiny', barLen: 4, compactDuration: true, dropSuffix: true, compactBadges: true, maxVcs: 20 },
      { model: 'tiny', barLen: 0, compactDuration: true, dropSuffix: true, compactBadges: true, maxVcs: 16 },
    ];

    for (const tier of singleLineTiers) {
      const line = buildSingleLine(tier);
      if (line !== null) {
        return `${indent}${line}\n`;
      }
    }
  }

  // Balanced 2-line flex layout (either forced by `hud-2line` preset or narrow terminal fallback).
  const row1LeftNames = ['state', 'model', 'agent', 'mode', 'vim', 'sandbox'].filter(
    (w) => cfg.leftWidgets.includes(w) || cfg.rightWidgets.includes(w),
  );
  const row1RightNames = ['vcs', 'subagents', 'artifacts', 'queued', 'custom'].filter(
    (w) => cfg.leftWidgets.includes(w) || cfg.rightWidgets.includes(w),
  );
  const row2LeftNames = ['context', 'cache'].filter(
    (w) => cfg.leftWidgets.includes(w) || cfg.rightWidgets.includes(w),
  );
  const row2RightNames = ['quota', 'cost'].filter(
    (w) => cfg.leftWidgets.includes(w) || cfg.rightWidgets.includes(w),
  );

  let row1 = null;
  for (const opt of [
    { model: 'full', compactBadges: false, maxVcs: Infinity },
    { model: 'short', compactBadges: true, maxVcs: 28 },
    { model: 'tiny', compactBadges: true, maxVcs: 18 },
  ]) {
    const r1L = joinSegments(row1LeftNames.map((w) => renderWidget(w, opt)), theme, cfg, 'left');
    const r1R = joinSegments(row1RightNames.map((w) => renderWidget(w, opt)), theme, cfg, 'right');
    row1 = joinFlex(r1L, r1R, innerWidth, 2);
    if (row1 !== null) break;
  }
  if (row1 === null) {
    const opt = { model: 'tiny', compactBadges: true, maxVcs: 14 };
    row1 = joinSegments([...row1LeftNames, ...row1RightNames].map((w) => renderWidget(w, opt)), theme, cfg, 'left');
  }

  let row2 = null;
  for (const opt of [
    { barLen: 8, compactDuration: false, dropSuffix: false, compactBadges: false },
    { barLen: 6, compactDuration: true, dropSuffix: false, compactBadges: true },
    { barLen: 4, compactDuration: true, dropSuffix: true, compactBadges: true },
    { barLen: 0, compactDuration: true, dropSuffix: true, compactBadges: true },
  ]) {
    const r2L = joinSegments(row2LeftNames.map((w) => renderWidget(w, opt)), theme, cfg, 'left');
    const r2R = joinSegments(row2RightNames.map((w) => renderWidget(w, opt)), theme, cfg, 'right');
    row2 = joinFlex(r2L, r2R, innerWidth, 2);
    if (row2 !== null) break;
  }
  if (row2 === null) {
    const opt = { barLen: 0, compactDuration: true, dropSuffix: true, compactBadges: true };
    row2 = joinSegments([...row2LeftNames, ...row2RightNames].map((w) => renderWidget(w, opt)), theme, cfg, 'left');
  }

  return `${indent}${row1}\n${indent}${row2}\n`;
}

function parseCliArgs(argv) {
  const overrides = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => argv[++i];
    if (arg === '--preset' && argv[i + 1]) {
      const p = next().toLowerCase();
      if (VALID_PRESETS.includes(p)) overrides.preset = p;
    } else if (arg === '--theme' && argv[i + 1]) {
      const t = next().toLowerCase();
      if (VALID_THEMES.includes(t)) overrides.theme = t;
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
      const l = next().toLowerCase();
      if (VALID_LANGUAGES.includes(l)) overrides.language = l;
    } else if (arg.startsWith('--lang=')) {
      const l = arg.slice(7).toLowerCase();
      if (VALID_LANGUAGES.includes(l)) overrides.language = l;
    }
  }
  return overrides;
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
  let cfg = loadConfig();
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.preset) cfg = applyPreset(cfg, cli.preset);
  cfg = { ...cfg, ...cli };
  process.stdout.write(renderStatusLine(data, cfg));
}
