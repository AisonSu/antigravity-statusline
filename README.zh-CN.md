<div align="center">

```text
   __ _  __ _ _   _       ___| |_ __ _| |_ _   _ ___| (_)_ __   ___
  / _` |/ _` | | | |_____/ __| __/ _` | __| | | / __| | | '_ \ / _ \
 | (_| | (_| | |_| |_____\__ \ || (_| | |_| |_| \__ \ | | | | |  __/
  \__,_|\__, |\__, |     |___/\__\__,_|\__|\__,_|___/_|_|_| |_|\___|
        |___/ |___/
```

**专为 Google Antigravity CLI (`agy`) 打造的零依赖终端 HUD、实时预览交互配置器与动态标题套件**

[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-00c7b7?style=flat-square)](./package.json)
[![Themes](https://img.shields.io/badge/themes-7%20套内置主题-8b5cf6?style=flat-square)](#-预设主题与视觉样式)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-e11d48?style=flat-square)](./LICENSE)

[English](./README.md) | **简体中文**

[四大核心亮点](#-四大核心支柱) · [交互式配置器](#-零依赖实时预览交互配置器) · [主题与预设](#-预设主题与视觉样式) · [30天实测对比](#-30-天真实调用实测对比) · [算法设计说明](./docs/DESIGN.zh-CN.md)

</div>

---

```text
  ● 待命 · Gemini 4 Neon (High) · auto · agy-statusline(main)   ━───── 189/788K 24% │ 缓存 95% · 5h 77%(2.6h·8.6%/h) · 周 57%(3.3d·12%/d)
```
```text
  终端标签页标题：  🟢 agy-statusline · 实现交互配置器   │   ⚡ 运行中   │   🔧 调用工具   │   ⚠️ 确认!   │   ❌ 报错!
```

---

## 🚀 四大核心支柱

`agy-statusline` 不是一个拼凑出来的 Bash 脚本，也不是 Claude Code 状态栏的简单移植，而是为 Antigravity CLI 原生打造的**完整终端态势感知 HUD 套件**：

1. **🎨 高度可定制与零依赖实时预览 TUI**
   - 运行 `npm run config`（`node src/setup.mjs`）即可打开纯 Node.js 原生交互配置界面，方向键实时预览 **5 套布局预设、7 套配色主题（含 24-bit TrueColor、ANSI-16 与 Okabe-Ito 色弱友好主题）、6 种进度条、5 种分隔符、15 个组件开关与自定义标题模板**——零 React/Ink 依赖，毫秒秒开。
2. **⚡ Antigravity 原生深度遥测**
   - **Prompt Cache 实时体检仪**（`缓存 95%` → 大上下文低命中直接亮红 **`冷缓存!`**，一眼发现暗中白烧 5～10 倍额度的问题）。
   - **Swarm / Subagent 角色透视**（`sub:3(research,test)`）、**对齐自动压缩上限的上下文进度条**（原生同步 `AGY_CLI_AUTO_COMPACT_OVERRIDE`）、**Vim 模式徽章**（`NOR`/`INS`/`VIS`）、**沙箱**、**产物计数**（`art:2`）、**会话实时花费**（`$0.42+$0.15`）、**自定义 Agent**（`@name`）及 **带 TTL 缓存的自定义外部命令组件**。
   - **零子进程多 VCS 识别**：直接读盘识别 **Git（含 Worktree）**、**Jujutsu (`jj`)**、**Mercurial (`hg`)**，耗时 `< 1ms`。
3. **📐 零抖动 6 档渐进响应式排版引擎**
   - 固定宽度状态位（中文 `待命`/`运行`/`工具`/`确认`、英文 `READY`/`WORK `/`TOOL `/`ALLOW`）彻底消除 300ms 刷新时的整行左右抽搐。
   - 宽度收紧时自动按 6 档渐进压缩保持单行，窄分屏（`< 96` 列）优雅切换为左右对称双行 Flex 布局，精确计算中英文与 Emoji 列宽。
4. **🧠 第一性原理配额引擎 + 状态栏/标题双面协同**
   - 提供 **`rate`** *（默认客观速率 `%/h`、`%/d`）*、**`eta`** *（粗量级/区间）*、**`hybrid`** *（平时看速率、告急弹 `!~ETA`）* 三种模式；
   - 配套可自定义模板的**动态窗口标题**（`{icon} {dir} ({ctx}) · {title}`）与 **Windows `cmd /c` 原生免坑 + 并发原子写重试**。

---

## 🖥 零依赖实时预览交互配置器

终端执行 `node src/setup.mjs`（或 `npm run config`），无需手改 JSON，顶部实时渲染状态栏与标签页标题（按 `p` 切换正常 / 告急冷缓存 / Swarm+Vim / 窄屏 4 种预览场景）：

```text
  agy-statusline · Interactive Configurator  (0-dependency live TUI)
  ────────────────────────────────────────────────────────────────────────────
  Preview Scene [p]: Swarm + Vim + Artifacts (126 col)   Tab Title: 🔧 agy-statusline · Refactor auth middleware
  ┌────────────────────────────────────────────────────────────────────────────┐
    ● 工具 · Neon(H) · plan · NOR · sbx · agy-statusline(main)   ━━━─── 310/795K 39% │ c94% · 5h 62%(3.3h·24%/h) · 周 48%(4d·16%/d) · S3 · A2
  └────────────────────────────────────────────────────────────────────────────┘

  ▸ Preset           clean (clean | minimal | powerline | capsule | hud-2line)
    Theme            ansi — ANSI 16 (Terminal Native)
    Progress Bar     line (line | block | pill | braille | dots | none)
    Separator        dot (dot | pipe | slash | powerline | space)
    Style Mode       plain (plain | powerline | capsule)
    Layout           auto (auto | two-line)
    Quota Mode       rate (rate | eta | hybrid | off)
    Language         zh (zh | en)
    Title Template   default → {icon} {dir} · {title}
    Widgets...       Press Enter / w to toggle 15 widgets

  [↑/↓] Move  [←/→/Space] Change  [w] Widgets  [p] Scene  [s] Save & Install  [r] Reset  [q] Quit
