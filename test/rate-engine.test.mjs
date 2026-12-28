import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateQuotaRates, sanitizeRateStore } from '../src/rate-engine.mjs';

const HOUR_MS = 3600_000;
const DAY_MS = 86400_000;

test('rate-engine: /compact causes zero ETA jitter & preserves cross-window consistency', () => {
  const store = {};
  const t0 = new Date('2026-12-01T10:00:00').getTime();
  let rem5 = 1.0;

  for (let m = 5; m <= 40; m += 5) {
    rem5 -= 0.015;
    evaluateQuotaRates(
      store,
      { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - m * 60 } } },
      { sessionId: 'win-a', agentState: 'working', model: { id: 'gemini-4-neon-high' }, ctxTokens: 600_000, cacheHitRatio: 0.9 },
      t0 + m * 60_000,
    );
  }

  const beforeCompact = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 41 * 60 } } },
    { sessionId: 'win-a', agentState: 'working', model: { id: 'gemini-4-neon-high' }, ctxTokens: 600_000, cacheHitRatio: 0.9 },
    t0 + 41 * 60_000,
  );
  const afterCompact = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 41 * 60 - 5 } } },
    { sessionId: 'win-a', agentState: 'working', model: { id: 'gemini-4-neon-high' }, ctxTokens: 40_000, cacheHitRatio: 0.9 },
    t0 + 41 * 60_000 + 5000,
  );

  assert.ok(beforeCompact.fiveH.etaSec > 0);
  const relDiff = Math.abs(afterCompact.fiveH.etaSec - beforeCompact.fiveH.etaSec) / beforeCompact.fiveH.etaSec;
  assert.ok(relDiff < 0.05, `Expected <5% diff across /compact, got ${(relDiff * 100).toFixed(2)}%`);
});

test('rate-engine: 1st cache miss is damped as lump-sum, repeated misses lift damping', () => {
  const store = {};
  const t0 = new Date('2026-12-01T10:00:00').getTime();
  let rem5 = 1.0;

  for (let m = 5; m <= 40; m += 5) {
    rem5 -= 0.012;
    evaluateQuotaRates(
      store,
      { fiveH: { key: '3p-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - m * 60 } } },
      { sessionId: 'c1', agentState: 'working', model: { id: 'claude-opus-5-5-high' }, ctxTokens: 700_000, cacheHitRatio: 0.92 },
      t0 + m * 60_000,
    );
  }
  const rateBefore = store['3p-5h'].medBurn / store['3p-5h'].medSec;

  // 1st cache miss (-6% lump sum)
  rem5 -= 0.06;
  evaluateQuotaRates(
    store,
    { fiveH: { key: '3p-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 45 * 60 } } },
    { sessionId: 'c1', agentState: 'working', model: { id: 'claude-opus-5-5-high' }, ctxTokens: 700_000, cacheHitRatio: 0.05 },
    t0 + 45 * 60_000,
  );
  const rateAfter1 = store['3p-5h'].medBurn / store['3p-5h'].medSec;
  assert.equal(store['3p-5h'].consecutiveCacheMisses, 1);
  assert.ok(rateAfter1 < rateBefore * 1.4, '1st cache miss should be strongly damped');

  // 2nd & 3rd consecutive cache misses lift damping
  rem5 -= 0.06;
  evaluateQuotaRates(
    store,
    { fiveH: { key: '3p-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 55 * 60 } } },
    { sessionId: 'c1', agentState: 'working', model: { id: 'claude-opus-5-5-high' }, ctxTokens: 700_000, cacheHitRatio: 0.05 },
    t0 + 55 * 60_000,
  );
  rem5 -= 0.06;
  evaluateQuotaRates(
    store,
    { fiveH: { key: '3p-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 65 * 60 } } },
    { sessionId: 'c1', agentState: 'working', model: { id: 'claude-opus-5-5-high' }, ctxTokens: 700_000, cacheHitRatio: 0.05 },
    t0 + 65 * 60_000,
  );
  const rateAfter3 = store['3p-5h'].medBurn / store['3p-5h'].medSec;
  assert.equal(store['3p-5h'].consecutiveCacheMisses, 3);
  assert.ok(rateAfter3 > rateAfter1 * 1.15, 'Repeated cache misses should lift damping and raise rate');
});

test('rate-engine: /swarm 4 workers scales rate immediately & ignores coordinator cold cache', () => {
  const store = {};
  const t0 = new Date('2026-12-01T10:00:00').getTime();
  let rem5 = 1.0;

  for (let m = 5; m <= 30; m += 5) {
    rem5 -= 0.008;
    evaluateQuotaRates(
      store,
      { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - m * 60 } } },
      { sessionId: 'coord', agentState: 'working', model: { id: 'gemini-4-neon-high' }, runningSubagents: 0 },
      t0 + m * 60_000,
    );
  }
  const preSwarm = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 31 * 60 } } },
    { sessionId: 'coord', agentState: 'working', model: { id: 'gemini-4-neon-high' }, runningSubagents: 0 },
    t0 + 31 * 60_000,
  );

  // Coordinator is idle waiting on 4 subagents that burn 12% in 10m; coordinator has cold cache
  rem5 -= 0.12;
  const duringSwarm = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 41 * 60 } } },
    { sessionId: 'coord', agentState: 'idle', model: { id: 'gemini-4-neon-high' }, runningSubagents: 4, ctxTokens: 200_000, cacheHitRatio: 0.05 },
    t0 + 41 * 60_000,
  );
  const postSwarm = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 42 * 60 } } },
    { sessionId: 'coord', agentState: 'idle', model: { id: 'gemini-4-neon-high' }, runningSubagents: 0 },
    t0 + 42 * 60_000,
  );

  assert.equal(store['gemini-5h'].consecutiveCacheMisses, 0);
  assert.ok(duringSwarm.fiveH.ratePerHourPct > preSwarm.fiveH.ratePerHourPct * 2, 'Swarm rate should surge');
  assert.ok(duringSwarm.fiveH.etaSec < preSwarm.fiveH.etaSec * 0.5, 'Swarm ETA should tighten promptly');
  assert.ok(postSwarm.fiveH.etaSec > duringSwarm.fiveH.etaSec * 1.4, 'ETA should relax once swarm ends');
});

