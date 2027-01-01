# AI Handover

This file is the fast context-transfer note for the next AI session/provider.
Pair it with [AGENTS.md](../AGENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md) and
[DEVELOPMENT_STATE.md](DEVELOPMENT_STATE.md).

## Session context (as of 2026-12-30)

- Session 1: created continuity docs (`AGENTS.md`, `docs/*.md`). No application code changed.
- Session 2 (same date): added zero-dependency headless regression harness
  (`tests/regression.js`) with synthetic fixture
  (`tests/fixtures/sample_activities.csv`), and reconciled `README.md` count drift.
- Session 3 (same date): deployment preparation. Root HTTP URL now opens the Training Plan
  view by default; `?view=analysis` is the full dashboard. Added `favicon.svg` and
  `.github/workflows/pages.yml`; pushed `main` and `gh-pages` to origin. Verified locally
  with headless Chrome desktop/mobile/subpath with no console errors.
- Session 4 (same date): removed the original `training_plan.json` from every commit in
  history with `git filter-repo` (old README athlete values also scrubbed), replaced it
  with a newly generated fictional demo plan ("Demo Athlete"), and force-pushed rewritten
  `main` and `gh-pages`. Existing clones must be re-cloned.
- Session 5 (same date): added full English/Spanish localization: `locales.js` (1007 keys
  per locale), `metrics_reference_es.js`, `plan_i18n_es.js`; `I18N` core engine; language
  selector with browser-language default, `localStorage` persistence and live switching;
  locale number/date formatting; localized all UI/Help/PlanView/dynamic insights/errors/charts;
  updated workflow artifact and docs; regression suite now 24 checks. Headless Chrome
  desktop/mobile EN/ES verification passed with no overflow/console errors.
