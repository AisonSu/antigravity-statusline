[English](./I18N_LAYOUT.md) | **简体中文**

# 多语言适配与终端等宽网格排版设计

> 本文专门阐述 `antigravity-statusline` 在 10 种支持语言（`en`、`zh`、`zh-TW`、`ja`、`ko`、`fr`、`es`、`de`、`pt-BR`、`ru`）下的**本地化语义、跨文字光学排版、胶囊对称性与零抖动架构**。关于配额消耗速率算法与不可变事实日志（Fact Log），请见独立文档 [`DESIGN.zh-CN.md`](./DESIGN.zh-CN.md)。

---

## 一、为什么“逐词翻译 + 补空格”在终端 HUD 里会翻车？

终端状态栏不是网页正文。直接套用“把词翻成目标语言 + 右侧补空格凑同一列宽”在 300ms 高频重绘下立刻暴露出 **6 类真实缺陷**：

1. **胶囊/色块内部左右不对称**：把防抖空格硬塞进字符串（`'REV  '`、`'OK?  '`、`'ЖДУ  '`），导致胶囊渲染为歪药丸（`[● REV  ]` 左 1 格、右 3 格），`plain` 模式下 `·` 分隔符两侧间距失衡。
2. **80% 语言静默丢失红底告警**：旧版 `isAlertSegment()` 用硬编码正则 `/(?:COLD!|冷缓存!|ERROR|报错|!~)/` 匹配文字，导致其余 8 种语言的冷缓存与报错全部丢失警示背景色。
3. **同一括号内量纲单位自相矛盾**：`de` 显示 `7T 57%(3d7h · 12%/d)`、`fr` 显示 `7j ... (3d7h)`、`ru` 显示 `7д ... (3d7h)`，本地单位和英文单位在同一组件里打架。
4. **生硬截断词与母语语义陷阱**：
   - 屈折语硬切 5 列产生大量半截词根（`PIENS`、`ATTEN`、`OK?`、`FEHL`、`ИНСТР`、`РАБОТ`、`ОШИБ`）。
   - 日语半角片假名（`ｷｬｯｼｭ`、`冷ｷｬ!`）是 1980 年代遗物，混在现代全角字符与几何符号间极为刺眼。
   - 独立母语审查抓出的高危歧义：韩语 `사고`（黄色圆点旁的“事故/车祸”）、日语 `冷え!`（“身体发冷”）与 `応答`（“回复”而非等待）、德语 `~1.3d frei`（“休假/空闲”而非剩余可用）、俄语第一人称 `Думаю`/`Жду` 与像 HTTP 请求的 `Запрос`、像室外严寒的 `ХОЛОД!`。
5. **混排粘连违反排版规范**：`~1.3d完`、`~1.3d残`、`~1.3d남음` 将拉丁/数字与汉字/谚文零间距黏合，视觉局促。
6. **文档缩水与 TUI 语言范围不透明**：初版 8 份多语言 README 仅 144 行（缺失对比表、折叠基准表与配置示例），且未明确提示 TUI 菜单仍为中/英双语。

---

## 二、四条第一性原理约束

| 约束层 | 客观事实 | 设计推论 |
| :--- | :--- | :--- |
| **物理层：等宽字符网格** | 无 kerning、无亚像素偏移，背景色 100% 填满单元格 | 任何不对称 padding 或半/全角混排都会被网格放大 |
| **光学层：信息密度与词形** | 方块字（汉字/谚文，2 列，1:1 长宽比）单位列宽语义密度约为拉丁/西里尔字母的 **2×**；全大写矩形块丢失升降部轮廓（Bouma 识别率下降） | 严禁给 10 种语言套同一个 `5 列` 笼子；CJK 用 **2 字方格**，拼音文字用**不截断的 Title Case 完整词** |
| **认知层：余光扫视（< 300ms）** | 开发者靠周边视觉读取状态栏，不靠逐字拼读 | 分离**色彩/图标/紧急度通道**（零翻译成本、零宽度方差）与**文字标签**（母语自然、统一第三人称视角） |
| **系统层：单帧结构一致性** | 人眼对同一括号内的不一致高度敏感 | 时间单位（`d`/`h`/`m`）、告警配色、语态人称、标点规范必须在单帧内完全自洽 |

---

## 三、落地的六条排版定律

### 定律 1：胶囊内对称 `1ch` 留白，防抖空白移至外槽位
[`src/i18n.mjs`](../src/i18n.mjs) 中所有状态词**严禁包含首尾空格**。[`src/statusline.mjs`](../src/statusline.mjs) 动态计算 `slotPad = maxStateWidth(lang) - displayWidth(label)`：
- **`pill` / `capsule` / `plain`**：胶囊内部恒定对称（`[● Work]`、`● Work`）；`slotPad` 空格放在闭合边框 / ANSI 背景重置（`R`）**之外**，同时实现**药丸对称居中 + 右侧所有挂件 0px 零抖动**。
- **`blocks` / `powerline`**：无缝拼接色块之间不能出现透明缝隙，因此在色块内对状态字做**对称居中**（`padL = 1 + floor(slotPad / 2)`，`padR = 1 + ceil(slotPad / 2)`）。

