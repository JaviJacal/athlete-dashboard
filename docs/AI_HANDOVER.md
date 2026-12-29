# AI Handover

This file is the fast context-transfer note for the next AI session/provider.
Pair it with [AGENTS.md](../AGENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md) and
[DEVELOPMENT_STATE.md](DEVELOPMENT_STATE.md).

## Session context (as of 2026-12-29)

- Session 1: created continuity docs (`AGENTS.md`, `docs/*.md`). No application code changed.
- Session 2 (same date): added zero-dependency headless regression harness
  (`tests/regression.js`) with synthetic fixture
  (`tests/fixtures/sample_activities.csv`), and reconciled `README.md` count drift.
  No `script.js`/`index.html`/`styles.css`/`metrics_reference.js`/`training_plan.json`
  changes.
- Repo started at branch `main`, clean tree, commit `6c25ae3`. Current changes are
  uncommitted until the maintainer commits them.
- Project is a static client-side dashboard. No backend/build/CI; Node is only used for
  checks (Node v22.18.0 was available).
- Latest feature before this work: Training Plan virtual coach view (`?view=plan`) and
  Athlete Knowledge Center.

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
- `UNKNOWN:` Deployment target (local `file://`, static hosting, GitHub Pages, etc.).
- `TODO:` Is offline Chart.js bundling desired, or is the CDN acceptable?
- `TODO:` Should UI/browser automation tests be added later? Current suite covers the
  headless analysis core only.

## Relevant files

- Application:
  - `index.html` — markup, scripts, tab list (11 tabs), Chart.js CDN.
  - `script.js` — all logic; core layers at top, UI/Help/PlanView lower; exports at bottom.
  - `metrics_reference.js` — data-only reference content (`window.METRICS_REFERENCE`).
  - `styles.css` — theme, responsive, `.plan-only`, print.
  - `training_plan.json` — sample plan / schema example.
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
- `script.js` remains unchanged by the session's test/README work; avoid unnecessary edits
  to it when touching only docs/tests.

## Next actions for the next AI partner

1. Read `AGENTS.md` and `docs/ARCHITECTURE.md` before editing.
2. Confirm with the user whether to:
   - add CI running `node tests/regression.js`,
   - extend regression coverage for any newly modified core rules, or
   - implement a new feature/backlog item (not recorded in repo).
3. After changes: run syntax checks, `node tests/regression.js`, do manual desktop + ~390 px
   browser verification (CSV-only, CSV+plan, `?view=plan`), and update `README.md`,
   `DEVELOPMENT_STATE.md` and `AI_HANDOVER.md`.
