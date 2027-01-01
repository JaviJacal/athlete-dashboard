# Development State

Related: [AGENTS.md](../AGENTS.md) · [ARCHITECTURE.md](ARCHITECTURE.md) ·
[AI_HANDOVER.md](AI_HANDOVER.md) · [README.md](../README.md)

Last updated: 2026-12-30 (per-session execution migration + EN/ES desktop/mobile verification). Basis:
git history on `main`, current files.

## Latest change: Garmin FIT export

- `npm run export:fit` writes 404 files (202 sessions × EN/ES), `manifest.json` and
  `manifest.js` to `assets/fit/`; 0 skipped. All are single summary steps (no session defines
  `workout_steps` yet). Sessions with several targets keep one primary target; 2 titles are
  truncated. All sessions gained an explicit `id`.
- Localized download action on Today/weekly cards and workout help, plus USB help;
  17 `garmin.*` keys per locale. Pages workflow exports and tests before publishing.
- Validation: 35 regression checks and 10 FIT tests; EN/ES, 1280/390 px, all eight sports;
  download failure states; real Chrome downloads over HTTP and `file://`; no app console
  errors (a missing file still logs the browser's own 404) or horizontal overflow.
- **Next step:** load a file on a physical Garmin watch (not yet done); then add
  `workout_steps` to interval sessions. The updated Pages workflow has not run yet.

## Previous change: per-session execution instructions

- Moved execution instructions out of both reference datasets into per-session
  `how_to_execute` English step arrays. Spanish exact-step translations are in
  `plan_i18n_es.js` → `executionSteps` (35 unique steps). All **202 sessions** matched
  their previous workout-type/default instructions.
- Preserved all **20 original instruction sets verbatim in both languages**. Three
  unscheduled sets are retained as `session_templates`: `wo_swim_race_pace`, `wo_test`,
  `wo_race_sim`. Templates never enter the calendar or analytics; generic templates
  need no sport. All pre-existing plan data was verified unchanged.
- Today/weekly cards retain native details expansion with structured ordered steps.
  Workout help reads the selected session; generic guide entries deduplicate identical
  variants and include applicable templates. Modal language changes/back preserve the
  session id. No reference execution definitions/readers remain.
- Legacy/missing instructions are omitted with a deduplicated warning; invalid steps
  warn and are omitted. Missing Spanish uses English with a localized visible note and
  warning. Three new `plan.execution*` keys: **1059 keys per locale**.
- Validation: **35 regression checks passed**, edited-JS syntax, bilingual migration
  parity, Node core/reference/JSON checks and `git diff --check`. Chromium at desktop
  1280×844 and mobile 390×844, EN/ES: all eight sport profiles passed plan/Today card
  checks, including synthetic per-session variants, missing fields and translation
  fallback. All 20 guide instruction sets remain available with the demo plan.
  All 11 analysis tabs passed with synthetic CSV + plan; cycling-filtered instructions,
  native keyboard/emulated-touch expansion, modal Back and live language switching
  passed. Spanish mobile instructions visually inspected. No captured console/page
  errors or horizontal overflow.
- Still static, no dependencies/build/backend/deployment changes. Browser checks are ad
  hoc; public hosting, physical devices and other engines were not tested. Without a
  loaded plan, execution sections are intentionally absent. Schema details:
  [README §7](../README.md#session-execution-instructions).

## Previous change: sport-aware views

- Added the exported DOM-free `Sports` configuration for running, cycling, swimming,
  triathlon, Hyrox, strength, hiking and other. It drives activity/metric/chart/history/
  guide relevance and plan/athlete field projection. Incompatible activities are removed
  before analysis, not merely hidden after computing multisport statistics.
- Added a localized live sport selector and explicit context/ignored-data/empty messages.
  Preference ids `apa.sport` / `apa.planSport` are persisted alongside `apa.locale`;
  uploaded files remain memory-only. Declared-plan precedence and legacy triathlon
  fallback warnings are documented in [README §9](../README.md#9-sport-aware-views).
- The fictional sample now declares top-level `sport: "triathlon"` and scopes thresholds
  under `athlete.sport_data`. Existing used thresholds/targets and the existing
  `athlete.sport` alias are preserved. Legacy flat fields still normalize correctly.
- Removed the obsolete race-relevance field from both reference datasets, help/workout
  templates, dependent coach Q&A and obsolete translation labels. Generic training
  categories/phase advice replace triathlon-only guidance outside that profile.
- Added localized Hyrox/strength station prescriptions; cycling speed/cadence reference
  metrics and measured cycling/swimming KPI/history fields. No station performance
  analytics are invented. Reference totals: **104 entries / 46 metrics / 39 chart guides**.
- Added **44 EN/ES keys**, removed two obsolete labels: **1056 keys per locale**.
  **32 regression checks pass**, plus edited-JS syntax, core exports, JSON/reference
  parsing and `git diff --check`. All 32 also pass under `America/Los_Angeles`,
  `Europe/Madrid` and `Pacific/Auckland`.
- Ad hoc Chromium matrices passed for **every supported sport**, EN/ES, desktop
  1280 px and mobile 390 px: all available analysis tabs with synthetic CSV + demo plan;
  clean declared synthetic plans/Today; and visible `?view=plan` layouts. No captured
  console/page errors or horizontal overflow. Running/Hyrox exclusions include
  cycling/swimming thresholds, weekly summaries, guide categories and chart datasets.
  Sport/language reload persistence and legacy/unknown/irrelevant-field warnings passed.
  Today rest/missing states, native keyboard/emulated-touch expansion and selected-week
  preservation passed; Spanish mobile screenshot inspected. Non-running compliance omits
  running dynamics, and sport changes dismiss stale tooltips.
- No dependencies, backend, build step or deployment-file changes. Browser checks are
  ad hoc, not committed automation; public deployment, physical devices and other browser
  engines were not verified. See the [handover](AI_HANDOVER.md) for limitations/next steps.

## Previous change: Today's training

- Added a non-sticky, localized Today card immediately below the header in both interfaces.
  It shows every matching session and expands full workout details in place; today's
  weekly workout group has highlighted borders and `aria-current="date"`.
- Local calendar-date matching is independent of the analysis reference date or browsed
  week. Explicit rest, missing sessions and weekly-only/undated plans have distinct states.
  Plans without dated weeks now retain the Today entry point without a season explorer.
  Rules and supported rest labels: [README §7](../README.md#7-training-plan-view-virtual-coach).
- Seven new `today.*` keys; catalogue parity is now 1014 keys per language.
- Validation (2026-12-30): edited-JS syntax, core exports/reference-data smoke checks,
  `git diff --check` and **26 regression checks passed**, also under
  `America/Los_Angeles`, `Europe/Madrid` and `Pacific/Auckland`.
- Ad hoc Chromium browser checks passed at desktop 1280×900/844 and mobile 390×844:
  EN/ES current-date selection, keyboard expansion, emulated touch expansion, rest,
  missing, weekly-only, undated and multiple-session plans; language switching/reload
  persistence; all 11 analysis tabs with synthetic CSV + plan and CSV-only analysis.
  No horizontal overflow or captured console/page errors. Focus refresh after a simulated
  date rollover passed. Spanish mobile card screenshot visually inspected.
- Static HTTP auto-load and `?view=plan` / `?view=analysis` verified; `file://` manual
  plan upload also verified. No build/dependencies/assets/deployment changes required.
  Public hosting, physical mobile devices and non-Chromium browsers were not re-tested.
  Browser checks remain ad hoc, not committed automation.

## Current repository state

- Branch: `main` and `gh-pages` (rewritten history; existing old clones must be re-cloned).
- Remote: `origin` → `git@github.com:JaviJacal/athlete-dashboard.git` (SSH push works from
  this environment, GitHub API has no valid token).
- History note: the original `training_plan.json` and its README athlete values were removed
  from all commits with `git filter-repo` on 2026-12-29; a new fictional demo plan
  ("Demo Athlete") is committed instead.
- No `package.json`, browser automation or CI checks. A headless Node regression suite
  exists under `tests/`. GitHub Pages deployment workflow is in `.github/workflows/pages.yml`.
- Deployment status: **prepared, not yet live** — GitHub Pages is not enabled for the repo
  (live URL returns 404) and no authenticated hosting CLI/token is available (`gh` absent;
  GitHub HTTPS credentials invalid; Firebase token expired; no Netlify/Vercel/Cloudflare
  auth).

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
7. **Static deployment readiness** (current session):
   - Root HTTP URL now opens the Training Plan view by default and auto-loads
     `training_plan.json`; `?view=analysis` keeps the full Garmin interface; `?view=plan`
     forces plan-only. Links updated accordingly.
   - Added relative-path `favicon.svg` (fixes 404 console error).
   - Added `.github/workflows/pages.yml` to deploy the static files to GitHub Pages.
   - Pushed `main` and `gh-pages` branches to origin.
   - Local Chrome (headless, desktop 1280×900 + mobile 390×844, root and subpath
     `/athlete-dashboard/`) verified: plan renders (Base 1 through Taper, 46 canvases),
     Chart.js loads, no console/network errors, no horizontal overflow.
8. **Fictional demo plan + history cleanup** (current session):
   - Rewrote all commits with `git filter-repo` to remove `training_plan.json` and scrub
     the old named athlete/HR values from README history; pruned old local objects.
   - Generated a schema-compatible 19-week fictional IRONMAN 70.3 plan for "Demo Athlete"
     (202 workouts, phases Base 1–Taper, race target 5:48:00).
   - Updated `tests/regression.js` expectations for the demo plan's indoor speed (30) and
     recovery target (34), and updated the README plan example.
   - Force-pushed rewritten `main` and `gh-pages` to origin.
9. **Full English/Spanish localization** (current session):
   - Added `locales.js` (`window.APP_LOCALES`, 1007 `en` + 1007 `es` keys, parity verified),
     `metrics_reference_es.js` (Spanish overlay for 102 metrics, 39 chart guides, 10
     categories, 5 phase profiles, 9 objectives, 3 training models, race/recovery info,
     localized acronym labels) and `plan_i18n_es.js` (overlay for demo plan phases, phase
     objectives, 95 workout titles, 16 notes, 17 workout types, 8 race-target keys, gender).
   - Added `I18N` to the DOM-free core (locale init/persistence via `localStorage`
     `apa.locale`, `t`, `plural`, `num`, `localeTag`, plan/reference overlay helpers, status/
     te/intensity/band/level label helpers). `U.fmt*` uses `Intl.NumberFormat`/
     `Intl.DateTimeFormat` (`en-US`/`es-ES`).
   - Wired all hardcoded UI, Help, PlanView, chart, tooltip, empty-state, error, history and
     dynamic insight/section strings through the locale catalogue; added visible top-bar
     language selector (`#langSelect`), static `data-i18n*` DOM pass, live `UI.setLocale`
     with re-analysis of loaded CSV/plan and state/scroll preservation; added responsive
     `.lang-wrap` styles and fixed mobile week-select overflow.
   - Added 7 regression checks (now 24 total): catalogue parity/no-empty, all literal/static
     keys exist, placeholder parity, locale number/date/plural/interpolation, plan overlay
     coverage, reference overlay coverage, localized Spanish/English engine output.
   - Updated `.github/workflows/pages.yml` artifact to include `locales.js`,
     `metrics_reference_es.js` and `plan_i18n_es.js`; documented i18n in README §8,
     AGENTS.md and docs.

## Work in progress

- **Deployment blocked pending manual GitHub Pages enablement** (or another host auth).
  See "Immediate next implementation step" and [AI_HANDOVER.md](AI_HANDOVER.md).

## Immediate next implementation step

**Enable hosting so the prepared site goes live** (manual, no secrets in chat/repo):

1. In GitHub repo Settings → Pages → Build and deployment:
   - Source: **GitHub Actions** (runs `.github/workflows/pages.yml` from `main`), or
   - Source: Deploy from a branch → `gh-pages` → `/ (root)`.
   - Expected URL: `https://javijacal.github.io/athlete-dashboard/`.
   - If Pages is unavailable on the repository plan, make the repo public (the demo plan is
     fictional) or use Netlify/Vercel/Cloudflare Pages manual upload of the static files.
2. After Pages is enabled, re-run the workflow (or push any commit) and verify the live URL
   on desktop and mobile.
3. Optional next product step: ask the maintainer for the next feature/backlog item
   (`UNKNOWN:` none recorded in repo) or add browser automation/CI for `tests/regression.js`.

## Blockers

- **Deployment authentication:** GitHub Pages is not enabled and cannot be enabled without a
  valid GitHub API token/repo admin UI; Git Credential Manager's HTTPS GitHub credential is
  invalid (`Bad credentials`), `gh` is not installed, Firebase CLI's stored token is expired
  (401), and no Netlify/Vercel/Cloudflare tokens or CLI logins exist. Manual hosting
  enablement is required (see above).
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
- **FTP in Training Plan journey:** uses plan targets, not an FTP estimate from average
  ride power. A supplied athlete FTP is shown separately in the relevant profile.
- **Sport scope limits:** station fields are prescriptions, not station analytics.
  Unknown aggregate-only multisport splits are unavailable after narrowing. Authored
  plan text/event names are preserved rather than rewritten for a selected view.
- **No browser automation / CI:** headless core regression exists (`tests/regression.js`),
  but UI rendering and interactions are still verified manually. The English/Spanish browser
  checks below were run ad hoc (headless Chrome + CDP), not committed as automation.
- **Locale coverage:** English base content and plan schema stay unchanged; Spanish is a
  display overlay. New plan strings must be added to `plan_i18n_es.js` (untracked plan
  strings fall back to English). Intentionally untranslated technical terms/brands are
  listed in README §8. `file://` blocks auto-fetch as before, so plan upload remains manual
  there; only locale/sport preference ids are persisted (`localStorage`).
- `UNKNOWN:` supported browser matrix beyond "a modern browser" (manual checks mentioned
  desktop and ~390 px mobile width).
- `UNKNOWN:` deployment/hosting target (repo is currently usable as static files).

## Validation status

Historical validation (2026-12-29); current results are recorded in "Latest change" above:

- `node --version` → v22.18.0.
- `node --check script.js`, `node --check metrics_reference.js`,
  `node --check metrics_reference_es.js`, `node --check locales.js`,
  `node --check plan_i18n_es.js`, `node --check tests/regression.js` → pass.
- `node -e "require('./script.js')"` → core API exports keys:
  `CONFIG,U,CSV,Garmin,Plan,Metrics,LoadModel,Readiness,Compare,Insights,Engine,Score,I18N,Help,PlanView`.
- `metrics_reference.js` evaluated in a VM → `window.METRICS_REFERENCE` exposes:
  `version,categories,metrics,charts,ui_help,phase_keywords,phases,recovery_week_info,race_info,training_models,objectives,workout_types,sport_defaults`
  (102 entries: 44 metrics, 24 concepts, 9 scores, 5 objectives, 20 workout types; 39 charts).
- `node tests/regression.js` → **24 checks passed** (the original 17 core checks plus 7 i18n
  checks: `en`/`es` catalogue parity/no-empty values, all static/literal keys exist,
  placeholder parity, locale number/date/plural/interpolation, plan overlay completeness,
  reference overlay completeness, and localized Spanish/English engine output).
- Headless Chrome local verification (Python static server, 2026-12-29):
  - Desktop 1280×900 at `/`: plan-only view, Training Plan autoloads `training_plan.json`,
    phases Base 1–Taper present, 46 canvases rendered, Chart.js loaded, no overflow, no
    console/network errors.
  - Mobile 390×844 at `/`: same content rendered, no horizontal overflow
    (`scrollWidth = innerWidth = 390`), no console/network errors; screenshot inspected and
    readable.
  - Desktop 1280×900 at `/?view=analysis`: full upload/analysis interface shown, no errors.
  - Subpath `/athlete-dashboard/` (both desktop/mobile): all assets and plan fetch work, no
    console/network errors.
- Re-verified after adding the fictional demo plan (Chrome headless, 2026-12-29):
  desktop 1280×900 and mobile 390×844 at `/` render plan-only mode with Base 1–Taper,
  46 canvases, no overflow and no console/network errors; `/?view=analysis` renders the
  upload/analysis interface without errors.
- History check after rewrite: `git log --all -- training_plan.json` is empty before the new
  demo-plan commit, and no old athlete name/HR values remain in reachable history. The
  GitHub repository was deleted and recreated on 2026-12-29 and the rewritten `main` and
  `gh-pages` pushed; the old commit is no longer fetchable by SHA from the new remote.
- Public deployment NOT verified: `https://javijacal.github.io/athlete-dashboard/` returns
  404 because Pages is not enabled in repository settings.
- Headless Chrome (CDP) English/Spanish verification, 2026-12-29 (local static HTTP server):
  - Desktop 1280×900 root plan-only: EN and ES render; auto-loaded JSON shows Demo Athlete;
    live switch EN→ES updates title/HTML lang (`es`), Training Plan content, week explorer,
    workout cards and charts; selected week preserved, scroll restored, `localStorage`
    `apa.locale = es`; reload stays Spanish; switching back restores English. No console/page
    errors, no failed requests, no raw translation keys/undefined/NaN, no overflow.
  - Desktop `?view=analysis` with synthetic CSV + auto plan: all 11 tabs render; EN→ES
    re-runs analysis, preserves active tab/plan/week, localizes KPIs, insights, sections,
    Plan vs Actual, history columns, guide and help modal; ES tab leak scan clean; no errors.
  - Mobile 390×844: root plan-only EN/ES and `?view=analysis` all 11 tabs in ES render with no
    horizontal overflow (`scrollWidth = visualViewport width = 390`), language selector
    visible, no console/page/network errors. Guide modal ES content verified (Spanish
    heading/body; no English modal headings).
  - Not verified live on the deployed GitHub Pages URL (Pages still not enabled).

## Next steps

- Follow [AI_HANDOVER.md](AI_HANDOVER.md) "Next actions".
- Keep this file updated after each meaningful implementation or validation session.
