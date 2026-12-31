#!/usr/bin/env node
// Zero-dependency, zero-network Antigravity CLI (`agy`) usage, rhythm & quota telemetry engine.
// Matches `src/tui.mjs` borderless space-between design system:
//   - Top brand header + tab bar (4 views across 10 languages)
//   - Single rounded hero card on Overview (KPIs + dual-pool gauges + Subscription ROI)
//   - Signature stats powered strictly by local `transcript.jsonl` + `quota-log.jsonl`:
//       1) 24h × 7d Circadian matrix & Focus/Flow blocks
//       2) Reasoning effort ROI (`Low`/`Medium`/`High`/`XHigh`) + hourly cold-cache tax
//       3) Empirical `$/1%` quota purchasing power & local forecast honesty scorecard
//       4) Tool personality, `/swarm` active ratio & `/compact` overshoot habits
//   - Privacy-safe: NEVER reads or displays conversation prompts, outputs, or file paths.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { computeStepUsd } from './cost-estimator.mjs';
import { ENGINE_ID, loadViewEnvelope, readFacts, resolveLogPaths } from './fact-log.mjs';
import { buildCircadianProfile } from './rate-engine.mjs';
import { STATS_I18N } from './stats-i18n.mjs';
import { displayWidth } from './statusline.mjs';
import { B, getTheme, R, renderProgressBar } from './themes.mjs';

const DAY_MS = 86400_000;
const HOUR_MS = 3600_000;
const SPARK = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
const BORDER_FALLBACK = '\x1b[38;2;58;68;102m';
const HAIRLINE_FALLBACK = '\x1b[38;2;42;50;78m';
const ROW_BG_FALLBACK = '\x1b[48;2;27;35;58m';

export const PRESET_TIMEZONES = [
  '', // OS system local
  'Asia/Shanghai',
  'Asia/Taipei',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'America/Los_Angeles',
  'America/New_York',
  'America/Chicago',
  'America/Sao_Paulo',
  'Europe/Moscow',
  'UTC',
];

let TZ_CATALOG_CACHE = null;

function getTzShortOffset(tz) {
  try {
    const probe = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' });
    const rawOffset = probe.formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || 'GMT';
    return rawOffset.replace(/^GMT/, 'UTC').replace(/^UTC$/, 'UTC+0');
  } catch {
    return '';
  }
}

function getTimeZoneCatalog() {
  if (TZ_CATALOG_CACHE) return TZ_CATALOG_CACHE;
  const sysTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const presetSet = new Set(PRESET_TIMEZONES.filter(Boolean));
  const seen = new Set();
  const list = [];
  const pushItem = (value, label, curated = false) => {
    const key = value || '__system__';
    if (seen.has(key)) return;
    seen.add(key);
    const resolved = value ? normalizeTimeZoneInput(value) : sysTz;
    const offset = getTzShortOffset(resolved);
    const display = value ? (value.startsWith('Etc/GMT') ? offset : value) : `system (${sysTz})`;
    const searchKey = `${label} ${value} ${display} ${offset}`.toLowerCase().replace(/_/g, ' ');
    list.push({ value, label: display, offset, curated, searchKey });
  };

  pushItem('', 'system local auto', true);
  for (const p of PRESET_TIMEZONES) {
    if (p) pushItem(p, p, true);
  }
  for (let h = -12; h <= 14; h++) {
    const name = h === 0 ? 'UTC' : `UTC${h > 0 ? '+' : ''}${h}`;
    pushItem(name, name, false);
  }
  try {
    for (const tz of Intl.supportedValuesOf('timeZone')) {
      pushItem(tz, tz, presetSet.has(tz));
    }
  } catch {
    // Minimal ICU fallback: presets + UTC offsets remain searchable.
  }
  TZ_CATALOG_CACHE = list;
  return list;
}

export function searchTimeZones(query = '', limit = 6) {
  const catalog = getTimeZoneCatalog();
  const q = String(query || '').trim().toLowerCase().replace(/_/g, ' ');
  if (!q) return catalog.filter((x) => x.curated).slice(0, limit);

  const scored = [];
  for (const item of catalog) {
    if (!item.searchKey.includes(q)) continue;
    const lbl = item.label.toLowerCase().replace(/_/g, ' ');
    const city = lbl.includes('/') ? lbl.slice(lbl.lastIndexOf('/') + 1) : lbl;
    const off = item.offset.toLowerCase();
    let score = 3;
    if (lbl === q || off === q || item.value.toLowerCase() === q) score = 0;
    else if (city.startsWith(q)) score = 1;
    else if (lbl.startsWith(q) || off.startsWith(q)) score = 2;
    scored.push({ item, score });
  }
  scored.sort((a, b) => a.score - b.score || Number(b.item.curated) - Number(a.item.curated) || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * Strictly filters numeric text-box input (`planPriceUsd`, `budget7d`, `budget30d`) on every keystroke
 * or pasted chunk so invalid characters, multiple dots, signs, or >2 decimals never enter the field.
 */
export function sanitizeNumericInput(current = '', incoming = '') {
  const cleaned = String(incoming || '').replace(/\x1b\[20[01]~/g, '');
  let value = String(current || '');
  let rejected = false;
  for (const ch of cleaned) {
    if (!/[0-9.]/.test(ch)) {
      rejected = true;
      continue;
    }
    const candidate = value + ch;
    if (/^\d*(?:\.\d{0,2})?$/.test(candidate)) {
      value = candidate;
    } else {
      rejected = true;
    }
  }
  return { value, rejected };
}

function getLabels(lang = 'en') {
  return STATS_I18N[lang] || STATS_I18N.en;
}

export function normalizeTimeZoneInput(raw = '') {
  const s = String(raw || '').trim();
  if (!s || /^(local|system|auto)$/i.test(s)) return '';
  // Accept human shortcuts like "UTC+8", "UTC-5", "GMT+9" -> "Etc/GMT-8" (note POSIX inverted sign!)
  const m = s.match(/^(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::00)?$/i);
  if (m) {
    const hrs = Number(m[2]);
    if (hrs === 0) return 'UTC';
    if (hrs >= 1 && hrs <= 14) {
      const invSign = m[1] === '+' ? '-' : '+';
      return `Etc/GMT${invSign}${hrs}`;
    }
  }
  return s;
}

export function isValidTimeZone(raw = '') {
  const norm = normalizeTimeZoneInput(raw);
  if (!norm) return true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: norm });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(rawTz = '') {
  const norm = normalizeTimeZoneInput(rawTz || process.env.TZ || '');
  const systemTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const tz = norm || systemTz;
  try {
    const probe = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' });
    const rawOffset = probe.formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || 'GMT';
    const shortOffset = rawOffset.replace(/^GMT/, 'UTC').replace(/^UTC$/, 'UTC+0');
    const displayTz = tz.startsWith('Etc/GMT') ? shortOffset : tz;
    return { tz, displayTz, shortOffset };
  } catch {
    return { tz: systemTz, displayTz: systemTz, shortOffset: 'local' };
  }
}

function makeTzHelpers(tz) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
    weekday: 'short',
  });
  const wdMap = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  return (ms) => {
    const out = {};
    for (const p of fmt.formatToParts(new Date(ms))) {
      if (p.type !== 'literal') out[p.type] = p.value;
    }
    const hour = out.hour === '24' ? 0 : Number(out.hour);
    return {
      key: `${out.year}-${out.month}-${out.day}`,
      hour,
      wd: wdMap[out.weekday] ?? 0,
      month: Number(out.month) - 1,
      day: Number(out.day),
    };
  };
}

function classifyEffort(raw) {
  const s = String(raw || '').toLowerCase();
  if (/(xhigh|x-high|max)/.test(s)) return 'XHigh';
  if (/\bhigh\b|-(high)\b|\(high\)/.test(s)) return 'High';
  if (/medium|\bmed\b/.test(s)) return 'Medium';
  if (/\blow\b|flash/.test(s)) return 'Low';
  return 'Standard';
}

function classifyToolBucket(toolName) {
  const s = String(toolName || '').toLowerCase();
  if (!s) return '';
  if (s.includes('edit') || s.includes('write') || s.includes('replace')) return 'edit';
  if (s.includes('run_command') || s.includes('bash') || s.includes('shell') || s.includes('terminal')) return 'run';
  if (s.includes('read') || s.includes('view')) return 'read';
  if (s.includes('search') || s.includes('grep') || s.includes('find') || s.includes('glob')) return 'find';
  if (s.includes('subagent') || s.includes('swarm') || s.includes('workflow')) return 'agent';
  return 'tool';
}

export function normalizeModelFamily(raw) {
  const s = String(raw || '').trim();
  if (!s) return { name: 'Unknown', pool: 'gemini', effort: 'Standard' };
  const lower = s.toLowerCase();
  if (/^model_placeholder/i.test(lower)) return { name: 'Placeholder', pool: 'gemini', effort: classifyEffort(s) };
  const pool = /(claude|sonnet|opus|haiku|gpt|\bo[134]\b)/.test(lower) ? '3p' : 'gemini';
  const effort = classifyEffort(s);
  const cleaned = s
    .replace(/-(xhigh|high|medium|low|fast|thinking|preview)$/i, '')
    .replace(/\((xhigh|high|medium|low|fast|thinking)\)/gi, '')
    .trim();
  const parts = cleaned.split(/[-_\s]+/).filter(Boolean);
  const titled = parts
    .map((p, i) => {
      if (/^\d+(?:\.\d+)?$/.test(p)) return p;
      if (i > 0 && p.toLowerCase() === 'sonnet') return 'Sonnet';
      return p[0].toUpperCase() + p.slice(1).toLowerCase();
    })
    .join(' ');
  return { name: titled.replace(/(\b\d)\s+(\d\b)/g, '$1.$2'), pool, effort };
}

function fmtTokens(n) {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

function fmtUsd(v) {
  if (!Number.isFinite(v) || v <= 0) return '~$0.00';
  if (v >= 1000) return `~$${Math.round(v).toLocaleString('en-US')}`;
  return `~$${v.toFixed(2)}`;
}

function fmtDurMin(min) {
  if (!Number.isFinite(min) || min <= 0) return '0m';
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return m > 0 ? `${h}h${m}m` : `${h}h`;
  }
  return `${Math.max(1, Math.round(min))}m`;
}

