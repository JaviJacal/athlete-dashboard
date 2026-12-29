/*!
 * Athlete Performance Analyzer — script.js
 *
 * 100 % client-side: Garmin Connect CSV + training plan JSON -> coach-level dashboard.
 *
 * Modules (namespaced objects inside this file, top-down dependency order):
 *   CONFIG     tunable constants and thresholds
 *   U          generic helpers: parsing, formatting, statistics
 *   CSV        RFC-4180 CSV parser (auto-detects "," or ";")
 *   Garmin     Garmin CSV -> normalized activity objects (multi-language header aliases)
 *   Plan       training plan JSON -> normalized plan + athlete profile
 *   Metrics    per-activity derived metrics (load, HR zones, EF, VO2max, recovery…)
 *   LoadModel  daily CTL / ATL / TSB, ACWR, monotony, strain, recovery timeline
 *   Readiness  fitness / fatigue / recovery / readiness / overtraining risk
 *   Compare    planned vs actual (weekly, per workout, running dynamics, targets)
 *   Insights   trends, strengths, weaknesses, recommendations, narrative analysis
 *   Engine     orchestrates the whole analysis -> one immutable result object
 *   Charts     Chart.js helpers
 *   UI         DOM rendering and events
 *
 * The analysis core (CONFIG…Engine) has no DOM dependency and is exported for Node
 * (module.exports) so it can be unit-tested headlessly.
 */
