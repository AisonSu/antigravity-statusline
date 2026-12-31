<div align="center">

<img src="./assets/fr/banner.svg" alt="antigravity-statusline — HUD terminal adaptatif sans dépendance et moteur intelligent de rythme de quota" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md) · **Français** · [Español](./README.es.md) · [한국어](./README.ko.md) · [Deutsch](./README.de.md) · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[Démarrage rapide](#démarrage-rapide) · [Galerie visuelle](#galerie-visuelle-et-titres-donglets-dynamiques) · [Largeur adaptative](#moteur-de-largeur-adaptative-6-niveaux-sans-saccade) · [Moteur de quota](#moteur-intelligent-de-rythme-et-prévision-de-quota) · [TUI en direct](#tui-bilingue-et-concepteur-visuel-multi-lignes) · [Télémétrie](#télémétrie-native-antigravity-18-widgets) · [Cockpit stats](#cockpit-interactif-dusage-de-rythme-et-de-cache) · [Plugins et SDK](#extensibilité--plugins-thèmes-json-et-mode-headless---json) · [Analyse de l'algorithme](./docs/DESIGN.md)

</div>

---

> **Un HUD de terminal sans dépendance, un moteur de mise en page adaptative à 6 niveaux, une TUI bilingue sans scintillement, des titres d'onglets dynamiques et un moteur précis de rythme de consommation de quota — conçu nativement pour Google Antigravity CLI (`agy`).**

### Démarrage rapide

```bash
npx antigravity-statusline
```

Lancer la commande via `npx` ouvre le **configurateur interactif en direct** et réplique automatiquement le micro-runtime (`~45 kB`, `0` dépendance) dans `~/.gemini/antigravity-cli/antigravity-statusline/` — ainsi, chaque rafraîchissement d'`agy` toutes les 300 ms s'exécute en `node` pur avec **`< 5 ms` de temps de rendu**, **zéro latence de démarrage `npx`** et **zéro chemin de cache cassé**.

---

## Pourquoi `antigravity-statusline` ?

| Critère | `antigravity-hud` / `agy-powerline` / `weby-homelab` | Scripts L1–L2 classiques | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **Prévision de quota** | Minuteurs statiques ou rythme linéaire simple | Division naïve `utilisé / écoulé` ou régression 5m (en retard sur les sprints et pics hebdomadaires) | **Moteur sensible au sommeil et résistant aux rafales** (`#1` plus faible erreur sur tous les régimes `5h` et `7d` + `#1` au démarrage à froid sur 14 260 appels réels) |
| **Largeur réactive** | Multi-ligne fixe ou repli basique | Débordement / retour à la ligne brutal dans tmux et les panneaux VS Code | **Compaction adaptative à 6 niveaux + HUD flex auto sur 2 lignes**, largeur CJK/Emoji exacte, **0 px de gigue horizontale** |
| **TUI interactive** | Thèmes Powerline / config ou scripts Bash | Édition manuelle de scripts shell ou lourds bundles React/Ink | **TUI bilingue sans dépendance ni scintillement + concepteur visuel 1–3 lignes + couleurs `#RRGGBB`** |
| **Confidentialité zéro réseau** | Analyse locale hors réseau | Appels `git` non protégés ou requêtes réseau fréquentes | **Audit CI zéro réseau et zéro identifiant** (`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`) |
| **Télémétrie et pureté** | Compteurs HUD, thèmes Powerline ou métriques homelab | Modèle de base + branche Git | **18 widgets dédiés à l'IA + titres d'onglets dynamiques** ; métriques homelab/infra isolées proprement dans des **plugins JS / `customWidgets` à TTL** |

---

## Galerie visuelle et titres d'onglets dynamiques

Choisissez parmi **6 préréglages** (`clean`, `minimal`, `blocks`, `powerline`, `capsule`, `hud-2line`), **5 styles visuels** (`plain`, `pill` cartes ombrées 24 bits, `blocks` ruban coloré sans Nerd Font, `powerline`, `capsule` — avec séparation intelligente automatique sur 2 lignes pour que les pilules de la ligne 1 et la télémétrie de la ligne 2 ne se collent jamais), **7 thèmes intégrés** (dont **Okabe-Ito adapté au daltonisme**), **6 barres de progression** (`line`, `block`, `pill`, `braille`, `dots`, `none`), et des **titres d'onglets dynamiques pilotés par modèle** pour repérer depuis la barre des tâches lequel de vos 5 onglets attend une validation d'outil :

<p align="center">
  <img src="./assets/fr/themes-styles.png" alt="Galerie visuelle des préréglages, thèmes, barres de progression et titres d'onglets dynamiques" width="100%" />
</p>

---

## Moteur de largeur adaptative 6 niveaux sans saccade

Redimensionnez librement votre terminal ou travaillez dans un panneau fractionné VS Code / tmux de 76 colonnes. Au lieu de tronquer aveuglément par la droite (en coupant votre quota !), le solveur de mise en page négocie sur **6 niveaux de compaction sans perte sur une ligne** avant de se replier proprement en cockpit télémétrique symétrique sur 2 lignes — et **vos lignes personnalisées bénéficient exactement de la même protection ligne par ligne**.

<p align="center">
  <img src="./assets/fr/adaptive-width.png" alt="Démonstration de l'adaptation réactive progressive sur 6 niveaux" width="100%" />
</p>

- **0 px de gigue horizontale** : chaque libellé d'état garde des **capsules symétriques** (zéro espace parasite à l'intérieur, marge uniforme de `1ch`) tandis que l'alignement anti-gigue est appliqué *à l'extérieur* de la capsule (`Valider` / `Prêt` / `Actif` / `Outil` / `Pense` / `Revue` / `Auth` / `Init` / `Erreur` / `Attente`, avec unité hebdomadaire ISO `7d` ; chinois `确认` / `待命` / `运行` / `工具` / `思考` / `审查` / `认证` / `启动` / `报错` / `等待`), les badges transitoires restant ancrés tout à droite.
- **Moteur exact de largeur Unicode** : `displayWidth()` sans dépendance supprime les séquences ANSI CSI et calcule les vraies largeurs en colonnes East Asian Wide + Emoji, éliminant tout retour à la ligne décalé d'une colonne.

