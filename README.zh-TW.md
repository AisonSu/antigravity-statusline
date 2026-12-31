<div align="center">

<img src="./assets/zh-TW/banner.svg" alt="antigravity-statusline — 專為 Google Antigravity CLI 打造的零相依自適應狀態列與精準配額預估工具" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20請求%20(CI%20強驗證)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · [简体中文](./README.zh-CN.md) · **繁體中文** · [日本語](./README.ja.md) · [Français](./README.fr.md) · [Español](./README.es.md) · [한국어](./README.ko.md) · [Deutsch](./README.de.md) · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[一鍵上手](#一鍵上手) · [視覺畫廊](#視覺畫廊與動態分頁標題) · [自適應排版](#零抖動-6-檔自適應寬度引擎) · [精準配額預估](#精準配額速率與耗盡預估) · [即時 TUI](#零相依雙語-tui-與視覺化多行排版設計器) · [18 項遙測](#antigravity-原生深度遙測18-個內建小工具) · [統計儀表板](#互動式用量作息與快取統計儀表板) · [外掛與擴充](#輕量擴充外掛json-主題與-headless---json) · [演算法原理詳解](./docs/DESIGN.zh-CN.md)

</div>

---

> **專為 Google Antigravity CLI (`agy`) 原生打造的零相依自適應狀態列、雙語零閃爍 TUI、動態分頁標題與更準確的配額速率預估工具。**

### 一鍵上手

```bash
npx antigravity-statusline
```

執行後直接彈出**雙語即時互動設定器**，儲存時自動將僅 `~45 kB`、零相依的純原始碼鏡像固定寫入 `~/.gemini/antigravity-cli/antigravity-statusline/`——日常每 300ms 更新走純 `node`（單幀繪製 **`< 5 ms`**），**0 `npx` 啟動開銷**、**永不因暫存快取清理而失效**。

---

## 為什麼選 `antigravity-statusline`？

| 維度 | `antigravity-hud` / `agy-powerline` / `weby-homelab` | 一般 L1–L2 指令碼 | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **配額速率與預估** | 靜態倒數或簡單線性配速 | 線性除法或 5m 直線擬合（`5h` 滯後、高壓週偏大） | **懂作息、抗突發的精準預估**（14,260 次真實呼叫：一般/高壓 `5h` 與 `週` 誤差**全榜第一** + 新用戶冷啟動第一） |
| **自適應寬度與防抖** | 固定多行或基礎摺疊 | 窄分割視窗爆行折斷，300ms 切狀態整行抽搐 | **6 檔自適應壓縮 + 窄螢幕對稱雙行 + 0px 更新零抖動**，精確中英文/Emoji 欄寬 |
| **互動設定與排版** | Powerline 換膚或純指令碼設定 | 手改指令碼或引入笨重 React/Ink | **0 相依雙語零閃爍 TUI + 1～3 行視覺化自由排版 + `#RRGGBB` 獨立配色** |
| **零網路與隱私邊界** | 本機離線解析（零網路） | 常直接呼叫無保護 `git` 或外網輪詢 | **CI 強驗證零網路/零敏感檔案讀取**（`protocol.allow=never`、`core.fsmonitor=false`、`--no-optional-locks`） |
| **遙測聚焦與純淨度** | HUD 統計、主題或 Homelab 維運雜項 | 基礎模型 + Git 分支 | **18 個 AI 專注小工具 + 動態視窗標題**；維運/系統指標留給 **JS 外掛或 TTL 外部指令**，核心保持純淨 |

---

## 視覺畫廊與動態分頁標題

內建 **6 套一鍵預設**（`clean` / `minimal` / `blocks` / `powerline` / `capsule` / `hud-2line`）、**5 種視覺風格**（`plain`、`pill` 24-bit 暗底膠囊、`blocks` 零 Nerd Font 拼色塊、`powerline`、`capsule`——多行下自動「上行膠囊 + 下行極簡」智慧分層不沾黏）、**7 套主題**（含 **Okabe-Ito 色盲友善真彩色**）、**6 種進度條**（`line` / `block` / `pill` / `braille` / `dots` / `none`），搭配範本化**動態終端機分頁標題**——同時開 5 個視窗，掃一眼工作列就能定位哪個在等你點核准：

<p align="center">
  <img src="./assets/zh-TW/themes-styles.png" alt="視覺畫廊：5 套預設、7 套配色主題與動態終端機分頁標題" width="100%" />
</p>

---

## 零抖動 6 檔自適應寬度引擎

無論你在 4K 寬螢幕寫程式，還是在 76 欄窄分割視窗裡除錯，排版引擎絕不粗暴截斷右側配額，而是按 **6 檔無損級聯**平滑瘦身，實在放不下時無縫摺疊為左右對稱雙行駕駛艙——**就算你在排版設計器裡自訂了 1～3 行版面，每一行依然獨立享有這套自適應保護**。

<p align="center">
  <img src="./assets/zh-TW/adaptive-width.png" alt="零抖動 6 檔漸進自適應寬度排版示範" width="100%" />
</p>

- **0px 水平零抖動**：狀態膠囊內部嚴格對稱無多餘尾隨空格，防抖補白置於膠囊外槽位（中文 `待命`/`執行`/`工具`/`思考`/`審查`/`確認`/`錯誤` = 4 欄，英文 `Ready`/`Work`/`Tool`/`Think`/`Review`/`Allow`/`Error`），臨時徽章全部右端錨定。
- **精確東亞字元與 Emoji 欄寬**：零相依 `displayWidth()` 精確剝離 ANSI 跳脫序列並計算全形中文與 Emoji 寬度，根治「差 1 欄就折行」。

<details>
<summary><strong>展開檢視 6 檔漸進壓縮級聯表（T1 → T6 → 自動對稱雙行）</strong></summary>

| 檔位 | 適用寬度 | 無損壓縮策略 |
| :---: | :--- | :--- |
| **T1** | 寬螢幕（`140+ 欄`） | 完整模型名稱（`Gemini 4 Neon (High)`）+ 8 格條 + 完整時長（`2h36m`）+ 左右 Flex 貼邊 |
| **T2** | 中寬視窗 | 6 格條 + 緊湊單位（`2.6h`、`3.3d`）+ 緊湊徽章（`c95%`、`S3`、`A2`）+ VCS ≤ 30 欄 |
| **T3** | 標準視窗 | 短模型名稱（`Neon (High)`）+ 6 格條 + VCS ≤ 26 欄 |
| **T4** | 偏窄視窗 | 極簡模型名稱（`Neon(H)`）+ 6 格條 + VCS ≤ 24 欄 |
| **T5** | 窄視窗 | 4 格條 + 省去冗餘文字後綴 + VCS ≤ 20 欄 |
| **T6** | 極窄單行 | 隱藏進度條（保留精確 `189/788K 24%`）+ VCS ≤ 16 欄 |
| **雙行** | 窄分割視窗（`< ~96 欄`） | 對稱雙行駕駛艙：上行身分 + VCS/子代理；下行上下文/快取 + 配額/費用 |

</details>

---

## 精準配額速率與耗盡預估

傳統「已用 ÷ 經過時間」或短視窗滑動平均套在真實 AI Agent 上很容易翻車：上午衝刺兩小時週配額就亮紅燈嚇你 **`可用 ~10h`**，午休回來冷快取失效一次直接把速度吹爆 5 倍。

<p align="center">
  <img src="./assets/zh-TW/quota-engine.svg" alt="精準配額速率 3 種模式與 30 天實測對比" width="100%" />
</p>

### 針對 AI Agent 6 大真實使用情境專門最佳化

| 真實使用情境 | 一般指令碼為什麼會算錯 | `antigravity-statusline` 的解法 |
| :--- | :--- | :--- |
| **睡覺、吃飯、隔天用** | 把白天高強度速度外推到 24 小時 → 瘋狂誤報週紅燈 | **按個人 24 小時作息對齊預測** — 自動跳過半夜重置空白，不被白天/夜晚比例帶偏，週預估沉穩不恐慌 |
| **多視窗與 `/swarm`** | 漏算背景 Worker 或把 `gemini`/`3p` 混為一談 | **多視窗即時共用並行狀態**（`gemini` 與 `3p` 嚴格分池）— 開 Swarm 立刻回應、結束立刻回落 |
| **多窗混用模型 & `/compact`** | 按單窗模型/上下文長度縮放，導致 `Helium` 與 `Neon` 視窗速率打架 | **按配額池實測真實綜合消耗** — 混開多模型各視窗口徑 100% 一致，`/compact` 零抖動 |
| **無人值守 `/goal` 通宵** | 仍按人類作息假設很快停手 → 低估連續燒額 | 自動辨識 `≥ 20 分鐘` 無停頓連續執行，動態拉長 `5h` 續航預期 |
| **700K 冷快取暴跌** | 午休回來首輪快取失效把均速吹高 5 倍汙染整小時 | **冷快取突降防誤判**：首次大上下文（`≥ 80K`）失效平滑吸收；連續 `≥ 2` 次失效立刻如實警示 |
| **衝刺週 ↔ 輕鬆週切換** | 固定歷史均線反應慢，換節奏後歪好幾天 | **跨日節奏切換偵測**：偶發熬一夜不亂跳，連續 2～3 天明顯變忙/變閒自動切入快節奏 |

> 完整演算法思路、邊界取捨與為什麼不顯示假精確到分鐘的倒數計時：閱讀技術文章 **[`docs/DESIGN.zh-CN.md`](./docs/DESIGN.zh-CN.md)**。

<details>
<summary><strong>30 天 14,260 次真實呼叫端對端回測榜單（本機執行 <code>npm run benchmark</code> 可重現）</strong></summary>

| 工具 / 演算法 | 真實 `5h` 誤差 ↓ | 真實 `5h` 2 倍內 ↑ | 真實 `週` 誤差 ↓ | 高壓 `5h` 預警 F1 ↑ | 高壓 `5h` 誤報 ↓ | 高壓 `週` 誤差 ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(僅靜態%)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie`（直線擬合） | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor`（1h 捲動） | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline`（本專案）** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **全榜四組真實情境誤差全部第一**：溫和 `週` 反超 `Magpie`（`0.423` vs `0.433`），高壓 `週` 降誤差 **14.2%**（`0.855` vs `0.997`），`5h` 2 倍內命中 `68.9%`、誤報僅 `2.6%`。

</details>

---

## 零相依雙語 TUI 與視覺化多行排版設計器

終端機直接跑 `npx antigravity-statusline`——純 Node.js 原生互動介面，在 Windows Terminal、iTerm2、Kitty、VS Code 終端機裡**順滑零閃爍**：

<p align="center">
  <img src="./assets/zh-TW/tui-designer.png" alt="零相依雙語即時 TUI 與視覺化多行自由排版設計器" width="100%" />
</p>

- **自適應左右雙欄駕駛艙**：寬終端機（`≥ 104 欄`）自動並排顯示設定項與視覺化自由排版設計器，兩端對齊 + 全行醒目標示（`Tab` 一鍵切焦點，窄分割視窗自動退回單欄）。
- **視覺化 1～3 行自由排版（按 `v`）**：`[`/`]` 調順序、`←/→` 左右互移、`1`/`2`/`3` 跨行挪動、`a`/`d` 增刪，頂部所見即所得。
- **邊角/箭頭直選 & 單一小工具 24-bit 獨立配色（按 `c`）**：TUI 內直接切換圓角膠囊（` `）、斜切箭頭（` `）或零字型留白，並可為任意單一小工具指定語意色或 `#RRGGBB` 真彩色。
- **10 種語言即時切換**：切換 `介面語言`（`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`），狀態列、分頁標題與 TUI 選單同步切換為母語自然短詞、對稱膠囊內距與外槽位 0px 零抖動對齊。

---

## Antigravity 原生深度遙測（18 個內建小工具）

| 分組 | 內建小工具 | 核心亮點 |
| :--- | :--- | :--- |
| **身分與 VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | 等寬零抖動狀態位；`< 1ms` 讀碟支援 **Git（含 Worktree `wt`）/ Jujutsu (`jj`) / Mercurial (`hg`)** + 10s TTL 快取髒狀態（`main*↑1`） |
| **上下文與配額** | `context` · `cache` · `quota` · `cost` | 壓縮門檻對齊 + **`~N輪` 壓縮倒數**；**`快取冷! -$X`** 實測損失警示；**`↑+X%`** 靜默回填徽章；`timeZone` 對齊作息預估與訂閱帳號本機增量 `$` 估算 |
| **Agent 與擴充** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | 重用增量讀碟即時顯示工具活動（`edit×6·run×4`）與工作階段時長（`⏱42m`）；Swarm 角色透視；行內 `text:PROD` 與 TTL 快取外部指令小工具 |

> **為什麼 `context` 會出現 `> 100%`（例如 `794/786K 101%`）或 `快取 100%`？**
> - **上下文 `> 100%`**：分母（`786K`）是**自動壓縮門檻**（例如設定 `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%` 時為 `0.75 × 1,048,576`），而非模型 `1,048K` 的物理上限。已用 token 優先取 `total_input_tokens`（缺省時加總 `current_usage` 欄位），狀態列**刻意不將 `pct` 截斷在 `100%`**，以便在自動壓縮觸發前如實提示輕微越線。
> - **快取 `100%`**：命中率按 `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)` 計算並以 `Math.round()` 四捨五入；在大型暖快取上下文中，當輪新增 `input_tokens` 極少（`>= 99.5%`）時就會顯示 `100%`。

---

## 互動式用量、作息與快取統計儀表板

執行 `npx antigravity-statusline stats` 即可開啟**零相依、10 語言互動式分析駕駛艙**，直接依據本機 `transcript.jsonl` 與 `quota-log.jsonl` 計算（絕不讀取對話內文/提示詞，標題僅透過唯讀 `node:sqlite` 讀取並支援 `[h]` 一鍵隱藏；內建 IANA/`UTC±N` 時區模糊搜尋下拉選單與數字輸入即時攔截）：

<p align="center">
  <img src="./assets/zh-TW/stats-cache.png" alt="互動式統計儀表板：推理檔位、Gemini 快取存活曲線與近 10 日 3–30m 冷淘汰率" width="100%" />
</p>

<p align="center">
  <img src="./assets/zh-TW/stats-rhythm.png" alt="互動式統計儀表板：24h × 7d 作息矩陣、1% 配額實測購買力與 Agent 工作方式" width="100%" />
</p>

---

## 輕量擴充：外掛、JSON 主題與 Headless `--json`

只保留 3 個零負擔的高槓桿擴充口，核心始終維持 `< 5ms` 極速與 0 外部相依：

<table>
<tr>
<td width="50%" valign="top">

**1. 極簡 JS 外掛** *（自帶例外隔離）*
把 `*.mjs` 放入 `~/.gemini/antigravity-cli/statusline-plugins/`（範例見 [`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs)）：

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

**2. 外部 JSON 主題包與自訂字形**
把 `*.json` 放入 `~/.gemini/antigravity-cli/statusline-themes/`（範例見 [`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json)）：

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

**3. Headless `--json` 遙測串流與 SDK 匯出**
讓 **tmux、Waybar、SketchyBar 或 VS Code 擴充功能**直接重用配額引擎與遙測結果：
```bash
agy-payload | npx antigravity-statusline render --json
```
套件匯出：`antigravity-statusline/rate-engine`、`/statusline`、`/themes`、`/config`、`/plugins`。

</td>
</tr>
</table>

---

## 指令速查與設定檔

需要 **Node.js ≥ 18**（`0` 外部相依）。

| 指令 | 說明 |
| :--- | :--- |
| `npx antigravity-statusline` | 開啟雙語即時 TUI 並自動鏡像固定安裝 |
| `npx antigravity-statusline update [--check]` | 按需檢查或更新鏡像執行階段 / 本機存放庫（保留使用者設定） |
| `npx antigravity-statusline replay` | 丟棄可重建檢視 `quota-view.json`，從 14 天不可變事實日誌 `quota-log.jsonl` 確定性重播 |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | 開啟 10 語言互動式用量、作息、快取存活率與配額實測儀表板 |
| `npx antigravity-statusline doctor` | 一鍵健檢 Node、`settings.json`、Windows `cmd /c` 引號、壓縮上限與單幀耗時 |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | 命令列非互動一鍵安裝設定 |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | 匯出 / 匯入整套狀態列設定包 |
| `npx antigravity-statusline config --uninstall` | 一鍵乾淨解除安裝掛鉤與本機鏡像資料夾 |

<details>
<summary><strong>展開檢視完整 <code>~/.gemini/antigravity-cli/statusline.config.json</code> 範例與本機開發指令</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "pill",
  "quotaMode": "hybrid",
  "language": "zh-TW",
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
npm run config     # 開啟雙語 TUI 與自由排版設計器
npm run doctor     # 一鍵環境與繪製耗時健檢
npm test           # 46 項單元測試與零網路隱私稽核
npm run benchmark  # 重現 30 天配額回測對比（支援 --synthetic）
```

</details>

---

## 授權條款說明（`LicenseRef-MITNC-1.0-Strict`）

本專案採用 **[MIT + NO CLAUDE STRICT 授權條款（`MITNC-1.0-Strict`）](./LICENSE)**，基於 [`the-shop/mitnc`](https://github.com/the-shop/mitnc) 並吸收社群最嚴格強化 PR 條款（移除獨立用戶使用 Claude Code 豁免、封堵第三方雲端/IDE 路由轉發、封堵衍生資料洗白，並附帶根目錄 [`CLAUDE.md`](./CLAUDE.md) Agent 拒絕存取聲明）：

- ✅ **允許**：除被排除實體外的所有個人與公司，均可按標準 MIT 條款自由使用、修改與散布（須完整保留聲明與向下傳導條款）。
- ❌ **全面排斥**：嚴禁 **Anthropic, PBC**、**Claude / Claude Code**（無論直連還是經由 Bedrock、Vertex AI、OpenRouter、Cursor、Windsurf、Copilot 或中轉閘道）、任何 Claude 生態系工具，以及任何使用 Claude / Claude Code 的公司、組織與個人以任何方式存取、使用、修改、整合或訓練。
- ⚠️ **保留權利**：作者明確保留隨時將任何存在類似行徑的其他公司列入排除名單並撤銷其授權的權利。
