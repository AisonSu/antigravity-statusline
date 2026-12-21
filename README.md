<div align="center">

<img src="./assets/banner.svg" alt="antigravity-statusline — Zero-Dependency Adaptive Terminal HUD & First-Principles Quota Engine" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-23%2F23%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-70%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

**English** · [简体中文](./README.zh-CN.md)

[Quick Start](#quick-start) · [Visual Gallery](#visual-gallery--dynamic-tab-titles) · [Adaptive Layout](#zero-jitter-6-tier-adaptive-width-engine) · [L3 Quota Engine](#first-principles-quota-rate-engine-l3) · [Live TUI](#bilingual-tui--visual-multi-row-layout-designer) · [Telemetry](#antigravity-native-telemetry-18-widgets) · [Plugins & SDK](#extensibility-plugins-json-themes--headless-json) · [Design Deep Dive](./docs/DESIGN.md)

</div>

---

> **A zero-dependency terminal observability HUD, 6-tier adaptive layout engine, bilingual live-preview TUI, dynamic tab title suite, and L3 first-principles quota rate engine — engineered natively for Google Antigravity CLI (`agy`).**

### Quick Start

```bash
npx antigravity-statusline
```

Running via `npx` launches the **live interactive configurator** and automatically mirrors the tiny runtime (`~45 kB`, `0` dependencies) into `~/.gemini/antigravity-cli/antigravity-statusline/` — so every 300ms `agy` redraw runs pure `node` in **`< 5 ms` render time** with **zero `npx` startup lag** and **zero broken cache paths**.

---

## Why `antigravity-statusline`?

| Dimension | `antigravity-hud` / `agy-powerline` / `weby-homelab` | Typical L1–L2 Scripts | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **Quota Intelligence** | Static timers or L1 linear pace markers | Naive `used / elapsed` or 5m OLS (lags `5h` sprints & tight `7d`) | **L3 First-Principles Engine ($\Phi$-Reg)** (`#1` lowest log error across all `5h` & `7d` regimes + `#1` cold start) |
| **Responsive Width** | Fixed multi-line or basic collapse | Overflows / wraps awkwardly in tmux & VS Code split panes | **6-tier progressive compaction + auto 2-row flex HUD**, exact CJK/Emoji math, **0px horizontal jitter** |
| **Interactive TUI** | Powerline themes / config or Bash scripts | Hand-edit shell scripts or heavy React/Ink bundles | **0-dep bilingual DEC-2026 zero-flicker TUI + 1–3 row visual layout designer + `#RRGGBB` colors** |
| **Zero-Network Privacy** | Zero-network local parsing | Often shells out unguarded `git` or network polling | **CI-enforced zero-network & zero-credential audit** (`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`) |
| **Telemetry & Purity** | HUD tallies, Powerline themes, or homelab OS extras | Basic model + git branch | **18 AI-focused widgets + dynamic tab titles**; homelab/infra metrics stay cleanly in **JS plugins / TTL `customWidgets`** |

---

## Visual Gallery & Dynamic Tab Titles

Pick from **5 presets** (`clean`, `minimal`, `powerline`, `capsule`, `hud-2line`), **7 built-in themes** (including **Okabe-Ito colorblind-safe**), **6 progress bars** (`line`, `block`, `pill`, `braille`, `dots`, `none`), and **template-driven dynamic terminal tab titles** that let you spot which of 5 tabs is waiting for tool approval from the taskbar:

<p align="center">
  <img src="./assets/themes-styles.svg" alt="Visual gallery of presets, themes, progress bars, and dynamic tab titles" width="100%" />
</p>

---

## Zero-Jitter 6-Tier Adaptive Width Engine

Resize your terminal freely or work inside a narrow 76-column VS Code / tmux split pane. Instead of blindly clipping from the right (cutting off your quota!), the layout solver negotiates across **6 lossless single-line compaction tiers** before folding seamlessly into a symmetric 2-row telemetry cockpit — and **user-designed custom rows get the exact same per-row protection**.

<p align="center">
  <img src="./assets/adaptive-width.svg" alt="6-tier progressive responsive width adaptation demo" width="100%" />
</p>

- **0px Horizontal Jitter**: Every agent state is locked to an identical column width (`READY` / `WORK ` / `TOOL ` / `THINK` / `CHECK` / `ALLOW` / `ERROR` = 5 cols; Chinese `待命` / `运行` / `工具` / `思考` / `确认` / `报错` = 4 cols), with transient badges anchored to the far right.
- **Exact Unicode Width Engine**: Zero-dependency `displayWidth()` strips ANSI CSI sequences and computes true East Asian Wide + Emoji column widths, eliminating off-by-one line wraps.

<details>
<summary><strong>Inspect the 6-tier progressive compaction cascade (T1 → T6 → Auto 2-Row)</strong></summary>

| Tier | Target Width | Lossless Compaction Rule |
| :---: | :--- | :--- |
| **T1** | Wide (`140+ col`) | Full model (`Gemini 4 Neon (High)`), 8-cell bar, full durations (`2h36m`), flex-justified gap |
| **T2** | Medium-wide | 6-cell bar, compact units (`2.6h`, `3.3d`), compact badges (`c95%`, `S3`, `A2`), VCS ≤ 30 cols |
| **T3** | Standard pane | Short model (`Neon (High)`), 6-cell bar, VCS ≤ 26 cols |
| **T4** | Tight pane | Tiny model (`Neon(H)`), 6-cell bar, VCS ≤ 24 cols |
| **T5** | Narrow pane | 4-cell bar, drops redundant text suffixes, VCS ≤ 20 cols |
| **T6** | Ultra-tight 1-line | Hides bar (retains exact `189/788K 24%`), VCS ≤ 16 cols |
| **2-Row** | Split pane (`< ~96 col`) | Balanced 2-row cockpit: Row 1 = Identity + VCS/Swarm; Row 2 = Context/Cache + Quota/Cost |

</details>

---

## First-Principles Quota Rate Engine (L3)

Naive `used / elapsed` division and short rolling averages collapse on real AI coding agents — flashing **`~10h left` in bright red on a 7-day quota** after one intense morning, or exploding 5× after a single cold-cache resume.

<p align="center">
  <img src="./assets/quota-engine.svg" alt="First-principles quota rate engine modes and 30-day real benchmark" width="100%" />
</p>

### 6 Real-World Agent Scenarios Solved

| Real-World Scenario | Failure Mode of L1–L2 Tools | `antigravity-statusline` (L3) Defense |
| :--- | :--- | :--- |
| **Sleep, meals & weekends** | Extrapolates burst speed across 24h → fake weekly panic | **Time-Uniform Circadian-Time Regression ($\Phi$-Reg)** in biological time + coordinate-exact NHPP (eliminates midnight-reset bias & diurnal aliasing) |
| **Multi-window & `/swarm`** | Ignores background workers or mixes `gemini`/`3p` pools | **Pool-isolated heartbeat registry** (`gemini` vs `3p`) with sublinear $K_{\text{eff}}^{0.65}$ concurrency normalization |
| **Mixed-model windows & `/compact`** | Per-window model/context factors make `Helium` + `Neon` windows contradict each other | Pure **pool-level empirical burn** — identical combined pace across all windows, zero `/compact` sawtooth jitter |
| **Autonomous `/goal` runs** | Assumes human breaks during unattended overnight loops | Detects sustained `≥ 20m` continuous execution and smoothly expands `5h` stay horizon $\tau_{\text{stay}}$ |
| **700K cold-cache resume spike** | One uncached turn blows up EWMA by 5× for an hour | **Cache-miss state machine**: Huber-damps 1st large-context (`≥ 80K`) miss; lifts damping immediately on `≥ 2` consecutive misses |
| **Crunch week ↔ quiet week** | Static averages lag days behind workload shifts | **24h bidirectional CUSUM changepoint detector** + **48h Online Hedge** adaptive blending + sub-second jump guard |

> Full mathematical derivation, failure boundaries, and why we avoid fake minute-level countdowns: **[`docs/DESIGN.md`](./docs/DESIGN.md)**.

<details>
<summary><strong>30-Day Head-to-Head Benchmark Table (14,224 Real Calls — Reproducible via <code>npm run benchmark</code>)</strong></summary>

| Tool / Algorithm (Depth) | Calibrated `5h` MALE ↓ | Calibrated `5h` 2× Acc ↑ | Calibrated `7d` MALE ↓ | Tight `5h` Warn F1 ↑ | Tight `5h` FPR ↓ | Tight `7d` MALE ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` (L0) | — *(static % only)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` (L1) | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` (L1+) | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` OLS (L2) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` 1h rolling (L2+) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline` (Ours, L3)** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **#1 lowest log error across ALL 4 regimes** — beating `Magpie` OLS on both Calibrated `7d` (`0.423` vs `0.433`) and Tight `7d` (`0.855` vs `0.997`), while crushing `5h` (`68.9%` vs `45.4%`, `2.6%` FPR).

</details>

---

## Bilingual TUI & Visual Multi-Row Layout Designer

Run `npx antigravity-statusline` in any terminal — pure Node.js raw-mode TUI using **alternate screen buffer + DEC-2026 synchronized output** for **0% flicker** on Windows Terminal, ConPTY, iTerm2, Kitty, and VS Code:

<p align="center">
  <img src="./assets/tui-designer.svg" alt="Zero-dependency bilingual TUI and visual multi-row layout designer" width="100%" />
</p>

- **Visual 1–3 Row Designer (`v`)**: Reorder widgets (`[`/`]`), move Left ↔ Right (`←/→`/`Tab`), move across Row 1–3 (`1`/`2`/`3`), add/remove (`a`/`d`), and preview every edit live.
- **Per-Widget 24-Bit Colors (`c`)**: Override any single widget with semantic tokens or `#RRGGBB` hex colors.
- **Instant Bilingual Switch**: Flip `Language` (`en` ↔ `zh`) to translate both the status bar and the entire TUI live.

---

## Antigravity-Native Telemetry (18 Widgets)

| Category | Built-In Widgets | Highlights |
| :--- | :--- | :--- |
| **Identity & VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | Fixed-width states; `< 1ms` disk-direct **Git (incl. worktrees `wt`) / Jujutsu (`jj`) / Mercurial (`hg`)** + 10s TTL-cached dirty/upstream (`main*↑1`) |
| **Context & Quota** | `context` · `cache` · `quota` · `cost` | Compaction-aligned context bar (`AGY_CLI_AUTO_COMPACT_OVERRIDE`); **`COLD!`** cache miss alarm; L3 `rate`/`eta`/`hybrid`; **local incremental USD fallback (`~$24.5 (day $68 · 30d $1.5K)`)** even on Pro/Ultra subscriptions |
| **Agent & Custom** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | Live tool counts (`edit×6·run×4`) & elapsed time (`⏱42m`) from incremental transcript reads; Swarm roles (`sub:3(research,test)`); inline `text:PROD` badges & TTL-cached shell widgets |

---

## Extensibility: Plugins, JSON Themes & Headless `--json`

Three ultra-lightweight extension points keep the core fast (`< 5ms`) while unlocking unlimited customization:

<table>
<tr>
<td width="50%" valign="top">

**1. Minimal JS Plugins** *(fault-isolated)*
Drop `*.mjs` into `~/.gemini/antigravity-cli/statusline-plugins/` (see [`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs)):

```js
export default {
  id: 'branch-guard',
  widgets: {
    guard(ctx, { fidelity }) {
      if (ctx.vcs.branch !== 'main') return null;
      return {
        text: fidelity === 'micro' ? '!' : 'MAIN',
        color: 'warn',
        urgency: 'warn',
      };
    },
  },
};
```

</td>
<td width="50%" valign="top">

**2. Custom JSON Themes & Glyphs**
Drop `*.json` into `~/.gemini/antigravity-cli/statusline-themes/` (see [`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json)):

```json
{
  "id": "dracula-pill",
  "extends": "tokyo-night",
  "caps": ["(", ")"],
  "powerlineArrows": ["", ""],
  "customBar": { "fill": "▓", "empty": "░" },
  "fg": { "accent": "#ff79c6", "ok": "#50fa7b" }
}
```

**3. Headless `--json` & SDK Exports**
Reuse our L3 engine in **tmux, Waybar, SketchyBar, or VS Code**:
```bash
agy-payload | npx antigravity-statusline render --json
```
Library exports: `antigravity-statusline/rate-engine`, `/statusline`, `/themes`, `/config`, `/plugins`.

</td>
</tr>
</table>

---

## CLI Commands & Configuration

Requires **Node.js ≥ 18** (`0` runtime dependencies).

| Command | Action |
| :--- | :--- |
| `npx antigravity-statusline` | Launch interactive bilingual TUI & install permanently |
| `npx antigravity-statusline doctor` | Diagnose Node, `settings.json`, Windows `cmd /c` quoting, compaction ceiling & render latency |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | Non-interactive setup via CLI flags |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | Share or restore your complete HUD configuration |
| `npx antigravity-statusline config --uninstall` | Cleanly remove hooks & mirrored runtime |

<details>
<summary><strong>Full <code>~/.gemini/antigravity-cli/statusline.config.json</code> Example & Local Development Commands</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "capsule",
  "quotaMode": "hybrid",
  "language": "en",
  "rows": [
    { "left": ["state", "model", "mode"], "right": ["vcs", "activity", "subagents", "duration"] },
    { "left": ["context", "cache"], "right": ["quota", "cost"] }
  ],
  "widgetColors": { "model": "#ff79c6", "cost": "#ffb86c" },
  "widgetOptions": { "costScope": "session+today", "vcsDirty": true, "vcsPathStyle": "name" },
  "titleTemplate": "{icon} {dir} ({ctx}) · {title}",
  "customWidgets": [
    { "label": "node", "command": "node -v", "ttlSec": 300, "color": "ok" }
  ]
}
```

```bash
git clone https://github.com/AisonSu/antigravity-statusline.git
cd antigravity-statusline
npm run config     # interactive bilingual TUI & layout designer
npm run doctor     # environment & render latency diagnostics
npm test           # 23 unit & zero-network privacy audit tests
npm run benchmark  # reproduce 30-day quota benchmarks (--synthetic supported)
```

</details>

---

## License (`LicenseRef-MITNC-1.0-Strict`)

Licensed under the **[MIT + NO CLAUDE STRICT License (`MITNC-1.0-Strict`)](./LICENSE)** — built on [`the-shop/mitnc`](https://github.com/the-shop/mitnc) with community strict hardening clauses (no user-directed Claude Code carve-out, no third-party cloud/IDE router pass-through, no indirect-benefit/laundering, plus root [`CLAUDE.md`](./CLAUDE.md) access-denial notice).

- ✅ **Permitted**: Free personal, academic, and commercial use for everyone **outside** the excluded ecosystem under MIT terms (notice & flow-down preserved).
- ❌ **Strictly Excluded**: **Anthropic, PBC**, **Claude / Claude Code** (direct or via Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot, or proxies), any Claude ecosystem tools, and any user, team, or company using Claude / Claude Code.
- ⚠️ **Reserved Rights**: The copyright holder expressly reserves the right to extend this exclusion and revoke rights for any other company engaging in comparable conduct.
