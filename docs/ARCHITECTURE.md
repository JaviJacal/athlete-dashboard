# Architecture

Related docs: [README.md](../README.md) (formats & formulas), [AGENTS.md](../AGENTS.md)
(contributor rules), [DEVELOPMENT_STATE.md](DEVELOPMENT_STATE.md) (status),
[AI_HANDOVER.md](AI_HANDOVER.md) (session handover).

## 1. System overview

- **Type:** static, single-page, 100% client-side web application. No backend, no build
  step, no package manager, no runtime data storage.
- **Inputs:** Garmin Connect *Activities* CSV export + optional training-plan JSON.
- **Outputs:** interactive dashboard (11 tabs incl. Athlete Guide and Training Plan) and
  print/PDF layout.
- **Runtime:** modern browser opening `index.html` directly (`file://`) or from any static
  HTTP server. Chart.js 4.4.1 is loaded from jsDelivr CDN.

## 2. Main components

| File | Responsibility |
|---|---|
| `index.html` | Markup for top bar, upload panel, tabs, chart canvases, modals, guide and plan view. Loads Chart.js, `metrics_reference.js`, `script.js` (both `defer`). |
| `styles.css` | Dark responsive theme, component styles, `.plan-only` mode, print styles, responsive breakpoints at 1200/960/720 px. |
| `script.js` | One IIFE containing the analysis core and all UI logic. Exported as `window.AthleteAnalyzer` and `module.exports` (see §4). |
| `metrics_reference.js` | Data-only content for the Athlete Knowledge Center (`window.METRICS_REFERENCE`): metrics, categories, chart guides, phase profiles, training models, objectives, workout types, sport defaults. |
| `training_plan.json` | Fictional demo IRONMAN 70.3 plan ("Demo Athlete") demonstrating the optional plan schema; also auto-loaded over HTTP. |
| `favicon.svg` | Static site icon referenced with a relative path. |
| `tests/regression.js` | Zero-dependency Node regression script (`assert`) exercising `Engine.analyze` headlessly. |
| `tests/fixtures/sample_activities.csv` | Synthetic, non-sensitive Garmin-format fixture (English headers, mixed sports, edge cases). |
| `README.md` | Authoritative user/format/metric documentation. |
| `docs/` | Continuity docs for AI partners. |

### `script.js` internal layers (top-down in file)

| Layer | Approx. line | Role |
|---|---|---|
| `CONFIG` | 32 | Tunable constants: CTL/ATL days, recovery cap, default IF, LTHR offsets, HR zones, tolerances, running-dynamics bands, colors. |
| `U` | 66 | Pure helpers: text normalization, number/date/pace parsing, formatting, escape (`esc`), stats. |
| `CSV` | 189 | RFC-4180 CSV parser, auto-detects `,` or `;`, handles quotes/BOM. |
| `Garmin` | 279 | Maps multi-language CSV headers via `FIELD_ALIASES` to normalized activity objects; records unmapped columns. |
| `Plan` | 420 | Normalizes optional plan JSON: athlete profile, phases, weeks, workouts, targets, recovery targets, interpolation, defaults. |
| `Metrics` | 612 | Per-activity derived metrics: IF, load, intensity, zone times, EF, performance condition, VO2max, recovery, pace variability. |
| `LoadModel` | 690 | Daily load series, CTL/ATL/TSB, ACWR, monotony, strain, recovery remaining, training status. |
| `Readiness` | 754 | Daily readiness sub-scores and overall readiness; series for trends. |
| `Score` | 802 | Shared scoring helpers for compliance dimensions. |
| `Compare` | 830 | Weekly compliance, workout matching/execution, running dynamics vs targets, overall weighted compliance. |
| `Insights` | 1087 | Trend regression, alerts/strengths/weaknesses/recommendations, narrative sections. |
| `Engine` | 1335 | Orchestrates parse → normalize → enrich → analyze into one result object `R`. |
| `Charts` | 1398 | Chart.js wrapper with registry/destroy, gauges, empty states, resize. |
| `Help` | 1457 | Athlete Knowledge Center UI: tooltips, modals, smart term links, guide views; reads `METRICS_REFERENCE`. |
| `PlanView` | 1772 | "Training Plan" virtual coach view; data-driven explanations from `METRICS_REFERENCE`. |
| `UI` | 2321 | App state, file upload/drop handling, event wiring, tab switching, rendering, plan-only mode, bootstrap. |

## 3. Boundaries

- **Pure core vs DOM/UI:** `CONFIG`…`Engine` (plus `Score`) have no DOM dependencies and are
  exported for headless/Node use (`Engine.analyze(csvText, planJson, { now })`). `Charts`,
  `Help`, `PlanView`, `UI` depend on the DOM and are not part of the Node-exported API.
- **Content vs logic:** `metrics_reference.js` holds educational text/taxonomies only;
  `script.js` holds all behavior. New plan/workout/phase explanations should require data
  edits, not code changes.
- **Data source adapters:** everything downstream of `Garmin` consumes the normalized
  activity object. A future FIT/TCX/GPX/API source should implement the same output shape.