test('rate-engine: stale multi-window snapshot & plan tier upgrade handled safely', () => {
  const store = {};
  const t0 = new Date('2026-12-01T10:00:00').getTime();
  const cycleEnd = new Date(t0 + 4 * HOUR_MS).toISOString();

  evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.8, reset_time: cycleEnd } } },
    { sessionId: 'w1', agentState: 'working', model: { id: 'gemini-4-neon-high' }, planTier: 'Pro' },
    t0,
  );
  evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.65, reset_time: cycleEnd } } },
    { sessionId: 'w1', agentState: 'working', model: { id: 'gemini-4-neon-high' }, planTier: 'Pro' },
    t0 + 10 * 60_000,
  );
  // Stale window w2 reports 0.78 from the same reset cycle -> must be ignored!
  evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.78, reset_time: cycleEnd } } },
    { sessionId: 'w2', agentState: 'idle', model: { id: 'gemini-4-neon-high' }, planTier: 'Pro' },
    t0 + 11 * 60_000,
  );
  assert.equal(store['gemini-5h'].lastRem, 0.65);

  // Plan tier upgrade Pro -> Ultra resets history cleanly
  evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.99, reset_time: new Date(t0 + 5 * HOUR_MS).toISOString() } } },
    { sessionId: 'w1', agentState: 'idle', model: { id: 'gemini-4-neon-high' }, planTier: 'Ultra' },
    t0 + 12 * 60_000,
  );
  assert.equal(store._meta.planTier, 'Ultra');
  assert.equal(store['gemini-5h'].totalBurn, 0);
});

test('rate-engine: single-agent /goal overnight run expands horizon without subagents', () => {
  const store = {};
  const night0 = new Date('2026-12-02T01:00:00').getTime();
  let rem5 = 0.9;
  let remW = 0.3;

  for (let m = 3; m <= 45; m += 3) {
    rem5 -= 0.015;
    remW -= 0.0033;
    evaluateQuotaRates(
      store,
      {
        fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 4.5 * 3600 - m * 60 } },
        weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: remW, reset_in_seconds: 3 * DAY_MS / 1000 } },
      },
      { sessionId: 'goal-main', agentState: 'working', model: { id: 'gemini-4-neon-high' }, runningSubagents: 0, taskCount: 0 },
      night0 + m * 60_000,
    );
  }

  assert.equal(store['gemini-5h'].autoStartTs, night0 + 3 * 60_000, 'Should track continuous autonomous run start');
});

