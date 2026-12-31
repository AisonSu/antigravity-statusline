import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_COST_CACHE_FILE = path.join(
  os.homedir(),
  '.gemini',
  'antigravity-cli',
  'statusline-cost-cache.json',
);

// Approximate API list prices ($ per 1M tokens) used ONLY when agy omits `cost` (e.g., Pro/Ultra subscriptions).
const MODEL_PRICES = [
  { match: /neon/i, input: 3.0, cacheRead: 0.15, output: 15.0 },
  { match: /carbon/i, input: 2.0, cacheRead: 0.2, output: 12.0 },
  { match: /hydrogen/i, input: 0.5, cacheRead: 0.05, output: 3.0 },
  { match: /argon|helium/i, input: 1.25, cacheRead: 0.125, output: 10.0 },
  { match: /flash/i, input: 0.3, cacheRead: 0.03, output: 2.5 },
  { match: /opus/i, input: 5.0, cacheRead: 0.5, output: 25.0 },
  { match: /sonnet/i, input: 3.0, cacheRead: 0.3, output: 15.0 },
  { match: /haiku/i, input: 0.8, cacheRead: 0.08, output: 4.0 },
  { match: /\bgpt|o[134]\b/i, input: 2.5, cacheRead: 0.25, output: 10.0 },
];

const DEFAULT_PRICE = { input: 2.0, cacheRead: 0.15, output: 10.0 };

export function lookupModelPrice(modelName) {
  const s = String(modelName || '');
  for (const row of MODEL_PRICES) {
    if (row.match.test(s)) return row;
  }
  return DEFAULT_PRICE;
}

export function computeStepUsd(modelName, inputTokens = 0, cacheReadTokens = 0, outputTokens = 0) {
  const p = lookupModelPrice(modelName);
  return (
    (Math.max(0, inputTokens) / 1e6) * p.input +
    (Math.max(0, cacheReadTokens) / 1e6) * p.cacheRead +
    (Math.max(0, outputTokens) / 1e6) * p.output
  );
}

function localDayKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

function resolveTranscriptPath(data) {
  const candidates = [];
  if (typeof data.transcript_path === 'string' && data.transcript_path.trim()) {
    candidates.push(data.transcript_path.trim());
  }
  const convId = data.conversation_id || data.session_id;
  if (typeof convId === 'string' && /^[a-zA-Z0-9_-]{8,}$/.test(convId)) {
    const home = os.homedir();
    candidates.push(
      path.join(home, '.gemini', 'antigravity-cli', 'brain', convId, '.system_generated', 'logs', 'transcript.jsonl'),
      path.join(home, '.gemini', 'antigravity', 'brain', convId, '.system_generated', 'logs', 'transcript.jsonl'),
    );
  }
  for (const p of candidates) {
    try {
      if (fs.statSync(p).isFile()) return p;
    } catch {
      // Try next candidate
    }
  }
  return '';
}

