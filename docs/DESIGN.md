**English** | [简体中文](./DESIGN.zh-CN.md)

# Designing a Reliable Quota Burn-Rate & Projection Engine for AI Coding Agents

When working intensively with terminal AI coding agents (such as Antigravity CLI or Claude Code), a static remaining-quota percentage (`5h` and `7d`) only tells half the story. What developers actually want to know at a glance is **how fast quota is being burned right now** and **whether the current pace will survive until the next reset**.

This write-up walks through the real-world complexities of agent quota estimation, the overall architecture and mathematical trade-offs behind `antigravity-statusline`, head-to-head benchmarks against open-source peers on 30 days of real usage logs, and the physical prediction limits that no algorithm can bypass.

---

## 1. The Real-World Scenarios That Break Simple Estimators

AI agent quota consumption is never a smooth constant-rate stream. In real daily engineering work, four sources of complexity collide simultaneously:

1. **Irregular human rhythm**
   - Intra-session bursts and pauses: editing 20 files back-to-back, stopping 10 minutes to read diffs, or stepping out for a 1-hour lunch and coming back.
   - Multi-day schedule shifts: sleeping overnight, skipping every other day, suddenly pulling an all-nighter (or a full crunch week), then dropping to a tenth of that volume right after a release.
2. **Abrupt shifts in task and agent topology**
   - Context growth and `/compact` cycles: long conversations naturally climb from `50K → 600K`, compact back to `50K`, and climb again.
   - Prompt cache-expiry cliffs: resuming a `700K`-token conversation after lunch (especially on Claude) triggers a full uncached recompute on the very first turn, burning a large chunk at once before returning to normal cached cost on the next turn.
   - Concurrency and autonomous loops: chatting in one terminal, running three repositories in parallel, launching a 4-worker `/swarm` (where the coordinator itself goes idle while workers burn quota), or leaving a single-agent `/goal` running overnight.
   - Model switches & mixed-model concurrency: switching between lightweight models and high-reasoning tiers (`XHigh`) changes per-turn cost by 3–5×, and developers often run one window on `Helium` while another runs `Neon` against the same global quota pool.
3. **Noisy, delayed, asynchronous observations**
   - Quota is settled in discrete steps upon turn completion: zero drop during 2 minutes of deep thinking, then a sudden jump when the response finishes.
   - Multiple open windows share one account quota with independent caches; an idle window waking up can briefly report a stale, higher balance from 30 minutes ago.
   - Cross-device offline usage (work laptop, desktop app, or IDE extension) makes local balance drop suddenly with no local timestamp trace.
4. **Dual-window and account boundaries**
   - `5h` governs short-term sprint capacity, whereas `7d` spans a full calendar week including sleep and rest days.
   - Forced downtime at `0%` remaining is not a "relaxed pace," and upgrading plans (e.g., Pro → Ultra) changes what `1%` represents overnight.

Because of these four factors, naive `used / elapsed` breaks in almost every realistic workflow.

---

## 2. Overall Architecture & Key Algorithmic Decisions

To stay zero-dependency and fast (<100ms cold start), the engine is structured into three layers: **Data Purification → Dual-Horizon Core Estimators (`5h` & `7d`) → Honest Presentation**.

### 2.1 Data Purification & Multi-Window Synchronization

Before any rate math runs, incoming observations pass five guards:

- **Pool-isolated multi-window heartbeat registry**: Every window writes its quota pool (`gemini` vs `3p`), active flag, running `subagents`, and background `tasks` into a shared local state file (pruning entries older than 3 minutes). Concurrency is aggregated strictly within the same quota pool so a `3p` session never inflates `gemini` load:
  $$K_{\text{eff}}(\text{pool}) = \max\!\Bigl(1,\; \sum_{s \in \text{sessions}(\text{pool})} \bigl(\mathbb{1}_{s.\text{active}} + s.\text{subagents}\bigr)\Bigr)$$
