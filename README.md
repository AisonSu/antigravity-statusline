<div align="center">

<img src="./assets/banner.svg" alt="antigravity-statusline — Zero-Dependency Adaptive Terminal HUD & Smart Quota Pace Engine" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

**English** · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md) · [Français](./README.fr.md) · [Español](./README.es.md) · [한국어](./README.ko.md) · [Deutsch](./README.de.md) · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[Quick Start](#quick-start) · [Visual Gallery](#visual-gallery--dynamic-tab-titles) · [Adaptive Layout](#zero-jitter-6-tier-adaptive-width-engine) · [Smart Quota Engine](#smart-quota-pace--run-out-engine) · [Live TUI](#bilingual-tui--visual-multi-row-layout-designer) · [Telemetry](#antigravity-native-telemetry-18-widgets) · [Stats Cockpit](#interactive-usage-rhythm--cache-cockpit) · [Plugins & SDK](#extensibility-plugins-json-themes--headless---json) · [Algorithm Deep Dive](./docs/DESIGN.md)

</div>

---

> **A zero-dependency terminal HUD, 6-tier adaptive layout engine, zero-flicker bilingual TUI, dynamic tab title suite, and accurate quota burn-rate engine — built natively for Google Antigravity CLI (`agy`).**

### Quick Start

```bash
npx antigravity-statusline
```

Running via `npx` launches the **live interactive configurator** and automatically mirrors the tiny runtime (`~45 kB`, `0` dependencies) into `~/.gemini/antigravity-cli/antigravity-statusline/` — so every 300ms `agy` redraw runs pure `node` in **`< 5 ms` render time** with **zero `npx` startup lag** and **zero broken cache paths**.

---

## Why `antigravity-statusline`?

| Dimension | `antigravity-hud` / `agy-powerline` / `weby-homelab` | Typical L1–L2 Scripts | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **Quota Forecasting** | Static timers or simple linear pace | Naive `used / elapsed` or 5m linear fit (lags sprints & weekly spikes) | **Sleep-aware, burst-resistant burn-rate engine** (`#1` lowest error across all `5h` & `7d` regimes + `#1` cold start on 14,260 real calls) |
| **Responsive Width** | Fixed multi-line or basic collapse | Overflows / wraps awkwardly in tmux & VS Code split panes | **6-tier adaptive compaction + auto 2-row flex HUD**, exact CJK/Emoji width, **0px horizontal jitter** |
| **Interactive TUI** | Powerline themes / config or Bash scripts | Hand-edit shell scripts or heavy React/Ink bundles | **0-dep bilingual zero-flicker TUI + 1–3 row visual layout designer + `#RRGGBB` colors** |
| **Zero-Network Privacy** | Zero-network local parsing | Often shells out unguarded `git` or network polling | **CI-enforced zero-network & zero-credential audit** (`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`) |
| **Telemetry & Purity** | HUD tallies, Powerline themes, or homelab OS extras | Basic model + git branch | **18 AI-focused widgets + dynamic tab titles**; homelab/infra metrics stay cleanly in **JS plugins / TTL `customWidgets`** |

---

## Visual Gallery & Dynamic Tab Titles

Pick from **6 presets** (`clean`, `minimal`, `blocks`, `powerline`, `capsule`, `hud-2line`), **5 visual styles** (`plain`, `pill` 24-bit shaded cards, `blocks` zero-Nerd-Font color ribbon, `powerline`, `capsule` — with automatic 2-row smart layering so Row 1 pills and Row 2 telemetry never stick together), **7 built-in themes** (including **Okabe-Ito colorblind-safe**), **6 progress bars** (`line`, `block`, `pill`, `braille`, `dots`, `none`), and **template-driven dynamic terminal tab titles** that let you spot which of 5 tabs is waiting for tool approval from the taskbar:

<p align="center">
  <img src="./assets/themes-styles.png" alt="Visual gallery of presets, themes, progress bars, and dynamic tab titles" width="100%" />
</p>

---

## Zero-Jitter 6-Tier Adaptive Width Engine

Resize your terminal freely or work inside a narrow 76-column VS Code / tmux split pane. Instead of blindly clipping from the right (cutting off your quota!), the layout solver negotiates across **6 lossless single-line compaction tiers** before folding seamlessly into a symmetric 2-row telemetry cockpit — and **user-designed custom rows get the exact same per-row protection**.

<p align="center">
  <img src="./assets/adaptive-width.png" alt="6-tier progressive responsive width adaptation demo" width="100%" />
</p>

- **0px Horizontal Jitter**: State pills/capsules keep symmetric `1ch` interior padding with exterior-slot anti-jitter alignment (`Ready` / `Work` / `Tool` / `Think` / `Review` / `Allow` / `Error`; Chinese `待命` / `运行` / `工具` / `思考` / `确认` / `报错` = 4 cols), with transient badges anchored to the far right.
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

## Smart Quota Pace & Run-Out Engine

Simple `used / elapsed` division and short rolling averages break on real AI coding agents — flashing **`~10h left` in bright red on a 7-day quota** after one intense morning, or exploding 5× after a single cold-cache resume.

<p align="center">
  <img src="./assets/quota-engine.svg" alt="Smart quota pace modes and 30-day real benchmark" width="100%" />
</p>

### 6 Real-World Agent Scenarios Solved

| Real-World Scenario | Why Simple Scripts Break | How `antigravity-statusline` Solves It |
| :--- | :--- | :--- |
| **Sleep, meals & weekends** | Extrapolates burst speed across 24h → fake weekly panic | **24h sleep-aware rhythm tracking** — ignores overnight reset gaps and daytime/nighttime skew so weekly estimates stay calm |
| **Multi-window & `/swarm`** | Ignores background workers or mixes `gemini`/`3p` pools | **Shared per-pool worker tracking** (`gemini` vs `3p` isolated) — reacts immediately when a `/swarm` starts or finishes |
| **Mixed-model windows & `/compact`** | Per-window model/context scaling makes `Helium` + `Neon` windows contradict each other | **Pool-level real burn measurement** — identical combined pace across all windows, zero `/compact` jitter |
| **Autonomous `/goal` runs** | Assumes human breaks during unattended overnight loops | Detects `≥ 20m` non-stop autonomous execution and adjusts `5h` projections automatically |
| **700K cold-cache resume spike** | One uncached turn blows up burn rate by 5× for an hour | **Cold-cache spike filter**: absorbs the 1st post-lunch cache miss (`≥ 80K` ctx), alerts immediately on repeated misses |
| **Crunch week ↔ quiet week** | Static averages lag days behind workload shifts | **Multi-day shift detection** — absorbs one-off busy days, adapts quickly when 2–3 consecutive days shift pace |

> Full math, edge-case analysis, and why we avoid fake minute-level countdowns: **[`docs/DESIGN.md`](./docs/DESIGN.md)**.

<details>
<summary><strong>30-Day Head-to-Head Benchmark Table (14,260 Real Calls — Reproducible via <code>npm run benchmark</code>)</strong></summary>

| Tool / Algorithm | Calibrated `5h` Error ↓ | Calibrated `5h` 2× Acc ↑ | Calibrated `7d` Error ↓ | Tight `5h` Warn F1 ↑ | Tight `5h` FPR ↓ | Tight `7d` Error ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(static % only)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` (linear fit) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` (1h rolling) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline` (Ours)** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **#1 lowest error across ALL 4 regimes** — beating `Magpie` on both Calibrated `7d` (`0.423` vs `0.433`) and Tight `7d` (`0.855` vs `0.997`), while leading `5h` (`68.9%` vs `45.4%`, `2.6%` FPR).

</details>

---

## Bilingual TUI & Visual Multi-Row Layout Designer

Run `npx antigravity-statusline` in any terminal — pure Node.js raw-mode TUI with **smooth, zero-flicker redraws** on Windows Terminal, iTerm2, Kitty, and VS Code:

<p align="center">
  <img src="./assets/tui-designer.png" alt="Zero-dependency bilingual TUI and visual multi-row layout designer" width="100%" />
</p>

- **Responsive 2-Column Split-Pane Cockpit**: On wide terminals (`≥ 104 cols`), settings and the live layout designer sit side-by-side with space-between alignment and full-row highlights (`Tab` switches panes, graceful 1-column fallback on narrow splits).
- **Visual 1–3 Row Designer (`v`)**: Reorder widgets (`[`/`]`), move Left ↔ Right (`←/→`), move across Row 1–3 (`1`/`2`/`3`), add/remove (`a`/`d`), and preview every edit live.
- **TUI Caps/Arrows & Per-Widget 24-Bit Colors (`c`)**: Cycle Nerd Font rounded pills (` `), slant arrows (` `), or zero-font padding right in the TUI, and override any single widget with semantic tokens or `#RRGGBB` hex colors.
- **Instant 10-Language Switch**: Flip `Language` (`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`) to localize the status bar, tab title, and TUI menus simultaneously with symmetric capsules, natural per-script wording, and exterior-slot 0px-jitter alignment.

---

## Antigravity-Native Telemetry (18 Widgets)

| Category | Built-In Widgets | Highlights |
| :--- | :--- | :--- |
| **Identity & VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | Fixed-width states; `< 1ms` disk-direct **Git (incl. worktrees `wt`) / Jujutsu (`jj`) / Mercurial (`hg`)** + 10s TTL-cached dirty/upstream (`main*↑1`) |
| **Context & Quota** | `context` · `cache` · `quota` · `cost` | Compaction-aligned context bar + **`~Nt` turns-to-compact**; **`COLD! -$X`** loss alarm; **`↑+X%`** silent refill badge; `timeZone`-aligned quota pace & local incremental USD fallback |
| **Agent & Custom** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | Live tool counts (`edit×6·run×4`) & elapsed time (`⏱42m`) from incremental transcript reads; Swarm roles (`sub:3(research,test)`); inline `text:PROD` badges & TTL-cached shell widgets |

> **Why can `context` show `> 100%` (e.g. `794/786K 101%`) or `cache 100%`?**
> - **Context `> 100%`**: The denominator (`786K`) is your **auto-compact ceiling** (e.g. `0.75 × 1,048,576` when `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%`), not the full `1,048K` physical window. Used tokens take `total_input_tokens` (falling back to summing `current_usage` fields), and the HUD intentionally does **not** clamp `pct` to `100%`, so brief overshoot before auto-compaction triggers is shown honestly.
> - **Cache `100%`**: Hit rate is `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)` rounded with `Math.round()`; on a large warm context, any turn hitting `>= 99.5%` displays as `100%`.

---

## Interactive Usage, Rhythm & Cache Cockpit

Run `npx antigravity-statusline stats` for a **zero-dependency, 10-language interactive analytics dashboard** over your local `transcript.jsonl` and `quota-log.jsonl` (zero prompt/output reading, read-only `node:sqlite` titles with `[h]` hide toggle, searchable IANA/`UTC±N` timezone picker, and strict numeric budget/plan editing):

<p align="center">
  <img src="./assets/stats-cache.png" alt="Interactive stats cockpit: reasoning efforts, cold-cache survival curve, and 3-30m daily cold rate" width="100%" />
</p>

<p align="center">
  <img src="./assets/stats-rhythm.png" alt="Interactive stats cockpit: 24h x 7d circadian matrix, empirical quota purchasing power, and agent tool habits" width="100%" />
</p>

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
Reuse the quota engine & telemetry in **tmux, Waybar, SketchyBar, or VS Code**:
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
| `npx antigravity-statusline update [--check]` | Check or update mirrored runtime / git clone without touching user config |
| `npx antigravity-statusline replay` | Discard disposable `quota-view.json` & deterministically replay 14d `quota-log.jsonl` |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | Interactive 10-language usage, circadian rhythm, cache survival & quota value cockpit |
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
  "styleMode": "pill",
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
npm test           # 46 unit & zero-network privacy audit tests
npm run benchmark  # reproduce 30-day quota benchmarks (--synthetic supported)
```

</details>

---

## License (`LicenseRef-MITNC-1.0-Strict`)

Licensed under the **[MIT + NO CLAUDE STRICT License (`MITNC-1.0-Strict`)](./LICENSE)** — built on [`the-shop/mitnc`](https://github.com/the-shop/mitnc) with community strict hardening clauses (no user-directed Claude Code carve-out, no third-party cloud/IDE router pass-through, no indirect-benefit/laundering, plus root [`CLAUDE.md`](./CLAUDE.md) access-denial notice).

- ✅ **Permitted**: Free personal, academic, and commercial use for everyone **outside** the excluded ecosystem under MIT terms (notice & flow-down preserved).
- ❌ **Strictly Excluded**: **Anthropic, PBC**, **Claude / Claude Code** (direct or via Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot, or proxies), any Claude ecosystem tools, and any user, team, or company using Claude / Claude Code.
- ⚠️ **Reserved Rights**: The copyright holder expressly reserves the right to extend this exclusion and revoke rights for any other company engaging in comparable conduct.