(function (global) {
  'use strict';

  const DAY_MS = 864e5;

  /* =====================================================================
   * CONFIG
   * ===================================================================== */
  const CONFIG = {
    ctlDays: 42,               // chronic training load time constant (fitness)
    atlDays: 7,                // acute training load time constant (fatigue)
    seedDays: 14,              // days averaged to seed CTL/ATL (avoids cold start at 0)
    recoveryCapHours: 96,
    // Intensity factor assumed when an activity has no heart-rate data
    defaultIF: { run: 0.75, bike: 0.65, swim: 0.70, strength: 0.55, hike: 0.50, other: 0.60 },
    // Sport-specific LTHR offset (bpm) applied when the plan gives a single LTHR
    lthrOffset: { run: 0, bike: -6, swim: -10, strength: 0, hike: 0, other: 0 },
    // Default HR zones as % of max HR (Garmin default)
    zonePctMax: [[0.50, 0.60], [0.60, 0.70], [0.70, 0.80], [0.80, 0.90], [0.90, 1.00]],
    indoorBikeSpeedKmh: 27,    // fallback to estimate indoor ride distance
    planSpeeds: { swim: 2.4, bike: 27, run: 10.5 }, // km/h, estimates planned hours when a week has no detailed workouts
    complianceTolerance: 0.10, // ±10 % counts as 100 % compliant
    defaultRecoveryTargets: { maxAvgRecoveryHours: 36, acwrRange: [0.8, 1.3], tsbRange: [-30, 5], minRestDays: 1 },
    // Running dynamics: Garmin colour-band thresholds and scoring scales
    dynamics: {
      avgCadence:          { label: 'Cadence', unit: 'spm', target: 'cadence', better: 'higher', scale: 20, bands: [153, 164, 174, 183], decimals: 0 },
      strideLength:        { label: 'Stride length', unit: 'm', target: 'stride', better: 'higher', scale: 0.25, decimals: 2 },
      gct:                 { label: 'Ground contact time', unit: 'ms', target: 'gct', better: 'lower', scale: 60, bands: [208, 240, 272, 305], decimals: 0 },
      verticalOscillation: { label: 'Vertical oscillation', unit: 'cm', target: 'vo', better: 'lower', scale: 3, bands: [6.4, 8.1, 9.7, 11.5], decimals: 1 },
      verticalRatio:       { label: 'Vertical ratio', unit: '%', target: 'vr', better: 'lower', scale: 3, bands: [6.1, 7.4, 8.6, 10.1], decimals: 1 },
      gctBalance:          { label: 'GCT balance (left)', unit: '%', target: 'gctBalance', better: 'center', scale: 3, decimals: 1 }
    },
    sportLabels: { run: 'Run', bike: 'Bike', swim: 'Swim', strength: 'Strength', hike: 'Hike/Walk', other: 'Other' },
    sportColors: { run: '#f87171', bike: '#60a5fa', swim: '#34d399', strength: '#fbbf24', hike: '#a78bfa', other: '#94a3b8' },
    zoneColors: ['#7dd3fc', '#34d399', '#facc15', '#fb923c', '#ef4444']
  };

  /* =====================================================================
   * U — helpers
   * ===================================================================== */
  const pad2 = n => String(n).padStart(2, '0');

  const U = {
    normKey(s) {
      return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    },
    isMissing(v) {
      return v == null || (typeof v === 'string' && /^(--|-|n\/a|nan|null)?$/i.test(v.trim()));
    },
    /** Parses Garmin numbers: "1,276" (thousands), "81.90", "4,5" (decimal comma), "52.1 % left". */
    num(v) {
      if (typeof v === 'number') return isFinite(v) ? v : null;
      if (U.isMissing(v)) return null;
      let s = String(v).trim();
      if (/^-?\d{1,3}(,\d{3})+(\.\d+)?(?!\d)/.test(s)) s = s.replace(/,/g, '');
      else if (/^-?\d+,\d+(?!\d)/.test(s) && !s.includes('.')) s = s.replace(',', '.');
      const n = parseFloat(s);
      return isFinite(n) ? n : null;
    },
    /** "01:10:06" | "10:32" | "00:09:41.8" | "95" -> seconds. Also used for pace strings. */
    duration(v) {
      if (typeof v === 'number') return v;
      if (U.isMissing(v)) return null;
      const s = String(v).trim();
      if (!s.includes(':')) return U.num(s);
      const parts = s.split(':').map(Number);
      if (parts.some(x => !isFinite(x))) return null;
      return parts.reduce((acc, x) => acc * 60 + x, 0);
    },
    parseDate(v) {
      if (v instanceof Date) return isNaN(v) ? null : v;
      if (U.isMissing(v)) return null;
      const s = String(v).trim();
      let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
      if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
      if (m) {
        let d = +m[1], mo = +m[2];
        if (mo > 12) [d, mo] = [mo, d];
        return new Date(+m[3], mo - 1, d, +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      }
      const t = Date.parse(s);
      return isNaN(t) ? null : new Date(t);
    },
    startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; },
    endOfDay(d) { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; },
    addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
    dayKey(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; },
    fmtDate(d) { return d ? d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) : '—'; },
    fmtDateLong(d) { return d ? d.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : '—'; },
    fmtHMS(sec) {
      if (sec == null || !isFinite(sec)) return '—';
      sec = Math.round(sec);
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
    },
    fmtHours(sec) { return sec == null ? '—' : `${(sec / 3600).toFixed(1)} h`; },
    fmtPace(sec) {
      if (sec == null || !isFinite(sec) || sec <= 0) return '—';
      sec = Math.round(sec);
      return `${Math.floor(sec / 60)}:${pad2(sec % 60)}`;
    },
    fmt(v, d = 0, unit = '') { return v == null || !isFinite(v) ? '—' : `${(+v).toFixed(d)}${unit}`; },
    signed(v, d = 0) { return v == null || !isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(d)}`; },
    clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); },
    valid(arr) { return arr.filter(v => v != null && isFinite(v)); },
    sum(arr) { return arr.reduce((s, v) => s + (v != null && isFinite(v) ? v : 0), 0); },
    mean(arr) { const a = U.valid(arr); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; },
    median(arr) {
      const a = U.valid(arr).sort((x, y) => x - y);
      if (!a.length) return null;
      const m = Math.floor(a.length / 2);
      return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
    },
    sd(arr) {
      const a = U.valid(arr);
      if (a.length < 2) return null;
      const m = U.mean(a);
      return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
    },
    wmean(values, weights) {
      let sw = 0, s = 0;
      values.forEach((v, i) => {
        const w = weights[i];
        if (v != null && isFinite(v) && w > 0) { s += v * w; sw += w; }
      });
      return sw ? s / sw : null;
    },
    /** Least-squares regression over [{x, y}]; returns null with < 3 points. */
    linReg(points) {
      const p = points.filter(q => q.y != null && isFinite(q.y) && isFinite(q.x));
      if (p.length < 3) return null;
      const n = p.length;
      const mx = p.reduce((s, q) => s + q.x, 0) / n, my = p.reduce((s, q) => s + q.y, 0) / n;
      let sxy = 0, sxx = 0, syy = 0;
      p.forEach(q => { sxy += (q.x - mx) * (q.y - my); sxx += (q.x - mx) ** 2; syy += (q.y - my) ** 2; });
      if (!sxx) return null;
      const slope = sxy / sxx;
      return { slope, intercept: my - slope * mx, r2: syy ? (sxy * sxy) / (sxx * syy) : 0, n, mean: my };
    },
    /** Standard normal CDF (Abramowitz–Stegun 7.1.26). */
    normCdf(z) {
      if (z === Infinity) return 1;
      if (z === -Infinity) return 0;
      const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
      const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
      return 0.5 * (1 + (z >= 0 ? y : -y));
    },
    esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },
    /** ["5:20","5:45"] | {min,max} | [170,180] -> [lo, hi] (numbers, sorted) */
    range(v, parser = U.duration) {
      if (!v) return null;
      const arr = Array.isArray(v) ? v : [v.min, v.max];
      const r = arr.map(x => parser(x));
      if (r.length < 2 || r.some(x => x == null)) return null;
      return r.sort((a, b) => a - b);
    }
  };

  /* =====================================================================
   * CSV
   * ===================================================================== */
  const CSV = {
    parse(text) {
      text = String(text).replace(/^\uFEFF/, '');
      const nl = text.indexOf('\n');
      const first = nl === -1 ? text : text.slice(0, nl);
      const delim = first.split(';').length > first.split(',').length ? ';' : ',';
      const rows = [];
      let row = [], field = '', quoted = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
          if (c === '"') {
            if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
          } else field += c;
        } else if (c === '"') quoted = true;
        else if (c === delim) { row.push(field); field = ''; }
        else if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          row.push(field); rows.push(row); row = []; field = '';
        } else field += c;
      }
      if (field !== '' || row.length) { row.push(field); rows.push(row); }
      return rows.filter(r => r.some(f => f.trim() !== ''));
    }
  };

  /* =====================================================================
   * Garmin — CSV -> normalized activities
   * Add new metrics by appending aliases here (see README "Extension points").
   * ===================================================================== */
  const FIELD_ALIASES = {
    type: ['Tipo de actividad', 'Activity Type', 'Type', "Type d'activité", 'Aktivitätstyp'],
    date: ['Fecha', 'Date', 'Start Time', 'Datum'],
    favorite: ['Favorito', 'Favorite'],
    title: ['Título', 'Title', 'Name', 'Titre', 'Titel'],
    distance: ['Distancia', 'Distance', 'Distanz'],
    calories: ['Calorías', 'Calories', 'Kalorien'],
    time: ['Tiempo', 'Time', 'Duration', 'Durée', 'Zeit'],
    avgHr: ['Frecuencia cardiaca media', 'FC media', 'Avg HR', 'Average Heart Rate', 'Ø Herzfrequenz'],
    maxHr: ['FC máxima', 'Max HR', 'Maximum Heart Rate', 'Max. Herzfrequenz'],
    aerobicTE: ['TE aeróbico', 'Aerobic TE', 'Training Effect'],
    anaerobicTE: ['TE anaeróbico', 'Anaerobic TE'],
    avgCadence: ['Cadencia media de carrera', 'Cadencia media de pedaleo', 'Avg Run Cadence', 'Avg Bike Cadence', 'Avg Cadence', 'Cadencia media'],
    maxCadence: ['Cadencia de carrera máxima', 'Cadencia de pedaleo máxima', 'Max Run Cadence', 'Max Bike Cadence', 'Max Cadence'],
    avgSpeed: ['Velocidad media', 'Ritmo medio', 'Avg Speed', 'Avg Pace', 'Average Speed'],
    maxSpeed: ['Velocidad máxima', 'Mejor ritmo', 'Max Speed', 'Best Pace'],
    avgGap: ['Avg GAP', 'Ritmo ajustado a pendiente medio'],
    ascent: ['Ascenso total', 'Total Ascent', 'Elev Gain'],
    descent: ['Descenso total', 'Total Descent', 'Elev Loss'],
    strideLength: ['Longitud media de zancada', 'Avg Stride Length'],
    verticalRatio: ['Relación vertical media', 'Avg Vertical Ratio'],
    verticalOscillation: ['Oscilación vertical media', 'Avg Vertical Oscillation'],
    gct: ['Tiempo medio de contacto con el suelo', 'Avg Ground Contact Time'],
    gctBalance: ['Equilibrio medio de tiempo de contacto con el suelo', 'Avg GCT Balance'],
    tss: ['Training Stress Score®', 'Training Stress Score', 'TSS'],
    trainingLoad: ['Carga de entrenamiento', 'Training Load', 'Exercise Load', 'Carga del ejercicio'],
    normPower: ['Normalized Power® (NP®)', 'Normalized Power (NP)', 'Potencia normalizada', 'NP'],
    avgPower: ['Potencia media', 'Avg Power'],
    maxPower: ['Potencia máxima', 'Max Power'],
    totalStrokes: ['Pedaladas totales', 'Brazadas totales', 'Total Strokes'],
    avgSwolf: ['Swolf medio', 'Avg Swolf'],
    avgStrokeRate: ['Velocidad media de palada', 'Avg Stroke Rate'],
    steps: ['Pasos', 'Steps'],
    bestLapTime: ['Mejor tiempo de vuelta', 'Best Lap Time'],
    laps: ['Número de vueltas', 'Number of Laps'],
    movingTime: ['Tiempo en movimiento', 'Moving Time'],
    elapsedTime: ['Tiempo transcurrido', 'Elapsed Time'],
    minElevation: ['Altura mínima', 'Min Elevation'],
    maxElevation: ['Altura máxima', 'Max Elevation'],
    vo2max: ['VO2 Max', 'VO2máx', 'VO2max', 'Consumo máximo de oxígeno'],
    performanceCondition: ['Performance Condition', 'Condición de rendimiento'],
    recoveryTime: ['Recovery Time', 'Tiempo de recuperación'],
    trainingStatus: ['Training Status', 'Estado de entrenamiento'],
    intensity: ['Workout Intensity', 'Intensity', 'Intensidad'],
    avgRespiration: ['Avg Resp', 'Frecuencia respiratoria media'],
    bodyBattery: ['Body Battery Drain', 'Consumo de Body Battery']
  };
  for (let z = 1; z <= 5; z++) {
    FIELD_ALIASES['zone' + z] = [`Time in Zone ${z}`, `HR Zone ${z} Time`, `Time in HR Zone ${z}`, `Tiempo en zona ${z}`, `Tiempo en zona de FC ${z}`];
  }

  const SPORT_RULES = [
    ['swim', /natacion|swim|piscina|aguas abiertas|open water/],
    ['bike', /ciclis|cycl|bike|biking|bici|ride|spinning|mtb|gravel/],
    ['run', /carrera|run|trail|cinta|treadmill|correr/],
    ['strength', /fuerza|strength|gym|hiit|cardio|yoga|pilates/],
    ['hike', /sender|hik|camin|walk/]
  ];
  const INDOOR_RE = /sala|indoor|cinta|treadmill|virtual|rodillo|trainer/;

  const Garmin = {
    aliases: FIELD_ALIASES,
    classifySport(text) {
      const k = U.normKey(text);
      for (const [sport, re] of SPORT_RULES) if (re.test(k)) return sport;
      return 'other';
    },
    buildColumnMap(headers) {
      const norm = headers.map(U.normKey);
      const map = {};
      Object.entries(FIELD_ALIASES).forEach(([field, aliases]) => {
        for (const alias of aliases) {
          const i = norm.indexOf(U.normKey(alias));
          if (i !== -1) { map[field] = i; break; }
        }
      });
      return map;
    },
    parse(text) {
      const rows = CSV.parse(text);
      if (rows.length < 2) throw new Error('The CSV file contains no activity rows.');
      const headers = rows[0].map(h => h.trim());
      const map = this.buildColumnMap(headers);
      if (map.date == null || (map.type == null && map.title == null)) {
        throw new Error('Unrecognised CSV: expected a Garmin Connect "Activities" export with at least Date and Activity Type columns.');
      }
      const mapped = new Set(Object.values(map));
      const unmapped = headers.filter((_, i) => !mapped.has(i));
      const activities = [];
      let skipped = 0;
      rows.slice(1).forEach((r, i) => {
        const a = this.normalize(r, headers, map, i);
        if (a) activities.push(a); else skipped++;
      });
      activities.sort((a, b) => a.date - b.date);
      return { activities, headers, map, unmapped, skipped };
    },
    normalize(row, headers, map, idx) {
      const get = f => (map[f] != null ? row[map[f]] : undefined);
      const n = f => U.num(get(f));
      const date = U.parseDate(get('date'));
      if (!date) return null;
      const typeRaw = String(get('type') || '').trim();
      const title = String(get('title') || typeRaw).trim();
      let sport = this.classifySport(typeRaw);
      if (sport === 'other') sport = this.classifySport(title);
      const indoor = INDOOR_RE.test(U.normKey(`${typeRaw} ${title}`));

      const duration = U.duration(get('time')) || U.duration(get('elapsedTime')) || 0;
      const moving = U.duration(get('movingTime')) || null;
      const elapsed = U.duration(get('elapsedTime')) || null;
      let distanceKm = n('distance');
      if (sport === 'swim' && distanceKm != null && distanceKm > 50) distanceKm /= 1000; // pool swims exported in metres
      if (!distanceKm) distanceKm = null;

      // Speed/pace: Garmin writes pace "m:ss" for run/swim and km/h for bike.
      const isPace = v => typeof v === 'string' && v.includes(':');
      const rawAvg = get('avgSpeed'), rawMax = get('maxSpeed');
      const active = moving || duration;
      let paceSec = null, bestPaceSec = null, speedKmh = null, maxSpeedKmh = null;
      if (sport === 'swim') { // pace per 100 m
        paceSec = isPace(rawAvg) ? U.duration(rawAvg) : (distanceKm && active ? active / (distanceKm * 10) : null);
        bestPaceSec = isPace(rawMax) ? U.duration(rawMax) : null;
      } else {
        const toKmh = v => (isPace(v) ? (U.duration(v) ? 3600 / U.duration(v) : null) : U.num(v));
        speedKmh = toKmh(rawAvg);
        maxSpeedKmh = toKmh(rawMax);
        if (!speedKmh && distanceKm && active) speedKmh = distanceKm / (active / 3600);
        if (speedKmh) paceSec = 3600 / speedKmh;
        if (maxSpeedKmh) bestPaceSec = 3600 / maxSpeedKmh;
      }

      const rec = get('recoveryTime');
      let recoveryTimeRaw = null;
      if (!U.isMissing(rec)) {
        if (String(rec).includes(':')) { const p = String(rec).split(':').map(Number); recoveryTimeRaw = p[0] + (p[1] || 0) / 60; }
        else recoveryTimeRaw = U.num(rec);
      }
      const zones = [1, 2, 3, 4, 5].map(z => U.duration(get('zone' + z)));
      const tss = n('tss');

      return {
        id: idx,
        date,
        typeRaw,
        title,
        sport,
        indoor,
        duration,
        movingTime: moving,
        elapsedTime: elapsed,
        distanceKm,
        calories: n('calories'),
        avgHr: n('avgHr') || null,
        maxHr: n('maxHr') || null,
        aerobicTE: n('aerobicTE'),
        anaerobicTE: n('anaerobicTE'),
        avgCadence: n('avgCadence'),
        maxCadence: n('maxCadence'),
        paceSec,
        bestPaceSec,
        speedKmh,
        maxSpeedKmh,
        gapSec: U.duration(get('avgGap')),
        ascent: n('ascent'),
        descent: n('descent'),
        minElevation: n('minElevation'),
        maxElevation: n('maxElevation'),
        strideLength: n('strideLength'),
        verticalRatio: n('verticalRatio'),
        verticalOscillation: n('verticalOscillation'),
        gct: n('gct'),
        gctBalance: n('gctBalance'),
        tss: tss ? tss : null,
        trainingLoad: n('trainingLoad'),
        avgPower: n('avgPower'),
        maxPower: n('maxPower'),
        normPower: n('normPower'),
        totalStrokes: n('totalStrokes'),
        avgSwolf: n('avgSwolf'),
        avgStrokeRate: n('avgStrokeRate'),
        steps: n('steps'),
        laps: n('laps'),
        bestLapTime: U.duration(get('bestLapTime')),
        vo2maxRaw: n('vo2max'),
        performanceCondition: n('performanceCondition'),
        recoveryTimeRaw,
        trainingStatusRaw: U.isMissing(get('trainingStatus')) ? null : get('trainingStatus'),
        intensityRaw: U.isMissing(get('intensity')) ? null : get('intensity'),
        avgRespiration: n('avgRespiration'),
        zoneTimesRaw: zones.some(z => z) ? zones.map(z => z || 0) : null,
        raw: Object.fromEntries(headers.map((h, i) => [h, row[i]]))
      };
    }
  };

  /* =====================================================================
   * Plan — training plan JSON -> normalized plan
   * ===================================================================== */
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

  const Plan = {
    empty() {
      return { athlete: {}, startDate: null, raceDate: null, event: null, phases: [], weeks: [], workouts: [], targets: { dynamics: {}, vo2max: [], ftp: [], css: [] }, raceTargets: null, recoveryTargets: CONFIG.defaultRecoveryTargets, hasPlan: false };
    },
    zoneDist(z) {
      if (!z) return null;
      const z12 = z.z1_z2 != null ? z.z1_z2 : (z.z1 || 0) + (z.z2 || 0);
      const z3 = z.z3 || 0;
      const z45 = z.z4_z5 != null ? z.z4_z5 : (z.z4 || 0) + (z.z5 || 0);
      const t = z12 + z3 + z45;
      return t ? { z12: z12 / t * 100, z3: z3 / t * 100, z45: z45 / t * 100 } : null;
    },
    recoveryTargets(r, fallback) {
      if (!r) return fallback;
      return {
        maxAvgRecoveryHours: r.max_avg_recovery_hours != null ? r.max_avg_recovery_hours : fallback.maxAvgRecoveryHours,
        acwrRange: U.range(r.acwr_range, U.num) || fallback.acwrRange,
        tsbRange: U.range(r.tsb_range, U.num) || fallback.tsbRange,
        minRestDays: r.min_rest_days != null ? r.min_rest_days : fallback.minRestDays
      };
    },
    hrZones(z) {
      if (!Array.isArray(z) || z.length < 5) return null;
      const out = z.slice(0, 5).map(e => (Array.isArray(e) ? [U.num(e[0]), U.num(e[1])] : [U.num(e.min), U.num(e.max)]));
      return out.every(e => e[0] != null && e[1] != null) ? out : null;
    },
    /** Month-keyed targets ("october", "ftp_december", "race_day") -> [{date, value}] */
    monthSeries(obj, prefix, start, race, parser = U.num) {
      if (!obj || !start) return [];
      const out = [];
      Object.entries(obj).forEach(([k, v]) => {
        const key = U.normKey(k).replace(prefix, '').replace(/^_/, '');
        const value = parser(v);
        if (value == null) return;
        if (key === 'race_day' || key === 'race') { if (race) out.push({ date: race, value }); return; }
        const m = MONTHS.indexOf(key);
        if (m !== -1) {
          const year = m >= start.getMonth() ? start.getFullYear() : start.getFullYear() + 1;
          out.push({ date: new Date(year, m, 15), value });
          return;
        }
        const d = U.parseDate(k);
        if (d) out.push({ date: d, value });
      });
      return out.sort((a, b) => a.date - b.date);
    },
    /** Linear interpolation inside a monthSeries. */
    targetAt(series, date) {
      if (!series || !series.length) return null;
      if (date <= series[0].date) return series[0].value;
      for (let i = 1; i < series.length; i++) {
        if (date <= series[i].date) {
          const a = series[i - 1], b = series[i];
          return a.value + (b.value - a.value) * ((date - a.date) / (b.date - a.date));
        }
      }
      return series[series.length - 1].value;
    },
    normalize(json) {
      if (!json || typeof json !== 'object') throw new Error('Training plan must be a JSON object.');
      const plan = this.empty();
      plan.hasPlan = true;
      const sp = json.season_plan || {};
      const ath = json.athlete || {};
      plan.startDate = U.parseDate(sp.start_date || json.start_date);
      plan.raceDate = U.parseDate(sp.race_date || json.race_date);
      plan.event = sp.event || json.event || null;
      plan.athlete = {
        name: ath.name || null,
        age: ath.age != null ? ath.age : sp.athlete_age,
        gender: ath.gender || sp.athlete_gender || null,
        maxHr: U.num(ath.max_hr),
        restHr: U.num(ath.resting_hr),
        lthr: ath.lthr || null,
        hrZones: this.hrZones(ath.hr_zones),
        thresholdPace: U.duration(ath.threshold_pace),
        indoorBikeSpeedKmh: U.num(ath.indoor_bike_speed_kmh)
      };
      plan.recoveryTargets = this.recoveryTargets(json.recovery_targets, CONFIG.defaultRecoveryTargets);

      plan.phases = (sp.phases || json.phases || []).map(p => ({
        name: p.name, weeks: p.weeks || [], objective: p.objective || '', targetHours: p.target_hours,
        zoneDist: this.zoneDist(p.zone_distribution)
      }));

      const defs = json.weekly_defaults || {};
      const rawWeeks = (json.weekly_progression || json.weeks || []).map(w => Object.assign({}, defs, w))
        .sort((a, b) => a.week - b.week);
      let prevStart = null, prevWeek = null;
      plan.weeks = rawWeeks.map(w => {
        let start = U.parseDate(w.start);
        if (!start && prevStart) start = U.addDays(prevStart, 7 * (w.week - prevWeek));
        if (!start && plan.startDate) start = U.addDays(plan.startDate, 7 * (w.week - 1));
        start = start ? U.startOfDay(start) : null;
        prevStart = start; prevWeek = w.week;
        const phase = plan.phases.find(p => p.weeks.includes(w.week)) || null;
        return {
          week: w.week,
          start,
          end: start ? U.addDays(start, 7) : null,
          phase: phase ? phase.name : '',
          phaseObjective: phase ? phase.objective : '',
          recoveryWeek: !!w.recovery_week,
          raceWeek: !!w.race_week,
          targetHours: U.num(w.target_hours),
          swimKm: U.num(w.swim_km),
          bikeKm: U.num(w.bike_km),
          runKm: U.num(w.run_km),
          longRideKm: U.num(w.long_ride_km),
          longRunKm: U.num(w.long_run_km),
          load: U.num(w.expected_training_load),
          elevation: U.num(w.elevation_gain_m),
          runPaceRange: U.range(w.run_pace_range),
          cadenceRange: U.range(w.run_cadence_range, U.num),
          zoneDist: this.zoneDist(w.zone_distribution) || (phase && phase.zoneDist),
          recovery: this.recoveryTargets(w.recovery_targets, plan.recoveryTargets),
          sessions: U.num(w.sessions),
          objective: w.objective || null,
          notes: w.notes || null,
          raceTargets: w.goal_race_targets || null
        };
      }).filter(w => w.start);
      const raceWeek = plan.weeks.find(w => w.raceTargets);
      plan.raceTargets = json.race_targets || (raceWeek && raceWeek.raceTargets) || null;

      plan.workouts = (json.planned_workouts || json.workouts || []).map((w, i) => {
        const tz = w.time_in_zones;
        return {
          id: w.id || `pw${i + 1}`,
          date: U.parseDate(w.date),
          sport: Garmin.classifySport(w.sport || w.type || ''),
          type: w.workout_type || w.type || '',
          title: w.title || w.workout_type || w.sport || 'Workout',
          durationMin: U.num(w.duration_min),
          distanceKm: U.num(w.distance_km),
          paceRange: U.range(w.pace_range),
          speedRange: U.range(w.speed_range_kmh, U.num),
          hrZone: w.hr_zone || null,
          hrRange: U.range(w.hr_range, U.num),
          timeInZones: tz ? [tz.z1, tz.z2, tz.z3, tz.z4, tz.z5].map(v => U.num(v) || 0) : null,
          elevation: U.num(w.elevation_gain_m),
          load: U.num(w.training_load),
          cadenceRange: U.range(w.cadence_range, U.num),
          recoveryHours: U.num(w.expected_recovery_hours),
          key: !!w.key_session,
          notes: w.notes || '',
          purpose: w.purpose || w.why || null,
          contributes: Array.isArray(w.contributes_to) ? w.contributes_to : null
        };
      }).filter(w => w.date).sort((a, b) => a.date - b.date);

      const tm = json.target_metrics || {};
      const rd = tm.running_dynamics || {};
      plan.targets = {
        dynamics: {
          cadence: U.num(rd.cadence_target),
          gct: U.num(rd.ground_contact_time_target_ms),
          vo: U.num(rd.vertical_oscillation_target_cm),
          vr: U.num(rd.vertical_ratio_target_percent),
          stride: U.num(rd.stride_length_target_m),
          gctBalance: rd.gct_balance_target_percent != null ? U.num(rd.gct_balance_target_percent) : 50
        },
        vo2max: this.monthSeries(tm.vo2max, '', plan.startDate, plan.raceDate),
        ftp: this.monthSeries(tm.cycling, 'ftp', plan.startDate, plan.raceDate),
        css: this.monthSeries(tm.swimming, 'css', plan.startDate, plan.raceDate, U.duration)
      };
      return plan;
    },
    weekFor(plan, date) {
      return plan.weeks.find(w => date >= w.start && date < w.end) || null;
    },
    resolveProfile(plan, acts) {
      const a = plan.athlete || {};
      const observedMax = Math.max(0, ...acts.map(x => x.maxHr || 0));
      const formula = a.age ? Math.round(208 - 0.7 * a.age) : 190; // Tanaka
      const maxHr = a.maxHr || Math.max(observedMax, formula);
      const restHr = a.restHr || 50;
      const lthrObj = a.lthr && typeof a.lthr === 'object' ? a.lthr : {};
      const base = typeof a.lthr === 'number' ? a.lthr : (lthrObj.default || Math.round(restHr + 0.85 * (maxHr - restHr)));
      const lthr = {};
      Object.keys(CONFIG.defaultIF).forEach(s => { lthr[s] = lthrObj[s] || base + CONFIG.lthrOffset[s]; });
      const zones = a.hrZones || CONFIG.zonePctMax.map(([lo, hi]) => [Math.round(lo * maxHr), Math.round(hi * maxHr)]);
      return Object.assign({}, a, {
        maxHr, restHr, lthr, zones,
        maxHrSource: a.maxHr ? 'plan' : (observedMax >= formula ? 'highest recorded' : 'age formula')
      });
    }
  };

  /* =====================================================================
   * Metrics — per-activity derived metrics
   * ===================================================================== */
  const Metrics = {
    intensity(IF) {
      return IF < 0.65 ? 'Recovery' : IF < 0.80 ? 'Endurance' : IF < 0.90 ? 'Tempo' : IF < 1.0 ? 'Threshold' : 'VO2max';
    },
    teLabel(te) {
      if (te == null) return '—';
      return te < 1 ? 'No benefit' : te < 2 ? 'Recovery' : te < 3 ? 'Maintaining' : te < 4 ? 'Improving' : te < 5 ? 'Highly improving' : 'Overreaching';
    },
    /** Time-in-zone estimate assuming HR ~ Normal(avg, sd) with sd derived from max-avg spread. */
    estimateZones(avg, max, dur, zones) {
      const sd = U.clamp(max ? (max - avg) / 2 : 8, 4, 15);
      return [0, 1, 2, 3, 4].map(i => {
        const lo = i === 0 ? -Infinity : zones[i][0];
        const hi = i === 4 ? Infinity : zones[i + 1][0];
        return (U.normCdf((hi - avg) / sd) - U.normCdf((lo - avg) / sd)) * dur;
      });
    },
    enrich(acts, profile) {
      const outdoor = acts.filter(a => a.sport === 'bike' && !a.indoor && a.speedKmh > 10);
      const indoorSpeed = profile.indoorBikeSpeedKmh ||
        (outdoor.length ? U.mean(outdoor.map(a => a.speedKmh)) * 0.95 : CONFIG.indoorBikeSpeedKmh);

      acts.forEach(a => {
        const dur = a.duration || 0;
        if (a.sport === 'strength') a.distanceKm = null;
        if (a.sport === 'bike' && !a.distanceKm && dur) {
          a.distanceKm = +(dur / 3600 * indoorSpeed).toFixed(1);
          a.distanceEstimated = true;
        }
        const lthr = profile.lthr[a.sport] || profile.lthr.other;
        if (a.avgHr) a.IF = U.clamp((a.avgHr - profile.restHr) / (lthr - profile.restHr), 0.3, 1.25);
        else { a.IF = CONFIG.defaultIF[a.sport] || 0.6; a.ifEstimated = true; }
        a.hrTSS = dur / 3600 * a.IF * a.IF * 100;
        if (a.trainingLoad != null) { a.load = a.trainingLoad; a.loadSource = 'Garmin'; }
        else if (a.tss) { a.load = a.tss; a.loadSource = 'TSS'; }
        else { a.load = a.hrTSS; a.loadSource = a.ifEstimated ? 'estimated (no HR)' : 'hrTSS'; }

        a.intensity = a.intensityRaw || this.intensity(a.IF);
        a.zoneTimes = a.zoneTimesRaw || (a.avgHr && dur ? this.estimateZones(a.avgHr, a.maxHr, dur, profile.zones) : null);
        a.zonesEstimated = !a.zoneTimesRaw && !!a.zoneTimes;
        a.teLabel = this.teLabel(a.aerobicTE);

        if (a.recoveryTimeRaw != null) { a.recoveryH = a.recoveryTimeRaw; a.recoverySource = 'Garmin'; }
        else {
          const teH = a.aerobicTE ? 6 * Math.pow(a.aerobicTE, 1.5) : 0;
          a.recoveryH = U.clamp(Math.max(teH, a.load * 0.4), 2, CONFIG.recoveryCapHours);
          a.recoverySource = 'estimated';
        }
        a.end = new Date(a.date.getTime() + dur * 1000);

        if (a.sport === 'run' && a.paceSec && a.avgHr && dur >= 480) {
          const speed = 60000 / a.paceSec; // m/min
          a.ef = speed / a.avgHr;
          const hrr = (a.avgHr - profile.restHr) / (profile.maxHr - profile.restHr);
          if (dur >= 900 && hrr >= 0.55 && hrr <= 0.97) {
            // ACSM running equation + vertical component; Swain: %HRR ≈ %VO2R
            const vo2 = 3.5 + 0.2 * speed + 0.9 * (a.ascent || 0) / (dur / 60);
            a.vo2Est = 3.5 + (vo2 - 3.5) / hrr;
          }
        }
        if (a.sport === 'run' && a.paceSec && a.bestPaceSec) a.paceVariability = (a.paceSec - a.bestPaceSec) / a.paceSec;
      });

      const baseEf = U.median(acts.filter(a => a.ef).map(a => a.ef));
      const vo2s = [];
      acts.forEach(a => {
        if (a.ef && baseEf) a.pcEst = U.clamp(Math.round((a.ef / baseEf - 1) * 100), -20, 20);
        a.pc = a.performanceCondition != null ? a.performanceCondition : (a.pcEst != null ? a.pcEst : null);
        a.vo2 = a.vo2maxRaw != null ? a.vo2maxRaw : (a.vo2Est != null ? a.vo2Est : null);
        if (a.vo2 != null) { vo2s.push(a.vo2); a.vo2Smooth = U.median(vo2s.slice(-5)); }
      });
      return { baseEf, indoorSpeed };
    }
  };

  /* =====================================================================
   * LoadModel — daily training-load time series
   * ===================================================================== */
  const LoadModel = {
    build(acts, ref) {
      if (!acts.length) return { days: [], byKey: {} };
      const first = U.startOfDay(acts[0].date), last = U.startOfDay(ref);
      const daily = {};
      acts.forEach(a => { const k = U.dayKey(a.date); daily[k] = (daily[k] || 0) + (a.load || 0); });
      const days = [];
      for (let d = new Date(first); d <= last; d = U.addDays(d, 1)) {
        days.push({ date: new Date(d), key: U.dayKey(d), load: daily[U.dayKey(d)] || 0 });
      }
      const seedN = Math.min(CONFIG.seedDays, days.length);
      const seed = U.sum(days.slice(0, seedN).map(d => d.load)) / seedN;
      let ctl = seed, atl = seed;
      days.forEach((d, i) => {
        ctl += (d.load - ctl) / CONFIG.ctlDays;
        atl += (d.load - atl) / CONFIG.atlDays;
        d.index = i;
        d.ctl = ctl; d.atl = atl; d.tsb = ctl - atl;
        const w7 = days.slice(Math.max(0, i - 6), i + 1).map(x => x.load);
        const n28 = Math.min(28, i + 1);
        const w28 = days.slice(i + 1 - n28, i + 1).map(x => x.load);
        d.acute7 = U.sum(w7);
        d.chronicWeekly = U.sum(w28) / n28 * 7;
        d.acwr = i >= 13 && d.chronicWeekly > 0 ? d.acute7 / d.chronicWeekly : null;
        const s = U.sd(w7);
        d.monotony = w7.length === 7 && s > 0 ? U.mean(w7) / s : null;
        d.strain = d.monotony != null ? d.acute7 * d.monotony : null;
        const t = i === days.length - 1 ? ref : U.endOfDay(d.date);
        let rem = 0;
        acts.forEach(a => {
          if (a.end <= t) { const r = a.recoveryH - (t - a.end) / 36e5; if (r > rem) rem = r; }
        });
        d.recoveryRemaining = rem;
      });
      const byKey = {};
      days.forEach(d => { byKey[d.key] = d; });
      return { days, byKey };
    },
    /** Garmin-like training status from load dynamics and efficiency trend. */
    status(lm, i, efSlope) {
      const d = lm.days[i];
      if (!d) return { label: 'No data', cls: 'info', text: '' };
      const prev = lm.days[Math.max(0, i - 7)];
      const ctlDelta = d.ctl - prev.ctl;
      if (d.acute7 === 0) return { label: 'Detraining', cls: 'bad', text: 'No training load in the last 7 days.' };
      if (d.acwr != null && d.acwr > 1.5) return { label: 'Overreaching', cls: 'bad', text: 'Acute load far above chronic load.' };
      if (d.acwr != null && d.acwr < 0.8) {
        return ctlDelta < 0
          ? { label: 'Detraining', cls: 'warn', text: 'Load dropped well below usual levels; fitness is declining.' }
          : { label: 'Recovery', cls: 'info', text: 'Lighter load allows the body to recover.' };
      }
      if (ctlDelta > 0.5) {
        return efSlope != null && efSlope < 0
          ? { label: 'Unproductive', cls: 'warn', text: 'Load rising but aerobic efficiency declining — possible fatigue.' }
          : { label: 'Productive', cls: 'good', text: 'Fitness increasing with current load.' };
      }
      if (d.tsb > 5 && efSlope > 0) return { label: 'Peaking', cls: 'good', text: 'Fresh and efficient — ideal race condition.' };
      return { label: 'Maintaining', cls: 'info', text: 'Current load maintains fitness.' };
    }
  };

  /* =====================================================================
   * Readiness — fitness, fatigue, recovery, readiness, overtraining risk
   * ===================================================================== */
  const Readiness = {
    at(lm, i, ctx) {
      const d = lm.days[i];
      const weekly = ctx.plannedWeeklyLoad(d.date);
      const peakCtl = Math.max(1, ...lm.days.slice(0, i + 1).map(x => x.ctl));
      const targetCtl = weekly ? weekly / 7 : peakCtl;
      const fitness = U.clamp(d.ctl / targetCtl * 100, 0, 100);
      const fatigue = U.clamp(d.atl / Math.max(d.ctl, 1) * 50, 0, 100);
      const recTime = U.clamp(100 - d.recoveryRemaining / 72 * 100, 0, 100);
      const pc = ctx.recentPC(d.date);
      const efficiency = pc == null ? null : U.clamp(50 + pc * 2.5, 0, 100);
      const recovery = efficiency == null ? recTime : 0.7 * recTime + 0.3 * efficiency;
      const form = U.clamp(100 - Math.abs(d.tsb - 10) * 2.5, 0, 100);

      const a = d.acwr;
      const acwrRisk = a == null ? 20 : a > 1.5 ? U.clamp(70 + (a - 1.5) * 100, 0, 100) : a > 1.3 ? 40 + (a - 1.3) * 150 : a < 0.8 ? 15 : 10;
      const monoRisk = d.monotony == null ? 0 : U.clamp((d.monotony - 1) * 50, 0, 100);
      const tsbRisk = d.tsb < -30 ? 85 : d.tsb < -20 ? 55 : d.tsb < -10 ? 25 : 5;
      const pcRisk = pc == null ? null : pc <= -10 ? 80 : pc <= -5 ? 50 : pc < 0 ? 25 : 5;
      const risk = pcRisk == null
        ? (0.45 * acwrRisk + 0.25 * monoRisk + 0.30 * tsbRisk)
        : (0.40 * acwrRisk + 0.20 * monoRisk + 0.25 * tsbRisk + 0.15 * pcRisk);
      const readiness = 0.35 * recovery + 0.25 * form + 0.20 * (100 - fatigue) + 0.20 * (100 - risk);
      return {
        date: d.date, fitness, fatigue, recovery, form, risk, readiness, efficiency,
        ctl: d.ctl, atl: d.atl, tsb: d.tsb, acwr: d.acwr, monotony: d.monotony,
        recoveryRemaining: d.recoveryRemaining,
        parts: { acwrRisk, monoRisk, tsbRisk, pcRisk, recTime, targetCtl }
      };
    },
    series(lm, ctx, n = 42) {
      const start = Math.max(0, lm.days.length - n);
      return lm.days.slice(start).map((_, k) => this.at(lm, start + k, ctx));
    },
    label(score) {
      if (score >= 75) return { label: 'High', cls: 'good', advice: 'Ready for a key session (intervals, long workout or race-pace work).' };
      if (score >= 55) return { label: 'Moderate', cls: 'info', advice: 'Normal training is fine; keep intensity controlled.' };
      if (score >= 35) return { label: 'Low', cls: 'warn', advice: 'Prefer an easy aerobic session (Z1–Z2) or technique work.' };
      return { label: 'Very low', cls: 'bad', advice: 'Take a rest day or active recovery only.' };
    },
    riskLabel(r) {
      return r >= 60 ? { label: 'High', cls: 'bad' } : r >= 35 ? { label: 'Moderate', cls: 'warn' } : { label: 'Low', cls: 'good' };
    }
  };

  /* =====================================================================
   * Compare — planned vs actual
   * ===================================================================== */
  const Score = {
    ratio(a, p, tol = CONFIG.complianceTolerance) {
      if (p == null || a == null) return null;
      if (p === 0) return a === 0 ? 100 : 50;
      const dev = Math.abs(a / p - 1);
      return dev <= tol ? 100 : Math.max(0, Math.round(100 - (dev - tol) * 150));
    },
    atLeast(a, p) {
      if (!p) return null;
      return Math.min(100, Math.round((a || 0) / p * 100 / 0.9));
    },
    range(v, r, scale) {
      if (v == null || !r) return null;
      if (v >= r[0] && v <= r[1]) return 100;
      const d = v < r[0] ? r[0] - v : v - r[1];
      return Math.max(0, Math.round(100 - d / scale * 100));
    },
    atMost(v, limit, scale) {
      if (v == null || limit == null) return null;
      return v <= limit ? 100 : Math.max(0, Math.round(100 - (v - limit) / scale * 100));
    },
    dist(a, p) {
      if (!a || !p) return null;
      const mis = (Math.abs(a.z12 - p.z12) + Math.abs(a.z3 - p.z3) + Math.abs(a.z45 - p.z45)) / 2;
      return Math.max(0, Math.round(100 - mis * 2));
    }
  };

  const Compare = {
    zoneDistFromTimes(zt) {
      if (!zt) return null;
      const t = U.sum(zt);
      return t ? { z12: (zt[0] + zt[1]) / t * 100, z3: zt[2] / t * 100, z45: (zt[3] + zt[4]) / t * 100 } : null;
    },
    sumZones(acts) {
      const zt = [0, 0, 0, 0, 0];
      let any = false;
      acts.forEach(a => { if (a.zoneTimes) { any = true; a.zoneTimes.forEach((t, i) => { zt[i] += t; }); } });
      return any ? zt : null;
    },
    /** Merges same-day activities (e.g. warm-up + main set + cool-down) into one actual. */
    aggregate(acts) {
      const dur = U.sum(acts.map(a => a.duration));
      const withDist = acts.filter(a => a.distanceKm && a.paceSec);
      const km = U.sum(withDist.map(a => a.distanceKm));
      const sport = acts[0].sport;
      const paceUnitKm = sport === 'swim' ? 10 : 1; // swim pace is per 100 m
      return {
        ids: acts.map(a => a.id),
        duration: dur,
        distanceKm: U.sum(acts.map(a => a.distanceKm)) || null,
        distanceEstimated: acts.every(a => a.distanceEstimated),
        load: U.sum(acts.map(a => a.load)),
        ascent: U.sum(acts.map(a => a.ascent)),
        avgHr: U.wmean(acts.map(a => a.avgHr), acts.map(a => a.duration)),
        paceSec: km ? U.sum(withDist.map(a => a.paceSec * a.distanceKm * paceUnitKm)) / (km * paceUnitKm) : null,
        speedKmh: U.wmean(acts.map(a => a.speedKmh), acts.map(a => a.duration)),
        cadence: U.wmean(acts.map(a => a.avgCadence), acts.map(a => a.duration)),
        zoneTimes: this.sumZones(acts),
        recoveryH: Math.max(...acts.map(a => a.recoveryH || 0)),
        aerobicTE: Math.max(...acts.map(a => a.aerobicTE || 0)) || null,
        title: acts.map(a => a.title).join(' + ')
      };
    },
    hrBounds(w, profile) {
      if (w.hrRange) return w.hrRange;
      if (!w.hrZone) return null;
      const z = String(w.hrZone).match(/\d/g);
      if (!z) return null;
      const lo = U.clamp(+z[0], 1, 5), hi = U.clamp(+z[z.length - 1], 1, 5);
      return [profile.zones[lo - 1][0], profile.zones[hi - 1][1]];
    },

    weeks(plan, acts, lm, ref, profile) {
      const cadT = plan.targets.dynamics.cadence;
      return plan.weeks.filter(w => w.start <= ref).map(w => {
        const inProgress = ref < w.end;
        const frac = inProgress ? U.clamp((ref - w.start) / (7 * DAY_MS), 1 / 7, 1) : 1;
        const daysElapsed = Math.max(1, Math.round(frac * 7));
        const wa = acts.filter(a => a.date >= w.start && a.date < w.end);
        const of = s => wa.filter(a => a.sport === s);
        const km = s => U.sum(of(s).map(a => a.distanceKm));
        const runs = of('run').filter(a => a.paceSec && a.distanceKm);
        const runKm = U.sum(runs.map(a => a.distanceKm));
        const cadRuns = of('run').filter(a => a.avgCadence);
        const stateDay = lm.byKey[U.dayKey(new Date(Math.min(w.end.getTime() - 1, ref.getTime())))];
        const activeDays = new Set(wa.map(a => U.dayKey(a.date))).size;
        const zt = this.sumZones(wa);

        const actual = {
          hours: U.sum(wa.map(a => a.duration)) / 3600,
          swimKm: km('swim'), bikeKm: km('bike'), runKm: km('run'),
          longRideKm: Math.max(0, ...of('bike').map(a => a.distanceKm || 0)),
          longRunKm: Math.max(0, ...of('run').map(a => a.distanceKm || 0)),
          load: U.sum(wa.map(a => a.load)),
          elevation: U.sum(wa.filter(a => ['run', 'bike', 'hike'].includes(a.sport)).map(a => a.ascent)),
          runPace: runKm ? U.sum(runs.map(a => a.paceSec * a.distanceKm)) / runKm : null,
          cadence: U.wmean(cadRuns.map(a => a.avgCadence), cadRuns.map(a => a.duration)),
          zoneTimes: zt,
          zoneDist: this.zoneDistFromTimes(zt),
          avgRecovery: U.mean(wa.map(a => a.recoveryH)),
          restDays: Math.max(0, daysElapsed - activeDays),
          acwr: stateDay ? stateDay.acwr : null,
          tsb: stateDay ? stateDay.tsb : null,
          sessions: wa.length
        };
        const sc = v => (v == null ? null : v * frac);
        const planned = {
          hours: sc(w.targetHours), swimKm: sc(w.swimKm), bikeKm: sc(w.bikeKm), runKm: sc(w.runKm),
          longRideKm: w.longRideKm, longRunKm: w.longRunKm,
          load: sc(w.load), elevation: sc(w.elevation),
          runPaceRange: w.runPaceRange,
          cadenceRange: w.cadenceRange || (cadT ? [cadT - 3, cadT + 3] : null),
          zoneDist: w.zoneDist,
          recovery: w.recovery,
          restDays: w.recovery ? Math.round(w.recovery.minRestDays * frac) : null
        };
        const r = w.recovery;
        const scores = {
          hours: Score.ratio(actual.hours, planned.hours),
          swim: Score.ratio(actual.swimKm, planned.swimKm),
          bike: Score.ratio(actual.bikeKm, planned.bikeKm),
          run: Score.ratio(actual.runKm, planned.runKm),
          longRide: inProgress && actual.longRideKm < (w.longRideKm || 0) ? null : Score.atLeast(actual.longRideKm, w.longRideKm),
          longRun: inProgress && actual.longRunKm < (w.longRunKm || 0) ? null : Score.atLeast(actual.longRunKm, w.longRunKm),
          load: Score.ratio(actual.load, planned.load, 0.15),
          elevation: Score.ratio(actual.elevation, planned.elevation, 0.25),
          pace: Score.range(actual.runPace, planned.runPaceRange, 30),
          cadence: Score.range(actual.cadence, planned.cadenceRange, 8),
          zones: Score.dist(actual.zoneDist, planned.zoneDist),
          recovery: r ? U.mean([
            Score.atMost(actual.avgRecovery, r.maxAvgRecoveryHours, 24),
            Score.range(actual.acwr, r.acwrRange, 0.4),
            Score.range(actual.tsb, r.tsbRange, 20),
            planned.restDays != null ? (actual.restDays >= planned.restDays ? 100 : 50) : null
          ]) : null
        };
        const ratios = U.valid([planned.hours ? actual.hours / planned.hours : null, planned.load ? actual.load / planned.load : null]);
        const ratio = ratios.length ? U.mean(ratios) : null;
        let status = ratio == null ? 'n/a' : ratio > 1.15 ? 'over' : ratio < 0.85 ? 'under' : 'on-target';
        if (inProgress && status !== 'over') status = 'in-progress';
        return {
          week: w.week, phase: w.phase, start: w.start, end: w.end, inProgress, frac,
          recoveryWeek: w.recoveryWeek, plan: w, planned, actual, scores, ratio, status,
          score: U.mean(Object.values(scores))
        };
      });
    },

    workouts(plan, acts, ref, profile) {
      const used = new Set();
      const keyOf = (d, s) => `${U.dayKey(d)}|${s}`;
      const groups = {};
      plan.workouts.forEach(w => { const k = keyOf(w.date, w.sport); groups[k] = (groups[k] || 0) + 1; });
      const today = U.dayKey(ref);

      const list = plan.workouts.map(w => {
        const k = keyOf(w.date, w.sport);
        const cands = acts.filter(a => keyOf(a.date, a.sport) === k && !used.has(a.id));
        let matched = [];
        if (cands.length) {
          if (groups[k] === 1) matched = cands;
          else {
            const t = (w.durationMin || 0) * 60;
            matched = [cands.reduce((b, a) => (Math.abs(a.duration - t) < Math.abs(b.duration - t) ? a : b))];
          }
          matched.forEach(a => used.add(a.id));
        }
        const actual = matched.length ? this.aggregate(matched) : null;
        const hrB = this.hrBounds(w, profile);
        let scores = {}, score = null, status;
        if (actual) {
          const paceScale = w.sport === 'swim' ? 8 : 30;
          const plannedZones = w.timeInZones ? this.zoneDistFromTimes(w.timeInZones) : null;
          scores = {
            duration: Score.ratio(actual.duration / 60, w.durationMin),
            distance: actual.distanceEstimated ? null : Score.ratio(actual.distanceKm, w.distanceKm),
            pace: w.sport === 'bike' ? Score.range(actual.speedKmh, w.speedRange, 3) : Score.range(actual.paceSec, w.paceRange, paceScale),
            hr: Score.range(actual.avgHr, hrB, 8),
            zones: Score.dist(this.zoneDistFromTimes(actual.zoneTimes), plannedZones),
            elevation: Score.ratio(actual.ascent, w.elevation, 0.25),
            load: Score.ratio(actual.load, w.load, 0.15),
            cadence: Score.range(actual.cadence, w.cadenceRange, 5),
            recovery: w.recoveryHours ? Score.atMost(actual.recoveryH, w.recoveryHours * 1.25, w.recoveryHours) : null
          };
          score = U.mean(Object.values(scores));
          status = score == null || score >= 80 ? 'completed' : score >= 50 ? 'partial' : 'off-target';
        } else {
          const dk = U.dayKey(w.date);
          status = dk > today ? 'upcoming' : dk === today ? 'today' : 'missed';
        }
        return Object.assign({}, w, { actual, matchedIds: matched.map(a => a.id), hrBounds: hrB, scores, score, status });
      });

      let unplanned = [];
      if (plan.workouts.length) {
        const from = U.startOfDay(plan.workouts[0].date);
        unplanned = acts.filter(a => !used.has(a.id) && a.date >= from && a.date <= ref);
      }
      const byAct = {};
      list.forEach(w => w.matchedIds.forEach(id => { byAct[id] = w; }));
      return { list, unplanned, byAct };
    },

    dynScore(def, v, t) {
      if (v == null || t == null) return null;
      if (def.better === 'higher') return v >= t ? 100 : Math.max(0, Math.round(100 - (t - v) / def.scale * 100));
      if (def.better === 'lower') return v <= t ? 100 : Math.max(0, Math.round(100 - (v - t) / def.scale * 100));
      return Math.max(0, Math.round(100 - Math.max(0, Math.abs(v - t) - 0.5) / def.scale * 100));
    },
    band(def, v) {
      if (v == null) return null;
      const names = ['poor', 'fair', 'average', 'good', 'excellent'];
      if (def.better === 'center') {
        const dev = Math.abs(v - 50);
        return dev < 0.6 ? 'excellent' : dev < 1.3 ? 'good' : dev < 2.2 ? 'average' : dev < 3 ? 'fair' : 'poor';
      }
      if (!def.bands) return null;
      const b = def.bands;
      if (def.better === 'higher') return names[b.filter(x => v > x).length];
      return names[4 - b.filter(x => v >= x).length];
    },
    dynamics(plan, acts, ref, windowDays = 28) {
      const from = U.addDays(ref, -windowDays);
      let runs = acts.filter(a => a.sport === 'run' && a.date > from && a.date <= ref);
      if (!runs.some(r => r.avgCadence)) runs = acts.filter(a => a.sport === 'run');
      const t = plan.targets.dynamics;
      const metrics = Object.entries(CONFIG.dynamics).map(([key, def]) => {
        const rs = runs.filter(r => r[key] != null && r.duration);
        if (!rs.length) return null;
        const value = U.wmean(rs.map(r => r[key]), rs.map(r => r.duration));
        const target = t[def.target] != null ? t[def.target] : (def.better === 'center' ? 50 : null);
        return Object.assign({ key }, def, { value, target, score: this.dynScore(def, value, target), band: this.band(def, value), n: rs.length });
      }).filter(Boolean);
      return { metrics, score: U.mean(metrics.map(m => m.score)) };
    },

    overall(weeks, workouts, dyn) {
      const wavg = key => U.wmean(weeks.map(w => w.scores[key]), weeks.map(w => w.frac));
      const wavgMany = keys => U.wmean(weeks.map(w => U.mean(keys.map(k => w.scores[k]))), weeks.map(w => w.frac));
      const judged = workouts.list.filter(w => !['upcoming', 'today'].includes(w.status));
      const comps = [
        { name: 'Volume (hours)', score: wavg('hours'), weight: 0.20 },
        { name: 'Distance by sport', score: wavgMany(['swim', 'bike', 'run', 'longRide', 'longRun']), weight: 0.15 },
        { name: 'Training load', score: wavg('load'), weight: 0.20 },
        { name: 'Intensity distribution', score: wavg('zones'), weight: 0.15 },
        { name: 'Workout execution', score: judged.length ? U.mean(judged.map(w => (w.actual ? w.score : 0))) : null, weight: 0.15 },
        { name: 'Recovery targets', score: wavg('recovery'), weight: 0.10 },
        { name: 'Running dynamics', score: dyn.score, weight: 0.05 }
      ];
      const valid = comps.filter(c => c.score != null);
      const score = valid.length ? U.wmean(valid.map(c => c.score), valid.map(c => c.weight)) : null;
      return { score, components: comps };
    }
  };

  /* =====================================================================
   * Insights — trends and coaching rules
   * ===================================================================== */
  const TREND_DEFS = [
    { key: 'paceSec', label: 'Run pace', sport: 'run', better: 'lower', eps: 2, fmt: v => `${U.fmtPace(v)} /km`, unit: 's/km' },
    { key: 'avgHr', label: 'Run avg HR', sport: 'run', better: 'neutral', eps: 1, fmt: v => U.fmt(v, 0, ' bpm'), unit: 'bpm' },
    { key: 'ef', label: 'Efficiency factor (m/min/bpm)', sport: 'run', better: 'higher', eps: 0.01, fmt: v => U.fmt(v, 2), unit: '', d: 3 },
    { key: 'pc', label: 'Performance condition', sport: 'run', better: 'higher', eps: 1, fmt: v => U.signed(v, 0), unit: '' },
    { key: 'vo2', label: 'VO2max (est.)', sport: 'run', better: 'higher', eps: 0.3, fmt: v => U.fmt(v, 1), unit: '', d: 1 },
    { key: 'avgCadence', label: 'Run cadence', sport: 'run', better: 'higher', eps: 0.5, fmt: v => U.fmt(v, 0, ' spm'), unit: 'spm', d: 1 },
    { key: 'strideLength', label: 'Stride length', sport: 'run', better: 'higher', eps: 0.01, fmt: v => U.fmt(v, 2, ' m'), unit: 'm', d: 3 },
    { key: 'gct', label: 'Ground contact time', sport: 'run', better: 'lower', eps: 2, fmt: v => U.fmt(v, 0, ' ms'), unit: 'ms', d: 1 },
    { key: 'verticalOscillation', label: 'Vertical oscillation', sport: 'run', better: 'lower', eps: 0.1, fmt: v => U.fmt(v, 1, ' cm'), unit: 'cm', d: 2 },
    { key: 'verticalRatio', label: 'Vertical ratio', sport: 'run', better: 'lower', eps: 0.1, fmt: v => U.fmt(v, 1, ' %'), unit: '%', d: 2 },
    { key: 'paceSec', label: 'Swim pace', sport: 'swim', better: 'lower', eps: 1, fmt: v => `${U.fmtPace(v)} /100m`, unit: 's/100m' },
    { key: 'avgSwolf', label: 'Swim SWOLF', sport: 'swim', better: 'lower', eps: 0.3, fmt: v => U.fmt(v, 0), unit: '', d: 1 },
    { key: 'avgHr', label: 'Bike avg HR', sport: 'bike', better: 'neutral', eps: 1, fmt: v => U.fmt(v, 0, ' bpm'), unit: 'bpm' },
    { key: 'aerobicTE', label: 'Aerobic TE (all)', sport: null, better: 'neutral', eps: 0.1, fmt: v => U.fmt(v, 1), unit: '', d: 2 }
  ];

  const ECONOMY_TIPS = {
    avgCadence: t => `Raise cadence gradually toward ${t || 178} spm (+3–5 % per block): metronome runs, 6–8 × 20 s strides, short hill reps.`,
    strideLength: () => 'Develop stride length via power, not over-striding: hill sprints, bounding, glute/hip-extensor strength and hip-flexor mobility.',
    gct: t => `Reduce ground contact time${t ? ` toward ${t} ms` : ''}: plyometrics (pogo jumps, skipping, line hops) 2×/week and calf/foot strength.`,
    verticalOscillation: t => `Lower vertical oscillation${t ? ` toward ${t} cm` : ''}: A/B-skips, core stability, cue "run forward, not up".`,
    verticalRatio: t => `Improve vertical ratio${t ? ` toward ${t} %` : ''}: combine cadence work with reduced bounce; strides at race pace focusing on smooth hips.`,
    gctBalance: () => 'Ground-contact asymmetry detected: add single-leg strength (split squats, step-ups, single-leg RDL) and monitor for niggles.'
  };

  const Insights = {
    trends(acts, ref, windowDays) {
      const from = windowDays ? U.addDays(ref, -windowDays) : new Date(0);
      return TREND_DEFS.map(def => {
        const pts = acts.filter(a => (!def.sport || a.sport === def.sport) && a.date > from && a.date <= ref && a[def.key] != null &&
          !(def.sport === 'run' && def.key === 'paceSec' && a.duration < 600))
          .map(a => ({ x: (a.date - ref) / DAY_MS, y: a[def.key], a }));
        const reg = U.linReg(pts);
        if (!reg) return null;
        const perWeek = reg.slope * 7;
        const recent = U.mean(pts.slice(-3).map(p => p.y));
        let dir = 'stable';
        if (Math.abs(perWeek) >= def.eps) dir = perWeek > 0 ? 'up' : 'down';
        let quality = 'neutral';
        if (dir !== 'stable' && def.better !== 'neutral') {
          quality = (def.better === 'higher') === (dir === 'up') ? 'good' : 'bad';
        }
        return Object.assign({}, def, { perWeek, mean: reg.mean, recent, n: reg.n, r2: reg.r2, dir, quality, series: pts });
      }).filter(Boolean);
    },

    generate(R) {
      const out = { alerts: [], strengths: [], weaknesses: [], recommendations: [] };
      const add = (list, cat, text) => out[list].push({ cat, text });
      const { weeks, workouts, readinessNow, lastDay, dyn, trends, acts, profile, plan, ref, status } = R;
      const tr = (key, sport) => trends.find(t => t.key === key && t.sport === sport);
      const runs = acts.filter(a => a.sport === 'run' && a.date <= ref);
      const recent = acts.filter(a => a.date > U.addDays(ref, -28) && a.date <= ref);
      const pct = v => `${Math.round(v * 100)} %`;

      // --- Readiness & load safety
      if (readinessNow) {
        const rl = Readiness.label(readinessNow.readiness);
        add('recommendations', 'Next session', `Readiness ${Math.round(readinessNow.readiness)}/100 (${rl.label}): ${rl.advice}`);
        if (readinessNow.risk >= 60) add('alerts', 'Overtraining', `Overtraining risk is high (${Math.round(readinessNow.risk)}/100). Reduce volume 30–40 % for 3–5 days.`);
      }
      if (lastDay) {
        if (lastDay.acwr != null) {
          if (lastDay.acwr > 1.5) add('alerts', 'Load spike', `Acute:chronic workload ratio ${lastDay.acwr.toFixed(2)} (> 1.5) — injury risk zone. Cap this week's load.`);
          else if (lastDay.acwr > 1.3) add('weaknesses', 'Load ramp', `ACWR ${lastDay.acwr.toFixed(2)} is above the 0.8–1.3 sweet spot; load is ramping quickly.`);
          else if (lastDay.acwr < 0.8) add('weaknesses', 'Undertraining', `ACWR ${lastDay.acwr.toFixed(2)} (< 0.8): recent load well below your usual — fitness may stagnate.`);
          else add('strengths', 'Load management', `ACWR ${lastDay.acwr.toFixed(2)} sits in the 0.8–1.3 sweet spot — progression is well controlled.`);
        }
        if (lastDay.tsb < -30) add('alerts', 'Fatigue', `Form (TSB) is ${lastDay.tsb.toFixed(0)} — deep fatigue. Schedule recovery before the next key session.`);
        else if (lastDay.tsb > 15 && !weeks.some(w => w.inProgress && w.plan.raceWeek)) add('weaknesses', 'Freshness', `Form (TSB) +${lastDay.tsb.toFixed(0)}: very fresh, training stimulus may be insufficient.`);
        if (lastDay.monotony != null && lastDay.monotony > 2) {
          add('weaknesses', 'Monotony', `Training monotony ${lastDay.monotony.toFixed(1)} (> 2.0): days are too similar.`);
          add('recommendations', 'Variation', 'Alternate hard and easy days and include at least one full rest or very easy day per week to reduce monotony.');
        }
        if (lastDay.recoveryRemaining > 24) add('recommendations', 'Recovery', `Estimated ${Math.round(lastDay.recoveryRemaining)} h of recovery remaining — keep the next 24 h easy.`);
      }
      if (status && status.cls === 'bad') add('alerts', 'Training status', `${status.label}: ${status.text}`);

      // --- Plan compliance (weekly)
      const full = weeks.filter(w => !w.inProgress);
      full.forEach(w => {
        if (w.status === 'over') add('weaknesses', 'Volume', `Week ${w.week}: ${pct(w.ratio)} of planned volume/load — exceeding the plan raises fatigue.`);
        if (w.status === 'under') add('weaknesses', 'Volume', `Week ${w.week}: only ${pct(w.ratio)} of planned volume/load.`);
        if (w.plan.longRunKm && w.actual.longRunKm < w.plan.longRunKm * 0.9) {
          add('weaknesses', 'Long run', `Week ${w.week}: long run ${w.actual.longRunKm.toFixed(1)} km vs ${w.plan.longRunKm} km planned.`);
        }
        if (w.plan.longRideKm && w.actual.longRideKm < w.plan.longRideKm * 0.9) {
          add('weaknesses', 'Long ride', `Week ${w.week}: longest ride ${w.actual.longRideKm.toFixed(0)} km vs ${w.plan.longRideKm} km planned.`);
        } else if (w.plan.longRideKm && w.actual.longRideKm > w.plan.longRideKm * 1.2) {
          add('weaknesses', 'Long ride', `Week ${w.week}: longest ride ${w.actual.longRideKm.toFixed(0)} km exceeded the planned ${w.plan.longRideKm} km by ${pct(w.actual.longRideKm / w.plan.longRideKm - 1)}.`);
        }
      });
      if (full.length && full.every(w => w.status === 'on-target')) add('strengths', 'Consistency', 'Every completed week landed within ±15 % of the planned volume/load.');
      if (weeks.length) {
        ['swim', 'bike', 'run'].forEach(s => {
          const a = U.sum(weeks.map(w => w.actual[s + 'Km'])), p = U.sum(weeks.map(w => w.planned[s + 'Km']));
          if (!p) return;
          const r = a / p, lbl = CONFIG.sportLabels[s];
          if (r < 0.8) {
            add('weaknesses', `${lbl} volume`, `${lbl} distance is ${pct(r)} of plan (${a.toFixed(1)} / ${p.toFixed(1)} km).`);
            add('recommendations', `${lbl} volume`, `Prioritise ${lbl.toLowerCase()} sessions: reach ≥ 90 % of the planned ${lbl.toLowerCase()} km before adding extra volume elsewhere.`);
          } else if (r > 1.2) add('weaknesses', `${lbl} volume`, `${lbl} distance is ${pct(r)} of plan — over-delivery in one discipline can compromise the others.`);
          else add('strengths', `${lbl} volume`, `${lbl} distance on target (${pct(r)} of plan).`);
        });
      }

      // --- Intensity distribution
      const zA = Compare.zoneDistFromTimes(Compare.sumZones(recent));
      const plannedZ = weeks.map(w => w.planned.zoneDist).filter(Boolean);
      const zP = plannedZ.length ? { z12: U.mean(plannedZ.map(z => z.z12)), z3: U.mean(plannedZ.map(z => z.z3)), z45: U.mean(plannedZ.map(z => z.z45)) } : null;
      if (zA && zP) {
        if (zA.z12 < zP.z12 - 10) {
          add('weaknesses', 'Intensity', `Only ${zA.z12.toFixed(0)} % of time in Z1–Z2 vs ${zP.z12.toFixed(0)} % planned — too much moderate "grey-zone" intensity.`);
          add('recommendations', 'Intensity', `Slow easy sessions down: keep HR below the Z2 ceiling (${profile.zones[1][1]} bpm). Easy should feel conversational.`);
        } else add('strengths', 'Intensity', `Intensity distribution close to plan (${zA.z12.toFixed(0)} % Z1–Z2 vs ${zP.z12.toFixed(0)} %).`);
        if (zA.z45 < zP.z45 - 4) add('recommendations', 'Intensity', 'High-intensity time is below plan: add one structured VO2max/threshold session (e.g. 5 × 4 min Z4–Z5) per week.');
        if (zA.z45 > zP.z45 + 8) add('weaknesses', 'Intensity', `High-intensity time (${zA.z45.toFixed(0)} %) well above plan (${zP.z45.toFixed(0)} %).`);
      }

      // --- Workouts
      if (workouts.list.length) {
        const judged = workouts.list.filter(w => !['upcoming', 'today'].includes(w.status));
        const missed = judged.filter(w => w.status === 'missed');
        const done = judged.filter(w => w.actual);
        if (judged.length) {
          const rate = done.length / judged.length;
          if (rate >= 0.85) add('strengths', 'Adherence', `${pct(rate)} of planned workouts completed.`);
          else add('weaknesses', 'Adherence', `${pct(rate)} of planned workouts completed (${missed.length} missed).`);
        }
        const missedKey = missed.filter(w => w.key);
        if (missedKey.length) {
          add('alerts', 'Key sessions', `Missed key session(s): ${missedKey.map(w => `${U.fmtDate(w.date)} ${w.title}`).join(', ')}.`);
          add('recommendations', 'Key sessions', 'Reschedule missed key sessions within the next 3–4 days if readiness allows; drop junk volume instead.');
        }
        const bySport = {};
        missed.forEach(w => { bySport[w.sport] = (bySport[w.sport] || 0) + 1; });
        Object.entries(bySport).forEach(([s, n]) => { if (n >= 2) add('weaknesses', 'Missed sessions', `${n} planned ${CONFIG.sportLabels[s].toLowerCase()} sessions missed.`); });
        const offPace = done.filter(w => w.scores.pace != null && w.scores.pace < 70);
        if (offPace.length) add('weaknesses', 'Pacing vs plan', `${offPace.length} workout(s) outside the planned pace/speed range.`);
        const hrHigh = done.filter(w => w.hrBounds && w.actual.avgHr > w.hrBounds[1] + 3);
        if (hrHigh.length) add('weaknesses', 'HR discipline', `${hrHigh.length} workout(s) averaged above the planned HR zone.`);
        if (workouts.unplanned.length) {
          const un = workouts.unplanned.filter(a => a.sport !== 'strength');
          if (un.length) add('weaknesses', 'Unplanned', `${un.length} unplanned endurance session(s) added (${U.fmt(U.sum(un.map(a => a.load)), 0)} load).`);
        }
      }

      // --- HR efficiency / aerobic development
      const ef = tr('ef', 'run');
      if (ef && ef.dir !== 'stable') {
        if (ef.quality === 'good') add('strengths', 'Aerobic efficiency', `Running efficiency factor improving ${U.signed(ef.perWeek / ef.mean * 100, 1)} %/week (more speed per heartbeat).`);
        else add('weaknesses', 'Aerobic efficiency', `Running efficiency factor declining ${U.signed(ef.perWeek / ef.mean * 100, 1)} %/week — fatigue or too much intensity.`);
      }
      const z2hi = profile.zones[1][1];
      const steadyRuns = runs.filter(a => a.date > U.addDays(ref, -28) && a.duration >= 1200 && a.avgHr);
      if (steadyRuns.length >= 2) {
        const aboveZ2 = steadyRuns.filter(a => a.avgHr > z2hi).length / steadyRuns.length;
        if (aboveZ2 > 0.6) {
          add('weaknesses', 'Aerobic base', `${pct(aboveZ2)} of runs ≥ 20 min averaged above Z2 (${z2hi} bpm).`);
          add('recommendations', 'Aerobic base', `Make ~80 % of runs truly easy (HR ≤ ${z2hi} bpm), even if pace must slow 30–45 s/km initially.`);
        }
      }
      const te = recent.map(a => a.aerobicTE).filter(v => v != null);
      if (te.length) {
        const hi = te.filter(v => v >= 4).length / te.length, imp = te.filter(v => v >= 3).length / te.length;
        if (hi > 0.3) add('weaknesses', 'Training effect', `${pct(hi)} of sessions had aerobic TE ≥ 4.0 — too many hard days.`);
        if (imp >= 0.25 && hi <= 0.3) add('strengths', 'Training effect', `${pct(imp)} of sessions produce an improving aerobic stimulus (TE ≥ 3.0).`);
        if (imp < 0.15) add('recommendations', 'Training effect', 'Few sessions reach TE ≥ 3.0: make 2 sessions/week purposeful (tempo, long run/ride).');
      }
      if (!acts.some(a => a.anaerobicTE != null)) add('recommendations', 'Data', 'Anaerobic TE is not in this export — enable the "Anaerobic TE" column in Garmin Connect to track anaerobic development.');

      // --- Pacing consistency
      const easyRuns = runs.filter(a => a.date > U.addDays(ref, -42) && a.duration >= 1200 && a.paceSec && a.IF < 0.9);
      if (easyRuns.length >= 3) {
        const cv = U.sd(easyRuns.map(a => a.paceSec)) / U.mean(easyRuns.map(a => a.paceSec));
        if (cv < 0.05) add('strengths', 'Pacing', `Steady-run pacing very consistent between sessions (CV ${(cv * 100).toFixed(1)} %).`);
        else if (cv > 0.1) add('weaknesses', 'Pacing', `Steady-run pace varies a lot between sessions (CV ${(cv * 100).toFixed(1)} %).`);
      }

      // --- Running economy
      dyn.metrics.forEach(m => {
        if (m.score == null) return;
        const val = `${m.value.toFixed(m.decimals)} ${m.unit}`;
        const tgt = m.target != null ? ` (target ${m.target} ${m.unit})` : '';
        if (m.score >= 90) add('strengths', 'Running economy', `${m.label} ${val}${tgt} — ${m.band || 'on target'}.`);
        else if (m.score < 75) {
          add('weaknesses', 'Running economy', `${m.label} ${val}${tgt} — ${m.band || 'off target'}.`);
          add('recommendations', 'Running economy', ECONOMY_TIPS[m.key](m.target));
        }
      });

      // --- Targets
      const vo2 = R.vo2Current;
      const vo2T = Plan.targetAt(plan.targets.vo2max, ref);
      if (vo2 != null && vo2T != null) {
        if (vo2 >= vo2T) add('strengths', 'VO2max', `Estimated VO2max ${vo2.toFixed(1)} meets the current target (${vo2T.toFixed(1)}).`);
        else add('weaknesses', 'VO2max', `Estimated VO2max ${vo2.toFixed(1)} below the current target (${vo2T.toFixed(1)}).`);
      }
      const swims = acts.filter(a => a.sport === 'swim' && a.paceSec && a.date > U.addDays(ref, -28));
      const cssT = Plan.targetAt(plan.targets.css, ref);
      if (swims.length && cssT) {
        const p = U.mean(swims.map(a => a.paceSec));
        if (p <= cssT) add('strengths', 'Swim', `Average swim pace ${U.fmtPace(p)}/100m is at or faster than the CSS target ${U.fmtPace(cssT)}.`);
        else add('weaknesses', 'Swim', `Average swim pace ${U.fmtPace(p)}/100m slower than the CSS target ${U.fmtPace(cssT)}.`);
      }
      const sw = tr('avgSwolf', 'swim');
      if (sw && sw.quality === 'good') add('strengths', 'Swim technique', `SWOLF improving (${U.signed(sw.perWeek, 1)}/week).`);
      if (sw && sw.quality === 'bad') add('weaknesses', 'Swim technique', `SWOLF worsening (${U.signed(sw.perWeek, 1)}/week) — add drill sets.`);

      // --- Strength consistency
      const str = recent.filter(a => a.sport === 'strength').length;
      if (str >= 6) add('strengths', 'Strength', `${str} strength sessions in 28 days — good injury-prevention routine.`);
      else if (str < 3) add('recommendations', 'Strength', 'Add 2 strength sessions/week (hip, glute, calf, core) to support load tolerance.');

      // --- Data quality
      const noHr = recent.filter(a => !a.avgHr && ['swim', 'run', 'bike'].includes(a.sport));
      if (noHr.length) add('recommendations', 'Data', `${noHr.length} recent endurance session(s) without HR — load was estimated. Wear the HR strap (e.g. HRM-Swim/Pro) for accurate load.`);
      if (acts.some(a => a.distanceEstimated)) add('recommendations', 'Data', 'Indoor rides have no distance: pair a speed sensor or smart trainer for accurate bike volume.');
      if (!acts.some(a => a.avgPower)) add('recommendations', 'Data', 'No power data: a power meter / smart trainer would enable FTP tracking against the plan targets.');

      return out;
    },

    /** Narrative analysis blocks for the Insights tab. */
    sections(R) {
      const { acts, ref, profile, trends, dyn, lastDay } = R;
      const recent = acts.filter(a => a.date > U.addDays(ref, -28) && a.date <= ref);
      const runs = recent.filter(a => a.sport === 'run');
      const zt = Compare.sumZones(recent);
      const zd = Compare.zoneDistFromTimes(zt);
      const t = k => trends.find(x => x.key === k && x.sport === 'run');
      const te = recent.map(a => a.aerobicTE).filter(v => v != null);
      const teBins = ['Recovery', 'Maintaining', 'Improving', 'Highly improving', 'Overreaching'].map(l => `${l}: ${recent.filter(a => a.teLabel === l).length}`);
      const easy = runs.filter(a => a.duration >= 1200 && a.paceSec);
      const varAvg = U.mean(runs.map(a => a.paceVariability));
      return [
        {
          title: 'Heart-rate efficiency', items: [
            `Average run HR (28 d): ${U.fmt(U.mean(runs.map(a => a.avgHr)), 0, ' bpm')} at ${U.fmtPace(U.mean(runs.map(a => a.paceSec)))} /km.`,
            t('ef') ? `Efficiency factor trend: ${U.signed(t('ef').perWeek, 3)} per week (${t('ef').dir}).` : 'Not enough runs to compute an efficiency-factor trend.',
            zd ? `Estimated time in zones: Z1–Z2 ${zd.z12.toFixed(0)} %, Z3 ${zd.z3.toFixed(0)} %, Z4–Z5 ${zd.z45.toFixed(0)} %.` : 'No HR zone data.',
            `HR zones used: ${profile.zones.map((z, i) => `Z${i + 1} ${z[0]}–${z[1]}`).join(' · ')} (max HR ${profile.maxHr}, ${profile.maxHrSource}).`
          ]
        },
        {
          title: 'Aerobic & anaerobic development', items: [
            `Fitness (CTL) ${U.fmt(lastDay && lastDay.ctl, 1)}, fatigue (ATL) ${U.fmt(lastDay && lastDay.atl, 1)}, form (TSB) ${U.signed(lastDay && lastDay.tsb, 1)}.`,
            te.length ? `Mean aerobic TE ${U.mean(te).toFixed(1)} over ${te.length} sessions — ${teBins.join(', ')}.` : 'No Training Effect data.',
            acts.some(a => a.anaerobicTE != null)
              ? `Mean anaerobic TE ${U.fmt(U.mean(recent.map(a => a.anaerobicTE)), 1)}.`
              : `Anaerobic stimulus inferred from Z4–Z5 time: ${zd ? zd.z45.toFixed(0) + ' %' : '—'} of training time.`,
            t('vo2') ? `Estimated VO2max trend: ${U.signed(t('vo2').perWeek, 2)} per week.` : 'VO2max trend needs ≥ 3 qualifying runs (≥ 15 min with HR).'
          ]
        },
        {
          title: 'Pacing consistency', items: [
            easy.length >= 2 ? `Between-session pace CV (runs ≥ 20 min): ${(U.sd(easy.map(a => a.paceSec)) / U.mean(easy.map(a => a.paceSec)) * 100).toFixed(1)} %.` : 'Not enough runs ≥ 20 min.',
            varAvg != null ? `Within-session variability (avg vs best pace): ${(varAvg * 100).toFixed(0)} % — ${varAvg > 0.2 ? 'surges/interval content present' : 'steady execution'}.` : 'No best-pace data.',
            t('paceSec') ? `Run pace trend: ${U.signed(t('paceSec').perWeek, 1)} s/km per week (${t('paceSec').quality === 'good' ? 'getting faster' : t('paceSec').quality === 'bad' ? 'getting slower' : 'stable'}).` : 'No pace trend available.'
          ]
        },
        {
          title: 'Running economy', items: dyn.metrics.length
            ? dyn.metrics.map(m => `${m.label}: ${m.value.toFixed(m.decimals)} ${m.unit}${m.target != null ? ` vs target ${m.target}` : ''} — ${m.band || 'n/a'}${m.score != null ? ` (score ${m.score})` : ''}.`)
            : ['No running dynamics in the export (requires HRM-Pro/HRM-Run or compatible watch).']
        }
      ];
    }
  };

  /* =====================================================================
   * Engine — orchestration
   * ===================================================================== */
  const Engine = {
    /** Uses "now" if data is recent (≤ 14 days old), else the last activity day. */
    referenceDate(acts, now = new Date()) {
      if (!acts.length) return now;
      const last = acts[acts.length - 1].end || acts[acts.length - 1].date;
      if (now >= last && now - last <= 14 * DAY_MS) return now;
      return U.endOfDay(last);
    },
    analyze(csvText, planJson, opts = {}) {
      const parsed = Garmin.parse(csvText);
      const acts = parsed.activities;
      if (!acts.length) throw new Error('No valid activities found in the CSV.');
      const plan = planJson ? Plan.normalize(planJson) : Plan.empty();
      const profile = Plan.resolveProfile(plan, acts);
      const enrichInfo = Metrics.enrich(acts, profile);
      const ref = opts.refDate || this.referenceDate(acts, opts.now);
      const pastActs = acts.filter(a => a.date <= ref);
      const load = LoadModel.build(pastActs, ref);
      const lastDay = load.days[load.days.length - 1] || null;

      const ctx = {
        plannedWeeklyLoad: d => {
          const ws = plan.weeks.filter(w => w.load);
          if (!ws.length) return null;
          const w = Plan.weekFor(plan, d) || (d < ws[0].start ? ws[0] : ws[ws.length - 1]);
          return w.load || null;
        },
        recentPC: d => U.mean(pastActs.filter(a => a.pc != null && a.date <= U.endOfDay(d) && a.date > U.addDays(d, -10)).map(a => a.pc))
      };
      const readinessSeries = load.days.length ? Readiness.series(load, ctx, 56) : [];
      const readinessNow = readinessSeries[readinessSeries.length - 1] || null;

      const weeks = plan.hasPlan ? Compare.weeks(plan, pastActs, load, ref, profile) : [];
      const workouts = plan.hasPlan ? Compare.workouts(plan, pastActs, ref, profile) : { list: [], unplanned: [], byAct: {} };
      const dyn = Compare.dynamics(plan, pastActs, ref);
      const compliance = plan.hasPlan ? Compare.overall(weeks, workouts, dyn) : { score: null, components: [] };
      const trends = Insights.trends(pastActs, ref, 42);
      const efTrend = trends.find(t => t.key === 'ef');
      const status = lastDay ? LoadModel.status(load, lastDay.index, efTrend ? efTrend.perWeek : null) : null;
      const vo2Acts = pastActs.filter(a => a.vo2Smooth != null);
      const vo2Current = vo2Acts.length ? vo2Acts[vo2Acts.length - 1].vo2Smooth : null;
      const active28 = new Set(pastActs.filter(a => a.date > U.addDays(ref, -28)).map(a => U.dayKey(a.date))).size;
      const consistency = U.clamp(active28 / 24 * 100, 0, 100);

      const R = {
        parsed, acts: pastActs, allActs: acts, plan, profile, ref, load, lastDay, enrichInfo,
        readinessSeries, readinessNow, weeks, workouts, dyn, compliance, trends, status,
        vo2Current, vo2Target: Plan.targetAt(plan.targets.vo2max, ref), consistency
      };
      R.insights = Insights.generate(R);
      R.sections = Insights.sections(R);
      return R;
    }
  };

  /* =====================================================================
   * Charts — Chart.js helpers
   * ===================================================================== */
  const alpha = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  const Charts = {
    registry: {},
    setup() {
      const C = global.Chart;
      C.defaults.color = '#94a3b8';
      C.defaults.borderColor = 'rgba(148,163,184,0.12)';
      C.defaults.font.family = "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif";
      C.defaults.plugins.legend.labels.boxWidth = 12;
      C.defaults.plugins.legend.labels.boxHeight = 12;
      C.defaults.plugins.tooltip.backgroundColor = 'rgba(15,23,42,0.95)';
      C.defaults.plugins.tooltip.borderColor = 'rgba(148,163,184,0.25)';
      C.defaults.plugins.tooltip.borderWidth = 1;
      C.defaults.maintainAspectRatio = false;
      C.defaults.elements.line.tension = 0.3;
    },
    make(id, config) {
      const el = document.getElementById(id);
      if (!el) return null;
      const box = el.parentElement;
      box.classList.remove('is-empty');
      if (this.registry[id]) this.registry[id].destroy();
      this.registry[id] = new global.Chart(el, config);
      return this.registry[id];
    },
    empty(id, msg = 'No data available') {
      const el = document.getElementById(id);
      if (!el) return;
      if (this.registry[id]) { this.registry[id].destroy(); delete this.registry[id]; }
      el.parentElement.classList.add('is-empty');
      el.parentElement.dataset.empty = msg;
    },
    resizeAll() { Object.values(this.registry).forEach(c => c.resize()); },
    paceAxis(extra = {}) {
      return Object.assign({ reverse: true, ticks: { callback: v => U.fmtPace(v) } }, extra);
    },
    gauge(id, value, invert = false) {
      const v = value == null ? 0 : U.clamp(value, 0, 100);
      const col = UI.scoreColor(invert ? 100 - v : v);
      this.make(id, {
        type: 'doughnut',
        data: { datasets: [{ data: [v, 100 - v], backgroundColor: [col, 'rgba(148,163,184,0.12)'], borderWidth: 0, circumference: 180, rotation: -90 }] },
        options: { cutout: '78%', plugins: { legend: { display: false }, tooltip: { enabled: false } }, events: [] }
      });
      return col;
    }
  };

  /* =====================================================================
   * UI — rendering and events
   * ===================================================================== */
  const $ = id => document.getElementById(id);

  /* =====================================================================
   * Help — Athlete Knowledge Center: tooltips, modals, smart links, guide.
   * All content comes from window.METRICS_REFERENCE (metrics_reference.js).
   * ===================================================================== */
  const LEVELS = ['poor', 'average', 'good', 'excellent'];
  const DYN_HELP = { avgCadence: 'cadence', strideLength: 'stride_length', gct: 'gct', verticalOscillation: 'vertical_oscillation', verticalRatio: 'vertical_ratio', gctBalance: 'gct_balance' };

  const Help = {
    ref: { metrics: [], charts: {}, ui_help: {}, categories: [] },
    byId: {},
    aliasIndex: {},
    re: null,
    values: {},
    stack: [],
    current: null,
    guide: { q: '', cat: 'all', view: 'all' },

    init() {
      if (global.METRICS_REFERENCE) this.ref = Object.assign(this.ref, global.METRICS_REFERENCE);
      this.ref.metrics.forEach(m => { this.byId[m.id] = m; });
      this.buildAliases();
      document.body.insertAdjacentHTML('beforeend', `
        <div id="helpTip" class="help-tip" role="tooltip" hidden></div>
        <div id="helpModal" class="modal" hidden>
          <div class="modal-backdrop" data-close></div>
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
            <div class="modal-bar">
              <button type="button" class="btn ghost" id="helpBack" hidden>← Back</button>
              <button type="button" class="modal-close" data-close aria-label="Close">×</button>
            </div>
            <div id="helpBody" class="modal-body"></div>
          </div>
        </div>`);
      this.bindEvents();
    },

    /** One regex over all names/aliases; short all-caps aliases (IF, HR, CSS) match case-sensitively. */
    buildAliases() {
      this.ref.metrics.forEach(m => {
        const acr = m.acronym && (m.acronym.match(/[A-Z]/g) || []).length >= 2 ? [m.acronym] : [];
        [m.full_name, ...acr, ...(m.aliases || [])].forEach(a => {
          if (!a) return;
          const k = String(a).toLowerCase();
          if (!this.aliasIndex[k]) this.aliasIndex[k] = { id: m.id, cs: /^[A-Z0-9₂]{1,5}$/.test(a) ? a : null };
        });
      });
      const keys = Object.keys(this.aliasIndex).sort((x, y) => y.length - x.length);
      if (!keys.length) return;
      const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      this.re = new RegExp(`(?<![\\p{L}\\p{N}_])(${keys.map(escRe).join('|')})(?![\\p{L}\\p{N}_])`, 'giu');
    },

    bindEvents() {
      document.addEventListener('click', e => {
        const t = e.target.closest('[data-help], [data-chart-help]');
        if (t) {
          e.preventDefault();
          this.hideTip(true);
          if (t.dataset.help) this.open(t.dataset.help); else this.openChart(t.dataset.chartHelp);
          return;
        }
        if (e.target.closest('[data-close]')) this.close();
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') { this.hideTip(true); this.close(); } });
      $('helpBack').addEventListener('click', () => this.back());
      document.addEventListener('mouseover', e => {
        const t = e.target.closest('.info-icon, .term');
        if (t) this.showTip(t);
        else if (e.target.closest('#helpTip')) clearTimeout(this.tipTimer);
        else if (!$('helpTip').hidden) this.hideTip();
      });
      document.addEventListener('focusin', e => {
        const t = e.target.closest('.info-icon, .term');
        if (t) this.showTip(t);
      });
    },

    /** Escapes text and turns known metric names into clickable links (first occurrence per metric). */
    linkify(text, exclude) {
      const safe = U.esc(text);
      if (!this.re) return safe;
      const used = new Set(exclude ? [exclude] : []);
      return safe.replace(this.re, m => {
        const hit = this.aliasIndex[m.toLowerCase()];
        if (!hit || (hit.cs && m !== hit.cs) || used.has(hit.id)) return m;
        used.add(hit.id);
        return `<a href="#" class="term" data-help="${hit.id}">${m}</a>`;
      });
    },
    icon(id) {
      const m = this.byId[id];
      return m ? `<button type="button" class="info-icon" data-help="${id}" aria-label="What is ${U.esc(m.full_name)}?">ⓘ</button>` : '';
    },
    /** Adds ⓘ to static [data-help-icon] elements and chart titles (detected from their canvas). */
    decorate(root = document) {
      root.querySelectorAll('[data-help-icon]').forEach(el => {
        if (el.querySelector('.info-icon')) return;
        el.insertAdjacentHTML('beforeend', ` ${this.icon(el.dataset.helpIcon)}`);
      });
      root.querySelectorAll('canvas[id^="ch-"], canvas[id^="g-"]').forEach(cv => {
        const card = cv.closest('.card');
        const head = card && card.querySelector('h3, h4');
        if (!head || head.dataset.helpDone) return;
        head.dataset.helpDone = '1';
        const id = cv.id, metric = this.ref.ui_help[id];
        if (this.ref.charts[id]) {
          head.insertAdjacentHTML('beforeend', ` <button type="button" class="info-icon" data-chart-help="${id}" aria-label="About this chart">ⓘ</button><a href="#" class="what-link" data-chart-help="${id}">What am I looking at?</a>`);
        } else if (metric && this.byId[metric]) {
          head.insertAdjacentHTML('beforeend', ` ${this.icon(metric)}<a href="#" class="what-link" data-help="${metric}">Learn more</a>`);
        }
      });
    },

    setValues(values) { this.values = values || {}; },
    assess(m, v) {
      const a = m.assessment;
      if (!a || v == null || !isFinite(v)) return null;
      if (a.better === 'higher') return LEVELS[a.bands.filter(b => v >= b).length];
      if (a.better === 'lower') return LEVELS[3 - a.bands.filter(b => v > b).length];
      if (a.better === 'center') { const d = Math.abs(v - a.center); return LEVELS[3 - a.bands.filter(b => d > b).length]; }
      if (a.better === 'range') {
        for (const lvl of ['excellent', 'good', 'average']) {
          const r = a.ranges[lvl];
          if (r && v >= r[0] && v <= r[1]) return lvl;
        }
        return 'poor';
      }
      return null;
    },

    /* ---------- tooltip ---------- */
    showTip(t) {
      clearTimeout(this.tipTimer);
      const id = t.dataset.help, cid = t.dataset.chartHelp;
      let title, text, link, extra = '';
      if (id && this.byId[id]) {
        const m = this.byId[id];
        title = m.full_name + (m.acronym && m.acronym !== m.full_name ? ` (${m.acronym})` : '');
        text = m.definition;
        link = `<a href="#" data-help="${id}">Learn more →</a>`;
        const v = this.values[id];
        if (v) {
          const lvl = this.assess(m, v.value);
          extra = `<p class="tip-val">Your value: <b>${U.esc(v.display)}</b>${lvl ? ` <span class="lvl-tag lvl-${lvl}">${lvl}</span>` : ''}</p>`;
        }
      } else if (cid && this.ref.charts[cid]) {
        const c = this.ref.charts[cid];
        title = c.title; text = c.represents;
        link = `<a href="#" data-chart-help="${cid}">What am I looking at? →</a>`;
      } else return;
      const tip = $('helpTip');
      tip.innerHTML = `<b>${U.esc(title)}</b><p>${U.esc(text)}</p>${extra}${link}`;
      tip.hidden = false;
      const r = t.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      const left = Math.min(global.innerWidth - tw - 8, Math.max(8, r.left + r.width / 2 - tw / 2));
      let top = r.bottom + 8;
      if (top + th > global.innerHeight - 8) top = Math.max(8, r.top - th - 8);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    },
    hideTip(now) {
      clearTimeout(this.tipTimer);
      const hide = () => { $('helpTip').hidden = true; };
      if (now) hide(); else this.tipTimer = setTimeout(hide, 300);
    },

    /* ---------- modal ---------- */
    open(id, push = true) {
      const m = this.byId[id];
      if (!m) return;
      this.beforeShow(push);
      this.current = { kind: 'metric', id };
      $('helpBody').innerHTML = this.metricHtml(m);
      this.show();
    },
    openChart(id, push = true) {
      const c = this.ref.charts[id];
      if (!c) return;
      this.beforeShow(push);
      this.current = { kind: 'chart', id };
      $('helpBody').innerHTML = this.chartHtml(c);
      this.show();
    },
    beforeShow(push) {
      const modal = $('helpModal');
      if (modal.hidden) { this.stack = []; this.lastFocus = document.activeElement; }
      else if (push && this.current) this.stack.push(this.current);
    },
    show() {
      const modal = $('helpModal');
      modal.hidden = false;
      $('helpBack').hidden = !this.stack.length;
      document.body.classList.add('modal-open');
      modal.querySelector('.modal-dialog').scrollTop = 0;
      modal.querySelector('.modal-close').focus();
    },
    close() {
      const modal = $('helpModal');
      if (!modal || modal.hidden) return;
      modal.hidden = true;
      this.stack = [];
      this.current = null;
      document.body.classList.remove('modal-open');
      if (this.lastFocus && this.lastFocus.focus) this.lastFocus.focus();
    },
    back() {
      const prev = this.stack.pop();
      if (!prev) return;
      if (prev.kind === 'metric') this.open(prev.id, false); else this.openChart(prev.id, false);
    },
    relatedHtml(ids) {
      const r = (ids || []).filter(id => this.byId[id]);
      return r.length ? `<section class="help-sec"><h4>Related</h4><div class="chips">${r.map(id => `<a href="#" class="chip" data-help="${id}">${U.esc(this.byId[id].full_name)}</a>`).join('')}</div></section>` : '';
    },
    metricHtml(m) {
      const L = t => this.linkify(t, m.id);
      const p = t => (t ? `<p>${L(t)}</p>` : '');
      const sec = (title, body, cls = '') => (body ? `<section class="help-sec ${cls}"><h4>${title}</h4>${body}</section>` : '');
      const v = this.values[m.id];
      const level = v ? this.assess(m, v.value) : null;
      const interp = m.interpretation ? `<div class="interp">${LEVELS.map(l => `
        <div class="lvl lvl-${l} ${level === l ? 'is-you' : ''}"><b>${l}${level === l ? ' · you' : ''}</b><span>${L(m.interpretation[l] || '—')}</span></div>`).join('')}</div>` : '';
      const tips = m.tips_to_improve && m.tips_to_improve.length ? `<ul>${m.tips_to_improve.map(t => `<li>${L(t)}</li>`).join('')}</ul>` : '';
      const list = arr => (arr && arr.length ? `<ul>${arr.map(t => `<li>${L(t)}</li>`).join('')}</ul>` : '');
      const objs = this.ref.objectives || {};
      const contrib = (m.contributes_to || []).filter(k => objs[k]).map(k => `<a href="#" class="goal-chip term" data-help="${objs[k].help}" style="--c:${objs[k].color}">${objs[k].icon} ${U.esc(objs[k].label)}</a>`).join('');
      return `
        <header class="help-head">
          <div class="help-tags"><span class="badge info">${U.esc(m.category)}</span>${(m.tags || []).map(t => `<span class="badge">${U.esc(t)}</span>`).join('')}</div>
          <h2 id="helpTitle">${U.esc(m.full_name)}${m.acronym && m.acronym !== m.full_name ? ` <small>${U.esc(m.acronym)}</small>` : ''}</h2>
        </header>
        ${v ? `<div class="your-value lvl-${level || 'none'}"><span>Your current value</span><b>${U.esc(v.display)}</b>${level ? `<em>${level}</em>` : ''}</div>` : ''}
        ${sec('In simple terms', p(m.definition), 'lead')}
        <div class="help-grid">
          ${sec(m.type === 'workout' ? 'Why am I doing this workout?' : 'Why it matters', p(m.why_it_matters), m.type === 'workout' ? 'lead' : '')}
          ${sec('Half Ironman 70.3 relevance', p(m.triathlon_relevance))}
          ${sec('How coaches use it', p(m.coach_use))}
          ${sec('Example', p(m.example))}
        </div>
        ${sec('How to execute it', p(m.execution))}
        ${sec('This workout contributes to', contrib ? `<div class="chips">${contrib}</div>` : '')}
        ${sec('Key principles', list(m.principles))}
        ${sec('Benefits for Half Ironman athletes', list(m.benefits))}
        ${sec('Recommended range', p(m.recommended_range))}
        ${sec('Is my value good or bad?', interp)}
        ${sec('How to improve', tips)}
        <details class="help-adv"><summary>For experienced athletes — how it is calculated</summary>${p(m.how_it_is_calculated)}${p(m.advanced)}</details>
        ${this.relatedHtml(m.related_metrics)}`;
    },
    chartHtml(c) {
      const L = t => this.linkify(t);
      const list = arr => (arr && arr.length ? `<ul>${arr.map(t => `<li>${L(t)}</li>`).join('')}</ul>` : '<p class="muted">—</p>');
      return `
        <header class="help-head">
          <div class="help-tags"><span class="badge info">Chart guide</span></div>
          <h2 id="helpTitle">${U.esc(c.title)}</h2>
        </header>
        <section class="help-sec lead"><h4>What am I looking at?</h4><p>${L(c.represents)}</p></section>
        <section class="help-sec"><h4>How to read it</h4><p>${L(c.interpret)}</p></section>
        <div class="help-grid">
          <section class="help-sec warn"><h4>⚠ Warning signs</h4>${list(c.warning_signs)}</section>
          <section class="help-sec good"><h4>✓ Positive indicators</h4>${list(c.positive_indicators)}</section>
        </div>
        <section class="help-sec"><h4>➜ Recommended actions</h4>${list(c.actions)}</section>
        ${this.relatedHtml(c.related)}`;
    },

    /* ---------- Athlete Guide ---------- */
    renderGuide() {
      const cats = this.ref.categories.length ? this.ref.categories : [...new Set(this.ref.metrics.map(m => m.category))];
      const { q, cat, view } = this.guide;
      $('guideCats').innerHTML = ['all', ...cats].map(c => `<button type="button" class="chip ${cat === c ? 'active' : ''}" data-cat="${U.esc(c)}">${c === 'all' ? 'All categories' : U.esc(c)}</button>`).join('');
      $('guideCats').hidden = view === 'charts';
      const nq = U.normKey(q);
      const out = $('guideResults');
      out.classList.toggle('guide-grid', view !== 'acronyms');
      if (view === 'charts') {
        const charts = Object.entries(this.ref.charts).filter(([, c]) => !nq || U.normKey(`${c.title} ${c.represents}`).includes(nq));
        out.innerHTML = charts.map(([id, c]) => `
          <article class="guide-card"><div class="guide-card-head"><h4>${U.esc(c.title)}</h4><span class="badge info">chart</span></div>
          <p>${U.esc(c.represents)}</p><a href="#" data-chart-help="${id}">What am I looking at? →</a></article>`).join('') || '<p class="muted">No charts match your search.</p>';
        $('guideCount').textContent = `${charts.length} charts`;
        return;
      }
      const views = {
        all: () => true,
        metrics: m => m.type !== 'concept',
        training: m => ['concept', 'workout', 'objective'].includes(m.type),
        acronyms: m => m.acronym && m.acronym !== m.full_name,
        garmin: m => (m.tags || []).includes('garmin'),
        triathlon: m => (m.tags || []).includes('triathlon')
      };
      const match = m => !nq || U.normKey([m.full_name, m.acronym, ...(m.aliases || []), m.definition, m.category].join(' ')).includes(nq);
      const items = this.ref.metrics.filter(m => views[view](m) && (cat === 'all' || m.category === cat) && match(m))
        .sort((a, b) => (view === 'acronyms' ? a.acronym.localeCompare(b.acronym) : a.full_name.localeCompare(b.full_name)));
      if (!items.length) out.innerHTML = '<p class="muted">No entries match your search.</p>';
      else if (view === 'acronyms') {
        out.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th>Acronym</th><th>Meaning</th><th>Category</th><th></th></tr></thead><tbody>${items.map(m => `
          <tr><td><b>${U.esc(m.acronym)}</b></td><td>${U.esc(m.full_name)}</td><td>${U.esc(m.category)}</td><td><a href="#" data-help="${m.id}">Learn more →</a></td></tr>`).join('')}</tbody></table></div>`;
      } else {
        out.innerHTML = items.map(m => {
          const v = this.values[m.id];
          const lvl = v ? this.assess(m, v.value) : null;
          return `<article class="guide-card">
            <div class="guide-card-head"><h4>${U.esc(m.full_name)}</h4>${m.acronym && m.acronym !== m.full_name ? `<span class="badge info">${U.esc(m.acronym)}</span>` : ''}</div>
            <small class="muted">${U.esc(m.category)}${m.type === 'concept' ? ' · concept' : ''}</small>
            ${v ? `<div class="guide-val">Your value: <b>${U.esc(v.display)}</b>${lvl ? ` <span class="lvl-tag lvl-${lvl}">${lvl}</span>` : ''}</div>` : ''}
            <p>${U.esc(m.definition)}</p>
            <a href="#" data-help="${m.id}">Learn more →</a></article>`;
        }).join('');
      }
      $('guideCount').textContent = `${items.length} entries`;
    }
  };

  /* =====================================================================
   * PlanView — "Training Plan" virtual coach. Reads the plan JSON plus the
   * educational content (phases, workout types, objectives) from METRICS_REFERENCE.
   * ===================================================================== */
  const SPORT_ICONS = { run: '🏃', bike: '🚴', swim: '🏊', strength: '🏋️', hike: '🥾', other: '•' };
  const GOAL_ICONS = [[/swim/, '🏊'], [/bike/, '🚴'], [/run/, '🏃'], [/transition/, '🔁'], [/overall|finish/, '🏁']];

  const PlanView = {
    plan: null, R: null, json: null, week: null, phase: null, profile: null,

    ref(key) { return Help.ref[key] || {}; },
    today() { return U.startOfDay(new Date()); },
    fmtDay(d) { return d.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short' }); },
    family(name) {
      const k = U.normKey(name);
      for (const [fam, words] of Object.entries(this.ref('phase_keywords'))) if (words.some(w => k.includes(w))) return fam;
      return 'other';
    },
    phaseInfo(name) { const p = this.ref('phases'); return p[this.family(name)] || p.other || {}; },
    weekOf(n) { return this.plan.weeks.find(w => w.week === n); },
    workoutsOf(w) { return this.plan.workouts.filter(x => x.date >= w.start && x.date < w.end); },
    currentWeek() { const t = this.today(); return this.plan.weeks.find(w => t >= w.start && t < w.end) || null; },
    workoutEntry(x) {
      const map = this.ref('workout_types'), t = U.normKey(x.type);
      return Help.byId[map[`${x.sport}:${t}`] || map[t] || this.ref('sport_defaults')[x.sport]] || null;
    },
    objectivesOf(x, entry) {
      const objs = this.ref('objectives');
      const keys = x.contributes && x.contributes.length ? x.contributes : (entry && entry.contributes_to) || [];
      return keys.filter(k => objs[k]).map(k => Object.assign({ key: k }, objs[k]));
    },
    /** Planned hours per sport — from scheduled workouts, else estimated from planned km. */
    weekVolume(w, wos) {
      if (wos.length) {
        const h = { swim: 0, bike: 0, run: 0, strength: 0 };
        wos.forEach(x => { if (x.sport in h) h[x.sport] += (x.durationMin || 0) / 60; });
        return { hours: h, estimated: false };
      }
      const s = CONFIG.planSpeeds;
      return { hours: { swim: (w.swimKm || 0) / s.swim, bike: (w.bikeKm || 0) / s.bike, run: (w.runKm || 0) / s.run, strength: 0 }, estimated: true };
    },
    segments() {
      const segs = [];
      this.plan.weeks.forEach(w => {
        const last = segs[segs.length - 1];
        if (last && last.name === w.phase) { last.weeks.push(w); last.end = w.end; }
        else segs.push({ name: w.phase || 'Training', weeks: [w], start: w.start, end: w.end });
      });
      return segs;
    },
    /** Projects CTL forward assuming every planned week is completed. */
    projection() {
      const P = this.plan, R = this.R;
      if (!P.weeks.length) return null;
      let ctl, from;
      if (R && R.lastDay) { ctl = R.lastDay.ctl; from = U.addDays(U.startOfDay(R.ref), 1); }
      else { ctl = (P.weeks[0].load || 0) / 7 * 0.6; from = P.weeks[0].start; }
      const seed = ctl, end = P.raceDate || P.weeks[P.weeks.length - 1].end;
      const series = {};
      for (let d = new Date(from); d <= end; d = U.addDays(d, 1)) {
        const w = Plan.weekFor(P, d);
        ctl += ((w && w.load ? w.load / 7 : 0) - ctl) / CONFIG.ctlDays;
        series[U.dayKey(d)] = ctl;
      }
      const now = R && R.lastDay ? R.lastDay.ctl : (series[U.dayKey(this.today())] != null ? series[U.dayKey(this.today())] : seed);
      return { now, race: ctl, weekly: P.weeks.map(w => series[U.dayKey(U.addDays(w.end, -1))] != null ? series[U.dayKey(U.addDays(w.end, -1))] : null) };
    },

    bind() {
      $('planView').addEventListener('click', e => {
        const ph = e.target.closest('[data-phase]');
        if (ph) { this.phase = ph.dataset.phase; this.renderTimeline(); this.renderPhase(); return; }
        const wk = e.target.closest('[data-week]');
        if (wk) this.selectWeek(+wk.dataset.week, true);
      });
      $('pvPrev').addEventListener('click', () => this.step(-1));
      $('pvNext').addEventListener('click', () => this.step(1));
      $('pvToday').addEventListener('click', () => { const c = this.currentWeek(); if (c) this.selectWeek(c.week); });
      $('pvWeekSelect').addEventListener('change', e => this.selectWeek(+e.target.value));
    },
    selectWeek(n, scroll) {
      const w = this.weekOf(n);
      if (!w) return;
      this.week = n;
      this.phase = w.phase;
      ['renderTimeline', 'renderPhase', 'renderSeason', 'renderWeek'].forEach(f => this.safe(f));
      if (scroll) $('pvWeekCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    step(d) {
      const W = this.plan.weeks, i = W.findIndex(w => w.week === this.week);
      this.selectWeek(W[U.clamp(i + d, 0, W.length - 1)].week);
    },
    safe(fn) { try { this[fn](); } catch (e) { console.error(`[plan:${fn}]`, e); } },

    render(json, R) {
      const has = !!json;
      $('planViewEmpty').hidden = has;
      $('planView').hidden = !has;
      if (!has) return;
      if (json !== this.json) { this.json = json; this.week = null; this.phase = null; }
      this.plan = Plan.normalize(json);
      this.R = R || null;
      if (!this.plan.weeks.length) {
        $('planViewEmpty').hidden = false;
        $('planView').hidden = true;
        return;
      }
      this.profile = Plan.resolveProfile(this.plan, R ? R.acts : []);
      const cur = this.currentWeek() || (this.today() < this.plan.weeks[0].start ? this.plan.weeks[0] : this.plan.weeks[this.plan.weeks.length - 1]);
      if (this.week == null || !this.weekOf(this.week)) this.week = cur.week;
      if (!this.phase) this.phase = this.weekOf(this.week).phase;
      ['renderHeader', 'renderCoach', 'renderSummary', 'renderTimeline', 'renderPhase', 'renderSeason', 'renderWeek', 'renderPyramid', 'renderJourney']
        .forEach(f => this.safe(f));
    },

    /* ---------- header: profile, race, where am I ---------- */
    renderHeader() {
      const P = this.plan, a = P.athlete, pf = this.profile, t = this.today();
      const cur = this.currentWeek(), N = P.weeks.length;
      const toRace = P.raceDate ? Math.ceil((U.startOfDay(P.raceDate) - t) / DAY_MS) : null;
      const totalDays = P.raceDate && P.startDate ? Math.round((P.raceDate - P.startDate) / DAY_MS) : null;
      const where = cur ? `Week ${cur.week} of ${N}` : t < P.weeks[0].start ? `Starts in ${Math.ceil((P.weeks[0].start - t) / DAY_MS)} days` : 'Plan completed';
      const info = cur ? this.phaseInfo(cur.phase) : null;
      const lthr = pf.lthr ? `run ${pf.lthr.run} · bike ${pf.lthr.bike} · swim ${pf.lthr.swim} bpm` : '—';
      const zones = pf.zones.map((z, i) => `<span class="zone-chip z${i + 1}">Z${i + 1} ${z[0]}–${z[1]}</span>`).join('');
      const rt = P.raceTargets || {};
      const goalRows = Object.entries(rt).map(([k, v]) => {
        const ico = (GOAL_ICONS.find(([re]) => re.test(k)) || [, '🎯'])[1];
        const label = k.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
        return `<li><span>${ico} ${U.esc(label)}</span><b>${U.esc(v)}</b></li>`;
      }).join('');
      $('pvHeader').innerHTML = `
        <div class="card">
          <h3>👤 Athlete profile</h3>
          <ul class="mini-stats col">
            <li><span>Name</span><b>${U.esc(a.name || '—')}</b></li>
            <li><span>Age · gender</span><b>${U.esc([a.age, a.gender].filter(Boolean).join(' · ') || '—')}</b></li>
            <li><span>Max HR ${Help.icon('max_hr')}</span><b>${pf.maxHr} bpm</b></li>
            <li><span>Resting HR ${Help.icon('resting_hr')}</span><b>${pf.restHr} bpm</b></li>
            <li><span>LTHR ${Help.icon('lthr')}</span><b>${lthr}</b></li>
            ${a.thresholdPace ? `<li><span>Threshold pace ${Help.icon('threshold_training')}</span><b>${U.fmtPace(a.thresholdPace)} /km</b></li>` : ''}
          </ul>
          <div class="zone-row">${zones} ${Help.icon('hr_zones')}</div>
        </div>
        <div class="card race-card">
          <h3>🏁 Goal race ${Help.icon('half_ironman')}</h3>
          <div class="race-name">${U.esc(P.event || 'Goal race')}</div>
          <div class="race-date">${P.raceDate ? U.fmtDateLong(P.raceDate) : 'Race date not set'}</div>
          ${toRace != null && toRace >= 0 ? `<div class="countdown"><b>${toRace}</b><span>days to race day</span></div>` : ''}
          <ul class="mini-stats col">${goalRows || '<li class="muted">No goal times in the plan.</li>'}</ul>
        </div>
        <div class="card">
          <h3>📍 Where am I?</h3>
          <ul class="mini-stats col">
            <li><span>Training start</span><b>${P.startDate ? U.fmtDateLong(P.startDate) : U.fmtDateLong(P.weeks[0].start)}</b></li>
            <li><span>Race date</span><b>${P.raceDate ? U.fmtDateLong(P.raceDate) : '—'}</b></li>
            <li><span>Plan duration</span><b>${N} weeks${totalDays ? ` · ${totalDays} days` : ''}</b></li>
            <li><span>Current week</span><b>${where}</b></li>
            <li><span>Current phase</span><b>${info ? `<span class="phase-badge" style="--c:${info.color}">${U.esc(cur.phase)}</span> ${Help.icon(info.help)}` : '—'}</b></li>
            <li><span>Days remaining</span><b>${toRace != null ? Math.max(0, toRace) : '—'}</b></li>
          </ul>
          ${P.raceDate && P.startDate ? `<div class="bar plan-progress"><div style="width:${U.clamp((t - P.startDate) / (P.raceDate - P.startDate) * 100, 0, 100)}%;background:linear-gradient(90deg,#34d399,#60a5fa,#f97316,#a78bfa)"></div></div><small class="muted">${U.clamp((t - P.startDate) / (P.raceDate - P.startDate) * 100, 0, 100).toFixed(0)} % of the journey completed</small>` : ''}
        </div>`;
    },

    /* ---------- coach Q&A ---------- */
    renderCoach() {
      const P = this.plan, t = this.today(), cur = this.currentWeek();
      const w = cur || this.weekOf(this.week);
      const info = this.phaseInfo(w.phase);
      const rt = P.raceTargets || {};
      const goal = rt.overall_finish_time ? ` with a goal time of ${rt.overall_finish_time}` : '';
      const toRace = P.raceDate ? Math.max(0, Math.ceil((U.startOfDay(P.raceDate) - t) / DAY_MS)) : null;
      const next = P.workouts.find(x => x.date >= t);
      const ne = next && this.workoutEntry(next);
      const prev = P.weeks[P.weeks.indexOf(w) - 1];
      const why = this.whyWeek(w, prev, this.workoutsOf(w));
      const qa = [
        ['What am I training for?', `${P.event || 'Your goal race'}${P.raceDate ? ` on ${U.fmtDateLong(P.raceDate)}` : ''}${goal}.`, 'half_ironman'],
        ['Where am I in the plan?', cur ? `Week ${cur.week} of ${P.weeks.length}, ${cur.phase} phase${toRace != null ? ` — ${toRace} days to race day` : ''}.` : `Outside the plan dates (showing week ${w.week}).`, null],
        ['Why does this phase matter?', `${info.purpose || ''} ${info.race_connection || ''}`, info.help],
        ['Why is this week important?', why.slice(0, 2).join(' '), w.recoveryWeek ? 'recovery_week' : null],
        ['What adaptations should I expect?', (info.adaptations || []).slice(0, 3).join(' '), null],
        ['Why am I doing my next workout?', next ? `${this.fmtDay(next.date)} — ${next.title}: ${next.purpose || (ne ? ne.why_it_matters : '')}` : 'No more scheduled workouts in the plan.', ne && ne.id],
        ['How does this help me on race day?', ne && ne.triathlon_relevance ? ne.triathlon_relevance : info.race_connection || '', null]
      ];
      $('pvCoach').innerHTML = qa.map(([q, a, h]) => `<div class="qa"><dt>${U.esc(q)}</dt><dd>${Help.linkify(a)} ${h ? Help.icon(h) : ''}</dd></div>`).join('');
    },

    /* ---------- summary cards ---------- */
    renderSummary() {
      const P = this.plan, W = P.weeks, cur = this.currentWeek() || this.weekOf(this.week);
      const sum = k => U.sum(W.map(w => w[k]));
      const hours = W.map(w => w.targetHours).filter(v => v != null);
      const strength = P.workouts.filter(x => x.sport === 'strength');
      const curStrength = this.workoutsOf(cur).filter(x => x.sport === 'strength').length;
      const rec = W.filter(w => w.recoveryWeek);
      const taper = W.filter(w => this.family(w.phase) === 'taper');
      const peakW = W.reduce((b, w) => ((w.targetHours || 0) > (b.targetHours || 0) ? w : b), W[0]);
      const cards = [
        ['Weekly training hours', `${U.fmt(cur.targetHours, 0)} h`, `this week · range ${Math.min(...hours)}–${Math.max(...hours)} h · peak W${peakW.week}`, 'training_volume'],
        ['Swim volume', `${U.fmt(cur.swimKm, 1)} km`, `this week · ${sum('swimKm').toFixed(0)} km total`, 'swim_efficiency'],
        ['Bike volume', `${U.fmt(cur.bikeKm, 0)} km`, `long ride ${U.fmt(cur.longRideKm, 0)} km · ${sum('bikeKm').toFixed(0)} km total`, 'obj_bike_endurance'],
        ['Run volume', `${U.fmt(cur.runKm, 0)} km`, `long run ${U.fmt(cur.longRunKm, 0)} km · ${sum('runKm').toFixed(0)} km total`, 'obj_half_marathon'],
        ['Gym sessions', strength.length ? `${curStrength} this week` : '—', strength.length ? `${strength.length} scheduled in the plan` : 'not scheduled yet', 'wo_strength'],
        ['Recovery weeks', `${rec.length}`, rec.map(w => `W${w.week}`).join(' · ') || 'none planned', 'recovery_week'],
        ['Taper period', taper.length ? `W${taper[0].week}–W${taper[taper.length - 1].week}` : '—', taper.length ? `${U.fmtDate(taper[0].start)} → ${P.raceDate ? U.fmtDate(P.raceDate) : U.fmtDate(taper[taper.length - 1].end)}` : 'not defined', 'taper_phase'],
        ['Total planned load', U.fmt(sum('load'), 0), `${W.length} weeks · avg ${U.fmt(sum('load') / W.length, 0)} / week`, 'training_load']
      ];
      $('pvSummary').innerHTML = cards.map(([l, v, s, h]) => `
        <div class="kpi"><div class="kpi-label">${U.esc(l)} ${Help.icon(h)}</div><div class="kpi-value">${U.esc(v)}</div><div class="kpi-sub">${U.esc(s)}</div></div>`).join('');
    },

    /* ---------- timeline ---------- */
    renderTimeline() {
      const P = this.plan, segs = this.segments(), t = this.today();
      const start = P.weeks[0].start, lastEnd = segs[segs.length - 1].end;
      const race = this.ref('race_info');
      const raceDays = P.raceDate ? Math.max(2, (U.startOfDay(P.raceDate) - lastEnd) / DAY_MS + 1) : 3;
      const totalDays = (lastEnd - start) / DAY_MS + raceDays;
      const cur = this.currentWeek();
      const segHtml = segs.map(s => {
        const info = this.phaseInfo(s.name), days = (s.end - s.start) / DAY_MS;
        return `<button type="button" class="tl-seg ${this.phase === s.name ? 'active' : ''}" data-phase="${U.esc(s.name)}" style="flex:${days};--c:${info.color}" title="${U.esc(info.purpose || s.name)}">
          <b>${U.esc(s.name)}</b><small>W${s.weeks[0].week}–W${s.weeks[s.weeks.length - 1].week}</small></button>`;
      }).join('') + `<button type="button" class="tl-seg tl-race" data-help="${race.help || 'half_ironman'}" style="flex:${raceDays};--c:${race.color || '#facc15'}" title="Race day">🏁</button>`;
      const weekHtml = P.weeks.map(w => {
        const info = this.phaseInfo(w.phase);
        const cls = [w.recoveryWeek ? 'rec' : '', w.raceWeek ? 'race' : '', cur && cur.week === w.week ? 'now' : '', this.week === w.week ? 'sel' : ''].join(' ');
        return `<button type="button" class="tl-week ${cls}" data-week="${w.week}" style="flex:${(w.end - w.start) / DAY_MS};--c:${info.color}" title="Week ${w.week} · ${U.esc(w.phase)} · ${U.fmtDate(w.start)}${w.recoveryWeek ? ' · recovery week' : ''}">${w.week}</button>`;
      }).join('') + `<span style="flex:${raceDays}"></span>`;
      const pos = (t - start) / DAY_MS / totalDays * 100;
      const legend = Object.values(this.ref('phases')).filter(p => p.label !== 'Training')
        .map(p => `<span><i style="background:${p.color}"></i>${U.esc(p.label)} ${Help.icon(p.help)}</span>`).join('') +
        `<span><i class="rec-i"></i>Recovery week ${Help.icon('recovery_week')}</span><span><i style="background:${race.color}"></i>Race day</span>`;
      $('pvTimeline').innerHTML = `
        <div class="timeline">
          <div class="tl-track">${segHtml}</div>
          <div class="tl-weeks">${weekHtml}</div>
          ${pos >= 0 && pos <= 100 ? `<div class="tl-today" style="left:${pos}%"><span>Today</span></div>` : ''}
        </div>
        <div class="tl-labels"><span>🚩 Start · ${U.fmtDate(start)}</span><span>🏁 Race · ${P.raceDate ? U.fmtDate(P.raceDate) : '—'}</span></div>
        <div class="tl-legend">${legend}</div>`;
    },

    /* ---------- phase detail ---------- */
    renderPhase() {
      const P = this.plan, segs = this.segments();
      const s = segs.find(x => x.name === this.phase) || segs[0];
      const info = this.phaseInfo(s.name);
      const ph = P.phases.find(p => p.name === s.name) || {};
      const L = t => Help.linkify(t);
      const list = arr => (arr && arr.length ? `<ul>${arr.map(x => `<li>${L(x)}</li>`).join('')}</ul>` : '<p class="muted">—</p>');
      const dots = [1, 2, 3, 4, 5].map(i => `<i class="${i <= (info.fatigue_level || 0) ? 'on' : ''}"></i>`).join('');
      const z = ph.zoneDist;
      const hours = s.weeks.map(w => w.targetHours).filter(v => v != null);
      $('pvPhase').style.setProperty('--c', info.color);
      $('pvPhase').innerHTML = `
        <div class="phase-head">
          <div>
            <h3><span class="phase-badge" style="--c:${info.color}">${U.esc(s.name)}</span> phase ${Help.icon(info.help)}</h3>
            <small class="muted">Weeks ${s.weeks[0].week}–${s.weeks[s.weeks.length - 1].week} · ${U.fmtDate(s.start)} → ${U.fmtDate(U.addDays(s.end, -1))} · ${s.weeks.length} weeks${hours.length ? ` · ${Math.min(...hours)}–${Math.max(...hours)} h/week` : ''}</small>
          </div>
          <div class="phase-actions">
            <a href="#" class="btn ghost" data-help="${info.help}">Learn more</a>
            <button type="button" class="btn ghost" data-week="${s.weeks[0].week}">Explore week ${s.weeks[0].week} →</button>
          </div>
        </div>
        ${ph.objective ? `<p class="phase-obj">🎯 ${L(ph.objective)}</p>` : ''}
        <div class="phase-grid">
          <section><h4>Purpose</h4><p>${L(info.purpose || '')}</p></section>
          <section><h4>In this phase you will</h4>${list(info.athlete_points)}</section>
          <section><h4>Expected adaptations</h4>${list(info.adaptations)}</section>
          <section><h4>Training focus</h4>${list(info.focus)}</section>
          <section><h4>Typical workouts</h4><p>${L(info.workouts || '—')}</p></section>
          <section><h4>Expected fatigue</h4><div class="fatigue-dots">${dots}</div><p>${U.esc(info.fatigue || '—')}</p></section>
          <section><h4>Key performance indicators</h4>${list(info.kpis)}</section>
          <section><h4>Planned intensity ${Help.icon('pyramidal_training')}</h4>${z ? `
            <div class="zbar"><span style="flex:${z.z12};background:${CONFIG.zoneColors[1]}">Z1–Z2 ${z.z12.toFixed(0)} %</span><span style="flex:${z.z3};background:${CONFIG.zoneColors[2]}">Z3 ${z.z3.toFixed(0)} %</span><span style="flex:${z.z45};background:${CONFIG.zoneColors[4]}">${z.z45.toFixed(0)} %</span></div>` : '<p class="muted">Not defined.</p>'}</section>
        </div>
        <p class="phase-race">🏁 <b>How this helps on race day:</b> ${L(info.race_connection || '')}</p>`;
    },

    /* ---------- season chart ---------- */
    renderSeason() {
      const W = this.plan.weeks;
      const col = w => alpha(this.phaseInfo(w.phase).color, w.recoveryWeek ? 0.45 : 0.85);
      Charts.make('ch-plan-weeks', {
        type: 'bar',
        data: {
          labels: W.map(w => `W${w.week}`),
          datasets: [
            { label: 'Planned hours', data: W.map(w => w.targetHours), backgroundColor: W.map(col), borderColor: W.map(w => (w.week === this.week ? '#ffffff' : 'transparent')), borderWidth: W.map(w => (w.week === this.week ? 2 : 0)) },
            { type: 'line', label: 'Planned load', data: W.map(w => w.load), yAxisID: 'y2', borderColor: '#facc15', pointRadius: W.map(w => (w.week === this.week ? 6 : 2)) }
          ]
        },
        options: {
          onClick: (_, els) => { if (els.length) this.selectWeek(W[els[0].index].week); },
          scales: { y: { beginAtZero: true, title: { display: true, text: 'hours' } }, y2: { position: 'right', beginAtZero: true, grid: { display: false }, title: { display: true, text: 'load' } } },
          plugins: { tooltip: { callbacks: { afterBody: items => { const w = W[items[0].dataIndex]; return `${w.phase}${w.recoveryWeek ? ' · recovery week' : ''}${w.raceWeek ? ' · race week' : ''}`; } } } }
        }
      });
    },

    /* ---------- week explorer ---------- */
    whyWeek(w, prev, wos) {
      const out = [], info = this.phaseInfo(w.phase), fam = this.family(w.phase);
      if (w.objective) out.push(w.objective);
      if (w.raceWeek) out.push(`Race week! ${this.ref('race_info').text || ''} Volume is minimal so you start fresh.`);
      else if (w.recoveryWeek) out.push(`Recovery week: ${this.ref('recovery_week_info').text || ''}`);
      if (!prev || prev.phase !== w.phase) out.push(`First week of the ${w.phase} phase: ${info.purpose || ''}`);
      if (prev && prev.load && w.load && !w.recoveryWeek && !w.raceWeek) {
        const ch = (w.load / prev.load - 1) * 100;
        if (prev.recoveryWeek) out.push('Coming off a recovery week: you should feel fresh — a good week to nail the key sessions.');
        else if (ch > 3) out.push(`Training load rises ${ch.toFixed(0)} % vs week ${prev.week} — progressive overload that stimulates new adaptations within a safe ramp.`);
        else if (ch < -3 && fam === 'taper') out.push(`Load drops ${Math.abs(ch).toFixed(0)} %: the taper removes fatigue while keeping fitness.`);
        else if (ch < -3) out.push(`Load is ${Math.abs(ch).toFixed(0)} % lower than last week to consolidate the previous block.`);
      }
      if (prev && w.longRideKm > (prev.longRideKm || 0)) out.push(`Longest ride grows to ${w.longRideKm} km (+${w.longRideKm - (prev.longRideKm || 0)} km), extending bike-leg endurance toward the 90 km race distance.`);
      if (prev && w.longRunKm > (prev.longRunKm || 0)) out.push(`Long run grows to ${w.longRunKm} km (+${w.longRunKm - (prev.longRunKm || 0)} km), building durability for the 21.1 km half marathon.`);
      const keys = wos.filter(x => x.key).length;
      if (keys) out.push(`${keys} key session${keys > 1 ? 's' : ''} this week — protect them; they drive most of your progress.`);
      if (!out.length) out.push(info.purpose || 'Consistent training this week keeps you on track.');
      return out;
    },
    /** Representative sessions from weekly targets when the plan has no detailed workouts for a week. */
    synthWorkouts(w) {
      const s = CONFIG.planSpeeds, out = [];
      if (w.longRideKm) out.push({ sport: 'bike', type: 'Long ride', title: `Long ride ${w.longRideKm} km`, distanceKm: w.longRideKm, durationMin: w.longRideKm / s.bike * 60, key: true, hrZone: 'Z2' });
      if (w.longRunKm) out.push({ sport: 'run', type: 'Long run', title: `Long run ${w.longRunKm} km`, distanceKm: w.longRunKm, durationMin: w.longRunKm / s.run * 60, key: true, hrZone: 'Z2' });
      if (w.swimKm) out.push({ sport: 'swim', type: 'Endurance', title: `Swim volume ${w.swimKm} km (3–4 sessions)`, distanceKm: w.swimKm, durationMin: w.swimKm / s.swim * 60 });
      return out;
    },
    renderWeek() {
      const P = this.plan, idx = P.weeks.findIndex(w => w.week === this.week), w = P.weeks[idx], prev = P.weeks[idx - 1];
      const info = this.phaseInfo(w.phase), cur = this.currentWeek();
      const wos = this.workoutsOf(w);
      const shown = wos.length ? wos : this.synthWorkouts(w);
      const vol = this.weekVolume(w, wos);
      $('pvWeekSelect').innerHTML = P.weeks.map(x => `<option value="${x.week}" ${x.week === w.week ? 'selected' : ''}>Week ${x.week} · ${U.esc(x.phase)} · ${U.fmtDate(x.start)}${x.recoveryWeek ? ' · recovery' : ''}${cur && cur.week === x.week ? ' · current' : ''}</option>`).join('');
      const objective = w.objective || (w.raceWeek ? 'Race week — arrive fresh and execute.' : w.recoveryWeek ? 'Absorb training and recover.' : w.phaseObjective || info.purpose);
      const delta = (a, b) => {
        if (a == null || !b) return '<small class="muted">—</small>';
        const ch = (a / b - 1) * 100;
        return Math.abs(ch) < 1 ? '<span class="trend flat">● 0 %</span>' : `<span class="trend ${ch > 0 ? 'up' : 'down'}">${ch > 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(0)} %</span>`;
      };
      const rows = [['Hours', 'targetHours', 'h', 'training_volume'], ['Training load', 'load', '', 'training_load'], ['Swim', 'swimKm', 'km', 'swim_efficiency'], ['Bike', 'bikeKm', 'km', 'obj_bike_endurance'], ['Run', 'runKm', 'km', 'obj_half_marathon'], ['Long ride', 'longRideKm', 'km', 'long_session'], ['Long run', 'longRunKm', 'km', 'long_session'], ['Elevation', 'elevation', 'm', 'elevation_gain']]
        .filter(r => w[r[1]] != null)
        .map(([l, k, u, h]) => `<tr><td>${U.esc(l)} ${Help.icon(h)}</td><td><b>${U.fmt(w[k], k === 'swimKm' ? 1 : 0)}</b> ${u}</td><td>${prev ? U.fmt(prev[k], k === 'swimKm' ? 1 : 0) : '—'}</td><td>${prev ? delta(w[k], prev[k]) : '—'}</td></tr>`).join('');
      const keyList = shown.filter(x => x.key);
      $('pvWeek').innerHTML = `
        <div class="week-head" style="--c:${info.color}">
          <div>
            <h2>Week ${w.week} <span class="phase-badge" style="--c:${info.color}">${U.esc(w.phase)}</span> ${Help.icon(info.help)}
              ${w.recoveryWeek ? `<span class="badge info">recovery week</span> ${Help.icon('recovery_week')}` : ''}${w.raceWeek ? '<span class="badge warn">race week</span>' : ''}${cur && cur.week === w.week ? '<span class="badge good">current week</span>' : ''}</h2>
            <small class="muted">${U.fmtDateLong(w.start)} → ${U.fmtDateLong(U.addDays(w.end, -1))}</small>
          </div>
        </div>
        <p class="week-obj"><b>Primary objective:</b> ${Help.linkify(objective || '—')}</p>
        <div class="kpi-grid compact">
          <div class="kpi"><div class="kpi-label">Planned hours ${Help.icon('training_volume')}</div><div class="kpi-value">${U.fmt(w.targetHours, 0)} h</div><div class="kpi-sub">${prev ? delta(w.targetHours, prev.targetHours) + ' vs prev.' : ''}</div></div>
          <div class="kpi"><div class="kpi-label">Planned load ${Help.icon('training_load')}</div><div class="kpi-value">${U.fmt(w.load, 0)}</div><div class="kpi-sub">${prev ? delta(w.load, prev.load) + ' vs prev.' : ''}</div></div>
          <div class="kpi"><div class="kpi-label">Sessions</div><div class="kpi-value">${wos.length || '—'}</div><div class="kpi-sub">${wos.length ? `${wos.filter(x => x.key).length} key ${Help.icon('key_session')}` : 'not scheduled yet'}</div></div>
          <div class="kpi"><div class="kpi-label">Gym ${Help.icon('wo_strength')}</div><div class="kpi-value">${wos.filter(x => x.sport === 'strength').length || '—'}</div><div class="kpi-sub">strength sessions</div></div>
        </div>
        <div class="grid grid-2">
          <div class="why-week"><h4>💡 Why is this week important?</h4><ul>${this.whyWeek(w, prev, wos).map(x => `<li>${Help.linkify(x)}</li>`).join('')}</ul></div>
          <div>
            <h4>⭐ Key workouts ${Help.icon('key_session')}</h4>
            <ul class="key-list">${keyList.map(x => `<li><span>${SPORT_ICONS[x.sport] || '•'} ${U.esc(x.title)}</span><small class="muted">${x.date ? this.fmtDay(x.date) : 'this week'}</small></li>`).join('') || '<li class="muted">No key sessions marked.</li>'}</ul>
          </div>
        </div>
        <h4>📈 Progress vs previous week</h4>
        <div class="table-wrap"><table class="table"><thead><tr><th>Metric</th><th>Week ${w.week}</th><th>${prev ? `Week ${prev.week}` : 'Previous'}</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${vol.estimated ? '<p class="muted small">Detailed workouts are not scheduled for this week yet — sport volumes are estimated from the planned kilometres and typical sessions are shown below.</p>' : ''}`;

      const sports = [['swim', 'Swim'], ['bike', 'Bike'], ['run', 'Run'], ['strength', 'Gym']].filter(([k]) => vol.hours[k] > 0);
      if (sports.length) {
        Charts.make('ch-week-dist', {
          type: 'doughnut',
          data: { labels: sports.map(s => s[1]), datasets: [{ data: sports.map(([k]) => +vol.hours[k].toFixed(1)), backgroundColor: sports.map(([k]) => CONFIG.sportColors[k]), borderWidth: 0 }] },
          options: { cutout: '55%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: c => `${c.label}: ${c.parsed} h${vol.estimated ? ' (est.)' : ''}` } } } }
        });
      } else Charts.empty('ch-week-dist', 'No volume planned');

      const objs = this.ref('objectives'), mins = {};
      shown.forEach(x => this.objectivesOf(x, this.workoutEntry(x)).forEach(o => { mins[o.key] = (mins[o.key] || 0) + (x.durationMin || 30); }));
      const keys = Object.keys(mins).sort((a, b) => mins[b] - mins[a]);
      if (keys.length) {
        Charts.make('ch-goal-map', {
          type: 'bar',
          data: { labels: keys.map(k => `${objs[k].icon} ${objs[k].label}`), datasets: [{ label: 'Minutes contributing', data: keys.map(k => Math.round(mins[k])), backgroundColor: keys.map(k => objs[k].color) }] },
          options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, title: { display: true, text: 'planned minutes' } } } }
        });
      } else Charts.empty('ch-goal-map', 'No workouts');

      const byDay = {};
      shown.forEach(x => { const k = x.date ? U.dayKey(x.date) : 'week'; (byDay[k] = byDay[k] || []).push(x); });
      const dayKeys = Object.keys(byDay).sort();
      const todayKey = U.dayKey(this.today());
      $('pvDays').innerHTML = dayKeys.map(k => `
        <div class="pv-day ${k === todayKey ? 'today' : ''}">
          <h4>${k === 'week' ? 'During the week' : this.fmtDay(U.parseDate(k))}${k === todayKey ? ' <span class="badge good">today</span>' : ''}</h4>
          <div class="wo-grid">${byDay[k].map(x => this.workoutCard(x)).join('')}</div>
        </div>`).join('');
    },
    workoutCard(x) {
      const e = this.workoutEntry(x), objs = this.objectivesOf(x, e);
      const st = this.R && x.id ? this.R.workouts.list.find(y => y.id === x.id) : null;
      const stCls = { completed: 'good', partial: 'warn', 'off-target': 'bad', missed: 'bad', upcoming: 'info', today: 'info' };
      const unit = x.sport === 'swim' ? '/100m' : '/km';
      const pace = x.sport === 'bike'
        ? (x.speedRange ? `${x.speedRange[0]}–${x.speedRange[1]} km/h` : '')
        : (x.paceRange ? `${U.fmtPace(x.paceRange[0])}–${U.fmtPace(x.paceRange[1])} ${unit}` : '');
      const zone = x.hrZone ? `${Help.linkify(x.hrZone)} ${Help.icon('hr_zones')}` : x.hrRange ? `${x.hrRange[0]}–${x.hrRange[1]} bpm` : '';
      const dist = x.distanceKm ? (x.sport === 'swim' ? `${Math.round(x.distanceKm * 1000)} m` : `${U.fmt(x.distanceKm, x.distanceKm < 20 ? 1 : 0)} km`) : '';
      const why = x.purpose || (e ? e.why_it_matters : 'Part of your weekly plan.');
      return `
        <article class="wo-card" style="--c:${CONFIG.sportColors[x.sport] || '#94a3b8'}">
          <header>
            <span class="wo-sport">${SPORT_ICONS[x.sport] || '•'} ${U.esc(CONFIG.sportLabels[x.sport] || x.sport)}</span>
            ${x.key ? '<span class="badge warn" title="Key session">★ key</span>' : ''}
            ${st ? `<span class="badge ${stCls[st.status] || 'info'}">${U.esc(st.status)}${st.score != null ? ` · ${Math.round(st.score)}` : ''}</span>` : ''}
          </header>
          <h4>${U.esc(x.title)}</h4>
          <div class="wo-stats">
            <span title="Planned duration">⏱ ${x.durationMin ? U.fmtHMS(x.durationMin * 60) : '—'}</span>
            ${dist ? `<span title="Planned distance">📏 ${dist}</span>` : ''}
            ${zone ? `<span title="Intensity zone">🎯 ${zone}</span>` : ''}
            ${pace ? `<span title="Target pace / speed">⚡ ${pace}</span>` : ''}
            ${x.load ? `<span title="Planned training load">📊 ${x.load} ${Help.icon('training_load')}</span>` : ''}
          </div>
          <p class="wo-obj"><b>Objective:</b> ${e ? `${U.esc(e.full_name)} ${Help.icon(e.id)}` : U.esc(x.type || '—')}${x.notes ? ` — ${Help.linkify(x.notes)}` : ''}</p>
          <div class="wo-why">
            <b>💡 Why am I doing this workout?</b>
            <p>${Help.linkify(why)}</p>
            ${e && e.triathlon_relevance ? `<p class="muted"><b>On race day:</b> ${Help.linkify(e.triathlon_relevance)}</p>` : ''}
            ${e && e.execution ? `<details><summary>How to execute it</summary><p>${Help.linkify(e.execution)}</p></details>` : ''}
          </div>
          ${objs.length ? `<div class="wo-goals"><span>This workout contributes to:</span>${objs.map(o => `<a href="#" class="goal-chip term" data-help="${o.help}" style="--c:${o.color}">${o.icon} ${U.esc(o.label)}</a>`).join('')}</div>` : ''}
          ${e ? `<a href="#" class="learn-more" data-help="${e.id}">Learn more →</a>` : ''}
        </article>`;
    },

    /* ---------- pyramidal training ---------- */
    renderPyramid() {
      const e = Help.byId.pyramidal_training || {};
      const models = this.ref('training_models');
      const py = models.pyramidal || { z12: 77, z3: 16, z45: 7 };
      const L = t => Help.linkify(t, 'pyramidal_training');
      $('pvPyramidText').innerHTML = `
        <p class="lead">${L(e.definition || '')} ${Help.icon('pyramidal_training')}</p>
        <div class="pyr-split">
          <div style="--c:${CONFIG.zoneColors[1]}"><b>Zone 1–2</b><span>~70–80 % of volume</span></div>
          <div style="--c:${CONFIG.zoneColors[2]}"><b>Zone 3</b><span>~15–20 %</span></div>
          <div style="--c:${CONFIG.zoneColors[4]}"><b>Zone 4–5</b><span>~5–10 %</span></div>
        </div>
        <h4>Why it is used in endurance sports</h4><p>${L(e.why_it_matters || '')}</p>
        <h4>Key principles</h4><ul>${(e.principles || []).map(x => `<li>${L(x)}</li>`).join('')}</ul>
        <h4>Benefits for Half Ironman athletes</h4><ul>${(e.benefits || []).map(x => `<li>${L(x)}</li>`).join('')}</ul>
        <h4>Compared with other models</h4>
        <ul class="model-list">${Object.values(models).map(m => `<li><b>${U.esc(m.label)}</b> ${Help.icon(m.help)} <small class="muted">${m.z12}/${m.z3}/${m.z45}</small> — ${U.esc(m.summary || '')}</li>`).join('')}</ul>`;

      Charts.make('ch-pyramid', {
        type: 'bar',
        data: {
          labels: ['Z4–Z5 · hard', 'Z3 · moderate', 'Z1–Z2 · easy'],
          datasets: [{ label: 'Share of training time', data: [py.z45, py.z3, py.z12].map(v => [-v / 2, v / 2]), backgroundColor: [CONFIG.zoneColors[4], CONFIG.zoneColors[2], CONFIG.zoneColors[1]], barPercentage: 1, categoryPercentage: 0.9 }]
        },
        options: {
          indexAxis: 'y',
          scales: { x: { display: false, min: -50, max: 50 }, y: { grid: { display: false } } },
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${(c.raw[1] * 2).toFixed(0)} % of training time` } } }
        }
      });

      const rows = [
        ...Object.values(models).map(m => ({ label: `Model · ${m.label}`, z: { z12: m.z12, z3: m.z3, z45: m.z45 } })),
        ...this.plan.phases.filter(p => p.zoneDist).map(p => ({ label: `Your plan · ${p.name}`, z: p.zoneDist }))
      ];
      Charts.make('ch-models', {
        type: 'bar',
        data: {
          labels: rows.map(r => r.label),
          datasets: [['z12', 'Z1–Z2', 1], ['z3', 'Z3', 2], ['z45', 'Z4–Z5', 4]].map(([k, l, c]) => ({ label: l, data: rows.map(r => +r.z[k].toFixed(0)), backgroundColor: CONFIG.zoneColors[c] }))
        },
        options: {
          indexAxis: 'y',
          scales: { x: { stacked: true, max: 100, title: { display: true, text: '% of training time' } }, y: { stacked: true } },
          plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.raw} %` } } }
        }
      });
    },

    /* ---------- readiness journey ---------- */
    renderJourney() {
      const P = this.plan, R = this.R, t = this.today(), T = P.targets, race = P.raceDate || P.weeks[P.weeks.length - 1].end;
      const proj = this.projection();
      const cur = this.currentWeek() || (t < P.weeks[0].start ? P.weeks[0] : P.weeks[P.weeks.length - 1]);
      const maxOf = k => Math.max(0, ...P.weeks.map(w => w[k] || 0));
      const recent = R ? R.acts.filter(a => a.date > U.addDays(R.ref, -28)) : [];
      const actualMax = s => { const v = recent.filter(a => a.sport === s && !a.distanceEstimated && a.distanceKm).map(a => a.distanceKm); return v.length ? Math.max(...v) : null; };
      const rt = P.raceTargets || {};
      const raceSwim = U.duration(rt.swim_pace_per_100m) || (U.duration(rt.swim_1900m_time) ? U.duration(rt.swim_1900m_time) / 19 : null);
      const swimNow = U.mean(recent.filter(a => a.sport === 'swim').map(a => a.paceSec));
      const f0 = v => v.toFixed(0), f1 = v => v.toFixed(1);
      const items = [
        { label: 'VO2max', help: 'vo2max', cur: R && R.vo2Current != null ? R.vo2Current : Plan.targetAt(T.vo2max, t), exp: Plan.targetAt(T.vo2max, race), fmt: f1, unit: 'ml/kg/min', src: R && R.vo2Current != null ? 'estimated from your runs' : 'plan target for today' },
        { label: 'FTP', help: 'ftp', cur: Plan.targetAt(T.ftp, t), exp: Plan.targetAt(T.ftp, race), fmt: f0, unit: 'W', src: 'plan target (no power data)' },
        { label: 'Running endurance', help: 'obj_half_marathon', cur: R ? U.sum(recent.filter(a => a.sport === 'run').map(a => a.distanceKm)) / 4 : cur.runKm, exp: maxOf('runKm'), fmt: f0, unit: 'km/week', src: R ? 'your average weekly run km (last 4 weeks)' : `planned in week ${cur.week}` },
        { label: 'Swim efficiency', help: 'swim_efficiency', cur: swimNow != null ? swimNow : Plan.targetAt(T.css, t), exp: swimNow != null && raceSwim != null ? raceSwim : Plan.targetAt(T.css, race), lower: true, fmt: U.fmtPace, unit: '/100m', src: swimNow != null ? 'your average swim pace (last 28 days) vs race pace' : 'CSS target today vs CSS target at race' },
        { label: 'Long ride capacity', help: 'long_session', cur: (R && actualMax('bike')) || cur.longRideKm, exp: maxOf('longRideKm'), fmt: f0, unit: 'km', src: R && actualMax('bike') ? 'your longest outdoor ride (last 28 days)' : `planned in week ${cur.week}` },
        { label: 'Long run capacity', help: 'long_session', cur: (R && actualMax('run')) || cur.longRunKm, exp: maxOf('longRunKm'), fmt: f1, unit: 'km', src: R && actualMax('run') ? 'your longest run (last 28 days)' : `planned in week ${cur.week}` },
        { label: 'Race readiness', help: 'race_readiness', cur: proj && proj.now != null && proj.race ? Math.min(100, proj.now / proj.race * 100) : null, exp: 100, fmt: f0, unit: '%', src: 'current fitness (CTL) vs projected race-day fitness' }
      ].filter(i => i.cur != null && i.exp != null && isFinite(i.cur) && isFinite(i.exp) && i.exp > 0);
      $('pvJourney').innerHTML = items.map(i => {
        const pct = U.clamp((i.lower ? i.exp / i.cur : i.cur / i.exp) * 100, 0, 100);
        return `<div class="jr-row">
          <div class="jr-top"><span class="jr-label">${U.esc(i.label)} ${Help.icon(i.help)}</span>
            <span class="jr-vals"><b>${i.fmt(i.cur)} ${i.unit}</b><span class="jr-arrow">→</span><b class="jr-exp">${i.fmt(i.exp)} ${i.unit}</b></span></div>
          <div class="bar"><div style="width:${pct}%;background:${UI.scoreColor(pct)}"></div></div>
          <small class="muted">${U.esc(i.src)} · ${pct.toFixed(0)} % of the race-day target</small>
        </div>`;
      }).join('') || '<p class="muted">No targets defined in the plan.</p>';

      const W = P.weeks, ci = W.indexOf(this.currentWeek());
      const weekMax = (w, s) => {
        if (!R || w.start > R.ref) return null;
        const v = R.acts.filter(a => a.sport === s && a.date >= w.start && a.date < w.end && !a.distanceEstimated && a.distanceKm).map(a => a.distanceKm);
        return v.length ? Math.max(...v) : null;
      };
      const kmMax = Math.max(maxOf('longRideKm'), 1);
      Charts.make('ch-journey', {
        type: 'line',
        data: {
          labels: W.map(w => `W${w.week}`),
          datasets: [
            { type: 'bar', label: 'Current week', data: W.map((_, i) => (i === ci ? kmMax * 1.05 : null)), backgroundColor: 'rgba(250,204,21,0.12)', yAxisID: 'y', barPercentage: 1, categoryPercentage: 1 },
            { label: 'Planned long ride (km)', data: W.map(w => w.longRideKm), borderColor: CONFIG.sportColors.bike, pointRadius: 2, yAxisID: 'y' },
            { label: 'Planned long run (km)', data: W.map(w => w.longRunKm), borderColor: CONFIG.sportColors.run, pointRadius: 2, yAxisID: 'y' },
            ...(R ? [
              { label: 'Actual longest ride', data: W.map(w => weekMax(w, 'bike')), borderColor: 'transparent', backgroundColor: CONFIG.sportColors.bike, pointRadius: 6, pointStyle: 'rectRot', showLine: false, yAxisID: 'y' },
              { label: 'Actual longest run', data: W.map(w => weekMax(w, 'run')), borderColor: 'transparent', backgroundColor: CONFIG.sportColors.run, pointRadius: 6, pointStyle: 'rectRot', showLine: false, yAxisID: 'y' }
            ] : []),
            ...(proj ? [{ label: 'Projected fitness (CTL)', data: proj.weekly.map(v => (v == null ? null : +v.toFixed(1))), borderColor: '#22c55e', borderDash: [6, 4], pointRadius: 0, yAxisID: 'y2', spanGaps: true }] : [])
          ]
        },
        options: {
          interaction: { mode: 'index', intersect: false },
          scales: { y: { beginAtZero: true, title: { display: true, text: 'km' } }, y2: { position: 'right', beginAtZero: true, grid: { display: false }, title: { display: true, text: 'CTL' } } },
          plugins: { legend: { labels: { filter: it => it.text !== 'Current week' } } }
        }
      });
    }
  };

  const UI = {
    state: { csvText: null, planJson: null, result: null, windowDays: 42, tab: 'overview', sort: { key: 'date', dir: -1 } },
    planOnly: false,

    init() {
      const params = new URLSearchParams(global.location.search);
      const view = params.get('view');
      const http = /^https?:$/.test(global.location.protocol);
      // Static deployments open the Training Plan on the root URL. Use ?view=analysis
      // for the full Garmin analysis interface, or ?view=plan for plan-only locally.
      this.planOnly = view === 'plan' || (view == null && http);
      Help.init();
      if (typeof global.Chart === 'undefined') this.error('Chart.js could not be loaded (offline?). Charts will be unavailable.');
      else Charts.setup();
      this.setupDrop('dropCsv', 'fileCsv', f => this.loadCsv(f));
      this.setupDrop('dropPlan', 'filePlan', f => this.loadPlan(f));
      $('btnAnalyze').addEventListener('click', () => this.analyze());
      $('btnFiles').addEventListener('click', () => this.toggleUpload());
      $('btnPrint').addEventListener('click', () => global.print());
      $('windowSelect').addEventListener('change', e => { this.state.windowDays = +e.target.value; this.render(); });
      document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => this.showTab(b.dataset.tab)));
      $('histSport').addEventListener('change', () => this.renderHistory());
      $('histSearch').addEventListener('input', () => this.renderHistory());
      $('workoutMetric').addEventListener('change', () => this.renderWorkoutChart());
      $('btnGuide').addEventListener('click', () => this.openGuide());
      $('guideSearch').addEventListener('input', e => { Help.guide.q = e.target.value; Help.renderGuide(); });
      $('guideViews').addEventListener('click', e => {
        const b = e.target.closest('[data-view]');
        if (!b) return;
        Help.guide.view = b.dataset.view;
        $('guideViews').querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x === b));
        Help.renderGuide();
      });
      $('guideCats').addEventListener('click', e => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        Help.guide.cat = b.dataset.cat;
        Help.renderGuide();
      });
      Help.decorate();
      Help.renderGuide();
      PlanView.bind();
      $('btnPlan').addEventListener('click', () => this.openPlanView());
      if (this.planOnly) {
        document.body.classList.add('plan-only');
        document.title = 'Athlete Training Plan';
        $('athleteName').textContent = 'Athlete Training Plan';
        $('refDate').textContent = 'Your season, weekly schedule and race goals';
        $('dropCsv').hidden = true;
        $('btnAnalyze').hidden = true;
        $('btnFiles').textContent = 'Change plan';
        $('planStatus').textContent = 'Choose a training plan JSON';
        $('dropPlan').querySelector('.muted').textContent = 'Season phases, weekly targets, workouts and race goals.';
        this.state.tab = 'season';
      }
      // Over http(s) the plan next to index.html is loaded automatically; file:// blocks fetch, so upload is used instead.
      if (http) {
        fetch('training_plan.json').then(r => (r.ok ? r.json() : null))
          .then(json => { if (json && !this.state.planJson) this.setPlan(json, 'training_plan.json (auto-loaded)'); })
          .catch(() => {});
      }
    },
    openPlanView() {
      $('dashboard').hidden = false;
      if (!this.state.result) { $('uploadPanel').hidden = true; $('btnFiles').hidden = false; }
      this.showTab('season');
    },
    openGuide() {
      $('dashboard').hidden = false;
      if (!this.state.result) { $('uploadPanel').hidden = true; $('btnFiles').hidden = false; }
      this.showTab('guide');
      $('guideSearch').focus();
    },

    /* ---------- file handling ---------- */
    setupDrop(zoneId, inputId, onFile) {
      const zone = $(zoneId), input = $(inputId);
      zone.addEventListener('click', () => input.click());
      zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
      ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('drag'); }));
      ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('drag'); }));
      zone.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) onFile(f); });
      input.addEventListener('change', () => { if (input.files[0]) onFile(input.files[0]); input.value = ''; });
    },
    readText(file) {
      if (file.size > 25 * 1024 * 1024) return Promise.reject(new Error('File too large (> 25 MB).'));
      return file.text();
    },
    loadCsv(file) {
      this.readText(file).then(text => {
        const rows = CSV.parse(text);
        this.state.csvText = text;
        $('csvStatus').textContent = `✓ ${file.name} — ${Math.max(0, rows.length - 1)} rows`;
        $('dropCsv').classList.add('loaded');
        this.error('');
        this.updateAnalyzeBtn();
      }).catch(e => this.error(e.message));
    },
    loadPlan(file) {
      this.readText(file).then(text => {
        let json;
        try { json = JSON.parse(text); } catch (e) { throw new Error(`Invalid JSON in ${file.name}: ${e.message}`); }
        Plan.normalize(json); // validate early
        this.setPlan(json, file.name);
      }).catch(e => {
        this.error(e.message);
        if (this.planOnly) this.toggleUpload(true);
      });
    },
    setPlan(json, label) {
      if (this.planOnly && !Plan.normalize(json).weeks.length) {
        throw new Error('No dated training weeks found. Include weekly_progression and a season start_date, or dated weekly entries.');
      }
      this.state.planJson = json;
      $('planStatus').textContent = `✓ ${label}`;
      $('dropPlan').classList.add('loaded');
      $('btnPlan').hidden = false;
      this.error('');
      this.updateAnalyzeBtn();
      try { PlanView.render(json, this.state.result); } catch (e) { console.error('[plan]', e); }
      if (this.planOnly) {
        $('athleteName').textContent = PlanView.plan.athlete.name || 'Athlete Training Plan';
        $('refDate').textContent = label;
        $('tabs').hidden = false;
        $('btnPrint').hidden = false;
        this.openPlanView();
        Help.decorate($('planView'));
      }
    },
    updateAnalyzeBtn() { $('btnAnalyze').disabled = !this.state.csvText; },
    error(msg) { const el = $('uploadError'); el.textContent = msg; el.hidden = !msg; },
    toggleUpload(force) {
      const panel = $('uploadPanel');
      const show = force != null ? force : panel.hidden;
      panel.hidden = !show;
      if (!this.state.result) $('dashboard').hidden = show;
    },
    analyze() {
      try {
        this.state.result = Engine.analyze(this.state.csvText, this.state.planJson);
      } catch (e) {
        console.error(e);
        this.error(e.message);
        return;
      }
      this.toggleUpload(false);
      $('btnFiles').hidden = false;
      $('btnPrint').hidden = false;
      $('windowWrap').hidden = false;
      $('tabs').hidden = false;
      $('dashboard').hidden = false;
      this.render();
      this.showTab(this.state.tab);
    },
    showTab(name) {
      this.state.tab = name;
      document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.dataset.tab === name));
      $('dashboard').dataset.tab = name;
      if (name === 'guide') Help.renderGuide();
      requestAnimationFrame(() => Charts.resizeAll());
    },

    /* ---------- helpers ---------- */
    scoreColor(v) { return v >= 75 ? '#22c55e' : v >= 50 ? '#eab308' : v >= 30 ? '#f97316' : '#ef4444'; },
    windowActs(offset = 0) {
      const R = this.state.result, d = this.state.windowDays;
      if (!d) return offset ? [] : R.acts;
      const to = U.addDays(R.ref, -d * offset), from = U.addDays(R.ref, -d * (offset + 1));
      return R.acts.filter(a => a.date > from && a.date <= to);
    },
    windowDays() {
      const R = this.state.result, d = this.state.windowDays;
      return d ? R.load.days.slice(-d) : R.load.days;
    },
    safe(fn, name) {
      try { fn(); } catch (e) { console.error(`[render:${name}]`, e); }
    },
    trendArrow(cur, prev, better = 'higher') {
      if (cur == null || prev == null || !prev) return '';
      const ch = (cur - prev) / Math.abs(prev) * 100;
      if (Math.abs(ch) < 1) return '<span class="trend flat">● 0 %</span>';
      const good = better === 'neutral' ? null : (better === 'higher') === (ch > 0);
      const cls = good == null ? 'flat' : good ? 'up' : 'down';
      return `<span class="trend ${cls}">${ch > 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(0)} %</span>`;
    },
    badge(text, cls) { return `<span class="badge ${cls}">${U.esc(text)}</span>`; },
    sportBadge(s) { return `<span class="sport-dot" style="--c:${CONFIG.sportColors[s]}"></span>${U.esc(CONFIG.sportLabels[s])}`; },
    paceOf(a) {
      if (a.sport === 'swim') return a.paceSec ? `${U.fmtPace(a.paceSec)} /100m` : '—';
      if (a.sport === 'bike') return a.speedKmh ? `${a.speedKmh.toFixed(1)} km/h` : '—';
      if (['run', 'hike'].includes(a.sport)) return a.paceSec ? `${U.fmtPace(a.paceSec)} /km` : '—';
      return '—';
    },

    /* ---------- render orchestration ---------- */
    render() {
      const R = this.state.result;
      if (!R) return;
      const name = R.profile.name || (R.plan.event ? `${R.plan.event} athlete` : 'Athlete');
      $('athleteName').textContent = name;
      $('refDate').textContent = `Analysis date: ${U.fmtDateLong(R.ref)}${R.plan.raceDate ? ` · Race in ${Math.max(0, Math.ceil((R.plan.raceDate - R.ref) / DAY_MS))} days` : ''}`;
      this.safe(() => Help.setValues(this.helpValues(R)), 'helpValues');
      const steps = [
        ['kpis', () => this.renderKpis(R)],
        ['overview', () => this.renderOverview(R)],
        ['readiness', () => this.renderReadiness(R)],
        ['plan', () => this.renderPlan(R)],
        ['load', () => this.renderLoad(R)],
        ['heart', () => this.renderHeart(R)],
        ['running', () => this.renderRunning(R)],
        ['recovery', () => this.renderRecovery(R)],
        ['insights', () => this.renderInsights(R)],
        ['history', () => this.renderHistory()],
        ['season', () => PlanView.render(this.state.planJson, R)],
        ['guide', () => Help.renderGuide()]
      ];
      steps.forEach(([n, fn]) => this.safe(fn, n));
    },

    /** Athlete's own values per reference id, shown in tooltips, modals and the guide. */
    helpValues(R) {
      const d = R.lastDay || {}, rn = R.readinessNow;
      const f = (v, dec = 0, unit = '') => (v == null || !isFinite(v) ? null : { value: v, display: `${(+v).toFixed(dec)}${unit}` });
      const txt = display => ({ value: null, display });
      const recent = R.acts.filter(a => a.date > U.addDays(R.ref, -28));
      const runs = recent.filter(a => a.sport === 'run');
      const swims = recent.filter(a => a.sport === 'swim');
      const dyn = k => { const m = R.dyn.metrics.find(x => x.key === k); return m ? f(m.value, m.decimals, ` ${m.unit}`) : null; };
      const last = key => [...R.acts].reverse().find(a => a[key] != null);
      const zd = Compare.zoneDistFromTimes(Compare.sumZones(recent));
      const zoneTxt = zd ? txt(`Z1–Z2 ${zd.z12.toFixed(0)} % · Z3 ${zd.z3.toFixed(0)} % · Z4–Z5 ${zd.z45.toFixed(0)} %`) : null;
      const runPace = U.mean(runs.map(a => a.paceSec));
      const swimPace = U.mean(swims.map(a => a.paceSec));
      const cssT = Plan.targetAt(R.plan.targets.css, R.ref);
      const lastPc = last('pc'), lastEf = last('ef');
      const vals = {
        vo2max: f(R.vo2Current, 1, ' ml/kg/min'),
        resting_hr: f(R.profile.restHr, 0, ' bpm'),
        max_hr: f(R.profile.maxHr, 0, ' bpm'),
        lthr: txt(`run ${R.profile.lthr.run} · bike ${R.profile.lthr.bike} · swim ${R.profile.lthr.swim} bpm`),
        hr_zones: txt(R.profile.zones.map((z, i) => `Z${i + 1} ${z[0]}–${z[1]}`).join(' · ')),
        avg_hr: f(U.mean(runs.map(a => a.avgHr)), 0, ' bpm (runs, 28 d)'),
        avg_pace: runPace ? txt(`${U.fmtPace(runPace)} /km (runs, 28 d)`) : null,
        cadence: dyn('avgCadence'), stride_length: dyn('strideLength'), gct: dyn('gct'),
        vertical_oscillation: dyn('verticalOscillation'), vertical_ratio: dyn('verticalRatio'), gct_balance: dyn('gctBalance'),
        running_economy: f(R.dyn.score, 0, ' / 100'),
        efficiency_factor: lastEf ? f(lastEf.ef, 2, ' m/min per bpm (last run)') : null,
        performance_condition: lastPc ? { value: lastPc.pc, display: `${U.signed(lastPc.pc, 0)} (last run)` } : null,
        aerobic_te: f(U.mean(recent.map(a => a.aerobicTE)), 1, ' (28-day average)'),
        anaerobic_te: f(U.mean(recent.map(a => a.anaerobicTE)), 1, ' (28-day average)'),
        training_load: f(d.acute7, 0, ' (last 7 days)'),
        acute_load: f(d.atl, 1), chronic_load: f(d.ctl, 1),
        tsb: d.tsb != null ? { value: d.tsb, display: U.signed(d.tsb, 1) } : null,
        acwr: f(d.acwr, 2), monotony: f(d.monotony, 2), strain: f(d.strain, 0),
        recovery_time: f(d.recoveryRemaining, 0, ' h remaining'),
        readiness_score: rn && f(rn.readiness, 0, ' / 100'),
        fitness_score: rn && f(rn.fitness, 0, ' / 100'),
        fatigue_score: rn && f(rn.fatigue, 0, ' / 100'),
        recovery_score: rn && f(rn.recovery, 0, ' / 100'),
        overtraining_risk: rn && f(rn.risk, 0, ' / 100'),
        compliance_score: f(R.compliance.score, 0, ' %'),
        consistency: f(R.consistency, 0, ' / 100'),
        training_status: R.status ? txt(R.status.label) : null,
        swolf: f(U.mean(swims.map(a => a.avgSwolf)), 0, ' (28-day average)'),
        stroke_rate: f(U.mean(swims.map(a => a.avgStrokeRate)), 0, ' strokes/min'),
        swim_efficiency: swimPace ? txt(`${U.fmtPace(swimPace)} /100m average`) : null,
        css: cssT ? txt(`current target ${U.fmtPace(cssT)} /100m${swimPace ? ` · avg swim pace ${U.fmtPace(swimPace)}` : ''}`) : null,
        time_in_zone: zoneTxt, intensity_distribution: zoneTxt,
        training_volume: txt(`${U.fmtHours(U.sum(recent.map(a => a.duration)))} in the last 28 days`)
      };
      Object.keys(vals).forEach(k => { if (!vals[k]) delete vals[k]; });
      return vals;
    },

    /* ---------- KPI cards ---------- */
    renderKpis(R) {
      const W = this.windowActs(), P = this.windowActs(1);
      const sumDur = A => U.sum(A.map(a => a.duration));
      const km = (A, s) => U.sum(A.filter(a => a.sport === s).map(a => a.distanceKm));
      const runPace = A => { const r = A.filter(a => a.sport === 'run' && a.paceSec && a.distanceKm); const k = U.sum(r.map(a => a.distanceKm)); return k ? U.sum(r.map(a => a.paceSec * a.distanceKm)) / k : null; };
      const d = R.lastDay || {};
      const rn = R.readinessNow;
      const lastPc = [...R.acts].reverse().find(a => a.pc != null);
      const te = A => U.mean(A.map(a => a.aerobicTE));
      const cards = [
        { label: 'Training time', help: 'training_volume', value: U.fmtHours(sumDur(W)), sub: `${W.length} sessions`, trend: this.trendArrow(sumDur(W), sumDur(P)) },
        { label: 'Run distance', help: 'training_volume', value: `${km(W, 'run').toFixed(1)} km`, sub: `Swim ${km(W, 'swim').toFixed(1)} · Bike ${km(W, 'bike').toFixed(0)} km`, trend: this.trendArrow(km(W, 'run'), km(P, 'run')) },
        { label: 'Acute load (7 d)', help: 'acute_load', value: U.fmt(d.acute7, 0), sub: `ACWR ${U.fmt(d.acwr, 2)}`, cls: d.acwr > 1.5 ? 'bad' : d.acwr > 1.3 || d.acwr < 0.8 ? 'warn' : 'good' },
        { label: 'Fitness (CTL)', help: 'chronic_load', value: U.fmt(d.ctl, 1), sub: `Fatigue ${U.fmt(d.atl, 1)} · Form ${U.signed(d.tsb, 1)}` },
        { label: 'Plan compliance', help: 'compliance_score', value: R.compliance.score != null ? `${Math.round(R.compliance.score)} %` : '—', sub: R.plan.hasPlan ? 'weighted score' : 'no plan loaded', color: R.compliance.score != null ? this.scoreColor(R.compliance.score) : null },
        { label: 'Readiness', help: 'readiness_score', value: rn ? Math.round(rn.readiness) : '—', sub: rn ? Readiness.label(rn.readiness).label : '', color: rn ? this.scoreColor(rn.readiness) : null },
        { label: 'VO2max (est.)', help: 'vo2max', value: U.fmt(R.vo2Current, 1), sub: R.vo2Target ? `Target ${R.vo2Target.toFixed(1)}` : 'from runs' },
        { label: 'Avg run pace', help: 'avg_pace', value: `${U.fmtPace(runPace(W))} /km`, sub: `Avg HR ${U.fmt(U.mean(W.filter(a => a.sport === 'run').map(a => a.avgHr)), 0)} bpm`, trend: this.trendArrow(runPace(W), runPace(P), 'lower') },
        { label: 'Performance cond.', help: 'performance_condition', value: lastPc ? U.signed(lastPc.pc, 0) : '—', sub: lastPc ? `last run ${U.fmtDate(lastPc.date)}` : 'no runs' },
        { label: 'Recovery left', help: 'recovery_time', value: `${U.fmt(d.recoveryRemaining, 0)} h`, sub: d.recoveryRemaining > 24 ? 'still recovering' : 'recovered', cls: d.recoveryRemaining > 36 ? 'bad' : d.recoveryRemaining > 12 ? 'warn' : 'good' },
        { label: 'Training status', help: 'training_status', value: R.status ? R.status.label : '—', sub: R.status ? R.status.text : '', cls: R.status ? R.status.cls : '', small: true },
        { label: 'Avg aerobic TE', help: 'aerobic_te', value: U.fmt(te(W), 1), sub: Metrics.teLabel(te(W)), trend: this.trendArrow(te(W), te(P), 'neutral') }
      ];
      $('kpiGrid').innerHTML = cards.map(c => `
        <div class="kpi ${c.cls ? 'kpi-' + c.cls : ''}">
          <div class="kpi-label">${U.esc(c.label)} ${Help.icon(c.help)}</div>
          <div class="kpi-value ${c.small ? 'small' : ''}" ${c.color ? `style="color:${c.color}"` : ''}>${U.esc(c.value)}</div>
          <div class="kpi-sub">${U.esc(c.sub || '')} ${c.trend || ''}</div>
        </div>`).join('');
    },

    /* ---------- Overview ---------- */
    renderOverview(R) {
      const c = R.compliance;
      Charts.gauge('g-compliance', c.score);
      $('gv-compliance').textContent = c.score != null ? `${Math.round(c.score)}%` : '—';
      $('complianceBreakdown').innerHTML = c.components.length ? c.components.map(x => `
        <div class="bar-row">
          <span>${Help.linkify(x.name)} <small>${Math.round(x.weight * 100)} %</small></span>
          <div class="bar"><div style="width:${x.score == null ? 0 : x.score}%;background:${x.score == null ? 'transparent' : this.scoreColor(x.score)}"></div></div>
          <b>${x.score == null ? 'n/a' : Math.round(x.score)}</b>
        </div>`).join('') : '<p class="muted">Load a training plan to compute compliance.</p>';

      const rn = R.readinessNow;
      Charts.gauge('g-readiness-ov', rn && rn.readiness);
      $('gv-readiness-ov').textContent = rn ? Math.round(rn.readiness) : '—';
      if (rn) {
        const rl = Readiness.label(rn.readiness), rk = Readiness.riskLabel(rn.risk);
        $('readinessSummary').innerHTML = `
          <p>${this.badge(rl.label, rl.cls)} ${Help.linkify(rl.advice)}</p>
          <ul class="mini-stats">
            <li><span>Fitness ${Help.icon('fitness_score')}</span><b>${Math.round(rn.fitness)}</b></li>
            <li><span>Fatigue ${Help.icon('fatigue_score')}</span><b>${Math.round(rn.fatigue)}</b></li>
            <li><span>Recovery ${Help.icon('recovery_score')}</span><b>${Math.round(rn.recovery)}</b></li>
            <li><span>OT risk ${Help.icon('overtraining_risk')}</span><b>${Math.round(rn.risk)} ${this.badge(rk.label, rk.cls)}</b></li>
          </ul>`;
      }

      const W = this.windowActs();
      const sports = Object.keys(CONFIG.sportLabels).filter(s => W.some(a => a.sport === s));
      if (sports.length) {
        Charts.make('ch-sport', {
          type: 'doughnut',
          data: { labels: sports.map(s => CONFIG.sportLabels[s]), datasets: [{ data: sports.map(s => +(U.sum(W.filter(a => a.sport === s).map(a => a.duration)) / 3600).toFixed(1)), backgroundColor: sports.map(s => CONFIG.sportColors[s]), borderWidth: 0 }] },
          options: { cutout: '60%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: ctx => `${ctx.label}: ${ctx.parsed} h` } } } }
        });
      } else Charts.empty('ch-sport');

      this.weeklyHoursChart('ch-weekHoursOv', R);

      const top = [
        ...R.insights.alerts.map(i => ({ ...i, cls: 'bad', icon: '⚠' })),
        ...R.insights.weaknesses.slice(0, 3).map(i => ({ ...i, cls: 'warn', icon: '▼' })),
        ...R.insights.strengths.slice(0, 3).map(i => ({ ...i, cls: 'good', icon: '▲' })),
        ...R.insights.recommendations.slice(0, 3).map(i => ({ ...i, cls: 'info', icon: '➜' }))
      ];
      $('topInsights').innerHTML = top.map(i => `<li class="insight ${i.cls}"><span class="ico">${i.icon}</span><div><b>${Help.linkify(i.cat)}</b> ${Help.linkify(i.text)}</div></li>`).join('') || '<li class="muted">No insights.</li>';
    },

    weeklyHoursChart(id, R) {
      if (!R.weeks.length) {
        const wk = {};
        R.acts.forEach(a => { const k = U.dayKey(U.addDays(U.startOfDay(a.date), -((a.date.getDay() + 6) % 7))); wk[k] = (wk[k] || 0) + a.duration / 3600; });
        const keys = Object.keys(wk).sort();
        if (!keys.length) return Charts.empty(id);
        return Charts.make(id, { type: 'bar', data: { labels: keys, datasets: [{ label: 'Actual hours', data: keys.map(k => +wk[k].toFixed(1)), backgroundColor: '#60a5fa' }] } });
      }
      Charts.make(id, {
        type: 'bar',
        data: {
          labels: R.weeks.map(w => `W${w.week}${w.inProgress ? '*' : ''}`),
          datasets: [
            { label: 'Planned h', data: R.weeks.map(w => w.planned.hours && +w.planned.hours.toFixed(1)), backgroundColor: 'rgba(148,163,184,0.35)' },
            { label: 'Actual h', data: R.weeks.map(w => +w.actual.hours.toFixed(1)), backgroundColor: R.weeks.map(w => this.scoreColor(w.scores.hours == null ? 50 : w.scores.hours)) }
          ]
        },
        options: { plugins: { tooltip: { callbacks: { afterBody: items => { const w = R.weeks[items[0].dataIndex]; return `${w.phase} · status: ${w.status}${w.inProgress ? ' (in progress, plan prorated)' : ''}`; } } } } }
      });
    },

    /* ---------- Readiness ---------- */
    renderReadiness(R) {
      const rn = R.readinessNow;
      if (!rn) return;
      const g = [
        ['readiness', rn.readiness, false], ['fitness', rn.fitness, false], ['fatigue', rn.fatigue, true],
        ['recovery', rn.recovery, false], ['risk', rn.risk, true]
      ];
      g.forEach(([k, v, inv]) => {
        Charts.gauge('g-' + k, v, inv);
        $('gv-' + k).textContent = Math.round(v);
      });
      const series = R.readinessSeries;
      const prev = series[Math.max(0, series.length - 8)];
      g.forEach(([k, v, inv]) => {
        const d = v - prev[k];
        const good = inv ? d < 0 : d > 0;
        $('gt-' + k).innerHTML = Math.abs(d) < 1 ? '<span class="trend flat">● stable (7 d)</span>'
          : `<span class="trend ${good ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)} vs 7 d ago</span>`;
      });
      const rl = Readiness.label(rn.readiness);
      $('readinessAdvice').innerHTML = `${this.badge(rl.label, rl.cls)} <b>${Help.linkify(rl.advice)}</b>
        <p class="muted">${Help.linkify(`CTL ${rn.ctl.toFixed(1)} · ATL ${rn.atl.toFixed(1)} · TSB ${U.signed(rn.tsb, 1)} · ACWR ${U.fmt(rn.acwr, 2)} · monotony ${U.fmt(rn.monotony, 2)} · recovery remaining ${rn.recoveryRemaining.toFixed(0)} h${rn.efficiency != null ? ` · efficiency factor score ${rn.efficiency.toFixed(0)}` : ''}`)}</p>`;

      Charts.make('ch-radar', {
        type: 'radar',
        data: {
          labels: ['Fitness', 'Freshness', 'Recovery', 'Efficiency', 'Consistency', 'Compliance', 'Low OT risk'],
          datasets: [{
            label: 'Current', data: [rn.fitness, 100 - rn.fatigue, rn.recovery, rn.efficiency == null ? 50 : rn.efficiency, R.consistency, R.compliance.score == null ? 50 : R.compliance.score, 100 - rn.risk].map(v => Math.round(v)),
            backgroundColor: 'rgba(96,165,250,0.25)', borderColor: '#60a5fa', pointBackgroundColor: '#60a5fa'
          }, {
            label: '7 days ago', data: [prev.fitness, 100 - prev.fatigue, prev.recovery, prev.efficiency == null ? 50 : prev.efficiency, R.consistency, R.compliance.score == null ? 50 : R.compliance.score, 100 - prev.risk].map(v => Math.round(v)),
            backgroundColor: 'rgba(148,163,184,0.08)', borderColor: 'rgba(148,163,184,0.6)', borderDash: [4, 4], pointRadius: 0
          }]
        },
        options: { scales: { r: { min: 0, max: 100, ticks: { display: false, stepSize: 25 }, grid: { color: 'rgba(148,163,184,0.15)' }, angleLines: { color: 'rgba(148,163,184,0.15)' }, pointLabels: { color: '#cbd5e1', font: { size: 12 } } } } }
      });

      Charts.make('ch-readinessTrend', {
        type: 'line',
        data: {
          labels: series.map(s => U.fmtDate(s.date)),
          datasets: [
            { label: 'Readiness', data: series.map(s => Math.round(s.readiness)), borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.12)', fill: true, borderWidth: 2, pointRadius: 0 },
            { label: 'Fitness', data: series.map(s => Math.round(s.fitness)), borderColor: '#60a5fa', pointRadius: 0 },
            { label: 'Fatigue', data: series.map(s => Math.round(s.fatigue)), borderColor: '#f97316', pointRadius: 0 },
            { label: 'OT risk', data: series.map(s => Math.round(s.risk)), borderColor: '#ef4444', borderDash: [5, 4], pointRadius: 0 }
          ]
        },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { min: 0, max: 100 } } }
      });

      $('trendTable').innerHTML = R.trends.map(t => `
        <tr>
          <td>${Help.linkify(t.label)}</td>
          <td>${U.esc(t.fmt(t.recent))}</td>
          <td>${U.signed(t.perWeek, t.d || 0)} ${U.esc(t.unit)}/wk</td>
          <td><span class="trend ${t.quality === 'good' ? 'up' : t.quality === 'bad' ? 'down' : 'flat'}">${t.dir === 'up' ? '▲' : t.dir === 'down' ? '▼' : '●'} ${t.dir === 'stable' ? 'stable' : t.quality === 'neutral' ? t.dir : t.quality === 'good' ? 'improving' : 'declining'}</span></td>
          <td>${t.n}</td>
        </tr>`).join('') || '<tr><td colspan="5" class="muted">Not enough data for trends.</td></tr>';
    },

    /* ---------- Plan vs Actual ---------- */
    renderPlan(R) {
      const hasPlan = R.plan.hasPlan && R.weeks.length;
      $('planEmpty').hidden = !!hasPlan;
      $('planContent').hidden = !hasPlan;
      this.renderTargets(R);
      if (!hasPlan) return;
      const W = R.weeks;
      const labels = W.map(w => `W${w.week}${w.inProgress ? '*' : ''}`);
      const grey = 'rgba(148,163,184,0.35)';

      $('weekTable').innerHTML = W.map(w => {
        const pa = (a, p, d = 1) => `${U.fmt(a, d)}<small> / ${U.fmt(p, d)}</small>`;
        const st = { over: ['Over', 'bad'], under: ['Under', 'warn'], 'on-target': ['On target', 'good'], 'in-progress': ['In progress', 'info'], 'n/a': ['n/a', 'info'] }[w.status];
        return `<tr>
          <td><b>W${w.week}</b>${w.recoveryWeek ? ' <small class="muted">rec</small>' : ''}${w.inProgress ? ' <small class="muted">in progress</small>' : ''}</td>
          <td>${U.esc(w.phase)}</td>
          <td>${U.fmtDate(w.start)}</td>
          <td>${this.badge(st[0], st[1])}</td>
          <td>${pa(w.actual.hours, w.planned.hours)}</td>
          <td>${pa(w.actual.swimKm, w.planned.swimKm)}</td>
          <td>${pa(w.actual.bikeKm, w.planned.bikeKm, 0)}</td>
          <td>${pa(w.actual.runKm, w.planned.runKm)}</td>
          <td>${pa(w.actual.load, w.planned.load, 0)}</td>
          <td>${pa(w.actual.zoneDist && w.actual.zoneDist.z12, w.planned.zoneDist && w.planned.zoneDist.z12, 0)}</td>
          <td><b style="color:${this.scoreColor(w.score || 0)}">${U.fmt(w.score, 0)}</b></td>
        </tr>`;
      }).join('');

      this.weeklyHoursChart('ch-hours', R);

      const sp = ['swim', 'bike', 'run'];
      Charts.make('ch-distance', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            ...sp.map(s => ({ label: `${CONFIG.sportLabels[s]} plan`, stack: 'Planned', data: W.map(w => w.planned[s + 'Km'] && +w.planned[s + 'Km'].toFixed(1)), backgroundColor: alpha(CONFIG.sportColors[s], 0.3) })),
            ...sp.map(s => ({ label: `${CONFIG.sportLabels[s]} actual`, stack: 'Actual', data: W.map(w => +w.actual[s + 'Km'].toFixed(1)), backgroundColor: CONFIG.sportColors[s] }))
          ]
        },
        options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: 'km' } } } }
      });

      Charts.make('ch-loadCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Planned load', data: W.map(w => w.planned.load && Math.round(w.planned.load)), backgroundColor: grey },
            { label: 'Actual load', data: W.map(w => Math.round(w.actual.load)), backgroundColor: '#a78bfa' },
            { type: 'line', label: 'Load compliance %', data: W.map(w => w.scores.load), yAxisID: 'y2', borderColor: '#22c55e', pointRadius: 4 }
          ]
        },
        options: { scales: { y: { beginAtZero: true }, y2: { position: 'right', min: 0, max: 100, grid: { display: false } } } }
      });

      Charts.make('ch-elevCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Planned elevation (m)', data: W.map(w => w.planned.elevation && Math.round(w.planned.elevation)), backgroundColor: grey },
            { label: 'Actual elevation (m)', data: W.map(w => Math.round(w.actual.elevation)), backgroundColor: '#fb923c' }
          ]
        }
      });

      const hasPaceRange = W.some(w => w.planned.runPaceRange);
      const paceVals = U.valid(W.flatMap(w => [w.actual.runPace, ...(w.planned.runPaceRange || [])]));
      Charts.make('ch-paceCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            ...(hasPaceRange ? [{ label: 'Planned pace range', data: W.map(w => w.planned.runPaceRange), backgroundColor: 'rgba(34,197,94,0.25)', borderColor: '#22c55e', borderWidth: 1, barPercentage: 0.6 }] : []),
            { type: 'line', label: 'Actual avg run pace', data: W.map(w => w.actual.runPace), borderColor: '#f87171', backgroundColor: '#f87171', pointRadius: 5, spanGaps: true }
          ]
        },
        options: {
          scales: { y: Charts.paceAxis({ title: { display: true, text: 'min/km' }, min: paceVals.length ? Math.min(...paceVals) - 20 : undefined, max: paceVals.length ? Math.max(...paceVals) + 20 : undefined }) },
          plugins: { tooltip: { callbacks: { label: ctx => Array.isArray(ctx.raw) ? `Plan: ${U.fmtPace(ctx.raw[0])}–${U.fmtPace(ctx.raw[1])} /km` : `Actual: ${U.fmtPace(ctx.raw)} /km` } } }
        }
      });

      const zd = (w, src) => (w[src].zoneDist ? w[src].zoneDist : { z12: null, z3: null, z45: null });
      const zLabels = [['z12', 'Z1–Z2', CONFIG.zoneColors[1]], ['z3', 'Z3', CONFIG.zoneColors[2]], ['z45', 'Z4–Z5', CONFIG.zoneColors[4]]];
      Charts.make('ch-zoneCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            ...zLabels.map(([k, l, c]) => ({ label: `${l} plan`, stack: 'Planned', data: W.map(w => zd(w, 'planned')[k]), backgroundColor: alpha(c, 0.3) })),
            ...zLabels.map(([k, l, c]) => ({ label: `${l} actual`, stack: 'Actual', data: W.map(w => zd(w, 'actual')[k]), backgroundColor: c }))
          ]
        },
        options: {
          scales: { x: { stacked: true }, y: { stacked: true, max: 100, title: { display: true, text: '% of time' } } },
          plugins: { tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${U.fmt(ctx.raw, 0)} %` } } }
        }
      });

      const runs = R.acts.filter(a => a.sport === 'run' && a.avgCadence);
      const cad = R.plan.targets.dynamics.cadence;
      if (runs.length) {
        const rangeFor = a => { const w = Plan.weekFor(R.plan, a.date); return (w && w.cadenceRange) || (cad ? [cad - 3, cad + 3] : null); };
        Charts.make('ch-cadenceCmp', {
          type: 'line',
          data: {
            labels: runs.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: 'Actual cadence', data: runs.map(a => a.avgCadence), borderColor: '#f87171', pointRadius: 4 },
              { label: 'Planned min', data: runs.map(a => (rangeFor(a) || [])[0]), borderColor: '#22c55e', borderDash: [6, 4], pointRadius: 0 },
              { label: 'Planned max', data: runs.map(a => (rangeFor(a) || [])[1]), borderColor: '#22c55e', borderDash: [2, 4], pointRadius: 0, fill: '-1', backgroundColor: 'rgba(34,197,94,0.08)' }
            ]
          },
          options: { scales: { y: { title: { display: true, text: 'spm' } } } }
        });
      } else Charts.empty('ch-cadenceCmp', 'No run cadence data');

      Charts.make('ch-recoveryCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Max avg recovery h (plan)', data: W.map(w => w.planned.recovery && w.planned.recovery.maxAvgRecoveryHours), backgroundColor: grey },
            { label: 'Avg recovery h (actual)', data: W.map(w => w.actual.avgRecovery && +w.actual.avgRecovery.toFixed(1)), backgroundColor: '#38bdf8' },
            { type: 'line', label: 'ACWR (actual)', data: W.map(w => w.actual.acwr && +w.actual.acwr.toFixed(2)), yAxisID: 'y2', borderColor: '#f97316', pointRadius: 4 },
            { type: 'line', label: 'ACWR plan max', data: W.map(w => w.planned.recovery && w.planned.recovery.acwrRange[1]), yAxisID: 'y2', borderColor: '#ef4444', borderDash: [6, 4], pointRadius: 0 },
            { type: 'line', label: 'TSB (actual)', data: W.map(w => w.actual.tsb && +w.actual.tsb.toFixed(1)), yAxisID: 'y3', borderColor: '#a78bfa', pointRadius: 3 }
          ]
        },
        options: {
          scales: {
            y: { title: { display: true, text: 'hours' } },
            y2: { position: 'right', min: 0, max: 2, grid: { display: false }, title: { display: true, text: 'ACWR' } },
            y3: { display: false }
          }
        }
      });

      this.renderWorkoutChart();
      this.renderWorkoutTable(R);
    },

    renderTargets(R) {
      const t = R.plan.targets, ref = R.ref, cards = [];
      const vo2T = Plan.targetAt(t.vo2max, ref);
      if (vo2T != null || R.vo2Current != null) cards.push({ label: 'VO2max', actual: U.fmt(R.vo2Current, 1), target: U.fmt(vo2T, 1), score: vo2T && R.vo2Current ? U.clamp(R.vo2Current / vo2T * 100, 0, 100) : null, note: 'estimated from runs (HR + pace)' });
      const swims = R.acts.filter(a => a.sport === 'swim' && a.paceSec && a.date > U.addDays(ref, -28));
      const cssT = Plan.targetAt(t.css, ref);
      if (cssT != null || swims.length) {
        const p = U.mean(swims.map(a => a.paceSec));
        cards.push({ label: 'Swim pace vs CSS', actual: `${U.fmtPace(p)}/100m`, target: `${U.fmtPace(cssT)}/100m`, score: p && cssT ? (p <= cssT ? 100 : U.clamp(100 - (p - cssT) / 15 * 100, 0, 100)) : null, note: 'avg pace (moving) of last 28 d' });
      }
      const ftpT = Plan.targetAt(t.ftp, ref);
      if (ftpT != null) {
        const np = U.valid(R.acts.filter(a => a.sport === 'bike').map(a => a.normPower || a.avgPower));
        cards.push({ label: 'FTP', actual: np.length ? `${Math.round(Math.max(...np) * 0.95)} W (est.)` : 'no power', target: `${Math.round(ftpT)} W`, score: np.length ? U.clamp(Math.max(...np) * 0.95 / ftpT * 100, 0, 100) : null, note: '95 % of best ride power' });
      }
      R.dyn.metrics.forEach(m => {
        if (m.target == null) return;
        cards.push({ label: m.label, actual: `${m.value.toFixed(m.decimals)} ${m.unit}`, target: `${m.target} ${m.unit}`, score: m.score, note: `${m.n} runs · ${m.band || ''}` });
      });
      const rt = R.plan.raceTargets;
      $('targetCards').innerHTML = cards.map(c => `
        <div class="target-card">
          <div class="kpi-label">${Help.linkify(c.label)}</div>
          <div class="target-vals"><b>${U.esc(c.actual)}</b><span>target ${U.esc(c.target)}</span></div>
          <div class="bar"><div style="width:${c.score || 0}%;background:${this.scoreColor(c.score || 0)}"></div></div>
          <small class="muted">${U.esc(c.note)}</small>
        </div>`).join('') + (rt ? `
        <div class="target-card race">
          <div class="kpi-label">Race goals</div>
          ${Object.entries(rt).map(([k, v]) => `<div class="race-row"><span>${U.esc(k.replace(/_/g, ' '))}</span><b>${U.esc(v)}</b></div>`).join('')}
        </div>` : '') || '<p class="muted">No targets defined in plan.</p>';
    },

    renderWorkoutChart() {
      const R = this.state.result;
      if (!R || !R.workouts.list.length) { Charts.empty('ch-workoutCmp', 'No planned workouts in the plan'); return; }
      const metric = $('workoutMetric').value;
      const L = R.workouts.list.filter(w => w.status !== 'upcoming');
      const defs = {
        duration: { unit: 'min', p: w => w.durationMin, a: w => w.actual && w.actual.duration / 60 },
        distance: { unit: 'km', p: w => w.distanceKm, a: w => w.actual && w.actual.distanceKm },
        load: { unit: 'load', p: w => w.load, a: w => w.actual && w.actual.load },
        hr: { unit: 'bpm', p: w => w.hrBounds, a: w => w.actual && w.actual.avgHr, range: true },
        pace: { unit: 'min/km · /100m', p: w => w.paceRange, a: w => w.actual && w.sport !== 'bike' ? w.actual.paceSec : null, range: true, pace: true },
        cadence: { unit: 'spm', p: w => w.cadenceRange, a: w => w.actual && w.actual.cadence, range: true },
        elevation: { unit: 'm', p: w => w.elevation, a: w => w.actual && w.actual.ascent },
        recovery: { unit: 'h', p: w => w.recoveryHours, a: w => w.actual && w.actual.recoveryH }
      };
      const d = defs[metric];
      const list = L.filter(w => d.p(w) != null || d.a(w) != null);
      if (!list.length) { Charts.empty('ch-workoutCmp', 'No planned values for this metric'); return; }
      const fmtV = v => (d.pace ? U.fmtPace(v) : U.fmt(v, metric === 'distance' ? 1 : 0));
      const rv = U.valid(list.flatMap(w => [d.a(w), ...(d.range ? (d.p(w) || []) : [])]));
      const pad = d.pace ? 20 : 5;
      const bounds = d.range && rv.length ? { min: Math.min(...rv) - pad, max: Math.max(...rv) + pad } : { beginAtZero: true };
      Charts.make('ch-workoutCmp', {
        type: 'bar',
        data: {
          labels: list.map(w => `${U.fmtDate(w.date)} ${CONFIG.sportLabels[w.sport]}`),
          datasets: [
            { label: `Planned (${d.unit})`, data: list.map(w => d.p(w)), backgroundColor: d.range ? 'rgba(34,197,94,0.25)' : 'rgba(148,163,184,0.35)', borderColor: '#22c55e', borderWidth: d.range ? 1 : 0 },
            d.range
              ? { type: 'line', label: 'Actual', data: list.map(w => d.a(w)), borderColor: '#f87171', backgroundColor: '#f87171', showLine: false, pointRadius: 6 }
              : { label: `Actual (${d.unit})`, data: list.map(w => d.a(w)), backgroundColor: list.map(w => (w.actual ? CONFIG.sportColors[w.sport] : 'transparent')) }
          ]
        },
        options: {
          scales: { y: d.pace ? Charts.paceAxis(bounds) : bounds },
          plugins: { tooltip: { callbacks: { label: ctx => Array.isArray(ctx.raw) ? `Plan: ${fmtV(ctx.raw[0])}–${fmtV(ctx.raw[1])}` : `${ctx.dataset.label}: ${fmtV(ctx.raw)}`, afterBody: items => { const w = list[items[0].dataIndex]; return `${w.title} · ${w.status}${w.score != null ? ` · score ${Math.round(w.score)}` : ''}`; } } } }
        }
      });
    },

    renderWorkoutTable(R) {
      const st = { completed: 'good', partial: 'warn', 'off-target': 'bad', missed: 'bad', upcoming: 'info', today: 'info' };
      const rows = R.workouts.list.map(w => {
        const a = w.actual;
        const paceP = w.sport === 'bike' ? (w.speedRange ? `${w.speedRange[0]}–${w.speedRange[1]} km/h` : '—') : (w.paceRange ? `${U.fmtPace(w.paceRange[0])}–${U.fmtPace(w.paceRange[1])}` : '—');
        const paceA = !a ? '—' : w.sport === 'bike' ? (a.speedKmh ? `${a.speedKmh.toFixed(1)} km/h` : '—') : U.fmtPace(a.paceSec);
        return `<tr>
          <td>${U.fmtDate(w.date)}${w.key ? ' <span class="key">★</span>' : ''}</td>
          <td>${this.sportBadge(w.sport)}</td>
          <td>${U.esc(w.title)}<br><small class="muted">${U.esc(a ? a.title : w.notes)}</small></td>
          <td>${this.badge(w.status, st[w.status])}</td>
          <td>${U.fmt(a && a.duration / 60, 0)}<small> / ${U.fmt(w.durationMin, 0)}</small></td>
          <td>${U.fmt(a && a.distanceKm, 1)}<small> / ${U.fmt(w.distanceKm, 1)}</small></td>
          <td>${paceA}<small> / ${paceP}</small></td>
          <td>${U.fmt(a && a.avgHr, 0)}<small> / ${w.hrBounds ? `${w.hrBounds[0]}–${w.hrBounds[1]}` : '—'}</small></td>
          <td>${U.fmt(a && a.load, 0)}<small> / ${U.fmt(w.load, 0)}</small></td>
          <td><b style="color:${w.score != null ? this.scoreColor(w.score) : 'inherit'}">${U.fmt(w.score, 0)}</b></td>
        </tr>`;
      });
      $('workoutTable').innerHTML = rows.join('') || '<tr><td colspan="10" class="muted">No planned workouts defined (add "planned_workouts" to the plan).</td></tr>';
      const un = R.workouts.unplanned;
      $('unplannedNote').textContent = un.length ? `Unplanned sessions: ${un.map(a => `${U.fmtDate(a.date)} ${a.title}`).join(' · ')}` : '';
    },

    /* ---------- Load ---------- */
    renderLoad(R) {
      const days = this.windowDays();
      if (!days.length) return;
      const labels = days.map(d => U.fmtDate(d.date));
      Charts.make('ch-load', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Daily load', data: days.map(d => Math.round(d.load)), backgroundColor: 'rgba(167,139,250,0.55)', yAxisID: 'y' },
            { type: 'line', label: 'Fitness (CTL)', data: days.map(d => +d.ctl.toFixed(1)), borderColor: '#60a5fa', pointRadius: 0, borderWidth: 2, yAxisID: 'y' },
            { type: 'line', label: 'Fatigue (ATL)', data: days.map(d => +d.atl.toFixed(1)), borderColor: '#f97316', pointRadius: 0, borderWidth: 2, yAxisID: 'y' },
            { type: 'line', label: 'Form (TSB)', data: days.map(d => +d.tsb.toFixed(1)), borderColor: '#22c55e', borderDash: [5, 4], pointRadius: 0, yAxisID: 'y2' }
          ]
        },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { title: { display: true, text: 'load' } }, y2: { position: 'right', grid: { display: false }, title: { display: true, text: 'TSB' } } } }
      });
      Charts.make('ch-acwr', {
        type: 'line',
        data: {
          labels,
          datasets: [
            { label: 'ACWR', data: days.map(d => d.acwr && +d.acwr.toFixed(2)), borderColor: '#f97316', pointRadius: 2, borderWidth: 2, spanGaps: true },
            { label: 'Sweet spot min 0.8', data: days.map(() => 0.8), borderColor: '#22c55e', borderDash: [4, 4], pointRadius: 0, borderWidth: 1 },
            { label: 'Caution 1.3', data: days.map(() => 1.3), borderColor: '#eab308', borderDash: [4, 4], pointRadius: 0, borderWidth: 1, fill: '-1', backgroundColor: 'rgba(34,197,94,0.07)' },
            { label: 'Danger 1.5', data: days.map(() => 1.5), borderColor: '#ef4444', borderDash: [4, 4], pointRadius: 0, borderWidth: 1 }
          ]
        },
        options: { scales: { y: { suggestedMin: 0.4, suggestedMax: 1.8 } } }
      });
      Charts.make('ch-monotony', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Weekly strain', data: days.map(d => d.strain && Math.round(d.strain)), backgroundColor: 'rgba(248,113,113,0.45)' },
            { type: 'line', label: 'Monotony', data: days.map(d => d.monotony && +d.monotony.toFixed(2)), borderColor: '#facc15', yAxisID: 'y2', pointRadius: 0, spanGaps: true },
            { type: 'line', label: 'Monotony limit 2.0', data: days.map(() => 2), borderColor: '#ef4444', borderDash: [4, 4], yAxisID: 'y2', pointRadius: 0 }
          ]
        },
        options: { scales: { y: { beginAtZero: true, title: { display: true, text: 'strain' } }, y2: { position: 'right', min: 0, suggestedMax: 3, grid: { display: false } } } }
      });

      const W = this.windowActs();
      const teBins = ['Recovery', 'Maintaining', 'Improving', 'Highly improving', 'Overreaching'];
      const sports = Object.keys(CONFIG.sportLabels).filter(s => W.some(a => a.sport === s && a.aerobicTE != null));
      if (sports.length) {
        Charts.make('ch-te', {
          type: 'bar',
          data: { labels: teBins, datasets: sports.map(s => ({ label: CONFIG.sportLabels[s], data: teBins.map(b => W.filter(a => a.sport === s && a.teLabel === b).length), backgroundColor: CONFIG.sportColors[s] })) },
          options: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 }, title: { display: true, text: 'sessions' } } } }
        });
      } else Charts.empty('ch-te', 'No Training Effect data');
      const ints = ['Recovery', 'Endurance', 'Tempo', 'Threshold', 'VO2max'];
      const ic = ['#7dd3fc', '#34d399', '#facc15', '#fb923c', '#ef4444'];
      Charts.make('ch-intensity', {
        type: 'doughnut',
        data: { labels: ints, datasets: [{ data: ints.map(i => +(U.sum(W.filter(a => a.intensity === i).map(a => a.duration)) / 3600).toFixed(1)), backgroundColor: ic, borderWidth: 0 }] },
        options: { cutout: '55%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: ctx => `${ctx.label}: ${ctx.parsed} h` } } } }
      });
    },

    /* ---------- Heart rate ---------- */
    renderHeart(R) {
      const W = this.windowActs();
      const zt = Compare.sumZones(W);
      const zl = R.profile.zones.map((z, i) => `Z${i + 1} (${z[0]}–${z[1]})`);
      if (zt) {
        Charts.make('ch-zones', {
          type: 'doughnut',
          data: { labels: zl, datasets: [{ data: zt.map(t => +(t / 3600).toFixed(2)), backgroundColor: CONFIG.zoneColors, borderWidth: 0 }] },
          options: { cutout: '55%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: ctx => `${ctx.label}: ${ctx.parsed} h (${(ctx.parsed / (U.sum(zt) / 3600) * 100).toFixed(0)} %)` } } } }
        });
      } else Charts.empty('ch-zones', 'No HR data');

      const wk = {};
      W.forEach(a => {
        if (!a.zoneTimes) return;
        const k = U.dayKey(U.addDays(U.startOfDay(a.date), -((a.date.getDay() + 6) % 7)));
        wk[k] = wk[k] || [0, 0, 0, 0, 0];
        a.zoneTimes.forEach((t, i) => { wk[k][i] += t / 3600; });
      });
      const keys = Object.keys(wk).sort();
      if (keys.length) {
        Charts.make('ch-zonesWeekly', {
          type: 'bar',
          data: { labels: keys.map(k => `wk ${U.fmtDate(U.parseDate(k))}`), datasets: [0, 1, 2, 3, 4].map(i => ({ label: `Z${i + 1}`, data: keys.map(k => +wk[k][i].toFixed(2)), backgroundColor: CONFIG.zoneColors[i] })) },
          options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: 'hours' } } } }
        });
      } else Charts.empty('ch-zonesWeekly', 'No HR data');

      const runs = W.filter(a => a.ef);
      if (runs.length) {
        const reg = U.linReg(runs.map((a, i) => ({ x: i, y: a.ef })));
        Charts.make('ch-ef', {
          type: 'line',
          data: {
            labels: runs.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: 'Efficiency factor (m/min per bpm)', data: runs.map(a => +a.ef.toFixed(3)), borderColor: '#34d399', pointRadius: 4 },
              ...(reg ? [{ label: 'Trend', data: runs.map((_, i) => +(reg.intercept + reg.slope * i).toFixed(3)), borderColor: 'rgba(148,163,184,0.7)', borderDash: [6, 4], pointRadius: 0 }] : [])
            ]
          }
        });
      } else Charts.empty('ch-ef', 'Need runs ≥ 8 min with HR');

      const pts = W.filter(a => a.sport === 'run' && a.paceSec && a.avgHr && a.duration >= 480);
      if (pts.length) {
        Charts.make('ch-hrPace', {
          type: 'scatter',
          data: { datasets: [{ label: 'Runs', data: pts.map(a => ({ x: a.paceSec, y: a.avgHr, d: a.date })), backgroundColor: pts.map((_, i) => alpha('#f87171', 0.3 + 0.7 * (i + 1) / pts.length)), pointRadius: 6 }] },
          options: {
            scales: { x: Charts.paceAxis({ title: { display: true, text: 'pace (min/km) — newer runs darker' } }), y: { title: { display: true, text: 'avg HR (bpm)' } } },
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => `${U.fmtDate(ctx.raw.d)}: ${U.fmtPace(ctx.raw.x)} /km @ ${ctx.raw.y} bpm` } } }
          }
        });
      } else Charts.empty('ch-hrPace', 'No run HR data');

      const zd = Compare.zoneDistFromTimes(zt);
      $('hrSummary').innerHTML = `
        <li><span>Max HR ${Help.icon('max_hr')} (${U.esc(R.profile.maxHrSource)})</span><b>${R.profile.maxHr} bpm</b></li>
        <li><span>Resting HR ${Help.icon('resting_hr')}</span><b>${R.profile.restHr} bpm</b></li>
        <li><span>LTHR run / bike / swim ${Help.icon('lthr')}</span><b>${R.profile.lthr.run} / ${R.profile.lthr.bike} / ${R.profile.lthr.swim}</b></li>
        <li><span>Time Z1–Z2 / Z3 / Z4–Z5 ${Help.icon('time_in_zone')}</span><b>${zd ? `${zd.z12.toFixed(0)} / ${zd.z3.toFixed(0)} / ${zd.z45.toFixed(0)} %` : '—'}</b></li>
        <li><span>Sessions with HR ${Help.icon('hr')}</span><b>${W.filter(a => a.avgHr).length} / ${W.length}</b></li>`;
    },

    /* ---------- Running ---------- */
    renderRunning(R) {
      const W = this.windowActs();
      const runs = W.filter(a => a.sport === 'run' && a.paceSec);
      if (runs.length) {
        Charts.make('ch-pace', {
          type: 'line',
          data: {
            labels: runs.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: 'Avg pace', data: runs.map(a => a.paceSec), borderColor: '#f87171', pointRadius: 4, borderWidth: 2 },
              { label: 'Best pace', data: runs.map(a => a.bestPaceSec), borderColor: 'rgba(248,113,113,0.45)', borderDash: [4, 4], pointRadius: 2 },
              { label: 'Avg HR', data: runs.map(a => a.avgHr), borderColor: '#60a5fa', yAxisID: 'y2', pointRadius: 2 }
            ]
          },
          options: {
            interaction: { mode: 'index', intersect: false },
            scales: { y: Charts.paceAxis({ title: { display: true, text: 'min/km' } }), y2: { position: 'right', grid: { display: false }, title: { display: true, text: 'bpm' } } },
            plugins: { tooltip: { callbacks: { label: ctx => ctx.dataset.yAxisID === 'y2' ? `Avg HR: ${ctx.raw} bpm` : `${ctx.dataset.label}: ${U.fmtPace(ctx.raw)} /km`, afterBody: items => { const a = runs[items[0].dataIndex]; return `${a.title} · ${U.fmt(a.distanceKm, 2)} km`; } } } }
          }
        });
      } else Charts.empty('ch-pace', 'No runs in window');

      const pcRuns = W.filter(a => a.pc != null);
      if (pcRuns.length) {
        Charts.make('ch-pc', {
          type: 'bar',
          data: { labels: pcRuns.map(a => U.fmtDate(a.date)), datasets: [{ label: 'Performance condition', data: pcRuns.map(a => a.pc), backgroundColor: pcRuns.map(a => (a.pc >= 0 ? '#22c55e' : '#ef4444')) }] },
          options: { scales: { y: { suggestedMin: -10, suggestedMax: 10 } }, plugins: { legend: { display: false } } }
        });
      } else Charts.empty('ch-pc', 'Need runs ≥ 8 min with HR');

      const vRuns = W.filter(a => a.vo2 != null);
      if (vRuns.length) {
        Charts.make('ch-vo2', {
          type: 'line',
          data: {
            labels: vRuns.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: 'Per-run estimate', data: vRuns.map(a => +a.vo2.toFixed(1)), borderColor: 'transparent', backgroundColor: 'rgba(52,211,153,0.5)', pointRadius: 4, showLine: false },
              { label: 'VO2max (rolling median)', data: vRuns.map(a => +a.vo2Smooth.toFixed(1)), borderColor: '#34d399', borderWidth: 2, pointRadius: 0 },
              { label: 'Plan target', data: vRuns.map(a => { const t = Plan.targetAt(R.plan.targets.vo2max, a.date); return t && +t.toFixed(1); }), borderColor: '#facc15', borderDash: [6, 4], pointRadius: 0 }
            ]
          }
        });
      } else Charts.empty('ch-vo2', 'Need runs ≥ 15 min with HR');

      const dynRuns = W.filter(a => a.sport === 'run');
      const t = R.plan.targets.dynamics;
      Object.entries(CONFIG.dynamics).forEach(([key, def]) => {
        const id = `ch-dyn-${key}`;
        const rs = dynRuns.filter(a => a[key] != null);
        if (!rs.length) return Charts.empty(id, `No ${def.label.toLowerCase()} data`);
        const target = t[def.target] != null ? t[def.target] : (def.better === 'center' ? 50 : null);
        Charts.make(id, {
          type: 'line',
          data: {
            labels: rs.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: `${def.label} (${def.unit})`, data: rs.map(a => a[key]), borderColor: '#f87171', backgroundColor: '#f87171', pointRadius: 3 },
              ...(target != null ? [{ label: 'Target', data: rs.map(() => target), borderColor: '#22c55e', borderDash: [6, 4], pointRadius: 0 }] : [])
            ]
          },
          options: { plugins: { legend: { labels: { boxWidth: 8 } } } }
        });
      });

      $('economyCards').innerHTML = R.dyn.metrics.map(m => `
        <div class="eco-card band-${m.band || 'na'}">
          <div class="kpi-label">${U.esc(m.label)} ${Help.icon(DYN_HELP[m.key])}</div>
          <div class="eco-val">${m.value.toFixed(m.decimals)} <small>${U.esc(m.unit)}</small></div>
          <div class="eco-meta">${m.target != null ? `target ${m.target}` : 'no target'} · <span class="band">${U.esc(m.band || 'n/a')}</span></div>
          <div class="bar"><div style="width:${m.score || 0}%;background:${this.scoreColor(m.score || 0)}"></div></div>
        </div>`).join('') + (R.dyn.score != null ? `<div class="eco-card total"><div class="kpi-label">Economy score</div><div class="eco-val" style="color:${this.scoreColor(R.dyn.score)}">${Math.round(R.dyn.score)}</div><div class="eco-meta">vs plan targets (28 d)</div></div>` : '') ||
        '<p class="muted">No running dynamics in this export.</p>';
    },

    /* ---------- Recovery ---------- */
    renderRecovery(R) {
      const days = this.windowDays();
      if (!days.length) return;
      Charts.make('ch-recTimeline', {
        type: 'bar',
        data: {
          labels: days.map(d => U.fmtDate(d.date)),
          datasets: [
            { type: 'line', label: 'Recovery remaining (h, end of day)', data: days.map(d => Math.round(d.recoveryRemaining)), borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.12)', fill: true, pointRadius: 0, yAxisID: 'y' },
            { label: 'Daily load', data: days.map(d => Math.round(d.load)), backgroundColor: 'rgba(167,139,250,0.45)', yAxisID: 'y2' }
          ]
        },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { title: { display: true, text: 'hours' } }, y2: { position: 'right', grid: { display: false }, title: { display: true, text: 'load' } } } }
      });
      const W = this.windowActs();
      Charts.make('ch-recActivity', {
        type: 'bar',
        data: { labels: W.map(a => `${U.fmtDate(a.date)} ${CONFIG.sportLabels[a.sport]}`), datasets: [{ label: 'Recovery time (h)', data: W.map(a => Math.round(a.recoveryH)), backgroundColor: W.map(a => CONFIG.sportColors[a.sport]) }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: ctx => { const a = W[ctx.dataIndex]; return `${a.title} · TE ${U.fmt(a.aerobicTE, 1)} · load ${U.fmt(a.load, 0)} (${a.recoverySource})`; } } } } }
      });
      const d = R.lastDay;
      const last7 = R.load.days.slice(-7);
      const rest7 = last7.filter(x => x.load === 0).length;
      const hrT = R.trends.find(t => t.key === 'avgHr' && t.sport === 'run');
      const items = [
        ['Recovery remaining', `${Math.round(d.recoveryRemaining)} h`, d.recoveryRemaining > 36 ? 'bad' : d.recoveryRemaining > 12 ? 'warn' : 'good', 'recovery_time'],
        ['Rest days (7 d)', `${rest7}`, rest7 === 0 ? 'bad' : rest7 >= 1 ? 'good' : 'warn', 'rest_day'],
        ['Form (TSB)', U.signed(d.tsb, 1), d.tsb < -30 ? 'bad' : d.tsb < -10 ? 'warn' : 'good', 'tsb'],
        ['ACWR', U.fmt(d.acwr, 2), d.acwr > 1.5 ? 'bad' : d.acwr > 1.3 || d.acwr < 0.8 ? 'warn' : 'good', 'acwr'],
        ['Monotony', U.fmt(d.monotony, 2), d.monotony > 2 ? 'bad' : d.monotony > 1.5 ? 'warn' : 'good', 'monotony'],
        ['Strain (7 d)', U.fmt(d.strain, 0), 'info', 'strain'],
        ['Run HR trend', hrT ? `${U.signed(hrT.perWeek, 1)} bpm/wk` : '—', 'info', 'hr_drift'],
        ['Hard sessions (TE ≥ 4, 7 d)', `${R.acts.filter(a => a.aerobicTE >= 4 && a.date > U.addDays(R.ref, -7)).length}`, 'info', 'training_effect']
      ];
      $('recoveryCards').innerHTML = items.map(([l, v, c, h]) => `<div class="kpi kpi-${c}"><div class="kpi-label">${U.esc(l)} ${Help.icon(h)}</div><div class="kpi-value">${U.esc(v)}</div></div>`).join('');
    },

    /* ---------- Insights ---------- */
    renderInsights(R) {
      const list = (id, arr, cls, icon) => {
        $(id).innerHTML = arr.map(i => `<li class="insight ${cls}"><span class="ico">${icon}</span><div><b>${Help.linkify(i.cat)}</b> ${Help.linkify(i.text)}</div></li>`).join('') || '<li class="muted">None.</li>';
      };
      list('list-alerts', R.insights.alerts, 'bad', '⚠');
      list('list-strengths', R.insights.strengths, 'good', '▲');
      list('list-weaknesses', R.insights.weaknesses, 'warn', '▼');
      list('list-recs', R.insights.recommendations, 'info', '➜');
      $('analysisSections').innerHTML = R.sections.map(s => `
        <div class="card"><h3>${Help.linkify(s.title)}</h3><ul class="plain">${s.items.map(i => `<li>${Help.linkify(i)}</li>`).join('')}</ul></div>`).join('');
      const info = R.parsed;
      $('dataNotes').innerHTML = `
        <li>${R.allActs.length} activities parsed${info.skipped ? `, ${info.skipped} rows skipped` : ''}; ${Object.keys(info.map).length} Garmin columns recognised.</li>
        ${info.unmapped.length ? `<li>Unrecognised columns (kept in raw data): ${U.esc(info.unmapped.join(', '))}</li>` : ''}
        <li>Load source: ${U.esc([...new Set(R.acts.map(a => a.loadSource))].join(', '))}. HR zones ${R.acts.some(a => a.zonesEstimated) ? 'estimated from avg/max HR' : 'from export'}.</li>
        ${R.enrichInfo.indoorSpeed ? `<li>Indoor ride distance estimated at ${R.enrichInfo.indoorSpeed.toFixed(1)} km/h.</li>` : ''}`;
    },

    /* ---------- History ---------- */
    historyCols: [
      { key: 'date', label: 'Date', get: a => a.date, fmt: a => `${U.fmtDate(a.date)} <small class="muted">${pad2(a.date.getHours())}:${pad2(a.date.getMinutes())}</small>` },
      { key: 'sport', label: 'Sport', get: a => a.sport, fmt: a => UI.sportBadge(a.sport) },
      { key: 'title', label: 'Title', get: a => a.title, fmt: a => U.esc(a.title) },
      { key: 'duration', label: 'Time', get: a => a.duration, fmt: a => U.fmtHMS(a.duration) },
      { key: 'distanceKm', label: 'Dist km', get: a => a.distanceKm, fmt: a => `${U.fmt(a.distanceKm, a.sport === 'swim' ? 2 : 1)}${a.distanceEstimated ? '<sup title="estimated">e</sup>' : ''}` },
      { key: 'paceSec', label: 'Pace/Speed', help: 'pace', get: a => a.paceSec, fmt: a => UI.paceOf(a) },
      { key: 'avgHr', label: 'HR avg/max', help: 'avg_hr', get: a => a.avgHr, fmt: a => `${U.fmt(a.avgHr, 0)}<small>/${U.fmt(a.maxHr, 0)}</small>` },
      { key: 'aerobicTE', label: 'TE aer', help: 'aerobic_te', get: a => a.aerobicTE, fmt: a => U.fmt(a.aerobicTE, 1) },
      { key: 'anaerobicTE', label: 'TE an', help: 'anaerobic_te', get: a => a.anaerobicTE, fmt: a => U.fmt(a.anaerobicTE, 1) },
      { key: 'load', label: 'Load', help: 'training_load', get: a => a.load, fmt: a => U.fmt(a.load, 0) },
      { key: 'intensity', label: 'Intensity', help: 'workout_intensity', get: a => a.IF, fmt: a => `${U.esc(a.intensity)} <small class="muted">${U.fmt(a.IF, 2)}</small>` },
      { key: 'avgCadence', label: 'Cad', help: 'cadence', get: a => a.avgCadence, fmt: a => U.fmt(a.avgCadence, 0) },
      { key: 'strideLength', label: 'Stride', help: 'stride_length', get: a => a.strideLength, fmt: a => U.fmt(a.strideLength, 2) },
      { key: 'gct', label: 'GCT', help: 'gct', get: a => a.gct, fmt: a => U.fmt(a.gct, 0) },
      { key: 'verticalOscillation', label: 'VO', help: 'vertical_oscillation', get: a => a.verticalOscillation, fmt: a => U.fmt(a.verticalOscillation, 1) },
      { key: 'verticalRatio', label: 'VR', help: 'vertical_ratio', get: a => a.verticalRatio, fmt: a => U.fmt(a.verticalRatio, 1) },
      { key: 'gctBalance', label: 'Bal L%', help: 'gct_balance', get: a => a.gctBalance, fmt: a => U.fmt(a.gctBalance, 1) },
      { key: 'ascent', label: 'Asc m', help: 'elevation_gain', get: a => a.ascent, fmt: a => U.fmt(a.ascent, 0) },
      { key: 'pc', label: 'PC', help: 'performance_condition', get: a => a.pc, fmt: a => U.signed(a.pc, 0) },
      { key: 'recoveryH', label: 'Rec h', help: 'recovery_time', get: a => a.recoveryH, fmt: a => U.fmt(a.recoveryH, 0) },
      { key: 'plan', label: 'Plan', help: 'compliance_score', get: a => { const w = UI.state.result.workouts.byAct[a.id]; return w ? w.score : -1; }, fmt: a => { const w = UI.state.result.workouts.byAct[a.id]; return w ? `<b style="color:${UI.scoreColor(w.score || 0)}">${U.fmt(w.score, 0)}</b>` : '<small class="muted">—</small>'; } }
    ],
    renderHistory() {
      const R = this.state.result;
      if (!R) return;
      const sport = $('histSport').value, q = U.normKey($('histSearch').value);
      const { key, dir } = this.state.sort;
      const col = this.historyCols.find(c => c.key === key);
      const rows = this.windowActs()
        .filter(a => (sport === 'all' || a.sport === sport) && (!q || U.normKey(`${a.title} ${a.typeRaw}`).includes(q)))
        .sort((a, b) => {
          const x = col.get(a), y = col.get(b);
          if (x == null) return 1;
          if (y == null) return -1;
          return (x > y ? 1 : x < y ? -1 : 0) * dir;
        });
      $('histHead').innerHTML = `<tr>${this.historyCols.map(c => `<th data-key="${c.key}" class="${c.key === key ? (dir > 0 ? 'asc' : 'desc') : ''}">${U.esc(c.label)}${c.help ? Help.icon(c.help) : ''}</th>`).join('')}</tr>`;
      $('histHead').querySelectorAll('th').forEach(th => th.addEventListener('click', e => {
        if (e.target.closest('.info-icon')) return;
        const k = th.dataset.key;
        this.state.sort = { key: k, dir: this.state.sort.key === k ? -this.state.sort.dir : -1 };
        this.renderHistory();
      }));
      $('histBody').innerHTML = rows.map(a => `<tr>${this.historyCols.map(c => `<td>${c.fmt(a)}</td>`).join('')}</tr>`).join('') ||
        `<tr><td colspan="${this.historyCols.length}" class="muted">No activities.</td></tr>`;
      $('histCount').textContent = `${rows.length} activities`;
    }
  };

  /* =====================================================================
   * Exports / bootstrap
   * ===================================================================== */
  const API = { CONFIG, U, CSV, Garmin, Plan, Metrics, LoadModel, Readiness, Compare, Insights, Engine, Score, Help, PlanView };
  global.AthleteAnalyzer = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => UI.init());
    else UI.init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
