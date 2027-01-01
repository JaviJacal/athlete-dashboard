# Athlete Performance Analyzer

A browser-based dashboard for coaches. It compares a **Garmin Connect CSV export** against a **personalised training plan (JSON)**. Everything runs locally in the browser. There's no backend and nothing is uploaded.

| File | Purpose |
|------|---------|
| `index.html` | Dashboard layout (11 tabs, including Training Plan and Athlete Guide) |
| `styles.css` | Responsive dark theme |
| `script.js` | Analysis engine + Chart.js rendering + help system + locale engine (modular, documented) |
| `locales.js` | Single translation catalogue (`window.APP_LOCALES`) with identical `en` / `es` keys and `{placeholder}` templates (data only) |
| `metrics_reference.js` | Athlete Knowledge Center content: metrics, concepts and chart guides (English base, data only) |
| `metrics_reference_es.js` | Spanish display overlay for `metrics_reference.js` (data only, keyed by metric/chart/phase/objective/model id) |
| `plan_i18n_es.js` | Spanish display overlay for training-plan content (titles, notes, phases, workout types, race targets) |
| `training_plan.json` | Fictional demo plan for a fictional IRONMAN 70.3 athlete ("Demo Athlete") |
| `favicon.svg` | Site icon |
| `tests/regression.js` | Zero-dependency headless regression checks for the analysis core |
| `tools/export-fit.mjs` | Build-time [Garmin FIT export](#10-garmin-fit-workout-export) |
| `assets/fit/` | Generated workouts and manifests (do not edit) |
| `tests/fit-export.mjs` | FIT export and download tests (needs `npm ci`) |
| `tests/fixtures/sample_activities.csv` | Synthetic, non-sensitive Garmin-format fixture used by the regression checks |

## Quick start

1. Open `index.html` in a modern browser. Double-clicking it works. Chart.js loads from the jsDelivr CDN.
2. Drop the Garmin CSV (Garmin Connect → Activities → **Export CSV**) into the first zone.
3. Optionally drop a training plan JSON into the second zone.
4. Click **Analyze performance**. Use **Window** to change the analysis window (14 / 28 / 42 / 90 days / all).

The tabs are Overview · Training Plan · Readiness · Plan vs Actual · Training Load · Heart Rate · Running · Recovery · Insights · History · Athlete Guide (9 analysis tabs plus Training Plan and Athlete Guide).

### Static hosting
The repository root is deployment-ready for any static host: the generated FIT files are
committed, so hosting needs no build (re-export after plan changes, see [§10](#10-garmin-fit-workout-export)).
All asset paths are relative, so the site works at a domain root or a subpath. Served over `http(s)`:

* The root URL (`index.html`) automatically loads `training_plan.json` and opens the
  **Training Plan** view.
* `?view=analysis` opens the full Garmin analysis interface.
* `?view=plan` forces the plan-only interface (also useful locally under `file://` with a
  manually uploaded plan).

GitHub Pages deployment is prepared in `.github/workflows/pages.yml`; enable it once under
repository **Settings → Pages → Source: GitHub Actions**. Alternatively, publish from the
`gh-pages` branch root. The Pages workflow runs the export and tests before publishing; no
environment variables are required.

---

## 1. Expected Garmin CSV format

This is the standard *Activities* export from Garmin Connect. One row is one activity.

* The delimiter is detected automatically (`,` or `;`). Quoted fields and a UTF-8 BOM are supported.
* **Headers are matched by alias, not by position.** Spanish and English (plus some French and German) headers are mapped in `FIELD_ALIASES` in `script.js`. Header matching ignores case, accents and `®`.
* **Numbers:** `1,276` is read as 1276 (thousands separator), `81.90` is a decimal, `4,5` is a decimal comma, and `--` means missing.
* **Times:** `hh:mm:ss`, `mm:ss` or `hh:mm:ss.s`.
* **Pace vs speed:** a value with `:` is treated as a pace (min/km for runs, min/100 m for swims). A plain number is km/h (bike).
* **Pool swim distance** is exported in metres (e.g. `4,000`) and converted to km.
* **GCT balance** like `52.1 % izquierda / 47.9 % derecha` is stored as the left-side % (52.1).

| Internal field | Example Spanish header | Example English header | Required |
|---|---|---|---|
| `type` | Tipo de actividad | Activity Type | ✔ (or Title) |
| `date` | Fecha | Date | ✔ |
| `title`, `distance`, `calories`, `time` | Título, Distancia, Calorías, Tiempo | Title, Distance, Calories, Time | |
| `avgHr`, `maxHr` | Frecuencia cardiaca media, FC máxima | Avg HR, Max HR | recommended |
| `aerobicTE`, `anaerobicTE` | TE aeróbico, TE anaeróbico | Aerobic TE, Anaerobic TE | |
| `avgCadence`, `maxCadence` | Cadencia media de pedaleo / de carrera | Avg Run Cadence, Avg Bike Cadence | |
| `avgSpeed`, `maxSpeed` | Velocidad media, Velocidad máxima | Avg Speed / Avg Pace, Max Speed / Best Pace | |
| `ascent`, `descent` | Ascenso total, Descenso total | Total Ascent, Total Descent | |
| `strideLength`, `verticalRatio`, `verticalOscillation`, `gct`, `gctBalance` | Longitud media de zancada, Relación vertical media, Oscilación vertical media, Tiempo medio de contacto con el suelo, Equilibrio medio … | Avg Stride Length, Avg Vertical Ratio, Avg Vertical Oscillation, Avg Ground Contact Time, Avg GCT Balance | |
| `tss`, `trainingLoad` | Training Stress Score®, Carga de entrenamiento | TSS, Training Load | |
| `avgPower`, `maxPower`, `normPower` | Potencia media … | Avg Power, Max Power, Normalized Power | |
| `avgSwolf`, `totalStrokes`, `avgStrokeRate` | Swolf medio, Pedaladas totales, Velocidad media de palada | Avg Swolf, Total Strokes, Avg Stroke Rate | |
| `movingTime`, `elapsedTime`, `laps`, `bestLapTime`, `steps`, `min/maxElevation` | Tiempo en movimiento, … | Moving Time, … | |
| `vo2max`, `performanceCondition`, `recoveryTime`, `trainingStatus`, `intensity` | — | VO2 Max, Performance Condition, Recovery Time, Training Status, Workout Intensity | optional* |
| `zone1`…`zone5` | Tiempo en zona 1…5 | Time in Zone 1…5 | optional* |

\* The standard *Activities* CSV doesn't contain these columns. If they're present (for example from a custom or third-party export), the Garmin values are used. Otherwise the app estimates them (see §3). Columns it doesn't recognise are listed under **Insights → Data notes** and kept in `activity.raw`.

**Sport classification** is based on the activity type (and the title as a fallback): `swim`, `bike`, `run`, `strength`, `hike`, or `other`. Hyrox/station activities map to strength. Indoor rides (`sala`, `indoor`, `virtual`, `trainer`…) have no distance in the export. Their distance is estimated as duration × the athlete's outdoor speed × 0.95. You can override this with `athlete.sport_data.cycling.indoor_bike_speed_kmh` (the legacy flat field still works).

---

## 2. Training plan structure (JSON)

JSON was chosen because it's hierarchical, easy to validate, easy to diff in Git, and needs no parser. Every section is **optional**. The app uses whatever is present, and the original season-plan format (`season_plan` + `weekly_progression` + `target_metrics`) works unchanged.

```jsonc
{
  "sport": "triathlon",
  "athlete": {
    "name": "Demo Athlete", "age": 35, "gender": "Female",
    "max_hr": 185, "resting_hr": 58,
    "lthr": { "default": 164 },                    // optional shared calculation fallback
    "hr_zones": [ { "zone": 1, "min": 93, "max": 110 }, … 5 zones ],  // or [[lo,hi],…]
    "sport_data": {
      "running": { "lthr": 166, "threshold_pace": "5:35" },
      "cycling": { "lthr": 158, "indoor_bike_speed_kmh": 30 },
      "swimming": { "lthr": 154 }
    }
  },
  "season_plan": {
    "start_date": "2026-10-12", "race_date": "2027-02-21", "event": "IRONMAN 70.3",
    "phases": [ { "name": "Base 1", "weeks": [1,2,3], "objective": "…", "target_hours": 10.4,
                  "zone_distribution": { "z1_z2": 85, "z3": 10, "z4_z5": 5 } } ]   // or z1…z5
  },
  "recovery_targets": { "max_avg_recovery_hours": 34, "acwr_range": [0.8, 1.3],
                        "tsb_range": [-25, 8], "min_rest_days": 1 },
  "weekly_defaults": { "run_pace_range": ["5:55","6:30"], "run_cadence_range": [168,178] },
  "weekly_progression": [
    { "week": 1, "start": "2026-10-12",            // start optional → start_date + 7·(week-1)
      "target_hours": 10.1, "swim_km": 6.4, "bike_km": 77, "run_km": 31,
      "long_ride_km": 50, "long_run_km": 9, "expected_training_load": 528,
      "elevation_gain_m": 717, "run_pace_range": ["5:55","6:30"], "run_cadence_range": [168,178],
      "zone_distribution": { … },                  // overrides the phase
      "recovery_targets": { … },                   // overrides the global targets
      "recovery_week": false, "race_week": false, "goal_race_targets": { … } }
  ],
  "planned_workouts": [
    { "date": "2026-10-16", "sport": "run", "workout_type": "Steady", "title": "Steady aerobic run 7 km",
      "duration_min": 43, "distance_km": 7,
      "pace_range": ["5:55","6:20"],               // run: min/km, swim: min/100 m
      "hr_zone": "Z2",                             // or "hr_range": [150, 175]
      "time_in_zones": { "z1": 15, "z2": 70, "z3": 15, "z4": 0, "z5": 0 },
      "elevation_gain_m": 35, "training_load": 42, "cadence_range": [170, 180],
      "expected_recovery_hours": 16, "key_session": false, "notes": "",
      "how_to_execute": ["Comfortable but focused; HR should stay below Zone 3's upper limit."] }
  ],
  "target_metrics": {
    "vo2max": { "october": 44, "november": 45, "race_day": 50 },             // month keys or ISO dates
    "running_dynamics": { "cadence_target": 174, "ground_contact_time_target_ms": 252,
      "vertical_oscillation_target_cm": 8.6, "vertical_ratio_target_percent": 8.0,
      "stride_length_target_m": 1.12, "gct_balance_target_percent": 50 },
    "cycling": { "ftp_october": 190, "ftp_december": 205, "ftp_february": 220 },
    "swimming": { "css_october": "2:05", "css_december": "1:59", "css_february": "1:54" }
  }
}
```

Cycling workouts may supply `speed_range_kmh` instead of `pace_range`. Sport-specific
fields are filtered by the shared configuration described in [§9](#9-sport-aware-views).

**Resolution rules**

* Week values are `weekly_defaults` merged with the week entry. The zone distribution comes from the week, falling back to the phase. Recovery targets come from the week, falling back to the global values and then to the built-in defaults.
* Month-keyed targets are mapped to the 15th of that month within the season, and `race_day` to the race date. Values in between are interpolated linearly.
* **Planned workouts** are matched to activities on the same date and sport. If only one workout is planned for that day and sport, all matching activities are merged (e.g. warm-up + main set + cool-down). If several are planned, each one takes the activity with the closest duration. Activities that match nothing are reported as *unplanned*.
* Workouts in the past with no match are `missed`, today's are `today`, and future ones are `upcoming`.

---

## 3. Metrics calculation methodology

### Athlete profile
| Value | Source / fallback |
|---|---|
| Max HR | `athlete.max_hr` → max(highest recorded, Tanaka 208 − 0.7·age) |
| Resting HR | `athlete.resting_hr` → 50 |
| LTHR per sport | `athlete.sport_data.<discipline>.lthr` → legacy `athlete.lthr` → rest + 0.85·(max − rest), with offsets bike −6, swim −10 for unsupplied discipline values |
| HR zones | `athlete.hr_zones` → Garmin default 50/60/70/80/90 % of max HR |

### Per activity (`Metrics.enrich`)
| Metric | Formula |
|---|---|
| Intensity factor (IF) | (avgHR − rest) / (LTHR_sport − rest), clamped 0.3–1.25. Without HR, a sport default is used (run 0.75, bike 0.65, swim 0.70 …) |
| **Training load** | Garmin `Training Load` → `TSS` (if > 0) → **hrTSS = hours × IF² × 100** |
| Workout intensity | IF < 0.65 Recovery · < 0.80 Endurance · < 0.90 Tempo · < 1.00 Threshold · ≥ 1.00 VO2max |
| Training-effect label | Garmin scale: < 2 Recovery, < 3 Maintaining, < 4 Improving, < 5 Highly improving, 5 Overreaching |
| Time in HR zones | Garmin zone columns, or an **estimate**: HR ~ Normal(avgHR, σ = (maxHR − avgHR)/2, clamped 4–15 bpm) integrated over the zone bounds × duration |
| Efficiency factor (EF) | speed (m/min) / avgHR, for runs ≥ 8 min |
| Performance condition | Garmin value, or **(EF / median EF − 1) × 100**, clamped −20…+20 |
| VO2max | Garmin value, or **ACSM + Swain** for runs ≥ 15 min with 55–97 % HRR: VO2 = 3.5 + 0.2·v + 0.9·(ascent/min); VO2max = 3.5 + (VO2 − 3.5)/%HRR. Smoothed with a rolling median of the last 5 runs |
| Recovery time | Garmin value, or **max(6·TE_aer^1.5, 0.4·load)** hours, clamped 2–96 |
| Pace variability | (avg pace − best pace) / avg pace |

### Daily load model (`LoadModel.build`)
* **CTL (fitness)** = EWMA of daily load over 42 days. **ATL (fatigue)** = EWMA over 7 days. **TSB (form)** = CTL − ATL. Both are seeded with the mean daily load of the first 14 days, so they don't start from 0.
* **ACWR** = 7-day load / (28-day load ÷ 4). Shown from day 14 onwards. Zones: < 0.8 under, 0.8–1.3 sweet spot, > 1.5 danger.
* **Monotony** (Foster) = mean / SD of the last 7 daily loads. **Strain** = 7-day load × monotony.
* **Recovery remaining** = max over past activities of (recovery hours − hours since the activity ended).
* **Training status:** Detraining (no load or ACWR < 0.8 with CTL falling) · Overreaching (ACWR > 1.5) · Recovery · Productive (CTL ↑, EF not falling) · Unproductive (CTL ↑, EF falling) · Peaking (TSB > 5, EF ↑) · Maintaining.

### Plan compliance (`Compare`)
| Score function | Rule |
|---|---|
| `ratio(actual, planned, tol)` | 100 within ±tol (10 % by default). Otherwise 100 − (deviation − tol) × 150 |
| `range(v, [lo,hi], scale)` | 100 inside the range, falling linearly to 0 at `scale` outside it (pace 30 s/km, swim 8 s/100 m, HR 8 bpm, cadence 5–8 spm) |
| `dist(zones)` | 100 − 2 × misallocated % across Z1–2 / Z3 / Z4–5 |
| `atLeast` | Long run/ride: ≥ 90 % of planned = 100 |

* **Weekly scores** cover hours, distance per sport, long sessions, load (±15 %), elevation (±25 %), run pace, cadence, intensity distribution, and recovery (average recovery hours, ACWR range, TSB range, rest days). A **week in progress** has its volume targets prorated by elapsed days and is shown as *In progress*. Week status is `over` / `under` when the mean of the hours and load ratios is above 1.15 or below 0.85.
* **Overall compliance** is a weighted mean of the following, where components without data are dropped:

  | Component | Weight |
  |---|---|
  | Volume | 20 % |
  | Distance | 15 % |
  | Load | 20 % |
  | Intensity distribution | 15 % |
  | Workout execution (missed = 0) | 15 % |
  | Recovery | 10 % |
  | Running dynamics | 5 % |

### Running economy
Values are duration-weighted over the runs of the last 28 days. Each one is scored against its plan target (cadence and stride: higher is better; GCT, VO and VR: lower is better; balance: closest to 50 %). It's also classified into Garmin's colour bands:

| | poor | fair | average | good | excellent |
|---|---|---|---|---|---|
| Cadence (spm) | < 153 | 153–164 | 164–174 | 174–183 | > 183 |
| GCT (ms) | > 305 | 272–305 | 240–272 | 208–240 | < 208 |
| Vertical oscillation (cm) | > 11.5 | 9.7–11.5 | 8.1–9.7 | 6.4–8.1 | < 6.4 |
| Vertical ratio (%) | > 10.1 | 8.6–10.1 | 7.4–8.6 | 6.1–7.4 | < 6.1 |

### Trends
Each trend is a least-squares regression over the last 42 days, reported as change per week. A metric is marked *stable* when |Δ/week| is below a metric-specific epsilon. Otherwise it's *improving* or *declining*, depending on the desired direction.

### Insights engine
`Insights.generate` applies rule-based coaching logic. It produces **alerts** (ACWR > 1.5, TSB < −30, high overtraining risk, missed key sessions), **strengths**, **weaknesses** (volume, long sessions, sport balance, grey-zone intensity, adherence, HR discipline, EF decline, economy), and actionable **recommendations**. `Insights.sections` adds narrative sections on HR efficiency, aerobic and anaerobic development, pacing consistency and running economy.

---

## 4. Readiness score calculation (`Readiness.at`)

All sub-scores range from 0 to 100 and are computed for every day, which is what produces the trend lines.

| Score | Formula |
|---|---|
| **Fitness** | CTL / (planned weekly load ÷ 7) × 100. Uses the nearest plan week, or peak CTL when there's no plan |
| **Fatigue** | ATL / CTL × 50 (ATL = CTL → 50; ATL = 2 × CTL → 100) |
| Recovery-time score | 100 − remaining recovery hours / 72 × 100 |
| Efficiency | 50 + 2.5 × mean performance condition of the last 10 days |
| **Recovery** | 0.7 × recovery-time score + 0.3 × efficiency (recovery-time score only if there's no PC) |
| Form | 100 − 2.5 × \|TSB − 10\| (best at TSB ≈ +10) |
| **Overtraining risk** | 0.40 × ACWR risk + 0.20 × monotony risk + 0.25 × TSB risk + 0.15 × PC risk (re-weighted when there's no PC) |
| **Readiness** | 0.35 × Recovery + 0.25 × Form + 0.20 × (100 − Fatigue) + 0.20 × (100 − Risk) |

The risk components are:

| Component | Mapping |
|---|---|
| ACWR | > 1.5 → 70–100 · 1.3–1.5 → 40–70 · < 0.8 → 15 · otherwise 10 |
| Monotony | (monotony − 1) × 50 |
| TSB | < −30 → 85 · < −20 → 55 · < −10 → 25 · otherwise 5 |
| Performance condition | ≤ −10 → 80 · ≤ −5 → 50 · < 0 → 25 · otherwise 5 |

Readiness bands are ≥ 75 High (key session) · ≥ 55 Moderate · ≥ 35 Low (easy only) · < 35 Very low (rest).

The radar chart combines Fitness, Freshness (100 − fatigue), Recovery, Efficiency, Consistency (active days in the last 28 ÷ 24), Compliance, and Low OT risk. It compares now against 7 days ago.

> All estimated metrics (hrTSS, VO2max, performance condition, recovery time, zone times) are transparent models, **not** Garmin/Firstbeat proprietary values. When Garmin provides the real value in the CSV, that value is always used.

---

## 5. Extension points

| Goal | Where |
|---|---|
| Support a new Garmin column / language | Add aliases to `FIELD_ALIASES` and read the field in `Garmin.normalize` |
| Use real Garmin Training Load / VO2max / Recovery / Performance Condition | Already wired up: add the column to the export and the alias picks it up |
| Real time-in-zone data | Provide `Time in Zone 1..5` columns. The estimate is skipped automatically |
| Running power, respiration, Body Battery | Fields `avgPower`, `normPower`, `avgRespiration`, `bodyBattery` are parsed already. Add a `TREND_DEFS` entry for trend tracking and a chart in `UI.renderRunning` |
| New derived metric | Compute it in `Metrics.enrich` (one place for every activity) |
| New trend indicator | Append to `TREND_DEFS` (`key`, `sport`, `better`, `eps`, `fmt`) |
| New running-dynamics target | Add it to `CONFIG.dynamics` (bands, scale, direction) and to the plan's `running_dynamics` |
| New compliance dimension | Add it to `scores` in `Compare.weeks` / `Compare.workouts` and a weight in `Compare.overall` |
| New coaching rule | Add a rule in `Insights.generate` (`add('weaknesses' \| 'strengths' \| 'alerts' \| 'recommendations', category, text)`) |
| Tune models | `CONFIG` (CTL/ATL constants, default IF, LTHR offsets, zone %, tolerances), `Readiness.at` weights |
| FIT/TCX/GPX or the Garmin API | Write a new adapter that outputs the same activity object as `Garmin.normalize`. Everything downstream is source-agnostic |
| Headless/unit testing | The core (`CONFIG`…`Engine`) has no DOM dependencies and is exported as `window.AthleteAnalyzer` / `module.exports`: `Engine.analyze(csvText, planJson, { now })`. Run the existing regression checks with `node tests/regression.js` |

### Normalized activity object (abridged)
```js
{ id, date, sport, indoor, title, duration, movingTime, distanceKm, distanceEstimated,
  avgHr, maxHr, aerobicTE, anaerobicTE, paceSec, bestPaceSec, speedKmh, ascent, descent,
  avgCadence, strideLength, verticalRatio, verticalOscillation, gct, gctBalance,
  avgPower, normPower, avgSwolf, ...,
  // derived
  IF, load, loadSource, intensity, zoneTimes[5], zonesEstimated, teLabel,
  recoveryH, ef, pc, vo2, vo2Smooth, paceVariability, raw }
```

## 6. Athlete Knowledge Center

The dashboard explains itself. All of the content lives in `metrics_reference.js`: 104 entries (46 metrics, 24 concepts, 9 dashboard scores, 5 race objectives and 20 workout types) plus 39 chart guides. That file is plain JSON assigned to `window.METRICS_REFERENCE`, so it loads from `file://` without `fetch()`. Entries and chart guides are filtered for the selected sport.

* **ⓘ icons + tooltips:** KPI cards, gauges, table headers, economy cards and recovery cards each have an icon. Hovering shows a short definition, the athlete's own value with a grade (poor / average / good / excellent), and a *Learn more* link.
* **Chart help:** the help icon and the *What am I looking at?* link are added automatically to every card that contains a chart. They open a modal covering what the chart represents, how to read it, warning signs, positive indicators and recommended actions.
* **Smart links:** every alert, recommendation, strength, weakness, narrative analysis, trend label and modal text is scanned. Known metric names, acronyms and aliases (e.g. *cadence*, *VO2max*, *TSB*, *brick*) become clickable links.
  * Short all-caps acronyms (`IF`, `HR`, `CSS`) are matched case-sensitively, so the word "if" is never linked.
* **Athlete Guide:** available from the top bar or its tab, even before uploading data. It has search, category filters, and views for the metrics glossary, training glossary, acronym dictionary, Garmin terminology, triathlon terminology and the chart guide.

### Adding or editing an entry (no code changes)
```jsonc
{
  "id": "my_metric",                // unique key used by related_metrics and links
  "acronym": "MM", "full_name": "My Metric", "category": "Running",
  "type": "metric",                  // metric | score | concept (concepts appear in the Training glossary)
  "tags": ["garmin", "triathlon"],   // drive the Garmin / Triathlon terminology views
  "aliases": ["my metric", "mm"],    // extra words that become smart links
  "definition": "…simple first…", "advanced": "…for experienced athletes…", "example": "…",
  "why_it_matters": "…", "coach_use": "…",
  "how_it_is_calculated": "…", "recommended_range": "…",
  "interpretation": { "poor": "…", "average": "…", "good": "…", "excellent": "…" },
  "assessment": { "better": "higher", "bands": [40, 60, 80] },  // optional auto-grading of the athlete's value
  "tips_to_improve": ["…"], "related_metrics": ["cadence"]
}
```
`assessment.better` can take these values:

| Value | Fields | How the athlete's value is graded |
|---|---|---|
| `higher` | `bands` | Above each threshold moves one level up (poor → average → good → excellent) |
| `lower` | `bands` | Below each threshold moves one level up |
| `center` | `center`, `bands` | Graded by how far the value is from `center` |
| `range` | `ranges.excellent`, `ranges.good`, `ranges.average` | Graded by which range the value falls in |

To add a chart guide, add a `charts["<canvas id>"]` entry with `title`, `represents`, `interpret`, `warning_signs`, `positive_indicators`, `actions` and `related`. To show the athlete's own value for a new metric, add one line to `UI.helpValues` in `script.js`.
Register sport-specific metric/chart ids in `Sports.rules` too; unlisted ids are treated
as common. General IF/TSS/hrTSS entries share a neutral training category.

## 7. Training Plan view (virtual coach)

The **🗓 Training Plan** tab and top-bar button appear as soon as a plan is loaded. Garmin data is optional. Over `http(s)`, a `training_plan.json` next to `index.html` is loaded automatically. Under `file://` the browser blocks that, so the plan is uploaded instead.

**Today's training** appears directly below the page header whenever a plan is loaded,
including in the analysis interface. This non-sticky card lists every session for today
with its duration, distance and intensity zone when supplied. **View full session details**
expands the existing workout cards in place with one click, touch or keyboard action.
Today's day group also has a badge, highlighted workout borders and `aria-current="date"`
in the weekly explorer.

Scheduling rules:
* Today is the browser's **local calendar date**, independent of the selected plan week or
  Garmin analysis reference date. The date label follows the active English/Spanish locale.
  Plan dates are parsed using the existing local-date parser; prefer `YYYY-MM-DD`.
* All dated `planned_workouts` (or `workouts`) matching that date are shown, even if the
  plan has no dated weeks. Nothing repeats automatically by weekday or list order.
* Explicit dated rest entries with `workout_type`, `type` or title equal to `Rest`,
  `Rest day`, `Descanso` or `Día de descanso` show a localized rest state. Matching ignores
  case/accents and accepts spaces, underscores or hyphens. An omitted day is **not**
  assumed to be a rest day.
* A gap in a daily schedule, or a date outside that schedule, shows “No session scheduled.”
  A week with targets but no daily entries (or a plan without dated workouts) explains
  that sessions have not been assigned to dates. Representative weekly sessions are
  never presented as today's prescription.
* An open page checks for a date change every minute and on window focus/tab return.
  Uploaded plans remain in memory only; the existing locale persistence is unchanged.

The tab contains:
* Athlete profile, goal race and a countdown.
* "Your coach's answers" to relevant coaching questions.
* Summary cards.
* A clickable phase timeline with phase details.
* A season chart.
* A weekly explorer with a "why this week matters" section, key workouts, the change vs the previous week and the volume per sport.
* Daily workout cards that explain *why* each workout is there and which race objectives it builds.
* A pyramidal-training explainer and the readiness journey (current state → race day).

**Everything is data-driven:**

| Plan content | Where its explanations come from |
|---|---|
| Phases (matched by name, e.g. "Base 2" → base) | `phases` and `phase_keywords` in `metrics_reference.js` |
| Workouts (`sport` + `workout_type`) | Reference `workout_types`, falling back to `sport_defaults`, supply the *why* and `contributes_to` objectives. Execution steps belong to each plan session (below). |
| Race objectives | `objectives` |
| Training models and the pyramid | `training_models` |

**Optional per-plan overrides (no code changes):**

| Where | Fields |
|---|---|
| `planned_workouts[]` | `"purpose"` (custom "why"), `"contributes_to": ["half_marathon", "ftp"]`, `"how_to_execute": ["Step one.", "Step two."]` |
| `weekly_progression[]` | `"objective"`, `"notes"` |

Weeks without detailed workouts show representative sessions (long ride, long run, swim volume) derived from the weekly targets.

### Session execution instructions

**How to execute it** is an optional `how_to_execute` array of non-empty English text
steps on each `planned_workouts[]` / legacy `workouts[]` entry. Previously the cards
inherited a generic paragraph from the reference workout type; they now read only
the selected session's steps. Today and the weekly explorer share the same native
details/summary control, with an ordered list inside.

Before (instructions inherited from the reference):
```json
{"sport":"run","workout_type":"Easy"}
```
After (instructions supplied by the session):
```json
{"sport":"run","workout_type":"Easy","how_to_execute":["Keep HR in Zone 2 (you can speak in full sentences).","Slow down on hills.","Strides: 6 × 20 s fast but relaxed with full recovery."]}
```

Spanish steps are exact-string translations in `plan_i18n_es.js` → `executionSteps`,
following the existing plan-overlay pattern. Editing/adding an English step requires
updating that map. A missing Spanish translation keeps the English step and adds a
localized notice and console warning. Missing instructions render no execution section;
legacy/incomplete dated sessions warn once. Invalid field values/steps warn and are omitted.
An explicit empty array intentionally omits the section. Uploaded instructions are escaped.

All **202 scheduled sessions** were migrated using their previous workout-type/default
lookup, with both languages preserved verbatim (joining steps with a space reproduces
the old paragraphs). No scheduled session was unmatched. Three reference instruction
sets had no scheduled match and are preserved as undated `session_templates[]`:
`wo_swim_race_pace`, `wo_test`, `wo_race_sim`. Templates use the same instruction field;
`sport` is optional for generic templates. They never enter Today, weekly totals or
compliance. They are not automatically assigned to legacy sessions.

Workout help modals read the active plan too: opening from a session keeps that session's
instructions, including while changing language or using Back. Generic guide entries
deduplicate identical plan instructions; different variants are grouped by session title.
The three unscheduled templates preserve their guide content. Without a loaded plan,
execution sections are omitted rather than fetched from reference data.

## 8. Languages (English / Español)

* The **Language** selector in the top bar switches the entire interface, Training Plan view and Athlete Guide live without a reload. The initial language follows the browser language when it is `en` or `es`, otherwise English; the choice is persisted in `localStorage` (`apa.locale`). `<html lang>` and `document.title` update with the locale.
* All UI strings live in `locales.js` (`en` and `es` maps, identical keys, no hardcoded UI text in `index.html`/`script.js`). Interpolation uses `{name}` placeholders and countable items use `I18N.plural` (`<base>One` / `<base>Other` with `Intl.PluralRules`), never concatenated translated fragments.
* Spanish educational content is a display overlay: `metrics_reference_es.js` merges by id/key over the English `metrics_reference.js`, and `plan_i18n_es.js` maps exact English plan titles, workout types, notes, phase objectives, athlete gender and race-target keys to Spanish. The English base data and plan JSON schema stay unchanged and backward compatible.
* Formatting uses `Intl.NumberFormat` and `Intl.DateTimeFormat` with `en-US` / `es-ES`: dates, decimal commas and thousands dots in Spanish (e.g. `12.345,5`), localized month/weekday names. Standard units (`km`, `m`, `h`, `min`, `W`, `bpm`/`lpm`, `spm`, `ms`, `cm`, `%`, `min/km`, `/100m`, `ml/kg/min`) remain conventional symbols; `bpm` becomes `lpm` in Spanish.
* Switching language preserves the selected plan, week/phase, active tab, window/select/search inputs and scroll position. In the analysis view the core re-runs on the loaded CSV/plan so generated insights, compliance labels and status text switch language too.
* **Intentionally untranslated terms:** brand/proper names (`Garmin`, `IRONMAN 70.3`, `Demo Athlete`), standard technical acronyms and terms without a universally used Spanish equivalent (`VO2max`, `FTP`, `CSS`, `CTL`, `ATL`, `TSB`, `ACWR`, `TSS`, `hrTSS`, `IF`, `NP`, `LTHR`, `GCT`, `SWOLF`, `DPS`, `HRV`/`VFC` where context permits, `brick`, `tempo`, `sweet spot`, `indoor`, `core`, `5K`/`10K`, `Half Ironman`), and file/format labels (`CSV`, `JSON`, `training_plan.json`). Phase names `Base 1` / `Base 2` keep the standard `Base` term; `Build 1` → `Construcción 1`, `Peak` → `Pico`, `Taper` → `Descarga`/`Afinamiento` depending on context.
* Add new UI text to both `en` and `es` in `locales.js`; add new educational content to both `metrics_reference.js` and `metrics_reference_es.js`; add any new plan string to `plan_i18n_es.js`. `node tests/regression.js` checks key parity, placeholder parity, overlay completeness and localized engine output.

## 9. Sport-aware views

The top-bar **Sport** selector filters the plan, Today card, analytics, history, charts,
targets, athlete fields and Knowledge Center without reloading. `Sports` in `script.js`
is the single relevance configuration; internal activity ids remain `run`, `bike`, `swim`,
`strength`, `hike` and `other`.

All profiles retain applicable common duration, HR/zones, load, recovery and readiness
information. Sport-specific cards are omitted rather than replaced with zero values;
measured cycling/swimming KPI cards require actual data.

| Plan/selector id | Included activities and specific metrics/content | Additional athlete fields in `sport_data` |
|---|---|---|
| `running` | Run: distance, pace, elevation, cadence, running dynamics/economy, VO2max and performance condition | `running`: `lthr`, `threshold_pace` |
| `cycling` | Bike: distance, speed, elevation, cadence, power/NP, FTP and power-zone guidance | `cycling`: `lthr`, `ftp`, `indoor_bike_speed_kmh` |
| `swimming` | Swim: distance, pace per 100 m, CSS, SWOLF, stroke rate/length and efficiency guidance | `swimming`: `lthr`, `css` |
| `triathlon` | Running + cycling + swimming + strength; brick/transition/race content | Union of the running/cycling/swimming fields |
| `hyrox` | Running + strength; running metrics and station prescriptions | Running fields only |
| `strength` | Strength sessions and sets/reps/weight/station prescriptions | No additional threshold fields |
| `hiking` | Hiking duration, distance/pace in history, elevation, HR and endurance guidance | No additional threshold fields |
| `other` | Other activities and common metrics; explicit message that no sport-specific metrics are defined | No additional threshold fields |

Max/resting HR and HR zones remain common athlete fields. Each discipline's optional
`lthr` uses bpm, `threshold_pace` uses min/km, `ftp` uses watts, and `css` uses min/100 m.
These are supplied thresholds, not invented performance measurements.

### Schema and migration

New plans should declare a top-level `sport` using the ids above and include only the
relevant `athlete.sport_data` sections. For example, migrate this legacy subset:

```json
{"athlete":{"lthr":{"run":166},"threshold_pace":"5:35"}}
```

to a declared running plan:

```json
{"sport":"running","athlete":{"sport_data":{"running":{"lthr":166,"threshold_pace":"5:35"}}}}
```

A cycling plan instead uses, for example,
`"sport_data":{"cycling":{"lthr":158,"ftp":220}}`; neither a running nor cycling plan
should contain swimming CSS. The shipped `training_plan.json` is the only demo plan:
it declares `triathlon`, scopes all discipline thresholds/speed accordingly, and retains
its genuinely used cycling/swimming target series. Its existing `athlete.sport` alias
is retained for compatibility, and `athlete.lthr.default` preserves the old common
calculation fallback. Synthetic running/cycling/Hyrox examples are covered in the tests.

Legacy flat threshold fields and `athlete.sport` remain readable. Top-level `sport`
takes precedence; missing/unknown values fall back to **triathlon** with a localized
console warning. Irrelevant known athlete fields/targets are ignored, never used in
the view, and reported by a localized notice/warning; raw uploaded JSON is not modified.
Missing fields are still optional.

### Selection and filtering rules

* A manually uploaded plan starts in its declared sport. An automatically loaded plan
  uses a saved override only when the saved plan sport matches its declared sport.
  Without a plan, the saved sport is used; otherwise the default is triathlon.
* `apa.sport` stores the chosen view and `apa.planSport` its associated declared plan
  sport in `localStorage`. These are non-sensitive ids only, alongside `apa.locale`.
  Switching keeps language and valid week/phase/tab/search/window selections; invalid
  sport-specific choices return to an available view. Uploaded files are never stored.
* Switching narrows/changes the view; it does not convert or rewrite the plan. It filters
  CSV activities **before** computing totals, load, scores and insights. If none match,
  a friendly localized message replaces analytics; plan and Today remain available.
* Narrowing multisport weeks recomputes hours/load/session counts from compatible detailed
  workouts when those values exist. Unknown aggregate-only sport splits are unavailable,
  rather than showing the original multisport totals. Authored objectives/event names
  remain intact; canned triathlon phase advice is replaced with neutral advice elsewhere.
* Today keeps the local-date rules in [§7](#7-training-plan-view-virtual-coach). It shows
  every compatible session or the existing explicit-rest/missing/undated state.
* Hyrox/strength workouts may include `station`, `sets`, `reps`, `weight_kg`, `distance_m`.
  Supported localized station ids: `ski_erg`, `sled_push`, `sled_pull`,
  `burpee_broad_jump`, `rowing`, `farmers_carry`, `sandbag_lunges`, `wall_balls`.
  These display prescriptions only: no station-specific analytics or benchmarks are
  fabricated. A station-only entry gets its localized station name automatically.
* Custom titles/notes still use the existing exact-string Spanish overlay fallback.
  Add new authored English text to `plan_i18n_es.js` when a Spanish version is required.

## 10. Garmin FIT workout export

Each scheduled session can be downloaded as a `.FIT` workout in the active language, from the
Today card, weekly session cards and workout help. Files are generated **at build time**; the
browser only downloads them.

### Running the export

Requires Node.js 22+ (CI uses 24).

```powershell
npm ci
npm run export:fit   # writes assets/fit/*.fit, manifest.json and manifest.js
npm test             # regression + FIT tests
```

Commit the regenerated `assets/fit/` files. Re-run the export after editing
`training_plan.json`, `plan_i18n_es.js` or `locales.js`: the manifest stores a hash of all
three, and the tests fail if the shipped files are stale. A different or edited plan loaded in
the browser shows "download unavailable". Custom input/output:
`node tools/export-fit.mjs <plan.json> <output-dir>` (the site only reads `assets/fit/`).

The only dependency is the official [`@garmin/fitsdk`](https://www.npmjs.com/package/@garmin/fitsdk)
(pinned, build-only): it is maintained by Garmin, is pure JavaScript and includes a decoder,
used to validate every generated file.

### Mapping

| Plan | FIT |
|---|---|
| session `date` | `file_id.time_created` (keeps output deterministic; it does **not** schedule the workout) |
| `title` / `workout_type` | `workout.wkt_name` (32 UTF-8 bytes max) |
| `sport` | run → running, bike → cycling, swim → swimming, strength → training/strength, hike → hiking, other → generic |
| `notes`, all targets, `distance_km` | `workout.wkt_description` (254 bytes max) |
| `duration_min`, else `distance_km` | one step with a time or distance duration |
| `how_to_execute`, `notes` | step `notes` (254 bytes max) |
| `intensity`, else `workout_type` | step `intensity` (Warmup/Recovery/Rest/Cooldown, otherwise active) |

A session has **one** primary target, the first usable of: `power_range_watts`,
`power_range_pct_ftp`, `pace_range`, `speed_range_kmh`, `hr_range`, `hr_zone`,
`cadence_range`. HR zones use measured `athlete.hr_zones` when available, otherwise the watch's
zones. Relative targets need a measured `athlete.sport_data` threshold (`ftp`, `lthr`, `css`,
`threshold_pace`); without it the target is omitted and reported. `target_metrics` goals are
never used as thresholds.

### Optional explicit steps

Without `workout_steps`, a session exports as a single summary step: intervals described in
prose are **not** turned into timed watch prompts. Add steps to get them:

```json
{
  "id": "bike-intervals", "date": "2026-11-03", "sport": "bike", "title": "3 x 10 min",
  "workout_steps": [
    { "name": "Warm up", "duration": { "type": "time", "value": 600 }, "intensity": "warmup" },
    { "duration": { "type": "time", "value": 600 }, "repeat": 3,
      "target": { "type": "percent_ftp", "range": [85, 95] } },
    { "duration": { "type": "open" }, "intensity": "cooldown" }
  ]
}
```

* Duration: `time` (seconds), `distance` (metres), `reps`, `open`.
* Target types: `open`, `hr_zone`, `heart_rate`, `power_watts`, `percent_ftp`, `percent_lthr`,
  `percent_css_speed`, `percent_threshold_speed`, `pace`, `speed_kmh`, `speed` (m/s), `cadence`.
* `repeat` expands one step consecutively (not a repeating block of several steps).
* Optional per step: `name`, `intensity`, `how_to_execute`, `notes`; per swim session:
  `pool_length_m`.
* `id` must be unique; sessions without one get `pw<position>`.

### Diagnostics and limits

Malformed values, duplicate ids, invalid dates or failed validation stop the export with the
session id and field. Sessions without steps/duration/distance, with unsupported targets or
sport, undated sessions and rest days are listed under `skipped` in `manifest.json`; partial
mappings are listed under `warnings`. Unscheduled `session_templates` are never exported.

Not represented: calendar scheduling, training load, recovery hours, time-in-zone split,
elevation gain, key-session flag, secondary targets on the watch, strength exercise/weight
identifiers, and text beyond the byte limits. There is no Garmin Connect sync (that needs a
backend and partner API access).

### Loading a workout on the watch

1. Download the file and connect the watch by USB.
2. Copy it to `GARMIN/NEWFILES/` (or `Workouts/` if your model requires it).
3. Safely eject the watch and look under **Training → Workouts**.

Support for USB import and swim/strength workouts varies by model. The files are validated with
the Garmin SDK decoder but have **not** been tested on a physical watch.

## Security & privacy
* Files are read with the `File` API and never leave the browser.
* Only locale/sport preference ids are persisted; uploaded CSV/JSON contents are not.
* All CSV and JSON text is HTML-escaped before it's inserted into the DOM. Files larger than 25 MB are rejected.
* The only external resource is Chart.js from the jsDelivr CDN. For fully offline use, download `chart.umd.min.js` next to `index.html` and update the `<script src>`.
