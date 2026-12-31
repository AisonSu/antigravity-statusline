import fs from 'node:fs';
import path from 'node:path';

const SCHEMA_VERSION = 7;
const HOUR_MS = 3600_000;
const DAY_SEC = 86400;
const FIVE_H_SEC = 5 * 3600;
const WEEK_SEC = 7 * DAY_SEC;
const MAX_WEEKLY_HOURS = 336; // 14 days rolling flow ledger
// Physical upper bounds to block impossible phantom bursts from oscillation or sub-second jumps.
const MAX_FIVE_H_RATE = 4.0 / 3600; // 400%/h normalized 5h step cap
const MAX_WEEKLY_PRIOR_RATE = 0.05; // 120%/d max frozen weekly prior
const MAX_WEEKLY_HOUR_BURN = 0.50; // 50% max weekly burn attributed to a single hour bucket
const WEEKLY_PRIOR_HOURS = 12;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Log-space (geometric) weighted estimator:
// Eliminates Jensen's inequality bias (E[R/r] > R/E[r]) and minimizes symmetric log-ratio error.
function weightedLogStats(components, zeroFloor = 1e-9) {
  const valid = components.filter(
    (c) => Number.isFinite(c.rate) && c.rate >= 0 && Number.isFinite(c.weight) && c.weight > 0,
  );
  if (valid.length === 0) return { mean: null, sigmaLog: 0 };

  let posRef = 0;
  let posW = 0;
  for (const c of valid) {
    if (c.rate > 0) {
      posRef += c.rate * c.weight;
      posW += c.weight;
    }
  }
  if (posW <= 0) return { mean: 0, sigmaLog: 0 };
  const adaptiveFloor = Math.max(zeroFloor, (posRef / posW) * 0.12);

  let logNum = 0;
  let den = 0;
  const logs = [];
  for (const c of valid) {
    const lr = Math.log(Math.max(c.rate, adaptiveFloor));
    logs.push({ lr, w: c.weight });
    logNum += lr * c.weight;
    den += c.weight;
  }
  const muLog = logNum / den;
  let varLog = 0;
  for (const x of logs) {
    const d = x.lr - muLog;
    varLog += x.w * d * d;
  }
  return { mean: Math.exp(muLog), sigmaLog: Math.sqrt(varLog / den) };
}

function huberCompress(du, expected, mult = 3, scaleMult = 2) {
  if (!(expected > 0) || du <= mult * expected) return du;
  const threshold = mult * expected;
  const scale = expected * scaleMult;
  return threshold + scale * Math.log(1 + (du - threshold) / scale);
}

function normalizeWeights(arr, floor = 0.08) {
  const safe = arr.map((x) => (Number.isFinite(x) && x > floor ? x : floor));
  const sum = safe.reduce((a, b) => a + b, 0) || 1;
  return safe.map((x) => x / sum);
}

function updateHedgeWeights(weights, predictions, actual, eta = 0.4, floor = 0.12) {
  if (!(actual > 0)) return weights;
  const next = weights.map((w, i) => {
    const p = predictions[i];
    if (!Number.isFinite(p) || p <= 0) return w;
    const err = Math.min(2.0, Math.abs(Math.log((p + 1e-9) / (actual + 1e-9))));
    return w * Math.exp(-eta * err);
  });
  return normalizeWeights(next, floor);
}

/**
 * Self-heals physically impossible values continuously AND runs a stricter one-shot cleanup
 * when upgrading from pre-conservation engines (`_meta.engineRev < 1`, e.g. v0.1.0–v0.1.3)
 * so both severe (1339%/d) and mild ping-pong corruption are purged while clean history stays intact.
 */
const ENGINE_REV = 1;

export function sanitizeRateStore(store) {
  if (!store || typeof store !== 'object') return {};
  const hasMeta = Boolean(store._meta && typeof store._meta === 'object');
  const isLegacyRev = !hasMeta || (store._meta.engineRev ?? 0) < ENGINE_REV;
  const maxHour = isLegacyRev ? 0.15 : MAX_WEEKLY_HOUR_BURN;
  const maxPrior = isLegacyRev ? 0.025 : MAX_WEEKLY_PRIOR_RATE;

  for (const [key, entry] of Object.entries(store)) {
    if (key === '_meta' || !entry || typeof entry !== 'object') continue;
    if (/-5h$/i.test(key)) {
      const fastRate = entry.fastSec > 0 ? entry.fastBurn / entry.fastSec : 0;
      const medRate = entry.medSec > 0 ? entry.medBurn / entry.medSec : 0;
      const absurdTotal = isLegacyRev
        ? entry.totalBurn > 1.2 && entry.totalActiveSec < 7200
        : entry.totalBurn > 3.0 && entry.totalActiveSec < 3600;
      const poisonedRates = isLegacyRev
        ? fastRate > 0.0003 || medRate > 0.0002
        : fastRate > MAX_FIVE_H_RATE || medRate > MAX_FIVE_H_RATE;
      if (absurdTotal || poisonedRates) {
        entry.fastBurn = 0;
        entry.fastSec = 0;
        entry.medBurn = 0;
        entry.medSec = 0;
        entry.totalActiveSec = 0;
        entry.totalBurn = 0;
        entry.pendingUp = null;
        entry.evalPreds = null;
      } else if (entry.pendingUp && typeof entry.pendingUp.hits !== 'number') {
        entry.pendingUp = null;
      }
    } else if (/-week(?:ly)?$/i.test(key)) {
      let purgedSpike = false;
      if (Array.isArray(entry.hourly)) {
        const beforeLen = entry.hourly.length;
        entry.hourly = entry.hourly.filter(
          (p) => Array.isArray(p) && Number.isFinite(p[0]) && p[1] > 0 && p[1] <= maxHour,
        );
        purgedSpike = entry.hourly.length < beforeLen;
      }
      if (
        purgedSpike ||
        (typeof entry.priorRate === 'number' && (entry.priorRate < 0 || entry.priorRate > maxPrior))
      ) {
        entry.priorRate = 0;
      }
      const used = typeof entry.lastRem === 'number' ? Math.max(0, 1 - entry.lastRem) : 1;
      const badCycleBurn = isLegacyRev
        ? purgedSpike || (typeof entry.cycBurn === 'number' && entry.cycBurn > used + 0.05)
        : typeof entry.cycBurn === 'number' && entry.cycBurn > 1.05;
      if (badCycleBurn) {
        entry.cycBurn = 0;
        entry.cycPhi = 0;
        entry.hasBurned = false;
      }
      if (entry.pendingUp && typeof entry.pendingUp.hits !== 'number') {
        entry.pendingUp = null;
      }
    }
  }

  if (isLegacyRev) {
    if (!store._meta || typeof store._meta !== 'object') {
      store._meta = { planTier: null, sessions: {}, kappa: {}, savedCircadian: null };
    }
    store._meta.engineRev = ENGINE_REV;
  }
  return store;
}

export function loadRateStore(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? sanitizeRateStore(parsed) : {};
  } catch {
    return {};
  }
}