test('rate-engine: sub-second snapshot jump cannot poison 5h or weekly hourly ledger', () => {
  const t0 = new Date('2026-12-20T20:00:00').getTime();
  const store = {
    'gemini-weekly': {
      v: 7,
      lastTs: t0 - 60_000,
      firstTrackedMs: t0 - 2 * DAY_MS,
      lastRem: 0.89,
      lastResetAtMs: t0 + 6 * DAY_MS,
      pendingUp: null,
      hourly: [[Math.floor(t0 / HOUR_MS) - 24, 0.11]],
      priorRate: 0.11 / 24,
      cycBurn: 0.11,
      cycPhi: 24,
      lastPhiH: Math.floor(t0 / HOUR_MS),
      hasBurned: true,
      censored: false,
    },
  };

  // Cold init at 0.996, then 374ms later real snapshot arrives at 0.783
  evaluateQuotaRates(
    store,
    {
      fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.996, reset_in_seconds: 4.5 * 3600 } },
      weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.89, reset_in_seconds: 6 * 86400 } },
    },
    { sessionId: 's1', agentState: 'working', model: { id: 'gemini-4-neon-high' } },
    t0,
  );
  const res = evaluateQuotaRates(
    store,
    {
      fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.783, reset_in_seconds: 4.5 * 3600 } },
      weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.89, reset_in_seconds: 6 * 86400 } },
    },
    { sessionId: 's1', agentState: 'working', model: { id: 'gemini-4-neon-high' } },
    t0 + 374,
  );

  // Weekly ETA must stay multi-day (> 4d), NEVER collapse to <1m
  assert.ok(res.weekly.etaSec === null || res.weekly.etaSec > 4 * 86400, `Unexpected weekly etaSec=${res.weekly.etaSec}`);
  assert.equal(store['gemini-5h'].fastBurn, 0, 'Initial sub-second jump should not poison fastBurn');

  // Fresh weekly cold-start sub-second jump must not enter weekly hourly ledger
  const coldStore = {};
  evaluateQuotaRates(
    coldStore,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.996, reset_in_seconds: 6 * 86400 } } },
    { sessionId: 's2', agentState: 'working' },
    t0,
  );
  evaluateQuotaRates(
    coldStore,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.75, reset_in_seconds: 6 * 86400 } } },
    { sessionId: 's2', agentState: 'working' },
    t0 + 500,
  );
  assert.equal(coldStore['gemini-weekly'].hourly.length, 0, 'Weekly cold-start jump must not poison hourly ledger');
});

test('rate-engine: mixed-model windows (Helium + Neon) report identical combined rate & isolate 3p pool', () => {
  const store = {};
  const t0 = new Date('2026-12-20T14:00:00').getTime();
  let rem5 = 0.95;

  // Simulate 15 minutes of Window A (Helium) + Window B (Neon) running together on gemini-5h,
  // plus Window C running a 3p model on 3p-5h.
  for (let m = 1; m <= 15; m++) {
    rem5 -= 0.004; // combined 24%/h burn from Helium + Neon together
    evaluateQuotaRates(
      store,
      { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - m * 60 } } },
      { sessionId: 'win-neon', agentState: 'working', model: { id: 'gemini-4-neon-high' } },
      t0 + m * 60_000,
    );
    evaluateQuotaRates(
      store,
      { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - m * 60 } } },
      { sessionId: 'win-helium', agentState: 'working', model: { id: 'gemini-4-helium-high' } },
      t0 + m * 60_000 + 2000,
    );
    // Unrelated 3p pool window must NOT inflate gemini concurrency
    evaluateQuotaRates(
      store,
      { fiveH: { key: '3p-5h', bucket: { remaining_fraction: 0.9, reset_in_seconds: 5 * 3600 - m * 60 } } },
      { sessionId: 'win-3p', agentState: 'working', model: { id: 'gpt-5' } },
      t0 + m * 60_000 + 4000,
    );
  }

  const outNeon = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 4.7 * 3600 } } },
    { sessionId: 'win-neon', agentState: 'working', model: { id: 'gemini-4-neon-high' } },
    t0 + 16 * 60_000,
  );
  const outHelium = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 4.7 * 3600 } } },
    { sessionId: 'win-helium', agentState: 'working', model: { id: 'gemini-4-helium-high' } },
    t0 + 16 * 60_000 + 1000,
  );

  // Both windows must agree on the exact same combined burn rate (~24%/h) and kEff=2 (ignoring 3p window)
  assert.ok(Math.abs(outNeon.fiveH.ratePerHourPct - outHelium.fiveH.ratePerHourPct) < 0.5);
  assert.ok(outNeon.fiveH.ratePerHourPct > 18 && outNeon.fiveH.ratePerHourPct < 30, `Got ${outNeon.fiveH.ratePerHourPct}%/h`);
  assert.equal(store['gemini-5h'].lastKEff, 2, 'Should count only gemini pool windows (2), excluding 3p window');
});

