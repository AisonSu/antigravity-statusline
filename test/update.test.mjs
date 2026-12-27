import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildUpdatePlan, compareSemver, resolveInstallInfo } from '../src/update.mjs';

test('update: compareSemver handles standard, v-prefixed, and prerelease versions', () => {
  assert.equal(compareSemver('0.1.2', '0.1.3'), -1);
  assert.equal(compareSemver('v0.2.0', '0.1.9'), 1);
  assert.equal(compareSemver('0.1.3', '0.1.3'), 0);
  assert.equal(compareSemver('0.2.0-beta.1', '0.2.0'), -1);
  assert.equal(compareSemver('0.2.0', '0.2.0-alpha.1'), 1);
});

test('update: resolveInstallInfo detects git clone vs mirrored runtime and builds safe plans', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-upd-'));
  try {
    // 1. Mirrored runtime with package.json version
    const mirror = path.join(tmp, 'antigravity-statusline');
    fs.mkdirSync(path.join(mirror, 'src'), { recursive: true });
    fs.writeFileSync(path.join(mirror, 'src', 'statusline.mjs'), '// runtime\n');
    fs.writeFileSync(path.join(mirror, 'package.json'), JSON.stringify({ version: '0.1.2' }));
    const settingsMirror = path.join(tmp, 'settings-mirror.json');
    fs.writeFileSync(
      settingsMirror,
      JSON.stringify({ statusLine: { command: `node "${path.join(mirror, 'src', 'statusline.mjs')}"` } }),
    );
    const infoMirror = resolveInstallInfo({ settingsFile: settingsMirror, mirrorDir: mirror, fallbackDir: tmp });
    assert.equal(infoMirror.kind, 'mirror');
    assert.equal(infoMirror.version, '0.1.2');

    const mirrorPlan = buildUpdatePlan(infoMirror, '0.1.3');
    assert.deepEqual(mirrorPlan.args, ['--yes', 'antigravity-statusline@0.1.3', 'config', '--sync-runtime']);

    // 2. Git clone
    const repo = path.join(tmp, 'repo');
    fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
    fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'src', 'statusline.mjs'), '// repo\n');
    fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ version: '0.1.3' }));
    const settingsRepo = path.join(tmp, 'settings-repo.json');
    fs.writeFileSync(
      settingsRepo,
      JSON.stringify({ statusLine: { command: `node "${path.join(repo, 'src', 'statusline.mjs')}"` } }),
    );
    const infoRepo = resolveInstallInfo({ settingsFile: settingsRepo, mirrorDir: mirror, fallbackDir: tmp });
    assert.equal(infoRepo.kind, 'git');
    assert.equal(infoRepo.version, '0.1.3');

    const gitPlan = buildUpdatePlan(infoRepo, 'latest');
    assert.equal(gitPlan.command, 'git');
    assert.deepEqual(gitPlan.args, ['pull', '--ff-only']);
    assert.equal(gitPlan.cwd, repo);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