- **Stale-cache & sub-second spike guards**: Within the same reset cycle (unchanged `reset_time`), any reading with a higher remaining fraction than the latest recorded balance is ignored as a stale idle-window snapshot. Conversely, an unmeasured cold-sync drop (`≥ 3%` in `< 30s` before warm-up) is skipped rather than divided by sub-second `dt`, single-step normalized `5h` burn is physically capped (`400%/h`), and unvalidated `5h` rates are never leaked into `7d` NHPP integration.
- **Cross-device dark-burn isolation**: Large drops after >30 minutes of local inactivity are excluded from short-term `5h` active rates; for `7d`, burn is spread across spanned hours only when offline gap `≥ 3h` and drop `≥ 3%` (spreading every cross-hour drop blindly would smear a light morning prompt across 12 hours of sleep and artificially depress the 24h rate).
- **Zero-balance censoring guard**: When remaining quota hits `≤ 0.5%`, zero-burn logging pauses until reset so forced downtime does not masquerade as low demand.
- **Plan-tier reset & Windows lock resilience**: `plan_tier` changes reset prior scale history; atomic writes use temp-file + short backoff retries on Windows `EPERM`/`EBUSY`.

### 2.2 Short Pauses vs. Long Breaks: 15-Minute Boundary + Idle Decay

Reading code for 5–10 minutes is part of your normal coding rhythm; leaving for lunch or sleep is not.

- Pauses `≤ 15 min` count toward active time, blending fast turns and reading pauses naturally.
- Beyond `15 min` with no burn, active-time accumulation stops and recent burst weights decay smoothly over a 1-hour constant:
  $$\text{recency} = \begin{cases} 1, & t_{\text{idle}} \le 15\text{m} \\ e^{-(t_{\text{idle}} - 15\text{m}) / 60\text{m}}, & t_{\text{idle}} > 15\text{m} \end{cases}$$
  The decayed weight smoothly shifts back to the whole `5h` window average, preventing both "zero-rate dilution" and "frozen 2-hour-old sprint alarms."

### 2.3 Why Log-Space Geometric Blending Beats Arithmetic Averaging

The `5h` engine blends three horizons: **fast (10m active)**, **medium (45m active)**, and **window average (`used / elapsed`)**.

Taking an arithmetic average of speeds before inverting into time introduces a systematic downward-ETA bias: if future speed is equally likely to be `5%/h` or `25%/h` with `15%` remaining, arithmetic mean (`15%/h`) predicts `1.0h`, while true expected time is $\frac{1}{2}(3\text{h} + 0.6\text{h}) = 1.8\text{h}$. Arithmetic blending lets a single high-speed spike dominate and causes excessive false warnings.

Instead, all experts are blended in **log space (weighted geometric mean)**:

$$\hat{r} = \exp\!\left(\frac{\sum w_i \ln r_i}{\sum w_i}\right)$$

This eliminates upward-rate bias, aligns directly with symmetric log-ratio error, and produces a scale-free dispersion metric $\sigma_{\ln}$ that quantifies expert disagreement. Base weights also adapt online (every 30m for `5h`, every 48h for `7d`) using symmetric log-error multiplicative updates so whichever horizon tracks recent reality best earns higher weight.

### 2.4 Continuous Closed-Form `5h` Integral

When `5h` still has `70–80%` remaining, dividing directly by a 10-minute sprint rate ignores that humans rarely code 4 hours straight; yet a hard piecewise branch (`if (eta > resetSec)`) creates jarring jumps right at the reset boundary.

We integrate expected cumulative burn over future horizon $T$ in closed form:

$$\Lambda(T) = r_{\text{long}} \cdot T + \text{recency}\cdot(r_{\text{active}} - r_{\text{long}})\cdot \tau_{\text{stay}}\cdot\bigl(1 - e^{-T/\tau_{\text{stay}}}\bigr)$$

- Near-term burn over $\tau_{\text{stay}}$ (~`2.5h`, adapted to your empirical session length) follows current active pace $r_{\text{active}}$;
- Longer horizons smoothly relax toward long-term pace $r_{\text{long}}$ (blending `5h` window average with `7d calendar rate × learned capacity ratio`);
- Solving $\Lambda(\widehat{T}) = R(t)$ via bisection guarantees zero discontinuities and automatically makes $\widehat{T} < t_{\text{reset}} - t$ equivalent to "expected cumulative burn before reset exceeds remaining quota."

### 2.5 Four Design Trade-Offs for Complex Agent Workflows

