// Immutable Append-Only Fact Log (`quota-log.jsonl`) + Disposable Versioned View (`quota-view.json`).
//
// First-principles separation of Source Facts vs Materialized View:
// - `quota-log.jsonl`: compact raw server observations ONLY (14-day rolling window, zero derived values).
//   Written via single-line `O_APPEND` so concurrent 300ms multi-window redraws never lose observations.
// - `quota-view.json`: disposable derived cache stamped with `ENGINE_ID`.
//   On ANY engine/version upgrade (`view.engineId !== ENGINE_ID`) or suspected state corruption,
//   discard `quota-view.json` completely and deterministically replay `quota-log.jsonl` (< 3 ms)
//   through the exact same `evaluateQuotaRates()` reducer used on the live path.
import fs from 'node:fs';
import path from 'node:path';
import { evaluateQuotaRates, loadRateStore, sanitizeRateStore, withRateStoreLock } from './rate-engine.mjs';

export const ENGINE_ID = 'v8-cgp-frp-1';
const LOG_MAX_AGE_MS = 14 * 86400_000;
const LOG_COMPACT_BYTES = 256 * 1024;
const COMPACT_COOLDOWN_MS = 3600_000;
const COMPACT_GROWTH_BYTES = 256 * 1024;
const HEARTBEAT_ACTIVE_MS = 120_000;
const HEARTBEAT_IDLE_MS = 600_000;
const MAX_LAST_FACTS = 24;
const LAST_SID_CACHE = new Map();

function pruneLastFacts(map) {
  if (!map || typeof map !== 'object') return {};
  const entries = Object.entries(map).filter(([, f]) => Array.isArray(f) && f.length >= 11 && typeof f[0] === 'number');
  if (entries.length <= MAX_LAST_FACTS) return Object.fromEntries(entries);
  entries.sort((a, b) => b[1][0] - a[1][0]);
  return Object.fromEntries(entries.slice(0, MAX_LAST_FACTS));
}

function extractLastFacts(facts) {
  const map = {};
  for (const f of facts) {
    const sid = String(f[1] || 'default');
    if (!map[sid] || f[0] >= map[sid][0]) map[sid] = f;
  }
  return pruneLastFacts(map);
}

export function resolveLogPaths(rateStateFile) {
  const dir = path.dirname(rateStateFile);
  const base = path.basename(rateStateFile, path.extname(rateStateFile)).replace(/-rate$/, '');
  const prefix = base === 'quota' ? 'quota' : base;
  return {
    legacyRateFile: rateStateFile,
    logFile: path.join(dir, `${prefix}-log.jsonl`),
    viewFile: path.join(dir, `${prefix}-view.json`),
  };
}

/**
 * Compact raw tuple (zero key repetition, ~75 bytes):
 * [tsMs, sid, pool, tier, rem5, reset5Ms, remW, resetWMs, active, subs, tasks, ctxK, cachePct]
 */
export function encodeFact({
  tsMs,
  sessionId,
  pool,
  planTier,
  fiveH,
  weekly,
  agentState,
  runningSubagents,
  taskCount,
  ctxTokens,
  cacheHitRatio,
}) {
  const sid = String(sessionId || 'default').slice(0, 8);
  const p = pool === '3p' ? '3' : 'g';
  const tier = planTier ? String(planTier).slice(0, 24) : '';
  const r5 = typeof fiveH?.bucket?.remaining_fraction === 'number' ? Number(fiveH.bucket.remaining_fraction.toFixed(6)) : null;
  const t5 = Number.isFinite(fiveH?.resetAtMs) ? Math.round(fiveH.resetAtMs) : null;
  const rW = typeof weekly?.bucket?.remaining_fraction === 'number' ? Number(weekly.bucket.remaining_fraction.toFixed(6)) : null;
  const tW = Number.isFinite(weekly?.resetAtMs) ? Math.round(weekly.resetAtMs) : null;
  const act = agentState && agentState !== 'idle' ? 1 : 0;
  const subs = Math.max(0, Math.floor(runningSubagents || 0));
  const tasks = Math.max(0, Math.floor(taskCount || 0));
  const ctxK = Number.isFinite(ctxTokens) && ctxTokens > 0 ? Math.round(ctxTokens / 1000) : 0;
  const cPct = typeof cacheHitRatio === 'number' && Number.isFinite(cacheHitRatio) ? Math.round(cacheHitRatio * 100) : null;
  return [Math.round(tsMs), sid, p, tier, r5, t5, rW, tW, act, subs, tasks, ctxK, cPct];
}

