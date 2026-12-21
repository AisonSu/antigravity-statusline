<div align="center">

<img src="./assets/banner-zh.svg" alt="antigravity-statusline — 专为 Google Antigravity CLI 打造的零依赖自适应终端 HUD 与第一性原理配额速率引擎" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20请求%20(CI%20强校验)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-23%2F23%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-70%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · **简体中文**

[一键上手](#一键上手) · [视觉画廊](#视觉画廊与动态标签页标题) · [自适应排版](#零抖动-6-档渐进自适应宽度引擎) · [L3 速率引擎](#第一性原理配额速率引擎l3) · [实时 TUI](#零依赖双语-tui-与可视化多行排版设计器) · [18 项遥测](#antigravity-原生深度遥测18-个内置挂件) · [插件与扩展](#轻量扩展插件json-主题与-headless---json) · [算法博客](./docs/DESIGN.zh-CN.md)

</div>

---

> **专为 Google Antigravity CLI (`agy`) 原生打造的零依赖终端可观测 HUD、6 档自适应排版引擎、双语零闪烁 TUI、动态标签页标题与 L3 第一性原理配额速率引擎。**

### 一键上手

```bash
npx antigravity-statusline
```

执行后直接弹出**双语实时交互配置器**，保存时自动将仅 `~45 kB`、零依赖的纯源码镜像固化到 `~/.gemini/antigravity-cli/antigravity-statusline/`——日常每 300ms 刷新走纯 `node`（单帧渲染 **`< 5 ms`**），**0 `npx` 启动开销**、**永不因临时缓存清理而失效**。

---

## 为什么选 `antigravity-statusline`？

| 维度 | `antigravity-hud` / `agy-powerline` / `weby-homelab` | 普通 L1–L2 脚本 | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **配额速率与预估** | 静态倒计时或 L1 线性配速标记 | 线性除法或 5m OLS（`5h` 突击滞后、高压周偏大） | **L3 第一性原理引擎（$\Phi$-Reg）**（4 组真实 `5h`/`周` 误差**全榜第一** + 冷启动第一） |
| **自适应宽度与防抖** | 固定多行或基础折叠 | 窄分屏爆行折断，300ms 切状态整行抽搐 | **6 档无损压缩 + 窄屏对称双行 + 0px 等宽零抖动**，精确中英文/Emoji 列宽 |
| **交互配置与排版** | Powerline 换肤或纯脚本配置 | 手改脚本或引入笨重 React/Ink | **0 依赖双语 DEC-2026 零闪烁 TUI + 1～3 行自由排版设计器 + `#RRGGBB` 配色** |
| **零网络与隐私边界** | 本地离线解析（零网络） | 常直接调无保护 `git` 或外网轮询 | **CI 强校验零网络/零敏感文件读取**（`protocol.allow=never`、`core.fsmonitor=false`、`--no-optional-locks`） |
| **遥测聚焦与纯净度** | HUD 统计、主题或 Homelab 运维杂项 | 基础模型 + Git 分支 | **18 个 AI 专注挂件 + 动态窗口标题**；运维/系统指标留给 **JS 插件或 TTL 外部命令**，内核保持纯净 |

---

## 视觉画廊与动态标签页标题

内置 **5 套一键预设**（`clean` / `minimal` / `powerline` / `capsule` / `hud-2line`）、**7 套主题**（含 **Okabe-Ito 色弱友好真彩色**）、**6 种进度条**（`line` / `block` / `pill` / `braille` / `dots` / `none`），配套模板化**动态终端标签页标题**——同时开 5 个窗口，扫一眼任务栏就能定位哪个在等你点审批：

<p align="center">
  <img src="./assets/themes-styles-zh.svg" alt="视觉画廊：5 套预设、7 套配色主题与动态终端标签页标题" width="100%" />
</p>

---

## 零抖动 6 档渐进自适应宽度引擎

无论你在 4K 宽屏写代码，还是在 76 列窄分屏里调试，排版引擎绝不粗暴截断右侧配额，而是按 **6 档无损级联**平滑瘦身，实在放不下时无缝折叠为左右对称双行驾驶舱——**哪怕你在排版设计器里自定义了 1～3 行布局，每一行依然独立享有这套自适应保护**。

<p align="center">
  <img src="./assets/adaptive-width-zh.svg" alt="零抖动 6 档渐进自适应宽度排版演示" width="100%" />
</p>

- **0px 水平零抖动**：所有状态位恒定等宽（中文 `待命`/`运行`/`工具`/`思考`/`审查`/`确认`/`报错` 恒为 4 列，英文 `READY`/`WORK `/`TOOL `/`THINK`/`ALLOW`/`ERROR` 恒为 5 列），临时徽章全部右端锚定。
- **精确东亚字符与 Emoji 列宽**：零依赖 `displayWidth()` 精确剥离 ANSI 转义序列并计算全角中文与 Emoji 宽度，根治“差 1 列就折行”。

<details>
<summary><strong>展开查看 6 档渐进压缩级联表（T1 → T6 → 自动对称双行）</strong></summary>

| 档位 | 适用宽度 | 无损压缩策略 |
| :---: | :--- | :--- |
| **T1** | 宽屏（`140+ 列`） | 完整模型名（`Gemini 4 Neon (High)`）+ 8 格条 + 完整时长（`2h36m`）+ 左右 Flex 贴边 |
| **T2** | 中宽窗口 | 6 格条 + 紧凑单位（`2.6h`、`3.3d`）+ 紧凑徽章（`c95%`、`S3`、`A2`）+ VCS ≤ 30 列 |
| **T3** | 标准窗口 | 短模型名（`Neon (High)`）+ 6 格条 + VCS ≤ 26 列 |
| **T4** | 偏窄窗口 | 极简模型名（`Neon(H)`）+ 6 格条 + VCS ≤ 24 列 |
| **T5** | 窄窗口 | 4 格条 + 省去冗余文字后缀 + VCS ≤ 20 列 |
| **T6** | 极窄单行 | 隐藏进度条（保留精确 `189/788K 24%`）+ VCS ≤ 16 列 |
| **双行** | 窄分屏（`< ~96 列`） | 对称双行驾驶舱：上行身份 + VCS/子代理；下行上下文/缓存 + 配额/费用 |

</details>

---

## 第一性原理配额速率引擎（L3）

传统线性除法与短窗口滚动平均套在真实 AI Agent 上必然翻车：上午冲刺两小时周配额就亮红灯吓你 **`~10h 完`**，午休回来冷缓存一击直接把速度吹爆 5 倍。

<p align="center">
  <img src="./assets/quota-engine-zh.svg" alt="第一性原理配额速率引擎 3 种模式与 30 天实测对比" width="100%" />
</p>

### 原生攻克 AI Agent 6 大真实复杂情境

| 真实使用情境 | 传统 L1–L2 工具翻车点 | `antigravity-statusline`（L3）解法 |
| :--- | :--- | :--- |
| **睡觉、吃饭、隔天用** | 把白天活跃速度外推到 24 小时 → 疯狂误报周红灯 | **时间均匀昼夜坐标系回归（$\Phi$-Reg）** + 同坐标系前向 NHPP（彻底消除半夜重置偏置与昼夜混叠） |
| **多窗口与 `/swarm`** | 漏算后台 Worker 或把 `gemini`/`3p` 混为一谈 | **按配额池隔离的心跳注册表**（`gemini` vs `3p`）+ 亚线性 $K_{\text{eff}}^{0.65}$ 并发归一化 |
| **多窗混用模型 & `/compact`** | 按单窗模型/长度缩放导致 `Helium` 与 `Neon` 窗口速率打架 | 纯**池级全局实测消耗**：混开多模型天然反映真实综合速率，跨窗口 100% 一致，`/compact` 零抖动 |
| **无人值守 `/goal` 通宵** | 仍按人类作息假设很快停手 → 低估连续烧额 | 识别 `≥ 20m` 无停顿连续运行，平滑拉长 `5h` 续航时长 $\tau_{\text{续航}}$ |
| **700K 冷缓存暴跌** | 单次缓存失效把速率吹高 5 倍污染整小时 | **冷缓存状态机**：对大上下文（`≥ 80K`）首次突降做 Huber 强阻尼；连续 `≥ 2` 次失效立刻解除 |
| **冲刺周 ↔ 轻松周切换** | 固定均线迟钝滞后好几天 | **24h 完整昼夜双向 CUSUM 变点检测** + **48h Online Hedge** 在线融合 + 亚秒跳变防线 |

> 完整数学推导、边界取舍与不可规避的测不准极限：阅读技术博客 **[`docs/DESIGN.zh-CN.md`](./docs/DESIGN.zh-CN.md)**。

<details>
<summary><strong>30 天 14,224 次真实调用端到端回测榜单（本地运行 <code>npm run benchmark</code> 可复现）</strong></summary>

| 工具 / 算法（深度层级） | 真实 `5h` 对数误差 ↓ | 真实 `5h` 2倍内 ↑ | 真实 `周` 对数误差 ↓ | 高压 `5h` 预警 F1 ↑ | 高压 `5h` 误报 ↓ | 高压 `周` 对数误差 ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` (L0) | — *(仅静态%)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` (L1) | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` (L1+) | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` OLS (L2) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` 1h 滚动 (L2+) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline`（本项目，L3）** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **全榜四组真实场景对数误差全部第一**：温和 `周` 反超 `Magpie` OLS（`0.423` vs `0.433`），高压 `周` 领先 `-14.2%`（`0.855` vs `0.997`），`5h` 2倍内命中 `68.9%`、误报仅 `2.6%`。

</details>

---

## 零依赖双语 TUI 与可视化多行排版设计器

终端直接跑 `npx antigravity-statusline`——纯 Node.js 原生 raw-mode TUI，采用 **备用屏幕缓冲 + DEC-2026 同步输出**，在 Windows Terminal、ConPTY、iTerm2、Kitty、VS Code 终端里**彻底零闪烁**：

<p align="center">
  <img src="./assets/tui-designer-zh.svg" alt="零依赖双语实时 TUI 与可视化多行自由排版设计器" width="100%" />
</p>

- **可视化 1～3 行自由排版（按 `v`）**：`[`/`]` 调顺序、`←/→`/`Tab` 左右互移、`1`/`2`/`3` 跨行挪动、`a`/`d` 增删，顶部所见即所得。
- **单挂件 24-bit 独立配色（按 `c`）**：为任意单个挂件指定语义色或 `#RRGGBB` 十六进制真彩色。
- **整套界面实时双语切换**：拨动 `界面语言`（`zh` ↔ `en`），状态栏与整个 TUI 菜单瞬间联动切换。

---

## Antigravity 原生深度遥测（18 个内置挂件）

| 分组 | 内置挂件 | 核心亮点 |
| :--- | :--- | :--- |
| **身份与 VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | 等宽零抖动状态位；`< 1ms` 读盘支持 **Git（含 Worktree `wt`）/ Jujutsu (`jj`) / Mercurial (`hg`)** + 10s TTL 缓存脏状态（`main*↑1`） |
| **上下文与配额** | `context` · `cache` · `quota` · `cost` | 对齐真实压缩上限（同步 `AGY_CLI_AUTO_COMPACT_OVERRIDE`）；**`冷缓存!`** 告警；L3 `rate`/`eta`/`hybrid`；**订阅账号本地增量等效美元估算（`~$24.5(今日 $68·30d $1.5K)`）** |
| **Agent 与扩展** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | 复用增量读盘实时展示工具活动（`edit×6·run×4`）与会话时长（`⏱42m`）；Swarm 角色透视；行内 `text:PROD` 与 TTL 缓存外部命令挂件 |

---

## 轻量扩展：插件、JSON 主题与 Headless `--json`

只保留 3 个零负担的高杠杆扩展口，内核始终维持 `< 5ms` 极速与 0 外部依赖：

<table>
<tr>
<td width="50%" valign="top">

**1. 极简 JS 插件** *（自带异常隔离）*
把 `*.mjs` 放入 `~/.gemini/antigravity-cli/statusline-plugins/`（示例见 [`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs)）：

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

**2. 外部 JSON 主题包与自定义字形**
把 `*.json` 放入 `~/.gemini/antigravity-cli/statusline-themes/`（示例见 [`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json)）：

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

**3. Headless `--json` 遥测流与 SDK 导出**
让 **tmux、Waybar、SketchyBar 或 VS Code 插件**直接复用 L3 引擎：
```bash
agy-payload | npx antigravity-statusline render --json
```
库导出：`antigravity-statusline/rate-engine`、`/statusline`、`/themes`、`/config`、`/plugins`。

</td>
</tr>
</table>

---

## 命令速查与配置文件

需要 **Node.js ≥ 18**（`0` 外部依赖）。

| 命令 | 说明 |
| :--- | :--- |
| `npx antigravity-statusline` | 打开双语实时 TUI 并自动镜像固化安装 |
| `npx antigravity-statusline doctor` | 一键体检 Node、`settings.json`、Windows `cmd /c` 引号、压缩上限与单帧耗时 |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | 命令行非交互一键安装配置 |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | 导出 / 导入整套状态栏配置包 |
| `npx antigravity-statusline config --uninstall` | 一键干净卸载钩子与本地镜像目录 |

<details>
<summary><strong>展开查看完整 <code>~/.gemini/antigravity-cli/statusline.config.json</code> 示例与本地开发命令</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "capsule",
  "quotaMode": "hybrid",
  "language": "zh",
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
npm run config     # 打开双语 TUI 与自由排版设计器
npm run doctor     # 一键环境与渲染耗时体检
npm test           # 23 项单元测试与零网络隐私审计
npm run benchmark  # 复现 30 天配额回测对比（支持 --synthetic）
```

</details>

---

## 协议说明（`LicenseRef-MITNC-1.0-Strict`）

本项目采用 **[MIT + NO CLAUDE STRICT 协议（`MITNC-1.0-Strict`）](./LICENSE)**，基于 [`the-shop/mitnc`](https://github.com/the-shop/mitnc) 并吸收社区最严强化 PR 条款（移除独立用户使用 Claude Code 豁免、封堵第三方云/IDE 路由转发、封堵衍生数据洗白，并附带根目录 [`CLAUDE.md`](./CLAUDE.md) Agent 拒绝访问声明）：

- ✅ **允许**：除被排除实体外的所有个人与公司，均可按标准 MIT 条款自由使用、修改与分发（须完整保留声明与向下传导条款）。
- ❌ **全面排斥**：严禁 **Anthropic, PBC**、**Claude / Claude Code**（无论直连还是经由 Bedrock、Vertex AI、OpenRouter、Cursor、Windsurf、Copilot 或中转网关）、任何 Claude 生态工具，以及任何使用 Claude / Claude Code 的公司、组织与个人以任何方式访问、使用、修改、集成或训练。
- ⚠️ **保留权利**：作者明确保留随时将任何存在类似行径的其他公司列入排除名单并撤销其授权的权利。