1. **No instantaneous `/compact` context scaling**: Context length over a session is a sawtooth wave (`50K → 600K → compact → 50K`), and `ctx` is local to one window while quota is account-global. Scaling global rate by local `ctx` creates artificial sawtooth jumps on `/compact` and causes two open windows to disagree on the same account's remaining time. Removing it eliminated jitter and improved 30-day weekly accuracy.
2. **Cache-miss state machine (resume fee vs. sustained cache-busting)**: Using live `cache_read_input_tokens / (input_tokens + cache_read_input_tokens)`:
   - On large contexts (`≥ 80K`), the **1st** low-hit turn (`< 25%`) is treated as a one-time resume/post-compact fee: balance shrinks immediately, while rate impact is tightly damped so ETA does not plunge falsely.
   - **2+ consecutive** low-hit turns (e.g., slow 10-minute cadence repeatedly busting cache TTL) lift damping so the real cold-cache burn rate is reflected promptly.
   - Any normal turn (`≥ 50%` cache hit) resets the counter.
3. **`/swarm` concurrency normalization & per-pool multi-window consistency**:
   - Observed burn is normalized by sublinear effective concurrency $K_{\text{eff}}^{0.65}$ before outlier clipping and scaled back on prediction — so launching a 4-worker `/swarm` warns immediately without being clipped as an outlier, and relaxes the moment workers finish.
   - Whenever any subagent is running globally, single-window cache-miss damping is disabled so a waking coordinator never suppresses real worker burn.
   - Instead of guessing noisy per-window model ratios (which break cross-window consistency when one window runs Helium and another runs Neon against the same global pool), the engine measures the **true empirical aggregate burn per quota pool** (`gemini` vs `3p` isolated in the heartbeat registry), letting the 10-minute fast EWMA track real model mix shifts naturally.
4. **Autonomous `/goal` continuity detection**: Single-agent `/goal` runs often have zero subagents and zero background tasks. Tracking continuous non-idle execution (`autoStartTs`, reset on `> 60s` idle) detects autonomous stretches once they cross `20 min`, smoothly expanding $\tau_{\text{stay}}$ from human session length (`2.5h`) toward autonomous persistence (`6h`).

### 2.6 Weekly (`7d`) Calendar Engine: Conjugate Gamma-Poisson with Frozen Reset Prior (CGP-FRP)

Both naive `used / elapsed` and free-intercept OLS fail catastrophically on **post-reset sleep** (flattening slope by >10×) and **holiday / mid-cycle resets** (wiping cycle history into a sudden plunge). The `v7` kernel eliminates backward trajectory reconstruction, `cycleFirstHour` aliasing, and hard regime switches in favor of one continuous forward-flow posterior:

$$\hat{\lambda}_{\text{base}}(t) = \frac{\lambda_{\text{prior}} \cdot \beta_0 + C_{\text{cyc}}}{\beta_0 + \Phi_{\text{cyc}}}, \qquad \beta_0 = 12\text{h (biological time)}$$

- **Exact Stock-Flow Separation, Conservation Invariants & `1.0000×` Reset Continuity**:
  - **Irreversible Epoch Monotonicity**: Stale packets with `resetAtMs < lastResetAtMs - 120s` are rejected outright, and `lastResetAtMs` never regresses backward during normal `flow`. Genuine epoch resets require `>= 25%` of the period length (`1.25h` on `5h`, `42h` on `7d`) or a full refresh (`>= 99.5%`), eliminating clock/cache-jitter reset loops.
  - **Cycle Watermark Conservation (`pendingUp` with `hits`)**: Silent/partial top-ups require `>= 3` consecutive upward readings spanning `>= 2 min` with no intervening low read (or `> 5%` jump after `> 10 min` silence). Alternating bistable window forks reset `pendingUp` on every low read, proving `0.0000%` phantom burn.
  - **Non-Amplifying Frozen Prior & Physical Caps**: Weekly resets freeze only the calm cycle rate (`cycBurn / cycPhi` requiring `>= 6h` exposure and `>= 1%` burn, capped `<= 120%/d`) — never `r24`-lifted spikes. Single-step weekly jumps `> 5%` in `< 60s` are blocked and hourly buckets cap at `50%`.
  - **Subagent Dampening**: Subagents are weighted conservatively (`0.5` vs `1.0` per active main window) and unvalidated instantaneous concurrency surges are clamped to `<= 1.8×` until real `du` confirms them.
  - **Non-Blocking Advisory Lock & Self-Heal**: Concurrent 300ms redraws coordinate via a non-blocking `O_CREAT | O_EXCL` lockfile (`250ms` stale takeover, fail-open read-only fallback). Load-time `sanitizeRateStore()` plus a one-shot `_meta.engineRev` migration heal legacy `v0.1.0–v0.1.3` ping-pong corruption automatically while preserving clean circadian history.
  - **Explicit `plan_tier` Change**: Clears burn magnitudes cleanly while retaining the dimensionless 24h circadian profile (`_meta.savedCircadian`).