function loadCache(cacheFile) {
  try {
    const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCache(cacheFile, cache) {
  // Keep _daily ledger + at most 30 recent conversations so cache file stays tiny (< 6KB).
  const daily = cache._daily && typeof cache._daily === 'object' ? cache._daily : {};
  const entries = Object.entries(cache).filter(([k]) => k !== '_daily');
  if (entries.length > 30) {
    entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
  }
  const next = Object.fromEntries(entries.slice(0, 30));
  // Prune _daily to last 31 day keys
  const dayKeys = Object.keys(daily).sort().slice(-31);
  next._daily = Object.fromEntries(dayKeys.map((k) => [k, daily[k]]));

  const tmp = `${cacheFile}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(next), 'utf8');
    fs.renameSync(tmp, cacheFile);
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // Non-fatal
    }
  }
}

function computeCtxDeltaPerTurn(recentCtx) {
  if (!Array.isArray(recentCtx) || recentCtx.length < 3) return 0;
  const deltas = [];
  for (let i = 1; i < recentCtx.length; i++) {
    const prev = recentCtx[i - 1];
    const cur = recentCtx[i];
    if (prev > 0 && cur > prev && cur - prev < 200_000) deltas.push(cur - prev);
  }
  if (deltas.length < 2) return 0;
  deltas.sort((a, b) => a - b);
  return deltas[Math.floor(deltas.length / 2)];
}

function scanTranscriptRange(filePath, startOffset, endOffset, fallbackModel, nowMs) {
  const len = endOffset - startOffset;
  if (len <= 0) {
    return { deltaUsd: 0, deltaDaily: {}, toolCounts: {}, firstTsMs: null, lastTool: '', ctxSamples: [], consumedOffset: startOffset };
  }

  const buf = Buffer.allocUnsafe(len);
  let fd;
  let bytesRead = 0;
  try {
    fd = fs.openSync(filePath, 'r');
    bytesRead = fs.readSync(fd, buf, 0, len, startOffset);
  } catch {
    return { deltaUsd: 0, deltaDaily: {}, toolCounts: {}, firstTsMs: null, lastTool: '', ctxSamples: [], consumedOffset: startOffset };
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore
      }
    }
  }

  if (bytesRead <= 0) {
    return { deltaUsd: 0, deltaDaily: {}, toolCounts: {}, firstTsMs: null, lastTool: '', ctxSamples: [], consumedOffset: startOffset };
  }
  const slice = buf.subarray(0, bytesRead);
  const lastNewline = slice.lastIndexOf(0x0a); // '\n'
  if (lastNewline === -1) {
    return { deltaUsd: 0, deltaDaily: {}, toolCounts: {}, firstTsMs: null, lastTool: '', ctxSamples: [], consumedOffset: startOffset };
  }

  const text = slice.subarray(0, lastNewline).toString('utf8');
  let deltaUsd = 0;
  const deltaDaily = {};
  const toolCounts = {};
  const ctxSamples = [];
  let firstTsMs = null;
  let lastTool = '';

  for (const line of text.split('\n')) {
    if (!line || line[0] !== '{') continue;
    const isCostLine = line.includes('PLANNER_RESPONSE') && line.includes('input_tokens');
    const isToolLine = line.includes('tool_calls') || line.includes('"tool_name"') || line.includes('"tool"');
    const needTs = firstTsMs === null && (line.includes('"timestamp"') || line.includes('"ts"'));
    if (!isCostLine && !isToolLine && !needTs) continue;
    try {
      const j = JSON.parse(line);
      const tsVal = j.timestamp || j.created_at || j.ts;
      const parsedMs = typeof tsVal === 'number' ? tsVal : typeof tsVal === 'string' ? Date.parse(tsVal) : NaN;
      if (firstTsMs === null && Number.isFinite(parsedMs) && parsedMs > 1e12) {
        firstTsMs = parsedMs;
      }

      if (isCostLine) {
        const inp = Math.max(0, Number(j.input_tokens) || 0);
        const cr = Math.max(0, Number(j.cache_read_tokens) || 0);
        const out = Math.max(0, Number(j.output_tokens) || 0);
        const stepUsd = computeStepUsd(j.model || fallbackModel, inp, cr, out);
        deltaUsd += stepUsd;
        if (inp + cr > 0) ctxSamples.push(inp + cr);
        const dKey = localDayKey(Number.isFinite(parsedMs) && parsedMs > 1e12 ? parsedMs : nowMs);
        deltaDaily[dKey] = (deltaDaily[dKey] || 0) + stepUsd;
      }

      if (Array.isArray(j.tool_calls)) {
        for (const tc of j.tool_calls) {
          const name = tc?.name || tc?.function?.name || '';
          const bucket = classifyToolBucket(name);
          if (bucket) {
            toolCounts[bucket] = (toolCounts[bucket] || 0) + 1;
            lastTool = bucket;
          }
        }
      } else if (typeof j.tool_name === 'string' && j.tool_name) {
        const bucket = classifyToolBucket(j.tool_name);
        if (bucket) {
          toolCounts[bucket] = (toolCounts[bucket] || 0) + 1;
          lastTool = bucket;
        }
      }
    } catch {
      // Ignore malformed line
    }
  }

  return { deltaUsd, deltaDaily, toolCounts, firstTsMs, lastTool, ctxSamples: ctxSamples.slice(-6), consumedOffset: startOffset + lastNewline + 1 };
}

/**
 * Incrementally extracts session API-equivalent USD cost, today/30d rollups,
 * session start time (duration), and tool activity counts from transcript.jsonl.
 */
export function readTranscriptTelemetry(data, nowMs = Date.now(), cacheFile = DEFAULT_COST_CACHE_FILE) {
  const fallbackModel = data.model?.id || data.model?.display_name || '';
  const transcriptPath = resolveTranscriptPath(data);
  const todayKey = localDayKey(nowMs);

  if (!transcriptPath) {
    const u = data.context_window?.current_usage;
    const usd = u
      ? computeStepUsd(fallbackModel, u.input_tokens || 0, u.cache_read_input_tokens || 0, u.output_tokens || 0)
      : 0;
    return {
      cost: usd >= 0.005 ? { total_usd: usd, estimated: true, today_usd: usd, month_usd: usd } : null,
      durationSec: null,
      toolCounts: {},
      lastTool: '',
    };
  }

  let stat;
  try {
    stat = fs.statSync(transcriptPath);
  } catch {
    return { cost: null, durationSec: null, toolCounts: {}, lastTool: '' };
  }

  const key = data.conversation_id || data.session_id || transcriptPath;
  const cache = loadCache(cacheFile);
  if (!cache._daily || typeof cache._daily !== 'object') cache._daily = {};
  const prev = cache[key];

  let offset = 0;
  let usd = 0;
  let firstTsMs = null;
  let toolCounts = {};
  let lastTool = '';
  let recentCtx = [];

  if (prev && prev.path === transcriptPath && typeof prev.offset === 'number' && prev.offset <= stat.size) {
    offset = prev.offset;
    usd = typeof prev.usd === 'number' ? prev.usd : 0;
    firstTsMs = typeof prev.firstTsMs === 'number' ? prev.firstTsMs : null;
    toolCounts = prev.toolCounts && typeof prev.toolCounts === 'object' ? { ...prev.toolCounts } : {};
    lastTool = typeof prev.lastTool === 'string' ? prev.lastTool : '';
    recentCtx = Array.isArray(prev.recentCtx) ? prev.recentCtx.slice(-6) : [];
  }

  if (stat.size > offset) {
    const scan = scanTranscriptRange(transcriptPath, offset, stat.size, fallbackModel, nowMs);
    usd += scan.deltaUsd;
    if (firstTsMs === null && scan.firstTsMs !== null) firstTsMs = scan.firstTsMs;
    if (firstTsMs === null && Number.isFinite(stat.birthtimeMs) && stat.birthtimeMs > 1e12) {
      firstTsMs = stat.birthtimeMs;
    }
    for (const [b, cnt] of Object.entries(scan.toolCounts)) {
      toolCounts[b] = (toolCounts[b] || 0) + cnt;
    }
    if (scan.lastTool) lastTool = scan.lastTool;
    if (scan.ctxSamples.length > 0) recentCtx = [...recentCtx, ...scan.ctxSamples].slice(-6);
    for (const [dKey, val] of Object.entries(scan.deltaDaily)) {
      cache._daily[dKey] = (cache._daily[dKey] || 0) + val;
    }
    offset = scan.consumedOffset;
    cache[key] = { path: transcriptPath, offset, usd, firstTsMs, toolCounts, lastTool, recentCtx, ts: nowMs };
    saveCache(cacheFile, cache);
  }

  const cutoffMs = nowMs - 30 * 86400_000;
  const cutoffKey = localDayKey(cutoffMs);
  let monthUsd = 0;
  for (const [dKey, val] of Object.entries(cache._daily)) {
    if (dKey >= cutoffKey && Number.isFinite(val)) monthUsd += val;
  }
  const todayUsd = Math.max(cache._daily[todayKey] || 0, 0);
  monthUsd = Math.max(monthUsd, todayUsd, usd);

  const startMs = firstTsMs || (Number.isFinite(stat.birthtimeMs) && stat.birthtimeMs > 1e12 ? stat.birthtimeMs : null);
  const durationSec = startMs && nowMs >= startMs ? Math.round((nowMs - startMs) / 1000) : null;

  return {
    cost: usd >= 0.005 ? { total_usd: usd, estimated: true, today_usd: todayUsd, month_usd: monthUsd } : null,
    durationSec,
    toolCounts,
    lastTool,
    ctxDeltaPerTurn: computeCtxDeltaPerTurn(recentCtx),
  };
}

/**
 * Backward-compatible wrapper returning session cost object (plus today/30d rollups).
 */
export function estimateSessionCostUsd(data, nowMs = Date.now(), cacheFile = DEFAULT_COST_CACHE_FILE) {
  return readTranscriptTelemetry(data, nowMs, cacheFile).cost;
}
