#!/usr/bin/env node
/*
 * Zero-dependency headless regression checks for the Athlete Performance Analyzer.
 * Uses the Node-exported analysis core (require('../script.js')) with a synthetic,
 * non-sensitive CSV fixture. No DOM, no network, no external packages.
 *
 * Run from the repo root: node tests/regression.js
 */
'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const A = require(path.join(ROOT, 'script.js'));
const CSV_TEXT = fs.readFileSync(path.join(__dirname, 'fixtures', 'sample_activities.csv'), 'utf8');
const PLAN_JSON = JSON.parse(fs.readFileSync(path.join(ROOT, 'training_plan.json'), 'utf8'));
const NOW = new Date(2026, 10, 15, 23, 59, 0); // 15 Nov 2026, matches end of fixture

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok ${passed} - ${name}`);
  } catch (err) {
    console.error(`not ok - ${name}`);
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}

function approx(actual, expected, tolerance, msg) {
  assert.ok(Number.isFinite(actual), `${msg || 'value'} should be finite, got ${actual}`);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${msg || 'value'}: expected ${expected} ± ${tolerance}, got ${actual}`);
}

/* ---------- 1. Core API export ---------- */
check('core API exposes expected modules', () => {
  const expected = ['CONFIG', 'U', 'CSV', 'Garmin', 'Plan', 'Metrics', 'LoadModel', 'Readiness',
    'Compare', 'Insights', 'Engine', 'Score', 'Help', 'PlanView'];
  expected.forEach(k => assert.ok(A[k], `missing export: ${k}`));
  assert.equal(typeof A.Engine.analyze, 'function');
  assert.equal(typeof A.Garmin.parse, 'function');
  assert.equal(typeof A.Plan.normalize, 'function');
});

/* ---------- 2. CSV parsing / normalization ---------- */
const parsed = A.Garmin.parse(CSV_TEXT);
check('fixture CSV parses all rows', () => {
  assert.equal(parsed.skipped, 0);
  assert.equal(parsed.activities.length, 20);
  assert.deepEqual(parsed.unmapped, []);
});

check('sports are classified correctly', () => {
  const counts = {};
  parsed.activities.forEach(a => { counts[a.sport] = (counts[a.sport] || 0) + 1; });
  assert.deepEqual(counts, { run: 8, strength: 3, bike: 7, swim: 2 });
});

check('swim distance converts metres to km and pace is per 100 m', () => {
  const swim = parsed.activities.find(a => a.title === 'Pool swim');
  approx(swim.distanceKm, 3.5, 1e-9, 'swim distanceKm');
  approx(swim.paceSec, 110, 1e-9, 'swim paceSec (1:50)');
});

check('GCT balance keeps left-side percentage', () => {
  const run = parsed.activities.find(a => a.title === 'Easy aerobic run');
  approx(run.gctBalance, 50.2, 1e-9, 'gctBalance');
});

check('indoor ride with no distance is flagged indoor', () => {
  const indoor = parsed.activities.find(a => a.title === 'Indoor trainer ride');
  assert.equal(indoor.sport, 'bike');
  assert.equal(indoor.indoor, true);
  assert.equal(indoor.distanceKm, null);
});

check('Spanish headers and semicolon delimiter are supported', () => {
  const csv = [
    'Tipo de actividad;Fecha;Título;Distancia;Tiempo;FC media;FC máxima;Avg Run Cadence',
    'Carrera;2026-10-15 07:00;Carrera fácil;6;35:00;138;152;172',
    'Natación;2026-10-16 07:00;Piscina;2.000;40:00;135;150;'
  ].join('\n');
  const p = A.Garmin.parse(csv);
  assert.equal(p.activities.length, 2);
  assert.equal(p.activities[0].sport, 'run');
  assert.equal(p.activities[1].sport, 'swim');
  approx(p.activities[1].distanceKm, 2, 1e-9, 'Spanish header swim distance');
});

/* ---------- 3. Engine results ---------- */
const noPlan = A.Engine.analyze(CSV_TEXT, null, { now: NOW });
const withPlan = A.Engine.analyze(CSV_TEXT, PLAN_JSON, { now: NOW });
check('analysis without plan succeeds', () => {
  assert.equal(noPlan.allActs.length, 20);
  assert.equal(noPlan.plan.hasPlan, false);
  assert.equal(noPlan.weeks.length, 0);
  assert.equal(noPlan.compliance.score, null);
  assert.ok(noPlan.readinessNow, 'readinessNow should exist');
  assert.ok(Number.isFinite(noPlan.readinessNow.readiness));
  assert.ok(Array.isArray(noPlan.insights.alerts));
  assert.ok(Array.isArray(noPlan.insights.recommendations));
});

