// Zero-flicker interactive raw-mode shell for `npx antigravity-statusline stats`.
// Single-pass load, instant (< 5ms) switching across 4 views, 10 languages, themes, timezones,
// and an inline editable overlay for TimeZone (IANA or UTC+8), Plan $/mo, and 7d/30d budgets.
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_AGY_DIR, saveConfig } from './config.mjs';
import { VALID_LANGUAGES } from './i18n.mjs';
import { STATS_I18N } from './stats-i18n.mjs';
import {
  computeStatsFromDataset,
  isValidTimeZone,
  loadAgyRawDataset,
  loadConversationTitles,
  normalizeTimeZoneInput,
  PRESET_TIMEZONES,
  renderStatsDashboard,
  sanitizeNumericInput,
  searchTimeZones,
} from './stats.mjs';
import { VALID_THEMES } from './themes.mjs';

const DAY_PRESETS = [7, 14, 30, 90];
const QUOTA_MODES = ['rate', 'hybrid', 'eta'];
const SOURCES = ['all', 'cli', 'desktop'];
const SORTS = ['cost', 'tokens', 'cold'];

function cycleItem(list, cur) {
  const idx = list.indexOf(cur);
  return list[(idx + 1) % list.length];
}

export async function runInteractiveStats(cfg, initialOpts = {}) {
  const titles = await loadConversationTitles();
  const state = {
    dataset: { ...loadAgyRawDataset({ rateStateFile: cfg.rateStateFile }), titles },
    tab: initialOpts.tab || 0,
    days: DAY_PRESETS.includes(initialOpts.days) ? initialOpts.days : 90,
    lang: VALID_LANGUAGES.includes(initialOpts.lang) ? initialOpts.lang : cfg.language || 'en',
    themeId: initialOpts.theme || cfg.theme || 'tokyo-night',
    barStyle: cfg.barStyle || 'line',
    quotaMode: QUOTA_MODES.includes(cfg.quotaMode) ? cfg.quotaMode : 'rate',
    source: initialOpts.cliOnly ? 'cli' : 'all',
    timeZone: initialOpts.tz || cfg.timeZone || '',
    planPriceUsd: initialOpts.planPrice || cfg.planPriceUsd || 0,
    budget7d: initialOpts.budget7d || cfg.budget7d || 0,
    budget30d: initialOpts.budget30d || cfg.budget30d || 0,
    sessionSort: 'cost',
    sessionScroll: 0,
    bodyScroll: 0,
    hideTitles: Boolean(initialOpts.noTitles),
    statusMsg: '',
    editOverlay: null, // { cursor, buffer, fields }
  };

  const getL = () => STATS_I18N[state.lang] || STATS_I18N.en;
  const buildEditFields = () => [
    { key: 'timeZone', value: state.timeZone },
    { key: 'planPriceUsd', value: state.planPriceUsd > 0 ? String(state.planPriceUsd) : '' },
    { key: 'budget7d', value: state.budget7d > 0 ? String(state.budget7d) : '' },
    { key: 'budget30d', value: state.budget30d > 0 ? String(state.budget30d) : '' },
  ];

  const openEditor = () => {
    const fields = buildEditFields();
    state.editOverlay = {
      cursor: 0,
      fields,
      buffer: fields[0].value,
      suggIdx: 0,
      tzMatches: searchTimeZones(fields[0].value, 6),
    };
    state.statusMsg = '';
  };

  const renderFrame = () => {
    const stats = computeStatsFromDataset(state.dataset, {
      days: state.days,
      timeZone: state.timeZone,
      source: state.source,
    });
    const termRows = Math.max(16, process.stdout.rows || 32);
    const width = Math.max(68, Math.min(120, (process.stdout.columns || 112) - 4));
    const frame = renderStatsDashboard(stats, {
      width,
      height: termRows,
      tab: state.tab,
      lang: state.lang,
      themeId: state.themeId,
      barStyle: state.barStyle,
      quotaMode: state.quotaMode,
      planPriceUsd: state.planPriceUsd,
      budget7d: state.budget7d,
      budget30d: state.budget30d,
      sessionSort: state.sessionSort,
      sessionScroll: state.sessionScroll,
      hideTitles: state.hideTitles,
      statusMsg: state.statusMsg,
      interactive: true,
      editOverlay: state.editOverlay,
    });
    // Hard-cap rendered frame to `termRows` so the top brand header & tab bar NEVER scroll off
    // inside the alternate screen buffer on compact 24–34 row terminals.
    const rawLines = frame.replace(/\n$/, '').split('\n');
    let finalLines = rawLines;
    if (rawLines.length > termRows) {
      const head = rawLines.slice(0, 2);
      const foot = [...rawLines.slice(-2)];
      const body = rawLines.slice(2, -2);
      const bodyCap = Math.max(4, termRows - 4);
      const maxScroll = Math.max(0, body.length - bodyCap);
      state.bodyScroll = Math.max(0, Math.min(maxScroll, state.bodyScroll));
      const slice = body.slice(state.bodyScroll, state.bodyScroll + bodyCap);
      const pct = maxScroll > 0 ? `${Math.round((state.bodyScroll / maxScroll) * 100)}%` : '0%';
      foot[1] = `${foot[1]}  \x1b[38;2;125;207;255m[↑/↓ ${pct}]\x1b[0m`;
      finalLines = [...head, ...slice, ...foot];
    } else {
      state.bodyScroll = 0;
    }
    process.stdout.write(`\x1b[H${finalLines.map((l) => `${l}\x1b[K`).join('\n')}\x1b[J`);
  };

  const cleanup = () => {
    try {
      process.stdin.setRawMode(false);
    } catch {
      // Ignore
    }
    process.stdin.pause();
    process.stdout.write('\x1b[?25h\x1b[?1049l');
  };

  process.stdout.write('\x1b[?1049h\x1b[?25l');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  renderFrame();

  const onResize = () => renderFrame();
  process.stdout.on('resize', onResize);

  await new Promise((resolve) => {
    const done = () => {
      process.stdout.off('resize', onResize);
      process.stdin.off('data', onKey);
      cleanup();
      resolve();
    };

    const onKey = (key) => {
      // Ctrl+C always exits cleanly
      if (key === '\x03') return done();

      const L = getL();

      // Inline Editor Overlay Input Mode
      if (state.editOverlay) {
        const ov = state.editOverlay;
        const field = ov.fields[ov.cursor];
        const isTz = field.key === 'timeZone';
        const refreshTzMatches = () => {
          ov.tzMatches = searchTimeZones(ov.buffer, 6);
          ov.suggIdx = 0;
        };

        if (key === '\x1b') {
          state.editOverlay = null;
          state.statusMsg = '';
          renderFrame();
          return;
        }
        if (key === '\x1b[A' || key === '\x1b[B') {
          const delta = key === '\x1b[A' ? -1 : 1;
          ov.cursor = (ov.cursor + delta + ov.fields.length) % ov.fields.length;
          ov.buffer = ov.fields[ov.cursor].value;
          ov.suggIdx = 0;
          if (ov.fields[ov.cursor].key === 'timeZone') refreshTzMatches();
          state.statusMsg = '';
          renderFrame();
          return;
        }
        if (key === '\t') {
          if (isTz && ov.tzMatches.length > 0) {
            if (ov.tzMatches.length === 1) {
              ov.buffer = ov.tzMatches[0].value;
              ov.suggIdx = 0;
              ov.tzMatches = searchTimeZones(ov.buffer, 6);
            } else {
              ov.suggIdx = (ov.suggIdx + 1) % ov.tzMatches.length;
            }
          } else {
            ov.cursor = (ov.cursor + 1) % ov.fields.length;
            ov.buffer = ov.fields[ov.cursor].value;
            ov.suggIdx = 0;
            if (ov.fields[ov.cursor].key === 'timeZone') refreshTzMatches();
          }
          state.statusMsg = '';
          renderFrame();
          return;
        }
        if (key === '\r' || key === '\n') {
          const rawVal = ov.buffer.trim();
          if (isTz) {
            let chosen = rawVal;
            const matches = ov.tzMatches || [];
            const picked = matches[ov.suggIdx || 0];
            if (rawVal !== '' && picked && (!isValidTimeZone(rawVal) || (ov.suggIdx || 0) > 0)) {
              chosen = picked.value;
            }
            if (!isValidTimeZone(chosen)) {
              state.statusMsg = L.invalidTzMsg(rawVal);
            } else {
              const norm = normalizeTimeZoneInput(chosen);
              state.timeZone = norm;
              field.value = norm;
              ov.buffer = norm;
              refreshTzMatches();
              saveConfig({ timeZone: norm });
              state.statusMsg = L.appliedMsg(field.key, norm);
            }
          } else {
            const num = rawVal === '' ? 0 : Number(rawVal);
            if (!Number.isFinite(num) || num < 0) {
              state.statusMsg = L.invalidNumMsg(rawVal);
            } else {
              state[field.key] = num;
              field.value = num > 0 ? String(num) : '';
              ov.buffer = field.value;
              saveConfig({ [field.key]: num });
              state.statusMsg = L.appliedMsg(field.key, field.value);
            }
          }
          renderFrame();
          return;
        }
        if (key === '\x15') {
          // Ctrl+U clears the active input buffer in one keypress
          ov.buffer = '';
          if (isTz) refreshTzMatches();
          state.statusMsg = '';
          renderFrame();
          return;
        }
        if (key === '\x7f' || key === '\b') {
          ov.buffer = ov.buffer.slice(0, -1);
          if (isTz) refreshTzMatches();
          state.statusMsg = '';
          renderFrame();
          return;
        }
        // Ignore control / CSI escape sequences; handle single chars AND pasted chunks strictly!
        if (key.startsWith('\x1b[200~') || !key.startsWith('\x1b')) {
          const printable = key.replace(/\x1b\[20[01]~/g, '').replace(/[\x00-\x1f\x7f]/g, '');
          if (!printable) return;
          if (!isTz) {
            const next = sanitizeNumericInput(ov.buffer, printable);
            ov.buffer = next.value;
            state.statusMsg = next.rejected ? L.numOnlyHint : '';
          } else {
            const ascii = printable.replace(/[^\x20-\x7e]/g, '');
            if (!ascii) return;
            ov.buffer += ascii;
            refreshTzMatches();
            state.statusMsg = '';
          }
          renderFrame();
        }
        return;
      }

      // Main Interactive Navigation Mode
      if (key === 'q' || key === '\x1b') return done();
      state.statusMsg = '';

      if (key === '1' || key === '2' || key === '3' || key === '4') {
        state.tab = Number(key) - 1;
        state.bodyScroll = 0;
      } else if (key === '\t' || key === '\x1b[C') {
        state.tab = (state.tab + 1) % 4;
        state.bodyScroll = 0;
      } else if (key === '\x1b[D' || key === '\x1b[Z') {
        state.tab = (state.tab + 3) % 4;
        state.bodyScroll = 0;
      } else if (key === '\x1b[A') {
        if (state.tab === 3) state.sessionScroll = Math.max(0, state.sessionScroll - 1);
        else state.bodyScroll = Math.max(0, state.bodyScroll - 1);
      } else if (key === '\x1b[B') {
        if (state.tab === 3) state.sessionScroll += 1;
        else state.bodyScroll += 1;
      } else if (key === 'd') {
        state.days = cycleItem(DAY_PRESETS, state.days);
        state.sessionScroll = 0;
      } else if (key === 't') {
        state.timeZone = cycleItem(PRESET_TIMEZONES, state.timeZone);
        saveConfig({ timeZone: state.timeZone });
        state.statusMsg = L.appliedMsg('timeZone', state.timeZone);
      } else if (key === 'm') {
        state.quotaMode = cycleItem(QUOTA_MODES, state.quotaMode);
      } else if (key === 's') {
        state.source = cycleItem(SOURCES, state.source);
        state.sessionScroll = 0;
      } else if (key === 'o') {
        state.sessionSort = cycleItem(SORTS, state.sessionSort);
        state.sessionScroll = 0;
      } else if (key === 'h') {
        state.hideTitles = !state.hideTitles;
      } else if (key === 'l') {
        state.lang = cycleItem(VALID_LANGUAGES, state.lang);
        saveConfig({ language: state.lang });
        state.statusMsg = getL().appliedMsg('language', state.lang);
      } else if (key === 'c' || key === 'C') {
        state.themeId = cycleItem(VALID_THEMES, state.themeId);
        saveConfig({ theme: state.themeId });
        state.statusMsg = L.appliedMsg('theme', state.themeId);
      } else if (key === 'i' || key === 'p') {
        openEditor();
      } else if (key === 'r') {
        state.dataset = { ...loadAgyRawDataset({ rateStateFile: cfg.rateStateFile }), titles: state.dataset.titles };
        state.statusMsg = L.refreshedMsg;
      } else if (key === 'w') {
        saveConfig({
          timeZone: state.timeZone,
          planPriceUsd: state.planPriceUsd,
          budget7d: state.budget7d,
          budget30d: state.budget30d,
          theme: state.themeId,
          language: state.lang,
          quotaMode: state.quotaMode,
        });
        state.statusMsg = L.savedMsg;
      } else if (key === 'e') {
        const stats = computeStatsFromDataset(state.dataset, {
          days: state.days,
          timeZone: state.timeZone,
          source: state.source,
        });
        const dest = path.join(DEFAULT_AGY_DIR, 'stats-export.json');
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, JSON.stringify(stats, null, 2), 'utf8');
        state.statusMsg = L.exportedMsg(dest);
      }

      renderFrame();
    };

    process.stdin.on('data', onKey);
  });
}