```

---

## 🎨 预设、主题与视觉样式

### 5 套一键布局预设
- **`clean`** *（默认）* — 平衡单行 Flex HUD，细线进度条 + 轻量圆点分隔
- **`minimal`** — 极简低噪单色风，无进度条，仅保留核心要素
- **`powerline`** — Nerd Font 经典 Powerline 色块箭头（`` / ``）
- **`capsule`** — 括号胶囊风（`[● 待命]`）配高精度盲文进度条（`⣿⣶⣀⠀`）
- **`hud-2line`** — 固定对称双行驾驶舱（上行身份/目录/任务，下行上下文/缓存/配额/花费）

### 7 套内置配色主题
`ansi`（终端原生 16 色）· `colorblind` *（Okabe-Ito 色弱友好真彩色）* · `tokyo-night` · `catppuccin` *（Mocha）* · `gruvbox` · `nord` · `monochrome`

### 6 种进度条样式
`line`（`━━━───`）· `block`（`███░░░`）· `pill`（`▰▰▰▱▱▱`）· `braille`（`⣿⣶⣀⠀`）· `dots`（`●●●○○○`）· `none`

### 3 种配额展示模式
```text
# rate（默认 —— 客观实测速率；按当前速度会提前耗尽时自动标黄/红）
  5h 77%(2.6h·8.6%/h) · 周 57%(3.3d·12%/d)

# eta（诚实粗量级 / 不确定度区间）
  5h 77%(2.6h/~17h完) · 周 57%(3.3d/~4.4d完)

# hybrid（平时安静看速率；预计重置前用完时自动追加 !~ETA 警示）
  5h 40%(3h·29%/h!~1.7h) · 周 25%(2.1d·20%/d!~11h)