const byDay = (acts, day, title) => acts.find(a =>
  a.title === title && `${a.date.getFullYear()}-${String(a.date.getMonth() + 1).padStart(2, '0')}-${String(a.date.getDate()).padStart(2, '0')}` === day);

check('load source precedence: Garmin > TSS > hrTSS', () => {
  const garmin = byDay(noPlan.allActs, '2026-10-17', 'Long ride');
  assert.equal(garmin.loadSource, 'Garmin');
  approx(garmin.load, 145, 1e-9, 'Garmin load');
  const tss = byDay(noPlan.allActs, '2026-10-21', 'Sweet spot ride');
  assert.equal(tss.loadSource, 'TSS');
  approx(tss.load, 95, 1e-9, 'TSS load');
  const hr = byDay(noPlan.allActs, '2026-10-15', 'Easy aerobic run');
  assert.equal(hr.loadSource, 'hrTSS');
  assert.ok(hr.load > 0);
});

check('indoor ride distance estimated from outdoor average without a plan', () => {
  const indoor = byDay(noPlan.allActs, '2026-10-19', 'Indoor trainer ride');
  assert.equal(indoor.distanceEstimated, true);
  approx(indoor.distanceKm, 23.8, 0.05, 'indoor distanceKm');
});

check('plan indoor bike speed overrides the estimate', () => {
  const indoor = byDay(withPlan.allActs, '2026-10-19', 'Indoor trainer ride');
  assert.equal(indoor.distanceEstimated, true);
  approx(indoor.distanceKm, 30, 1e-9, 'indoor distanceKm');
});

check('missing HR uses fallback IF and marks it estimated', () => {
  const strength = byDay(noPlan.allActs, '2026-10-15', 'Strength session');
  assert.equal(strength.avgHr, null);
  assert.equal(strength.ifEstimated, true);
  approx(strength.IF, A.CONFIG.defaultIF.strength, 1e-9, 'fallback IF');
});

check('estimated HR zone times are flagged', () => {
  const run = noPlan.allActs.find(a => a.title === 'Tempo run');
  assert.equal(run.zonesEstimated, true);
  assert.equal(run.zoneTimes.length, 5);
  approx(run.zoneTimes.reduce((s, v) => s + v, 0), run.duration, 1e-6, 'zone times sum to duration');
});

check('reference date uses now when data is recent', () => {
  assert.equal(noPlan.ref.getTime(), NOW.getTime());
});

/* ---------- 4. Engine with plan ---------- */
check('analysis with plan produces weeks, compliance and insights', () => {
  assert.equal(withPlan.plan.hasPlan, true);
  assert.equal(withPlan.weeks.length, 5);
  assert.ok(withPlan.weeks.some(w => w.inProgress), 'current week should be in progress');
  assert.ok(withPlan.workouts.list.length > 0);
  assert.ok(withPlan.workouts.list.some(w => w.status === 'completed'), 'some workouts should match');
  assert.ok(Number.isFinite(withPlan.compliance.score));
  assert.ok(withPlan.compliance.score >= 0 && withPlan.compliance.score <= 100);
  assert.ok(withPlan.compliance.components.length > 0);
  assert.ok(withPlan.sections.length > 0);
});

check('running dynamics targets are evaluated', () => {
  assert.ok(withPlan.dyn && Array.isArray(withPlan.dyn.metrics));
  assert.equal(withPlan.dyn.metrics.length, Object.keys(A.CONFIG.dynamics).length);
  withPlan.dyn.metrics.forEach(m => {
    if (m.actual != null) assert.ok(Number.isFinite(m.actual));
  });
});

check('plan recovery targets are normalized from JSON', () => {
  assert.equal(withPlan.plan.recoveryTargets.maxAvgRecoveryHours, 34);
  assert.deepEqual(withPlan.plan.recoveryTargets.acwrRange, [0.8, 1.3]);
});

/* ---------- 5. Internationalization ---------- */
const LOCALES = require(path.join(ROOT, 'locales.js'));
const EN = LOCALES.en, ES = LOCALES.es;
const SCRIPT_TEXT = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const HTML_TEXT = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const PLAN_ES = require(path.join(ROOT, 'plan_i18n_es.js'));

