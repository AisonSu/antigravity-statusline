# Repository Agent & Division-of-Labor Contract

This repository (`antigravity-statusline`) is a zero-dependency, zero-network terminal HUD for Google Antigravity CLI (`agy`). Respect [`CLAUDE.md`](./CLAUDE.md) and [`LICENSE`](./LICENSE) (`LicenseRef-MITNC-1.0-Strict`).

## 1. Hard Invariants (Never Weaken)

- **Zero runtime dependencies & zero network calls**: enforced by `test/privacy-audit.test.mjs` (no `http`/`https`/`net`/`tls`/`dns`/`fetch`/`curl`/`wget`, no credential paths, `vcs.mjs` keeps `protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`).
- **Single-source design docs**:
  - Quota burn-rate algorithm & Event Log: [`docs/DESIGN.md`](./docs/DESIGN.md) / [`docs/DESIGN.zh-CN.md`](./docs/DESIGN.zh-CN.md)
  - Multilingual adaptation & cell-grid typography: [`docs/I18N_LAYOUT.md`](./docs/I18N_LAYOUT.md) / [`docs/I18N_LAYOUT.zh-CN.md`](./docs/I18N_LAYOUT.zh-CN.md)
- **Golden README templates**: `README.md` (EN) and `README.zh-CN.md` (ZH-CN) are the only two primary sources; the other 8 localized READMEs derive 1:1 from them and are locked by `test/docs-parity.test.mjs`.
- **No unrequested releases**: never bump `package.json` version, commit, tag, push, or publish unless explicitly asked.

## 2. Division-of-Labor Protocol

Split work by **coupling**, not by file count:

| Task Class | Examples | Execution Strategy |
| :--- | :--- | :--- |
| **Coupled core (single writer)** | `src/*.mjs`, `bin/cli.mjs`, `package.json`, `test/*.test.mjs`, `README.md`, `README.zh-CN.md` | **Main agent sequentially.** Avoid splitting shared semantics/APIs across workers. |
| **Disjoint leaf fan-out** | `README.<lang>.md` (1 file per worker), independent `examples/themes/*`, `examples/plugins/*` | **Parallel subagents (1 owned shard per worker).** Use full-quality model for native technical prose. |
| **Independent critique** | Native-speaker `i18n.mjs` review, algorithm math review, privacy/security audit | **Read-only subagent.** Returns concise patch suggestions; never edits files directly. |
| **Deterministic gate** | Structural parity, rendering matrix, tests, doctor, `git status` | **Main agent.** Never accept unverified worker output on trust. |

## 3. Isolation Decision Rule

- **`inherit` workspace + strictly disjoint write-sets** (default for leaf fan-out): use when `WriteSet(i) ∩ WriteSet(j) = ∅` AND workers run **no** `git`, `npm`, or stateful test commands. Zero copy overhead and works directly against uncommitted golden templates.
- **`branch` / `share` workspace**: use ONLY when 2+ workers may touch overlapping files, run mutating builds/tests/lockfiles, or attempt speculative refactors needing clean rollback.

## 4. Worker Contract Template

Every delegated writer brief must state:
1. Exact owned file path(s) — write permission ends there.
2. Read-only reference source(s) and locked constants/numbers/links.
3. Explicit prohibition on `git`, `npm`, test runs, and unrelated edits.
4. Concise completion report (file path, line count, invariants verified).

## 5. Mandatory Pre-Completion Gate

Before finalizing any change:

```bash
npm test && npm run doctor && git status -s
```
