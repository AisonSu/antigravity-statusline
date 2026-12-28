import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { DEFAULT_CONFIG } from '../src/config.mjs';
import { LANGUAGE_NAMES, normalizeLanguage, STATUS_I18N, TITLE_I18N, VALID_LANGUAGES } from '../src/i18n.mjs';
import { displayWidth, renderStatusLine, stripAnsi } from '../src/statusline.mjs';
import { getTheme } from '../src/themes.mjs';
import { renderTitle } from '../src/title.mjs';
import { createPreviewScenes, renderTuiFrame } from '../src/tui.mjs';
import { TUI_I18N } from '../src/tui-i18n.mjs';

const EXPECTED_STATE_KEYS = [
  'confirm',
  'idle',
  'working',
  'tool_use',
  'thinking',
  'reviewing',
  'authenticating',
  'initializing',
  'error',
  'default',
];

const ISO_7D_LANGS = new Set(['en', 'fr', 'es', 'de', 'pt-BR', 'ru']);

test('all 10 languages have clean, unpadded, modern dictionaries with coherent units and distinct states', () => {
  assert.equal(VALID_LANGUAGES.length, 10);
  const rawI18nSrc = fs.readFileSync(new URL('../src/i18n.mjs', import.meta.url), 'utf8');
  assert.equal(/[\uFF61-\uFF9F]/.test(rawI18nSrc), false, 'src/i18n.mjs must not contain half-width katakana');

  for (const lang of VALID_LANGUAGES) {
    assert.ok(LANGUAGE_NAMES[lang], `Missing LANGUAGE_NAMES[${lang}]`);
    assert.ok(STATUS_I18N[lang], `Missing STATUS_I18N[${lang}]`);
    assert.ok(TITLE_I18N[lang], `Missing TITLE_I18N[${lang}]`);

    const dict = STATUS_I18N[lang];
    assert.ok(dict.weeklyLabel && dict.empty && dict.emptyShort && dict.plenty && dict.cacheCold && dict.cacheLabel && dict.todayLabel);
    assert.ok(dict.etaPrefix || dict.etaSuffix, `Missing etaPrefix/etaSuffix for ${lang}`);
    assert.ok(TITLE_I18N[lang].confirm && TITLE_I18N[lang].error);

    // Verify full 10-language TUI menu dictionary completeness
    const t = TUI_I18N[lang];
    assert.ok(t && t.header && t.headerTag && t.mainHelp && t.widgetsHelp && t.layoutHelp && t.defaultColor, `Missing TUI_I18N[${lang}]`);
    assert.equal(typeof t.rowLabel, 'function');
    assert.equal(typeof t.widgetsHint, 'function');
    for (const k of Object.keys(TUI_I18N.en.rows)) {
      assert.ok(t.rows?.[k], `Missing TUI_I18N[${lang}].rows.${k}`);
    }
    const scenes = createPreviewScenes(Date.UTC(2026, 11, 20, 14, 0, 0));
    for (const page of ['main', 'layout', 'widgets']) {
      const frame = renderTuiFrame({ cfg: { ...DEFAULT_CONFIG, language: lang }, scenes, sceneIdx: 0, page, cursor: 0 }, 126, 36);
      assert.ok(stripAnsi(frame).includes(t.header), `TUI header missing for ${lang}/${page}`);
      const help = page === 'main' ? t.mainHelp : page === 'layout' ? t.layoutHelp : t.widgetsHelp;
      assert.ok(displayWidth(help) <= 104, `TUI help too wide for 104-col split pane in ${lang}/${page}: ${displayWidth(help)}`);
    }

    if (ISO_7D_LANGS.has(lang)) {
      assert.equal(dict.weeklyLabel, '7d', `${lang} must use ISO '7d' matching '3d7h' and '%/d'`);
    }

    const seen = new Set();
    for (const key of EXPECTED_STATE_KEYS) {
      const label = dict.states[key];
      assert.equal(typeof label, 'string', `Missing ${lang}.states.${key}`);
      assert.equal(label, label.trim(), `${lang}.states.${key} must not bake trailing/leading spaces`);
      assert.ok(displayWidth(label) >= 2 && displayWidth(label) <= 9, `Unexpected width for ${lang}.states.${key}: ${label}`);
      assert.equal(seen.has(label), false, `${lang} has duplicate state label '${label}' (key=${key})`);
      seen.add(label);
    }
  }
});

test('normalizeLanguage resolves common locale tags and rejects unknown locales', () => {
  const cases = [
    ['en', 'en'],
    ['en_US.UTF-8', 'en'],
    ['zh', 'zh'],
    ['zh-CN', 'zh'],
    ['zh_SG.UTF-8', 'zh'],
    ['zh-TW', 'zh-TW'],
    ['zh_HK', 'zh-TW'],
    ['zh-MO', 'zh-TW'],
    ['zh-Hant-TW', 'zh-TW'],
    ['ja_JP.UTF-8', 'ja'],
    ['ko-KR', 'ko'],
    ['fr_FR', 'fr'],
    ['es-419', 'es'],
    ['de_DE.UTF-8', 'de'],
    ['pt_BR', 'pt-BR'],
    ['pt-PT', 'pt-BR'],
    ['ru_RU.UTF-8', 'ru'],
    ['sv-SE', ''],
    ['', ''],
    [null, ''],
  ];
  for (const [input, expected] of cases) {
    assert.equal(normalizeLanguage(input), expected, `normalizeLanguage(${JSON.stringify(input)})`);
  }
});

