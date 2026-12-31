import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { VALID_LANGUAGES } from '../src/i18n.mjs';
import {
  collectAgyStats,
  isValidTimeZone,
  normalizeModelFamily,
  normalizeTimeZoneInput,
  renderStatsDashboard,
  sanitizeNumericInput,
  searchTimeZones,
} from '../src/stats.mjs';
import { STATS_I18N } from '../src/stats-i18n.mjs';
import { displayWidth, stripAnsi } from '../src/statusline.mjs';

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'agy-stats-test-'));
}

function writeTranscript(baseDir, convId, events) {
  const dir = path.join(baseDir, convId, '.system_generated', 'logs');
  fs.mkdirSync(dir, { recursive: true });
  const lines = events.map((e) => JSON.stringify(e));
  fs.writeFileSync(path.join(dir, 'transcript.jsonl'), lines.join('\n') + '\n', 'utf8');
}

test('stats: deduplicates mirrored sessions, computes all signature metrics & renders 4 tabs across 10 languages', async () => {
  const dir = makeTmpDir();
  try {
    const cliBrain = path.join(dir, 'cli-brain');
    const deskBrain = path.join(dir, 'desk-brain');
    const rateFile = path.join(dir, 'quota-rate.json');
    const viewFile = path.join(dir, 'quota-view.json');
    const logFile = path.join(dir, 'quota-log.jsonl');
    const nowMs = Date.UTC(2026, 11, 20, 18, 0, 0);

    const sharedEvent = {
      type: 'PLANNER_RESPONSE',
      created_at: new Date(nowMs - 3 * 3600_000).toISOString(),
      model: 'gemini-4-neon-xhigh',
      input_tokens: 10000,
      cache_read_tokens: 800000, // overshoot > 786,432 compact ceiling!
      output_tokens: 1200,
    };
    writeTranscript(cliBrain, 'conv-cli-0001', [
      sharedEvent,
      { type: 'TOOL_CALL', tool_name: 'read_file' },
      { type: 'TOOL_CALL', tool_name: 'read_file' },
      { type: 'TOOL_CALL', tool_name: 'edit_file' },
      {
        type: 'PLANNER_RESPONSE',
        created_at: new Date(nowMs - 3 * 3600_000 + 5 * 60_000).toISOString(),
        model: 'claude-opus-5-5-high',
        input_tokens: 90000, // compaction drop from 810K -> 95K AND cold cache miss!
        cache_read_tokens: 5000,
        output_tokens: 800,
      },
    ]);
    // Mirrored Desktop copy -> must deduplicate cleanly
    writeTranscript(deskBrain, 'conv-desk-0001', [sharedEvent]);

    // Older day for streak + effort Low
    writeTranscript(cliBrain, 'conv-cli-0002', [
      {
        type: 'PLANNER_RESPONSE',
        created_at: new Date(nowMs - 86400_000).toISOString(),
        model: 'gemini-4-hydrogen-low',
        input_tokens: 5000,
        cache_read_tokens: 45000,
        output_tokens: 500,
      },
    ]);

    // Seed quota view + immutable quota-log facts for $/1% and swarm active share
    const r5 = nowMs + 4 * 3600_000;
    const rW = nowMs + 6 * 86400_000;
    fs.writeFileSync(
      viewFile,
      JSON.stringify({
        engineId: 'v8-cgp-frp-1',
        lastFacts: {
          s1: [nowMs - 1000, 's1', 'g', 'Ultra', 0.72, r5, 0.58, rW, 1, 2, 0, 100, 95],
          s2: [nowMs - 2000, 's2', '3', 'Ultra', 0.90, r5, 0.81, rW, 0, 0, 0, 80, 90],
        },
        store: {},
      }),
      'utf8',
    );
    const facts = [
      [nowMs - 4 * 3600_000, 's1', 'g', 'Ultra', 0.85, r5, 0.61, rW, 1, 0, 0, 100, 95],
      [nowMs - 3 * 3600_000 + 600_000, 's1', 'g', 'Ultra', 0.78, r5, 0.59, rW, 1, 2, 0, 100, 90],
      // Stale higher snapshot ping-ponging back up -> MUST NOT double-count burn!
      [nowMs - 2.5 * 3600_000, 's2', 'g', 'Ultra', 0.85, r5, 0.61, rW, 1, 0, 0, 100, 95],
      [nowMs - 2 * 3600_000, 's1', 'g', 'Ultra', 0.74, r5, 0.58, rW, 1, 2, 0, 100, 90],
      [nowMs - 1000, 's1', 'g', 'Ultra', 0.72, r5, 0.58, rW, 1, 0, 0, 100, 95],
    ];
    fs.writeFileSync(logFile, facts.map((f) => JSON.stringify(f)).join('\n') + '\n', 'utf8');

    // Timezone shortcut normalization & validation
    assert.equal(normalizeTimeZoneInput('UTC+8'), 'Etc/GMT-8');
    assert.equal(normalizeTimeZoneInput('UTC-5'), 'Etc/GMT+5');
    assert.equal(normalizeTimeZoneInput('system'), '');
    assert.equal(isValidTimeZone('Asia/Shanghai'), true);
    assert.equal(isValidTimeZone('UTC+8'), true);
    assert.equal(isValidTimeZone('Not/A_Zone'), false);

    // Searchable timezone suggestions & strict keystroke/paste numeric filtering
    assert.equal(searchTimeZones('sha')[0]?.value, 'Asia/Shanghai');
    assert.ok(searchTimeZones('new york').some((x) => x.value === 'America/New_York'));
    assert.ok(searchTimeZones('utc+8').some((x) => x.offset === 'UTC+8'));
    assert.equal(searchTimeZones('')[0]?.value, '');
    assert.deepEqual(sanitizeNumericInput('', 'abc'), { value: '', rejected: true });
    assert.deepEqual(sanitizeNumericInput('99.9', '.'), { value: '99.9', rejected: true });
    assert.deepEqual(sanitizeNumericInput('99.99', '5'), { value: '99.99', rejected: true });
    assert.deepEqual(sanitizeNumericInput('', '\x1b[200~$12a.345\x1b[201~'), { value: '12.34', rejected: true });
    assert.deepEqual(sanitizeNumericInput('1', '9.5'), { value: '19.5', rejected: false });

    const laStats = collectAgyStats({ nowMs, days: 90, brainDirs: [cliBrain, deskBrain], rateStateFile: rateFile, timeZone: 'America/Los_Angeles' });
    const shStats = collectAgyStats({ nowMs, days: 90, brainDirs: [cliBrain, deskBrain], rateStateFile: rateFile, timeZone: 'Asia/Shanghai', titles: { 'conv-cli-0001': 'Refactor quota engine' } });

    assert.equal(shStats.conversationCount, 2, 'Mirrored session must be deduplicated');
    assert.equal(laStats.today.out, 2000, '3h ago stays on same local day in UTC-8');
    assert.equal(shStats.today.out, 0, '3h ago crosses midnight into yesterday in UTC+8');
    assert.equal(shStats.last7.out, 2500);
    assert.equal(shStats.cache.coldMisses, 1);
    assert.equal(shStats.footprint.compactOvershoots, 1);
    assert.ok(shStats.footprint.compactAvgPct >= 100);
    assert.equal(shStats.footprint.personalityKey, 'explorer'); // 2 read / 3 total
    assert.equal(shStats.footprint.swarmSharePct, 40);
    assert.ok(shStats.quotaTruth.valPerPct5h > 0, 'Should compute empirical $/1% for 5h pool');
    assert.ok(shStats.quotaTruth.valPerPct5h > 0.045, `ping-pong inflated 5h $/1%: ${shStats.quotaTruth.valPerPct5h}`);
    assert.equal(shStats.quotaTruth.factCount, 5);
    assert.ok(shStats.quotaTruth.spanDays > 0);
    assert.ok(shStats.circadian.activeCells > 0);
    assert.ok(shStats.circadian.peakCell.tokens > 0);
    assert.equal(shStats.circadian.weekdayTotals.length, 7);
    assert.equal(shStats.cache.survival.length, 8);
    assert.ok(Array.isArray(shStats.cache.dailyCold3to30));
    assert.ok(shStats.efforts.some((e) => e.name === 'XHigh'));
    assert.equal(laStats.tzShort, 'UTC-8');
    assert.equal(shStats.tzShort, 'UTC+8');
    assert.notDeepEqual(laStats.circadian.hourlyTokens, shStats.circadian.hourlyTokens);
    assert.equal(normalizeModelFamily('claude-opus-5-5-high').name, 'Claude Opus 5.5');

    // Verify ALL 10 languages have complete STATS_I18N & render all 4 tabs cleanly at 112 cols and 76 cols
    for (const lang of VALID_LANGUAGES) {
      assert.ok(STATS_I18N[lang], `Missing STATS_I18N[${lang}]`);
      assert.equal(STATS_I18N[lang].tabs.length, 4);
      assert.equal(STATS_I18N[lang].weekdays.length, 7);
      assert.equal(STATS_I18N[lang].months.length, 12);
      for (let tab = 0; tab < 4; tab++) {
        const wideOut = stripAnsi(renderStatsDashboard(shStats, { width: 112, lang, tab, planPriceUsd: 250, budget7d: 50, interactive: true }));
        assert.ok(wideOut.includes(STATS_I18N[lang].tabs[tab]), `Tab label missing for ${lang}/${tab}`);
        for (const line of wideOut.trimEnd().split('\n')) {
          assert.ok(displayWidth(line) <= 116, `Wide overflow ${lang}/tab${tab}: dw=${displayWidth(line)} | ${line}`);
        }
        const narrowOut = stripAnsi(renderStatsDashboard(shStats, { width: 76, lang, tab, interactive: true }));
        assert.ok(narrowOut.trim().length > 0);
      }
    }

    // Verify compact-height mode fits comfortably inside a standard 30-row terminal (Tab 0 & Tab 2)
    const compactOut = stripAnsi(renderStatsDashboard(shStats, { width: 112, height: 30, lang: 'zh', tab: 0, interactive: true }));
    const compactLines = compactOut.trimEnd().split('\n');
    assert.ok(compactLines.length <= 30, `Expected compact overview <= 30 rows, got ${compactLines.length}`);
    const tab2Compact = stripAnsi(renderStatsDashboard(shStats, { width: 112, height: 30, lang: 'zh', tab: 2, interactive: true }));
    assert.ok(tab2Compact.trimEnd().split('\n').length <= 30, `Expected Tab 2 <= 30 rows, got ${tab2Compact.trimEnd().split('\n').length}`);

    // Verify editOverlay renders live timezone dropdown suggestions & numeric hint within width
    const tzOverlayOut = stripAnsi(
      renderStatsDashboard(shStats, {
        width: 112,
        height: 30,
        lang: 'zh',
        tab: 0,
        interactive: true,
        editOverlay: {
          cursor: 0,
          buffer: 'sha',
          suggIdx: 0,
          tzMatches: searchTimeZones('sha', 6),
          fields: [
            { key: 'timeZone', value: 'Asia/Shanghai' },
            { key: 'planPriceUsd', value: '250' },
          ],
        },
      }),
    );
    assert.ok(tzOverlayOut.includes('Asia/Shanghai'));
    for (const line of tzOverlayOut.trimEnd().split('\n')) {
      assert.ok(displayWidth(line) <= 116, `Overlay overflow: dw=${displayWidth(line)} | ${line}`);
    }

    // Real CLI bootstrap smoke test (catches circular top-level await & broken bin/cli.mjs wiring!)
    const { execFileSync } = await import('node:child_process');
    const cliPath = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'bin', 'cli.mjs');
    const res = execFileSync(process.execPath, [cliPath, 'stats', '--static', '--json', '--cli-only'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const parsed = JSON.parse(res);
    assert.equal(typeof parsed.conversationCount, 'number');
    // Import stats-tui.mjs alongside stats.mjs to assert zero circular evaluation deadlock
    const tuiMod = await import('../src/stats-tui.mjs');
    assert.equal(typeof tuiMod.runInteractiveStats, 'function');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
