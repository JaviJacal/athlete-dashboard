# Architecture

Related docs: [README.md](../README.md) (formats & formulas), [AGENTS.md](../AGENTS.md)
(contributor rules), [DEVELOPMENT_STATE.md](DEVELOPMENT_STATE.md) (status),
[AI_HANDOVER.md](AI_HANDOVER.md) (session handover).

## 1. System overview

- **Type:** static, single-page, 100% client-side web application. No backend, bundler or
  runtime data storage. npm is used only for the build-time FIT export.
- **Inputs:** Garmin Connect *Activities* CSV export + optional training-plan JSON.
- **Outputs:** interactive dashboard (11 tabs incl. Athlete Guide and Training Plan) and
  print/PDF layout.
- **Runtime:** modern browser opening `index.html` directly (`file://`) or from any static
  HTTP server. Chart.js 4.4.1 is loaded from jsDelivr CDN.

## 2. Main components

| File | Responsibility |
|---|---|
| `index.html` | Markup for top bar (language/sport selectors), upload panel, tabs, chart canvases, modals, guide and plan view. Loads Chart.js plus `metrics_reference.js`, `metrics_reference_es.js`, `locales.js`, `plan_i18n_es.js`, `script.js` (`defer`, in that order). |
| `styles.css` | Dark responsive theme, component styles, language selector, `.plan-only` mode, print styles, responsive breakpoints at 1200/960/720 px. |
| `script.js` | One IIFE containing the analysis core (incl. `I18N`), Help, PlanView and all UI logic. Exported as `window.AthleteAnalyzer` and `module.exports` (see §4). |
| `locales.js` | Data-only translation catalogue (`window.APP_LOCALES`) with matching `en`/`es` keys, `{placeholder}` templates and plural bases (`<base>One`/`<base>Other`). |
| `metrics_reference.js` | Data-only content for the Athlete Knowledge Center (`window.METRICS_REFERENCE`): metrics, categories, chart guides, phase profiles, training models, objectives, workout types, sport defaults. |
| `metrics_reference_es.js` | Data-only Spanish display overlay (`window.METRICS_REFERENCE_ES`) merged over the English reference by metric/chart/phase/objective/model id. |
| `plan_i18n_es.js` | Data-only Spanish display overlay (`window.PLAN_I18N_ES`) mapping exact English plan content strings/keys to Spanish. |
| `training_plan.json` | Fictional demo IRONMAN 70.3 plan ("Demo Athlete") demonstrating the optional plan schema; also auto-loaded over HTTP. |
| `favicon.svg` | Static site icon referenced with a relative path. |
| `tools/export-fit.mjs` | Build-time exporter: plan + translations → validated FIT files and manifests in `assets/fit/`. |
| `assets/fit/` | Generated, committed output. `manifest.js` is the classic-script copy of `manifest.json` (loaded before `script.js`, works over `file://`). |
| `tests/fit-export.mjs` | `node:test` FIT mapping, lookup and stale-output tests. |
| `tests/regression.js` | Zero-dependency Node regression script (`assert`) exercising `Engine.analyze` headlessly. |
| `tests/fixtures/sample_activities.csv` | Synthetic, non-sensitive Garmin-format fixture (English headers, mixed sports, edge cases). |
| `README.md` | Authoritative user/format/metric documentation. |
| `docs/` | Continuity docs for AI partners. |

### `script.js` internal layers (top-down in file)

| Layer | Role |
|---|---|
| `I18N` | Active locale, catalogue lookup/interpolation/pluralization, locale-aware number/date formatting (`en-US`/`es-ES`), plan and reference overlay helpers. |
| `CONFIG` | Tunable constants: CTL/ATL days, recovery cap, default IF, LTHR offsets, HR zones, tolerances, running-dynamics bands, colors (localized label getters). |
| `U` | Pure helpers: text normalization, number/date/pace parsing, locale-aware formatting, escape (`esc`), stats. |
| `CSV` | RFC-4180 CSV parser, auto-detects `,` or `;`, handles quotes/BOM. |
| `Garmin` | Maps multi-language CSV headers via `FIELD_ALIASES` to normalized activity objects; records unmapped columns. |
| `Sports` | Shared profiles/relevance rules for activities, metrics, athlete fields, plan fields, charts, history and help; localized station prescriptions, legacy fallback warnings and non-mutating plan projection. |
| `Plan` | Normalizes optional plan JSON, including per-session `how_to_execute` steps and unscheduled `session_templates`; localizes steps through the plan overlay with explicit fallback warnings. `todaySchedule` selects dated workouts only. |
| `Metrics` | Per-activity derived metrics: IF, load, intensity, zone times, EF, performance condition, VO2max, recovery, pace variability. |
| `LoadModel` | Daily load series, CTL/ATL/TSB, ACWR, monotony, strain, recovery remaining, training status (localized labels). |
| `Readiness` | Daily readiness sub-scores and overall readiness; series for trends (localized labels/advice). |
| `Score` | Shared scoring helpers for compliance dimensions. |
| `Compare` | Weekly compliance, workout matching/execution, running dynamics vs targets, overall weighted compliance. |
| `Insights` | Trend regression, alerts/strengths/weaknesses/recommendations, narrative sections (localized templates). |
| `Engine` | Orchestrates parse → normalize → enrich → analyze into one result object `R`. |
| `Charts` | Chart.js wrapper with registry/destroy, gauges, localized empty states, resize. |
| `Help` | Athlete Knowledge Center UI: tooltips, modals, smart term links, guide views; merges English `METRICS_REFERENCE` with `METRICS_REFERENCE_ES` when Spanish is active. |
| `PlanView` | "Training Plan" virtual coach view plus the independent Today card below the page header (visible across tabs); shares full workout-card rendering and uses the existing reference/plan display overlays. |
| `GarminDownloads` | Validates manifest paths and that the manifest hash matches the loaded plan/translations (Web Crypto), renders per-session download actions and handles failures. |
| `UI` | App state, locale init/switch/persistence, static DOM translation, file upload/drop handling, event wiring, tab switching, rendering, plan-only mode, bootstrap. |