function fmtReset(msLeft) {
  if (!Number.isFinite(msLeft) || msLeft <= 0) return 'soon';
  const totalMin = Math.floor(msLeft / 60_000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function fmtHourRange([a, b]) {
  return `${String(a).padStart(2, '0')}–${String(b).padStart(2, '0')}h`;
}

function listBrainFiles(brainDirs) {
  const files = [];
  for (const dir of brainDirs) {
    const source = dir.includes('antigravity-cli') ? 'cli' : 'desktop';
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const p = path.join(dir, ent.name, '.system_generated', 'logs', 'transcript.jsonl');
      try {
        const st = fs.statSync(p);
        if (st.isFile() && st.size > 0) {
          files.push({ fullId: ent.name, id: ent.name.slice(0, 8), path: p, size: st.size, mtimeMs: st.mtimeMs, source });
        }
      } catch {
        // Ignore missing transcript
      }
    }
  }
  return files;
}

function parseTranscript(fileInfo, minTsMs) {
  let raw = '';
  try {
    raw = fs.readFileSync(fileInfo.path, 'utf8');
  } catch {
    return null;
  }
  let signature = '';
  const events = [];
  const toolCounts = {};
  for (const line of raw.split('\n')) {
    if (!line || line[0] !== '{') continue;
    const isPlan = line.includes('PLANNER_RESPONSE') && line.includes('input_tokens');
    const isTool = line.includes('tool_calls') || line.includes('"tool_name"') || line.includes('"tool"');
    if (!isPlan && !isTool) continue;
    try {
      const j = JSON.parse(line);
      if (isPlan) {
        const tsRaw = j.created_at || j.timestamp || j.ts;
        const tsMs = typeof tsRaw === 'number' ? tsRaw : typeof tsRaw === 'string' ? Date.parse(tsRaw) : NaN;
        if (!Number.isFinite(tsMs) || tsMs < 1e12) continue;
        const inUncached = Math.max(0, Number(j.input_tokens) || 0);
        const cacheRead = Math.max(0, Number(j.cache_read_tokens) || 0);
        const outTok = Math.max(0, Number(j.output_tokens) || 0);
        if (!signature) signature = `${Math.round(tsMs / 1000)}|${inUncached}|${outTok}`;
        if (tsMs >= minTsMs) {
          events.push({ tsMs, model: j.model || '', inUncached, cacheRead, outTok });
        }
      }
      if (isTool) {
        if (Array.isArray(j.tool_calls)) {
          for (const tc of j.tool_calls) {
            const b = classifyToolBucket(tc?.name || tc?.function?.name || '');
            if (b) toolCounts[b] = (toolCounts[b] || 0) + 1;
          }
        } else if (typeof j.tool_name === 'string' && j.tool_name) {
          const b = classifyToolBucket(j.tool_name);
          if (b) toolCounts[b] = (toolCounts[b] || 0) + 1;
        }
      }
    } catch {
      // Skip corrupt line
    }
  }
  if (!signature && events.length === 0) return null;
  return { fullId: fileInfo.fullId, id: fileInfo.id, source: fileInfo.source, mtimeMs: fileInfo.mtimeMs, signature, events, toolCounts };
}

/**
 * Safely reads ONLY `(conversation_id, title)` from local `conversation_summaries.db` using built-in
 * `node:sqlite` (Node 22.5+, zero deps, read-only). Never reads `preview`, `user_body`, or `agent_body`.
 * Gracefully returns `{}` on Node 18–20 or missing DBs.
 */
export async function loadConversationTitles({ dbPaths = null } = {}) {
  const titles = {};
  const home = os.homedir();
  const targets = dbPaths || [
    path.join(home, '.gemini', 'antigravity-cli', 'conversation_summaries.db'),
    path.join(home, '.gemini', 'antigravity', 'conversation_summaries.db'),
  ];
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch {
    return titles;
  }
  for (const p of targets) {
    if (!fs.existsSync(p)) continue;
    let db;
    try {
      db = new DatabaseSync(p, { readOnly: true });
      const rows = db.prepare("SELECT conversation_id, title FROM conversation_summaries WHERE title != ''").all();
      for (const r of rows) {
        if (r?.conversation_id && r?.title && !titles[r.conversation_id]) {
          titles[r.conversation_id] = String(r.title).replace(/\s+/g, ' ').trim();
        }
      }
    } catch {
      // Non-fatal: locked/older SQLite DB simply omits titles.
    } finally {
      try {
        db?.close();
      } catch {
        // Ignore
      }
    }
  }
  return titles;
}

/**
 * Single-pass disk loader so interactive tab / timezone / days / source switches run in < 5ms.
 */
export function loadAgyRawDataset({
  nowMs = Date.now(),
  maxDays = 165,
  brainDirs = null,
  rateStateFile = null,
} = {}) {
  const home = os.homedir();
  const dirs = brainDirs || [
    path.join(home, '.gemini', 'antigravity-cli', 'brain'),
    path.join(home, '.gemini', 'antigravity', 'brain'),
  ];
  const minTsMs = nowMs - maxDays * DAY_MS;
  const files = listBrainFiles(dirs).filter((f) => f.mtimeMs >= minTsMs - DAY_MS);

  const bySig = new Map();
  for (const f of files) {
    const parsed = parseTranscript(f, minTsMs);
    if (!parsed) continue;
    const prev = bySig.get(parsed.signature);
    if (
      !prev ||
      parsed.events.length > prev.events.length ||
      (parsed.events.length === prev.events.length && parsed.mtimeMs > prev.mtimeMs)
    ) {
      const altIds = new Set([...(prev?.altIds || []), ...(prev ? [prev.fullId] : []), parsed.fullId]);
      bySig.set(parsed.signature, { ...parsed, altIds: [...altIds] });
    } else {
      prev.altIds = [...new Set([...(prev.altIds || [prev.fullId]), parsed.fullId])];
    }
  }

  const resolvedRateFile = rateStateFile || path.join(home, '.gemini', 'antigravity-cli', 'quota-rate.json');
  const { logFile, viewFile } = resolveLogPaths(resolvedRateFile);
  const env = loadViewEnvelope(viewFile, ENGINE_ID);
  const facts = fs.existsSync(logFile) ? readFacts(logFile, nowMs - 14 * DAY_MS) : [];

  return {
    loadedAtMs: nowMs,
    conversations: [...bySig.values()],
    quotaEnv: env,
    facts,
  };
}

function pickLatestPoolState(store, lastFacts, facts, pool) {
  const prefix = pool === '3p' ? '3p' : 'gemini';
  const fEntry = store?.[`${prefix}-5h`];
  const wEntry = store?.[`${prefix}-weekly`];
  const poolChar = pool === '3p' ? '3' : 'g';

  let latestFact = null;
  for (const f of Object.values(lastFacts || {})) {
    if (Array.isArray(f) && f[2] === poolChar && (!latestFact || f[0] > latestFact[0])) latestFact = f;
  }
  if (!latestFact && Array.isArray(facts)) {
    for (let i = facts.length - 1; i >= 0; i--) {
      if (facts[i][2] === poolChar) {
        latestFact = facts[i];
        break;
      }
    }
  }

  const fiveHRem = typeof fEntry?.lastRem === 'number' ? fEntry.lastRem : typeof latestFact?.[4] === 'number' ? latestFact[4] : null;
  const fiveHResetAt = Number.isFinite(fEntry?.lastResetAtMs) ? fEntry.lastResetAtMs : Number.isFinite(latestFact?.[5]) ? latestFact[5] : null;
  const weekRem = typeof wEntry?.lastRem === 'number' ? wEntry.lastRem : typeof latestFact?.[6] === 'number' ? latestFact[6] : null;
  const weekResetAt = Number.isFinite(wEntry?.lastResetAtMs) ? wEntry.lastResetAtMs : Number.isFinite(latestFact?.[7]) ? latestFact[7] : null;

  if (fiveHRem === null && weekRem === null) return null;
  return {
    fiveH: fiveHRem !== null ? { rem: fiveHRem, resetAtMs: fiveHResetAt } : null,
    weekly: weekRem !== null ? { rem: weekRem, resetAtMs: weekResetAt } : null,
  };
}

function computeQuotaTruthAndScorecard(facts, allEventsSorted, cycleSummary = null, geminiWeeklyRem = null) {
  if (!Array.isArray(facts) || facts.length < 4) {
    return {
      valPerPct5h: null,
      valPerPct7d: null,
      swarmSharePct: null,
      factCount: Array.isArray(facts) ? facts.length : 0,
      spanDays: 0,
      scorecard: { samples: 0, within2x: null, medianLogErr: null },
    };
  }
  // Sort facts chronologically and apply monotonic low-watermark conservation per reset epoch
  // so interleaved stale/fresh multi-window snapshots can NEVER ping-pong or double-count burn.
  const gFacts = facts.filter((f) => f[2] === 'g').sort((a, b) => a[0] - b[0]);
  const allSortedTs = facts.map((f) => f[0]).filter((t) => Number.isFinite(t) && t > 0);
  const spanDays =
    allSortedTs.length >= 2 ? Math.max(0.1, Number(((Math.max(...allSortedTs) - Math.min(...allSortedTs)) / DAY_MS).toFixed(1))) : 0;
  let swarmActive = 0;
  for (const f of gFacts) {
    if ((f[9] || 0) > 0) swarmActive++;
  }
  const swarmSharePct = gFacts.length > 0 ? Math.round((swarmActive / gFacts.length) * 100) : null;

  const sumUsdInSpan = (t0, t1) => {
    if (!(t1 > t0) || allEventsSorted.length === 0) return 0;
    let lo = 0;
    let hi = allEventsSorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (allEventsSorted[mid].tsMs < t0) lo = mid + 1;
      else hi = mid;
    }
    let s = 0;
    for (let k = lo; k < allEventsSorted.length && allEventsSorted[k].tsMs <= t1; k++) {
      s += allEventsSorted[k].usd;
    }
    return s;
  };

  const collectMonotonicEpochs = (remIdx, resetIdx, periodMs) => {
    const epochs = [];
    let cur = null;
    let pendingRefill = null;
    let sawRefill = false;
    for (const f of gFacts) {
      const ts = f[0];
      const rem = f[remIdx];
      const rst = f[resetIdx];
      if (typeof rem !== 'number' || !Number.isFinite(rem)) continue;
      const isReset =
        !cur ||
        (Number.isFinite(rst) && Number.isFinite(cur.anchorReset) && rst - cur.anchorReset >= periodMs * 0.25);

      let isRefill = false;
      if (cur && !isReset) {
        // Hysteresis confirmation matches rate-engine.mjs: ignore single stale ping-pong packets;
        // only split on genuine full top-ups or >= 3 sustained elevated snapshots spanning >= 2m.
        const fullTopUp = rem >= 0.995 && cur.minRem < 0.98 && ts - cur.tEnd > 15_000;
        if (fullTopUp) {
          isRefill = true;
          pendingRefill = null;
        } else if (rem > cur.minRem + 0.05) {
          if (pendingRefill && rem >= pendingRefill.rem - 0.005) {
            pendingRefill.hits++;
            if (pendingRefill.hits >= 3 && ts - pendingRefill.ts >= 120_000) {
              isRefill = true;
              pendingRefill = null;
            }
          } else {
            pendingRefill = { rem, ts, hits: 1 };
          }
        } else {
          pendingRefill = null;
        }
      } else {
        pendingRefill = null;
      }

      if (isRefill) sawRefill = true;
      if (isReset || isRefill) {
        if (cur) epochs.push(cur);
        cur = { anchorReset: Number.isFinite(rst) ? rst : NaN, tStart: ts, tEnd: ts, startRem: rem, minRem: rem, burn: 0, drops: [] };
      } else {
        if (Number.isFinite(rst) && (!Number.isFinite(cur.anchorReset) || rst > cur.anchorReset)) {
          cur.anchorReset = rst;
        }
        if (rem < cur.minRem) {
          const d = cur.minRem - rem;
          cur.burn += d;
          cur.drops.push({ ts, d });
          cur.minRem = rem;
          cur.tEnd = ts;
        }
      }
    }
    if (cur) epochs.push(cur);
    return { epochs, sawRefill };
  };

  const { epochs: epochs5h } = collectMonotonicEpochs(4, 5, 5 * HOUR_MS);
  const { epochs: epochs7d, sawRefill: sawWeeklyRefill } = collectMonotonicEpochs(6, 7, 7 * DAY_MS);

  let burn5 = 0;
  let usd5 = 0;
  for (const ep of epochs5h) {
    if (ep.burn >= 0.02 && ep.tEnd > ep.tStart) {
      burn5 += ep.burn;
      usd5 += sumUsdInSpan(ep.tStart, ep.tEnd);
    }
  }

  let burnW = 0;
  let usdW = 0;
  for (const ep of epochs7d) {
    if (ep.burn >= 0.01 && ep.tEnd > ep.tStart) {
      burnW += ep.burn;
      usdW += sumUsdInSpan(ep.tStart, ep.tEnd);
    }
  }
  let valPerPct7d = null;
  if (burnW >= 0.02 && usdW > 0) {
    valPerPct7d = usdW / (burnW * 100);
  } else if (!sawWeeklyRefill && cycleSummary && typeof geminiWeeklyRem === 'number' && 1 - geminiWeeklyRem >= 0.08 && cycleSummary.cost > 0) {
    valPerPct7d = cycleSummary.cost / ((1 - geminiWeeklyRem) * 100);
  }

  const by2h = new Map();
  for (const ep of epochs5h) {
    for (const dr of ep.drops) {
      const b = Math.floor(dr.ts / (2 * HOUR_MS));
      by2h.set(b, (by2h.get(b) || 0) + dr.d);
    }
  }
  const windowPreds = [];
  const bKeys = [...by2h.keys()].sort((a, b) => a - b);
  for (let i = 1; i < bKeys.length; i++) {
    if (bKeys[i] !== bKeys[i - 1] + 1) continue;
    const pred = by2h.get(bKeys[i - 1]);
    const act = by2h.get(bKeys[i]);
    if (pred >= 0.01 && act >= 0.01) {
      windowPreds.push(Math.abs(Math.log(pred / act)));
    }
  }
  windowPreds.sort((a, b) => a - b);
  const samples = windowPreds.length;
  const within2x = samples >= 5 ? Math.round((windowPreds.filter((e) => e <= Math.LN2).length / samples) * 100) : null;
  const medianLogErr = samples >= 5 ? Number(windowPreds[Math.floor(samples / 2)].toFixed(3)) : null;

  return {
    valPerPct5h: burn5 >= 0.04 && usd5 > 0 ? usd5 / (burn5 * 100) : null,
    valPerPct7d,
    swarmSharePct,
    factCount: facts.length,
    spanDays,
    scorecard: { samples, within2x, medianLogErr },
  };
}

