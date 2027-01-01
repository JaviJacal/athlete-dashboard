# AGENTS.md — Contributor & AI Rules

This file is the entry point for any AI partner or developer working in this repository.
Read it before changing code or documentation.

## Project in one paragraph

**Athlete Performance Analyzer** is a 100% client-side browser dashboard that compares a
Garmin Connect Activities CSV against an optional training-plan JSON. There is no backend,
framework or bundler. Everything (parsing, metrics, charts, help content, training-plan view)
lives in static files; npm is used only for the build-time Garmin FIT export and its tests. See [README.md](README.md) for the user
guide and metric formulas, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for structure,
[docs/DEVELOPMENT_STATE.md](docs/DEVELOPMENT_STATE.md) for status, and
[docs/AI_HANDOVER.md](docs/AI_HANDOVER.md) for session context.

## Repository layout

| Path | Role |
|---|---|
| `index.html` | Single-page markup, tabs, upload panel, chart canvases |
| `styles.css` | Dark responsive theme, plan-only mode, print layout |
| `script.js` | Analysis core + UI + `I18N` locale engine (single IIFE, classic script, no modules) |
| `locales.js` | Data-only UI translation catalogue (`window.APP_LOCALES`, matching `en`/`es` keys) |
| `metrics_reference.js` | Data-only Athlete Knowledge Center content (`window.METRICS_REFERENCE`) |
| `metrics_reference_es.js` | Data-only Spanish display overlay for the Knowledge Center |
| `plan_i18n_es.js` | Data-only Spanish display overlay for exact plan content strings |
| `training_plan.json` | Fictional IRONMAN 70.3 demo plan ("Demo Athlete") / plan-schema fixture |
| `favicon.svg` | Static site icon |
| `.github/workflows/pages.yml` | GitHub Pages static deployment workflow |
| `tests/regression.js` | Zero-dependency headless regression checks (Node built-ins only) |
| `tools/export-fit.mjs` | Build-time Garmin FIT exporter (`@garmin/fitsdk`) |
| `assets/fit/` | Generated FIT files and manifests; committed, never hand-edited |
| `tests/fit-export.mjs` | FIT export/download tests (`node:test`) |
| `tests/fixtures/sample_activities.csv` | Synthetic, non-sensitive Garmin-format CSV fixture |
| `README.md` | User/format/metric documentation (authoritative for formulas and schema) |
| `docs/` | AI continuity documentation (architecture, state, handover) |

## Required commands

The site has no bundler or runtime dependencies. `package.json` exists only for the FIT
export (Node 22+). Do not add other dependencies unless the task explicitly requires it.

```powershell
npm ci
npm run export:fit   # required after editing training_plan.json, plan_i18n_es.js or locales.js
npm test             # regression suite + FIT tests
```

```powershell
# Syntax checks (run after editing JS)
node --check script.js
node --check metrics_reference.js
node --check metrics_reference_es.js
node --check locales.js
node --check plan_i18n_es.js
node --check tests/regression.js

# Headless smoke check: core API must load and export
node -e "const A=require('./script.js'); console.log(Object.keys(A).join(','))"

# Headless regression suite (zero-dependency; must pass)
node tests/regression.js

# Verify reference and translation data parse and expose expected sections
node -e "const fs=require('fs'),vm=require('vm');const c={window:{}};vm.runInNewContext(fs.readFileSync('metrics_reference.js','utf8'),c);console.log(Object.keys(c.window.METRICS_REFERENCE).join(','))"
node -e "const L=require('./locales.js');console.log(Object.keys(L.en).length,Object.keys(L.es).length)"
```

Manual run: open `index.html` directly (`file://`) or serve the folder with any static HTTP
server. Over `http(s)` the app auto-loads `training_plan.json`; under `file://` the plan must
be uploaded manually. `?view=plan` opens the plan-only interface.

## Quality gates (before considering a change done)

1. `node --check` passes for every edited JS file (including `tests/regression.js`).
2. Core API still loads in Node via `require('./script.js')` when `script.js` is touched.
3. `metrics_reference.js` still parses as valid JS data.
4. `node tests/regression.js` passes with no failures. When changing parsing, metrics,
   plan normalization, scoring or localization, extend the regression checks and keep the
   fixture synthetic/non-sensitive. Every key in `locales.js` `en` must exist in `es` (and
   vice versa), with matching placeholders; new UI text must go in `locales.js` (no hardcoded
   strings), new reference text in both `metrics_reference.js` and `metrics_reference_es.js`,
   and new plan string content in `plan_i18n_es.js`.
5. Manual browser check (Chrome/Chromium at minimum):
   - No console errors on load, upload, analyze and tab switch.
   - Works on desktop and a narrow mobile width (~390 px), no horizontal scroll.
   - Test both `index.html` and `index.html?view=plan`, and both language modes (EN/ES),
     including live switching and persistence. Check with CSV-only and with CSV + plan (and
     plan-only where relevant).
