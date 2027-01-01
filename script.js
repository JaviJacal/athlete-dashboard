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
   * I18N — active locale, translations, interpolated templates, locale formatting.
   * UI strings live in locales.js (single source of truth, en/es key parity).
   * Spanish content overlays: metrics_reference_es.js and plan_i18n_es.js.
   * ===================================================================== */
  const I18N = {
    supported: ['en', 'es'],
    locale: 'en',
    storageKey: 'apa.locale',
    data: global.APP_LOCALES || (typeof require === 'function' ? require('./locales.js') : { en: {}, es: {} }),

    init() {
      let stored = null;
      try { stored = global.localStorage && global.localStorage.getItem(this.storageKey); } catch (e) { /* storage blocked */ }
      const nav = (global.navigator && (global.navigator.language || (global.navigator.languages && global.navigator.languages[0]))) || 'en';
      const candidate = String(stored || nav).slice(0, 2).toLowerCase();
      this.setLocale(this.supported.includes(candidate) ? candidate : 'en', false);
      return this.locale;
    },
    setLocale(locale, persist = true) {
      this.locale = this.supported.includes(locale) ? locale : 'en';
      if (persist) {
        try { global.localStorage && global.localStorage.setItem(this.storageKey, this.locale); } catch (e) { /* storage blocked */ }
      }
      return this.locale;
    },
    localeTag() { return this.locale === 'es' ? 'es-ES' : 'en-US'; },
    has(key) {
      const cur = this.data[this.locale] || {}, en = this.data.en || {};
      return cur[key] != null || en[key] != null;
    },
    /** Template lookup with `{placeholder}` interpolation. */
    t(key, vars) {
      const cur = this.data[this.locale] || {}, en = this.data.en || {};
      let s = cur[key];
      if (s == null) s = en[key];
      if (s == null) s = key;
      if (vars) {
        Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])); });
      }
      return s;
    },
    /** Plural template lookup: uses `<base>One` / `<base>Other` with Intl.PluralRules. */
    plural(n, base, vars) {
      let cat = 'Other';
      try { cat = new Intl.PluralRules(this.localeTag()).select(n) === 'one' ? 'One' : 'Other'; } catch (e) { /* fallback */ }
      return this.t(base + cat, Object.assign({ count: n }, vars || {}));
    },
    /** Localized number formatting (decimal and thousands separators). */
    num(v, d = 0) {
      if (v == null || !isFinite(v)) return '—';
      try {
        return new Intl.NumberFormat(this.localeTag(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(+v);
      } catch (e) {
        return (+v).toFixed(d);
      }
    },
    planOverlay() {
      if (global.PLAN_I18N_ES) return global.PLAN_I18N_ES;
      if (typeof require === 'function') {
        try { return require('./plan_i18n_es.js'); } catch (e) { /* optional overlay */ }
      }
      return null;
    },
    plan(kind, value) {
      if (value == null) return value;
      if (this.locale !== 'es') return value;
      const overlay = this.planOverlay();
      return overlay && overlay[kind] && overlay[kind][value] != null ? overlay[kind][value] : value;
    },
    refOverlay() {
      if (global.METRICS_REFERENCE_ES) return global.METRICS_REFERENCE_ES;
      if (typeof require === 'function') {
        try { return require('./metrics_reference_es.js'); } catch (e) { /* optional overlay */ }
      }
      return null;
    },
    phaseLabel(name) { return this.plan('phases', name) || name; },
    phaseObjective(text) { return this.plan('phaseObjectives', text) || text; },
    planObjective(text) { return this.plan('phaseObjectives', text) || text; },
    planTitle(text) { return this.plan('titles', text) || text; },
    planNote(text) { return this.plan('notes', text) || text; },
    planWorkoutType(text) { return this.plan('workoutTypes', text) || text; },
    planRaceTarget(key, capitalize = false) {
      if (this.locale === 'es') {
        const overlay = this.planOverlay();
        if (overlay && overlay.raceTargets && overlay.raceTargets[key] != null) return overlay.raceTargets[key];
      }
      const s = String(key).replace(/_/g, ' ');
      return capitalize ? s.replace(/^\w/, c => c.toUpperCase()) : s;
    },
    planGender(value) { return this.plan('athleteGender', value) || value; },
    planAthleteName(value) { return this.plan('athleteName', value) || value; },
    teLabel(label) {
      const map = { 'No benefit': 'noBenefit', 'Recovery': 'recovery', 'Maintaining': 'maintaining', 'Improving': 'improving', 'Highly improving': 'highlyImproving', 'Overreaching': 'overreaching' };
      return map[label] ? this.t('te.' + map[label]) : label;
    },
    intensityLabel(label) { return this.t('intensity.' + label); },
    maxHrSourceText(src) { return this.t('value.maxHrSource.' + src); },
    loadSourceText(src) { return this.t('value.loadSource.' + src); },
    recoverySourceText(src) { return this.t('value.recoverySource.' + src); },
    weekStatus(status) {
      const map = { over: 'over', under: 'under', 'on-target': 'onTarget', 'in-progress': 'inProgress', 'n/a': 'na' };
      return this.t('weekStatus.' + (map[status] || 'na'));
    },
    workoutStatus(status) {
      const map = { completed: 'completed', partial: 'partial', 'off-target': 'offTarget', missed: 'missed', upcoming: 'upcoming', today: 'today' };
      return this.t('workoutStatus.' + (map[status] || 'upcoming'));
    },
    bandText(band) { return band ? this.t('band.' + band) : this.t('band.na'); },
    levelText(level) { return this.t('level.' + level); },
    validCount(m, n, oneKey, otherKey) { return m === 1 ? this.t(oneKey, { count: m }) : this.t(otherKey, { count: m }); }
  };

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
      avgCadence:          { get label() { return I18N.t('dyn.avgCadence'); }, unit: 'spm', target: 'cadence', better: 'higher', scale: 20, bands: [153, 164, 174, 183], decimals: 0 },
      strideLength:        { get label() { return I18N.t('dyn.strideLength'); }, unit: 'm', target: 'stride', better: 'higher', scale: 0.25, decimals: 2 },
      gct:                 { get label() { return I18N.t('dyn.gct'); }, unit: 'ms', target: 'gct', better: 'lower', scale: 60, bands: [208, 240, 272, 305], decimals: 0 },
      verticalOscillation: { get label() { return I18N.t('dyn.verticalOscillation'); }, unit: 'cm', target: 'vo', better: 'lower', scale: 3, bands: [6.4, 8.1, 9.7, 11.5], decimals: 1 },
      verticalRatio:       { get label() { return I18N.t('dyn.verticalRatio'); }, unit: '%', target: 'vr', better: 'lower', scale: 3, bands: [6.1, 7.4, 8.6, 10.1], decimals: 1 },
      gctBalance:          { get label() { return I18N.t('dyn.gctBalance'); }, unit: '%', target: 'gctBalance', better: 'center', scale: 3, decimals: 1 }
    },
    sportLabels: {
      get run() { return I18N.t('sport.run'); },
      get bike() { return I18N.t('sport.bike'); },
      get swim() { return I18N.t('sport.swim'); },
      get strength() { return I18N.t('sport.strength'); },
      get hike() { return I18N.t('sport.hike'); },
      get other() { return I18N.t('sport.other'); }
    },
    sportColors: { run: '#f87171', bike: '#60a5fa', swim: '#34d399', strength: '#fbbf24', hike: '#a78bfa', other: '#94a3b8' },
    zoneColors: ['#7dd3fc', '#34d399', '#facc15', '#fb923c', '#ef4444']
  };

  /* =====================================================================
   * U — helpers
   * ===================================================================== */
  const pad2 = n => String(n).padStart(2, '0');

  const U = {
    warnOnce(seen, namespace, key, vars) {
      const message = I18N.t(key, vars);
      if (!seen.has(message)) { seen.add(message); console.warn(`[${namespace}]`, message); }
    },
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
    fmtDate(d) { return d ? d.toLocaleDateString(I18N.localeTag(), { day: '2-digit', month: 'short' }) : '—'; },
    fmtDateLong(d) { return d ? d.toLocaleDateString(I18N.localeTag(), { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : '—'; },
    fmtHMS(sec) {
      if (sec == null || !isFinite(sec)) return '—';
      sec = Math.round(sec);
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
    },
    fmtHours(sec) { return sec == null || !isFinite(sec) ? '—' : `${I18N.num(sec / 3600, 1)} ${I18N.t('unit.h')}`; },
    fmtPace(sec) {
      if (sec == null || !isFinite(sec) || sec <= 0) return '—';
      sec = Math.round(sec);
      return `${Math.floor(sec / 60)}:${pad2(sec % 60)}`;
    },
    fmt(v, d = 0, unit = '') { return v == null || !isFinite(v) ? '—' : `${I18N.num(v, d)}${unit}`; },
    signed(v, d = 0) { return v == null || !isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${I18N.num(v, d)}`; },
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
    ['strength', /fuerza|strength|gym|hiit|cardio|yoga|pilates|hyrox|sled|burpee|rowing|remo|ski.?erg|carry|wall ball|lunge/],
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
      if (rows.length < 2) throw new Error(I18N.t('error.csvNoRows'));
      const headers = rows[0].map(h => h.trim());
      const map = this.buildColumnMap(headers);
      if (map.date == null || (map.type == null && map.title == null)) {
        throw new Error(I18N.t('error.csvUnrecognised'));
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

  const Sports = {
    active: 'triathlon',
    profiles: {
      running: { activities: ['run'], disciplines: ['running'] },
      cycling: { activities: ['bike'], disciplines: ['cycling'] },
      swimming: { activities: ['swim'], disciplines: ['swimming'] },
      triathlon: { activities: ['run', 'bike', 'swim', 'strength'], disciplines: ['running', 'cycling', 'swimming', 'strength'] },
      hyrox: { activities: ['run', 'strength'], disciplines: ['running', 'strength'] },
      strength: { activities: ['strength'], disciplines: ['strength'] },
      hiking: { activities: ['hike'], disciplines: ['hiking'] },
      other: { activities: ['other'], disciplines: [] }
    },
    activityIds: { running: 'run', cycling: 'bike', swimming: 'swim', strength: 'strength', hiking: 'hike' },
    fitSports: {
      run: { sport: 'running', paceDistanceM: 1000 },
      bike: { sport: 'cycling' },
      swim: { sport: 'swimming', paceDistanceM: 100 },
      strength: { sport: 'training', subSport: 'strengthTraining' },
      hike: { sport: 'hiking', paceDistanceM: 1000 },
      other: { sport: 'generic' }
    },
    distanceActivities: ['run', 'bike', 'swim', 'hike'],
    commonMetrics: ['intensity_factor', 'tss', 'hrtss'],
    athleteFields: {
      running: { lthr: ['lthr', U.num], threshold_pace: ['thresholdPace', U.duration] },
      cycling: { lthr: ['lthr', U.num], ftp: ['ftp', U.num], indoor_bike_speed_kmh: ['indoorBikeSpeedKmh', U.num] },
      swimming: { lthr: ['lthr', U.num], css: ['css', U.duration] },
      strength: {}, hiking: {}
    },
    stations: ['ski_erg', 'sled_push', 'sled_pull', 'burpee_broad_jump', 'rowing', 'farmers_carry', 'sandbag_lunges', 'wall_balls'],
    metricCards: [
      { activity: 'bike', key: 'avgPower', metric: 'power', label: 'sport.power', unit: 'unit.watts' },
      { activity: 'bike', key: 'speedKmh', metric: 'cycling_speed', label: 'sport.speed', unit: 'unit.kmh' },
      { activity: 'bike', key: 'avgCadence', metric: 'cycling_cadence', label: 'sport.cyclingCadence', unit: 'sport.rpm' },
      { activity: 'swim', key: 'paceSec', metric: 'swim_efficiency', label: 'trend.swimPace', pace: true, unit: 'unit.per100m' },
      { activity: 'swim', key: 'avgSwolf', metric: 'swolf', label: 'sport.swolf' },
      { activity: 'swim', key: 'avgStrokeRate', metric: 'stroke_rate', label: 'sport.strokeRate', unit: 'unit.strokesPerMin' }
    ],
    stationLabel(value) { return this.stations.includes(value) ? I18N.t('station.' + value) : I18N.planWorkoutType(value); },
    prescription(workout) {
      return ['sets', 'reps', 'weightKg', 'distanceM'].filter(key => workout[key] != null)
        .map(key => I18N.t('sport.' + key, { value: I18N.num(workout[key], Number.isInteger(workout[key]) ? 0 : 1) }));
    },
    rules: {
      metric: {
        run: ['pace', 'avg_pace', 'best_pace', 'cadence', 'stride_length', 'vertical_oscillation', 'vertical_ratio', 'gct', 'gct_balance', 'running_power', 'running_economy', 'efficiency_factor', 'hr_drift', 'performance_condition', 'obj_half_marathon', 'wo_easy', 'wo_long_run', 'wo_tempo', 'wo_steady', 'wo_threshold', 'wo_intervals'],
        bike: ['ftp', 'power', 'normalized_power', 'variability_index', 'power_zones', 'cycling_speed', 'cycling_cadence', 'obj_bike_endurance', 'wo_long_ride', 'wo_bike_endurance', 'wo_sweet_spot', 'wo_bike_threshold'],
        swim: ['css', 'swolf', 'stroke_rate', 'stroke_length', 'swim_efficiency', 'wo_swim_endurance', 'wo_css', 'wo_technique', 'wo_swim_race_pace', 'wo_swim_recovery'],
        strength: ['wo_strength'],
        '@triathlon': ['brick', 'transitions', 'half_ironman', 'wo_brick', 'wo_race_sim'],
        'run,bike,hike': ['elevation_gain'],
        'run,bike,swim': ['lthr'],
        'run,bike': ['vo2max'],
        'run,bike,swim,hike': ['race_pace', 'zone2', 'threshold_training', 'pyramidal_training', 'polarized_training', 'threshold_heavy_training']
      },
      week: {
        swim: ['swimKm'], bike: ['bikeKm', 'longRideKm'],
        run: ['runKm', 'longRunKm', 'runPaceRange', 'cadenceRange'],
        'run,bike,hike': ['elevation']
      },
      athlete: {
        run: ['thresholdPace'], bike: ['indoorBikeSpeedKmh', 'ftp'], swim: ['css'],
        'run,bike,swim': ['lthr']
      },
      target: { run: ['dynamics'], bike: ['ftp'], swim: ['css'], 'run,bike': ['vo2max'] },
      compliance: { run: ['dynamics'], 'run,bike,swim,hike': ['distance'] },
      workout: {
        'run,swim,hike': ['paceRange'], bike: ['speedRange'],
        'run,bike': ['cadenceRange'], 'run,bike,hike': ['elevation'],
        strength: ['station', 'sets', 'reps', 'weightKg', 'distanceM']
      },
      history: {
        run: ['strideLength', 'gct', 'verticalOscillation', 'verticalRatio', 'gctBalance', 'pc', 'vo2'],
        'run,bike': ['avgCadence'], 'run,bike,hike': ['ascent'],
        bike: ['avgPower', 'normPower'], swim: ['avgSwolf', 'avgStrokeRate'],
        'run,bike,swim,hike': ['paceSec', 'distanceKm']
      },
      chart: {
        run: ['ch-paceCmp', 'ch-cadenceCmp', 'ch-ef', 'ch-hrPace', 'ch-pace', 'ch-pc', 'ch-vo2', 'ch-dyn-avgCadence', 'ch-dyn-strideLength', 'ch-dyn-gct', 'ch-dyn-verticalOscillation', 'ch-dyn-verticalRatio', 'ch-dyn-gctBalance'],
        'run,bike,hike': ['ch-elevCmp'],
        'run,bike,swim': ['ch-distance'],
        'run,bike,swim,hike': ['ch-pyramid', 'ch-models']
      },
      content: { '@triathlon': ['triathlonDetail'], 'run,bike,swim,hike': ['enduranceModel'] },
      tag: { '@triathlon': ['triathlon'] },
      workoutMetric: { bike: ['speed'], 'run,swim,hike': ['pace'], 'run,bike': ['cadence'], 'run,bike,hike': ['elevation'], 'run,bike,swim,hike': ['distance', 'paceSpeed'] }
    },
    warned: new Set(),
    warn(key, vars) {
      U.warnOnce(this.warned, 'sport', key, vars);
    },
    resolve(value, warn = true) {
      if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(this.profiles, value)) return value;
      if (warn) this.warn(value ? 'sport.unknown' : 'sport.missing');
      return 'triathlon';
    },
    allows(kind, key, sport = this.active) {
      sport = this.resolve(sport, false);
      const profile = this.profiles[sport];
      const groups = Object.entries(this.rules[kind] || {}).filter(([, keys]) => keys.includes(key));
      return !groups.length || groups.some(([group]) => group[0] === '@'
        ? group.slice(1) === sport : group.split(',').some(s => profile.activities.includes(s)));
    },
    activities(sport = this.active) { return this.profiles[this.resolve(sport, false)].activities; },
    distanceSports(sport = this.active) { return ['swim', 'bike', 'run'].filter(s => this.activities(sport).includes(s)); },
    datasets(list) { return list.filter(d => !d.activity || this.activities().includes(d.activity)); },
    lthrText(profile, sport = this.active) {
      return this.activities(sport).filter(s => ['run', 'bike', 'swim'].includes(s))
        .map(s => `${CONFIG.sportLabels[s]}: ${I18N.num(profile.lthr[s], 0)}`).join(' · ');
    },
    raceField(key, sport) {
      const rules = { swim: 'swim', css: 'swim', bike: 'bike', cycling: 'bike', ftp: 'bike', run: 'run', transition: '@triathlon' };
      const group = Object.keys(rules).find(prefix => key.startsWith(prefix));
      return !group || (rules[group][0] === '@' ? sport === rules[group].slice(1) : this.activities(sport).includes(rules[group]));
    },
    projectPlan(source, sport) {
      const plan = Object.assign({}, source, { sport, athlete: Object.assign({}, source.athlete), targets: Object.assign({}, source.targets) });
      const ignored = new Set(source.ignoredFields || []);
      const hasData = value => value != null && (typeof value !== 'object' || Object.values(value).some(hasData));
      const filterFields = (obj, kind, path) => {
        const out = Object.assign({}, obj);
        Object.keys(out).forEach(key => {
          if (!this.allows(kind, key, sport)) {
            if (hasData(out[key])) ignored.add(`${path}.${key}`);
            out[key] = kind === 'target' ? (key === 'dynamics' ? {} : []) : null;
          }
        });
        return out;
      };
      plan.athlete = filterFields(plan.athlete, 'athlete', 'athlete');
      if (plan.athlete.lthr && typeof plan.athlete.lthr === 'object') {
        plan.athlete.lthr = Object.fromEntries(Object.entries(plan.athlete.lthr).filter(([key]) => {
          const keep = key === 'default' || this.activities(sport).includes(key);
          if (!keep) ignored.add(`athlete.lthr.${key}`);
          return keep;
        }));
      }
      plan.targets = filterFields(plan.targets, 'target', 'targets');
      plan.workouts = source.workouts.filter(w => Plan.isRestWorkout(w) || this.activities(sport).includes(w.sport))
        .map(w => filterFields(w, 'workout', 'workouts'));
      plan.sessionTemplates = (source.sessionTemplates || []).filter(w => !w.sport || this.activities(sport).includes(w.sport))
        .map(w => filterFields(w, 'workout', 'session_templates'));
      plan.weeks = source.weeks.map(w => {
        const out = filterFields(w, 'week', 'weeks');
        const original = source.workouts.filter(x => x.date >= w.start && x.date < w.end);
        const selected = plan.workouts.filter(x => x.date >= w.start && x.date < w.end);
        if (original.length !== selected.length || sport !== source.declaredSport) {
          out.targetHours = original.length && selected.every(x => x.durationMin != null || Plan.isRestWorkout(x))
            ? U.sum(selected.map(x => x.durationMin)) / 60 : null;
          out.load = original.length && selected.every(x => x.load != null || Plan.isRestWorkout(x)) ? U.sum(selected.map(x => x.load)) : null;
          out.sessions = original.length ? selected.filter(x => !Plan.isRestWorkout(x)).length : null;
        }
        return out;
      });
      const goals = source.raceTargets && Object.entries(source.raceTargets).filter(([key]) => this.raceField(key, sport));
      plan.raceTargets = goals && goals.length ? Object.fromEntries(goals) : null;
      plan.ignoredFields = [...ignored];
      return plan;
    }
  };

  const Plan = {
    instructionWarnings: new Set(),
    sessionId(workout, index) { return String(workout.id || `pw${index + 1}`); },
    fitSource(json) { return JSON.stringify([json, I18N.planOverlay(), I18N.data]); },
    executionSteps(value) {
      if (value == null) return [];
      if (!Array.isArray(value) || value.some(step => typeof step !== 'string' || !step.trim())) {
        U.warnOnce(this.instructionWarnings, 'plan', 'plan.executionInvalid');
      }
      return Array.isArray(value) ? value.filter(step => typeof step === 'string' && step.trim()) : [];
    },
    localizeExecution(steps = []) {
      const overlay = I18N.locale === 'es' && I18N.planOverlay();
      const translations = overlay && overlay.executionSteps;
      let fallback = false;
      const localized = steps.map(step => {
        if (I18N.locale !== 'es') return step;
        if (translations && typeof translations[step] === 'string' && translations[step].trim()) return translations[step];
        fallback = true;
        return step;
      });
      if (fallback) U.warnOnce(this.instructionWarnings, 'plan', 'plan.executionFallback');
      return { steps: localized, fallback };
    },
    empty() {
      return { sport: 'triathlon', declaredSport: 'triathlon', ignoredFields: [], athlete: {}, startDate: null, raceDate: null, event: null, phases: [], weeks: [], workouts: [], sessionTemplates: [], targets: { dynamics: {}, vo2max: [], ftp: [], css: [] }, raceTargets: null, recoveryTargets: CONFIG.defaultRecoveryTargets, hasPlan: false };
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
    normalize(json, sport) {
      if (!json || typeof json !== 'object') throw new Error(I18N.t('error.planNotObject'));
      const plan = this.empty();
      plan.hasPlan = true;
      plan.declaredSport = Sports.resolve(json.sport || (json.athlete && json.athlete.sport));
      plan.sport = plan.declaredSport;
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
        indoorBikeSpeedKmh: U.num(ath.indoor_bike_speed_kmh),
        ftp: U.num(ath.ftp), css: U.duration(ath.css)
      };
      const scoped = ath.sport_data || {};
      plan.ignoredFields = [];
      Object.entries(scoped).forEach(([discipline, fields]) => {
        const activity = Sports.activityIds[discipline];
        if (!Sports.profiles[plan.sport].disciplines.includes(discipline)) {
          plan.ignoredFields.push(`athlete.sport_data.${discipline}`);
          return;
        }
        Object.entries(fields).forEach(([key, value]) => {
          const definition = (Sports.athleteFields[discipline] || {})[key];
          if (!definition) { plan.ignoredFields.push(`athlete.sport_data.${discipline}.${key}`); return; }
          const [name, parse] = definition;
          if (name === 'lthr' && activity) {
            const legacy = plan.athlete.lthr;
            plan.athlete.lthr = Object.assign({}, typeof legacy === 'object' ? legacy : { default: legacy }, { [activity]: parse(value) });
          } else plan.athlete[name] = parse(value);
        });
      });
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

      const normalizeWorkout = (w, i) => {
        const tz = w.time_in_zones;
        const date = U.parseDate(w.date);
        if (date && w.how_to_execute == null && !this.isRestWorkout({ type: w.workout_type || w.type, title: w.title })) {
          U.warnOnce(this.instructionWarnings, 'plan', 'plan.executionMissing');
        }
        return {
          id: this.sessionId(w, i),
          date,
          sport: Garmin.classifySport(w.sport || w.type || ''),
          type: w.workout_type || w.type || '',
          title: w.title || (w.station ? Sports.stationLabel(w.station) : '') || w.workout_type ||
            (w.sport ? CONFIG.sportLabels[Garmin.classifySport(w.sport)] : I18N.t('plan.workoutFallback')),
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
          howToExecute: this.executionSteps(w.how_to_execute),
          contributes: Array.isArray(w.contributes_to) ? w.contributes_to : null,
          station: w.station || null, sets: U.num(w.sets), reps: U.num(w.reps),
          weightKg: U.num(w.weight_kg), distanceM: U.num(w.distance_m)
        };
      };
      plan.workouts = (json.planned_workouts || json.workouts || []).map(normalizeWorkout)
        .filter(w => w.date).sort((a, b) => a.date - b.date);
      plan.sessionTemplates = (json.session_templates || []).map((w, i) =>
        Object.assign(normalizeWorkout(w, i), { sport: w.sport ? Garmin.classifySport(w.sport) : null }));

      const tm = json.target_metrics || {};
      const rd = tm.running_dynamics || {};
      plan.targets = {
        dynamics: {
          cadence: U.num(rd.cadence_target),
          gct: U.num(rd.ground_contact_time_target_ms),
          vo: U.num(rd.vertical_oscillation_target_cm),
          vr: U.num(rd.vertical_ratio_target_percent),
          stride: U.num(rd.stride_length_target_m),
          gctBalance: rd.gct_balance_target_percent != null ? U.num(rd.gct_balance_target_percent) : (Object.keys(rd).length ? 50 : null)
        },
        vo2max: this.monthSeries(tm.vo2max, '', plan.startDate, plan.raceDate),
        ftp: this.monthSeries(tm.cycling, 'ftp', plan.startDate, plan.raceDate),
        css: this.monthSeries(tm.swimming, 'css', plan.startDate, plan.raceDate, U.duration)
      };
      const scopedPlan = Sports.projectPlan(plan, plan.declaredSport);
      if (scopedPlan.ignoredFields.length) Sports.warn('sport.ignoredWarning', { fields: scopedPlan.ignoredFields.join(', ') });
      return sport && sport !== plan.declaredSport ? Sports.projectPlan(scopedPlan, Sports.resolve(sport)) : scopedPlan;
    },
    weekFor(plan, date) {
      return plan.weeks.find(w => date >= w.start && date < w.end) || null;
    },
    isRestWorkout(workout) {
      return [workout.type, workout.title].some(value =>
        /^(rest|rest day|descanso|dia de descanso)$/.test(U.normKey(value).replace(/[_-]/g, ' ')));
    },
    todaySchedule(plan, now = new Date()) {
      const date = U.startOfDay(now), key = U.dayKey(date);
      const workouts = plan.workouts.filter(w => U.dayKey(w.date) === key);
      const week = this.weekFor(plan, date);
      const hasDailySchedule = week
        ? plan.workouts.some(w => w.date >= week.start && w.date < week.end)
        : plan.workouts.length > 0;
      const state = workouts.length
        ? (workouts.every(w => this.isRestWorkout(w)) ? 'rest' : 'scheduled')
        : hasDailySchedule ? 'empty' : 'undated';
      return { date, workouts, state };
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
      const st = (key, cls, textKey) => ({ label: I18N.t('status.' + key), cls, text: I18N.t(textKey) });
      if (!d) return st('noData', 'info', 'status.noDataText');
      const prev = lm.days[Math.max(0, i - 7)];
      const ctlDelta = d.ctl - prev.ctl;
      if (d.acute7 === 0) return st('detraining', 'bad', 'status.noLoad7');
      if (d.acwr != null && d.acwr > 1.5) return st('overreaching', 'bad', 'status.overreachingText');
      if (d.acwr != null && d.acwr < 0.8) {
        return ctlDelta < 0
          ? st('detraining', 'warn', 'status.detrainingText')
          : st('recovery', 'info', 'status.recoveryText');
      }
      if (ctlDelta > 0.5) {
        return efSlope != null && efSlope < 0
          ? st('unproductive', 'warn', 'status.unproductiveText')
          : st('productive', 'good', 'status.productiveText');
      }
      if (d.tsb > 5 && efSlope > 0) return st('peaking', 'good', 'status.peakingText');
      return st('maintaining', 'info', 'status.maintainingText');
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
      if (score >= 75) return { label: I18N.t('readiness.labelHigh'), cls: 'good', advice: I18N.t('readiness.adviceHigh') };
      if (score >= 55) return { label: I18N.t('readiness.labelModerate'), cls: 'info', advice: I18N.t('readiness.adviceModerate') };
      if (score >= 35) return { label: I18N.t('readiness.labelLow'), cls: 'warn', advice: I18N.t('readiness.adviceLow') };
      return { label: I18N.t('readiness.labelVeryLow'), cls: 'bad', advice: I18N.t('readiness.adviceVeryLow') };
    },
    riskLabel(r) {
      return r >= 60 ? { label: I18N.t('readiness.labelHigh'), cls: 'bad' } : r >= 35 ? { label: I18N.t('readiness.labelModerate'), cls: 'warn' } : { label: I18N.t('readiness.labelLow'), cls: 'good' };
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

    overall(weeks, workouts, dyn, sport = 'triathlon') {
      const wavg = key => U.wmean(weeks.map(w => w.scores[key]), weeks.map(w => w.frac));
      const wavgMany = keys => U.wmean(weeks.map(w => U.mean(keys.map(k => w.scores[k]))), weeks.map(w => w.frac));
      const judged = workouts.list.filter(w => !['upcoming', 'today'].includes(w.status));
      const comps = [
        { name: I18N.t('compliance.volumeHours'), score: wavg('hours'), weight: 0.20 },
        { key: 'distance', name: I18N.t('compliance.distanceBySport'), score: wavgMany(['swim', 'bike', 'run', 'longRide', 'longRun']), weight: 0.15 },
        { name: I18N.t('compliance.trainingLoad'), score: wavg('load'), weight: 0.20 },
        { name: I18N.t('compliance.intensityDistribution'), score: wavg('zones'), weight: 0.15 },
        { name: I18N.t('compliance.workoutExecution'), score: judged.length ? U.mean(judged.map(w => (w.actual ? w.score : 0))) : null, weight: 0.15 },
        { name: I18N.t('compliance.recoveryTargets'), score: wavg('recovery'), weight: 0.10 },
        { key: 'dynamics', name: I18N.t('compliance.runningDynamics'), score: dyn.score, weight: 0.05 }
      ].filter(c => Sports.allows('compliance', c.key, sport));
      const valid = comps.filter(c => c.score != null);
      const score = valid.length ? U.wmean(valid.map(c => c.score), valid.map(c => c.weight)) : null;
      return { score, components: comps };
    }
  };

  /* =====================================================================
   * Insights — trends and coaching rules
   * ===================================================================== */
  const TREND_DEFS = [
    { key: 'paceSec', get label() { return I18N.t('trend.runPace'); }, sport: 'run', better: 'lower', eps: 2, fmt: v => `${U.fmtPace(v)} ${I18N.t('unit.perKm')}`, get unit() { return I18N.t('unit.sPerKm'); } },
    { key: 'avgHr', get label() { return I18N.t('trend.runAvgHr'); }, sport: 'run', better: 'neutral', eps: 1, fmt: v => U.fmt(v, 0, ` ${I18N.t('unit.bpm')}`), get unit() { return I18N.t('unit.bpm'); } },
    { key: 'ef', get label() { return I18N.t('trend.ef'); }, sport: 'run', better: 'higher', eps: 0.01, fmt: v => U.fmt(v, 2), get unit() { return ''; }, d: 3 },
    { key: 'pc', get label() { return I18N.t('trend.pc'); }, sport: 'run', better: 'higher', eps: 1, fmt: v => U.signed(v, 0), get unit() { return ''; } },
    { key: 'vo2', get label() { return I18N.t('trend.vo2'); }, sport: 'run', better: 'higher', eps: 0.3, fmt: v => U.fmt(v, 1), get unit() { return ''; }, d: 1 },
    { key: 'avgCadence', get label() { return I18N.t('trend.runCadence'); }, sport: 'run', better: 'higher', eps: 0.5, fmt: v => U.fmt(v, 0, ` ${I18N.t('unit.spm')}`), get unit() { return I18N.t('unit.spm'); }, d: 1 },
    { key: 'strideLength', get label() { return I18N.t('trend.strideLength'); }, sport: 'run', better: 'higher', eps: 0.01, fmt: v => U.fmt(v, 2, ` ${I18N.t('unit.m')}`), get unit() { return I18N.t('unit.m'); }, d: 3 },
    { key: 'gct', get label() { return I18N.t('trend.gct'); }, sport: 'run', better: 'lower', eps: 2, fmt: v => U.fmt(v, 0, ` ${I18N.t('unit.ms')}`), get unit() { return I18N.t('unit.ms'); }, d: 1 },
    { key: 'verticalOscillation', get label() { return I18N.t('trend.verticalOscillation'); }, sport: 'run', better: 'lower', eps: 0.1, fmt: v => U.fmt(v, 1, ` ${I18N.t('unit.cm')}`), get unit() { return I18N.t('unit.cm'); }, d: 2 },
    { key: 'verticalRatio', get label() { return I18N.t('trend.verticalRatio'); }, sport: 'run', better: 'lower', eps: 0.1, fmt: v => U.fmt(v, 1, ` ${I18N.t('unit.percent')}`), get unit() { return I18N.t('unit.percent'); }, d: 2 },
    { key: 'paceSec', get label() { return I18N.t('trend.swimPace'); }, sport: 'swim', better: 'lower', eps: 1, fmt: v => `${U.fmtPace(v)} ${I18N.t('unit.per100m')}`, get unit() { return I18N.t('unit.sPer100m'); } },
    { key: 'avgSwolf', get label() { return I18N.t('trend.swolf'); }, sport: 'swim', better: 'lower', eps: 0.3, fmt: v => U.fmt(v, 0), get unit() { return ''; }, d: 1 },
    { key: 'avgHr', get label() { return I18N.t('trend.bikeAvgHr'); }, sport: 'bike', better: 'neutral', eps: 1, fmt: v => U.fmt(v, 0, ` ${I18N.t('unit.bpm')}`), get unit() { return I18N.t('unit.bpm'); } },
    { key: 'aerobicTE', get label() { return I18N.t('trend.aerobicTE'); }, sport: null, better: 'neutral', eps: 0.1, fmt: v => U.fmt(v, 1), get unit() { return ''; }, d: 2 }
  ];

  const ECONOMY_TIPS = {
    avgCadence: t => I18N.t('tip.cadenceTarget', { target: I18N.num(t || 178, 0) }),
    strideLength: () => I18N.t('tip.stride'),
    gct: t => (t ? I18N.t('tip.gctTarget', { target: I18N.num(t, 0) }) : I18N.t('tip.gct')),
    verticalOscillation: t => (t ? I18N.t('tip.voTarget', { target: I18N.num(t, 0) }) : I18N.t('tip.verticalOscillation')),
    verticalRatio: t => (t ? I18N.t('tip.vrTarget', { target: I18N.num(t, 1) }) : I18N.t('tip.verticalRatio')),
    gctBalance: () => I18N.t('tip.balance')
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
      const t = (k, v) => I18N.t(k, v);
      const cat = k => t('insightCat.' + k);
      const add = (list, catKey, text) => out[list].push({ cat: cat(catKey), text });
      const { weeks, workouts, readinessNow, lastDay, dyn, trends, acts, profile, plan, ref, status } = R;
      const tr = (key, sport) => trends.find(t => t.key === key && t.sport === sport);
      const runs = acts.filter(a => a.sport === 'run' && a.date <= ref);
      const recent = acts.filter(a => a.date > U.addDays(ref, -28) && a.date <= ref);
      const pct = v => `${I18N.num(Math.round(v * 100), 0)} ${t('unit.percent')}`;
      const sportLower = s => t('sportLower.' + s);

      // --- Readiness & load safety
      if (readinessNow) {
        const rl = Readiness.label(readinessNow.readiness);
        add('recommendations', 'nextSession', t('insight.readiness', { score: I18N.num(Math.round(readinessNow.readiness), 0), label: rl.label, advice: rl.advice }));
        if (readinessNow.risk >= 60) add('alerts', 'overtraining', t('insight.overtrainingAlert', { score: I18N.num(Math.round(readinessNow.risk), 0) }));
      }
      if (lastDay) {
        if (lastDay.acwr != null) {
          const acwr = I18N.num(lastDay.acwr, 2);
          if (lastDay.acwr > 1.5) add('alerts', 'loadSpike', t('insight.acwrSpike', { acwr }));
          else if (lastDay.acwr > 1.3) add('weaknesses', 'loadRamp', t('insight.acwrRamp', { acwr }));
          else if (lastDay.acwr < 0.8) add('weaknesses', 'undertraining', t('insight.acwrUnder', { acwr }));
          else add('strengths', 'loadManagement', t('insight.acwrGood', { acwr }));
        }
        if (lastDay.tsb < -30) add('alerts', 'fatigue', t('insight.tsbDeep', { tsb: I18N.num(lastDay.tsb, 0) }));
        else if (lastDay.tsb > 15 && !weeks.some(w => w.inProgress && w.plan.raceWeek)) add('weaknesses', 'freshness', t('insight.tsbFresh', { tsb: I18N.num(lastDay.tsb, 0) }));
        if (lastDay.monotony != null && lastDay.monotony > 2) {
          add('weaknesses', 'monotony', t('insight.monotony', { value: I18N.num(lastDay.monotony, 1) }));
          add('recommendations', 'variation', t('insight.monotonyRec'));
        }
        if (lastDay.recoveryRemaining > 24) add('recommendations', 'recovery', t('insight.recoveryRemaining', { hours: I18N.num(Math.round(lastDay.recoveryRemaining), 0) }));
      }
      if (status && status.cls === 'bad') add('alerts', 'trainingStatus', t('insight.statusAlert', { label: status.label, text: status.text }));

      // --- Plan compliance (weekly)
      const full = weeks.filter(w => !w.inProgress);
      full.forEach(w => {
        if (w.status === 'over') add('weaknesses', 'volume', t('insight.weekOver', { week: w.week, pct: pct(w.ratio) }));
        if (w.status === 'under') add('weaknesses', 'volume', t('insight.weekUnder', { week: w.week, pct: pct(w.ratio) }));
        if (w.plan.longRunKm && w.actual.longRunKm < w.plan.longRunKm * 0.9) {
          add('weaknesses', 'longRun', t('insight.longRunShort', { week: w.week, actual: I18N.num(w.actual.longRunKm, 1), planned: I18N.num(w.plan.longRunKm, 0) }));
        }
        if (w.plan.longRideKm && w.actual.longRideKm < w.plan.longRideKm * 0.9) {
          add('weaknesses', 'longRide', t('insight.longRideShort', { week: w.week, actual: I18N.num(w.actual.longRideKm, 0), planned: I18N.num(w.plan.longRideKm, 0) }));
        } else if (w.plan.longRideKm && w.actual.longRideKm > w.plan.longRideKm * 1.2) {
          add('weaknesses', 'longRide', t('insight.longRideOver', { week: w.week, actual: I18N.num(w.actual.longRideKm, 0), planned: I18N.num(w.plan.longRideKm, 0), pct: pct(w.actual.longRideKm / w.plan.longRideKm - 1) }));
        }
      });
      if (full.length && full.every(w => w.status === 'on-target')) add('strengths', 'consistency', t('insight.consistencyAll'));
      if (weeks.length) {
        ['swim', 'bike', 'run'].forEach(s => {
          const a = U.sum(weeks.map(w => w.actual[s + 'Km'])), p = U.sum(weeks.map(w => w.planned[s + 'Km']));
          if (!p) return;
          const r = a / p, lbl = CONFIG.sportLabels[s], sl = sportLower(s);
          if (r < 0.8) {
            add('weaknesses', 'sportVolume', t('insight.sportUnder', { sport: lbl, pct: pct(r), actual: I18N.num(a, 1), planned: I18N.num(p, 1) }));
            add('recommendations', 'sportVolume', t('insight.sportUnderRec', { sportLower: sl }));
          } else if (r > 1.2) add('weaknesses', 'sportVolume', t('insight.sportOver', { sport: lbl, pct: pct(r) }));
          else add('strengths', 'sportVolume', t('insight.sportGood', { sport: lbl, pct: pct(r) }));
        });
      }

      // --- Intensity distribution
      const zA = Compare.zoneDistFromTimes(Compare.sumZones(recent));
      const plannedZ = weeks.map(w => w.planned.zoneDist).filter(Boolean);
      const zP = plannedZ.length ? { z12: U.mean(plannedZ.map(z => z.z12)), z3: U.mean(plannedZ.map(z => z.z3)), z45: U.mean(plannedZ.map(z => z.z45)) } : null;
      if (zA && zP) {
        if (zA.z12 < zP.z12 - 10) {
          add('weaknesses', 'intensity', t('insight.intensityLow', { actual: I18N.num(zA.z12, 0), planned: I18N.num(zP.z12, 0) }));
          add('recommendations', 'intensity', t('insight.intensityLowRec', { z2max: I18N.num(profile.zones[1][1], 0) }));
        } else add('strengths', 'intensity', t('insight.intensityGood', { actual: I18N.num(zA.z12, 0), planned: I18N.num(zP.z12, 0) }));
        if (zA.z45 < zP.z45 - 4) add('recommendations', 'intensity', t('insight.intensityHighRec'));
        if (zA.z45 > zP.z45 + 8) add('weaknesses', 'intensity', t('insight.intensityHigh', { actual: I18N.num(zA.z45, 0), planned: I18N.num(zP.z45, 0) }));
      }

      // --- Workouts
      if (workouts.list.length) {
        const judged = workouts.list.filter(w => !['upcoming', 'today'].includes(w.status));
        const missed = judged.filter(w => w.status === 'missed');
        const done = judged.filter(w => w.actual);
        if (judged.length) {
          const rate = done.length / judged.length;
          if (rate >= 0.85) add('strengths', 'adherence', t('insight.adherenceGood', { pct: pct(rate) }));
          else add('weaknesses', 'adherence', t('insight.adherenceBad', { pct: pct(rate), missed: I18N.num(missed.length, 0) }));
        }
        const missedKey = missed.filter(w => w.key);
        if (missedKey.length) {
          add('alerts', 'keySessions', t('insight.missedKey', { list: missedKey.map(w => `${U.fmtDate(w.date)} ${I18N.planTitle(w.title)}`).join(', ') }));
          add('recommendations', 'keySessions', t('insight.missedKeyRec'));
        }
        const bySport = {};
        missed.forEach(w => { bySport[w.sport] = (bySport[w.sport] || 0) + 1; });
        Object.entries(bySport).forEach(([s, n]) => { if (n >= 2) add('weaknesses', 'missedSessions', I18N.plural(n, 'insight.missedSport', { sport: sportLower(s) })); });
        const offPace = done.filter(w => w.scores.pace != null && w.scores.pace < 70);
        if (offPace.length) add('weaknesses', 'pacingVsPlan', I18N.plural(offPace.length, 'insight.offPace'));
        const hrHigh = done.filter(w => w.hrBounds && w.actual.avgHr > w.hrBounds[1] + 3);
        if (hrHigh.length) add('weaknesses', 'hrDiscipline', I18N.plural(hrHigh.length, 'insight.hrHigh'));
        if (workouts.unplanned.length) {
          const un = workouts.unplanned.filter(a => a.sport !== 'strength');
          if (un.length) add('weaknesses', 'unplanned', I18N.plural(un.length, 'insight.unplanned', { load: U.fmt(U.sum(un.map(a => a.load)), 0) }));
        }
      }

      // --- HR efficiency / aerobic development
      const ef = tr('ef', 'run');
      if (ef && ef.dir !== 'stable') {
        if (ef.quality === 'good') add('strengths', 'aerobicEfficiency', t('insight.efGood', { value: U.signed(ef.perWeek / ef.mean * 100, 1) }));
        else add('weaknesses', 'aerobicEfficiency', t('insight.efBad', { value: U.signed(ef.perWeek / ef.mean * 100, 1) }));
      }
      const z2hi = profile.zones[1][1];
      const steadyRuns = runs.filter(a => a.date > U.addDays(ref, -28) && a.duration >= 1200 && a.avgHr);
      if (steadyRuns.length >= 2) {
        const aboveZ2 = steadyRuns.filter(a => a.avgHr > z2hi).length / steadyRuns.length;
        if (aboveZ2 > 0.6) {
          add('weaknesses', 'aerobicBase', t('insight.aboveZ2', { pct: pct(aboveZ2), z2max: I18N.num(z2hi, 0) }));
          add('recommendations', 'aerobicBase', t('insight.aboveZ2Rec', { z2max: I18N.num(z2hi, 0) }));
        }
      }
      const te = recent.map(a => a.aerobicTE).filter(v => v != null);
      if (te.length) {
        const hi = te.filter(v => v >= 4).length / te.length, imp = te.filter(v => v >= 3).length / te.length;
        if (hi > 0.3) add('weaknesses', 'trainingEffect', t('insight.teHigh', { pct: pct(hi) }));
        if (imp >= 0.25 && hi <= 0.3) add('strengths', 'trainingEffect', t('insight.teImproving', { pct: pct(imp) }));
        if (imp < 0.15) add('recommendations', 'trainingEffect', t('insight.teRec'));
      }
      if (!acts.some(a => a.anaerobicTE != null)) add('recommendations', 'data', t('insight.noAnaerobic'));

      // --- Pacing consistency
      const easyRuns = runs.filter(a => a.date > U.addDays(ref, -42) && a.duration >= 1200 && a.paceSec && a.IF < 0.9);
      if (easyRuns.length >= 3) {
        const cv = U.sd(easyRuns.map(a => a.paceSec)) / U.mean(easyRuns.map(a => a.paceSec));
        if (cv < 0.05) add('strengths', 'pacing', t('insight.pacingConsistent', { cv: I18N.num(cv * 100, 1) }));
        else if (cv > 0.1) add('weaknesses', 'pacing', t('insight.pacingVariable', { cv: I18N.num(cv * 100, 1) }));
      }

      // --- Running economy
      dyn.metrics.forEach(m => {
        if (m.score == null) return;
        const value = I18N.num(m.value, m.decimals);
        const target = m.target != null ? t('insight.targetSuffix', { value: I18N.num(m.target, m.decimals), unit: m.unit }) : '';
        if (m.score >= 90) add('strengths', 'runningEconomy', t('insight.economyItem', { label: m.label, value, unit: m.unit, target, band: m.band ? I18N.bandText(m.band) : t('insight.onTarget') }));
        else if (m.score < 75) {
          add('weaknesses', 'runningEconomy', t('insight.economyItem', { label: m.label, value, unit: m.unit, target, band: m.band ? I18N.bandText(m.band) : t('insight.offTarget') }));
          add('recommendations', 'runningEconomy', ECONOMY_TIPS[m.key](m.target));
        }
      });

      // --- Targets
      const vo2 = R.vo2Current;
      const vo2T = Plan.targetAt(plan.targets.vo2max, ref);
      if (vo2 != null && vo2T != null) {
        if (vo2 >= vo2T) add('strengths', 'vo2max', t('insight.vo2Good', { value: I18N.num(vo2, 1), target: I18N.num(vo2T, 1) }));
        else add('weaknesses', 'vo2max', t('insight.vo2Bad', { value: I18N.num(vo2, 1), target: I18N.num(vo2T, 1) }));
      }
      const swims = acts.filter(a => a.sport === 'swim' && a.paceSec && a.date > U.addDays(ref, -28));
      const cssT = Plan.targetAt(plan.targets.css, ref);
      if (swims.length && cssT) {
        const p = U.mean(swims.map(a => a.paceSec));
        if (p <= cssT) add('strengths', 'swim', t('insight.swimGood', { pace: U.fmtPace(p), target: U.fmtPace(cssT) }));
        else add('weaknesses', 'swim', t('insight.swimBad', { pace: U.fmtPace(p), target: U.fmtPace(cssT) }));
      }
      const sw = tr('avgSwolf', 'swim');
      if (sw && sw.quality === 'good') add('strengths', 'swimTechnique', t('insight.swolfGood', { value: U.signed(sw.perWeek, 1) }));
      if (sw && sw.quality === 'bad') add('weaknesses', 'swimTechnique', t('insight.swolfBad', { value: U.signed(sw.perWeek, 1) }));

      // --- Strength consistency
      const str = recent.filter(a => a.sport === 'strength').length;
      if (str >= 6) add('strengths', 'strength', t('insight.strengthGood', { count: I18N.num(str, 0) }));
      else if (str < 3 && Sports.allows('metric', 'wo_strength', plan.sport)) add('recommendations', 'strength', t('insight.strengthRec'));

      // --- Data quality
      const noHr = recent.filter(a => !a.avgHr && ['swim', 'run', 'bike'].includes(a.sport));
      if (noHr.length) add('recommendations', 'data', I18N.plural(noHr.length, 'insight.noHr'));
      if (acts.some(a => a.distanceEstimated)) add('recommendations', 'data', t('insight.indoorNoDist'));
      if (Sports.allows('metric', 'power', plan.sport) && !acts.some(a => a.avgPower)) add('recommendations', 'data', t('insight.noPower'));

      return out;
    },

    /** Narrative analysis blocks for the Insights tab. */
    sections(R) {
      const t = (k, v) => I18N.t(k, v);
      const { acts, ref, profile, trends, dyn, lastDay } = R;
      const recent = acts.filter(a => a.date > U.addDays(ref, -28) && a.date <= ref);
      const runs = recent.filter(a => a.sport === 'run');
      const zt = Compare.sumZones(recent);
      const zd = Compare.zoneDistFromTimes(zt);
      const tr = k => trends.find(x => x.key === k && x.sport === 'run');
      const te = recent.map(a => a.aerobicTE).filter(v => v != null);
      const teBins = ['Recovery', 'Maintaining', 'Improving', 'Highly improving', 'Overreaching'].map(l => `${I18N.teLabel(l)}: ${I18N.num(recent.filter(a => a.teLabel === l).length, 0)}`);
      const easy = runs.filter(a => a.duration >= 1200 && a.paceSec);
      const varAvg = U.mean(runs.map(a => a.paceVariability));
      const efT = tr('ef'), vo2T = tr('vo2'), paceT = tr('paceSec');
      return [
        {
          title: t('section.hrEfficiency'), items: [
            t('section.avgRunHr', { hr: U.fmt(U.mean(runs.map(a => a.avgHr)), 0), pace: U.fmtPace(U.mean(runs.map(a => a.paceSec))) }),
            efT ? t('section.efTrend', { value: U.signed(efT.perWeek, 3), dir: t('trend.direction' + (efT.dir === 'up' ? 'Up' : efT.dir === 'down' ? 'Down' : 'Stable')) }) : t('section.efInsufficient'),
            zd ? t('section.zones', { z12: I18N.num(zd.z12, 0), z3: I18N.num(zd.z3, 0), z45: I18N.num(zd.z45, 0) }) : t('section.noZoneData'),
            t('section.zonesUsed', { zones: profile.zones.map((z, i) => `Z${i + 1} ${z[0]}–${z[1]}`).join(' · '), maxHr: I18N.num(profile.maxHr, 0), source: I18N.maxHrSourceText(profile.maxHrSource) })
          ]
        },
        {
          title: t('section.aerobicDev'), items: [
            t('section.load', { ctl: U.fmt(lastDay && lastDay.ctl, 1), atl: U.fmt(lastDay && lastDay.atl, 1), tsb: U.signed(lastDay && lastDay.tsb, 1) }),
            te.length ? I18N.plural(te.length, 'section.teMean', { mean: U.fmt(U.mean(te), 1), bins: teBins.join(', ') }) : t('section.noTe'),
            acts.some(a => a.anaerobicTE != null)
              ? t('section.anaerobicMean', { value: U.fmt(U.mean(recent.map(a => a.anaerobicTE)), 1) })
              : t('section.anaerobicInferred', { value: zd ? `${I18N.num(zd.z45, 0)} ${t('unit.percent')}` : '—' }),
            ...(Sports.allows('metric', 'vo2max', R.plan.sport) ? [vo2T ? t('section.vo2Trend', { value: U.signed(vo2T.perWeek, 2) }) : t('section.vo2Insufficient')] : [])
          ]
        },
        {
          title: t('section.pacingConsistency'), items: [
            easy.length >= 2 ? t('section.paceCv', { value: I18N.num(U.sd(easy.map(a => a.paceSec)) / U.mean(easy.map(a => a.paceSec)) * 100, 1) }) : t('section.paceCvInsufficient'),
            varAvg != null ? t('section.paceVariability', { value: I18N.num(varAvg * 100, 0), note: varAvg > 0.2 ? t('section.surges') : t('section.steady') }) : t('section.noBestPace'),
            paceT ? t('section.paceTrend', { value: U.signed(paceT.perWeek, 1), unit: t('unit.sPerKm'), quality: paceT.quality === 'good' ? t('section.gettingFaster') : paceT.quality === 'bad' ? t('section.gettingSlower') : t('trend.directionStable') }) : t('section.noPaceTrend')
          ]
        },
        {
          title: t('section.runningEconomy'), items: dyn.metrics.length
            ? dyn.metrics.map(m => t('section.economyItem', {
                label: m.label,
                value: I18N.num(m.value, m.decimals),
                unit: m.unit,
                target: m.target != null ? t('section.vsTarget', { value: I18N.num(m.target, m.decimals) }) : '',
                band: m.band ? I18N.bandText(m.band) : t('band.na'),
                score: m.score != null ? t('section.scoreSuffix', { score: I18N.num(Math.round(m.score), 0) }) : ''
              }))
            : [t('section.noDynamics')]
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
      if (!parsed.activities.length) throw new Error(I18N.t('error.noActivities'));
      const plan = planJson ? Plan.normalize(planJson, opts.sport) : Sports.projectPlan(Plan.empty(), Sports.resolve(opts.sport || 'triathlon'));
      const acts = parsed.activities.filter(a => Sports.activities(plan.sport).includes(a.sport));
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
      const compliance = plan.hasPlan ? Compare.overall(weeks, workouts, dyn, plan.sport) : { score: null, components: [] };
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
      R.sections = Insights.sections(R).filter((_, i) => Sports.allows('metric', ['efficiency_factor', 'training_effect', 'pace', 'running_economy'][i], plan.sport));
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
      if (!Sports.allows('chart', id)) {
        if (this.registry[id]) { this.registry[id].destroy(); delete this.registry[id]; }
        return null;
      }
      const box = el.parentElement;
      box.classList.remove('is-empty');
      if (this.registry[id]) this.registry[id].destroy();
      this.registry[id] = new global.Chart(el, config);
      return this.registry[id];
    },
    empty(id, msg = I18N.t('empty.noData')) {
      const el = document.getElementById(id);
      if (!el) return;
      if (this.registry[id]) { this.registry[id].destroy(); delete this.registry[id]; }
      if (!Sports.allows('chart', id)) return;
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

    /** Merge English reference data with the Spanish overlay (display text only). */
    localizedRef() {
      const base = global.METRICS_REFERENCE || { metrics: [], charts: {}, ui_help: {}, categories: [], phases: {}, objectives: {}, training_models: {} };
      if (I18N.locale !== 'es') return base;
      const es = I18N.refOverlay();
      if (!es) return base;
      const mergeById = (list, overlay, keyField) => list.map(item => {
        const t = overlay && (keyField ? overlay[item[keyField]] : overlay[item.id]);
        return t ? Object.assign({}, item, t) : item;
      });
      const mergeMap = (baseMap, overlay) => {
        const out = {};
        Object.keys(baseMap || {}).forEach(k => { out[k] = overlay && overlay[k] ? Object.assign({}, baseMap[k], overlay[k]) : baseMap[k]; });
        return out;
      };
      const esMetrics = es.metrics || {};
      const mergeMetric = item => {
        const o = esMetrics[item.id];
        if (!o) return item;
        const merged = Object.assign({}, item, o);
        // Labels such as "Race Readiness" or "Recovery Swim" use the same value in
        // acronym and full_name in English; keep the localized label as the badge text.
        if (!Object.prototype.hasOwnProperty.call(o, 'acronym') && item.acronym && item.acronym === item.full_name && o.full_name) {
          merged.acronym = o.full_name;
        }
        return merged;
      };
      return Object.assign({}, base, {
        categories: Array.isArray(es.categories) && es.categories.length ? es.categories : base.categories,
        metrics: (base.metrics || []).map(mergeMetric),
        charts: mergeMap(base.charts, es.charts),
        phases: mergeMap(base.phases, es.phases),
        objectives: mergeMap(base.objectives, es.objectives),
        training_models: mergeMap(base.training_models, es.training_models),
        race_info: Object.assign({}, base.race_info, es.race_info || {}),
        recovery_week_info: Object.assign({}, base.recovery_week_info, es.recovery_week_info || {})
      });
    },
    loadRef() {
      this.ref = this.localizedRef();
      this.ref = Object.assign({}, this.ref, {
        metrics: this.ref.metrics.filter(m => Sports.allows('metric', m.id)).map(m =>
          Sports.commonMetrics.includes(m.id) ? Object.assign({}, m, { category: I18N.t('sport.generalMetrics') }) : m),
        charts: Object.fromEntries(Object.entries(this.ref.charts).filter(([id]) => Sports.allows('chart', id)))
      });
      this.ref.categories = [...new Set(this.ref.metrics.map(m => m.category))];
      this.byId = {};
      this.aliasIndex = {};
      this.re = null;
      (this.ref.metrics || []).forEach(m => { this.byId[m.id] = m; });
      this.buildAliases();
    },
    init() {
      this.loadRef();
      document.body.insertAdjacentHTML('beforeend', `
        <div id="helpTip" class="help-tip" role="tooltip" hidden></div>
        <div id="helpModal" class="modal" hidden>
          <div class="modal-backdrop" data-close></div>
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
            <div class="modal-bar">
              <button type="button" class="btn ghost" id="helpBack" hidden>${U.esc(I18N.t('help.back'))}</button>
              <button type="button" class="modal-close" data-close aria-label="${U.esc(I18N.t('help.close'))}">×</button>
            </div>
            <div id="helpBody" class="modal-body"></div>
          </div>
        </div>`);
      this.bindEvents();
    },
    refreshOpen() {
      if (!this.current) return;
      const c = this.current;
      if (c.kind === 'metric') this.open(c.id, false, c.workoutId);
      else if (c.kind === 'chart') this.openChart(c.id, false);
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
          const session = t.closest('[data-workout-id]');
          if (t.dataset.help) this.open(t.dataset.help, true, session && session.dataset.workoutId); else this.openChart(t.dataset.chartHelp);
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
      return m ? `<button type="button" class="info-icon" data-help="${id}" aria-label="${U.esc(I18N.t('help.ariaWhatIs', { name: m.full_name }))}">ⓘ</button>` : '';
    },
    /** Adds ⓘ to static [data-help-icon] elements and chart titles (detected from their canvas). */
    decorate(root = document) {
      root.querySelectorAll('[data-help-icon]').forEach(el => {
        el.querySelectorAll(':scope > .info-icon').forEach(n => n.remove());
        el.insertAdjacentHTML('beforeend', ` ${this.icon(el.dataset.helpIcon)}`);
      });
      root.querySelectorAll('canvas[id^="ch-"], canvas[id^="g-"]').forEach(cv => {
        const card = cv.closest('.card');
        const head = card && card.querySelector('h3, h4');
        if (!head) return;
        head.querySelectorAll('[data-help-decor]').forEach(n => n.remove());
        const id = cv.id, metric = this.ref.ui_help && this.ref.ui_help[id];
        if (this.ref.charts[id]) {
          head.insertAdjacentHTML('beforeend', ` <button type="button" class="info-icon" data-help-decor data-chart-help="${id}" aria-label="${U.esc(I18N.t('help.ariaAboutChart'))}">ⓘ</button><a href="#" class="what-link" data-help-decor data-chart-help="${id}">${U.esc(I18N.t('help.whatLookingAt'))}</a>`);
        } else if (metric && this.byId[metric]) {
          head.insertAdjacentHTML('beforeend', ` <span data-help-decor>${this.icon(metric)}</span><a href="#" class="what-link" data-help-decor data-help="${metric}">${U.esc(I18N.t('help.learnMore'))}</a>`);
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
        link = `<a href="#" data-help="${id}">${U.esc(I18N.t('help.learnMoreArrow'))}</a>`;
        const v = this.values[id];
        if (v) {
          const lvl = this.assess(m, v.value);
          extra = `<p class="tip-val">${U.esc(I18N.t('help.yourValue'))} <b>${U.esc(v.display)}</b>${lvl ? ` <span class="lvl-tag lvl-${lvl}">${U.esc(I18N.levelText(lvl))}</span>` : ''}</p>`;
        }
      } else if (cid && this.ref.charts[cid]) {
        const c = this.ref.charts[cid];
        title = c.title; text = c.represents;
        link = `<a href="#" data-chart-help="${cid}">${U.esc(I18N.t('help.whatLookingAtArrow'))}</a>`;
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
    open(id, push = true, workoutId = null) {
      const m = this.byId[id];
      if (!m) return;
      this.beforeShow(push);
      this.current = { kind: 'metric', id, workoutId };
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
      if (prev.kind === 'metric') this.open(prev.id, false, prev.workoutId); else this.openChart(prev.id, false);
    },
    relatedHtml(ids) {
      const r = (ids || []).filter(id => this.byId[id]);
      return r.length ? `<section class="help-sec"><h4>${U.esc(I18N.t('help.related'))}</h4><div class="chips">${r.map(id => `<a href="#" class="chip" data-help="${id}">${U.esc(this.byId[id].full_name)}</a>`).join('')}</div></section>` : '';
    },
    metricHtml(m) {
      const L = t => this.linkify(t, m.id);
      const p = t => (t ? `<p>${L(t)}</p>` : '');
      const sec = (title, body, cls = '') => (body ? `<section class="help-sec ${cls}"><h4>${U.esc(title)}</h4>${body}</section>` : '');
      const v = this.values[m.id];
      const level = v ? this.assess(m, v.value) : null;
      const interp = m.interpretation ? `<div class="interp">${LEVELS.map(l => `
        <div class="lvl lvl-${l} ${level === l ? 'is-you' : ''}"><b>${U.esc(I18N.levelText(l))}${level === l ? ` · ${U.esc(I18N.t('help.you'))}` : ''}</b><span>${L(m.interpretation[l] || '—')}</span></div>`).join('')}</div>` : '';
      const tips = m.tips_to_improve && m.tips_to_improve.length ? `<ul>${m.tips_to_improve.map(t => `<li>${L(t)}</li>`).join('')}</ul>` : '';
      const list = arr => (arr && arr.length ? `<ul>${arr.map(t => `<li>${L(t)}</li>`).join('')}</ul>` : '');
      const objs = this.ref.objectives || {};
      const contrib = (m.contributes_to || []).filter(k => objs[k]).map(k => `<a href="#" class="goal-chip term" data-help="${objs[k].help}" style="--c:${objs[k].color}">${objs[k].icon} ${U.esc(objs[k].label)}</a>`).join('');
      return `
        <header class="help-head">
          <div class="help-tags"><span class="badge info">${U.esc(m.category)}</span>${(m.tags || []).filter(t => Sports.allows('tag', t)).map(t => `<span class="badge">${U.esc(I18N.t('refTag.' + t))}</span>`).join('')}</div>
          <h2 id="helpTitle">${U.esc(m.full_name)}${m.acronym && m.acronym !== m.full_name ? ` <small>${U.esc(m.acronym)}</small>` : ''}</h2>
        </header>
        ${v ? `<div class="your-value lvl-${level || 'none'}"><span>${U.esc(I18N.t('help.yourCurrentValue'))}</span><b>${U.esc(v.display)}</b>${level ? `<em>${U.esc(I18N.levelText(level))}</em>` : ''}</div>` : ''}
        ${sec(I18N.t('help.inSimpleTerms'), p(m.definition), 'lead')}
        <div class="help-grid">
          ${sec(I18N.t(m.type === 'workout' ? 'help.whyWorkout' : 'help.whyMatters'), p(m.why_it_matters), m.type === 'workout' ? 'lead' : '')}
          ${sec(I18N.t('help.coachUse'), p(m.coach_use))}
          ${sec(I18N.t('help.example'), p(m.example))}
        </div>
        ${m.type === 'workout' ? sec(I18N.t('help.execution'), PlanView.helpExecution(m.id, this.current && this.current.workoutId)) : ''}
        ${m.type === 'workout' && this.current && this.current.workoutId ? GarminDownloads.slot(this.current.workoutId) : ''}
        ${sec(I18N.t('help.contributesTo'), contrib ? `<div class="chips">${contrib}</div>` : '')}
        ${sec(I18N.t('help.principles'), list(m.principles))}
        ${sec(I18N.t('help.benefits'), list(m.benefits))}
        ${sec(I18N.t('help.recommendedRange'), p(m.recommended_range))}
        ${sec(I18N.t('help.valueGoodBad'), interp)}
        ${sec(I18N.t('help.howToImprove'), tips)}
        <details class="help-adv"><summary>${U.esc(I18N.t('help.advanced'))}</summary>${p(m.how_it_is_calculated)}${p(m.advanced)}</details>
        ${this.relatedHtml(m.related_metrics)}`;
    },
    chartHtml(c) {
      const L = t => this.linkify(t);
      const list = arr => (arr && arr.length ? `<ul>${arr.map(t => `<li>${L(t)}</li>`).join('')}</ul>` : `<p class="muted">${U.esc(I18N.t('help.noData'))}</p>`);
      return `
        <header class="help-head">
          <div class="help-tags"><span class="badge info">${U.esc(I18N.t('help.chartGuideBadge'))}</span></div>
          <h2 id="helpTitle">${U.esc(c.title)}</h2>
        </header>
        <section class="help-sec lead"><h4>${U.esc(I18N.t('help.whatLookingAt'))}</h4><p>${L(c.represents)}</p></section>
        <section class="help-sec"><h4>${U.esc(I18N.t('help.howRead'))}</h4><p>${L(c.interpret)}</p></section>
        <div class="help-grid">
          <section class="help-sec warn"><h4>${U.esc(I18N.t('help.warningSigns'))}</h4>${list(c.warning_signs)}</section>
          <section class="help-sec good"><h4>${U.esc(I18N.t('help.positiveIndicators'))}</h4>${list(c.positive_indicators)}</section>
        </div>
        <section class="help-sec"><h4>${U.esc(I18N.t('help.recommendedActions'))}</h4>${list(c.actions)}</section>
        ${this.relatedHtml(c.related)}`;
    },

    /* ---------- Athlete Guide ---------- */
    renderGuide() {
      const cats = this.ref.categories.length ? this.ref.categories : [...new Set(this.ref.metrics.map(m => m.category))];
      const { q, cat, view } = this.guide;
      $('guideCats').innerHTML = ['all', ...cats].map(c => `<button type="button" class="chip ${cat === c ? 'active' : ''}" data-cat="${U.esc(c)}">${c === 'all' ? U.esc(I18N.t('guide.allCategories')) : U.esc(c)}</button>`).join('');
      $('guideCats').hidden = view === 'charts';
      const nq = U.normKey(q);
      const out = $('guideResults');
      out.classList.toggle('guide-grid', view !== 'acronyms');
      if (view === 'charts') {
        const charts = Object.entries(this.ref.charts).filter(([, c]) => !nq || U.normKey(`${c.title} ${c.represents}`).includes(nq));
        out.innerHTML = charts.map(([id, c]) => `
          <article class="guide-card"><div class="guide-card-head"><h4>${U.esc(c.title)}</h4><span class="badge info">${U.esc(I18N.t('guide.chartBadge'))}</span></div>
          <p>${U.esc(c.represents)}</p><a href="#" data-chart-help="${id}">${U.esc(I18N.t('help.whatLookingAtArrow'))}</a></article>`).join('') || `<p class="muted">${U.esc(I18N.t('guide.noCharts'))}</p>`;
        $('guideCount').textContent = I18N.plural(charts.length, 'guide.chartCount');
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
      const items = this.ref.metrics.filter(m => (views[view] || views.all)(m) && (cat === 'all' || m.category === cat) && match(m))
        .sort((a, b) => (view === 'acronyms' ? a.acronym.localeCompare(b.acronym) : a.full_name.localeCompare(b.full_name)));
      if (!items.length) out.innerHTML = `<p class="muted">${U.esc(I18N.t('guide.noEntries'))}</p>`;
      else if (view === 'acronyms') {
        out.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th>${U.esc(I18N.t('guide.acronymCol'))}</th><th>${U.esc(I18N.t('guide.meaningCol'))}</th><th>${U.esc(I18N.t('guide.categoryCol'))}</th><th></th></tr></thead><tbody>${items.map(m => `
          <tr><td><b>${U.esc(m.acronym)}</b></td><td>${U.esc(m.full_name)}</td><td>${U.esc(m.category)}</td><td><a href="#" data-help="${m.id}">${U.esc(I18N.t('help.learnMoreArrow'))}</a></td></tr>`).join('')}</tbody></table></div>`;
      } else {
        out.innerHTML = items.map(m => {
          const v = this.values[m.id];
          const lvl = v ? this.assess(m, v.value) : null;
          return `<article class="guide-card">
            <div class="guide-card-head"><h4>${U.esc(m.full_name)}</h4>${m.acronym && m.acronym !== m.full_name ? `<span class="badge info">${U.esc(m.acronym)}</span>` : ''}</div>
            <small class="muted">${U.esc(m.category)}${m.type === 'concept' ? U.esc(I18N.t('guide.conceptSuffix')) : ''}</small>
            ${v ? `<div class="guide-val">${U.esc(I18N.t('help.yourValue'))} <b>${U.esc(v.display)}</b>${lvl ? ` <span class="lvl-tag lvl-${lvl}">${U.esc(I18N.levelText(lvl))}</span>` : ''}</div>` : ''}
            <p>${U.esc(m.definition)}</p>
            <a href="#" data-help="${m.id}">${U.esc(I18N.t('help.learnMoreArrow'))}</a></article>`;
        }).join('');
      }
      $('guideCount').textContent = I18N.plural(items.length, 'guide.entryCount');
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

    ref(key) {
      const value = Help.ref[key] || {};
      return value.help && !Sports.allows('metric', value.help)
        ? Object.assign({}, value, { help: 'race_readiness' }) : value;
    },
    today() { return U.startOfDay(new Date()); },
    fmtDay(d) { return d.toLocaleDateString(I18N.localeTag(), { weekday: 'short', day: '2-digit', month: 'short' }); },
    family(name) {
      const k = U.normKey(name);
      for (const [fam, words] of Object.entries(this.ref('phase_keywords'))) if (words.some(w => k.includes(w))) return fam;
      return 'other';
    },
    phaseInfo(name) {
      const p = this.ref('phases'), info = p[this.family(name)] || p.other || {};
      if (Sports.allows('content', 'triathlonDetail')) return info;
      return Object.assign({}, info, {
        purpose: I18N.t('sport.phasePurpose', { sport: I18N.t('sportProfile.' + Sports.active) }),
        athlete_points: [], adaptations: [], focus: [], workouts: '', kpis: [],
        race_connection: '', fatigue: I18N.t('sport.phaseFatigue')
      });
    },
    weekOf(n) { return this.plan.weeks.find(w => w.week === n); },
    workoutsOf(w) { return this.plan.workouts.filter(x => x.date >= w.start && x.date < w.end); },
    currentWeek() { const t = this.today(); return this.plan.weeks.find(w => t >= w.start && t < w.end) || null; },
    workoutEntry(x) {
      const map = this.ref('workout_types'), t = U.normKey(x.type);
      return Help.byId[map[`${x.sport}:${t}`] || map[t] || this.ref('sport_defaults')[x.sport]] || null;
    },
    executionHtml(steps) {
      const localized = Plan.localizeExecution(steps);
      if (!localized.steps.length) return '';
      return `<ol class="execution-steps">${localized.steps.map(step => `<li>${Help.linkify(step)}</li>`).join('')}</ol>` +
        (localized.fallback ? `<p class="muted">${U.esc(I18N.t('plan.executionFallback'))}</p>` : '');
    },
    helpExecution(id, workoutId) {
      if (!this.plan) return '';
      const matches = this.plan.workouts.concat(this.plan.sessionTemplates).filter(w => {
        const entry = this.workoutEntry(w);
        return entry && entry.id === id;
      });
      if (workoutId) {
        const session = matches.find(w => w.id === workoutId);
        return session ? this.executionHtml(session.howToExecute) : '';
      }
      const groups = new Map();
      matches.filter(w => w.howToExecute.length).forEach(w => {
        const key = JSON.stringify(w.howToExecute);
        if (!groups.has(key)) groups.set(key, w);
      });
      return [...groups.values()].map(w =>
        (groups.size > 1 ? `<h5>${U.esc(I18N.planTitle(w.title))}</h5>` : '') + this.executionHtml(w.howToExecute)).join('');
    },
    objectivesOf(x, entry) {
      const objs = this.ref('objectives');
      const keys = x.contributes && x.contributes.length ? x.contributes : (entry && entry.contributes_to) || [];
      return keys.filter(k => objs[k] && Sports.allows('metric', objs[k].help)).map(k => Object.assign({ key: k }, objs[k]));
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
      const refreshToday = () => {
        if (!this.plan || this.todayKey === U.dayKey(this.today())) return;
        this.safe('renderToday');
        if (this.plan.weeks.length) this.safe('renderWeek');
      };
      global.setInterval(refreshToday, 60000);
      global.addEventListener('focus', refreshToday);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshToday(); });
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
      $('todayTraining').hidden = !has;
      $('garminHelp').hidden = !has;
      if (!has) return;
      if (json !== this.json) { this.json = json; this.week = null; this.phase = null; }
      GarminDownloads.check(json);
      this.plan = Plan.normalize(json, Sports.active);
      this.R = R || null;
      this.safe('renderToday');
      if (!this.plan.weeks.length) {
        $('planView').hidden = true;
        UI.applySportView();
        return;
      }
      this.profile = Plan.resolveProfile(this.plan, R ? R.acts : []);
      const cur = this.currentWeek() || (this.today() < this.plan.weeks[0].start ? this.plan.weeks[0] : this.plan.weeks[this.plan.weeks.length - 1]);
      if (this.week == null || !this.weekOf(this.week)) this.week = cur.week;
      if (!this.phase) this.phase = this.weekOf(this.week).phase;
      ['renderHeader', 'renderCoach', 'renderSummary', 'renderTimeline', 'renderPhase', 'renderSeason', 'renderWeek', 'renderPyramid', 'renderJourney']
        .forEach(f => this.safe(f));
      UI.applySportView();
    },

    renderToday() {
      const schedule = Plan.todaySchedule(this.plan);
      this.todayKey = U.dayKey(schedule.date);
      const text = key => U.esc(I18N.t(key));
      const summaries = schedule.workouts.map(x => {
        const rest = Plan.isRestWorkout(x);
        const stats = [
          x.durationMin != null ? `${I18N.num(x.durationMin, 0)} ${I18N.t('unit.min')}` : '',
          x.distanceKm != null ? `${I18N.num(x.distanceKm, 1)} ${I18N.t('unit.km')}` : '',
          x.hrZone || '',
          ...Sports.prescription(x)
        ].filter(Boolean).join(' · ');
        return `<li><b>${rest ? text('today.rest') : U.esc(I18N.planTitle(x.title))}</b>
          ${!rest && stats ? `<span class="muted">${U.esc(stats)}</span>` : ''}</li>`;
      }).join('');
      $('todayTraining').innerHTML = `
        <h2 id="todayTrainingTitle">${text('today.title')}</h2>
        <time datetime="${this.todayKey}">${U.esc(schedule.date.toLocaleDateString(I18N.localeTag(), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))}</time>
        ${summaries ? `<ul class="today-sessions">${summaries}</ul>` : `<p>${text(schedule.state === 'undated' ? 'today.undated' : 'today.empty')}</p>`}
        ${schedule.state === 'rest' ? `<p>${text('today.restNote')}</p>` : ''}
        <p class="muted small">${text('today.localDate')}</p>
        ${summaries ? `<details class="today-details"><summary>${text('today.expand')}</summary>
          <div class="wo-grid">${schedule.workouts.map(x => this.workoutCard(x)).join('')}</div>
        </details>` : ''}`;
    },

    /* ---------- header: profile, race, where am I ---------- */
    renderHeader() {
      const P = this.plan, a = P.athlete, pf = this.profile, t = this.today();
      const cur = this.currentWeek(), N = P.weeks.length;
      const toRace = P.raceDate ? Math.ceil((U.startOfDay(P.raceDate) - t) / DAY_MS) : null;
      const totalDays = P.raceDate && P.startDate ? Math.round((P.raceDate - P.startDate) / DAY_MS) : null;
      const where = cur ? I18N.t('planView.whereWeekOf', { week: cur.week, total: N })
        : t < P.weeks[0].start ? I18N.t('planView.startsIn', { days: Math.ceil((P.weeks[0].start - t) / DAY_MS) })
        : I18N.t('planView.planCompleted');
      const info = cur ? this.phaseInfo(cur.phase) : null;
      const lthr = pf.lthr ? Sports.lthrText(pf) : '';
      const zones = pf.zones.map((z, i) => `<span class="zone-chip z${i + 1}">Z${i + 1} ${z[0]}–${z[1]}</span>`).join('');
      const rt = P.raceTargets || {};
      const goalRows = Object.entries(rt).map(([k, v]) => {
        const ico = (GOAL_ICONS.find(([re]) => re.test(k)) || [, '🎯'])[1];
        const label = I18N.planRaceTarget(k, true);
        return `<li><span>${ico} ${U.esc(label)}</span><b>${U.esc(String(v))}</b></li>`;
      }).join('');
      const progress = P.raceDate && P.startDate ? U.clamp((t - P.startDate) / (P.raceDate - P.startDate) * 100, 0, 100) : null;
      $('pvHeader').innerHTML = `
        <div class="card">
          <h3>${U.esc(I18N.t('planView.profileTitle'))}</h3>
          <ul class="mini-stats col">
            <li><span>${U.esc(I18N.t('planView.name'))}</span><b>${U.esc(I18N.planAthleteName(a.name) || '—')}</b></li>
            <li><span>${U.esc(I18N.t('planView.ageGender'))}</span><b>${U.esc([a.age, I18N.planGender(a.gender)].filter(Boolean).join(' · ') || '—')}</b></li>
            <li><span>${U.esc(I18N.t('planView.maxHr'))} ${Help.icon('max_hr')}</span><b>${pf.maxHr} ${U.esc(I18N.t('unit.bpm'))}</b></li>
            <li><span>${U.esc(I18N.t('planView.restingHr'))} ${Help.icon('resting_hr')}</span><b>${pf.restHr} ${U.esc(I18N.t('unit.bpm'))}</b></li>
            ${lthr ? `<li><span>${U.esc(I18N.t('planView.lthr'))} ${Help.icon('lthr')}</span><b>${U.esc(lthr)}</b></li>` : ''}
            ${a.thresholdPace ? `<li><span>${U.esc(I18N.t('planView.thresholdPace'))} ${Help.icon('threshold_training')}</span><b>${U.fmtPace(a.thresholdPace)} ${U.esc(I18N.t('unit.perKm'))}</b></li>` : ''}
            ${a.ftp != null ? `<li><span>${U.esc(I18N.t('sport.ftp'))} ${Help.icon('ftp')}</span><b>${U.fmt(a.ftp, 0)} ${U.esc(I18N.t('unit.watts'))}</b></li>` : ''}
            ${a.css != null ? `<li><span>${U.esc(I18N.t('sport.css'))} ${Help.icon('css')}</span><b>${U.fmtPace(a.css)} ${U.esc(I18N.t('unit.per100m'))}</b></li>` : ''}
          </ul>
          <div class="zone-row">${zones} ${Help.icon('hr_zones')}</div>
        </div>
        <div class="card race-card">
          <h3>${U.esc(I18N.t('planView.goalRace'))} ${Help.icon('half_ironman')}</h3>
          <div class="race-name">${U.esc(P.event || I18N.t('planView.goalRaceFallback'))}</div>
          <div class="race-date">${P.raceDate ? U.fmtDateLong(P.raceDate) : U.esc(I18N.t('planView.raceDateNotSet'))}</div>
          ${toRace != null && toRace >= 0 ? `<div class="countdown"><b>${I18N.num(toRace, 0)}</b><span>${U.esc(I18N.t('planView.daysToRace'))}</span></div>` : ''}
          <ul class="mini-stats col">${goalRows || `<li class="muted">${U.esc(I18N.t('planView.noGoalTimes'))}</li>`}</ul>
        </div>
        <div class="card">
          <h3>${U.esc(I18N.t('planView.whereAmI'))}</h3>
          <ul class="mini-stats col">
            <li><span>${U.esc(I18N.t('planView.trainingStart'))}</span><b>${P.startDate ? U.fmtDateLong(P.startDate) : U.fmtDateLong(P.weeks[0].start)}</b></li>
            <li><span>${U.esc(I18N.t('planView.raceDate'))}</span><b>${P.raceDate ? U.fmtDateLong(P.raceDate) : '—'}</b></li>
            <li><span>${U.esc(I18N.t('planView.planDuration'))}</span><b>${U.esc(I18N.t(totalDays ? 'planView.weeksDays' : 'planView.weeksOnly', { weeks: N, days: totalDays }))}</b></li>
            <li><span>${U.esc(I18N.t('planView.currentWeek'))}</span><b>${U.esc(where)}</b></li>
            <li><span>${U.esc(I18N.t('planView.currentPhase'))}</span><b>${info ? `<span class="phase-badge" style="--c:${info.color}">${U.esc(I18N.phaseLabel(cur.phase))}</span> ${Help.icon(info.help)}` : '—'}</b></li>
            <li><span>${U.esc(I18N.t('planView.daysRemaining'))}</span><b>${toRace != null ? I18N.num(Math.max(0, toRace), 0) : '—'}</b></li>
          </ul>
          ${progress != null ? `<div class="bar plan-progress"><div style="width:${progress}%;background:linear-gradient(90deg,#34d399,#60a5fa,#f97316,#a78bfa)"></div></div><small class="muted">${U.esc(I18N.t('planView.journeyCompleted', { percent: I18N.num(progress, 0) }))}</small>` : ''}
        </div>`;
    },

    /* ---------- coach Q&A ---------- */
    renderCoach() {
      const P = this.plan, t = this.today(), cur = this.currentWeek();
      const w = cur || this.weekOf(this.week);
      const info = this.phaseInfo(w.phase);
      const rt = P.raceTargets || {};
      const goal = rt.overall_finish_time;
      const toRace = P.raceDate ? Math.max(0, Math.ceil((U.startOfDay(P.raceDate) - t) / DAY_MS)) : null;
      const next = P.workouts.find(x => x.date >= t);
      const ne = next && this.workoutEntry(next);
      const prev = P.weeks[P.weeks.indexOf(w) - 1];
      const why = this.whyWeek(w, prev, this.workoutsOf(w));
      const eventName = P.event || I18N.t('planView.yourGoalRace');
      let answerTrainingFor;
      if (P.raceDate && goal) answerTrainingFor = I18N.t('planView.aEventDateGoal', { event: eventName, date: U.fmtDateLong(P.raceDate), goal });
      else if (P.raceDate) answerTrainingFor = I18N.t('planView.aEventDate', { event: eventName, date: U.fmtDateLong(P.raceDate) });
      else if (goal) answerTrainingFor = I18N.t('planView.aEventGoal', { event: eventName, goal });
      else answerTrainingFor = I18N.t('planView.aEvent', { event: eventName });
      let answerWhere;
      if (cur) {
        const vars = { week: cur.week, total: P.weeks.length, phase: I18N.phaseLabel(cur.phase), days: toRace };
        answerWhere = toRace != null ? I18N.t('planView.aWhereWeek', vars) : I18N.t('planView.aWhereWeekNoDays', vars);
      } else answerWhere = I18N.t('planView.aOutsideDates', { week: w.week });
      let answerNext;
      if (next) {
        answerNext = I18N.t('planView.aNextWorkout', {
          day: this.fmtDay(next.date),
          title: I18N.planTitle(next.title),
          purpose: I18N.planNote(next.purpose) || (ne ? ne.why_it_matters : '')
        });
      } else answerNext = I18N.t('planView.noMoreWorkouts');
      const qa = [
        [I18N.t('planView.qWhatTrainingFor'), answerTrainingFor, 'half_ironman'],
        [I18N.t('planView.qWhereInPlan'), answerWhere, null],
        [I18N.t('planView.qPhaseMatter'), `${info.purpose || ''} ${info.race_connection || ''}`.trim(), info.help],
        [I18N.t('planView.qWeekImportant'), why.slice(0, 2).join(' '), w.recoveryWeek ? 'recovery_week' : null],
        [I18N.t('planView.qAdaptations'), (info.adaptations || []).slice(0, 3).join(' '), null],
        [I18N.t('planView.qNextWorkout'), answerNext, ne && ne.id]
      ];
      $('pvCoach').innerHTML = qa.filter(([, a]) => a).map(([q, a, h]) => `<div class="qa"><dt>${U.esc(q)}</dt><dd>${Help.linkify(a)} ${h ? Help.icon(h) : ''}</dd></div>`).join('');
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
      const wk = n => I18N.t('chart.weekShort', { week: n });
      const cards = [
        [I18N.t('planView.weeklyHours'), `${U.fmt(cur.targetHours, 0)} ${I18N.t('unit.h')}`, I18N.t('planView.thisWeekRangePeak', { min: U.fmt(Math.min(...hours), 0), max: U.fmt(Math.max(...hours), 0), peak: I18N.num(peakW.week, 0) }), 'training_volume'],
        [I18N.t('planView.swimVolume'), `${U.fmt(cur.swimKm, 1)} ${I18N.t('unit.km')}`, I18N.t('planView.thisWeekTotalKm', { total: U.fmt(sum('swimKm'), 0) }), 'swim_efficiency'],
        [I18N.t('planView.bikeVolume'), `${U.fmt(cur.bikeKm, 0)} ${I18N.t('unit.km')}`, I18N.t('planView.longRideThisWeek', { ride: U.fmt(cur.longRideKm, 0), total: U.fmt(sum('bikeKm'), 0) }), 'obj_bike_endurance'],
        [I18N.t('planView.runVolume'), `${U.fmt(cur.runKm, 0)} ${I18N.t('unit.km')}`, I18N.t('planView.longRunThisWeek', { run: U.fmt(cur.longRunKm, 0), total: U.fmt(sum('runKm'), 0) }), 'obj_half_marathon'],
        [I18N.t('planView.gymSessions'), strength.length ? I18N.t('planView.thisWeekCount', { count: I18N.num(curStrength, 0) }) : '—', strength.length ? I18N.t('planView.scheduledInPlan', { count: I18N.num(strength.length, 0) }) : I18N.t('planView.notScheduledYet'), 'wo_strength'],
        [I18N.t('planView.recoveryWeeks'), I18N.num(rec.length, 0), rec.map(w => wk(w.week)).join(' · ') || I18N.t('planView.nonePlanned'), 'recovery_week'],
        [I18N.t('planView.taperPeriod'), taper.length ? `${wk(taper[0].week)}–${wk(taper[taper.length - 1].week)}` : '—', taper.length ? `${U.fmtDate(taper[0].start)} → ${P.raceDate ? U.fmtDate(P.raceDate) : U.fmtDate(taper[taper.length - 1].end)}` : I18N.t('planView.notDefined'), 'taper_phase'],
        [I18N.t('planView.totalPlannedLoad'), U.fmt(sum('load'), 0), I18N.t('planView.weeksAvgWeek', { weeks: I18N.num(W.length, 0), avg: U.fmt(sum('load') / W.length, 0) }), 'training_load']
      ];
      $('pvSummary').innerHTML = cards.filter(([, , , h]) => Sports.allows('metric', h)).map(([l, v, s, h]) => `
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
      const weekLabel = n => I18N.t('chart.weekShort', { week: n });
      const segHtml = segs.map(s => {
        const info = this.phaseInfo(s.name), days = (s.end - s.start) / DAY_MS;
        return `<button type="button" class="tl-seg ${this.phase === s.name ? 'active' : ''}" data-phase="${U.esc(s.name)}" style="flex:${days};--c:${info.color}" title="${U.esc(info.purpose || I18N.phaseLabel(s.name))}">
          <b>${U.esc(I18N.phaseLabel(s.name))}</b><small>${weekLabel(s.weeks[0].week)}–${weekLabel(s.weeks[s.weeks.length - 1].week)}</small></button>`;
      }).join('') + `<button type="button" class="tl-seg tl-race" data-help="${race.help || 'half_ironman'}" style="flex:${raceDays};--c:${race.color || '#facc15'}" title="${U.esc(I18N.t('planView.raceDay'))}">🏁</button>`;
      const weekHtml = P.weeks.map(w => {
        const info = this.phaseInfo(w.phase);
        const cls = [w.recoveryWeek ? 'rec' : '', w.raceWeek ? 'race' : '', cur && cur.week === w.week ? 'now' : '', this.week === w.week ? 'sel' : ''].join(' ');
        const tip = I18N.t(w.recoveryWeek ? 'planView.weekTooltipRecovery' : 'planView.weekTooltip', { week: w.week, phase: I18N.phaseLabel(w.phase), date: U.fmtDate(w.start) });
        return `<button type="button" class="tl-week ${cls}" data-week="${w.week}" style="flex:${(w.end - w.start) / DAY_MS};--c:${info.color}" title="${U.esc(tip)}">${w.week}</button>`;
      }).join('') + `<span style="flex:${raceDays}"></span>`;
      const pos = (t - start) / DAY_MS / totalDays * 100;
      const legend = Object.entries(this.ref('phases')).filter(([k]) => k !== 'other')
        .map(([, p]) => `<span><i style="background:${p.color}"></i>${U.esc(p.label)} ${Help.icon(p.help)}</span>`).join('') +
        `<span><i class="rec-i"></i>${U.esc(I18N.t('planView.recoveryWeek'))} ${Help.icon('recovery_week')}</span><span><i style="background:${race.color}"></i>${U.esc(I18N.t('planView.raceDay'))}</span>`;
      $('pvTimeline').innerHTML = `
        <div class="timeline">
          <div class="tl-track">${segHtml}</div>
          <div class="tl-weeks">${weekHtml}</div>
          ${pos >= 0 && pos <= 100 ? `<div class="tl-today" style="left:${pos}%"><span>${U.esc(I18N.t('planView.today'))}</span></div>` : ''}
        </div>
        <div class="tl-labels"><span>${U.esc(I18N.t('planView.startLabel', { date: U.fmtDate(start) }))}</span><span>${U.esc(I18N.t('planView.raceLabel', { date: P.raceDate ? U.fmtDate(P.raceDate) : '—' }))}</span></div>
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
      const phaseName = I18N.phaseLabel(s.name);
      const meta = I18N.t(hours.length ? 'planView.phaseMetaHours' : 'planView.phaseMetaNoHours', {
        from: s.weeks[0].week, to: s.weeks[s.weeks.length - 1].week,
        start: U.fmtDate(s.start), end: U.fmtDate(U.addDays(s.end, -1)), weeks: s.weeks.length,
        min: hours.length ? U.fmt(Math.min(...hours), 0) : '', max: hours.length ? U.fmt(Math.max(...hours), 0) : ''
      });
      $('pvPhase').style.setProperty('--c', info.color);
      $('pvPhase').innerHTML = `
        <div class="phase-head">
          <div>
            <h3><span class="phase-badge" style="--c:${info.color}">${U.esc(I18N.t('planView.phaseTitle', { phase: phaseName }))}</span> ${Help.icon(info.help)}</h3>
            <small class="muted">${U.esc(meta)}</small>
          </div>
          <div class="phase-actions">
            <a href="#" class="btn ghost" data-help="${info.help}">${U.esc(I18N.t('planView.learnMore'))}</a>
            <button type="button" class="btn ghost" data-week="${s.weeks[0].week}">${U.esc(I18N.t('planView.exploreWeek', { week: s.weeks[0].week }))}</button>
          </div>
        </div>
        ${ph.objective ? `<p class="phase-obj">🎯 ${L(I18N.planObjective(ph.objective))}</p>` : ''}
        <div class="phase-grid">
          <section><h4>${U.esc(I18N.t('planView.purpose'))}</h4><p>${L(info.purpose || '')}</p></section>
          ${info.athlete_points && info.athlete_points.length ? `<section><h4>${U.esc(I18N.t('planView.inThisPhase'))}</h4>${list(info.athlete_points)}</section>` : ''}
          ${info.adaptations && info.adaptations.length ? `<section><h4>${U.esc(I18N.t('planView.expectedAdaptations'))}</h4>${list(info.adaptations)}</section>` : ''}
          ${info.focus && info.focus.length ? `<section><h4>${U.esc(I18N.t('planView.trainingFocus'))}</h4>${list(info.focus)}</section>` : ''}
          ${info.workouts ? `<section><h4>${U.esc(I18N.t('planView.typicalWorkouts'))}</h4><p>${L(info.workouts)}</p></section>` : ''}
          <section><h4>${U.esc(I18N.t('planView.expectedFatigue'))}</h4><div class="fatigue-dots">${dots}</div><p>${U.esc(info.fatigue || '—')}</p></section>
          ${info.kpis && info.kpis.length ? `<section><h4>${U.esc(I18N.t('planView.kpis'))}</h4>${list(info.kpis)}</section>` : ''}
          <section><h4>${U.esc(I18N.t('planView.plannedIntensity'))} ${Help.icon('pyramidal_training')}</h4>${z ? `
            <div class="zbar"><span style="flex:${z.z12};background:${CONFIG.zoneColors[1]}">Z1–Z2 ${I18N.num(z.z12, 0)} %</span><span style="flex:${z.z3};background:${CONFIG.zoneColors[2]}">Z3 ${I18N.num(z.z3, 0)} %</span><span style="flex:${z.z45};background:${CONFIG.zoneColors[4]}">${I18N.num(z.z45, 0)} %</span></div>` : `<p class="muted">${U.esc(I18N.t('planView.notDefinedFull'))}</p>`}</section>
        </div>
        ${info.race_connection ? `<p class="phase-race">🏁 <b>${U.esc(I18N.t('planView.howHelpsRace'))}</b> ${L(info.race_connection)}</p>` : ''}`;
    },

    /* ---------- season chart ---------- */
    renderSeason() {
      const W = this.plan.weeks;
      const col = w => alpha(this.phaseInfo(w.phase).color, w.recoveryWeek ? 0.45 : 0.85);
      Charts.make('ch-plan-weeks', {
        type: 'bar',
        data: {
          labels: W.map(w => I18N.t('chart.weekShort', { week: w.week })),
          datasets: [
            { label: I18N.t('planView.chartPlannedHours'), data: W.map(w => w.targetHours), backgroundColor: W.map(col), borderColor: W.map(w => (w.week === this.week ? '#ffffff' : 'transparent')), borderWidth: W.map(w => (w.week === this.week ? 2 : 0)) },
            { type: 'line', label: I18N.t('planView.chartPlannedLoad'), data: W.map(w => w.load), yAxisID: 'y2', borderColor: '#facc15', pointRadius: W.map(w => (w.week === this.week ? 6 : 2)) }
          ]
        },
        options: {
          onClick: (_, els) => { if (els.length) this.selectWeek(W[els[0].index].week); },
          scales: { y: { beginAtZero: true, title: { display: true, text: I18N.t('planView.axisHours') } }, y2: { position: 'right', beginAtZero: true, grid: { display: false }, title: { display: true, text: I18N.t('planView.axisLoad') } } },
          plugins: { tooltip: { callbacks: { afterBody: items => {
            const w = W[items[0].dataIndex];
            const key = w.recoveryWeek ? 'planView.tipPhaseRec' : w.raceWeek ? 'planView.tipPhaseRace' : 'planView.tipPhase';
            return I18N.t(key, { phase: I18N.phaseLabel(w.phase) });
          } } } }
        }
      });
    },

    /* ---------- week explorer ---------- */
    whyWeek(w, prev, wos) {
      const out = [], info = this.phaseInfo(w.phase), fam = this.family(w.phase);
      if (w.objective) out.push(I18N.planObjective(w.objective));
      if (w.raceWeek) out.push(I18N.t('planView.whyRaceWeek', { text: this.ref('race_info').text || '' }));
      else if (w.recoveryWeek) out.push(I18N.t('planView.whyRecoveryWeek', { text: this.ref('recovery_week_info').text || '' }));
      if (!prev || prev.phase !== w.phase) out.push(I18N.t('planView.whyFirstWeek', { phase: I18N.phaseLabel(w.phase), purpose: info.purpose || '' }));
      if (prev && prev.load && w.load && !w.recoveryWeek && !w.raceWeek) {
        const ch = (w.load / prev.load - 1) * 100;
        if (prev.recoveryWeek) out.push(I18N.t('planView.whyAfterRecovery'));
        else if (ch > 3) out.push(I18N.t('planView.whyLoadRises', { pct: I18N.num(ch, 0), week: prev.week }));
        else if (ch < -3 && fam === 'taper') out.push(I18N.t('planView.whyTaperDrop', { pct: I18N.num(Math.abs(ch), 0) }));
        else if (ch < -3) out.push(I18N.t('planView.whyLoadLower', { pct: I18N.num(Math.abs(ch), 0) }));
      }
      if (prev && w.longRideKm > (prev.longRideKm || 0)) out.push(I18N.t('planView.whyLongRide', { km: I18N.num(w.longRideKm, 0), delta: I18N.num(w.longRideKm - (prev.longRideKm || 0), 0) }));
      if (prev && w.longRunKm > (prev.longRunKm || 0)) out.push(I18N.t('planView.whyLongRun', { km: I18N.num(w.longRunKm, w.longRunKm % 1 ? 1 : 0), delta: I18N.num(w.longRunKm - (prev.longRunKm || 0), w.longRunKm % 1 ? 1 : 0) }));
      const keys = wos.filter(x => x.key).length;
      if (keys) out.push(I18N.plural(keys, 'planView.whyKey', { count: I18N.num(keys, 0) }));
      if (!out.length) out.push(info.purpose || I18N.t('planView.whyConsistent'));
      return out;
    },
    /** Representative sessions from weekly targets when the plan has no detailed workouts for a week. */
    synthWorkouts(w) {
      const s = CONFIG.planSpeeds, out = [];
      if (w.longRideKm) out.push({ sport: 'bike', type: 'Long ride', title: I18N.t('planView.synthLongRideTitle', { km: I18N.num(w.longRideKm, w.longRideKm % 1 ? 1 : 0) }), distanceKm: w.longRideKm, durationMin: w.longRideKm / s.bike * 60, key: true, hrZone: 'Z2' });
      if (w.longRunKm) out.push({ sport: 'run', type: 'Long run', title: I18N.t('planView.synthLongRunTitle', { km: I18N.num(w.longRunKm, w.longRunKm % 1 ? 1 : 0) }), distanceKm: w.longRunKm, durationMin: w.longRunKm / s.run * 60, key: true, hrZone: 'Z2' });
      if (w.swimKm) out.push({ sport: 'swim', type: 'Endurance', title: I18N.t('planView.synthSwimTitle', { km: I18N.num(w.swimKm, w.swimKm % 1 ? 1 : 0) }), distanceKm: w.swimKm, durationMin: w.swimKm / s.swim * 60 });
      return out;
    },
    renderWeek() {
      const P = this.plan, idx = P.weeks.findIndex(w => w.week === this.week), w = P.weeks[idx], prev = P.weeks[idx - 1];
      const info = this.phaseInfo(w.phase), cur = this.currentWeek();
      const wos = this.workoutsOf(w);
      const shown = wos.length ? wos : this.synthWorkouts(w);
      const vol = this.weekVolume(w, wos);
      $('pvWeekSelect').innerHTML = P.weeks.map(x => {
        const isCur = cur && cur.week === x.week;
        const key = x.recoveryWeek && isCur ? 'planView.weekOptionRecCur' : x.recoveryWeek ? 'planView.weekOptionRec' : isCur ? 'planView.weekOptionCur' : 'planView.weekOption';
        const label = I18N.t(key, { week: x.week, phase: I18N.phaseLabel(x.phase), date: U.fmtDate(x.start) });
        return `<option value="${x.week}" ${x.week === w.week ? 'selected' : ''}>${U.esc(label)}</option>`;
      }).join('');
      const objective = w.objective ? I18N.planObjective(w.objective)
        : w.raceWeek ? I18N.t('planView.raceWeekObjective')
        : w.recoveryWeek ? I18N.t('planView.recoveryWeekObjective')
        : w.phaseObjective ? I18N.planObjective(w.phaseObjective) : info.purpose;
      const delta = (a, b) => {
        if (a == null || !b) return '<small class="muted">—</small>';
        const ch = (a / b - 1) * 100;
        return Math.abs(ch) < 1 ? `<span class="trend flat">● ${I18N.num(0, 0)} %</span>` : `<span class="trend ${ch > 0 ? 'up' : 'down'}">${ch > 0 ? '▲' : '▼'} ${I18N.num(Math.abs(ch), 0)} %</span>`;
      };
      const rows = [['planView.rowHours', 'targetHours', 'unit.h', 'training_volume'], ['planView.rowLoad', 'load', '', 'training_load'], ['planView.rowSwim', 'swimKm', 'unit.km', 'swim_efficiency'], ['planView.rowBike', 'bikeKm', 'unit.km', 'obj_bike_endurance'], ['planView.rowRun', 'runKm', 'unit.km', 'obj_half_marathon'], ['planView.rowLongRide', 'longRideKm', 'unit.km', 'long_session'], ['planView.rowLongRun', 'longRunKm', 'unit.km', 'long_session'], ['planView.rowElevation', 'elevation', 'unit.m', 'elevation_gain']]
        .filter(r => Sports.allows('week', r[1]) && w[r[1]] != null)
        .map(([l, k, u, h]) => `<tr><td>${U.esc(I18N.t(l))} ${Help.icon(h)}</td><td><b>${U.fmt(w[k], k === 'swimKm' ? 1 : 0)}</b>${u ? ' ' + U.esc(I18N.t(u)) : ''}</td><td>${prev ? U.fmt(prev[k], k === 'swimKm' ? 1 : 0) : '—'}</td><td>${prev ? delta(w[k], prev[k]) : '—'}</td></tr>`).join('');
      const keyList = shown.filter(x => x.key);
      const keyCount = wos.filter(x => x.key).length;
      const gymCount = wos.filter(x => x.sport === 'strength').length;
      $('pvWeek').innerHTML = `
        <div class="week-head" style="--c:${info.color}">
          <div>
            <h2>${U.esc(I18N.t('planView.weekTitle', { week: I18N.num(w.week, 0) }))} <span class="phase-badge" style="--c:${info.color}">${U.esc(I18N.phaseLabel(w.phase))}</span> ${Help.icon(info.help)}
              ${w.recoveryWeek ? `<span class="badge info">${U.esc(I18N.t('planView.badgeRecoveryWeek'))}</span> ${Help.icon('recovery_week')}` : ''}${w.raceWeek ? `<span class="badge warn">${U.esc(I18N.t('planView.badgeRaceWeek'))}</span>` : ''}${cur && cur.week === w.week ? `<span class="badge good">${U.esc(I18N.t('planView.badgeCurrentWeek'))}</span>` : ''}</h2>
            <small class="muted">${U.fmtDateLong(w.start)} → ${U.fmtDateLong(U.addDays(w.end, -1))}</small>
          </div>
        </div>
        <p class="week-obj"><b>${U.esc(I18N.t('planView.primaryObjective'))}</b> ${Help.linkify(objective || '—')}</p>
        <div class="kpi-grid compact">
          <div class="kpi"><div class="kpi-label">${U.esc(I18N.t('planView.plannedHoursLabel'))} ${Help.icon('training_volume')}</div><div class="kpi-value">${U.fmt(w.targetHours, 0)} ${U.esc(I18N.t('unit.h'))}</div><div class="kpi-sub">${prev ? `${delta(w.targetHours, prev.targetHours)} <span class="muted">${U.esc(I18N.t('planView.vsPrev'))}</span>` : ''}</div></div>
          <div class="kpi"><div class="kpi-label">${U.esc(I18N.t('planView.plannedLoadLabel'))} ${Help.icon('training_load')}</div><div class="kpi-value">${U.fmt(w.load, 0)}</div><div class="kpi-sub">${prev ? `${delta(w.load, prev.load)} <span class="muted">${U.esc(I18N.t('planView.vsPrev'))}</span>` : ''}</div></div>
          <div class="kpi"><div class="kpi-label">${U.esc(I18N.t('planView.sessions'))}</div><div class="kpi-value">${wos.length ? I18N.num(wos.length, 0) : '—'}</div><div class="kpi-sub">${wos.length ? `${U.esc(I18N.plural(keyCount, 'planView.keySessionCount'))} ${Help.icon('key_session')}` : U.esc(I18N.t('planView.notScheduledYet'))}</div></div>
          ${Sports.allows('metric', 'wo_strength') ? `<div class="kpi"><div class="kpi-label">${U.esc(I18N.t('planView.gym'))} ${Help.icon('wo_strength')}</div><div class="kpi-value">${gymCount ? I18N.num(gymCount, 0) : '—'}</div><div class="kpi-sub">${U.esc(I18N.t('planView.strengthSessions'))}</div></div>` : ''}
        </div>
        <div class="grid grid-2">
          <div class="why-week"><h4>${U.esc(I18N.t('planView.whyWeekImportantTitle'))}</h4><ul>${this.whyWeek(w, prev, wos).map(x => `<li>${Help.linkify(x)}</li>`).join('')}</ul></div>
          <div>
            <h4>${U.esc(I18N.t('planView.keyWorkoutsTitle'))} ${Help.icon('key_session')}</h4>
            <ul class="key-list">${keyList.map(x => `<li><span>${SPORT_ICONS[x.sport] || '•'} ${U.esc(I18N.planTitle(x.title))}</span><small class="muted">${x.date ? this.fmtDay(x.date) : U.esc(I18N.t('planView.thisWeek'))}</small></li>`).join('') || `<li class="muted">${U.esc(I18N.t('planView.noKeySessions'))}</li>`}</ul>
          </div>
        </div>
        <h4>${U.esc(I18N.t('planView.progressVsPrev'))}</h4>
        <div class="table-wrap"><table class="table"><thead><tr><th>${U.esc(I18N.t('planView.colMetric'))}</th><th>${U.esc(I18N.t('planView.weekTitle', { week: I18N.num(w.week, 0) }))}</th><th>${prev ? U.esc(I18N.t('planView.weekTitle', { week: I18N.num(prev.week, 0) })) : U.esc(I18N.t('planView.colPrevious'))}</th><th>${U.esc(I18N.t('planView.colChange'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${vol.estimated ? `<p class="muted small">${U.esc(I18N.t('planView.estimatedNote'))}</p>` : ''}`;

      const sportLabel = s => s === 'strength' ? I18N.t('planView.gym') : CONFIG.sportLabels[s];
      const sports = ['swim', 'bike', 'run', 'strength'].filter(k => vol.hours[k] > 0);
      if (sports.length) {
        Charts.make('ch-week-dist', {
          type: 'doughnut',
          data: { labels: sports.map(sportLabel), datasets: [{ data: sports.map(k => +vol.hours[k].toFixed(1)), backgroundColor: sports.map(k => CONFIG.sportColors[k]), borderWidth: 0 }] },
          options: { cutout: '55%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: c => I18N.t('chart.tooltipMinutes', { label: c.label, value: I18N.num(c.parsed, 1), estimated: vol.estimated ? I18N.t('chart.estimatedSuffix') : '' }) } } } }
        });
      } else Charts.empty('ch-week-dist', I18N.t('empty.noVolume'));

      const objs = this.ref('objectives'), mins = {};
      shown.forEach(x => this.objectivesOf(x, this.workoutEntry(x)).forEach(o => { mins[o.key] = (mins[o.key] || 0) + (x.durationMin || 30); }));
      const keys = Object.keys(mins).sort((a, b) => mins[b] - mins[a]);
      if (keys.length) {
        Charts.make('ch-goal-map', {
          type: 'bar',
          data: { labels: keys.map(k => `${objs[k].icon} ${objs[k].label}`), datasets: [{ label: I18N.t('chart.minutesContributing'), data: keys.map(k => Math.round(mins[k])), backgroundColor: keys.map(k => objs[k].color) }] },
          options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, title: { display: true, text: I18N.t('chart.plannedMinutes') } } } }
        });
      } else Charts.empty('ch-goal-map', I18N.t('empty.noWorkouts'));

      const byDay = {};
      shown.forEach(x => { const k = x.date ? U.dayKey(x.date) : 'week'; (byDay[k] = byDay[k] || []).push(x); });
      const dayKeys = Object.keys(byDay).sort();
      const todayKey = U.dayKey(this.today());
      $('pvDays').innerHTML = dayKeys.map(k => `
        <div class="pv-day ${k === todayKey ? 'today' : ''}" ${k === todayKey ? 'aria-current="date"' : ''}>
          <h4>${k === 'week' ? U.esc(I18N.t('planView.duringWeek')) : this.fmtDay(U.parseDate(k))}${k === todayKey ? ` <span class="badge good">${U.esc(I18N.t('planView.todayBadge'))}</span>` : ''}</h4>
          <div class="wo-grid">${byDay[k].map(x => this.workoutCard(x)).join('')}</div>
        </div>`).join('');
    },
    workoutCard(x) {
      if (Plan.isRestWorkout(x)) {
        return `<article class="wo-card">
          <h4>${U.esc(I18N.t('today.rest'))}</h4>
          <p>${U.esc(I18N.t('today.restNote'))}</p>
          ${x.notes ? `<p>${U.esc(I18N.planNote(x.notes))}</p>` : ''}
        </article>`;
      }
      const e = this.workoutEntry(x), objs = this.objectivesOf(x, e);
      const st = this.R && x.id ? this.R.workouts.list.find(y => y.id === x.id) : null;
      const stCls = { completed: 'good', partial: 'warn', 'off-target': 'bad', missed: 'bad', upcoming: 'info', today: 'info' };
      const num = v => I18N.num(v, Number.isInteger(v) ? 0 : 1);
      const unit = x.sport === 'swim' ? I18N.t('unit.per100m') : I18N.t('unit.perKm');
      const pace = x.sport === 'bike'
        ? (x.speedRange ? `${num(x.speedRange[0])}–${num(x.speedRange[1])} ${I18N.t('unit.kmh')}` : '')
        : (x.paceRange ? `${U.fmtPace(x.paceRange[0])}–${U.fmtPace(x.paceRange[1])} ${unit}` : '');
      const zone = x.hrZone ? `${Help.linkify(x.hrZone)} ${Help.icon('hr_zones')}` : x.hrRange ? `${num(x.hrRange[0])}–${num(x.hrRange[1])} ${I18N.t('unit.bpm')}` : '';
      const dist = x.distanceKm ? (x.sport === 'swim' ? `${I18N.num(Math.round(x.distanceKm * 1000), 0)} ${I18N.t('unit.m')}` : `${U.fmt(x.distanceKm, x.distanceKm < 20 ? 1 : 0)} ${I18N.t('unit.km')}`) : '';
      const why = I18N.planNote(x.purpose) || (e ? e.why_it_matters : I18N.t('planView.partOfWeeklyPlan'));
      return `
        <article class="wo-card" data-workout-id="${U.esc(x.id || '')}" style="--c:${CONFIG.sportColors[x.sport] || '#94a3b8'}">
          <header>
            <span class="wo-sport">${SPORT_ICONS[x.sport] || '•'} ${U.esc(CONFIG.sportLabels[x.sport] || x.sport)}</span>
            ${x.key ? `<span class="badge warn" title="${U.esc(I18N.t('planView.keyTooltip'))}">${U.esc(I18N.t('planView.keyBadge'))}</span>` : ''}
            ${st ? `<span class="badge ${stCls[st.status] || 'info'}">${U.esc(I18N.workoutStatus(st.status))}${st.score != null ? ` · ${I18N.num(Math.round(st.score), 0)}` : ''}</span>` : ''}
          </header>
          <h4>${U.esc(I18N.planTitle(x.title))}</h4>
          <div class="wo-stats">
            <span title="${U.esc(I18N.t('planView.plannedDuration'))}">⏱ ${x.durationMin ? U.fmtHMS(x.durationMin * 60) : '—'}</span>
            ${dist ? `<span title="${U.esc(I18N.t('planView.plannedDistance'))}">📏 ${dist}</span>` : ''}
            ${zone ? `<span title="${U.esc(I18N.t('planView.intensityZone'))}">🎯 ${zone}</span>` : ''}
            ${pace ? `<span title="${U.esc(I18N.t('planView.targetPace'))}">⚡ ${pace}</span>` : ''}
            ${x.load ? `<span title="${U.esc(I18N.t('planView.plannedLoadTooltip'))}">📊 ${I18N.num(x.load, 0)} ${Help.icon('training_load')}</span>` : ''}
              ${Sports.prescription(x).map(value => `<span>${U.esc(value)}</span>`).join('')}
          </div>
            ${x.station ? `<p>${U.esc(I18N.t('sport.station'))}: ${U.esc(Sports.stationLabel(x.station))}</p>` : ''}
          <p class="wo-obj"><b>${U.esc(I18N.t('planView.objectiveLabel'))}</b> ${e ? `${U.esc(e.full_name)} ${Help.icon(e.id)}` : U.esc(I18N.planWorkoutType(x.type || '—'))}${x.notes ? ` — ${Help.linkify(I18N.planNote(x.notes))}` : ''}</p>
          <div class="wo-why">
            <b>${U.esc(I18N.t('planView.whyWorkout'))}</b>
            <p>${Help.linkify(why)}</p>
            ${x.howToExecute && x.howToExecute.length ? `<details><summary>${U.esc(I18N.t('planView.howExecute'))}</summary>${this.executionHtml(x.howToExecute)}</details>` : ''}
          </div>
          ${objs.length ? `<div class="wo-goals"><span>${U.esc(I18N.t('planView.contributesTo'))}</span>${objs.map(o => `<a href="#" class="goal-chip term" data-help="${o.help}" style="--c:${o.color}">${o.icon} ${U.esc(o.label)}</a>`).join('')}</div>` : ''}
          ${e ? `<a href="#" class="learn-more" data-help="${e.id}">${U.esc(I18N.t('planView.learnMoreArrow'))}</a>` : ''}
          ${GarminDownloads.slot(x.id, x.title)}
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
          <div style="--c:${CONFIG.zoneColors[1]}"><b>${U.esc(I18N.t('planView.pyrZone12'))}</b><span>${U.esc(I18N.t('planView.pyrPct7080'))}</span></div>
          <div style="--c:${CONFIG.zoneColors[2]}"><b>${U.esc(I18N.t('planView.pyrZone3'))}</b><span>${U.esc(I18N.t('planView.pyrPct1520'))}</span></div>
          <div style="--c:${CONFIG.zoneColors[4]}"><b>${U.esc(I18N.t('planView.pyrZone45'))}</b><span>${U.esc(I18N.t('planView.pyrPct510'))}</span></div>
        </div>
        <h4>${U.esc(I18N.t('planView.pyrWhy'))}</h4><p>${L(e.why_it_matters || '')}</p>
        <h4>${U.esc(I18N.t('planView.pyrPrinciples'))}</h4><ul>${(e.principles || []).map(x => `<li>${L(x)}</li>`).join('')}</ul>
        <h4>${U.esc(I18N.t('planView.pyrBenefits'))}</h4><ul>${(e.benefits || []).map(x => `<li>${L(x)}</li>`).join('')}</ul>
        <h4>${U.esc(I18N.t('planView.pyrCompared'))}</h4>
        <ul class="model-list">${Object.values(models).map(m => `<li><b>${U.esc(m.label)}</b> ${Help.icon(m.help)} <small class="muted">${m.z12}/${m.z3}/${m.z45}</small> — ${U.esc(m.summary || '')}</li>`).join('')}</ul>`;

      Charts.make('ch-pyramid', {
        type: 'bar',
        data: {
          labels: [I18N.t('planView.pyrHard'), I18N.t('planView.pyrModerate'), I18N.t('planView.pyrEasy')],
          datasets: [{ label: I18N.t('planView.pyrShare'), data: [py.z45, py.z3, py.z12].map(v => [-v / 2, v / 2]), backgroundColor: [CONFIG.zoneColors[4], CONFIG.zoneColors[2], CONFIG.zoneColors[1]], barPercentage: 1, categoryPercentage: 0.9 }]
        },
        options: {
          indexAxis: 'y',
          scales: { x: { display: false, min: -50, max: 50 }, y: { grid: { display: false } } },
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => I18N.t('planView.pyrPctTime', { pct: I18N.num(c.raw[1] * 2, 0) }) } } }
        }
      });

      const rows = [
        ...Object.values(models).map(m => ({ label: I18N.t('planView.pyrModel', { label: m.label }), z: { z12: m.z12, z3: m.z3, z45: m.z45 } })),
        ...this.plan.phases.filter(p => p.zoneDist).map(p => ({ label: I18N.t('planView.pyrYourPlan', { phase: I18N.phaseLabel(p.name) }), z: p.zoneDist }))
      ];
      Charts.make('ch-models', {
        type: 'bar',
        data: {
          labels: rows.map(r => r.label),
          datasets: [['z12', 'Z1–Z2', 1], ['z3', 'Z3', 2], ['z45', 'Z4–Z5', 4]].map(([k, l, c]) => ({ label: l, data: rows.map(r => +r.z[k].toFixed(0)), backgroundColor: CONFIG.zoneColors[c] }))
        },
        options: {
          indexAxis: 'y',
          scales: { x: { stacked: true, max: 100, title: { display: true, text: I18N.t('planView.pyrAxisPct') } }, y: { stacked: true } },
          plugins: { tooltip: { callbacks: { label: c => I18N.t('chart.actualTooltip', { label: c.dataset.label, value: `${I18N.num(c.raw, 0)} ${I18N.t('unit.percent')}` }) } } }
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
      const f0 = v => I18N.num(v, 0), f1 = v => I18N.num(v, 1);
      const plannedWeek = { week: I18N.num(cur.week, 0) };
      const items = [
        { label: 'VO2max', help: 'vo2max', cur: R && R.vo2Current != null ? R.vo2Current : Plan.targetAt(T.vo2max, t), exp: Plan.targetAt(T.vo2max, race), fmt: f1, unit: I18N.t('unit.mlKgMin'), src: R && R.vo2Current != null ? I18N.t('ui.fromRuns') : I18N.t('planView.jrPlanTodaySrc') },
        { label: 'FTP', help: 'ftp', cur: Plan.targetAt(T.ftp, t), exp: Plan.targetAt(T.ftp, race), fmt: f0, unit: I18N.t('unit.watts'), src: I18N.t('planView.jrFtpNoPowerSrc') },
        { label: I18N.t('planView.jrRunningEndurance'), help: 'obj_half_marathon', cur: R ? U.sum(recent.filter(a => a.sport === 'run').map(a => a.distanceKm)) / 4 : cur.runKm, exp: maxOf('runKm'), fmt: f0, unit: I18N.t('unit.kmPerWeek'), src: R ? I18N.t('planView.jrRunEnduranceSrc') : I18N.t('planView.jrPlannedWeekSrc', plannedWeek) },
        { label: I18N.t('planView.jrSwimEfficiency'), help: 'swim_efficiency', cur: swimNow != null ? swimNow : Plan.targetAt(T.css, t), exp: swimNow != null && raceSwim != null ? raceSwim : Plan.targetAt(T.css, race), lower: true, fmt: U.fmtPace, unit: I18N.t('unit.per100m'), src: swimNow != null ? I18N.t('planView.jrSwimActualSrc') : I18N.t('planView.jrSwimTargetSrc') },
        { label: I18N.t('planView.jrLongRide'), help: 'long_session', cur: (R && actualMax('bike')) || cur.longRideKm, exp: maxOf('longRideKm'), fmt: f0, unit: I18N.t('unit.km'), src: R && actualMax('bike') ? I18N.t('planView.jrLongRideSrc') : I18N.t('planView.jrPlannedWeekSrc', plannedWeek) },
        { label: I18N.t('planView.jrLongRun'), help: 'long_session', cur: (R && actualMax('run')) || cur.longRunKm, exp: maxOf('longRunKm'), fmt: f1, unit: I18N.t('unit.km'), src: R && actualMax('run') ? I18N.t('planView.jrLongRunSrc') : I18N.t('planView.jrPlannedWeekSrc', plannedWeek) },
        { label: I18N.t('planView.jrRaceReadiness'), help: 'race_readiness', cur: proj && proj.now != null && proj.race ? Math.min(100, proj.now / proj.race * 100) : null, exp: 100, fmt: f0, unit: I18N.t('unit.percent'), src: I18N.t('planView.jrRaceReadinessSrc') }
      ].filter(i => Sports.allows('metric', i.help) && i.cur != null && i.exp != null && isFinite(i.cur) && isFinite(i.exp) && i.exp > 0);
      $('pvJourney').innerHTML = items.map(i => {
        const pct = U.clamp((i.lower ? i.exp / i.cur : i.cur / i.exp) * 100, 0, 100);
        return `<div class="jr-row">
          <div class="jr-top"><span class="jr-label">${U.esc(i.label)} ${Help.icon(i.help)}</span>
            <span class="jr-vals"><b>${i.fmt(i.cur)} ${i.unit}</b><span class="jr-arrow">→</span><b class="jr-exp">${i.fmt(i.exp)} ${i.unit}</b></span></div>
          <div class="bar"><div style="width:${pct}%;background:${UI.scoreColor(pct)}"></div></div>
          <small class="muted">${U.esc(i.src)} · ${U.esc(I18N.t('planView.jrOfTarget', { pct: I18N.num(pct, 0) }))}</small>
        </div>`;
      }).join('') || `<p class="muted">${U.esc(I18N.t('planView.noTargetsDefined'))}</p>`;

      const W = P.weeks, ci = W.indexOf(this.currentWeek());
      const weekMax = (w, s) => {
        if (!R || w.start > R.ref) return null;
        const v = R.acts.filter(a => a.sport === s && a.date >= w.start && a.date < w.end && !a.distanceEstimated && a.distanceKm).map(a => a.distanceKm);
        return v.length ? Math.max(...v) : null;
      };
      const kmMax = Math.max(maxOf('longRideKm'), 1);
      const currentWeekLabel = I18N.t('planView.chartCurrentWeek');
      Charts.make('ch-journey', {
        type: 'line',
        data: {
          labels: W.map(w => I18N.t('chart.weekShort', { week: w.week })),
          datasets: Sports.datasets([
            { type: 'bar', label: currentWeekLabel, data: W.map((_, i) => (i === ci ? kmMax * 1.05 : null)), backgroundColor: 'rgba(250,204,21,0.12)', yAxisID: 'y', barPercentage: 1, categoryPercentage: 1 },
            { activity: 'bike', label: I18N.t('planView.chartPlannedLongRide'), data: W.map(w => w.longRideKm), borderColor: CONFIG.sportColors.bike, pointRadius: 2, yAxisID: 'y' },
            { activity: 'run', label: I18N.t('planView.chartPlannedLongRun'), data: W.map(w => w.longRunKm), borderColor: CONFIG.sportColors.run, pointRadius: 2, yAxisID: 'y' },
            ...(R ? [
              { activity: 'bike', label: I18N.t('planView.chartActualLongRide'), data: W.map(w => weekMax(w, 'bike')), borderColor: 'transparent', backgroundColor: CONFIG.sportColors.bike, pointRadius: 6, pointStyle: 'rectRot', showLine: false, yAxisID: 'y' },
              { activity: 'run', label: I18N.t('planView.chartActualLongRun'), data: W.map(w => weekMax(w, 'run')), borderColor: 'transparent', backgroundColor: CONFIG.sportColors.run, pointRadius: 6, pointStyle: 'rectRot', showLine: false, yAxisID: 'y' }
            ] : []),
            ...(proj ? [{ label: I18N.t('planView.chartProjectedCtl'), data: proj.weekly.map(v => (v == null ? null : +v.toFixed(1))), borderColor: '#22c55e', borderDash: [6, 4], pointRadius: 0, yAxisID: 'y2', spanGaps: true }] : [])
          ])
        },
        options: {
          interaction: { mode: 'index', intersect: false },
          scales: { y: { beginAtZero: true, title: { display: true, text: I18N.t('planView.axisKm') } }, y2: { position: 'right', beginAtZero: true, grid: { display: false }, title: { display: true, text: I18N.t('planView.axisCtl') } } },
          plugins: { legend: { labels: { filter: it => it.text !== currentWeekLabel } } }
        }
      });
    }
  };

  const GarminDownloads = {
    manifest: global.GARMIN_FIT_MANIFEST,
    json: null, ready: false, pending: false, failed: new Set(),
    file(manifest, id, locale) {
      if (manifest && manifest.version === 1 && Object.prototype.hasOwnProperty.call(manifest.sessions || {}, id)) {
        const entry = manifest.sessions[id];
        const file = entry && entry.files && entry.files[locale];
        if (typeof file === 'string' && /^assets\/fit\/[a-zA-Z0-9_-]+-[a-f0-9]{16}-(en|es)\.fit$/.test(file) &&
            file.endsWith(`-${locale}.fit`)) return file;
      }
      return null;
    },
    async check(json) {
      if (json === this.json) return;
      this.json = json; this.ready = false; this.pending = true;
      try {
        if (!this.manifest || this.manifest.version !== 1) throw new Error(I18N.t('garmin.unavailable'));
        if (!global.crypto || !global.crypto.subtle) throw new Error('Local SHA-256 unavailable; use HTTPS or localhost');
        const bytes = new TextEncoder().encode(Plan.fitSource(json));
        const hash = Array.from(new Uint8Array(await global.crypto.subtle.digest('SHA-256', bytes)),
          byte => byte.toString(16).padStart(2, '0')).join('');
        if (json !== this.json) return;
        this.ready = hash === this.manifest.sourceSha256;
        if (!this.ready) console.warn('[FIT]', I18N.t('garmin.unavailable'));
      } catch (error) {
        if (json !== this.json) return;
        console.warn('[FIT]', error);
      }
      if (json === this.json) { this.pending = false; this.refresh(); }
    },
    action(id, title) {
      const file = this.ready && this.file(this.manifest, id, I18N.locale);
      const entry = this.manifest && this.manifest.sessions && this.manifest.sessions[id];
      if (file && !this.failed.has(file)) {
        return `<a class="btn ghost" href="${U.esc(file)}" download="${U.esc(file.split('/').pop())}"
          data-garmin-download="${U.esc(id)}" aria-label="${U.esc(I18N.t('garmin.downloadNamed', { name: I18N.planTitle(title || id) }))}">${U.esc(I18N.t('garmin.download'))}</a>
          ${entry.summary ? `<small>${U.esc(I18N.t('garmin.summaryNote'))}</small>` : ''}`;
      }
      return `<small role="status">${U.esc(I18N.t(file && this.failed.has(file) ? 'garmin.failed' :
        this.pending ? 'garmin.checking' : 'garmin.unavailable'))}</small>`;
    },
    slot(id, title) {
      if (!id) return '';
      return `<div class="garmin-download" data-garmin-session="${U.esc(id)}" data-session-title="${U.esc(title || id)}" aria-live="polite">${this.action(id, title)}</div>`;
    },
    refresh() {
      document.querySelectorAll('[data-garmin-session]').forEach(slot => {
        slot.innerHTML = this.action(slot.dataset.garminSession, slot.dataset.sessionTitle);
      });
    },
    init() {
      document.addEventListener('click', async event => {
        const link = event.target.closest('[data-garmin-download]');
        if (!link) return;
        const file = this.ready && this.file(this.manifest, link.dataset.garminDownload, I18N.locale);
        if (!file || this.failed.has(file)) { event.preventDefault(); return; }
        if (global.location.protocol === 'file:') return;
        event.preventDefault();
        link.setAttribute('aria-busy', 'true');
        try {
          const response = await fetch(file, { redirect: 'error' });
          if (!response.ok) throw new Error(`FIT HTTP ${response.status}: ${file}`);
          const blob = await response.blob();
          const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
          if (blob.size < 16 || String.fromCharCode(...header.slice(8, 12)) !== '.FIT') throw new Error(`Invalid FIT response: ${file}`);
          const url = URL.createObjectURL(blob), download = document.createElement('a');
          download.href = url; download.download = file.split('/').pop();
          document.body.appendChild(download); download.click(); download.remove();
          global.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
          console.warn('[FIT]', error);
          this.failed.add(file); this.refresh();
        } finally { link.removeAttribute('aria-busy'); }
      });
    }
  };

  const UI = {
    state: { csvText: null, planJson: null, csvLabel: null, planLabel: null, result: null, windowDays: 42, tab: 'overview', sort: { key: 'date', dir: -1 } },
    planOnly: false,

    init() {
      const params = new URLSearchParams(global.location.search);
      const view = params.get('view');
      const http = /^https?:$/.test(global.location.protocol);
      // Static deployments open the Training Plan on the root URL. Use ?view=analysis
      // for the full Garmin analysis interface, or ?view=plan for plan-only locally.
      this.planOnly = view === 'plan' || (view == null && http);
      I18N.init();
      this.sportChoice = {};
      try {
        this.sportChoice = { sport: global.localStorage.getItem('apa.sport'), planSport: global.localStorage.getItem('apa.planSport') };
      } catch (e) { console.warn('[sport:storage]', e); }
      Sports.active = Sports.resolve(this.sportChoice.sport || 'triathlon');
      this.applyStaticI18n();
      Help.init();
      GarminDownloads.init();
      if (typeof global.Chart === 'undefined') this.error(I18N.t('error.chartjs'));
      else Charts.setup();
      this.setupDrop('dropCsv', 'fileCsv', f => this.loadCsv(f));
      this.setupDrop('dropPlan', 'filePlan', f => this.loadPlan(f));
      $('btnAnalyze').addEventListener('click', () => this.analyze());
      $('btnFiles').addEventListener('click', () => this.toggleUpload());
      $('btnPrint').addEventListener('click', () => global.print());
      $('windowSelect').addEventListener('change', e => { this.state.windowDays = +e.target.value; this.render(); });
      $('langSelect').addEventListener('change', e => this.setLocale(e.target.value));
      $('sportSelect').addEventListener('change', e => this.setSport(e.target.value));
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
        $('dropCsv').hidden = true;
        $('btnAnalyze').hidden = true;
        this.state.tab = 'season';
      }
      this.refreshChrome();
      this.applySportView();
      // Over http(s) the plan next to index.html is loaded automatically; file:// blocks fetch, so upload is used instead.
      if (http) {
        fetch('training_plan.json').then(r => (r.ok ? r.json() : null))
          .then(json => { if (json && !this.state.planJson) this.setPlan(json, null, true); })
          .catch(() => {});
      }
    },

    /* ---------- localization ---------- */
    applyStaticI18n() {
      document.documentElement.lang = I18N.locale === 'es' ? 'es' : 'en';
      const lang = $('langSelect');
      if (lang) lang.value = I18N.locale;
      document.querySelectorAll('[data-i18n]').forEach(el => {
        if (['athleteName', 'refDate', 'csvStatus', 'planStatus'].includes(el.id)) return;
        el.textContent = I18N.t(el.dataset.i18n);
      });
      document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = I18N.t(el.dataset.i18nHtml); });
      document.querySelectorAll('[data-i18n-aria-label]').forEach(el => el.setAttribute('aria-label', I18N.t(el.dataset.i18nAriaLabel)));
      document.querySelectorAll('[data-i18n-title]').forEach(el => el.setAttribute('title', I18N.t(el.dataset.i18nTitle)));
      document.querySelectorAll('[data-i18n-placeholder]').forEach(el => el.setAttribute('placeholder', I18N.t(el.dataset.i18nPlaceholder)));
      $('sportSelect').innerHTML = Object.keys(Sports.profiles).map(s =>
        `<option value="${s}" ${s === Sports.active ? 'selected' : ''}>${U.esc(I18N.t('sportProfile.' + s))}</option>`).join('');
    },
    applySportView() {
      $('sportSelect').value = Sports.active;
      document.querySelectorAll('[data-sport-metric]').forEach(el => { el.hidden = !Sports.allows('metric', el.dataset.sportMetric); });
      document.querySelectorAll('[data-sport-week]').forEach(el => { el.hidden = !Sports.allows('week', el.dataset.sportWeek); });
      document.querySelectorAll('[data-sport-workout-metric]').forEach(el => { el.hidden = !Sports.allows('workoutMetric', el.dataset.sportWorkoutMetric); });
      document.querySelectorAll('[data-sport-content]').forEach(el => { el.hidden = !Sports.allows('content', el.dataset.sportContent); });
      document.querySelectorAll('canvas').forEach(el => {
        const card = el.closest('.card');
        if (card && Object.values(Sports.rules.chart).some(ids => ids.includes(el.id))) card.hidden = !Sports.allows('chart', el.id);
      });
      document.querySelectorAll('#workoutMetric option').forEach(el => { el.hidden = el.disabled = !Sports.allows('workoutMetric', el.value); });
      if ($('workoutMetric').selectedOptions[0].disabled) $('workoutMetric').value = 'duration';
      document.querySelectorAll('#histSport option').forEach(el => { el.hidden = el.disabled = el.value !== 'all' && !Sports.activities().includes(el.value); });
      if ($('histSport').selectedOptions[0].disabled) $('histSport').value = 'all';
      const current = document.querySelector(`.tab[data-tab="${this.state.tab}"]`);
      if (current && current.hidden) this.showTab('overview');
      const plan = PlanView.plan;
      const lines = [I18N.t('sport.context', { sport: I18N.t('sportProfile.' + Sports.active) })];
      if (!Sports.profiles[Sports.active].disciplines.length) lines.push(I18N.t('sport.noMetrics'));
      if (plan && plan.declaredSport !== Sports.active) lines.push(I18N.t('sport.filteredPlan', { sport: I18N.t('sportProfile.' + plan.declaredSport) }));
      if (plan && plan.ignoredFields.length) lines.push(I18N.t('sport.ignored'));
      $('sportContext').innerHTML = lines.map(text => `<p>${U.esc(text)}</p>`).join('');
    },
    setSport(value) {
      Sports.active = Sports.resolve(value);
      const declared = this.state.planJson && Sports.resolve(this.state.planJson.sport || (this.state.planJson.athlete && this.state.planJson.athlete.sport));
      this.sportChoice = { sport: Sports.active, planSport: declared || '' };
      try {
        global.localStorage.setItem('apa.sport', Sports.active);
        global.localStorage.setItem('apa.planSport', declared || '');
      } catch (e) { console.warn('[sport:storage]', e); }
      const scrollY = global.scrollY || 0;
      if (!Sports.allows('metric', 'half_ironman') && Help.guide.view === 'triathlon') Help.guide.view = 'all';
      this.refreshContext();
      requestAnimationFrame(() => { global.scrollTo(0, scrollY); Charts.resizeAll(); });
    },
    refreshContext() {
      Help.loadRef();
      Help.hideTip(true);
      if (Help.guide.cat !== 'all' && !Help.ref.categories.includes(Help.guide.cat)) Help.guide.cat = 'all';
      this.applySportView();
      if (this.state.result && this.state.csvText) {
        try { this.state.result = Engine.analyze(this.state.csvText, this.state.planJson, { sport: Sports.active }); }
        catch (e) { console.error('[context]', e); this.error(e.message); return; }
      }
      if (this.state.result) { this.render(); this.showTab(this.state.tab); }
      else if (this.state.planJson) PlanView.render(this.state.planJson, null);
      Help.renderGuide();
      Help.decorate();
      this.applySportView();
      if (Help.current) {
        const c = Help.current;
        if ((c.kind === 'metric' && !Help.byId[c.id]) || (c.kind === 'chart' && !Help.ref.charts[c.id])) Help.close();
        else Help.refreshOpen();
      }
    },
    planLabelText() {
      const l = this.state.planLabel;
      return l && l.auto ? I18N.t('upload.autoLoaded') : (l && l.text) || '';
    },
    renderCsvStatus() {
      const l = this.state.csvLabel;
      $('csvStatus').textContent = l
        ? I18N.plural(l.count, 'upload.csvLoaded', { name: l.name, count: I18N.num(l.count, 0) })
        : I18N.t('upload.dropOrClick');
      $('dropCsv').classList.toggle('loaded', !!this.state.csvText);
    },
    renderPlanStatus() {
      $('planStatus').textContent = this.state.planJson
        ? I18N.t('upload.planLoaded', { label: this.planLabelText() })
        : this.planOnly ? I18N.t('upload.choosePlan') : I18N.t('upload.dropOrClick');
      $('dropPlan').classList.toggle('loaded', !!this.state.planJson);
    },
    refreshChrome() {
      if (this.state.csvLabel) this.renderCsvStatus();
      else $('csvStatus').textContent = I18N.t('upload.dropOrClick');
      this.renderPlanStatus();
      if (this.planOnly) {
        document.title = I18N.t('app.planTitle');
        $('btnFiles').textContent = I18N.t('upload.changePlan');
        $('dropPlan').querySelector('.muted').textContent = I18N.t('upload.planOnlyDesc');
        if (this.state.planJson) {
          $('athleteName').textContent = (PlanView.plan && PlanView.plan.athlete && PlanView.plan.athlete.name) || I18N.t('app.planTitle');
          $('refDate').textContent = this.planLabelText();
        } else {
          $('athleteName').textContent = I18N.t('app.planTitle');
          $('refDate').textContent = I18N.t('app.planSubtitle');
        }
      } else {
        document.title = I18N.t('app.title');
        if (!this.state.result) {
          $('athleteName').textContent = I18N.t('app.title');
          $('refDate').textContent = I18N.t('app.subtitle');
        }
      }
    },
    setLocale(locale) {
      if (locale === I18N.locale) return;
      const scrollY = global.scrollY || 0;
      I18N.setLocale(locale, true);
      this.applyStaticI18n();
      this.refreshChrome();
      this.refreshContext();
      requestAnimationFrame(() => { global.scrollTo(0, scrollY); Charts.resizeAll(); });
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
      if (file.size > 25 * 1024 * 1024) return Promise.reject(new Error(I18N.t('error.fileTooLarge')));
      return file.text();
    },
    loadCsv(file) {
      this.readText(file).then(text => {
        const rows = CSV.parse(text);
        this.state.csvText = text;
        this.state.csvLabel = { name: file.name, count: Math.max(0, rows.length - 1) };
        this.renderCsvStatus();
        this.error('');
        this.updateAnalyzeBtn();
      }).catch(e => this.error(e.message));
    },
    loadPlan(file) {
      this.readText(file).then(text => {
        let json;
        try { json = JSON.parse(text); } catch (e) { throw new Error(I18N.t('error.invalidJson', { name: file.name, message: e.message })); }
        Plan.normalize(json); // validate early
        this.setPlan(json, file.name);
      }).catch(e => {
        this.error(e.message);
        if (this.planOnly) this.toggleUpload(true);
      });
    },
    setPlan(json, label, auto = false) {
      const declared = Sports.resolve(json.sport || (json.athlete && json.athlete.sport));
      Sports.active = auto && this.sportChoice.planSport === declared ? Sports.resolve(this.sportChoice.sport) : declared;
      this.state.planJson = json;
      this.state.planLabel = auto ? { auto: true } : { auto: false, text: label || '' };
      this.renderPlanStatus();
      $('btnPlan').hidden = false;
      this.error('');
      this.updateAnalyzeBtn();
      this.refreshContext();
      if (this.planOnly) {
        this.refreshChrome();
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
        this.state.result = Engine.analyze(this.state.csvText, this.state.planJson, { sport: Sports.active });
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
      if (Math.abs(ch) < 1) return `<span class="trend flat">● ${I18N.num(0, 0)} %</span>`;
      const good = better === 'neutral' ? null : (better === 'higher') === (ch > 0);
      const cls = good == null ? 'flat' : good ? 'up' : 'down';
      return `<span class="trend ${cls}">${ch > 0 ? '▲' : '▼'} ${I18N.num(Math.abs(ch), 0)} %</span>`;
    },
    badge(text, cls) { return `<span class="badge ${cls}">${U.esc(text)}</span>`; },
    sportBadge(s) { return `<span class="sport-dot" style="--c:${CONFIG.sportColors[s]}"></span>${U.esc(CONFIG.sportLabels[s])}`; },
    paceOf(a) {
      if (a.sport === 'swim') return a.paceSec ? `${U.fmtPace(a.paceSec)} ${I18N.t('unit.per100m')}` : '—';
      if (a.sport === 'bike') return a.speedKmh ? `${U.fmt(a.speedKmh, 1)} ${I18N.t('unit.kmh')}` : '—';
      if (['run', 'hike'].includes(a.sport)) return a.paceSec ? `${U.fmtPace(a.paceSec)} ${I18N.t('unit.perKm')}` : '—';
      return '—';
    },

    /* ---------- render orchestration ---------- */
    render() {
      const R = this.state.result;
      if (!R) return;
      const name = R.profile.name || (R.plan.event ? I18N.t('ui.eventAthlete', { event: R.plan.event }) : I18N.t('ui.athleteFallback'));
      $('athleteName').textContent = name;
      $('refDate').textContent = R.plan.raceDate
        ? I18N.t('ui.analysisDateRace', { date: U.fmtDateLong(R.ref), days: I18N.num(Math.max(0, Math.ceil((R.plan.raceDate - R.ref) / DAY_MS)), 0) })
        : I18N.t('ui.analysisDate', { date: U.fmtDateLong(R.ref) });
      $('dashboard').dataset.noSportData = String(!R.acts.length);
      $('sportEmpty').hidden = !!R.acts.length;
      if (!R.acts.length) {
        Help.setValues({});
        PlanView.render(this.state.planJson, R);
        Help.renderGuide();
        this.applySportView();
        return;
      }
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
      this.applySportView();
    },

    /** Athlete's own values per reference id, shown in tooltips, modals and the guide. */
    helpValues(R) {
      const d = R.lastDay || {}, rn = R.readinessNow;
      const f = (v, dec = 0, unit = '') => (v == null || !isFinite(v) ? null : { value: v, display: `${I18N.num(v, dec)}${unit}` });
      const txt = display => ({ value: null, display });
      const avg28 = (v, dec = 1) => (v == null || !isFinite(v) ? null : { value: v, display: I18N.t('helpValues.avg28', { value: I18N.num(v, dec) }) });
      const recent = R.acts.filter(a => a.date > U.addDays(R.ref, -28));
      const runs = recent.filter(a => a.sport === 'run');
      const swims = recent.filter(a => a.sport === 'swim');
      const bikes = recent.filter(a => a.sport === 'bike');
      const cyclingAverage = key => U.wmean(bikes.map(a => a[key]), bikes.map(a => a.duration));
      const dyn = k => { const m = R.dyn.metrics.find(x => x.key === k); return m ? f(m.value, m.decimals, ` ${m.unit}`) : null; };
      const last = key => [...R.acts].reverse().find(a => a[key] != null);
      const zd = Compare.zoneDistFromTimes(Compare.sumZones(recent));
      const zoneTxt = zd ? txt(`Z1–Z2 ${I18N.num(zd.z12, 0)} % · Z3 ${I18N.num(zd.z3, 0)} % · Z4–Z5 ${I18N.num(zd.z45, 0)} %`) : null;
      const runPace = U.mean(runs.map(a => a.paceSec));
      const swimPace = U.mean(swims.map(a => a.paceSec));
      const cssT = Plan.targetAt(R.plan.targets.css, R.ref);
      const lastPc = last('pc'), lastEf = last('ef');
      const avgHr = U.mean(runs.map(a => a.avgHr));
      const vals = {
        vo2max: f(R.vo2Current, 1, ` ${I18N.t('unit.mlKgMin')}`),
        resting_hr: f(R.profile.restHr, 0, ` ${I18N.t('unit.bpm')}`),
        max_hr: f(R.profile.maxHr, 0, ` ${I18N.t('unit.bpm')}`),
        lthr: Sports.lthrText(R.profile) ? txt(Sports.lthrText(R.profile)) : null,
        hr_zones: txt(R.profile.zones.map((z, i) => `Z${i + 1} ${z[0]}–${z[1]}`).join(' · ')),
        avg_hr: avgHr != null && isFinite(avgHr) ? { value: avgHr, display: I18N.t('helpValues.avgHrRuns', { value: I18N.num(avgHr, 0), unit: I18N.t('unit.bpm') }) } : null,
        avg_pace: runPace ? txt(I18N.t('helpValues.avgPaceRuns', { pace: U.fmtPace(runPace) })) : null,
        cadence: dyn('avgCadence'), stride_length: dyn('strideLength'), gct: dyn('gct'),
        vertical_oscillation: dyn('verticalOscillation'), vertical_ratio: dyn('verticalRatio'), gct_balance: dyn('gctBalance'),
        running_economy: f(R.dyn.score, 0, ' / 100'),
        efficiency_factor: lastEf ? { value: lastEf.ef, display: I18N.t('helpValues.lastRun', { value: `${I18N.num(lastEf.ef, 2)} ${I18N.t('helpValues.efUnit')}` }) } : null,
        performance_condition: lastPc ? { value: lastPc.pc, display: I18N.t('helpValues.lastRun', { value: U.signed(lastPc.pc, 0) }) } : null,
        aerobic_te: avg28(U.mean(recent.map(a => a.aerobicTE))),
        anaerobic_te: avg28(U.mean(recent.map(a => a.anaerobicTE))),
        training_load: d.acute7 != null && isFinite(d.acute7) ? { value: d.acute7, display: I18N.t('helpValues.last7', { value: I18N.num(d.acute7, 0) }) } : null,
        acute_load: f(d.atl, 1), chronic_load: f(d.ctl, 1),
        tsb: d.tsb != null ? { value: d.tsb, display: U.signed(d.tsb, 1) } : null,
        acwr: f(d.acwr, 2), monotony: f(d.monotony, 2), strain: f(d.strain, 0),
        recovery_time: d.recoveryRemaining != null && isFinite(d.recoveryRemaining) ? { value: d.recoveryRemaining, display: I18N.t('helpValues.hoursRemaining', { value: I18N.num(d.recoveryRemaining, 0) }) } : null,
        readiness_score: rn && f(rn.readiness, 0, ' / 100'),
        fitness_score: rn && f(rn.fitness, 0, ' / 100'),
        fatigue_score: rn && f(rn.fatigue, 0, ' / 100'),
        recovery_score: rn && f(rn.recovery, 0, ' / 100'),
        overtraining_risk: rn && f(rn.risk, 0, ' / 100'),
        compliance_score: f(R.compliance.score, 0, ' %'),
        consistency: f(R.consistency, 0, ' / 100'),
        training_status: R.status ? txt(R.status.label) : null,
        swolf: avg28(U.mean(swims.map(a => a.avgSwolf)), 0),
        stroke_rate: f(U.mean(swims.map(a => a.avgStrokeRate)), 0, ` ${I18N.t('unit.strokesPerMin')}`),
        power: f(cyclingAverage('avgPower'), 0, ` ${I18N.t('unit.watts')}`),
        normalized_power: f(cyclingAverage('normPower'), 0, ` ${I18N.t('unit.watts')}`),
        cycling_speed: f(cyclingAverage('speedKmh'), 1, ` ${I18N.t('unit.kmh')}`),
        cycling_cadence: f(cyclingAverage('avgCadence'), 0, ` ${I18N.t('sport.rpm')}`),
        swim_efficiency: swimPace ? txt(I18N.t('helpValues.swimAvg', { pace: U.fmtPace(swimPace) })) : null,
        css: cssT ? txt(swimPace ? I18N.t('helpValues.cssWithAvg', { target: U.fmtPace(cssT), pace: U.fmtPace(swimPace) }) : I18N.t('helpValues.cssCurrent', { pace: U.fmtPace(cssT) })) : null,
        time_in_zone: zoneTxt, intensity_distribution: zoneTxt,
        training_volume: txt(I18N.t('helpValues.volume28', { hours: U.fmtHours(U.sum(recent.map(a => a.duration))) }))
      };
      Object.keys(vals).forEach(k => { if (!vals[k] || !Sports.allows('metric', k)) delete vals[k]; });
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
        { label: I18N.t('ui.kpiTrainingTime'), help: 'training_volume', value: U.fmtHours(sumDur(W)), sub: I18N.plural(W.length, 'ui.sessionCount', { count: I18N.num(W.length, 0) }), trend: this.trendArrow(sumDur(W), sumDur(P)) },
        ...Sports.activities().filter(s => Sports.distanceActivities.includes(s)).map(s => ({ label: I18N.t('sport.distance', { sport: CONFIG.sportLabels[s] }), help: 'training_volume', value: `${U.fmt(km(W, s), 1)} ${I18N.t('unit.km')}`, sub: '', trend: this.trendArrow(km(W, s), km(P, s)) })),
        { label: I18N.t('ui.kpiAcuteLoad'), help: 'acute_load', value: U.fmt(d.acute7, 0), sub: I18N.t('ui.kpiAcwr', { value: U.fmt(d.acwr, 2) }), cls: d.acwr > 1.5 ? 'bad' : d.acwr > 1.3 || d.acwr < 0.8 ? 'warn' : 'good' },
        { label: I18N.t('ui.kpiFitness'), help: 'chronic_load', value: U.fmt(d.ctl, 1), sub: I18N.t('ui.kpiFitnessSub', { fatigue: U.fmt(d.atl, 1), form: U.signed(d.tsb, 1) }) },
        { label: I18N.t('overview.planCompliance'), help: 'compliance_score', value: R.compliance.score != null ? I18N.t('overview.complianceWeight', { value: I18N.num(Math.round(R.compliance.score), 0) }) : '—', sub: R.plan.hasPlan ? I18N.t('ui.weightedScore') : I18N.t('ui.noPlanLoaded'), color: R.compliance.score != null ? this.scoreColor(R.compliance.score) : null },
        { label: I18N.t('readiness.title'), help: 'readiness_score', value: rn ? I18N.num(Math.round(rn.readiness), 0) : '—', sub: rn ? Readiness.label(rn.readiness).label : '', color: rn ? this.scoreColor(rn.readiness) : null },
        { label: I18N.t('ui.kpiVo2'), help: 'vo2max', available: R.vo2Current != null || R.vo2Target != null, value: U.fmt(R.vo2Current, 1), sub: R.vo2Target ? I18N.t('ui.kpiTarget', { value: U.fmt(R.vo2Target, 1) }) : I18N.t('ui.fromRuns') },
        { label: I18N.t('ui.kpiAvgRunPace'), help: 'avg_pace', value: `${U.fmtPace(runPace(W))} ${I18N.t('unit.perKm')}`, sub: I18N.t('ui.kpiAvgRunPaceSub', { hr: U.fmt(U.mean(W.filter(a => a.sport === 'run').map(a => a.avgHr)), 0) }), trend: this.trendArrow(runPace(W), runPace(P), 'lower') },
        { label: I18N.t('ui.kpiPerfCond'), help: 'performance_condition', value: lastPc ? U.signed(lastPc.pc, 0) : '—', sub: lastPc ? I18N.t('ui.lastRun', { date: U.fmtDate(lastPc.date) }) : I18N.t('ui.noRuns') },
        { label: I18N.t('ui.kpiRecoveryLeft'), help: 'recovery_time', value: `${U.fmt(d.recoveryRemaining, 0)} ${I18N.t('unit.h')}`, sub: d.recoveryRemaining > 24 ? I18N.t('ui.stillRecovering') : I18N.t('ui.recovered'), cls: d.recoveryRemaining > 36 ? 'bad' : d.recoveryRemaining > 12 ? 'warn' : 'good' },
        { label: I18N.t('ui.kpiTrainingStatus'), help: 'training_status', value: R.status ? R.status.label : '—', sub: R.status ? R.status.text : '', cls: R.status ? R.status.cls : '', small: true },
        { label: I18N.t('ui.kpiAvgAerobicTe'), help: 'aerobic_te', value: U.fmt(te(W), 1), sub: I18N.teLabel(Metrics.teLabel(te(W))), trend: this.trendArrow(te(W), te(P), 'neutral') },
        ...Sports.metricCards.filter(def => Sports.activities().includes(def.activity)).map(def => {
          const activities = W.filter(a => a.sport === def.activity && a[def.key] != null);
          const value = U.wmean(activities.map(a => a[def.key]), activities.map(a => a.duration));
          return { label: I18N.t(def.label), help: def.metric, available: value != null,
            sub: def.key === 'speedKmh' && activities.some(a => a.distanceEstimated) ? I18N.t('misc.estimatedShort') : '',
            value: `${def.pace ? U.fmtPace(value) : U.fmt(value, 1)}${def.unit ? ' ' + I18N.t(def.unit) : ''}` };
        })
      ];
      $('kpiGrid').innerHTML = cards.filter(c => c.available !== false && Sports.allows('metric', c.help)).map(c => `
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
      $('gv-compliance').textContent = c.score != null ? `${I18N.num(Math.round(c.score), 0)}${I18N.t('unit.percent')}` : '—';
      $('complianceBreakdown').innerHTML = c.components.length ? c.components.map(x => `
        <div class="bar-row">
          <span>${Help.linkify(x.name)} <small>${I18N.t('overview.complianceWeight', { value: I18N.num(Math.round(x.weight * 100), 0) })}</small></span>
          <div class="bar"><div style="width:${x.score == null ? 0 : x.score}%;background:${x.score == null ? 'transparent' : this.scoreColor(x.score)}"></div></div>
          <b>${x.score == null ? U.esc(I18N.t('misc.na')) : I18N.num(Math.round(x.score), 0)}</b>
        </div>`).join('') : `<p class="muted">${U.esc(I18N.t('overview.loadPlanPrompt'))}</p>`;

      const rn = R.readinessNow;
      Charts.gauge('g-readiness-ov', rn && rn.readiness);
      $('gv-readiness-ov').textContent = rn ? I18N.num(Math.round(rn.readiness), 0) : '—';
      if (rn) {
        const rl = Readiness.label(rn.readiness), rk = Readiness.riskLabel(rn.risk);
        $('readinessSummary').innerHTML = `
          <p>${this.badge(rl.label, rl.cls)} ${Help.linkify(rl.advice)}</p>
          <ul class="mini-stats">
            <li><span>${U.esc(I18N.t('readiness.fitness'))} ${Help.icon('fitness_score')}</span><b>${I18N.num(Math.round(rn.fitness), 0)}</b></li>
            <li><span>${U.esc(I18N.t('readiness.fatigue'))} ${Help.icon('fatigue_score')}</span><b>${I18N.num(Math.round(rn.fatigue), 0)}</b></li>
            <li><span>${U.esc(I18N.t('readiness.recovery'))} ${Help.icon('recovery_score')}</span><b>${I18N.num(Math.round(rn.recovery), 0)}</b></li>
            <li><span>${U.esc(I18N.t('readiness.otRisk'))} ${Help.icon('overtraining_risk')}</span><b>${I18N.num(Math.round(rn.risk), 0)} ${this.badge(rk.label, rk.cls)}</b></li>
          </ul>`;
      }

      const W = this.windowActs();
      const sports = Object.keys(CONFIG.sportLabels).filter(s => W.some(a => a.sport === s));
      if (sports.length) {
        Charts.make('ch-sport', {
          type: 'doughnut',
          data: { labels: sports.map(s => CONFIG.sportLabels[s]), datasets: [{ data: sports.map(s => +(U.sum(W.filter(a => a.sport === s).map(a => a.duration)) / 3600).toFixed(1)), backgroundColor: sports.map(s => CONFIG.sportColors[s]), borderWidth: 0 }] },
          options: { cutout: '60%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: ctx => I18N.t('ui.chartHoursValue', { label: ctx.label, value: I18N.num(ctx.parsed, 1) }) } } } }
        });
      } else Charts.empty('ch-sport', I18N.t('empty.noData'));

      this.weeklyHoursChart('ch-weekHoursOv', R);

      const top = [
        ...R.insights.alerts.map(i => ({ ...i, cls: 'bad', icon: '⚠' })),
        ...R.insights.weaknesses.slice(0, 3).map(i => ({ ...i, cls: 'warn', icon: '▼' })),
        ...R.insights.strengths.slice(0, 3).map(i => ({ ...i, cls: 'good', icon: '▲' })),
        ...R.insights.recommendations.slice(0, 3).map(i => ({ ...i, cls: 'info', icon: '➜' }))
      ];
      $('topInsights').innerHTML = top.map(i => `<li class="insight ${i.cls}"><span class="ico">${i.icon}</span><div><b>${Help.linkify(i.cat)}</b> ${Help.linkify(i.text)}</div></li>`).join('') || `<li class="muted">${U.esc(I18N.t('overview.noInsights'))}</li>`;
    },

    weeklyHoursChart(id, R) {
      if (!R.weeks.length) {
        const wk = {};
        R.acts.forEach(a => { const k = U.dayKey(U.addDays(U.startOfDay(a.date), -((a.date.getDay() + 6) % 7))); wk[k] = (wk[k] || 0) + a.duration / 3600; });
        const keys = Object.keys(wk).sort();
        if (!keys.length) return Charts.empty(id, I18N.t('empty.noData'));
        return Charts.make(id, { type: 'bar', data: { labels: keys.map(k => U.fmtDate(U.parseDate(k))), datasets: [{ label: I18N.t('chart.actualHours'), data: keys.map(k => +wk[k].toFixed(1)), backgroundColor: '#60a5fa' }] } });
      }
      Charts.make(id, {
        type: 'bar',
        data: {
          labels: R.weeks.map(w => I18N.t(w.inProgress ? 'chart.weekWithStar' : 'chart.weekShort', { week: w.week })),
          datasets: [
            { label: I18N.t('chart.plannedH'), data: R.weeks.map(w => w.planned.hours && +w.planned.hours.toFixed(1)), backgroundColor: 'rgba(148,163,184,0.35)' },
            { label: I18N.t('chart.actualH'), data: R.weeks.map(w => +w.actual.hours.toFixed(1)), backgroundColor: R.weeks.map(w => this.scoreColor(w.scores.hours == null ? 50 : w.scores.hours)) }
          ]
        },
        options: { plugins: { tooltip: { callbacks: { afterBody: items => {
          const w = R.weeks[items[0].dataIndex];
          return I18N.t('plan.tooltipStatus', { phase: I18N.phaseLabel(w.phase), status: I18N.weekStatus(w.status), progress: w.inProgress ? I18N.t('plan.inProgressTooltip') : '' });
        } } } } }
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
        $('gv-' + k).textContent = I18N.num(Math.round(v), 0);
      });
      const series = R.readinessSeries;
      const prev = series[Math.max(0, series.length - 8)];
      g.forEach(([k, v, inv]) => {
        const d = v - prev[k];
        const good = inv ? d < 0 : d > 0;
        $('gt-' + k).innerHTML = Math.abs(d) < 1 ? `<span class="trend flat">${U.esc(I18N.t('readiness.stable7'))}</span>`
          : `<span class="trend ${good ? 'up' : 'down'}">${U.esc(I18N.t('readiness.vs7', { arrow: d > 0 ? '▲' : '▼', value: I18N.num(Math.abs(d), 0) }))}</span>`;
      });
      const rl = Readiness.label(rn.readiness);
      const stats = I18N.t(rn.efficiency != null ? 'readiness.adviceStatsWithEfficiency' : 'readiness.adviceStats', {
        ctl: I18N.num(rn.ctl, 1), atl: I18N.num(rn.atl, 1), tsb: U.signed(rn.tsb, 1), acwr: U.fmt(rn.acwr, 2),
        monotony: U.fmt(rn.monotony, 2), recovery: I18N.num(rn.recoveryRemaining, 0), efficiency: rn.efficiency != null ? I18N.num(rn.efficiency, 0) : ''
      });
      $('readinessAdvice').innerHTML = `${this.badge(rl.label, rl.cls)} <b>${Help.linkify(rl.advice)}</b>
        <p class="muted">${Help.linkify(stats)}</p>`;

      Charts.make('ch-radar', {
        type: 'radar',
        data: {
          labels: [I18N.t('readiness.radarFitness'), I18N.t('readiness.radarFreshness'), I18N.t('readiness.radarRecovery'), I18N.t('readiness.radarEfficiency'), I18N.t('readiness.radarConsistency'), I18N.t('readiness.radarCompliance'), I18N.t('readiness.radarLowRisk')],
          datasets: [{
            label: I18N.t('readiness.radarCurrent'), data: [rn.fitness, 100 - rn.fatigue, rn.recovery, rn.efficiency == null ? 50 : rn.efficiency, R.consistency, R.compliance.score == null ? 50 : R.compliance.score, 100 - rn.risk].map(v => Math.round(v)),
            backgroundColor: 'rgba(96,165,250,0.25)', borderColor: '#60a5fa', pointBackgroundColor: '#60a5fa'
          }, {
            label: I18N.t('readiness.radar7daysAgo'), data: [prev.fitness, 100 - prev.fatigue, prev.recovery, prev.efficiency == null ? 50 : prev.efficiency, R.consistency, R.compliance.score == null ? 50 : R.compliance.score, 100 - prev.risk].map(v => Math.round(v)),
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
            { label: I18N.t('readiness.chartReadiness'), data: series.map(s => Math.round(s.readiness)), borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.12)', fill: true, borderWidth: 2, pointRadius: 0 },
            { label: I18N.t('readiness.chartFitness'), data: series.map(s => Math.round(s.fitness)), borderColor: '#60a5fa', pointRadius: 0 },
            { label: I18N.t('readiness.chartFatigue'), data: series.map(s => Math.round(s.fatigue)), borderColor: '#f97316', pointRadius: 0 },
            { label: I18N.t('readiness.otRisk'), data: series.map(s => Math.round(s.risk)), borderColor: '#ef4444', borderDash: [5, 4], pointRadius: 0 }
          ]
        },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { min: 0, max: 100 } } }
      });

      $('trendTable').innerHTML = R.trends.map(t => {
        const dirWord = t.dir === 'up' ? I18N.t('trend.directionUp') : t.dir === 'down' ? I18N.t('trend.directionDown') : I18N.t('trend.directionStable');
        const qualityWord = t.quality === 'good' ? I18N.t('trend.qualityImproving') : t.quality === 'bad' ? I18N.t('trend.qualityDeclining') : I18N.t('trend.qualityNeutral');
        const label = t.dir === 'stable' ? dirWord : t.quality === 'neutral' ? dirWord : qualityWord;
        return `
        <tr>
          <td>${Help.linkify(t.label)}</td>
          <td>${U.esc(t.fmt(t.recent))}</td>
          <td>${U.signed(t.perWeek, t.d || 0)} ${U.esc(t.unit)}${U.esc(I18N.t('unit.perWeek'))}</td>
          <td><span class="trend ${t.quality === 'good' ? 'up' : t.quality === 'bad' ? 'down' : 'flat'}">${t.dir === 'up' ? '▲' : t.dir === 'down' ? '▼' : '●'} ${U.esc(label)}</span></td>
          <td>${t.n}</td>
        </tr>`;
      }).join('') || `<tr><td colspan="5" class="muted">${U.esc(I18N.t('readiness.noTrends'))}</td></tr>`;
    },

    /* ---------- Plan vs Actual ---------- */
    renderPlan(R) {
      const hasPlan = R.plan.hasPlan && R.weeks.length;
      $('planEmpty').hidden = !!hasPlan;
      $('planContent').hidden = !hasPlan;
      this.renderTargets(R);
      if (!hasPlan) return;
      const W = R.weeks;
      const labels = W.map(w => I18N.t(w.inProgress ? 'chart.weekWithStar' : 'chart.weekShort', { week: w.week }));
      const grey = 'rgba(148,163,184,0.35)';

      $('weekTable').innerHTML = W.map(w => {
        const pa = (a, p, d = 1) => `${U.fmt(a, d)}<small> / ${U.fmt(p, d)}</small>`;
        const stCls = { over: 'bad', under: 'warn', 'on-target': 'good', 'in-progress': 'info', 'n/a': 'info' }[w.status] || 'info';
        return `<tr>
          <td><b>${U.esc(I18N.t('chart.weekShort', { week: w.week }))}</b>${w.recoveryWeek ? ` <small class="muted">${U.esc(I18N.t('chart.recovery'))}</small>` : ''}${w.inProgress ? ` <small class="muted">${U.esc(I18N.t('chart.inProgress'))}</small>` : ''}</td>
          <td>${U.esc(I18N.phaseLabel(w.phase))}</td>
          <td>${U.fmtDate(w.start)}</td>
          <td>${this.badge(I18N.weekStatus(w.status), stCls)}</td>
          <td>${pa(w.actual.hours, w.planned.hours)}</td>
          <td data-sport-week="swimKm">${pa(w.actual.swimKm, w.planned.swimKm)}</td>
          <td data-sport-week="bikeKm">${pa(w.actual.bikeKm, w.planned.bikeKm, 0)}</td>
          <td data-sport-week="runKm">${pa(w.actual.runKm, w.planned.runKm)}</td>
          <td>${pa(w.actual.load, w.planned.load, 0)}</td>
          <td>${pa(w.actual.zoneDist && w.actual.zoneDist.z12, w.planned.zoneDist && w.planned.zoneDist.z12, 0)}</td>
          <td><b style="color:${this.scoreColor(w.score || 0)}">${U.fmt(w.score, 0)}</b></td>
        </tr>`;
      }).join('');

      this.weeklyHoursChart('ch-hours', R);

      const sp = Sports.distanceSports();
      Charts.make('ch-distance', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            ...sp.map(s => ({ label: I18N.t('chart.plannedSuffix', { label: CONFIG.sportLabels[s] }), stack: 'Planned', data: W.map(w => w.planned[s + 'Km'] && +w.planned[s + 'Km'].toFixed(1)), backgroundColor: alpha(CONFIG.sportColors[s], 0.3) })),
            ...sp.map(s => ({ label: I18N.t('chart.actualSuffix', { label: CONFIG.sportLabels[s] }), stack: 'Actual', data: W.map(w => +w.actual[s + 'Km'].toFixed(1)), backgroundColor: CONFIG.sportColors[s] }))
          ]
        },
        options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: I18N.t('plan.kmAxis') } } } }
      });

      Charts.make('ch-loadCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: I18N.t('chart.plannedLoadShort'), data: W.map(w => w.planned.load && Math.round(w.planned.load)), backgroundColor: grey },
            { label: I18N.t('chart.actualLoad'), data: W.map(w => Math.round(w.actual.load)), backgroundColor: '#a78bfa' },
            { type: 'line', label: I18N.t('chart.loadCompliance'), data: W.map(w => w.scores.load), yAxisID: 'y2', borderColor: '#22c55e', pointRadius: 4 }
          ]
        },
        options: { scales: { y: { beginAtZero: true }, y2: { position: 'right', min: 0, max: 100, grid: { display: false } } } }
      });

      Charts.make('ch-elevCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: I18N.t('chart.plannedElevation'), data: W.map(w => w.planned.elevation && Math.round(w.planned.elevation)), backgroundColor: grey },
            { label: I18N.t('chart.actualElevation'), data: W.map(w => Math.round(w.actual.elevation)), backgroundColor: '#fb923c' }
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
            ...(hasPaceRange ? [{ label: I18N.t('chart.plannedPaceRange'), data: W.map(w => w.planned.runPaceRange), backgroundColor: 'rgba(34,197,94,0.25)', borderColor: '#22c55e', borderWidth: 1, barPercentage: 0.6 }] : []),
            { type: 'line', label: I18N.t('chart.actualAvgPace'), data: W.map(w => w.actual.runPace), borderColor: '#f87171', backgroundColor: '#f87171', pointRadius: 5, spanGaps: true }
          ]
        },
        options: {
          scales: { y: Charts.paceAxis({ title: { display: true, text: I18N.t('plan.minPerKmAxis') }, min: paceVals.length ? Math.min(...paceVals) - 20 : undefined, max: paceVals.length ? Math.max(...paceVals) + 20 : undefined }) },
          plugins: { tooltip: { callbacks: { label: ctx => Array.isArray(ctx.raw)
            ? I18N.t('chart.pacePlanRange', { range: `${U.fmtPace(ctx.raw[0])}–${U.fmtPace(ctx.raw[1])}` })
            : I18N.t('chart.paceActualValue', { value: U.fmtPace(ctx.raw) }) } } }
        }
      });

      const zd = (w, src) => (w[src].zoneDist ? w[src].zoneDist : { z12: null, z3: null, z45: null });
      const zLabels = [['z12', 'Z1–Z2', CONFIG.zoneColors[1]], ['z3', 'Z3', CONFIG.zoneColors[2]], ['z45', 'Z4–Z5', CONFIG.zoneColors[4]]];
      Charts.make('ch-zoneCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            ...zLabels.map(([k, l, c]) => ({ label: I18N.t('chart.zonePlan', { zone: l }), stack: 'Planned', data: W.map(w => zd(w, 'planned')[k]), backgroundColor: alpha(c, 0.3) })),
            ...zLabels.map(([k, l, c]) => ({ label: I18N.t('chart.zoneActual', { zone: l }), stack: 'Actual', data: W.map(w => zd(w, 'actual')[k]), backgroundColor: c }))
          ]
        },
        options: {
          scales: { x: { stacked: true }, y: { stacked: true, max: 100, title: { display: true, text: I18N.t('plan.percentOfTimeAxis') } } },
          plugins: { tooltip: { callbacks: { label: ctx => I18N.t('chart.actualTooltip', { label: ctx.dataset.label, value: `${U.fmt(ctx.raw, 0)} ${I18N.t('unit.percent')}` }) } } }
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
              { label: I18N.t('chart.actualCadence'), data: runs.map(a => a.avgCadence), borderColor: '#f87171', pointRadius: 4 },
              { label: I18N.t('chart.plannedMin'), data: runs.map(a => (rangeFor(a) || [])[0]), borderColor: '#22c55e', borderDash: [6, 4], pointRadius: 0 },
              { label: I18N.t('chart.plannedMax'), data: runs.map(a => (rangeFor(a) || [])[1]), borderColor: '#22c55e', borderDash: [2, 4], pointRadius: 0, fill: '-1', backgroundColor: 'rgba(34,197,94,0.08)' }
            ]
          },
          options: { scales: { y: { title: { display: true, text: I18N.t('plan.spmAxis') } } } }
        });
      } else Charts.empty('ch-cadenceCmp', I18N.t('empty.noCadence'));

      Charts.make('ch-recoveryCmp', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: I18N.t('chart.maxRecoveryPlan'), data: W.map(w => w.planned.recovery && w.planned.recovery.maxAvgRecoveryHours), backgroundColor: grey },
            { label: I18N.t('chart.avgRecoveryActual'), data: W.map(w => w.actual.avgRecovery && +w.actual.avgRecovery.toFixed(1)), backgroundColor: '#38bdf8' },
            { type: 'line', label: I18N.t('chart.acwrActual'), data: W.map(w => w.actual.acwr && +w.actual.acwr.toFixed(2)), yAxisID: 'y2', borderColor: '#f97316', pointRadius: 4 },
            { type: 'line', label: I18N.t('chart.acwrPlanMax'), data: W.map(w => w.planned.recovery && w.planned.recovery.acwrRange[1]), yAxisID: 'y2', borderColor: '#ef4444', borderDash: [6, 4], pointRadius: 0 },
            { type: 'line', label: I18N.t('chart.tsbActual'), data: W.map(w => w.actual.tsb && +w.actual.tsb.toFixed(1)), yAxisID: 'y3', borderColor: '#a78bfa', pointRadius: 3 }
          ]
        },
        options: {
          scales: {
            y: { title: { display: true, text: I18N.t('plan.hoursAxis') } },
            y2: { position: 'right', min: 0, max: 2, grid: { display: false }, title: { display: true, text: I18N.t('plan.acwrAxis') } },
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
      if (vo2T != null || R.vo2Current != null) cards.push({ label: 'VO2max', actual: U.fmt(R.vo2Current, 1), target: U.fmt(vo2T, 1), score: vo2T && R.vo2Current ? U.clamp(R.vo2Current / vo2T * 100, 0, 100) : null, note: I18N.t('plan.targetFromRuns') });
      const swims = R.acts.filter(a => a.sport === 'swim' && a.paceSec && a.date > U.addDays(ref, -28));
      const cssT = Plan.targetAt(t.css, ref);
      if (cssT != null || swims.length) {
        const p = U.mean(swims.map(a => a.paceSec));
        const per100 = I18N.t('unit.per100m');
        cards.push({ label: I18N.t('plan.swimPaceVsCss'), actual: `${U.fmtPace(p)}${per100}`, target: `${U.fmtPace(cssT)}${per100}`, score: p && cssT ? (p <= cssT ? 100 : U.clamp(100 - (p - cssT) / 15 * 100, 0, 100)) : null, note: I18N.t('plan.swimPaceNote') });
      }
      const ftpT = Plan.targetAt(t.ftp, ref);
      if (ftpT != null) {
        const np = U.valid(R.acts.filter(a => a.sport === 'bike').map(a => a.normPower || a.avgPower));
        cards.push({ label: 'FTP', actual: np.length ? `${I18N.num(Math.round(Math.max(...np) * 0.95), 0)} ${I18N.t('unit.watts')}${I18N.t('chart.estimatedSuffix')}` : I18N.t('plan.ftpNoPower'), target: `${I18N.num(Math.round(ftpT), 0)} ${I18N.t('unit.watts')}`, score: np.length ? U.clamp(Math.max(...np) * 0.95 / ftpT * 100, 0, 100) : null, note: I18N.t('plan.ftpNote') });
      }
      R.dyn.metrics.forEach(m => {
        if (m.target == null) return;
        cards.push({ label: m.label, actual: `${I18N.num(m.value, m.decimals)} ${m.unit}`, target: `${I18N.num(m.target, m.decimals)} ${m.unit}`, score: m.score, note: I18N.t('plan.runsBand', { count: I18N.num(m.n, 0), band: m.band ? I18N.bandText(m.band) : I18N.t('band.na') }) });
      });
      const rt = R.plan.raceTargets;
      $('targetCards').innerHTML = cards.map(c => `
        <div class="target-card">
          <div class="kpi-label">${Help.linkify(c.label)}</div>
          <div class="target-vals"><b>${U.esc(c.actual)}</b><span>${U.esc(I18N.t('plan.targetPrefix', { value: c.target }))}</span></div>
          <div class="bar"><div style="width:${c.score || 0}%;background:${this.scoreColor(c.score || 0)}"></div></div>
          <small class="muted">${U.esc(c.note)}</small>
        </div>`).join('') + (rt ? `
        <div class="target-card race">
          <div class="kpi-label">${U.esc(I18N.t('plan.raceGoals'))}</div>
          ${Object.entries(rt).map(([k, v]) => `<div class="race-row"><span>${U.esc(I18N.planRaceTarget(k))}</span><b>${U.esc(String(v))}</b></div>`).join('')}
        </div>` : '') || `<p class="muted">${U.esc(I18N.t('plan.noTargets'))}</p>`;
    },

    renderWorkoutChart() {
      const R = this.state.result;
      if (!R || !R.workouts.list.length) { Charts.empty('ch-workoutCmp', I18N.t('plan.noPlannedWorkouts')); return; }
      const metric = $('workoutMetric').value;
      const L = R.workouts.list.filter(w => w.status !== 'upcoming');
      const defs = {
        duration: { unit: I18N.t('unit.min'), p: w => w.durationMin, a: w => w.actual && w.actual.duration / 60 },
        distance: { unit: I18N.t('unit.km'), p: w => w.distanceKm, a: w => w.actual && w.actual.distanceKm },
        load: { unit: I18N.t('unit.load'), p: w => w.load, a: w => w.actual && w.actual.load },
        hr: { unit: I18N.t('unit.bpm'), p: w => w.hrBounds, a: w => w.actual && w.actual.avgHr, range: true },
        pace: { unit: Sports.activities().filter(s => ['run', 'swim', 'hike'].includes(s)).map(s => I18N.t(s === 'swim' ? 'unit.per100m' : 'unit.minPerKm')).filter((v, i, a) => a.indexOf(v) === i).join(' · '), p: w => w.paceRange, a: w => w.actual && w.sport !== 'bike' ? w.actual.paceSec : null, range: true, pace: true },
        cadence: { unit: I18N.t('unit.spm'), p: w => w.cadenceRange, a: w => w.actual && w.actual.cadence, range: true },
        elevation: { unit: I18N.t('unit.m'), p: w => w.elevation, a: w => w.actual && w.actual.ascent },
        recovery: { unit: I18N.t('unit.h'), p: w => w.recoveryHours, a: w => w.actual && w.actual.recoveryH },
        speed: { unit: I18N.t('unit.kmh'), p: w => w.speedRange, a: w => w.actual && w.actual.speedKmh, range: true }
      };
      const d = defs[metric];
      const list = L.filter(w => d.p(w) != null || d.a(w) != null);
      if (!list.length) { Charts.empty('ch-workoutCmp', I18N.t('plan.noPlannedValues')); return; }
      const fmtV = v => (d.pace ? U.fmtPace(v) : U.fmt(v, metric === 'distance' ? 1 : 0));
      const rv = U.valid(list.flatMap(w => [d.a(w), ...(d.range ? (d.p(w) || []) : [])]));
      const pad = d.pace ? 20 : 5;
      const bounds = d.range && rv.length ? { min: Math.min(...rv) - pad, max: Math.max(...rv) + pad } : { beginAtZero: true };
      Charts.make('ch-workoutCmp', {
        type: 'bar',
        data: {
          labels: list.map(w => `${U.fmtDate(w.date)} ${CONFIG.sportLabels[w.sport]}`),
          datasets: [
            { label: I18N.t('plan.plannedUnit', { unit: d.unit }), data: list.map(w => d.p(w)), backgroundColor: d.range ? 'rgba(34,197,94,0.25)' : 'rgba(148,163,184,0.35)', borderColor: '#22c55e', borderWidth: d.range ? 1 : 0 },
            d.range
              ? { type: 'line', label: I18N.t('plan.actual'), data: list.map(w => d.a(w)), borderColor: '#f87171', backgroundColor: '#f87171', showLine: false, pointRadius: 6 }
              : { label: I18N.t('plan.actualUnit', { unit: d.unit }), data: list.map(w => d.a(w)), backgroundColor: list.map(w => (w.actual ? CONFIG.sportColors[w.sport] : 'transparent')) }
          ]
        },
        options: {
          scales: { y: d.pace ? Charts.paceAxis(bounds) : bounds },
          plugins: { tooltip: { callbacks: {
            label: ctx => Array.isArray(ctx.raw)
              ? I18N.t('plan.planValue', { value: `${fmtV(ctx.raw[0])}–${fmtV(ctx.raw[1])}` })
              : I18N.t('chart.actualTooltip', { label: ctx.dataset.label, value: fmtV(ctx.raw) }),
            afterBody: items => {
              const w = list[items[0].dataIndex];
              return I18N.t('chart.tooltipWithScore', {
                title: I18N.planTitle(w.title),
                status: I18N.workoutStatus(w.status),
                score: w.score != null ? I18N.t('chart.scoreSuffix', { score: I18N.num(Math.round(w.score), 0) }) : ''
              });
            }
          } } }
        }
      });
    },

    renderWorkoutTable(R) {
      const st = { completed: 'good', partial: 'warn', 'off-target': 'bad', missed: 'bad', upcoming: 'info', today: 'info' };
      const rows = R.workouts.list.map(w => {
        const a = w.actual;
        const num = v => I18N.num(v, Number.isInteger(v) ? 0 : 1);
        const paceP = w.sport === 'bike' ? (w.speedRange ? `${num(w.speedRange[0])}–${num(w.speedRange[1])} ${I18N.t('unit.kmh')}` : '—') : (w.paceRange ? `${U.fmtPace(w.paceRange[0])}–${U.fmtPace(w.paceRange[1])}` : '—');
        const paceA = !a ? '—' : w.sport === 'bike' ? (a.speedKmh ? `${U.fmt(a.speedKmh, 1)} ${I18N.t('unit.kmh')}` : '—') : U.fmtPace(a.paceSec);
        return `<tr>
          <td>${U.fmtDate(w.date)}${w.key ? ' <span class="key">★</span>' : ''}</td>
          <td>${this.sportBadge(w.sport)}</td>
          <td>${U.esc(I18N.planTitle(w.title))}<br><small class="muted">${U.esc(a ? a.title : I18N.planNote(w.notes))}</small></td>
          <td>${this.badge(I18N.workoutStatus(w.status), st[w.status] || 'info')}</td>
          <td>${U.fmt(a && a.duration / 60, 0)}<small> / ${U.fmt(w.durationMin, 0)}</small></td>
          <td data-sport-workout-metric="distance">${U.fmt(a && a.distanceKm, 1)}<small> / ${U.fmt(w.distanceKm, 1)}</small></td>
          <td data-sport-workout-metric="paceSpeed">${paceA}<small> / ${paceP}</small></td>
          <td>${U.fmt(a && a.avgHr, 0)}<small> / ${w.hrBounds ? `${num(w.hrBounds[0])}–${num(w.hrBounds[1])}` : '—'}</small></td>
          <td>${U.fmt(a && a.load, 0)}<small> / ${U.fmt(w.load, 0)}</small></td>
          <td><b style="color:${w.score != null ? this.scoreColor(w.score) : 'inherit'}">${U.fmt(w.score, 0)}</b></td>
        </tr>`;
      });
      $('workoutTable').innerHTML = rows.join('') || `<tr><td colspan="10" class="muted">${U.esc(I18N.t('plan.noWorkoutsDefined'))}</td></tr>`;
      const un = R.workouts.unplanned;
      $('unplannedNote').textContent = un.length ? I18N.t('plan.unplannedSessions', { list: un.map(a => `${U.fmtDate(a.date)} ${a.title}`).join(' · ') }) : '';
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
            { label: I18N.t('load.chartDailyLoad'), data: days.map(d => Math.round(d.load)), backgroundColor: 'rgba(167,139,250,0.55)', yAxisID: 'y' },
            { type: 'line', label: I18N.t('load.chartFitnessCtl'), data: days.map(d => +d.ctl.toFixed(1)), borderColor: '#60a5fa', pointRadius: 0, borderWidth: 2, yAxisID: 'y' },
            { type: 'line', label: I18N.t('load.chartFatigueAtl'), data: days.map(d => +d.atl.toFixed(1)), borderColor: '#f97316', pointRadius: 0, borderWidth: 2, yAxisID: 'y' },
            { type: 'line', label: I18N.t('load.chartFormTsb'), data: days.map(d => +d.tsb.toFixed(1)), borderColor: '#22c55e', borderDash: [5, 4], pointRadius: 0, yAxisID: 'y2' }
          ]
        },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { title: { display: true, text: I18N.t('load.chartLoad') } }, y2: { position: 'right', grid: { display: false }, title: { display: true, text: I18N.t('load.chartTsb') } } } }
      });
      Charts.make('ch-acwr', {
        type: 'line',
        data: {
          labels,
          datasets: [
            { label: I18N.t('load.chartAcwr'), data: days.map(d => d.acwr && +d.acwr.toFixed(2)), borderColor: '#f97316', pointRadius: 2, borderWidth: 2, spanGaps: true },
            { label: I18N.t('load.chartSweetSpotMin'), data: days.map(() => 0.8), borderColor: '#22c55e', borderDash: [4, 4], pointRadius: 0, borderWidth: 1 },
            { label: I18N.t('load.chartCaution'), data: days.map(() => 1.3), borderColor: '#eab308', borderDash: [4, 4], pointRadius: 0, borderWidth: 1, fill: '-1', backgroundColor: 'rgba(34,197,94,0.07)' },
            { label: I18N.t('load.chartDanger'), data: days.map(() => 1.5), borderColor: '#ef4444', borderDash: [4, 4], pointRadius: 0, borderWidth: 1 }
          ]
        },
        options: { scales: { y: { suggestedMin: 0.4, suggestedMax: 1.8 } } }
      });
      Charts.make('ch-monotony', {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: I18N.t('load.chartWeeklyStrain'), data: days.map(d => d.strain && Math.round(d.strain)), backgroundColor: 'rgba(248,113,113,0.45)' },
            { type: 'line', label: I18N.t('load.chartMonotony'), data: days.map(d => d.monotony && +d.monotony.toFixed(2)), borderColor: '#facc15', yAxisID: 'y2', pointRadius: 0, spanGaps: true },
            { type: 'line', label: I18N.t('load.chartMonotonyLimit'), data: days.map(() => 2), borderColor: '#ef4444', borderDash: [4, 4], yAxisID: 'y2', pointRadius: 0 }
          ]
        },
        options: { scales: { y: { beginAtZero: true, title: { display: true, text: I18N.t('load.chartStrain') } }, y2: { position: 'right', min: 0, suggestedMax: 3, grid: { display: false } } } }
      });

      const W = this.windowActs();
      const teBins = ['Recovery', 'Maintaining', 'Improving', 'Highly improving', 'Overreaching'];
      const sports = Object.keys(CONFIG.sportLabels).filter(s => W.some(a => a.sport === s && a.aerobicTE != null));
      if (sports.length) {
        Charts.make('ch-te', {
          type: 'bar',
          data: { labels: teBins.map(b => I18N.teLabel(b)), datasets: sports.map(s => ({ label: CONFIG.sportLabels[s], data: teBins.map(b => W.filter(a => a.sport === s && a.teLabel === b).length), backgroundColor: CONFIG.sportColors[s] })) },
          options: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 }, title: { display: true, text: I18N.t('load.chartSessions') } } } }
        });
      } else Charts.empty('ch-te', I18N.t('load.noTe'));
      const ints = ['Recovery', 'Endurance', 'Tempo', 'Threshold', 'VO2max'];
      const ic = ['#7dd3fc', '#34d399', '#facc15', '#fb923c', '#ef4444'];
      Charts.make('ch-intensity', {
        type: 'doughnut',
        data: { labels: ints.map(i => I18N.intensityLabel(i)), datasets: [{ data: ints.map(i => +(U.sum(W.filter(a => a.intensity === i).map(a => a.duration)) / 3600).toFixed(1)), backgroundColor: ic, borderWidth: 0 }] },
        options: { cutout: '55%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: ctx => I18N.t('ui.chartHoursValue', { label: ctx.label, value: I18N.num(ctx.parsed, 1) }) } } } }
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
          options: { cutout: '55%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: ctx => I18N.t('ui.zoneTooltip', { label: ctx.label, hours: I18N.num(ctx.parsed, 2), pct: I18N.num(ctx.parsed / (U.sum(zt) / 3600) * 100, 0) }) } } } }
        });
      } else Charts.empty('ch-zones', I18N.t('heart.noHr'));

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
          data: { labels: keys.map(k => I18N.t('history.windowWk', { date: U.fmtDate(U.parseDate(k)) })), datasets: [0, 1, 2, 3, 4].map(i => ({ label: `Z${i + 1}`, data: keys.map(k => +wk[k][i].toFixed(2)), backgroundColor: CONFIG.zoneColors[i] })) },
          options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: I18N.t('load.chartHours') } } } }
        });
      } else Charts.empty('ch-zonesWeekly', I18N.t('heart.noHr'));

      const runs = W.filter(a => a.ef);
      if (runs.length) {
        const reg = U.linReg(runs.map((a, i) => ({ x: i, y: a.ef })));
        Charts.make('ch-ef', {
          type: 'line',
          data: {
            labels: runs.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: I18N.t('heart.chartEf'), data: runs.map(a => +a.ef.toFixed(3)), borderColor: '#34d399', pointRadius: 4 },
              ...(reg ? [{ label: I18N.t('heart.chartTrend'), data: runs.map((_, i) => +(reg.intercept + reg.slope * i).toFixed(3)), borderColor: 'rgba(148,163,184,0.7)', borderDash: [6, 4], pointRadius: 0 }] : [])
            ]
          }
        });
      } else Charts.empty('ch-ef', I18N.t('heart.needRuns8'));

      const pts = W.filter(a => a.sport === 'run' && a.paceSec && a.avgHr && a.duration >= 480);
      if (pts.length) {
        Charts.make('ch-hrPace', {
          type: 'scatter',
          data: { datasets: [{ label: I18N.t('heart.chartRuns'), data: pts.map(a => ({ x: a.paceSec, y: a.avgHr, d: a.date })), backgroundColor: pts.map((_, i) => alpha('#f87171', 0.3 + 0.7 * (i + 1) / pts.length)), pointRadius: 6 }] },
          options: {
            scales: { x: Charts.paceAxis({ title: { display: true, text: I18N.t('heart.paceAxis') } }), y: { title: { display: true, text: I18N.t('heart.avgHrAxis') } } },
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => I18N.t('chart.runTooltip', { date: U.fmtDate(ctx.raw.d), pace: U.fmtPace(ctx.raw.x), hr: I18N.num(ctx.raw.y, 0) }) } } }
          }
        });
      } else Charts.empty('ch-hrPace', I18N.t('heart.noRunHr'));

      const zd = Compare.zoneDistFromTimes(zt);
      $('hrSummary').innerHTML = `
        <li><span>${U.esc(I18N.t('heart.maxHrSource'))} ${Help.icon('max_hr')} (${U.esc(I18N.maxHrSourceText(R.profile.maxHrSource))})</span><b>${I18N.num(R.profile.maxHr, 0)} ${U.esc(I18N.t('unit.bpm'))}</b></li>
        <li><span>${U.esc(I18N.t('heart.restingHr'))} ${Help.icon('resting_hr')}</span><b>${I18N.num(R.profile.restHr, 0)} ${U.esc(I18N.t('unit.bpm'))}</b></li>
        ${Sports.lthrText(R.profile) ? `<li><span>${U.esc(I18N.t('planView.lthr'))} ${Help.icon('lthr')}</span><b>${U.esc(Sports.lthrText(R.profile))}</b></li>` : ''}
        <li><span>${U.esc(I18N.t('heart.timeZones'))} ${Help.icon('time_in_zone')}</span><b>${zd ? `${I18N.num(zd.z12, 0)} / ${I18N.num(zd.z3, 0)} / ${I18N.num(zd.z45, 0)} ${U.esc(I18N.t('unit.percent'))}` : '—'}</b></li>
        <li><span>${U.esc(I18N.t('heart.sessionsWithHr'))} ${Help.icon('hr')}</span><b>${I18N.num(W.filter(a => a.avgHr).length, 0)} / ${I18N.num(W.length, 0)}</b></li>`;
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
              { label: I18N.t('running.avgPace'), data: runs.map(a => a.paceSec), borderColor: '#f87171', pointRadius: 4, borderWidth: 2 },
              { label: I18N.t('running.bestPace'), data: runs.map(a => a.bestPaceSec), borderColor: 'rgba(248,113,113,0.45)', borderDash: [4, 4], pointRadius: 2 },
              { label: I18N.t('running.avgHr'), data: runs.map(a => a.avgHr), borderColor: '#60a5fa', yAxisID: 'y2', pointRadius: 2 }
            ]
          },
          options: {
            interaction: { mode: 'index', intersect: false },
            scales: { y: Charts.paceAxis({ title: { display: true, text: I18N.t('plan.minPerKmAxis') } }), y2: { position: 'right', grid: { display: false }, title: { display: true, text: I18N.t('unit.bpm') } } },
            plugins: { tooltip: { callbacks: {
              label: ctx => ctx.dataset.yAxisID === 'y2'
                ? I18N.t('running.avgHrTooltip', { value: I18N.num(ctx.raw, 0) })
                : I18N.t('chart.actualTooltip', { label: ctx.dataset.label, value: `${U.fmtPace(ctx.raw)} ${I18N.t('unit.perKm')}` }),
              afterBody: items => {
                const a = runs[items[0].dataIndex];
                return I18N.t('running.titleDistance', { title: a.title, distance: U.fmt(a.distanceKm, 2) });
              }
            } } }
          }
        });
      } else Charts.empty('ch-pace', I18N.t('running.noRuns'));

      const pcRuns = W.filter(a => a.pc != null);
      if (pcRuns.length) {
        Charts.make('ch-pc', {
          type: 'bar',
          data: { labels: pcRuns.map(a => U.fmtDate(a.date)), datasets: [{ label: I18N.t('running.performanceCondition'), data: pcRuns.map(a => a.pc), backgroundColor: pcRuns.map(a => (a.pc >= 0 ? '#22c55e' : '#ef4444')) }] },
          options: { scales: { y: { suggestedMin: -10, suggestedMax: 10 } }, plugins: { legend: { display: false } } }
        });
      } else Charts.empty('ch-pc', I18N.t('running.needRuns8Pc'));

      const vRuns = W.filter(a => a.vo2 != null);
      if (vRuns.length) {
        Charts.make('ch-vo2', {
          type: 'line',
          data: {
            labels: vRuns.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: I18N.t('running.perRunEstimate'), data: vRuns.map(a => +a.vo2.toFixed(1)), borderColor: 'transparent', backgroundColor: 'rgba(52,211,153,0.5)', pointRadius: 4, showLine: false },
              { label: I18N.t('running.vo2Rolling'), data: vRuns.map(a => +a.vo2Smooth.toFixed(1)), borderColor: '#34d399', borderWidth: 2, pointRadius: 0 },
              { label: I18N.t('running.planTarget'), data: vRuns.map(a => { const t = Plan.targetAt(R.plan.targets.vo2max, a.date); return t && +t.toFixed(1); }), borderColor: '#facc15', borderDash: [6, 4], pointRadius: 0 }
            ]
          }
        });
      } else Charts.empty('ch-vo2', I18N.t('running.needRuns15Vo2'));

      const dynRuns = W.filter(a => a.sport === 'run');
      const t = R.plan.targets.dynamics;
      Object.entries(CONFIG.dynamics).forEach(([key, def]) => {
        const id = `ch-dyn-${key}`;
        const rs = dynRuns.filter(a => a[key] != null);
        if (!rs.length) return Charts.empty(id, I18N.t('running.noDynData', { label: def.label.toLowerCase() }));
        const target = t[def.target] != null ? t[def.target] : (def.better === 'center' ? 50 : null);
        Charts.make(id, {
          type: 'line',
          data: {
            labels: rs.map(a => U.fmtDate(a.date)),
            datasets: [
              { label: `${def.label} (${def.unit})`, data: rs.map(a => a[key]), borderColor: '#f87171', backgroundColor: '#f87171', pointRadius: 3 },
              ...(target != null ? [{ label: I18N.t('running.targetSeries'), data: rs.map(() => target), borderColor: '#22c55e', borderDash: [6, 4], pointRadius: 0 }] : [])
            ]
          },
          options: { plugins: { legend: { labels: { boxWidth: 8 } } } }
        });
      });

      $('economyCards').innerHTML = R.dyn.metrics.map(m => `
        <div class="eco-card band-${m.band || 'na'}">
          <div class="kpi-label">${U.esc(m.label)} ${Help.icon(DYN_HELP[m.key])}</div>
          <div class="eco-val">${U.fmt(m.value, m.decimals)} <small>${U.esc(m.unit)}</small></div>
          <div class="eco-meta">${m.target != null ? U.esc(I18N.t('running.targetLabel', { value: U.fmt(m.target, m.decimals) })) : U.esc(I18N.t('running.noTarget'))} · <span class="band">${U.esc(I18N.bandText(m.band))}</span></div>
          <div class="bar"><div style="width:${m.score || 0}%;background:${this.scoreColor(m.score || 0)}"></div></div>
        </div>`).join('') + (R.dyn.score != null ? `<div class="eco-card total"><div class="kpi-label">${U.esc(I18N.t('running.economyScore'))}</div><div class="eco-val" style="color:${this.scoreColor(R.dyn.score)}">${I18N.num(Math.round(R.dyn.score), 0)}</div><div class="eco-meta">${U.esc(I18N.t('running.economyVsTargets'))}</div></div>` : '') ||
        `<p class="muted">${U.esc(I18N.t('running.noDynamics'))}</p>`;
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
            { type: 'line', label: I18N.t('recovery.chartRemaining'), data: days.map(d => Math.round(d.recoveryRemaining)), borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.12)', fill: true, pointRadius: 0, yAxisID: 'y' },
            { label: I18N.t('recovery.chartDailyLoad'), data: days.map(d => Math.round(d.load)), backgroundColor: 'rgba(167,139,250,0.45)', yAxisID: 'y2' }
          ]
        },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { title: { display: true, text: I18N.t('plan.hoursAxis') } }, y2: { position: 'right', grid: { display: false }, title: { display: true, text: I18N.t('plan.loadAxis') } } } }
      });
      const W = this.windowActs();
      Charts.make('ch-recActivity', {
        type: 'bar',
        data: { labels: W.map(a => `${U.fmtDate(a.date)} ${CONFIG.sportLabels[a.sport]}`), datasets: [{ label: I18N.t('recovery.chartRecoveryTime'), data: W.map(a => Math.round(a.recoveryH)), backgroundColor: W.map(a => CONFIG.sportColors[a.sport]) }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: ctx => {
          const a = W[ctx.dataIndex];
          return I18N.t('recovery.tooltipActivity', { title: a.title, te: U.fmt(a.aerobicTE, 1), load: U.fmt(a.load, 0), source: I18N.recoverySourceText(a.recoverySource) });
        } } } } }
      });
      const d = R.lastDay;
      const last7 = R.load.days.slice(-7);
      const rest7 = last7.filter(x => x.load === 0).length;
      const hrT = R.trends.find(t => t.key === 'avgHr' && t.sport === 'run');
      const items = [
        [I18N.t('recovery.remaining'), `${I18N.num(Math.round(d.recoveryRemaining), 0)} ${I18N.t('unit.h')}`, d.recoveryRemaining > 36 ? 'bad' : d.recoveryRemaining > 12 ? 'warn' : 'good', 'recovery_time'],
        [I18N.t('recovery.restDays'), I18N.num(rest7, 0), rest7 === 0 ? 'bad' : rest7 >= 1 ? 'good' : 'warn', 'rest_day'],
        [I18N.t('recovery.formTsb'), U.signed(d.tsb, 1), d.tsb < -30 ? 'bad' : d.tsb < -10 ? 'warn' : 'good', 'tsb'],
        [I18N.t('load.chartAcwr'), U.fmt(d.acwr, 2), d.acwr > 1.5 ? 'bad' : d.acwr > 1.3 || d.acwr < 0.8 ? 'warn' : 'good', 'acwr'],
        [I18N.t('recovery.monotony'), U.fmt(d.monotony, 2), d.monotony > 2 ? 'bad' : d.monotony > 1.5 ? 'warn' : 'good', 'monotony'],
        [I18N.t('recovery.strain7'), U.fmt(d.strain, 0), 'info', 'strain'],
        [I18N.t('recovery.runHrTrend'), hrT ? `${U.signed(hrT.perWeek, 1)} ${I18N.t('unit.bpm')}${I18N.t('unit.perWeek')}` : '—', 'info', 'hr_drift'],
        [I18N.t('recovery.hardSessions'), I18N.num(R.acts.filter(a => a.aerobicTE >= 4 && a.date > U.addDays(R.ref, -7)).length, 0), 'info', 'training_effect']
      ];
      $('recoveryCards').innerHTML = items.filter(([, , , h]) => Sports.allows('metric', h)).map(([l, v, c, h]) => `<div class="kpi kpi-${c}"><div class="kpi-label">${U.esc(l)} ${Help.icon(h)}</div><div class="kpi-value">${U.esc(v)}</div></div>`).join('');
    },

    /* ---------- Insights ---------- */
    renderInsights(R) {
      const list = (id, arr, cls, icon) => {
        $(id).innerHTML = arr.map(i => `<li class="insight ${cls}"><span class="ico">${icon}</span><div><b>${Help.linkify(i.cat)}</b> ${Help.linkify(i.text)}</div></li>`).join('') || `<li class="muted">${U.esc(I18N.t('insights.none'))}</li>`;
      };
      list('list-alerts', R.insights.alerts, 'bad', '⚠');
      list('list-strengths', R.insights.strengths, 'good', '▲');
      list('list-weaknesses', R.insights.weaknesses, 'warn', '▼');
      list('list-recs', R.insights.recommendations, 'info', '➜');
      $('analysisSections').innerHTML = R.sections.map(s => `
        <div class="card"><h3>${Help.linkify(s.title)}</h3><ul class="plain">${s.items.map(i => `<li>${Help.linkify(i)}</li>`).join('')}</ul></div>`).join('');
      const info = R.parsed;
      const sources = [...new Set(R.acts.map(a => a.loadSource))].map(s => I18N.loadSourceText(s)).join(', ');
      const zoneSource = R.acts.some(a => a.zonesEstimated) ? I18N.t('insights.dataZonesEstimated') : I18N.t('insights.dataZonesExport');
      $('dataNotes').innerHTML = `
        <li>${U.esc(I18N.t('insights.dataParsed', {
          activities: I18N.num(R.allActs.length, 0),
          skipped: info.skipped ? I18N.t('insights.dataSkipped', { count: I18N.num(info.skipped, 0) }) : '',
          columns: I18N.num(Object.keys(info.map).length, 0)
        }))}</li>
        ${info.unmapped.length ? `<li>${U.esc(I18N.t('insights.dataUnmapped', { columns: info.unmapped.join(', ') }))}</li>` : ''}
        <li>${U.esc(I18N.t('insights.dataLoadSource', { sources, zoneSource }))}</li>
        ${Sports.allows('athlete', 'indoorBikeSpeedKmh') && R.enrichInfo.indoorSpeed ? `<li>${U.esc(I18N.t('insights.dataIndoorSpeed', { speed: U.fmt(R.enrichInfo.indoorSpeed, 1) }))}</li>` : ''}`;
    },

    /* ---------- History ---------- */
    historyCols: [
      { key: 'date', labelKey: 'history.colDate', get: a => a.date, fmt: a => `${U.fmtDate(a.date)} <small class="muted">${pad2(a.date.getHours())}:${pad2(a.date.getMinutes())}</small>` },
      { key: 'sport', labelKey: 'history.colSport', get: a => a.sport, fmt: a => UI.sportBadge(a.sport) },
      { key: 'title', labelKey: 'history.colTitle', get: a => a.title, fmt: a => U.esc(a.title) },
      { key: 'duration', labelKey: 'history.colTime', get: a => a.duration, fmt: a => U.fmtHMS(a.duration) },
      { key: 'distanceKm', labelKey: 'history.colDistance', get: a => a.distanceKm, fmt: a => `${U.fmt(a.distanceKm, a.sport === 'swim' ? 2 : 1)}${a.distanceEstimated ? `<sup title="${U.esc(I18N.t('history.estimatedTitle'))}">${U.esc(I18N.t('misc.estimatedShort'))}</sup>` : ''}` },
      { key: 'paceSec', labelKey: 'history.colPace', help: 'pace', get: a => a.paceSec, fmt: a => UI.paceOf(a) },
      { key: 'avgHr', labelKey: 'history.colHr', help: 'avg_hr', get: a => a.avgHr, fmt: a => `${U.fmt(a.avgHr, 0)}<small>/${U.fmt(a.maxHr, 0)}</small>` },
      { key: 'aerobicTE', labelKey: 'history.colTeAer', help: 'aerobic_te', get: a => a.aerobicTE, fmt: a => U.fmt(a.aerobicTE, 1) },
      { key: 'anaerobicTE', labelKey: 'history.colTeAn', help: 'anaerobic_te', get: a => a.anaerobicTE, fmt: a => U.fmt(a.anaerobicTE, 1) },
      { key: 'load', labelKey: 'history.colLoad', help: 'training_load', get: a => a.load, fmt: a => U.fmt(a.load, 0) },
      { key: 'intensity', labelKey: 'history.colIntensity', help: 'workout_intensity', get: a => a.IF, fmt: a => `${U.esc(I18N.intensityLabel(a.intensity))} <small class="muted">${U.fmt(a.IF, 2)}</small>` },
      { key: 'avgCadence', labelKey: 'history.colCad', help: 'cadence', get: a => a.avgCadence, fmt: a => U.fmt(a.avgCadence, 0) },
      { key: 'avgPower', labelKey: 'sport.power', help: 'power', get: a => a.avgPower, fmt: a => U.fmt(a.avgPower, 0) },
      { key: 'normPower', labelKey: 'sport.normalizedPower', help: 'normalized_power', get: a => a.normPower, fmt: a => U.fmt(a.normPower, 0) },
      { key: 'avgSwolf', labelKey: 'sport.swolf', help: 'swolf', get: a => a.avgSwolf, fmt: a => U.fmt(a.avgSwolf, 0) },
      { key: 'avgStrokeRate', labelKey: 'sport.strokeRate', help: 'stroke_rate', get: a => a.avgStrokeRate, fmt: a => U.fmt(a.avgStrokeRate, 0) },
      { key: 'strideLength', labelKey: 'history.colStride', help: 'stride_length', get: a => a.strideLength, fmt: a => U.fmt(a.strideLength, 2) },
      { key: 'gct', labelKey: 'history.colGct', help: 'gct', get: a => a.gct, fmt: a => U.fmt(a.gct, 0) },
      { key: 'verticalOscillation', labelKey: 'history.colVo', help: 'vertical_oscillation', get: a => a.verticalOscillation, fmt: a => U.fmt(a.verticalOscillation, 1) },
      { key: 'verticalRatio', labelKey: 'history.colVr', help: 'vertical_ratio', get: a => a.verticalRatio, fmt: a => U.fmt(a.verticalRatio, 1) },
      { key: 'gctBalance', labelKey: 'history.colBalance', help: 'gct_balance', get: a => a.gctBalance, fmt: a => U.fmt(a.gctBalance, 1) },
      { key: 'ascent', labelKey: 'history.colAscent', help: 'elevation_gain', get: a => a.ascent, fmt: a => U.fmt(a.ascent, 0) },
      { key: 'pc', labelKey: 'history.colPc', help: 'performance_condition', get: a => a.pc, fmt: a => U.signed(a.pc, 0) },
      { key: 'recoveryH', labelKey: 'history.colRecovery', help: 'recovery_time', get: a => a.recoveryH, fmt: a => U.fmt(a.recoveryH, 0) },
      { key: 'plan', labelKey: 'history.colPlan', help: 'compliance_score', get: a => { const w = UI.state.result.workouts.byAct[a.id]; return w ? w.score : -1; }, fmt: a => { const w = UI.state.result.workouts.byAct[a.id]; return w ? `<b style="color:${UI.scoreColor(w.score || 0)}">${U.fmt(w.score, 0)}</b>` : '<small class="muted">—</small>'; } }
    ],
    renderHistory() {
      const R = this.state.result;
      if (!R) return;
      const sport = $('histSport').value, q = U.normKey($('histSearch').value);
      const { key, dir } = this.state.sort;
      const cols = this.historyCols.filter(c => Sports.allows('history', c.key));
      const col = this.historyCols.find(c => c.key === key) || this.historyCols[0];
      const rows = this.windowActs()
        .filter(a => (sport === 'all' || a.sport === sport) && (!q || U.normKey(`${a.title} ${a.typeRaw}`).includes(q)))
        .sort((a, b) => {
          const x = col.get(a), y = col.get(b);
          if (x == null) return 1;
          if (y == null) return -1;
          return (x > y ? 1 : x < y ? -1 : 0) * dir;
        });
      $('histHead').innerHTML = `<tr>${cols.map(c => `<th data-key="${c.key}" class="${c.key === key ? (dir > 0 ? 'asc' : 'desc') : ''}">${U.esc(I18N.t(c.labelKey))}${c.help ? Help.icon(c.help) : ''}</th>`).join('')}</tr>`;
      $('histHead').querySelectorAll('th').forEach(th => th.addEventListener('click', e => {
        if (e.target.closest('.info-icon')) return;
        const k = th.dataset.key;
        this.state.sort = { key: k, dir: this.state.sort.key === k ? -this.state.sort.dir : -1 };
        this.renderHistory();
      }));
      $('histBody').innerHTML = rows.map(a => `<tr>${cols.map(c => `<td>${c.fmt(a)}</td>`).join('')}</tr>`).join('') ||
        `<tr><td colspan="${cols.length}" class="muted">${U.esc(I18N.t('history.noActivities'))}</td></tr>`;
      $('histCount').textContent = I18N.plural(rows.length, 'history.activityCount', { count: I18N.num(rows.length, 0) });
    }
  };

  /* =====================================================================
   * Exports / bootstrap
   * ===================================================================== */
  const API = { CONFIG, U, CSV, Garmin, Plan, Sports, Metrics, LoadModel, Readiness, Compare, Insights, Engine, Score, I18N, Help, PlanView, GarminDownloads };
  global.AthleteAnalyzer = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => UI.init());
    else UI.init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
