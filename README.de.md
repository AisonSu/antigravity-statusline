<div align="center">

<img src="./assets/de/banner.svg" alt="antigravity-statusline — Abhängigkeitsfreies adaptives Terminal-HUD & intelligente Quota-Engine" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md) · [Français](./README.fr.md) · [Español](./README.es.md) · [한국어](./README.ko.md) · **Deutsch** · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[Schnellstart](#schnellstart) · [Visuelle Galerie](#visuelle-galerie--dynamische-tab-titel) · [Adaptives Layout](#6-stufige-adaptive-breiten-engine-ohne-versatz) · [Quota-Engine](#intelligente-quota-engine-verbrauch--restzeit) · [Live-TUI](#zweisprachige-tui--visueller-mehrzeiliger-layout-designer) · [Telemetrie](#native-antigravity-telemetrie-18-widgets) · [Stats-Cockpit](#interaktives-cockpit-nutzung-rhythmus--cache) · [Plugins & SDK](#erweiterbarkeit-plugins-json-themes--headless---json) · [Algorithmus im Detail](./docs/DESIGN.md)

</div>

---

> **Abhängigkeitsfreies Terminal-HUD, 6-stufige adaptive Layout-Engine, flimmerfreie zweisprachige TUI, dynamische Tab-Titel und präzise Quota-Verbrauchs-Engine — nativ entwickelt für Google Antigravity CLI (`agy`).**

### Schnellstart

```bash
npx antigravity-statusline
```

Der Aufruf über `npx` startet den **interaktiven Live-Konfigurator** und spiegelt die winzige Runtime (`~45 kB`, `0` Abhängigkeiten) automatisch nach `~/.gemini/antigravity-cli/antigravity-statusline/` — so läuft jedes 300-ms-Redraw von `agy` als reines `node` in **`< 5 ms` Renderzeit**, ganz ohne **`npx`-Startlatenz** und ohne **defekte Cache-Pfade**.

---

## Warum `antigravity-statusline`?

| Dimension | `antigravity-hud` / `agy-powerline` / `weby-homelab` | Typische L1–L2-Skripte | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **Quota-Prognose** | Statische Timer oder einfache lineare Rate | Naives `used / elapsed` oder 5m-Linear-Fit (hinkt bei Sprints & Wochenspitzen hinterher) | **Schlafbewusste, burst-resistente Verbrauchs-Engine** (`#1` niedrigster Fehler über alle `5h`- & `7d`-Regime + `#1` Kaltstart bei 14.260 realen Aufrufen) |
| **Responsive Breite** | Fest mehrzeilig oder grober Umbruch | Überlauf / unsaubere Umbrüche in tmux & VS-Code-Split-Panes | **6-stufige adaptive Kompression + automatisches 2-Zeilen-Flex-HUD**, exakte CJK-/Emoji-Breite, **0px horizontales Wackeln** |
| **Interaktive TUI** | Powerline-Themes / Konfiguration oder Bash-Skripte | Manuelles Editieren von Shell-Skripten oder schwere React/Ink-Bundles | **0-Abhängigkeiten-TUI (zweisprachig, flimmerfrei) + visueller 1–3-Zeilen-Layout-Designer + `#RRGGBB`-Farben** |
| **Zero-Network-Datenschutz** | Lokales Offline-Parsing | Führt oft ungeschütztes `git` oder Netzwerk-Polling aus | **CI-erzwungenes Null-Netzwerk- & Null-Zugangsdaten-Audit** (`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`) |
| **Telemetrie & Reinheit** | HUD-Zähler, Powerline-Themes oder Homelab-OS-Extras | Basis-Modell + Git-Branch | **18 KI-fokussierte Widgets + dynamische Tab-Titel**; Homelab-/Infra-Metriken bleiben sauber in **JS-Plugins / TTL-`customWidgets`** |

---

## Visuelle Galerie & dynamische Tab-Titel

Wähle aus **6 Presets** (`clean`, `minimal`, `blocks`, `powerline`, `capsule`, `hud-2line`), **5 visuellen Stilen** (`plain`, `pill` mit schattierten 24-Bit-Karten, `blocks` als Farbband ohne Nerd-Font, `powerline`, `capsule` — mit automatischer 2-Zeilen-Schichtung, sodass Zeile-1-Pills und Zeile-2-Telemetrie nie aneinanderkleben), **7 integrierten Themes** (inkl. **Okabe-Ito für Farbsehschwäche**), **6 Fortschrittsbalken** (`line`, `block`, `pill`, `braille`, `dots`, `none`) sowie **vorlagengesteuerten dynamischen Tab-Titeln**, mit denen du in der Taskleiste sofort erkennst, welcher von 5 Tabs auf eine Tool-Freigabe wartet:

<p align="center">
  <img src="./assets/de/themes-styles.png" alt="Visuelle Galerie der Presets, Themes, Fortschrittsbalken und dynamischen Tab-Titel" width="100%" />
</p>

---

## 6-stufige adaptive Breiten-Engine ohne Versatz

Verändere die Terminalfensterbreite beliebig oder arbeite in einem schmalen 76-Spalten-Split-Pane in VS Code bzw. tmux. Statt rechts blind abzuschneiden (und dabei deine Quota zu kappen!), verhandelt der Layout-Solver über **6 verlustfreie einzeilige Kompressionsstufen**, bevor er nahtlos in ein symmetrisches 2-Zeilen-Telemetrie-Cockpit umbricht — und **eigene Custom-Zeilen erhalten exakt denselben zeilenweisen Schutz**.

<p align="center">
  <img src="./assets/de/adaptive-width.png" alt="Demo der 6-stufigen progressiven adaptiven Breitenanpassung" width="100%" />
</p>

- **0px horizontales Wackeln**: Alle Agentenzustände sitzen in symmetrisch gepolsterten Kapseln ohne führende/nachgestellte Leerzeichen und werden *außerhalb* der Kapselgrenze auf identische Slot-Breite ausgerichtet (Deutsch: `Freigabe` / `Bereit` / `Läuft` / `Tool` / `Denkt` / `Prüft` / `Auth` / `Start` / `Fehler` / `Wartet`, slot-bündig ohne Versatz; Chinesisch: `待命` / `运行` / `工具` / `思考` / `确认` / `报错` = 4 Spalten), während temporäre Badges ganz rechts verankert bleiben.
- **Exakte Unicode-Breiten-Engine**: Abhängigkeitsfreies `displayWidth()` entfernt ANSI-CSI-Sequenzen und berechnet echte East-Asian-Wide- und Emoji-Spaltenbreiten — Schluss mit Off-by-One-Zeilenumbrüchen.

<details>
<summary><strong>6-stufige progressive Kompressionskaskade ansehen (T1 → T6 → Auto 2-Zeilen)</strong></summary>

| Stufe | Zielbreite | Verlustfreie Kompressionsregel |
| :---: | :--- | :--- |
| **T1** | Breit (`140+ Sp.`) | Volles Modell (`Gemini 4 Neon (High)`), 8-Zellen-Balken, volle Dauern (`2h36m`), flexibler Zwischenraum |
| **T2** | Mittelbreit | 6-Zellen-Balken, kompakte Einheiten (`2.6h`, `3.3d`), kompakte Badges (`c95%`, `S3`, `A2`), VCS ≤ 30 Sp. |
| **T3** | Standard-Pane | Kurzes Modell (`Neon (High)`), 6-Zellen-Balken, VCS ≤ 26 Sp. |
| **T4** | Enges Pane | Mini-Modell (`Neon(H)`), 6-Zellen-Balken, VCS ≤ 24 Sp. |
| **T5** | Schmales Pane | 4-Zellen-Balken, entfernt redundante Textsuffixe, VCS ≤ 20 Sp. |
| **T6** | Ultra-enges 1-Zeilen-Pane | Blendet Balken aus (behält exaktes `189/788K 24%`), VCS ≤ 16 Sp. |
| **2-Zeilen** | Split-Pane (`< ~96 Sp.`) | Ausbalanciertes 2-Zeilen-Cockpit: Zeile 1 = Identität + VCS/Swarm; Zeile 2 = Kontext/Cache + Quota/Kosten |

</details>

---

## Intelligente Quota-Engine: Verbrauch & Restzeit

Einfaches `used / elapsed` und kurze gleitende Durchschnitte versagen bei echten KI-Coding-Agenten — sie blinken nach einem intensiven Vormittag mit **`noch ~10h` in Hellrot bei einem 7d-Kontingent** oder schießen nach einem einzigen kalten Cache-Resume um das 5-Fache nach oben.

<p align="center">
  <img src="./assets/de/quota-engine.svg" alt="Intelligente Quota-Verbrauchsmodi und realer 30-Tage-Benchmark" width="100%" />
</p>

### 6 gelöste Agenten-Praxisszenarien

| Praxisszenario | Warum einfache Skripte scheitern | Wie `antigravity-statusline` es löst |
| :--- | :--- | :--- |
| **Schlaf, Mahlzeiten & Wochenenden** | Extrapoliert Sprint-Tempo auf 24h → falscher Wochenalarm | **24h-schlafbewusste Rhythmus-Erfassung** — ignoriert nächtliche Reset-Lücken sowie Tag-/Nacht-Verzerrungen, damit Wochenprognosen ruhig bleiben |
| **Mehrfenster & `/swarm`** | Ignoriert Hintergrund-Worker oder vermischt `gemini`/`3p`-Pools | **Geteiltes Worker-Tracking je Pool** (`gemini` vs. `3p` isoliert) — reagiert sofort, wenn ein `/swarm` startet oder endet |
| **Gemischte Modellfenster & `/compact`** | Modell-/Kontextskalierung pro Fenster lässt `Helium`- & `Neon`-Fenster sich widersprechen | **Reale Verbrauchsmessung auf Pool-Ebene** — identisches Gesamttempo über alle Fenster, kein `/compact`-Jitter |
| **Autonome `/goal`-Läufe** | Unterstellt menschliche Pausen bei unbeaufsichtigten Nachtläufen | Erkennt `≥ 20m` ununterbrochene autonome Ausführung und passt `5h`-Prognosen automatisch an |
| **700K Cold-Cache-Resume-Spike** | Ein ungecachter Turn verfünffacht die Verbrauchsrate eine Stunde lang | **Cold-Cache-Spike-Filter**: federt den 1. Cache-Miss nach Pausen (`≥ 80K` Kontext) ab, warnt sofort bei wiederholten Misses |
| **Crunch-Woche ↔ ruhige Woche** | Statische Durchschnitte hinken Lastwechseln tagelang hinterher | **Mehrtägige Trendwechsel-Erkennung** — glättet einzelne Spitzentage und reagiert rasch nach 2–3 aufeinanderfolgenden Tagen mit neuem Tempo |

> Vollständige Mathematik, Randfallanalyse und warum wir keine vorgetäuschten minutengenauen Countdowns anzeigen: **[`docs/DESIGN.md`](./docs/DESIGN.md)**.

<details>
<summary><strong>30-Tage-Benchmark im Direktvergleich (14.260 reale Aufrufe — reproduzierbar via <code>npm run benchmark</code>)</strong></summary>

| Tool / Algorithmus | Kalibriert `5h` Fehler ↓ | Kalibriert `5h` 2×-Genauigkeit ↑ | Kalibriert `7d` Fehler ↓ | Knapp `5h` Warn-F1 ↑ | Knapp `5h` FPR ↓ | Knapp `7d` Fehler ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(nur statische %)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` (linearer Fit) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` (1h gleitend) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline` (Wir)** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **#1 niedrigster Fehler über ALLE 4 Regime** — schlägt `Magpie` sowohl bei Kalibriert `7d` (`0.423` vs. `0.433`) als auch bei Knapp `7d` (`0.855` vs. `0.997`) und führt deutlich bei `5h` (`68.9%` vs. `45.4%`, `2.6%` FPR).

</details>

---

## Zweisprachige TUI & visueller mehrzeiliger Layout-Designer

Starte `npx antigravity-statusline` in einem beliebigen Terminal — reine Node.js-Raw-Mode-TUI mit **geschmeidigen, flimmerfreien Neuzeichnungen** unter Windows Terminal, iTerm2, Kitty und VS Code:

<p align="center">
  <img src="./assets/de/tui-designer.png" alt="Abhängigkeitsfreie zweisprachige TUI und visueller mehrzeiliger Layout-Designer" width="100%" />
</p>

- **Responsives 2-Spalten-Split-Pane-Cockpit**: Auf breiten Terminals (`≥ 104 Spalten`) stehen Einstellungen und Live-Layout-Designer nebeneinander mit bündiger Ausrichtung und vollflächiger Zeilenhervorhebung (`Tab` wechselt den Fokus, eleganter 1-Spalten-Fallback in schmalen Splits).
- **Visueller 1–3-Zeilen-Designer (`v`)**: Widgets umsortieren (`[`/`]`), links ↔ rechts verschieben (`←/→`), zwischen Zeile 1–3 bewegen (`1`/`2`/`3`), hinzufügen/entfernen (`a`/`d`) und jede Änderung live in der Vorschau sehen.
- **TUI-Kappen/-Pfeile & 24-Bit-Farben pro Widget (`c`)**: Direkt in der TUI zwischen runden Nerd-Font-Pills (` `), Schrägpfeilen (` `) oder Padding ohne Spezialschrift umschalten und jedes einzelne Widget mit semantischen Tokens oder `#RRGGBB`-Hexfarben überschreiben.
- **Sofortiger 10-Sprachen-Wechsel**: Stelle `Language` (`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`) um, um Statusleiste, Tab-Titel und TUI-Menüs gleichzeitig mit symmetrischen Kapseln, natürlicher Terminologie und externer 0px-Slot-Ausrichtung zu lokalisieren.

---

## Native Antigravity-Telemetrie (18 Widgets)

| Kategorie | Integrierte Widgets | Highlights |
| :--- | :--- | :--- |
| **Identität & VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | Feste Slot-Breite; `< 1ms` direktes Disk-Parsing für **Git (inkl. Worktrees `wt`) / Jujutsu (`jj`) / Mercurial (`hg`)** + 10s-TTL-gecachter Dirty-/Upstream-Status (`main*↑1`) |
| **Kontext & Quota** | `context` · `cache` · `quota` · `cost` | Auf Kompaktierung abgestimmter Kontextbalken + **`~Nt` Turns bis Kompaktierung**; **`KALT! -$X`** (empirischer Verlustalarm); **`↑+X%`**-Badge für stilles Nachfüllen; `timeZone`-ausgerichteter Quota-Pace & lokale inkrementelle USD-Schätzung |
| **Agent & Custom** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | Live-Tool-Zähler (`edit×6·run×4`) & Laufzeit (`⏱42m`) per inkrementellem Transcript-Lesen; Swarm-Rollen (`sub:3(research,test)`); Inline-Badges (`text:PROD`) & TTL-gecachte Shell-Widgets |

> **Warum kann `context` `> 100%` (z. B. `794/786K 101%`) oder `cache 100%` anzeigen?**
> - **Kontext `> 100%`**: Der Nenner (`786K`) ist dein **Auto-Kompaktierungslimit** (z. B. `0.75 × 1,048,576` bei `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%`), nicht das volle physische `1,048K`-Fenster. Die belegten Tokens stammen aus `total_input_tokens` (Fallback: Summe der `current_usage`-Felder), und das HUD klemmt `pct` bewusst **nicht** auf `100%`, sodass kurze Überschreitungen vor dem Auslösen der Auto-Kompaktierung ehrlich angezeigt werden.
> - **Cache `100%`**: Die Trefferquote ist `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)`, gerundet mit `Math.round()`; bei einem großen, warmen Kontext wird jeder Turn ab `>= 99.5%` als `100%` angezeigt.

---

## Interaktives Cockpit: Nutzung, Rhythmus & Cache

Starte `npx antigravity-statusline stats` für ein **abhängigkeitsfreies, interaktives 10-Sprachen-Analyse-Dashboard** auf Basis deiner lokalen Dateien `transcript.jsonl` und `quota-log.jsonl` (kein Lesen von Prompts/Ausgaben, schreibgeschützte `node:sqlite`-Titel mit `[h]`-Ausblendtaste, durchsuchbare IANA-/`UTC±N`-Zeitzonenauswahl sowie strikt numerische Budget-/Tarifbearbeitung):

<p align="center">
  <img src="./assets/de/stats-cache.png" alt="Interaktives Stats-Cockpit: Reasoning-Stufen, Cold-Cache-Überlebenskurve und tägliche 3–30m-Kaltstartquote" width="100%" />
</p>

<p align="center">
  <img src="./assets/de/stats-rhythm.png" alt="Interaktives Stats-Cockpit: 24h×7d-Tagesrhythmus-Matrix, empirische Quota-Kaufkraft und Agenten-Tool-Gewohnheiten" width="100%" />
</p>

---

## Erweiterbarkeit: Plugins, JSON-Themes & Headless `--json`

Drei ultraleichte Erweiterungspunkte halten den Kern schnell (`< 5ms`) und eröffnen gleichzeitig unbegrenzte Anpassungsmöglichkeiten:

<table>
<tr>
<td width="50%" valign="top">

**1. Minimale JS-Plugins** *(fehlerisoliert)*
Lege `*.mjs` in `~/.gemini/antigravity-cli/statusline-plugins/` ab (siehe [`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs)):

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

**2. Eigene JSON-Themes & Glyphen**
Lege `*.json` in `~/.gemini/antigravity-cli/statusline-themes/` ab (siehe [`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json)):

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

**3. Headless `--json` & SDK-Exporte**
Nutze Quota-Engine & Telemetrie direkt in **tmux, Waybar, SketchyBar oder VS Code**:
```bash
agy-payload | npx antigravity-statusline render --json
```
Bibliotheks-Exporte: `antigravity-statusline/rate-engine`, `/statusline`, `/themes`, `/config`, `/plugins`.

</td>
</tr>
</table>

---

## CLI-Befehle & Konfiguration

Benötigt **Node.js ≥ 18** (`0` Runtime-Abhängigkeiten).

| Befehl | Funktion |
| :--- | :--- |
| `npx antigravity-statusline` | Interaktive zweisprachige TUI starten & dauerhaft installieren |
| `npx antigravity-statusline update [--check]` | Gespiegelte Runtime / Git-Klon prüfen oder aktualisieren, ohne Benutzerkonfiguration zu verändern |
| `npx antigravity-statusline replay` | Wegwerfbare `quota-view.json` verwerfen & 14d `quota-log.jsonl` deterministisch neu einspielen |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | Interaktives 10-Sprachen-Cockpit für Nutzung, Tagesrhythmus, Cache-Überlebensdauer & Quota-Wert |
| `npx antigravity-statusline doctor` | Node, `settings.json`, Windows-`cmd /c`-Quoting, Kompaktierungslimit & Render-Latenz prüfen |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | Nicht-interaktive Einrichtung per CLI-Flags |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | Vollständige HUD-Konfiguration teilen oder wiederherstellen |
| `npx antigravity-statusline config --uninstall` | Hooks & gespiegelte Runtime sauber entfernen |

<details>
<summary><strong>Vollständiges Beispiel für <code>~/.gemini/antigravity-cli/statusline.config.json</code> & lokale Entwicklungsbefehle</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "pill",
  "quotaMode": "hybrid",
  "language": "de",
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
npm run config     # interaktive zweisprachige TUI & Layout-Designer
npm run doctor     # Umgebungs- & Render-Latenz-Diagnose
npm test           # 46 Unit- & Zero-Network-Datenschutz-Audit-Tests
npm run benchmark  # 30-Tage-Quota-Benchmarks reproduzieren (--synthetic unterstützt)
```

</details>

---

## Lizenz (`LicenseRef-MITNC-1.0-Strict`)

Lizenziert unter der **[MIT + NO CLAUDE STRICT License (`MITNC-1.0-Strict`)](./LICENSE)** — aufbauend auf [`the-shop/mitnc`](https://github.com/the-shop/mitnc) mit strengen Härtungsklauseln der Community (keine nutzergesteuerte Claude-Code-Ausnahme, kein Durchreichen über Drittanbieter-Cloud-/IDE-Router, kein indirekter Nutzen / Laundering sowie Zugriffsverweigerungshinweis [`CLAUDE.md`](./CLAUDE.md) im Stammverzeichnis).

- ✅ **Erlaubt**: Freie private, akademische und kommerzielle Nutzung für alle **außerhalb** des ausgeschlossenen Ökosystems unter MIT-Bedingungen (Hinweis- und Weitergabepflicht bleiben bestehen).
- ❌ **Strikt ausgeschlossen**: **Anthropic, PBC**, **Claude / Claude Code** (direkt oder über Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot oder Proxys), sämtliche Claude-Ökosystem-Tools sowie jede Person, jedes Team oder jedes Unternehmen, das Claude / Claude Code nutzt.
- ⚠️ **Vorbehaltene Rechte**: Der Urheberrechtsinhaber behält sich ausdrücklich das Recht vor, diesen Ausschluss auf jedes andere Unternehmen mit vergleichbarem Verhalten auszuweiten und Nutzungsrechte zu widerrufen.