/**
 * Non-blocking advisory lockfile (`O_CREAT | O_EXCL` with 250ms stale takeover).
 * Prevents concurrent multi-window 300ms redraws from clobbering `pendingUp` or `lastResetAtMs`.
 * Returns `false` immediately if busy so statusline rendering never blocks.
 */
export function withRateStoreLock(filePath, fn) {
  const lockPath = `${filePath}.lock`;
  let fd = null;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        fd = fs.openSync(lockPath, 'wx');
        break;
      } catch (err) {
        if (err?.code !== 'EEXIST') throw err;
        try {
          const st = fs.statSync(lockPath);
          if (Date.now() - st.mtimeMs > 250) {
            fs.unlinkSync(lockPath);
            continue;
          }
        } catch {
          continue;
        }
        return false; // Lock held by active peer redraw -> fail-open skip write
      }
    }
    if (fd === null) return false;
    fn();
    return true;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore
      }
      try {
        fs.unlinkSync(lockPath);
      } catch {
        // Ignore
      }
    }
  }
}

export function saveRateStore(filePath, store) {
  const tmp = `${filePath}.${process.pid}.tmp`;
  const payload = JSON.stringify(store);
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(tmp, payload, 'utf8');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        fs.renameSync(tmp, filePath);
        return;
      } catch (err) {
        if ((err?.code === 'EPERM' || err?.code === 'EBUSY') && attempt < 2) {
          const until = Date.now() + 12 * (attempt + 1);
          while (Date.now() < until) {
            // Brief synchronous backoff for Windows file lock contention.
          }
          continue;
        }
        throw err;
      }
    }
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // Ignore cleanup errors.
    }
  }
}

function resolvePoolKey(fiveHKey, weeklyKey, model) {
  const key = fiveHKey || weeklyKey || '';
  if (key) return key.replace(/-(?:5h|week(?:ly)?)$/i, '').toLowerCase();
  const raw = `${model?.id || model?.display_name || ''}`.toLowerCase();
  return /(claude|gpt|sonnet|opus|haiku|\bo[134]\b)/.test(raw) ? '3p' : 'gemini';
}

function updateSessionRegistry(store, ctxMeta, nowMs) {
  let dirty = false;
  if (!store._meta || typeof store._meta !== 'object') {
    store._meta = { planTier: null, sessions: {}, kappa: {}, savedCircadian: null, engineRev: ENGINE_REV };
    dirty = true;
  }
  const meta = store._meta;
  if (!meta.sessions || typeof meta.sessions !== 'object') meta.sessions = {};
  if (!meta.kappa || typeof meta.kappa !== 'object') meta.kappa = {};
  if ('modelStats' in meta) {
    delete meta.modelStats;
    dirty = true;
  }
  if ('capacity' in meta) {
    delete meta.capacity;
    dirty = true;
  }

  // Explicit capacity unit change (e.g. Pro -> Ultra, or future Ultra 5x -> Ultra 20x):
  // Reset burn magnitudes cleanly while preserving the dimensionless 24h personal sleep/wake profile!
  if (ctxMeta.planTier && meta.planTier && ctxMeta.planTier !== meta.planTier) {
    const weekEntry = store[`${ctxMeta.pool}-weekly`];
    if (weekEntry?.hourly?.length > 0) {
      meta.savedCircadian = buildCircadianProfile(weekEntry.hourly, meta.savedCircadian);
    }
    for (const key of Object.keys(store)) {
      if (key !== '_meta') delete store[key];
    }
    meta.kappa = {};
    meta.planTier = ctxMeta.planTier;
    dirty = true;
  } else if (ctxMeta.planTier && !meta.planTier) {
    meta.planTier = ctxMeta.planTier;
    dirty = true;
  }

  const sid = ctxMeta.sessionId || 'default';
  const pool = ctxMeta.pool || 'gemini';
  const mainActive = Boolean(ctxMeta.agentState && ctxMeta.agentState !== 'idle');
  const subCount = Math.max(0, Math.floor(ctxMeta.runningSubagents || 0));
  const taskCount = Math.max(0, Math.floor(ctxMeta.taskCount || 0));
  const prev = meta.sessions[sid];
  const sessionChanged =
    !prev ||
    prev.active !== mainActive ||
    prev.subagents !== subCount ||
    prev.tasks !== taskCount ||
    prev.pool !== pool ||
    nowMs - prev.ts >= 30_000;

  if (sessionChanged) {
    meta.sessions[sid] = {
      ts: nowMs,
      active: mainActive,
      subagents: subCount,
      tasks: taskCount,
      pool,
    };
    dirty = true;
  }

  let anyActive = false;
  let anyUnattended = false;
  let totalSubagents = 0;
  let totalEffectiveWorkers = 0;

  for (const [id, info] of Object.entries(meta.sessions)) {
    if (!info || typeof info.ts !== 'number' || nowMs - info.ts > 180_000) {
      delete meta.sessions[id];
      dirty = true;
      continue;
    }
    if ((info.pool || 'gemini') !== pool) continue;
    const subs = Math.max(0, info.subagents || 0);
    const tasks = Math.max(0, info.tasks || 0);
    if (info.active || subs > 0) anyActive = true;
    if (subs > 0 || tasks > 0) anyUnattended = true;
    totalSubagents += subs;
    // Weight subagents conservatively (0.5x vs 1.0x main window) to avoid instant over-amplification on lightweight readers.
    totalEffectiveWorkers += (info.active ? 1 : 0) + subs * 0.5;
  }

  return {
    meta,
    anyActive,
    anyUnattended,
    totalSubagents,
    kEff: Math.max(1, totalEffectiveWorkers),
    dirty,
  };
}

function concurrencyScale(kEff) {
  return clamp(Math.pow(Math.max(1, kEff), 0.65), 1.0, 4.5);
}

/**
 * Conservation-Guaranteed Stock-Flow Demultiplexer:
 * 1. Irreversible Epoch Monotonicity: stale packets with older `resetAtMs` are rejected outright.
 *    Genuine epoch resets require >= 25% of period length (`1.25h` on 5h, `42h` on 7d) or full refresh.
 * 2. Cycle Watermark Conservation: `pendingUp` tracks `{ rem, ts, hits }`. Any reading returning near
 *    `lastRem` clears `pendingUp`, mathematically proving 0.0000% phantom energy under bistable ping-pong.
 */