check('translation catalogues have identical keys and no empty values', () => {
  const enKeys = Object.keys(EN).sort(), esKeys = Object.keys(ES).sort();
  assert.deepEqual(enKeys, esKeys, 'en/es keys must match exactly');
  assert.ok(enKeys.length > 500, 'expected a substantial translation catalogue');
  enKeys.forEach(k => {
    if (k === 'status.noDataText') return; // intentionally blank subtext
    assert.ok(typeof EN[k] === 'string' && EN[k].trim().length > 0, `empty English value: ${k}`);
    assert.ok(typeof ES[k] === 'string' && ES[k].trim().length > 0, `empty Spanish value: ${k}`);
  });
  // Fix known typo regression guard.
  assert.equal(ES['status.unproductive'], 'Improductivo');
});

check('every static and literal translation key exists in both languages', () => {
  const keys = new Set();
  for (const m of HTML_TEXT.matchAll(/data-i18n(?:-aria-label|-title|-placeholder|-html)?="([^"]+)"/g)) keys.add(m[1]);
  for (const m of SCRIPT_TEXT.matchAll(/I18N\.t\(\s*'([^']+)'/g)) keys.add(m[1]);
  for (const m of SCRIPT_TEXT.matchAll(/\bt\(\s*'([^']+)'(?!\s*\+)/g)) keys.add(m[1]);
  for (const m of SCRIPT_TEXT.matchAll(/I18N\.plural\([^,]+,\s*'([^']+)'/g)) { keys.add(m[1] + 'One'); keys.add(m[1] + 'Other'); }
  const literalKeys = [...keys].filter(k => !k.endsWith('.'));
  literalKeys.forEach(k => {
    assert.ok(k in EN, `missing English key: ${k}`);
    assert.ok(k in ES, `missing Spanish key: ${k}`);
  });
  assert.ok(literalKeys.length > 400, `expected many literal keys, got ${literalKeys.length}`);
});

check('translation placeholders match between English and Spanish', () => {
  const vars = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  Object.keys(EN).forEach(k => {
    assert.equal(vars(EN[k]), vars(ES[k]), `placeholder mismatch for ${k}`);
  });
});

check('I18N formats numbers, dates, plurals and interpolation per locale', () => {
  const prev = A.I18N.locale;
  try {
    A.I18N.setLocale('es', false);
    assert.equal(A.I18N.localeTag(), 'es-ES');
    assert.equal(A.I18N.num(12345.5, 1), '12.345,5');
    assert.equal(A.U.fmt(3.5, 1), '3,5');
    assert.equal(A.I18N.t('nav.windowDays', { count: 14 }), '14 días');
    assert.equal(A.I18N.plural(1, 'ui.sessionCount'), '1 sesión');
    assert.equal(A.I18N.plural(3, 'ui.sessionCount'), '3 sesiones');
    const d = new Date(2026, 10, 15, 12, 0, 0);
    assert.match(A.U.fmtDate(d), /^15\snov\.?$/i);
    assert.match(A.U.fmtDateLong(d), /nov/i);
    A.I18N.setLocale('en', false);
    assert.equal(A.I18N.localeTag(), 'en-US');
    assert.equal(A.I18N.num(12345.5, 1), '12,345.5');
    assert.equal(A.I18N.plural(1, 'ui.sessionCount'), '1 session');
    assert.equal(A.I18N.plural(3, 'ui.sessionCount'), '3 sessions');
  } finally {
    A.I18N.setLocale(prev, false);
  }
});

check('Spanish plan overlay covers every plan string and helper', () => {
  const P = PLAN_JSON;
  P.season_plan.phases.forEach(ph => {
    assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.phases, ph.name), `missing phase translation: ${ph.name}`);
    assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.phaseObjectives, ph.objective), `missing phase objective: ${ph.objective}`);
  });
  P.planned_workouts.concat(P.session_templates).forEach(w => {
    if (w.title) assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.titles, w.title), `missing workout title: ${w.title}`);
    if (w.workout_type) assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.workoutTypes, w.workout_type), `missing workout type: ${w.workout_type}`);
    if (w.notes) assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.notes, w.notes), `missing workout note: ${w.notes}`);
    (w.how_to_execute || []).forEach(step => assert.ok(PLAN_ES.executionSteps[step], `missing execution translation: ${step}`));
  });
  const raceWeek = P.weekly_progression.find(w => w.goal_race_targets);
  assert.ok(raceWeek, 'demo plan should include goal race targets');
  Object.keys(raceWeek.goal_race_targets).forEach(k => {
    assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.raceTargets, k), `missing race target: ${k}`);
  });
  const prev = A.I18N.locale;
  try {
    A.I18N.setLocale('es', false);
    assert.equal(A.I18N.phaseLabel('Build 1'), 'Construcción 1');
    assert.equal(A.I18N.planTitle('Indoor endurance ride'), 'Rodaje indoor de resistencia');
    assert.equal(A.I18N.planWorkoutType('Easy'), 'Suave');
    assert.equal(A.I18N.planGender('Female'), 'Femenino');
    assert.equal(A.I18N.planRaceTarget('swim_1900m_time', true), 'Tiempo de natación 1900 m');
    assert.equal(A.I18N.weekStatus('on-target'), 'En objetivo');
    assert.equal(A.I18N.workoutStatus('missed'), 'Perdido');
    assert.equal(A.I18N.bandText('good'), 'bueno');
    assert.equal(A.I18N.teLabel('Improving'), 'Mejora');
    assert.equal(A.I18N.intensityLabel('Threshold'), 'Umbral');
    assert.equal(A.I18N.maxHrSourceText('plan'), 'plan');
    assert.equal(A.I18N.recoverySourceText('estimated'), 'estimada');
    A.I18N.setLocale('en', false);
    assert.equal(A.I18N.planRaceTarget('swim_1900m_time', true), 'Swim 1900m time');
    assert.equal(A.I18N.planRaceTarget('swim_1900m_time'), 'swim 1900m time');
  } finally {
    A.I18N.setLocale(prev, false);
  }
});