<details>
<summary><strong>Inspecter la cascade de compaction progressive à 6 niveaux (T1 → T6 → 2 lignes auto)</strong></summary>

| Niveau | Largeur cible | Règle de compaction sans perte |
| :---: | :--- | :--- |
| **T1** | Large (`140+ col`) | Modèle complet (`Gemini 4 Neon (High)`), barre 8 cellules, durées complètes (`2h36m`), espacement flex justifié |
| **T2** | Moyenne-large | Barre 6 cellules, unités compactes (`2.6h`, `3.3d`), badges compacts (`c95%`, `S3`, `A2`), VCS ≤ 30 cols |
| **T3** | Panneau standard | Modèle court (`Neon (High)`), barre 6 cellules, VCS ≤ 26 cols |
| **T4** | Panneau étroit | Modèle compact (`Neon(H)`), barre 6 cellules, VCS ≤ 24 cols |
| **T5** | Panneau serré | Barre 4 cellules, suppression des suffixes redondants, VCS ≤ 20 cols |
| **T6** | 1 ligne ultra-compacte | Masque la barre (conserve les valeurs exactes `189/788K 24%`), VCS ≤ 16 cols |
| **2 lignes** | Panneau fractionné (`< ~96 col`) | Cockpit équilibré sur 2 lignes : Ligne 1 = Identité + VCS/Swarm ; Ligne 2 = Contexte/Cache + Quota/Coût |

</details>

---

## Moteur intelligent de rythme et prévision de quota

