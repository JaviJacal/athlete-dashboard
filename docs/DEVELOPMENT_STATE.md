# Development State

Related: [AGENTS.md](../AGENTS.md) · [ARCHITECTURE.md](ARCHITECTURE.md) ·
[AI_HANDOVER.md](AI_HANDOVER.md) · [README.md](../README.md)

Last updated: 2026-12-29 (regression harness + README drift + docs). Basis: git history on
`main`, current files.

## Current repository state

- Branch: `main`, last commit `6c25ae3` ("The 🗓 Training Plan section is built...").
- Working tree contains uncommitted additions/updates from the current session: `AGENTS.md`,
  `docs/`, `tests/`, and updated `README.md`.
- Remote: `origin` → `git@github.com:JaviJacal/athlete-dashboard.git`.
- No `package.json`, browser automation or CI configuration. A headless Node regression
  suite now exists under `tests/`.

## Completed work (from git history)

1. **Initial app** (`47dc419`):
   - `index.html`, `styles.css`, `script.js`, `training_plan.json`, `README.md`.
   - 9 analysis tabs: Overview, Readiness, Plan vs Actual, Training Load, Heart Rate,
     Running, Recovery, Insights, History.
   - Garmin CSV parsing with multi-language aliases, plan normalization, metrics,
     load model, readiness, compliance, insights, Chart.js rendering.
2. **Athlete Knowledge Center** (`580faf1`):
   - `metrics_reference.js` added (metrics/concepts, chart guides, categories).
   - ⓘ tooltips, modals, automatic chart help, smart links, Athlete Guide tab with
     search/filters/views (Metrics glossary, Training glossary, Acronyms, Garmin,
     Triathlon, Chart guide).
3. **Training Plan view / virtual coach** (`6c25ae3`):
   - `?view=plan` plan-only interface and top-bar/nav button.
   - Athlete header/countdown, "coach's answers", summaries, phase timeline, season chart,
     weekly explorer, daily workout cards, pyramidal-training explainer, readiness journey.
   - Data-driven phase/workout/objective/training-model content added to
     `metrics_reference.js`; auto-load `training_plan.json` over HTTP.
   - Updated README §7 for the plan view.

4. **Continuity documentation** (current session):
   - Added `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT_STATE.md`,
     `docs/AI_HANDOVER.md`.
5. **Headless regression harness + fixture** (current session):
   - Added `tests/regression.js` (zero-dependency, Node built-in `assert`) and synthetic
     `tests/fixtures/sample_activities.csv` (20 activities: run/bike/swim/strength, indoor
     ride, pool swim in metres, missing HR, Garmin TSS/load columns, running dynamics).
   - Checks: core exports, CSV parsing (incl. Spanish headers + semicolon delimiter), load
     source precedence (Garmin > TSS > hrTSS), indoor distance estimate, plan indoor speed
     override, missing-HR fallback, zone-time estimation, reference date, analysis with and
     without plan (weeks, compliance, dynamics, insights).
6. **README drift reconciled** (current session):
   - Tab count/list updated to 11 tabs (9 analysis tabs + Training Plan + Athlete Guide).
   - Knowledge Center counts updated to actual: 102 entries (44 metrics, 24 concepts,
     9 dashboard scores, 5 race objectives, 20 workout types) and 39 chart guides.
   - Added `tests/` files and `node tests/regression.js` command to README.

## Work in progress

- None in code; only documentation/tests/README updates from the current session are
  uncommitted (ready for maintainer review/commit).

## Immediate next implementation step

No product backlog is recorded in the repository. Recommended next step (evidence-based):

1. **Extend regression coverage or add browser automation** as needed:
   - Current suite covers the headless analysis core only; DOM rendering, tab behavior,
     uploads and `?view=plan` are still validated manually.
   - `UNKNOWN:` whether CI should run `tests/regression.js`; no CI config exists.
   - `UNKNOWN:` desired next product feature; ask the maintainer.

## Blockers

- No hard technical blockers.
- Coverage gap: headless core regression exists, but there is still no browser automation,
  CI, or committed real-world-style CSV beyond the synthetic fixture; browser validation
  remains manual.

## Known issues / limitations

- **Chart.js offline:** requires internet access unless the library is downloaded locally
  and the `<script src>` updated in `index.html`.
- **`file://` plan auto-load:** browsers block `fetch('training_plan.json')` under
  `file://`; plan must be uploaded manually. Auto-load only works over `http(s)`.
- **Estimated metrics:** standard Garmin Activities CSV lacks VO2max, performance condition,
  recovery time, zone times and training load; these are model estimates (documented in
  README §3–4). Commit history notes the estimated VO2max can look high vs plan targets.
- **FTP in Training Plan view:** always shows plan targets because there is no power data
  in the current data path/plan (per commit `6c25ae3` notes).
- **No browser automation / CI:** headless core regression exists (`tests/regression.js`),
  but UI rendering and interactions are still verified manually.
- `UNKNOWN:` supported browser matrix beyond "a modern browser" (manual checks mentioned
  desktop and ~390 px mobile width).
- `UNKNOWN:` deployment/hosting target (repo is currently usable as static files).

## Validation status

Performed in the current session (2026-12-29):

- `node --version` → v22.18.0.
- `node --check script.js`, `node --check metrics_reference.js`,
  `node --check tests/regression.js` → pass.
- `node -e "require('./script.js')"` → core API exports keys:
  `CONFIG,U,CSV,Garmin,Plan,Metrics,LoadModel,Readiness,Compare,Insights,Engine,Score,Help,PlanView`.
- `metrics_reference.js` evaluated in a VM → `window.METRICS_REFERENCE` exposes:
  `version,categories,metrics,charts,ui_help,phase_keywords,phases,recovery_week_info,race_info,training_models,objectives,workout_types,sport_defaults`
  (102 entries: 44 metrics, 24 concepts, 9 scores, 5 objectives, 20 workout types; 39 charts).
- `node tests/regression.js` → **17 checks passed** (core API, CSV parsing incl. Spanish
  headers/semicolon delimiter, load sources, indoor estimate, missing-HR fallback, zone
  estimation, reference date, analysis without plan, analysis with sample plan incl.
  weeks/compliance/dynamics/insights).
- No browser run was performed in this pass; previous commits report manual browser testing
  on desktop and 390 px width with both plan files, with and without CSV, no console errors
  and no horizontal scrolling.

## Next steps

- Follow [AI_HANDOVER.md](AI_HANDOVER.md) "Next actions".
- Keep this file updated after each meaningful implementation or validation session.