check('Spanish reference overlay covers English reference content', () => {
  const vm = require('vm');
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'metrics_reference.js'), 'utf8'), ctx);
  const EN_REF = ctx.window.METRICS_REFERENCE;
  const ES_REF = require(path.join(ROOT, 'metrics_reference_es.js'));
  assert.equal(ES_REF.metrics && typeof ES_REF.metrics, 'object');
  assert.equal(Object.keys(ES_REF.metrics).length, EN_REF.metrics.length);
  EN_REF.metrics.forEach(m => {
    const es = ES_REF.metrics[m.id];
    assert.ok(es, `missing Spanish metric: ${m.id}`);
    assert.ok(typeof es.full_name === 'string' && es.full_name.trim(), `missing full_name for ${m.id}`);
    assert.ok(typeof es.definition === 'string' && es.definition.trim(), `missing definition for ${m.id}`);
  });
  assert.deepEqual(Object.keys(ES_REF.charts).sort(), Object.keys(EN_REF.charts).sort());
  assert.deepEqual(Object.keys(ES_REF.phases).sort(), Object.keys(EN_REF.phases).sort());
  assert.deepEqual(Object.keys(ES_REF.objectives).sort(), Object.keys(EN_REF.objectives).sort());
  assert.deepEqual(Object.keys(ES_REF.training_models).sort(), Object.keys(EN_REF.training_models).sort());
  EN_REF.categories.forEach(c => assert.ok(ES_REF.categories.includes(c) || typeof c === 'string'));
  assert.equal(ES_REF.categories.length, EN_REF.categories.length);
  assert.equal(ES_REF.metrics.readiness_score.acronym, 'Preparación');
  assert.ok(!/^(Readiness|Recovery)$/.test(ES_REF.metrics.readiness_score.acronym));
});

