**English** | [简体中文](./I18N_LAYOUT.zh-CN.md)

# Multilingual Adaptation & Terminal Cell-Grid Typography Design

> This document covers **internationalization, cross-script typography, visual symmetry, and anti-jitter layout** across all 10 supported languages (`en`, `zh`, `zh-TW`, `ja`, `ko`, `fr`, `es`, `de`, `pt-BR`, `ru`). For the quota burn-rate math and append-only Fact Log architecture, see [`DESIGN.md`](./DESIGN.md).

---

## 1. Why Naive String Translation Fails in Terminal HUDs

A terminal status bar is not a prose webpage. Naive "translate every string + right-pad spaces to one shared column count" breaks down immediately under real 300ms redraws. Empirical sampling of our first `v0.2.0` draft exposed **6 concrete defects**:

1. **Asymmetric capsule / pill interiors**: baking trailing spaces directly into labels (`'REV  '`, `'OK?  '`, `'ЖДУ  '`) produced lopsided pills (`[● REV  ]` = 1 cell left, 3 cells right) and uneven gaps before `·`.
2. **Silent alert-style loss across 8 of 10 languages**: `isAlertSegment()` matched only hardcoded `/(?:COLD!|冷缓存!|ERROR|报错|!~)/`, silently dropping red alert backgrounds for cold cache and error states in `zh-TW`, `ja`, `ko`, `fr`, `es`, `de`, `pt-BR`, and `ru`.
3. **Dimensional unit contradiction inside one widget**: `de` rendered `7T 57%(3d7h · 12%/d)`, `fr` rendered `7j ... (3d7h)`, and `ru` rendered `7д ... (3d7h)` — mixing localized and English duration units inside the same parentheses.
4. **Harsh truncations & literal/mismatched idioms**:
   - Inflected languages chopped into broken stems (`PIENS`, `ATTEN`, `OK?`, `FEHL`, `ИНСТР`, `РАБОТ`, `ОШИБ`).
   - Legacy 1980s half-width katakana (`ｷｬｯｼｭ`, `冷ｷｬ!`) clashed harshly with modern Unicode glyphs.
   - Native-speaker review caught critical semantic traps: Korean `사고` ("accident/crash" next to a yellow dot!), Japanese `冷え!` ("body chills") and `応答` ("reply", not waiting), German `~1.3d frei` ("days off work", not remaining runway), and Russian 1st-person `Думаю`/`Жду` alongside HTTP-sounding `Запрос` and outdoor-frost `ХОЛОД!`.
5. **Cramped mixed-script transitions**: `~1.3d完`, `~1.3d残`, and `~1.3d남음` glued Latin/digits directly against CJK/Hangul ideographs, violating CLREQ/JLREQ/KLREQ spacing norms.
6. **Half-localized documentation & unstated TUI scope**: condensed 144-line sibling READMEs lost comparison tables, `<details>` benchmarks, and config examples, while TUI menu chrome remained EN/ZH without stating that boundary clearly.

---

## 2. First-Principles Constraints

A terminal HUD operates under four rigid physical and cognitive constraints:

| Layer | Constraint | Design Consequence |
| :--- | :--- | :--- |
| **Physical Grid** | Monospace cells have zero kerning, zero sub-pixel offset, and 100%-filled cell backgrounds. | Internal padding asymmetry and mixed half-width/full-width glyphs are magnified instantly. |
| **Optical Density** | Square CJK/Hangul glyphs (2 cols, ~1:1 aspect) carry ~2× semantic density per column vs Latin/Cyrillic (~1:2). ALL-CAPS rectangles destroy ascender/descender word shapes (lower Bouma recognition). | Never trap all 10 languages in one universal 5-column box; use **2-char CJK** and **un-truncated Title Case** Latin/Cyrillic words. |
| **Glance Cognition (< 300ms)** | Developers read status bars via peripheral vision, not syllable-by-syllable parsing. | Separate **color/icon/urgency channel** (universal, 0 width variance) from **lexical label** (idiomatic, un-truncated, 3rd-person). |
| **Single-Frame Coherence** | Human eyes detect inconsistency inside a single widget immediately. | Duration units (`d`/`h`/`m`), alert colors, register (3rd-person agent state), and punctuation must stay internally consistent. |

---

## 3. Six Layout Laws Implemented