- **Why We Intentionally Defer Cross-Model `dW / dU` Capacity Rescaling**: Because local token estimators rely on static list prices $\hat{p}_m$ while server billing uses hidden, time-varying prices $p_m(t)$, the observable ratio $q(t) = d\widehat{W}/dU = Q(t)\cdot \hat{p}_m / p_m(t)$ cannot distinguish a pool expansion ($Q\uparrow$) from a single-model promo discount ($p_m\downarrow$), price change, or new model launch. Rescaling global `weekly` history from a mixed-model `q(t)` risks falsely altering 14 days of clean data. `v0.1.4` lets `5h` (15–45m) and `weekly` (1–2d) converge naturally with zero false-rescale risk; per-model $\widehat{Q}_m(t)$ belongs on an immutable append-only fact log planned for `v0.2.0` (`quota-log.jsonl` + disposable versioned `quota-view.json`, uniting hard cuts with zero cold-start migration debt).
- **Circadian Bio-Time Normalization & Zero Post-Reset Sleep Collapse**: Uses the 14-day circularly smoothed 24-hour Dirichlet profile $\psi(h)$ (keeping day-of-week uniform since 14 days holds only 2 samples per weekday). Biological exposure `cycPhi` anchors at the first valid burn in the cycle, so burning `1%` then sleeping `12h` stays smoothly supported by `priorRate * β0` instead of collapsing to `1.5%/d`. Cold-start snapshot jumps (`≥ 3%` in `< 60s` within `120s` of tracking start) are blocked before entering `hourly`.
- **Rolling-24h Upward Surge Lift**: One full circadian cycle (`24h`, zero diurnal aliasing) smoothly lifts $\hat{\lambda}$ during genuine crunches (`log(r24 / base) > 0.30`).
- **Coordinate-Exact Forward NHPP + Urgency-Gated Burst**: Integrates forward strictly from current `lastRem` in the same $\Phi$ coordinate system; short-term `5h` active-burst persistence is gated to low-balance risk (`rem ≤ 30%`).

---

## 3. Benchmarks vs. Open-Source Peers (14,224 Real Calls)

Source-verified algorithms from L1 through L2+ were benchmarked head-to-head against `antigravity-statusline` (L3) on 30 days of real `agy` transcripts (`2026-11-20` → `2026-12-21`, 14,224 model calls; reproducible via `npm run benchmark`):

| Tool / Project | Core Rate / Forecast Algorithm & Positioning | Depth |
| :--- | :--- | :---: |
| **`ccusage`** / **`cc-statusline`** / **BurnRate** | Block/window linear average (`used / elapsed`) | **L1** |
| **`claude-pace`** (`Astro-Han/claude-pace`) | Linear pace delta (`used% - elapsed%`) | **L1** |
| **`antigravity-hud`** (`phenom64/antigravity-hud`) | Multi-line Antigravity HUD (subagent runtimes, OSC 8 links, tool tallies, zero-network); static reset timers | **L0–L1** |
| **`agy-powerline`** (`agy-powerline`) | Powerline/TUI Antigravity statusline (20+ themes, zero-network CI); linear pace markers & run-out forecast | **L1** |
| **`weby-homelab/antigravity-cli-statusline`** | Zero-Node native Bash/PowerShell script (homelab/sysadmin extras like Tailscale IP, CPU load, RAM); static quota | **L0** |
| **`sirmalloc/ccstatusline`** | 30m linear lookback secant (`5h`) + 7d avg (`7d`, hidden `<24h`) | **L1+** |
| **`Magpie`** (`yetone/magpie`) | 5m-deduped unweighted OLS regression (`quotaEta`) + Pace Delta | **L2** |
| **`Claude-Code-Usage-Monitor`** (`Maciek-roboblog`) | Rolling 1-hour burn window + historical P90 cap | **L2+** |
| **`antigravity-statusline` (Ours)** | **Geometric blend + continuous `5h` integral + pool-isolated concurrency/autonomous/cache FSM + Time-Uniform Circadian-Time Regression ($\Phi$-Reg) + 24h CUSUM + CI zero-network audit** | **L3** |