check('analysis output is localized in Spanish and restored in English', () => {
  const prev = A.I18N.locale;
  try {
    A.I18N.setLocale('es', false);
    const es = A.Engine.analyze(CSV_TEXT, PLAN_JSON, { now: NOW });
    assert.equal(es.sections[0].title, 'Eficiencia de la frecuencia cardiaca');
    assert.ok(es.insights.recommendations.some(i => i.cat === 'Próxima sesión'), 'insight category should be Spanish');
    assert.ok(es.insights.recommendations.every(i => !/^Next session|Readiness \d/.test(i.text)), 'insight text should be Spanish');
    assert.equal(es.weeks[0].phase, 'Base 1'); // canonical phase id preserved
    assert.equal(es.compliance.components[0].name, 'Volumen (horas)');
    assert.ok(['Mantenimiento', 'Productivo', 'Recuperación', 'Pico de forma', 'Desentrenamiento', 'Improductivo', 'Sobreentrenamiento', 'Sin datos'].includes(es.status.label), `Spanish status label: ${es.status.label}`);
    A.I18N.setLocale('en', false);
    const en = A.Engine.analyze(CSV_TEXT, PLAN_JSON, { now: NOW });
    assert.equal(en.sections[0].title, 'Heart rate efficiency');
    assert.ok(en.insights.recommendations.some(i => i.cat === 'Next session'));
    assert.equal(en.compliance.components[0].name, 'Volume (hours)');
  } finally {
    A.I18N.setLocale(prev, false);
  }
});

check('Today uses the local calendar day, includes all sessions and ignores the selected week', () => {
  const plan = A.Plan.normalize({
    start_date: '2026-12-28',
    weeks: [{ week: 1 }],
    workouts: [
      { date: '2026-12-29 23:59', title: 'Yesterday', sport: 'run' },
      { date: '2026-12-30 00:01', title: 'Morning', sport: 'swim', duration_min: 30 },
      { date: '2026-12-30 23:59', title: 'Evening', sport: 'bike', duration_min: 60 },
      { date: '2026-12-31', title: 'Tomorrow', sport: 'run' }
    ]
  });
  [new Date(2026, 11, 30, 0, 0), new Date(2026, 11, 30, 23, 59)].forEach(now => {
    const today = A.Plan.todaySchedule(plan, now);
    assert.equal(today.state, 'scheduled');
    assert.equal(A.U.dayKey(today.date), '2026-12-30');
    assert.deepEqual(today.workouts.map(w => w.title), ['Morning', 'Evening']);
  });
  assert.equal(A.Plan.todaySchedule(plan, new Date(2026, 11, 31)).workouts[0].title, 'Tomorrow');
  const actual = A.Plan.normalize(PLAN_JSON), now = new Date();
  assert.deepEqual(A.Plan.todaySchedule(actual).workouts,
    actual.workouts.filter(w => A.U.dayKey(w.date) === A.U.dayKey(now)));
});

check('Today distinguishes explicit rest, missing sessions and unscheduled weekly targets', () => {
  const now = new Date(2026, 11, 30);
  const rest = A.Plan.normalize({ workouts: [{ date: '2026-12-30', workout_type: 'Rest day' }] });
  assert.equal(A.Plan.todaySchedule(rest, now).state, 'rest');
  assert.ok(A.Plan.isRestWorkout({ type: 'Día de descanso' }));
  assert.equal(A.Plan.isRestWorkout({ type: 'Recovery run' }), false);
  rest.workouts.push(A.Plan.normalize({ workouts: [{ date: '2026-12-30', sport: 'run' }] }).workouts[0]);
  assert.equal(A.Plan.todaySchedule(rest, now).state, 'scheduled');
  const weekly = A.Plan.normalize({ start_date: '2026-12-28', weeks: [{ week: 1, run_km: 20 }] });
  assert.equal(A.Plan.todaySchedule(weekly, now).state, 'undated');
  const missing = A.Plan.normalize({ workouts: [{ date: '2026-12-29', sport: 'run' }] });
  assert.equal(A.Plan.todaySchedule(missing, now).state, 'empty');
  assert.equal(A.Plan.todaySchedule(missing, new Date(2025, 0, 1)).state, 'empty');
  assert.equal(A.Plan.todaySchedule(missing, new Date(2028, 0, 1)).state, 'empty');
  assert.equal(A.Plan.todaySchedule(A.Plan.normalize({ weeks: [{ week: 1 }] }), now).state, 'undated');
  weekly.workouts = missing.workouts;
  assert.equal(A.Plan.todaySchedule(weekly, now).state, 'empty');
  weekly.weeks.push({ week: 2, start: new Date(2027, 0, 4), end: new Date(2027, 0, 11) });
  assert.equal(A.Plan.todaySchedule(weekly, new Date(2027, 0, 5)).state, 'undated');
});