Une simple division `utilisé / écoulé` et des moyennes glissantes courtes échouent sur de vrais agents de code IA — affichant **`~10h rest.` en rouge vif sur un quota de 7d** après une seule matinée intense, ou multipliant le rythme par 5× après une reprise en cache froid.

<p align="center">
  <img src="./assets/fr/quota-engine.svg" alt="Modes intelligents de rythme de quota et benchmark réel sur 30 jours" width="100%" />
</p>

### 6 scénarios d'agents réels résolus

| Scénario réel | Pourquoi les scripts simples échouent | Comment `antigravity-statusline` le résout |
| :--- | :--- | :--- |
| **Sommeil, repas et week-ends** | Extrapole la vitesse de sprint sur 24h → fausse panique hebdomadaire | **Suivi du rythme sensible au sommeil sur 24h** — ignore les pauses nocturnes de réinitialisation et le biais jour/nuit pour garder des estimations hebdomadaires stables |
| **Multi-fenêtres et `/swarm`** | Ignore les workers en arrière-plan ou mélange les pools `gemini`/`3p` | **Suivi partagé des workers par pool** (`gemini` vs `3p` isolés) — réagit immédiatement quand un `/swarm` démarre ou s'achève |
| **Fenêtres multi-modèles et `/compact`** | La mise à l'échelle par modèle/contexte fait se contredire les fenêtres `Helium` + `Neon` | **Mesure réelle de consommation au niveau du pool** — rythme combiné identique sur toutes les fenêtres, zéro gigue lors de `/compact` |
| **Exécutions autonomes `/goal`** | Suppose des pauses humaines pendant des boucles nocturnes sans surveillance | Détecte une exécution autonome ininterrompue `≥ 20m` et ajuste automatiquement les projections `5h` |
| **Pic de reprise cache froid 700K** | Un seul tour sans cache fait exploser le rythme par 5× pendant une heure | **Filtre de pic cache froid** : absorbe le 1er défaut de cache post-pause (`≥ 80K` ctx), alerte immédiatement en cas de défauts répétés |
| **Semaine intense ↔ semaine calme** | Les moyennes statiques accusent plusieurs jours de retard lors d'un changement de charge | **Détection de bascule multi-jours** — absorbe une journée ponctuellement chargée, s'adapte vite dès que 2–3 jours consécutifs changent de rythme |

> Mathématiques complètes, analyse des cas limites et pourquoi nous évitons les faux comptes à rebours à la minute : **[`docs/DESIGN.md`](./docs/DESIGN.md)**.

<details>
<summary><strong>Tableau comparatif sur 30 jours (14 260 appels réels — reproductible via <code>npm run benchmark</code>)</strong></summary>

| Outil / Algorithme | Erreur `5h` calibré ↓ | Préc. 2× `5h` calibré ↑ | Erreur `7d` calibré ↓ | F1 Alerte `5h` tendu ↑ | Faux pos. `5h` tendu ↓ | Erreur `7d` tendu ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(% statique uniquement)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` (fit linéaire) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` (glissant 1h) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline` (Notre moteur)** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **#1 plus faible erreur sur l'ensemble des 4 régimes** — surpasse `Magpie` à la fois en `7d` calibré (`0.423` vs `0.433`) et en `7d` tendu (`0.855` vs `0.997`), tout en dominant sur `5h` (`68.9%` vs `45.4%`, `2.6%` de faux positifs).

</details>

---

## TUI bilingue et concepteur visuel multi-lignes

Lancez `npx antigravity-statusline` dans n'importe quel terminal — TUI en mode raw Node.js pur avec **rafraîchissements fluides sans scintillement** sur Windows Terminal, iTerm2, Kitty et VS Code :

<p align="center">
  <img src="./assets/fr/tui-designer.png" alt="TUI bilingue sans dépendance et concepteur visuel de mise en page multi-lignes" width="100%" />
</p>

- **Cockpit réactif à 2 colonnes** : sur les terminaux larges (`≥ 104 cols`), les réglages et le concepteur en direct s'affichent côte à côte avec alignement justifié et surbrillance pleine ligne (`Tab` change de volet, repli gracieux sur 1 colonne sur les volets étroits).
- **Concepteur visuel 1–3 lignes (`v`)** : réordonnez les widgets (`[`/`]`), déplacez Gauche ↔ Droite (`←/→`), changez de ligne 1–3 (`1`/`2`/`3`), ajoutez/supprimez (`a`/`d`) et prévisualisez chaque modification en direct.
- **Capsules/flèches et couleurs 24 bits par widget (`c`)** : parcourez les pilules arrondies Nerd Font (` `), les flèches obliques (` `) ou les marges sans police spéciale directement dans la TUI, et surchargez n'importe quel widget avec des jetons sémantiques ou des couleurs hex `#RRGGBB`.
- **Bascule instantanée sur 10 langues** : changez `Language` (`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`) pour localiser simultanément la barre d'état, le titre d'onglet et les menus TUI avec des capsules symétriques, un vocabulaire naturel et un alignement anti-gigue de 0 px sur slot externe.

