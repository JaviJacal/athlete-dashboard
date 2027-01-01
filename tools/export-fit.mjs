import { Encoder, Decoder, Stream, Profile } from '@garmin/fitsdk';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { Plan, Sports, Garmin, U, I18N } = require('../script.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const digest = value => createHash('sha256').update(value).digest('hex');
export const sourceHash = plan => digest(Plan.fitSource(plan));

class Unmappable extends Error {}
const fail = (field, message) => { throw new Error(`${field}: ${message}`); };
const skip = (field, message) => { throw new Unmappable(`${field}: ${message}`); };
const positive = (value, field, max = 4294967294) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > max) {
    fail(field, `expected a positive number <= ${max}`);
  }
  return value;
};
const pair = (value, field) => {
  if (!Array.isArray(value) || value.length !== 2) fail(field, 'expected a two-value range');
  return value.map(v => positive(v, field)).sort((a, b) => a - b);
};
const compact = value => [...new Set(value.filter(Boolean))].join(' · ');

function localized(kind, value, locale, warn, field) {
  if (!value) return '';
  if (typeof value !== 'string') fail(field, 'expected text');
  if (locale === 'en') return value;
  const translated = I18N.planOverlay()?.[kind]?.[value];
  if (translated) return translated;
  warn(field, 'Spanish translation missing; retaining English');
  return value;
}

function fitText(value, maxBytes, warn, field) {
  let text = '';
  for (const char of value) {
    if (Buffer.byteLength(text + char, 'utf8') > maxBytes) {
      warn(field, `truncated to ${maxBytes} UTF-8 bytes for FIT/device compatibility; full text remains on site`);
      break;
    }
    text += char;
  }
  return text;
}

function duration(step, field) {
  if (!step || typeof step !== 'object' || Array.isArray(step)) fail(field, 'expected an object');
  if (step.type === 'open') return { durationType: 'open', durationValue: 0 };
  const scale = { time: 1000, distance: 100, reps: 1 }[step.type];
  if (!scale) skip(`${field}.type`, `unsupported duration "${step.type}"`);
  const value = positive(step.value, `${field}.value`, 4294967294 / scale);
  if (step.type === 'reps' && !Number.isInteger(value)) fail(`${field}.value`, 'reps must be an integer');
  return { durationType: step.type, durationValue: Math.round(value * scale) };
}

function measuredAthlete(plan, activity) {
  const athlete = plan.athlete || {};
  const discipline = Object.keys(Sports.activityIds).find(key => Sports.activityIds[key] === activity);
  const scoped = athlete.sport_data?.[discipline] || {};
  const legacyLthr = typeof athlete.lthr === 'object'
    ? athlete.lthr?.[activity] ?? athlete.lthr?.default : athlete.lthr;
  return {
    ...scoped,
    lthr: scoped.lthr ?? legacyLthr,
    ftp: scoped.ftp ?? (activity === Sports.activityIds.cycling ? athlete.ftp : undefined),
    css: scoped.css ?? (activity === Sports.activityIds.swimming ? athlete.css : undefined),
    hr_zones: scoped.hr_zones ?? athlete.hr_zones
  };
}

