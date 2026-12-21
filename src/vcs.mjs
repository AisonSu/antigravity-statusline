import fs from 'node:fs';
import path from 'node:path';

// Zero-subprocess VCS detector supporting Git (including worktrees), Jujutsu (jj), and Mercurial (hg).
export function detectVcsInfo(startDir, hintType = '') {
  if (!startDir) return { type: '', branch: '' };
  let dir = path.resolve(startDir);

  for (let depth = 0; depth < 8; depth++) {
    // 1. Jujutsu (.jj)
    if (!hintType || hintType === 'jj') {
      const jjDir = path.join(dir, '.jj');
      try {
        if (fs.statSync(jjDir).isDirectory()) {
          // Check if colocated git repo has a branch, else label jj
          const gitHead = readGitHead(dir);
          return { type: 'jj', branch: gitHead ? `jj:${gitHead}` : 'jj' };
        }
      } catch {
        // Continue
      }
    }

    // 2. Git (.git directory or worktree file)
    if (!hintType || hintType === 'git') {
      const gitBranch = readGitHead(dir);
      if (gitBranch) {
        return { type: 'git', branch: gitBranch };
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
          return { type: 'hg', branch };
        }
      } catch {
        // Continue
      }
    }

    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  return { type: hintType || '', branch: '' };
}

function readGitHead(dir) {
  const dotGit = path.join(dir, '.git');
  try {
    const stat = fs.statSync(dotGit);
    let headPath = '';
    if (stat.isDirectory()) {
      headPath = path.join(dotGit, 'HEAD');
    } else if (stat.isFile()) {
      const content = fs.readFileSync(dotGit, 'utf8').trim();
      const match = content.match(/^gitdir:\s*(.+)$/i);
      if (match) {
        const gitDir = path.resolve(dir, match[1].trim());
        headPath = path.join(gitDir, 'HEAD');
      }
    }
    if (headPath) {
      const head = fs.readFileSync(headPath, 'utf8').trim();
      if (head.startsWith('ref: ')) {
        return head.slice(5).replace(/^refs\/heads\//, '');
      }
      return head.slice(0, 7);
    }
  } catch {
    return '';
  }
  return '';
}
