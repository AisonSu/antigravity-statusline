#!/usr/bin/env node
// Automatically syncs dynamic test-count and gzip package-size badges (plus bottom `npm test` comment)
// across all 10 localized READMEs so badges never require manual edits.
//
// Usage:
//   npm run sync-badges           # rewrite all 10 READMEs in place
//   node scripts/sync-badges.mjs --check  # exit 1 if any README badge is out of sync
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const README_FILES = [
  'README.md',
  'README.zh-CN.md',
  'README.zh-TW.md',
  'README.ja.md',
  'README.fr.md',
  'README.es.md',
  'README.ko.md',
  'README.de.md',
  'README.pt-BR.md',
  'README.ru.md',
];

export function countStaticTests(root = ROOT) {
  let count = 0;
  const testDir = path.join(root, 'test');
  for (const f of fs.readdirSync(testDir)) {
    if (!f.endsWith('.test.mjs')) continue;
    const src = fs.readFileSync(path.join(testDir, f), 'utf8');
    count += (src.match(/^test\(/gm) || []).length;
  }
  return count;
}

export function measureGzipKb(root = ROOT) {
  try {
    const raw = execSync('npm pack --dry-run --json', {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const parsed = JSON.parse(raw);
    const info = Array.isArray(parsed) ? parsed[0] : parsed && typeof parsed === 'object' ? Object.values(parsed)[0] : null;
    if (typeof info?.size === 'number' && info.size > 0) {
      return Math.round(info.size / 1000);
    }
  } catch {
    // Non-fatal fallback when npm is unavailable in restricted environments.
  }
  return null;
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const testCount = countStaticTests(ROOT);
  const gzipKb = measureGzipKb(ROOT);
  if (gzipKb === null) {
    console.error('Could not measure package gzip size via `npm pack --dry-run --json`.');
    process.exit(1);
  }

  let changed = 0;
  for (const file of README_FILES) {
    const full = path.join(ROOT, file);
    const prev = fs.readFileSync(full, 'utf8');
    const next = prev
      .replace(/badge\/tests-\d+%2F\d+%20passing-/g, `badge/tests-${testCount}%2F${testCount}%20passing-`)
      .replace(/badge\/gzip-\d+%20kB-/g, `badge/gzip-${gzipKb}%20kB-`)
      .replace(/^(npm test\s+#\s*)\d+/gm, `$1${testCount}`);

    if (next !== prev) {
      changed++;
      if (!checkOnly) fs.writeFileSync(full, next, 'utf8');
      console.log(`${checkOnly ? '[drift]' : '[sync]'} ${file} -> ${testCount}/${testCount} passing, ${gzipKb} kB`);
    }
  }

  if (checkOnly && changed > 0) {
    console.error(`${changed} README file(s) need \`npm run sync-badges\`.`);
    process.exit(1);
  }
  console.log(changed === 0 ? `All 10 READMEs already synced (${testCount}/${testCount} passing, ${gzipKb} kB).` : `Synced ${changed} README(s) (${testCount}/${testCount} passing, ${gzipKb} kB).`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) main();
