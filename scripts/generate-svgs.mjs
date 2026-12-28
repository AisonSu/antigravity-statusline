#!/usr/bin/env node
// Zero-dependency data-driven SVG generator for all 10 README languages.
// Single source of truth: pulls live state/cache/quota/title tokens from `src/i18n.mjs`
// and live TUI chrome strings from `src/tui-i18n.mjs` so graphics never drift from code.
//
// Usage:
//   node scripts/generate-svgs.mjs              # regenerate all 10 languages (50 SVGs)
//   node scripts/generate-svgs.mjs --lang ja    # regenerate a single language
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGUAGE_NAMES, STATUS_I18N, TITLE_I18N, VALID_LANGUAGES } from '../src/i18n.mjs';
import { displayWidth } from '../src/statusline.mjs';
import { TUI_I18N } from '../src/tui-i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = path.join(ROOT, 'assets');

const MONO_FONT = "'JetBrains Mono', 'Cascadia Code', Consolas, Menlo, 'Noto Sans Mono CJK SC', 'Noto Sans Mono CJK JP', 'Noto Sans Mono CJK KR', monospace";
const SANS_FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans CJK SC', 'Noto Sans CJK JP', 'Noto Sans CJK KR', sans-serif";

function esc(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function approxPx(str, fontSize, isMono = true) {
  // Conservative width estimate so CJK, Cyrillic, German, and fallback fonts never clip inside SVG rects.
  const dw = displayWidth(String(str));
  return dw * fontSize * (isMono ? 0.64 : 0.60);
}

function clampText(str, maxCols) {
  if (displayWidth(str) <= maxCols) return str;
  let out = '';
  let w = 0;
  for (const ch of str) {
    const cw = displayWidth(ch);
    if (w + cw + 1 > maxCols) break;
    out += ch;
    w += cw;
  }
  return `${out}…`;
}

const SVG_COPY = {
  en: {
    tabDemo: 'Build interactive TUI',
    bannerSub: 'Zero-jitter adaptive terminal HUD, sleep-aware quota engine & live 10-language TUI',
    pills: ['0 Deps', '6-Tier Responsive', 'Smart Quota', 'Live TUI'],
    previewTag: 'LIVE HUD PREVIEW  ·  Tokyo Night  ·  126 col',
    previewRight: '< 1ms VCS · 0px Jitter',
    galTitle: 'Visual Styles, Built-In Themes & Dynamic Tab Titles',
    galRight: '6 presets · 5 styles · 7 themes · 10 langs',
    cleanSub: 'Tokyo Night · Balanced 1-line flex HUD (default)',
    plSub: 'Catppuccin Mocha · State-colored blocks + semantic right alerts (arrow / slant / flat)',
    pillSub: 'Okabe-Ito Colorblind-Safe · 24-bit bg-cell pills (pad · 0-font) + cold-cache alert',
    hudSub: 'hud-2line + styleMode: pill (Row 1 bg-cell pills · Row 2 plain gauges)',
    tabTitleHead: 'DYNAMIC TAB TITLES',
    tabFix: 'Fix',
    themesLabel: 'Themes:',
    themesMore: '+ custom *.json packs',
    adTitle: '6-Tier Progressive Responsive Layout Engine — Same Session, Any Terminal Width',
    adRight: '0px jitter · symmetric capsules · exact CJK width',
    t1Tag: '148 col · Tier 1',
    t1Desc: 'Full model + 8-cell bar + full durations + flex-justified gap',
    t4Tag: '108 col · Tier 4',
    t4Desc: 'Auto-compacts model, bar & units — still 1 crisp line',
    lockTitle: 'Exterior-Slot Lock',
    lockNote: 'Symmetric 1ch · 0px jitter',
    r2Tag: '76 col · Auto 2-Row',
    r2Desc: 'Narrow tmux / VS Code split pane',
    whyTitle: 'Why it never breaks in narrow splits',
    why1: '• Row 1 groups Identity (left) + VCS & Swarm (right)',
    why2: '• Row 2 groups Context & Cache (left) + Quota & Cost (right)',
    why3: '• Never truncates blindly or triggers ugly terminal wrap',
    cascade: 'Cascade:  T1 (full, 8-bar)  →  T2 (compact, 6-bar)  →  T3 (short)  →  T4 (tiny)  →  T5 (4-bar)  →  T6 (no bar)  →  Auto 2-Row',
    qTitle: 'Smart Quota Pace & Run-Out Engine — 3 Honest Modes & 30-Day Real Backtest',
    qRight: '14,260 real calls · #1 across 5h & 7d',
    qLeftHead: 'Pick Your Philosophy: 3 Built-In Display Modes',
    rateDesc: '(Default) Objective empirical burn pace; tints yellow/red on risk',
    hybDesc: 'Calm rate normally; appends !~ETA only if exhausting early',
    etaDesc: 'Honest coarse time-to-empty (no fake minute countdowns)',
    qRightHead: '5h ETA Within 2x Accuracy (↑ Higher is Better)',
    oursName: 'antigravity-sl (Ours)',
    kpi1Sub: 'vs 4.9–8.1% others',
    kpi2Sub: '#1 beats Magpie OLS',
    kpi3Sub: '-14% vs Magpie 0.997',
    tuiScene: 'Normal (126 col)',
    tuiTitleShort: 'agy-sl · Build TUI',
  },
  zh: {
    tabDemo: '构建交互式 TUI',
    bannerSub: '零抖动自适应状态栏、懂作息的配额速率引擎与 10 语言实时 TUI 配置器',
    pills: ['零依赖', '6 档自适应', '精准配额', '实时 TUI'],
    previewTag: '实时状态栏预览  ·  Tokyo Night  ·  126 列',
    previewRight: '< 1ms VCS · 0px 零抖动',
    galTitle: '视觉风格、内置配色主题与动态标签页标题',
    galRight: '6 预设 · 5 风格 · 7 主题 · 10 语言',
    cleanSub: 'Tokyo Night · 均衡单行弹性 HUD（默认）',
    plSub: 'Catppuccin Mocha · 状态驱动拼色块 + 右侧语义告警（箭头 / 斜切 / 零字体平切）',
    pillSub: 'Okabe-Ito 色弱友好 · 24-bit 背景单元格卡片（pad · 0-font）+ 冷缓存告警',
    hudSub: 'hud-2line + pill 风格（上行色块卡片 · 下行纯文本遥测）',
    tabTitleHead: '动态标签页标题',
    tabFix: '修复',
    themesLabel: '主题:',
    themesMore: '+ 自定义 *.json 主题包',
    adTitle: '6 档渐进自适应宽度引擎 — 同一会话，任意终端宽度',
    adRight: '0px 零抖动 · 对称胶囊 · 精确 CJK 列宽',
    t1Tag: '148 列 · 档位 1',
    t1Desc: '完整模型名 + 8 格条 + 完整时长 + 左右贴边对齐',
    t4Tag: '108 列 · 档位 4',
    t4Desc: '自动精简模型、进度条与单位 — 仍保持利落单行',
    lockTitle: '外槽位防抖锁',
    lockNote: '对称 1ch 内边距 · 0px 抖动',
    r2Tag: '76 列 · 自动双行',
    r2Desc: '窄分屏 tmux / VS Code 窗格',
    whyTitle: '为什么窄分屏绝不爆行截断',
    why1: '• 上行聚拢 身份状态（左）+ VCS 与并发子代理（右）',
    why2: '• 下行聚拢 上下文与缓存（左）+ 配额与费用（右）',
    why3: '• 绝不粗暴截断右侧配额，也不触发终端丑陋折行',
    cascade: '级联策略:  T1 (完整, 8格)  →  T2 (紧凑, 6格)  →  T3 (短模型)  →  T4 (极简)  →  T5 (4格)  →  T6 (无条)  →  对称双行',
    qTitle: '精准配额速率与耗尽预估 — 3 种模式与 30 天真实回测',
    qRight: '14,260 次真实调用 · 5h 与周全榜第一',
    qLeftHead: '按习惯选风格：3 种内置显示模式',
    rateDesc: '（默认）客观实测消耗速度，超速风险自动变黄/红',
    hybDesc: '安全时只看速度；会提前耗尽时才追加 !~ETA',
    etaDesc: '诚实粗粒度续航区间（不伪造假精确分钟倒计时）',
    qRightHead: '5h 预估 2 倍内命中率（↑ 越高越好）',
    oursName: 'antigravity-sl（本项目）',
    kpi1Sub: '对比竞品 4.9–8.1%',
    kpi2Sub: '反超 Magpie 线性拟合',
    kpi3Sub: '较 Magpie 降 14%',
    tuiScene: '常规 (126 列)',
    tuiTitleShort: 'agy-sl · 构建 TUI',
  },
  'zh-TW': {
    tabDemo: '建置互動式 TUI',
    bannerSub: '零抖動自適應狀態列、懂作息的配額速率引擎與 10 語言即時 TUI 設定器',
    pills: ['零相依', '6 檔自適應', '精準配額', '即時 TUI'],
    previewTag: '即時狀態列預覽  ·  Tokyo Night  ·  126 欄',
    previewRight: '< 1ms VCS · 0px 零抖動',
    galTitle: '視覺風格、內建配色主題與動態分頁標題',
    galRight: '6 預設 · 5 風格 · 7 主題 · 10 語言',
    cleanSub: 'Tokyo Night · 均衡單行彈性 HUD（預設）',
    plSub: 'Catppuccin Mocha · 狀態驅動拼色塊 + 右側語意警示（箭頭 / 斜切 / 無字型平切）',
    pillSub: 'Okabe-Ito 色覺友善 · 24-bit 背景儲存格卡片（pad · 0-font）+ 快取冷警示',
    hudSub: 'hud-2line + pill 風格（上行色塊卡片 · 下行純文字遙測）',
    tabTitleHead: '動態分頁標題',
    tabFix: '修復',
    themesLabel: '主題:',
    themesMore: '+ 自訂 *.json 主題包',
    adTitle: '6 檔漸進自適應寬度引擎 — 同一工作階段，任意終端寬度',
    adRight: '0px 零抖動 · 對稱膠囊 · 精準 CJK 欄寬',
    t1Tag: '148 欄 · 檔位 1',
    t1Desc: '完整模型名 + 8 格條 + 完整時長 + 左右貼邊對齊',
    t4Tag: '108 欄 · 檔位 4',
    t4Desc: '自動精簡模型、進度條與單位 — 仍維持俐落單行',
    lockTitle: '外槽位防抖鎖',
    lockNote: '對稱 1ch 內距 · 0px 抖動',
    r2Tag: '76 欄 · 自動雙行',
    r2Desc: '窄分割 tmux / VS Code 窗格',
    whyTitle: '為何窄分割絕不爆行截斷',
    why1: '• 上行集中 身分狀態（左）+ VCS 與並行子代理（右）',
    why2: '• 下行集中 上下文與快取（左）+ 配額與費用（右）',
    why3: '• 絕不粗暴截斷右側配額，也不觸發醜陋折行',
    cascade: '級聯策略:  T1 (完整, 8格)  →  T2 (緊湊, 6格)  →  T3 (短模型)  →  T4 (極簡)  →  T5 (4格)  →  T6 (無條)  →  對稱雙行',
    qTitle: '精準配額速率與耗盡預估 — 3 種模式與 30 天真實回測',
    qRight: '14,260 次真實呼叫 · 5h 與週全榜第一',
    qLeftHead: '依習慣選風格：3 種內建顯示模式',
    rateDesc: '（預設）客觀實測消耗速度，超速風險自動轉黃/紅',
    hybDesc: '安全時只看速度；提前耗盡時才追加 !~ETA',
    etaDesc: '誠實粗粒度續航區間（不偽造假精確分鐘倒數）',
    qRightHead: '5h 預估 2 倍內命中率（↑ 越高越好）',
    oursName: 'antigravity-sl（本專案）',
    kpi1Sub: '對比競品 4.9–8.1%',
    kpi2Sub: '反超 Magpie 線性擬合',
    kpi3Sub: '較 Magpie 降 14%',
    tuiScene: '常規 (126 欄)',
    tuiTitleShort: 'agy-sl · 建置 TUI',
  },
  ja: {
    tabDemo: '対話型 TUI を構築',
    bannerSub: '横揺れゼロの適応型 HUD、生活リズム対応クォータ予測＆10 言語ライブ TUI',
    pills: ['依存 0', '6 段階適応', '精密予測', 'ライブ TUI'],
    previewTag: 'ライブ HUD プレビュー  ·  Tokyo Night  ·  126 列',
    previewRight: '< 1ms VCS · 横揺れ 0px',
    galTitle: 'スタイル・内蔵テーマ・動的タブタイトル一覧',
    galRight: '6 プリセット · 5 スタイル · 7 テーマ · 10 言語',
    cleanSub: 'Tokyo Night · バランス重視の 1 行フレックス HUD（既定）',
    plSub: 'Catppuccin Mocha · 状態色ブロック＋右側セマンティック警告（矢印 / 斜め / フラット）',
    pillSub: 'Okabe-Ito 色覚配慮 · 24-bit 背景セル（pad · 0-font）＋キャッシュ警告',
    hudSub: 'hud-2line + pill（1 行目セルカード · 2 行目テキスト計器）',
    tabTitleHead: '動的タブタイトル',
    tabFix: '修正',
    themesLabel: 'テーマ:',
    themesMore: '+ カスタム *.json',
    adTitle: '6 段階プログレッシブ幅適応エンジン — どんなターミナル幅でも崩れない',
    adRight: '横揺れ 0px · 対称カプセル · 正確な全角幅',
    t1Tag: '148 列 · Tier 1',
    t1Desc: '完全モデル名 + 8 セルバー + 完全時間 + 左右両端揃え',
    t4Tag: '108 列 · Tier 4',
    t4Desc: 'モデル・バー・単位を自動圧縮し 1 行に収める',
    lockTitle: '外側スロット固定',
    lockNote: '対称 1ch · 横揺れ 0px',
    r2Tag: '76 列 · 自動 2 行',
    r2Desc: '狭い tmux / VS Code 分割ペイン',
    whyTitle: '狭い分割ペインでも崩れない理由',
    why1: '• 1 行目: 状態・モデル（左）+ VCS・Swarm（右）',
    why2: '• 2 行目: コンテキスト・キャッシュ（左）+ クォータ・費用（右）',
    why3: '• 右端クォータを切り捨てず醜い折り返しも防止',
    cascade: '圧縮順:  T1 (完全, 8セル)  →  T2 (6セル)  →  T3 (短縮名)  →  T4 (極小)  →  T5 (4セル)  →  T6 (バー無)  →  自動 2 行',
    qTitle: 'スマートクォータ予測エンジン — 3 モード＆30 日実測バックテスト',
    qRight: '実測 14,260 コール · 5h / 週 誤差 1 位',
    qLeftHead: '好みに応じて選べる 3 つの表示モード',
    rateDesc: '（既定）実測の消費ペースを表示。危険時のみ黄/赤に変化',
    hybDesc: '通常は速度のみ。枯渇が早い時だけ !~ETA を追加',
    etaDesc: '誠実な粗い枯渇目安（偽の分単位カウントダウンなし）',
    qRightHead: '5h 予測 2 倍以内的中率（↑ 高いほど優秀）',
    oursName: 'antigravity-sl (本ツール)',
    kpi1Sub: '他ツール 4.9–8.1%',
    kpi2Sub: 'Magpie 線形回帰超え',
    kpi3Sub: 'Magpie 比 -14%',
    tuiScene: '通常 (126 列)',
    tuiTitleShort: 'agy-sl · TUI 構築',
  },
  ko: {
    tabDemo: '대화형 TUI 구축',
    bannerSub: '흔들림 제로 적응형 HUD, 생활 리듬 인식 쿼터 엔진 & 10개 언어 라이브 TUI',
    pills: ['의존성 0', '6단계 적응', '정밀 예측', '라이브 TUI'],
    previewTag: '실시간 HUD 미리보기  ·  Tokyo Night  ·  126열',
    previewRight: '< 1ms VCS · 0px 흔들림',
    galTitle: '시각 스타일, 내장 테마 및 동적 탭 제목',
    galRight: '6 프리셋 · 5 스타일 · 7 테마 · 10개 언어',
    cleanSub: 'Tokyo Night · 균형 잡힌 1행 플렉스 HUD (기본)',
    plSub: 'Catppuccin Mocha · 상태 색상 블록 + 우측 의미 경고 (화살표 / 사선 / 평면)',
    pillSub: 'Okabe-Ito 색각 친화 · 24-bit 배경 셀 카드 (pad · 0-font) + 캐시 미스 경고',
    hudSub: 'hud-2line + pill (1행 배경 카드 · 2행 일반 게이지)',
    tabTitleHead: '동적 탭 제목',
    tabFix: '수정',
    themesLabel: '테마:',
    themesMore: '+ 사용자 *.json 팩',
    adTitle: '6단계 반응형 너비 엔진 — 같은 세션, 어떤 터미널 폭에서도 깔끔하게',
    adRight: '0px 흔들림 · 대칭 캡슐 · 정확한 한글 폭',
    t1Tag: '148열 · Tier 1',
    t1Desc: '전체 모델명 + 8칸 바 + 전체 시간 + 양끝 정렬',
    t4Tag: '108열 · Tier 4',
    t4Desc: '모델·바·단위를 자동 축약해 깔끔한 1행 유지',
    lockTitle: '바깥 슬롯 고정',
    lockNote: '대칭 1ch · 0px 흔들림',
    r2Tag: '76열 · 자동 2행',
    r2Desc: '좁은 tmux / VS Code 분할 창',
    whyTitle: '좁은 창에서도 깨지지 않는 이유',
    why1: '• 1행: 상태·모델 (좌) + VCS·Swarm (우)',
    why2: '• 2행: 컨텍스트·캐시 (좌) + 쿼터·비용 (우)',
    why3: '• 우측 쿼터 잘림과 보기 싫은 줄바꿈 원천 차단',
    cascade: '압축 순서:  T1 (전체, 8칸)  →  T2 (6칸)  →  T3 (단축)  →  T4 (초소)  →  T5 (4칸)  →  T6 (바 숨김)  →  자동 2행',
    qTitle: '스마트 쿼터 속도 & 소진 예측 — 3가지 모드 및 30일 실측 백테스트',
    qRight: '실제 14,260회 호출 · 5h / 주간 오차 1위',
    qLeftHead: '취향에 따라 선택하는 3가지 표시 모드',
    rateDesc: '(기본) 객관적 실측 소모 속도; 위험 시 노랑/빨강 강조',
    hybDesc: '평소엔 속도만; 조기 소진 예상 시에만 !~ETA 추가',
    etaDesc: '정직한 대략적 소진 시점 (가짜 분 단위 카운트다운 없음)',
    qRightHead: '5h 예측 2배 이내 적중률 (↑ 높을수록 우수)',
    oursName: 'antigravity-sl (본 도구)',
    kpi1Sub: '타 도구 4.9–8.1%',
    kpi2Sub: 'Magpie 선형회귀 우위',
    kpi3Sub: 'Magpie 대비 -14%',
    tuiScene: '일반 (126열)',
    tuiTitleShort: 'agy-sl · TUI 구축',
  },
  fr: {
    tabDemo: 'Construire TUI',
    bannerSub: 'HUD adaptatif sans gigue, moteur de quota intelligent et TUI en 10 langues',
    pills: ['0 Dép.', '6 Niveaux', 'Quota Fin', 'TUI Live'],
    previewTag: 'APERÇU HUD LIVE  ·  Tokyo Night  ·  126 col',
    previewRight: '< 1ms VCS · 0px Gigue',
    galTitle: 'Styles visuels, thèmes intégrés et titres dynamiques',
    galRight: '6 presets · 5 styles · 7 thèmes · 10 langues',
    cleanSub: 'Tokyo Night · HUD flex équilibré 1 ligne (défaut)',
    plSub: 'Catppuccin Mocha · Blocs colorés par état + alertes sémantiques à droite',
    pillSub: 'Okabe-Ito daltonien · Cellules 24-bit (pad · 0-font) + alerte cache froid',
    hudSub: 'hud-2line + pill (L1 cartes 24-bit · L2 texte épuré)',
    tabTitleHead: 'TITRES DYNAMIQUES',
    tabFix: 'Fix',
    themesLabel: 'Thèmes :',
    themesMore: '+ packs *.json',
    adTitle: 'Moteur de largeur adaptative à 6 niveaux — Même session, toute largeur',
    adRight: '0px gigue · capsules symétriques · CJK exact',
    t1Tag: '148 col · Niv. 1',
    t1Desc: 'Modèle complet + barre 8 + durées complètes + aligné bords',
    t4Tag: '108 col · Niv. 4',
    t4Desc: 'Compacte modèle, barre et unités sur 1 seule ligne',
    lockTitle: 'Emplacement externe',
    lockNote: '1ch symétrique · 0px gigue',
    r2Tag: '76 col · Auto 2L',
    r2Desc: 'Volet étroit tmux / VS Code',
    whyTitle: 'Pourquoi les volets étroits restent nets',
    why1: '• L1 : Identité (gauche) + VCS & Swarm (droite)',
    why2: '• L2 : Contexte & cache (gauche) + Quota & coût (droite)',
    why3: '• Aucune coupure brutale ni retour à la ligne laid',
    cascade: 'Cascade :  T1 (8c)  →  T2 (6c)  →  T3 (court)  →  T4 (mini)  →  T5 (4c)  →  T6 (sans barre)  →  Auto 2 lignes',
    qTitle: 'Moteur de quota intelligent — 3 modes et benchmark réel 30 jours',
    qRight: '14 260 appels réels · #1 sur 5h et 7d',
    qLeftHead: '3 modes intégrés selon votre préférence',
    rateDesc: '(Défaut) Rythme réel objectif ; jaune/rouge si risque',
    hybDesc: 'Calme en normal ; ajoute !~ETA si épuisement rapide',
    etaDesc: 'Estimation grossière honnête (sans fausses minutes)',
    qRightHead: 'Précision 2x sur ETA 5h (↑ plus haut = mieux)',
    oursName: 'antigravity-sl (Nous)',
    kpi1Sub: 'vs 4.9–8.1% autres',
    kpi2Sub: '#1 bat Magpie OLS',
    kpi3Sub: '-14% vs Magpie 0.997',
    tuiScene: 'Normal (126 col)',
    tuiTitleShort: 'agy-sl · TUI',
  },
  es: {
    tabDemo: 'Crear TUI vivo',
    bannerSub: 'HUD adaptativo sin saltos, motor inteligente de cuota y TUI en 10 idiomas',
    pills: ['0 Deps', '6 Niveles', 'Cuota Real', 'TUI Vivo'],
    previewTag: 'VISTA PREVIA HUD  ·  Tokyo Night  ·  126 col',
    previewRight: '< 1ms VCS · 0px Salto',
    galTitle: 'Estilos visuales, temas integrados y títulos dinámicos',
    galRight: '6 presets · 5 estilos · 7 temas · 10 idiomas',
    cleanSub: 'Tokyo Night · HUD flex equilibrado de 1 fila (predet.)',
    plSub: 'Catppuccin Mocha · Bloques por estado + alertas semánticas a la derecha',
    pillSub: 'Okabe-Ito daltónico · Celdas 24-bit (pad · 0-font) + alerta caché fría',
    hudSub: 'hud-2line + pill (F1 tarjetas 24-bit · F2 texto limpio)',
    tabTitleHead: 'TÍTULOS DINÁMICOS',
    tabFix: 'Fix',
    themesLabel: 'Temas:',
    themesMore: '+ paquetes *.json',
    adTitle: 'Motor adaptativo de 6 niveles — Misma sesión, cualquier ancho',
    adRight: '0px salto · cápsulas simétricas · CJK exacto',
    t1Tag: '148 col · Nivel 1',
    t1Desc: 'Modelo completo + barra 8 + duraciones completas + flex',
    t4Tag: '108 col · Nivel 4',
    t4Desc: 'Compacta modelo, barra y unidades en 1 fila limpia',
    lockTitle: 'Ranura exterior',
    lockNote: '1ch simétrico · 0px salto',
    r2Tag: '76 col · Auto 2F',
    r2Desc: 'Panel estrecho tmux / VS Code',
    whyTitle: 'Por qué nunca se rompe en splits estrechos',
    why1: '• F1: Identidad (izq.) + VCS y Swarm (der.)',
    why2: '• F2: Contexto y caché (izq.) + Cuota y costo (der.)',
    why3: '• Nunca corta la cuota ni provoca saltos de línea feos',
    cascade: 'Cascada:  T1 (8c)  →  T2 (6c)  →  T3 (corto)  →  T4 (mini)  →  T5 (4c)  →  T6 (sin barra)  →  Auto 2 filas',
    qTitle: 'Motor inteligente de cuota — 3 modos y prueba real de 30 días',
    qRight: '14,260 llamadas reales · #1 en 5h y 7d',
    qLeftHead: 'Elige tu enfoque: 3 modos integrados',
    rateDesc: '(Predet.) Ritmo real objetivo; alerta amarilla/roja',
    hybDesc: 'Tasa calma; añade !~ETA solo si se agota antes',
    etaDesc: 'Estimación gruesa honesta (sin minutos falsos)',
    qRightHead: 'Precisión 2x en ETA 5h (↑ mayor es mejor)',
    oursName: 'antigravity-sl (Nosotros)',
    kpi1Sub: 'vs 4.9–8.1% otros',
    kpi2Sub: '#1 supera a Magpie',
    kpi3Sub: '-14% vs Magpie 0.997',
    tuiScene: 'Normal (126 col)',
    tuiTitleShort: 'agy-sl · TUI',
  },
  de: {
    tabDemo: 'TUI erstellen',
    bannerSub: 'Adaptives Terminal-HUD ohne Wackeln, Quota-Engine & Live-TUI in 10 Sprachen',
    pills: ['0 Deps', '6 Stufen', 'Smart Quota', 'Live-TUI'],
    previewTag: 'LIVE-HUD-VORSCHAU  ·  Tokyo Night  ·  126 Sp.',
    previewRight: '< 1ms VCS · 0px Jitter',
    galTitle: 'Stile, integrierte Themes & dynamische Tab-Titel',
    galRight: '6 Presets · 5 Stile · 7 Themes · 10 Sprachen',
    cleanSub: 'Tokyo Night · Ausgewogenes 1-Zeilen-Flex-HUD (Standard)',
    plSub: 'Catppuccin Mocha · Statusblöcke + semantische Warnungen rechts',
    pillSub: 'Okabe-Ito barrierefrei · 24-bit Zellen (pad · 0-font) + KALT!-Alarm',
    hudSub: 'hud-2line + pill (Z1 24-bit-Karten · Z2 Klartext)',
    tabTitleHead: 'DYNAMISCHE TAB-TITEL',
    tabFix: 'Fix',
    themesLabel: 'Themes:',
    themesMore: '+ eigene *.json-Packs',
    adTitle: '6-stufige Breitenanpassung — Gleiche Sitzung, jede Terminalbreite',
    adRight: '0px Jitter · symmetrische Kapseln · CJK ex.',
    t1Tag: '148 Sp. · Stufe 1',
    t1Desc: 'Voller Modellname + 8er-Balken + volle Dauer + Flex',
    t4Tag: '108 Sp. · Stufe 4',
    t4Desc: 'Komprimiert Modell, Balken & Einheit auf 1 Zeile',
    lockTitle: 'Außen-Slot-Sperre',
    lockNote: '1ch symmetrisch · 0px Jitter',
    r2Tag: '76 Sp. · Auto 2Z',
    r2Desc: 'Schmales tmux- / VS-Code-Pane',
    whyTitle: 'Warum schmale Splits sauber bleiben',
    why1: '• Z1: Identität (links) + VCS & Swarm (rechts)',
    why2: '• Z2: Kontext & Cache (links) + Quota & Kosten (rechts)',
    why3: '• Kein Abschneiden oder hässlicher Zeilenumbruch',
    cascade: 'Kaskade:  T1 (8er)  →  T2 (6er)  →  T3 (kurz)  →  T4 (mini)  →  T5 (4er)  →  T6 (ohne Balken)  →  Auto 2 Zeilen',
    qTitle: 'Intelligente Quota-Engine — 3 Modi & 30-Tage-Realtest',
    qRight: '14.260 echte Aufrufe · #1 in 5h & 7d',
    qLeftHead: '3 eingebaute Anzeigemodi nach Geschmack',
    rateDesc: '(Standard) Objektives Tempo; Gelb/Rot bei Risiko',
    hybDesc: 'Ruhige Rate; hängt !~ETA nur bei Engpass an',
    etaDesc: 'Ehrliche grobe Restzeit (keine Fake-Minuten)',
    qRightHead: '5h-ETA 2x-Trefferquote (↑ höher ist besser)',
    oursName: 'antigravity-sl (Wir)',
    kpi1Sub: 'vs 4.9–8.1% andere',
    kpi2Sub: '#1 schlägt Magpie',
    kpi3Sub: '-14% vs Magpie 0.997',
    tuiScene: 'Normal (126 Sp.)',
    tuiTitleShort: 'agy-sl · TUI',
  },
  'pt-BR': {
    tabDemo: 'Criar TUI vivo',
    bannerSub: 'HUD adaptativo sem tremor, motor inteligente de cota e TUI em 10 idiomas',
    pills: ['0 Deps', '6 Níveis', 'Cota Real', 'TUI Vivo'],
    previewTag: 'PRÉVIA HUD LIVE  ·  Tokyo Night  ·  126 col',
    previewRight: '< 1ms VCS · 0px Tremor',
    galTitle: 'Estilos visuais, temas integrados e títulos dinâmicos',
    galRight: '6 presets · 5 estilos · 7 temas · 10 idiomas',
    cleanSub: 'Tokyo Night · HUD flex equilibrado de 1 linha (padrão)',
    plSub: 'Catppuccin Mocha · Blocos por estado + alertas semânticos à direita',
    pillSub: 'Okabe-Ito daltônico · Células 24-bit (pad · 0-font) + alerta FRIO!',
    hudSub: 'hud-2line + pill (L1 cartões 24-bit · L2 texto limpo)',
    tabTitleHead: 'TÍTULOS DINÂMICOS',
    tabFix: 'Fix',
    themesLabel: 'Temas:',
    themesMore: '+ pacotes *.json',
    adTitle: 'Motor adaptativo de 6 níveis — Mesma sessão, qualquer largura',
    adRight: '0px tremor · cápsulas simétricas · CJK exato',
    t1Tag: '148 col · Nível 1',
    t1Desc: 'Modelo completo + barra 8 + durações completas + flex',
    t4Tag: '108 col · Nível 4',
    t4Desc: 'Compacta modelo, barra e unidades em 1 linha limpa',
    lockTitle: 'Slot externo',
    lockNote: '1ch simétrico · 0px tremor',
    r2Tag: '76 col · Auto 2L',
    r2Desc: 'Painel estreito tmux / VS Code',
    whyTitle: 'Por que nunca quebra em splits estreitos',
    why1: '• L1: Identidade (esq.) + VCS e Swarm (dir.)',
    why2: '• L2: Contexto e cache (esq.) + Cota e custo (dir.)',
    why3: '• Nunca corta a cota nem causa quebras feias',
    cascade: 'Cascata:  T1 (8c)  →  T2 (6c)  →  T3 (curto)  →  T4 (mini)  →  T5 (4c)  →  T6 (sem barra)  →  Auto 2 linhas',
    qTitle: 'Motor inteligente de cota — 3 modos e benchmark real de 30 dias',
    qRight: '14,260 chamadas reais · #1 em 5h e 7d',
    qLeftHead: 'Escolha seu estilo: 3 modos integrados',
    rateDesc: '(Padrão) Ritmo real objetivo; amarelo/vermelho no risco',
    hybDesc: 'Taxa calma; anexa !~ETA só se esgotar cedo',
    etaDesc: 'Estimativa grossa honesta (sem minutos falsos)',
    qRightHead: 'Precisão 2x no ETA 5h (↑ maior é melhor)',
    oursName: 'antigravity-sl (Nós)',
    kpi1Sub: 'vs 4.9–8.1% outros',
    kpi2Sub: '#1 supera Magpie',
    kpi3Sub: '-14% vs Magpie 0.997',
    tuiScene: 'Normal (126 col)',
    tuiTitleShort: 'agy-sl · TUI',
  },
  ru: {
    tabDemo: 'Живой TUI',
    bannerSub: 'Адаптивный HUD без дёрганья, точный движок квоты и TUI на 10 языках',
    pills: ['0 Завис.', '6 Уровней', 'Квота #1', 'Live TUI'],
    previewTag: 'ПРЕВЬЮ HUD  ·  Tokyo Night  ·  126 кол.',
    previewRight: '< 1ms VCS · 0px Дрожание',
    galTitle: 'Визуальные стили, темы и динамические заголовки вкладок',
    galRight: '6 пресетов · 5 стилей · 7 тем · 10 языков',
    cleanSub: 'Tokyo Night · Сбалансированный однострочный HUD (по умолч.)',
    plSub: 'Catppuccin Mocha · Блоки состояний + семантические тревоги справа',
    pillSub: 'Okabe-Ito для дальтоников · 24-bit ячейки (pad · 0-font) + ПРОМАХ!',
    hudSub: 'hud-2line + pill (С1 24-bit карточки · С2 чистый текст)',
    tabTitleHead: 'ЗАГОЛОВКИ ВКЛАДОК',
    tabFix: 'Фикс',
    themesLabel: 'Темы:',
    themesMore: '+ свои *.json паки',
    adTitle: '6-уровневый адаптивный движок — Одна сессия, любая ширина',
    adRight: '0px дёрганья · симм. капсулы · точный CJK',
    t1Tag: '148 кол. · Ур. 1',
    t1Desc: 'Полная модель + шкала 8 + полное время + flex',
    t4Tag: '108 кол. · Ур. 4',
    t4Desc: 'Сжимает модель, шкалу и единицы в 1 строку',
    lockTitle: 'Внешний слот',
    lockNote: '1ch симм. · 0px дёрганья',
    r2Tag: '76 кол. · Авто 2С',
    r2Desc: 'Узкий сплит tmux / VS Code',
    whyTitle: 'Почему узкие сплиты не ломаются',
    why1: '• С1: Статус и модель (слева) + VCS и Swarm (справа)',
    why2: '• С2: Контекст и кэш (слева) + Квота и цена (справа)',
    why3: '• Не обрезает квоту и не рвёт строку переносом',
    cascade: 'Каскад:  T1 (8)  →  T2 (6)  →  T3 (коротк.)  →  T4 (мини)  →  T5 (4)  →  T6 (без шкалы)  →  Авто 2 строки',
    qTitle: 'Умный движок квоты — 3 режима и 30-дневный тест',
    qRight: '14 260 реальных вызовов · #1 по 5h и 7d',
    qLeftHead: '3 встроенных режима на выбор',
    rateDesc: '(По умолч.) Объективный темп; жёлтый/красный риск',
    hybDesc: 'Спокойный темп; !~ETA только при раннем расходе',
    etaDesc: 'Честный грубый прогноз (без фальшивых минут)',
    qRightHead: 'Точность 2x для ETA 5h (↑ выше — лучше)',
    oursName: 'antigravity-sl (Мы)',
    kpi1Sub: 'vs 4.9–8.1% другие',
    kpi2Sub: '#1 лучше Magpie',
    kpi3Sub: '-14% к Magpie 0.997',
    tuiScene: 'Обычный (126 кол.)',
    tuiTitleShort: 'agy-sl · TUI',
  },
};

function loadEmbedUri(embedDir, lang, file) {
  if (!embedDir) return '';
  const full = path.join(embedDir, lang, file);
  if (!fs.existsSync(full)) return '';
  return `data:image/png;base64,${fs.readFileSync(full).toString('base64')}`;
}

function renderBanner(lang, embedDir = '') {
  const s = STATUS_I18N[lang];
  const copy = SVG_COPY[lang];
  const wk = s.weeklyLabel;
  const stripUri = loadEmbedUri(embedDir, lang, 'banner-strip.png');

  // Layout top-right pills dynamically right-to-left so wider languages never collide with wordmark.
  let rightX = 892;
  const pillSvg = [...copy.pills]
    .reverse()
    .map((label, revIdx) => {
      const idx = copy.pills.length - 1 - revIdx;
      const colors = ['#7dcfff', '#bb9af7', '#9ece6a', '#e0af68'];
      const w = Math.max(66, Math.ceil(approxPx(label, 11, false) + 24));
      const x = rightX - w;
      rightX = x - 8;
      return `    <rect x="${x}" y="68" width="${w}" height="25" rx="12.5" fill="url(#pillGlow)" stroke="#3b4261"/>\n    <text x="${x + w / 2}" y="84.5" text-anchor="middle" fill="${colors[idx]}">${esc(label)}</text>`;
    })
    .reverse()
    .join('\n');

  const tabTxt = `antigravity-statusline · ${copy.tabDemo}`;
  const tabW = Math.max(250, Math.min(430, Math.ceil(approxPx(tabTxt, 11, true) + 42)));
  const bannerRightPlain = `189/788K 24% │ c95% · 5h 77%(2.6h·8.9%/h) · ${wk} 57%(3.3d·12%/d)`;
  const bannerBarX = Math.max(410, Math.floor(876 - approxPx(bannerRightPlain, 10.2, true) - 48));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 236" width="920" height="236" role="img" aria-label="antigravity-statusline banner (${esc(lang)})">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f111a"/>
      <stop offset="55%" stop-color="#161826"/>
      <stop offset="100%" stop-color="#1a1d2e"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7dcfff"/>
      <stop offset="48%" stop-color="#bb9af7"/>
      <stop offset="100%" stop-color="#9ece6a"/>
    </linearGradient>
    <linearGradient id="pillGlow" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7dcfff" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#bb9af7" stop-opacity="0.16"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="916" height="232" rx="14" fill="url(#bg)" stroke="#2f354d" stroke-width="1.5"/>
  <rect x="2" y="2" width="916" height="36" rx="14" fill="#131624"/>
  <rect x="2" y="24" width="916" height="14" fill="#131624"/>
  <line x1="2" y1="38" x2="918" y2="38" stroke="#262b40" stroke-width="1"/>
  <circle cx="24" cy="20" r="5.5" fill="#f7768e"/>
  <circle cx="42" cy="20" r="5.5" fill="#e0af68"/>
  <circle cx="60" cy="20" r="5.5" fill="#9ece6a"/>
  <rect x="86" y="9" width="${tabW}" height="22" rx="6" fill="#1c2033" stroke="#2c324b" stroke-width="1"/>
  <circle cx="101" cy="20" r="4" fill="#9ece6a"/>
  <text x="112" y="24" fill="#c0caf5" font-family="${MONO_FONT}" font-size="11">${esc(tabTxt)}</text>
  <text x="896" y="24" text-anchor="end" fill="#565f89" font-family="${MONO_FONT}" font-size="11">Google Antigravity CLI (agy)</text>
  <text x="34" y="94" fill="url(#accentGrad)" font-family="${MONO_FONT}" font-size="30" font-weight="800" letter-spacing="-0.8">antigravity-statusline</text>
  <g font-family="${SANS_FONT}" font-size="11" font-weight="600">
${pillSvg}
  </g>
  <text x="36" y="126" fill="#a9b1d6" font-family="${SANS_FONT}" font-size="14">${esc(copy.bannerSub)}</text>
  <rect x="28" y="148" width="864" height="62" rx="9" fill="#0d0f18" stroke="#292e42" stroke-width="1.2"/>
  <line x1="42" y1="168" x2="878" y2="168" stroke="#1f2335" stroke-width="1"/>
  <text x="44" y="162" fill="#565f89" font-family="${MONO_FONT}" font-size="10.5">${esc(copy.previewTag)}</text>
  <text x="876" y="162" text-anchor="end" fill="#565f89" font-family="${MONO_FONT}" font-size="10.5">${esc(copy.previewRight)}</text>
  ${stripUri ? `<image x="34" y="172" width="852" height="34" preserveAspectRatio="xMidYMid meet" href="${stripUri}"/>` : `<g font-family="${MONO_FONT}" font-size="10.2">
    <circle cx="48" cy="190" r="3.8" fill="#9ece6a"/>
    <text x="58" y="193.5"><tspan fill="#9ece6a" font-weight="700">${esc(s.states.idle)}</tspan><tspan fill="#414868"> · </tspan><tspan fill="#bb9af7">Gemini 4 Neon (High)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#e0af68">auto</tspan><tspan fill="#414868"> · </tspan><tspan fill="#7aa2f7">my-workspace</tspan><tspan fill="#7dcfff">(main)</tspan></text>
    <rect x="${bannerBarX}" y="188.5" width="38" height="3.5" rx="1.75" fill="#2e344e"/>
    <rect x="${bannerBarX}" y="188.5" width="10" height="3.5" rx="1.75" fill="#7dcfff"/>
    <text x="876" y="193.5" text-anchor="end"><tspan fill="#c0caf5">189</tspan><tspan fill="#565f89">/788K </tspan><tspan fill="#7dcfff">24%</tspan><tspan fill="#414868"> │ </tspan><tspan fill="#565f89">c</tspan><tspan fill="#9ece6a">95%</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">77%</tspan><tspan fill="#565f89">(2.6h·</tspan><tspan fill="#c0caf5">8.9%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">57%</tspan><tspan fill="#565f89">(3.3d·</tspan><tspan fill="#c0caf5">12%/d</tspan><tspan fill="#565f89">)</tspan></text>
  </g>`}
</svg>
`;
}

function renderThemesStyles(lang) {
  const s = STATUS_I18N[lang];
  const ti = TITLE_I18N[lang];
  const copy = SVG_COPY[lang];
  const wk = s.weeklyLabel;

  const workW = Math.max(66, Math.ceil(approxPx(`● ${s.states.working}`, 10, true) + 20));
  const toolW = Math.max(64, Math.ceil(approxPx(`● ${s.states.tool_use}`, 10, true) + 20));
  const coldW = Math.max(58, Math.ceil(approxPx(s.cacheCold, 10, true) + 18));
  const hudWorkW = Math.max(62, Math.ceil(approxPx(`● ${s.states.working}`, 9.6, true) + 16));
  const coldX = 634 - coldW - 8;
  const ctxX = coldX - 114 - 8;

  const mStart = 10 + workW + 10;
  const mEnd = mStart + 128;
  const wsStart = mEnd + 10;
  const wsEnd = wsStart + 126;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 388" width="920" height="388" role="img" aria-label="Visual styles, themes and dynamic tab titles (${esc(lang)})">
  <defs>
    <linearGradient id="galBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#10121c"/>
      <stop offset="100%" stop-color="#161926"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="916" height="384" rx="14" fill="url(#galBg)" stroke="#2f354d" stroke-width="1.5"/>
  <text x="26" y="33" fill="#c0caf5" font-family="${SANS_FONT}" font-size="15" font-weight="700">${esc(copy.galTitle)}</text>
  <text x="894" y="33" text-anchor="end" fill="#bb9af7" font-family="${MONO_FONT}" font-size="11">${esc(copy.galRight)}</text>
  <line x1="24" y1="47" x2="896" y2="47" stroke="#24293d" stroke-width="1"/>

  <g transform="translate(24, 60)">
    <text x="2" y="13" fill="#7dcfff" font-family="${MONO_FONT}" font-size="10.5" font-weight="700">CLEAN</text>
    <text x="52" y="13" fill="#565f89" font-family="${SANS_FONT}" font-size="10.5">${esc(copy.cleanSub)}</text>
    <rect x="0" y="20" width="872" height="34" rx="7" fill="#0b0d14" stroke="#262c42"/>
    <circle cx="18" cy="37" r="3.6" fill="#9ece6a"/>
    <text x="28" y="40.5" font-family="${MONO_FONT}" font-size="10"><tspan fill="#9ece6a" font-weight="700">${esc(s.states.idle)}</tspan><tspan fill="#414868"> · </tspan><tspan fill="#bb9af7">Gemini 4 Neon (High)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#e0af68">auto</tspan><tspan fill="#414868"> · </tspan><tspan fill="#7aa2f7">my-workspace</tspan><tspan fill="#7dcfff">(main</tspan><tspan fill="#e0af68">*</tspan><tspan fill="#9ece6a">↑1</tspan><tspan fill="#7dcfff">)</tspan></text>
    <text x="858" y="40.5" text-anchor="end" font-family="${MONO_FONT}" font-size="10"><tspan fill="#c0caf5">189</tspan><tspan fill="#565f89">/788K </tspan><tspan fill="#7dcfff">24%</tspan><tspan fill="#414868"> │ </tspan><tspan fill="#565f89">c</tspan><tspan fill="#9ece6a">95%</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">77%</tspan><tspan fill="#565f89">(2.6h·</tspan><tspan fill="#c0caf5">8.9%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">57%</tspan><tspan fill="#565f89">(3.3d·</tspan><tspan fill="#c0caf5">12%/d</tspan><tspan fill="#565f89">)</tspan></text>
  </g>

  <g transform="translate(24, 124)">
    <text x="2" y="13" fill="#bb9af7" font-family="${MONO_FONT}" font-size="10.5" font-weight="700">POWERLINE / BLOCKS</text>
    <text x="148" y="13" fill="#565f89" font-family="${SANS_FONT}" font-size="10.5">${esc(copy.plSub)}</text>
    <rect x="0" y="20" width="872" height="34" rx="7" fill="#0b0d14" stroke="#262c42"/>
    <rect x="10" y="26" width="${workW}" height="22" rx="2" fill="#89dceb"/>
    <text x="${10 + workW / 2}" y="40.5" text-anchor="middle" fill="#1e1e2e" font-family="${MONO_FONT}" font-size="10" font-weight="700">● ${esc(s.states.working)}</text>
    <polygon points="${10 + workW},26 ${mStart},37 ${10 + workW},48" fill="#89dceb"/>
    <polygon points="${10 + workW},26 ${mStart},37 ${10 + workW},48 ${mStart},48 ${mStart},26" fill="#cba6f7"/>
    <rect x="${mStart}" y="26" width="128" height="22" fill="#cba6f7"/>
    <text x="${mStart + 64}" y="40.5" text-anchor="middle" fill="#1e1e2e" font-family="${MONO_FONT}" font-size="9.8" font-weight="700">Gemini 4 Neon (H)</text>
    <polygon points="${mEnd},26 ${wsStart},37 ${mEnd},48" fill="#cba6f7"/>
    <polygon points="${mEnd},26 ${wsStart},37 ${mEnd},48 ${wsStart},48 ${wsStart},26" fill="#89b4fa"/>
    <rect x="${wsStart}" y="26" width="126" height="22" fill="#89b4fa"/>
    <text x="${wsStart + 63}" y="40.5" text-anchor="middle" fill="#1e1e2e" font-family="${MONO_FONT}" font-size="9.8" font-weight="700">my-workspace(main)</text>
    <polygon points="${wsEnd},26 ${wsEnd + 10},37 ${wsEnd},48" fill="#89b4fa"/>
    <polygon points="502,37 512,26 512,48" fill="#313244"/>
    <rect x="512" y="26" width="116" height="22" fill="#313244"/>
    <text x="570" y="40.5" text-anchor="middle" font-family="${MONO_FONT}" font-size="10"><tspan fill="#cdd6f4">310/795K </tspan><tspan fill="#89dceb">39%</tspan></text>
    <polygon points="628,37 638,26 638,48" fill="#45475a"/>
    <rect x="638" y="26" width="224" height="22" rx="2" fill="#45475a"/>
    <text x="750" y="40.5" text-anchor="middle" font-family="${MONO_FONT}" font-size="10"><tspan fill="#a6adc8">5h </tspan><tspan fill="#a6e3a1" font-weight="700">62%</tspan><tspan fill="#cdd6f4">(24%/h)</tspan><tspan fill="#a6adc8"> · ${esc(wk)} </tspan><tspan fill="#a6e3a1" font-weight="700">48%</tspan><tspan fill="#cdd6f4">(16%/d)</tspan></text>
  </g>

  <g transform="translate(24, 188)">
    <text x="2" y="13" fill="#56b4e9" font-family="${MONO_FONT}" font-size="10.5" font-weight="700">PILL (CAPSULE)</text>
    <text x="116" y="13" fill="#565f89" font-family="${SANS_FONT}" font-size="10.5">${esc(copy.pillSub)}</text>
    <rect x="0" y="20" width="872" height="34" rx="7" fill="#0b0d14" stroke="#262c42"/>
    <g font-family="${MONO_FONT}" font-size="10">
      <rect x="10" y="26" width="${toolW}" height="22" rx="2" fill="#1c2436"/>
      <text x="${10 + toolW / 2}" y="40.5" text-anchor="middle" fill="#009e73" font-weight="700">● ${esc(s.states.tool_use)}</text>
      <rect x="${18 + toolW}" y="26" width="106" height="22" rx="2" fill="#1c2436"/>
      <text x="${71 + toolW}" y="40.5" text-anchor="middle" fill="#cc79a7">Neon (XHigh)</text>
      <rect x="${132 + toolW}" y="26" width="118" height="22" rx="2" fill="#1c2436"/>
      <text x="${191 + toolW}" y="40.5" text-anchor="middle"><tspan fill="#56b4e9">my-app</tspan><tspan fill="#8a929e">(</tspan><tspan fill="#f0e442">feat/ui</tspan><tspan fill="#8a929e">)</tspan></text>
      <rect x="${ctxX}" y="26" width="114" height="22" rx="2" fill="#1c2436"/>
      <text x="${ctxX + 57}" y="40.5" text-anchor="middle"><tspan fill="#e69f00">⣿⣶</tspan><tspan fill="#5a6578">⣀⣀</tspan><tspan fill="#ecf0f4"> 512K </tspan><tspan fill="#e69f00">65%</tspan></text>
      <rect x="${coldX}" y="26" width="${coldW}" height="22" rx="2" fill="#4a1e12"/>
      <text x="${coldX + coldW / 2}" y="40.5" text-anchor="middle" fill="#f0713c" font-weight="700">${esc(s.cacheCold)}</text>
      <rect x="634" y="26" width="152" height="22" rx="2" fill="#1c2436"/>
      <text x="710" y="40.5" text-anchor="middle"><tspan fill="#8a929e">5h </tspan><tspan fill="#e69f00" font-weight="700">38%</tspan><tspan fill="#8a929e">(3h·</tspan><tspan fill="#d55e00">29%/h</tspan><tspan fill="#8a929e">)</tspan></text>
      <rect x="794" y="26" width="68" height="22" rx="2" fill="#1c2436"/>
      <text x="828" y="40.5" text-anchor="middle" fill="#e69f00">~$24.5</text>
    </g>
  </g>

  <g transform="translate(24, 252)">
    <text x="2" y="13" fill="#9ece6a" font-family="${MONO_FONT}" font-size="10.5" font-weight="700">HUD-2LINE + PILL</text>
    <text x="118" y="13" fill="#565f89" font-family="${SANS_FONT}" font-size="10.5">${esc(copy.hudSub)}</text>
    <rect x="0" y="20" width="530" height="58" rx="7" fill="#0b0d14" stroke="#262c42"/>
    <g font-family="${MONO_FONT}" font-size="9.6">
      <rect x="10" y="27" width="${hudWorkW}" height="19" rx="2" fill="#20273e"/>
      <text x="${10 + hudWorkW / 2}" y="40" text-anchor="middle" fill="#7dcfff" font-weight="700">● ${esc(s.states.working)}</text>
      <rect x="${16 + hudWorkW}" y="27" width="136" height="19" rx="2" fill="#20273e"/>
      <text x="${84 + hudWorkW}" y="40" text-anchor="middle" fill="#bb9af7">Gemini 4 Neon (High)</text>
      <rect x="278" y="27" width="106" height="19" rx="2" fill="#20273e"/>
      <text x="331" y="40" text-anchor="middle"><tspan fill="#7aa2f7">code/app</tspan><tspan fill="#7dcfff">(main</tspan><tspan fill="#e0af68">*</tspan><tspan fill="#7dcfff">)</tspan></text>
      <rect x="390" y="27" width="130" height="19" rx="2" fill="#20273e"/>
      <text x="455" y="40" text-anchor="middle" fill="#7dcfff">read×9·edit×6·run×4</text>
    </g>
    <rect x="14" y="61" width="38" height="3.2" rx="1.6" fill="#2e344e"/>
    <rect x="14" y="61" width="15" height="3.2" rx="1.6" fill="#7dcfff"/>
    <text x="58" y="65.5" font-family="${MONO_FONT}" font-size="9.6"><tspan fill="#c0caf5">290</tspan><tspan fill="#565f89">/788K </tspan><tspan fill="#7dcfff">37%</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(s.cacheLabel)} </tspan><tspan fill="#9ece6a">96%</tspan></text>
    <text x="518" y="65.5" text-anchor="end" font-family="${MONO_FONT}" font-size="9.6"><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">74%</tspan><tspan fill="#565f89">(3.1h·</tspan><tspan fill="#c0caf5">9%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#ff9e64">~$12.4</tspan></text>

    <text x="548" y="13" fill="#e0af68" font-family="${MONO_FONT}" font-size="10.5" font-weight="700">${esc(copy.tabTitleHead)}</text>
    <rect x="546" y="20" width="326" height="58" rx="7" fill="#0b0d14" stroke="#262c42"/>
    <g font-family="${MONO_FONT}" font-size="9.6">
      <rect x="556" y="27" width="150" height="20" rx="5" fill="#1a1f32" stroke="#2e3652"/>
      <circle cx="567" cy="37" r="3.5" fill="#9ece6a"/>
      <text x="576" y="40.5" fill="#c0caf5">${esc(clampText(`my-app · ${s.states.idle}`, 20))}</text>
      <rect x="712" y="27" width="150" height="20" rx="5" fill="#2b2114" stroke="#664d24"/>
      <circle cx="723" cy="37" r="3.5" fill="#e0af68"/>
      <text x="732" y="40.5" fill="#e0af68" font-weight="700">${esc(clampText(`${ti.confirm} my-app`, 20))}</text>
      <rect x="556" y="51" width="150" height="20" rx="5" fill="#162130" stroke="#27405c"/>
      <circle cx="567" cy="61" r="3.5" fill="#7dcfff"/>
      <text x="576" y="64.5" fill="#7dcfff">${esc(clampText(`my-app (42%) · ${copy.tabFix}`, 20))}</text>
      <rect x="712" y="51" width="150" height="20" rx="5" fill="#2a161c" stroke="#6b2b3a"/>
      <circle cx="723" cy="61" r="3.5" fill="#f7768e"/>
      <text x="732" y="64.5" fill="#f7768e" font-weight="700">${esc(clampText(`${ti.error} my-app`, 20))}</text>
    </g>
  </g>

  <g transform="translate(26, 350)" font-family="${MONO_FONT}" font-size="10">
    <text x="0" y="14" fill="#565f89">${esc(copy.themesLabel)}</text>
    <circle cx="62" cy="10" r="4" fill="#7dcfff"/><text x="71" y="14" fill="#a9b1d6">tokyo-night</text>
    <circle cx="160" cy="10" r="4" fill="#cba6f7"/><text x="169" y="14" fill="#a9b1d6">catppuccin</text>
    <circle cx="252" cy="10" r="4" fill="#fabd2f"/><text x="261" y="14" fill="#a9b1d6">gruvbox</text>
    <circle cx="326" cy="10" r="4" fill="#88c0d0"/><text x="335" y="14" fill="#a9b1d6">nord</text>
    <circle cx="380" cy="10" r="4" fill="#009e73"/><text x="389" y="14" fill="#a9b1d6">colorblind</text>
    <circle cx="470" cy="10" r="4" fill="#9ece6a"/><text x="479" y="14" fill="#a9b1d6">ansi</text>
    <circle cx="520" cy="10" r="4" fill="#a9b1d6"/><text x="529" y="14" fill="#a9b1d6">monochrome</text>
    <text x="868" y="14" text-anchor="end" fill="#7dcfff">${esc(copy.themesMore)}</text>
  </g>
</svg>
`;
}

function renderAdaptiveWidth(lang) {
  const s = STATUS_I18N[lang];
  const copy = SVG_COPY[lang];
  const wk = s.weeklyLabel;
  const stSeq = clampText(`● ${s.states.idle} → ${s.states.working} → ${s.states.tool_use}`, 26);
  const t1RightPlain = `189/788K 24% │ ${s.cacheLabel} 95% · 5h 77%(2h39m·8.9%/h) · ${wk} 57%(3d7h·12%/d) · ~$24.5`;
  const t1BarX = Math.max(365, Math.floor(858 - approxPx(t1RightPlain, 9.6, true) - 46));
  const t4RightPlain = `189/788K 24% │ c95% · 5h 77%(2.6h·8.9%/h) · ${wk} 57%(3.3d·12%/d)`;
  const t4BarX = Math.max(276, Math.floor(662 - approxPx(t4RightPlain, 9.6, true) - 24));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 358" width="920" height="358" role="img" aria-label="6-tier responsive width adaptation (${esc(lang)})">
  <defs>
    <linearGradient id="cardBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#11131e"/>
      <stop offset="100%" stop-color="#161926"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="916" height="354" rx="14" fill="url(#cardBg)" stroke="#2f354d" stroke-width="1.5"/>
  <text x="26" y="34" fill="#c0caf5" font-family="${SANS_FONT}" font-size="14.5" font-weight="700">${esc(copy.adTitle)}</text>
  <text x="894" y="34" text-anchor="end" fill="#7dcfff" font-family="${MONO_FONT}" font-size="11">${esc(copy.adRight)}</text>
  <line x1="24" y1="48" x2="896" y2="48" stroke="#24293d" stroke-width="1"/>

  <g transform="translate(24, 62)">
    <rect x="0" y="0" width="872" height="66" rx="9" fill="#0c0e16" stroke="#2c324a" stroke-width="1.2"/>
    <rect x="12" y="10" width="136" height="18" rx="4" fill="#1c2a3a"/>
    <text x="80" y="22.5" text-anchor="middle" fill="#7dcfff" font-family="${MONO_FONT}" font-size="10" font-weight="700">${esc(copy.t1Tag)}</text>
    <text x="158" y="22.5" fill="#7982a9" font-family="${SANS_FONT}" font-size="11.5">${esc(copy.t1Desc)}</text>
    <circle cx="18" cy="48" r="3.6" fill="#9ece6a"/>
    <text x="28" y="51.5" font-family="${MONO_FONT}" font-size="9.6"><tspan fill="#9ece6a" font-weight="700">${esc(s.states.idle)}</tspan><tspan fill="#414868"> · </tspan><tspan fill="#bb9af7">Gemini 4 Neon (High)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#e0af68">auto</tspan><tspan fill="#414868"> · </tspan><tspan fill="#7aa2f7">my-workspace</tspan><tspan fill="#7dcfff">(main)</tspan></text>
    <rect x="${t1BarX}" y="46.5" width="38" height="3.2" rx="1.6" fill="#2e344e"/>
    <rect x="${t1BarX}" y="46.5" width="10" height="3.2" rx="1.6" fill="#7dcfff"/>
    <text x="858" y="51.5" text-anchor="end" font-family="${MONO_FONT}" font-size="9.6"><tspan fill="#c0caf5">189</tspan><tspan fill="#565f89">/788K </tspan><tspan fill="#7dcfff">24%</tspan><tspan fill="#414868"> │ </tspan><tspan fill="#565f89">${esc(s.cacheLabel)} </tspan><tspan fill="#9ece6a">95%</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">77%</tspan><tspan fill="#565f89">(2h39m·</tspan><tspan fill="#c0caf5">8.9%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">57%</tspan><tspan fill="#565f89">(3d7h·</tspan><tspan fill="#c0caf5">12%/d</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#e0af68">~$24.5</tspan></text>
  </g>

  <g transform="translate(24, 140)">
    <rect x="0" y="0" width="676" height="66" rx="9" fill="#0c0e16" stroke="#2c324a" stroke-width="1.2"/>
    <rect x="12" y="10" width="136" height="18" rx="4" fill="#28223d"/>
    <text x="80" y="22.5" text-anchor="middle" fill="#bb9af7" font-family="${MONO_FONT}" font-size="10" font-weight="700">${esc(copy.t4Tag)}</text>
    <text x="158" y="22.5" fill="#7982a9" font-family="${SANS_FONT}" font-size="11.5">${esc(copy.t4Desc)}</text>
    <circle cx="18" cy="48" r="3.6" fill="#7dcfff"/>
    <text x="28" y="51.5" font-family="${MONO_FONT}" font-size="9.6"><tspan fill="#7dcfff" font-weight="700">${esc(s.states.working)}</tspan><tspan fill="#414868"> · </tspan><tspan fill="#bb9af7">Neon(H)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#e0af68">auto</tspan><tspan fill="#414868"> · </tspan><tspan fill="#7aa2f7">my-workspace</tspan><tspan fill="#7dcfff">(main)</tspan></text>
    <rect x="${t4BarX}" y="46.5" width="26" height="3.2" rx="1.6" fill="#2e344e"/>
    <rect x="${t4BarX}" y="46.5" width="7" height="3.2" rx="1.6" fill="#7dcfff"/>
    <text x="662" y="51.5" text-anchor="end" font-family="${MONO_FONT}" font-size="9.6"><tspan fill="#c0caf5">189</tspan><tspan fill="#565f89">/788K </tspan><tspan fill="#7dcfff">24%</tspan><tspan fill="#414868"> │ </tspan><tspan fill="#565f89">c</tspan><tspan fill="#9ece6a">95%</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">77%</tspan><tspan fill="#565f89">(2.6h·</tspan><tspan fill="#c0caf5">8.9%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">57%</tspan><tspan fill="#565f89">(3.3d·</tspan><tspan fill="#c0caf5">12%/d</tspan><tspan fill="#565f89">)</tspan></text>

    <rect x="690" y="0" width="182" height="66" rx="9" fill="#131726" stroke="#24293d" stroke-dasharray="4 3"/>
    <text x="703" y="23" fill="#9ece6a" font-family="${MONO_FONT}" font-size="10.2" font-weight="700">${esc(copy.lockTitle)}</text>
    <text x="703" y="41" fill="#a9b1d6" font-family="${MONO_FONT}" font-size="9.6">${esc(stSeq)}</text>
    <text x="703" y="56" fill="#565f89" font-family="${SANS_FONT}" font-size="10">${esc(copy.lockNote)}</text>
  </g>

  <g transform="translate(24, 218)">
    <rect x="0" y="0" width="484" height="86" rx="9" fill="#0c0e16" stroke="#2c324a" stroke-width="1.2"/>
    <rect x="12" y="10" width="144" height="18" rx="4" fill="#1f2e24"/>
    <text x="84" y="22.5" text-anchor="middle" fill="#9ece6a" font-family="${MONO_FONT}" font-size="10" font-weight="700">${esc(copy.r2Tag)}</text>
    <text x="166" y="22.5" fill="#7982a9" font-family="${SANS_FONT}" font-size="11.2">${esc(copy.r2Desc)}</text>
    <circle cx="18" cy="48" r="3.6" fill="#bb9af7"/>
    <text x="28" y="51.5" font-family="${MONO_FONT}" font-size="10.2"><tspan fill="#bb9af7" font-weight="700">${esc(s.states.tool_use)}</tspan><tspan fill="#414868"> · </tspan><tspan fill="#bb9af7">Neon(H)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#7dcfff">plan</tspan></text>
    <text x="470" y="51.5" text-anchor="end" font-family="${MONO_FONT}" font-size="10.2"><tspan fill="#7aa2f7">my-workspace</tspan><tspan fill="#7dcfff">(main)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#7dcfff">S3</tspan><tspan fill="#414868"> · </tspan><tspan fill="#c0caf5">A2</tspan></text>
    <rect x="16" y="68" width="36" height="3.5" rx="1.75" fill="#2e344e"/>
    <rect x="16" y="68" width="15" height="3.5" rx="1.75" fill="#e0af68"/>
    <text x="60" y="73" font-family="${MONO_FONT}" font-size="10.2"><tspan fill="#c0caf5">310</tspan><tspan fill="#565f89">/795K </tspan><tspan fill="#e0af68">39%</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">c</tspan><tspan fill="#9ece6a">94%</tspan></text>
    <text x="470" y="73" text-anchor="end" font-family="${MONO_FONT}" font-size="10.2"><tspan fill="#565f89">5h </tspan><tspan fill="#e0af68" font-weight="700">62%</tspan><tspan fill="#565f89">(3.3h·</tspan><tspan fill="#c0caf5">24%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">48%</tspan><tspan fill="#565f89">(4d·</tspan><tspan fill="#c0caf5">16%/d</tspan><tspan fill="#565f89">)</tspan></text>

    <rect x="500" y="0" width="372" height="86" rx="9" fill="#131726" stroke="#24293d"/>
    <text x="516" y="24" fill="#e0af68" font-family="${SANS_FONT}" font-size="11.8" font-weight="700">${esc(copy.whyTitle)}</text>
    <text x="516" y="45" fill="#a9b1d6" font-family="${SANS_FONT}" font-size="10.8">${esc(copy.why1)}</text>
    <text x="516" y="62" fill="#a9b1d6" font-family="${SANS_FONT}" font-size="10.8">${esc(copy.why2)}</text>
    <text x="516" y="78" fill="#7982a9" font-family="${SANS_FONT}" font-size="10.4">${esc(copy.why3)}</text>
  </g>
  <text x="26" y="335" fill="#565f89" font-family="${MONO_FONT}" font-size="10">${esc(copy.cascade)}</text>
</svg>
`;
}

function renderQuotaEngine(lang, embedDir = '') {
  const s = STATUS_I18N[lang];
  const copy = SVG_COPY[lang];
  const wk = s.weeklyLabel;
  const eta5 = `${s.etaPrefix || ''}~17h${s.etaSuffix || ''}`;
  const etaW = `${s.etaPrefix || ''}~4.4d${s.etaSuffix || ''}`;
  const rUri = loadEmbedUri(embedDir, lang, 'quota-rate.png');
  const hUri = loadEmbedUri(embedDir, lang, 'quota-hybrid.png');
  const eUri = loadEmbedUri(embedDir, lang, 'quota-eta.png');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 340" width="920" height="340" role="img" aria-label="Smart quota pace modes and 30-day benchmark (${esc(lang)})">
  <defs>
    <linearGradient id="qBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#11131e"/>
      <stop offset="100%" stop-color="#161926"/>
    </linearGradient>
    <linearGradient id="oursBar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7dcfff"/>
      <stop offset="100%" stop-color="#9ece6a"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="916" height="336" rx="14" fill="url(#qBg)" stroke="#2f354d" stroke-width="1.5"/>
  <text x="26" y="34" fill="#c0caf5" font-family="${SANS_FONT}" font-size="14.5" font-weight="700">${esc(copy.qTitle)}</text>
  <text x="894" y="34" text-anchor="end" fill="#9ece6a" font-family="${MONO_FONT}" font-size="11">${esc(copy.qRight)}</text>
  <line x1="24" y1="48" x2="896" y2="48" stroke="#24293d" stroke-width="1"/>

  <g transform="translate(24, 64)">
    <rect x="0" y="0" width="428" height="252" rx="10" fill="#0c0e16" stroke="#292e42" stroke-width="1.2"/>
    <text x="16" y="26" fill="#bb9af7" font-family="${SANS_FONT}" font-size="12.5" font-weight="700">${esc(copy.qLeftHead)}</text>
    <rect x="14" y="40" width="400" height="58" rx="7" fill="#141827" stroke="#2a314a"/>
    <text x="24" y="58" fill="#7dcfff" font-family="${MONO_FONT}" font-size="11" font-weight="700">rate</text>
    <text x="64" y="58" fill="#7982a9" font-family="${SANS_FONT}" font-size="10.2">${esc(copy.rateDesc)}</text>
    ${rUri ? `<image x="20" y="64" width="388" height="28" preserveAspectRatio="xMinYMid meet" href="${rUri}"/>` : `<text x="24" y="84" font-family="${MONO_FONT}" font-size="11"><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">77%</tspan><tspan fill="#565f89">(2.6h·</tspan><tspan fill="#c0caf5">8.9%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">57%</tspan><tspan fill="#565f89">(3.3d·</tspan><tspan fill="#c0caf5">12%/d</tspan><tspan fill="#565f89">)</tspan></text>`}

    <rect x="14" y="108" width="400" height="58" rx="7" fill="#141827" stroke="#2a314a"/>
    <text x="24" y="126" fill="#e0af68" font-family="${MONO_FONT}" font-size="11" font-weight="700">hybrid</text>
    <text x="76" y="126" fill="#7982a9" font-family="${SANS_FONT}" font-size="10.2">${esc(copy.hybDesc)}</text>
    ${hUri ? `<image x="20" y="132" width="388" height="28" preserveAspectRatio="xMinYMid meet" href="${hUri}"/>` : `<text x="24" y="152" font-family="${MONO_FONT}" font-size="11"><tspan fill="#565f89">5h </tspan><tspan fill="#e0af68" font-weight="700">40%</tspan><tspan fill="#565f89">(3h·</tspan><tspan fill="#f7768e">29%/h!~1.7h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#e0af68" font-weight="700">25%</tspan><tspan fill="#565f89">(2d·</tspan><tspan fill="#e0af68">20%/d!~11h</tspan><tspan fill="#565f89">)</tspan></text>`}

    <rect x="14" y="176" width="400" height="58" rx="7" fill="#141827" stroke="#2a314a"/>
    <text x="24" y="194" fill="#9ece6a" font-family="${MONO_FONT}" font-size="11" font-weight="700">eta</text>
    <text x="56" y="194" fill="#7982a9" font-family="${SANS_FONT}" font-size="10.2">${esc(copy.etaDesc)}</text>
    ${eUri ? `<image x="20" y="200" width="388" height="28" preserveAspectRatio="xMinYMid meet" href="${eUri}"/>` : `<text x="24" y="220" font-family="${MONO_FONT}" font-size="10.6"><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">77%</tspan><tspan fill="#565f89">(2.6h/</tspan><tspan fill="#a9b1d6">${esc(eta5)}</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">57%</tspan><tspan fill="#565f89">(3.3d/</tspan><tspan fill="#a9b1d6">${esc(etaW)}</tspan><tspan fill="#565f89">)</tspan></text>`}
  </g>

  <g transform="translate(468, 64)">
    <rect x="0" y="0" width="428" height="252" rx="10" fill="#0c0e16" stroke="#292e42" stroke-width="1.2"/>
    <text x="16" y="26" fill="#7dcfff" font-family="${SANS_FONT}" font-size="12.5" font-weight="700">${esc(copy.qRightHead)}</text>
    <g font-family="${MONO_FONT}" font-size="10.2">
      <text x="16" y="57" fill="#9ece6a" font-weight="700">${esc(clampText(copy.oursName, 26))}</text>
      <rect x="184" y="45" width="169" height="16" rx="4" fill="url(#oursBar)"/>
      <text x="361" y="57" fill="#9ece6a" font-weight="700">68.9%</text>
      <text x="16" y="85" fill="#a9b1d6">agy-powerline</text>
      <rect x="184" y="73" width="111" height="16" rx="4" fill="#3b4261"/>
      <text x="303" y="85" fill="#a9b1d6">45.4%</text>
      <text x="16" y="113" fill="#a9b1d6">Magpie (linear fit)</text>
      <rect x="184" y="101" width="107" height="16" rx="4" fill="#3b4261"/>
      <text x="299" y="113" fill="#a9b1d6">43.5%</text>
      <text x="16" y="141" fill="#a9b1d6">Usage-Monitor (1h)</text>
      <rect x="184" y="129" width="88" height="16" rx="4" fill="#3b4261"/>
      <text x="280" y="141" fill="#a9b1d6">35.7%</text>
      <text x="16" y="169" fill="#a9b1d6">ccstatusline</text>
      <rect x="184" y="157" width="77" height="16" rx="4" fill="#3b4261"/>
      <text x="269" y="169" fill="#a9b1d6">31.3%</text>
    </g>
    <line x1="16" y1="190" x2="412" y2="190" stroke="#1f2438" stroke-width="1"/>
    <g font-family="${SANS_FONT}">
      <rect x="16" y="202" width="124" height="38" rx="6" fill="#141e22" stroke="#263c3a"/>
      <text x="78" y="218" text-anchor="middle" fill="#9ece6a" font-family="${MONO_FONT}" font-size="13" font-weight="700">2.6% FPR</text>
      <text x="78" y="233" text-anchor="middle" fill="#7982a9" font-size="9.5">${esc(copy.kpi1Sub)}</text>
      <rect x="152" y="202" width="124" height="38" rx="6" fill="#14192b" stroke="#293254"/>
      <text x="214" y="218" text-anchor="middle" fill="#7dcfff" font-family="${MONO_FONT}" font-size="13" font-weight="700">0.423 7d</text>
      <text x="214" y="233" text-anchor="middle" fill="#7982a9" font-size="9.5">${esc(copy.kpi2Sub)}</text>
      <rect x="288" y="202" width="124" height="38" rx="6" fill="#1f192d" stroke="#392e54"/>
      <text x="350" y="218" text-anchor="middle" fill="#bb9af7" font-family="${MONO_FONT}" font-size="13" font-weight="700">0.855 Tight</text>
      <text x="350" y="233" text-anchor="middle" fill="#7982a9" font-size="9.5">${esc(copy.kpi3Sub)}</text>
    </g>
  </g>
</svg>
`;
}

function renderTuiDesigner(lang) {
  const s = STATUS_I18N[lang];
  const t = TUI_I18N[lang];
  const copy = SVG_COPY[lang];
  const wk = s.weeklyLabel;

  const readyW = Math.max(66, Math.ceil(approxPx(`● ${s.states.idle}`, 9.8, true) + 18));
  const modelX = 38 + readyW + 8;
  const autoX = modelX + 138 + 8;
  const langVal = `${lang} · ${LANGUAGE_NAMES[lang]}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 356" width="920" height="356" role="img" aria-label="10-language 2-column live TUI configurator (${esc(lang)})">
  <defs>
    <linearGradient id="tuiBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0e111b"/>
      <stop offset="100%" stop-color="#131724"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="916" height="352" rx="14" fill="url(#tuiBg)" stroke="#2f354d" stroke-width="1.5"/>
  <text x="26" y="30" fill="#7dcfff" font-family="${MONO_FONT}" font-size="12.5" font-weight="700">${esc(t.header)}</text>
  <text x="894" y="30" text-anchor="end" fill="#9ece6a" font-family="${MONO_FONT}" font-size="11">${esc(t.headerTag)}</text>

  <text x="26" y="50" font-family="${MONO_FONT}" font-size="10.2"><tspan fill="#565f89">${esc(t.scene)}: </tspan><tspan fill="#e8eeff">${esc(copy.tuiScene)}</tspan></text>
  <text x="652" y="50" text-anchor="end" fill="#565f89" font-family="${MONO_FONT}" font-size="10.2">${esc(t.tabTitle)}:</text>
  <rect x="658" y="37" width="236" height="18" rx="4" fill="#1c2136"/>
  <circle cx="670" cy="46" r="3.4" fill="#9ece6a"/>
  <text x="680" y="49.5" fill="#e8eeff" font-family="${MONO_FONT}" font-size="9.8">${esc(copy.tuiTitleShort)}</text>

  <rect x="24" y="60" width="872" height="60" rx="8" fill="#090b12" stroke="#3a4466" stroke-width="1.2"/>
  <g font-family="${MONO_FONT}" font-size="9.8">
    <rect x="38" y="70" width="${readyW}" height="18" rx="2" fill="#20273e"/>
    <text x="${38 + readyW / 2}" y="82.5" text-anchor="middle" fill="#9ece6a" font-weight="700">● ${esc(s.states.idle)}</text>
    <rect x="${modelX}" y="70" width="138" height="18" rx="2" fill="#20273e"/>
    <text x="${modelX + 69}" y="82.5" text-anchor="middle" fill="#ff79c6">Gemini 4 Neon (High)</text>
    <rect x="${autoX}" y="70" width="44" height="18" rx="2" fill="#20273e"/>
    <text x="${autoX + 22}" y="82.5" text-anchor="middle" fill="#e0af68">auto</text>
    <rect x="594" y="70" width="150" height="18" rx="2" fill="#20273e"/>
    <text x="669" y="82.5" text-anchor="middle"><tspan fill="#7aa2f7">code/agy-sl</tspan><tspan fill="#7dcfff">(main</tspan><tspan fill="#e0af68">*</tspan><tspan fill="#9ece6a">↑1</tspan><tspan fill="#7dcfff">)</tspan></text>
    <rect x="752" y="70" width="130" height="18" rx="2" fill="#20273e"/>
    <text x="817" y="82.5" text-anchor="middle" fill="#8be9fd">read×9·edit×6·run×4</text>
    <rect x="40" y="102.5" width="44" height="3.2" rx="1.6" fill="#2e344e"/>
    <rect x="40" y="102.5" width="11" height="3.2" rx="1.6" fill="#7dcfff"/>
    <text x="92" y="107" fill="#c0caf5">189<tspan fill="#565f89">/788K </tspan><tspan fill="#7dcfff">24%</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(s.cacheLabel)} </tspan><tspan fill="#9ece6a">95%</tspan></text>
    <text x="880" y="107" text-anchor="end"><tspan fill="#565f89">5h </tspan><tspan fill="#9ece6a" font-weight="700">77%</tspan><tspan fill="#565f89">(2h39m·</tspan><tspan fill="#c0caf5">8.9%/h</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#565f89">${esc(wk)} </tspan><tspan fill="#9ece6a" font-weight="700">57%</tspan><tspan fill="#565f89">(3d7h·</tspan><tspan fill="#c0caf5">12%/d</tspan><tspan fill="#565f89">)</tspan><tspan fill="#414868"> · </tspan><tspan fill="#ffb86c">~$12.4</tspan></text>
  </g>

  <g transform="translate(24, 140)" font-family="${MONO_FONT}" font-size="10">
    <text x="8" y="12" fill="#7dcfff" font-weight="700">${esc(t.leftPaneTitle)}</text>
    <text x="410" y="12" text-anchor="end" fill="#565f89" font-size="9.5">${esc(t.leftHintActive)}</text>
    <line x1="0" y1="20" x2="418" y2="20" stroke="#3a4466" stroke-width="1"/>
    <text x="14" y="38" fill="#8b95bf">${esc(t.rows.preset)}</text><text x="408" y="38" text-anchor="end" fill="#e0af68">hud-2line</text>
    <text x="14" y="57" fill="#8b95bf">${esc(t.rows.theme)}</text><text x="408" y="57" text-anchor="end" fill="#e0af68">tokyo-night</text>
    <rect x="0" y="64" width="418" height="20" rx="3" fill="#1b233a"/>
    <rect x="0" y="64" width="3" height="20" rx="1.5" fill="#7dcfff"/>
    <text x="14" y="77.5" fill="#ffffff" font-weight="700">${esc(t.rows.styleMode)}</text>
    <text x="408" y="77.5" text-anchor="end" fill="#e0af68" font-weight="700">◂ pill ▸</text>
    <text x="14" y="97" fill="#8b95bf">${esc(t.rows.decor)}</text><text x="408" y="97" text-anchor="end" fill="#e0af68">pad · 0-font</text>
    <text x="14" y="116" fill="#8b95bf">${esc(t.rows.barStyle)}</text><text x="408" y="116" text-anchor="end" fill="#e0af68">line</text>
    <text x="14" y="142" fill="#8b95bf">${esc(t.rows.layout)}</text><text x="408" y="142" text-anchor="end" fill="#e0af68">two-line</text>
    <text x="14" y="161" fill="#8b95bf">${esc(t.rows.quotaMode)}</text><text x="408" y="161" text-anchor="end" fill="#e0af68">hybrid</text>
    <text x="14" y="180" fill="#8b95bf">${esc(t.rows.language)}</text><text x="408" y="180" text-anchor="end" fill="#e0af68">${esc(langVal)}</text>
  </g>

  <g transform="translate(476, 140)" font-family="${MONO_FONT}" font-size="10">
    <text x="8" y="12" fill="#bb9af7" font-weight="700">${esc(clampText(t.rightTitleLayout, 30))}</text>
    <text x="412" y="12" text-anchor="end" fill="#565f89" font-size="9.5">${esc(t.rightSwitchToWidgets)}</text>
    <line x1="0" y1="20" x2="420" y2="20" stroke="#2a324e" stroke-width="1"/>
    <text x="8" y="38" fill="#7dcfff" font-weight="700">${esc(t.rowLabel(0))}</text><text x="412" y="38" text-anchor="end" fill="#565f89" font-size="9.5">L:6 · R:7</text>
    <text x="14" y="57"><tspan fill="#7dcfff">R1·L</tspan><tspan fill="#9ece6a">  ● </tspan><tspan fill="#8b95bf">state</tspan></text><text x="412" y="57" text-anchor="end" fill="#565f89">${esc(t.defaultColor)}</text>
    <text x="14" y="76"><tspan fill="#7dcfff">R1·L</tspan><tspan fill="#9ece6a">  ● </tspan><tspan fill="#e8eeff" font-weight="700">model</tspan></text><text x="412" y="76" text-anchor="end" fill="#ff79c6">■ #ff79c6</text>
    <text x="14" y="95"><tspan fill="#e0af68">R1·R</tspan><tspan fill="#9ece6a">  ● </tspan><tspan fill="#8b95bf">vcs</tspan></text><text x="412" y="95" text-anchor="end" fill="#565f89">${esc(t.defaultColor)}</text>
    <text x="14" y="114"><tspan fill="#e0af68">R1·R</tspan><tspan fill="#9ece6a">  ● </tspan><tspan fill="#8b95bf">activity</tspan></text><text x="412" y="114" text-anchor="end" fill="#8be9fd">■ #8be9fd</text>
    <text x="8" y="142" fill="#9ece6a" font-weight="700">${esc(t.rowLabel(1))}</text><text x="412" y="142" text-anchor="end" fill="#565f89" font-size="9.5">L:2 · R:3</text>
    <text x="14" y="161"><tspan fill="#7dcfff">R2·L</tspan><tspan fill="#9ece6a">  ● </tspan><tspan fill="#8b95bf">context</tspan></text><text x="412" y="161" text-anchor="end" fill="#565f89">${esc(t.defaultColor)}</text>
    <text x="14" y="180"><tspan fill="#e0af68">R2·R</tspan><tspan fill="#9ece6a">  ● </tspan><tspan fill="#8b95bf">cost</tspan></text><text x="412" y="180" text-anchor="end" fill="#ffb86c">■ #ffb86c</text>
  </g>

  <line x1="24" y1="330" x2="896" y2="330" stroke="#2a324e" stroke-width="1"/>
  <text x="26" y="345" fill="#565f89" font-family="${MONO_FONT}" font-size="9.2">${esc(t.mainHelp)}</text>
</svg>
`;
}

function outputPathFor(lang, base) {
  if (lang === 'en') return path.join(ASSETS_DIR, `${base}.svg`);
  if (lang === 'zh') return path.join(ASSETS_DIR, `${base}-zh.svg`);
  return path.join(ASSETS_DIR, lang, `${base}.svg`);
}

function main() {
  const args = process.argv.slice(2);
  let targets = VALID_LANGUAGES;
  const langIdx = args.indexOf('--lang');
  if (langIdx >= 0 && args[langIdx + 1]) {
    targets = args[langIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);
    for (const req of targets) {
      if (!VALID_LANGUAGES.includes(req)) {
        console.error(`Unknown --lang "${req}". Valid: ${VALID_LANGUAGES.join(', ')}`);
        process.exit(1);
      }
    }
  }
  const embedIdx = args.indexOf('--embed-dir');
  const embedDir = embedIdx >= 0 && args[embedIdx + 1] ? args[embedIdx + 1] : '';

  let count = 0;
  for (const lang of targets) {
    // Editorial vector cards only; terminal UI screenshots (`themes-styles`, `adaptive-width`,
    // `tui-designer`) are captured straight from live PTY output via `scripts/generate-vhs.mjs`.
    const files = [
      ['banner', renderBanner(lang, embedDir)],
      ['quota-engine', renderQuotaEngine(lang, embedDir)],
    ];
    for (const [base, content] of files) {
      const dest = outputPathFor(lang, base);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, content, 'utf8');
      count++;
    }
  }
  console.log(`Generated ${count} data-driven SVGs across ${targets.length} language(s).`);
}

main();
