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
  // Keep at most 30 recent conversations so cache file stays tiny (< 4KB).
  const entries = Object.entries(cache);
  if (entries.length > 30) {
    entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
    cache = Object.fromEntries(entries.slice(0, 30));
  }
  const tmp = `${cacheFile}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(cache), 'utf8');
    fs.renameSync(tmp, cacheFile);
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // Non-fatal
    }
  }
}

function scanTranscriptRange(filePath, startOffset, endOffset, fallbackModel) {
  const len = endOffset - startOffset;
  if (len <= 0) return { deltaUsd: 0, consumedOffset: startOffset };

  const buf = Buffer.allocUnsafe(len);
  let fd;
  let bytesRead = 0;
  try {
    fd = fs.openSync(filePath, 'r');
    bytesRead = fs.readSync(fd, buf, 0, len, startOffset);
  } catch {
    return { deltaUsd: 0, consumedOffset: startOffset };
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore
      }
    }
  }

  if (bytesRead <= 0) return { deltaUsd: 0, consumedOffset: startOffset };
  const slice = buf.subarray(0, bytesRead);
  const lastNewline = slice.lastIndexOf(0x0a); // '\n'
  if (lastNewline === -1) {
    // Only an incomplete line so far; wait for next flush.
    return { deltaUsd: 0, consumedOffset: startOffset };
  }

  const text = slice.subarray(0, lastNewline).toString('utf8');
  let deltaUsd = 0;
  for (const line of text.split('\n')) {
    if (!line.includes('PLANNER_RESPONSE') || !line.includes('input_tokens')) continue;
    try {
      const j = JSON.parse(line);
      deltaUsd += computeStepUsd(
        j.model || fallbackModel,
        j.input_tokens || 0,
        j.cache_read_tokens || 0,
        j.output_tokens || 0,
      );
    } catch {
      // Ignore malformed line
    }
  }

  return { deltaUsd, consumedOffset: startOffset + lastNewline + 1 };
}

/**
 * Estimates current session API-equivalent USD cost incrementally from transcript.jsonl
 * when agy does not report `data.cost` (e.g., personal Pro/Ultra subscriptions).
 */
export function estimateSessionCostUsd(data, nowMs = Date.now(), cacheFile = DEFAULT_COST_CACHE_FILE) {
  const fallbackModel = data.model?.id || data.model?.display_name || '';
  const transcriptPath = resolveTranscriptPath(data);
  if (!transcriptPath) {
    // Last-resort single-turn fallback if transcript file doesn't exist yet
    const u = data.context_window?.current_usage;
    if (!u) return null;
    const usd = computeStepUsd(
      fallbackModel,
      u.input_tokens || 0,
      u.cache_read_input_tokens || 0,
      u.output_tokens || 0,
    );
    return usd >= 0.005 ? { total_usd: usd, estimated: true } : null;
  }

  let stat;
  try {
    stat = fs.statSync(transcriptPath);
  } catch {
    return null;
  }

  const key = data.conversation_id || data.session_id || transcriptPath;
  const cache = loadCache(cacheFile);
  const prev = cache[key];

  let offset = 0;
  let usd = 0;
  if (prev && prev.path === transcriptPath && typeof prev.offset === 'number' && prev.offset <= stat.size) {
    offset = prev.offset;
    usd = typeof prev.usd === 'number' ? prev.usd : 0;
  }

  if (stat.size > offset) {
    const { deltaUsd, consumedOffset } = scanTranscriptRange(transcriptPath, offset, stat.size, fallbackModel);
    usd += deltaUsd;
    offset = consumedOffset;
    cache[key] = { path: transcriptPath, offset, usd, ts: nowMs };
    saveCache(cacheFile, cache);
  }

  return usd >= 0.005 ? { total_usd: usd, estimated: true } : null;
}