test('rate-engine: weekly reset-invariant CGP-FRP eliminates midnight-reset & holiday-reset cliffs', () => {
  const store = {};
  // Weekly cycle reset at 02:00 AM, user sleeps 10 hours until 12:00 PM, then burns ~12%/day steadily for 36h.
  const resetMs = new Date('2026-12-01T02:00:00').getTime();
  const firstActiveMs = resetMs + 10 * HOUR_MS;
  let rem = 1.0;

  let lastRes = null;
  for (let h = 0; h <= 36; h++) {
    const t = firstActiveMs + h * HOUR_MS;
    if (h > 0) rem -= 0.005;
    const resetSec = Math.max(60, (resetMs + 7 * DAY_MS - t) / 1000);
    lastRes = evaluateQuotaRates(
      store,
      { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: rem, reset_in_seconds: resetSec } } },
      { sessionId: 'w1', agentState: 'working', model: { id: 'gemini-4-neon-high' } },
      t,
    );
  }
  assert.ok(
    lastRes.weekly.ratePerDayPct > 10.8 && lastRes.weekly.ratePerDayPct < 13.5,
    `Expected ~12%/d, got ${lastRes.weekly.ratePerDayPct}%/d`,
  );

  // Surprise mid-week Christmas reset (rem jumps to 1.0, reset_in_seconds shifts to full 7d)
  const resetTime = firstActiveMs + 36 * HOUR_MS + 1000;
  const afterReset = evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 1.0, reset_in_seconds: 7 * 86400 } } },
    { sessionId: 'w1', agentState: 'working', model: { id: 'gemini-4-neon-high' } },
    resetTime,
  );
  const ratio = afterReset.weekly.ratePerDayPct / lastRes.weekly.ratePerDayPct;
  assert.ok(Math.abs(ratio - 1.0) < 0.01, `Expected ~1.00x continuity at reset, got ${ratio.toFixed(4)}x`);

  // Burn 1%, sleep 12h (hour-by-hour clock ticks), then resume at 2%/h -> must stay >= 13%/d (no 1.5%/d cliff!)
  const s2 = {};
  const t0 = new Date('2026-12-22T09:00:00').getTime();
  let rm = 1.0;
  for (let h = 0; h <= 72; h++) {
    if (h > 0 && h % 24 < 12) rm -= 0.02083;
    evaluateQuotaRates(
      s2,
      { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: Math.max(0.01, rm), reset_in_seconds: (7 * DAY_MS - h * HOUR_MS) / 1000 } } },
      { sessionId: 'x', agentState: 'working' },
      t0 + h * HOUR_MS,
    );
  }
  const tR = t0 + 73 * HOUR_MS;
  evaluateQuotaRates(
    s2,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.99, reset_in_seconds: 7 * 86400 } } },
    { sessionId: 'x', agentState: 'working' },
    tR,
  );
  let afterSleep = null;
  for (let h = 1; h <= 13; h++) {
    const r = h === 13 ? 0.97 : 0.99;
    afterSleep = evaluateQuotaRates(
      s2,
      { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: r, reset_in_seconds: 7 * 86400 - h * 3600 } } },
      { sessionId: 'x', agentState: 'working' },
      tR + h * HOUR_MS,
    );
  }
  assert.ok(afterSleep.weekly.ratePerDayPct >= 13, `Expected post-sleep >= 13%/d, got ${afterSleep.weekly.ratePerDayPct}%/d`);
});