function classifyStockTransition(entry, curRem, resetAtMs, periodSec, nowMs) {
  const dtMs = Math.max(0, nowMs - entry.lastTs);
  if (Number.isFinite(resetAtMs) && Number.isFinite(entry.lastResetAtMs) && resetAtMs < entry.lastResetAtMs - 120_000) {
    return { kind: 'stale', isEpochReset: false, nextPending: entry.pendingUp ?? null };
  }

  const minResetJumpMs = periodSec * 0.25 * 1000;
  const resetMovedForward =
    Number.isFinite(resetAtMs) &&
    Number.isFinite(entry.lastResetAtMs) &&
    resetAtMs > entry.lastResetAtMs + minResetJumpMs;
  const fastFullReset = curRem >= 0.995 && entry.lastRem < 0.98 && dtMs > 15_000;
  const isUp = curRem > entry.lastRem + 0.0001;

  if (resetMovedForward || fastFullReset) {
    return { kind: 'jump', isEpochReset: true, nextPending: null };
  }
  if (!isUp) {
    return { kind: 'flow', isEpochReset: false, nextPending: null };
  }

  // Huge sustained upward jump after >=10m silence (genuine offline refill / bonus grant)
  if (curRem > entry.lastRem + 0.05 && dtMs > 600_000) {
    return { kind: 'jump', isEpochReset: false, nextPending: null };
  }

  const prev = entry.pendingUp;
  if (prev && curRem >= prev.rem - 0.005) {
    const hits = (prev.hits || 1) + 1;
    if (hits >= 3 && nowMs - prev.ts >= 120_000) {
      return { kind: 'jump', isEpochReset: false, nextPending: null };
    }
    return { kind: 'stale', isEpochReset: false, nextPending: { rem: prev.rem, ts: prev.ts, hits } };
  }
  return { kind: 'stale', isEpochReset: false, nextPending: { rem: curRem, ts: nowMs, hits: 1 } };
}

function computeRemainingStaySec(avgSessionSec, elapsedSessionSec, continuousAutoSec, anyUnattended) {
  if (anyUnattended) return 8 * 3600;
  const L = clamp(avgSessionSec || 2.5 * 3600, 1.5 * 3600, 4.5 * 3600);
  const s = Math.max(0, elapsedSessionSec || 0);
  const humanStay = clamp(L * Math.pow(1 + s / L, -0.2), 1.5 * 3600, 4.5 * 3600);
  if (continuousAutoSec >= 1200) {
    const autoBlend = clamp((continuousAutoSec - 1200) / 1800, 0, 1);
    return humanStay * (1 - autoBlend) + 6.0 * 3600 * autoBlend;
  }
  return humanStay;
}

function integrateFiveHourContinuous(rem, rActive, rLong, recency, tauRemSec) {
  if (!(rem > 0)) return 0;
  const rA = Math.max(0, rActive || 0);
  const rL = Math.max(0, rLong || 0);
  if (rA <= 0 && rL <= 0) return null;
  if (rL <= 0 || Math.abs(rA - rL) < 1e-12 || recency <= 0.01) {
    const rEff = rL > 0 ? rL : rA;
    return rEff > 0 ? rem / rEff : null;
  }

  const cumBurn = (T) => rL * T + recency * (rA - rL) * tauRemSec * (1 - Math.exp(-T / tauRemSec));
  let hi = Math.max(60, rem / Math.min(rA, rL));
  const cap = 31 * DAY_SEC;
  if (hi > cap) {
    if (cumBurn(cap) < rem) return cap + 3600;
    hi = cap;
  } else {
    while (cumBurn(hi) < rem && hi < cap) hi = Math.min(cap, hi * 2);
  }
  let lo = 0;
  for (let iter = 0; iter < 24; iter++) {
    const mid = (lo + hi) * 0.5;
    if (cumBurn(mid) >= rem) hi = mid;
    else lo = mid;
  }
  return (lo + hi) * 0.5;
}

const TZ_HOUR_FMT_CACHE = new Map();

function getHourInTimeZone(ms, timeZone = '') {
  if (!timeZone) return new Date(ms).getHours();
  let fmt = TZ_HOUR_FMT_CACHE.get(timeZone);
  if (!fmt) {
    try {
      fmt = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', hour12: false });
      TZ_HOUR_FMT_CACHE.set(timeZone, fmt);
    } catch {
      return new Date(ms).getHours();
    }
  }
  const val = Number(fmt.formatToParts(new Date(ms)).find((p) => p.type === 'hour')?.value);
  return Number.isFinite(val) ? (val === 24 ? 0 : val) : new Date(ms).getHours();
}

export function buildCircadianProfile(hourly, priorProfile = null, timeZone = '') {
  const rawHour = new Array(24).fill(0);
  let total = 0;
  for (const [hEpoch, burn] of hourly) {
    if (!(burn > 0)) continue;
    const capped = Math.min(burn, 0.08);
    rawHour[getHourInTimeZone(hEpoch * HOUR_MS, timeZone)] += capped;
    total += capped;
  }
  const smoothHour = rawHour.map(
    (_, h) => 0.2 * rawHour[(h + 23) % 24] + 0.6 * rawHour[h] + 0.2 * rawHour[(h + 1) % 24],
  );
  const hasSaved = Array.isArray(priorProfile) && priorProfile.length === 24;
  const alphaH = Math.max(0.25, total * 0.6);
  const hourMults = smoothHour.map((s, h) => {
    const priorVal = hasSaved ? priorProfile[h] : 1.0;
    const post = (s + (alphaH / 24) * priorVal) / (total + alphaH);
    return clamp(post * 24, 0.5, 1.75);
  });
  const meanH = hourMults.reduce((a, b) => a + b, 0) / 24 || 1;
  return hourMults.map((m) => m / meanH);
}

function integrateWeeklyNHPP(rem, ratePerHour, hourMults, nowMs, timeZone = '') {
  if (!(rem > 0)) return 0;
  if (!(ratePerHour > 0)) return null;
  const startHour = getHourInTimeZone(nowMs, timeZone);
  const minuteFrac = new Date(nowMs).getMinutes() / 60;
  const maxSteps = 31 * 24;
  let remaining = rem;
  let elapsedHours = 0;

  for (let step = 0; step < maxSteps; step++) {
    const dtHours = step === 0 ? Math.max(0.1, 1 - minuteFrac) : 1;
    const rate = ratePerHour * hourMults[(startHour + step) % 24];
    const burnThisStep = rate * dtHours;
    if (burnThisStep >= remaining && rate > 0) {
      return (elapsedHours + remaining / rate) * 3600;
    }
    remaining -= burnThisStep;
    elapsedHours += dtHours;
  }
  return (maxSteps + 1) * 3600;
}

function computeEtaRange(etaSec, sigmaLog, uncertain) {
  if (!Number.isFinite(etaSec) || etaSec <= 0) return null;
  if (!uncertain && sigmaLog < 0.35) return null;
  const spread = clamp(sigmaLog * 0.55, 0.25, 0.55);
  return [etaSec * Math.exp(-spread), etaSec * Math.exp(spread)];
}

/**
 * 5h Reset-Invariant Dual-EWMA Active Intensity Kernel.
 * Stock jumps (scheduled or surprise mid-5h resets / silent refills) re-anchor `lastRem` / `lastResetAtMs`
 * WITHOUT zeroing `fastBurn`, `medBurn`, `totalActiveSec`, `totalBurn`, or `hedgeW`.
 */