### Calibrated Ultra Capacity (`7d=325M`, `5h=72M`)

| Algorithm (Level) | `5h` MALE ↓ | `5h` MdAPE ↓ | `5h` 2x ↑ | `7d` MALE ↓ | `7d` 2x ↑ | `7d` FPR ↓ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` (L0) | — *(static % only)* | — | — | — *(static % only)* | — | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` (L1) | 0.887 | 56.9% | 45.4% | 0.659 | 66.8% | 13.1% |
| `sirmalloc/ccstatusline` (L1+) | 1.123 | 65.8% | 31.3% | 0.615 | 71.6% | **6.8%** *(hides 1st 24h)* |
| `Magpie (OLS)` (L2) | 0.862 | 59.1% | 43.5% | 0.433 | **80.9%** | 14.1% |
| `Usage-Monitor (1h rolling)` (L2+) | 0.986 | 60.0% | 35.7% | 0.914 | 42.3% | 66.9% |
| `Classic Active EWMA` (L2-) | 1.059 | 61.9% | 31.7% | 1.062 | 28.9% | 87.9% |
| **`antigravity-statusline` (Ours, L3)** | **0.612** | **42.6%** | **68.9%** | **0.423** | 78.9% | 14.1% |

### High-Pressure Tight Capacity (`7d=160M`, `5h=36M` — Frequent Exhaustions)

| Algorithm (Level) | `5h` MALE ↓ | `5h` MdAPE ↓ | `5h` 2x ↑ | `5h` Warn F1 ↑ | `5h` FPR ↓ | `7d` MALE ↓ | `7d` 2x ↑ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `antigravity-hud` (0.5.3) / `weby-homelab` (L0) | — *(no ETA)* | — | — | — | — | — *(no ETA)* | — |
| `agy-powerline` (3.1.2) / `ccusage` / `claude-pace` (L1) | 0.838 | 53.9% | 51.1% | 20.6% | 7.7% | 1.285 | 16.5% |
| `sirmalloc/ccstatusline` (L1+) | 1.039 | 61.3% | 41.6% | 29.0% | 8.1% | 1.218 | 18.8% |
| `Magpie (OLS)` (L2) | 0.868 | 61.2% | 48.1% | 13.3% | 5.1% | 0.997 | 40.3% |
| `Usage-Monitor (1h rolling)` (L2+) | 0.882 | 55.9% | 50.6% | 31.6% | 4.9% | 1.004 | **47.8%** |
| `Classic Active EWMA` (L2-) | 0.969 | 56.4% | 43.9% | 31.7% | 7.9% | 1.061 | 40.6% |
| **`antigravity-statusline` (Ours, L3)** | **0.674** | **46.6%** | **67.3%** | **35.3%** | **2.6%** | **0.855** | 41.5% |

> **Source-verification note on Antigravity-native peers**: Audited directly against published packages (`agy-powerline@3.1.2` `src/lib/formatters.js#formatQuotaForecast` implements `Math.floor((remaining * elapsedSeconds) / usedPct)` with `MIN_FORECAST_ELAPSED_SEC = 600` and `usedPct > elapsedPct` alert gating — algebraically identical to L1 linear window forecasting; `antigravity-hud@0.5.3` `src/quota.js` and `weby-homelab/antigravity-cli-statusline` render static remaining `%` and reset countdowns with no burn-rate or ETA engine).

### Why Single-Metric Leaders Lose Globally (Pareto Optimality)

No forecasting algorithm can simultaneously win every mutually opposed single metric — chasing one number via an extreme heuristic breaks every other regime:

- **Why `sirmalloc/ccstatusline` has `6.8%` Ultra `7d` FPR**: It hard-hides the first `24h` of every week (`n = 278` vs `298`, skipping the 20 hardest early-week samples) and uses raw `used / elapsed` including overnight reset sleep, systematically underestimating burn. The cost shows up immediately in global error (`0.615` vs `0.423`) and tight-week blindness (`1.218` MALE, `18.8%` 2×).
- **Why `Usage-Monitor` hits `47.8%` Tight `7d` `2×`**: Looking only at the last 1 hour happens to match the final sprint hours before exhaustion (and skips 28 quiet/resume samples, `n = 184` vs `212`). Outside that narrow 2× box, its heavy-tail misses blow up (`MALE 1.004` vs `0.855`) and trigger **`66.9%` false alarms** on normal weeks.
- **Why `Magpie` edges `+2.0%` (6 boundary points) on Ultra `7d` `2×`**: Magpie projects from its fitted OLS X-intercept (smoothing away a recent 3% burst dip), nudging a handful of borderline points inside `2×` on smooth weeks — while our prior-week 48h empirical Bayes shrinkage guards against early-cycle blowups (`MALE 0.423 < 0.433`) and keeps Tight `7d` grounded on true current balance (`0.855` vs `0.997`, `-14.2%`).

### Brand-New User Cold-Start Performance (Zero Prior History)

Starting from an empty state (`store = {}`) on an active workday with zero prior circadian profile or previous-week baseline:

- **First `3–10 min` (`5h`) / `2h` (`7d`)**: Stays quietly clean instead of flashing bogus Turn-1 alarms (`Magpie` stays blind for a full `1h` on `5h`; `sirmalloc` hides `7d` for `24h`).
- **Days 1–2 (`7d`, zero prior history)**: Dirichlet prior (`alpha = 0.25`) keeps $\psi(h)$ smoothly near `1.0` (no overfitting to Day 1 hours), while $\Phi$-Reg already removes midnight-reset dead-time bias — cutting Day 1–2 weekly error by **`-34%`** vs `Magpie` (`MALE 0.690` vs `1.051`) and **`-30%`** vs `ccusage` (`0.990`).
- **Week 1 (`7d`, zero prior history)**: `MALE 0.544` (`2× 62.3%`) vs `Magpie` `0.800` (`54.7%`) and `ccusage` `0.815` (`62.3%`).
- **Week 2+ (warmed up)**: Personal circadian profile + prior-week shrinkage converge to **`5h MALE 0.592` (`2× 69.5%`)** and **`7d MALE 0.424`**.

**Key takeaway**: `antigravity-statusline` achieves **#1 lowest log error across ALL four real-world regimes** — Calibrated `5h` (`0.612`), Calibrated `7d` (`0.423`), Tight `5h` (`0.674`, highest F1 `35.3%`, lowest FPR `2.6%`), and Tight `7d` (`0.855`) — plus **#1 cold-start accuracy** for brand-new users.

---

## 4. Irreducible Limits & Product Philosophy

Even with all of these mechanisms, four physical boundaries cannot be eliminated by any offline algorithm:

1. **Spontaneous human decisions**: Stepping away for a 45-minute meal, getting pulled into a meeting, or deciding at 1 AM when to sleep shifts true wall-clock exhaustion by `40%+`.
2. **Sudden task-weight jumps**: Moving from a small UI tweak (`5%/h`) to a full-repo refactor with test loops (`30%/h`) multiplies burn instantaneously before any history can see it.
3. **Unobserved cross-device intent**: Whether you will open the desktop app or another laptop later in the day.
4. **Platform elasticity**: Global peak-demand smoothing on `5h` limits and internal reasoning-token weighting introduce slight variance in quota-per-token conversion.

In our 30-day real replay, predicting a 4–5 day weekly exhaustion time within `±20%` naturally caps around `10–30%`. Minute-accurate countdowns (`~3h25m left`) create false precision.

Accordingly, `antigravity-statusline` decouples the statistical engine from presentation and lets users pick between three modes:

- **`rate` *(default)***: Clean, noise-filtered objective burn rates (`8.6%/h`, `12%/d`), highlighted yellow/red only when current pace risks exhausting before reset.
- **`eta`**: Honest coarse values or uncertainty ranges (`~2-4h left`, `~3-5d left`).
- **`hybrid`**: Calm objective rates normally, appending a compact `!~1.7h` alert only when early exhaustion is projected.