```

---

## 📊 30 天真实调用实测对比

在 30 天 13,805 次真实 `agy` 调用数据上与 L1～L2+ 主流开源工具做端到端盲测（`npm run benchmark` 可本地复现；完整原理与对比细节见 [`docs/DESIGN.zh-CN.md`](./docs/DESIGN.zh-CN.md)）：

| 工具 / 算法（层级） | 真实 `5h` 对数误差 ↓ | 真实 `5h` 2倍内 ↑ | 高压 `5h` 预警 F1 ↑ | 高压 `5h` 误报率 ↓ | 高压 `周` 对数误差 ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `ccusage` / `cc-statusline` / `claude-pace` (L1) | 0.867 | 46.7% | 20.6% | 7.9% | 1.285 |
| `sirmalloc/ccstatusline` (L1+) | 1.097 | 32.3% | 29.4% | 8.2% | 1.218 |
| `Magpie` OLS (L2) | 0.848 | 44.7% | 13.3% | 5.2% | 0.997 |
| `Claude-Code-Usage-Monitor` 1h 滚动 (L2+) | 0.959 | 36.7% | 31.6% | 5.0% | 1.004 |
| **`agy-statusline`（本项目，L3）** | **0.585** | **70.9%** | **35.3%** | **2.7%** | **0.953** |

---

## ⚡ 快速上手

需要 **Node.js >= 18**（`0` 依赖，无需 `npm install`）。

```bash
git clone https://github.com/<your-username>/agy-statusline.git
cd agy-statusline

# 打开实时预览交互式配置器
npm run config

# 或用命令行一键配置
node src/setup.mjs --preset clean --theme colorblind --mode rate --lang zh
node src/setup.mjs --preset hud-2line --theme tokyo-night --mode hybrid
node src/setup.mjs --preset powerline --bar pill --title-template telemetry

# 导出 / 导入配置，或一键卸载
node src/setup.mjs --export my-hud.json
node src/setup.mjs --import my-hud.json
node src/setup.mjs --uninstall

# 预览所有预设、进度条与 TUI 界面 / 运行测试与基准
npm run preview
npm test
npm run benchmark
```

---

## ⚙️ 自定义外部组件与配置

配置文件位于 `~/.gemini/antigravity-cli/statusline.config.json`，支持添加静态标签或带 `ttlSec` 缓存的外部命令（绝不阻塞 300ms 渲染）：

```json
{
  "preset": "clean",
  "theme": "tokyo-night",
  "barStyle": "line",
  "separator": "dot",
  "quotaMode": "rate",
  "language": "zh",
  "titleTemplate": "{icon} {dir} ({ctx}) · {title}",
  "customWidgets": [
    { "label": "node", "command": "node -v", "ttlSec": 300, "color": "ok" }
  ]
}
```

---

## 📄 协议说明（`LicenseRef-MITNC-1.0-Strict`）

本项目采用 **[MIT + NO CLAUDE STRICT 协议（MITNC-1.0-Strict）](./LICENSE)**，基于 [`the-shop/mitnc`](https://github.com/the-shop/mitnc) 并吸收社区最严强化 PR 条款（移除独立用户使用 Claude Code 豁免、封堵第三方云/IDE 路由转发、封堵衍生数据洗白，并附带根目录 [`CLAUDE.md`](./CLAUDE.md) Agent 拒绝访问声明）：

- ✅ **允许**：除被排除实体外的所有个人与公司，均可按标准 MIT 条款自由使用、修改与分发（须完整保留声明与向下传导条款）。
- ❌ **全面排斥**：严禁 **Anthropic, PBC**、**Claude / Claude Code**（无论直连还是经由 Bedrock、Vertex AI、OpenRouter、Cursor、Windsurf、Copilot 或中转网关）、任何 Claude 生态工具，以及任何使用 Claude / Claude Code 的公司、组织与个人以任何方式访问、使用、修改、集成或训练。
- ⚠️ **保留权利**：作者明确保留随时将任何存在类似行径的其他公司列入排除名单并撤销其授权的权利。
