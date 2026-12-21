import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_VCS_CACHE_FILE = path.join(
  os.homedir(),
  '.gemini',
  'antigravity-cli',
  'statusline-vcs-cache.json',
);

// Zero-subprocess VCS detector supporting Git (including worktrees), Jujutsu (jj), and Mercurial (hg).
export function detectVcsInfo(startDir, hintType = '') {
  if (!startDir) return { type: '', branch: '', root: '', isWorktree: false };
  let dir = path.resolve(startDir);

  for (let depth = 0; depth < 8; depth++) {
    // 1. Jujutsu (.jj)
    if (!hintType || hintType === 'jj') {
      const jjDir = path.join(dir, '.jj');
      try {
        if (fs.statSync(jjDir).isDirectory()) {
          const gitInfo = readGitHead(dir);
          return {
            type: 'jj',
            branch: gitInfo.branch ? `jj:${gitInfo.branch}` : 'jj',
            root: dir,
            isWorktree: gitInfo.isWorktree,
          };
        }
      } catch {
        // Continue
      }
    }

    // 2. Git (.git directory or worktree file)
    if (!hintType || hintType === 'git') {
      const gitInfo = readGitHead(dir);
      if (gitInfo.branch) {
        return { type: 'git', branch: gitInfo.branch, root: dir, isWorktree: gitInfo.isWorktree };
      }
    }

    // 3. Mercurial (.hg/branch)
    if (!hintType || hintType === 'hg') {
      const hgDir = path.join(dir, '.hg');
      try {
        if (fs.statSync(hgDir).isDirectory()) {
          let branch = 'default';
          try {
            const b = fs.readFileSync(path.join(hgDir, 'branch'), 'utf8').trim();
            if (b) branch = b;
          } catch {
            // Default hg branch
          }
          return { type: 'hg', branch, root: dir, isWorktree: false };
        }
      } catch {
        // Continue
      }
    }

    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  return { type: hintType || '', branch: '', root: '', isWorktree: false };
}

function readGitHead(dir) {
  const dotGit = path.join(dir, '.git');
  try {
    const stat = fs.statSync(dotGit);
    let headPath = '';
    let isWorktree = false;
    if (stat.isDirectory()) {
      headPath = path.join(dotGit, 'HEAD');
    } else if (stat.isFile()) {
      const content = fs.readFileSync(dotGit, 'utf8').trim();
      const match = content.match(/^gitdir:\s*(.+)$/i);
      if (match) {
        const gitDir = path.resolve(dir, match[1].trim());
        headPath = path.join(gitDir, 'HEAD');
        isWorktree = /[/\\]worktrees[/\\]/i.test(gitDir);
      }
    }
    if (headPath) {
      const head = fs.readFileSync(headPath, 'utf8').trim();
      const branch = head.startsWith('ref: ') ? head.slice(5).replace(/^refs\/heads\//, '') : head.slice(0, 7);
      return { branch, isWorktree };
    }
  } catch {
    return { branch: '', isWorktree: false };
  }
  return { branch: '', isWorktree: false };
}

function loadVcsCache(cacheFile) {
  try {
    const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveVcsCache(cacheFile, cache) {
  const entries = Object.entries(cache);
  if (entries.length > 20) {
    entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
    cache = Object.fromEntries(entries.slice(0, 20));
  }
  const tmp = `${cacheFile}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(cache), 'utf8');
    fs.renameSync(tmp, cacheFile);
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // Non-fatal
    }
  }
}

/**
 * TTL-cached non-blocking Git dirty / ahead-behind status (refreshes at most every ttlSec,
 * with a strict 250ms timeout so it never stalls 300ms statusline repaints).
 */
export function detectGitDirtyStatus(repoRoot, nowMs = Date.now(), ttlSec = 10, cacheFile = DEFAULT_VCS_CACHE_FILE) {
  if (!repoRoot) return null;
  const cache = loadVcsCache(cacheFile);
  const hit = cache[repoRoot];
  if (hit && nowMs - (hit.ts || 0) < ttlSec * 1000) {
    return hit.status || null;
  }

  let status = { dirty: false, modified: 0, untracked: 0, ahead: 0, behind: 0 };
  try {
    const out = execFileSync(
      'git',
      [
        '-c',
        'protocol.allow=never',
        '-c',
        'core.fsmonitor=false',
        '--no-optional-locks',
        'status',
        '--porcelain=v1',
        '--branch',
        '--untracked-files=normal',
      ],
      {
        cwd: repoRoot,
        encoding: 'utf8',
        timeout: 250,
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      },
    );
    const lines = out.split(/\r?\n/);
    for (const line of lines) {
      if (!line) continue;
      if (line.startsWith('## ')) {
        const aheadM = line.match(/ahead (\d+)/);
        const behindM = line.match(/behind (\d+)/);
        if (aheadM) status.ahead = Number(aheadM[1]) || 0;
        if (behindM) status.behind = Number(behindM[1]) || 0;
      } else if (line.startsWith('?? ')) {
        status.untracked += 1;
        status.dirty = true;
      } else {
        status.modified += 1;
        status.dirty = true;
      }
    }
  } catch {
    return hit?.status || null;
  }

  cache[repoRoot] = { ts: nowMs, status };
  saveVcsCache(cacheFile, cache);
  return status;
}
