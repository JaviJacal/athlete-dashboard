# Development State

Related: [AGENTS.md](../AGENTS.md) · [ARCHITECTURE.md](ARCHITECTURE.md) ·
[AI_HANDOVER.md](AI_HANDOVER.md) · [README.md](../README.md)

Last updated: 2026-12-29 (documentation pass). Basis: git history on `main`, current files.

## Current repository state

- Branch: `main`, clean working tree at commit `6c25ae3`
  ("The 🗓 Training Plan section is built...").
- Remote: `origin` → `git@github.com:JaviJacal/athlete-dashboard.git`.
- No `package.json`, no tests, no CI configuration, no `docs/` existed before this pass.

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

## Work in progress

- None in code; working tree is clean.
- Documentation continuity files were added in the current working session (may be
  uncommitted until committed by the maintainer).

## Immediate next implementation step

No product backlog is recorded in the repository. Recommended next step (evidence-based):

1. **Add a headless regression harness and non-sensitive sample fixture**:
   - There is currently no sample CSV in the repo, so `Engine.analyze` cannot be exercised
     end-to-end from the repository alone.
   - `UNKNOWN:` desired test runner/framework — none exists. A minimal Node script using the
     existing `module.exports` core (`Engine.analyze`) would fit the zero-dependency setup.
2. Then reconcile `README.md` drift:
   - README says "9 tabs + Athlete Guide", but `index.html` now has 11 tabs (adds Training
     Plan and Athlete Guide).
   - README says "about 74 metric and concept entries" while `METRICS_REFERENCE.metrics`
     currently has 102 entries (may include concepts/workouts; verify intended count).

## Blockers

- No hard technical blockers.
- Validation gap: no automated tests and no committed sample CSV are present; browser
  validation has been manual only.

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
- **README drift:** tab count and reference-entry count may be stale (see next step).
- **No automated tests / CI** in the repository.
- `UNKNOWN:` supported browser matrix beyond "a modern browser" (manual checks mentioned
  desktop and ~390 px mobile width).
- `UNKNOWN:` deployment/hosting target (repo is currently usable as static files).

## Validation status

Performed during this documentation pass (2026-12-29):

- `node --version` → v22.18.0.
- `node --check script.js` and `node --check metrics_reference.js` → pass.
- `node -e "require('./script.js')"` → core API exports keys:
  `CONFIG,U,CSV,Garmin,Plan,Metrics,LoadModel,Readiness,Compare,Insights,Engine,Score,Help,PlanView`.
- `metrics_reference.js` evaluated in a VM → `window.METRICS_REFERENCE` exposes:
  `version,categories,metrics,charts,ui_help,phase_keywords,phases,recovery_week_info,race_info,training_models,objectives,workout_types,sport_defaults`
  (102 metric entries, 10 categories).
- No end-to-end browser run or CSV analysis was performed in this pass (no sample CSV).
- Previous commits report manual browser testing on desktop and 390 px width with both plan
  files, with and without CSV, no console errors and no horizontal scrolling.

## Next steps

- Follow [AI_HANDOVER.md](AI_HANDOVER.md) "Next actions".
- Keep this file updated after each meaningful implementation or validation session.