function target(input, context, field) {
  const { athlete, mapping, warn } = context;
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(field, 'expected an object');
  if (input.type === 'open') return { targetType: 'open', targetValue: 0 };
  let type = input.type, range, offset = 0, scale = 1;
  if (type === 'hr_zone') {
    const zones = pair(input.range, `${field}.range`);
    if (zones.some(v => !Number.isInteger(v) || v > 5)) fail(field, 'HR zones must be integers 1–5');
    const lower = athlete.hr_zones?.find(z => z.zone === zones[0]);
    const upper = athlete.hr_zones?.find(z => z.zone === zones[1]);
    if (lower && upper) return target({ type: 'heart_rate', range: [lower.min, upper.max] }, context, field);
    if (zones[0] === zones[1]) {
      warn(field, 'No measured zone boundaries; using the watch HR zone configuration');
      return { targetType: 'heartRate', targetValue: zones[0] };
    }
    warn(field, 'HR zone boundaries missing; omitting target');
    return null;
  }
  if (type === 'pace') {
    if (!mapping.paceDistanceM) skip(field, 'pace is unsupported for this sport; use speed_kmh');
    if (!Array.isArray(input.range) || input.range.length !== 2) fail(field, 'expected two min:sec pace values');
    range = input.range.map(v => mapping.paceDistanceM / positive(U.duration(v), field)).sort((a, b) => a - b);
    type = 'speed'; scale = 1000;
  } else {
    range = pair(input.range, `${field}.range`);
    const relative = {
      percent_ftp: ['ftp', 'power_watts'],
      percent_lthr: ['lthr', 'heart_rate'],
      percent_css_speed: ['css', 'speed'],
      percent_threshold_speed: ['threshold_pace', 'speed']
    }[type];
    if (relative) {
      const [key, resolvedType] = relative;
      const threshold = key === 'css' || key === 'threshold_pace' ? U.duration(athlete[key]) : athlete[key];
      if (!threshold) { warn(field, `Measured athlete.${key} missing; omitting relative target`); return null; }
      const base = resolvedType === 'speed'
        ? positive(mapping.paceDistanceM, field) / positive(threshold, field) : positive(threshold, field);
      range = range.map(v => v / 100 * base);
      type = resolvedType;
    }
    if (type === 'speed_kmh') { range = range.map(v => v / 3.6); type = 'speed'; }
    if (type === 'speed') scale = 1000;
    if (type === 'heart_rate') { type = 'heartRate'; offset = 100; }
    if (type === 'power_watts') { type = 'power'; offset = 1000; }
  }
  if (!['speed', 'heartRate', 'power', 'cadence'].includes(type)) skip(`${field}.type`, `unsupported target "${input.type}"`);
  const encoded = range.map(v => Math.round(v * scale + offset));
  if (encoded.some(v => v < 1 || v > 4294967294)) fail(field, 'target outside FIT uint32 range');
  return { targetType: type, targetValue: 0, customTargetValueLow: encoded[0], customTargetValueHigh: encoded[1] };
}

function sessionTargets(session) {
  const targets = [];
  const add = (field, type) => { if (session[field] != null) targets.push({ field, type, range: session[field] }); };
  add('power_range_watts', 'power_watts');
  add('power_range_pct_ftp', 'percent_ftp');
  add('pace_range', 'pace');
  add('speed_range_kmh', 'speed_kmh');
  add('hr_range', 'heart_rate');
  if (session.hr_zone) {
    const match = /^Z([1-5])(?:\s*[-–]\s*Z?([1-5]))?$/i.exec(session.hr_zone);
    if (!match) skip('hr_zone', `unsupported zone "${session.hr_zone}"`);
    targets.push({ field: 'hr_zone', type: 'hr_zone', range: [+match[1], +(match[2] || match[1])] });
  }
  add('cadence_range', 'cadence');
  return targets;
}

function describeTarget(t) {
  const label = {
    power_watts: 'garmin.power', percent_ftp: 'sport.ftp', pace: 'garmin.pace',
    speed_kmh: 'sport.speedMetric', heart_rate: 'garmin.heartRate',
    hr_zone: 'garmin.heartRate', cadence: 'garmin.cadence'
  }[t.type];
  const unit = { power_watts: 'W', percent_ftp: '%', speed_kmh: 'km/h', heart_rate: 'bpm', cadence: '/min' }[t.type] || '';
  return `${I18N.t(label)}: ${t.range.join('–')}${unit ? ' ' + unit : ''}`;
}

