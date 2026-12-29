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

console.log(`\n${passed} checks passed${process.exitCode ? ' (with failures)' : ''}`);