### 定律 2：按文字族定制自然短词与统一语态
- **CJK / 谚文（`zh`、`zh-TW`、`ja`、`ko`）**：2 个全角字符（4 列），无重复语义词（`ko` 区分 `대기` 待命与 `보류` 默认）。
- **拉丁 / 西里尔语（`en`、`fr`、`es`、`de`、`pt-BR`、`ru`）**：统一 **Title Case 完整自然词**（零断肢缩写），统一第三人称/非人称 Agent 视角（如 `ru`：`Думает`/`Ждёт`、`de`：`Läuft`/`Denkt`/`Prüft`/`Wartet`、`es`：`Piensa`/`Revisa`/`Inicia`/`Espera`）。

### 定律 3：禁用半角片假名 + 规范混排呼吸间距
- 全仓库源码与文档**禁用半角片假名**（`[\uFF61-\uFF9F]`，由单测强校验）。
- 通过 `etaPrefix` / `etaSuffix` 遵循各语言自然语序与 CLREQ/JLREQ/KLREQ 留白：
  - `zh`/`zh-TW`：`可用 ~1.3d`（前缀避免与重置倒计时 `3d7h` 混淆，并消除“完”的歧义）
  - `ja`：`あと ~1.3d`；`de`：`noch ~1.3d`；`ru`：`на ~1.3d`
  - `en`：`~1.3d left`；`ko`：`~1.3d 남음`；`fr`/`es`/`pt-BR`：`~1.3d rest.`
- 原生标点细节：法语感叹号前加空格（`FROID !`、`Valider !`、`Erreur !`），西班牙语加前置 `¡`（`¡FRÍO!`、`¡Aprobar!`、`¡Error!`）。

### 定律 4：代数级量纲一致
所有拉丁/西里尔语言的周配额标签统一为 ISO **`7d`**，与同括号内的 `3d7h`、`12%/d` 完全自洽（彻底消灭 `7T (3d7h)`、`7j (3d7h)`、`7д (3d7h)`）；CJK/谚文保留自然单字名词标签（`周` / `週` / `주`），时长单位统一保持简洁 ISO `d`/`h`/`m`。

### 定律 5：结构化告警通道（零正则耦合）
挂件统一输出 `{ text, alert, slotPad, isState }` 元数据：`error` 状态、冷缓存（`≥ 80K` 上下文下命中率 `< 25%`）、`hybrid` 提前耗尽以及插件 `urgency: 'danger'` 直接置 `alert = true`，`joinSegments()` 直接读取布尔标志，彻底删除正则匹配——确保 **10 种语言与任意第三方插件 100% 一致触发警示红底**。

### 定律 6：全 10 语言对齐与数据驱动视觉资产
- **状态栏、标签页标题与 TUI 菜单**：通过 [`src/i18n.mjs`](../src/i18n.mjs) 与 [`src/tui-i18n.mjs`](../src/tui-i18n.mjs) 实现全部 10 种语言原生一致体验，并经 `displayWidth()` 校验窄屏与双栏宽度安全。
- **真实终端实拍截图（`vhs`）与实拍嵌入矢量头图**：30 张界面展示图（10 语言 × `themes-styles.png`、`adaptive-width.png`、`tui-designer.png`）均由 [`scripts/generate-vhs.mjs`](../scripts/generate-vhs.mjs) + [`scripts/vhs-render.mjs`](../scripts/vhs-render.mjs)（`npm run vhs`）在真实 `vhs` + `ttyd` + `xterm.js` + `JetBrainsMono Nerd Font Mono` 终端里**直接实拍生成**；其余 20 张矢量头图/图表（`banner.svg`、`quota-engine.svg`）经 [`scripts/generate-vhs-embeds.mjs`](../scripts/generate-vhs-embeds.mjs)（`npm run vhs-embeds`）把真实 `vhs` 单行终端 PNG 条带以 base64 `<image>` **内嵌**回 SVG 外框，彻底告别假预览字样。
- **文档体系**：以 `README.md` 和 `README.zh-CN.md` 为唯二黄金模板，其余 8 份派生文档保持 1:1 行数、章节、表格、基准数据与链接同构，由 [`test/docs-parity.test.mjs`](../test/docs-parity.test.mjs) 在 CI 中自动锁死。

---

## 四、10 语言核定词表总览

| 语言 | `confirm` | `idle` | `working` | `tool_use` | `thinking` | `reviewing` | `error` | `default` | `weekly` | `cache` / 冷告警 | `today` | ETA 展示 | 标题 `confirm` / `error` |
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

*（`normalizeLanguage()` 自动兼容 `zh-HK`/`zh-MO`/`zh-Hant*` → `zh-TW`、`zh*` → `zh`、`ja*` → `ja`、`ko*` → `ko`、`fr*` → `fr`、`es*` → `es`、`de*` → `de`、`pt*` → `pt-BR`、`ru*` → `ru`、`en*` → `en`。）*

---

## 五、自动化回归门禁

全部排版与同构不变量均随 `npm test` 与 CI 自动校验：
- **[`test/i18n.test.mjs`](../test/i18n.test.mjs)**：
  - 状态词零首尾空格；`src/i18n.mjs` 零半角片假名；同语言无重复状态词；拉丁/西里尔语强制 ISO `7d`。
  - 全 10 语言 × 全状态验证 `[● Label]` 胶囊内对称与后续组件 `0px` 零抖动。
  - 全 10 语言验证 `error` 与冷缓存双双触发结构化红底告警背景。
- **[`test/docs-parity.test.mjs`](../test/docs-parity.test.mjs)**：
  - 锁死全部 10 份 README 的行数、`##` 标题数、`<details>` 数、30/30 基准数据、动态同步的测试徽章与包体积徽章、切换栏仅自身加粗、相对链接存在、GitHub 锚点匹配以及零半角片假名。