- Session 6 (2026-12-30): added a non-sticky Today card below the header, visible across
  tabs with all local-date sessions, compact localized summaries and native details
  expansion reusing full workout cards. Explicit rest is distinguished from missing or
  undated sessions; weekly-only plans never imply a daily prescription. Plans without
  dated weeks can show Today while hiding the season explorer. Added weekly-list
  highlighting/`aria-current`, date-change refresh and seven EN/ES keys (1014 total each).
  See [README §7](../README.md#7-training-plan-view-virtual-coach) for scheduling/rest rules.
  **26 regressions pass** in three timezones; edited-JS syntax/core/data checks pass.
  Ad hoc Chromium desktop/mobile EN/ES tests passed for current day, keyboard and
  emulated touch expansion, all edge states, locale reload persistence, all analysis
  tabs with synthetic CSV + plan and CSV-only. No captured console/page errors or
  overflow. Simulated date rollover on focus passed; Spanish mobile screenshot inspected.
  Static HTTP and file-upload paths verified; no deployment/build changes. Not verified
  on physical devices, other browser engines or public hosting.
- Session 7 (2026-12-30): added sport-aware filtering through exported `Sports`
  configuration, live/persisted sport selection, scoped athlete thresholds and top-level
  plan `sport`. Eight profiles cover running/cycling/swimming/triathlon/Hyrox/strength/
  hiking/other. Legacy plans warn and fall back to triathlon; irrelevant supplied fields
  are ignored and noted. Removed the obsolete race-relevance property from all reference
  data/templates/labels. Added station prescriptions and cycling/swimming measured KPI/
  history exposure. **32 regressions pass**; reference totals 104 entries/46 metrics;
  **1056 EN/ES keys** (44 added, two obsolete labels removed). Sport matrices passed in
  Chromium at 1280/390 px in EN/ES for analysis tabs, declared plans/Today and visible
  plan-only layouts; no captured console/page errors or overflow. Same-plan sport/locale
  reload persistence, selected-week preservation and fallback/ignored-data warnings
  verified. Today rest/missing states and native keyboard/emulated-touch expansion pass;
  Spanish mobile screenshot inspected. All 32 regressions also pass in Los Angeles,
  Madrid and Auckland timezones. Non-running compliance omits running dynamics, and
  context refresh dismisses stale tooltips.
- Session 8 (2026-12-30): moved all execution text from both reference datasets into plan
  session `how_to_execute` arrays plus `plan_i18n_es.js.executionSteps`. Approved approach:
  English in JSON, Spanish in the existing exact-string overlay; unmatched definitions
  preserved as unscheduled templates, not invented calendar workouts. All 202 sessions
  matched; all 20 EN/ES paragraphs verified verbatim by joining steps. Three orphan sets:
  `wo_swim_race_pace`, `wo_test`, `wo_race_sim`. All other plan data is unchanged.
  Shared cards/Today/help render plan steps; help retains initiating session context.
  Legacy/invalid data warns and omits instructions; missing Spanish keeps English with
  an explicit localized note. **35 regressions pass / 1059 locale keys**. Chromium
  1280/390 px EN/ES checks passed across all eight sport views, synthetic missing/
  translated/untranslated variants, all 20 guide instruction sets, and all 11 analysis
  tabs with CSV + plan. Native keyboard/emulated-touch expansion, modal Back and
  live-language context passed; Spanish mobile instructions visually inspected.
  No captured console/page errors or overflow. Static deployment files unchanged.
- Project is a static client-side dashboard. No backend/build/CI; Node is only used for
  checks (Node v22.18.0 was available).
- **Deployment is blocked:** GitHub Pages is not enabled on the private repo and no valid
  hosting API token/CLI login is available in the environment. No live URL yet.

## Latest session: Garmin FIT export

- Details: [README §10](../README.md#10-garmin-fit-workout-export) and
  [DEVELOPMENT_STATE.md](DEVELOPMENT_STATE.md).
- User decisions: use explicit `workout_steps` when present, otherwise one summary step (no
  invented intervals); generate EN and ES variants, download follows the active language.
- Commands: `npm ci`, `npm run export:fit`, `npm test`. Re-export after editing the plan or
  translations, and commit `assets/fit/`.
- Not verified: physical watch import, third-party FIT viewer, Pages run, physical phones,
  non-Chromium browsers.

## Decisions made

- Kept documentation to four files: root `AGENTS.md` plus `docs/ARCHITECTURE.md`,
  `docs/DEVELOPMENT_STATE.md`, `docs/AI_HANDOVER.md`; `README.md` remains authoritative for
  formats/formulas and is linked rather than duplicated.
- Regression harness uses only Node built-ins (`assert/strict`, `fs`, `path`) and requires
  `../script.js` via its existing `module.exports` core; no test framework or npm install.
- Fixture is fully synthetic and deterministic (fixed `now = 2026-11-15 23:59` local),
  covering run/bike/swim/strength, indoor bike with no distance, pool swim in metres,
  missing HR, Garmin load vs TSS vs hrTSS, running dynamics, and a Spanish/semicolon CSV
  variant in-script.
- Fixed README counts to measured values: 11 tabs and 102 reference entries + 39 chart
  guides; added tests files and `node tests/regression.js` to README.
- Root static deployment behavior: over `http(s)`, no view param opens plan-only mode and
  auto-loads `training_plan.json`; `?view=analysis` keeps full dashboard; file:// keeps
  analysis default. Used relative asset paths everywhere; added SVG favicon.
- Pages workflow artifact contains only static site files (`index.html`, `styles.css`,
  `script.js`, `locales.js`, `metrics_reference.js`, `metrics_reference_es.js`,
  `plan_i18n_es.js`, `training_plan.json`, `favicon.svg`), not tests/docs.
- Localization architecture: English base data/schema stays unchanged; UI strings live in
  `locales.js` (identical `en`/`es` keys, `{placeholder}` templates, plural bases); Spanish
  Knowledge Center and plan text are display-only overlays merged by id/key. Internal
  matching keys (phase/workout types, metric ids, tags) stay English. Only locale/sport
  preference ids are persisted (`apa.locale`, `apa.sport`, `apa.planSport`); uploaded
  files never leave memory.
- Today uses `Plan.todaySchedule` (DOM-free) rather than the analytics reference date.
  Native `<details>/<summary>` gives one-action access without scrolling or sticky
  overlays. Missing days are not inferred rest days; no weekday fallback is invented.
  The season view still requires dated weeks, but that no longer blocks loading a plan
  for the independent Today card. Date changes refresh within a minute or on focus/return.
- `Sports.rules` is the relevance source of truth; unlisted ids are common. Add new
  sport-specific metric/chart/field ids there. `Plan.normalize(json, sportOverride)`
  projects without mutating raw JSON; `Engine` filters compatible CSV activities first.
  Narrowed weekly aggregates are recomputed from detailed compatible sessions, or left
  unavailable when the split cannot be inferred. No station-specific analytics are added.
- Auto-loaded plans honor a saved view only when its saved declared sport matches;
  manual uploads start in the declared sport. Plan sport precedence is top-level
  `sport`, then legacy `athlete.sport`, then triathlon with a warning. The sample's
  existing `athlete.sport` alias and common `lthr.default` fallback remain intentionally.
  See [README §9](../README.md#9-sport-aware-views) for the schema/profile table.
- Added keys: `sport.select/context/filteredPlan/ignored/noMetrics/noActivities/missing/
  unknown/ignoredWarning`, `sport.generalMetrics`, `sport.distance/ftp/css/power/
  normalizedPower/speed/speedMetric/cyclingCadence/rpm/swolf/strokeRate`,
  `sport.station/sets/reps/weightKg/distanceM/phasePurpose/phaseFatigue`,
  eight `sportProfile.*` keys and eight `station.*` keys. All have matching EN/ES
  placeholders. Custom authored plan text retains the existing exact-overlay fallback.
- Execution ownership: plan `planned_workouts[]` / legacy `workouts[]` own
  `how_to_execute: string[]`; normalized `howToExecute` survives sport projection.
  Optional `session_templates[]` use the same schema without a date; generic templates
  omit sport. They preserve unscheduled guide content, never supply automatic legacy
  session defaults, and never enter analytics. Three new UI keys:
  `plan.executionMissing`, `plan.executionInvalid`, `plan.executionFallback`.
  Add every new English execution step to the Spanish `executionSteps` overlay.
  See [README §7](../README.md#session-execution-instructions).
- Recorded unverified/absent items as `TODO:` / `UNKNOWN:` rather than guessing.

## Assumptions

- `README.md` formulas and schema are the intended source of truth unless code disagrees;
  code behavior is authoritative where drift was noticed.
- Manual browser validation described in commit messages is trusted as historical evidence,
  but was not re-run in this session (no real/sample browser CSV run).
- The project should stay zero-dependency/static unless asked otherwise.

## Open questions

- `TODO:` What is the intended next product feature or bug fix? No roadmap/backlog is
  recorded in the repo.
- `TODO:` Should CI (e.g. GitHub Actions) run `node tests/regression.js`? No CI exists.
- `UNKNOWN:` Supported browser matrix / minimum browser versions.
- `TODO:` **Enable hosting** — GitHub Pages is prepared but not enabled; user must choose
  Settings → Pages → Source GitHub Actions (or `gh-pages` branch root). If repo plan lacks
  Pages, make repo public or deploy the static files manually to Netlify/Vercel/Cloudflare.
- `TODO:` Is offline Chart.js bundling desired, or is the CDN acceptable?
- `TODO:` Should UI/browser automation tests be added later? Current suite covers the
  headless analysis core (including i18n catalogue/overlay/engine checks) only.
- `TODO:` Consider committing a browser smoke script or CI step for EN/ES desktop/mobile
  checks; the current EN/ES browser verification was run ad hoc with headless Chrome/CDP.
- `TODO:` Any external/custom plan strings not present in the demo plan will fall back to
  English; extend `plan_i18n_es.js` if new plan content is added.

## Relevant files

- Application:
  - `index.html` — markup, language/sport selectors, scripts, sport-filtered tabs, Chart.js CDN.
  - `script.js` — all logic; includes `I18N`/`Sports` core, localized Help/PlanView/UI; exports at bottom.
  - `locales.js` — data-only EN/ES translation catalogue (1059 keys each).
  - `metrics_reference.js` — data-only English reference content (`window.METRICS_REFERENCE`).
  - `metrics_reference_es.js` — data-only Spanish reference overlay.
  - `plan_i18n_es.js` — data-only Spanish plan-content overlay.
  - `styles.css` — theme, responsive, language selector, `.plan-only`, print.
  - `training_plan.json` — fictional demo plan / schema example ("Demo Athlete").
  - `favicon.svg` — relative-path site icon.
- Deployment:
  - `.github/workflows/pages.yml` — GitHub Pages artifact/deploy workflow.
  - Remote branches `main` and `gh-pages` (both pushed to origin).
- Tests:
  - `tests/regression.js` — zero-dependency headless regression checks (35 checks, incl. i18n/sport/Today/execution).
  - `tests/fixtures/sample_activities.csv` — synthetic non-sensitive fixture.
- Documentation:
  - `README.md` — formats, metrics formulas, extension points, security.
  - `AGENTS.md` — mandatory contributor/AI rules and checks.
  - `docs/ARCHITECTURE.md` — components, data flow, decisions, invariants.
  - `docs/DEVELOPMENT_STATE.md` — done/WIP/next/blockers/validation.
  - `docs/AI_HANDOVER.md` — this file.

## Useful commands

```powershell
git status --short
git log --oneline -10

node --check script.js
node --check metrics_reference.js
node --check metrics_reference_es.js
node --check locales.js
node --check plan_i18n_es.js
node --check tests/regression.js
node tests/regression.js
node -e "const A=require('./script.js'); console.log(Object.keys(A).join(','))"

# Optional local server for HTTP-only behaviors (plan auto-load)
# e.g. python -m http.server 8000   (if Python is installed)
```

Open `index.html` (analysis interface) and `index.html?view=plan` (plan-only interface).
There is no build command; the regression command above requires only Node built-ins.

## Warnings

- Do not add backend/network uploads or store user data; local-only privacy is an invariant.
- Escape all CSV/JSON-derived text with `U.esc` before inserting into DOM.
- Keep `metrics_reference.js` data-only, and keep the analysis core (`CONFIG`…`Engine`)
  DOM-free and exported for Node.
- Don't break optional plan schema compatibility (`season_plan` + `weekly_progression` +
  `target_metrics` must keep working) or `file://` usage.
- Never commit real athlete CSVs, credentials or sensitive data.
- Keep `tests/fixtures/sample_activities.csv` synthetic and non-sensitive.
- Chart.js comes from CDN; offline environments show charts unavailable unless localized.
- Do not attempt to print or commit credentials. GitHub SSH push works (`origin main`), but
  HTTPS GitHub credential stored locally is invalid and Firebase login token is expired.
- If changing static files, update/retire the `gh-pages` branch (or rely on the GitHub
  Actions workflow, which deploys from `main` once Pages is enabled).
- The old athlete plan was purged from history on 2026-12-29. After a force-push GitHub still
  served the old commit by SHA, so the GitHub repository was deleted and recreated and the
  rewritten history was force-pushed to it (`4832a13`); the old commit is no longer fetchable
  (`upload-pack: not our ref`). Do not re-introduce real athlete data or old commit SHAs.
- After the history rewrite/recreated remote, any old clone must be re-cloned before
  committing.

## Next actions for the next AI partner

1. Ask the maintainer to enable GitHub Pages (Settings → Pages → Source: GitHub Actions, or
   deploy from `gh-pages` branch root). If unavailable on the repo plan, deploy the nine
   static files (`index.html`, `styles.css`, `script.js`, `locales.js`,
   `metrics_reference.js`, `metrics_reference_es.js`, `plan_i18n_es.js`,
   `training_plan.json`, `favicon.svg`) via Netlify/Vercel/Cloudflare manual upload.
2. Verify `https://javijacal.github.io/athlete-dashboard/` on desktop and mobile after
   deployment (root should render Training Plan; `?view=analysis` should show upload UI).
3. Read `AGENTS.md` and `docs/ARCHITECTURE.md` before further edits; after changes run
   syntax checks + `node tests/regression.js` + manual browser checks, and update
   `README.md`, `DEVELOPMENT_STATE.md` and `AI_HANDOVER.md`.