check('every sport filters analysis and plan data without changing the uploaded source', () => {
  const before = JSON.stringify(PLAN_JSON);
  Object.keys(A.Sports.profiles).forEach(sport => {
    const result = A.Engine.analyze(CSV_TEXT, PLAN_JSON, { sport, now: NOW });
    const allowed = A.Sports.activities(sport);
    assert.ok(result.allActs.every(a => allowed.includes(a.sport)), `${sport}: irrelevant activity`);
    assert.ok(result.plan.workouts.every(w => A.Plan.isRestWorkout(w) || allowed.includes(w.sport)), `${sport}: irrelevant workout`);
    assert.equal(result.plan.sport, sport);
    assert.equal(result.plan.targets.ftp.length > 0, allowed.includes('bike'));
    assert.equal(result.plan.targets.css.length > 0, allowed.includes('swim'));
    if (!allowed.includes('run')) assert.deepEqual(result.plan.targets.dynamics, {});
    assert.equal(result.compliance.components.some(c => c.key === 'dynamics'), allowed.includes('run'));
    assert.equal(result.compliance.components.some(c => c.key === 'distance'),
      allowed.some(s => A.Sports.distanceActivities.includes(s)));
    if (!allowed.includes('bike')) {
      assert.equal(result.plan.athlete.indoorBikeSpeedKmh, null);
      assert.ok(!JSON.stringify(result.insights).includes(EN['insight.noPower']));
    }
    if (!result.allActs.length) assert.equal(result.lastDay, null);
  });
  assert.equal(JSON.stringify(PLAN_JSON), before, 'sport filtering must not rewrite plan JSON');
});

check('scoped athlete fields and legacy thresholds resolve to the same values', () => {
  const scoped = A.Plan.normalize(PLAN_JSON);
  assert.equal(scoped.sport, 'triathlon');
  const profile = A.Plan.resolveProfile(scoped, []);
  assert.equal(profile.lthr.run, 166);
  assert.equal(profile.lthr.bike, 158);
  assert.equal(profile.lthr.swim, 154);
  assert.equal(profile.thresholdPace, 335);
  assert.equal(profile.indoorBikeSpeedKmh, 30);
  const running = {
    sport: 'running',
    athlete: { max_hr: 180, sport_data: { running: { lthr: 165, threshold_pace: '5:00' } } },
    target_metrics: { running_dynamics: { cadence_target: 175 } }
  };
  const cycling = {
    sport: 'cycling',
    athlete: { max_hr: 180, sport_data: { cycling: { lthr: 158, ftp: 210, indoor_bike_speed_kmh: 28 } } }
  };
  assert.ok(!/ftp|css/.test(JSON.stringify(running)));
  assert.ok(!/css|swimming/.test(JSON.stringify(cycling)));
  const r = A.Plan.normalize(running), c = A.Plan.normalize(cycling);
  assert.equal(r.athlete.lthr.run, 165);
  assert.equal(c.athlete.ftp, 210);
  const legacy = A.Plan.normalize({ athlete: { sport: 'running', lthr: { run: 165, bike: 155 }, threshold_pace: '5:00', ftp: 200, css: '2:00' } });
  assert.equal(legacy.athlete.thresholdPace, r.athlete.thresholdPace);
  assert.equal(legacy.athlete.ftp, null);
  assert.equal(legacy.athlete.css, null);
  assert.equal(legacy.athlete.lthr.bike, undefined);
  assert.ok(legacy.ignoredFields.includes('athlete.ftp'));
  const misplaced = A.Plan.normalize({ sport: 'triathlon', athlete: { sport_data: { running: { ftp: 200 }, swimming: { css: '2:00' } } } });
  assert.equal(misplaced.athlete.ftp, null);
  assert.equal(misplaced.athlete.css, 120);
});

check('single-sport projections recompute known totals and never inherit multisport aggregates', () => {
  const running = A.Plan.normalize(PLAN_JSON, 'running');
  const week = running.weeks[0];
  const sessions = running.workouts.filter(w => w.date >= week.start && w.date < week.end);
  approx(week.targetHours, A.U.sum(sessions.map(w => w.durationMin)) / 60, 1e-9);
  assert.equal(week.bikeKm, null);
  assert.equal(week.swimKm, null);
  assert.equal(week.longRideKm, null);
  assert.ok(Object.keys(running.raceTargets).every(k => !/^(swim|bike|transition)/.test(k)));
  const weekly = A.Plan.normalize({ sport: 'triathlon', start_date: '2026-10-12', weeks: [{ week: 1, target_hours: 10, expected_training_load: 500, run_km: 20, bike_km: 80 }] }, 'running');
  assert.equal(weekly.weeks[0].targetHours, null);
  assert.equal(weekly.weeks[0].load, null);
  assert.equal(weekly.weeks[0].runKm, 20);
});

