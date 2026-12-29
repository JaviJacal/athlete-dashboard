# AI Handover

This file is the fast context-transfer note for the next AI session/provider.
Pair it with [AGENTS.md](../AGENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md) and
[DEVELOPMENT_STATE.md](DEVELOPMENT_STATE.md).

## Session context (as of 2026-12-29)

- Task: create/update continuity documentation (`AGENTS.md`, `docs/*.md`).
- No application code was changed.
- Repo state at start: branch `main`, clean tree, commit `6c25ae3`.
- Existing docs before this pass: only `README.md` (detailed, user-facing, ~323 lines).
- Project is a static client-side dashboard: `index.html`, `styles.css`, `script.js`,
  `metrics_reference.js`, `training_plan.json`. No backend/build/tests/dependencies.
- Latest feature completed: Training Plan virtual coach view (`?view=plan`), knowledge
  center before it.

## Decisions made in this documentation pass

- Kept documentation to four files: root `AGENTS.md` plus `docs/ARCHITECTURE.md`,
  `docs/DEVELOPMENT_STATE.md`, `docs/AI_HANDOVER.md`.
- Did **not** add extra docs: `README.md` already documents CSV/plan formats, metric
  formulas and extension points in depth, so new docs link to it instead of duplicating.
- Recorded unverified/absent items as `TODO:` / `UNKNOWN:` rather than guessing.
- Avoided copying personal data or sensitive values; the sample plan's demo athlete name is
  not repeated in docs.

## Assumptions

- `README.md` formulas and schema are the intended source of truth unless code disagrees;
  code behavior is authoritative where drift was noticed.
- Manual browser validation described in commit messages is trusted as historical evidence,
  but was not re-run in this documentation-only pass (no sample CSV available).
- The project is intended to stay zero-dependency/static unless the user asks otherwise.

## Open questions

- `TODO:` What is the intended next feature or bug fix? No roadmap/backlog is recorded.
- `TODO:` Should automated tests / CI be introduced? If yes, which runner (Node built-in
  test runner vs other)? A non-sensitive CSV fixture would be needed.
- `UNKNOWN:` Supported browser matrix / minimum browser versions.
- `UNKNOWN:` Deployment target (local `file://`, static hosting, GitHub Pages, etc.).
- `TODO:` Should `README.md` counts be corrected ("9 tabs", "about 74 metric entries") and
  should a sample CSV be committed? Confirm before editing user-facing docs/fixtures.
- `TODO:` Is offline Chart.js bundling desired, or is the CDN acceptable?

## Relevant files

- Application:
  - `index.html` — markup, scripts, tab list (11 tabs), Chart.js CDN.
  - `script.js` — all logic; core layers at top, UI/Help/PlanView lower; exports at bottom.
  - `metrics_reference.js` — data-only reference content (`window.METRICS_REFERENCE`).
  - `styles.css` — theme, responsive, `.plan-only`, print.
  - `training_plan.json` — sample plan / schema example.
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
- README has minor drift (tab count, reference entry count); verify against files before
  relying on counts.
- Chart.js comes from CDN; offline environments show charts unavailable unless localized.

## Next actions for the next AI partner

1. Read `AGENTS.md` and `docs/ARCHITECTURE.md` before editing.
2. Confirm with the user whether the priority is:
   - adding a headless test harness + non-sensitive sample CSV fixture (recommended for
     regression safety), or
   - reconciling README drift, or
   - a new feature/backlog item (not recorded in repo).
3. After changes: run syntax/smoke checks, do manual desktop + ~390 px browser verification
   (CSV-only, CSV+plan, `?view=plan`), and update `README.md`, `DEVELOPMENT_STATE.md` and
   `AI_HANDOVER.md`.