## 3. Boundaries

- **Pure core vs DOM/UI:** `I18N`, `CONFIG`…`Engine` (plus `Score`) have no DOM dependencies
  and are exported for headless/Node use (`Engine.analyze(csvText, planJson, { now })`).
  `Charts`, `Help`, `PlanView`, `UI` depend on the DOM (Help/PlanView are also exported for
  compatibility/tests, but browser-only code paths are guarded by `typeof document`).
- **Content vs logic:** `metrics_reference.js` holds educational text/taxonomies only;
  `script.js` holds all behavior. New plan/workout/phase explanations should require data
  edits, not code changes. Session execution instructions are owned by plan JSON
  (`how_to_execute` arrays), not reference entries. Spanish exact-step translations live
  in `plan_i18n_es.js` → `executionSteps`.
- **Execution boundary:** normalized `howToExecute` arrays survive sport projection.
  `PlanView.executionHtml` renders escaped localized lists for Today, weekly cards and
  workout help. Help retains the initiating workout id across language changes/back;
  generic guide entries group distinct instruction variants from compatible sessions/
  templates. Unscheduled templates never become workouts or analytics inputs.
- **Data source adapters:** everything downstream of `Garmin` consumes the normalized
  activity object. A future FIT/TCX/GPX/API source should implement the same output shape.
- **Headless testing boundary:** `tests/regression.js` requires `script.js` in Node and
  exercises the DOM-free core with `tests/fixtures/sample_activities.csv` and the sample
  plan; no browser, DOM or external packages are needed.