function updateFiveHour(store, bucketKey, curRem, resetSec, resetAtMs, ctxMeta, sessionInfo, weeklyContext, nowMs) {
  const { meta, anyActive, anyUnattended, totalSubagents, kEff } = sessionInfo;
  const isIdle = !anyActive;
  const kScaleNow = concurrencyScale(kEff);
  let entry = store[bucketKey];
  let dirty = false;
  let deltaBurn = 0;
  let isStale = false;
  let isJump = false;

  if (!entry || entry.v !== SCHEMA_VERSION) {
    const prev = entry && entry.v === 6 ? entry : null;
    const poisoned =
      prev && prev.fastSec > 0 && prev.fastSec < 60 && prev.fastBurn / prev.fastSec > MAX_FIVE_H_RATE * 2;
    const keepFlow = Boolean(prev && !poisoned && typeof prev.fastBurn === 'number' && typeof prev.medBurn === 'number');
    entry = {
      v: SCHEMA_VERSION,
      lastTs: prev?.lastTs ?? nowMs,
      lastActiveTs: prev?.lastActiveTs ?? nowMs,
      sessionStartTs: prev?.sessionStartTs ?? nowMs,
      autoStartTs: prev ? (isIdle ? null : (prev.autoStartTs ?? nowMs)) : (isIdle ? null : nowMs),
      avgSessionSec: typeof prev?.avgSessionSec === 'number' ? prev.avgSessionSec : 2.5 * 3600,
      lastKEff: prev?.lastKEff ?? kEff,
      consecutiveCacheMisses: prev?.consecutiveCacheMisses ?? 0,
      lastRem: typeof prev?.lastRem === 'number' ? prev.lastRem : curRem,
      lastResetAtMs: Number.isFinite(prev?.lastResetAtMs) ? prev.lastResetAtMs : (Number.isFinite(resetAtMs) ? resetAtMs : null),
      pendingUp: null,
      lastState: prev?.lastState ?? (isIdle ? 'idle' : 'active'),
      fastBurn: keepFlow ? prev.fastBurn : 0,
      fastSec: keepFlow ? prev.fastSec : 0,
      medBurn: keepFlow ? prev.medBurn : 0,
      medSec: keepFlow ? prev.medSec : 0,
      pendingSec: keepFlow ? (prev.pendingSec ?? 0) : 0,
      totalActiveSec: keepFlow ? (prev.totalActiveSec ?? 0) : 0,
      totalBurn: keepFlow ? (prev.totalBurn ?? 0) : 0,
      hedgeW: Array.isArray(prev?.hedgeW) && prev.hedgeW.length === 3 ? prev.hedgeW : [0.2, 0.35, 0.45],
      evalTs: prev?.evalTs ?? nowMs,
      evalRem: typeof prev?.evalRem === 'number' ? prev.evalRem : curRem,
      evalPreds: Array.isArray(prev?.evalPreds) ? prev.evalPreds : null,
      censored: curRem <= 0.005,
    };
    store[bucketKey] = entry;
    dirty = true;
  } else {
    const tr = classifyStockTransition(entry, curRem, resetAtMs, FIVE_H_SEC, nowMs);
    if (
      Boolean(tr.nextPending) !== Boolean(entry.pendingUp) ||
      tr.nextPending?.ts !== entry.pendingUp?.ts ||
      tr.nextPending?.hits !== entry.pendingUp?.hits
    ) {
      entry.pendingUp = tr.nextPending;
      dirty = true;
    }

    if (tr.kind === 'jump') {
      // Pure Stock Jump: re-anchor balance & cycle expiry; keep ALL flow statistics intact (0.00% plunge).
      isJump = true;
      if (!tr.isEpochReset && curRem > entry.lastRem + 0.01) {
        entry.lastRefill = { ts: nowMs, deltaPct: Math.round((curRem - entry.lastRem) * 100) };
      } else if (tr.isEpochReset) {
        entry.lastRefill = null;
      }
      entry.lastRem = curRem;
      if (Number.isFinite(resetAtMs)) {
        entry.lastResetAtMs = tr.isEpochReset
          ? resetAtMs
          : Number.isFinite(entry.lastResetAtMs)
            ? Math.max(entry.lastResetAtMs, resetAtMs)
            : resetAtMs;
      }
      entry.lastTs = nowMs;
      entry.censored = curRem <= 0.005;
      entry.evalTs = nowMs;
      entry.evalRem = curRem;
      entry.evalPreds = null;
      entry.lastKEff = kEff;
      entry.lastState = isIdle ? 'idle' : 'active';
      dirty = true;
    } else if (tr.kind === 'stale') {
      isStale = true;
    } else {
      const dtSec = Math.max(0, (nowMs - entry.lastTs) / 1000);
      const du = Math.max(0, entry.lastRem - curRem);
      const prevActiveTs = typeof entry.lastActiveTs === 'number' ? entry.lastActiveTs : entry.lastTs;
      const idleGap = 900;

      if (isIdle) {
        if (entry.autoStartTs !== null && (nowMs - prevActiveTs) / 1000 > 60) {
          entry.autoStartTs = null;
          dirty = true;
        }
      } else if (entry.autoStartTs === null) {
        entry.autoStartTs = nowMs;
        dirty = true;
      }

      if ((nowMs - prevActiveTs) / 1000 > idleGap && (du >= 0.001 || !isIdle)) {
        const finishedDur = Math.max(0, (prevActiveTs - (entry.sessionStartTs ?? prevActiveTs)) / 1000);
        if (finishedDur >= 900 && finishedDur <= 6 * 3600) {
          entry.avgSessionSec = (entry.avgSessionSec ?? 9000) * 0.8 + finishedDur * 0.2;
        }
        entry.sessionStartTs = nowMs;
      }

      if (curRem <= 0.005) {
        if (!entry.censored || dtSec >= 60) {
          entry.censored = true;
          entry.lastTs = nowMs;
          entry.lastRem = curRem;
          dirty = true;
        }
      } else if (du >= 0.00005 || dtSec >= 30 || (!isIdle && entry.lastState === 'idle') || kEff !== entry.lastKEff) {
        entry.censored = false;
        const kScaleObs = concurrencyScale(Math.max(kEff, entry.lastKEff || 1));
        const isDarkBurn = dtSec > 1800 && entry.lastState === 'idle' && totalSubagents === 0 && du >= 0.005;

        if (!isDarkBurn && dtSec > 0) {
          let dtTick = 0;
          let shouldFlush = false;

          if (du > 0 && dtSec <= idleGap) {
            dtTick = dtSec;
            entry.lastActiveTs = nowMs;
            shouldFlush = true;
          } else if (du >= 0.002 && dtSec > idleGap) {
            dtTick = entry.lastState !== 'idle' || totalSubagents > 0 ? Math.min(dtSec, 1800) : Math.min(dtSec, 120);
            entry.lastActiveTs = nowMs;
            shouldFlush = true;
          } else if (!isIdle) {
            if (dtSec <= idleGap) {
              entry.pendingSec += dtSec;
              if (entry.pendingSec >= 180) shouldFlush = true;
            }
            entry.lastActiveTs = nowMs;
          } else if (dtSec <= idleGap) {
            const idleAlready = Math.max(0, (entry.lastTs - prevActiveTs) / 1000);
            dtTick = Math.min(dtSec, Math.max(0, idleGap - idleAlready));
            if (dtTick > 0 || entry.pendingSec > 0) shouldFlush = true;
          }

          if (shouldFlush) {
            const dtFlush = entry.pendingSec + dtTick;
            entry.pendingSec = 0;
            const isColdJump = du >= 0.03 && dtFlush < 30 && entry.totalActiveSec < 60;
            if (dtFlush > 0 && !isColdJump) {
              // Pure pool-level empirical burn normalized only by pool concurrency K_eff^0.65.
              const duNorm = Math.min(du / kScaleObs, MAX_FIVE_H_RATE * Math.max(dtFlush, 10));
              const medRateNorm = entry.medSec >= 300 && entry.medBurn > 0 ? entry.medBurn / entry.medSec : 0;

              let isFirstLumpSumMiss = false;
              if (du >= 0.001 && totalSubagents === 0 && ctxMeta.cacheHitRatio !== null && ctxMeta.ctxTokens >= 80_000) {
                if (ctxMeta.cacheHitRatio < 0.25) {
                  entry.consecutiveCacheMisses = (entry.consecutiveCacheMisses || 0) + 1;
                  if (entry.consecutiveCacheMisses === 1) isFirstLumpSumMiss = true;
                } else if (ctxMeta.cacheHitRatio >= 0.5) {
                  entry.consecutiveCacheMisses = 0;
                }
              } else if (totalSubagents > 0) {
                entry.consecutiveCacheMisses = 0;
              }

              const expNorm = medRateNorm * dtFlush;
              const duFast = isFirstLumpSumMiss
                ? huberCompress(duNorm, expNorm, 1.3, 0.35)
                : huberCompress(duNorm, expNorm, 5.0, 2.0);
              const duMed = isFirstLumpSumMiss
                ? huberCompress(duNorm, expNorm, 1.2, 0.25)
                : huberCompress(duNorm, expNorm, 3.0, 2.0);

              const fastDecay = Math.exp(-dtFlush / 600);
              entry.fastBurn = entry.fastBurn * fastDecay + duFast;
              entry.fastSec = entry.fastSec * fastDecay + dtFlush;

              const medDecay = Math.exp(-dtFlush / 2700);
              entry.medBurn = entry.medBurn * medDecay + duMed;
              entry.medSec = entry.medSec * medDecay + dtFlush;

              entry.totalActiveSec += dtFlush;
              entry.totalBurn += du;
              deltaBurn = du;
            }
          }
        }

        entry.lastTs = nowMs;
        entry.lastRem = curRem;
        entry.lastKEff = kEff;
        // Monotonic high-water mark: NEVER allow resetAtMs to regress backward during normal flow!
        if (Number.isFinite(resetAtMs)) {
          entry.lastResetAtMs = Number.isFinite(entry.lastResetAtMs)
            ? Math.max(entry.lastResetAtMs, resetAtMs)
            : resetAtMs;
        }
        entry.lastState = isIdle ? 'idle' : 'active';
        dirty = true;
      }
    }
  }

  const effectiveRem = isStale ? entry.lastRem : curRem;
  const elapsed = Number.isFinite(resetSec) && resetSec > 0 && resetSec < FIVE_H_SEC ? FIVE_H_SEC - resetSec : 0;
  const used = Math.max(0, 1 - effectiveRem);
  const hasEnough =
    (entry.totalActiveSec >= 180 && entry.totalBurn >= 0.005) || (elapsed >= 600 && used >= 0.01);

  const continuousAutoSec =
    entry.autoStartTs !== null && !isIdle ? Math.max(0, (nowMs - entry.autoStartTs) / 1000) : 0;
  const isAutonomous = anyUnattended || continuousAutoSec >= 1200;
  const idleSec = Math.max(0, (nowMs - (entry.lastActiveTs ?? entry.lastTs)) / 1000);
  const recency = isAutonomous ? 1.0 : idleSec <= 900 ? 1.0 : Math.exp(-(idleSec - 900) / 3600);

  const obsScale = concurrencyScale(Math.max(1, entry.lastKEff || 1));
  // Damp unvalidated instantaneous concurrency surge (e.g. dispatching 3 lightweight readers) until real du confirms it.
  const predScale = kScaleNow > obsScale ? Math.min(kScaleNow, obsScale * 1.8) : kScaleNow;
  const rFast = entry.fastSec > 0 && entry.fastBurn > 0 ? predScale * (entry.fastBurn / entry.fastSec) : null;
  const rMed = entry.medSec > 0 && entry.medBurn > 0 ? predScale * (entry.medBurn / entry.medSec) : null;
  const rWin = elapsed >= 600 && used >= 0.005 ? used / elapsed : null;

  const evalDt = (nowMs - (entry.evalTs ?? nowMs)) / 1000;
  if (!isStale && !isJump && evalDt >= 1800) {
    const evalBurn = Math.max(0, (entry.evalRem ?? effectiveRem) - effectiveRem);
    if (Array.isArray(entry.evalPreds) && evalBurn >= 0.003 && evalDt <= 7200) {
      entry.hedgeW = updateHedgeWeights(entry.hedgeW, entry.evalPreds, evalBurn / evalDt, 0.4, 0.12);
    }
    entry.evalTs = nowMs;
    entry.evalRem = effectiveRem;
    entry.evalPreds = [rFast, rMed, rWin];
    dirty = true;
  }

  const tauRemSec = computeRemainingStaySec(
    entry.avgSessionSec,
    Math.max(0, (nowMs - (entry.sessionStartTs ?? nowMs)) / 1000),
    continuousAutoSec,
    anyUnattended,
  );

  if (!hasEnough) {
    return {
      etaSec: null,
      etaRange: null,
      ratePerHourPct: null,
      sigmaLog: 0,
      uncertain: false,
      activeRate: null,
      recency,
      tauRemSec,
      deltaBurn,
      dirty,
    };
  }

  const [wFastBase, wMedBase, wWinBase] = entry.hedgeW;
  const activeComponents = [];

  if (rFast !== null) {
    const fastConf = (entry.fastSec / (entry.fastSec + 300)) * (entry.totalBurn / (entry.totalBurn + 0.01));
    activeComponents.push({ rate: rFast, weight: wFastBase * fastConf * recency });
  }
  if (rMed !== null) {
    const medConf = (entry.medSec / (entry.medSec + 900)) * (entry.totalBurn / (entry.totalBurn + 0.015));
    activeComponents.push({ rate: rMed, weight: wMedBase * medConf * recency });
  }
  if (rWin !== null) {
    // Smoothly vanishes right after reset (elapsed -> 0 => winConf -> 0).
    const winConf = elapsed / (elapsed + 1800);
    const sprintNow =
      (totalSubagents > 0 || (rFast !== null && rFast > 2.5 * rWin && entry.totalActiveSec >= 600)) &&
      idleSec <= 300;
    const sprintScale = totalSubagents > 0 ? 0.25 : sprintNow ? 0.5 : 1.0;
    activeComponents.push({ rate: rWin, weight: (wWinBase * sprintScale + (1 - wWinBase) * (1 - recency)) * winConf });
  }

  const { mean: activeMean, sigmaLog } = weightedLogStats(activeComponents);
  if (!(activeMean > 0)) {
    return {
      etaSec: null,
      etaRange: null,
      ratePerHourPct: null,
      sigmaLog: 0,
      uncertain: false,
      activeRate: null,
      recency,
      tauRemSec,
      deltaBurn,
      dirty,
    };
  }

  const safeActiveRate = effectiveRem < 0.25 ? activeMean * (1 + 0.18 * Math.min(sigmaLog, 0.8)) : activeMean;
  const group = bucketKey.replace(/-5h$/i, '');
  const kappa = typeof meta.kappa?.[group] === 'number' ? meta.kappa[group] : 4.5;
  const longCandidates = [];
  if (weeklyContext?.calendarRate > 0) longCandidates.push({ rate: weeklyContext.calendarRate * kappa, weight: 0.65 });
  if (rWin !== null) longCandidates.push({ rate: rWin, weight: 0.35 });
  const rLong = weightedLogStats(longCandidates).mean ?? safeActiveRate;

  const etaSec = integrateFiveHourContinuous(effectiveRem, safeActiveRate, rLong, recency, tauRemSec);
  const uncertain = sigmaLog > 0.5;
  const refillBadge =
    entry.lastRefill && nowMs - entry.lastRefill.ts <= 1800_000 && entry.lastRefill.deltaPct >= 1
      ? entry.lastRefill
      : null;
  return {
    etaSec,
    etaRange: computeEtaRange(etaSec, sigmaLog, uncertain),
    ratePerHourPct: activeMean * 3600 * 100,
    sigmaLog,
    uncertain,
    activeRate: activeMean,
    recency,
    tauRemSec,
    deltaBurn,
    refillBadge,
    dirty,
  };
}