export function shouldAppendFact(prev, next) {
  if (!prev) return true;
  if (next[2] !== prev[2] || next[3] !== prev[3]) return true; // pool or planTier
  if (next[8] !== prev[8] || next[9] !== prev[9] || next[10] !== prev[10]) return true; // active/subs/tasks
  const moved = (a, b, eps) => (a === null) !== (b === null) || (a !== null && b !== null && Math.abs(a - b) >= eps);
  if (moved(next[4], prev[4], 0.0005) || moved(next[6], prev[6], 0.0005)) return true; // rem5/remW
  if (moved(next[5], prev[5], 60_000) || moved(next[7], prev[7], 60_000)) return true; // reset5/resetW
  const isIdle = next[8] === 0 && (next[9] || 0) === 0 && (next[10] || 0) === 0;
  return next[0] - prev[0] >= (isIdle ? HEARTBEAT_IDLE_MS : HEARTBEAT_ACTIVE_MS);
}

export function appendFact(logFile, fact, force = false) {
  const sidKey = `${logFile}::${fact[1]}`;
  const prev = LAST_SID_CACHE.get(sidKey);
  if (!force && !shouldAppendFact(prev, fact)) return false;
  try {
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    fs.appendFileSync(logFile, `${JSON.stringify(fact)}\n`, 'utf8');
    LAST_SID_CACHE.set(sidKey, fact);
    return true;
  } catch {
    return false;
  }
}

export function readFacts(logFile, minTsMs = 0) {
  let raw = '';
  try {
    raw = fs.readFileSync(logFile, 'utf8');
  } catch {
    return [];
  }
  const facts = [];
  for (const line of raw.split('\n')) {
    if (!line || line[0] !== '[') continue;
    try {
      const f = JSON.parse(line);
      if (Array.isArray(f) && f.length >= 11 && typeof f[0] === 'number' && f[0] >= minTsMs) {
        facts.push(f);
      }
    } catch {
      // Line-level fault isolation: skip truncated/corrupt JSONL line.
    }
  }
  facts.sort((a, b) => a[0] - b[0]);
  return facts;
}

function coalesceIdleHeartbeats(facts) {
  if (facts.length <= 2) return facts;
  const isSameIdleState = (a, b) => {
    if (a[1] !== b[1] || a[2] !== b[2] || a[3] !== b[3]) return false;
    if (a[8] !== 0 || b[8] !== 0 || (a[9] || 0) !== 0 || (b[9] || 0) !== 0 || (a[10] || 0) !== 0 || (b[10] || 0) !== 0) return false;
    const eq = (x, y, eps) => (x === null && y === null) || (x !== null && y !== null && Math.abs(x - y) < eps);
    return eq(a[4], b[4], 0.0005) && eq(a[6], b[6], 0.0005) && eq(a[5], b[5], 60_000) && eq(a[7], b[7], 60_000);
  };
  const out = [];
  for (let i = 0; i < facts.length; i++) {
    const f = facts[i];
    if (out.length >= 2 && isSameIdleState(out[out.length - 1], f) && isSameIdleState(out[out.length - 2], f)) {
      out[out.length - 1] = f; // Keep first and latest of any unchanged idle span
    } else {
      out.push(f);
    }
  }
  return out;
}

