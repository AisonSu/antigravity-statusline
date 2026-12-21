import fs from 'node:fs';
import path from 'node:path';

const HOUR_MS = 3600_000;
const DAY_SEC = 86400;
const FIVE_H_SEC = 5 * 3600;
const WEEK_SEC = 7 * DAY_SEC;
// Physical upper bound for a single normalized 5h step (400%/h) to block sub-second snapshot jump explosions.
const MAX_FIVE_H_RATE = 4.0 / 3600;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function normalizeModelKey(model) {
  if (!model) return 'default';
  const raw = `${model.id || model.display_name || ''}`.toLowerCase();
  const effort = (model.effort || '').toLowerCase();
  const familyMatch = raw.match(/(neon|hydrogen|carbon|helium|argon|opus|sonnet|haiku|orchestrator|gpt[\w.-]*)/i);
  const family = familyMatch ? familyMatch[1].toLowerCase() : 'other';
  const effMatch = effort || (raw.match(/\b(xhigh|high|medium|low|max)\b/i)?.[1]?.toLowerCase() ?? 'std');
  return `${family}-${effMatch}`;
}

// Log-space (geometric) weighted estimator:
// Eliminates Jensen's inequality bias (E[R/r] > R/E[r]) and directly minimizes symmetric log-ratio error.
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

export function loadRateStore(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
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
    store._meta = { planTier: null, sessions: {}, kappa: {} };
    dirty = true;
  }
  const meta = store._meta;
  if (!meta.sessions || typeof meta.sessions !== 'object') meta.sessions = {};
  if (!meta.kappa || typeof meta.kappa !== 'object') meta.kappa = {};

  if (ctxMeta.planTier && meta.planTier && ctxMeta.planTier !== meta.planTier) {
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
    // Isolate concurrency aggregation strictly to sessions sharing the same quota pool (`gemini` vs `3p`).
    const sessionPool = info.pool || 'gemini';
    if (sessionPool !== pool) continue;

    const subs = Math.max(0, info.subagents || 0);
    const tasks = Math.max(0, info.tasks || 0);
    const isAct = Boolean(info.active || subs > 0);
    if (isAct) anyActive = true;
    if (subs > 0 || tasks > 0) anyUnattended = true;
    totalSubagents += subs;
    totalEffectiveWorkers += (info.active ? 1 : 0) + subs;
  }

  const kEff = Math.max(1, totalEffectiveWorkers);
  return { meta, anyActive, anyUnattended, totalSubagents, kEff, dirty };
}

function concurrencyScale(kEff) {
  return clamp(Math.pow(Math.max(1, kEff), 0.65), 1.0, 5.0);
}