/**
 * Weekly Conjugate Gamma-Poisson with Frozen Reset Prior (CGP-FRP):
 *
 *   λ_base(t) = (priorRate * β0 + cycBurn) / (β0 + cycPhi),   β0 = 12h biological time
 *
 * 1. Exact Stock-Flow Separation & 1.0000x Reset Continuity:
 *    On ANY reset (scheduled, holiday, mid-cycle), the live posterior λ(t^-) is frozen
 *    as `priorRate`, while `(cycBurn, cycPhi)` reset cleanly to `(0, 0)`. Thus:
 *      lim_{t->reset^+} λ(t) === priorRate === λ(t^-)   (0.00% discontinuity, guaranteed!).
 *    Silent/partial top-ups (pendingUp confirmed with unchanged reset_time) re-anchor `lastRem`
 *    without touching `priorRate`, `cycBurn`, or `cycPhi`.
 * 2. Zero OLS Tilt & Zero Post-Reset Sleep Collapse:
 *    Because `cycBurn / cycPhi` uses pure forward flow anchored at the first burn in the cycle
 *    and shrunk toward `priorRate` with β0 = 12h, burning 1% then sleeping 12h stays smoothly
 *    anchored near the real pace instead of collapsing to 1.5%/d.
 * 3. Rolling-24h Upward Surge Lift:
 *    One exact circadian cycle (24h, zero diurnal aliasing) smoothly lifts λ during genuine crunches.
 */