test('rate-engine: mid-5h reset before 20m keeps live intensity with zero plunge', () => {
  const store = {};
  const t0 = new Date('2026-12-25T10:00:00').getTime();
  let rem5 = 1.0;
  // Burn 36%/h for only 10 minutes (below old 20m histRate gate)
  for (let m = 2; m <= 10; m += 2) {
    rem5 -= 0.012;
    evaluateQuotaRates(
      store,
      { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - m * 60 } } },
      { sessionId: 's1', agentState: 'working' },
      t0 + m * 60_000,
    );
  }
  const before = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_in_seconds: 5 * 3600 - 10 * 60 } } },
    { sessionId: 's1', agentState: 'working' },
    t0 + 10 * 60_000 + 1000,
  );
  assert.ok(before.fiveH.ratePerHourPct > 25, `Expected live rate >25%/h, got ${before.fiveH.ratePerHourPct}`);

  // Surprise mid-5h reset to 1.00 / 5h
  const after = evaluateQuotaRates(
    store,
    { fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 1.0, reset_in_seconds: 5 * 3600 } } },
    { sessionId: 's1', agentState: 'working' },
    t0 + 10 * 60_000 + 20_000,
  );
  assert.ok(after.fiveH.ratePerHourPct > 25, `Mid-5h reset must preserve live rate, got ${after.fiveH.ratePerHourPct}`);
  assert.ok(after.fiveH.etaSec > before.fiveH.etaSec, 'Higher stock after reset should lengthen ETA while keeping rate intact');
});

test('rate-engine: hysteresis confirms silent partial refill (>=3 hits, >=2m) & rapid <60s full reset without deadlock', () => {
  const store = {};
  const t0 = new Date('2026-12-25T10:00:00').getTime();
  const sameReset = new Date(t0 + 5 * DAY_MS).toISOString();
  evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.47, reset_time: sameReset } } },
    { sessionId: 'a', agentState: 'working' },
    t0,
  );
  // 1st upward reading (0.95) after 10s -> held in pendingUp (hits=1)
  evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.95, reset_time: sameReset } } },
    { sessionId: 'a', agentState: 'working' },
    t0 + 10_000,
  );
  assert.equal(store['gemini-weekly'].lastRem, 0.47);
  assert.equal(store['gemini-weekly'].pendingUp.hits, 1);

  // 2nd upward reading (0.95) after 60s -> still held (hits=2, < 120s)
  evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.95, reset_time: sameReset } } },
    { sessionId: 'a', agentState: 'working' },
    t0 + 70_000,
  );
  assert.equal(store['gemini-weekly'].lastRem, 0.47);
  assert.equal(store['gemini-weekly'].pendingUp.hits, 2);

  // 3rd persistent upward reading (0.95) >= 120s after first -> confirmed silent refill!
  evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.95, reset_time: sameReset } } },
    { sessionId: 'a', agentState: 'working' },
    t0 + 135_000,
  );
  assert.equal(store['gemini-weekly'].lastRem, 0.95);
  assert.equal(store['gemini-weekly'].pendingUp, null);

  // Drop to 0.54, then rapid full reset (1.00) 20s later with same reset_time -> confirmed immediately!
  evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.54, reset_time: sameReset } } },
    { sessionId: 'a', agentState: 'working' },
    t0 + 200_000,
  );
  evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 1.0, reset_time: sameReset } } },
    { sessionId: 'a', agentState: 'working' },
    t0 + 220_000,
  );
  assert.equal(store['gemini-weekly'].lastRem, 1.0);
});