function findWindow(arr, len, mode) {
  let bestSum = mode === 'min' ? Infinity : -1;
  let bestStart = 0;
  for (let h = 0; h < 24; h++) {
    let s = 0;
    for (let k = 0; k < len; k++) s += arr[(h + k) % 24];
    if (mode === 'min' ? s < bestSum : s > bestSum) {
      bestSum = s;
      bestStart = h;
    }
  }
  return [bestStart, (bestStart + len) % 24];
}

export function computeStatsFromDataset(
  dataset,
  { nowMs = dataset.loadedAtMs || Date.now(), days = 90, heatmapWeeks = 22, timeZone = '', source = 'all', titles = null } = {},
) {
  const tzInfo = resolveTimeZone(timeZone);
  const extract = makeTzHelpers(tzInfo.tz);
  const windowStart = nowMs - days * DAY_MS;

  const filteredConvs = dataset.conversations.filter((c) => source === 'all' || c.source === source);

  const daily = new Map();
  const models = new Map();
  const efforts = new Map();
  const tools = {};
  const hourBuckets = new Array(24).fill(0);
  const coldByHour = Array.from({ length: 24 }, () => ({ count: 0, usd: 0 }));
  const survivalDefs = [
    ['0–1m', 0, 60],
    ['1–3m', 60, 180],
    ['3–5m', 180, 300],
    ['5–10m', 300, 600],
    ['10–15m', 600, 900],
    ['15–30m', 900, 1800],
    ['30–60m', 1800, 3600],
    ['1h+', 3600, Infinity],
  ];
  const survivalBuckets = survivalDefs.map(([label]) => ({ label, n: 0, cold: 0 }));
  const dailyCold3to30Map = new Map();
  const matrix7x24 = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const weekdayTotals = new Array(7).fill(0);
  const hourlyForCircadian = new Map();
  const allEventsSorted = [];
  const sessions = [];

  let coldMisses = 0;
  let coldExtraUsd = 0;
  let cacheSavedUsd = 0;
  const focusBlocksMin = [];
  let unattendedRuns = 0;
  const compactTriggers = [];
  let peakCtx = 0;
  let compactOvershoots = 0;

  for (const conv of filteredConvs) {
    let sessTok = 0;
    let sessIn = 0;
    let sessCache = 0;
    let sessOut = 0;
    let sessCost = 0;
    let sessCold = 0;
    let sessTurns = 0;
    let sessLastTs = 0;
    const sessModels = new Map();
    const sorted = [...conv.events].sort((a, b) => a.tsMs - b.tsMs);

    let prevTs = 0;
    let runStart = 0;
    let prevCtx = 0;
    let prevModelLower = '';

    for (const ev of sorted) {
      const p = extract(ev.tsMs);
      const stepUsd = computeStepUsd(ev.model, ev.inUncached, ev.cacheRead, ev.outTok);
      const ctxTotal = ev.inUncached + ev.cacheRead;
      allEventsSorted.push({ tsMs: ev.tsMs, usd: stepUsd });

      let d = daily.get(p.key);
      if (!d) {
        d = { key: p.key, inUncached: 0, cacheRead: 0, out: 0, cost: 0 };
        daily.set(p.key, d);
      }
      d.inUncached += ev.inUncached;
      d.cacheRead += ev.cacheRead;
      d.out += ev.outTok;
      d.cost += stepUsd;

      if (ev.tsMs < windowStart) continue;

      sessTok += ctxTotal + ev.outTok;
      sessIn += ctxTotal;
      sessCache += ev.cacheRead;
      sessOut += ev.outTok;
      sessCost += stepUsd;
      sessTurns++;
      if (ev.tsMs > sessLastTs) sessLastTs = ev.tsMs;
      if (ctxTotal > peakCtx) peakCtx = ctxTotal;
      if (ctxTotal > 786_432) compactOvershoots++;
      if (prevCtx >= 200_000 && ctxTotal < prevCtx * 0.65) {
        compactTriggers.push(Math.round((prevCtx / 786_432) * 100));
      }
      const curModelLower = String(ev.model || '').toLowerCase();
      if (
        prevTs > 0 &&
        prevCtx >= 80_000 &&
        ctxTotal >= 80_000 &&
        prevModelLower === curModelLower &&
        !/(claude|opus|sonnet|haiku|gpt|\bo[134]\b)/.test(curModelLower)
      ) {
        const gapSec = (ev.tsMs - prevTs) / 1000;
        if (gapSec >= 0) {
          const isCold = ev.cacheRead / ctxTotal < 0.25 ? 1 : 0;
          const bi = survivalDefs.findIndex(([, lo, hi]) => gapSec >= lo && gapSec < hi);
          if (bi >= 0) {
            survivalBuckets[bi].n++;
            survivalBuckets[bi].cold += isCold;
          }
          if (gapSec >= 180 && gapSec < 1800) {
            const dc = dailyCold3to30Map.get(p.key) || { key: p.key, n: 0, cold: 0 };
            dc.n++;
            dc.cold += isCold;
            dailyCold3to30Map.set(p.key, dc);
          }
        }
      }
      prevCtx = ctxTotal;
      prevModelLower = curModelLower;

      // Flow blocks (split when gap > 10m)
      if (prevTs === 0) {
        runStart = ev.tsMs;
      } else if (ev.tsMs - prevTs > 10 * 60_000) {
        const durMin = Math.max(1, (prevTs - runStart) / 60_000);
        focusBlocksMin.push(durMin);
        if (durMin >= 20) unattendedRuns++;
        runStart = ev.tsMs;
      }
      prevTs = ev.tsMs;

      if (ctxTotal >= 80_000 && ev.cacheRead / ctxTotal < 0.25) {
        const extra = Math.max(0, computeStepUsd(ev.model, ev.inUncached, 0, 0) - computeStepUsd(ev.model, 0, ev.inUncached, 0));
        coldMisses++;
        coldExtraUsd += extra;
        sessCold++;
        coldByHour[p.hour].count++;
        coldByHour[p.hour].usd += extra;
      }
      if (ev.cacheRead > 0) {
        cacheSavedUsd += Math.max(0, computeStepUsd(ev.model, ev.cacheRead, 0, 0) - computeStepUsd(ev.model, 0, ev.cacheRead, 0));
      }

      const { name, pool, effort } = normalizeModelFamily(ev.model);
      sessModels.set(name, (sessModels.get(name) || 0) + ctxTotal + ev.outTok);
      let m = models.get(name);
      if (!m) {
        m = { name, pool, inUncached: 0, cacheRead: 0, out: 0, cost: 0, calls: 0 };
        models.set(name, m);
      }
      m.inUncached += ev.inUncached;
      m.cacheRead += ev.cacheRead;
      m.out += ev.outTok;
      m.cost += stepUsd;
      m.calls++;

      let ef = efforts.get(effort);
      if (!ef) {
        ef = { name: effort, tokens: 0, cost: 0, calls: 0 };
        efforts.set(effort, ef);
      }
      ef.tokens += ctxTotal + ev.outTok;
      ef.cost += stepUsd;
      ef.calls++;

      hourBuckets[p.hour] += ctxTotal + ev.outTok;
      matrix7x24[p.wd][p.hour] += ctxTotal + ev.outTok;
      weekdayTotals[p.wd] += ctxTotal + ev.outTok;
      const hEpoch = Math.floor(ev.tsMs / HOUR_MS);
      hourlyForCircadian.set(hEpoch, (hourlyForCircadian.get(hEpoch) || 0) + stepUsd);
    }

    if (prevTs > 0 && runStart > 0) {
      const durMin = Math.max(1, (prevTs - runStart) / 60_000);
      focusBlocksMin.push(durMin);
      if (durMin >= 20) unattendedRuns++;
    }

    if (sessTurns > 0) {
      const mainModel = [...sessModels.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'Unknown';
      const titleMap = titles || dataset.titles || {};
      let title = '';
      for (const cid of conv.altIds || [conv.fullId]) {
        if (cid && titleMap[cid]) {
          title = titleMap[cid];
          break;
        }
      }
      sessions.push({
        id: conv.id,
        title,
        source: conv.source,
        lastTs: sessLastTs,
        dateKey: extract(sessLastTs).key,
        model: mainModel,
        turns: sessTurns,
        total: sessTok,
        cost: sessCost,
        cachePct: sessIn > 0 ? Math.round((sessCache / sessIn) * 100) : null,
        coldMisses: sessCold,
      });
      for (const [tk, tv] of Object.entries(conv.toolCounts || {})) {
        tools[tk] = (tools[tk] || 0) + tv;
      }
    }
  }

  allEventsSorted.sort((a, b) => a.tsMs - b.tsMs);

  const buildDayKeys = (numDays) => {
    const keys = [];
    const seen = new Set();
    let probe = nowMs;
    while (keys.length < numDays) {
      const k = extract(probe).key;
      if (!seen.has(k)) {
        seen.add(k);
        keys.push(k);
      }
      probe -= 12 * HOUR_MS;
    }
    return keys;
  };

  const summarizeRange = (numDays) => {
    let inUncached = 0;
    let cacheRead = 0;
    let out = 0;
    let cost = 0;
    for (const k of buildDayKeys(numDays)) {
      const d = daily.get(k);
      if (!d) continue;
      inUncached += d.inUncached;
      cacheRead += d.cacheRead;
      out += d.out;
      cost += d.cost;
    }
    const input = inUncached + cacheRead;
    return {
      total: input + out,
      input,
      out,
      cost,
      cachePct: input > 0 ? Math.round((cacheRead / input) * 100) : null,
    };
  };

  const geminiQuota = pickLatestPoolState(dataset.quotaEnv?.store, dataset.quotaEnv?.lastFacts, dataset.facts, 'gemini');
  const thirdPartyQuota = pickLatestPoolState(dataset.quotaEnv?.store, dataset.quotaEnv?.lastFacts, dataset.facts, '3p');

  let cycleSummary = null;
  const gWeekReset = geminiQuota?.weekly?.resetAtMs;
  if (Number.isFinite(gWeekReset) && gWeekReset > nowMs - DAY_MS) {
    const cycleStartMs = gWeekReset - 7 * DAY_MS;
    let total = 0;
    let cost = 0;
    for (const conv of filteredConvs) {
      for (const ev of conv.events) {
        if (ev.tsMs >= cycleStartMs && ev.tsMs <= nowMs) {
          total += ev.inUncached + ev.cacheRead + ev.outTok;
          cost += computeStepUsd(ev.model, ev.inUncached, ev.cacheRead, ev.outTok);
        }
      }
    }
    const p = extract(cycleStartMs);
    cycleSummary = { sinceMs: cycleStartMs, day: p.day, month: p.month, wd: p.wd, total, cost, label: 'Gemini 7d' };
  }

  const quotaTruth = computeQuotaTruthAndScorecard(dataset.facts, allEventsSorted, cycleSummary, geminiQuota?.weekly?.rem ?? null);

  const windowKeysDesc = buildDayKeys(days);
  const windowKeysAsc = [...windowKeysDesc].reverse();
  const bucketSize = Math.max(1, Math.ceil(days / 7));
  const breakdown = [];
  for (let i = 0; i < windowKeysAsc.length; i += bucketSize) {
    const slice = windowKeysAsc.slice(i, i + bucketSize);
    let input = 0;
    let out = 0;
    let cost = 0;
    for (const k of slice) {
      const d = daily.get(k);
      if (!d) continue;
      input += d.inUncached + d.cacheRead;
      out += d.out;
      cost += d.cost;
    }
    breakdown.push({ k1: slice[0], k2: slice[slice.length - 1], total: input + out, input, out, cost });
  }

  const todayInfo = extract(nowMs);
  const totalHeatCells = (heatmapWeeks - 1) * 7 + todayInfo.wd + 1;
  const heatKeysDesc = buildDayKeys(totalHeatCells);
  const heatKeysAsc = [...heatKeysDesc].reverse();
  const heatmapGrid = Array.from({ length: 7 }, () => new Array(heatmapWeeks).fill(-1));
  const monthMarkers = [];
  let maxHeat = 0;
  let prevM = -1;
  for (let idx = 0; idx < heatKeysAsc.length; idx++) {
    const w = Math.floor(idx / 7);
    const wd = idx % 7;
    const k = heatKeysAsc[idx];
    const m = Number(k.split('-')[1]) - 1;
    if (wd === 0 && m !== prevM) {
      monthMarkers.push({ col: w, month: m });
      prevM = m;
    }
    const d = daily.get(k);
    const val = d ? d.inUncached + d.cacheRead + d.out : 0;
    heatmapGrid[wd][w] = val;
    if (val > maxHeat) maxHeat = val;
  }

  let bestStreak = 0;
  let run = 0;
  for (const k of heatKeysAsc) {
    const d = daily.get(k);
    if (d && d.inUncached + d.cacheRead + d.out > 0) {
      if (++run > bestStreak) bestStreak = run;
    } else run = 0;
  }
  let curStreak = 0;
  for (let i = 0; i < heatKeysDesc.length; i++) {
    const d = daily.get(heatKeysDesc[i]);
    if (d && d.inUncached + d.cacheRead + d.out > 0) curStreak++;
    else if (i > 0) break;
  }

  let activeDays = 0;
  let busiest = { key: '', total: 0, cost: 0 };
  let sumTotal = 0;
  let sumCost = 0;
  for (const k of windowKeysDesc) {
    const d = daily.get(k);
    if (!d) continue;
    const t = d.inUncached + d.cacheRead + d.out;
    if (t > 0) {
      activeDays++;
      sumTotal += t;
      sumCost += d.cost;
      if (t > busiest.total) busiest = { key: k, total: t, cost: d.cost };
    }
  }

  const hasHours = hourBuckets.some((x) => x > 0);
  const maxUsdH = Math.max(...hourlyForCircadian.values(), 1e-9);
  const synthHourly = [...hourlyForCircadian.entries()].map(([h, u]) => [h, (u / maxUsdH) * 0.05]);
  const circadianProfile = synthHourly.length > 0 ? buildCircadianProfile(synthHourly, null, tzInfo.tz) : new Array(24).fill(1);
  const peakWindow = findWindow(hasHours ? hourBuckets : circadianProfile, 4, 'max');
  const sleepWindow = findWindow(hasHours ? hourBuckets : circadianProfile, 6, 'min');
  const totalHourTokens = hourBuckets.reduce((a, b) => a + b, 0) || 0;
  const windowSum = (arr, start, len) => {
    let s = 0;
    for (let k = 0; k < len; k++) s += arr[(start + k) % 24] || 0;
    return s;
  };
  const peakSharePct = totalHourTokens > 0 ? Math.round((windowSum(hourBuckets, peakWindow[0], 4) / totalHourTokens) * 100) : 0;
  const sleepSharePct = totalHourTokens > 0 ? Math.round((windowSum(hourBuckets, sleepWindow[0], 6) / totalHourTokens) * 100) : 0;
  let activeCells = 0;
  let peakCell = { wd: 0, hour: 0, tokens: 0 };
  for (let wd = 0; wd < 7; wd++) {
    for (let h = 0; h < 24; h++) {
      const val = matrix7x24[wd][h];
      if (val > 0) activeCells++;
      if (val > peakCell.tokens) peakCell = { wd, hour: h, tokens: val };
    }
  }
  const minWeight = Math.min(...circadianProfile);
  const maxWeight = Math.max(...circadianProfile);

  const avgFocusMin = focusBlocksMin.length > 0 ? focusBlocksMin.reduce((a, b) => a + b, 0) / focusBlocksMin.length : 0;
  const longestRunMin = focusBlocksMin.length > 0 ? Math.max(...focusBlocksMin) : 0;

  let worstColdHour = 0;
  for (let h = 1; h < 24; h++) {
    if (coldByHour[h].usd > coldByHour[worstColdHour].usd) worstColdHour = h;
  }

  // Tool personality
  const totalTools = Object.values(tools).reduce((a, b) => a + b, 0);
  const rShare = totalTools > 0 ? ((tools.read || 0) + (tools.find || 0)) / totalTools : 0;
  const bShare = totalTools > 0 ? (tools.edit || 0) / totalTools : 0;
  const runShare = totalTools > 0 ? (tools.run || 0) / totalTools : 0;
  const personalityKey = rShare >= 0.5 ? 'explorer' : bShare >= 0.35 ? 'builder' : runShare >= 0.35 ? 'runner' : 'balanced';

  const compactAvgPct =
    compactTriggers.length > 0 ? Math.round(compactTriggers.reduce((a, b) => a + b, 0) / compactTriggers.length) : null;

  const modelRows = [...models.values()]
    .map((m) => ({ ...m, total: m.inUncached + m.cacheRead + m.out }))
    .filter((m) => m.total > 0)
    .sort((a, b) => b.total - a.total);
  const effortRows = [...efforts.values()].sort((a, b) => b.cost - a.cost);
  const survival = survivalBuckets.map((b) => ({
    label: b.label,
    n: b.n,
    cold: b.cold,
    coldPct: b.n > 0 ? Math.round((b.cold / b.n) * 100) : null,
  }));
  const dailyCold3to30 = [...dailyCold3to30Map.values()]
    .filter((d) => d.n >= 5)
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-10)
    .map((d) => ({ ...d, coldPct: Math.round((d.cold / d.n) * 100) }));

  return {
    nowMs,
    days,
    source,
    timeZone: tzInfo.tz,
    displayTz: tzInfo.displayTz,
    tzShort: tzInfo.shortOffset,
    conversationCount: sessions.length,
    today: summarizeRange(1),
    last7: summarizeRange(7),
    last30: summarizeRange(30),
    quotas: { gemini: geminiQuota, thirdParty: thirdPartyQuota },
    cycle: cycleSummary,
    models: modelRows,
    modelTotals: {
      total: modelRows.reduce((a, b) => a + b.total, 0),
      cost: modelRows.reduce((a, b) => a + b.cost, 0),
    },
    efforts: effortRows,
    breakdown,
    heatmap: {
      grid: heatmapGrid,
      max: maxHeat,
      monthMarkers,
      weeks: heatmapWeeks,
      curStreak,
      bestStreak,
      busiestWeekdayIdx: weekdayTotals.indexOf(Math.max(...weekdayTotals)),
    },
    cache: { savedUsd: cacheSavedUsd, coldMisses, coldExtraUsd, coldByHour, worstColdHour, survival, dailyCold3to30 },
    pace: {
      activeDays,
      days,
      dailyAvgTokens: activeDays > 0 ? sumTotal / activeDays : 0,
      dailyAvgCost: activeDays > 0 ? sumCost / activeDays : 0,
      costPer1M: sumTotal > 0 ? (sumCost / sumTotal) * 1e6 : 0,
      busiest,
    },
    circadian: {
      profile: circadianProfile,
      hourlyTokens: hourBuckets,
      matrix7x24,
      weekdayTotals,
      peakWindow,
      sleepWindow,
      peakSharePct,
      sleepSharePct,
      activeCells,
      peakCell,
      minWeight,
      maxWeight,
    },
    flow: { avgFocusMin, longestRunMin, unattendedRuns },
    quotaTruth,
    footprint: { tools, totalTools, personalityKey, compactAvgPct, peakCtx, compactOvershoots, swarmSharePct: quotaTruth.swarmSharePct },
    sessions,
  };
}

