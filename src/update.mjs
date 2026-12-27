#!/usr/bin/env node
// Opt-in CLI updater for future releases.
// Zero network imports in runtime code: delegates registry checks & installs strictly to the user's
// own `npm` / `npx` (or `git` for local clones) ONLY when explicitly invoked via `antigravity-statusline update`.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_AGY_DIR } from './config.mjs';

const SRC_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SRC_DIR, '..');
const SETTINGS_FILE = path.join(DEFAULT_AGY_DIR, 'settings.json');
const MIRROR_DIR = path.join(DEFAULT_AGY_DIR, 'antigravity-statusline');

/**
 * Compares two SemVer strings (`a` vs `b`). Returns -1, 0, or 1.
 */
export function compareSemver(a, b) {
  const parse = (v) => {
    const clean = String(v || '').trim().replace(/^v/i, '');
    const m = clean.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
    if (!m) return null;
    return {
      major: Number(m[1]),
      minor: Number(m[2]),
      patch: Number(m[3]),
      pre: m[4] || '',
    };
  };
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return 0;
  for (const k of ['major', 'minor', 'patch']) {
    if (pa[k] !== pb[k]) return pa[k] < pb[k] ? -1 : 1;
  }
  if (pa.pre === pb.pre) return 0;
  if (!pa.pre) return 1; // stable > prerelease
  if (!pb.pre) return -1;
  return pa.pre < pb.pre ? -1 : 1;
}

export function readPackageVersion(pkgDir = ROOT_DIR) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
    return typeof pkg.version === 'string' && pkg.version.trim() ? pkg.version.trim() : null;
  } catch {
    return null;
  }
}

export function readSettingsHookDir(settingsFile = SETTINGS_FILE) {
  try {
    const settings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    const cmd = settings?.statusLine?.command || '';
    const m = cmd.match(/node\s+(?:"([^"]+)"|(\S+))/i);
    const scriptPath = m?.[1] || m?.[2] || '';
    if (!scriptPath) return null;
    const srcDir = path.dirname(path.resolve(scriptPath));
    return path.resolve(srcDir, '..');
  } catch {
    return null;
  }
}

/**
 * Resolves how antigravity-statusline is currently installed on this machine.
 * Returns { kind: 'git' | 'mirror' | 'unknown', dir, version }.
 */
export function resolveInstallInfo({ settingsFile = SETTINGS_FILE, mirrorDir = MIRROR_DIR, fallbackDir = ROOT_DIR } = {}) {
  const hookRoot = readSettingsHookDir(settingsFile);
  const candidate = hookRoot || (fs.existsSync(mirrorDir) ? mirrorDir : fallbackDir);
  if (fs.existsSync(path.join(candidate, '.git'))) {
    return { kind: 'git', dir: candidate, version: readPackageVersion(candidate) };
  }
  const normHook = path.resolve(candidate).toLowerCase();
  const normMirror = path.resolve(mirrorDir).toLowerCase();
  if (normHook === normMirror || fs.existsSync(path.join(candidate, 'src', 'statusline.mjs'))) {
    const isMirror = normHook === normMirror;
    return {
      kind: isMirror ? 'mirror' : 'local',
      dir: candidate,
      version: readPackageVersion(candidate) || readPackageVersion(fallbackDir),
    };
  }
  return { kind: 'unknown', dir: fallbackDir, version: readPackageVersion(fallbackDir) };
}

/**
 * Builds an explicit, deterministic shell plan for updating without running anything.
 */
export function buildUpdatePlan(installInfo, targetVersion = 'latest') {
  const isWin = process.platform === 'win32';
  const npmBin = isWin ? 'npm.cmd' : 'npm';
  const npxBin = isWin ? 'npx.cmd' : 'npx';
  const safeVer = /^[0-9A-Za-z._-]+$/.test(String(targetVersion || '')) ? String(targetVersion) : 'latest';

  if (installInfo.kind === 'git') {
    return {
      kind: 'git',
      command: 'git',
      args: ['pull', '--ff-only'],
      cwd: installInfo.dir,
      display: `git -C "${installInfo.dir}" pull --ff-only`,
    };
  }

  return {
    kind: installInfo.kind,
    command: npxBin,
    args: ['--yes', `antigravity-statusline@${safeVer}`, 'config', '--sync-runtime'],
    cwd: process.cwd(),
    npmBin,
    display: `npx --yes antigravity-statusline@${safeVer} config --sync-runtime`,
  };
}

function queryLatestNpmVersion() {
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const res = spawnSync(npmBin, ['view', 'antigravity-statusline', 'version'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: 15_000,
  });
  if (res.status !== 0) return null;
  const ver = (res.stdout || '').trim().split(/\r?\n/).pop()?.trim() || '';
  return /^\d+\.\d+\.\d+/.test(ver) ? ver : null;
}

function printHelp() {
  console.log(`Usage: antigravity-statusline update [options]

Checks or updates your installed antigravity-statusline runtime WITHOUT overwriting statusline.config.json.
Runs strictly on demand (never during statusline redraws).

Options:
  --check             Only check installed vs latest npm version (exit 0)
  --version <ver>     Install a specific version tag (e.g. 0.1.3 or latest)
  --dry-run           Print the exact update command without executing it
  -h, --help          Show this help message`);
}

export function runUpdateCli(argv = process.argv.slice(2)) {
  if (argv.includes('-h') || argv.includes('--help')) {
    printHelp();
    return 0;
  }

  const checkOnly = argv.includes('--check');
  const dryRun = argv.includes('--dry-run');
  let requestedVer = null;
  const verIdx = argv.indexOf('--version');
  if (verIdx !== -1 && argv[verIdx + 1]) {
    requestedVer = argv[verIdx + 1].trim().replace(/^v/i, '');
  }

  const info = resolveInstallInfo();
  const current = info.version || 'unknown';
  console.log(`Install mode : ${info.kind} (${info.dir})`);
  console.log(`Current ver  : ${current}`);

  let target = requestedVer;
  if (!target) {
    const latest = queryLatestNpmVersion();
    if (!latest) {
      console.error('Could not query latest version from npm (offline or npm unavailable).');
      return 1;
    }
    target = latest;
    console.log(`Latest npm   : ${latest}`);
    if (current !== 'unknown' && compareSemver(current, latest) >= 0 && info.kind !== 'git') {
      console.log('Already up to date.');
      return 0;
    }
    if (current !== 'unknown' && compareSemver(current, latest) >= 0 && checkOnly) {
      console.log('Already at or ahead of latest npm release.');
      return 0;
    }
  } else {
    console.log(`Target ver   : ${target}`);
  }

  const plan = buildUpdatePlan(info, target);
  if (checkOnly) {
    console.log(`Update available. Run:\n  ${plan.display}`);
    return 0;
  }

  if (dryRun) {
    console.log(`[dry-run] Would run:\n  ${plan.display}`);
    return 0;
  }

  console.log(`Running: ${plan.display}`);
  const res = spawnSync(plan.command, plan.args, {
    cwd: plan.cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32' && plan.command.endsWith('.cmd'),
  });
  if ((res.status ?? 1) !== 0) {
    console.error('Update failed.');
    return res.status ?? 1;
  }
  console.log('Update complete. Existing statusline.config.json was preserved.');
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  process.exit(runUpdateCli());
}