function detectResetAndStale(entry, curRem, resetAtMs, nowMs) {
  const resetMovedForward =
    Number.isFinite(resetAtMs) &&
    Number.isFinite(entry?.lastResetAtMs) &&
    resetAtMs > entry.lastResetAtMs + 120_000;
  const fullRefreshAfterDrop =
    entry &&
    typeof entry.lastRem === 'number' &&
    curRem >= 0.995 &&
    entry.lastRem < 0.98 &&
    typeof entry.lastTs === 'number' &&
    nowMs - entry.lastTs > 60_000;
  const isReset = Boolean(entry && (resetMovedForward || fullRefreshAfterDrop));
  const isStale = Boolean(
    entry &&
      !isReset &&
      typeof entry.lastRem === 'number' &&
      curRem > entry.lastRem + 0.0001,
  );
  return { isReset, isStale };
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

function buildCircularDirichletProfiles(hourly, trackedDays) {
  const rawHour = new Array(24).fill(0);
  const rawDow = new Array(7).fill(0);
  let total = 0;

  for (const [hEpoch, burn] of hourly) {
    if (!(burn > 0)) continue;
    const capped = Math.min(burn, 0.08);
    const d = new Date(hEpoch * HOUR_MS);
    rawHour[d.getHours()] += capped;
    rawDow[d.getDay()] += capped;
    total += capped;
  }

  const smoothHour = rawHour.map(
    (_, h) => 0.2 * rawHour[(h + 23) % 24] + 0.6 * rawHour[h] + 0.2 * rawHour[(h + 1) % 24],
  );

  const alphaH = Math.max(0.25, total * 0.6);
  const hourMults = smoothHour.map((s) => {
    const post = (s + alphaH / 24) / (total + alphaH);
    return clamp(post * 24, 0.5, 1.75);
  });
  const meanH = hourMults.reduce((a, b) => a + b, 0) / 24 || 1;
  const normHour = hourMults.map((m) => m / meanH);

  // Only 14 days of history gives 14 samples per hour-of-day (solid), whereas day-of-week has only 2 samples per bin (noisy).
  // Keep dowMults strictly uniform (1.0) so biological-time warping Phi(h) stays low-variance & coordinate-exact.
  const normDow = new Array(7).fill(1);
  return { hourMults: normHour, dowMults: normDow };
}

function integrateWeeklyNHPP(rem, dailyRate, entry, activeWeeklyRate, recency, stayTauHours, nowMs, precomputedProfiles = null) {
  if (!(rem > 0)) return 0;
  if (!(dailyRate > 0) && !(activeWeeklyRate > 0)) return null;

  const baseHourly = dailyRate > 0 ? dailyRate / 24 : 0;
  const trackedDays = Math.max(0, (nowMs - (entry.firstTrackedMs ?? nowMs)) / (DAY_SEC * 1000));
  const { hourMults, dowMults } = precomputedProfiles || buildCircularDirichletProfiles(entry.hourly || [], trackedDays);

  const startDate = new Date(nowMs);
  const startHour = startDate.getHours();
  const startDow = startDate.getDay();
  const minuteFrac = startDate.getMinutes() / 60;

  const maxSteps = 31 * 24;
  let remaining = rem;
  let elapsedHours = 0;

  for (let step = 0; step < maxSteps; step++) {
    const dtHours = step === 0 ? Math.max(0.1, 1 - minuteFrac) : 1;
    const midK = elapsedHours + dtHours * 0.5;
    const totalHourOffset = startHour + step;
    const h = totalHourOffset % 24;
    const d = (startDow + Math.floor(totalHourOffset / 24)) % 7;

    const priorRate = baseHourly * hourMults[h] * dowMults[d];
    const wPersist =
      activeWeeklyRate > 0 && recency > 0.05
        ? recency * Math.exp(-midK / stayTauHours)
        : 0;

    const condRate = wPersist * activeWeeklyRate + (1 - wPersist) * priorRate;
    const burnThisStep = condRate * dtHours;

    if (burnThisStep >= remaining && condRate > 0) {
      elapsedHours += remaining / condRate;
      return elapsedHours * 3600;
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
  const low = etaSec * Math.exp(-spread);
  const high = etaSec * Math.exp(spread);
  return [low, high];
}

function updateFiveHour(store, bucketKey, curRem, resetSec, resetAtMs, ctxMeta, sessionInfo, weeklyContext, nowMs) {
  const { meta, anyActive, anyUnattended, totalSubagents, kEff } = sessionInfo;
  const isIdle = !anyActive;
  const kScaleNow = concurrencyScale(kEff);
  let entry = store[bucketKey];
  let dirty = false;

  const { isReset, isStale } = detectResetAndStale(entry, curRem, resetAtMs, nowMs);

  if (!entry || typeof entry.lastTs !== 'number' || typeof entry.lastRem !== 'number' || isReset) {
    let histRate = typeof entry?.histRate === 'number' && entry.histRate > 0 ? entry.histRate : null;
    if (isReset && entry && entry.totalActiveSec >= 1200 && entry.totalBurn >= 0.02) {
      const cycleRate = entry.totalBurn / entry.totalActiveSec;
      histRate = histRate ? histRate * 0.7 + cycleRate * 0.3 : cycleRate;
    }
    entry = {
      v: 6,
      lastTs: nowMs,
      lastActiveTs: nowMs,
      sessionStartTs: nowMs,
      autoStartTs: isIdle ? null : nowMs,
      avgSessionSec: entry?.avgSessionSec ?? 2.5 * 3600,
      lastKEff: kEff,
      consecutiveCacheMisses: 0,
      lastRem: curRem,
      lastResetAtMs: Number.isFinite(resetAtMs) ? resetAtMs : null,
      lastState: isIdle ? 'idle' : 'active',
      lastModelKey: ctxMeta.modelKey,
      fastBurn: 0,
      fastSec: 0,
      medBurn: 0,
      medSec: 0,
      pendingSec: 0,
      totalActiveSec: 0,
      totalBurn: 0,
      histRate,
      hedgeW: [0.2, 0.35, 0.45],
      evalTs: nowMs,
      evalRem: curRem,
      evalPreds: null,
      lastDeltaBurn: 0,
      censored: curRem <= 0.005,
    };
    store[bucketKey] = entry;
    dirty = true;
  } else {
    if (entry.v !== 6) {
      if (typeof entry.fastBurn !== 'number') {
        const pb = typeof entry.activeBurn === 'number' ? entry.activeBurn : 0;
        const ps = typeof entry.activeSec === 'number' ? entry.activeSec : 0;
        entry.fastBurn = pb * 0.4;
        entry.fastSec = ps * 0.4;
        entry.medBurn = pb;
        entry.medSec = ps;
      }
      entry.pendingSec = entry.pendingSec ?? 0;
      entry.sessionStartTs = entry.sessionStartTs ?? entry.lastActiveTs ?? nowMs;
      entry.autoStartTs = isIdle ? null : (entry.autoStartTs ?? nowMs);
      entry.avgSessionSec = entry.avgSessionSec ?? 2.5 * 3600;
      entry.lastKEff = kEff;
      entry.consecutiveCacheMisses = entry.consecutiveCacheMisses ?? 0;
      entry.hedgeW = Array.isArray(entry.hedgeW) && entry.hedgeW.length === 3 ? entry.hedgeW : [0.2, 0.35, 0.45];
      entry.evalTs = nowMs;
      entry.evalRem = entry.lastRem;
      entry.evalPreds = null;
      entry.lastModelKey = entry.lastModelKey || ctxMeta.modelKey;
      entry.censored = curRem <= 0.005;
      entry.v = 6;
      dirty = true;
    }

    // Auto-heal poisoned sub-second snapshot jumps from older/interleaved runs.
    if (entry.fastSec > 0 && entry.fastSec < 60 && entry.fastBurn / entry.fastSec > MAX_FIVE_H_RATE * 2) {
      entry.fastBurn = 0;
      entry.fastSec = 0;
      entry.medBurn = 0;
      entry.medSec = 0;
      entry.totalActiveSec = 0;
      entry.totalBurn = 0;
      dirty = true;
    }

    if (!isStale) {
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

      const gapSinceActive = (nowMs - prevActiveTs) / 1000;
      if (gapSinceActive > idleGap && (du >= 0.001 || !isIdle)) {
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
        const kObs = Math.max(kEff, entry.lastKEff || 1);
        const kScaleObs = concurrencyScale(kObs);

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
              dtTick = dtSec;
              entry.pendingSec += dtTick;
              if (entry.pendingSec >= 180) {
                dtTick = 0;
                shouldFlush = true;
              }
            }
            entry.lastActiveTs = nowMs;
          } else if (dtSec <= idleGap) {
            const idleAlready = Math.max(0, (entry.lastTs - prevActiveTs) / 1000);
            const remainingGrace = Math.max(0, idleGap - idleAlready);
            dtTick = Math.min(dtSec, remainingGrace);
            if (dtTick > 0 || entry.pendingSec > 0) {
              shouldFlush = true;
            }
          }

          if (shouldFlush) {
            const dtFlush = entry.pendingSec + dtTick;
            entry.pendingSec = 0;
            const isInitialSnapshotJump = du >= 0.03 && dtFlush < 30 && entry.totalActiveSec < 60;
            if (dtFlush > 0 && !isInitialSnapshotJump) {
              // Pure pool-level empirical burn normalized only by pool concurrency K_eff^0.65:
              // guarantees mixed-model windows (e.g. Helium + Neon) measure exact combined burn & stay 100% consistent.
              const rawDuNorm = du / kScaleObs;
              const duNorm = Math.min(rawDuNorm, MAX_FIVE_H_RATE * Math.max(dtFlush, 10));
              const medRateNorm = entry.medSec >= 300 && entry.medBurn > 0 ? entry.medBurn / entry.medSec : 0;

              let isFirstLumpSumMiss = false;
              if (du >= 0.001 && totalSubagents === 0 && ctxMeta.cacheHitRatio !== null && (ctxMeta.ctxTokens ?? 0) >= 80_000) {
                if (ctxMeta.cacheHitRatio < 0.25) {
                  entry.consecutiveCacheMisses = (entry.consecutiveCacheMisses || 0) + 1;
                  if (entry.consecutiveCacheMisses === 1) {
                    isFirstLumpSumMiss = true;
                  }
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
            }
          }
        }

        entry.lastDeltaBurn = du;
        entry.lastTs = nowMs;
        entry.lastRem = curRem;
        entry.lastKEff = kEff;
        entry.lastModelKey = ctxMeta.modelKey;
        if (Number.isFinite(resetAtMs)) entry.lastResetAtMs = resetAtMs;
        entry.lastState = isIdle ? 'idle' : 'active';
        dirty = true;
      }
    }
  }

  const effectiveRem = isStale ? entry.lastRem : curRem;
  const elapsed =
    Number.isFinite(resetSec) && resetSec > 0 && resetSec < FIVE_H_SEC ? FIVE_H_SEC - resetSec : 0;
  const used = Math.max(0, 1 - effectiveRem);

  const hasEnough =
    (entry.totalActiveSec >= 180 && entry.totalBurn >= 0.005) || (elapsed >= 600 && used >= 0.01);

  const continuousAutoSec =
    entry.autoStartTs !== null && !isIdle ? Math.max(0, (nowMs - entry.autoStartTs) / 1000) : 0;
  const isAutonomous = anyUnattended || continuousAutoSec >= 1200;

  const idleSec = Math.max(0, (nowMs - (entry.lastActiveTs ?? entry.lastTs)) / 1000);
  const recency = isAutonomous
    ? 1.0
    : idleSec <= 900
      ? 1.0
      : Math.exp(-(idleSec - 900) / 3600);

  const predScale = kScaleNow;
  const rFast = entry.fastSec > 0 && entry.fastBurn > 0 ? predScale * (entry.fastBurn / entry.fastSec) : null;
  const rMed = entry.medSec > 0 && entry.medBurn > 0 ? predScale * (entry.medBurn / entry.medSec) : null;
  const rWin = elapsed >= 600 && used >= 0.005 ? used / elapsed : null;

  const evalDt = (nowMs - (entry.evalTs ?? nowMs)) / 1000;
  if (!isStale && evalDt >= 1800) {
    const evalBurn = Math.max(0, (entry.evalRem ?? effectiveRem) - effectiveRem);
    if (Array.isArray(entry.evalPreds) && evalBurn >= 0.003 && evalDt <= 7200) {
      entry.hedgeW = updateHedgeWeights(entry.hedgeW, entry.evalPreds, evalBurn / evalDt, 0.4, 0.12);
    }
    entry.evalTs = nowMs;
    entry.evalRem = effectiveRem;
    entry.evalPreds = [rFast, rMed, rWin];
    dirty = true;
  }

  const elapsedSessionSec = Math.max(0, (nowMs - (entry.sessionStartTs ?? nowMs)) / 1000);
  const tauRemSec = computeRemainingStaySec(entry.avgSessionSec, elapsedSessionSec, continuousAutoSec, anyUnattended);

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
      isAutonomous,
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
    const winConf = elapsed / (elapsed + 1800);
    const sprintNow =
      (totalSubagents > 0 || (rFast !== null && rFast > 2.5 * rWin && entry.totalActiveSec >= 600)) &&
      idleSec <= 300;
    const sprintScale = totalSubagents > 0 ? 0.25 : sprintNow ? 0.5 : 1.0;
    const winWeight = (wWinBase * sprintScale + (1 - wWinBase) * (1 - recency)) * winConf;
    activeComponents.push({ rate: rWin, weight: winWeight });
  }
  if (typeof entry.histRate === 'number' && entry.histRate > 0) {
    const wSum = activeComponents.reduce((s, c) => s + c.weight, 0);
    const priorW = 0.15 * Math.max(0, 1 - Math.min(1, wSum));
    if (priorW >= 0.02) activeComponents.push({ rate: entry.histRate * kScaleNow, weight: priorW });
  }

  const { mean: activeMean, sigmaLog } = weightedLogStats(activeComponents);
  if (!(activeMean > 0)) {
    return {
      etaSec: null,
      etaRange: null,
      ratePerHourPct: null,
      sigmaLog: 0,
      uncertain: false,
      activeRate: rMed ?? rFast ?? null,
      recency,
      tauRemSec,
      isAutonomous,
      dirty,
    };
  }

  const safeActiveRate = effectiveRem < 0.25 ? activeMean * (1 + 0.18 * Math.min(sigmaLog, 0.8)) : activeMean;
  const ratePerHourPct = activeMean * 3600 * 100;

  const group = bucketKey.replace(/-5h$/i, '');
  const kappa = typeof meta.kappa?.[group] === 'number' ? meta.kappa[group] : 4.5;
  const longCandidates = [];
  if (weeklyContext?.calendarRate > 0) {
    longCandidates.push({ rate: weeklyContext.calendarRate * kappa, weight: 0.65 });
  }
  if (rWin !== null) {
    longCandidates.push({ rate: rWin, weight: 0.35 });
  }
  const rLong = weightedLogStats(longCandidates).mean ?? safeActiveRate;

  const etaSec = integrateFiveHourContinuous(effectiveRem, safeActiveRate, rLong, recency, tauRemSec);
  const uncertain = sigmaLog > 0.5;
  const etaRange = computeEtaRange(etaSec, sigmaLog, uncertain);

  return {
    etaSec,
    etaRange,
    ratePerHourPct,
    sigmaLog,
    uncertain,
    activeRate: activeMean,
    recency,
    tauRemSec,
    isAutonomous,
    dirty,
  };
}

/**
 * Time-Uniform Circadian-Time Linear Regression (Phi-Reg):
 * Reconstructs the monotone hourly remaining-quota trajectory R(h) from `entry.hourly`
 * across [cycleFirstHour .. curHourEpoch] with uniform per-hour weight (eliminating 5-min
 * sampling-density leverage) and regresses R(h) against cumulative circadian biological time
 * Phi(h0, h) = sum(hourMults[h]) (eliminating midnight-reset dead-time bias & diurnal aliasing).
 */
function computeCircadianCycleSlope(entry, effectiveRem, curHourEpoch, hourMults, dowMults) {
  const h0 = entry.cycleFirstHour;
  if (!Number.isFinite(h0)) return null;
  const spanH = curHourEpoch - h0;
  if (spanH < 2 || spanH > 240) return null;

  const bucketMap = new Map();
  for (const [h, b] of entry.hourly || []) {
    if (h >= h0 && h <= curHourEpoch && b > 0) {
      bucketMap.set(h, (bucketMap.get(h) || 0) + b);
    }
  }

  // Reconstruct exact hourly remaining-quota trajectory backward from effectiveRem
  const n = spanH + 1;
  const remArr = new Float64Array(n);
  remArr[n - 1] = effectiveRem;
  for (let i = n - 2; i >= 0; i--) {
    const nextHour = h0 + i + 1;
    remArr[i] = Math.min(1, remArr[i + 1] + (bucketMap.get(nextHour) || 0));
  }

  const totalDrop = remArr[0] - remArr[n - 1];
  if (!(totalDrop >= 0.005)) return null;

  // Map each hour onto the EXACT same biological time coordinate Phi(h0, h) used by forward NHPP
  let phi = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const d = new Date((h0 + i) * HOUR_MS);
      phi += hourMults[d.getHours()] * (dowMults ? dowMults[d.getDay()] : 1);
    }
    const x = phi;
    const y = remArr[i];
    sx += x;
    sy += y;
    sxx += x * x;
    sxy += x * y;
  }

  const den = n * sxx - sx * sx;
  if (!(den > 0)) return null;
  const slope = (n * sxy - sx * sy) / den;
  if (!(slope < 0)) return null;
  return { ratePerSec: -slope / 3600, spanH };
}

