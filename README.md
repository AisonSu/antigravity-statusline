<div align="center">

<img src="./assets/banner.svg" alt="agy-statusline — Zero-Dependency Adaptive HUD & First-Principles Quota Engine for Google Antigravity CLI" width="100%" />

<br />

[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-00c7b7?style=flat-square)](./package.json)
[![Tests](https://img.shields.io/badge/tests-17%2F17%20passing-22c55e?style=flat-square)](./test)
[![Themes](https://img.shields.io/badge/themes-7%20built--in-8b5cf6?style=flat-square)](#presets-themes--visual-styles)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-e11d48?style=flat-square)](./LICENSE)

**English** | [简体中文](./README.zh-CN.md)

[Adaptive Width Engine](#zero-jitter-6-tier-adaptive-width-engine) · [First-Principles Quota Engine](#first-principles-quota-rate-engine-l3) · [30-Day Benchmarks](#30-day-real-world-benchmarks-13805-calls) · [Deep Telemetry](#antigravity-native-deep-telemetry--dynamic-title) · [Bilingual TUI & Layout Designer](#zero-dependency-bilingual-tui--visual-multi-row-layout-designer) · [Design Deep Dive](./docs/DESIGN.md)

</div>

---

`agy-statusline` is a **zero-dependency terminal awareness HUD, first-principles quota rate engine, dynamic tab title suite, and live interactive TUI configurator** engineered natively for **Google Antigravity CLI (`agy`)**.

Most CLI status lines break on split panes, jitter every 300ms, and flash fake red alarms the moment you sleep overnight or spawn a `/swarm`. `agy-statusline` solves all three from first principles — with **0 external npm dependencies**, **`< 1ms` disk-direct VCS reads**, and **100% native Windows / macOS / Linux support**.

---

## Zero-Jitter 6-Tier Adaptive Width Engine

Resize your terminal, open a narrow VS Code / tmux split, or switch between Chinese and English — the status bar **never wraps awkwardly, never clips critical telemetry, and never jitters horizontally**.

<p align="center">
  <img src="./assets/adaptive-width.svg" alt="6-Tier Progressive Responsive Width Adaptation Demo" width="100%" />
</p>

### How It Outperforms Fixed-String Statuslines

- **6-Tier Progressive Single-Line Cascade** — Instead of crudely truncating strings from the right (cutting off your quota!), the engine measures exact rendered width and smoothly steps down through 6 lossless compaction tiers before switching to a symmetric 2-row flex HUD:

| Tier | Trigger | Layout Adaptation |
| :---: | :--- | :--- |
| **T1** | Wide terminal | Full model (`Gemini 4 Neon (High)`), 8-cell bar, full durations (`2h36m`), flex-justified left & right |
| **T2** | Medium-wide | 6-cell bar, compact durations (`2.6h`, `3.3d`), compact badges (`c95%`, `S3`, `A2`), VCS capped at 30 cols |
| **T3** | Standard pane | Short model name (`Neon (High)`), 6-cell bar, VCS capped at 26 cols |
| **T4** | Tight pane | Tiny model (`Neon(H)`), 6-cell bar, VCS capped at 24 cols |
| **T5** | Narrow pane | 4-cell bar, compact ETA suffix dropped, VCS capped at 20 cols |
| **T6** | Ultra-tight 1-line | Progress bar hidden (keeps exact `189/788K 24%`), VCS capped at 16 cols |
| **2-Row** | Split pane (`< ~96 col`) | Auto-folds into a **balanced 2-row telemetry cockpit**: Row 1 = Identity + VCS/Swarm, Row 2 = Context/Cache + Quota/Cost |

- **0px Horizontal Jitter (Fixed-Width State Lock)** — `agy` repaints up to every `300ms`. Variable-length labels like `READY` → `WORKING` → `TOOL` make the entire bar shake left and right. We lock every state badge to an identical visual width (`● READY` / `● WORK ` / `● TOOL ` / `● THINK` / `● ALLOW` / `● ERROR` = 5 cols; Chinese `待命` / `运行` / `工具` / `确认` = 4 cols) and anchor transient badges (`sub`, `art`, `queued`) to the right edge.
- **Exact CJK, Emoji & ANSI Width Math** — Custom zero-dependency `visWidth()` strips ANSI CSI sequences and accounts for East Asian Wide characters & Emoji graphemes, eliminating off-by-one terminal line wraps.

---

## First-Principles Quota Rate Engine (L3)

Naive CLI status lines compute `used / elapsed` (linear division) or a short sliding average. On real AI coding agents, that breaks catastrophically — showing **`~10h left` in bright red on a 7-day quota** just because you had one intense morning, or exploding 5× after a single cold-cache resume.

<p align="center">
  <img src="./assets/quota-engine.svg" alt="First-Principles Quota Rate Engine — 3 Modes & 30-Day Backtest" width="100%" />
</p>

### 6 Real-World Agent Scenarios Solved Out of the Box

| Real-World Scenario | Why Naive L1–L2 Tools Fail | `agy-statusline` (L3) Solution |
| :--- | :--- | :--- |
| **Overnight sleep, lunch & weekends** | Extrapolates active burst speed across 24h → fake red weekly alarms | Strictly separates active-time `5h` modeling from calendar-time `7d` **24h/7d circadian NHPP** with circular `[0.2, 0.6, 0.2]` smoothing + Dirichlet prior |
| **Multi-window & `/swarm` concurrency** | Treats 4 parallel agents as 1× normal speed → under/over-predicts wildly | Cross-process **heartbeat registry** (`K_eff = active_windows + running_subagents`) with sublinear $K_{\text{eff}}^{0.65}$ normalization |
| **Autonomous `/goal` runs** | Assumes human breaks even when the agent is running non-stop | Detects sustained `>= 20m` autonomous continuity and shifts `5h` conditional integral toward continuous burn |
| **700K cold-cache resume spike** | One cache-miss turn blows up EWMA rate by 5× for an hour | **Stateful cache-miss damper**: absorbs a single lump-sum miss (`>= 80K` ctx) via tight Huber clamping, yet lifts damping immediately on consecutive misses |
| **Model switching & `/compact`** | Model changes bias global speed; `/compact` sawtooth causes artificial swings | **Drift-free per-model cost ratio table** (no self-amplifying feedback); ignores local `/compact` troughs so global quota pace stays consistent across windows |
| **Crunch sprint ↔ quiet week shifts** | Static 14-day averages lag for days after your workload changes | **24h bidirectional CUSUM changepoint detector** + **48h Online Hedge** adaptive blending across short/medium/long experts |

> Deep mathematical derivation, failure modes, and honest uncertainty boundaries: read the full engineering write-up in [`docs/DESIGN.md`](./docs/DESIGN.md).

---

## 30-Day Real-World Benchmarks (13,805 Calls)

Source-verified head-to-head backtest against popular L1–L2+ CLI quota tools on **30 days of real `agy` transcripts** (reproducible on your own local logs via `npm run benchmark`, or with `node benchmarks/benchmark.mjs --synthetic`):

| Tool / Algorithm (Depth) | Calibrated `5h` MALE ↓ | Calibrated `5h` 2x Acc ↑ | Tight `5h` Warn F1 ↑ | Tight `5h` FPR ↓ | Tight `7d` MALE ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `ccusage` / `cc-statusline` / `claude-pace` (L1) | 0.867 | 46.7% | 20.6% | 7.9% | 1.285 |
| `sirmalloc/ccstatusline` (L1+) | 1.097 | 32.3% | 29.4% | 8.2% | 1.218 |
| `Magpie` OLS (L2) | 0.848 | 44.7% | 13.3% | 5.2% | 0.997 |
| `Claude-Code-Usage-Monitor` 1h rolling (L2+) | 0.959 | 36.7% | 31.6% | 5.0% | 1.004 |
| **`agy-statusline` (Ours, L3)** | **0.585** | **70.9%** | **35.3%** | **2.7%** | **0.953** |

- **+24.2 percentage points** higher `5h` within-2× accuracy than the best L1–L2+ competitor (`70.9%` vs `46.7%`).
- **Lowest false-alarm rate (`2.7%` FPR)** — cutting noisy panic alerts by **46%–67%**.

---

## Antigravity-Native Deep Telemetry & Dynamic Title

Everything `agy` knows, surfaced cleanly without sluggish shell forks:

- **🔥 Prompt Cache Health Monitor** — Displays live cache hit ratio (`cache 95%`) and flashes red **`COLD!`** when large-context cache misses spike so you spot silent 5×–10× quota burns immediately.
- **💰 Local API-Equivalent Cost & Today/30d Rollups (`~$24.5 (day $68·30d $1.5K)`)** — Uses native `data.cost` when available, and automatically falls back to an **incremental byte-offset-cached transcript estimator** on Pro/Ultra subscriptions where `agy` omits `data.cost` (`< 2ms` warm reads), with configurable `session` / `session+today` / `all` rollups.
- **📊 Compaction-Aligned Context Bar** — Reflects the **true auto-compaction ceiling** (automatically honoring `AGY_CLI_AUTO_COMPACT_OVERRIDE`), never misleading you with raw model capacity.
- **🌿 Fast Multi-VCS + TTL-Cached Git Dirty (`< 1ms` hot path)** — Reads **Git (including worktrees `wt`)**, **Jujutsu (`jj`)**, and **Mercurial (`hg`)** straight from disk, with optional 10s TTL-cached dirty/ahead-behind indicators (`main*↑1`) and `name` / `parent/name` path styles.
- **🧩 Full Agent & Session Observability (18 Built-In Widgets)** — Live tool activity (`edit×6·run×4`), session duration (`⏱42m`), clock (`18:52`), Swarm/Subagent roles (`sub:3(research,test)`), Vim mode (`NOR`/`INS`/`VIS`), Sandbox badge, Artifact count (`art:2`), Custom Agent (`@name`), Queued inputs (`Q:1`), inline static text (`text:PROD`), and **TTL-cached Custom Shell Widgets**.
- **🪟 Dynamic Terminal Tab Title** — Template-driven titles (`{icon} {dir} ({ctx}) · {title}`) with colored Emoji state indicators (`🟢` idle · `⚡` working · `🔧` tool · `⚠️` confirm · `❌` error) so you can monitor 5 tabs from the taskbar at a glance.

---

## Zero-Dependency Bilingual TUI & Visual Multi-Row Layout Designer

Run `npm run config` (or `npx agy-statusline`) in any terminal — live-preview both the status bar and tab title in real time, in **English or Chinese**, with zero React/Ink bloat:

- **Visual 1–3 Row Layout Designer (`[v]` in TUI)**: Reorder widgets (`[`/`]`), flip Left ↔ Right (`←/→`/`Tab`), move widgets across **Row 1 / Row 2 / Row 3** (`1`/`2`/`3`), add/remove widgets (`a`/`d`), and still get **automatic 6-tier adaptive width compaction on every custom row**!
- **Per-Widget TrueColor Overrides (`[c]` in TUI)**: Override any individual widget with semantic theme tokens or 24-bit `#RRGGBB` hex colors, plus `globalBold`, `costScope`, and `vcsPathStyle` options.
- **Self-Diagnostics (`npm run doctor` / `agy-statusline doctor`)**: Verifies Node version, `settings.json` wiring, Windows `cmd /c` quote safety, `usageIndicators`, `AGY_CLI_AUTO_COMPACT_OVERRIDE`, TrueColor support, and live render latency.

```text
  agy-statusline · Interactive Configurator  (0-dependency live TUI)
  ────────────────────────────────────────────────────────────────────────────
  Preview Scene [p]: Swarm + Vim + Artifacts (126 col)   Tab Title: 🔧 agy-statusline · Refactor auth middleware
  ┌────────────────────────────────────────────────────────────────────────────┐
    ● TOOL  · Neon(H) · plan · NOR · sbx · agy-statusline(main)  ━━━─── 310/795K 39% │ c94% · 5h 62%(3.3h·24%/h) · 7d 48%(4d·16%/d) · S3 · A2
  └────────────────────────────────────────────────────────────────────────────┘

  ▸ Preset           clean (clean | minimal | powerline | capsule | hud-2line)
    Theme            tokyo-night — Tokyo Night (TrueColor)
    Progress Bar     line (line | block | pill | braille | dots | none)
    Separator        dot (dot | pipe | slash | powerline | space)
    Style Mode       plain (plain | powerline | capsule)
    Layout           auto (auto | two-line)
    Quota Mode       rate (rate | eta | hybrid | off)
    Language         en (zh | en)
    Title Template   default → {icon} {dir} · {title}
    Widgets...       Press Enter / w to toggle 15 widgets

  [↑/↓] Move  [←/→/Space] Change  [w] Widgets  [p] Scene  [s] Save & Install  [r] Reset  [q] Quit
```

---

## Presets, Themes & Visual Styles

- **5 Built-In Presets**:
  - `clean` *(default)* — Balanced 1-line flex HUD, `line` bar, `dot` separators
  - `minimal` — Ultra-clean monochrome essentials (`state`, `model`, `vcs`, `context`, `quota`, no bar)
  - `powerline` — Nerd-Font Powerline arrows (`` / ``) with themed background pills
  - `capsule` — Bracketed HUD pills (`[● READY]`) with high-precision **Braille** bars (`⣿⣶⣀⠀`)
  - `hud-2line` — Dedicated symmetric 2-row telemetry cockpit (Row 1: Identity & VCS; Row 2: Context, Cache, Quota & Cost)
- **7 Built-In Themes**: `ansi` *(16-color native)* · `colorblind` *(Okabe-Ito colorblind-safe TrueColor)* · `tokyo-night` · `catppuccin` *(Mocha)* · `gruvbox` · `nord` · `monochrome`
- **6 Progress Bars**: `line` (`━━━───`) · `block` (`███░░░`) · `pill` (`▰▰▰▱▱▱`) · `braille` (`⣿⣶⣀⠀`) · `dots` (`●●●○○○`) · `none`
- **5 Separators**: `dot` (`·`) · `pipe` (`│`) · `slash` (`/`) · `powerline` (``) · `space`

---

## Quick Start

Requires **Node.js >= 18** (`0` dependencies, no `npm install` needed).

```bash
git clone https://github.com/<your-username>/agy-statusline.git
cd agy-statusline

# Launch interactive live-preview configurator & visual layout designer
npm run config
# (or unified CLI: node bin/cli.mjs / npx agy-statusline)

# Run environment & render latency diagnostics
npm run doctor

# Or install & configure non-interactively via CLI flags
node src/setup.mjs --preset clean --theme colorblind --mode rate --lang en
node src/setup.mjs --preset hud-2line --theme tokyo-night --mode hybrid --cost-scope all
node src/setup.mjs --preset powerline --bar pill --vcs-path parent --title-template telemetry

# Export / import config or uninstall cleanly
node src/setup.mjs --export my-hud.json
node src/setup.mjs --import my-hud.json
node src/setup.mjs --uninstall

# Preview all presets, bars & TUI frame / run unit tests & benchmarks
npm run preview
npm test
npm run benchmark
```

### Custom Widgets & Config File

Stored at `~/.gemini/antigravity-cli/statusline.config.json`. Add static badges or TTL-cached shell commands (never blocks 300ms repaints):

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "barStyle": "line",
  "separator": "dot",
  "quotaMode": "hybrid",
  "language": "en",
  "titleTemplate": "{icon} {dir} ({ctx}) · {title}",
  "customWidgets": [
    { "label": "node", "command": "node -v", "ttlSec": 300, "color": "ok" }
  ]
}
```

---

## License (`LicenseRef-MITNC-1.0-Strict`)

This project is licensed under the **[MIT + NO CLAUDE STRICT License (MITNC-1.0-Strict)](./LICENSE)** — built on [`the-shop/mitnc`](https://github.com/the-shop/mitnc) with community strict hardening clauses (no user-directed Claude Code carve-out, no third-party cloud/IDE router pass-through, no indirect-benefit/laundering, plus [`CLAUDE.md`](./CLAUDE.md) agent access-denial notice).

- ✅ **Allowed**: Free personal, academic, and commercial use for everyone **outside** the excluded ecosystem under MIT terms (with notice & flow-down preserved).
- ❌ **Strictly Excluded**: **Anthropic, PBC**, **Claude / Claude Code** (direct or via Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot, etc.), any Claude ecosystem tools, and any user, team, or company using Claude / Claude Code.
- ⚠️ **Reserved Rights**: The copyright holder expressly reserves the right to extend this exclusion and revoke rights for any other company engaging in comparable conduct.