export function encodeSession(plan, session, id, locale) {
  const warnings = [];
  const warn = (field, message) => warnings.push({ id, locale, field, message });
  const previousLocale = I18N.locale;
  I18N.setLocale(locale, false);
  try {
    const activity = Garmin.classifySport(session.sport || session.type || '');
    const mapping = Sports.fitSports[activity];
    if (!session.sport && !session.type) skip('sport', 'missing session sport; legacy session not exported');
    if (activity === 'other' && !['other', 'generic'].includes(String(session.sport).toLowerCase())) {
      skip('sport', `unrecognized session sport "${session.sport}"`);
    }
    const context = { mapping, athlete: measuredAthlete(plan, activity), warn };
    const title = localized('titles', session.title || session.workout_type || id, locale, warn, 'title');
    const candidates = sessionTargets(session);
    const isSummary = session.workout_steps == null;
    const rawSteps = isSummary
      ? [{ duration: session.duration_min != null ? { type: 'time', value: session.duration_min * 60 }
        : session.distance_km != null ? { type: 'distance', value: session.distance_km * 1000 } : null,
        how_to_execute: session.how_to_execute }]
      : session.workout_steps;
    if (!Array.isArray(rawSteps)) fail('workout_steps', 'expected an array');
    if (!rawSteps.length || (isSummary && !rawSteps[0].duration)) skip('workout_steps', 'no steps, total duration or distance');
    if (isSummary) warn('workout_steps', 'Summary only: one total-duration/distance step; prose intervals are not timed prompts');
    const steps = [];
    rawSteps.forEach((step, index) => {
      const field = `workout_steps[${index}]`;
      if (!step || typeof step !== 'object' || Array.isArray(step)) fail(field, 'expected an object');
      const repeat = step.repeat ?? 1;
      if (!Number.isInteger(repeat) || repeat < 1 || repeat + steps.length > 4095) fail(`${field}.repeat`, 'expected a positive integer; maximum 4095 expanded steps');
      const fields = duration(step.duration, `${field}.duration`);
      let primary;
      if (step.target != null) primary = target(step.target, context, `${field}.target`);
      else if (isSummary) {
        for (const candidate of candidates) {
          primary = target(candidate, context, candidate.field);
          if (primary) break;
        }
      }
      const intensity = step.intensity || session.intensity ||
        ({ Recovery: 'recovery', Rest: 'rest', Warmup: 'warmup', Cooldown: 'cooldown' }[session.workout_type] || 'active');
      if (!Object.values(Profile.types.intensity).includes(intensity)) skip(`${field}.intensity`, `unknown intensity "${intensity}"`);
      const instructions = step.how_to_execute ?? (index === 0 ? session.how_to_execute : []);
      if (instructions != null && (!Array.isArray(instructions) || instructions.some(s => typeof s !== 'string' || !s.trim()))) {
        fail(`${field}.how_to_execute`, 'expected non-empty text steps');
      }
      const notes = compact([
        ...(instructions || []).map(s => localized('executionSteps', s, locale, warn, `${field}.how_to_execute`)),
        localized('notes', step.notes, locale, warn, `${field}.notes`)
      ]);
      if (!instructions?.length && isSummary) warn('how_to_execute', 'Legacy session has no execution instructions');
      const name = step.name ? localized('titles', step.name, locale, warn, `${field}.name`)
        : I18N.t(isSummary ? 'garmin.summaryName' : 'garmin.stepName', { number: index + 1 });
      for (let n = 0; n < repeat; n++) steps.push({
        messageIndex: steps.length, wktStepName: fitText(name, 32, warn, `${field}.name`),
        ...fields, ...(primary || { targetType: 'open', targetValue: 0 }), intensity,
        ...(notes ? { notes: fitText(notes, 254, warn, `${field}.notes`) } : {})
      });
    });
    if (candidates.length > 1) warn('targets', 'FIT uses one primary target; all session target ranges are retained in workout description');
    const description = compact([
      localized('notes', session.notes, locale, warn, 'notes'), ...candidates.map(describeTarget),
      session.distance_km ? `${session.distance_km} km` : ''
    ]);
    const workout = {
      sport: mapping.sport, subSport: mapping.subSport || 'generic',
      wktName: fitText(title, 32, warn, 'title'), numValidSteps: steps.length,
      ...(description ? { wktDescription: fitText(description, 254, warn, 'description') } : {})
    };
    if (session.pool_length_m != null) {
      if (activity !== Sports.activityIds.swimming) fail('pool_length_m', 'only valid for swimming');
      workout.poolLength = positive(session.pool_length_m, 'pool_length_m', 655.34);
      workout.poolLengthUnit = 'metric'; workout.subSport = 'lapSwimming';
    }
    const encoder = new Encoder();
    encoder.onMesg(Profile.MesgNum.FILE_ID, {
      type: 'workout', manufacturer: 'development', product: 1,
      timeCreated: new Date(`${session.date}T00:00:00Z`)
    });
    encoder.onMesg(Profile.MesgNum.WORKOUT, workout);
    for (const step of steps) encoder.onMesg(Profile.MesgNum.WORKOUT_STEP, step);
    const bytes = Buffer.from(encoder.close());
    const decoded = validateFit(bytes);
    if (decoded.workoutMesgs?.[0]?.numValidSteps !== steps.length ||
        decoded.workoutStepMesgs?.length !== steps.length) fail('FIT', 'encoded step count did not round-trip');
    return { bytes, warnings, summary: isSummary };
  } catch (error) {
    if (error instanceof Unmappable) return { skipped: error.message, warnings };
    throw new Error(`Session ${id} (${locale}) ${error.message}`, { cause: error });
  } finally { I18N.setLocale(previousLocale, false); }
}

