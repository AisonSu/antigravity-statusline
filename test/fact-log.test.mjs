import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  compactFactLog,
  encodeFact,
  ENGINE_ID,
  evaluateWithFactLog,
  loadView,
  loadViewEnvelope,
  readFacts,
  replayLogToView,
  resolveLogPaths,
  saveView,
  shouldAppendFact,
} from '../src/fact-log.mjs';

function makeTmpDir(prefix = 'agy-fact-log-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeMeta(overrides = {}) {
  return {
    sessionId: 'sess-a1b2',
    agentState: 'working',
    model: { id: 'gemini-4-neon' },
    planTier: 'Google AI Ultra',
    runningSubagents: 0,
    taskCount: 0,
    ctxTokens: 120_000,
    cacheHitRatio: 0.92,
    ...overrides,
  };
}

test('shouldAppendFact throttles identical snapshots and triggers on deltas or 120s heartbeat', () => {
  const t0 = Date.UTC(2026, 11, 20, 10, 0, 0);
  const base = encodeFact({
    tsMs: t0,
    sessionId: 's1234567',
    pool: 'gemini',
    planTier: 'Google AI Ultra',
    fiveH: { bucket: { remaining_fraction: 0.90 }, resetAtMs: t0 + 4 * 3600_000 },
    weekly: { bucket: { remaining_fraction: 0.80 }, resetAtMs: t0 + 6 * 86400_000 },
    agentState: 'working',
    runningSubagents: 0,
    taskCount: 0,
    ctxTokens: 50_000,
    cacheHitRatio: 0.9,
  });

  assert.equal(shouldAppendFact(null, base), true);

  // Tiny sub-noise movement 10s later -> throttled
  const noise = [...base];
  noise[0] = t0 + 10_000;
  noise[4] = 0.8998; // delta 0.0002 < 0.0005
  assert.equal(shouldAppendFact(base, noise), false);

  // Heartbeat after 120s while active -> triggers
  const beat = [...base];
  beat[0] = t0 + 120_000;
  assert.equal(shouldAppendFact(base, beat), true);

  // Idle unchanged snapshot throttles until 10m (600s) heartbeat
  const idleBase = [...base];
  idleBase[8] = 0;
  const idle2m = [...idleBase];
  idle2m[0] = t0 + 120_000;
  assert.equal(shouldAppendFact(idleBase, idle2m), false);
  const idle10m = [...idleBase];
  idle10m[0] = t0 + 600_000;
  assert.equal(shouldAppendFact(idleBase, idle10m), true);

  // Quota fraction change >= 0.0005 -> triggers
  const burn = [...base];
  burn[0] = t0 + 15_000;
  burn[4] = 0.899;
  assert.equal(shouldAppendFact(base, burn), true);

  // Subagent count or state change -> triggers
  const sub = [...base];
  sub[0] = t0 + 5_000;
  sub[9] = 2;
  assert.equal(shouldAppendFact(base, sub), true);

  // Reset shift >= 60s -> triggers
  const rst = [...base];
  rst[0] = t0 + 5_000;
  rst[5] = base[5] + 65_000;
  assert.equal(shouldAppendFact(base, rst), true);

  // Pool / tier change -> triggers
  const tier = [...base];
  tier[0] = t0 + 5_000;
  tier[3] = 'Google AI Pro';
  assert.equal(shouldAppendFact(base, tier), true);
});

