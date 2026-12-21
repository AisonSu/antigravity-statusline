import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateQuotaRates } from '../src/rate-engine.mjs';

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

test('rate-engine: sub-second snapshot jump cannot poison 5h or cause weekly !<1m alarm', () => {
  const t0 = new Date('2026-12-20T20:00:00').getTime();
  const store = {
    'gemini-weekly': {
      v: 6,
      lastTs: t0 - 60_000,
      firstTrackedMs: t0 - 2 * DAY_MS,
      lastRem: 0.89,
      lastResetAtMs: t0 + 6 * DAY_MS,
      hourly: [[Math.floor(t0 / HOUR_MS) - 24, 0.11]],
      histRate: 0.11 / (DAY_MS / 1000),
      hedgeW: [0.25, 0.45, 0.3],
      cusumPos: 0,
      cusumNeg: 0,
      regimeBoostUntil: 0,
      evalQueue: [],
      evalHour: Math.floor(t0 / HOUR_MS),
      evalRem: 0.89,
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

test('rate-engine: weekly Circadian-Time Regression (Phi-Reg) eliminates midnight-reset dead-time bias', () => {
  const store = {};
  // Weekly cycle reset at 02:00 AM, user sleeps 10 hours until 12:00 PM, then burns ~12%/day steadily for 3 days.
  const resetMs = new Date('2026-12-01T02:00:00').getTime();
  const firstActiveMs = resetMs + 10 * HOUR_MS;
  let rem = 1.0;

  // Simulate 36 hours of steady 0.5%/hr burn (12%/day) starting 10h after reset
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

  // True burn rate is 12%/day; naive used/elapsed would be 18% / (46h/24h) = 9.4%/day (biased down by 10h sleep).
  // Phi-Reg should track close to true 12%/day (> 10.8%/day, < 13.5%/day).
  assert.ok(
    lastRes.weekly.ratePerDayPct > 10.8 && lastRes.weekly.ratePerDayPct < 13.5,
    `Expected Phi-Reg ~12%/d, got ${lastRes.weekly.ratePerDayPct}%/d`,
  );
});