check('missing and unknown sports warn and fall back without crashing legacy plans', () => {
  const messages = [], warn = console.warn;
  A.Sports.warned.clear();
  console.warn = (...args) => messages.push(args.join(' '));
  try {
    assert.equal(A.Plan.normalize({}).sport, 'triathlon');
    assert.equal(A.Plan.normalize({ sport: 'unrecognised-sport' }).sport, 'triathlon');
    assert.equal(messages.length, 2);
    A.Plan.normalize({});
    assert.equal(messages.length, 2, 'repeat rendering should not flood the console');
  } finally { console.warn = warn; }
});

check('Hyrox prescriptions stay in Today and localize station names without cycling or swimming fields', () => {
  const plan = A.Plan.normalize({
    sport: 'hyrox',
    athlete: { sport_data: { running: { lthr: 165 }, cycling: { ftp: 210 }, swimming: { css: '2:00' } } },
    workouts: [
      { date: '2026-12-30', sport: 'run', duration_min: 30 },
      { date: '2026-12-30', sport: 'hyrox', station: 'sled_push', sets: 4, distance_m: 12.5, weight_kg: 50 },
      { date: '2026-12-30', sport: 'swim', duration_min: 20 }
    ]
  });
  const today = A.Plan.todaySchedule(plan, new Date(2026, 11, 30));
  assert.equal(today.workouts.length, 2);
  assert.equal(today.workouts[1].station, 'sled_push');
  assert.equal(today.workouts[1].sets, 4);
  assert.equal(plan.athlete.ftp, null);
  assert.equal(plan.athlete.css, null);
  const locale = A.I18N.locale;
  try {
    A.I18N.setLocale('es', false);
    assert.equal(A.Sports.stationLabel('sled_push'), 'Empuje de trineo');
    assert.ok(A.Sports.prescription(today.workouts[1]).includes('4 series'));
    for (const sport of Object.keys(A.Sports.profiles)) {
      assert.ok(EN['sportProfile.' + sport] && ES['sportProfile.' + sport]);
    }
    A.Sports.stations.forEach(station => assert.ok(EN['station.' + station] && ES['station.' + station]));
  } finally { A.I18N.setLocale(locale, false); }
});

check('reference data and information cards no longer contain the removed race-relevance field', () => {
  const vm = require('vm'), context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'metrics_reference.js'), 'utf8'), context);
  const field = ['triathlon', 'relevance'].join('_');
  context.window.METRICS_REFERENCE.metrics.forEach(m => assert.ok(!(field in m)));
  const es = require(path.join(ROOT, 'metrics_reference_es.js'));
  Object.values(es.metrics).forEach(m => assert.ok(!(field in m)));
  assert.ok(!SCRIPT_TEXT.includes(field));
});

check('execution instructions belong to sessions and unscheduled templates, not reference data', () => {
  const vm = require('vm'), context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'metrics_reference.js'), 'utf8'), context);
  const es = require(path.join(ROOT, 'metrics_reference_es.js'));
  context.window.METRICS_REFERENCE.metrics.forEach(m => assert.ok(!('execution' in m)));
  Object.values(es.metrics).forEach(m => assert.ok(!('execution' in m)));
  const before = JSON.stringify(PLAN_JSON);
  const plan = A.Plan.normalize(PLAN_JSON);
  assert.ok(plan.workouts.every(w => w.howToExecute.length));
  assert.deepEqual(plan.sessionTemplates.map(w => w.id), ['wo_swim_race_pace', 'wo_test', 'wo_race_sim']);
  assert.ok(plan.sessionTemplates.every(w => !w.date && w.howToExecute.length));
  for (const sport of Object.keys(A.Sports.profiles)) {
    const projected = A.Plan.normalize(PLAN_JSON, sport);
    assert.ok(projected.workouts.every(w => w.howToExecute.length));
    assert.ok(projected.sessionTemplates.every(w => !w.sport || A.Sports.activities(sport).includes(w.sport)));
  }
  assert.equal(JSON.stringify(PLAN_JSON), before);
  assert.equal(plan.workouts.length, PLAN_JSON.planned_workouts.length, 'templates must not become scheduled workouts');
  const prev = A.I18N.locale;
  try {
    for (const locale of ['en', 'es']) {
      A.I18N.setLocale(locale, false);
      plan.workouts.concat(plan.sessionTemplates).forEach(w => {
        const actual = A.Plan.localizeExecution(w.howToExecute);
        assert.equal(actual.fallback, false);
        assert.deepEqual(actual.steps, w.howToExecute.map(s => locale === 'es' ? PLAN_ES.executionSteps[s] : s));
      });
    }
  } finally { A.I18N.setLocale(prev, false); }
});