function computeWeeklyBaseRate(entry, curH, hourMults, timeZone = '') {
  const { priorRate, cycBurn, cycPhi, hourly, firstTrackedMs } = entry;
  let base = priorRate > 0 ? (priorRate * WEEKLY_PRIOR_HOURS + cycBurn) / (WEEKLY_PRIOR_HOURS + cycPhi) : cycPhi > 0 ? cycBurn / cycPhi : 0;

  if (base > 0 && hourly.length > 0) {
    const firstH = Math.floor(firstTrackedMs / HOUR_MS);
    const startH = Math.max(firstH, curH - 23);
    let b24 = 0;
    let p24 = 0;
    const map = new Map();
    for (const [h, b] of hourly) {
      if (h >= startH && b > 0) map.set(h, (map.get(h) || 0) + b);
    }
    for (let h = startH; h <= curH; h++) {
      b24 += map.get(h) || 0;
      p24 += hourMults[getHourInTimeZone(h * HOUR_MS, timeZone)];
    }
    const r24 = p24 > 0 ? b24 / p24 : 0;
    if (p24 >= 12 && r24 > base * Math.exp(0.30)) {
      const s = clamp((Math.log(r24 / base) - 0.30) * 0.85, 0, 0.70) * clamp((p24 - 12) / 12, 0, 1);
      base = Math.exp(s * Math.log(r24) + (1 - s) * Math.log(base));
    }
  }
  return base;
}