---

## Télémétrie native Antigravity (18 widgets)

| Catégorie | Widgets intégrés | Points forts |
| :--- | :--- | :--- |
| **Identité et VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | États en capsules symétriques sans gigue ; lecture disque directe `< 1ms` **Git (incl. worktrees `wt`) / Jujutsu (`jj`) / Mercurial (`hg`)** + état dirty/upstream en cache TTL 10s (`main*↑1`) |
| **Contexte et quota** | `context` · `cache` · `quota` · `cost` | Barre de contexte alignée sur la compaction + **`~Nt` tours avant compaction** ; alerte de perte empirique **`FROID ! -$X`** ; badge de recharge silencieuse **`↑+X%`** ; rythme de quota aligné sur `timeZone` et estimation USD incrémentale locale |
| **Agent et personnalisé** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | Compteurs d'outils en direct (`edit×6·run×4`) et temps écoulé (`⏱42m`) lus de façon incrémentale dans le transcript ; rôles Swarm (`sub:3(research,test)`) ; badges en ligne `text:PROD` et widgets shell à cache TTL |

> **Pourquoi `context` peut-il afficher `> 100%` (ex. `794/786K 101%`) ou `cache 100%` ?**
> - **Contexte `> 100%`** : le dénominateur (`786K`) est votre **plafond d'auto-compaction** (ex. `0.75 × 1,048,576` lorsque `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%`), et non la fenêtre physique complète de `1,048K`. Les jetons utilisés reprennent `total_input_tokens` (avec repli sur la somme des champs `current_usage`), et le HUD ne borne volontairement **pas** `pct` à `100%`, afin d'afficher honnêtement tout dépassement bref avant le déclenchement de l'auto-compaction.
> - **Cache `100%`** : le taux de réussite vaut `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)` arrondi via `Math.round()` ; sur un grand contexte chaud, tout tour atteignant `>= 99.5%` s'affiche à `100%`.

---

## Cockpit interactif d'usage, de rythme et de cache

Lancez `npx antigravity-statusline stats` pour ouvrir un **tableau de bord analytique interactif en 10 langues et sans dépendance** basé sur vos fichiers locaux `transcript.jsonl` et `quota-log.jsonl` (aucune lecture de vos prompts ou sorties, titres `node:sqlite` en lecture seule avec raccourci `[h]` pour les masquer, sélecteur de fuseau horaire IANA/`UTC±N` avec recherche, et édition numérique stricte du budget et du forfait) :

<p align="center">
  <img src="./assets/fr/stats-cache.png" alt="Cockpit stats interactif : efforts de raisonnement, courbe de survie du cache froid et taux quotidien de cache froid (3–30 min)" width="100%" />
</p>

<p align="center">
  <img src="./assets/fr/stats-rhythm.png" alt="Cockpit stats interactif : matrice circadienne 24h × 7d, pouvoir d'achat empirique du quota et habitudes d'outils de l'agent" width="100%" />