export function collectAgyStats(opts = {}) {
  const dataset = loadAgyRawDataset({
    nowMs: opts.nowMs || Date.now(),
    maxDays: Math.max(165, (opts.days || 90) + 10),
    brainDirs: opts.brainDirs || null,
    rateStateFile: opts.rateStateFile || null,
  });
  return computeStatsFromDataset(dataset, opts);
}

function padL(s, w) {
  return `${s}${' '.repeat(Math.max(0, w - displayWidth(s)))}`;
}

function padR(s, w) {
  return `${' '.repeat(Math.max(0, w - displayWidth(s)))}${s}`;
}

function splitRow(left, right, width) {
  const gap = Math.max(1, width - displayWidth(left) - displayWidth(right));
  return `${left}${' '.repeat(gap)}${right}`;
}

function sectionHeader(title, rightNote, width, color, hairline) {
  return [
    splitRow(`${color}${B}${title}${R}`, rightNote || '', width),
    `${hairline}${'─'.repeat(width)}${R}`,
  ];
}

function joinColumns(leftLines, rightLines, leftW, rightW, gutter = '    ') {
  const h = Math.max(leftLines.length, rightLines.length);
  const out = [];
  for (let i = 0; i < h; i++) {
    const l = leftLines[i] ? padL(leftLines[i], leftW) : ' '.repeat(leftW);
    const r = rightLines[i] ? padL(rightLines[i], rightW) : ' '.repeat(rightW);
    out.push(`  ${l}${gutter}${r}`);
  }
  return out;
}