test('readFacts isolates corrupt lines and compactFactLog prunes >14d history when over 256 KiB', () => {
  const dir = makeTmpDir();
  try {
    const rateFile = path.join(dir, 'quota-rate.json');
    const { logFile } = resolveLogPaths(rateFile);
    const now = Date.UTC(2026, 11, 28, 0, 0, 0);

    // Write valid + corrupt lines out of order
    const oldFact = [now - 16 * 86400_000, 'old12345', 'g', 'Ultra', 0.9, now, 0.8, now, 1, 0, 0, 10, 90];
    const freshFact = [now - 1000, 'new12345', 'g', 'Ultra', 0.88, now + 3600_000, 0.79, now + 86400_000, 1, 0, 0, 20, 95];
    const lines = [
      JSON.stringify(freshFact),
      '{not-an-array}',
      '[123, "truncated',
      '',
      JSON.stringify(oldFact),
      JSON.stringify([now - 5000, 'short']), // length < 11 -> skipped
    ];
    fs.writeFileSync(logFile, lines.join('\n') + '\n', 'utf8');

    const parsed = readFacts(logFile, 0);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0][1], 'old12345');
    assert.equal(parsed[1][1], 'new12345');

    // Below 256 KiB -> no compaction
    const skipRes = compactFactLog(logFile, now);
    assert.equal(skipRes.compacted, false);

    // Grow past 256 KiB with expired (>14d) entries + 4 redundant unchanged idle heartbeats
    const bigLines = [];
    for (let i = 0; i < 4200; i++) {
      bigLines.push(JSON.stringify([now - 15 * 86400_000 - i * 1000, 'expired1', 'g', 'Google AI Ultra', 0.9, now, 0.8, now, 1, 0, 0, 50, 88]));
    }
    for (let k = 0; k < 4; k++) {
      bigLines.push(JSON.stringify([now - (40 - k * 10) * 60_000, 'idle0001', 'g', 'Ultra', 0.9, now + 3600_000, 0.8, now + 86400_000, 0, 0, 0, 50, 90]));
    }
    bigLines.push(JSON.stringify(freshFact));
    fs.writeFileSync(logFile, bigLines.join('\n') + '\n', 'utf8');
    assert.ok(fs.statSync(logFile).size >= 256 * 1024);

    const compRes = compactFactLog(logFile, now);
    assert.equal(compRes.compacted, true);
    assert.equal(compRes.kept, 3); // first+last of 4 idle heartbeats + freshFact
    const after = readFacts(logFile, 0);
    assert.equal(after.length, 3);
    assert.equal(after[2][1], 'new12345');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('evaluateWithFactLog bootstraps once from legacy quota-rate.json without double-counting', () => {
  const dir = makeTmpDir();
  try {
    const rateFile = path.join(dir, 'quota-rate.json');
    const { logFile, viewFile } = resolveLogPaths(rateFile);
    const t0 = Date.UTC(2026, 11, 28, 1, 0, 0);
    const fiveHResetAtMs = t0 + 4 * 3600_000;
    const weeklyResetAtMs = t0 + 6 * 86400_000;

    // Seed legacy quota-rate.json with clean history
    const legacy = {
      _meta: { engineRev: 1, planTier: 'Google AI Ultra' },
      'gemini-5h': {
        v: 7,
        lastTs: t0 - 300_000,
        lastActiveTs: t0 - 300_000,
        lastState: 'active',
        lastRem: 0.92,
        lastResetAtMs: fiveHResetAtMs,
        fastBurn: 0.02,
        fastSec: 600,
        medBurn: 0.02,
        medSec: 600,
        pendingSec: 0,
        totalBurn: 0.08,
        totalActiveSec: 2400,
        hedgeW: [0.25, 0.45, 0.3],
      },
      'gemini-weekly': {
        v: 7,
        lastTs: t0 - 300_000,
        firstTrackedMs: t0 - 48 * 3600_000,
        lastRem: 0.85,
        lastResetAtMs: weeklyResetAtMs,
        priorRate: 0.005,
        cycBurn: 0.05,
        cycPhi: 12,
        lastPhiH: Math.floor(t0 / 3600_000),
        hasBurned: true,
        hourly: [[Math.floor((t0 - 3600_000) / 3600_000), 0.005]],
      },
    };
    fs.writeFileSync(rateFile, JSON.stringify(legacy), 'utf8');

    const res = evaluateWithFactLog(
      rateFile,
      {
        fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.90, reset_time: new Date(fiveHResetAtMs).toISOString() } },
        weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.848, reset_time: new Date(weeklyResetAtMs).toISOString() } },
      },
      makeMeta({ fiveHResetAtMs, weeklyResetAtMs }),
      t0,
    );

    assert.ok(fs.existsSync(logFile), 'quota-log.jsonl must be created');
    assert.ok(fs.existsSync(viewFile), 'quota-view.json must be created');
    const view = loadView(viewFile);
    assert.ok(view, 'saved view must load with current ENGINE_ID');
    assert.ok(view['gemini-5h'].totalBurn > 0.09 && view['gemini-5h'].totalBurn < 0.12, `unexpected totalBurn=${view['gemini-5h'].totalBurn}`);
    assert.ok(res.fiveH && res.weekly);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('engine upgrade / replayLogToView hard-cuts poisoned quota-view.json and recovers true calm rate', () => {
  const dir = makeTmpDir();
  try {
    const rateFile = path.join(dir, 'quota-rate.json');
    const { logFile, viewFile } = resolveLogPaths(rateFile);
    const t0 = Date.UTC(2026, 11, 20, 9, 0, 0);
    const fiveHReset = t0 + 5 * 3600_000;
    const weeklyReset = t0 + 7 * 86400_000;

    // Record 20 steady, realistic observations over 2.5 hours (8%/h on 5h, 0.4%/h = 9.6%/d on weekly)
    let lastRes = null;
    for (let i = 0; i < 20; i++) {
      const ts = t0 + i * 450_000; // every 7.5 min
      const rem5 = Number(Math.max(0.1, 0.98 - i * 0.01).toFixed(6));
      const remW = Number(Math.max(0.1, 0.95 - i * 0.0005).toFixed(6));
      lastRes = evaluateWithFactLog(
        rateFile,
        {
          fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_time: new Date(fiveHReset).toISOString() } },
          weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: remW, reset_time: new Date(weeklyReset).toISOString() } },
        },
        makeMeta({ fiveHResetAtMs: fiveHReset, weeklyResetAtMs: weeklyReset }),
        ts,
      );
    }
    assert.ok(lastRes.weekly.ratePerDayPct > 0, `expected positive ratePerDayPct, got ${lastRes.weekly.ratePerDayPct}`);

    // Poison quota-view.json with severe v0.1.3 corruption AND an older engineId
    const poisonedHour = Math.floor(t0 / 3600_000);
    saveView(
      viewFile,
      {
        _meta: { engineRev: 1 },
        'gemini-5h': { totalBurn: 4.429, totalActiveSec: 600, fastBurn: 2.0, fastSec: 120, medBurn: 2.0, medSec: 120 },
        'gemini-weekly': { priorRate: 0.5579, hourly: [[poisonedHour, 10.878]] },
      },
      logFile,
      'v7-legacy-poisoned',
    );
    assert.equal(loadView(viewFile, ENGINE_ID), null, 'mismatched engineId must trigger hard-cut');

    // Also test explicit replayLogToView() recovers exact calm state fast
    const replayRes = replayLogToView(rateFile, t0 + 20 * 450_000);
    assert.equal(replayRes.factCount, 20);
    assert.ok(replayRes.elapsedMs < 100, `replay took too long: ${replayRes.elapsedMs}ms`);
    const rebuilt5h = replayRes.store['gemini-5h'];
    const rebuiltW = replayRes.store['gemini-weekly'];
    assert.ok(rebuilt5h.totalBurn < 0.25, `poisoned totalBurn leaked: ${rebuilt5h.totalBurn}`);
    assert.ok((rebuiltW.priorRate || 0) < 0.05, `poisoned priorRate leaked: ${rebuiltW.priorRate}`);
    for (const [, burn] of rebuiltW.hourly || []) {
      assert.ok(burn < 0.1, `poisoned hourly bucket leaked: ${burn}`);
    }

    // Re-poison with old engineId and run live evaluateWithFactLog -> must auto hard-cut & stay clean
    saveView(
      viewFile,
      {
        'gemini-weekly': { priorRate: 0.5579, hourly: [[poisonedHour, 10.878]] },
      },
      logFile,
      'v7-old',
    );
    const tsNext = t0 + 20 * 450_000;
    const afterUpgrade = evaluateWithFactLog(
      rateFile,
      {
        fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.78, reset_time: new Date(fiveHReset).toISOString() } },
        weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.94, reset_time: new Date(weeklyReset).toISOString() } },
      },
      makeMeta({ fiveHResetAtMs: fiveHReset, weeklyResetAtMs: weeklyReset }),
      tsNext,
    );
    assert.ok(afterUpgrade.weekly.ratePerDayPct < 50, `auto-replay leaked poisoned rate: ${afterUpgrade.weekly.ratePerDayPct}%/d`);
    const postView = loadView(viewFile, ENGINE_ID);
    assert.ok(postView['gemini-5h'].totalBurn > 0.15 && postView['gemini-5h'].totalBurn < 0.30, `replayed view double-counted or lost history: ${postView['gemini-5h'].totalBurn}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('replayLogToView keeps gemini and 3p quota pools strictly isolated', () => {
  const dir = makeTmpDir();
  try {
    const rateFile = path.join(dir, 'quota-rate.json');
    const t0 = Date.UTC(2026, 11, 25, 12, 0, 0);
    const reset5 = t0 + 4 * 3600_000;
    const resetW = t0 + 6 * 86400_000;

    for (let i = 0; i < 4; i++) {
      const ts = t0 + i * 300_000;
      evaluateWithFactLog(
        rateFile,
        {
          fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: 0.95 - i * 0.01, reset_time: new Date(reset5).toISOString() } },
          weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.90 - i * 0.002, reset_time: new Date(resetW).toISOString() } },
        },
        makeMeta({ sessionId: 'gem-1', model: { id: 'gemini-4-neon' }, fiveHResetAtMs: reset5, weeklyResetAtMs: resetW }),
        ts,
      );
      evaluateWithFactLog(
        rateFile,
        {
          fiveH: { key: '3p-5h', bucket: { remaining_fraction: 0.80 - i * 0.02, reset_time: new Date(reset5).toISOString() } },
          weekly: { key: '3p-weekly', bucket: { remaining_fraction: 0.70 - i * 0.005, reset_time: new Date(resetW).toISOString() } },
        },
        makeMeta({ sessionId: 'tp-1', model: { id: 'claude-sonnet-4' }, fiveHResetAtMs: reset5, weeklyResetAtMs: resetW }),
        ts + 1000,
      );
    }

    const res = replayLogToView(rateFile, t0 + 2000_000);
    assert.ok(res.store['gemini-5h']);
    assert.ok(res.store['3p-5h']);
    assert.ok(res.store['gemini-5h'].totalBurn < res.store['3p-5h'].totalBurn);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('evaluateWithFactLog throttles across fresh cold-start processes via persisted lastFacts', async () => {
  const { execFileSync } = await import('node:child_process');
  const dir = makeTmpDir();
  try {
    const rateFile = path.join(dir, 'quota-rate.json');
    const { logFile } = resolveLogPaths(rateFile);
    const moduleUrl = new URL('../src/fact-log.mjs', import.meta.url).href;
    const t0 = Date.UTC(2026, 11, 28, 2, 0, 0);
    const runChild = (tsMs, rem5) => {
      const code = `
        import { evaluateWithFactLog } from ${JSON.stringify(moduleUrl)};
        evaluateWithFactLog(
          ${JSON.stringify(rateFile)},
          {
            fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: ${rem5}, reset_time: ${JSON.stringify(new Date(t0 + 4 * 3600_000).toISOString())} } },
            weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.80, reset_time: ${JSON.stringify(new Date(t0 + 6 * 86400_000).toISOString())} } },
          },
          { sessionId: 'cold-proc', agentState: 'working', model: { id: 'gemini-4-neon' }, planTier: 'Ultra', fiveHResetAtMs: ${t0 + 4 * 3600_000}, weeklyResetAtMs: ${t0 + 6 * 86400_000} },
          ${tsMs},
        );
      `;
      execFileSync(process.execPath, ['--input-type=module', '-e', code], { stdio: 'pipe' });
    };

    runChild(t0, 0.90);
    runChild(t0 + 10_000, 0.90); // identical 10s later -> MUST be throttled across fresh process!
    runChild(t0 + 30_000, 0.8998); // sub-noise delta -> MUST still be throttled!
    assert.equal(readFacts(logFile, 0).length, 1, 'Expected cold-process throttling to suppress duplicate lines');

    runChild(t0 + 125_000, 0.8998); // past 120s heartbeat -> MUST append!
    assert.equal(readFacts(logFile, 0).length, 2, 'Expected heartbeat past 120s to append');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('evaluateWithFactLog throttles compactFactLog rewrites with 1h cooldown or >=256 KiB growth', () => {
  const dir = makeTmpDir();
  try {
    const rateFile = path.join(dir, 'quota-rate.json');
    const { logFile, viewFile } = resolveLogPaths(rateFile);
    const t0 = Date.UTC(2026, 11, 29, 4, 0, 0);
    const rst5 = t0 + 4 * 3600_000;
    const rstW = t0 + 6 * 86400_000;
    const q = (rem5) => ({
      fiveH: { key: 'gemini-5h', bucket: { remaining_fraction: rem5, reset_time: new Date(rst5).toISOString() } },
      weekly: { key: 'gemini-weekly', bucket: { remaining_fraction: 0.80, reset_time: new Date(rstW).toISOString() } },
    });

    // Seed >256 KiB of recent (<14d) active facts so compaction keeps them all above 256 KiB.
    const rows = [];
    for (let i = 0; i < 3200; i++) {
      rows.push(JSON.stringify([t0 - (3200 - i) * 5000, 'bulk0001', 'g', 'Google AI Ultra', 0.90, rst5, 0.80, rstW, 1, 0, 0, 80, 95]));
    }
    fs.writeFileSync(logFile, rows.join('\n') + '\n', 'utf8');
    assert.ok(fs.statSync(logFile).size >= 256 * 1024);

    // First append triggers compaction and records lastCompactTs / lastCompactSize in view.
    evaluateWithFactLog(rateFile, q(0.89), makeMeta({ fiveHResetAtMs: rst5, weeklyResetAtMs: rstW }), t0);
    const env1 = loadViewEnvelope(viewFile);
    assert.equal(env1.lastCompactTs, t0);
    assert.ok(env1.lastCompactSize >= 256 * 1024);
    const ino1 = fs.statSync(logFile).ino;

    // Second append 30s later with a real delta appends in place WITHOUT rewriting/renaming the file!
    evaluateWithFactLog(rateFile, q(0.88), makeMeta({ fiveHResetAtMs: rst5, weeklyResetAtMs: rstW }), t0 + 30_000);
    const env2 = loadViewEnvelope(viewFile);
    assert.equal(env2.lastCompactTs, t0, 'compaction must stay throttled inside 1h cooldown');
    assert.equal(fs.statSync(logFile).ino, ino1, 'log file must NOT be rewritten/renamed during cooldown');

    // Third append after 1h+ triggers compaction again and updates lastCompactTs.
    const tLater = t0 + 3600_000 + 5_000;
    evaluateWithFactLog(rateFile, q(0.87), makeMeta({ fiveHResetAtMs: rst5, weeklyResetAtMs: rstW }), tLater);
    const env3 = loadViewEnvelope(viewFile);
    assert.equal(env3.lastCompactTs, tLater, 'compaction must re-run once 1h cooldown expires');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
