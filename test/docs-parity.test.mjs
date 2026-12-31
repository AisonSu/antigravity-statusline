import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { countStaticTests, measureGzipKb } from '../scripts/sync-badges.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

const READMES = [
  ['en', 'README.md', 'English'],
  ['zh', 'README.zh-CN.md', '简体中文'],
  ['zh-TW', 'README.zh-TW.md', '繁體中文'],
  ['ja', 'README.ja.md', '日本語'],
  ['fr', 'README.fr.md', 'Français'],
  ['es', 'README.es.md', 'Español'],
  ['ko', 'README.ko.md', '한국어'],
  ['de', 'README.de.md', 'Deutsch'],
  ['pt-BR', 'README.pt-BR.md', 'Português'],
  ['ru', 'README.ru.md', 'Русский'],
];

const EXPECTED_BENCH = [
  '0.887', '45.4%', '0.659', '20.6%', '7.7%', '1.285',
  '1.123', '31.3%', '0.615', '29.0%', '8.1%', '1.218',
  '0.862', '43.5%', '0.433', '13.3%', '5.1%', '0.997',
  '0.986', '35.7%', '0.914', '31.6%', '4.9%', '1.004',
  '0.612', '68.9%', '0.423', '35.3%', '2.6%', '0.855',
];

const SWITCHER_RE = /\*\*(English|简体中文|繁體中文|日本語|Français|Español|한국어|Deutsch|Português|Русский)\*\*/g;

function slugifyHeading(raw) {
  return raw
    .replace(/`([^`]+)`/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

function countLines(txt) {
  return txt.split(/\r?\n/).filter((l, i, arr) => !(i === arr.length - 1 && l === '')).length;
}

test('docs-parity: all 10 READMEs stay structurally aligned with golden templates and valid links', () => {
  const enTxt = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const expectedLines = countLines(enTxt);
  const expectedH2 = (enTxt.match(/^## /gm) || []).length;
  const expectedDetails = (enTxt.match(/<details>/g) || []).length;

  // Dynamically verify test count & gzip size via scripts/sync-badges.mjs (zero hardcoded constants).
  const actualTestCount = countStaticTests(ROOT);
  const expectedBadge = `${actualTestCount}%2F${actualTestCount}%20passing`;
  const actualGzipKb = measureGzipKb(ROOT);
  const seenGzipBadges = new Set();

  // Verify standalone design doc pairs exist.
  for (const rel of ['docs/DESIGN.md', 'docs/DESIGN.zh-CN.md', 'docs/I18N_LAYOUT.md', 'docs/I18N_LAYOUT.zh-CN.md', 'AGENTS.md']) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required doc: ${rel}`);
  }

  for (const [, file, selfLabel] of READMES) {
    const txt = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.equal(countLines(txt), expectedLines, `${file}: line count drifted from README.md (${expectedLines})`);
    assert.equal((txt.match(/^## /gm) || []).length, expectedH2, `${file}: h2 section count drifted`);
    assert.equal((txt.match(/<details>/g) || []).length, expectedDetails, `${file}: <details> count drifted`);
    assert.ok(txt.includes(expectedBadge), `${file}: missing synced test badge ${expectedBadge} (run npm run sync-badges)`);
    const commentMatch = txt.match(/^npm test\s+#\s*(\d+)/m);
    assert.ok(commentMatch && Number(commentMatch[1]) === actualTestCount, `${file}: npm test comment drifted from ${actualTestCount} (run npm run sync-badges)`);
    const gzipMatch = txt.match(/badge\/gzip-(\d+)%20kB-/);
    assert.ok(gzipMatch, `${file}: missing gzip size badge`);
    const badgeKb = Number(gzipMatch[1]);
    seenGzipBadges.add(badgeKb);
    if (actualGzipKb !== null) {
      assert.ok(Math.abs(badgeKb - actualGzipKb) <= 5, `${file}: gzip badge ${badgeKb} kB drifted >5 kB from actual ${actualGzipKb} kB (run npm run sync-badges)`);
    }
    assert.ok(txt.includes(`**${selfLabel}**`), `${file}: own language label **${selfLabel}** must be bolded`);
    assert.equal((txt.match(SWITCHER_RE) || []).length, 1, `${file}: switcher bar must bold exactly one language`);
    assert.equal(/[\uFF61-\uFF9F]/.test(txt), false, `${file}: half-width katakana is forbidden`);

    for (const metric of EXPECTED_BENCH) {
      assert.ok(txt.includes(metric), `${file}: missing benchmark metric ${metric}`);
    }

    for (const m of txt.matchAll(/(?:src|href)="(\.\/[^"]+)"|\]\((\.\/[^)#]+)(?:#[^)]+)?\)/g)) {
      const rel = m[1] || m[2];
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `${file}: broken relative link ${rel}`);
    }

    const headings = [...txt.matchAll(/^#{2,3}\s+(.+)$/gm)].map((m) => slugifyHeading(m[1]));
    const navLine = txt.split(/\r?\n/).find((l) => l.includes('](#') && l.includes('·')) || '';
    for (const m of navLine.matchAll(/\]\(#([^)]+)\)/g)) {
      assert.ok(headings.includes(m[1]), `${file}: nav anchor #${m[1]} does not match any heading`);
    }
  }
  assert.equal(seenGzipBadges.size, 1, `All 10 READMEs must share the same gzip badge value, got: ${[...seenGzipBadges]}`);
});