function renderSparkline(values, c) {
  const max = Math.max(...values, 1e-9);
  const min = Math.min(...values);
  const span = Math.max(1e-9, max - min);
  return values
    .map((v, h) => {
      const norm = max <= 1e-9 ? 0 : (v - min) / span;
      const idx = Math.min(SPARK.length - 1, Math.max(0, Math.round(norm * (SPARK.length - 1))));
      const col = norm >= 0.72 ? c.ok : norm >= 0.35 ? c.info : c.muted;
      return `${col}${SPARK[idx]}${R}${h % 6 === 5 && h < 23 ? ' ' : ''}`;
    })
    .join('');
}

function fmtLocalizedRange(k1, k2, months) {
  const [, m1, d1] = k1.split('-').map(Number);
  const [, m2, d2] = k2.split('-').map(Number);
  if (k1 === k2) return `${d1} ${months[m1 - 1]}`;
  if (m1 === m2) return `${d1}–${d2} ${months[m1 - 1]}`;
  return `${d1} ${months[m1 - 1]}–${d2} ${months[m2 - 1]}`;
}

function paintBg(str, bg) {
  return `${bg}${str.replace(/\x1b\[0?m/g, `${R}${bg}`)}${R}`;
}

function truncateDisplay(str, maxCols) {
  if (!str || maxCols <= 0) return '';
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

export function renderStatsDashboard(
  stats,
  {
    width = 112,
    height = 0,
    lang = 'en',
    themeId = 'tokyo-night',
    barStyle = 'line',
    tab = 0,
    quotaMode = 'rate',
    planPriceUsd = 0,
    budget7d = 0,
    budget30d = 0,
    sessionSort = 'cost',
    sessionScroll = 0,
    hideTitles = false,
    statusMsg = '',
    interactive = false,
    editOverlay = null,
  } = {},
) {
  const L = getLabels(lang);
  const theme = getTheme(themeId);
  const c = theme.fg;
  const border = BORDER_FALLBACK;
  const hairline = themeId === 'monochrome' || themeId === 'ansi' ? c.muted : HAIRLINE_FALLBACK;
  const rowBg = theme.pill?.bg || ROW_BG_FALLBACK;
  const activeTabPal = theme.stateBg?.working || theme.powerlineBg?.[0] || { bg: '\x1b[46m', fg: '\x1b[30m' };
  const totalW = Math.max(68, Math.min(120, width));
  const inner = totalW - 4;
  const wide = totalW >= 98;
  const compactH = height > 0 && height < 38;
  const srcLabel = stats.source === 'cli' ? L.srcCli : stats.source === 'desktop' ? L.srcDesktop : L.srcAll;
  const out = [];

  // 1. Brand Header + High-Contrast Tab Strip (active pill uses theme stateBg for maximum clarity)
  out.push(`  ${splitRow(`${c.info}${B}${L.header}${R}`, `${c.ok}${L.tag(stats.days, stats.tzShort, srcLabel)}${R}`, totalW)}`);
  const tabStr = L.tabs
    .map((label, i) =>
      i === tab
        ? `${activeTabPal.bg}${activeTabPal.fg}${B} ${label} ${R}`
        : `${c.text} ${label} ${R}`,
    )
    .join(`${c.muted}·${R}`);
  out.push(`  ${tabStr}`);

  if (editOverlay) {
    // Dedicated compact settings screen with live searchable TimeZone dropdown & strict numeric guard.
    out.push('');
    out.push(`  ${border}╭─${c.info}${B} ${L.editTitle} ${R}${border}${'─'.repeat(Math.max(1, totalW - 5 - displayWidth(L.editTitle)))}╮${R}`);
    for (let i = 0; i < editOverlay.fields.length; i++) {
      const f = editOverlay.fields[i];
      const active = i === editOverlay.cursor;
      const lbl = L.editFields[f.key] || f.key;
      const val = active ? `${editOverlay.buffer}${c.info}▌${R}` : f.value || L.emptyVal;
      const row = splitRow(`${active ? `${c.info}▸ ` : '  '}${c.text}${lbl}${R}`, `${active ? c.warn : c.muted}${val}${R}`, inner);
      out.push(`  ${border}│${R} ${active ? paintBg(padL(row, inner), ROW_BG_FALLBACK) : padL(row, inner)} ${border}│${R}`);
      if (active && f.key === 'timeZone') {
        const matches = Array.isArray(editOverlay.tzMatches) ? editOverlay.tzMatches : searchTimeZones(editOverlay.buffer, 6);
        const selIdx = Math.max(0, Math.min(Math.max(0, matches.length - 1), editOverlay.suggIdx || 0));
        if (matches.length === 0) {
          out.push(`  ${border}│${R} ${padL(`    ${c.danger}${L.tzNoMatch}${R}`, inner)} ${border}│${R}`);
        } else {
          for (let m = 0; m < matches.length; m++) {
            const item = matches[m];
            const picked = m === selIdx;
            const sRow = splitRow(
              `    ${picked ? `${c.ok}▸ ` : '  '}${picked ? c.ok : c.text}${item.label}${R}`,
              `${picked ? c.info : c.muted}${item.offset || 'local'}${R}`,
              inner,
            );
            out.push(`  ${border}│${R} ${picked ? paintBg(padL(sRow, inner), rowBg) : padL(sRow, inner)} ${border}│${R}`);
          }
        }
        out.push(`  ${border}│${R} ${padL(`    ${c.muted}${L.tzSuggestHint}${R}`, inner)} ${border}│${R}`);
      } else if (active && f.key !== 'timeZone') {
        out.push(`  ${border}│${R} ${padL(`    ${c.muted}${L.numOnlyHint}${R}`, inner)} ${border}│${R}`);
      }
    }
    out.push(`  ${border}╰${'─'.repeat(totalW - 2)}╯${R}`);
    if (statusMsg) {
      out.push('');
      out.push(`  ${c.ok}${statusMsg}${R}`);
    }
    out.push('');
    out.push(`  ${hairline}${'─'.repeat(totalW)}${R}`);
    out.push(`  ${c.muted}${interactive ? L.footerNarrow : '--days <N>  --tz <IANA>  --tab <1-4>  --theme <id>  --static  --json'}${R}`);
    return `${out.join('\n')}\n`;
  }

  if (tab === 0) {
    // ── TAB 0: OVERVIEW ─────────────────────────────────────────────
    const heroLines = [];
    const kpiBlock = (title, s, bw) => {
      const row1 = splitRow(`${c.muted}${title}${R}`, `${c.cost}${B}${fmtUsd(s.cost)}${R}`, bw);
      const row2 = `${c.ok}${B}${fmtTokens(s.total)}${R}  ${c.text}${fmtTokens(s.input)}${c.muted} ${L.inTok} · ${c.text}${fmtTokens(s.out)}${c.muted} ${L.outTok}${R}`;
      const row3 = s.cachePct === null ? `${c.muted}○ ${L.noCache}${R}` : `${s.cachePct >= 75 ? c.ok : c.warn}● ${L.cacheHit(s.cachePct)}${R}`;
      return [row1, row2, row3];
    };
    if (wide) {
      const colW = Math.floor((inner - 6) / 3);
      const k1 = kpiBlock(L.today, stats.today, colW);
      const k2 = kpiBlock(L.last7, stats.last7, colW);
      const k3 = kpiBlock(L.last30, stats.last30, inner - 6 - colW * 2);
      const sep = ` ${hairline}│${R} `;
      for (let i = 0; i < 3; i++) heroLines.push(`${padL(k1[i], colW)}${sep}${padL(k2[i], colW)}${sep}${k3[i]}`);
    } else {
      heroLines.push(...kpiBlock(L.today, stats.today, inner), ...kpiBlock(L.last7, stats.last7, inner), ...kpiBlock(L.last30, stats.last30, inner));
    }

    heroLines.push(`${hairline}${'─'.repeat(inner)}${R}`);
    const gQ = stats.quotas.gemini;
    const tQ = stats.quotas.thirdParty;
    if (!gQ && !tQ) {
      heroLines.push(`${c.muted}${L.noQuotaData}${R}`);
    } else {
      const gauge = (label, item, barLen) => {
        if (!item) return `${c.muted}${label}  --${R}`;
        const pctNum = item.rem * 100;
        const barCol = pctNum <= 15 ? c.danger : pctNum <= 40 ? c.warn : c.ok;
        const bar = renderProgressBar(pctNum, barLen, barStyle, barCol, c.muted);
        const rst = Number.isFinite(item.resetAtMs) ? L.resetsIn(fmtReset(item.resetAtMs - stats.nowMs)) : '';
        const modeTag = quotaMode === 'eta' ? `~${fmtReset((item.resetAtMs - stats.nowMs) * Math.max(0.2, item.rem))}` : rst;
        return `${c.muted}${label} ${R}${bar} ${barCol}${B}${pctNum.toFixed(1)}%${R} ${c.muted}${modeTag}${R}`;
      };
      if (wide) {
        const half = Math.floor((inner - 4) / 2);
        heroLines.push(`${padL(gauge(`${L.gemini} 5h`, gQ?.fiveH, 10), half)}    ${gauge(`${L.thirdParty} 5h`, tQ?.fiveH, 10)}`);
        heroLines.push(`${padL(gauge(`${L.gemini} 7d`, gQ?.weekly, 10), half)}    ${gauge(`${L.thirdParty} 7d`, tQ?.weekly, 10)}`);
      } else {
        heroLines.push(gauge(`${L.gemini} 5h`, gQ?.fiveH, 8), gauge(`${L.gemini} 7d`, gQ?.weekly, 8));
      }
      const roiTail =
        planPriceUsd > 0 && stats.last30.cost > 0
          ? `  ${c.info}${B}${L.roiTag((stats.last30.cost / planPriceUsd).toFixed(1))}${R}`
          : '';
      if (stats.cycle) {
        const sinceStr = `${L.weekdays[stats.cycle.wd]} ${stats.cycle.day} ${L.months[stats.cycle.month]}`;
        heroLines.push(
          `${c.muted}${L.thisCycle}: ${c.ok}${B}${fmtTokens(stats.cycle.total)}${R}  ${c.cost}${B}${fmtUsd(stats.cycle.cost)}${R}  ${c.muted}${L.since} ${sinceStr} · ${stats.cycle.label}${R}${roiTail}`,
        );
      } else if (roiTail) {
        heroLines.push(roiTail.trimStart());
      }
    }
    out.push(`  ${border}╭${'─'.repeat(totalW - 2)}╮${R}`);
    for (const line of heroLines) out.push(`  ${border}│${R} ${padL(line, inner)} ${border}│${R}`);
    out.push(`  ${border}╰${'─'.repeat(totalW - 2)}╯${R}`);
    if (!compactH) out.push('');

    const buildModels = (cw) => {
      const mW = Math.max(14, cw - 24);
      const lines = sectionHeader(L.modelsTitle(stats.days), `${c.muted}${padR(L.totalCol, 6)} ${padR(L.shareCol, 5)} ${padR(L.costCol, 9)}${R}`, cw, c.accent, hairline);
      const maxMod = compactH ? 4 : 6;
      const rows = stats.models.slice(0, maxMod);
      const rest = stats.models.slice(maxMod);
      if (rest.length > 0) {
        rows.push({ name: `Other (${rest.length})`, pool: 'gemini', total: rest.reduce((a, b) => a + b.total, 0), cost: rest.reduce((a, b) => a + b.cost, 0) });
      }
      const totTok = stats.modelTotals.total || 1;
      rows.forEach((r, idx) => {
        const dot = r.pool === '3p' ? `${c.warn}●${R}` : `${c.accent}◆${R}`;
        const sh = (r.total / totTok) * 100;
        const shStr = sh > 0 && sh < 1 ? '<1%' : `${Math.round(sh)}%`;
        const cut = r.name.length > mW - 2 ? `${r.name.slice(0, mW - 3)}…` : r.name;
        const txt = `${dot} ${c.text}${padL(cut, mW - 2)}${R} ${c.ok}${padR(fmtTokens(r.total), 6)}${R} ${c.muted}${padR(shStr, 5)}${R} ${c.cost}${padR(fmtUsd(r.cost), 9)}${R}`;
        lines.push(idx === 0 && themeId !== 'monochrome' && themeId !== 'ansi' ? paintBg(padL(txt, cw), ROW_BG_FALLBACK) : txt);
      });
      if (rows.length === 0) lines.push(`${c.muted}${L.noData}${R}`);
      lines.push(`${hairline}${'─'.repeat(cw)}${R}`);
      lines.push(`${c.text}${B}${padL(L.totalCol, mW)}${R} ${c.ok}${B}${padR(fmtTokens(stats.modelTotals.total), 6)}${R} ${' '.repeat(5)} ${c.cost}${B}${padR(fmtUsd(stats.modelTotals.cost), 9)}${R}`);
      return lines;
    };

    const buildBreakdown = (cw) => {
      const dW = Math.max(12, cw - 30);
      const lines = sectionHeader(L.breakdownTitle(stats.days), `${c.muted}${padR(L.totalCol, 6)} ${padR(L.inCol, 6)} ${padR(L.outCol, 6)} ${padR(L.costCol, 9)}${R}`, cw, c.info, hairline);
      const bRows = compactH ? stats.breakdown.slice(-5) : stats.breakdown;
      for (const b of bRows) {
        const lbl = fmtLocalizedRange(b.k1, b.k2, L.months);
        lines.push(`${c.text}${padL(lbl, dW)}${R} ${c.ok}${padR(fmtTokens(b.total), 6)}${R} ${c.muted}${padR(fmtTokens(b.input), 6)}${R} ${c.muted}${padR(fmtTokens(b.out), 6)}${R} ${c.cost}${padR(fmtUsd(b.cost), 9)}${R}`);
      }
      return lines;
    };

    const buildHeatmap = (cw) => {
      const lines = sectionHeader(L.heatmapTitle, `${c.muted}${L.streak(stats.heatmap.curStreak, stats.heatmap.bestStreak)}${R}`, cw, c.ok, hairline);
      const maxCols = Math.min(stats.heatmap.weeks, Math.max(12, Math.floor((cw - 6) / 2)));
      const startCol = stats.heatmap.weeks - maxCols;
      const wdW = Math.max(...L.weekdays.map((x) => displayWidth(x))) + 1;
      let mHeader = ' '.repeat(wdW);
      for (let col = 0; col < maxCols; col++) {
        const mk = stats.heatmap.monthMarkers.find((x) => x.col === col + startCol);
        if (mk && col + 1 < maxCols) {
          const ml = L.months[mk.month];
          mHeader += padL(ml, 4);
          col++;
        } else mHeader += '  ';
      }
      lines.push(`${c.muted}${mHeader.slice(0, cw)}${R}`);
      const maxH = stats.heatmap.max || 1;
      for (let wd = 0; wd < 7; wd++) {
        let row = `${c.muted}${padL(L.weekdays[wd], wdW)}${R}`;
        for (let col = startCol; col < stats.heatmap.weeks; col++) {
          const v = stats.heatmap.grid[wd][col];
          if (v < 0) row += `${c.muted}□ ${R}`;
          else if (v === 0) row += `${c.muted}· ${R}`;
          else {
            const r = v / maxH;
            row += `${r >= 0.6 ? `${c.ok}${B}■${R}` : r >= 0.25 ? `${c.info}■${R}` : `${c.muted}■${R}`} `;
          }
        }
        lines.push(row);
      }
      if (!compactH) lines.push(`${c.muted}${L.busiestWd(L.weekdays[stats.heatmap.busiestWeekdayIdx])}${R}`);
      return lines;
    };

    const buildHighlights = (cw) => {
      const lines = sectionHeader(L.highlightsTitle, `${c.muted}${stats.displayTz}${R}`, cw, c.warn, hairline);
      if (budget7d > 0 || budget30d > 0) {
        if (budget7d > 0) {
          const pct = (stats.last7.cost / budget7d) * 100;
          lines.push(`${c.muted}${padL(L.last7, 11)}${R} ${c.cost}${fmtUsd(stats.last7.cost)}${R}${c.muted}/${budget7d} ${renderProgressBar(pct, 10, barStyle, pct >= 90 ? c.danger : c.ok, c.muted)} ${Math.round(pct)}%${R}`);
        }
        if (budget30d > 0) {
          const pct = (stats.last30.cost / budget30d) * 100;
          lines.push(`${c.muted}${padL(L.last30, 11)}${R} ${c.cost}${fmtUsd(stats.last30.cost)}${R}${c.muted}/${budget30d} ${renderProgressBar(pct, 10, barStyle, pct >= 90 ? c.danger : c.ok, c.muted)} ${Math.round(pct)}%${R}`);
        }
      } else {
        lines.push(splitRow(`${c.muted}${L.cacheSaved}${R}`, `${c.ok}${fmtUsd(stats.cache.savedUsd)}${R}`, cw));
        lines.push(splitRow(`${c.muted}${L.coldMisses}${R}`, `${stats.cache.coldMisses > 0 ? c.danger : c.text}${stats.cache.coldMisses}${R} ${c.muted}(+${fmtUsd(stats.cache.coldExtraUsd)})${R}`, cw));
      }
      const p = stats.pace;
      const activePct = p.days > 0 ? Math.round((p.activeDays / p.days) * 100) : 0;
      lines.push(splitRow(`${c.muted}${L.dailyAvg}${R}`, `${c.ok}${fmtTokens(p.dailyAvgTokens)}${R}  ${c.cost}${fmtUsd(p.dailyAvgCost)}${R}`, cw));
      if (!compactH) lines.push(splitRow(`${c.muted}${L.costPer1M}${R}`, `${c.cost}${fmtUsd(p.costPer1M)}${R}`, cw));
      if (p.busiest.key) {
        const [, mm, dd] = p.busiest.key.split('-').map(Number);
        lines.push(splitRow(`${c.muted}${L.busiest}${R}`, `${c.ok}${fmtTokens(p.busiest.total)}${R}  ${c.cost}${fmtUsd(p.busiest.cost)}${R}  ${c.muted}${dd} ${L.months[mm - 1]}${R}`, cw));
      }
      lines.push(splitRow(`${c.muted}${L.activeDays}${R}`, `${c.ok}${p.activeDays}/${p.days}${R}  ${c.muted}${activePct}%${R}`, cw));
      if (!compactH) lines.push('');
      lines.push(`${c.info}${B}${L.circadianTitle(stats.tzShort)}${R}`);
      lines.push(renderSparkline(stats.circadian.hourlyTokens.some((x) => x > 0) ? stats.circadian.hourlyTokens : stats.circadian.profile, c));
      lines.push(`${c.muted}00     06     12     18   23${R}  ${c.ok}${L.peakLabel(fmtHourRange(stats.circadian.peakWindow))}${R}`);
      if (!compactH) {
        lines.push(`${c.muted}${L.sleepLabel(fmtHourRange(stats.circadian.sleepWindow))}${R}`);
      }
      return lines;
    };

    if (wide) {
      const leftW = Math.floor((totalW - 4) * 0.48);
      const rightW = totalW - 4 - leftW;
      out.push(...joinColumns(buildModels(leftW), buildBreakdown(rightW), leftW, rightW));
      if (!compactH) out.push('');
      out.push(...joinColumns(buildHeatmap(leftW), buildHighlights(rightW), leftW, rightW));
    } else {
      out.push(...buildModels(totalW).map((l) => `  ${l}`), '', ...buildBreakdown(totalW).map((l) => `  ${l}`), '', ...buildHeatmap(totalW).map((l) => `  ${l}`), '', ...buildHighlights(totalW).map((l) => `  ${l}`));
    }
  } else if (tab === 1) {
    // ── TAB 1: MODELS, EFFORT ROI & COLD-CACHE TAX ──────────────────
    out.push('');
    const leftW = wide ? Math.floor((totalW - 4) * 0.50) : totalW;
    const rightW = wide ? totalW - 4 - leftW : totalW;

    const effortLines = sectionHeader(L.effortTitle, '', leftW, c.accent, hairline);
    const maxEfCost = Math.max(...stats.efforts.map((e) => e.cost), 1e-9);
    const totEfCost = stats.efforts.reduce((a, b) => a + b.cost, 0) || 1;
    for (const ef of stats.efforts) {
      const bar = renderProgressBar((ef.cost / maxEfCost) * 100, 14, barStyle, ef.name === 'XHigh' ? c.danger : ef.name === 'High' ? c.warn : c.ok, c.muted);
      const sh = Math.round((ef.cost / totEfCost) * 100);
      effortLines.push(`${c.text}${padL(ef.name, 9)}${R} ${bar} ${c.cost}${padR(fmtUsd(ef.cost), 8)}${R} ${c.muted}${padR(`${sh}%`, 4)} · ${ef.calls}${R}`);
    }
    effortLines.push('');
    effortLines.push(...sectionHeader(L.planRoiTitle, '', leftW, c.info, hairline));
    if (planPriceUsd > 0) {
      const ratio = (stats.last30.cost / planPriceUsd).toFixed(1);
      effortLines.push(splitRow(`${c.muted}${L.planMonthly}${R}`, `${c.text}$${planPriceUsd.toFixed(0)}${R}`, leftW));
      effortLines.push(splitRow(`${c.muted}${L.equiv30d}${R}`, `${c.cost}${fmtUsd(stats.last30.cost)}${R}`, leftW));
      effortLines.push(splitRow(`${c.muted}${L.valueMultiple}${R}`, `${c.ok}${B}${ratio}×${R}`, leftW));
    } else {
      effortLines.push(`${c.muted}${L.planRoiHint}${R}`);
      effortLines.push(splitRow(`${c.muted}${L.equiv30d}${R}`, `${c.cost}${fmtUsd(stats.last30.cost)}${R}`, leftW));
    }

    const coldLines = sectionHeader(L.coldHourTitle(stats.tzShort), `${c.muted}${stats.displayTz}${R}`, rightW, c.warn, hairline);
    coldLines.push(renderSparkline(stats.cache.coldByHour.map((h) => h.usd), c));
    coldLines.push(`${c.muted}00     06     12     18   23${R}`);
    const wc = stats.cache.coldByHour[stats.cache.worstColdHour];
    coldLines.push(
      wc.count > 0
        ? `${c.danger}${L.coldPeakHour(`${String(stats.cache.worstColdHour).padStart(2, '0')}h`, wc.count, fmtUsd(wc.usd))}${R}`
        : `${c.muted}${L.noData}${R}`,
    );
    coldLines.push('');
    coldLines.push(splitRow(`${c.muted}${L.coldMisses}${R}`, `${c.danger}${stats.cache.coldMisses}${R} ${c.muted}(+${fmtUsd(stats.cache.coldExtraUsd)})${R}`, rightW));
    coldLines.push(splitRow(`${c.muted}${L.cacheSaved}${R}`, `${c.ok}${fmtUsd(stats.cache.savedUsd)}${R}`, rightW));
    coldLines.push('');
    const topCold = stats.cache.coldByHour
      .map((x, h) => ({ h, ...x }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.usd - a.usd)
      .slice(0, 4);
    for (const row of topCold) {
      coldLines.push(splitRow(`${c.text}${String(row.h).padStart(2, '0')}:00${R}  ${c.muted}${row.count}×${R}`, `${c.cost}+${fmtUsd(row.usd)}${R}`, rightW));
    }

    if (wide) out.push(...joinColumns(effortLines, coldLines, leftW, rightW));
    else out.push(...effortLines.map((l) => `  ${l}`), '', ...coldLines.map((l) => `  ${l}`));

    out.push('');
    const survLines = sectionHeader(L.cacheSurvivalTitle, `${c.muted}${L.coldLegendHint}${R}`, leftW, c.info, hairline);
    const hasSurv = stats.cache.survival.some((b) => b.n > 0);
    if (hasSurv) {
      for (const b of stats.cache.survival) {
        if (b.n === 0) {
          survLines.push(splitRow(`${c.muted}${padL(b.label, 7)}${R}`, `${c.muted}--${R}`, leftW));
          continue;
        }
        const barCol = b.coldPct >= 40 ? c.danger : b.coldPct >= 15 ? c.warn : c.ok;
        const barLen = leftW >= 46 ? 12 : 8;
        const bar = renderProgressBar(b.coldPct, barLen, barStyle, barCol, c.muted);
        survLines.push(
          `${c.text}${padL(b.label, 7)}${R} ${bar} ${barCol}${padR(`${b.coldPct}%`, 4)}${R} ${c.muted}${padR(`n=${b.n}`, Math.max(5, leftW - 14 - barLen))}${R}`,
        );
      }
    } else {
      survLines.push(`${c.muted}${L.noData}${R}`);
    }

    const dailyLines = sectionHeader(L.dailyColdTitle, `${c.muted}${stats.displayTz}${R}`, rightW, c.warn, hairline);
    if (stats.cache.dailyCold3to30.length > 0) {
      for (const d of stats.cache.dailyCold3to30.slice(-8)) {
        const [, mm, dd] = d.key.split('-').map(Number);
        const dayLbl = `${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
        const barCol = d.coldPct >= 40 ? c.danger : d.coldPct >= 15 ? c.warn : c.ok;
        const barLen = rightW >= 46 ? 12 : 8;
        const bar = renderProgressBar(d.coldPct, barLen, barStyle, barCol, c.muted);
        dailyLines.push(
          `${c.text}${padL(dayLbl, 6)}${R} ${bar} ${barCol}${padR(`${d.coldPct}%`, 4)}${R} ${c.muted}${padR(`n=${d.n}`, Math.max(5, rightW - 13 - barLen))}${R}`,
        );
      }
    } else {
      dailyLines.push(`${c.muted}${L.noData}${R}`);
    }

    if (wide) out.push(...joinColumns(survLines, dailyLines, leftW, rightW));
    else out.push(...survLines.map((l) => `  ${l}`), '', ...dailyLines.map((l) => `  ${l}`));

    out.push('');
    const fullModLines = sectionHeader(L.modelsTitle(stats.days), `${c.muted}${padR(L.totalCol, 7)} ${padR(L.shareCol, 5)} ${padR(L.costCol, 9)}${R}`, totalW, c.accent, hairline);
    const totTok = stats.modelTotals.total || 1;
    const modRows = stats.models.slice(0, 6);
    for (const r of modRows) {
      const dot = r.pool === '3p' ? `${c.warn}●${R}` : `${c.accent}◆${R}`;
      const sh = (r.total / totTok) * 100;
      const shStr = sh > 0 && sh < 1 ? '<1%' : `${Math.round(sh)}%`;
      fullModLines.push(`${dot} ${c.text}${padL(r.name, Math.max(18, totalW - 26))}${R} ${c.ok}${padR(fmtTokens(r.total), 7)}${R} ${c.muted}${padR(shStr, 5)}${R} ${c.cost}${padR(fmtUsd(r.cost), 9)}${R}`);
    }
    out.push(...fullModLines.map((l) => `  ${l}`));
  } else if (tab === 2) {
    // ── TAB 2: RHYTHM MATRIX, INSIGHTS, QUOTA TRUTH & AGENT FOOTPRINT ─
    out.push('');
    const wdW = Math.max(...L.weekdays.map((x) => displayWidth(x))) + 1;
    const matMinW = wdW + 48;
    const twoColTop = wide && totalW - 4 - matMinW >= 38;
    const leftMatW = twoColTop ? Math.max(matMinW, Math.floor((totalW - 4) * 0.52)) : totalW;
    const rightMatW = twoColTop ? totalW - 4 - leftMatW : totalW;

    const matLines = sectionHeader(L.matrixTitle(stats.tzShort), `${c.muted}${stats.displayTz}${R}`, leftMatW, c.ok, hairline);
    matLines.push(`${c.muted}${' '.repeat(wdW)}00    03    06    09    12    15    18    21  23${R}`);
    const maxCell = Math.max(...stats.circadian.matrix7x24.flat(), 1);
    for (let wd = 0; wd < 7; wd++) {
      let row = `${c.muted}${padL(L.weekdays[wd], wdW)}${R}`;
      for (let h = 0; h < 24; h++) {
        const v = stats.circadian.matrix7x24[wd][h];
        if (v <= 0) row += `${c.muted}· ${R}`;
        else {
          const r = v / maxCell;
          row += `${r >= 0.65 ? `${c.ok}${B}■${R}` : r >= 0.30 ? `${c.info}■${R}` : `${c.muted}▪${R}`} `;
        }
      }
      matLines.push(row);
    }

    const rIns = sectionHeader(L.rhythmInsightsTitle, `${c.muted}${L.activeCells(stats.circadian.activeCells, 168)}${R}`, rightMatW, c.info, hairline);
    rIns.push(splitRow(`${c.muted}${L.peakLabel('').trim()}${R}`, `${c.ok}${fmtHourRange(stats.circadian.peakWindow)}${R} ${c.muted}(${stats.circadian.peakSharePct}%)${R}`, rightMatW));
    rIns.push(splitRow(`${c.muted}${L.sleepLabel('').trim()}${R}`, `${c.text}${fmtHourRange(stats.circadian.sleepWindow)}${R} ${c.muted}(${stats.circadian.sleepSharePct}%)${R}`, rightMatW));
    rIns.push(splitRow(`${c.muted}${L.weightRange}${R}`, `${c.accent}${stats.circadian.minWeight.toFixed(2)}× – ${stats.circadian.maxWeight.toFixed(2)}×${R}`, rightMatW));
    const pc = stats.circadian.peakCell;
    rIns.push(
      splitRow(
        `${c.muted}${L.matrixPeak}${R}`,
        pc.tokens > 0
          ? `${c.ok}${L.weekdays[pc.wd]} ${String(pc.hour).padStart(2, '0')}h${R} ${c.muted}· ${fmtTokens(pc.tokens)}${R}`
          : `${c.muted}--${R}`,
        rightMatW,
      ),
    );
    const wdSum = stats.circadian.weekdayTotals.slice(0, 5).reduce((a, b) => a + b, 0);
    const weSum = stats.circadian.weekdayTotals.slice(5, 7).reduce((a, b) => a + b, 0);
    const totWd = wdSum + weSum;
    const wdPct = totWd > 0 ? Math.round((wdSum / totWd) * 100) : 0;
    const wePct = totWd > 0 ? 100 - wdPct : 0;
    const wdBarLen = rightMatW >= 46 ? 10 : 6;
    rIns.push(splitRow(`${c.muted}${L.weekdayLbl}${R}`, `${renderProgressBar(wdPct, wdBarLen, barStyle, c.info, c.muted)} ${c.text}${padR(`${wdPct}%`, 4)}${R}`, rightMatW));
    rIns.push(splitRow(`${c.muted}${L.weekendLbl}${R}`, `${renderProgressBar(wePct, wdBarLen, barStyle, c.accent, c.muted)} ${c.text}${padR(`${wePct}%`, 4)}${R}`, rightMatW));
    const wdSparkMax = Math.max(...stats.circadian.weekdayTotals, 1e-9);
    const wdSpark = stats.circadian.weekdayTotals
      .map((v) => {
        const norm = totWd > 0 ? v / wdSparkMax : 0;
        const idx = Math.min(SPARK.length - 1, Math.max(0, Math.round(norm * (SPARK.length - 1))));
        const col = norm >= 0.72 ? c.ok : norm >= 0.35 ? c.info : c.muted;
        return `${col}${SPARK[idx]}${R}`;
      })
      .join('');
    rIns.push(splitRow(`${c.muted}${L.wdDistLbl}${R}`, `${wdSpark}  ${c.muted}${L.busiestWd(L.weekdays[stats.heatmap.busiestWeekdayIdx])}${R}`, rightMatW));
    const legLabels = L.legendScale.split(/\s+/);
    const legendGlyphs = `${c.muted}· ${legLabels[0] || '0'}  ${c.muted}▪ ${legLabels[1] || '-'}  ${c.info}■ ${legLabels[2] || '+'}  ${c.ok}${B}■${R} ${c.muted}${legLabels[3] || '!'}${R}`;
    rIns.push(splitRow(`${c.muted}${L.legendLbl}${R}`, legendGlyphs, rightMatW));

    if (twoColTop) out.push(...joinColumns(matLines, rIns, leftMatW, rightMatW), '');
    else out.push(...matLines.map((l) => `  ${l}`), '', ...rIns.map((l) => `  ${l}`), '');

    const leftW = wide ? Math.floor((totalW - 4) * 0.48) : totalW;
    const rightW = wide ? totalW - 4 - leftW : totalW;

    const qt = stats.quotaTruth;
    const qTruth = sectionHeader(L.quotaTruthTitle, '', leftW, c.info, hairline);
    const fmtPoolLine = (val) => {
      if (!val) return `${c.muted}--${R}`;
      const fullStr = `$${Math.round(val * 100).toLocaleString('en-US')}`;
      return `${c.cost}${fmtUsd(val)}${R} ${c.muted}(${L.fullPool(fullStr)})${R}`;
    };
    qTruth.push(splitRow(`${c.muted}${L.valPerPct5h}${R}`, fmtPoolLine(qt.valPerPct5h), leftW));
    qTruth.push(splitRow(`${c.muted}${L.valPerPct7d}${R}`, fmtPoolLine(qt.valPerPct7d), leftW));
    const ratioStr = qt.valPerPct5h > 0 && qt.valPerPct7d > 0 ? `${(qt.valPerPct7d / qt.valPerPct5h).toFixed(1)}×` : '--';
    qTruth.push(splitRow(`${c.muted}${L.poolRatio}${R}`, `${ratioStr === '--' ? c.muted : c.info}${ratioStr}${R}`, leftW));
    const sc = qt.scorecard;
    qTruth.push(...sectionHeader(L.scorecardTitle, `${c.muted}${sc.samples >= 5 ? sc.samples : `${sc.samples}/5`}${R}`, leftW, c.accent, hairline));
    if (sc.samples >= 5) {
      qTruth.push(splitRow(`${c.muted}${L.scWithin2x}${R}`, `${renderProgressBar(sc.within2x || 0, 10, barStyle, c.info, c.muted)} ${c.info}${sc.within2x}%${R}`, leftW));
      qTruth.push(splitRow(`${c.muted}${L.scLogErr}${R}`, `${c.muted}${sc.medianLogErr}${R}`, leftW));
    } else {
      qTruth.push(splitRow(`${c.muted}${L.scSamples}${R}`, `${renderProgressBar((sc.samples / 5) * 100, 10, barStyle, c.accent, c.muted)} ${c.muted}${sc.samples}/5${R}`, leftW));
      qTruth.push(`${c.muted}${truncateDisplay(L.scWarmup, leftW)}${R}`);
    }
    qTruth.push(splitRow(`${c.muted}${L.logSpan}${R}`, qt.factCount > 0 ? `${c.text}${L.logSpanVal(qt.spanDays, qt.factCount)}${R}` : `${c.muted}--${R}`, leftW));

    const fp = sectionHeader(L.footprintTitle, `${c.ok}${L.personality[stats.footprint.personalityKey]}${R}`, rightW, c.warn, hairline);
    fp.push(splitRow(`${c.muted}${L.avgFocus}${R}`, `${c.ok}${fmtDurMin(stats.flow.avgFocusMin)}${R}`, rightW));
    fp.push(splitRow(`${c.muted}${L.longestRun}${R}`, `${c.info}${fmtDurMin(stats.flow.longestRunMin)}${R} ${c.muted}(≥20m: ${stats.flow.unattendedRuns})${R}`, rightW));
    fp.push(splitRow(`${c.muted}${L.swarmShare}${R}`, stats.footprint.swarmSharePct !== null ? `${c.accent}${stats.footprint.swarmSharePct}%${R}` : `${c.muted}--${R}`, rightW));
    fp.push(splitRow(`${c.muted}${L.compactAvg}${R}`, stats.footprint.compactAvgPct !== null ? `${c.warn}${stats.footprint.compactAvgPct}%${R}` : `${c.muted}--${R}`, rightW));
    fp.push(splitRow(`${c.muted}${L.compactPeak}${R}`, `${c.text}${fmtTokens(stats.footprint.peakCtx)}${R} ${c.muted}(>100%: ${stats.footprint.compactOvershoots})${R}`, rightW));
    if (stats.footprint.totalTools > 0) {
      const sortedTools = Object.entries(stats.footprint.tools).sort((a, b) => b[1] - a[1]);
      const topTools = sortedTools
        .slice(0, 5)
        .map(([k, v]) => `${k} ${Math.round((v / stats.footprint.totalTools) * 100)}%`)
        .join(' · ');
      fp.push(`${c.muted}${topTools}${R}`);
      const callsLabel = L.toolCalls(stats.footprint.totalTools.toLocaleString('en-US'));
      const stackW = Math.max(12, rightW - displayWidth(callsLabel) - 2);
      const toolCol = { read: c.info, edit: c.ok, run: c.warn, agent: c.accent, find: c.text, tool: c.muted };
      let remaining = stackW;
      let stackBar = '';
      for (let i = 0; i < sortedTools.length && remaining > 0; i++) {
        const [k, v] = sortedTools[i];
        const seg = i === sortedTools.length - 1 ? remaining : Math.max(0, Math.round((v / stats.footprint.totalTools) * stackW));
        const len = Math.min(remaining, seg);
        if (len > 0) {
          stackBar += `${toolCol[k] || c.muted}${'━'.repeat(len)}${R}`;
          remaining -= len;
        }
      }
      if (remaining > 0) stackBar += `${c.muted}${'─'.repeat(remaining)}${R}`;
      fp.push(splitRow(stackBar, `${c.muted}${callsLabel}${R}`, rightW));
    }

    if (wide) out.push(...joinColumns(qTruth, fp, leftW, rightW));
    else out.push(...qTruth.map((l) => `  ${l}`), '', ...fp.map((l) => `  ${l}`));
  } else {
    // ── TAB 3: TOP SESSIONS (ANONYMIZED, ZERO PROMPT CONTENT) ───────
    out.push('');
    const sorted = [...stats.sessions].sort((a, b) =>
      sessionSort === 'tokens' ? b.total - a.total : sessionSort === 'cold' ? b.coldMisses - a.coldMisses : b.cost - a.cost,
    );
    const maxShow = 14;
    const start = Math.max(0, Math.min(Math.max(0, sorted.length - maxShow), sessionScroll));
    const slice = sorted.slice(start, start + maxShow);
    const showTitle = !hideTitles && totalW >= 92;
    const mW = showTitle ? 14 : Math.max(14, totalW - 55);
    const tW = showTitle ? Math.max(16, totalW - 70) : 0;
    const head = showTitle
      ? `${c.muted}${padL(L.sessionCol, 10)} ${padL(L.dateCol, 10)} ${padL(L.titleCol || 'Title', tW)} ${padL(L.modelCol, mW)} ${padR(L.turnsCol, 5)} ${padR(L.cacheCol, 5)} ${padR(L.coldCol, 4)} ${padR(L.totalCol, 7)} ${padR(L.costCol, 8)}${R}`
      : `${c.muted}${padL(L.sessionCol, 10)} ${padL(L.dateCol, 11)} ${padL(L.modelCol, mW)} ${padR(L.turnsCol, 5)} ${padR(L.cacheCol, 5)} ${padR(L.coldCol, 4)} ${padR(L.totalCol, 7)} ${padR(L.costCol, 8)}${R}`;
    const lines = sectionHeader(L.sessionsTitle(sessionSort), `${c.muted}${start + 1}–${start + slice.length} / ${sorted.length}${R}`, totalW, c.info, hairline);
    lines.push(head);
    slice.forEach((s, idx) => {
      const mCut = truncateDisplay(s.model, mW);
      const tCut = showTitle ? truncateDisplay(s.title || '-', tW) : '';
      const cacheStr = s.cachePct === null ? '--' : `${s.cachePct}%`;
      const row = showTitle
        ? `${c.accent}#${padL(s.id, 9)}${R} ${c.muted}${padL(s.dateKey, 10)}${R} ${c.text}${padL(tCut, tW)}${R} ${c.muted}${padL(mCut, mW)}${R} ${c.muted}${padR(String(s.turns), 5)}${R} ${s.cachePct !== null && s.cachePct >= 75 ? c.ok : c.warn}${padR(cacheStr, 5)}${R} ${s.coldMisses > 0 ? c.danger : c.muted}${padR(String(s.coldMisses), 4)}${R} ${c.ok}${padR(fmtTokens(s.total), 7)}${R} ${c.cost}${padR(fmtUsd(s.cost), 8)}${R}`
        : `${c.accent}#${padL(s.id, 9)}${R} ${c.muted}${padL(s.dateKey, 11)}${R} ${c.text}${padL(mCut, mW)}${R} ${c.muted}${padR(String(s.turns), 5)}${R} ${s.cachePct !== null && s.cachePct >= 75 ? c.ok : c.warn}${padR(cacheStr, 5)}${R} ${s.coldMisses > 0 ? c.danger : c.muted}${padR(String(s.coldMisses), 4)}${R} ${c.ok}${padR(fmtTokens(s.total), 7)}${R} ${c.cost}${padR(fmtUsd(s.cost), 8)}${R}`;
      lines.push(idx === 0 && themeId !== 'monochrome' && themeId !== 'ansi' ? paintBg(padL(row, totalW), rowBg) : row);
    });
    if (slice.length === 0) lines.push(`${c.muted}${L.noData}${R}`);
    out.push(...lines.map((l) => `  ${l}`));
  }

  if (statusMsg) {
    out.push('');
    out.push(`  ${c.ok}${statusMsg}${R}`);
  }

  if (!compactH) out.push('');
  out.push(`  ${hairline}${'─'.repeat(totalW)}${R}`);
  const footer = !wide ? L.footerNarrow : tab === 3 ? L.footerSessions : L.footerMain;
  out.push(`  ${c.muted}${interactive ? footer : '--days <N>  --tz <IANA>  --tab <1-4>  --theme <id>  --static  --json'}${R}`);
  return `${out.join('\n')}\n`;
}

function parseArgs(argv) {
  const opts = { days: 90, tab: 0, json: false, static: false, cliOnly: false, noTitles: false, budget7d: 0, budget30d: 0, planPrice: 0, lang: '', width: 0, theme: '', tz: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--days' && argv[i + 1]) opts.days = Math.max(1, Math.min(365, parseInt(argv[++i], 10) || 90));
    else if (a === '--tab' && argv[i + 1]) opts.tab = Math.max(0, Math.min(3, (parseInt(argv[++i], 10) || 1) - 1));
    else if (a === '--json') opts.json = true;
    else if (a === '--static') opts.static = true;
    else if (a === '--cli-only') opts.cliOnly = true;
    else if (a === '--no-titles') opts.noTitles = true;
    else if (a === '--budget-7d' && argv[i + 1]) opts.budget7d = Math.max(0, parseFloat(argv[++i]) || 0);
    else if (a === '--budget-30d' && argv[i + 1]) opts.budget30d = Math.max(0, parseFloat(argv[++i]) || 0);
    else if (a === '--plan-price' && argv[i + 1]) opts.planPrice = Math.max(0, parseFloat(argv[++i]) || 0);
    else if (a === '--lang' && argv[i + 1]) opts.lang = argv[++i];
    else if (a === '--width' && argv[i + 1]) opts.width = parseInt(argv[++i], 10) || 0;
    else if (a === '--theme' && argv[i + 1]) opts.theme = argv[++i];
    else if (a === '--tz' && argv[i + 1]) opts.tz = argv[++i];
  }
  return opts;
}

async function main() {
  const cfg = loadConfig();
  const opts = parseArgs(process.argv.slice(2));
  const useInteractive = process.stdout.isTTY && process.stdin.isTTY && !opts.json && !opts.static;
  if (useInteractive) {
    // Dynamic import inside async function (never top-level await) avoids circular ESM deadlock with stats-tui.mjs.
    const { runInteractiveStats } = await import('./stats-tui.mjs');
    await runInteractiveStats(cfg, opts);
  } else {
    const titles = opts.noTitles ? {} : await loadConversationTitles();
    const stats = collectAgyStats({
      days: opts.days,
      cliOnly: opts.cliOnly,
      rateStateFile: cfg.rateStateFile,
      timeZone: opts.tz || cfg.timeZone || '',
      titles,
    });
    if (opts.json) {
      console.log(JSON.stringify(stats, null, 2));
    } else {
      const width = opts.width || Math.max(68, Math.min(120, (process.stdout.columns || 112) - 4));
      process.stdout.write(
        renderStatsDashboard(stats, {
          width,
          tab: opts.tab,
          lang: opts.lang || cfg.language,
          themeId: opts.theme || cfg.theme,
          barStyle: cfg.barStyle || 'line',
          quotaMode: cfg.quotaMode || 'rate',
          planPriceUsd: opts.planPrice || cfg.planPriceUsd || 0,
          budget7d: opts.budget7d || cfg.budget7d || 0,
          budget30d: opts.budget30d || cfg.budget30d || 0,
          hideTitles: opts.noTitles,
        }),
      );
    }
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