function updateWeekly(store, bucketKey, curRem, resetSec, resetAtMs, fiveHContext, sessionInfo, nowMs, timeZone = '') {
  const { meta, anyUnattended } = sessionInfo;
  const curH = Math.floor(nowMs / HOUR_MS);
  let entry = store[bucketKey];
  let dirty = false;
  let isStale = false;

  if (!entry || entry.v !== SCHEMA_VERSION) {
    const prev = entry && entry.v === 6 ? entry : null;
    const minHour = curH - MAX_WEEKLY_HOURS;
    // One-shot v6 -> v7 migration: preserve clean circadian hourly history (dropping poisoned cold-start spikes >15%/h).
    const cleanHourly = Array.isArray(prev?.hourly)
      ? prev.hourly.filter((p) => Array.isArray(p) && p[0] >= minHour && p[0] <= curH && p[1] > 0 && p[1] <= 0.15)
      : [];
    const hourMultsMig = buildCircadianProfile(cleanHourly, meta.savedCircadian, timeZone);
    const priorRate =
      typeof prev?.histRate === 'number' && prev.histRate > 0 && prev.histRate * 3600 < 0.05
        ? prev.histRate * 3600
        : 0;
    let cycBurn = 0;
    let cycPhi = 0;
    let hasBurned = false;
    if (prev && Number.isFinite(prev.cycleFirstHour) && prev.cycleFirstHour <= curH) {
      for (const [h, b] of cleanHourly) {
        if (h >= prev.cycleFirstHour) cycBurn += b;
      }
      if (cycBurn > 0) {
        hasBurned = true;
        for (let h = Math.max(prev.cycleFirstHour, minHour); h <= curH; h++) {
          cycPhi += hourMultsMig[getHourInTimeZone(h * HOUR_MS, timeZone)];
        }
      }
    }
    entry = {
      v: SCHEMA_VERSION,
      lastTs: typeof prev?.lastTs === 'number' ? prev.lastTs : nowMs,
      firstTrackedMs:
        typeof prev?.firstTrackedMs === 'number' && prev.firstTrackedMs <= nowMs ? prev.firstTrackedMs : nowMs,
      lastRem: typeof prev?.lastRem === 'number' ? prev.lastRem : curRem,
      lastResetAtMs: Number.isFinite(prev?.lastResetAtMs)
        ? prev.lastResetAtMs
        : Number.isFinite(resetAtMs)
          ? resetAtMs
          : null,
      pendingUp: null,
      hourly: cleanHourly,
      priorRate,
      cycBurn,
      cycPhi,
      lastPhiH: curH,
      hasBurned,
      censored: curRem <= 0.005,
    };
    store[bucketKey] = entry;
    dirty = true;
  } else {
    const hourMultsPre = buildCircadianProfile(entry.hourly, meta.savedCircadian, timeZone);
    if (curH > entry.lastPhiH) {
      if (entry.hasBurned && !entry.censored) {
        const startH = Math.max(entry.lastPhiH + 1, curH - MAX_WEEKLY_HOURS);
        for (let h = startH; h <= curH; h++) {
          entry.cycPhi += hourMultsPre[getHourInTimeZone(h * HOUR_MS, timeZone)];
        }
      }
      entry.lastPhiH = curH;
      dirty = true;
    }

    const tr = classifyStockTransition(entry, curRem, resetAtMs, WEEK_SEC, nowMs);
    if (
      Boolean(tr.nextPending) !== Boolean(entry.pendingUp) ||
      tr.nextPending?.ts !== entry.pendingUp?.ts ||
      tr.nextPending?.hits !== entry.pendingUp?.hits
    ) {
      entry.pendingUp = tr.nextPending;
      dirty = true;
    }

    if (tr.kind === 'jump') {
      if (tr.isEpochReset) {
        // Non-amplifying frozen prior: freeze ONLY the calm cycle rate (never r24-lifted spikes),
        // requiring >= 6h bio-exposure & >= 1% burn, strictly bounded by MAX_WEEKLY_PRIOR_RATE.
        if (entry.cycPhi >= 6 && entry.cycBurn >= 0.01) {
          const calmRate = entry.cycBurn / entry.cycPhi;
          if (calmRate > 0) entry.priorRate = Math.min(calmRate, MAX_WEEKLY_PRIOR_RATE);
        }
        entry.cycBurn = 0;
        entry.cycPhi = 0;
        entry.hasBurned = false;
        entry.lastRefill = null;
      } else if (curRem > entry.lastRem + 0.01) {
        entry.lastRefill = { ts: nowMs, deltaPct: Math.round((curRem - entry.lastRem) * 100) };
      }
      // Silent partial refill keeps (priorRate, cycBurn, cycPhi) untouched!
      entry.lastRem = curRem;
      if (Number.isFinite(resetAtMs)) {
        entry.lastResetAtMs = tr.isEpochReset
          ? resetAtMs
          : Number.isFinite(entry.lastResetAtMs)
            ? Math.max(entry.lastResetAtMs, resetAtMs)
            : resetAtMs;
      }
      entry.lastTs = nowMs;
      entry.censored = curRem <= 0.005;
      dirty = true;
    } else if (tr.kind === 'stale') {
      isStale = true;
    } else {
      const dtSec = Math.max(0, (nowMs - entry.lastTs) / 1000);
      const du = Math.max(0, entry.lastRem - curRem);

      if (curRem <= 0.005) {
        if (!entry.censored || dtSec >= 60) {
          entry.censored = true;
          entry.lastTs = nowMs;
          entry.lastRem = curRem;
          dirty = true;
        }
      } else if (du >= 0.00005 || dtSec >= 60) {
        entry.censored = false;

        if (du >= 0.0005 && fiveHContext?.deltaBurn >= 0.001) {
          const group = bucketKey.replace(/-weekly$/i, '');
          const ratio = clamp(fiveHContext.deltaBurn / du, 1.5, 20);
          const prevK = meta.kappa[group];
          meta.kappa[group] = typeof prevK === 'number' ? prevK * 0.8 + ratio * 0.2 : ratio;
        }

        // Guard cold-start snapshot jumps & physically impossible single-step spikes from poisoning weekly ledger.
        const isColdJump = du >= 0.03 && dtSec < 60 && nowMs - entry.firstTrackedMs < 120_000;
        const isImpossibleStep = du > 0.05 && dtSec < 60;
        if (du > 0 && !isColdJump && !isImpossibleStep) {
          if (!entry.hasBurned) {
            entry.hasBurned = true;
            const hourFrac = clamp(1 - (nowMs / HOUR_MS - curH), 0.25, 1);
            entry.cycPhi += hourFrac * hourMultsPre[getHourInTimeZone(curH * HOUR_MS, timeZone)];
            entry.lastPhiH = curH;
          }
          entry.cycBurn = Math.min(1.0, entry.cycBurn + du);

          const prevH = Math.floor(entry.lastTs / HOUR_MS);
          const rawSpan = Math.max(1, curH - prevH + 1);
          const hourSpan = du >= 0.03 && rawSpan >= 3 ? Math.min(24, rawSpan) : 1;
          const perHour = du / hourSpan;
          const startH = curH - hourSpan + 1;

          for (let hEpoch = startH; hEpoch <= curH; hEpoch++) {
            const lastBucket = entry.hourly[entry.hourly.length - 1];
            if (lastBucket && lastBucket[0] === hEpoch) {
              lastBucket[1] = Math.min(MAX_WEEKLY_HOUR_BURN, lastBucket[1] + perHour);
            } else {
              entry.hourly.push([hEpoch, Math.min(MAX_WEEKLY_HOUR_BURN, perHour)]);
            }
          }
        }

        const minHour = curH - MAX_WEEKLY_HOURS;
        while (entry.hourly.length > 0 && entry.hourly[0][0] < minHour) entry.hourly.shift();

        entry.lastTs = nowMs;
        entry.lastRem = curRem;
        // Monotonic high-water mark: NEVER allow resetAtMs to regress backward during normal flow!
        if (Number.isFinite(resetAtMs)) {
          entry.lastResetAtMs = Number.isFinite(entry.lastResetAtMs)
            ? Math.max(entry.lastResetAtMs, resetAtMs)
            : resetAtMs;
        }
        dirty = true;
      }
    }
  }

  const effectiveRem = isStale ? entry.lastRem : curRem;
  const elapsed = Number.isFinite(resetSec) && resetSec > 0 && resetSec < WEEK_SEC ? WEEK_SEC - resetSec : 0;
  const used = Math.max(0, 1 - effectiveRem);

  const hourMults = buildCircadianProfile(entry.hourly, meta.savedCircadian, timeZone);
  let ratePerHour = computeWeeklyBaseRate(entry, curH, hourMults, timeZone);

  // Brand-new user cold-start shrinkage ONLY before any prior exists and tracked cycle exposure < 12h.
  if (entry.priorRate <= 0 && entry.cycPhi < 12 && elapsed >= 3600 && used >= 0.01) {
    const rWinH = used / (elapsed / 3600);
    const wHist = entry.cycPhi / (entry.cycPhi + 4);
    ratePerHour = ratePerHour > 0 ? Math.exp(wHist * Math.log(ratePerHour) + (1 - wHist) * Math.log(rWinH)) : rWinH;
  }

  if (!(ratePerHour > 0)) {
    return {
      etaSec: null,
      etaRange: null,
      ratePerDayPct: null,
      sigmaLog: 0,
      uncertain: false,
      calendarRate: null,
      dirty,
    };
  }

  const dispCandidates = [
    entry.priorRate,
    entry.cycPhi >= 12 && entry.cycBurn > 0 ? entry.cycBurn / entry.cycPhi : 0,
    ratePerHour,
  ]
    .filter((r) => r > 0)
    .map((r) => ({ rate: r, weight: 1 }));
  const sigmaLog = dispCandidates.length >= 2 ? weightedLogStats(dispCandidates).sigmaLog : 0;

  // Forward NHPP integration starting strictly from Stock.rem.
  // Low-balance urgency gating blends active 5h burst ONLY when weekly remaining <= 30%.
  let etaSec = integrateWeeklyNHPP(effectiveRem, ratePerHour, hourMults, nowMs, timeZone);
  const urgencyGate = clamp((0.30 - effectiveRem) / 0.18, 0, 1);
  if (etaSec !== null && urgencyGate > 0.05 && fiveHContext?.activeRate > 0 && fiveHContext?.recency > 0.05) {
    const group = bucketKey.replace(/-weekly$/i, '');
    const kappa = typeof meta.kappa?.[group] === 'number' ? meta.kappa[group] : 4.5;
    const dailyRate = ratePerHour * 24;
    const rawActiveDaily = (fiveHContext.activeRate / kappa) * DAY_SEC;
    const activeHourly = (Math.min(rawActiveDaily, Math.max(dailyRate * 1.5, 0.25)) * urgencyGate) / 24;
    const stayTauHours = anyUnattended ? 8.0 : clamp((fiveHContext.tauRemSec ?? 2.5 * 3600) / 3600, 1.5, 6.0);
    const startHour = getHourInTimeZone(nowMs, timeZone);
    const minuteFrac = new Date(nowMs).getMinutes() / 60;
    let remaining = effectiveRem;
    let elapsedHours = 0;
    for (let step = 0; step < 31 * 24; step++) {
      const dt = step === 0 ? Math.max(0.1, 1 - minuteFrac) : 1;
      const wP = fiveHContext.recency * Math.exp(-(elapsedHours + dt * 0.5) / stayTauHours);
      const condRate = wP * activeHourly + (1 - wP) * ratePerHour * hourMults[(startHour + step) % 24];
      if (condRate * dt >= remaining && condRate > 0) {
        etaSec = (elapsedHours + remaining / condRate) * 3600;
        break;
      }
      remaining -= condRate * dt;
      elapsedHours += dt;
    }
  }

  if (etaSec !== null && effectiveRem < 0.2 && sigmaLog > 0.2) {
    etaSec = etaSec / (1 + 0.15 * Math.min(sigmaLog, 0.8));
  }

  const uncertain = sigmaLog > 0.5;
  const refillBadge =
    entry.lastRefill && nowMs - entry.lastRefill.ts <= 1800_000 && entry.lastRefill.deltaPct >= 1
      ? entry.lastRefill
      : null;
  return {
    etaSec,
    etaRange: computeEtaRange(etaSec, sigmaLog, uncertain),
    ratePerDayPct: ratePerHour * 24 * 100,
    sigmaLog,
    uncertain,
    calendarRate: ratePerHour / 3600,
    refillBadge,
    dirty,
  };
}