test('rate-engine: one-shot v6 -> v7 migration preserves clean history & purges poisoned spikes/dead keys', () => {
  const nowMs = new Date('2026-12-27T02:35:00Z').getTime();
  const curH = Math.floor(nowMs / HOUR_MS);
  const store = {
    _meta: { planTier: 'Google AI Ultra', sessions: {}, kappa: { gemini: 3.4 }, modelStats: { dead: true } },
    'gemini-5h': {
      v: 6,
      lastTs: nowMs - 10_000,
      lastActiveTs: nowMs - 10_000,
      sessionStartTs: nowMs - 1800_000,
      autoStartTs: null,
      avgSessionSec: 6000,
      lastKEff: 1,
      consecutiveCacheMisses: 0,
      lastRem: 0.88,
      lastResetAtMs: nowMs + 3 * HOUR_MS,
      lastState: 'active',
      lastModelKey: 'helium-xhigh',
      fastBurn: 0.01,
      fastSec: 600,
      medBurn: 0.03,
      medSec: 1800,
      pendingSec: 0,
      totalActiveSec: 3600,
      totalBurn: 0.12,
      histRate: 0.00005,
      hedgeW: [0.25, 0.35, 0.4],
      evalTs: nowMs - 60_000,
      evalRem: 0.88,
      evalPreds: null,
      lastDeltaBurn: 0,
      censored: false,
    },
    'gemini-weekly': {
      v: 6,
      lastTs: nowMs - 10_000,
      firstTrackedMs: nowMs - 6 * DAY_MS,
      lastRem: 0.999,
      lastResetAtMs: nowMs + 6.9 * DAY_MS,
      hourly: [
        [curH - 144, 0.2785], // poisoned cold-start spike -> must be dropped
        [curH - 48, 0.02],
        [curH - 24, 0.015],
        [curH - 1, 0.01],
      ],
      histRate: 0.00000278, // ~24%/d
      cusumPos: 0.7,
      cusumNeg: 0,
      regimeBoostUntil: 0,
      evalQueue: [],
      evalHour: curH,
      evalRem: 0.999,
      cycleFirstHour: null,
      censored: false,
    },
  };

  const out = evaluateQuotaRates(
    store,
    {
      fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.88, reset_in_seconds: 3 * 3600 } },
      weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.999, reset_in_seconds: 6.9 * 86400 } },
    },
    { sessionId: 's1', agentState: 'working', planTier: 'Google AI Ultra' },
    nowMs,
  );

  assert.equal('modelStats' in store._meta, false);
  assert.equal(store['gemini-5h'].v, 7);
  assert.equal('histRate' in store['gemini-5h'], false);
  assert.equal('lastDeltaBurn' in store['gemini-5h'], false);
  assert.equal(store['gemini-weekly'].v, 7);
  assert.equal('cycleFirstHour' in store['gemini-weekly'], false);
  assert.equal('evalQueue' in store['gemini-weekly'], false);
  assert.equal(store['gemini-weekly'].hourly.length, 3, 'Poisoned 0.2785 spike should be dropped while keeping 3 clean buckets');
  assert.ok(out.fiveH.ratePerHourPct > 3, `Expected preserved 5h rate, got ${out.fiveH.ratePerHourPct}`);
  assert.ok(out.weekly.ratePerDayPct > 18 && out.weekly.ratePerDayPct < 30, `Expected preserved ~24%/d weekly prior, got ${out.weekly.ratePerDayPct}`);
});

test('rate-engine: monotonic epoch & watermark conservation eliminate bistable ping-pong & 1339%/d explosions', () => {
  const store = {};
  const t0 = new Date('2026-12-28T00:00:00Z').getTime();
  const base5 = t0 + 5 * HOUR_MS;
  const baseW = t0 + 6 * DAY_MS;

  // Seed clean baseline
  evaluateQuotaRates(
    store,
    {
      fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.96, reset_time: new Date(base5).toISOString() } },
      weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.97, reset_time: new Date(baseW).toISOString() } },
    },
    { sessionId: 'win-a', agentState: 'working', planTier: 'Google AI Ultra' },
    t0,
  );

  // Alternate 50 rounds of bistable fork (0.96/base vs 0.985/base+180s) simulating two conflicting windows!
  for (let i = 1; i <= 50; i++) {
    const isB = i % 2 === 1;
    const t = t0 + i * 20_000;
    evaluateQuotaRates(
      store,
      {
        fiveH: {
          key: 'gemini-5h',
          bucket: { remaining_fraction: isB ? 0.985 : 0.96, reset_time: new Date(base5 + (isB ? 180_000 : 0)).toISOString() },
        },
        weekly: {
          key: 'gemini-weekly',
          bucket: { remaining_fraction: isB ? 0.985 : 0.97, reset_time: new Date(baseW + (isB ? 180_000 : 0)).toISOString() },
        },
      },
      { sessionId: isB ? 'win-b' : 'win-a', agentState: 'working', planTier: 'Google AI Ultra' },
      t,
    );
  }

  // ZERO phantom energy created, ZERO priorRate amplification, monotonic high-water resetAtMs!
  assert.equal(store['gemini-5h'].totalBurn, 0, 'Ping-pong must fabricate 0% 5h burn');
  assert.equal(store['gemini-weekly'].cycBurn, 0, 'Ping-pong must fabricate 0% weekly burn');
  assert.equal(store['gemini-weekly'].priorRate, 0, '3m reset jitter must never freeze priorRate');
  assert.equal(store['gemini-weekly'].lastResetAtMs, baseW, 'Stale jittered packet must never overwrite lastResetAtMs');
});

