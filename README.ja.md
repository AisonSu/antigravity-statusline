<div align="center">

<img src="./assets/ja/banner.svg" alt="antigravity-statusline — ゼロ依存・適応型ターミナル HUD & スマートクォータ消費ペースエンジン" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · **日本語** · [Français](./README.fr.md) · [Español](./README.es.md) · [한국어](./README.ko.md) · [Deutsch](./README.de.md) · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[クイックスタート](#クイックスタート) · [ビジュアル](#ビジュアルギャラリーと動的タブタイトル) · [適応レイアウト](#ゼロジッター-6-段階適応幅エンジン) · [スマートクォータ予測](#スマートクォータ消費ペース--枯渇予測) · [ライブ TUI](#バイリンガル-tui--ビジュアル複数行レイアウトデザイナー) · [テレメトリ](#antigravity-ネイティブテレメトリ18-ウィジェット) · [統計コックピット](#対話型の利用状況とリズム--キャッシュコックピット) · [プラグイン & SDK](#拡張性プラグインjson-テーマ--headless---json) · [アルゴリズム詳解](./docs/DESIGN.md)

</div>

---

> **Google Antigravity CLI (`agy`) 向けにネイティブ設計された、ゼロ依存のターミナル HUD、6 段階適応レイアウトエンジン、フリッカーフリーのバイリンガル TUI、動的タブタイトルスイート、高精度クォータ消費予測エンジン。**

### クイックスタート

```bash
npx antigravity-statusline
```

`npx` で実行すると**対話型ライブ設定 TUI** が起動し、軽量ランタイム（約 `45 kB`・依存 `0`）を `~/.gemini/antigravity-cli/antigravity-statusline/` へ自動ミラーリングします。そのため 300ms ごとの `agy` 再描画は純粋な `node` で **`< 5 ms`** で完了し、**`npx` の起動遅延ゼロ**かつ**キャッシュパス破損ゼロ**で動作します。

---

## なぜ `antigravity-statusline` なのか？

| 比較項目 | `antigravity-hud` / `agy-powerline` / `weby-homelab` | 一般的な L1–L2 スクリプト | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **クォータ予測** | 静的タイマーまたは単純な線形ペース | 単純な `used / elapsed` や 5 分線形フィット（短時間スパイクや週次変動に遅延） | **睡眠認識・バースト耐性バーンレートエンジン**（14,260 件の実測で `5h` / `7d` 全区分 **誤差 #1** + コールドスタート **#1**） |
| **レスポンシブ幅** | 固定複数行または基本的な折りたたみ | tmux / VS Code 分割ペインではみ出し・不自然な折り返し | **6 段階適応圧縮 + 自動 2 行フレックス HUD**、正確な CJK / Emoji 幅計算、**横揺れ 0px** |
| **対話型 TUI** | Powerline テーマ設定や Bash スクリプト | シェルスクリプトの手編集または重い React/Ink バンドル | **依存 0・バイリンガル・フリッカーフリー TUI + 1〜3 行ビジュアルデザイナー + `#RRGGBB` 配色** |
| **ゼロ通信プライバシー** | 通信なしのローカル解析 | 無防護な `git` 呼び出しやネットワークポーリングを含みがち | **CI 強制のゼロ通信・認証情報非読取監査**（`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`） |
| **テレメトリの純度** | HUD 集計、Powerline テーマ、または homelab OS 指標 | 基本的なモデル名 + Git ブランチのみ | **AI 特化の 18 ウィジェット + 動的タブタイトル**。OS / インフラ指標は **JS プラグイン / TTL `customWidgets`** にクリーン分離 |

---

## ビジュアルギャラリーと動的タブタイトル

**6 種のプリセット**（`clean`, `minimal`, `blocks`, `powerline`, `capsule`, `hud-2line`）、**5 種のスタイル**（`plain`, 24-bit シェードカード `pill`, Nerd Font 不要カラーリボン `blocks`, `powerline`, 左右対称の `capsule` — 自動 2 行スマートレイヤーにより 1 行目のピルと 2 行目のテレメトリが密着しません）、**7 種の内蔵テーマ**（**Okabe-Ito 色覚多様性対応**を含む）、**6 種のプログレスバー**（`line`, `block`, `pill`, `braille`, `dots`, `none`）、そして 5 枚のタブからツール承認待ちのウィンドウをタスクバー上で即座に判別できる**テンプレート駆動の動的タブタイトル**を備えています。

<p align="center">
  <img src="./assets/ja/themes-styles.png" alt="プリセット・テーマ・プログレスバー・動的タブタイトルのビジュアルギャラリー" width="100%" />
</p>

---

## ゼロジッター 6 段階適応幅エンジン

ターミナルを自由にリサイズしても、76 列の狭い VS Code / tmux 分割ペインで作業しても、右端のクォータを無造作に切り捨てることはありません。レイアウトソルバーが **6 段階の無損失 1 行圧縮** を順に調停してから、対称な 2 行テレメトリコックピットへシームレスに折り返します。**ユーザーが設計したカスタム行にも同じ行別保護が適用されます**。

<p align="center">
  <img src="./assets/ja/adaptive-width.png" alt="6 段階プログレッシブ幅適応のデモ" width="100%" />
</p>

- **横揺れ 0px**: 状態ラベル自体は左右対称カプセル内に余計な空白を入れず美しく収め、**外側スロット**で表示幅を厳密固定しています（日本語: `確認` / `準備` / `実行` / `呼出` / `思考` / `検証` / `認証` / `起動` / `異常` / `待機` = 4 列、英語: `Allow` / `Ready` / `Work` / `Tool` / `Think` / `Review` / `Auth` / `Init` / `Error` / `Wait`）。一時的なバッジは右端にアンカーされます。
- **正確な Unicode 幅エンジン**: ゼロ依存の `displayWidth()` が ANSI CSI シーケンスを除去し、East Asian Wide と Emoji の実表示列幅を算出するため、1 文字ズレの折り返しを解消します。

<details>
<summary><strong>6 段階プログレッシブ圧縮カスケードを確認（T1 → T6 → 自動 2 行）</strong></summary>

| 段階 | 対象幅 | 無損失圧縮ルール |
| :---: | :--- | :--- |
| **T1** | ワイド（`140+ col`） | フルモデル名（`Gemini 4 Neon (High)`）、8 セルバー、フル時間表記（`2h36m`）、両端揃えフレックス間隔 |
| **T2** | やや広め | 6 セルバー、短縮単位（`2.6h`, `3.3d`）、短縮バッジ（`c95%`, `S3`, `A2`）、VCS ≤ 30 列 |
| **T3** | 標準ペイン | 短縮モデル名（`Neon (High)`）、6 セルバー、VCS ≤ 26 列 |
| **T4** | 狭めのペイン | 極小モデル名（`Neon(H)`）、6 セルバー、VCS ≤ 24 列 |
| **T5** | 狭いペイン | 4 セルバー、冗長なテキスト接尾辞を省略、VCS ≤ 20 列 |
| **T6** | 超極狭 1 行 | バーを非表示（正確な `189/788K 24%` は維持）、VCS ≤ 16 列 |
| **2-Row** | 分割ペイン（`< ~96 col`） | バランスの取れた 2 行コックピット: 1 行目 = ID + VCS / Swarm、2 行目 = コンテキスト / キャッシュ + クォータ / コスト |

</details>

---

## スマートクォータ消費ペース & 枯渇予測

単純な `used / elapsed` の割り算や短い移動平均は実運用の AI コーディングエージェントでは破綻します。集中的な午前作業だけで**7 日間クォータに真っ赤な `~10h left`** が点滅したり、たった 1 回のコールドキャッシュ再開で速度が 5 倍に跳ね上がったりします。

<p align="center">
  <img src="./assets/ja/quota-engine.svg" alt="スマートクォータペースモードと 30 日間実測ベンチマーク" width="100%" />
</p>

### 解決する 6 つの実運用エージェントシナリオ

| 実運用シナリオ | 単純なスクリプトが破綻する理由 | `antigravity-statusline` の解決策 |
| :--- | :--- | :--- |
| **睡眠・食事・週末** | 短時間のバースト速度を 24 時間に外挿し、週次アラートを誤報 | **24h 睡眠認識リズム追跡** — 夜間のリセット空白や昼夜の偏りを無視し、週次推定を安定化 |
| **マルチウィンドウ & `/swarm`** | バックグラウンドワーカーを無視、または `gemini` / `3p` プールを混在 | **プール別共有ワーカー追跡**（`gemini` と `3p` を完全分離）— `/swarm` の開始・終了へ即座に反応 |
| **混在モデルウィンドウ & `/compact`** | ウィンドウ単位のモデル / コンテキスト補正で `Helium` と `Neon` の表示が矛盾 | **プール単位の実消費計測** — 全ウィンドウで一致した合算ペースを算出し、`/compact` 時の揺れゼロ |
| **自律 `/goal` 実行** | 夜間の無人ループにも人間と同じ休憩を仮定してしまう | `≥ 20m` 連続の自律実行を検知し、`5h` 予測を自動で補正 |
| **700K コールドキャッシュ再開スパイク** | キャッシュミス 1 ターンでバーンレートが 1 時間にわたり 5 倍へ膨張 | **コールドキャッシュスパイクフィルター**: 昼休み後など 1 回目のミス（`≥ 80K` ctx）を吸収し、連続ミスのみ即警告 |
| **繁忙週 ↔ 閑散週** | 静的平均が負荷シフトに数日単位で追従遅れ | **複数日シフト検知** — 単発の忙しい日を吸収し、2〜3 日連続でペースが変わった際に素早く適応 |

> 数式の全容・エッジケース分析・見かけだけの分単位カウントダウンを避ける理由: **[`docs/DESIGN.md`](./docs/DESIGN.md)**

<details>
<summary><strong>30 日間の直接比較ベンチマーク表（実測 14,260 コール — <code>npm run benchmark</code> で再現可能）</strong></summary>

| ツール / アルゴリズム | 校正済み `5h` 誤差 ↓ | 校正済み `5h` 2× 的中率 ↑ | 校正済み `7d` 誤差 ↓ | 高負荷 `5h` 警告 F1 ↑ | 高負荷 `5h` 誤報率 ↓ | 高負荷 `7d` 誤差 ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(静的 % のみ)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie`（線形フィット） | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor`（1h ローリング） | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline`（本ツール）** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **全 4 区分すべてで誤差 #1** — 校正済み `7d`（`0.423` vs `0.433`）および高負荷 `7d`（`0.855` vs `0.997`）で `Magpie` を上回りつつ、`5h` でも大きくリード（`68.9%` vs `45.4%`、誤報率 `2.6%`）。

</details>

---

## バイリンガル TUI & ビジュアル複数行レイアウトデザイナー

任意のターミナルで `npx antigravity-statusline` を実行すると、Windows Terminal、iTerm2、Kitty、VS Code 上で**滑らかかつフリッカーフリーに再描画**される純粋 Node.js の raw-mode TUI が起動します。

<p align="center">
  <img src="./assets/ja/tui-designer.png" alt="ゼロ依存バイリンガル TUI とビジュアル複数行レイアウトデザイナー" width="100%" />
</p>

- **レスポンシブ 2 カラム分割コックピット**: ワイド画面（`≥ 104 col`）では設定一覧とライブレイアウトデザイナーが左右に並び、両端揃えレイアウトと行全体ハイライトで操作できます（`Tab` でペイン切替、狭い分割ペインでは 1 カラムへ自動フォールバック）。
- **ビジュアル 1〜3 行デザイナー（`v`）**: ウィジェットの並び替え（`[`/`]`）、左右移動（`←/→`）、1〜3 行間の移動（`1`/`2`/`3`）、追加・削除（`a`/`d`）をすべてライブプレビューしながら編集可能です。
- **TUI キャップ / 矢印切替 & ウィジェット別 24-bit 配色（`c`）**: Nerd Font の角丸ピル（` `）、斜め矢印（` `）、またはフォント不要パディングを TUI 内で循環切替でき、任意の単一ウィジェットへセマンティックトークンまたは `#RRGGBB` 16 進カラーを上書きできます。
- **10 言語の即時切替**: `Language`（`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`）を切り替えると、左右対称カプセル、各言語体系に自然な表現、外側スロット 0px ジッター補正のままステータスバー・タブタイトル・TUI メニューが即座にローカライズされます。

---

## Antigravity ネイティブテレメトリ（18 ウィジェット）

| カテゴリ | 内蔵ウィジェット | 主な特長 |
| :--- | :--- | :--- |
| **ID & VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | 固定幅スロット状態、`< 1ms` ディスク直読みの **Git（worktree `wt` 対応）/ Jujutsu (`jj`) / Mercurial (`hg`)** + 10s TTL キャッシュの dirty / upstream（`main*↑1`） |
| **コンテキスト & クォータ** | `context` · `cache` · `quota` · `cost` | 自動圧縮上限連動のコンテキストバー + **`~N回` 圧縮までの残りターン**、**`低ヒット! -$X`** 実測損失警告、**`↑+X%`** サイレント補充バッジ、`timeZone` 基準のクォータペース & ローカル増分 USD 換算 |
| **Agent & カスタム** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | トランスクリプト増分読取によるリアルタイムツール回数（`edit×6·run×4`）と経過時間（`⏱42m`）、Swarm ロール（`sub:3(research,test)`）、インライン `text:PROD` バッジ & TTL キャッシュ外部コマンド |

> **なぜ `context` が `> 100%`（例: `794/786K 101%`）や `cache 100%` と表示されることがあるのですか？**
> - **コンテキスト `> 100%`**: 分母（`786K`）は物理ウィンドウ全体（`1,048K`）ではなく、**自動圧縮上限**（例: `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%` の場合は `0.75 × 1,048,576`）です。使用トークン数は `total_input_tokens`（欠落時は `current_usage` 各フィールドの合算へフォールバック）を採用し、HUD は意図的に `pct` を `100%` で丸め込まないため、自動圧縮が発火する直前の一時的な超過をありのまま表示します。
> - **キャッシュ `100%`**: ヒット率は `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)` を `Math.round()` で四捨五入した値です。大きなウォームコンテキストでは、`>= 99.5%` に達したターンはすべて `100%` として表示されます。

---

## 対話型の利用状況とリズム & キャッシュコックピット

`npx antigravity-statusline stats` を実行すると、ローカルの `transcript.jsonl` と `quota-log.jsonl` を対象とした**ゼロ依存・10 言語対応の対話型分析ダッシュボード**が起動します（プロンプト / 出力本文は一切読取なし、`[h]` 非表示切替付きの読取専用 `node:sqlite` タイトル表示、検索可能な IANA / `UTC±N` タイムゾーン選択、厳格な数値予算 / プラン編集対応）。

<p align="center">
  <img src="./assets/ja/stats-cache.png" alt="対話型統計コックピット: 推論負荷分布・コールドキャッシュ生存曲線・3〜30 分の日別コールド率" width="100%" />
</p>

<p align="center">
  <img src="./assets/ja/stats-rhythm.png" alt="対話型統計コックピット: 24h × 7d 概日リズム行列・実測クォータ購買力・エージェントツール習慣" width="100%" />
</p>

---

## 拡張性：プラグイン、JSON テーマ & Headless `--json`

3 つの超軽量拡張ポイントにより、コアを高速（`< 5ms`）に保ったまま自在にカスタマイズできます。

<table>
<tr>
<td width="50%" valign="top">

**1. 最小 JS プラグイン** *（障害隔離）*
`~/.gemini/antigravity-cli/statusline-plugins/` に `*.mjs` を配置します（[`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs) を参照）。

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

**2. カスタム JSON テーマ & グリフ**
`~/.gemini/antigravity-cli/statusline-themes/` に `*.json` を配置します（[`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json) を参照）。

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

**3. Headless `--json` & SDK エクスポート**
クォータエンジンとテレメトリを **tmux、Waybar、SketchyBar、VS Code** で再利用できます。
```bash
agy-payload | npx antigravity-statusline render --json
```
ライブラリエクスポート: `antigravity-statusline/rate-engine`, `/statusline`, `/themes`, `/config`, `/plugins`。

</td>
</tr>
</table>

---

## CLI コマンドと設定

動作要件: **Node.js ≥ 18**（ランタイム依存 `0`）。

| コマンド | 動作 |
| :--- | :--- |
| `npx antigravity-statusline` | 対話型バイリンガル TUI を起動して永続インストール |
| `npx antigravity-statusline update [--check]` | ユーザー設定に触れずミラーランタイム / Git クローンを更新・確認 |
| `npx antigravity-statusline replay` | 破棄可能な `quota-view.json` を破棄し、14 日分の `quota-log.jsonl` を決定論的にリプレイ再構築 |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | 利用状況・概日リズム・キャッシュ維持率・クォータ価値を表示する 10 言語対応の対話型コックピット |
| `npx antigravity-statusline doctor` | Node、`settings.json`、Windows `cmd /c` クォート、圧縮上限、描画レイテンシを診断 |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | CLI フラグによる非対話セットアップ |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | HUD 設定全体のエクスポート / インポート |
| `npx antigravity-statusline config --uninstall` | フックとミラーランタイムをクリーンに削除 |

<details>
<summary><strong><code>~/.gemini/antigravity-cli/statusline.config.json</code> 完全例 & ローカル開発コマンド</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "pill",
  "quotaMode": "hybrid",
  "language": "ja",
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
npm run config     # 対話型バイリンガル TUI & レイアウトデザイナー
npm run doctor     # 環境・描画レイテンシ診断
npm test           # 46 件のユニットテスト & ゼロ通信プライバシー監査
npm run benchmark  # 30 日間クォータベンチマークの再現（--synthetic 対応）
```

</details>

---

## ライセンス（`LicenseRef-MITNC-1.0-Strict`）

**[MIT + NO CLAUDE STRICT License (`MITNC-1.0-Strict`)](./LICENSE)** のもとで公開されています（[`the-shop/mitnc`](https://github.com/the-shop/mitnc) を基盤に、ユーザー指示による Claude Code 例外の撤廃、第三者クラウド / IDE ルーター経由のパススルー禁止、間接的利益 / ロンダリング禁止の厳格強化条項およびルート [`CLAUDE.md`](./CLAUDE.md) のアクセス拒否通知を付与）。

- ✅ **許可**: 除外対象エコシステム**外**のすべての方による個人・学術・商用利用（MIT 条項に従い著作権表示と継承条件を維持）。
- ❌ **厳格除外**: **Anthropic, PBC**、**Claude / Claude Code**（直接利用、および Bedrock、Vertex AI、OpenRouter、Cursor、Windsurf、Copilot、プロキシ経由を含む）、すべての Claude エコシステムツール、および Claude / Claude Code を利用する個人・チーム・企業。
- ⚠️ **留保権利**: 著作権者は、同様の行為を行う他の企業に対しても本除外を拡張し権利を取り消す権利を明示的に留保します。