export function validateFit(bytes) {
  const decoder = new Decoder(Stream.fromBuffer(bytes));
  if (!decoder.isFIT() || !decoder.checkIntegrity()) fail('FIT', 'official SDK integrity validation failed');
  const { messages, errors } = decoder.read();
  if (errors.length) fail('FIT', JSON.stringify(errors));
  return messages;
}

export function buildPlan(plan) {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) fail('plan', 'expected a JSON object');
  const sessions = plan.planned_workouts || plan.workouts || [];
  if (!Array.isArray(sessions)) fail('planned_workouts', 'expected an array');
  const manifest = { version: 1, sourceSha256: sourceHash(plan), sessions: {}, skipped: [], warnings: [] };
  const files = new Map(), ids = new Set();
  if (!Object.prototype.hasOwnProperty.call(Sports.profiles, plan.sport)) {
    manifest.warnings.push({ id: null, field: 'sport', message: 'Missing/unknown plan sport; using each session sport without guessing a workout sport' });
  }
  sessions.forEach((session, index) => {
    if (!session || typeof session !== 'object' || Array.isArray(session)) fail(`planned_workouts[${index}]`, 'expected a session object');
    const id = Plan.sessionId(session, index);
    if (ids.has(id)) fail(`Session ${id}.id`, 'duplicate session id');
    ids.add(id);
    if (Plan.isRestWorkout({ type: session.workout_type || session.type, title: session.title })) {
      manifest.skipped.push({ id, field: 'workout_type', reason: 'Rest day; no watch workout' }); return;
    }
    if (!session.date) { manifest.skipped.push({ id, field: 'date', reason: 'Undated legacy session; not scheduled' }); return; }
    const date = new Date(`${session.date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(session.date) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== session.date) {
      fail(`Session ${id}.date`, 'expected a real YYYY-MM-DD calendar date');
    }
    const stem = `${id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'session'}-${digest(id).slice(0, 16)}`;
    const entry = { files: {}, summary: session.workout_steps == null };
    const localizedFiles = [];
    for (const locale of I18N.supported) {
      const result = encodeSession(plan, session, id, locale);
      manifest.warnings.push(...result.warnings);
      if (result.skipped) {
        manifest.skipped.push({ id, field: result.skipped.split(':')[0], reason: result.skipped });
        return;
      }
      const name = `${stem}-${locale}.fit`;
      entry.files[locale] = `assets/fit/${name}`;
      localizedFiles.push([name, result.bytes]);
    }
    for (const [name, bytes] of localizedFiles) files.set(name, bytes);
    Object.defineProperty(manifest.sessions, id, { value: entry, enumerable: true });
  });
  return { manifest, files };
}

async function writeChanged(filename, bytes) {
  try { if ((await readFile(filename)).equals(Buffer.from(bytes))) return; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  await writeFile(filename, bytes);
}

export async function exportPlan(input = path.join(root, 'training_plan.json'), output = path.join(root, 'assets', 'fit')) {
  const plan = JSON.parse(await readFile(input, 'utf8'));
  const result = buildPlan(plan);
  await mkdir(output, { recursive: true });
  for (const [name, bytes] of result.files) await writeChanged(path.join(output, name), bytes);
  for (const name of await readdir(output)) {
    if (/^[a-zA-Z0-9_-]+-[a-f0-9]{16}-(en|es)\.fit$/.test(name) && !result.files.has(name)) await unlink(path.join(output, name));
  }
  const json = JSON.stringify(result.manifest, null, 2) + '\n';
  await writeChanged(path.join(output, 'manifest.json'), json);
  await writeChanged(path.join(output, 'manifest.js'), `// Generated by npm run export:fit. Do not edit.\nwindow.GARMIN_FIT_MANIFEST = ${json.trim()};\n`);
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await exportPlan(process.argv[2], process.argv[3]);
    for (const item of [...result.manifest.warnings, ...result.manifest.skipped]) {
      console.warn(`[FIT] ${item.id || 'plan'}${item.locale ? '/' + item.locale : ''} ${item.field}: ${item.message || item.reason}`);
    }
    console.log(`FIT export: ${Object.keys(result.manifest.sessions).length} sessions, ${result.files.size} files, ${result.manifest.skipped.length} skipped; diagnostics in assets/fit/manifest.json`);
  } catch (error) { console.error(`[FIT] ${error.message}`); process.exitCode = 1; }
}