### Law 1 — Exterior Anti-Jitter Slot, Symmetric Capsule Interior
Strings in [`src/i18n.mjs`](../src/i18n.mjs) store **zero leading or trailing spaces**. [`src/statusline.mjs`](../src/statusline.mjs) computes `slotPad = maxStateWidth(lang) - displayWidth(label)` dynamically:
- **`pill` / `capsule` / `plain`**: capsules render with strictly symmetric `1ch` interior margins (`[● Work]`, `● Work`); `slotPad` spaces are emitted **after** the closing cap / ANSI background reset (`R`) so the adjacent widget stays pinned at the exact same column (`0px` horizontal jitter).
- **`blocks` / `powerline`**: solid adjoining ribbon blocks cannot leave transparent gaps between cells, so state labels are **symmetrically centered** (`padL = 1 + floor(slotPad / 2)`, `padR = 1 + ceil(slotPad / 2)`).

### Law 2 — Per-Script Natural Vocabulary & Register Consistency
- **CJK / Hangul (`zh`, `zh-TW`, `ja`, `ko`)**: crisp 2-character square words (4 cols), zero collapsed duplicates (`ko`: `대기` idle vs `보류` default).
- **Latin / Cyrillic (`en`, `fr`, `es`, `de`, `pt-BR`, `ru`)**: natural **Title Case** complete words (no broken stems), unified 3rd-person / impersonal agent-state register (e.g., `ru`: `Думает`/`Ждёт`, `de`: `Läuft`/`Denkt`/`Prüft`/`Wartet`, `es`: `Piensa`/`Revisa`/`Inicia`/`Espera`).

### Law 3 — Modern Script Hygiene & Mixed-Script Breathing Room
- Half-width katakana (`[\uFF61-\uFF9F]`) is **banned** across source and docs (enforced by tests).
- Native grammatical order & spacing via `etaPrefix` / `etaSuffix`:
  - `zh`/`zh-TW`: `可用 ~1.3d` (prefix avoids ambiguity beside reset timer `3d7h` and removes `"完"` confusion).
  - `ja`: `あと ~1.3d`; `de`: `noch ~1.3d`; `ru`: `на ~1.3d` ("enough for ~1.3d").
  - `en`: `~1.3d left`; `ko`: `~1.3d 남음`; `fr`/`es`/`pt-BR`: `~1.3d rest.`.
- Target-language punctuation: French thin/space before `!` (`FROID !`, `Valider !`, `Erreur !`) and Spanish opening `¡` (`¡FRÍO!`, `¡Aprobar!`, `¡Error!`).

### Law 4 — Dimensional Unit Coherence
All Latin/Cyrillic locales use ISO **`7d`** for the weekly label, matching `3d7h` and `12%/d` inside the same parentheses (eliminating `7T (3d7h)`, `7j (3d7h)`, `7д (3d7h)`). CJK/Hangul keep natural single-char noun labels (`周` / `週` / `주`) while duration tokens remain compact ISO `d`/`h`/`m`.

### Law 5 — Structural Urgency Channel (Zero Regex Coupling)
Every widget returns structured `{ text, alert, slotPad, isState }` metadata. `formatState()` sets `alert = true` on `error`, `formatCacheHealth()` sets `alert = true` on cold cache (`< 25%` at `≥ 80K` ctx), `quota` sets `alert = true` on early exhaustion in `hybrid` mode, and plugins set `urgency: 'danger'`. `joinSegments()` reads `seg.alert` directly — guaranteeing identical crimson alert backgrounds across **all 10 languages and third-party plugins**.

### Law 6 — Full 10-Language Parity & Data-Driven Assets
- **Status bar, tab titles & interactive TUI**: full native localization across all 10 languages via [`src/i18n.mjs`](../src/i18n.mjs) and [`src/tui-i18n.mjs`](../src/tui-i18n.mjs), with `displayWidth()` safety across narrow and split-pane terminals.
- **Real terminal screenshots (`vhs`) & embedded hero SVGs**: the 30 UI showcase images (10 languages × `themes-styles.png`, `adaptive-width.png`, `tui-designer.png`) are captured **directly from live PTY output** via [`scripts/generate-vhs.mjs`](../scripts/generate-vhs.mjs) + [`scripts/vhs-render.mjs`](../scripts/vhs-render.mjs) (`npm run vhs`, using `vhs` + `ttyd` + `xterm.js` + `JetBrainsMono Nerd Font Mono`). The 20 editorial SVGs (`banner.svg`, `quota-engine.svg`) embed real `vhs` 1-line PNG strips as self-contained base64 `<image>` tags via [`scripts/generate-vhs-embeds.mjs`](../scripts/generate-vhs-embeds.mjs) (`npm run vhs-embeds`) and [`scripts/generate-svgs.mjs`](../scripts/generate-svgs.mjs).
- **Documentation**: `README.md` and `README.zh-CN.md` serve as golden templates; all 8 sibling READMEs maintain exact 1:1 section, table, benchmark, and link parity enforced by [`test/docs-parity.test.mjs`](../test/docs-parity.test.mjs).

