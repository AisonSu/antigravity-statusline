<div align="center">

<img src="./assets/banner-zh.svg" alt="antigravity-statusline — 专为 Google Antigravity CLI 打造的零依赖自适应状态栏与精准配额预估工具" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20请求%20(CI%20强校验)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · **简体中文** · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md) · [Français](./README.fr.md) · [Español](./README.es.md) · [한국어](./README.ko.md) · [Deutsch](./README.de.md) · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[一键上手](#一键上手) · [视觉画廊](#视觉画廊与动态标签页标题) · [自适应排版](#零抖动-6-档自适应宽度引擎) · [精准配额预估](#精准配额速率与耗尽预估) · [实时 TUI](#零依赖双语-tui-与可视化多行排版设计器) · [18 项遥测](#antigravity-原生深度遥测18-个内置挂件) · [统计看板](#交互式用量作息与缓存统计看板) · [插件与扩展](#轻量扩展插件json-主题与-headless---json) · [算法原理详解](./docs/DESIGN.zh-CN.md)

</div>

---

> **专为 Google Antigravity CLI (`agy`) 原生打造的零依赖自适应状态栏、双语零闪烁 TUI、动态标签页标题与更准的配额速率预估工具。**

### 一键上手

```bash
npx antigravity-statusline
```

执行后直接弹出**双语实时交互配置器**，保存时自动将仅 `~45 kB`、零依赖的纯源码镜像固化到 `~/.gemini/antigravity-cli/antigravity-statusline/`——日常每 300ms 刷新走纯 `node`（单帧渲染 **`< 5 ms`**），**0 `npx` 启动开销**、**永不因临时缓存清理而失效**。

---

## 为什么选 `antigravity-statusline`？

| 维度 | `antigravity-hud` / `agy-powerline` / `weby-homelab` | 普通 L1–L2 脚本 | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **配额速率与预估** | 静态倒计时或简单线性配速 | 线性除法或 5m 直线拟合（`5h` 滞后、高压周偏大） | **懂作息、抗突发的精准预估**（14,260 次真实调用：常规/高压 `5h` 与 `周` 误差**全榜第一** + 新用户冷启动第一） |
| **自适应宽度与防抖** | 固定多行或基础折叠 | 窄分屏爆行折断，300ms 切状态整行抽搐 | **6 档自适应压缩 + 窄屏对称双行 + 0px 刷新零抖动**，精确中英文/Emoji 列宽 |
| **交互配置与排版** | Powerline 换肤或纯脚本配置 | 手改脚本或引入笨重 React/Ink | **0 依赖双语零闪烁 TUI + 1～3 行可视化自由排版 + `#RRGGBB` 独立配色** |
| **零网络与隐私边界** | 本地离线解析（零网络） | 常直接调无保护 `git` 或外网轮询 | **CI 强校验零网络/零敏感文件读取**（`protocol.allow=never`、`core.fsmonitor=false`、`--no-optional-locks`） |
| **遥测聚焦与纯净度** | HUD 统计、主题或 Homelab 运维杂项 | 基础模型 + Git 分支 | **18 个 AI 专注挂件 + 动态窗口标题**；运维/系统指标留给 **JS 插件或 TTL 外部命令**，内核保持纯净 |

---

## 视觉画廊与动态标签页标题

内置 **6 套一键预设**（`clean` / `minimal` / `blocks` / `powerline` / `capsule` / `hud-2line`）、**5 种视觉风格**（`plain`、`pill` 24-bit 暗底胶囊、`blocks` 零 Nerd Font 拼色块、`powerline`、`capsule`——多行下自动“上行胶囊 + 下行极简”智能分层不粘连）、**7 套主题**（含 **Okabe-Ito 色弱友好真彩色**）、**6 种进度条**（`line` / `block` / `pill` / `braille` / `dots` / `none`），配套模板化**动态终端标签页标题**——同时开 5 个窗口，扫一眼任务栏就能定位哪个在等你点审批：

<p align="center">
  <img src="./assets/themes-styles-zh.png" alt="视觉画廊：5 套预设、7 套配色主题与动态终端标签页标题" width="100%" />
</p>

---

## 零抖动 6 档自适应宽度引擎

无论你在 4K 宽屏写代码，还是在 76 列窄分屏里调试，排版引擎绝不粗暴截断右侧配额，而是按 **6 档无损级联**平滑瘦身，实在放不下时无缝折叠为左右对称双行驾驶舱——**哪怕你在排版设计器里自定义了 1～3 行布局，每一行依然独立享有这套自适应保护**。

<p align="center">
  <img src="./assets/adaptive-width-zh.png" alt="零抖动 6 档渐进自适应宽度排版演示" width="100%" />
</p>

- **0px 水平零抖动**：状态胶囊内部严格对称无多余尾随空格，防抖补白置于胶囊外槽位（中文 `待命`/`运行`/`工具`/`思考`/`审查`/`确认`/`报错` = 4 列，英文 `Ready`/`Work`/`Tool`/`Think`/`Review`/`Allow`/`Error`），临时徽章全部右端锚定。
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

## 精准配额速率与耗尽预估

传统“已用 ÷ 经过时间”或短窗口滑动平均套在真实 AI Agent 上很容易翻车：上午冲刺两小时周配额就亮红灯吓你 **`可用 ~10h`**，午休回来冷缓存失效一次直接把速度吹爆 5 倍。

<p align="center">
  <img src="./assets/quota-engine-zh.svg" alt="精准配额速率 3 种模式与 30 天实测对比" width="100%" />
</p>

### 针对 AI Agent 6 大真实使用情境专门优化

| 真实使用情境 | 普通脚本为什么会算错 | `antigravity-statusline` 的解法 |
| :--- | :--- | :--- |
| **睡觉、吃饭、隔天用** | 把白天高强度速度外推到 24 小时 → 疯狂误报周红灯 | **按个人 24 小时作息对齐预测** — 自动跳过半夜重置空白，不被白天/夜晚比例带偏，周预估沉稳不恐慌 |
| **多窗口与 `/swarm`** | 漏算后台 Worker 或把 `gemini`/`3p` 混为一谈 | **多窗口实时共享并发状态**（`gemini` 与 `3p` 严格分池）— 开 Swarm 立刻响应、结束立刻回落 |
| **多窗混用模型 & `/compact`** | 按单窗模型/上下文长度缩放，导致 `Helium` 与 `Neon` 窗口速率打架 | **按配额池实测真实综合消耗** — 混开多模型各窗口口径 100% 一致，`/compact` 零抖动 |
| **无人值守 `/goal` 通宵** | 仍按人类作息假设很快停手 → 低估连续烧额 | 自动识别 `≥ 20 分钟` 无停顿连续运行，动态拉长 `5h` 续航预期 |
| **700K 冷缓存暴跌** | 午休回来首轮缓存失效把均速吹高 5 倍污染整小时 | **冷缓存突降防误判**：首次大上下文（`≥ 80K`）失效平滑吸收；连续 `≥ 2` 次失效立刻如实告警 |
| **冲刺周 ↔ 轻松周切换** | 固定历史均线反应慢，换节奏后歪好几天 | **跨天节奏切换检测**：偶发熬一夜不乱跳，连续 2～3 天明显变忙/变闲自动切入快节奏 |

> 完整算法思路、边界取舍与为什么不展示假精确到分钟的倒计时：阅读技术博客 **[`docs/DESIGN.zh-CN.md`](./docs/DESIGN.zh-CN.md)**。

<details>
<summary><strong>30 天 14,260 次真实调用端到端回测榜单（本地运行 <code>npm run benchmark</code> 可复现）</strong></summary>

| 工具 / 算法 | 真实 `5h` 误差 ↓ | 真实 `5h` 2倍内 ↑ | 真实 `周` 误差 ↓ | 高压 `5h` 预警 F1 ↑ | 高压 `5h` 误报 ↓ | 高压 `周` 误差 ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(仅静态%)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie`（直线拟合） | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor`（1h 滚动） | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline`（本项目）** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **全榜四组真实场景误差全部第一**：温和 `周` 反超 `Magpie`（`0.423` vs `0.433`），高压 `周` 降误差 **14.2%**（`0.855` vs `0.997`），`5h` 2倍内命中 `68.9%`、误报仅 `2.6%`。

</details>

---

## 零依赖双语 TUI 与可视化多行排版设计器

终端直接跑 `npx antigravity-statusline`——纯 Node.js 原生交互界面，在 Windows Terminal、iTerm2、Kitty、VS Code 终端里**顺滑零闪烁**：

<p align="center">
  <img src="./assets/tui-designer-zh.png" alt="零依赖双语实时 TUI 与可视化多行自由排版设计器" width="100%" />
</p>

- **自适应左右双栏驾驶舱**：宽终端（`≥ 104 列`）自动并排展示配置项与可视化自由排版设计器，两端对齐 + 全行高亮（`Tab` 一键切焦点，窄分屏自动回退单栏）。
- **可视化 1～3 行自由排版（按 `v`）**：`[`/`]` 调顺序、`←/→` 左右互移、`1`/`2`/`3` 跨行挪动、`a`/`d` 增删，顶部所见即所得。
- **边角/箭头直选 & 单挂件 24-bit 独立配色（按 `c`）**：TUI 内直接切换圆角胶囊（` `）、斜切箭头（` `）或零字体留白，并可为任意单个挂件指定语义色或 `#RRGGBB` 真彩色。
- **10 种语言实时切换**：拨动 `界面语言`（`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`），状态栏、标签页标题与 TUI 菜单同步切换为母语自然短词、对称胶囊内边距与外槽位 0px 零抖动对齐。

---

## Antigravity 原生深度遥测（18 个内置挂件）

| 分组 | 内置挂件 | 核心亮点 |
| :--- | :--- | :--- |
| **身份与 VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | 等宽零抖动状态位；`< 1ms` 读盘支持 **Git（含 Worktree `wt`）/ Jujutsu (`jj`) / Mercurial (`hg`)** + 10s TTL 缓存脏状态（`main*↑1`） |
| **上下文与配额** | `context` · `cache` · `quota` · `cost` | 压缩阈值对齐 + **`~N轮` 压缩倒数**；**`缓存冷! -$X`** 实测损失告警；**`↑+X%`** 静默回填徽章；`timeZone` 对齐作息预估与订阅账号本地增量 `$` 估算 |
| **Agent 与扩展** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | 复用增量读盘实时展示工具活动（`edit×6·run×4`）与会话时长（`⏱42m`）；Swarm 角色透视；行内 `text:PROD` 与 TTL 缓存外部命令挂件 |

> **为什么 `context` 会出现 `> 100%`（如 `794/786K 101%`）或 `缓存 100%`？**
> - **上下文 `> 100%`**：分母（如 `786K`）是**自动压缩阈值**（例如设置 `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%` 时为 `0.75 × 1,048,576`），而非模型 `1,048K` 的物理上限。已用 token 优先取 `total_input_tokens`（缺省累加 `current_usage` 字段），状态栏**有意不把百分比截断在 `100%`**，以便在自动压缩触发前如实提示轻微越线。
> - **缓存 `100%`**：命中率按 `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)` 计算并用 `Math.round()` 取整；大上下文连续复用缓存且当轮新增 `input_tokens` 很少（`>= 99.5%`）时就会显示 `100%`。

---

## 交互式用量、作息与缓存统计看板

执行 `npx antigravity-statusline stats` 即可打开**零依赖、10 语言交互式分析驾驶舱**，直接基于本地 `transcript.jsonl` 与 `quota-log.jsonl` 计算（绝不读取对话正文/提示词，标题仅通过只读 `node:sqlite` 读取并支持 `[h]` 一键隐藏；内置 IANA/`UTC±N` 时区模糊搜索下拉与数字输入实时拦截）：

<p align="center">
  <img src="./assets/stats-cache-zh.png" alt="交互式统计看板：推理档位、Gemini 缓存存活曲线与近 10 日 3–30m 冷淘汰率" width="100%" />
</p>

<p align="center">
  <img src="./assets/stats-rhythm-zh.png" alt="交互式统计看板：24h × 7d 作息矩阵、1% 配额实测购买力与 Agent 工作方式" width="100%" />
</p>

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
让 **tmux、Waybar、SketchyBar 或 VS Code 插件**直接复用配额引擎与遥测结果：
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
| `npx antigravity-statusline update [--check]` | 按需检查或更新镜像运行时 / 本地仓库（保留用户配置） |
| `npx antigravity-statusline replay` | 丢弃可重建视图 `quota-view.json`，从 14 天不可变事实日志 `quota-log.jsonl` 确定性重放 |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | 打开 10 语言交互式用量、作息、缓存存活率与配额实测看板 |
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
  "styleMode": "pill",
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
npm test           # 46 项单元测试与零网络隐私审计
npm run benchmark  # 复现 30 天配额回测对比（支持 --synthetic）
```

</details>

---

## 协议说明（`LicenseRef-MITNC-1.0-Strict`）

本项目采用 **[MIT + NO CLAUDE STRICT 协议（`MITNC-1.0-Strict`）](./LICENSE)**，基于 [`the-shop/mitnc`](https://github.com/the-shop/mitnc) 并吸收社区最严强化 PR 条款（移除独立用户使用 Claude Code 豁免、封堵第三方云/IDE 路由转发、封堵衍生数据洗白，并附带根目录 [`CLAUDE.md`](./CLAUDE.md) Agent 拒绝访问声明）：

- ✅ **允许**：除被排除实体外的所有个人与公司，均可按标准 MIT 条款自由使用、修改与分发（须完整保留声明与向下传导条款）。
- ❌ **全面排斥**：严禁 **Anthropic, PBC**、**Claude / Claude Code**（无论直连还是经由 Bedrock、Vertex AI、OpenRouter、Cursor、Windsurf、Copilot 或中转网关）、任何 Claude 生态工具，以及任何使用 Claude / Claude Code 的公司、组织与个人以任何方式访问、使用、修改、集成或训练。
- ⚠️ **保留权利**：作者明确保留随时将任何存在类似行径的其他公司列入排除名单并撤销其授权的权利。