test('rate-engine: sanitizeRateStore self-heals live poisoned 1088%/h & 1339%/d state', () => {
  const poisoned = {
    _meta: { planTier: 'Google AI Ultra', sessions: {}, kappa: {} },
    'gemini-5h': {
      v: 7,
      fastBurn: 0.068,
      fastSec: 625,
      medBurn: 0.078,
      medSec: 1392,
      totalActiveSec: 1911,
      totalBurn: 4.43,
      pendingUp: { rem: 0.95 },
    },
    'gemini-weekly': {
      v: 7,
      hourly: [[499538, 0.002], [499560, 10.878]],
      priorRate: 0.5579,
      cycBurn: 0.002,
      cycPhi: 0.6,
      pendingUp: { rem: 0.976 },
    },
  };
  sanitizeRateStore(poisoned);
  assert.equal(poisoned['gemini-5h'].totalBurn, 0);
  assert.equal(poisoned['gemini-weekly'].hourly.length, 1);
  assert.equal(poisoned['gemini-weekly'].priorRate, 0);
  assert.equal(poisoned['gemini-weekly'].pendingUp, null);
});

test('rate-engine: explicit planTier upgrade resets burn magnitude while preserving 24h circadian shape', () => {
  const store = {};
  const t0 = new Date('2026-12-27T14:00:00Z').getTime();
  let rem = 1.0;
  for (let h = 0; h < 24; h++) {
    rem -= h % 24 < 12 ? 0.01 : 0.001;
    evaluateQuotaRates(
      store,
      { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: Math.max(0.2, rem), reset_in_seconds: 7 * 86400 - h * 3600 } } },
      { sessionId: 's1', agentState: 'working', planTier: 'Pro' },
      t0 + h * HOUR_MS,
    );
  }
  evaluateQuotaRates(
    store,
    { weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.99, reset_in_seconds: 7 * 86400 } } },
    { sessionId: 's1', agentState: 'working', planTier: 'Ultra' },
    t0 + 25 * HOUR_MS,
  );
  assert.equal(store._meta.planTier, 'Ultra');
  assert.equal(store['gemini-weekly'].cycBurn, 0);
  assert.equal(store['gemini-weekly'].priorRate, 0);
  assert.ok(Array.isArray(store._meta.savedCircadian) && store._meta.savedCircadian.length === 24);
});

test('rate-engine: v0.1.3 -> v0.1.4 one-shot engineRev cleanup heals mild ping-pong while preserving clean history', () => {
  // Mild corruption below ongoing hard caps (0.22/h, 84%/d prior, 0.35 cycBurn vs 0.03 used, 1.4 totalBurn in 30m)
  const mild = {
    _meta: { planTier: 'Google AI Ultra', sessions: {}, kappa: {} }, // missing engineRev
    'gemini-5h': {
      v: 7,
      fastBurn: 0.05,
      fastSec: 300,
      medBurn: 0.08,
      medSec: 1200,
      totalActiveSec: 1800,
      totalBurn: 1.4,
      pendingUp: { rem: 0.96, ts: 1000 }, // legacy pendingUp without hits
    },
    'gemini-weekly': {
      v: 7,
      lastRem: 0.97,
      hourly: [[499500, 0.015], [499520, 0.02], [499560, 0.22]],
      priorRate: 0.035,
      cycBurn: 0.35,
      cycPhi: 4,
      hasBurned: true,
      pendingUp: { rem: 0.98, ts: 1000 },
    },
  };
  sanitizeRateStore(mild);
  assert.equal(mild._meta.engineRev, 1);
  assert.equal(mild['gemini-5h'].totalBurn, 0);
  assert.equal(mild['gemini-5h'].pendingUp, null);
  assert.equal(mild['gemini-weekly'].hourly.length, 2, 'Clean buckets survive while 0.22 spike is purged');
  assert.equal(mild['gemini-weekly'].priorRate, 0, 'Prior frozen alongside poisoned spike is reset');
  assert.equal(mild['gemini-weekly'].cycBurn, 0, 'Inflated cycBurn > used + 0.05 is reset');
});
