<div align="center">

<img src="./assets/pt-BR/banner.svg" alt="antigravity-statusline — HUD Adaptativo de Terminal sem Dependências e Motor Inteligente de Ritmo de Cota" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md) · [Français](./README.fr.md) · [Español](./README.es.md) · [한국어](./README.ko.md) · [Deutsch](./README.de.md) · **Português** · [Русский](./README.ru.md)

[Início Rápido](#início-rápido) · [Galeria Visual](#galeria-visual-e-títulos-dinâmicos-de-aba) · [Layout Adaptativo](#motor-de-largura-adaptativa-em-6-níveis-sem-tremor) · [Motor de Cota](#motor-inteligente-de-ritmo-de-cota-e-esgotamento) · [TUI ao Vivo](#tui-bilíngue-e-designer-visual-multilinha) · [Telemetria](#telemetria-nativa-do-antigravity-18-widgets) · [Cockpit de Stats](#cockpit-interativo-de-uso-ritmo-e-cache) · [Plugins & SDK](#extensibilidade-plugins-temas-json-e---json-headless) · [Mergulho no Algoritmo](./docs/DESIGN.md)

</div>

---

> **Um HUD de terminal sem dependências, motor de layout adaptativo em 6 níveis, TUI bilíngue sem cintilação, suíte de títulos dinâmicos de aba e motor preciso de taxa de consumo de cota — construído nativamente para o Google Antigravity CLI (`agy`).**

### Início Rápido

```bash
npx antigravity-statusline
```

Executar via `npx` abre o **configurador interativo ao vivo** e espelha automaticamente o runtime enxuto (`~45 kB`, `0` dependências) em `~/.gemini/antigravity-cli/antigravity-statusline/` — assim, cada redesenho de 300ms do `agy` roda `node` puro em **`< 5 ms` de renderização**, com **zero atraso de inicialização do `npx`** e **zero caminhos de cache quebrados**.

---

## Por que `antigravity-statusline`?

| Dimensão | `antigravity-hud` / `agy-powerline` / `weby-homelab` | Scripts L1–L2 Típicos | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **Previsão de Cota** | Temporizadores estáticos ou ritmo linear simples | `used / elapsed` ingênuo ou ajuste linear de 5m (atrasa em sprints e picos semanais) | **Motor de taxa de consumo ciente de pausas e resistente a rajadas** (`#1` menor erro em todos os regimes `5h` e `7d` + `#1` partida fria em 14.260 chamadas reais) |
| **Largura Responsiva** | Multilinha fixa ou colapso básico | Transborda / quebra mal em painéis divididos do tmux e VS Code | **Compactação adaptativa em 6 níveis + HUD flex automático em 2 linhas**, largura exata CJK/Emoji, **0px de tremor horizontal** |
| **TUI Interativa** | Temas Powerline / config ou scripts Bash | Edição manual de shell scripts ou bundles pesados de React/Ink | **TUI bilíngue sem cintilação e 0 dependências + designer visual de 1–3 linhas + cores `#RRGGBB`** |
| **Privacidade sem Rede** | Parsing local sem rede | Frequentemente chama `git` desprotegido ou faz polling de rede | **Auditoria de zero rede e zero credenciais imposta no CI** (`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`) |
| **Telemetria e Pureza** | Contadores de HUD, temas Powerline ou extras de OS/homelab | Modelo básico + branch git | **18 widgets focados em IA + títulos dinâmicos de aba**; métricas de homelab/infra ficam limpas em **plugins JS / `customWidgets` com TTL** |

---

## Galeria Visual e Títulos Dinâmicos de Aba

Escolha entre **6 presets** (`clean`, `minimal`, `blocks`, `powerline`, `capsule`, `hud-2line`), **5 estilos visuais** (`plain`, `pill` com cartões sombreados em 24 bits, `blocks` em faixa de cores sem exigir Nerd Font, `powerline`, `capsule` — com separação automática em 2 linhas para que os pills da Linha 1 e a telemetria da Linha 2 nunca fiquem grudados), **7 temas integrados** (incluindo **Okabe-Ito acessível para daltonismo**), **6 barras de progresso** (`line`, `block`, `pill`, `braille`, `dots`, `none`) e **títulos dinâmicos de aba orientados por template** que permitem ver na barra de tarefas qual das 5 abas está aguardando aprovação de ferramenta:

<p align="center">
  <img src="./assets/pt-BR/themes-styles.png" alt="Galeria visual de presets, temas, barras de progresso e títulos dinâmicos de aba" width="100%" />
</p>

---

## Motor de Largura Adaptativa em 6 Níveis sem Tremor

Redimensione seu terminal livremente ou trabalhe em um painel estreito de 76 colunas no VS Code ou tmux. Em vez de cortar cegamente pela direita (sumindo com sua cota!), o solver de layout negocia em **6 níveis sem perda em linha única** antes de dobrar suavemente para um cockpit simétrico de telemetria em 2 linhas — e **linhas personalizadas desenhadas pelo usuário recebem exatamente a mesma proteção por linha**.

<p align="center">
  <img src="./assets/pt-BR/adaptive-width.png" alt="Demonstração da adaptação progressiva de largura responsiva em 6 níveis" width="100%" />
</p>

- **Tremor Horizontal de 0px**: Cada rótulo de estado permanece limpo, sem espaços assimétricos internos, mantendo cápsulas e pills simétricas (`1ch` de margem em cada lado), enquanto o alinhamento anti-tremor é aplicado *fora* da cápsula (no slot externo). Em `pt-BR`, os rótulos seguem `src/i18n.mjs` (`Aprovar` / `Pronto` / `Ativo` / `Tool` / `Pensa` / `Revisa` / `Auth` / `Inicia` / `Erro` / `Espera`, com cota semanal ISO `7d`; em chinês, `待命` / `运行` / `工具` / `思考` / `确认` / `报错` = 4 colunas), com badges transitórios ancorados à extrema direita.
- **Motor Exato de Largura Unicode**: `displayWidth()` sem dependências remove sequências ANSI CSI e calcula a largura real de colunas East Asian Wide + Emoji, eliminando quebras de linha fora por um caractere.

<details>
<summary><strong>Inspecionar a cascata progressiva de compactação em 6 níveis (T1 → T6 → 2 Linhas Auto)</strong></summary>

| Nível | Largura-Alvo | Regra de Compactação sem Perda |
| :---: | :--- | :--- |
| **T1** | Ampla (`140+ col`) | Modelo completo (`Gemini 4 Neon (High)`), barra de 8 células, durações completas (`2h36m`), espaçamento flexível |
| **T2** | Média-ampla | Barra de 6 células, unidades compactas (`2.6h`, `3.3d`), badges compactos (`c95%`, `S3`, `A2`), VCS ≤ 30 cols |
| **T3** | Painel padrão | Modelo curto (`Neon (High)`), barra de 6 células, VCS ≤ 26 cols |
| **T4** | Painel apertado | Modelo mínimo (`Neon(H)`), barra de 6 células, VCS ≤ 24 cols |
| **T5** | Painel estreito | Barra de 4 células, remove sufixos de texto redundantes, VCS ≤ 20 cols |
| **T6** | 1 linha ultraestreita | Oculta a barra (mantém `189/788K 24%` exatos), VCS ≤ 16 cols |
| **2 Linhas** | Painel dividido (`< ~96 col`) | Cockpit equilibrado em 2 linhas: Linha 1 = Identidade + VCS/Swarm; Linha 2 = Contexto/Cache + Cota/Custo |

</details>

---

## Motor Inteligente de Ritmo de Cota e Esgotamento

A divisão simples `used / elapsed` e médias móveis curtas falham em agentes reais de codificação com IA — piscando **`~10h rest.` em vermelho vivo numa cota de 7d** após uma manhã intensa, ou explodindo 5× depois de uma única retomada com cache frio.

<p align="center">
  <img src="./assets/pt-BR/quota-engine.svg" alt="Modos inteligentes de ritmo de cota e benchmark real de 30 dias" width="100%" />
</p>

### 6 Cenários Reais de Agentes Resolvidos

| Cenário Real | Por que Scripts Simples Quebram | Como o `antigravity-statusline` Resolve |
| :--- | :--- | :--- |
| **Sono, refeições e fins de semana** | Extrapola picos por 24h → falso pânico semanal | **Rastreamento de ritmo ciente de sono (24h)** — ignora intervalos noturnos e distorção dia/noite para manter estimativas semanais calmas |
| **Múltiplas janelas e `/swarm`** | Ignora workers em segundo plano ou mistura pools `gemini`/`3p` | **Rastreamento compartilhado de workers por pool** (`gemini` vs `3p` isolados) — reage imediatamente quando um `/swarm` inicia ou termina |
| **Janelas de modelos mistos e `/compact`** | Escalonamento por modelo/contexto faz janelas `Helium` + `Neon` se contradizerem | **Medição real de consumo no nível do pool** — mesmo ritmo combinado em todas as janelas, zero tremor em `/compact` |
| **Execuções autônomas `/goal`** | Assume pausas humanas durante loops noturnos sem supervisão | Detecta execução autônoma contínua de `≥ 20m` e ajusta automaticamente as projeções de `5h` |
| **Pico de cache frio de 700K ao retomar** | Um turno sem cache explode a taxa de consumo em 5× por uma hora | **Filtro de pico de cache frio**: absorve o 1º cache miss pós-almoço (`≥ 80K` ctx) e alerta imediatamente em misses repetidos |
| **Semana intensa ↔ semana tranquila** | Médias estáticas ficam dias atrasadas após mudanças de ritmo | **Detecção de mudança multidia** — absorve um dia atípico isolado e se adapta rápido quando 2–3 dias consecutivos mudam de ritmo |

> Matemática completa, análise de casos extremos e por que evitamos contagens regressivas falsas no nível de minutos: **[`docs/DESIGN.md`](./docs/DESIGN.md)**.

<details>
<summary><strong>Tabela Comparativa de Benchmark de 30 Dias (14.260 Chamadas Reais — Reproduzível via <code>npm run benchmark</code>)</strong></summary>

| Ferramenta / Algoritmo | Erro `5h` Calibrado ↓ | Precisão 2× `5h` Calibrado ↑ | Erro `7d` Calibrado ↓ | F1 Alerta `5h` Restrito ↑ | FPR `5h` Restrito ↓ | Erro `7d` Restrito ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(apenas % estático)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` (ajuste linear) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` (média móvel 1h) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline` (Nosso)** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **#1 menor erro em TODOS os 4 regimes** — superando o `Magpie` tanto em `7d` Calibrado (`0.423` vs `0.433`) quanto em `7d` Restrito (`0.855` vs `0.997`), liderando também em `5h` (`68.9%` vs `45.4%`, `2.6%` FPR).

</details>

---

## TUI Bilíngue e Designer Visual Multilinha

Execute `npx antigravity-statusline` em qualquer terminal — TUI em modo raw em Node.js puro com **redesenhos suaves e sem cintilação** no Windows Terminal, iTerm2, Kitty e VS Code:

<p align="center">
  <img src="./assets/pt-BR/tui-designer.png" alt="TUI bilíngue sem dependências e designer visual de layout multilinha" width="100%" />
</p>

- **Cockpit Responsivo de 2 Colunas Divididas**: Em terminais amplos (`≥ 104 cols`), as configurações e o designer visual ficam lado a lado com alinhamento distribuído e destaque na linha inteira (`Tab` alterna os painéis; recuo elegante para 1 coluna em divisões estreitas).
- **Designer Visual de 1–3 Linhas (`v`)**: Reordene widgets (`[`/`]`), mova Esquerda ↔ Direita (`←/→`), troque entre Linhas 1–3 (`1`/`2`/`3`), adicione/remova (`a`/`d`) e veja cada edição ao vivo.
- **Cápsulas/Setas na TUI e Cores 24-Bit por Widget (`c`)**: Alterne pills arredondados Nerd Font (` `), setas inclinadas (` `) ou padding sem fonte especial direto na TUI, e sobrescreva qualquer widget individual com tokens semânticos ou cores hex `#RRGGBB`.
- **Alternância Instantânea entre 10 Idiomas**: Alterne `Language` (`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`) para localizar simultaneamente a barra de status, o título da aba e os menus da TUI com cápsulas simétricas, vocabulário natural (unidade ISO `7d`) e alinhamento sem tremor (0px) no slot externo.

---

## Telemetria Nativa do Antigravity (18 Widgets)

| Categoria | Widgets Integrados | Destaques |
| :--- | :--- | :--- |
| **Identidade e VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | Estados de largura estável no slot externo; **`< 1ms` direto em disco para Git (incl. worktrees `wt`) / Jujutsu (`jj`) / Mercurial (`hg`)** + dirty/upstream em cache TTL de 10s (`main*↑1`) |
| **Contexto e Cota** | `context` · `cache` · `quota` · `cost` | Barra de contexto alinhada à compactação + **`~Nt` turnos até compactar**; alerta de perda **`FRIO! -$X`**; badge de recarga silenciosa **`↑+X%`**; ritmo de cota alinhado ao `timeZone` e estimativa local incremental em USD |
| **Agente e Custom** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | Contagem ao vivo de ferramentas (`edit×6·run×4`) e tempo decorrido (`⏱42m`) via leitura incremental do transcript; papéis do Swarm (`sub:3(research,test)`); badges inline `text:PROD` e widgets shell com cache TTL |

> **Por que `context` pode exibir `> 100%` (ex.: `794/786K 101%`) ou `cache 100%`?**
> - **Contexto `> 100%`**: O denominador (`786K`) é o seu **limite de compactação automática** (ex.: `0.75 × 1,048,576` quando `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%`), não a janela física completa de `1,048K`. Os tokens usados vêm de `total_input_tokens` (com fallback somando os campos de `current_usage`), e o HUD intencionalmente **não** limita `pct` a `100%`, exibindo com transparência qualquer ultrapassagem breve antes de a compactação automática disparar.
> - **Cache `100%`**: A taxa de acerto é `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)` arredondada com `Math.round()`; em um contexto aquecido grande, qualquer turno que atinja `>= 99.5%` aparece como `100%`.

---

## Cockpit Interativo de Uso, Ritmo e Cache

Execute `npx antigravity-statusline stats` para abrir um **painel analítico interativo em 10 idiomas e sem dependências** sobre seus arquivos locais `transcript.jsonl` e `quota-log.jsonl` (sem leitura de prompts/saídas, títulos via `node:sqlite` somente leitura com atalho `[h]` para ocultar, seletor pesquisável de fuso horário IANA/`UTC±N` e edição numérica estrita de orçamento/plano):

<p align="center">
  <img src="./assets/pt-BR/stats-cache.png" alt="Cockpit interativo de estatísticas: esforços de raciocínio, curva de sobrevivência de cache frio e taxa diária de cache frio (3-30m)" width="100%" />
</p>

<p align="center">
  <img src="./assets/pt-BR/stats-rhythm.png" alt="Cockpit interativo de estatísticas: matriz circadiana 24h x 7d, poder de compra empírico da cota e hábitos de ferramentas do agente" width="100%" />
</p>

---

## Extensibilidade: Plugins, Temas JSON e `--json` Headless

Três pontos de extensão ultraleves mantêm o núcleo rápido (`< 5ms`) enquanto liberam personalização ilimitada:

<table>
<tr>
<td width="50%" valign="top">

**1. Plugins JS Mínimos** *(isolados contra falhas)*
Coloque arquivos `*.mjs` em `~/.gemini/antigravity-cli/statusline-plugins/` (veja [`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs)):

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

**2. Temas JSON e Glifos Personalizados**
Coloque arquivos `*.json` em `~/.gemini/antigravity-cli/statusline-themes/` (veja [`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json)):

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

**3. `--json` Headless e Exportações do SDK**
Reutilize o motor de cota e a telemetria no **tmux, Waybar, SketchyBar ou VS Code**:
```bash
agy-payload | npx antigravity-statusline render --json
```
Exportações da biblioteca: `antigravity-statusline/rate-engine`, `/statusline`, `/themes`, `/config`, `/plugins`.

</td>
</tr>
</table>

---

## Comandos CLI e Configuração

Requer **Node.js ≥ 18** (`0` dependências em tempo de execução).

| Comando | Ação |
| :--- | :--- |
| `npx antigravity-statusline` | Abrir a TUI bilíngue interativa e instalar permanentemente |
| `npx antigravity-statusline update [--check]` | Verificar ou atualizar o runtime espelhado / clone git sem tocar na configuração do usuário |
| `npx antigravity-statusline replay` | Descartar o `quota-view.json` descartável e reproduzir deterministicamente 14d de `quota-log.jsonl` |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | Cockpit interativo em 10 idiomas de uso, ritmo circadiano, sobrevivência de cache e valor de cota |
| `npx antigravity-statusline doctor` | Diagnosticar Node, `settings.json`, aspas de `cmd /c` no Windows, limite de compactação e latência de renderização |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | Configuração não interativa via flags de CLI |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | Compartilhar ou restaurar sua configuração completa do HUD |
| `npx antigravity-statusline config --uninstall` | Remover de forma limpa os hooks e o runtime espelhado |

<details>
<summary><strong>Exemplo Completo de <code>~/.gemini/antigravity-cli/statusline.config.json</code> e Comandos de Desenvolvimento Local</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "pill",
  "quotaMode": "hybrid",
  "language": "pt-BR",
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
npm run config     # TUI bilíngue interativa e designer de layout
npm run doctor     # diagnóstico de ambiente e latência de renderização
npm test           # 46 testes unitários e auditoria de privacidade sem rede
npm run benchmark  # reproduzir benchmarks de cota de 30 dias (--synthetic suportado)
```

</details>

---

## Licença (`LicenseRef-MITNC-1.0-Strict`)

Licenciado sob a **[Licença MIT + NO CLAUDE STRICT (`MITNC-1.0-Strict`)](./LICENSE)** — baseada em [`the-shop/mitnc`](https://github.com/the-shop/mitnc) com cláusulas comunitárias de endurecimento estrito (sem exceção para Claude Code acionado pelo usuário, sem intermediação via nuvens/IDEs de terceiros, sem benefício indireto ou lavagem, além do aviso de negação de acesso em [`CLAUDE.md`](./CLAUDE.md) na raiz).

- ✅ **Permitido**: Uso pessoal, acadêmico e comercial gratuito para todos **fora** do ecossistema excluído, sob os termos do MIT (mantendo aviso e propagação da licença).
- ❌ **Estritamente Excluído**: **Anthropic, PBC**, **Claude / Claude Code** (diretamente ou via Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot ou proxies), quaisquer ferramentas do ecossistema Claude e qualquer usuário, equipe ou empresa que utilize Claude / Claude Code.
- ⚠️ **Direitos Reservados**: O titular dos direitos autorais reserva-se expressamente o direito de estender esta exclusão e revogar direitos para qualquer outra empresa que adote conduta comparável.
