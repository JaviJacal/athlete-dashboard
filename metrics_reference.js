/*
 * Athlete Knowledge Center — metrics reference (data only, no logic).
 * The object below is plain JSON assigned to window.METRICS_REFERENCE so it loads from file:// without fetch().
 * To add a metric/concept/chart: append an entry; the UI (tooltips, modals, guide, smart links) picks it up automatically.
 * Optional fields: aliases (extra words to auto-link), tags ("garmin" | "triathlon" | "dashboard"),
 * assessment ({ better: "higher"|"lower"|"center"|"range", bands | center | ranges }) to grade the athlete's own value.
 */
window.METRICS_REFERENCE = {
  "version": "1.0",
  "categories": ["Heart Rate", "Running", "Cycling", "Swimming", "Performance", "Load & Recovery", "Dashboard Scores", "Training", "Workouts", "Race Objectives"],
  "metrics": [
    {
      "id": "cycling_speed",
      "full_name": "Cycling speed",
      "category": "Cycling",
      "type": "metric",
      "tags": ["garmin"],
      "definition": "How quickly you cover distance on the bike, in kilometres per hour.",
      "why_it_matters": "Compare similar routes and conditions; hills, wind and stops also affect speed.",
      "how_it_is_calculated": "The dashboard uses duration-weighted activity speeds. Garmin values take precedence; indoor distance may be estimated when missing."
    },
    {
      "id": "cycling_cadence",
      "full_name": "Cycling cadence",
      "category": "Cycling",
      "type": "metric",
      "tags": ["garmin"],
      "definition": "The number of pedal revolutions per minute (rpm).",
      "why_it_matters": "Cadence helps describe pedalling rhythm alongside effort and terrain.",
      "how_it_is_calculated": "Duration-weighted average of the cycling cadence supplied in the CSV; no cadence is invented when absent."
    },

    {
      "id": "hr", "acronym": "HR", "full_name": "Heart Rate", "category": "Heart Rate", "type": "metric", "tags": ["garmin"],
      "aliases": ["heart rate", "heart-rate"],
      "definition": "How many times your heart beats per minute (bpm). It is the simplest window into how hard your body is working right now.",
      "advanced": "HR reflects cardiac output demand; it lags effort by 30–90 s, drifts upward with heat, dehydration and fatigue, and is suppressed by deep fatigue or altitude acclimatisation. Wrist sensors are less reliable in water and during intervals than chest straps.",
      "example": "Easy jog: 135 bpm. 5 km race effort: 180 bpm.",
      "why_it_matters": "Heart rate lets you control intensity without a power meter, especially for running and swimming.",
      "coach_use": "Coaches set training zones from HR and use it to verify that easy sessions were really easy.",
      "how_it_is_calculated": "Measured by the optical wrist sensor or a chest strap (ECG) and averaged every second.",
      "recommended_range": "Depends on the zone targeted by each session (see HR Zones).",
      "interpretation": {
        "poor": "HR far above the planned zone for the session, or erratic readings (sensor issue).",
        "average": "HR mostly within the target zone with occasional spikes.",
        "good": "HR stays in the target zone for the whole session.",
        "excellent": "HR in zone and decreasing over weeks at the same pace/power (fitness gains)."
      },
      "tips_to_improve": ["Wear a chest strap for intervals and swimming.", "Start sessions slowly to avoid early spikes.", "Hydrate and manage heat — both raise HR."],
      "related_metrics": ["avg_hr", "max_hr", "resting_hr", "hr_zones", "time_in_zone", "hr_drift"]
    },
    {
      "id": "avg_hr", "acronym": "Avg HR", "full_name": "Average Heart Rate", "category": "Heart Rate", "type": "metric", "tags": ["garmin"],
      "aliases": ["average heart rate", "avg HR", "average HR", "HR avg"],
      "definition": "The mean heart rate over a whole activity. It summarises how demanding the session was overall.",
      "advanced": "Average HR hides variability: an interval session and a steady tempo can share the same average. Combine it with time-in-zone and max HR for a full picture.",
      "example": "A 50-minute run at 5:34 /km averaging 158 bpm.",
      "why_it_matters": "It is the main input this dashboard uses to estimate intensity (IF) and training load when no power data exist.",
      "coach_use": "Coaches compare average HR against the planned zone to check execution discipline.",
      "how_it_is_calculated": "Sum of all HR samples ÷ number of samples (exported by Garmin as 'Avg HR').",
      "recommended_range": "Easy sessions: inside Zone 2. Tempo: Zone 3. Threshold: Zone 4.",
      "interpretation": {
        "poor": "Easy sessions averaging Zone 3+ ('grey zone').",
        "average": "Average sits at the top edge of the planned zone.",
        "good": "Average inside the planned zone.",
        "excellent": "Average inside zone and trending down at constant pace."
      },
      "tips_to_improve": ["Slow down on easy days until HR stays in Zone 2.", "Use HR alerts on your watch.", "Track average HR at a fixed pace over time."],
      "related_metrics": ["hr", "hr_zones", "efficiency_factor", "intensity_factor"]
    },
    {
      "id": "max_hr", "acronym": "Max HR", "full_name": "Maximum Heart Rate", "category": "Heart Rate", "type": "metric", "tags": ["garmin"],
      "aliases": ["maximum heart rate", "max HR", "HRmax"],
      "definition": "The highest heart rate you can reach. It is mostly genetic and does not indicate fitness.",
      "advanced": "Formulas (220 − age, Tanaka 208 − 0.7·age) have ±10 bpm error. The best value is the highest reliable reading in an all-out effort. This dashboard uses the plan value, else the higher of the recorded maximum and Tanaka.",
      "example": "A 22-year-old: Tanaka estimate 193 bpm; recorded peak 208 bpm.",
      "why_it_matters": "All percentage-based HR zones depend on it; a wrong max HR shifts every zone.",
      "coach_use": "Used to anchor zones when no lactate-threshold test is available.",
      "how_it_is_calculated": "Highest recorded HR (artefacts excluded) or an age-based formula.",
      "recommended_range": "Individual — not something to train up or down.",
      "interpretation": {
        "poor": "Clearly wrong value (e.g. formula far below observed peaks) — zones will be mis-set.",
        "average": "Formula estimate only.",
        "good": "Recorded during a hard race or test.",
        "excellent": "Confirmed by a supervised max test."
      },
      "tips_to_improve": ["Record max HR in a hard 3–5 min uphill effort after a good warm-up.", "Update athlete.max_hr in the training plan once known."],
      "related_metrics": ["hr_zones", "resting_hr", "lthr"]
    },
    {
      "id": "resting_hr", "acronym": "RHR", "full_name": "Resting Heart Rate", "category": "Heart Rate", "type": "metric", "tags": ["garmin"],
      "aliases": ["resting heart rate", "resting HR"],
      "definition": "Your heart rate when completely at rest, ideally measured on waking. Lower usually means a fitter heart.",
      "advanced": "A rise of 5+ bpm above your 7-day baseline often signals fatigue, illness, poor sleep or dehydration. Combined with HRV it is a cheap daily readiness check.",
      "example": "Baseline 52 bpm; after a hard week it reads 59 bpm → take it easy.",
      "why_it_matters": "It is the bottom of your heart-rate reserve, used for intensity (IF) and VO2max estimates.",
      "coach_use": "Coaches watch morning resting HR trends to spot overreaching before performance drops.",
      "how_it_is_calculated": "Lowest stable HR at rest (Garmin daily measurement) or the plan's athlete.resting_hr.",
      "recommended_range": "Endurance athletes: 40–60 bpm.",
      "interpretation": { "poor": "> 70 bpm", "average": "60–70 bpm", "good": "50–60 bpm", "excellent": "< 50 bpm" },
      "assessment": { "better": "lower", "bands": [50, 60, 70] },
      "tips_to_improve": ["Build aerobic volume in Zone 2.", "Sleep 8+ hours.", "Limit alcohol and late caffeine."],
      "related_metrics": ["hrv", "max_hr", "readiness_score"]
    },
    {
      "id": "lthr", "acronym": "LTHR", "full_name": "Lactate Threshold Heart Rate", "category": "Heart Rate", "type": "metric", "tags": ["garmin", "triathlon"],
      "aliases": ["lactate threshold heart rate", "lactate threshold", "threshold heart rate"],
      "definition": "The heart rate at the hardest effort you can sustain for about an hour before fatigue builds rapidly.",
      "advanced": "LTHR approximates the second ventilatory threshold. It is sport-specific: bike LTHR is typically 5–10 bpm below run LTHR; swim lower still. This dashboard uses per-sport LTHR to compute Intensity Factor and hrTSS.",
      "example": "Run LTHR 184 bpm, bike 176 bpm, swim 172 bpm.",
      "why_it_matters": "It anchors intensity — a session at LTHR for one hour equals 100 training-stress points.",
      "coach_use": "Coaches derive zones from LTHR rather than max HR because it reflects fitness, not genetics.",
      "how_it_is_calculated": "Average HR over the last 20 min of a 30-min solo time trial, or the plan value. Default: resting + 0.85 × (max − resting).",
      "recommended_range": "Typically 85–92 % of max HR in trained athletes.",
      "interpretation": {
        "poor": "< 80 % of max HR — low aerobic development.",
        "average": "80–85 % of max HR.",
        "good": "85–90 % of max HR.",
        "excellent": "> 90 % of max HR — well-developed threshold."
      },
      "tips_to_improve": ["Threshold intervals (e.g. 3 × 10 min at LTHR).", "Sweet-spot rides.", "Re-test every 6–8 weeks and update the plan."],
      "related_metrics": ["threshold_training", "intensity_factor", "hrtss", "hr_zones"]
    },
    {
      "id": "hrv", "acronym": "HRV", "full_name": "Heart Rate Variability", "category": "Heart Rate", "type": "metric", "tags": ["garmin"],
      "aliases": ["heart rate variability", "HRV status"],
      "definition": "The tiny variation in time between heartbeats. More variation at rest usually means you are well recovered.",
      "advanced": "Typically reported as RMSSD (ms) during sleep. Trends versus your own 7-day baseline matter more than absolute numbers. Garmin 'HRV Status' classifies Balanced / Unbalanced / Low. The activity CSV does not contain HRV, so this dashboard cannot compute it yet.",
      "example": "Baseline 75 ms; after a poor night it drops to 52 ms → lower readiness.",
      "why_it_matters": "It detects stress from training, travel, illness and life before you feel it.",
      "coach_use": "Many coaches adjust the day's session (go / modify / rest) based on HRV trend.",
      "how_it_is_calculated": "Root mean square of successive R-R interval differences during sleep (RMSSD).",
      "recommended_range": "Within your personal baseline band.",
      "interpretation": {
        "poor": "Well below baseline for several days.",
        "average": "Slightly below baseline.",
        "good": "Within baseline.",
        "excellent": "Stable or rising baseline over weeks."
      },
      "tips_to_improve": ["Prioritise sleep and consistent bedtimes.", "Reduce intensity when HRV is suppressed.", "Manage stress and hydration."],
      "related_metrics": ["resting_hr", "readiness_score", "recovery_score"]
    },
    {
      "id": "hr_zones", "acronym": "Z1–Z5", "full_name": "Heart Rate Zones", "category": "Heart Rate", "type": "concept", "tags": ["garmin"],
      "aliases": ["HR zones", "heart rate zones", "HR zone", "Z1", "Z2", "Z3", "Z4", "Z5", "Z1–Z2", "Z4–Z5"],
      "definition": "Five intensity bands based on heart rate, from Z1 (very easy) to Z5 (maximal).",
      "advanced": "Z1 recovery, Z2 aerobic endurance, Z3 tempo, Z4 threshold, Z5 VO2max. This dashboard uses the plan's athlete.hr_zones, else Garmin defaults (50/60/70/80/90 % of max HR).",
      "example": "Z2 = 125–145 bpm, Z4 = 166–185 bpm.",
      "why_it_matters": "Different zones train different systems; mixing them randomly reduces gains.",
      "coach_use": "Zones turn a plan into precise instructions ('45 min Z2').",
      "how_it_is_calculated": "Fixed bpm ranges from a test (LTHR) or % of max HR.",
      "recommended_range": "~80 % of weekly time in Z1–Z2, ~20 % in Z3–Z5.",
      "interpretation": {
        "poor": "< 60 % of time in Z1–Z2.",
        "average": "60–75 % in Z1–Z2.",
        "good": "75–85 % in Z1–Z2.",
        "excellent": "~80/20 split matching the plan phase."
      },
      "tips_to_improve": ["Set zones from a recent test.", "Use zone alerts on the watch.", "Review the HR zone charts weekly."],
      "related_metrics": ["time_in_zone", "intensity_distribution", "zone2", "lthr"]
    },
    {
      "id": "time_in_zone", "acronym": "TiZ", "full_name": "Time in Zone", "category": "Heart Rate", "type": "metric", "tags": ["garmin"],
      "aliases": ["time in zone", "time in zones", "time-in-zone"],
      "definition": "How many minutes you spent in each heart-rate zone during a workout or week.",
      "advanced": "Garmin's CSV lacks per-zone time, so the dashboard estimates it by assuming HR is normally distributed around the session average with spread derived from (max − avg). Supply 'Time in Zone 1..5' columns for exact values.",
      "example": "60-min ride: 10 min Z1, 40 min Z2, 10 min Z3.",
      "why_it_matters": "It shows whether you trained the intended energy system.",
      "coach_use": "Coaches compare weekly zone distribution with the phase target (e.g. Base 85 % Z1–Z2).",
      "how_it_is_calculated": "Sum of seconds with HR inside each zone (or the statistical estimate described above).",
      "recommended_range": "Follow your phase target (Base 85/10/5, Build 75/15/10).",
      "interpretation": {
        "poor": "Most time in Z3 regardless of plan.",
        "average": "Distribution within ±15 % of plan.",
        "good": "Within ±10 % of plan.",
        "excellent": "Within ±5 % of plan for several weeks."
      },
      "tips_to_improve": ["Keep easy days genuinely easy.", "Make hard days structured.", "Use HR caps on long sessions."],
      "related_metrics": ["hr_zones", "intensity_distribution", "zone2"]
    },
    {
      "id": "hr_drift", "acronym": "Pa:HR", "full_name": "Heart Rate Drift (Aerobic Decoupling)", "category": "Heart Rate", "type": "metric", "tags": ["triathlon"],
      "aliases": ["heart rate drift", "HR drift", "cardiac drift", "aerobic decoupling", "decoupling", "HR trend"],
      "definition": "The gradual rise of heart rate during a steady effort even though pace or power stays the same.",
      "advanced": "Decoupling % = (EF first half − EF second half) / EF first half. < 5 % indicates good aerobic endurance at that intensity. Needs second-by-second data; this dashboard tracks the related trend of run HR over weeks.",
      "example": "First hour 140 bpm, second hour 150 bpm at the same pace → ~7 % drift.",
      "why_it_matters": "Low drift means your aerobic system can sustain the effort — crucial for long events.",
      "coach_use": "Coaches use < 5 % decoupling on long sessions as a signal to progress volume or intensity.",
      "how_it_is_calculated": "Compare pace/HR (or power/HR) ratio between first and second half of a steady session.",
      "recommended_range": "< 5 % on Z2 long sessions.",
      "interpretation": { "poor": "> 10 %", "average": "5–10 %", "good": "3–5 %", "excellent": "< 3 %" },
      "tips_to_improve": ["Progressively extend Z2 long rides and runs.", "Fuel 60–90 g carbs/h on long sessions.", "Train hydration and heat tolerance."],
      "related_metrics": ["efficiency_factor", "zone2", "avg_hr"]
    },
    {
      "id": "efficiency_factor", "acronym": "EF", "full_name": "Efficiency Factor", "category": "Heart Rate", "type": "metric", "tags": ["dashboard"],
      "aliases": ["efficiency factor", "aerobic efficiency"],
      "definition": "How much speed you get for each heartbeat. Higher EF = more efficient aerobic engine.",
      "advanced": "Run EF = speed (m/min) ÷ average HR. Cycling EF = normalized power ÷ average HR. Compare only similar sessions (terrain, heat, duration).",
      "example": "180 m/min at 150 bpm → EF 1.20. Six weeks later 185 m/min at 148 bpm → EF 1.25.",
      "why_it_matters": "A rising EF is one of the clearest signs aerobic training is working.",
      "coach_use": "EF trend separates productive training from accumulating fatigue (falling EF while load rises).",
      "how_it_is_calculated": "Speed in m/min ÷ average HR, for runs ≥ 8 min.",
      "recommended_range": "Personal — watch the trend (+1–3 % per month in base phase).",
      "interpretation": {
        "poor": "Declining for 2+ weeks.",
        "average": "Flat.",
        "good": "Rising slowly.",
        "excellent": "Rising steadily while load also rises."
      },
      "tips_to_improve": ["Consistent Zone 2 volume.", "Strides and strength for economy.", "Avoid chronic fatigue."],
      "related_metrics": ["performance_condition", "hr_drift", "running_economy"]
    },

    {
      "id": "pace", "acronym": "Pace", "full_name": "Pace", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["pace", "min/km", "/km"],
      "definition": "Time needed to cover one kilometre (running) or 100 metres (swimming). Lower is faster.",
      "advanced": "Pace is affected by terrain, wind, heat and altitude; grade-adjusted pace (GAP) normalises hills. For swim, pace per 100 m is the standard.",
      "example": "5:00 /km = 12 km/h. 1:40 /100 m = 31:40 for 1900 m.",
      "why_it_matters": "It is the most intuitive measure of speed and the basis for race targets.",
      "coach_use": "Coaches prescribe pace ranges and check pace consistency within and across sessions.",
      "how_it_is_calculated": "Moving time ÷ distance.",
      "recommended_range": "Per session plan (e.g. easy 5:40–6:10 /km, race pace 4:55–5:05 /km).",
      "interpretation": {
        "poor": "Far outside the planned range.",
        "average": "Slightly outside the range.",
        "good": "Inside the range.",
        "excellent": "Inside the range with steady splits and controlled HR."
      },
      "tips_to_improve": ["Use lap alerts.", "Practise even splits.", "Combine with HR to avoid pace chasing on hot days."],
      "related_metrics": ["avg_pace", "best_pace", "race_pace", "efficiency_factor"]
    },
    {
      "id": "avg_pace", "acronym": "Avg Pace", "full_name": "Average Pace", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["average pace", "avg pace", "avg run pace"],
      "definition": "The overall pace of the whole activity.",
      "advanced": "For sessions with warm-up and intervals, average pace understates rep speed — the dashboard therefore compares workouts using session-average pace ranges and lists rep targets in the notes.",
      "example": "10 km in 55 min → 5:30 /km average.",
      "why_it_matters": "It tracks overall speed progression across similar sessions.",
      "coach_use": "Weekly average pace vs. planned range shows whether the athlete runs easy days too fast.",
      "how_it_is_calculated": "Total moving time ÷ total distance (distance-weighted across runs for weekly values).",
      "recommended_range": "Within the plan's weekly run pace range.",
      "interpretation": {
        "poor": "Easy runs consistently faster than plan (too intense) or much slower (fatigue).",
        "average": "Occasionally outside range.",
        "good": "Inside range.",
        "excellent": "Inside range with falling HR over weeks."
      },
      "tips_to_improve": ["Respect easy-pace ceilings.", "Do quality work at prescribed paces only."],
      "related_metrics": ["pace", "best_pace", "efficiency_factor"]
    },
    {
      "id": "best_pace", "acronym": "Best Pace", "full_name": "Best Pace", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["best pace", "max speed"],
      "definition": "The fastest pace recorded in an activity, usually during a sprint or downhill.",
      "advanced": "The gap between average and best pace ('pace variability') reveals surges and interval content.",
      "example": "Average 5:34 /km, best 4:43 /km → 15 % variability.",
      "why_it_matters": "It shows whether a 'steady' run actually contained surges.",
      "coach_use": "Used to verify intervals reached target speed.",
      "how_it_is_calculated": "Fastest smoothed pace sample in the activity.",
      "recommended_range": "Steady runs: within 15–20 % of average pace.",
      "interpretation": { "poor": "> 30 % faster than average on an easy run", "average": "20–30 %", "good": "10–20 %", "excellent": "< 10 % on steady runs" },
      "tips_to_improve": ["Run steady sessions on flat routes.", "Avoid racing traffic lights and friends on easy days."],
      "related_metrics": ["pace", "avg_pace"]
    },
    {
      "id": "cadence", "acronym": "SPM", "full_name": "Running Cadence", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["cadence", "run cadence", "steps per minute", "spm"],
      "definition": "How many steps you take per minute while running.",
      "advanced": "Higher cadence at the same speed shortens ground contact and reduces braking forces and vertical bounce. Increase gradually (+3–5 %) to avoid injury. Garmin bands: < 153 red, 153–163 orange, 164–173 green, 174–183 blue, > 183 purple.",
      "example": "170 spm now, target 178 spm.",
      "why_it_matters": "Cadence strongly influences running economy and injury risk.",
      "coach_use": "Coaches use cadence targets with metronome runs and strides.",
      "how_it_is_calculated": "Steps counted by the watch accelerometer or HRM-Pro/Running Dynamics Pod ÷ minutes.",
      "recommended_range": "170–185 spm for most trained runners (higher at faster paces).",
      "interpretation": { "poor": "< 164 spm", "average": "164–174 spm", "good": "174–183 spm", "excellent": "> 183 spm" },
      "assessment": { "better": "higher", "bands": [164, 174, 183] },
      "tips_to_improve": ["Metronome runs at +5 spm.", "6–8 × 20 s strides twice a week.", "Short hill repeats.", "Think 'quick, light feet'."],
      "related_metrics": ["stride_length", "gct", "vertical_oscillation", "running_economy"]
    },
    {
      "id": "stride_length", "acronym": "SL", "full_name": "Stride Length", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["stride length", "stride"],
      "definition": "Distance covered with each step. Speed = cadence × stride length.",
      "advanced": "Stride length should grow from power (hip extension), not from reaching forward (over-striding increases braking). It naturally increases with speed and depends on height.",
      "example": "1.06 m at 5:30 /km; target 1.25 m at race pace.",
      "why_it_matters": "Longer powerful strides at the same cadence mean faster running.",
      "coach_use": "Interpreted together with cadence: low cadence + long stride often means over-striding.",
      "how_it_is_calculated": "Speed (m/min) ÷ cadence (steps/min).",
      "recommended_range": "Personal — rises with speed; ~1.0–1.3 m at easy-to-race pace for most female age-groupers.",
      "interpretation": {
        "poor": "Short and decreasing at constant pace (fatigue).",
        "average": "Stable.",
        "good": "Increasing with stable cadence.",
        "excellent": "At or above target with high cadence."
      },
      "tips_to_improve": ["Hill sprints and bounding.", "Glute and hip-extensor strength.", "Hip-flexor mobility."],
      "related_metrics": ["cadence", "vertical_ratio", "running_economy"]
    },
    {
      "id": "vertical_oscillation", "acronym": "VO", "full_name": "Vertical Oscillation", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["vertical oscillation", "bounce"],
      "definition": "How much your body bounces up and down with each step, in centimetres.",
      "advanced": "Energy spent moving up is not moving you forward. Garmin bands: < 6.4 cm purple, 6.4–8.1 blue, 8.2–9.7 green, 9.8–11.5 orange, > 11.5 red. Note: 'VO' here is NOT VO2max.",
      "example": "9.7 cm now, target 7.5 cm.",
      "why_it_matters": "Less bounce usually means less wasted energy.",
      "coach_use": "Paired with vertical ratio to judge efficiency independently of height.",
      "how_it_is_calculated": "Measured by chest strap (HRM-Pro) or running pod accelerometer.",
      "recommended_range": "6–8 cm.",
      "interpretation": { "poor": "> 9.7 cm", "average": "8.1–9.7 cm", "good": "6.4–8.1 cm", "excellent": "< 6.4 cm" },
      "assessment": { "better": "lower", "bands": [6.4, 8.1, 9.7] },
      "tips_to_improve": ["Increase cadence slightly.", "A-skips / B-skips drills.", "Core stability.", "Cue: 'run forward, not up'."],
      "related_metrics": ["vertical_ratio", "cadence", "gct"]
    },
    {
      "id": "vertical_ratio", "acronym": "VR", "full_name": "Vertical Ratio", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["vertical ratio"],
      "definition": "Bounce divided by stride length (%). Lower means more of your effort goes forward.",
      "advanced": "VR = VO ÷ stride length × 100. Better than VO alone because tall runners naturally bounce more. Garmin bands: < 6.1 % purple, 6.1–7.4 blue, 7.5–8.6 green, 8.7–10.1 orange, > 10.1 red.",
      "example": "9.7 cm ÷ 1.04 m = 9.3 %.",
      "why_it_matters": "It is one of the best single indicators of running efficiency from Garmin running dynamics.",
      "coach_use": "Tracked across a training block to measure economy gains from drills and strength.",
      "how_it_is_calculated": "Vertical oscillation ÷ stride length × 100.",
      "recommended_range": "6–8 %.",
      "interpretation": { "poor": "> 8.6 %", "average": "7.4–8.6 %", "good": "6.1–7.4 %", "excellent": "< 6.1 %" },
      "assessment": { "better": "lower", "bands": [6.1, 7.4, 8.6] },
      "tips_to_improve": ["Cadence work.", "Strides at race pace focusing on smooth hips.", "Plyometrics."],
      "related_metrics": ["vertical_oscillation", "stride_length", "running_economy"]
    },
    {
      "id": "gct", "acronym": "GCT", "full_name": "Ground Contact Time", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["ground contact time", "contact time"],
      "definition": "How long each foot stays on the ground per step, in milliseconds.",
      "advanced": "Shorter contact = more elastic, reactive running. GCT falls with speed. Garmin bands: < 208 ms purple, 208–240 blue, 241–272 green, 273–305 orange, > 305 red.",
      "example": "248 ms now, target 235 ms.",
      "why_it_matters": "Long contact often means braking and weak elastic return.",
      "coach_use": "Used to evaluate plyometric and strength programmes.",
      "how_it_is_calculated": "Measured by chest strap or pod accelerometer per step.",
      "recommended_range": "200–240 ms.",
      "interpretation": { "poor": "> 272 ms", "average": "240–272 ms", "good": "208–240 ms", "excellent": "< 208 ms" },
      "assessment": { "better": "lower", "bands": [208, 240, 272] },
      "tips_to_improve": ["Pogo jumps, skipping, line hops 2×/week.", "Calf and foot strength.", "Higher cadence."],
      "related_metrics": ["gct_balance", "cadence", "vertical_oscillation"]
    },
    {
      "id": "gct_balance", "acronym": "GCT Balance", "full_name": "Ground Contact Time Balance", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["GCT balance", "ground contact time balance", "Bal L%", "asymmetry"],
      "definition": "How evenly ground contact time is shared between left and right legs. 50 / 50 is perfect symmetry.",
      "advanced": "Imbalances > 2 % often reflect weakness, tightness or a developing injury on one side. Garmin bands: 49.9–50.1 % purple, ±0.6 blue, ±1.3 green, ±2.2 orange, beyond red.",
      "example": "52.1 % left / 47.9 % right → left leg on the ground longer.",
      "why_it_matters": "Asymmetry can be an early injury warning.",
      "coach_use": "A sudden change in balance triggers a check for niggles.",
      "how_it_is_calculated": "Left contact time ÷ (left + right) × 100.",
      "recommended_range": "49–51 % left.",
      "interpretation": { "poor": "Deviation > 2.2 %", "average": "1.3–2.2 %", "good": "0.6–1.3 %", "excellent": "< 0.6 %" },
      "assessment": { "better": "center", "center": 50, "bands": [0.6, 1.3, 2.2] },
      "tips_to_improve": ["Single-leg strength (split squats, step-ups, single-leg RDL).", "Mobility work on the tighter side.", "See a physio if it changes suddenly."],
      "related_metrics": ["gct", "running_economy"]
    },
    {
      "id": "running_power", "acronym": "RP", "full_name": "Running Power", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["running power", "run power", "watts"],
      "definition": "An estimate of the mechanical power (watts) you produce while running.",
      "advanced": "Garmin running power accounts for slope and wind (with HRM-Pro). It responds instantly unlike HR. Not present in this export; add the 'Avg Power' column to enable it.",
      "example": "Easy run 190 W; threshold 240 W.",
      "why_it_matters": "It allows precise pacing on hills where pace is misleading.",
      "coach_use": "Used like cycling power: zones from critical power, intervals by watts.",
      "how_it_is_calculated": "Model using speed, gradient, body mass, wind and accelerometer data.",
      "recommended_range": "Personal — set zones from a critical-power test.",
      "interpretation": { "poor": "No data / large swings on steady runs", "average": "Basic consistency", "good": "Steady power on hills", "excellent": "Rising critical power over the season" },
      "tips_to_improve": ["Hill intervals at fixed power.", "Strength training.", "Test critical power every 6 weeks."],
      "related_metrics": ["power", "running_economy", "pace"]
    },
    {
      "id": "running_economy", "acronym": "RE", "full_name": "Running Economy", "category": "Running", "type": "score", "tags": ["dashboard"],
      "aliases": ["running economy", "economy score", "running dynamics"],
      "definition": "How much energy you need to run at a given speed. Better economy = same pace for less effort.",
      "advanced": "True economy is measured in a lab (ml O₂/kg/km). This dashboard approximates it with a score (0–100) combining cadence, stride length, ground contact time, vertical oscillation, vertical ratio and GCT balance against your targets, duration-weighted over 28 days.",
      "example": "Economy score 50 → several dynamics metrics are below target.",
      "why_it_matters": "Two athletes with the same VO2max can race very differently because of economy.",
      "coach_use": "Coaches combine running dynamics with strength/plyometrics to improve economy across a season.",
      "how_it_is_calculated": "Mean of the per-metric scores (100 when on target, decreasing with distance from target).",
      "recommended_range": "≥ 75.",
      "interpretation": { "poor": "< 60", "average": "60–75", "good": "75–90", "excellent": "> 90" },
      "assessment": { "better": "higher", "bands": [60, 75, 90] },
      "tips_to_improve": ["Plyometrics 2×/week.", "Strides and cadence drills.", "Heavy strength (squats, deadlifts) in base phase."],
      "related_metrics": ["cadence", "stride_length", "gct", "vertical_oscillation", "vertical_ratio", "gct_balance"]
    },
    {
      "id": "elevation_gain", "acronym": "Elev", "full_name": "Elevation Gain", "category": "Running", "type": "metric", "tags": ["garmin"],
      "aliases": ["elevation gain", "elevation", "ascent", "total ascent", "climbing"],
      "definition": "Total metres climbed during an activity.",
      "advanced": "Barometric altimeters drift with weather; GPS-only elevation is noisy. Climbing increases training load at the same pace.",
      "example": "Long ride 82 km with 527 m climbing.",
      "why_it_matters": "Hills build strength and must be considered when judging pace.",
      "coach_use": "Weekly elevation vs plan ensures course-specific preparation.",
      "how_it_is_calculated": "Sum of all positive altitude changes.",
      "recommended_range": "Per plan (e.g. 600–1400 m/week).",
      "interpretation": { "poor": "< 50 % of plan", "average": "50–80 %", "good": "80–120 %", "excellent": "On plan with good pacing on climbs" },
      "tips_to_improve": ["Choose hilly routes for long sessions.", "Add hill repeats."],
      "related_metrics": ["pace", "training_load"]
    },

    {
      "id": "ftp", "acronym": "FTP", "full_name": "Functional Threshold Power", "category": "Cycling", "type": "metric", "tags": ["triathlon", "garmin"],
      "aliases": ["functional threshold power"],
      "definition": "The highest average power (watts) you can hold for about one hour on the bike.",
      "advanced": "Commonly estimated as 95 % of a 20-min all-out test, or via ramp tests. Expressed in W/kg for comparison. Requires a power meter or smart trainer — not available in this export.",
      "example": "FTP 200 W at 55 kg = 3.6 W/kg.",
      "why_it_matters": "All cycling zones, IF and TSS are based on FTP.",
      "coach_use": "Tested every 6–8 weeks; training targets updated after each test.",
      "how_it_is_calculated": "0.95 × best 20-minute average power (or ramp-test model).",
      "recommended_range": "Female age-group 70.3: ~2.8–4.0 W/kg.",
      "interpretation": { "poor": "< 2.5 W/kg", "average": "2.5–3.0 W/kg", "good": "3.0–3.6 W/kg", "excellent": "> 3.6 W/kg" },
      "tips_to_improve": ["Sweet-spot intervals (88–94 % FTP).", "Threshold 2 × 20 min.", "Consistent weekly volume."],
      "related_metrics": ["power", "normalized_power", "intensity_factor", "tss", "power_zones"]
    },
    {
      "id": "power", "acronym": "W", "full_name": "Power", "category": "Cycling", "type": "metric", "tags": ["garmin"],
      "aliases": ["power", "avg power", "average power"],
      "definition": "How much work you produce per second on the bike, measured in watts.",
      "advanced": "Power is objective and instant — unaffected by fatigue, heat or wind the way HR and speed are.",
      "example": "Steady Z2 ride: 140 W average.",
      "why_it_matters": "It is the gold standard for pacing and measuring cycling fitness.",
      "coach_use": "Interval targets and race plans are written in watts.",
      "how_it_is_calculated": "Torque × cadence from a crank/pedal/hub power meter or smart trainer.",
      "recommended_range": "Per session targets (% FTP).",
      "interpretation": { "poor": "No power data", "average": "Power data but unstructured", "good": "Sessions executed at target watts", "excellent": "Steady race-power execution with low VI" },
      "tips_to_improve": ["Get a power meter or smart trainer.", "Train with structured power workouts."],
      "related_metrics": ["ftp", "normalized_power", "variability_index"]
    },
    {
      "id": "normalized_power", "acronym": "NP", "full_name": "Normalized Power", "category": "Cycling", "type": "metric", "tags": ["garmin"],
      "aliases": ["normalized power"],
      "definition": "An adjusted average power that reflects how hard a variable ride really felt.",
      "advanced": "NP = 4th root of the mean of (30-s rolling average power)⁴. It weights surges heavily because they cost more physiologically.",
      "example": "Average 160 W but NP 185 W on a hilly ride.",
      "why_it_matters": "It is the true physiological cost of a ride.",
      "coach_use": "Used to compute IF and TSS.",
      "how_it_is_calculated": "(mean(rolling30s(power)⁴))^¼.",
      "recommended_range": "70.3 race: 75–82 % of FTP.",
      "interpretation": { "poor": "NP > 85 % FTP in a 70.3", "average": "82–85 %", "good": "75–82 %", "excellent": "Within plan with VI ≤ 1.03" },
      "tips_to_improve": ["Ride steadily — soft-pedal over crests, push gently uphill.", "Practise race power on long rides."],
      "related_metrics": ["power", "variability_index", "intensity_factor"]
    },
    {
      "id": "intensity_factor", "acronym": "IF", "full_name": "Intensity Factor", "category": "Cycling", "type": "metric", "tags": ["triathlon", "dashboard"],
      "aliases": ["intensity factor"],
      "definition": "How hard a session was relative to your threshold (1.0 = threshold effort).",
      "advanced": "Cycling IF = NP ÷ FTP. Without power, this dashboard uses HR-based IF = (avg HR − resting) ÷ (sport LTHR − resting). Sport defaults are used when HR is missing.",
      "example": "IF 0.65 = easy ride; IF 0.95 = hard 40-min TT.",
      "why_it_matters": "IF classifies workout intensity and drives training-load calculations.",
      "coach_use": "Used to check that easy days stay < 0.75 and key sessions hit their target.",
      "how_it_is_calculated": "NP ÷ FTP, or HR-reserve ratio vs LTHR.",
      "recommended_range": "Easy < 0.75 · Tempo 0.80–0.90 · Threshold 0.90–1.0.",
      "interpretation": { "poor": "Easy sessions at IF > 0.85", "average": "Some intensity creep", "good": "IF matches session purpose", "excellent": "Precise IF on every planned session" },
      "tips_to_improve": ["Respect zone caps.", "Plan intensity per session and stick to it."],
      "related_metrics": ["tss", "hrtss", "workout_intensity", "lthr", "ftp"]
    },
    {
      "id": "tss", "acronym": "TSS", "full_name": "Training Stress Score", "category": "Cycling", "type": "metric", "tags": ["triathlon"],
      "aliases": ["training stress score"],
      "definition": "A single number for how much stress a workout put on your body, combining duration and intensity.",
      "advanced": "TSS = hours × IF² × 100. One hour at threshold = 100 TSS. Daily TSS feeds CTL (fitness), ATL (fatigue) and TSB (form).",
      "example": "2-hour Z2 ride at IF 0.70 → ~98 TSS.",
      "why_it_matters": "It lets you add up very different workouts on one scale.",
      "coach_use": "Weekly TSS targets shape progression and recovery weeks.",
      "how_it_is_calculated": "Hours × IF² × 100 (power-based). This dashboard uses Garmin Training Load or TSS when present, else hrTSS.",
      "recommended_range": "Per plan's expected weekly load.",
      "interpretation": { "poor": "Weekly TSS < 70 % or > 130 % of plan", "average": "±20 %", "good": "±10 %", "excellent": "On plan with steady progression" },
      "tips_to_improve": ["Increase weekly load by ≤ 10 %.", "Schedule a recovery week every 3–4 weeks."],
      "related_metrics": ["hrtss", "training_load", "chronic_load", "acute_load", "tsb"]
    },
    {
      "id": "hrtss", "acronym": "hrTSS", "full_name": "Heart-Rate Training Stress Score", "category": "Cycling", "type": "metric", "tags": ["dashboard"],
      "aliases": ["heart rate TSS", "hr TSS"],
      "definition": "Training stress estimated from heart rate when no power data exist.",
      "advanced": "hrTSS = hours × IF_HR² × 100, with IF_HR from heart-rate reserve vs LTHR. Less accurate for short intervals (HR lag) and in heat.",
      "example": "50-min run at 158 bpm (LTHR 184, rest 52) → IF 0.80 → ~54 hrTSS.",
      "why_it_matters": "It is the default load metric in this dashboard for all sports.",
      "coach_use": "Used when athletes lack power meters.",
      "how_it_is_calculated": "Duration (h) × IF² × 100.",
      "recommended_range": "Per plan's expected load.",
      "interpretation": { "poor": "Missing HR → load guessed", "average": "Wrist HR only", "good": "Chest strap HR", "excellent": "Combined with power-based TSS" },
      "tips_to_improve": ["Wear HR on every session (incl. swim).", "Keep LTHR up to date."],
      "related_metrics": ["tss", "intensity_factor", "training_load"]
    },
    {
      "id": "variability_index", "acronym": "VI", "full_name": "Variability Index", "category": "Cycling", "type": "metric", "tags": ["triathlon"],
      "aliases": ["variability index"],
      "definition": "How smooth or surgy your ride was. 1.00 = perfectly steady.",
      "advanced": "VI = NP ÷ average power. Triathletes aim for ≤ 1.05 on race day to save the legs.",
      "example": "NP 185 W ÷ avg 170 W = 1.09 (surgy).",
      "why_it_matters": "Surges burn matches you need for the run.",
      "coach_use": "Reviewed after long rides to coach steadier pacing.",
      "how_it_is_calculated": "Normalized power ÷ average power.",
      "recommended_range": "≤ 1.05 (flat), ≤ 1.08 (hilly).",
      "interpretation": { "poor": "> 1.10", "average": "1.06–1.10", "good": "1.03–1.05", "excellent": "≤ 1.02" },
      "tips_to_improve": ["Ride to power, not to other riders.", "Soften efforts on climbs."],
      "related_metrics": ["normalized_power", "power"]
    },
    {
      "id": "power_zones", "acronym": "PZ", "full_name": "Power Zones", "category": "Cycling", "type": "concept", "tags": ["triathlon"],
      "aliases": ["power zones", "power zone", "sweet spot", "sweet-spot"],
      "definition": "Cycling intensity bands defined as % of FTP.",
      "advanced": "Coggan: Z1 < 55 %, Z2 56–75 %, Z3 76–90 %, Sweet spot 88–94 %, Z4 91–105 %, Z5 106–120 %, Z6+ anaerobic.",
      "example": "FTP 200 W → Z2 112–150 W, sweet spot 176–188 W.",
      "why_it_matters": "Power zones make bike sessions precise and repeatable.",
      "coach_use": "Interval prescriptions ('3 × 15 min sweet spot').",
      "how_it_is_calculated": "% of FTP.",
      "recommended_range": "Follow the session target.",
      "interpretation": { "poor": "No structure", "average": "Approximate", "good": "Within zone", "excellent": "Precise and repeatable" },
      "tips_to_improve": ["Use ERG mode indoors.", "Re-test FTP regularly."],
      "related_metrics": ["ftp", "hr_zones", "threshold_training"]
    },

    {
      "id": "css", "acronym": "CSS", "full_name": "Critical Swim Speed", "category": "Swimming", "type": "metric", "tags": ["triathlon"],
      "aliases": ["critical swim speed", "CSS pace"],
      "definition": "The fastest pace per 100 m you can sustain continuously without exhausting yourself — your swim 'threshold'.",
      "advanced": "CSS = (400 m time − 200 m time) ÷ 2 per 100 m. Roughly equals the pace you can hold for ~30 min.",
      "example": "400 m in 6:30 and 200 m in 3:05 → CSS 1:42.5 /100 m.",
      "why_it_matters": "All swim training paces are set from CSS.",
      "coach_use": "CSS sets interval paces (e.g. 10 × 200 m at CSS) and is re-tested every 6 weeks.",
      "how_it_is_calculated": "(T400 − T200) ÷ 2, in seconds per 100 m.",
      "recommended_range": "Per plan (1:42 → 1:35 /100 m this season).",
      "interpretation": { "poor": "> 2:00 /100 m", "average": "1:45–2:00", "good": "1:35–1:45", "excellent": "< 1:35 /100 m" },
      "tips_to_improve": ["CSS interval sets 2×/week.", "Technique drills for catch and body position.", "Pull buoy strength sets."],
      "related_metrics": ["swolf", "stroke_rate", "stroke_length", "swim_efficiency", "race_pace"]
    },
    {
      "id": "swolf", "acronym": "SWOLF", "full_name": "Swim Golf Score", "category": "Swimming", "type": "metric", "tags": ["garmin"],
      "aliases": ["swolf", "swim golf"],
      "definition": "Seconds + strokes needed for one pool length. Like golf, lower is better.",
      "advanced": "SWOLF depends on pool length and height; compare only against yourself in the same pool. A lower SWOLF at the same pace means better efficiency.",
      "example": "25 m in 20 s with 16 strokes → SWOLF 36.",
      "why_it_matters": "It combines speed and stroke efficiency in one number.",
      "coach_use": "Tracked during drill blocks to confirm technique gains.",
      "how_it_is_calculated": "Length time (s) + strokes per length.",
      "recommended_range": "25 m pool: 30–40 for trained triathletes.",
      "interpretation": { "poor": "> 45", "average": "38–45", "good": "32–38", "excellent": "< 32" },
      "assessment": { "better": "lower", "bands": [32, 38, 45] },
      "tips_to_improve": ["Catch-up and fingertip-drag drills.", "Count strokes per length.", "Improve streamline off walls."],
      "related_metrics": ["stroke_rate", "stroke_length", "swim_efficiency", "css"]
    },
    {
      "id": "stroke_rate", "acronym": "SR", "full_name": "Stroke Rate", "category": "Swimming", "type": "metric", "tags": ["garmin"],
      "aliases": ["stroke rate", "strokes per minute"],
      "definition": "How many arm strokes you take per minute.",
      "advanced": "Speed = stroke rate × stroke length. Triathletes often benefit from slightly higher rates (e.g. 30–40 spm) for open water and wetsuit swimming.",
      "example": "29 strokes/min at 1:40 /100 m.",
      "why_it_matters": "Balanced with stroke length, it determines swim speed.",
      "coach_use": "Tempo-trainer sets to raise rate without losing length.",
      "how_it_is_calculated": "Strokes counted by the watch ÷ minutes.",
      "recommended_range": "28–40 strokes/min for age-group triathletes.",
      "interpretation": { "poor": "< 22 (gliding) or chaotic", "average": "22–28", "good": "28–36", "excellent": "Stable high rate with good length" },
      "tips_to_improve": ["Tempo trainer sets.", "Shorter glide phase.", "Strength of the pull."],
      "related_metrics": ["stroke_length", "swolf", "swim_efficiency"]
    },
    {
      "id": "stroke_length", "acronym": "DPS", "full_name": "Stroke Length (Distance per Stroke)", "category": "Swimming", "type": "metric", "tags": ["garmin"],
      "aliases": ["stroke length", "distance per stroke"],
      "definition": "How far you travel with each arm stroke.",
      "advanced": "DPS = pool length ÷ strokes per length (ignoring push-off). Improves with a better catch and body position.",
      "example": "25 m pool, 16 strokes → ~1.4 m per stroke (after 5 m push-off).",
      "why_it_matters": "Longer strokes at the same rate = faster swimming.",
      "coach_use": "Stroke-count sets ('swim 100 m holding ≤ 16 strokes per length').",
      "how_it_is_calculated": "Distance ÷ total strokes.",
      "recommended_range": "1.1–1.6 m for age-groupers.",
      "interpretation": { "poor": "< 1.0 m", "average": "1.0–1.2 m", "good": "1.2–1.5 m", "excellent": "> 1.5 m" },
      "tips_to_improve": ["Catch drills (sculling).", "Kick and core for body position.", "Paddles for strength."],
      "related_metrics": ["stroke_rate", "swolf", "swim_efficiency"]
    },
    {
      "id": "swim_efficiency", "acronym": "Swim Eff.", "full_name": "Swim Efficiency Metrics", "category": "Swimming", "type": "concept", "tags": ["triathlon"],
      "aliases": ["swim efficiency", "swim pace", "pace per 100 m", "/100m"],
      "definition": "The combination of pace, SWOLF, stroke rate and stroke length that describes how economically you swim.",
      "advanced": "Look at pace per 100 m together with SWOLF and HR: faster pace at equal or lower SWOLF and HR = efficiency gain.",
      "example": "Pace 1:44 → 1:39 /100 m with SWOLF 38 → 36.",
      "why_it_matters": "Swimming is technique-limited: efficiency gains are often faster than fitness gains.",
      "coach_use": "Paired with CSS tests and video analysis.",
      "how_it_is_calculated": "Garmin pool metrics per length/interval.",
      "recommended_range": "Trend: improving pace with stable SWOLF.",
      "interpretation": { "poor": "Pace and SWOLF worsening", "average": "Flat", "good": "One improving", "excellent": "Both improving" },
      "tips_to_improve": ["Technique swim weekly.", "Open-water practice with sighting.", "Wear an HR strap in the pool."],
      "related_metrics": ["css", "swolf", "stroke_rate", "stroke_length"]
    },

    {
      "id": "vo2max", "acronym": "VO2max", "full_name": "Maximal Oxygen Uptake", "category": "Performance", "type": "metric", "tags": ["garmin"],
      "aliases": ["VO2 max", "VO₂max", "VO2máx", "maximal oxygen uptake"],
      "definition": "The maximum amount of oxygen your body can use per minute and kilogram. It is the size of your aerobic engine.",
      "advanced": "Measured in ml/kg/min. Garmin estimates it from pace/power vs HR. This dashboard estimates it from runs with the ACSM running equation (plus climbing) and the Swain %HRR ≈ %VO2R relationship, smoothed by a 5-run rolling median. Altitude, heat and hills lower estimates; flat cool runs give the best values.",
      "example": "Estimated 56.9 ml/kg/min vs plan target 46.5.",
      "why_it_matters": "It sets your performance ceiling for endurance events.",
      "coach_use": "Tracked monthly; plateaus suggest adding VO2max intervals.",
      "how_it_is_calculated": "VO2 = 3.5 + 0.2·speed + 0.9·climb rate; VO2max = 3.5 + (VO2 − 3.5) ÷ %HRR.",
      "recommended_range": "Women 20–29: > 42 good, > 47 excellent.",
      "interpretation": { "poor": "< 37", "average": "37–42", "good": "42–47", "excellent": "> 47 ml/kg/min" },
      "assessment": { "better": "higher", "bands": [37, 42, 47] },
      "tips_to_improve": ["VO2max intervals (5 × 4 min Z5).", "Large aerobic volume.", "Reduce body fat sensibly."],
      "related_metrics": ["efficiency_factor", "performance_condition", "fitness_score"]
    },
    {
      "id": "training_effect", "acronym": "TE", "full_name": "Training Effect", "category": "Performance", "type": "metric", "tags": ["garmin"],
      "aliases": ["training effect", "TE"],
      "definition": "Garmin's 0–5 score of how much a workout improved your fitness.",
      "advanced": "Firstbeat model based on EPOC (excess post-exercise oxygen consumption). 0–0.9 none, 1–1.9 minor, 2–2.9 maintaining, 3–3.9 improving, 4–4.9 highly improving, 5 overreaching. Split into aerobic and anaerobic TE.",
      "example": "Tempo run TE 3.6 'Improving'.",
      "why_it_matters": "It quickly shows if a session achieved its purpose.",
      "coach_use": "A balanced week mixes TE 2 days with 2–3 TE 3–4 days.",
      "how_it_is_calculated": "Firstbeat EPOC model from HR and HRV during exercise.",
      "recommended_range": "Easy 2.0–2.9, key 3.0–4.0.",
      "interpretation": { "poor": "All sessions < 2 or many ≥ 4.5", "average": "Mostly 2–3", "good": "Mix of 2–3 and 3–4", "excellent": "TE matches session intent every time" },
      "tips_to_improve": ["Make key sessions purposeful.", "Keep recovery days below TE 2.5."],
      "related_metrics": ["aerobic_te", "anaerobic_te", "training_load", "recovery_time"]
    },
    {
      "id": "aerobic_te", "acronym": "Aerobic TE", "full_name": "Aerobic Training Effect", "category": "Performance", "type": "metric", "tags": ["garmin"],
      "aliases": ["aerobic training effect", "aerobic TE", "TE aer", "aerobic stimulus"],
      "definition": "How much a session improved your aerobic (endurance) fitness, on a 0–5 scale.",
      "advanced": "Driven by accumulated EPOC; long or sustained sessions score higher. Labels: < 2 Recovery, 2–2.9 Maintaining, 3–3.9 Improving, 4–4.9 Highly improving, 5 Overreaching.",
      "example": "82 km ride: aerobic TE 3.9.",
      "why_it_matters": "Endurance races are 95 %+ aerobic.",
      "coach_use": "Checks that long sessions produce 'Improving' stimulus without overreaching.",
      "how_it_is_calculated": "Firstbeat EPOC-based model (exported by Garmin).",
      "recommended_range": "Weekly mix: several 2.0–2.9, two to three 3.0–4.0.",
      "interpretation": { "poor": "Average < 2", "average": "2.0–2.5", "good": "2.5–3.2", "excellent": "Purposeful 3–4 key sessions with easy days in between" },
      "assessment": { "better": "range", "ranges": { "excellent": [2.5, 3.2], "good": [2.2, 3.5], "average": [1.8, 4.0] } },
      "tips_to_improve": ["Extend long sessions gradually.", "Steady tempo blocks."],
      "related_metrics": ["training_effect", "anaerobic_te", "zone2"]
    },
    {
      "id": "anaerobic_te", "acronym": "Anaerobic TE", "full_name": "Anaerobic Training Effect", "category": "Performance", "type": "metric", "tags": ["garmin"],
      "aliases": ["anaerobic training effect", "anaerobic TE", "TE an"],
      "definition": "How much a session improved your ability to produce short, very hard efforts (0–5).",
      "advanced": "Driven by high-intensity bursts above threshold. Not in the default CSV — enable the 'Anaerobic TE' column. Without it the dashboard uses Z4–Z5 time as a proxy.",
      "example": "6 × 800 m session: anaerobic TE 2.8.",
      "why_it_matters": "Speed and lactate tolerance support climbing, surges and finishing kicks.",
      "coach_use": "Kept low in base, raised briefly in build.",
      "how_it_is_calculated": "Firstbeat model of high-intensity bursts.",
      "recommended_range": "1–2 sessions/week with 2–3 in build phase.",
      "interpretation": { "poor": "Never > 1 in build phase, or > 3 frequently", "average": "Occasional", "good": "1–2 targeted sessions", "excellent": "Precisely matched to phase" },
      "tips_to_improve": ["Short hill sprints.", "VO2max intervals in build phase."],
      "related_metrics": ["training_effect", "aerobic_te", "threshold_training"]
    },
    {
      "id": "performance_condition", "acronym": "PC", "full_name": "Performance Condition", "category": "Performance", "type": "metric", "tags": ["garmin"],
      "aliases": ["performance condition", "performance cond.", "PC"],
      "definition": "A real-time −20 to +20 score of how well you're performing today compared with your normal fitness.",
      "advanced": "Garmin computes it in the first 6–20 min of a run/ride. This dashboard estimates it as (today's efficiency factor ÷ your median EF − 1) × 100, clamped to ±20. Negative values after hard weeks suggest fatigue.",
      "example": "+3 = feeling sharp; −6 = tired or hot day.",
      "why_it_matters": "It warns of fatigue or illness before your results drop.",
      "coach_use": "Repeatedly negative PC triggers a recovery day.",
      "how_it_is_calculated": "(EF_today ÷ EF_median − 1) × 100.",
      "recommended_range": "−2 to +10.",
      "interpretation": { "poor": "≤ −5", "average": "−5 to 0", "good": "0 to +5", "excellent": "> +5" },
      "assessment": { "better": "higher", "bands": [-5, 0, 5] },
      "tips_to_improve": ["Sleep and nutrition.", "Avoid stacking hard days.", "Taper properly before key tests."],
      "related_metrics": ["efficiency_factor", "readiness_score", "vo2max"]
    },
    {
      "id": "training_status", "acronym": "Status", "full_name": "Training Status", "category": "Performance", "type": "score", "tags": ["garmin", "dashboard"],
      "aliases": ["training status", "Productive", "Overreaching", "Detraining", "Unproductive", "Maintaining", "Peaking"],
      "definition": "A one-word summary of whether your training is making you fitter, maintaining, or tiring you.",
      "advanced": "Here: Detraining (no load or ACWR < 0.8 with falling CTL), Overreaching (ACWR > 1.5), Recovery (ACWR < 0.8), Productive (CTL rising, EF stable/rising), Unproductive (CTL rising, EF falling), Peaking (TSB > 5 and EF rising), else Maintaining.",
      "example": "'Productive' — fitness increasing with current load.",
      "why_it_matters": "It combines load and efficiency trends into an easy-to-read verdict.",
      "coach_use": "'Unproductive' for 7+ days = reduce load or check sleep/nutrition.",
      "how_it_is_calculated": "Rules on CTL change (7 d), ACWR, TSB and EF trend.",
      "recommended_range": "Productive / Maintaining in training; Peaking at race.",
      "interpretation": { "poor": "Overreaching, Detraining, Unproductive", "average": "Maintaining / Recovery", "good": "Productive", "excellent": "Peaking at the right time" },
      "tips_to_improve": ["Progress load steadily.", "Recover after load spikes.", "Keep EF rising with Z2 work."],
      "related_metrics": ["chronic_load", "acwr", "tsb", "efficiency_factor"]
    },
    {
      "id": "workout_intensity", "acronym": "Intensity", "full_name": "Workout Intensity", "category": "Performance", "type": "concept", "tags": ["garmin", "dashboard"],
      "aliases": ["workout intensity"],
      "definition": "A label describing how hard the session was: Recovery, Endurance, Tempo, Threshold or VO2max.",
      "advanced": "Derived from IF: < 0.65 Recovery, 0.65–0.80 Endurance, 0.80–0.90 Tempo, 0.90–1.00 Threshold, ≥ 1.00 VO2max.",
      "example": "A 60-min ride at IF 0.66 → Endurance.",
      "why_it_matters": "Helps balance the week between easy and hard.",
      "coach_use": "Weekly intensity mix check.",
      "how_it_is_calculated": "Classification of intensity factor.",
      "recommended_range": "~70–80 % of hours Recovery/Endurance.",
      "interpretation": { "poor": "Mostly Tempo", "average": "Mixed without plan", "good": "Mostly Endurance + key sessions", "excellent": "Matches phase plan" },
      "tips_to_improve": ["Polarise: easy easy, hard hard."],
      "related_metrics": ["intensity_factor", "intensity_distribution"]
    },

    {
      "id": "training_load", "acronym": "Load", "full_name": "Training Load", "category": "Load & Recovery", "type": "metric", "tags": ["garmin"],
      "aliases": ["training load", "daily load", "load"],
      "definition": "A number for how much stress a workout (or a week) put on your body.",
      "advanced": "Garmin's load is EPOC-based. This dashboard uses Garmin load if exported, else TSS, else hrTSS (hours × IF² × 100). It feeds acute/chronic load and readiness.",
      "example": "Week 1: 474 load vs 650 planned.",
      "why_it_matters": "Too little load = no progress; too much too fast = injury/illness.",
      "coach_use": "Weekly load targets define progression and recovery weeks.",
      "how_it_is_calculated": "Sum of per-activity load.",
      "recommended_range": "Within ±15 % of plan.",
      "interpretation": { "poor": "< 70 % or > 130 % of plan", "average": "70–85 % or 115–130 %", "good": "85–115 %", "excellent": "On plan with steady progression" },
      "tips_to_improve": ["Increase ≤ 10 % per week.", "Plan recovery weeks."],
      "related_metrics": ["acute_load", "chronic_load", "tss", "acwr"]
    },
    {
      "id": "acute_load", "acronym": "ATL", "full_name": "Acute Training Load (Fatigue)", "category": "Load & Recovery", "type": "metric", "tags": ["garmin"],
      "aliases": ["acute load", "acute training load", "fatigue (ATL)", "acute"],
      "definition": "Your recent training stress — roughly the last 7 days. It represents short-term fatigue.",
      "advanced": "ATL = exponentially weighted moving average of daily load with a 7-day time constant. Garmin's 'Acute Load' is a similar 7-day weighted sum.",
      "example": "ATL 42 vs CTL 35 → carrying more fatigue than usual.",
      "why_it_matters": "High ATL relative to CTL means you are tired.",
      "coach_use": "ATL above CTL by > 30 % for long periods signals overload.",
      "how_it_is_calculated": "ATL_today = ATL_yesterday + (load − ATL_yesterday) ÷ 7.",
      "recommended_range": "Usually 0.8–1.3 × CTL.",
      "interpretation": { "poor": "> 1.5 × CTL", "average": "1.3–1.5 × CTL", "good": "0.9–1.3 × CTL", "excellent": "Controlled rise in build, fall in taper" },
      "tips_to_improve": ["Spread load across the week.", "Avoid back-to-back hard days."],
      "related_metrics": ["chronic_load", "tsb", "acwr", "fatigue_score"]
    },
    {
      "id": "chronic_load", "acronym": "CTL", "full_name": "Chronic Training Load (Fitness)", "category": "Load & Recovery", "type": "metric", "tags": ["garmin"],
      "aliases": ["chronic load", "chronic training load", "fitness (CTL)", "chronic"],
      "definition": "Your long-term training stress — roughly the last 6 weeks. It represents fitness.",
      "advanced": "CTL = EWMA of daily load with a 42-day time constant, seeded with the mean daily load of the first 14 days of data.",
      "example": "CTL 35 now; this plan aims for ~150+ at peak.",
      "why_it_matters": "Higher CTL = more training your body has adapted to.",
      "coach_use": "CTL ramp rate of 3–7 points/week is sustainable.",
      "how_it_is_calculated": "CTL_today = CTL_yesterday + (load − CTL_yesterday) ÷ 42.",
      "recommended_range": "Ramp +3–7 per week.",
      "interpretation": { "poor": "Falling for weeks", "average": "Flat", "good": "+3–5/week", "excellent": "+5–7/week sustained without injury" },
      "tips_to_improve": ["Consistency beats big single sessions.", "Avoid missed weeks."],
      "related_metrics": ["acute_load", "tsb", "fitness_score", "acwr"]
    },
    {
      "id": "tsb", "acronym": "TSB", "full_name": "Training Stress Balance (Form)", "category": "Load & Recovery", "type": "metric", "tags": ["triathlon"],
      "aliases": ["training stress balance", "Form (TSB)"],
      "definition": "Fitness minus fatigue. Negative = tired from training; positive = fresh.",
      "advanced": "TSB = CTL − ATL. Productive training usually sits −10 to −30; race day +5 to +20.",
      "example": "TSB −6.5 → slightly fatigued, normal training.",
      "why_it_matters": "It tells you when to push and when to rest.",
      "coach_use": "Plan key sessions when TSB is between −10 and +5.",
      "how_it_is_calculated": "CTL − ATL.",
      "recommended_range": "Training −25 to +5; race +5 to +20.",
      "interpretation": { "poor": "< −30 (deep fatigue) or > +25 for weeks (detraining)", "average": "−30 to −25 or +10 to +25", "good": "−25 to −15 or +5 to +10", "excellent": "−15 to +5 in training" },
      "assessment": { "better": "range", "ranges": { "excellent": [-15, 5], "good": [-25, 10], "average": [-30, 25] } },
      "tips_to_improve": ["Insert recovery days when < −25.", "Use a 2-week taper before the race."],
      "related_metrics": ["chronic_load", "acute_load", "readiness_score", "taper_phase"]
    },
    {
      "id": "acwr", "acronym": "ACWR", "full_name": "Acute:Chronic Workload Ratio", "category": "Load & Recovery", "type": "metric", "tags": ["dashboard"],
      "aliases": ["acute:chronic workload ratio", "acute chronic workload ratio", "workload ratio"],
      "definition": "This week's load compared with your usual weekly load over the last month.",
      "advanced": "ACWR = 7-day load ÷ (28-day load ÷ 4). Sweet spot 0.8–1.3; > 1.5 is associated with higher injury risk in team-sport research.",
      "example": "ACWR 0.73 → this week lighter than usual (missed sessions).",
      "why_it_matters": "Sudden load spikes cause most overuse injuries.",
      "coach_use": "Caps weekly increases; flags missed weeks (< 0.8).",
      "how_it_is_calculated": "Sum of last 7 days ÷ (sum of last 28 days ÷ 4).",
      "recommended_range": "0.8–1.3.",
      "interpretation": { "poor": "< 0.6 or > 1.5", "average": "0.6–0.8 or 1.3–1.5", "good": "0.8–0.9 or 1.2–1.3", "excellent": "0.9–1.2" },
      "assessment": { "better": "range", "ranges": { "excellent": [0.9, 1.2], "good": [0.8, 1.3], "average": [0.6, 1.5] } },
      "tips_to_improve": ["Increase load gradually.", "Make up missed sessions gradually, not all at once."],
      "related_metrics": ["acute_load", "chronic_load", "overtraining_risk"]
    },
    {
      "id": "monotony", "acronym": "Monotony", "full_name": "Training Monotony", "category": "Load & Recovery", "type": "metric", "tags": ["dashboard"],
      "aliases": ["training monotony", "monotony"],
      "definition": "How similar your daily training loads are. High monotony = every day feels the same.",
      "advanced": "Foster: monotony = mean daily load ÷ standard deviation (7 days). Values > 2 combined with high load are linked to illness and overtraining.",
      "example": "Monotony 2.3 → no easy days this week.",
      "why_it_matters": "Hard/easy variation lets the body adapt.",
      "coach_use": "Inserts recovery days when monotony > 2.",
      "how_it_is_calculated": "Mean ÷ SD of last 7 daily loads.",
      "recommended_range": "< 1.5.",
      "interpretation": { "poor": "> 2.0", "average": "1.5–2.0", "good": "1.2–1.5", "excellent": "< 1.2" },
      "assessment": { "better": "lower", "bands": [1.2, 1.5, 2.0] },
      "tips_to_improve": ["One full rest day per week.", "Alternate hard and easy days."],
      "related_metrics": ["strain", "overtraining_risk", "rest_day"]
    },
    {
      "id": "strain", "acronym": "Strain", "full_name": "Training Strain", "category": "Load & Recovery", "type": "metric", "tags": ["dashboard"],
      "aliases": ["training strain", "strain"],
      "definition": "Weekly load multiplied by monotony — a measure of total stress on the body.",
      "advanced": "Foster strain = weekly load × monotony. Spikes predict illness more than load alone.",
      "example": "Load 700 × monotony 2.0 = strain 1400.",
      "why_it_matters": "High load with no variation is especially risky.",
      "coach_use": "Compared across weeks to avoid sudden jumps.",
      "how_it_is_calculated": "7-day load × monotony.",
      "recommended_range": "Personal; avoid > 30 % week-to-week jumps.",
      "interpretation": { "poor": "Sudden spike", "average": "Rising quickly", "good": "Stable", "excellent": "Progressive with recovery dips" },
      "tips_to_improve": ["Vary daily load.", "Keep recovery weeks."],
      "related_metrics": ["monotony", "training_load"]
    },
    {
      "id": "recovery_time", "acronym": "Rec", "full_name": "Recovery Time", "category": "Load & Recovery", "type": "metric", "tags": ["garmin"],
      "aliases": ["recovery time", "recovery remaining", "recovery left", "recovery hours", "Rec h"],
      "definition": "How many hours your body needs before another hard session.",
      "advanced": "Garmin's value uses EPOC and HRV. Without it, the dashboard estimates max(6 × aerobicTE^1.5, 0.4 × load) hours (2–96 h). 'Remaining' = the largest outstanding recovery from recent sessions.",
      "example": "Tempo run TE 3.8 → ~44 h recovery.",
      "why_it_matters": "Starting hard sessions unrecovered lowers quality and raises injury risk.",
      "coach_use": "Schedules easy days or swims while recovery time is high.",
      "how_it_is_calculated": "Garmin export or the estimate above.",
      "recommended_range": "< 24 h before a key session.",
      "interpretation": { "poor": "> 48 h before a planned key session", "average": "24–48 h", "good": "12–24 h", "excellent": "< 12 h" },
      "assessment": { "better": "lower", "bands": [12, 24, 48] },
      "tips_to_improve": ["Sleep, protein and carbohydrate refuelling.", "Easy aerobic swims/spins on recovery days."],
      "related_metrics": ["recovery_score", "training_effect", "readiness_score"]
    },
    {
      "id": "training_volume", "acronym": "Volume", "full_name": "Training Volume", "category": "Load & Recovery", "type": "concept", "tags": ["triathlon"],
      "aliases": ["training volume", "training time", "volume", "run distance", "weekly hours"],
      "definition": "How much you train: hours and kilometres per week.",
      "advanced": "Volume and intensity together make load. In endurance sport, aerobic volume is the main driver of long-term improvement.",
      "example": "Week 1: 11.4 h trained vs 12 h planned.",
      "why_it_matters": "Endurance needs time on feet, in the saddle and in the water.",
      "coach_use": "Weekly hours vs plan is the first compliance check.",
      "how_it_is_calculated": "Sum of activity durations/distances.",
      "recommended_range": "Within ±10 % of plan.",
      "interpretation": { "poor": "< 70 % of plan", "average": "70–85 %", "good": "85–110 %", "excellent": "On plan for many weeks" },
      "tips_to_improve": ["Schedule sessions like appointments.", "Shorten rather than skip on busy days."],
      "related_metrics": ["training_load", "compliance_score", "consistency"]
    },
    {
      "id": "rest_day", "acronym": "Rest", "full_name": "Rest Day", "category": "Load & Recovery", "type": "concept", "tags": ["triathlon"],
      "aliases": ["rest day", "rest days", "recovery day"],
      "definition": "A day without structured training so the body can absorb previous work.",
      "advanced": "Fitness improves during recovery, not during the workout (supercompensation).",
      "example": "Monday rest in this plan.",
      "why_it_matters": "Prevents monotony and accumulated fatigue.",
      "coach_use": "At least 1 per week; 2 in recovery weeks.",
      "how_it_is_calculated": "Days without any activity.",
      "recommended_range": "≥ 1 per week.",
      "interpretation": { "poor": "0 for 2+ weeks", "average": "Occasional", "good": "1 per week", "excellent": "Planned and respected" },
      "tips_to_improve": ["Plan it before the week starts.", "Use light mobility only."],
      "related_metrics": ["monotony", "recovery_week", "recovery_score"]
    },

    {
      "id": "readiness_score", "acronym": "Readiness", "full_name": "Readiness Score", "category": "Dashboard Scores", "type": "score", "tags": ["dashboard"],
      "aliases": ["readiness score", "readiness to train", "readiness"],
      "definition": "A 0–100 score saying how ready you are for a hard session today.",
      "advanced": "Readiness = 0.35 × Recovery + 0.25 × Form + 0.20 × (100 − Fatigue) + 0.20 × (100 − Overtraining risk). Form = 100 − 2.5 × |TSB − 10|.",
      "example": "73 → Moderate: normal training, controlled intensity.",
      "why_it_matters": "It turns many numbers into one daily decision.",
      "coach_use": "Go / modify / rest decision support.",
      "how_it_is_calculated": "Weighted combination above, computed for every day.",
      "recommended_range": "≥ 55 for normal training, ≥ 75 for key sessions.",
      "interpretation": { "poor": "< 35 — rest", "average": "35–55 — easy only", "good": "55–75 — normal training", "excellent": "≥ 75 — key session" },
      "assessment": { "better": "higher", "bands": [35, 55, 75] },
      "tips_to_improve": ["Sleep and nutrition.", "Respect easy days.", "Avoid load spikes."],
      "related_metrics": ["recovery_score", "fatigue_score", "overtraining_risk", "tsb"]
    },
    {
      "id": "fitness_score", "acronym": "Fitness", "full_name": "Fitness Score", "category": "Dashboard Scores", "type": "score", "tags": ["dashboard"],
      "aliases": ["fitness score"],
      "definition": "A 0–100 score of your current fitness compared with what the plan expects now.",
      "advanced": "Fitness = CTL ÷ (planned weekly load ÷ 7) × 100, using the current (or nearest) plan week. Without a plan it uses your peak CTL.",
      "example": "33 → CTL is one-third of what this week's plan assumes.",
      "why_it_matters": "Shows if you are building fitness fast enough for race day.",
      "coach_use": "Gauges whether the plan is realistic or needs adjusting.",
      "how_it_is_calculated": "As above, clamped 0–100.",
      "recommended_range": "Rising each block.",
      "interpretation": { "poor": "< 40", "average": "40–60", "good": "60–80", "excellent": "> 80" },
      "assessment": { "better": "higher", "bands": [40, 60, 80] },
      "tips_to_improve": ["Complete planned volume consistently."],
      "related_metrics": ["chronic_load", "readiness_score", "race_readiness"]
    },
    {
      "id": "fatigue_score", "acronym": "Fatigue", "full_name": "Fatigue Score", "category": "Dashboard Scores", "type": "score", "tags": ["dashboard"],
      "aliases": ["fatigue score"],
      "definition": "A 0–100 score of how much recent training fatigue you carry. Lower is fresher.",
      "advanced": "Fatigue = ATL ÷ CTL × 50 (ATL = CTL → 50; ATL = 2 × CTL → 100).",
      "example": "59 → slightly more recent load than usual.",
      "why_it_matters": "High fatigue lowers session quality and raises injury risk.",
      "coach_use": "Balances hard blocks with recovery.",
      "how_it_is_calculated": "As above, clamped 0–100.",
      "recommended_range": "40–65 in training.",
      "interpretation": { "poor": "> 80", "average": "60–80", "good": "40–60", "excellent": "< 40 (fresh)" },
      "assessment": { "better": "lower", "bands": [40, 60, 80] },
      "tips_to_improve": ["Recovery days after key sessions.", "Recovery weeks every 3–4 weeks."],
      "related_metrics": ["acute_load", "tsb", "readiness_score"]
    },
    {
      "id": "recovery_score", "acronym": "Recovery", "full_name": "Recovery Score", "category": "Dashboard Scores", "type": "score", "tags": ["dashboard"],
      "aliases": ["recovery score", "recovery status"],
      "definition": "A 0–100 score of how recovered you are from recent sessions.",
      "advanced": "Recovery = 0.7 × (100 − remaining recovery h ÷ 72 × 100) + 0.3 × efficiency (50 + 2.5 × recent performance condition).",
      "example": "92 → recovered.",
      "why_it_matters": "Hard sessions are only effective when recovered.",
      "coach_use": "Shifts sessions within the week.",
      "how_it_is_calculated": "As above.",
      "recommended_range": "≥ 70 before key sessions.",
      "interpretation": { "poor": "< 35", "average": "35–55", "good": "55–75", "excellent": "> 75" },
      "assessment": { "better": "higher", "bands": [35, 55, 75] },
      "tips_to_improve": ["Sleep 8 h.", "Refuel within 30 min.", "Easy days truly easy."],
      "related_metrics": ["recovery_time", "performance_condition", "readiness_score"]
    },
    {
      "id": "overtraining_risk", "acronym": "OT risk", "full_name": "Overtraining Risk", "category": "Dashboard Scores", "type": "score", "tags": ["dashboard"],
      "aliases": ["overtraining risk", "OT risk", "risk of overtraining", "overtraining"],
      "definition": "A 0–100 estimate of the risk that you are doing too much too soon. Lower is safer.",
      "advanced": "Risk = 0.40 × ACWR risk + 0.20 × monotony risk + 0.25 × TSB risk + 0.15 × performance-condition risk.",
      "example": "8 → low risk.",
      "why_it_matters": "Early warning before injury, illness or burnout.",
      "coach_use": "> 60 = reduce volume 30–40 % for several days.",
      "how_it_is_calculated": "Weighted combination above.",
      "recommended_range": "< 35.",
      "interpretation": { "poor": "> 60", "average": "35–60", "good": "20–35", "excellent": "< 20" },
      "assessment": { "better": "lower", "bands": [20, 35, 60] },
      "tips_to_improve": ["Increase load gradually.", "Rest days.", "Monitor sleep and mood."],
      "related_metrics": ["acwr", "monotony", "tsb", "performance_condition"]
    },
    {
      "id": "race_readiness", "acronym": "Race Readiness", "full_name": "Race Readiness", "category": "Dashboard Scores", "type": "concept", "tags": ["triathlon", "dashboard"],
      "aliases": ["race readiness", "race ready"],
      "definition": "How prepared you are to race: enough fitness, low fatigue, and race-specific skills practised.",
      "advanced": "No single number: combine Fitness score (CTL vs plan), Form (TSB +5 to +20), Readiness, plan compliance on key sessions and race-pace execution. The radar chart shows these together.",
      "example": "Good race readiness: fitness 85, TSB +12, all long sessions completed.",
      "why_it_matters": "Race day performance = fitness − fatigue + execution.",
      "coach_use": "Final check before race week.",
      "how_it_is_calculated": "Interpretation of Fitness, TSB, Readiness and compliance.",
      "recommended_range": "Fitness > 80, TSB +5–20, readiness > 75 on race day.",
      "interpretation": { "poor": "Low fitness or deep fatigue", "average": "Fit but tired, or fresh but unfit", "good": "Fit and fresh", "excellent": "Fit, fresh and race-pace rehearsed" },
      "tips_to_improve": ["Complete key sessions.", "Rehearse race nutrition and pacing.", "Respect the taper."],
      "related_metrics": ["fitness_score", "tsb", "readiness_score", "taper_phase"]
    },
    {
      "id": "compliance_score", "acronym": "Compliance", "full_name": "Plan Compliance Score", "category": "Dashboard Scores", "type": "score", "tags": ["dashboard"],
      "aliases": ["plan compliance", "compliance score", "compliance"],
      "definition": "How closely your actual training matched the plan, from 0 to 100 %.",
      "advanced": "Weighted: volume 20 %, distance 15 %, load 20 %, intensity distribution 15 %, workout execution 15 %, recovery targets 10 %, running dynamics 5 %. Each metric scores 100 within ±10 % of plan.",
      "example": "61 % → several key sessions missed and runs too intense.",
      "why_it_matters": "A plan only works if it is executed.",
      "coach_use": "Reviewed weekly to adapt the plan to real life.",
      "how_it_is_calculated": "Weighted mean of component scores.",
      "recommended_range": "≥ 80 %.",
      "interpretation": { "poor": "< 60 %", "average": "60–75 %", "good": "75–90 %", "excellent": "> 90 %" },
      "assessment": { "better": "higher", "bands": [60, 75, 90] },
      "tips_to_improve": ["Prioritise key sessions.", "Move rather than skip missed sessions.", "Hit easy-day HR targets."],
      "related_metrics": ["training_volume", "intensity_distribution", "key_session"]
    },
    {
      "id": "consistency", "acronym": "Consistency", "full_name": "Training Consistency", "category": "Dashboard Scores", "type": "score", "tags": ["dashboard"],
      "aliases": ["consistency"],
      "definition": "How regularly you train — active days in the last 28 days.",
      "advanced": "Consistency = active days in 28 ÷ 24 × 100 (6 days/week = 100).",
      "example": "20 active days → 83.",
      "why_it_matters": "Consistency is the biggest predictor of endurance improvement.",
      "coach_use": "Prefers many moderate sessions over few big ones.",
      "how_it_is_calculated": "As above.",
      "recommended_range": "≥ 80.",
      "interpretation": { "poor": "< 50", "average": "50–70", "good": "70–90", "excellent": "> 90" },
      "assessment": { "better": "higher", "bands": [50, 70, 90] },
      "tips_to_improve": ["Short sessions on busy days.", "Fixed weekly routine."],
      "related_metrics": ["training_volume", "compliance_score"]
    },

    {
      "id": "brick", "acronym": "Brick", "full_name": "Brick Workout", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["brick workout", "brick run", "brick", "run off the bike", "off the bike"],
      "definition": "Two disciplines back-to-back without rest — usually a run straight after a ride.",
      "advanced": "Trains the neuromuscular transition (heavy 'jelly' legs), fuelling and pacing under fatigue. Short bricks (15–30 min) after long rides are more valuable than long ones.",
      "example": "100 km ride + 6 km at race pace 5:00 /km.",
      "why_it_matters": "The first kilometres off the bike feel very different from a fresh run.",
      "coach_use": "Weekly in build phase; checks pace discipline and cadence off the bike.",
      "how_it_is_calculated": "Planned as a separate run on the same day as the long ride.",
      "recommended_range": "1 per week in build/peak; 15–40 min.",
      "interpretation": { "poor": "None before race", "average": "Occasional", "good": "Weekly in build", "excellent": "Weekly with race-pace execution" },
      "tips_to_improve": ["Set up transition at home.", "Start the run with quick cadence.", "Practise race nutrition."],
      "related_metrics": ["race_pace", "transitions", "build_phase"]
    },
    {
      "id": "race_pace", "acronym": "Race Pace", "full_name": "Race Pace", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["race pace", "HM pace", "race effort", "race-pace"],
      "definition": "The speed you plan to hold on race day in each discipline.",
      "advanced": "Goal 70.3 paces: swim 1:40 /100 m (31:40), bike 30.9 km/h (2:55), run 5:00 /km (1:45:30). Race-pace work teaches rhythm and fuelling at that effort.",
      "example": "3 × 2 km at 4:55–5:05 /km.",
      "why_it_matters": "Practised race pace feels sustainable and familiar on race day.",
      "coach_use": "Introduced in build, rehearsed in peak.",
      "how_it_is_calculated": "Goal time ÷ distance.",
      "recommended_range": "Race-pace sessions 1–2×/week in build/peak.",
      "interpretation": { "poor": "Can't sustain race pace for 2 km", "average": "Holds 3–5 km", "good": "Holds 8 km in training", "excellent": "Holds race pace off the bike in bricks" },
      "tips_to_improve": ["Progressive race-pace blocks.", "Bricks at race pace.", "Fuel as on race day."],
      "related_metrics": ["pace", "brick", "threshold_training"]
    },
    {
      "id": "zone2", "acronym": "Z2", "full_name": "Zone 2 Training", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["zone 2 training", "zone 2", "Z2 training", "aerobic base", "easy run"],
      "definition": "Easy, conversational training that builds your aerobic engine.",
      "advanced": "Below the first ventilatory threshold; maximises mitochondrial and capillary adaptations and fat oxidation with low recovery cost.",
      "example": "60 min run at 125–145 bpm, able to speak in full sentences.",
      "why_it_matters": "It is where most endurance fitness is built.",
      "coach_use": "~75–85 % of weekly time in Z1–Z2.",
      "how_it_is_calculated": "HR within Zone 2 bounds.",
      "recommended_range": "Most sessions of the week.",
      "interpretation": { "poor": "Easy runs drifting into Z3", "average": "Mostly Z2 with spikes", "good": "Disciplined Z2", "excellent": "Z2 pace improving over weeks" },
      "tips_to_improve": ["Slow down, walk hills if needed.", "Use HR caps."],
      "related_metrics": ["hr_zones", "intensity_distribution", "efficiency_factor"]
    },
    {
      "id": "threshold_training", "acronym": "Threshold", "full_name": "Threshold Training", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["threshold training", "threshold", "tempo"],
      "definition": "Hard but controlled efforts around the intensity you could hold for about an hour.",
      "advanced": "Raises lactate threshold so race pace becomes a lower % of max. Typical: 3–4 × 8–15 min at LTHR / FTP / CSS with short rests.",
      "example": "4 × 1.5 km at 4:45–4:55 /km.",
      "why_it_matters": "Increases the speed you can sustain.",
      "coach_use": "1–2 sessions/week in build phase.",
      "how_it_is_calculated": "Intervals at Z4 / ~95–105 % FTP / CSS.",
      "recommended_range": "1–2 per week.",
      "interpretation": { "poor": "None or every day", "average": "Irregular", "good": "Weekly", "excellent": "Progressing duration at threshold" },
      "tips_to_improve": ["Progress rep duration before pace.", "Recover between sessions."],
      "related_metrics": ["lthr", "ftp", "css", "intensity_factor"]
    },
    {
      "id": "intensity_distribution", "acronym": "80/20", "full_name": "Intensity Distribution", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["intensity distribution", "grey zone", "grey-zone", "polarised", "polarized"],
      "definition": "How your training time is split between easy, moderate and hard intensities.",
      "advanced": "Elite endurance athletes train ~80 % easy / 20 % hard. Too much moderate ('grey zone', Z3) causes fatigue without the best adaptations.",
      "example": "Plan 85/10/5 (Z1–2/Z3/Z4–5); actual 71/22/7.",
      "why_it_matters": "Right distribution = more adaptation for less fatigue.",
      "coach_use": "Weekly HR-zone check against phase targets.",
      "how_it_is_calculated": "Time in zones grouped as Z1–Z2 / Z3 / Z4–Z5.",
      "recommended_range": "Per phase.",
      "interpretation": { "poor": "< 60 % easy", "average": "60–75 %", "good": "75–85 %", "excellent": "Matches phase target" },
      "tips_to_improve": ["Slow easy days.", "Make hard days harder and shorter."],
      "related_metrics": ["hr_zones", "time_in_zone", "zone2"]
    },
    {
      "id": "base_phase", "acronym": "Base", "full_name": "Base Phase", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["base phase", "Base 1", "Base 2"],
      "definition": "The first training block focused on aerobic endurance, technique and consistency.",
      "advanced": "High Z1–Z2 volume (~85 %), strength training, swim technique, modest threshold work.",
      "example": "Weeks 1–6 of this plan.",
      "why_it_matters": "A big aerobic base lets you absorb harder training later.",
      "coach_use": "Prioritises consistency over intensity.",
      "how_it_is_calculated": "Defined in season_plan.phases.",
      "recommended_range": "6–12 weeks.",
      "interpretation": { "poor": "Too much intensity", "average": "Inconsistent volume", "good": "Consistent Z2 volume", "excellent": "Rising EF and CTL with low fatigue" },
      "tips_to_improve": ["Prioritise frequency.", "Strength 2×/week."],
      "related_metrics": ["build_phase", "zone2", "chronic_load"]
    },
    {
      "id": "build_phase", "acronym": "Build", "full_name": "Build Phase", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["build phase", "Build 1", "Build 2"],
      "definition": "Training block that adds threshold and race-specific intensity on top of the base.",
      "advanced": "Volume continues to rise; threshold, sweet spot, bricks and race-pace work increase. Recovery week every 3–4 weeks.",
      "example": "Weeks 7–12.",
      "why_it_matters": "Converts aerobic fitness into race speed.",
      "coach_use": "Monitors fatigue closely (ACWR, TSB).",
      "how_it_is_calculated": "Defined in season_plan.phases.",
      "recommended_range": "6–8 weeks.",
      "interpretation": { "poor": "Missed key sessions", "average": "Inconsistent intensity", "good": "Key sessions done", "excellent": "Key sessions done with good recovery" },
      "tips_to_improve": ["Protect key sessions.", "Fuel training well."],
      "related_metrics": ["base_phase", "peak_phase", "threshold_training", "brick"]
    },
    {
      "id": "peak_phase", "acronym": "Peak", "full_name": "Peak Phase", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["peak phase"],
      "definition": "The hardest, most race-specific block before the taper.",
      "advanced": "Highest volume and race simulations (long bricks, race-pace sets); 70/20/10 distribution.",
      "example": "Weeks 13–16 with 17–18 h.",
      "why_it_matters": "Delivers maximum race-specific fitness.",
      "coach_use": "Watches overtraining risk closely.",
      "how_it_is_calculated": "Defined in season_plan.phases.",
      "recommended_range": "3–4 weeks.",
      "interpretation": { "poor": "Injured/ill", "average": "Partial completion", "good": "Completed", "excellent": "Completed with race-pace confidence" },
      "tips_to_improve": ["Sleep more.", "Rehearse race day."],
      "related_metrics": ["build_phase", "taper_phase", "overtraining_risk"]
    },
    {
      "id": "taper_phase", "acronym": "Taper", "full_name": "Taper Phase", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["taper phase", "taper"],
      "definition": "The final weeks where training volume drops so you arrive fresh on race day.",
      "advanced": "Reduce volume 40–60 % while keeping some intensity; TSB rises to +5–20, CTL drops only slightly.",
      "example": "Weeks 17–19: 14 → 10 → 6 h.",
      "why_it_matters": "Fitness shows only when fatigue is removed.",
      "coach_use": "Keeps short race-pace efforts to stay sharp.",
      "how_it_is_calculated": "Defined in season_plan.phases.",
      "recommended_range": "1–3 weeks.",
      "interpretation": { "poor": "No taper or adding training", "average": "Too long/short", "good": "Volume reduced, intensity kept", "excellent": "TSB +10–20 on race day with high readiness" },
      "tips_to_improve": ["Don't add missed sessions.", "Prioritise sleep and carbohydrate."],
      "related_metrics": ["tsb", "race_readiness", "peak_phase"]
    },
    {
      "id": "recovery_week", "acronym": "Rec week", "full_name": "Recovery Week", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["recovery week", "recovery weeks"],
      "definition": "A lighter week (about 30–40 % less) every 3–4 weeks to absorb training.",
      "advanced": "Keeps a little intensity; often used for tests (CSS, FTP).",
      "example": "Weeks 4, 8 and 12 in this plan.",
      "why_it_matters": "Prevents accumulated fatigue and lets fitness rise.",
      "coach_use": "Schedules tests at the end of recovery weeks.",
      "how_it_is_calculated": "recovery_week: true in weekly_progression.",
      "recommended_range": "Every 3–4 weeks.",
      "interpretation": { "poor": "Skipped", "average": "Partially lighter", "good": "Respected", "excellent": "Respected with a fitness test afterwards" },
      "tips_to_improve": ["Resist adding extra sessions."],
      "related_metrics": ["rest_day", "tsb", "monotony"]
    },
    {
      "id": "long_session", "acronym": "Long", "full_name": "Long Ride / Long Run", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["long ride", "long run", "long sessions", "longest ride"],
      "definition": "The longest weekly ride and run — the backbone of endurance.",
      "advanced": "Progressively extended (long ride 60 → 130 km, long run 10 → 21 km in this plan); mostly Z2 with race-pace blocks in build.",
      "example": "Long ride 100 km + 6 km brick.",
      "why_it_matters": "Builds endurance, fuelling skills and mental toughness.",
      "coach_use": "Missed long sessions are the first thing to reschedule.",
      "how_it_is_calculated": "Longest ride/run distance of the week vs plan.",
      "recommended_range": "≥ 90 % of planned distance.",
      "interpretation": { "poor": "Missed", "average": "< 90 % of plan", "good": "On plan", "excellent": "On plan with good fuelling and steady pacing" },
      "tips_to_improve": ["Schedule on weekends.", "Practise 60–90 g carbs/h."],
      "related_metrics": ["key_session", "brick", "zone2"]
    },
    {
      "id": "key_session", "acronym": "Key", "full_name": "Key Session", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["key session", "key sessions", "★"],
      "definition": "The most important workouts of the week (marked ★) — protect them.",
      "advanced": "Usually the long ride, long run, one threshold/interval session and one CSS swim.",
      "example": "Sat long ride, Sun long run, Tue run intervals.",
      "why_it_matters": "They drive most adaptation.",
      "coach_use": "If time is short, keep key sessions and drop easy volume.",
      "how_it_is_calculated": "key_session: true in planned_workouts.",
      "recommended_range": "100 % completion.",
      "interpretation": { "poor": "Several missed", "average": "One missed", "good": "All done", "excellent": "All done at target intensity" },
      "tips_to_improve": ["Schedule first, protect from life.", "Arrive rested."],
      "related_metrics": ["compliance_score", "long_session"]
    },
    {
      "id": "transitions", "acronym": "T1/T2", "full_name": "Transitions", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["transitions", "transition", "T1", "T2"],
      "definition": "The changeover from swim to bike (T1) and bike to run (T2).",
      "advanced": "Free time: practised transitions save 1–3 minutes in a 70.3.",
      "example": "Goal: 6 min total transitions.",
      "why_it_matters": "Seconds saved with no fitness needed.",
      "coach_use": "Rehearsed in bricks and race simulations.",
      "how_it_is_calculated": "Race split timing.",
      "recommended_range": "T1 2–4 min, T2 1–2 min.",
      "interpretation": { "poor": "> 8 min total", "average": "6–8 min", "good": "4–6 min", "excellent": "< 4 min" },
      "tips_to_improve": ["Practise wetsuit removal.", "Elastic laces.", "Visualise the transition area."],
      "related_metrics": ["brick", "half_ironman"]
    },
    {
      "id": "half_ironman", "acronym": "70.3", "full_name": "Half Ironman (IRONMAN 70.3)", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["IRONMAN 70.3", "half ironman", "half-ironman", "70.3"],
      "definition": "A triathlon of 1.9 km swim, 90 km bike and 21.1 km run — 70.3 miles in total.",
      "advanced": "Pacing: swim controlled, bike ~75–82 % FTP / Z2–Z3, run ~88–92 % LTHR. Nutrition 60–90 g carbs/h on the bike.",
      "example": "Goal: 31:40 + 2:55:00 + 1:45:30 + 6 min transitions ≈ 5:18:10.",
      "why_it_matters": "The target event that every metric in this dashboard prepares for.",
      "coach_use": "Plan built backwards from race date (2027-02-28).",
      "how_it_is_calculated": "Sum of split times.",
      "recommended_range": "—",
      "interpretation": { "poor": "DNF / walked run", "average": "Finished but faded", "good": "Even pacing", "excellent": "Negative split run at goal pace" },
      "tips_to_improve": ["Follow the plan.", "Rehearse nutrition.", "Pace the bike conservatively."],
      "related_metrics": ["race_pace", "brick", "taper_phase"]
    },

    {
      "id": "pyramidal_training", "acronym": "Pyramidal", "full_name": "Pyramidal Training", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["pyramidal training", "pyramidal", "pyramidal distribution"],
      "definition": "A way of distributing training intensity where most time is easy (Zone 1–2), a smaller part is moderate (Zone 3) and only a little is hard (Zone 4–5) — like a pyramid with a wide base.",
      "advanced": "Typical split: ~70–80 % Z1–Z2, ~15–20 % Z3, ~5–10 % Z4–Z5. Studies of elite endurance athletes (Seiler, Stöggl & Sperlich) show most train pyramidally across the season, shifting toward more polarized patterns close to competition.",
      "example": "A 14-hour week: ~11 h easy, ~2 h tempo/sweet spot, ~1 h intervals.",
      "why_it_matters": "It lets you train a lot without burning out: easy volume builds the engine, moderate work makes race pace efficient, and small doses of hard work raise the ceiling.",
      "coach_use": "Coaches set a zone distribution per phase (e.g. Base 85/10/5 → Peak 70/20/10) and check weekly time-in-zone against it.",
      "how_it_is_calculated": "Time in HR (or power/pace) zones grouped as Z1–Z2 / Z3 / Z4–Z5 as a percentage of total training time.",
      "recommended_range": "Z1–Z2 70–80 %, Z3 15–20 %, Z4–Z5 5–10 %.",
      "interpretation": { "poor": "Most time in Z3 (grey zone)", "average": "< 70 % easy", "good": "Pyramidal shape most weeks", "excellent": "Distribution matches each phase target" },
      "tips_to_improve": ["Keep easy sessions truly easy (HR cap).", "Do moderate work only in planned tempo/sweet-spot sessions.", "Limit hard intervals to 1–2 per week."],
      "benefits": ["Builds a large aerobic engine with low injury risk.", "Trains the exact moderate intensity of 70.3 race pace.", "Allows enough recovery to train swim, bike and run in the same week.", "Sustainable for months without burnout."],
      "principles": ["Most training is performed at low intensity.", "Moderate intensity is strategically introduced.", "High intensity is used sparingly to maximise adaptation while minimising fatigue and injury risk."],
      "related_metrics": ["polarized_training", "threshold_heavy_training", "intensity_distribution", "hr_zones", "zone2"]
    },
    {
      "id": "polarized_training", "acronym": "Polarized", "full_name": "Polarized Training", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["polarized training", "polarised training"],
      "definition": "Training split into mostly easy and some very hard sessions, with almost nothing in the middle (Zone 3).",
      "advanced": "~80 % Z1–Z2, ~0–10 % Z3, ~15–20 % Z4–Z5. Effective for short-to-middle-distance events and for raising VO2max; less race-specific for long-course triathlon.",
      "why_it_matters": "Very effective at raising VO2max, but it under-trains the moderate intensity used in long races.",
      "recommended_range": "Z1–Z2 ~80 %, Z3 < 10 %, Z4–Z5 15–20 %.",
      "related_metrics": ["pyramidal_training", "threshold_heavy_training", "intensity_distribution"]
    },
    {
      "id": "threshold_heavy_training", "acronym": "Threshold-heavy", "full_name": "Threshold-Heavy Training", "category": "Training", "type": "concept", "tags": ["triathlon"],
      "aliases": ["threshold-heavy training", "threshold heavy"],
      "definition": "Training where a large share of sessions are 'comfortably hard' (Zone 3–4).",
      "advanced": "~50 % Z1–Z2, 30–40 % Z3, 10–20 % Z4–Z5. Gives quick early gains but accumulates fatigue and often stalls after 6–8 weeks.",
      "why_it_matters": "It feels productive but often leads to plateaus, chronic fatigue and injury — the classic 'grey zone' trap.",
      "recommended_range": "Avoid as a default pattern.",
      "related_metrics": ["pyramidal_training", "polarized_training", "intensity_distribution", "overtraining_risk"]
    },

    {
      "id": "obj_half_marathon", "acronym": "21.1 km", "full_name": "Half Marathon Performance", "category": "Race Objectives", "type": "objective", "tags": ["triathlon"],
      "aliases": ["half marathon performance", "half marathon"],
      "definition": "Your ability to run 21.1 km at goal pace after swimming and cycling.",
      "why_it_matters": "The run is where most 70.3 races are won or lost — fading in the second half can cost 10–20 minutes.",
      "tips_to_improve": ["Weekly long run.", "Race-pace tempo runs.", "Brick runs.", "Strength for durability."],
      "related_metrics": ["race_pace", "long_session", "brick", "running_economy"]
    },
    {
      "id": "obj_bike_endurance", "acronym": "90 km", "full_name": "Bike Leg Endurance", "category": "Race Objectives", "type": "objective", "tags": ["triathlon"],
      "aliases": ["bike leg endurance", "bike endurance"],
      "definition": "Your ability to ride 90 km at a steady race effort and still run well afterwards.",
      "why_it_matters": "The bike is the longest part of the race (~55 % of total time).",
      "tips_to_improve": ["Progressive long rides.", "Race-effort blocks.", "Practise nutrition on every long ride."],
      "related_metrics": ["long_session", "ftp", "normalized_power", "variability_index"]
    },
    {
      "id": "obj_aerobic_capacity", "acronym": "Aerobic", "full_name": "Aerobic Capacity", "category": "Race Objectives", "type": "objective", "tags": ["triathlon"],
      "aliases": ["aerobic capacity"],
      "definition": "The size and efficiency of your aerobic engine — how much energy you can produce with oxygen.",
      "why_it_matters": "A 70.3 is more than 95 % aerobic. A bigger engine makes every race pace feel easier.",
      "tips_to_improve": ["Consistent Zone 2 volume.", "Occasional VO2max intervals."],
      "related_metrics": ["vo2max", "zone2", "efficiency_factor", "chronic_load"]
    },
    {
      "id": "obj_muscular_endurance", "acronym": "ME", "full_name": "Muscular Endurance", "category": "Race Objectives", "type": "objective", "tags": ["triathlon"],
      "aliases": ["muscular endurance"],
      "definition": "Your muscles' ability to keep producing force for hours without breaking down.",
      "why_it_matters": "Legs, not lungs, are often the limiter late in a 70.3.",
      "tips_to_improve": ["Sweet-spot and threshold intervals.", "Hill work.", "Strength training 2×/week."],
      "related_metrics": ["threshold_training", "ftp", "stride_length"]
    },
    {
      "id": "obj_fatigue_resistance", "acronym": "Durability", "full_name": "Fatigue Resistance", "category": "Race Objectives", "type": "objective", "tags": ["triathlon"],
      "aliases": ["fatigue resistance", "durability"],
      "definition": "How well you maintain pace, power and form when already tired.",
      "why_it_matters": "The best-prepared athletes are not the fastest when fresh — they are the ones who slow down the least.",
      "tips_to_improve": ["Long sessions.", "Bricks.", "Race-pace efforts late in long sessions.", "Good fuelling."],
      "related_metrics": ["hr_drift", "brick", "long_session"]
    },

    {
      "id": "wo_easy", "acronym": "Easy Run", "full_name": "Easy Aerobic Run", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A relaxed, conversational run in Zone 2, sometimes finished with short strides.",
      "why_it_matters": "This workout develops aerobic endurance and increases your ability to sustain effort for long periods with minimal fatigue.",
      "execution": "Keep HR in Zone 2 (you can speak in full sentences). Slow down on hills. Strides: 6 × 20 s fast but relaxed with full recovery.",
      "tips_to_improve": ["Use an HR cap.", "Run on soft surfaces when possible."],
      "contributes_to": ["aerobic_capacity", "half_marathon", "running_economy"],
      "related_metrics": ["zone2", "hr_zones", "cadence"]
    },
    {
      "id": "wo_long_run", "acronym": "Long Run", "full_name": "Long Run Session", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "The longest run of the week, mostly in Zone 2, sometimes with a race-pace finish.",
      "why_it_matters": "This workout builds the durability to run the full half marathon: stronger tendons and muscles, better fat burning and the mental confidence of time on your feet.",
      "execution": "Start slower than you think. Fuel every 30–40 min on runs over 75 min. If a fast finish is planned, hold goal pace (5:00 /km) only in the last kilometres.",
      "tips_to_improve": ["Increase by ≤ 1–2 km per week.", "Practise race gels and drinks."],
      "contributes_to": ["half_marathon", "fatigue_resistance", "aerobic_capacity", "muscular_endurance"],
      "related_metrics": ["long_session", "zone2", "hr_drift"]
    },
    {
      "id": "wo_tempo", "acronym": "Tempo", "full_name": "Tempo / Race-Pace Run", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Sustained efforts at or near half-marathon race pace, with easy running before and after.",
      "why_it_matters": "This workout teaches your body and brain the rhythm of race pace so 5:00 /km feels controlled and familiar on race day.",
      "execution": "Warm up 15–20 min easy. Run the reps at the target pace in the notes — not faster. Cool down easy.",
      "tips_to_improve": ["Even splits.", "Relaxed shoulders and quick cadence."],
      "contributes_to": ["half_marathon", "race_readiness", "running_economy"],
      "related_metrics": ["race_pace", "threshold_training", "pace"]
    },
    {
      "id": "wo_steady", "acronym": "Steady", "full_name": "Steady Run", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A continuous run at upper Zone 2 / low Zone 3.",
      "why_it_matters": "This workout raises the pace you can hold aerobically, bridging easy running and race pace.",
      "execution": "Comfortable but focused; HR should stay below Zone 3's upper limit.",
      "contributes_to": ["aerobic_capacity", "half_marathon"],
      "related_metrics": ["zone2", "hr_zones"]
    },
    {
      "id": "wo_threshold", "acronym": "Threshold Run", "full_name": "Threshold Run", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Repeated efforts of 1.5–3 km around your lactate threshold pace with short recoveries.",
      "why_it_matters": "This workout raises your lactate threshold, so race pace becomes a smaller percentage of your maximum and feels easier.",
      "execution": "Hard but controlled — you could hold it for ~1 hour. Keep reps even; stop if form breaks down.",
      "contributes_to": ["half_marathon", "muscular_endurance", "running_economy"],
      "related_metrics": ["threshold_training", "lthr"]
    },
    {
      "id": "wo_intervals", "acronym": "Intervals", "full_name": "VO2max Interval Run", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Short, fast repetitions (800 m–1.2 km) at 5K–10K pace with jog recoveries.",
      "why_it_matters": "This workout raises your VO2max — the ceiling of your aerobic engine — and improves running economy at speed.",
      "execution": "Thorough warm-up. Reps fast but smooth; full jog recovery. Quality over quantity.",
      "contributes_to": ["aerobic_capacity", "running_economy", "half_marathon"],
      "related_metrics": ["vo2max", "hr_zones", "anaerobic_te"]
    },
    {
      "id": "wo_brick", "acronym": "Brick", "full_name": "Brick Session", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A run started immediately after a bike ride.",
      "why_it_matters": "This workout trains your body to transition from cycling to running efficiently, a critical skill in triathlon racing.",
      "execution": "Change quickly. Start with a quick, light cadence; settle into target pace after 1–2 km. Don't start faster than goal pace.",
      "contributes_to": ["half_marathon", "fatigue_resistance", "race_readiness"],
      "related_metrics": ["brick", "transitions", "cadence"]
    },
    {
      "id": "wo_long_ride", "acronym": "Long Ride", "full_name": "Long Endurance Ride", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "The longest ride of the week, mostly Zone 2, sometimes with race-effort blocks.",
      "why_it_matters": "This workout builds the endurance to ride 90 km at race effort and still have legs to run, and is your main rehearsal for race nutrition.",
      "execution": "Steady power/HR; eat 60–90 g carbs per hour; hold race-effort blocks at the speed in the notes.",
      "tips_to_improve": ["Ride your race bike in race position.", "Practise drinking in aero position."],
      "contributes_to": ["bike_endurance", "aerobic_capacity", "fatigue_resistance", "race_readiness"],
      "related_metrics": ["long_session", "variability_index", "zone2"]
    },
    {
      "id": "wo_bike_endurance", "acronym": "Endurance Ride", "full_name": "Endurance Ride", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A steady Zone 2 ride, often indoors.",
      "why_it_matters": "This workout adds aerobic cycling volume with little fatigue, strengthening your bike-specific endurance.",
      "execution": "Smooth pedalling at 85–95 rpm; HR in Zone 2. Spin-ups if noted.",
      "contributes_to": ["bike_endurance", "aerobic_capacity"],
      "related_metrics": ["zone2", "power_zones"]
    },
    {
      "id": "wo_bike_recovery", "acronym": "Recovery Spin", "full_name": "Recovery Spin", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A very easy ride in Zone 1.",
      "why_it_matters": "This workout increases blood flow to tired muscles and speeds recovery without adding fatigue.",
      "execution": "Truly easy — if in doubt, go easier. Light gear, high cadence.",
      "contributes_to": ["fatigue_resistance"],
      "related_metrics": ["recovery_score", "hr_zones"]
    },
    {
      "id": "wo_sweet_spot", "acronym": "Sweet Spot", "full_name": "Sweet-Spot / Tempo Ride", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Long intervals at 88–94 % of FTP (upper Zone 3).",
      "why_it_matters": "This workout raises your FTP and muscular endurance efficiently, so race power feels easier.",
      "execution": "Hold steady effort for each block; recover 3–5 min easy between.",
      "contributes_to": ["ftp", "muscular_endurance", "bike_endurance"],
      "related_metrics": ["power_zones", "ftp", "threshold_training"]
    },
    {
      "id": "wo_bike_threshold", "acronym": "FTP Session", "full_name": "FTP / Threshold Bike Session", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Intervals at 95–105 % of FTP (Zone 4).",
      "why_it_matters": "This workout improves your Functional Threshold Power, allowing you to sustain higher power outputs during the cycling portion of your race.",
      "execution": "Warm up well; hold each interval steady; full recovery between.",
      "contributes_to": ["ftp", "muscular_endurance"],
      "related_metrics": ["ftp", "intensity_factor", "threshold_training"]
    },
    {
      "id": "wo_swim_endurance", "acronym": "Aerobic Swim", "full_name": "Aerobic Endurance Swim", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Continuous or long-interval swimming at a comfortable aerobic pace.",
      "why_it_matters": "This workout builds swim-specific endurance and lets you practise efficient technique over distance.",
      "execution": "Relaxed breathing, long strokes, consistent pace per 100 m.",
      "contributes_to": ["swim_efficiency", "aerobic_capacity"],
      "related_metrics": ["swolf", "css", "swim_efficiency"]
    },
    {
      "id": "wo_css", "acronym": "CSS Set", "full_name": "CSS Interval Swim", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Repeats of 100–500 m at your Critical Swim Speed with short rests.",
      "why_it_matters": "This workout raises your swim threshold, so your 1:40 /100 m race pace becomes more comfortable.",
      "execution": "Hold the CSS pace on every repeat; 10–20 s rest. Consistency beats speed.",
      "contributes_to": ["swim_efficiency", "race_readiness"],
      "related_metrics": ["css", "stroke_rate"]
    },
    {
      "id": "wo_technique", "acronym": "Technique", "full_name": "Technique & Drill Swim", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A swim focused on drills, pull buoy and stroke mechanics.",
      "why_it_matters": "This workout improves your stroke efficiency — swimming faster for the same effort is the cheapest speed in triathlon.",
      "execution": "Quality over speed: catch-up, fingertip drag, single-arm, sculling. Count strokes per length.",
      "contributes_to": ["swim_efficiency"],
      "related_metrics": ["swolf", "stroke_length"]
    },
    {
      "id": "wo_swim_race_pace", "acronym": "Race-Pace Swim", "full_name": "Race-Pace / Race-Simulation Swim", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Long repeats or a continuous swim at goal race pace (1:40 /100 m).",
      "why_it_matters": "This workout teaches you to hold race pace for the full 1.9 km and builds confidence for the swim start.",
      "execution": "Even pace; practise sighting every 6–8 strokes if possible.",
      "contributes_to": ["swim_efficiency", "race_readiness"],
      "related_metrics": ["race_pace", "css"]
    },
    {
      "id": "wo_swim_recovery", "acronym": "Recovery Swim", "full_name": "Recovery Swim", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Short, very easy swim after a hard day.",
      "why_it_matters": "This workout loosens the body and speeds recovery while maintaining feel for the water.",
      "execution": "Easy, smooth strokes; mix in backstroke.",
      "contributes_to": ["swim_efficiency", "fatigue_resistance"],
      "related_metrics": ["recovery_score"]
    },
    {
      "id": "wo_strength", "acronym": "Strength", "full_name": "Strength & Mobility Session", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "Gym work for hips, glutes, legs, core and mobility, including plyometrics.",
      "why_it_matters": "This workout makes your body more resilient to training load and improves running economy and power on the bike.",
      "execution": "Controlled technique; 2–4 sets of 6–12 reps; avoid heavy legs before key sessions.",
      "contributes_to": ["muscular_endurance", "running_economy", "fatigue_resistance"],
      "related_metrics": ["gct", "gct_balance", "running_economy"]
    },
    {
      "id": "wo_test", "acronym": "Test", "full_name": "Fitness Test", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A standardised all-out effort (e.g. 400 m + 200 m CSS test, 20-min FTP test).",
      "why_it_matters": "This workout measures your current fitness so training zones and race targets stay accurate.",
      "execution": "Do it rested (end of a recovery week); warm up thoroughly; pace evenly.",
      "contributes_to": ["race_readiness", "swim_efficiency"],
      "related_metrics": ["css", "ftp", "lthr"]
    },
    {
      "id": "wo_race_sim", "acronym": "Race Sim", "full_name": "Race-Pace Session", "category": "Workouts", "type": "workout", "tags": ["triathlon"],
      "definition": "A session that rehearses race pace, pacing strategy and nutrition.",
      "why_it_matters": "This workout builds confidence and tells you exactly how race pace feels after hours of effort.",
      "execution": "Use race equipment and nutrition; hold the planned pace, not faster.",
      "contributes_to": ["race_readiness", "fatigue_resistance"],
      "related_metrics": ["race_pace", "brick"]
    }
  ],

  "charts": {
    "ch-sport": {
      "title": "Sport distribution", "represents": "Hours spent in each sport over the selected window.",
      "interpret": "Compare slices with the plan's emphasis: for a 70.3, bike usually takes ~45 %, run ~25–30 %, swim ~20 %, plus strength.",
      "warning_signs": ["One sport missing or very small.", "Strength > 25 % of time at the expense of endurance."],
      "positive_indicators": ["Balance similar to the plan's weekly distances."],
      "actions": ["Reschedule missed swim/run sessions first — they're usually the limiter."],
      "related": ["training_volume", "compliance_score"]
    },
    "ch-weekHoursOv": {
      "title": "Weekly hours — planned vs actual", "represents": "Grey bars = planned hours; coloured bars = actual hours (green on target, yellow/red off target). * = week in progress (plan prorated).",
      "interpret": "Actual bars should be close to grey bars (±10 %).",
      "warning_signs": ["Actual > 115 % of plan (overreaching).", "Actual < 85 % for 2+ weeks (undertraining)."],
      "positive_indicators": ["Steady progression and lighter recovery weeks."],
      "actions": ["Adjust next week's plan to life constraints rather than cramming."],
      "related": ["training_volume", "compliance_score"]
    },
    "ch-radar": {
      "title": "Athlete profile radar", "represents": "Seven 0–100 scores: Fitness, Freshness, Recovery, Efficiency, Consistency, Compliance and Low overtraining risk — now (blue) vs 7 days ago (dashed).",
      "interpret": "A larger, rounder shape = a well-balanced athlete. Dents show the limiter.",
      "warning_signs": ["Freshness and Low-risk shrinking together.", "Efficiency dropping while Fitness rises."],
      "positive_indicators": ["Shape growing week on week.", "No axis below 50."],
      "actions": ["Work on the smallest axis first."],
      "related": ["fitness_score", "fatigue_score", "recovery_score", "efficiency_factor", "consistency", "compliance_score", "overtraining_risk"]
    },
    "ch-readinessTrend": {
      "title": "Readiness trend", "represents": "Daily Readiness, Fitness, Fatigue and Overtraining-risk scores over 56 days.",
      "interpret": "Readiness dips after hard days and rebounds after rest; Fitness should trend upward.",
      "warning_signs": ["Readiness below 35 for several days.", "Risk line above 60.", "Fatigue rising for 2+ weeks without a recovery dip."],
      "positive_indicators": ["Saw-tooth readiness pattern (hard/easy).", "Fitness rising steadily."],
      "actions": ["Schedule key sessions on high-readiness days; rest when it is low."],
      "related": ["readiness_score", "fitness_score", "fatigue_score", "overtraining_risk"]
    },
    "ch-hours": {
      "title": "Duration — planned vs actual", "represents": "Weekly training hours planned vs completed.",
      "interpret": "Coloured bars show compliance; aim for ±10 %.",
      "warning_signs": ["Repeated under-delivery.", "Big over-delivery in recovery weeks."],
      "positive_indicators": ["Consistent completion."],
      "actions": ["Protect time for key sessions in your calendar."],
      "related": ["training_volume", "compliance_score"]
    },
    "ch-distance": {
      "title": "Distance by sport — planned vs actual", "represents": "Stacked swim/bike/run km: light bars = plan, solid bars = actual.",
      "interpret": "Each sport's solid segment should match its light segment.",
      "warning_signs": ["Swim or run segment much smaller than plan.", "Bike far above plan compensating for missed runs."],
      "positive_indicators": ["All three sports close to plan."],
      "actions": ["Rebalance next week toward the under-delivered sport."],
      "related": ["training_volume", "long_session"]
    },
    "ch-loadCmp": {
      "title": "Training load — planned vs actual", "represents": "Weekly training load planned vs actual, with load compliance % as a line.",
      "interpret": "Load combines duration and intensity, so it can be off-plan even if hours match.",
      "warning_signs": ["Load > plan with hours on plan → sessions too intense.", "Compliance line below 70."],
      "positive_indicators": ["Load within ±15 % every week."],
      "actions": ["If load is too high, slow easy sessions; if too low, check missed key sessions."],
      "related": ["training_load", "tss", "intensity_factor"]
    },
    "ch-elevCmp": {
      "title": "Elevation — planned vs actual", "represents": "Weekly metres climbed (run + bike + hike) vs plan.",
      "interpret": "Matching elevation prepares you for the course profile.",
      "warning_signs": ["Very flat training before a hilly race."],
      "positive_indicators": ["Elevation tracking plan."],
      "actions": ["Route long rides over hills."],
      "related": ["elevation_gain"]
    },
    "ch-paceCmp": {
      "title": "Run pace — planned range vs actual", "represents": "Green floating bars = planned weekly average run pace range; red dots = actual distance-weighted average pace. The axis is inverted (faster = higher).",
      "interpret": "Dots inside the bars = right intensity. Dots above = running too fast on average.",
      "warning_signs": ["Dots above the range with high HR (easy runs too hard).", "Dots below with high HR (fatigue)."],
      "positive_indicators": ["Dots in range with falling HR over weeks."],
      "actions": ["Slow easy runs; keep fast running for planned sessions."],
      "related": ["avg_pace", "pace", "zone2"]
    },
    "ch-zoneCmp": {
      "title": "HR zones — planned vs actual", "represents": "Share of training time in Z1–Z2, Z3 and Z4–Z5: light = plan, solid = actual.",
      "interpret": "Solid colours should mirror the light ones (e.g. 85/10/5 in base).",
      "warning_signs": ["Yellow Z3 segment much larger than plan (grey zone)."],
      "positive_indicators": ["Green Z1–Z2 segment matching plan."],
      "actions": ["Use HR caps on easy sessions."],
      "related": ["intensity_distribution", "time_in_zone", "hr_zones"]
    },
    "ch-cadenceCmp": {
      "title": "Cadence — planned range vs actual", "represents": "Each run's average cadence (red) against the planned range (green band).",
      "interpret": "Points inside the band = on target.",
      "warning_signs": ["Consistently below the band.", "Cadence dropping on long runs (fatigue)."],
      "positive_indicators": ["Gradual rise into the band."],
      "actions": ["Strides and metronome runs."],
      "related": ["cadence", "running_economy"]
    },
    "ch-recoveryCmp": {
      "title": "Recovery metrics — planned vs actual", "represents": "Bars: planned max vs actual average recovery hours per session. Lines: ACWR actual vs plan maximum, and TSB.",
      "interpret": "Actual recovery bars should stay below planned; ACWR below its dashed red line.",
      "warning_signs": ["ACWR above plan max.", "Average recovery hours above plan (sessions too hard)."],
      "positive_indicators": ["ACWR within range, TSB between −25 and +5."],
      "actions": ["Add a rest day or reduce intensity next week."],
      "related": ["recovery_time", "acwr", "tsb"]
    },
    "ch-workoutCmp": {
      "title": "Planned workouts vs execution", "represents": "Each planned workout with the selected metric: planned (grey or green range) vs actual (coloured bar or red dot).",
      "interpret": "Missing actual bars = missed workouts. Dots outside green ranges = off-target execution.",
      "warning_signs": ["Missing key sessions.", "Repeated HR above planned range."],
      "positive_indicators": ["Actual matching planned for key sessions."],
      "actions": ["Reschedule missed key sessions; adjust pacing next time."],
      "related": ["compliance_score", "key_session"]
    },
    "ch-load": {
      "title": "Training load progression", "represents": "Daily load (bars), fitness CTL (blue), fatigue ATL (orange) and form TSB (green dashed, right axis).",
      "interpret": "CTL should rise slowly; ATL spikes after hard days; TSB negative in training, positive before races.",
      "warning_signs": ["TSB below −30.", "CTL falling for weeks.", "ATL far above CTL for a long time."],
      "positive_indicators": ["CTL rising 3–7 per week.", "Regular TSB rebounds after recovery days."],
      "actions": ["Use recovery weeks to let TSB rebound; avoid long gaps that drop CTL."],
      "related": ["chronic_load", "acute_load", "tsb", "training_load"]
    },
    "ch-acwr": {
      "title": "Acute:chronic workload ratio", "represents": "Daily ACWR with reference lines at 0.8, 1.3 and 1.5.",
      "interpret": "Stay in the green band (0.8–1.3).",
      "warning_signs": ["Above 1.5 (injury-risk zone).", "Below 0.8 for long periods (detraining)."],
      "positive_indicators": ["Smooth line inside the band."],
      "actions": ["Cap increases at ~10 %/week; return gradually after missed days."],
      "related": ["acwr", "overtraining_risk"]
    },
    "ch-monotony": {
      "title": "Monotony & strain", "represents": "Foster's weekly strain (bars) and monotony (line) with a 2.0 warning line.",
      "interpret": "Monotony should stay under 2; strain should rise gradually.",
      "warning_signs": ["Monotony above 2 together with rising strain."],
      "positive_indicators": ["Low monotony with progressive strain."],
      "actions": ["Add a rest day and make easy days easier."],
      "related": ["monotony", "strain"]
    },
    "ch-te": {
      "title": "Aerobic Training Effect distribution", "represents": "Number of sessions in each aerobic TE category, split by sport.",
      "interpret": "Expect many 'Maintaining' sessions and 2–4 'Improving' per week.",
      "warning_signs": ["Many 'Highly improving' or 'Overreaching' sessions.", "No 'Improving' sessions at all."],
      "positive_indicators": ["Mostly Maintaining with weekly Improving sessions."],
      "actions": ["Make key sessions purposeful; keep others easy."],
      "related": ["aerobic_te", "training_effect"]
    },
    "ch-intensity": {
      "title": "Workout intensity", "represents": "Hours by intensity class (Recovery, Endurance, Tempo, Threshold, VO2max) derived from IF.",
      "interpret": "Endurance should dominate.",
      "warning_signs": ["Tempo is the largest slice."],
      "positive_indicators": ["Endurance + Recovery ≥ 70 %."],
      "actions": ["Polarise: slow easy work, structure hard work."],
      "related": ["workout_intensity", "intensity_factor", "intensity_distribution"]
    },
    "ch-zones": {
      "title": "Time in HR zones", "represents": "Total hours in each HR zone over the window (estimated when the export lacks zone data).",
      "interpret": "Z1–Z2 should be the largest part.",
      "warning_signs": ["Z3 larger than Z2."],
      "positive_indicators": ["~80 % in Z1–Z2."],
      "actions": ["Run and ride easy days with HR caps."],
      "related": ["time_in_zone", "hr_zones", "intensity_distribution"]
    },
    "ch-zonesWeekly": {
      "title": "Weekly HR zone distribution", "represents": "Hours per zone for each week (stacked).",
      "interpret": "Shows how intensity changes week to week.",
      "warning_signs": ["Growing Z3/Z4 share during base phase."],
      "positive_indicators": ["Stable Z2 base with planned Z4 sessions."],
      "actions": ["Compare with the planned distribution in Plan vs Actual."],
      "related": ["time_in_zone", "hr_zones"]
    },
    "ch-ef": {
      "title": "Running efficiency factor", "represents": "EF (speed per heartbeat) for each run plus a trend line.",
      "interpret": "A rising trend = aerobic improvement.",
      "warning_signs": ["Falling trend while training load rises (fatigue)."],
      "positive_indicators": ["Gradual upward trend."],
      "actions": ["If falling, add recovery and check sleep, heat and nutrition."],
      "related": ["efficiency_factor", "performance_condition"]
    },
    "ch-hrPace": {
      "title": "HR vs pace", "represents": "Each run as a dot: x = pace (faster to the right), y = average HR. Darker dots are more recent.",
      "interpret": "Over time dots should move right (faster) and/or down (lower HR).",
      "warning_signs": ["Recent dots higher (more HR) at the same pace."],
      "positive_indicators": ["Recent dots lower-right of older ones."],
      "actions": ["Keep building Zone 2 volume."],
      "related": ["efficiency_factor", "avg_hr", "pace"]
    },
    "ch-pace": {
      "title": "Pace evolution", "represents": "Average pace (solid), best pace (dashed) and average HR (blue, right axis) per run. Pace axis inverted.",
      "interpret": "Faster pace at equal HR = fitness gain. Large avg–best gap = surges or intervals.",
      "warning_signs": ["Slower pace with higher HR.", "All runs at the same moderate pace."],
      "positive_indicators": ["Variety: easy slow runs and faster key sessions."],
      "actions": ["Differentiate easy and quality days."],
      "related": ["pace", "avg_pace", "best_pace", "avg_hr"]
    },
    "ch-pc": {
      "title": "Performance condition", "represents": "Per-run performance condition (−20 to +20): green positive, red negative.",
      "interpret": "Shows day-to-day freshness relative to your baseline.",
      "warning_signs": ["Several consecutive negative bars."],
      "positive_indicators": ["Mostly positive bars, especially after recovery days."],
      "actions": ["After 3 negative runs, take an easy day."],
      "related": ["performance_condition", "efficiency_factor", "readiness_score"]
    },
    "ch-vo2": {
      "title": "VO2max evolution", "represents": "Per-run VO2max estimates (dots), 5-run rolling median (green) and plan target (yellow dashed).",
      "interpret": "Look at the green line trend, not single dots (heat, hills and altitude cause noise).",
      "warning_signs": ["Rolling line declining for 3+ weeks."],
      "positive_indicators": ["Rolling line above the target and rising."],
      "actions": ["Add VO2max intervals if it plateaus."],
      "related": ["vo2max"]
    },
    "ch-dyn-avgCadence": {
      "title": "Cadence trend", "represents": "Average cadence per run with the target line.",
      "interpret": "Points should approach the dashed target over weeks.",
      "warning_signs": ["Falling cadence."], "positive_indicators": ["Gradual increase toward target."],
      "actions": ["Metronome and strides."], "related": ["cadence"]
    },
    "ch-dyn-strideLength": {
      "title": "Stride length trend", "represents": "Average stride length per run with the target.",
      "interpret": "Should rise with fitness and speed, not by over-striding.",
      "warning_signs": ["Falling at the same pace."], "positive_indicators": ["Rising with stable cadence."],
      "actions": ["Hill sprints and strength."], "related": ["stride_length"]
    },
    "ch-dyn-gct": {
      "title": "Ground contact time trend", "represents": "Average GCT per run with the target.",
      "interpret": "Lower is better; it also falls naturally at faster paces.",
      "warning_signs": ["Rising GCT at the same pace (fatigue)."], "positive_indicators": ["Falling toward target."],
      "actions": ["Plyometrics."], "related": ["gct"]
    },
    "ch-dyn-verticalOscillation": {
      "title": "Vertical oscillation trend", "represents": "Average bounce per run with the target.",
      "interpret": "Lower is better.", "warning_signs": ["Rising values."], "positive_indicators": ["Falling toward target."],
      "actions": ["Drills and cadence work."], "related": ["vertical_oscillation"]
    },
    "ch-dyn-verticalRatio": {
      "title": "Vertical ratio trend", "represents": "Bounce ÷ stride length per run with the target.",
      "interpret": "Lower is better; best overall efficiency indicator from running dynamics.",
      "warning_signs": ["Rising values."], "positive_indicators": ["Falling toward target."],
      "actions": ["Cadence + strides + plyometrics."], "related": ["vertical_ratio"]
    },
    "ch-dyn-gctBalance": {
      "title": "GCT balance trend", "represents": "Left-leg share of ground contact per run; target 50 %.",
      "interpret": "Close to 50 % is ideal.", "warning_signs": ["Sudden change > 1.5 %."], "positive_indicators": ["Stable 49–51 %."],
      "actions": ["Single-leg strength; check niggles."], "related": ["gct_balance"]
    },
    "ch-recTimeline": {
      "title": "Recovery timeline", "represents": "Remaining recovery hours at the end of each day (blue area) and daily load (bars).",
      "interpret": "Peaks after hard sessions should come down before the next key session.",
      "warning_signs": ["Area never returning near zero for a week."],
      "positive_indicators": ["Regular returns to low values."],
      "actions": ["Place easy days after peaks."],
      "related": ["recovery_time", "recovery_score"]
    },
    "ch-recActivity": {
      "title": "Recovery time per activity", "represents": "Estimated (or Garmin) recovery hours generated by each activity, coloured by sport.",
      "interpret": "Tall bars = demanding sessions.",
      "warning_signs": ["Tall bars on consecutive days."],
      "positive_indicators": ["Tall bars separated by short ones."],
      "actions": ["Avoid stacking high-recovery sessions."],
      "related": ["recovery_time", "training_effect"]
    },
    "ch-plan-weeks": {
      "title": "Season overview", "represents": "Planned weekly hours (bars, coloured by phase) and planned training load (line) for every week. The highlighted bar is the week you are exploring; click any bar to open it.",
      "interpret": "Load rises in steps of 3 weeks followed by a lighter recovery week, peaks before the taper and then drops sharply into race week.",
      "warning_signs": ["Several hard weeks in a row without a dip.", "Weekly load jumping more than ~10–15 %."],
      "positive_indicators": ["Saw-tooth progression with regular recovery weeks.", "Highest load 3–4 weeks before the race."],
      "actions": ["Click a week to see why it matters and which workouts it contains."],
      "related": ["training_load", "recovery_week", "taper_phase"]
    },
    "ch-pyramid": {
      "title": "Pyramidal intensity distribution", "represents": "The share of training time in each intensity band for a pyramidal model: a wide easy base, a smaller moderate layer and a narrow hard top.",
      "interpret": "The wider the bar, the more of your training happens at that intensity.",
      "warning_signs": ["In your own data, a Z3 layer as wide as Z1–Z2 means too much grey-zone training."],
      "positive_indicators": ["Your weekly zone chart has the same pyramid shape."],
      "actions": ["Compare with the HR zone charts in the Heart Rate and Plan vs Actual tabs."],
      "related": ["pyramidal_training", "intensity_distribution", "hr_zones"]
    },
    "ch-models": {
      "title": "Training models and your plan", "represents": "Zone distribution of pyramidal, polarized and threshold-heavy models, followed by the planned distribution of each phase of your plan.",
      "interpret": "Your phases should look pyramidal: green dominant, yellow moderate, red small. Notice how Z3/Z4–Z5 grow from Base to Peak and shrink in the taper.",
      "warning_signs": ["A phase that looks threshold-heavy."],
      "positive_indicators": ["Gradual shift toward race-specific intensity, then back to easy in the taper."],
      "actions": ["Check that your actual distribution follows the plan in Plan vs Actual."],
      "related": ["pyramidal_training", "polarized_training", "threshold_heavy_training"]
    },
    "ch-week-dist": {
      "title": "Weekly volume by sport", "represents": "Planned hours per sport for the selected week (from scheduled workouts, or estimated from the planned km when workouts are not detailed yet).",
      "interpret": "For a 70.3, bike usually takes the biggest share, then run, then swim, plus 1–2 h of gym.",
      "warning_signs": ["A sport missing for the whole week."],
      "positive_indicators": ["Balanced distribution matching the phase objective."],
      "actions": ["If one sport is your limiter, protect those sessions first."],
      "related": ["training_volume"]
    },
    "ch-goal-map": {
      "title": "This week builds…", "represents": "How many planned minutes of this week contribute to each race objective (a workout can contribute to several).",
      "interpret": "Longer bars = more emphasis this week. The emphasis shifts by phase: aerobic capacity in Base, threshold and race-specific objectives in Build/Peak.",
      "warning_signs": ["An objective that never appears for many weeks."],
      "positive_indicators": ["Emphasis that matches the phase purpose."],
      "actions": ["Click an objective chip on a workout to learn how it helps on race day."],
      "related": ["obj_half_marathon", "obj_bike_endurance", "obj_aerobic_capacity", "race_readiness"]
    },
    "ch-journey": {
      "title": "Readiness journey", "represents": "Planned progression of long ride and long run distance (left axis) and projected fitness CTL (right axis) week by week. Dots show what you actually achieved (when Garmin data are loaded). The shaded bar marks the current week.",
      "interpret": "Your capacity should grow toward the race distances before the taper. CTL is projected by assuming you complete every planned week.",
      "warning_signs": ["Actual dots far below the planned lines."],
      "positive_indicators": ["Actual dots on or near the planned lines."],
      "actions": ["If you fall behind, prioritise long sessions and key workouts rather than adding extra volume."],
      "related": ["long_session", "chronic_load", "race_readiness"]
    }
  },

  "ui_help": {
    "g-compliance": "compliance_score", "g-readiness-ov": "readiness_score", "g-readiness": "readiness_score",
    "g-fitness": "fitness_score", "g-fatigue": "fatigue_score", "g-recovery": "recovery_score", "g-risk": "overtraining_risk"
  },

  "phase_keywords": { "base": ["base", "foundation", "prep"], "build": ["build"], "peak": ["peak", "specific"], "taper": ["taper"] },

  "phases": {
    "base": {
      "label": "Base", "color": "#34d399", "help": "base_phase",
      "purpose": "Build the aerobic engine and the durability your body needs to absorb harder training later.",
      "athlete_points": ["Build aerobic foundation.", "Improve endurance.", "Develop consistency.", "Improve technique.", "Prepare the body for future load."],
      "adaptations": ["More mitochondria and capillaries in working muscles.", "Better fat burning at easy paces.", "Stronger heart: lower HR at the same pace.", "Tendons, bones and ligaments adapt to running volume.", "Smoother, more efficient swim technique."],
      "focus": ["Zone 2 volume in all three sports.", "Swim technique and CSS sets.", "Strength training 2×/week.", "Gradual long ride and long run progression."],
      "workouts": "Mostly easy, conversational sessions; one or two controlled tempo/threshold sessions per week; drills and strides.",
      "fatigue": "Low – moderate", "fatigue_level": 2,
      "kpis": ["Weekly hours vs plan", "Efficiency factor rising", "Resting HR stable or falling", "Z1–Z2 ≥ 80 % of time", "Consistency ≥ 80"],
      "race_connection": "Every hour of easy training now makes the 5+ hours of race day feel more manageable."
    },
    "build": {
      "label": "Build", "color": "#60a5fa", "help": "build_phase",
      "purpose": "Convert the aerobic base into race-specific fitness: a higher threshold, a faster sustainable race pace and stronger muscles.",
      "athlete_points": ["Increase race-specific fitness.", "Improve threshold performance.", "Increase sustainable race pace.", "Introduce higher intensity sessions."],
      "adaptations": ["Higher lactate threshold (LTHR, FTP, CSS).", "Better lactate clearance.", "Muscular endurance for long efforts at race power.", "Better tolerance of running off the bike."],
      "focus": ["Threshold and sweet-spot intervals.", "Weekly brick sessions.", "Race-pace blocks inside long sessions.", "Practising race nutrition."],
      "workouts": "Two to three structured key sessions per week, longer rides and runs with race-pace segments, weekly brick.",
      "fatigue": "Moderate – high", "fatigue_level": 3,
      "kpis": ["FTP / CSS / threshold pace improving", "Key-session completion", "ACWR 0.8–1.3", "Form (TSB) between −30 and −10"],
      "race_connection": "Raises the speed you can hold for 90 km of cycling and 21.1 km of running."
    },
    "peak": {
      "label": "Peak", "color": "#f97316", "help": "peak_phase",
      "purpose": "Sharpen race-specific performance with the biggest, most race-like sessions of the season.",
      "athlete_points": ["Maximize event-specific performance.", "Simulate race demands.", "Refine pacing strategy.", "Increase confidence."],
      "adaptations": ["Race-pace efficiency and economy.", "Fuelling and gut tolerance at race intensity.", "Mental confidence and pacing judgement.", "Season-high fitness (CTL)."],
      "focus": ["Race simulations (long bricks at goal pace).", "Open-water swims.", "Pacing strategy rehearsal.", "Equipment and nutrition tests."],
      "workouts": "Long race-specific sessions, the highest weekly volume, few but very specific intense efforts.",
      "fatigue": "High", "fatigue_level": 4,
      "kpis": ["CTL at season high", "Race pace held in bricks", "Overtraining risk low", "Performance condition positive"],
      "race_connection": "Teaches body and mind exactly what race day will feel like."
    },
    "taper": {
      "label": "Taper", "color": "#a78bfa", "help": "taper_phase",
      "purpose": "Shed accumulated fatigue while keeping fitness so you arrive fresh and sharp on race day.",
      "athlete_points": ["Reduce fatigue.", "Maintain fitness.", "Maximize freshness.", "Arrive at race day ready to perform."],
      "adaptations": ["Muscle glycogen fully restored.", "Damaged muscle tissue repaired.", "Higher readiness and HRV.", "Fitness (CTL) maintained while form (TSB) rises."],
      "focus": ["Volume reduced 40–60 %.", "Short race-pace efforts to stay sharp.", "Sleep, nutrition and race logistics."],
      "workouts": "Shorter sessions with brief race-pace efforts; plenty of rest.",
      "fatigue": "Low", "fatigue_level": 1,
      "kpis": ["TSB +5 to +20 on race day", "Readiness ≥ 75", "Resting HR normal"],
      "race_connection": "A good taper can improve your race time by 2–3 %."
    },
    "other": {
      "label": "Training", "color": "#94a3b8", "help": "training_volume",
      "purpose": "A training block of your plan.", "athlete_points": [], "adaptations": [], "focus": [], "workouts": "", "fatigue": "—", "fatigue_level": 2, "kpis": [],
      "race_connection": "Every block contributes to race-day fitness."
    }
  },
  "recovery_week_info": {
    "label": "Recovery week", "help": "recovery_week",
    "text": "Volume drops so your body can absorb the previous weeks. Fitness is built during recovery, not during the workouts themselves — resist the urge to add extra sessions."
  },
  "race_info": {
    "label": "Race Day", "color": "#facc15", "help": "half_ironman",
    "text": "1.9 km swim, 90 km bike and 21.1 km run. Execute your pacing plan, fuel early and often, and run your own race."
  },

  "training_models": {
    "pyramidal": { "label": "Pyramidal", "help": "pyramidal_training", "z12": 77, "z3": 16, "z45": 7, "summary": "Mostly easy, some moderate, a little hard. Builds endurance while limiting high-intensity fatigue." },
    "polarized": { "label": "Polarized", "help": "polarized_training", "z12": 80, "z3": 5, "z45": 15, "summary": "Easy or very hard, almost nothing in between. Emphasizes aerobic volume and focused high-intensity work." },
    "threshold": { "label": "Threshold-heavy", "help": "threshold_heavy_training", "z12": 50, "z3": 35, "z45": 15, "summary": "Lots of 'comfortably hard'. Quick early gains, then fatigue and plateaus." }
  },

  "objectives": {
    "half_marathon": { "label": "Half Marathon Performance", "icon": "🏃", "color": "#f87171", "help": "obj_half_marathon" },
    "bike_endurance": { "label": "Bike Leg Endurance", "icon": "🚴", "color": "#60a5fa", "help": "obj_bike_endurance" },
    "swim_efficiency": { "label": "Swim Efficiency", "icon": "🏊", "color": "#34d399", "help": "swim_efficiency" },
    "ftp": { "label": "FTP Development", "icon": "⚡", "color": "#facc15", "help": "ftp" },
    "aerobic_capacity": { "label": "Aerobic Capacity", "icon": "❤️", "color": "#fb7185", "help": "obj_aerobic_capacity" },
    "muscular_endurance": { "label": "Muscular Endurance", "icon": "💪", "color": "#fbbf24", "help": "obj_muscular_endurance" },
    "fatigue_resistance": { "label": "Fatigue Resistance", "icon": "🛡️", "color": "#a78bfa", "help": "obj_fatigue_resistance" },
    "running_economy": { "label": "Running Economy", "icon": "👟", "color": "#fb923c", "help": "running_economy" },
    "race_readiness": { "label": "Race Readiness", "icon": "🏁", "color": "#22c55e", "help": "race_readiness" }
  },

  "workout_types": {
    "run:easy": "wo_easy", "run:long run": "wo_long_run", "run:tempo": "wo_tempo", "run:steady": "wo_steady",
    "run:threshold": "wo_threshold", "run:intervals": "wo_intervals", "run:brick": "wo_brick",
    "bike:long ride": "wo_long_ride", "bike:endurance": "wo_bike_endurance", "bike:recovery": "wo_bike_recovery",
    "bike:sweet spot": "wo_sweet_spot", "bike:tempo": "wo_sweet_spot", "bike:threshold": "wo_bike_threshold", "bike:ftp": "wo_bike_threshold",
    "swim:endurance": "wo_swim_endurance", "swim:css": "wo_css", "swim:technique": "wo_technique",
    "swim:race pace": "wo_swim_race_pace", "swim:race simulation": "wo_swim_race_pace", "swim:recovery": "wo_swim_recovery", "swim:test": "wo_test",
    "strength": "wo_strength", "brick": "wo_brick", "test": "wo_test", "race pace": "wo_race_sim", "race simulation": "wo_race_sim",
    "long run": "wo_long_run", "long ride": "wo_long_ride", "intervals": "wo_intervals", "vo2max": "wo_intervals", "recovery": "wo_bike_recovery"
  },
  "sport_defaults": { "run": "wo_easy", "bike": "wo_bike_endurance", "swim": "wo_swim_endurance", "strength": "wo_strength" }
};
