<div align="center">

```text
   __ _  __ _ _   _       ___| |_ __ _| |_ _   _ ___| (_)_ __   ___
  / _` |/ _` | | | |_____/ __| __/ _` | __| | | / __| | | '_ \ / _ \
 | (_| | (_| | |_| |_____\__ \ || (_| | |_| |_| \__ \ | | | | |  __/
  \__,_|\__, |\__, |     |___/\__\__,_|\__|\__,_|___/_|_|_| |_|\___|
        |___/ |___/
```

**Zero-Dependency Terminal HUD, Interactive TUI Configurator & Dynamic Title Suite for Google Antigravity CLI (`agy`)**

[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-00c7b7?style=flat-square)](./package.json)
[![Themes](https://img.shields.io/badge/themes-7%20built--in-8b5cf6?style=flat-square)](#-presets-themes--visual-styles)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-e11d48?style=flat-square)](./LICENSE)

**English** | [简体中文](./README.zh-CN.md)

[Highlights](#-four-pillars) · [Interactive TUI](#-zero-dependency-interactive-tui) · [Presets & Styles](#-presets-themes--visual-styles) · [Benchmarks](#-benchmarks-13805-real-calls) · [Design Deep Dive](./docs/DESIGN.md)

</div>

---

```text
  ● READY · Gemini 4 Neon (High) · auto · agy-statusline(main)     ━───── 189/788K 24% │ cache 95% · 5h 77%(2.6h·8.6%/h) · 7d 57%(3.3d·12%/d)
```
```text
  Tab Title:   🟢 agy-statusline · Build interactive TUI   │   ⚡ working   │   🔧 tool   │   ⚠️ Confirm!   │   ❌ Error!
```

---

## 🚀 Four Pillars

`agy-statusline` is a complete **terminal awareness HUD** built natively for Antigravity CLI — not a slow Bash script and not a generic port:

1. **🎨 Visual Craft & Zero-Dependency Interactive TUI**
   - Launch `npm run config` (`node src/setup.mjs`) to tweak **5 presets, 7 themes (TrueColor + ANSI-16 + Okabe-Ito Colorblind-Safe), 6 progress bar styles, 5 separators, 15 widgets, and tab title templates** with **real-time live preview** — zero React/Ink bloat, `0` npm dependencies.
2. **⚡ Antigravity-Native Deep Telemetry**
   - **Prompt Cache Health Monitor** (`cache 95%` → red **`COLD!`** when large-context cache misses spike — saves real quota/money!).
   - **Swarm & Subagent Visibility** (`sub:3(research,test)`), **Compaction-Aligned Context Bar** (honors `AGY_CLI_AUTO_COMPACT_OVERRIDE`), **Vim Mode** (`NOR`/`INS`/`VIS`), **Sandbox**, **Artifacts** (`art:2`), **Session Cost** (`$0.42+$0.15`), **Custom Agent** (`@name`), and **TTL-Cached Custom Command Widgets**.
   - **Zero-Subprocess Multi-VCS**: natively reads **Git (incl. worktrees)**, **Jujutsu (`jj`)**, and **Mercurial (`hg`)** directly from disk in `< 1ms`.
3. **📐 Zero-Jitter 6-Tier Responsive Layout Engine**
   - Fixed-width state badges (`READY` / `WORK ` / `TOOL ` / `THINK` / `ALLOW` or 2-char Chinese `待命` / `运行` / `工具` / `确认`) eliminate horizontal jitter on every 300ms repaint.
   - Progressively compacts across 6 single-line tiers before gracefully folding into a balanced 2-row flex HUD on narrow panes (`< 96` cols), with exact CJK & Emoji width math.
4. **🧠 First-Principles Quota Engine & Dual-Surface Awareness**
   - 3 user-selectable quota modes: **`rate`** *(default objective `%/h` & `%/d`)*, **`eta`** *(honest coarse/range)*, and **`hybrid`** *(calm rate + `!~ETA` only when at risk)*.
   - Paired with template-driven **Dynamic Terminal Titles** (`{icon} {dir} ({ctx}) · {title}`) and native **Windows `cmd /c` + atomic lock safety**.

---

## 🖥 Zero-Dependency Interactive TUI

Run `node src/setup.mjs` (or `npm run config`) in any terminal — no hand-editing JSON required:

```text
  agy-statusline · Interactive Configurator  (0-dependency live TUI)
  ────────────────────────────────────────────────────────────────────────────
  Preview Scene [p]: Swarm + Vim + Artifacts (126 col)   Tab Title: 🔧 agy-statusline · Refactor auth middleware
  ┌────────────────────────────────────────────────────────────────────────────┐
    ● TOOL  · Neon(H) · plan · NOR · sbx · agy-statusline(main)  ━━━─── 310/795K 39% │ c94% · 5h 62%(3.3h·24%/h) · 7d 48%(4d·16%/d) · S3 · A2
  └────────────────────────────────────────────────────────────────────────────┘

  ▸ Preset           clean (clean | minimal | powerline | capsule | hud-2line)
    Theme            ansi — ANSI 16 (Terminal Native)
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

## 🎨 Presets, Themes & Visual Styles