- **Plan optionality:** `Plan.empty()` is always valid; dashboard analytics work without a
  plan, and the Training Plan view works without Garmin data. The Today card also works
  without dated weeks; the season explorer still requires them. Weekly-only/undated
  sessions are never assigned to today by inference (see [README §7](../README.md#7-training-plan-view-virtual-coach)).
- **Persistence boundary:** uploaded files live in memory only (`UI.state`) and are never
  written to storage or sent over the network. Only selected UI locale/sport preference
  ids are persisted in `localStorage` (`apa.locale`, `apa.sport`,
  `apa.planSport`). No athlete/file data is persisted.
- **Sport boundary:** `Engine` filters compatible activities before analysis; `Plan.normalize`
  resolves declared sport and scoped thresholds, then `Sports.projectPlan` filters relevant
  fields/workouts. Charts, Help, PlanView and declarative UI visibility consult the same
  rules. Unavailable aggregate splits are not presented as sport-specific totals.

## 4. Data flow

```
User upload / auto-load (HTTP)
  CSV text ──► CSV.parse ──► Garmin.parse/normalize ──► Sports activity filter
  Plan JSON ─► Plan.normalize ──► Sports.projectPlan ──► Plan.resolveProfile(plan, acts)

Engine.analyze(csvText, planJson, opts)
  ├─ Metrics.enrich(acts, profile)          → derived per-activity metrics
  ├─ reference date (opts.refDate or Engine.referenceDate)
  ├─ LoadModel.build(pastActs, ref)         → daily CTL/ATL/TSB, ACWR, monotony, strain, recovery
  ├─ Readiness.series(load, ctx, 56)        → daily readiness scores
  ├─ Compare.weeks / workouts / dynamics / overall   (only with plan)
  ├─ Insights.trends / generate / sections
  └─ result R ──► UI.render() / PlanView.render() / Help values

Bootstrap: UI.init()
  ├─ I18N.init() → stored/browser locale; applyStaticI18n()
  ├─ Help.init() + Charts.setup()
  ├─ binds upload/drop, tabs, guide, plan view, language/window selectors, history controls
  ├─ ?view=plan → plan-only mode; ?view=analysis → full dashboard
  ├─ http(s) root URL (no view param) → plan-only mode (static deployment default)
  └─ http(s) → fetch('training_plan.json') if no plan uploaded yet

Language switch (UI.setLocale)
  ├─ I18N.setLocale(locale, persist) + applyStaticI18n() + refreshChrome()
  ├─ Help.loadRef() (merge ES overlay) + refresh open modal / guide
  ├─ re-run Engine.analyze(csvText, planJson) when an analysis is loaded
  └─ re-render preserving plan/week/phase, active tab, inputs and scroll

Sport switch (UI.setSport)
  ├─ update Sports.active + persist preference ids
  ├─ project raw plan into selected profile + filter help/chart/UI relevance
  └─ reanalyze loaded CSV + rerender Today/plan, preserving compatible UI state
```

Reference date rule (`Engine.referenceDate`): if `now` is within 14 days after the last
activity, use `now`; otherwise use the end of the last activity day.

Over `file://`, `fetch` of the local plan is blocked by browsers, so the plan must be uploaded.
Over `http(s)`, the root URL opens the plan-only Training Plan view; `?view=analysis` exposes
the upload/analysis interface. The root contains `index.html` and uses relative paths for all
local assets, so it can be hosted at a domain root or subpath; FIT files are pre-generated.

## 5. Key dependencies

| Dependency | Where | Notes |
|---|---|---|
| Chart.js 4.4.1 | CDN in `index.html` | Only external runtime resource; missing CDN shows an error and charts are unavailable. |
| Browser APIs | `script.js` | File API/drag-drop, `fetch` (http only), `URLSearchParams`, `print()`, DOM, `requestAnimationFrame`. |
| Node.js (dev only) | `AGENTS.md` checks, `tests/regression.js` | Optional; used for `node --check`, headless `require('./script.js')` and the regression suite (built-in `assert`/`fs`/`path` only). |
| `@garmin/fitsdk` 21.225.0 (dev only) | `tools/export-fit.mjs` | Official FIT encoder/decoder; never shipped to the browser. |
| Plain JS/JSON data files | repo | No bundler, transpiler, framework or runtime npm dependency. |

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
7. **Data-driven education** — general explanations live in `metrics_reference.js`.
   Session execution belongs to plan `how_to_execute` arrays with Spanish plan overlays;
   other plan overrides (`purpose`, `contributes_to`, weekly `objective`/`notes`) remain
   supported without code edits. See [README §7](../README.md#session-execution-instructions).
8. **Rule-based coaching insights** — deterministic rules in `Insights.generate`/`sections`,
   not external AI or network calls.
9. **Two entry modes** — full analysis interface (`index.html`) and plan-only interface
   (`?view=plan`), toggled via links and `document.body.classList.add('plan-only')`.
10. **English base + Spanish overlays** — `locales.js` is the single UI key catalogue;
    educational content and plan strings keep the English base data/schema and add Spanish
    display overlays (`metrics_reference_es.js`, `plan_i18n_es.js`) merged by id/key. This
    preserves English behavior and avoids duplicating logic or translating internal keys
    used for matching/filtering.
11. **Shared sport configuration** — full profile ids live in `Sports.profiles`; activity
    ids remain backward compatible. Top-level plan `sport` wins over legacy
    `athlete.sport`; absent/unknown values warn and default to triathlon. Scoped athlete
    thresholds live under `athlete.sport_data`; irrelevant data is ignored and noted.
    See [README §9](../README.md#9-sport-aware-views) for selection/persistence precedence
    and the supported-sport table.

12. **Build-time FIT export** — the official SDK runs in Node, not the browser. No intervals
    are inferred from prose; only explicit `workout_steps` create multiple steps. See
    [README §10](../README.md#10-garmin-fit-workout-export).

## 7. Invariants

- `assets/fit/` matches a fresh export of the shipped plan and translations; downloads are
  offered only when the loaded plan matches the manifest hash.

- Analysis core has no DOM dependency and remains exported via `window.AthleteAnalyzer` /
  `module.exports`.
- `metrics_reference.js` contains data only and must load as a classic script.
- All CSV/JSON-derived text inserted into the DOM is escaped with `U.esc` (also help/modal
  content) to prevent HTML injection.
- Uploaded files > 25 MB are rejected (`UI.readText`).
- Sport switches never mutate/persist uploaded data or include incompatible activities
  in analytics; new sport-specific metric/chart ids must be registered in `Sports.rules`.
- No network transmission of user files; only external request is the Chart.js CDN script.
- Garmin-provided values override estimates for load, zones, VO2max, recovery, and
  performance condition.
- Every plan section is optional; a missing plan never breaks analytics, and a missing CSV
  never breaks the Training Plan view.
- Every chart canvas has a matching guide entry in `METRICS_REFERENCE.charts` (help icon and
  "What am I looking at?" are attached automatically).
- Charts are created through `Charts.make`, which destroys the previous instance per canvas
  ID to prevent leaks.
- `locales.js` English and Spanish key sets must remain identical, placeholders must match,
  and every literal `data-i18n*` / `I18N.t` key in `index.html`/`script.js` must exist in both.
  Internal keys used for matching (plan phases, workout types, metric ids, tags) stay in
  English in data; only display text is translated through overlays.
- `metrics_reference.js` and `metrics_reference_es.js` must stay data-only classic scripts
  (no fetch/ES modules) so `file://` keeps working; `plan_i18n_es.js` likewise.