export function compactFactLog(logFile, nowMs = Date.now(), maxAgeMs = LOG_MAX_AGE_MS) {
  let st;
  try {
    st = fs.statSync(logFile);
  } catch {
    return { compacted: false, kept: 0, size: 0 };
  }
  if (st.size < LOG_COMPACT_BYTES) return { compacted: false, kept: 0, size: st.size };

  const facts = coalesceIdleHeartbeats(readFacts(logFile, nowMs - maxAgeMs));
  const payload = facts.map((f) => JSON.stringify(f)).join('\n') + (facts.length ? '\n' : '');
  const tmp = `${logFile}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, payload, 'utf8');
    fs.renameSync(tmp, logFile);
    return { compacted: true, kept: facts.length, size: Buffer.byteLength(payload, 'utf8') };
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // Ignore
    }
    return { compacted: false, kept: facts.length, size: st.size };
  }
}

function replayFactIntoStore(store, f) {
  const [tsMs, sid, p, tier, r5, t5, rW, tW, act, subs, tasks, ctxK, cPct] = f;
  const poolPrefix = p === '3' ? '3p' : 'gemini';
  const fiveH =
    typeof r5 === 'number'
      ? {
          key: `${poolPrefix}-5h`,
          bucket: {
            remaining_fraction: r5,
            ...(Number.isFinite(t5) ? { reset_time: new Date(t5).toISOString(), reset_in_seconds: Math.max(0, (t5 - tsMs) / 1000) } : {}),
          },
        }
      : null;
  const weekly =
    typeof rW === 'number'
      ? {
          key: `${poolPrefix}-weekly`,
          bucket: {
            remaining_fraction: rW,
            ...(Number.isFinite(tW) ? { reset_time: new Date(tW).toISOString(), reset_in_seconds: Math.max(0, (tW - tsMs) / 1000) } : {}),
          },
        }
      : null;
  evaluateQuotaRates(
    store,
    { fiveH, weekly },
    {
      sessionId: sid,
      agentState: act ? 'working' : 'idle',
      model: { id: poolPrefix === '3p' ? 'claude-sonnet' : 'gemini-4-neon' },
      planTier: tier || null,
      runningSubagents: subs || 0,
      taskCount: tasks || 0,
      ctxTokens: (ctxK || 0) * 1000,
      cacheHitRatio: typeof cPct === 'number' ? cPct / 100 : null,
    },
    tsMs,
  );
}

/**
 * Rebuilds a spotless disposable view store deterministically from `quota-log.jsonl`.
 * Used on engine upgrades (`view.engineId !== ENGINE_ID`), manual `replay`, or view corruption.
 */
export function replayLogToView(rateStateFile, nowMs = Date.now(), engineId = ENGINE_ID) {
  const start = performance.now();
  const { logFile, viewFile } = resolveLogPaths(rateStateFile);
  const facts = readFacts(logFile, nowMs - LOG_MAX_AGE_MS);
  const store = {};
  for (const f of facts) replayFactIntoStore(store, f);
  const lastFacts = extractLastFacts(facts);
  saveView(viewFile, store, logFile, engineId, lastFacts);
  return {
    store,
    factCount: facts.length,
    elapsedMs: Number((performance.now() - start).toFixed(2)),
    engineId,
    viewFile,
    logFile,
  };
}

export function loadViewEnvelope(viewFile, engineId = ENGINE_ID) {
  try {
    const parsed = JSON.parse(fs.readFileSync(viewFile, 'utf8'));
    if (parsed && parsed.engineId === engineId && parsed.store && typeof parsed.store === 'object') {
      return {
        store: sanitizeRateStore(parsed.store),
        lastFacts: pruneLastFacts(parsed.lastFacts),
        lastCompactTs: Number.isFinite(parsed.lastCompactTs) ? parsed.lastCompactTs : 0,
        lastCompactSize: Number.isFinite(parsed.lastCompactSize) ? parsed.lastCompactSize : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function loadView(viewFile, engineId = ENGINE_ID) {
  return loadViewEnvelope(viewFile, engineId)?.store || null;
}

export function saveView(viewFile, store, logFile = null, engineId = ENGINE_ID, lastFacts = null, compactMeta = null) {
  let logSize = 0;
  if (logFile) {
    try {
      logSize = fs.statSync(logFile).size;
    } catch {
      logSize = 0;
    }
  }
  const payload = JSON.stringify({
    engineId,
    logSize,
    updatedAt: Date.now(),
    lastCompactTs: Number.isFinite(compactMeta?.ts) ? compactMeta.ts : 0,
    lastCompactSize: Number.isFinite(compactMeta?.size) ? compactMeta.size : 0,
    lastFacts: pruneLastFacts(lastFacts),
    store,
  });
  const tmp = `${viewFile}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(viewFile), { recursive: true });
    fs.writeFileSync(tmp, payload, 'utf8');
    fs.renameSync(tmp, viewFile);
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // Ignore
    }
  }
}

/**
 * Unified hot-path entry point:
 * - Reads disposable `quota-view.json` if `engineId === ENGINE_ID` (< 0.5ms).
 * - If missing or engine version changed, hard-cuts the old view and replays `quota-log.jsonl` (or seeds once from legacy `quota-rate.json`).
 * - Appends new raw fact tuple to `quota-log.jsonl` via `O_APPEND` (throttled), evaluates incrementally, and saves updated view under non-blocking lock.
 */