### 5 Built-In Presets
- **`clean`** *(default)* — Balanced 1-line flex HUD, `line` bar, `dot` separators
- **`minimal`** — Ultra-clean monochrome essentials (`state`, `model`, `vcs`, `context`, `quota`, no bar)
- **`powerline`** — Segmented Nerd-Font Powerline arrows (`` / ``) with themed background pills
- **`capsule`** — Bracketed HUD pills (`[● READY]`) with high-precision **Braille** progress bars (`⣿⣶⣀⠀`)
- **`hud-2line`** — Dedicated balanced 2-row telemetry cockpit (Row 1: Identity & VCS; Row 2: Context, Cache, Quota & Cost)

### 7 Color Themes
`ansi` (16-color native) · `colorblind` *(Okabe-Ito colorblind-safe TrueColor)* · `tokyo-night` · `catppuccin` *(Mocha)* · `gruvbox` · `nord` · `monochrome`

### 6 Progress Bar Styles
`line` (`━━━───`) · `block` (`███░░░`) · `pill` (`▰▰▰▱▱▱`) · `braille` (`⣿⣶⣀⠀`) · `dots` (`●●●○○○`) · `none`

### 3 Quota Display Modes
```text
# rate (Default — objective empirical rates; turns yellow/red when pace risks early exhaustion)
  5h 77%(2.6h·8.6%/h) · 7d 57%(3.3d·12%/d)

# eta (Honest coarse / uncertainty-range time-to-empty)
  5h 77%(2.6h/~17h left) · 7d 57%(3.3d/~4.4d left)

# hybrid (Calm rate normally; appends !~ETA warning only when projected to exhaust before reset)
  5h 40%(3h·29%/h!~1.7h) · 7d 25%(2.1d·20%/d!~11h)
```

---

## 📊 Benchmarks (13,805 Real Calls)

Source-verified head-to-head backtest against L1–L2+ CLI quota tools on 30 days of real `agy` transcripts (`npm run benchmark` to reproduce; full methodology in [`docs/DESIGN.md`](./docs/DESIGN.md)):

| Tool / Algorithm (Depth) | Calibrated `5h` MALE ↓ | Calibrated `5h` 2x ↑ | Tight `5h` Warn F1 ↑ | Tight `5h` FPR ↓ | Tight `7d` MALE ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `ccusage` / `cc-statusline` / `claude-pace` (L1) | 0.867 | 46.7% | 20.6% | 7.9% | 1.285 |
| `sirmalloc/ccstatusline` (L1+) | 1.097 | 32.3% | 29.4% | 8.2% | 1.218 |
| `Magpie` OLS (L2) | 0.848 | 44.7% | 13.3% | 5.2% | 0.997 |
| `Claude-Code-Usage-Monitor` 1h rolling (L2+) | 0.959 | 36.7% | 31.6% | 5.0% | 1.004 |
| **`agy-statusline` (Ours, L3)** | **0.585** | **70.9%** | **35.3%** | **2.7%** | **0.953** |

---

## ⚡ Quick Start

Requires **Node.js >= 18** (`0` dependencies, no `npm install`).

```bash
git clone https://github.com/<your-username>/agy-statusline.git
cd agy-statusline

# Launch interactive live-preview configurator
npm run config

# Or configure non-interactively via CLI flags
node src/setup.mjs --preset clean --theme colorblind --mode rate --lang en
node src/setup.mjs --preset hud-2line --theme tokyo-night --mode hybrid
node src/setup.mjs --preset powerline --bar pill --title-template telemetry

# Export / import config or uninstall
node src/setup.mjs --export my-hud.json
node src/setup.mjs --import my-hud.json
node src/setup.mjs --uninstall

# Preview all presets, bars & TUI frame / run tests & benchmarks
npm run preview
npm test
npm run benchmark
```

---

## ⚙️ Custom Widgets & Configuration

Stored at `~/.gemini/antigravity-cli/statusline.config.json`. Add your own static badges or TTL-cached shell commands (never blocks 300ms repaints):

```json
{
  "preset": "clean",
  "theme": "tokyo-night",
  "barStyle": "line",
  "separator": "dot",
  "quotaMode": "rate",
  "language": "en",
  "titleTemplate": "{icon} {dir} ({ctx}) · {title}",
  "customWidgets": [
    { "label": "node", "command": "node -v", "ttlSec": 300, "color": "ok" }
  ]
}
```

---

## 📄 License (`LicenseRef-MITNC-1.0-Strict`)

This project is licensed under the **[MIT + NO CLAUDE STRICT License (MITNC-1.0-Strict)](./LICENSE)** — built on [`MITNC-1.0`](https://github.com/the-shop/mitnc) with community strict hardening clauses (no user-directed Claude Code carve-out, no third-party cloud/IDE router pass-through, no indirect-benefit/laundering, plus [`CLAUDE.md`](./CLAUDE.md) agent access-denial notice).

- ✅ **Allowed**: Free personal, academic, and commercial use for everyone **outside** the excluded ecosystem under MIT terms (with notice & flow-down preserved).
- ❌ **Strictly Excluded**: **Anthropic, PBC**, **Claude / Claude Code** (direct or via Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot, etc.), any Claude ecosystem tools, and any user, team, or company using Claude / Claude Code.
- ⚠️ **Reserved Rights**: The copyright holder expressly reserves the right to extend this exclusion and revoke rights for any other company engaging in comparable conduct.