</p>

---

## Extensibilité : plugins, thèmes JSON et mode headless `--json`

Trois points d'extension ultra-légers gardent le cœur rapide (`< 5ms`) tout en ouvrant une personnalisation illimitée :

<table>
<tr>
<td width="50%" valign="top">

**1. Plugins JS minimaux** *(isolés contre les pannes)*
Déposez `*.mjs` dans `~/.gemini/antigravity-cli/statusline-plugins/` (voir [`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs)) :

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

**2. Thèmes JSON et glyphes personnalisés**
Déposez `*.json` dans `~/.gemini/antigravity-cli/statusline-themes/` (voir [`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json)) :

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

**3. Mode headless `--json` et exports SDK**
Réutilisez le moteur de quota et la télémétrie dans **tmux, Waybar, SketchyBar ou VS Code** :
```bash
agy-payload | npx antigravity-statusline render --json
```
Exports bibliothèque : `antigravity-statusline/rate-engine`, `/statusline`, `/themes`, `/config`, `/plugins`.

</td>
</tr>
</table>

---

## Commandes CLI et configuration

Requiert **Node.js ≥ 18** (`0` dépendance d'exécution).

| Commande | Action |
| :--- | :--- |
| `npx antigravity-statusline` | Lancer la TUI bilingue interactive et installer durablement |
| `npx antigravity-statusline update [--check]` | Vérifier ou mettre à jour le runtime répliqué / clone git sans toucher à votre configuration |
| `npx antigravity-statusline replay` | Supprimer la vue jetable `quota-view.json` et rejouer de façon déterministe `quota-log.jsonl` (14d) |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | Cockpit interactif en 10 langues : usage, rythme circadien, survie du cache et valeur du quota |
| `npx antigravity-statusline doctor` | Diagnostiquer Node, `settings.json`, l'échappement Windows `cmd /c`, le plafond de compaction et la latence de rendu |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | Configuration non interactive par options CLI |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | Partager ou restaurer votre configuration HUD complète |
| `npx antigravity-statusline config --uninstall` | Supprimer proprement les hooks et le runtime répliqué |

<details>
<summary><strong>Exemple complet de <code>~/.gemini/antigravity-cli/statusline.config.json</code> et commandes de développement local</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "pill",
  "quotaMode": "hybrid",
  "language": "fr",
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
npm run config     # TUI bilingue interactive et concepteur de mise en page
npm run doctor     # diagnostics d'environnement et de latence de rendu
npm test           # 46 tests unitaires et d'audit de confidentialité zéro réseau
npm run benchmark  # reproduire les benchmarks quota 30 jours (--synthetic accepté)
```

</details>

---

## Licence (`LicenseRef-MITNC-1.0-Strict`)

Distribué sous la **[licence MIT + NO CLAUDE STRICT (`MITNC-1.0-Strict`)](./LICENSE)** — fondée sur [`the-shop/mitnc`](https://github.com/the-shop/mitnc) avec des clauses communautaires strictes renforcées (aucune dérogation pour Claude Code à l'initiative de l'utilisateur, aucun contournement via routeur cloud/IDE tiers, aucun bénéfice indirect ni blanchiment, plus l'avis de refus d'accès [`CLAUDE.md`](./CLAUDE.md) à la racine).

- ✅ **Autorisé** : usage personnel, académique et commercial libre pour toute personne **hors** de l'écosystème exclu selon les termes MIT (préservation des mentions et propagation des conditions).
- ❌ **Strictement exclu** : **Anthropic, PBC**, **Claude / Claude Code** (directement ou via Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot ou tout proxy), tout outil de l'écosystème Claude, ainsi que tout utilisateur, équipe ou entreprise utilisant Claude / Claude Code.
- ⚠️ **Droits réservés** : le titulaire du droit d'auteur se réserve expressément le droit d'étendre cette exclusion et de révoquer les droits de toute autre entreprise adoptant une conduite comparable.
