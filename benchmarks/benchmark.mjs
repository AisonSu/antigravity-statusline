#!/usr/bin/env node
/**
 * Reproducible Head-to-Head Quota Rate / ETA Benchmark
 *
 * Compares source-verified open-source algorithms across L0 -> L3 on identical event streams:
 *   0. antigravity-hud / weby-homelab (L0) — Static remaining % + reset countdown only (no rate/ETA forecast)
 *   1. agy-powerline / ccusage / claude-pace (L1) — Linear window average: (rem * elapsed) / used (elapsed >= 600s)
 *   2. sirmalloc/ccstatusline        (L1+) — 30m linear lookback secant (5h) + 7d avg >24h (weekly)
 *   3. Claude-Code-Usage-Monitor     (L2+) — Rolling 1-hour burn window (calculations.py)
 *   4. magpie (quotaEta)             (L2)  — 5m-deduped unweighted OLS linear regression over cycle
 *   5. antigravity-statusline (Ours) (L3)  — Log-space geometric + continuous 5h integral + pool-isolated concurrency/autonomous/cache FSM + Time-Uniform Circadian-Time Regression (Phi-Reg) + 24h CUSUM
 *
 * Usage:
 *   node benchmarks/benchmark.mjs                # uses local ~/.gemini/antigravity-cli/brain transcripts if present
 *   node benchmarks/benchmark.mjs --synthetic    # uses deterministic 30-day multi-regime synthetic trace
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { evaluateQuotaRates } from '../src/rate-engine.mjs';

const DAY_MS = 86400_000;
const HOUR_MS = 3600_000;
const FIVE_H_MS = 5 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

function loadLocalGeminiEvents() {
  const home = os.homedir();
  const roots = [
    path.join(home, '.gemini', 'antigravity-cli', 'brain'),
    path.join(home, '.gemini', 'antigravity', 'brain'),
  ];
  const files = [];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const dir of fs.readdirSync(root)) {
      const p = path.join(root, dir, '.system_generated', 'logs', 'transcript.jsonl');
      if (fs.existsSync(p)) files.push({ dir, p });
    }
  }
  const byFirstTs = new Map();
  for (const { dir, p } of files) {
    const fileEvents = [];
    const txt = fs.readFileSync(p, 'utf8');
    for (const line of txt.split('\n')) {
      if (!line.includes('PLANNER_RESPONSE') || !line.includes('input_tokens')) continue;
      try {
        const j = JSON.parse(line);
        const ts = Date.parse(j.created_at);
        if (!Number.isFinite(ts)) continue;
        const model = String(j.model || 'gemini-4-neon-xhigh');
        if (/claude|gpt|opus|sonnet/i.test(model)) continue;
        const inTok = j.input_tokens || 0;
        const cacheTok = j.cache_read_tokens || 0;
        const outTok = j.output_tokens || 0;
        const effortMult = /xhigh/i.test(model) ? 1.15 : /hydrogen/i.test(model) ? 0.35 : 1.0;
        const cost = (inTok + cacheTok * 0.1 + outTok * 4) * effortMult;
        if (cost <= 0) continue;
        const ctxTokens = inTok + cacheTok;
        fileEvents.push({
          ts,
          sessionId: dir,
          model,
          cost,
          ctxTokens,
          cacheHitRatio: ctxTokens >= 10_000 ? cacheTok / ctxTokens : null,
        });
      } catch {
        // Ignore malformed transcript lines.
      }
    }
    if (!fileEvents.length) continue;
    // Deduplicate conversations mirrored across Desktop and CLI (same first-call second, different UUID).
    const fp = Math.round(fileEvents[0].ts / 1000);
    const prev = byFirstTs.get(fp);
    if (!prev || fileEvents.length > prev.length) byFirstTs.set(fp, fileEvents);
  }
  const events = [...byFirstTs.values()].flat();
  events.sort((a, b) => a.ts - b.ts);
  return events;
}

// Deterministic 30-day synthetic trace (for reproducible CI runs without local transcripts).
function generateSyntheticEvents() {
  const events = [];
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const startMs = Date.parse('2026-11-20T08:00:00Z');
  for (let d = 0; d < 30; d++) {
    // Multi-regime schedule: light (d0-3), sprint (d4-12), quiet (d13-16), super-sprint (d17-22), cooldown (d23-29)
    const intensity = d < 4 ? 0.3 : d < 13 ? 1.1 : d < 17 ? 0.08 : d < 23 ? 1.8 : 0.45;
    const callsToday = Math.floor(intensity * (150 + rand() * 150));
    for (let c = 0; c < callsToday; c++) {
      const hour = (9 + Math.floor(rand() * 14)) % 24;
      const ts = startMs + d * DAY_MS + hour * HOUR_MS + Math.floor(rand() * HOUR_MS);
      const cost = (30_000 + rand() * 180_000) * (rand() < 0.05 ? 4 : 1);
      events.push({
        ts,
        sessionId: 'synth-1',
        model: 'gemini-4-neon-xhigh',
        cost,
        ctxTokens: Math.floor(60_000 + rand() * 400_000),
        cacheHitRatio: rand() < 0.06 ? 0.1 : 0.88,
      });
    }
  }
  events.sort((a, b) => a.ts - b.ts);
  return events;
}

function findTrueDurationSec(events, prefixCost, idx, targetCost) {
  const goal = prefixCost[idx] + targetCost;
  if (goal > prefixCost[prefixCost.length - 1]) return null;
  let lo = idx + 1;
  let hi = prefixCost.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (prefixCost[mid] >= goal) hi = mid;
    else lo = mid + 1;
  }
  return Math.max(1, (events[lo].ts - events[idx].ts) / 1000);
}

// ---------------------------------------------------------------------------
// Competitor 1: agy-powerline@3.1.2 (formatQuotaForecast in src/lib/formatters.js) /
//               cc-statusline / ccusage / claude-pace — exact L1 linear window average
//               ((remaining * elapsedSeconds) / usedPct, MIN_FORECAST_ELAPSED_SEC = 600).
// Note: antigravity-hud@0.5.3 (src/quota.js) & weby-homelab/antigravity-cli-statusline
//       render static remaining % + reset countdown only (no burn-rate / ETA forecast).
// ---------------------------------------------------------------------------
function makeCcUsageLinear() {
  return {
    name: 'agy-powerline / ccusage',
    step({ fiveH, weekly }) {
      const calc = (b, winSec) => {
        if (!b || b.rem >= 0.995 || b.resetSec <= 0 || b.resetSec >= winSec) return null;
        const el = winSec - b.resetSec;
        const u = 1 - b.rem;
        if (el < 600 || u < 0.01) return null;
        return (b.rem / u) * el;
      };
      return { fiveH: calc(fiveH, 5 * 3600), weekly: calc(weekly, 7 * 86400) };
    },
  };
}

// ---------------------------------------------------------------------------
// Competitor 2: sirmalloc/ccstatusline
//   - 5h: session-forecast.ts (30m lookback secant, 10m min span, linear interp)
//   - weekly: weekly-limit.ts (7d window average, 24h min elapsed)
// ---------------------------------------------------------------------------
function makeSirmallocCcStatusline() {
  let readings = []; // [firstSeenMs, lastSeenMs, usedPct]
  let lastResetAt = 0;
  const LOOKBACK_MS = 30 * 60_000;
  const MIN_SPAN_MS = 10 * 60_000;

  function percentAt(points, timeMs) {
    let before;
    for (const pt of points) {
      if (pt.timeMs > timeMs && before) {
        return before.percent + ((pt.percent - before.percent) * (timeMs - before.timeMs)) / (pt.timeMs - before.timeMs);
      }
      before = pt;
    }
    return before?.percent ?? 0;
  }

  return {
    name: 'sirmalloc/ccstatusline',
    step({ fiveH, weekly, nowMs }) {
      let eta5 = null;
      if (fiveH) {
        const resetAtMs = nowMs + fiveH.resetSec * 1000;
        if (Math.abs(resetAtMs - lastResetAt) > 120_000) {
          readings = [];
          lastResetAt = resetAtMs;
        }
        const usedPct = (1 - fiveH.rem) * 100;
        const last = readings[readings.length - 1];
        if (last && Math.abs(last[2] - usedPct) < 0.01) {
          last[1] = nowMs;
        } else {
          readings.push([nowMs, nowMs, usedPct]);
          if (readings.length > 200) readings.shift();
        }

        const winStart = resetAtMs - FIVE_H_MS;
        const startMs = Math.max(nowMs - LOOKBACK_MS, winStart);
        const spanMs = nowMs - startMs;
        if (spanMs >= MIN_SPAN_MS && usedPct < 100) {
          const pts = [{ timeMs: winStart, percent: 0 }];
          for (const [f, l, p] of readings) {
            if (f >= winStart) pts.push({ timeMs: f, percent: p });
            if (l >= winStart && l !== f) pts.push({ timeMs: Math.min(l, nowMs), percent: p });
          }
          pts.push({ timeMs: nowMs, percent: usedPct });
          pts.sort((a, b) => a.timeMs - b.timeMs);
          const rise = usedPct - percentAt(pts, startMs);
          if (rise > 0) {
            eta5 = (((100 - usedPct) * spanMs) / rise) / 1000;
          }
        }
      }

      let etaW = null;
      if (weekly) {
        const elapsedMs = WEEK_MS - weekly.resetSec * 1000;
        const usedPct = (1 - weekly.rem) * 100;
        if (elapsedMs >= DAY_MS && usedPct > 0 && usedPct < 100) {
          etaW = (((100 - usedPct) * elapsedMs) / usedPct) / 1000;
        }
      }
      return { fiveH: eta5, weekly: etaW };
    },
  };
}

// ---------------------------------------------------------------------------
// Competitor 3: yetone/magpie (quotaEta from app.js + quota_history.go)
//   - 5m dedup gap, unweighted OLS linear regression over current cycle (<=7d, >=3 pts, >=1h span)
// ---------------------------------------------------------------------------
function makeMagpieOLS() {
  const hist = { fiveH: [], weekly: [] };
  const lastReset = { fiveH: 0, weekly: 0 };
  const GAP_MS = 5 * 60_000;
  const FIT_SPAN_MS = 7 * DAY_MS;

  function stepBucket(key, b, nowMs) {
    if (!b) return null;
    const resetAtMs = nowMs + b.resetSec * 1000;
    const leftPct = b.rem * 100;
    if (Math.abs(resetAtMs - lastReset[key]) > 300_000) {
      hist[key] = [];
      lastReset[key] = resetAtMs;
    }
    const pts = hist[key];
    const k = pts.length;
    if (k >= 2) {
      const p1 = pts[k - 2];
      const p2 = pts[k - 1];
      const flat = Math.abs(leftPct - p2.left) < 0.05 && Math.abs(p2.left - p1.left) < 0.05;
      if (flat || nowMs - p1.at < GAP_MS) {
        pts[k - 1] = { at: nowMs, left: leftPct };
      } else {
        pts.push({ at: nowMs, left: leftPct });
      }
    } else if (k === 1 && nowMs - pts[0].at < 30_000) {
      pts[0] = { at: nowMs, left: leftPct };
    } else {
      pts.push({ at: nowMs, left: leftPct });
    }

    // Exact Magpie quotaEta logic
    let i = pts.length - 1;
    while (i > 0 && pts[i - 1].left >= pts[i].left && nowMs - pts[i - 1].at <= FIT_SPAN_MS) i--;
    const fit = pts.slice(i);
    const last = fit[fit.length - 1];
    if (fit.length < 3 || !last || !(last.left > 0) || last.at - fit[0].at < HOUR_MS) return null;

    const t0 = fit[0].at;
    const n = fit.length;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const p of fit) {
      const x = (p.at - t0) / DAY_MS;
      sx += x; sy += p.left; sxx += x * x; sxy += x * p.left;
    }
    const den = n * sxx - sx * sx;
    if (!(den > 0)) return null;
    const slope = (n * sxy - sx * sy) / den;
    if (!(slope < 0)) return null;
    const outMs = t0 + (-((sy - slope * sx) / n) / slope) * DAY_MS;
    if (!(outMs > nowMs)) return null;
    return (outMs - nowMs) / 1000;
  }

  return {
    name: 'magpie (OLS 线性回归)',
    step({ fiveH, weekly, nowMs }) {
      return {
        fiveH: stepBucket('fiveH', fiveH, nowMs),
        weekly: stepBucket('weekly', weekly, nowMs),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Competitor 4: Claude-Code-Usage-Monitor (Maciek-roboblog) — Rolling 1-hour window
//   - calculate_hourly_burn_rate: sums consumption over [now - 1h, now], divided by 1h (or span if <1h)
// ---------------------------------------------------------------------------
function makeUsageMonitorRolling1h() {
  const hist = { fiveH: [], weekly: [] }; // [{ ts, du }]
  const lastRem = { fiveH: null, weekly: null };

  const stepBucket = (key, b, nowMs) => {
    if (!b) return null;
    if (lastRem[key] === null || b.rem > lastRem[key] + 0.005) {
      hist[key] = [];
      lastRem[key] = b.rem;
      return null;
    }
    const du = Math.max(0, lastRem[key] - b.rem);
    lastRem[key] = b.rem;
    if (du > 0) hist[key].push({ ts: nowMs, du });
    const cutoff = nowMs - HOUR_MS;
    while (hist[key].length > 0 && hist[key][0].ts < cutoff) hist[key].shift();
    if (hist[key].length < 2) return null;
    const totalBurn = hist[key].reduce((s, x) => s + x.du, 0);
    if (!(totalBurn > 0)) return null;
    // Standard rolling 1-hour window burn rate (fractional per hour -> per second)
    const ratePerSec = totalBurn / 3600;
    return b.rem / ratePerSec;
  };

  return {
    name: 'Usage-Monitor (1h 滚动)',
    step({ fiveH, weekly, nowMs }) {
      return {
        fiveH: stepBucket('fiveH', fiveH, nowMs),
        weekly: stepBucket('weekly', weekly, nowMs),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Competitor 5: Classic Active-Only EWMA (30m / 90m, frozen on idle >15m)
// ---------------------------------------------------------------------------
function makeClassicActiveEWMA() {
  const st = {};
  const runB = (key, b, winSec, tau, nowMs) => {
    if (!b) return null;
    let e = st[key];
    if (!e || b.rem > e.lastRem + 0.005) {
      e = { lastTs: nowMs, lastRem: b.rem, burn: 0, sec: 0, totSec: 0, totBurn: 0 };
      st[key] = e;
    } else {
      const dt = Math.max(0, (nowMs - e.lastTs) / 1000);
      const du = Math.max(0, e.lastRem - b.rem);
      if (du > 0 || dt >= 30) {
        const dtA = dt <= 900 ? dt : du > 0 ? 60 : 0;
        if (dtA > 0) {
          const dec = Math.exp(-dtA / tau);
          e.burn = e.burn * dec + du;
          e.sec = e.sec * dec + dtA;
          e.totSec += dtA;
          e.totBurn += du;
        }
        e.lastTs = nowMs;
        e.lastRem = b.rem;
      }
    }
    if (e.totSec >= 180 && e.totBurn >= 0.002 && e.burn > 0 && e.sec > 0) {
      return b.rem / (e.burn / e.sec);
    }
    return null;
  };
  return {
    name: 'Classic Active EWMA',
    step({ fiveH, weekly, nowMs }) {
      return {
        fiveH: runB('5h', fiveH, 5 * 3600, 1800, nowMs),
        weekly: runB('w', weekly, 7 * 86400, 5400, nowMs),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Ours: agy-statusline V4.1
// ---------------------------------------------------------------------------
function makeAgyStatusline() {
  const store = {};
  return {
    name: 'antigravity-statusline',
    step({ fiveH, weekly, sessionId, model, agentState, ctxTokens, cacheHitRatio, nowMs }) {
      const res = evaluateQuotaRates(
        store,
        {
          fiveH: fiveH ? { key: 'gemini-5h', bucket: { remaining_fraction: fiveH.rem, reset_in_seconds: fiveH.resetSec } } : null,
          weekly: weekly ? { key: 'gemini-weekly', bucket: { remaining_fraction: weekly.rem, reset_in_seconds: weekly.resetSec } } : null,
        },
        { sessionId, agentState, model: { id: model, display_name: model }, planTier: 'Ultra', ctxTokens, cacheHitRatio },
        nowMs,
      );
      return { fiveH: res.fiveH?.etaSec ?? null, weekly: res.weekly?.etaSec ?? null };
    },
  };
}

function summarize(records) {
  if (!records.length) return { n: 0, male: NaN, mdape: NaN, p50: 0, within2x: 0, f1: 0, precision: 0, recall: 0, fpr: 0 };
  const absLogs = records.map((r) => Math.abs(Math.log(r.pred / r.truth)));
  const apes = records.map((r) => Math.abs(r.pred - r.truth) / r.truth).sort((a, b) => a - b);
  const male = absLogs.reduce((a, b) => a + b, 0) / absLogs.length;
  const mdape = apes[Math.floor(apes.length / 2)];
  const p50 = records.filter((r) => Math.abs(r.pred - r.truth) / r.truth <= 0.5).length / records.length;
  const within2x = records.filter((r) => r.pred >= r.truth * 0.5 && r.pred <= r.truth * 2.0).length / records.length;

  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of records) {
    const pw = r.pred < r.resetSec;
    const tw = r.truth < r.resetSec;
    if (pw && tw) tp++;
    else if (pw && !tw) fp++;
    else if (!pw && tw) fn++;
    else tn++;
  }
  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;
  return { n: records.length, male, mdape, p50, within2x, f1, precision, recall, fpr };
}

function runSuite(events, weeklyCap, fiveHCap, title) {
  const prefixCost = new Float64Array(events.length);
  for (let i = 0; i < events.length; i++) prefixCost[i] = (i ? prefixCost[i - 1] : 0) + events[i].cost;

  const algos = [
    makeCcUsageLinear(),
    makeSirmallocCcStatusline(),
    makeUsageMonitorRolling1h(),
    makeMagpieOLS(),
    makeClassicActiveEWMA(),
    makeAgyStatusline(),
  ];
  const res = algos.map(() => ({ fiveH: [], weekly: [] }));

  const anchorResetMs = Date.parse('2026-11-22T02:29:41Z');
  let weekResetMs = anchorResetMs;
  while (weekResetMs <= events[0].ts) weekResetMs += WEEK_MS;

  let weekUsed = 0;
  let fiveHUsed = 0;
  let fiveHResetMs = events[0].ts + FIVE_H_MS;
  let lastEval5 = 0;
  let lastEvalW = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const nowMs = ev.ts;
    if (nowMs >= weekResetMs) {
      while (weekResetMs <= nowMs) weekResetMs += WEEK_MS;
      weekUsed = 0;
    }
    if (nowMs >= fiveHResetMs) {
      fiveHUsed = 0;
      fiveHResetMs = nowMs + FIVE_H_MS;
    }

    weekUsed = Math.min(weeklyCap, weekUsed + ev.cost);
    fiveHUsed = Math.min(fiveHCap, fiveHUsed + ev.cost);

    const fiveHRem = Math.max(0, 1 - fiveHUsed / fiveHCap);
    const weekRem = Math.max(0, 1 - weekUsed / weeklyCap);
    const fiveHResetSec = Math.max(1, (fiveHResetMs - nowMs) / 1000);
    const weekResetSec = Math.max(1, (weekResetMs - nowMs) / 1000);
    const nextGap = i + 1 < events.length ? (events[i + 1].ts - nowMs) / 1000 : 9999;
    const agentState = nextGap < 120 ? 'working' : 'idle';

    const score5 = nowMs - lastEval5 >= 5 * 60_000 && fiveHRem >= 0.05 && fiveHRem <= 0.95;
    const scoreW = nowMs - lastEvalW >= 30 * 60_000 && weekRem >= 0.05 && weekRem <= 0.95;
    if (score5) lastEval5 = nowMs;
    if (scoreW) lastEvalW = nowMs;

    const true5 = score5 ? findTrueDurationSec(events, prefixCost, i, fiveHRem * fiveHCap) : null;
    const trueW = scoreW ? findTrueDurationSec(events, prefixCost, i, weekRem * weeklyCap) : null;

    for (let a = 0; a < algos.length; a++) {
      const out = algos[a].step({
        fiveH: { rem: fiveHRem, resetSec: fiveHResetSec },
        weekly: { rem: weekRem, resetSec: weekResetSec },
        sessionId: ev.sessionId,
        model: ev.model,
        agentState,
        ctxTokens: ev.ctxTokens,
        cacheHitRatio: ev.cacheHitRatio,
        nowMs,
      });
      if (score5 && true5 && out.fiveH > 0) res[a].fiveH.push({ pred: out.fiveH, truth: true5, resetSec: fiveHResetSec });
      if (scoreW && trueW && out.weekly > 0) res[a].weekly.push({ pred: out.weekly, truth: trueW, resetSec: weekResetSec });
    }
  }

  console.log(`\n================ ${title} ================`);
  const printTable = (label, key) => {
    console.log(`--- ${label} ---`);
    for (let a = 0; a < algos.length; a++) {
      const s = summarize(res[a][key]);
      console.log(
        `${algos[a].name.padEnd(25)} | n=${String(s.n).padStart(4)} | MALE=${s.male.toFixed(3)} | MdAPE=${(s.mdape * 100).toFixed(1).padStart(5)}% | ±50%=${(s.p50 * 100).toFixed(1).padStart(5)}% | 2x内=${(s.within2x * 100).toFixed(1).padStart(5)}% | F1=${(s.f1 * 100).toFixed(1).padStart(5)}% (P=${(s.precision * 100).toFixed(0)}% R=${(s.recall * 100).toFixed(0)}% FPR=${(s.fpr * 100).toFixed(1)}%)`,
      );
    }
  };
  printTable('5h Quota', 'fiveH');
  printTable('Weekly Quota', 'weekly');
}

const useSynthetic = process.argv.includes('--synthetic');
const localEvents = useSynthetic ? [] : loadLocalGeminiEvents();
const events = localEvents.length >= 200 ? localEvents : generateSyntheticEvents();
const sourceLabel = localEvents.length >= 200 ? 'Real local agy transcripts' : 'Deterministic synthetic 30-day trace';

console.log(`Dataset: ${sourceLabel} (${events.length} model calls, ${new Date(events[0].ts).toISOString().slice(0, 10)} -> ${new Date(events[events.length - 1].ts).toISOString().slice(0, 10)})`);
runSuite(events, 325e6, 72e6, 'Calibrated Ultra Capacity (Weekly=325M, 5h=72M)');
runSuite(events, 160e6, 36e6, 'High-Pressure Tight Capacity (Weekly=160M, 5h=36M — Frequent Exhaustions)');