export function evaluateWithFactLog(rateStateFile, { fiveH, weekly }, metaInput, nowMs = Date.now(), engineId = ENGINE_ID) {
  const { legacyRateFile, logFile, viewFile } = resolveLogPaths(rateStateFile);

  const fact = encodeFact({
    tsMs: nowMs,
    sessionId: metaInput.sessionId,
    pool: metaInput.pool || (/(claude|gpt|sonnet|opus|haiku|\bo[134]\b)/i.test(`${metaInput.model?.id || ''} ${metaInput.model?.display_name || ''}`) ? '3p' : 'gemini'),
    planTier: metaInput.planTier,
    fiveH: fiveH ? { bucket: fiveH.bucket, resetAtMs: metaInput.fiveHResetAtMs } : null,
    weekly: weekly ? { bucket: weekly.bucket, resetAtMs: metaInput.weeklyResetAtMs } : null,
    agentState: metaInput.agentState,
    runningSubagents: metaInput.runningSubagents,
    taskCount: metaInput.taskCount,
    ctxTokens: metaInput.ctxTokens,
    cacheHitRatio: metaInput.cacheHitRatio,
  });

  // Record raw facts and compact atomically inside the existing view lock so rename-based compaction
  // can never drop a concurrent append, AND throttle using persisted `lastFacts` so short-lived 300ms
  // Node processes obey the 120s heartbeat instead of rewriting every frame.
  let rateRes = null;
  const locked = withRateStoreLock(viewFile, () => {
    const env = loadViewEnvelope(viewFile, engineId);
    let store = env?.store || null;
    let lastFacts = env?.lastFacts || {};
    let replayed = false;
    let needsSave = false;

    if (!store) {
      const facts = readFacts(logFile, nowMs - LOG_MAX_AGE_MS);
      if (facts.length > 0) lastFacts = extractLastFacts(facts);
      if (facts.length > 1) {
        store = {};
        for (const f of facts) replayFactIntoStore(store, f);
        replayed = true;
      } else {
        // One-time bootstrap from legacy mutable `quota-rate.json` when no log history exists yet.
        store = loadRateStore(legacyRateFile);
      }
      needsSave = true;
    }

    const sid = fact[1];
    let appended = false;
    let compactMeta = { ts: env?.lastCompactTs || 0, size: env?.lastCompactSize || 0 };
    // Upgrade guard: if an existing view predates `lastFacts`, seed from the log tail once before throttling.
    if (!lastFacts[sid] && env && fs.existsSync(logFile)) {
      const tailFacts = readFacts(logFile, nowMs - LOG_MAX_AGE_MS);
      if (tailFacts.length > 0) {
        lastFacts = { ...extractLastFacts(tailFacts), ...lastFacts };
        needsSave = true;
      }
    }
    if (shouldAppendFact(lastFacts[sid], fact)) {
      appended = appendFact(logFile, fact, true);
      if (appended) {
        lastFacts = pruneLastFacts({ ...lastFacts, [sid]: fact });
        needsSave = true;
      }
    }

    if (appended) {
      try {
        const curSize = fs.statSync(logFile).size;
        const cooldownExpired = nowMs - compactMeta.ts >= COMPACT_COOLDOWN_MS;
        const grewEnough = curSize - compactMeta.size >= COMPACT_GROWTH_BYTES;
        if (curSize >= LOG_COMPACT_BYTES && (cooldownExpired || grewEnough)) {
          const comp = compactFactLog(logFile, nowMs);
          compactMeta = { ts: nowMs, size: comp.size };
          needsSave = true;
        }
      } catch {
        // Ignore transient stat errors
      }
    }

    rateRes = replayed
      ? evaluateQuotaRates(structuredClone(store), { fiveH, weekly }, metaInput, nowMs)
      : evaluateQuotaRates(store, { fiveH, weekly }, metaInput, nowMs);

    if (needsSave || rateRes.dirty) {
      saveView(viewFile, store, logFile, engineId, lastFacts, compactMeta);
    }
  });

  if (!locked) {
    appendFact(logFile, fact);
    const fallbackStore = loadView(viewFile, engineId) || loadRateStore(legacyRateFile);
    rateRes = evaluateQuotaRates(fallbackStore, { fiveH, weekly }, metaInput, nowMs);
  }
  return rateRes;
}
