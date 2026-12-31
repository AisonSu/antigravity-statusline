<div align="center">

<img src="./assets/es/banner.svg" alt="antigravity-statusline — HUD de terminal adaptativo sin dependencias y motor inteligente de ritmo de cuota" width="100%" />

<br />

[![CI](https://img.shields.io/github/actions/workflow/status/AisonSu/antigravity-statusline/ci.yml?branch=main&style=flat-square&labelColor=161826&label=CI)](https://github.com/AisonSu/antigravity-statusline/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-9ece6a?style=flat-square&labelColor=161826&logo=node.js&logoColor=9ece6a)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-7dcfff?style=flat-square&labelColor=161826)](./package.json)
[![Zero Network](https://img.shields.io/badge/network-0%20calls%20(CI%20enforced)-7dcfff?style=flat-square&labelColor=161826)](./test/privacy-audit.test.mjs)
[![Tests](https://img.shields.io/badge/tests-46%2F46%20passing-9ece6a?style=flat-square&labelColor=161826)](./test)
[![Package Size](https://img.shields.io/badge/gzip-182%20kB-bb9af7?style=flat-square&labelColor=161826)](./package.json)
[![License](https://img.shields.io/badge/license-MITNC--1.0--Strict-f7768e?style=flat-square&labelColor=161826)](./LICENSE)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [繁體中文](./README.zh-TW.md) · [日本語](./README.ja.md) · [Français](./README.fr.md) · **Español** · [한국어](./README.ko.md) · [Deutsch](./README.de.md) · [Português](./README.pt-BR.md) · [Русский](./README.ru.md)

[Inicio rápido](#inicio-rápido) · [Galería visual](#galería-visual-y-títulos-de-pestaña-dinámicos) · [Diseño adaptativo](#motor-de-ancho-adaptativo-de-6-niveles-sin-saltos) · [Motor de cuota](#motor-inteligente-de-ritmo-y-agotamiento-de-cuota) · [TUI en vivo](#tui-bilingüe-y-diseñador-visual-de-filas) · [Telemetría](#telemetría-nativa-de-antigravity-18-widgets) · [Panel de stats](#panel-interactivo-de-uso-ritmo-y-caché) · [Plugins y SDK](#extensibilidad-plugins-temas-json-y-headless---json) · [Diseño del algoritmo](./docs/DESIGN.md)

</div>

---

> **Un HUD de terminal sin dependencias, motor de diseño adaptativo de 6 niveles, TUI bilingüe sin parpadeos, suite de títulos dinámicos de pestaña y motor preciso de consumo de cuota — construido de forma nativa para Google Antigravity CLI (`agy`).**

### Inicio rápido

```bash
npx antigravity-statusline
```

Al ejecutarlo mediante `npx` se inicia el **configurador interactivo en vivo** y se replica automáticamente el runtime compacto (`~45 kB`, `0` dependencias) en `~/.gemini/antigravity-cli/antigravity-statusline/` — así cada redibujado de `agy` cada 300 ms ejecuta `node` puro en **`< 5 ms` de renderizado**, sin **latencia de arranque de `npx`** ni **rutas de caché rotas**.

---

## ¿Por qué `antigravity-statusline`?

| Dimensión | `antigravity-hud` / `agy-powerline` / `weby-homelab` | Scripts L1–L2 típicos | **`antigravity-statusline`** |
| :--- | :--- | :--- | :--- |
| **Pronóstico de cuota** | Temporizadores estáticos o ritmo lineal simple | División ingenua `used / elapsed` o ajuste lineal de 5m (se retrasa en sprints y picos semanales) | **Motor de consumo consciente del sueño y resistente a ráfagas** (`#1` menor error en todos los regímenes `5h` y `7d` + `#1` arranque en frío en 14,260 llamadas reales) |
| **Ancho responsivo** | Multilínea fijo o colapso básico | Se desborda / salta mal en tmux y paneles divididos de VS Code | **Compactación adaptativa de 6 niveles + HUD flex automático de 2 filas**, ancho exacto CJK/Emoji, **0 px de salto horizontal** |
| **TUI interactiva** | Temas Powerline / configuración o scripts Bash | Editar shell scripts a mano o paquetes pesados de React/Ink | **TUI bilingüe de 0 dep. y sin parpadeos + diseñador visual de 1–3 filas + colores `#RRGGBB`** |
| **Privacidad sin red** | Análisis local sin red | Suele lanzar `git` sin protección o sondeos de red | **Auditoría CI sin red ni credenciales** (`protocol.allow=never`, `core.fsmonitor=false`, `--no-optional-locks`) |
| **Telemetría y pureza** | Contadores HUD, temas Powerline o extras de homelab/SO | Modelo básico + rama de git | **18 widgets enfocados en IA + títulos de pestaña dinámicos**; métricas de homelab/infra se mantienen aparte en **plugins JS / `customWidgets` TTL** |

---

## Galería visual y títulos de pestaña dinámicos

Elige entre **6 preajustes** (`clean`, `minimal`, `blocks`, `powerline`, `capsule`, `hud-2line`), **5 estilos visuales** (`plain`, tarjetas sombreadas de 24 bits `pill`, cinta de color sin Nerd Font `blocks`, `powerline`, `capsule` — con separación automática inteligente en 2 filas para que las píldoras de la fila 1 y la telemetría de la fila 2 nunca se peguen), **7 temas integrados** (incluido **Okabe-Ito apto para daltonismo**), **6 barras de progreso** (`line`, `block`, `pill`, `braille`, `dots`, `none`) y **títulos dinámicos de pestaña basados en plantillas** que te permiten detectar desde la barra de tareas cuál de 5 pestañas espera aprobación de una herramienta:

<p align="center">
  <img src="./assets/es/themes-styles.png" alt="Galería visual de preajustes, temas, barras de progreso y títulos dinámicos de pestaña" width="100%" />
</p>

---

## Motor de ancho adaptativo de 6 niveles sin saltos

Redimensiona tu terminal libremente o trabaja dentro de un panel estrecho de 76 columnas en VS Code / tmux. En lugar de recortar a ciegas por la derecha (¡cortando tu cuota!), el solver de diseño negocia entre **6 niveles de compactación sin pérdida en una sola línea** antes de plegarse con fluidez a una cabina simétrica de telemetría de 2 filas — y **las filas personalizadas diseñadas por el usuario reciben exactamente la misma protección por fila**.

<p align="center">
  <img src="./assets/es/adaptive-width.png" alt="Demostración de adaptación responsiva progresiva de 6 niveles" width="100%" />
</p>

- **Cápsulas simétricas y 0 px de salto horizontal**: Las etiquetas de estado (`Aprobar` / `Listo` / `Activo` / `Tool` / `Piensa` / `Revisa` / `Auth` / `Inicia` / `Error` / `Espera`) no llevan espacios internos, por lo que las cápsulas mantienen un relleno simétrico (`1ch`) mientras la alineación de ranura fija se aplica en el exterior de la cápsula — 0 px de salto horizontal, con insignias transitorias ancladas al extremo derecho.
- **Motor exacto de ancho Unicode**: `displayWidth()` sin dependencias elimina secuencias ANSI CSI y calcula los anchos reales de columnas East Asian Wide + Emoji, evitando saltos de línea desplazados por una columna.

<details>
<summary><strong>Inspecciona la cascada progresiva de compactación de 6 niveles (T1 → T6 → Auto 2 filas)</strong></summary>

| Nivel | Ancho objetivo | Regla de compactación sin pérdida |
| :---: | :--- | :--- |
| **T1** | Ancho (`140+ col`) | Modelo completo (`Gemini 4 Neon (High)`), barra de 8 celdas, duraciones completas (`2h36m`), espacio justificado flex |
| **T2** | Medio-ancho | Barra de 6 celdas, unidades compactas (`2.6h`, `3.3d`), insignias compactas (`c95%`, `S3`, `A2`), VCS ≤ 30 cols |
| **T3** | Panel estándar | Modelo corto (`Neon (High)`), barra de 6 celdas, VCS ≤ 26 cols |
| **T4** | Panel ajustado | Modelo mini (`Neon(H)`), barra de 6 celdas, VCS ≤ 24 cols |
| **T5** | Panel estrecho | Barra de 4 celdas, omite sufijos de texto redundantes, VCS ≤ 20 cols |
| **T6** | 1 línea ultraestrecha | Oculta la barra (conserva exacto `189/788K 24%`), VCS ≤ 16 cols |
| **2 filas** | Panel dividido (`< ~96 col`) | Cabina equilibrada de 2 filas: Fila 1 = Identidad + VCS/Swarm; Fila 2 = Contexto/Caché + Cuota/Costo |

</details>

---

## Motor inteligente de ritmo y agotamiento de cuota

Una simple división `used / elapsed` y los promedios móviles cortos fallan en agentes de programación reales con IA — haciendo parpadear **`~10h rest.` en rojo brillante en una cuota de `7d`** tras una sola mañana intensa, o disparando el consumo 5× tras una única reanudación con caché fría.

<p align="center">
  <img src="./assets/es/quota-engine.svg" alt="Modos inteligentes de ritmo de cuota y benchmark real de 30 días" width="100%" />
</p>

### 6 escenarios reales de agentes resueltos

| Escenario real | Por qué fallan los scripts simples | Cómo lo resuelve `antigravity-statusline` |
| :--- | :--- | :--- |
| **Sueño, comidas y fines de semana** | Extrapola la velocidad de ráfaga a 24h → falso pánico semanal | **Seguimiento de ritmo de 24h consciente del sueño** — ignora brechas de descanso nocturno y sesgos día/noche para mantener estables las estimaciones semanales |
| **Múltiples ventanas y `/swarm`** | Ignora workers en segundo plano o mezcla pools `gemini`/`3p` | **Seguimiento compartido de workers por pool** (`gemini` vs `3p` aislados) — reacciona al instante cuando un `/swarm` inicia o termina |
| **Ventanas con modelos mixtos y `/compact`** | El escalado por modelo/contexto de cada ventana hace que `Helium` y `Neon` se contradigan | **Medición real de consumo a nivel de pool** — ritmo combinado idéntico en todas las ventanas, cero saltos por `/compact` |
| **Ejecuciones autónomas `/goal`** | Asume pausas humanas durante bucles nocturnos desatendidos | Detecta ejecución autónoma continua `≥ 20m` y ajusta automáticamente las proyecciones de `5h` |
| **Pico de reanudación en frío de 700K** | Un solo turno sin caché multiplica el ritmo de consumo 5× durante una hora | **Filtro de picos de caché fría**: absorbe el primer fallo de caché tras el descanso (`≥ 80K` ctx) y alerta de inmediato ante fallos repetidos |
| **Semana intensa ↔ semana tranquila** | Los promedios estáticos se retrasan días frente a cambios de carga | **Detección de cambios de varios días** — absorbe días intensos aislados y se adapta rápido cuando 2–3 días consecutivos cambian de ritmo |

> Matemática completa, análisis de casos límite y por qué evitamos cuentas regresivas falsas al minuto: **[`docs/DESIGN.md`](./docs/DESIGN.md)**.

<details>
<summary><strong>Tabla comparativa del benchmark de 30 días (14,260 llamadas reales — reproducible con <code>npm run benchmark</code>)</strong></summary>

| Herramienta / Algoritmo | Error `5h` calibrado ↓ | Precisión 2× `5h` calibrada ↑ | Error `7d` calibrado ↓ | F1 alerta `5h` ajustada ↑ | FPR `5h` ajustada ↓ | Error `7d` ajustada ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` | — *(solo % estático)* | — | — | — | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` | 0.887 | 45.4% | 0.659 | 20.6% | 7.7% | 1.285 |
| `sirmalloc/ccstatusline` | 1.123 | 31.3% | 0.615 | 29.0% | 8.1% | 1.218 |
| `Magpie` (ajuste lineal) | 0.862 | 43.5% | 0.433 | 13.3% | 5.1% | 0.997 |
| `Claude-Code-Usage-Monitor` (móvil 1h) | 0.986 | 35.7% | 0.914 | 31.6% | 4.9% | 1.004 |
| **`antigravity-statusline` (Nuestro)** | **0.612** | **68.9%** | **0.423** | **35.3%** | **2.6%** | **0.855** |

- **#1 menor error en LOS 4 regímenes** — superando a `Magpie` tanto en `7d` calibrado (`0.423` vs `0.433`) como en `7d` ajustada (`0.855` vs `0.997`), y liderando en `5h` (`68.9%` vs `45.4%`, `2.6%` FPR).

</details>

---

## TUI bilingüe y diseñador visual de filas

Ejecuta `npx antigravity-statusline` en cualquier terminal — TUI en modo raw de Node.js puro con **redibujados fluidos sin parpadeos** en Windows Terminal, iTerm2, Kitty y VS Code:

<p align="center">
  <img src="./assets/es/tui-designer.png" alt="TUI bilingüe sin dependencias y diseñador visual de múltiples filas" width="100%" />
</p>

- **Cabina responsiva dividida en 2 columnas**: En terminales anchos (`≥ 104 cols`), los ajustes y el diseñador de diseño en vivo se muestran lado a lado con alineación espaciada y resaltado de fila completa (`Tab` cambia de panel, con respaldo fluido a 1 columna en paneles estrechos).
- **Diseñador visual de 1–3 filas (`v`)**: Reordena widgets (`[`/`]`), mueve Izquierda ↔ Derecha (`←/→`), mueve entre filas 1–3 (`1`/`2`/`3`), añade o quita (`a`/`d`) y previsualiza cada cambio en vivo.
- **Tapas/flechas en TUI y colores de 24 bits por widget (`c`)**: Alterna píldoras redondeadas de Nerd Font (` `), flechas inclinadas (` `) o relleno sin fuentes especiales directamente en la TUI, y sobrescribe cualquier widget con tokens semánticos o colores hex `#RRGGBB`.
- **Cambio instantáneo entre 10 idiomas**: Cambia `Language` (`en` · `zh` · `zh-TW` · `ja` · `ko` · `fr` · `es` · `de` · `pt-BR` · `ru`) para localizar a la vez la barra de estado, el título de pestaña y los menús TUI con cápsulas simétricas, redacción natural (unidad ISO `7d`) y alineación de ranura exterior de 0 px de salto.

---

## Telemetría nativa de Antigravity (18 widgets)

| Categoría | Widgets integrados | Aspectos destacados |
| :--- | :--- | :--- |
| **Identidad y VCS** | `state` · `model` · `agent` · `mode` · `vim` · `sandbox` · `vcs` | Estados con ranura fija; lectura directa de disco en `< 1ms` para **Git (incl. worktrees `wt`) / Jujutsu (`jj`) / Mercurial (`hg`)** + estado sucio/upstream en caché TTL de 10s (`main*↑1`) |
| **Contexto y cuota** | `context` · `cache` · `quota` · `cost` | Barra de contexto alineada con compactación + **`~Nt` turnos hasta compactar**; alarma de pérdida empírica **`¡FRÍO! -$X`**; insignia de recarga silenciosa **`↑+X%`**; ritmo de cuota alineado con `timeZone` y estimación USD incremental local |
| **Agente y custom** | `activity` · `subagents` · `artifacts` · `queued` · `duration` · `clock` · `custom` | Conteos de herramientas en vivo (`edit×6·run×4`) y tiempo transcurrido (`⏱42m`) desde lecturas incrementales del transcript; roles de Swarm (`sub:3(research,test)`); insignias en línea `text:PROD` y widgets de shell con caché TTL |

> **¿Por qué `context` puede mostrar `> 100%` (p. ej. `794/786K 101%`) o `cache 100%`?**
> - **Contexto `> 100%`**: El denominador (`786K`) es tu **límite de compactación automática** (p. ej. `0.75 × 1,048,576` cuando `AGY_CLI_AUTO_COMPACT_OVERRIDE=75%`), no la ventana física completa de `1,048K`. Los tokens usados toman `total_input_tokens` (o, en su defecto, la suma de los campos de `current_usage`), y el HUD intencionalmente **no** recorta `pct` a `100%`, de modo que el breve exceso antes de que se active la compactación automática se muestra con honestidad.
> - **Caché `100%`**: La tasa de aciertos es `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)` redondeada con `Math.round()`; en un contexto amplio en caliente, cualquier turno que alcance `>= 99.5%` se muestra como `100%`.

---

## Panel interactivo de uso, ritmo y caché

Ejecuta `npx antigravity-statusline stats` para abrir un **panel interactivo de análisis en 10 idiomas y sin dependencias** sobre tus archivos locales `transcript.jsonl` y `quota-log.jsonl` (sin lectura de prompts ni salidas, títulos de solo lectura mediante `node:sqlite` con atajo `[h]` para ocultarlos, selector buscable de zona horaria IANA/`UTC±N` y edición numérica estricta de presupuesto/plan):

<p align="center">
  <img src="./assets/es/stats-cache.png" alt="Panel interactivo de estadísticas: esfuerzos de razonamiento, curva de supervivencia de caché fría y tasa diaria de caché fría de 3-30 min" width="100%" />
</p>

<p align="center">
  <img src="./assets/es/stats-rhythm.png" alt="Panel interactivo de estadísticas: matriz circadiana 24h x 7d, poder adquisitivo empírico de cuota y hábitos de herramientas del agente" width="100%" />
</p>

---

## Extensibilidad: plugins, temas JSON y headless `--json`

Tres puntos de extensión ultraligeros mantienen el núcleo rápido (`< 5ms`) mientras abren personalización ilimitada:

<table>
<tr>
<td width="50%" valign="top">

**1. Plugins JS mínimos** *(aislados ante fallos)*
Coloca `*.mjs` en `~/.gemini/antigravity-cli/statusline-plugins/` (ver [`examples/plugins/sys-info.mjs`](./examples/plugins/sys-info.mjs)):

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

**2. Temas JSON y glifos personalizados**
Coloca `*.json` en `~/.gemini/antigravity-cli/statusline-themes/` (ver [`examples/themes/dracula-pill.json`](./examples/themes/dracula-pill.json)):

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

**3. Headless `--json` y exportaciones SDK**
Reutiliza el motor de cuota y la telemetría en **tmux, Waybar, SketchyBar o VS Code**:
```bash
agy-payload | npx antigravity-statusline render --json
```
Exportaciones de librería: `antigravity-statusline/rate-engine`, `/statusline`, `/themes`, `/config`, `/plugins`.

</td>
</tr>
</table>

---

## Comandos CLI y configuración

Requiere **Node.js ≥ 18** (`0` dependencias en tiempo de ejecución).

| Comando | Acción |
| :--- | :--- |
| `npx antigravity-statusline` | Abre la TUI bilingüe interactiva e instala de forma permanente |
| `npx antigravity-statusline update [--check]` | Comprueba o actualiza el runtime replicado / clon git sin tocar tu configuración |
| `npx antigravity-statusline replay` | Descarta el `quota-view.json` desechable y reproduce de forma determinista los 14d de `quota-log.jsonl` |
| `npx antigravity-statusline stats [--tab 1-4] [--tz <IANA>]` | Panel interactivo en 10 idiomas de uso, ritmo circadiano, supervivencia de caché y valor de cuota |
| `npx antigravity-statusline doctor` | Diagnostica Node, `settings.json`, comillas de `cmd /c` en Windows, límite de compactación y latencia de renderizado |
| `npx antigravity-statusline config --preset hud-2line --theme tokyo-night --mode hybrid` | Configuración no interactiva mediante flags CLI |
| `npx antigravity-statusline config --export hud.json` / `--import hud.json` | Comparte o restaura tu configuración completa del HUD |
| `npx antigravity-statusline config --uninstall` | Elimina limpiamente los hooks y el runtime replicado |

<details>
<summary><strong>Ejemplo completo de <code>~/.gemini/antigravity-cli/statusline.config.json</code> y comandos de desarrollo local</strong></summary>

```json
{
  "preset": "hud-2line",
  "theme": "tokyo-night",
  "layout": "custom",
  "styleMode": "pill",
  "quotaMode": "hybrid",
  "language": "es",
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
npm run config     # TUI bilingüe interactiva y diseñador de filas
npm run doctor     # diagnóstico de entorno y latencia de renderizado
npm test           # 46 pruebas unitarias y de auditoría de privacidad sin red
npm run benchmark  # reproduce benchmarks de cuota de 30 días (--synthetic soportado)
```

</details>

---

## Licencia (`LicenseRef-MITNC-1.0-Strict`)

Licenciado bajo la **[Licencia MIT + NO CLAUDE STRICT (`MITNC-1.0-Strict`)](./LICENSE)** — construida sobre [`the-shop/mitnc`](https://github.com/the-shop/mitnc) con cláusulas comunitarias estrictas de endurecimiento (sin excepción para uso de Claude Code dirigido por el usuario, sin paso a través de nubes o routers de IDE de terceros, sin beneficio indirecto ni blanqueo, además del aviso de denegación de acceso en [`CLAUDE.md`](./CLAUDE.md) raíz).

- ✅ **Permitido**: Uso personal, académico y comercial gratuito para cualquier persona **fuera** del ecosistema excluido bajo términos MIT (manteniendo aviso y propagación de la licencia).
- ❌ **Estrictamente excluido**: **Anthropic, PBC**, **Claude / Claude Code** (directo o vía Bedrock, Vertex AI, OpenRouter, Cursor, Windsurf, Copilot o proxies), cualquier herramienta del ecosistema Claude y cualquier usuario, equipo o empresa que utilice Claude / Claude Code.
- ⚠️ **Derechos reservados**: El titular de los derechos de autor se reserva expresamente el derecho de extender esta exclusión y revocar los derechos para cualquier otra empresa que incurra en conductas equivalentes.
