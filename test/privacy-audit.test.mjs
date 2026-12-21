import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

function collectRuntimeFiles() {
  const files = [];
  for (const dir of ['src', 'bin']) {
    const fullDir = path.join(ROOT, dir);
    for (const f of fs.readdirSync(fullDir)) {
      if (f.endsWith('.mjs') || f.endsWith('.js')) {
        files.push(path.join(fullDir, f));
      }
    }
  }
  return files;
}

test('privacy-audit: runtime has zero network modules, zero network calls, zero runtime deps, and safe git flags', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(Object.keys(pkg.dependencies || {}).length, 0, 'Must have 0 runtime npm dependencies');

  const forbiddenPatterns = [
    { name: 'Node network module import', re: /from\s+['"](?:node:)?(?:http|https|http2|net|tls|dns|dgram)['"]/ },
    { name: 'Global fetch/WebSocket/XHR', re: /\b(?:fetch|WebSocket|XMLHttpRequest)\s*\(/ },
    { name: 'Shell network binary', re: /\b(?:curl|wget|Invoke-WebRequest|Invoke-RestMethod)\b/i },
    { name: 'Sensitive credential path access', re: /(?:\.ssh|\.aws|\.npmrc|id_rsa|id_ed25519|\.kube|['"`][^'"`\n]*\/\.env\b|['"`]\.env\b)/ },
  ];

  for (const filePath of collectRuntimeFiles()) {
    const rel = path.relative(ROOT, filePath);
    const src = fs.readFileSync(filePath, 'utf8');
    for (const rule of forbiddenPatterns) {
      assert.equal(rule.re.test(src), false, `Forbidden ${rule.name} detected in ${rel}`);
    }
  }

  // Ensure git status in vcs.mjs explicitly blocks network protocols, fsmonitor hooks, and index locks
  const vcsSrc = fs.readFileSync(path.join(ROOT, 'src', 'vcs.mjs'), 'utf8');
  assert.ok(vcsSrc.includes('protocol.allow=never'), 'vcs.mjs must enforce -c protocol.allow=never');
  assert.ok(vcsSrc.includes('core.fsmonitor=false'), 'vcs.mjs must enforce -c core.fsmonitor=false');
  assert.ok(vcsSrc.includes('--no-optional-locks'), 'vcs.mjs must enforce --no-optional-locks');
});