function updateWeekly(store, bucketKey, curRem, resetSec, resetAtMs, fiveHContext, sessionInfo, nowMs) {
  const { meta, anyUnattended } = sessionInfo;
  let entry = store[bucketKey];
  let dirty = false;

  const { isReset, isStale } = detectResetAndStale(entry, curRem, resetAtMs, nowMs);
  const curHourEpoch = Math.floor(nowMs / HOUR_MS);

  if (!entry || typeof entry.lastTs !== 'number' || typeof entry.lastRem !== 'number') {
    entry = {
      v: 6,
      lastTs: nowMs,
      firstTrackedMs: nowMs,
      cycleFirstHour: curRem < 0.999 ? curHourEpoch : null,
      lastRem: curRem,
      lastResetAtMs: Number.isFinite(resetAtMs) ? resetAtMs : null,
      hourly: [],
      histRate: null,
      cusumPos: 0,
      cusumNeg: 0,
      regimeBoostUntil: 0,
      evalHour: curHourEpoch,
      evalRem: curRem,
      censored: curRem <= 0.005,
    };
    store[bucketKey] = entry;
    dirty = true;
  } else {
    if (entry.v !== 6) {
      if (!Array.isArray(entry.hourly)) {
        entry.hourly = [];
        entry.firstTrackedMs = nowMs;
      }
      if (typeof entry.firstTrackedMs !== 'number') entry.firstTrackedMs = nowMs;
      entry.cusumPos = entry.cusumPos ?? 0;
      entry.cusumNeg = entry.cusumNeg ?? 0;
      entry.regimeBoostUntil = entry.regimeBoostUntil ?? 0;
      entry.evalHour = entry.evalHour ?? curHourEpoch;
      entry.evalRem = entry.evalRem ?? entry.lastRem;
      entry.censored = curRem <= 0.005;
      entry.v = 6;
      dirty = true;
    }

    if (isReset) {
      const prevUsed = Math.max(0, 1 - entry.lastRem);
      const prevActiveSec = Number.isFinite(entry.cycleFirstHour)
        ? Math.max(0, (Math.floor(entry.lastTs / HOUR_MS) - entry.cycleFirstHour) * 3600)
        : 0;
      const prevElapsed =
        prevActiveSec >= 2 * DAY_SEC
          ? prevActiveSec
          : Number.isFinite(entry.lastResetAtMs)
            ? Math.max(0, WEEK_SEC - Math.max(0, (entry.lastResetAtMs - entry.lastTs) / 1000))
            : 0;
      if (prevElapsed >= 2 * DAY_SEC && prevUsed >= 0.05) {
        const prevRate = prevUsed / prevElapsed;
        entry.histRate =
          typeof entry.histRate === 'number' && entry.histRate > 0
            ? entry.histRate * 0.6 + prevRate * 0.4
            : prevRate;
      }
      entry.lastTs = nowMs;
      entry.lastRem = curRem;
      entry.lastResetAtMs = Number.isFinite(resetAtMs) ? resetAtMs : null;
      entry.cycleFirstHour = curRem < 0.999 ? curHourEpoch : null;
      entry.censored = false;
      entry.evalHour = curHourEpoch;
      entry.evalRem = curRem;
      dirty = true;
    } else if (!isStale) {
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

        if (du > 0) {
          const prevHourEpoch = Math.floor(entry.lastTs / HOUR_MS);
          const rawSpan = Math.max(1, curHourEpoch - prevHourEpoch + 1);
          const hourSpan = du >= 0.03 && rawSpan >= 3 ? Math.min(24, rawSpan) : 1;
          const perHour = du / hourSpan;
          const startH = curHourEpoch - hourSpan + 1;

          if (!Number.isFinite(entry.cycleFirstHour)) {
            entry.cycleFirstHour = startH;
          }

          for (let hEpoch = startH; hEpoch <= curHourEpoch; hEpoch++) {
            const lastBucket = entry.hourly[entry.hourly.length - 1];
            if (lastBucket && lastBucket[0] === hEpoch) {
              lastBucket[1] += perHour;
            } else {
              entry.hourly.push([hEpoch, perHour]);
            }
          }

          const minHour = curHourEpoch - 336;
          while (entry.hourly.length > 0 && entry.hourly[0][0] < minHour) {
            entry.hourly.shift();
          }
        }

        entry.lastTs = nowMs;
        entry.lastRem = curRem;
        if (Number.isFinite(resetAtMs)) entry.lastResetAtMs = resetAtMs;
        dirty = true;
      }
    }
  }

  const effectiveRem = isStale ? entry.lastRem : curRem;
  const elapsed =
    Number.isFinite(resetSec) && resetSec > 0 && resetSec < WEEK_SEC ? WEEK_SEC - resetSec : 0;
  const used = Math.max(0, 1 - effectiveRem);
  const trackedHours = Math.max(0, (nowMs - (entry.firstTrackedMs ?? nowMs)) / HOUR_MS);

  // Backfill cycleFirstHour for existing state files created before Phi-Reg
  if (!Number.isFinite(entry.cycleFirstHour) && used >= 0.001 && Array.isArray(entry.hourly) && entry.hourly.length > 0) {
    const cycleMinH = curHourEpoch - Math.ceil(elapsed / 3600);
    const firstInCycle = entry.hourly.find(([h, b]) => h >= cycleMinH && b > 0);
    if (firstInCycle) {
      entry.cycleFirstHour = firstInCycle[0];
      dirty = true;
    }
  }

  const sumHours = (hours) => {
    const cutoff = curHourEpoch - hours;
    let total = 0;
    for (const [h, b] of entry.hourly) {
      if (h > cutoff) total += b;
    }
    return total;
  };

  const trackedDays = Math.max(0, (nowMs - (entry.firstTrackedMs ?? nowMs)) / (DAY_SEC * 1000));
  const profiles = buildCircularDirichletProfiles(entry.hourly || [], trackedDays);

  const r24 = trackedHours >= 18 ? sumHours(24) / (Math.min(24, trackedHours) * 3600) : null;
  const r72 = trackedHours >= 48 ? sumHours(72) / (Math.min(72, trackedHours) * 3600) : null;
  const enoughWeek = (elapsed >= 6 * 3600 && used >= 0.02) || (elapsed >= 1800 && used >= 0.15);
  const rWeek = enoughWeek && elapsed > 0 ? used / elapsed : null;

  const phiReg = computeCircadianCycleSlope(entry, effectiveRem, curHourEpoch, profiles.hourMults, profiles.dowMults);
  const rPhi = phiReg?.ratePerSec ?? null;

  const evalHoursElapsed = curHourEpoch - (entry.evalHour ?? curHourEpoch);
  if (!isStale && evalHoursElapsed >= 24) {
    const actual24Burn = Math.max(0, (entry.evalRem ?? effectiveRem) - effectiveRem);
    const actual24Rate = actual24Burn / (evalHoursElapsed * 3600);

    const refRate = rPhi ?? rWeek ?? entry.histRate;
    if (refRate && refRate > 0) {
      const z = clamp((actual24Rate - refRate) / Math.max(refRate * 0.45, 0.03 / DAY_SEC), -2.5, 2.5);
      entry.cusumPos = Math.max(0, (entry.cusumPos ?? 0) + z - 0.4);
      entry.cusumNeg = Math.max(0, (entry.cusumNeg ?? 0) - z - 0.4);
      if (entry.cusumPos >= 3.0 || entry.cusumNeg >= 3.0) {
        entry.regimeBoostUntil = nowMs + 72 * HOUR_MS;
        entry.cusumPos = 0;
        entry.cusumNeg = 0;
      }
    }

    entry.evalHour = curHourEpoch;
    entry.evalRem = effectiveRem;
    dirty = true;
  }

  const inRegimeShift = nowMs < (entry.regimeBoostUntil ?? 0);
  const components = [];

  if (rPhi !== null) {
    // Primary estimator: Time-Uniform Circadian-Time Regression (exact biological-time slope).
    components.push({ rate: rPhi, weight: inRegimeShift ? 0.70 : 1.0 });
    // Prior-week empirical Bayes shrinkage during first 48h to suppress early-cycle variance.
    if (typeof entry.histRate === 'number' && entry.histRate > 0 && !inRegimeShift && phiReg.spanH < 48) {
      const wPrior = 0.45 * Math.exp(-phiReg.spanH / 18);
      if (wPrior >= 0.03) components.push({ rate: entry.histRate, weight: wPrior });
    }
    // Only engage 24h short-horizon reaction when 24h bidirectional CUSUM confirms a multi-day shift.
    if (inRegimeShift && r24 !== null && r24 > 0) {
      components.push({ rate: r24, weight: 0.30 });
    }
  } else {
    // Early-cycle fallback (< 2h since first burn)
    if (rWeek !== null) components.push({ rate: rWeek, weight: 0.5 });
    if (r72 !== null) components.push({ rate: r72, weight: 0.35 });
    if (r24 !== null && sumHours(24) > 0.002) components.push({ rate: r24, weight: 0.15 });
    if (typeof entry.histRate === 'number' && entry.histRate > 0 && (enoughWeek || elapsed >= 3600)) {
      const priorW = 0.35 * Math.exp(-elapsed / DAY_SEC);
      if (priorW >= 0.03) components.push({ rate: entry.histRate, weight: priorW });
    }
  }

  const { mean, sigmaLog: blendSigma } = weightedLogStats(components);
  if (!(mean > 0)) {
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

  // Measure real cross-horizon disagreement for honest uncertainty range display
  const dispRates = [rPhi, r72, r24].filter((r) => r !== null && r > 0).map((r) => ({ rate: r, weight: 1 }));
  const sigmaLog = Math.max(blendSigma, dispRates.length >= 2 ? weightedLogStats(dispRates).sigmaLog : 0);

  const dailyRate = mean * DAY_SEC;
  const ratePerDayPct = dailyRate * 100;
  const group = bucketKey.replace(/-weekly$/i, '');
  const kappa = typeof meta.kappa?.[group] === 'number' ? meta.kappa[group] : 4.5;
  const rawActiveWeeklyRate =
    fiveHContext?.activeRate > 0 ? (fiveHContext.activeRate / kappa) * 3600 : 0;
  // Gate short-term active-burst front-loading to low-balance risk (rem <= 30%),
  // avoiding false weekly compression when plenty of weekly budget remains.
  const urgencyGate = clamp((0.30 - effectiveRem) / 0.18, 0, 1);
  const activeWeeklyRate =
    urgencyGate > 0.05 ? Math.min(rawActiveWeeklyRate, Math.max(dailyRate * 1.5, 0.25)) * urgencyGate : 0;
  const recency = fiveHContext?.recency ?? 0;
  const stayTauHours = anyUnattended
    ? 8.0
    : clamp((fiveHContext?.tauRemSec ?? 2.5 * 3600) / 3600, 1.5, 6.0);

  let etaSec = integrateWeeklyNHPP(
    effectiveRem,
    dailyRate,
    entry,
    activeWeeklyRate,
    recency,
    stayTauHours,
    nowMs,
    profiles,
  );

  if (etaSec !== null && effectiveRem < 0.2 && sigmaLog > 0.2) {
    etaSec = etaSec / (1 + 0.15 * Math.min(sigmaLog, 0.8));
  }

  const uncertain = sigmaLog > 0.5 || inRegimeShift;
  const etaRange = computeEtaRange(etaSec, sigmaLog, uncertain);
  return {
    etaSec,
    etaRange,
    ratePerDayPct,
    sigmaLog,
    uncertain,
    calendarRate: mean,
    dirty,
  };
}

