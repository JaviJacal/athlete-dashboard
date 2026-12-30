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
  P.planned_workouts.forEach(w => {
    if (w.title) assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.titles, w.title), `missing workout title: ${w.title}`);
    if (w.workout_type) assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.workoutTypes, w.workout_type), `missing workout type: ${w.workout_type}`);
    if (w.notes) assert.ok(Object.prototype.hasOwnProperty.call(PLAN_ES.notes, w.notes), `missing workout note: ${w.notes}`);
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

console.log(`\n${passed} checks passed${process.exitCode ? ' (with failures)' : ''}`);
