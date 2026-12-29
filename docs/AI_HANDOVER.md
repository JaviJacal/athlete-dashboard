# AI Handover

This file is the fast context-transfer note for the next AI session/provider.
Pair it with [AGENTS.md](../AGENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md) and
[DEVELOPMENT_STATE.md](DEVELOPMENT_STATE.md).

## Session context (as of 2026-12-29)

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
- Project is a static client-side dashboard. No backend/build/CI; Node is only used for
  checks (Node v22.18.0 was available).
- **Deployment is blocked:** GitHub Pages is not enabled on the private repo and no valid
  hosting API token/CLI login is available in the environment. No live URL yet.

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
  `script.js`, `metrics_reference.js`, `training_plan.json`, `favicon.svg`), not tests/docs.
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
  headless analysis core only.

## Relevant files

- Application:
  - `index.html` — markup, scripts, tab list (11 tabs), Chart.js CDN.
  - `script.js` — all logic; core layers at top, UI/Help/PlanView lower; exports at bottom.
  - `metrics_reference.js` — data-only reference content (`window.METRICS_REFERENCE`).
  - `styles.css` — theme, responsive, `.plan-only`, print.
  - `training_plan.json` — fictional demo plan / schema example ("Demo Athlete").
  - `favicon.svg` — relative-path site icon.
- Deployment:
  - `.github/workflows/pages.yml` — GitHub Pages artifact/deploy workflow.
  - Remote branches `main` and `gh-pages` (both pushed to origin).
- Tests:
  - `tests/regression.js` — zero-dependency headless regression checks (17 checks).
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
node --check tests/regression.js
node tests/regression.js
node -e "const A=require('./script.js'); console.log(Object.keys(A).join(','))"

# Optional local server for HTTP-only behaviors (plan auto-load)
# e.g. python -m http.server 8000   (if Python is installed)
```

Open `index.html` (analysis interface) and `index.html?view=plan` (plan-only interface).
There is no test/build command.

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
- The pre-rewrite athlete plan was purged from reachable history on 2026-12-29, but GitHub
  still serves the old commit by SHA after a force-push (`git fetch origin <old-sha>`
  succeeded). Before making the repository public, delete and recreate it from the rewritten
  local clone, or ask GitHub Support to purge the old commit/objects. Do not re-introduce real
  athlete data or old commit SHAs.
- After the force-push history rewrite, any old clone must be re-cloned before committing.

## Next actions for the next AI partner

1. Ask the maintainer to enable GitHub Pages (Settings → Pages → Source: GitHub Actions, or
   deploy from `gh-pages` branch root). If unavailable on the repo plan, deploy the six
   static files (`index.html`, `styles.css`, `script.js`, `metrics_reference.js`,
   `training_plan.json`, `favicon.svg`) via Netlify/Vercel/Cloudflare manual upload.
2. Verify `https://javijacal.github.io/athlete-dashboard/` on desktop and mobile after
   deployment (root should render Training Plan; `?view=analysis` should show upload UI).
3. Read `AGENTS.md` and `docs/ARCHITECTURE.md` before further edits; after changes run
   syntax checks + `node tests/regression.js` + manual browser checks, and update
   `README.md`, `DEVELOPMENT_STATE.md` and `AI_HANDOVER.md`.