---

## 4. Verified 10-Language Vocabulary Matrix

| Lang | `confirm` | `idle` | `working` | `tool_use` | `thinking` | `reviewing` | `error` | `default` | `weekly` | `cache` / cold | `today` | ETA format | Title `confirm` / `error` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **`en`** | `Allow` | `Ready` | `Work` | `Tool` | `Think` | `Review` | `Error` | `Wait` | `7d` | `cache` / `COLD!` | `today` | `~1.3d left` | `Allow!` / `Error!` |
| **`zh`** | `确认` | `待命` | `运行` | `工具` | `思考` | `审查` | `报错` | `等待` | `周` | `缓存` / `缓存冷!` | `今日` | `可用 ~1.3d` | `确认!` / `报错!` |
| **`zh-TW`** | `確認` | `待命` | `執行` | `工具` | `思考` | `審查` | `錯誤` | `等待` | `週` | `快取` / `快取冷!` | `今日` | `可用 ~1.3d` | `確認!` / `錯誤!` |
| **`ja`** | `確認` | `準備` | `実行` | `呼出` | `思考` | `検証` | `異常` | `待機` | `週` | `キャッシュ` / `低ヒット!` | `本日` | `あと ~1.3d` | `確認!` / `エラー!` |
| **`ko`** | `확인` | `대기` | `실행` | `도구` | `생각` | `검토` | `오류` | `보류` | `주` | `캐시` / `캐시 미스!` | `오늘` | `~1.3d 남음` | `확인!` / `오류!` |
| **`fr`** | `Valider` | `Prêt` | `Actif` | `Outil` | `Pense` | `Revue` | `Erreur` | `Attente` | `7d` | `cache` / `FROID !` | `auj.` | `~1.3d rest.` | `Valider !` / `Erreur !` |
| **`es`** | `Aprobar` | `Listo` | `Activo` | `Tool` | `Piensa` | `Revisa` | `Error` | `Espera` | `7d` | `caché` / `¡FRÍO!` | `hoy` | `~1.3d rest.` | `¡Aprobar!` / `¡Error!` |
| **`de`** | `Freigabe` | `Bereit` | `Läuft` | `Tool` | `Denkt` | `Prüft` | `Fehler` | `Wartet` | `7d` | `Cache` / `KALT!` | `heute` | `noch ~1.3d` | `Freigabe!` / `Fehler!` |
| **`pt-BR`** | `Aprovar` | `Pronto` | `Ativo` | `Tool` | `Pensa` | `Revisa` | `Erro` | `Espera` | `7d` | `cache` / `FRIO!` | `hoje` | `~1.3d rest.` | `Aprovar!` / `Erro!` |
| **`ru`** | `Допуск` | `Готов` | `Работа` | `Вызов` | `Думает` | `Ревью` | `Ошибка` | `Ждёт` | `7d` | `кэш` / `ПРОМАХ!` | `сегодня` | `на ~1.3d` | `Одобрить!` / `Ошибка!` |

*(Locale aliases handled by `normalizeLanguage()`: `zh-TW`/`zh-HK`/`zh-MO`/`zh-Hant*` → `zh-TW`; `zh*` → `zh`; `ja*` → `ja`; `ko*` → `ko`; `fr*` → `fr`; `es*` → `es`; `de*` → `de`; `pt*` → `pt-BR`; `ru*` → `ru`; `en*` → `en`.)*

---

## 5. Automated Verification Gates

All typography and parity invariants are enforced automatically on every `npm test` and CI run:
- **[`test/i18n.test.mjs`](../test/i18n.test.mjs)**:
  - Zero leading/trailing whitespace inside `states` labels.
  - Zero half-width katakana (`[\uFF61-\uFF9F]`) in `src/i18n.mjs`.
  - No duplicate state labels inside any language.
  - ISO `7d` consistency across all Latin/Cyrillic locales.
  - Exact `0px` horizontal jitter on the widget immediately after `state` + symmetric `[● Label]` capsule interiors across all states × all 10 languages.
  - Structural `alert` background emission for **both** `error` state and cold cache in all 10 languages.
- **[`test/docs-parity.test.mjs`](../test/docs-parity.test.mjs)**:
  - Locks all 10 READMEs to identical line count, `##` heading count, `<details>` count, exact 30/30 benchmark values, synced test count badge, package size badge, bold-self-only switcher bar, valid relative file links, valid GitHub heading anchors, and zero half-width katakana.