- **Headless testing boundary:** `tests/regression.js` requires `script.js` in Node and
  exercises the DOM-free core with `tests/fixtures/sample_activities.csv` and the sample
  plan; no browser, DOM or external packages are needed.
- **Plan optionality:** `Plan.empty()` is always valid; dashboard analytics work without a
  plan, and the Training Plan view works without Garmin data.
- **No persistence:** uploaded files live in memory only (`UI.state`); nothing is written to
  localStorage or sent over the network.

## 4. Data flow

```
User upload / auto-load (HTTP)
  CSV text ──► CSV.parse ──► Garmin.parse/normalize ──► activities[]
  Plan JSON ─► Plan.normalize ──► normalized plan ──► Plan.resolveProfile(plan, acts)

Engine.analyze(csvText, planJson, opts)
  ├─ Metrics.enrich(acts, profile)          → derived per-activity metrics
  ├─ reference date (opts.refDate or Engine.referenceDate)
  ├─ LoadModel.build(pastActs, ref)         → daily CTL/ATL/TSB, ACWR, monotony, strain, recovery
  ├─ Readiness.series(load, ctx, 56)        → daily readiness scores
  ├─ Compare.weeks / workouts / dynamics / overall   (only with plan)
  ├─ Insights.trends / generate / sections
  └─ result R ──► UI.render() / PlanView.render() / Help values

Bootstrap: UI.init()
  ├─ Help.init() + Charts.setup()
  ├─ binds upload/drop, tabs, guide, plan view, window selector, history controls
  ├─ ?view=plan → plan-only mode; ?view=analysis → full dashboard
  ├─ http(s) root URL (no view param) → plan-only mode (static deployment default)
  └─ http(s) → fetch('training_plan.json') if no plan uploaded yet
```

Reference date rule (`Engine.referenceDate`): if `now` is within 14 days after the last
activity, use `now`; otherwise use the end of the last activity day.

Over `file://`, `fetch` of the local plan is blocked by browsers, so the plan must be uploaded.
Over `http(s)`, the root URL opens the plan-only Training Plan view; `?view=analysis` exposes
the upload/analysis interface. The root contains `index.html` and uses relative paths for all
local assets, so it can be hosted at a domain root or subpath without a build step.

## 5. Key dependencies

| Dependency | Where | Notes |
|---|---|---|
| Chart.js 4.4.1 | CDN in `index.html` | Only external runtime resource; missing CDN shows an error and charts are unavailable. |
| Browser APIs | `script.js` | File API/drag-drop, `fetch` (http only), `URLSearchParams`, `print()`, DOM, `requestAnimationFrame`. |
| Node.js (dev only) | `AGENTS.md` checks, `tests/regression.js` | Optional; used for `node --check`, headless `require('./script.js')` and the regression suite (built-in `assert`/`fs`/`path` only). |
| Plain JS/JSON data files | repo | No bundler, transpiler, framework or npm dependency. |

## 6. Architectural decisions

1. **Local-only processing / no backend** — privacy and zero setup; files never leave the
   browser (README "Security & privacy").
2. **`file://` compatibility first** — classic scripts (no ES modules), plain JSON assigned
   to `window.METRICS_REFERENCE` instead of fetching JSON, so double-clicking `index.html`
   works. This is why `metrics_reference.js` exists as `.js` rather than `.json`.
3. **Single-file core + UI in `script.js`** — avoids module/bundler tooling while still
   separating pure analysis layers from UI and exporting the core for headless testing.
4. **Header aliases + tolerant parsing** — Garmin exports vary by language/format; matching
   by alias and normalizing numbers/dates permissively is preferred over strict schemas.
5. **Estimate only when Garmin data is absent** — transparent fallback models are documented
   in README §3; Garmin values always take precedence.
6. **Optional, schema-tolerant plan** — all plan sections optional; original season-plan
   format remains supported; monthly targets interpolate linearly.
7. **Data-driven education** — Knowledge Center and Training Plan explanations live in
   `metrics_reference.js`, enabling plan overrides (`purpose`, `contributes_to`, weekly
   `objective`/`notes`) without code edits.
8. **Rule-based coaching insights** — deterministic rules in `Insights.generate`/`sections`,
   not external AI or network calls.
9. **Two entry modes** — full analysis interface (`index.html`) and plan-only interface
   (`?view=plan`), toggled via links and `document.body.classList.add('plan-only')`.

## 7. Invariants

- Analysis core has no DOM dependency and remains exported via `window.AthleteAnalyzer` /
  `module.exports`.
- `metrics_reference.js` contains data only and must load as a classic script.
- All CSV/JSON-derived text inserted into the DOM is escaped with `U.esc` (also help/modal
  content) to prevent HTML injection.
- Uploaded files > 25 MB are rejected (`UI.readText`).
- No network transmission of user files; only external request is the Chart.js CDN script.
- Garmin-provided values override estimates for load, zones, VO2max, recovery, and
  performance condition.
- Every plan section is optional; a missing plan never breaks analytics, and a missing CSV
  never breaks the Training Plan view.
- Every chart canvas has a matching guide entry in `METRICS_REFERENCE.charts` (help icon and
  "What am I looking at?" are attached automatically).
- Charts are created through `Charts.make`, which destroys the previous instance per canvas
  ID to prevent leaks.