check('missing, malformed and untranslated instructions warn safely without breaking plans', () => {
  const warnings = [], warn = console.warn, locale = A.I18N.locale;
  A.Plan.instructionWarnings.clear();
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    A.I18N.setLocale('en', false);
    const raw = { sport: 'running', workouts: [{ date: '2026-12-30', sport: 'run' }] };
    const legacy = A.Plan.normalize(raw);
    assert.deepEqual(legacy.workouts[0].howToExecute, []);
    A.Plan.normalize(raw);
    assert.equal(warnings.length, 1, 'legacy warning should not repeat');
    assert.deepEqual(A.Plan.executionSteps('not an array'), []);
    assert.deepEqual(A.Plan.executionSteps([null, '', 'Valid step.']), ['Valid step.']);
    assert.equal(warnings.length, 2, 'invalid input must warn once');
    A.I18N.setLocale('es', false);
    assert.deepEqual(A.Plan.localizeExecution(['Untranslated custom step.']), { steps: ['Untranslated custom step.'], fallback: true });
    assert.ok(warnings[2].includes(ES['plan.executionFallback']));
    const html = A.PlanView.executionHtml(['<img src=x onerror=alert(1)>']);
    assert.ok(html.includes('&lt;img'));
    assert.ok(!html.includes('<img'));
    assert.ok(html.includes(ES['plan.executionFallback']));
  } finally { console.warn = warn; A.I18N.setLocale(locale, false); }
});

check('session cards and help read the selected session instructions with no reference fallback', () => {
  const vm = require('vm'), context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'metrics_reference.js'), 'utf8'), context);
  const prev = { ref: A.Help.ref, byId: A.Help.byId, re: A.Help.re, plan: A.PlanView.plan, R: A.PlanView.R, locale: A.I18N.locale };
  try {
    A.I18N.setLocale('en', false);
    A.Help.ref = context.window.METRICS_REFERENCE;
    A.Help.byId = Object.fromEntries(A.Help.ref.metrics.map(m => [m.id, m]));
    A.Help.re = null;
    A.PlanView.R = null;
    const raw = { sport: 'running', workouts: [
      { id: 'first', date: '2026-12-30', sport: 'run', workout_type: 'Easy', how_to_execute: ['First custom step.'] },
      { id: 'second', date: '2026-12-30', sport: 'run', workout_type: 'Easy', how_to_execute: ['Second custom step.'] },
      { id: 'missing', date: '2026-12-30', sport: 'run', workout_type: 'Easy' }
    ] };
    A.PlanView.plan = A.Plan.normalize(raw);
    const sessions = A.Plan.todaySchedule(A.PlanView.plan, new Date(2026, 11, 30)).workouts;
    const html = A.PlanView.workoutCard(sessions[0]);
    assert.ok(html.includes('First custom step.'));
    assert.ok(html.includes('<ol class="execution-steps">'));
    assert.ok(!html.includes('Second custom step.'));
    assert.ok(!A.PlanView.workoutCard(sessions[2]).includes('execution-steps'));
    assert.ok(!A.PlanView.helpExecution('wo_easy', 'first').includes('Second custom step.'));
    assert.equal(A.PlanView.helpExecution('wo_easy', 'missing'), '');
    assert.ok(A.PlanView.helpExecution('wo_easy').includes('Second custom step.'));
    A.PlanView.plan = A.Plan.normalize(PLAN_JSON);
    assert.ok(A.PlanView.helpExecution('wo_swim_race_pace').includes(PLAN_JSON.session_templates[0].how_to_execute[0]));
  } finally {
    A.Help.ref = prev.ref; A.Help.byId = prev.byId; A.Help.re = prev.re;
    A.PlanView.plan = prev.plan; A.PlanView.R = prev.R; A.I18N.setLocale(prev.locale, false);
  }
});

console.log(`\n${passed} checks passed${process.exitCode ? ' (with failures)' : ''}`);
