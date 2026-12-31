<div align="center">

<img src="./assets/ko/banner.svg" alt="antigravity-statusline — 제로 의존성 적응형 터미널 HUD 및 스마트 쿼터 속도 엔진" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md) · [Français](./README.fr.md) · [Español](./README.es.md) · **한국어** · [Deutsch](./README.de.md) · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[빠른 시작](#빠른-시작) · [비주얼 갤러리](#비주얼-갤러리--동적-탭-제목) · [적응형 레이아웃](#무지터-6단계-적응형-너비-엔진) · [스마트 쿼터 엔진](#스마트-쿼터-소모-속도-및-소진-예측) · [라이브 TUI](#이중-언어-tui--시각적-다중-행-레이아웃-디자이너) · [텔레메트리](#antigravity-네이티브-텔레메트리-18개-위젯) · [통계 콕핏](#대화형-사용량-리듬-및-캐시-콕핏) · [플러그인 및 SDK](#확장성-플러그인-json-테마-및-headless---json) · [알고리즘 심층 분석](./docs/DESIGN.md)

</div>

---

> **제로 의존성 터미널 HUD, 6단계 적응형 레이아웃 엔진, 무플리커 이중 언어 TUI, 동적 탭 제목 모음, 고정밀 쿼터 소모 속도 엔진 — Google Antigravity CLI(`agy`) 전용 네이티브 설계.**

### 빠른 시작

```bash
npx antigravity-statusline
```

`npx`로 실행하면 **실시간 대화형 설정기**가 열리고 초경량 런타임(`~45 kB`, 의존성 `0`)이 `~/.gemini/antigravity-cli/antigravity-statusline/`에 자동 미러링됩니다. 따라서 이후 300ms마다 일어나는 `agy` 재그리기는 순수 `node`로 **`< 5 ms` 렌더링 시간**에 동작하며, **`npx` 실행 지연**이나 **깨진 캐시 경로 문제**가 전혀 없습니다.

---

## 왜 `antigravity-statusline`인가?

| 비교 항목 | `antigravity-hud` / `agy-powerline` / `weby-homelab` | 일반 L1–L2 스크립트 | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **쿼터 예측** | 정적 타이머 또는 단순 선형 속도 계산 | 단순 `used / elapsed` 또는 5분 선형 회귀(집중 작업·주간 급증에 취약) | **수면 시간 인식·버스트 방어 소모 속도 엔진** (`5h`·`7d` 전 구간 최저 오차 **#1** + 실측 14,260건 콜드 스타트 **#1**) |
| **반응형 너비** | 고정 다중 행 또는 기본 축소 | tmux 및 VS Code 분할 창에서 넘치거나 줄바꿈 깨짐 | **6단계 적응형 압축 + 자동 2행 플렉스 HUD**, 정확한 CJK/한글/이모지 폭 계산, **0px 수평 흔들림** |
| **대화형 TUI** | Powerline 테마/설정 또는 Bash 스크립트 | 셸 스크립트 수동 편집 또는 무거운 React/Ink 번들 | **의존성 0 이중 언어 무플리커 TUI + 1–3행 시각적 레이아웃 디자이너 + `#RRGGBB` 색상** |
| **제로 네트워크 개인정보 보호** | 제로 네트워크 로컬 파싱 | 보호되지 않은 `git` 호출이나 외부 네트워크 폴링 빈번 | **CI 강제 제로 네트워크 및 자격 증명 비접근 감사** (`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`) |
| **텔레메트리 및 순수성** | HUD 집계, Powerline 테마 또는 홈랩 OS 부가 지표 혼재 | 기본 모델 + Git 브랜치 | **18개 AI 특화 위젯 + 동적 탭 제목**; 홈랩/인프라 지표는 **JS 플러그인 / TTL `customWidgets`**로 깔끔하게 분리 |

---

## 비주얼 갤러리 & 동적 탭 제목

**6개 프리셋**(`clean`, `minimal`, `blocks`, `powerline`, `capsule`, `hud-2line`), **5개 비주얼 스타일**(`plain`, `pill` 24비트 음영 카드, `blocks` Nerd Font 불필요 컬러 리본, `powerline`, `capsule` — 1행 필과 2행 텔레메트리가 서로 붙지 않도록 자동 2행 스마트 계층 분리 지원), **7개 내장 테마**(**Okabe-Ito 색각 이상 친화** 포함), **6종 진행률 바**(`line`, `block`, `pill`, `braille`, `dots`, `none`), 그리고 **템플릿 기반 동적 터미널 탭 제목**을 선택해 작업 표시줄에서 5개 탭 중 도구 승인을 기다리는 탭을 즉시 찾아낼 수 있습니다.

<p align="center">
  <img src="./assets/ko/themes-styles.png" alt="프리셋, 테마, 진행률 바, 동적 탭 제목 비주얼 갤러리" width="100%" />
</p>

---

## 무지터 6단계 적응형 너비 엔진

터미널 크기를 자유롭게 조절하거나 76컬럼의 좁은 VS Code / tmux 분할 창에서도 편하게 작업하세요. 오른쪽의 쿼터를 무작정 잘라 내는 대신, 레이아웃 솔버가 **6단계 무손실 한 줄 압축**을 차례로 적용한 뒤 대칭형 2행 텔레메트리 콕핏으로 매끄럽게 전환합니다. **사용자가 직접 설계한 커스텀 행에도 동일한 행별 보호가 적용됩니다.**

<p align="center">
  <img src="./assets/ko/adaptive-width.png" alt="6단계 점진적 반응형 너비 적응 데모" width="100%" />
</p>

- **0px 수평 흔들림 방지**: 상태 캡슐 내부는 앞뒤 공백 없이 대칭 여백(`1ch`)을 유지하고, 수평 흔들림 방지용 고정 슬롯 정렬은 캡슐 **바깥쪽**에 적용됩니다(한국어: `확인` / `대기` / `실행` / `도구` / `생각` / `검토` / `인증` / `시작` / `오류` / `보류` = 모두 4열; 영어: `Allow` / `Ready` / `Work` / `Tool` / `Think` / `Review` / `Auth` / `Init` / `Error` / `Wait`). 일시적인 배지는 맨 오른쪽에 고정됩니다.
- **정확한 유니코드 폭 엔진**: 제로 의존성 `displayWidth()`가 ANSI CSI 시퀀스를 제거하고 실제 동아시아 전각(East Asian Wide) 및 이모지 열 너비를 계산해 1열 차이 줄바꿈 오류를 없앱니다.

<details>
<summary><strong>6단계 점진적 압축 단계 살펴보기 (T1 → T6 → 자동 2행)</strong></summary>

| 단계 | 대상 너비 | 무손실 압축 규칙 |
| :---: | :--- | :--- |
| **T1** | 넓은 창 (`140+ col`) | 전체 모델명 (`Gemini 4 Neon (High)`), 8칸 바, 전체 시간 표기 (`2h36m`), 양끝 정렬 여백 |
| **T2** | 중간 넓은 창 | 6칸 바, 축약 단위 (`2.6h`, `3.3d`), 축약 배지 (`c95%`, `S3`, `A2`), VCS ≤ 30열 |
| **T3** | 표준 분할 창 | 짧은 모델명 (`Neon (High)`), 6칸 바, VCS ≤ 26열 |
| **T4** | 좁은 분할 창 | 초단축 모델명 (`Neon(H)`), 6칸 바, VCS ≤ 24열 |
| **T5** | 협소한 창 | 4칸 바, 중복 텍스트 접미사 생략, VCS ≤ 20열 |
| **T6** | 초협소 1행 | 바 숨김(정확한 `189/788K 24%` 수치 유지), VCS ≤ 16열 |
| **2-Row** | 분할 창 (`< ~96 col`) | 균형 2행 콕핏: 1행 = 식별 정보 + VCS/Swarm, 2행 = 컨텍스트/캐시 + 쿼터/비용 |

</details>

---

## 스마트 쿼터 소모 속도 및 소진 예측

단순한 `used / elapsed` 나눗셈이나 짧은 이동 평균은 실제 AI 코딩 에이전트 환경에서 쉽게 무너집니다. 오전 집중 작업 한 번으로 주간 쿼터에 **`~10h 남음` 빨간 경고**를 띄우거나, 콜드 캐시 재개 1회만으로 속도를 5배 폭증시킵니다.

<p align="center">
  <img src="./assets/ko/quota-engine.svg" alt="스마트 쿼터 속도 모드 및 30일 실측 벤치마크" width="100%" />
</p>

### 해결한 6가지 실제 에이전트 시나리오

| 실제 시나리오 | 단순 스크립트가 틀리는 이유 | `antigravity-statusline`의 해결 방식 |
| :--- | :--- | :--- |
| **수면, 식사 및 주말** | 순간 작업 속도를 24시간으로 외삽해 주간 고갈 오경보 발생 | **24시간 수면 인식 리듬 추적** — 야간 리셋 공백과 주야간 편차를 무시해 주간 추정치를 안정적으로 유지 |
| **다중 창 및 `/swarm`** | 백그라운드 워커를 무시하거나 `gemini`/`3p` 풀을 혼합 | **풀별 공유 워커 추적** (`gemini`와 `3p` 분리) — `/swarm` 시작·종료 시 즉시 반영 |
| **혼합 모델 창 및 `/compact`** | 창별 모델/컨텍스트 스케일링으로 `Helium`과 `Neon` 창의 수치가 모순 | **풀 단위 실제 소모량 측정** — 모든 창에서 동일한 합산 속도 유지, `/compact` 흔들림 제로 |
| **자율 `/goal` 실행** | 무인 야간 루프에도 사람이 쉬는 공백을 가정 | `≥ 20m` 연속 자율 실행을 감지해 `5h` 예측치를 자동 보정 |
| **700K 콜드 캐시 재개 급증** | 캐시 미스 턴 1회로 1시간 동안 소모 속도가 5배로 폭증 | **콜드 캐시 스파이크 필터**: 점심 이후 첫 캐시 미스(`≥ 80K` ctx)를 흡수하고, 반복 발생 시 즉시 경고 |
| **집중 주간 ↔ 한가한 주간** | 정적 평균이 작업량 변화보다 며칠씩 늦게 반응 | **다일 추세 전환 감지** — 하루짜리 바쁜 날은 흡수하고, 2–3일 연속 추세가 바뀌면 빠르게 적응 |

> 전체 수식, 엣지 케이스 분석, 그리고 허위 분 단위 카운트다운을 피하는 이유: **[`docs/DESIGN.md`](./docs/DESIGN.md)**.

<details>
<summary><strong>30일 정면 비교 벤치마크 표 (실제 호출 14,260건 — <code>npm run benchmark</code>로 재현 가능)</strong></summary>

| 도구 / 알고리즘 | 일반 `5h` 오차 ↓ | 일반 `5h` 2× 적중 ↑ | 일반 `7d` 오차 ↓ | 고부하 `5h` 경고 F1 ↑ | 고부하 `5h` 오탐률 ↓ | 고부하 `7d` 오차 ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(정적 %만 표시)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` (선형 회귀) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` (1h 롤링) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline` (본 도구)** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **4개 전 구간 최저 오차 #1** — 일반 `7d`(`0.423` vs `0.433`)와 고부하 `7d`(`0.855` vs `0.997`) 모두에서 `Magpie`를 앞서며, `5h` 구간도 압도(`68.9%` vs `45.4%`, 오탐률 `2.6%`).

</details>

---

## 이중 언어 TUI & 시각적 다중 행 레이아웃 디자이너

어떤 터미널에서든 `npx antigravity-statusline`을 실행하세요 — 순수 Node.js raw-mode TUI가 Windows Terminal, iTerm2, Kitty, VS Code에서 **부드럽고 깜빡임 없이** 다시 그려집니다.

<p align="center">
  <img src="./assets/ko/tui-designer.png" alt="제로 의존성 이중 언어 TUI 및 시각적 다중 행 레이아웃 디자이너" width="100%" />
</p>

- **반응형 2열 분할 창 콕핏**: 넓은 터미널(`≥ 104 col`)에서는 설정과 라이브 레이아웃 디자이너가 나란히 배치되며 양끝 정렬과 전체 행 하이라이트를 지원합니다(`Tab`으로 창 전환, 좁은 분할 창에서는 1열로 자연스럽게 폴백).
- **시각적 1–3행 디자이너 (`v`)**: 위젯 순서 변경(`[`/`]`), 좌 ↔ 우 이동(`←/→`), 1–3행 간 이동(`1`/`2`/`3`), 추가/삭제(`a`/`d`)를 수행하며 모든 변경 사항을 실시간 미리보기로 확인합니다.
- **TUI 캡/화살표 및 위젯별 24비트 색상 (`c`)**: TUI 안에서 Nerd Font 둥근 필(` `), 사선 화살표(` `) 또는 폰트 불필요 패딩을 순환 전환하고, 개별 위젯에 시맨틱 토큰이나 `#RRGGBB` 16진수 색상을 지정할 수 있습니다.
- **10개 언어 즉시 전환**: `Language`(`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`)를 바꾸면 대칭 캡슐, 언어별 자연스러운 표현, 캡슐 바깥 슬롯 기반 0px 흔들림 정렬을 유지한 채 상태 표시줄, 탭 제목, TUI 메뉴가 모두 즉시 현지화됩니다.

---

## Antigravity 네이티브 텔레메트리 (18개 위젯)

| 분류 | 내장 위젯 | 주요 기능 |
| :--- | :--- | :--- |
| **식별 및 VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | 대칭 캡슐 + 바깥 슬롯 고정 폭 상태, `< 1ms` 디스크 직접 파싱 **Git(worktree `wt` 포함) / Jujutsu (`jj`) / Mercurial (`hg`)** + 10초 TTL 캐시 dirty/upstream(`main*↑1`) |
| **컨텍스트 및 쿼터** | `context` · `cache` · `quota` · `cost` | 자동 압축 한도 정렬 컨텍스트 바 + **압축까지 `~N턴`** 예측; **`캐시 미스! -$X`** 실측 손실 경고; **`↑+X%`** 무음 충전 배지; `timeZone` 정렬 쿼터 속도 및 로컬 증분 USD 추정 |
| **에이전트 및 확장** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | 증분 트랜스크립트 읽기로 집계하는 실시간 도구 호출 수(`edit×6·run×4`) 및 경과 시간(`⏱42m`); Swarm 역할(`sub:3(research,test)`); 인라인 `text:PROD` 배지 및 TTL 캐시 셸 위젯 |

> **왜 `context`가 `> 100%`(예: `794/786K 101%`)로 표시되거나 `cache 100%`가 나타날 수 있나요?**
> - **컨텍스트 `> 100%`**: 분모(`786K`)는 전체 `1,048K` 물리 컨텍스트 창이 아니라 **자동 압축 한도**(예: `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%`일 때 `0.75 × 1,048,576`)입니다. 사용 토큰 수는 `total_input_tokens`(없으면 `current_usage` 필드 합산으로 폴백)를 사용하며, HUD는 의도적으로 `pct`를 `100%`로 제한하지 않으므로 자동 압축이 발동하기 직전의 일시적인 초과분을 있는 그대로 보여 줍니다.
> - **캐시 `100%`**: 적중률은 `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)`를 `Math.round()`로 반올림해 계산하므로, 큰 웜 컨텍스트에서는 `>= 99.5%`에 도달한 모든 턴이 `100%`로 표시됩니다.

---

## 대화형 사용량, 리듬 및 캐시 콕핏

`npx antigravity-statusline stats`를 실행하면 로컬 `transcript.jsonl`과 `quota-log.jsonl`을 분석하는 **제로 의존성 10개 언어 대화형 분석 대시보드**가 열립니다(프롬프트/출력 본문 읽기 제로, `[h]` 숨김 토글이 있는 읽기 전용 `node:sqlite` 제목 표시, 검색 가능한 IANA/`UTC±N` 시간대 선택기, 엄격한 숫자 예산/플랜 편집 지원):

<p align="center">
  <img src="./assets/ko/stats-cache.png" alt="대화형 통계 콕핏: 추론 강도, 콜드 캐시 생존 곡선, 3-30분 일별 콜드율" width="100%" />
</p>

<p align="center">
  <img src="./assets/ko/stats-rhythm.png" alt="대화형 통계 콕핏: 24h x 7d 일주기 매트릭스, 실측 쿼터 구매력, 에이전트 도구 습관" width="100%" />
</p>

---

## 확장성: 플러그인, JSON 테마 및 Headless `--json`

초경량 확장 포인트 3가지로 코어 속도(`< 5ms`)를 유지하면서 무한한 커스터마이징을 제공합니다.

<table>
<tr>
<td width="50%" valign="top">

**1. 미니멀 JS 플러그인** *(장애 격리)*
`~/.gemini/antigravity-cli/statusline-plugins/`에 `*.mjs` 파일을 넣으세요([`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs) 참고):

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

**2. 커스텀 JSON 테마 및 글리프**
`~/.gemini/antigravity-cli/statusline-themes/`에 `*.json` 파일을 넣으세요([`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json) 참고):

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

**3. Headless `--json` 및 SDK 내보내기**
**tmux, Waybar, SketchyBar, VS Code**에서 쿼터 엔진과 텔레메트리를 그대로 재사용할 수 있습니다:
```bash
agy-payload | npx antigravity-statusline render --json
```
라이브러리 내보내기: `antigravity-statusline/rate-engine`, `/statusline`, `/themes`, `/config`, `/plugins`.

</td>
</tr>
</table>

---

## CLI 명령어 및 설정

**Node.js ≥ 18**이 필요합니다(런타임 의존성 `0`).

| 명령어 | 동작 |
| :--- | :--- |
| `npx antigravity-statusline` | 대화형 이중 언어 TUI 실행 및 영구 설치 |
| `npx antigravity-statusline update [--check]` | 사용자 설정을 건드리지 않고 미러 런타임 / git 클론 확인 또는 업데이트 |
| `npx antigravity-statusline replay` | 폐기 가능한 `quota-view.json`을 버리고 14일 `quota-log.jsonl`을 결정론적으로 재생 |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | 대화형 10개 언어 사용량, 일주기 리듬, 캐시 생존율 및 쿼터 가치 콕핏 |
| `npx antigravity-statusline doctor` | Node, `settings.json`, Windows `cmd /c` 따옴표 처리, 압축 한도 및 렌더 지연 진단 |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | CLI 플래그 기반 비대화형 설정 |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | 전체 HUD 설정 공유 또는 복원 |
| `npx antigravity-statusline config --uninstall` | 훅과 미러 런타임을 깔끔하게 제거 |

<details>
<summary><strong>전체 <code>~/.gemini/antigravity-cli/statusline.config.json</code> 예시 및 로컬 개발 명령어</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "pill",
  "quotaMode": "hybrid",
  "language": "ko",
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
npm run config     # 대화형 이중 언어 TUI 및 레이아웃 디자이너
npm run doctor     # 환경 및 렌더 지연 진단
npm test           # 46개 단위 테스트 및 제로 네트워크 개인정보 감사 테스트
npm run benchmark  # 30일 쿼터 벤치마크 재현 (--synthetic 지원)
```

</details>

---

## 라이선스 (`LicenseRef-MITNC-1.0-Strict`)

**[MIT + NO CLAUDE STRICT License (`MITNC-1.0-Strict`)](./LICENSE)**에 따라 배포됩니다. [`the-shop/mitnc`](https://github.com/the-shop/mitnc)를 기반으로 커뮤니티 엄격 강화 조항(사용자 지시 기반 Claude Code 예외 불허, 서드파티 클라우드/IDE 라우터 경유 불허, 간접 수익/세탁 금지 및 루트 [`CLAUDE.md`](./CLAUDE.md) 접근 거부 고지 포함)을 적용했습니다.

- ✅ **허용**: 제외 생태계 **외부**의 모든 사람에게 MIT 조건(고지 및 승계 유지)에 따른 무료 개인·학술·상업적 사용을 허용합니다.
- ❌ **엄격 제외**: **Anthropic, PBC**, **Claude / Claude Code**(직접 또는 Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot, 프록시 경유), 모든 Claude 생태계 도구, 그리고 Claude / Claude Code를 사용하는 모든 사용자·팀·기업을 제외합니다.
- ⚠️ **권리 유보**: 저작권자는 유사한 행위를 하는 다른 기업에 대해 이 제외 조항을 확장하고 권한을 철회할 권리를 명시적으로 유보합니다.