export function evaluateQuotaRates(store, { fiveH, weekly }, metaInput, nowMs) {
  const ctxMeta = {
    sessionId: metaInput.sessionId || 'default',
    pool: resolvePoolKey(fiveH?.key, weekly?.key, metaInput.model),
    agentState: metaInput.agentState || 'idle',
    modelKey: normalizeModelKey(metaInput.model),
    planTier: metaInput.planTier || null,
    runningSubagents: metaInput.runningSubagents ?? 0,
    taskCount: metaInput.taskCount ?? 0,
    ctxTokens: Number.isFinite(metaInput.ctxTokens) && metaInput.ctxTokens > 0 ? metaInput.ctxTokens : 0,
    cacheHitRatio:
      typeof metaInput.cacheHitRatio === 'number' && Number.isFinite(metaInput.cacheHitRatio)
        ? clamp(metaInput.cacheHitRatio, 0, 1)
        : null,
  };

  const sessionInfo = updateSessionRegistry(store, ctxMeta, nowMs);
  let dirty = sessionInfo.dirty;

  let prevWeeklyCalendarRate = null;
  if (weekly?.key && store[weekly.key]?.hourly?.length > 0) {
    const we = store[weekly.key];
    const trackedH = Math.max(0, (nowMs - (we.firstTrackedMs ?? nowMs)) / HOUR_MS);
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
      resetSec,
    };
    fiveHContext = {
      activeRate: res.activeRate,
      recency: res.recency,
      tauRemSec: res.tauRemSec,
      deltaBurn: store[fiveH.key]?.lastDeltaBurn ?? 0,
    };
  }

  let weeklyOut = null;
  if (weekly?.bucket && typeof weekly.bucket.remaining_fraction === 'number') {
    const rem = clamp(weekly.bucket.remaining_fraction, 0, 1);
    const { resetSec, resetAtMs } = resolveResetTiming(weekly.bucket, nowMs);
    const res = updateWeekly(store, weekly.key, rem, resetSec, resetAtMs, fiveHContext, sessionInfo, nowMs);
    dirty = dirty || res.dirty;
    weeklyOut = {
      etaSec: res.etaSec,
      etaRange: res.etaRange,
      ratePerDayPct: res.ratePerDayPct,
      sigmaLog: res.sigmaLog,
      uncertain: res.uncertain,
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