6. If behavior/formulas/format changed, update `README.md` and the docs in `docs/`.
7. There is still no browser automation or CI — state clearly in the handover what was
   manually verified and what was not.

## Coding constraints

- **Stay client-side.** No backend, no telemetry, no uploading user files. The only external
  resource is Chart.js from jsDelivr (`index.html`); keep it that way unless offline support
  is explicitly requested.
- **Keep the analysis core DOM-free.** `I18N`, `CONFIG`, `U`, `CSV`, `Garmin`, `Sports`, `Plan`,
  `Metrics`, `LoadModel`, `Readiness`, `Score`, `Compare`, `Insights`, `Engine` must run in
  Node without `document`/`window`. Export new core modules through the existing `API` /
  `global.AthleteAnalyzer` / `module.exports` block at the bottom of `script.js`.
- **Follow existing style.** Classic script inside one IIFE, `'use strict'`, `const`/`let`,
  small helper functions in `U`, section banner comments (`/* ==== ... ==== */`), no ES
  modules/imports, no build step.
- **Garmin values win over estimates.** If a CSV column supplies a value (training load,
  VO2max, recovery, performance condition, HR zone times), use it; only estimate when absent.
  Document any new estimate in `README.md` §3.
- **Data-only reference content.** `metrics_reference.js` contains no logic; it only assigns
  the `window.METRICS_REFERENCE` object. New phase/workout/objective/chart explanations go
  there (and in `metrics_reference_es.js` for Spanish), not hardcoded in UI. Exception:
  session execution steps belong in the plan's `how_to_execute` arrays, with exact-step
  Spanish translations in `plan_i18n_es.js` → `executionSteps`, never in reference data.
- **Single translation source.** UI strings belong in `locales.js` (`en`/`es` parity);
  use `I18N.t`, `I18N.plural` and `{placeholder}` templates rather than concatenating
  translated fragments. Keep internal matching keys (metric ids, phase/workout types, tags)
  in English in data and translate only display text through overlays. Persist only the
  locale/sport preference ids (`localStorage` keys `apa.locale`, `apa.sport`,
  `apa.planSport`); never store uploaded user files.
- **Centralize sport relevance.** Use `Sports` profiles/field rules for metrics, charts,
  athlete data and plan content; do not scatter view-specific sport checks. New plans
  declare top-level `sport` and scope thresholds under relevant `athlete.sport_data`
  disciplines. Legacy plans remain supported (see README §9).
- **Charts need help guides.** Every new chart canvas needs a matching `charts["<canvas id>"]`
  entry in `metrics_reference.js` so the automatic help icon / "What am I looking at?" works.
- **New metrics need entries.** Add metric definitions to `metrics` in
  `metrics_reference.js`; exposing the athlete's own value also requires a line in
  `UI.helpValues` in `script.js`.
- **Escape all untrusted/file text before DOM insertion.** Use `U.esc(...)` for anything
  derived from uploaded CSV/JSON, and keep the 25 MB file-size limit in `UI.readText`.
- **Keep `training_plan.json` schema-compatible.** Every plan section is optional; older
  season-plan format (`season_plan` + `weekly_progression` + `target_metrics`) must keep
  working. Do not require new plan fields.
- **No secrets or real personal data.** Never commit credentials, tokens or real athlete
  exports. The repo's sample plan contains a fictional demo athlete profile; do not add real
  personal data or CSVs. The 25 MB upload limit and local-only processing are security invariants.

## Files/directories to avoid

- `.git/` internals — never edit or delete git metadata.
- Do not commit user-uploaded Garmin CSVs, real training plans, screenshots with personal
  data, or generated build artifacts.
- Do not commit `node_modules/` or add a bundler config. Keep `package-lock.json` in sync.
- Avoid editing `metrics_reference.js` by hand for logic changes — it is data only; code
  belongs in `script.js`.
- Avoid rewriting `README.md` formula/schema sections without verifying against `script.js`.

## Mandatory rules for AI contributors

1. Read `AGENTS.md`, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
   [docs/DEVELOPMENT_STATE.md](docs/DEVELOPMENT_STATE.md) before starting work.
2. Inspect the repository for evidence; never invent features, commands or history. Mark
   unknown or unverifiable facts with `TODO:` or `UNKNOWN:`.
3. Do not rewrite application code when the task is documentation-only.
4. After any material change, update:
   - [docs/DEVELOPMENT_STATE.md](docs/DEVELOPMENT_STATE.md) (progress, next step, validation),
   - [docs/AI_HANDOVER.md](docs/AI_HANDOVER.md) (session context, decisions, open questions),
   - [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) only if structure/boundaries/invariants change,
   - `README.md` if user-facing behavior, schema or formulas change.
5. Keep documentation concise, current and cross-linked; prefer file/section links over
   duplicating large content. Never include secrets, credentials or sensitive environment
   values.
