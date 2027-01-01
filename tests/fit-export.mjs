import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdtemp, rm, stat, utimes, access } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlan, encodeSession, exportPlan, sourceHash, validateFit } from '../tools/export-fit.mjs';

const require = createRequire(import.meta.url);
const { Plan, Sports, I18N, GarminDownloads } = require('../script.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const plan = JSON.parse(await readFile(path.join(root, 'training_plan.json'), 'utf8'));
const built = buildPlan(plan);
const base = { id: 'test', date: '2026-10-12', sport: 'run', title: 'Tempo run', duration_min: 30, how_to_execute: ['Test instructions.'] };
const encode = (session = {}, athlete = {}, locale = 'en') => encodeSession(
  { sport: 'triathlon', athlete }, { ...base, ...session }, 'test', locale);
const stepsOf = result => validateFit(result.bytes).workoutStepMesgs;

test('all scheduled demo sessions export bilingual SDK-validated workouts; templates stay excluded', () => {
  const scheduled = plan.planned_workouts.filter(s => s.date && !Plan.isRestWorkout({ type: s.workout_type, title: s.title }));
  assert.equal(built.manifest.skipped.length, 0);
  assert.equal(Object.keys(built.manifest.sessions).length, scheduled.length);
  assert.equal(built.files.size, scheduled.length * 2);
  const normalized = Plan.normalize(plan);
  for (const [index, session] of plan.planned_workouts.entries()) {
    const id = Plan.sessionId(session, index), entry = built.manifest.sessions[id];
    assert.ok(normalized.workouts.some(s => s.id === id));
    for (const locale of I18N.supported) {
      const bytes = built.files.get(path.basename(entry.files[locale]));
      const decoded = validateFit(bytes);
      assert.equal(decoded.fileIdMesgs[0].type, 'workout');
      assert.equal(decoded.workoutMesgs[0].numValidSteps, 1);
      assert.equal(decoded.workoutStepMesgs[0].durationTime, session.duration_min * 60);
      assert.equal(decoded.workoutMesgs[0].sport, Sports.fitSports[session.sport].sport);
      const expected = session.how_to_execute.map(s => locale === 'es' ? I18N.planOverlay().executionSteps[s] : s);
      for (const text of expected) assert.ok(decoded.workoutStepMesgs[0].notes.includes(text), `${id}/${locale}: lost instruction`);
    }
  }
  assert.ok(!built.manifest.warnings.some(w => /translation missing|truncated/.test(w.message) && w.field !== 'title'));
  for (const template of plan.session_templates) assert.equal(built.manifest.sessions[template.id], undefined);
});

test('explicit steps preserve time, distance, reps, open duration, order, repeats and intensities', () => {
  const steps = stepsOf(encode({ workout_steps: [
    { duration: { type: 'time', value: 61.5 }, intensity: 'warmup' },
    { duration: { type: 'distance', value: 1234.56 }, intensity: 'active' },
    { duration: { type: 'reps', value: 12 }, intensity: 'recovery', repeat: 2 },
    { duration: { type: 'open' }, intensity: 'cooldown' }
  ] }));
  assert.deepEqual(steps.map(s => s.messageIndex), [0, 1, 2, 3, 4]);
  assert.deepEqual(steps.map(s => s.intensity), ['warmup', 'active', 'recovery', 'recovery', 'cooldown']);
  assert.equal(steps[0].durationTime, 61.5);
  assert.equal(steps[1].durationDistance, 1234.56);
  assert.equal(steps[2].durationReps, 12);
  assert.equal(steps[4].durationType, 'open');
  assert.equal(steps[4].targetType, 'open');
});

test('pace, speed, absolute HR/power and cadence use FIT units and offsets', () => {
  const mapped = (type, range, sport = 'run') => stepsOf(encode({
    sport, workout_steps: [{ duration: { type: 'time', value: 60 }, target: { type, range } }]
  }))[0];
  assert.equal(mapped('pace', ['5:00', '6:00']).customTargetValueLow, 2778);
  assert.equal(mapped('pace', ['2:00', '2:30'], 'swim').customTargetValueHigh, 833);
  assert.equal(mapped('speed_kmh', [10.8, 14.4], 'bike').customTargetSpeedLow, 3);
  assert.equal(mapped('heart_rate', [120, 150]).customTargetHeartRateLow, 220);
  assert.equal(mapped('power_watts', [200, 250], 'bike').customTargetPowerHigh, 1250);
  assert.equal(mapped('cadence', [80, 90], 'bike').customTargetCadenceHigh, 90);
});

test('relative targets resolve only measured sport-scoped thresholds', () => {
  const measured = { sport_data: { cycling: { ftp: 250 }, running: { lthr: 160, threshold_pace: '5:00' }, swimming: { css: '2:00' } } };
  const step = (type, sport, range) => stepsOf(encode({
    sport, workout_steps: [{ duration: { type: 'time', value: 60 }, target: { type, range } }]
  }, measured))[0];
  assert.equal(step('percent_ftp', 'bike', [80, 100]).customTargetPowerLow, 1200);
  assert.equal(step('percent_lthr', 'run', [90, 95]).customTargetHeartRateHigh, 252);
  assert.equal(step('percent_css_speed', 'swim', [90, 100]).customTargetSpeedLow, 0.75);
  assert.equal(step('percent_threshold_speed', 'run', [90, 100]).customTargetSpeedLow, 3);
  const missing = encode({ sport: 'bike', workout_steps: [{ duration: { type: 'time', value: 60 }, target: { type: 'percent_ftp', range: [80, 95] } }] });
  assert.equal(stepsOf(missing)[0].targetType, 'open');
  assert.ok(missing.warnings.some(w => w.field.endsWith('.target') && w.message.includes('ftp missing')));
  const goalsAreNotMeasurements = encodeSession({ target_metrics: { cycling: [{ month: 'October', ftp: 300 }] } },
    { ...base, sport: 'bike', power_range_pct_ftp: [80, 90] }, 'test', 'en');
  assert.equal(stepsOf(goalsAreNotMeasurements)[0].targetType, 'open');
});

test('summary targets use documented priority, preserve other targets and resolve measured HR zones', () => {
  const result = encode({ pace_range: ['5:00', '6:00'], hr_zone: 'Z2-Z3', cadence_range: [170, 180] }, plan.athlete);
  const decoded = validateFit(result.bytes);
  assert.equal(decoded.workoutStepMesgs[0].targetType, 'speed');
  assert.ok(decoded.workoutMesgs[0].wktDescription.includes('170–180'));
  assert.ok(decoded.workoutMesgs[0].wktDescription.includes('2–3'));
  const zones = stepsOf(encode({ hr_zone: 'Z2-Z3' }, plan.athlete))[0];
  assert.equal(zones.customTargetHeartRateLow, 211);
  assert.equal(zones.customTargetHeartRateHigh, 247);
  const watchZone = encode({ hr_zone: 'Z2' });
  assert.equal(stepsOf(watchZone)[0].targetHrZone, 2);
  assert.ok(watchZone.warnings.some(w => w.message.includes('watch HR zone')));
});

test('recoverable missing/unsupported sessions are listed, while invalid data fails with session and field', () => {
  const result = buildPlan({ workouts: [
    { ...base, id: 'empty', workout_steps: [] },
    { ...base, id: 'unknown', workout_steps: [{ duration: { type: 'time', value: 10 }, target: { type: 'unknown', range: [1, 2] } }] },
    { ...base, id: 'undated', date: null },
    { ...base, id: 'rest', workout_type: 'Rest' },
    { ...base, id: 'good', how_to_execute: undefined }
  ] });
  assert.equal(result.files.size, 2);
  assert.deepEqual(result.manifest.skipped.map(s => s.id), ['empty', 'unknown', 'undated', 'rest']);
  assert.ok(result.manifest.warnings.some(w => w.id === 'good' && w.field === 'how_to_execute'));
  assert.throws(() => buildPlan({ planned_workouts: [{ ...base, duration_min: -1 }] }), /Session test.*duration.value/);
  assert.throws(() => buildPlan({ planned_workouts: [{ ...base, date: '2026-02-30' }] }), /Session test.date/);
  assert.throws(() => buildPlan({ planned_workouts: [base, base] }), /Session test.id.*duplicate/);
  assert.throws(() => buildPlan({ planned_workouts: [null] }), /planned_workouts\[0\]/);
});

test('safe deterministic filenames retain exact ID mapping, including case collisions and special object keys', () => {
  const ids = ['a/b', 'a:b', 'A:b', '../../CON', '__proto__'];
  const result = buildPlan({ sport: 'triathlon', planned_workouts: ids.map(id => ({ ...base, id })) });
  assert.deepEqual(Object.keys(result.manifest.sessions), ids);
  assert.equal(new Set([...result.files.keys()].map(s => s.toLowerCase())).size, ids.length * 2);
  for (const id of ids) {
    const file = GarminDownloads.file(result.manifest, id, 'en');
    assert.ok(file && /^assets\/fit\/[a-zA-Z0-9_-]+\.fit$/.test(file));
  }
  assert.equal(Plan.sessionId({}, 2), 'pw3');
  assert.equal(Plan.sessionId({ id: 12 }, 2), '12');
  assert.equal(sourceHash(plan), built.manifest.sourceSha256);
  assert.notEqual(sourceHash({ ...plan, sport: 'running' }), built.manifest.sourceSha256);
});

test('Spanish names/instructions round-trip in UTF-8; missing translations and long text are diagnosed', () => {
  const session = plan.planned_workouts.find(s => /swim/i.test(s.title));
  const translated = encodeSession(plan, session, session.id, 'es');
  const decoded = validateFit(translated.bytes);
  assert.equal(decoded.workoutMesgs[0].wktName, I18N.planOverlay().titles[session.title]);
  const unknown = encode({ title: 'Untranslated custom title', how_to_execute: ['Unknown custom instruction.'] }, {}, 'es');
  assert.ok(unknown.warnings.some(w => /translation missing/.test(w.message)));
  assert.ok(stepsOf(unknown)[0].notes.includes('Unknown custom instruction.'));
  const long = encode({ title: 'é'.repeat(30), how_to_execute: ['é'.repeat(200)] });
  const value = validateFit(long.bytes);
  assert.equal(Buffer.byteLength(value.workoutMesgs[0].wktName), 32);
  assert.equal(Buffer.byteLength(value.workoutStepMesgs[0].notes), 254);
  assert.ok(!value.workoutStepMesgs[0].notes.includes('\uFFFD'));
  assert.ok(long.warnings.some(w => w.field.endsWith('.notes') && w.message.includes('truncated')));
});

test('download lookup rejects missing/broken paths and sport projection preserves applicable downloads', () => {
  for (const manifest of [null, {}, { version: 1, sessions: { test: null } },
    { version: 1, sessions: { test: { files: { en: 'https://example.com/file.fit' } } } }]) {
    assert.equal(GarminDownloads.file(manifest, 'test', 'en'), null);
  }
  for (const sport of Object.keys(Sports.profiles)) {
    const scoped = Plan.normalize(plan, sport);
    for (const workout of scoped.workouts) assert.ok(GarminDownloads.file(built.manifest, workout.id, 'es'));
  }
  const previous = { ready: GarminDownloads.ready, manifest: GarminDownloads.manifest };
  try {
    GarminDownloads.ready = true; GarminDownloads.manifest = built.manifest;
    for (const locale of I18N.supported) {
      I18N.setLocale(locale, false);
      const action = GarminDownloads.slot(plan.planned_workouts[0].id, plan.planned_workouts[0].title);
      assert.ok(action.includes(I18N.t('garmin.download')));
      assert.ok(action.includes(`-${locale}.fit`));
    }
  } finally { Object.assign(GarminDownloads, previous); I18N.setLocale('en', false); }
});

test('on-disk generation is deterministic, leaves unrelated files alone and validates shipped assets', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'athlete-fit-test-'));
  try {
    const input = path.join(folder, 'plan.json'), output = path.join(folder, 'fit');
    await writeFile(input, JSON.stringify({ sport: 'running', planned_workouts: [base] }));
    const first = await exportPlan(input, output);
    const filename = path.join(output, [...first.files.keys()][0]);
    await utimes(filename, new Date(2000, 0, 1), new Date(2000, 0, 1));
    const before = (await stat(filename)).mtimeMs;
    await writeFile(path.join(output, 'keep.fit'), 'unrelated');
    const stale = path.join(output, 'old-0123456789abcdef-en.fit');
    await writeFile(stale, 'stale generated file');
    await exportPlan(input, output);
    assert.equal((await stat(filename)).mtimeMs, before);
    assert.equal(await readFile(path.join(output, 'keep.fit'), 'utf8'), 'unrelated');
    await assert.rejects(access(stale), { code: 'ENOENT' });
    const shipped = JSON.parse(await readFile(path.join(root, 'assets', 'fit', 'manifest.json'), 'utf8'));
    assert.deepEqual(shipped, built.manifest, 'Run npm run export:fit after changing plan or translations');
    for (const [name, bytes] of built.files) assert.deepEqual(await readFile(path.join(root, 'assets', 'fit', name)), bytes);
    const script = await readFile(path.join(root, 'assets', 'fit', 'manifest.js'), 'utf8');
    assert.ok(script.includes(JSON.stringify(shipped, null, 2)));
  } finally { await rm(folder, { recursive: true, force: true }); }
});