test('all 10 languages maintain symmetric capsules, 0px exterior-slot jitter, and structural red alerts', () => {
  const now = new Date('2026-12-20T14:00:00Z').getTime();
  const basePayload = {
    agent_state: 'idle',
    terminal_width: 145,
    model: { id: 'gemini-4-neon', display_name: 'Gemini 4 Neon (High)' },
    workspace: { current_dir: 'D:/demo/app' },
    context_window: { total_input_tokens: 180_000, context_window_size: 1_048_576, used_percentage: 23, cache_hit_ratio: 0.94 },
    quota: {
      'gemini-5h': { remaining_fraction: 0.8, reset_in_seconds: 7200 },
      'gemini-weekly': { remaining_fraction: 0.65, reset_in_seconds: 4 * 86400 },
    },
  };

  for (const lang of VALID_LANGUAGES) {
    const cfg = { ...DEFAULT_CONFIG, language: lang, layout: 'auto', styleMode: 'capsule' };
    const confirmTitle = renderTitle({ ...basePayload, tool_confirmation_pending: true }, cfg);
    const errorTitle = renderTitle({ ...basePayload, agent_state: 'error' }, cfg);
    assert.ok(confirmTitle.includes(TITLE_I18N[lang].confirm), `confirmTitle mismatch for ${lang}: ${confirmTitle}`);
    assert.ok(errorTitle.includes(TITLE_I18N[lang].error), `errorTitle mismatch for ${lang}: ${errorTitle}`);

    // Verify 0px horizontal jitter on the widget immediately after `state` AND symmetric `[● Label]` interiors
    const modelColumns = new Set();
    for (const st of ['idle', 'working', 'tool_use', 'thinking', 'reviewing', 'authenticating', 'initializing', 'error']) {
      const capLine = stripAnsi(renderStatusLine({ ...basePayload, agent_state: st }, cfg, now, {}));
      const modelIdx = capLine.indexOf('[Gemini 4 Neon (High)]');
      assert.ok(modelIdx > 0, `model capsule missing for ${lang}/${st}: ${capLine}`);
      modelColumns.add(displayWidth(capLine.slice(0, modelIdx)));
      assert.match(capLine, new RegExp(`\\[● ${STATUS_I18N[lang].states[st].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]`));
    }
    assert.equal(modelColumns.size, 1, `Horizontal jitter detected in capsule mode for ${lang}: ${[...modelColumns]}`);

    // Verify plain mode renders weekly label and exterior slot alignment cleanly
    const plainLine = stripAnsi(renderStatusLine(basePayload, { ...cfg, styleMode: 'plain' }, now, {}));
    assert.ok(plainLine.includes(STATUS_I18N[lang].states.idle), `state mismatch for ${lang}: ${plainLine}`);
    assert.ok(plainLine.includes(STATUS_I18N[lang].weeklyLabel), `weeklyLabel mismatch for ${lang}: ${plainLine}`);

    // Verify structural alert bg triggers in ALL 10 languages for BOTH cold cache and error state (zero regex!)
    const coldPayload = {
      ...basePayload,
      agent_state: 'error',
      context_window: { ...basePayload.context_window, cache_hit_ratio: 0.12 },
    };
    const pillCfg = { ...cfg, styleMode: 'pill', layout: 'custom', rows: [{ left: ['state', 'cache'], right: ['quota'] }] };
    const pillRaw = renderStatusLine(coldPayload, pillCfg, now, {});
    const alertBg = getTheme(pillCfg.theme).pill.alertBg;
    const alertBgCount = pillRaw.split(alertBg).length - 1;
    assert.ok(alertBgCount >= 2, `Expected theme alertBg (${JSON.stringify(alertBg)}) for BOTH error state and cold cache in ${lang}, got ${alertBgCount}`);

    // Verify 0 horizontal overflow across narrow-to-wide panes in all 5 styles
    for (const styleMode of ['plain', 'pill', 'blocks', 'powerline', 'capsule']) {
      for (const cols of [72, 84, 100, 130]) {
        const out = renderStatusLine(
          { ...coldPayload, terminal_width: cols, tool_confirmation_pending: true },
          { ...cfg, styleMode, quotaMode: 'hybrid', layout: 'auto' },
          now,
          {},
        );
        for (const line of out.trimEnd().split('\n')) {
          assert.ok(displayWidth(line) <= cols - 2, `Overflow for ${lang}/${styleMode} at cols=${cols}: width=${displayWidth(line)}`);
        }
      }
    }
  }
});