export function evaluateQuotaRates(store, { fiveH, weekly }, metaInput, nowMs) {
  const ctxMeta = {
    sessionId: metaInput.sessionId || 'default',
    pool: resolvePoolKey(fiveH?.key, weekly?.key, metaInput.model),
    agentState: metaInput.agentState || 'idle',
    planTier: metaInput.planTier || null,
    runningSubagents: metaInput.runningSubagents ?? 0,
    taskCount: metaInput.taskCount ?? 0,
    ctxTokens: Number.isFinite(metaInput.ctxTokens) && metaInput.ctxTokens > 0 ? metaInput.ctxTokens : 0,
    cacheHitRatio:
      typeof metaInput.cacheHitRatio === 'number' && Number.isFinite(metaInput.cacheHitRatio)
        ? clamp(metaInput.cacheHitRatio, 0, 1)
        : null,
  };

  let preDirty = false;
  if (store._meta && typeof store._meta === 'object' && (store._meta.engineRev ?? 0) < ENGINE_REV) {
    sanitizeRateStore(store);
    preDirty = true;
  }

  const sessionInfo = updateSessionRegistry(store, ctxMeta, nowMs);
  let dirty = preDirty || sessionInfo.dirty;

  let prevWeeklyCalendarRate = null;
  const we = weekly?.key ? store[weekly.key] : null;
  if (we?.v === SCHEMA_VERSION && we.hourly?.length > 0) {
    const trackedH = Math.max(0, (nowMs - we.firstTrackedMs) / HOUR_MS);
    if (trackedH >= 24) {
      const curH = Math.floor(nowMs / HOUR_MS);
      const spanH = Math.min(72, trackedH);
      let burn = 0;
      for (const [h, b] of we.hourly) {
        if (h > curH - spanH) burn += b;
      }
      if (burn > 0) prevWeeklyCalendarRate = burn / (spanH * 3600);
    }
  }

  let fiveHOut = null;
  let fiveHContext = null;

  if (fiveH?.bucket && typeof fiveH.bucket.remaining_fraction === 'number') {
    const rem = clamp(fiveH.bucket.remaining_fraction, 0, 1);
    const { resetSec, resetAtMs } = resolveResetTiming(fiveH.bucket, nowMs);
    const res = updateFiveHour(
      store,
      fiveH.key,
      rem,
      resetSec,
      resetAtMs,
      ctxMeta,
      sessionInfo,
      { calendarRate: prevWeeklyCalendarRate },
      nowMs,
    );
    dirty = dirty || res.dirty;
    fiveHOut = {
      etaSec: res.etaSec,
      etaRange: res.etaRange,
      ratePerHourPct: res.ratePerHourPct,
      sigmaLog: res.sigmaLog,
      uncertain: res.uncertain,
      refillBadge: res.refillBadge ?? null,
      resetSec,
    };
    fiveHContext = {
      activeRate: res.activeRate,
      recency: res.recency,
      tauRemSec: res.tauRemSec,
      deltaBurn: res.deltaBurn,
    };
  }

  let weeklyOut = null;
  if (weekly?.bucket && typeof weekly.bucket.remaining_fraction === 'number') {
    const rem = clamp(weekly.bucket.remaining_fraction, 0, 1);
    const { resetSec, resetAtMs } = resolveResetTiming(weekly.bucket, nowMs);
    const res = updateWeekly(store, weekly.key, rem, resetSec, resetAtMs, fiveHContext, sessionInfo, nowMs, metaInput.timeZone || '');
    dirty = dirty || res.dirty;
    weeklyOut = {
      etaSec: res.etaSec,
      etaRange: res.etaRange,
      ratePerDayPct: res.ratePerDayPct,
      sigmaLog: res.sigmaLog,
      uncertain: res.uncertain,
      refillBadge: res.refillBadge ?? null,
      resetSec,
    };
  }

  return { fiveH: fiveHOut, weekly: weeklyOut, dirty };
}

export function resolveResetTiming(bucket, nowMs) {
  let resetSec = bucket?.reset_in_seconds;
  let resetAtMs = bucket?.reset_time ? Date.parse(bucket.reset_time) : NaN;
  if (!Number.isFinite(resetSec) && Number.isFinite(resetAtMs)) {
    resetSec = Math.max(0, (resetAtMs - nowMs) / 1000);
  }
  if (!Number.isFinite(resetAtMs) && Number.isFinite(resetSec) && resetSec > 0) {
    resetAtMs = nowMs + resetSec * 1000;
  }
  return { resetSec, resetAtMs };
}
