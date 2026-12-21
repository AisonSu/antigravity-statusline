<div align="center">

<img src="./assets/banner-zh.svg" alt="agy-statusline — 专为 Google Antigravity CLI 打造的自适应 HUD 与第一性原理配额速率引擎" width="100%" />

<br />

[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-00c7b7?style=flat-square)](./package.json)
[![Tests](https://img.shields.io/badge/tests-17%2F17%20passing-22c55e?style=flat-square)](./test)
[![Themes](https://img.shields.io/badge/themes-7%20套内置主题-8b5cf6?style=flat-square)](#预设主题与视觉样式)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-e11d48?style=flat-square)](./LICENSE)

[English](./README.md) | **简体中文**

[自适应宽度引擎](#零抖动-6-档渐进自适应宽度引擎) · [第一性原理速率引擎](#第一性原理配额速率引擎l3) · [30天实测对比](#30-天真实调用实测对比13805-次调用) · [原生深度遥测](#antigravity-原生深度遥测与动态标题) · [双语 TUI 与自由排版](#零依赖双语实时-tui-与可视化自由排版设计器) · [算法设计博客](./docs/DESIGN.zh-CN.md)

</div>

---

`agy-statusline` 是专为 **Google Antigravity CLI (`agy`)** 原生打造的**零依赖自适应终端 HUD、第一性原理配额速率引擎、动态窗口标题套件与实时预览交互配置器**。

市面上绝大多数 CLI 状态栏一开窄分屏就爆行错位、每 300ms 刷新整行左右抽搐、睡一觉或开个 `/swarm` 就疯狂误报周配额红灯。`agy-statusline` 从第一性原理彻底解决这三大痛点——**`0` 外部 npm 依赖**、**`< 1ms` 零子进程读盘 VCS**、**Windows / macOS / Linux 原生免坑**。

---

## 零抖动 6 档渐进自适应宽度引擎

无论你是在 4K 宽屏写代码，还是在 VS Code / tmux 里拉出一条窄分屏，或者随时在中英文之间切换——状态栏都**绝不爆行折断、绝不粗暴截断关键配额、绝不左右抖动**。

<p align="center">
  <img src="./assets/adaptive-width-zh.svg" alt="零抖动 6 档渐进自适应宽度排版演示" width="100%" />
</p>

### 为什么比普通固定拼串状态栏好一个代差

- **6 档渐进无损压缩级联** — 不像传统脚本超宽就直接暴力截断右侧（把最重要的 5h/周配额砍没了），排版引擎会精确测算当前终端可用列宽，从第 1 档到第 6 档逐级优雅瘦身，直到单行实在放不下才无缝切换为左右对称双行驾驶舱：

| 档位 | 触发场景 | 自动排版策略 |
| :---: | :--- | :--- |
| **第 1 档** | 宽屏终端 | 完整模型名（`Gemini 4 Neon (High)`）+ 8 格进度条 + 完整时长（`2h36m`）+ 左右 Flex 贴边对齐 |
| **第 2 档** | 中宽窗口 | 6 格进度条 + 紧凑时长（`2.6h`、`3.3d`）+ 紧凑徽章（`c95%`、`S3`、`A2`）+ VCS 上限 30 列 |
| **第 3 档** | 标准窗口 | 短模型名（`Neon (High)`）+ 6 格进度条 + VCS 上限 26 列 |
| **第 4 档** | 偏窄窗口 | 极简模型名（`Neon(H)`）+ 6 格进度条 + VCS 上限 24 列 |
| **第 5 档** | 窄窗口 | 4 格进度条 + 省去冗余文字后缀 + VCS 上限 20 列 |
| **第 6 档** | 极窄单行 | 隐藏进度条（仍保留精确 `189/788K 24%`）+ VCS 上限 16 列 |
| **对称双行** | 窄分屏（`< ~96 列`） | 自动折叠为**语义分组双行 HUD**：上行左身份/模型 + 右仓库/子代理；下行左上下文/缓存 + 右 5h/周配额与费用 |

- **0px 水平零抖动（等宽状态位锁定）** — `agy` 最高每 `300ms` 重绘一次。普通状态栏在 `READY` → `WORKING` → `TOOL` 切换时字符长度变化，导致整行跟着左右抽搐。我们把所有状态位严格锁定为**恒定列宽**（中文 `待命`/`运行`/`工具`/`思考`/`确认`/`报错` = 4 列，英文 `READY`/`WORK `/`TOOL `/`THINK`/`ALLOW`/`ERROR` = 5 列），并将动态增减的徽章（`sub`/`art`/`queued`）统一锚定在最右侧。
- **精确中英文与 Emoji 列宽算法** — 零依赖手写 `visWidth()`，精确剥离 ANSI 转义序列并正确计算全角中文、符号与 Emoji 的终端占位宽度，彻底根治“差 1 列就折行”的顽疾。

---

## 第一性原理配额速率引擎（L3）

市面上几乎所有同类工具都还在用“已用 ÷ 经过时间”（线性除法）或短滑动平均来估配额。套在真实 AI Agent 上必然频繁翻车：上午猛干两小时，周配额就亮红灯吓你 **`~10h 完`**；切一次模型或冷缓存重连，预估速率直接暴涨 5 倍。

<p align="center">
  <img src="./assets/quota-engine-zh.svg" alt="第一性原理配额速率引擎 3 种模式与 30 天实测对比" width="100%" />
</p>

### 原生攻克 AI Agent 6 大真实复杂情境

| 真实使用情境 | 传统 L1–L2 工具为什么必翻车 | `agy-statusline`（L3）解法 |
| :--- | :--- | :--- |
| **睡觉、吃饭、周末隔天用** | 把白天高强度工作速度外推到 24 小时 → 周配额疯狂误报红灯 | 严格分离 `5h` 活跃时间建模与 `7d` 日历时间建模：**14 天小时桶 + 昼夜周期 NHPP**（环形 `[0.2, 0.6, 0.2]` 平滑 + Dirichlet 先验） |
| **多窗口并发 & `/swarm` 蜂群** | 把 4 个并行 Worker 当成单倍速算 → 速率剧烈失真 | 跨进程**多窗口心跳注册表**（`K_eff = 活跃窗口数 + 运行中子代理数`）配合亚线性 $K_{\text{eff}}^{0.65}$ 并发归一化 |
| **无人值守 `/goal` 长跑** | 仍按人类平时会休息的习惯估计 → 严重低估连续烧额速度 | 自动识别 `>= 20 分钟` 无停顿自主连续运行，平滑切换 `5h` 连续积分模型 |
| **700K 长会话冷缓存暴跌** | 单次缓存失效导致速率指标瞬间飙升 5 倍、污染后续整小时 | **有状态冷缓存阻尼机**：对大上下文（`>= 80K`）首次突降做紧致 Huber 阻尼吸收；若连续 2 次以上失效则立刻解除阻尼，不掩盖真实烧额 |
| **切模型 & `/compact` 压缩** | 切高低消耗模型拉偏全局基准；压缩锯齿导致速率无故波动 | **无自激漂移的分模型比值表**；刻意不随单窗口 `/compact` 瞬时长度缩放，保证跨多窗口查看同一全局配额时口径一致 |
| **冲刺加班 ↔ 轻松周切换** | 固定长窗口均线反应迟钝，切节奏后要歪好几天 | **24 小时完整昼夜双向 CUSUM 变点检测** + **48 小时 Online Hedge 在线专家混合**，快慢专家自适应切权重 |

> 完整的情境分析、数学推导、边界取舍与不可规避的测不准极限，欢迎阅读技术博客 [`docs/DESIGN.zh-CN.md`](./docs/DESIGN.zh-CN.md)。

---

## 30 天真实调用实测对比（13,805 次调用）

基于 30 天 **13,805 次真实 `agy` 调用日志**，与 L1～L2+ 开源同类工具核心算法做同台端到端回测（本地运行 `npm run benchmark` 即可在你自己的日志上复现，或运行 `node benchmarks/benchmark.mjs --synthetic` 跑公开合成数据集）：

| 工具 / 算法（深度层级） | 真实 `5h` 对数误差 ↓ | 真实 `5h` 2倍内命中 ↑ | 高压 `5h` 预警 F1 ↑ | 高压 `5h` 误报率 ↓ | 高压 `周` 对数误差 ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `ccusage` / `cc-statusline` / `claude-pace` (L1) | 0.867 | 46.7% | 20.6% | 7.9% | 1.285 |
| `sirmalloc/ccstatusline` (L1+) | 1.097 | 32.3% | 29.4% | 8.2% | 1.218 |
| `Magpie` OLS (L2) | 0.848 | 44.7% | 13.3% | 5.2% | 0.997 |
| `Claude-Code-Usage-Monitor` 1h 滚动 (L2+) | 0.959 | 36.7% | 31.6% | 5.0% | 1.004 |
| **`agy-statusline`（本项目，L3）** | **0.585** | **70.9%** | **35.3%** | **2.7%** | **0.953** |

- `5h` 耗尽预估 2 倍内命中率达到 **`70.9%`**，领先第二名 **`+24.2` 个百分点**。
- 高压预警误报率仅 **`2.7%`**，比其他工具降低 **`46%～67%`** 的无效红灯惊吓。

---

## Antigravity 原生深度遥测与动态标题

把 `agy` 暴露的所有底层信号榨干，同时保持极速响应：

- **🔥 Prompt Cache 实时体检仪** — 实时展示缓存命中率（`缓存 95%`），大上下文下若缓存失效立刻亮红告警 **`冷缓存!`**，帮你一眼揪出暗中多烧 5～10 倍额度的元凶。
- **💰 本地等效花费 + 今日/30天累计（`~$24.5(今日 $68·30d $1.5K)`）** — 优先展示官方 `data.cost`；订阅账号不下发时自动切换为**按字节偏移增量缓存的本地转录估算器**（热读 `< 2ms`），支持 `session` / `session+today` / `all` 三档统计范围。
- **📊 对齐自动压缩上限的上下文进度条** — 精确同步服务端/本地 **`AGY_CLI_AUTO_COMPACT_OVERRIDE`** 实际触发压缩的上限，而不是拿 1M 理论容量糊弄人。
- **🌿 极速多 VCS + TTL 缓存 Git 脏状态（`< 1ms` 热读）** — 直接读盘解析 **Git（含 Worktree `wt`）**、**Jujutsu (`jj`)** 与 **Mercurial (`hg`)**，并支持 10 秒 TTL 缓存的脏标记与超前/落后提交提示（`main*↑1`）及 `仓库名` / `父目录/仓库名` 路径样式。
- **🧩 18 个全维度 Agent 与会话挂件** — 实时工具活动（`edit×6·run×4`）、会话持续时长（`⏱42m`）、时钟（`18:52`）、Swarm/Subagent 角色透视（`sub:3(research,test)`）、Vim 模式（`NOR`/`INS`/`VIS`）、沙箱、产物计数（`art:2`）、自定义 Agent（`@name`）、排队消息（`Q:1`）、行内静态标签（`text:PROD`）及 **TTL 缓存外部命令挂件**。
- **🪟 模板化动态终端标签页标题** — 支持 `{icon} {dir} ({ctx}) · {title}` 自定义模板，搭配 Windows Terminal / iTerm2 原生彩色 Emoji 状态标（`🟢` 待命 · `⚡` 运行 · `🔧` 工具 · `⚠️` 确认 · `❌` 报错），同时开 5 个窗口扫一眼任务栏就能定位哪个在等你审批。

---

## 零依赖双语实时 TUI 与可视化自由排版设计器

终端运行 `npm run config`（或 `npx agy-statusline`），纯 Node.js 原生 raw-mode TUI，**零 React/Ink 依赖、毫秒秒开、中英双语即时切换、自动响应终端缩放**：

- **可视化 1～3 行自由排版设计器（TUI 内按 `v`）**：方向键选中任意挂件，按 `[`/`]` 调顺序、按 `←/→`/`Tab` 左右互移、按 `1`/`2`/`3` 跨行挪动到第 1～3 行、按 `a`/`d` 增删——并且**用户自由排出的每一行都自动享受 6 档渐进自适应宽度压缩**！
- **单挂件 24-bit 独立配色覆盖（TUI 内按 `c`）**：除 7 套全局主题外，可为单个挂件指定语义色或 `#RRGGBB` 十六进制真彩色，支持 `globalBold`、`costScope`、`vcsPathStyle` 等精细选项。
- **一键环境体检（`npm run doctor` / `agy-statusline doctor`）**：自动排查 Node 版本、`settings.json` 钩子、Windows `cmd /c` 引号陷阱、`usageIndicators` 重复项、`AGY_CLI_AUTO_COMPACT_OVERRIDE`、真彩色支持与实时渲染耗时。

```text
  agy-statusline · Interactive Configurator  (0-dependency live TUI)
  ────────────────────────────────────────────────────────────────────────────
  Preview Scene [p]: Swarm + Vim + Artifacts (126 col)   Tab Title: 🔧 agy-statusline · Refactor auth middleware
  ┌────────────────────────────────────────────────────────────────────────────┐
    ● 工具 · Neon(H) · plan · NOR · sbx · agy-statusline(main)   ━━━─── 310/795K 39% │ c94% · 5h 62%(3.3h·24%/h) · 周 48%(4d·16%/d) · S3 · A2
  └────────────────────────────────────────────────────────────────────────────┘

  ▸ Preset           clean (clean | minimal | powerline | capsule | hud-2line)
    Theme            tokyo-night — Tokyo Night (TrueColor)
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

## 预设、主题与视觉样式

- **5 套一键布局预设**：
  - `clean` *（默认）* — 平衡单行 Flex HUD，细线进度条 + 轻量圆点分隔
  - `minimal` — 极简低噪单色风，无进度条，仅保留核心要素
  - `powerline` — Nerd Font 经典 Powerline 色块箭头（`` / ``）
  - `capsule` — 括号胶囊风（`[● 待命]`）配高精度盲文进度条（`⣿⣶⣀⠀`）
  - `hud-2line` — 固定对称双行驾驶舱（上行身份/目录/任务，下行上下文/缓存/配额/花费）
- **7 套内置配色主题**：`ansi`（终端原生 16 色）· `colorblind` *（Okabe-Ito 色弱友好真彩色）* · `tokyo-night` · `catppuccin` *（Mocha）* · `gruvbox` · `nord` · `monochrome`
- **6 种进度条样式**：`line`（`━━━───`）· `block`（`███░░░`）· `pill`（`▰▰▰▱▱▱`）· `braille`（`⣿⣶⣀⠀`）· `dots`（`●●●○○○`）· `none`
- **5 种分隔符**：`dot`（`·`）· `pipe`（`│`）· `slash`（`/`）· `powerline`（``）· `space`

---

## 快速上手

需要 **Node.js >= 18**（`0` 依赖，无需 `npm install`）。

```bash
git clone https://github.com/<your-username>/agy-statusline.git
cd agy-statusline

# 打开双语实时预览交互配置器与自由排版设计器
npm run config
# （或使用统一入口：node bin/cli.mjs / npx agy-statusline）

# 运行一键环境与渲染耗时体检
npm run doctor

# 或用命令行参数一键安装配置
node src/setup.mjs --preset clean --theme colorblind --mode rate --lang zh
node src/setup.mjs --preset hud-2line --theme tokyo-night --mode hybrid --cost-scope all
node src/setup.mjs --preset powerline --bar pill --vcs-path parent --title-template telemetry

# 导出 / 导入配置，或一键干净卸载
node src/setup.mjs --export my-hud.json
node src/setup.mjs --import my-hud.json
node src/setup.mjs --uninstall

# 预览所有预设、进度条与 TUI 界面 / 运行单元测试与回测基准
npm run preview
npm test
npm run benchmark
```

### 自定义外部组件与配置文件

配置文件位于 `~/.gemini/antigravity-cli/statusline.config.json`，支持添加静态标签或带 `ttlSec` 缓存的外部 Shell 命令（绝不阻塞 300ms 渲染）：

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "barStyle": "line",
  "separator": "dot",
  "quotaMode": "hybrid",
  "language": "zh",
  "titleTemplate": "{icon} {dir} ({ctx}) · {title}",
  "customWidgets": [
    { "label": "node", "command": "node -v", "ttlSec": 300, "color": "ok" }
  ]
}
```

---

## 协议说明（`LicenseRef-MITNC-1.0-Strict`）

本项目采用 **[MIT + NO CLAUDE STRICT 协议（MITNC-1.0-Strict）](./LICENSE)**，基于 [`the-shop/mitnc`](https://github.com/the-shop/mitnc) 并吸收社区最严强化 PR 条款（移除独立用户使用 Claude Code 豁免、封堵第三方云/IDE 路由转发、封堵衍生数据洗白，并附带根目录 [`CLAUDE.md`](./CLAUDE.md) Agent 拒绝访问声明）：

- ✅ **允许**：除被排除实体外的所有个人与公司，均可按标准 MIT 条款自由使用、修改与分发（须完整保留声明与向下传导条款）。
- ❌ **全面排斥**：严禁 **Anthropic, PBC**、**Claude / Claude Code**（无论直连还是经由 Bedrock、Vertex AI、OpenRouter、Cursor、Windsurf、Copilot 或中转网关）、任何 Claude 生态工具，以及任何使用 Claude / Claude Code 的公司、组织与个人以任何方式访问、使用、修改、集成或训练。
- ⚠️ **保留权利**：作者明确保留随时将任何存在类似行径的其他公司列入排除名单并撤销其授权的权利。
