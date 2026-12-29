/*!
 * Spanish display overlay for training_plan.json.
 * Maps exact English plan strings/keys to natural Spanish display labels.
 * Data only: the source plan JSON keeps its English values for compatibility.
 * Classic script so the app keeps working from file:// without a build step.
 */
(function (root) {
  'use strict';

  const PLAN_I18N_ES = {
    /* ---------- Season phases ---------- */
    phases: {
      'Base 1': 'Base 1',
      'Base 2': 'Base 2',
      'Build 1': 'Construcción 1',
      'Build 2': 'Construcción 2',
      'Peak': 'Pico',
      'Taper': 'Descarga'
    },

    /* ---------- Season phase objectives ---------- */
    phaseObjectives: {
      'Build an aerobic base with consistent swim, bike and run habits.':
        'Construir una base aeróbica con hábitos constantes de natación, bici y carrera.',
      'Extend endurance and add gentle tempo work with a recovery week.':
        'Extender la resistencia y añadir trabajo de tempo suave con una semana de recuperación.',
      'Develop threshold fitness and race-specific strength.':
        'Desarrollar la forma en umbral y la fuerza específica de carrera.',
      'Sharpen half-distance pacing and brick-run durability.':
        'Afilar el ritmo de media distancia y la resistencia en carrera brick.',
      'Rehearse race execution and maximise race-specific conditioning.':
        'Ensayar la ejecución de carrera y maximizar el estado de forma específico de carrera.',
      'Reduce fatigue while keeping the engine sharp for race day.':
        'Reducir la fatiga manteniendo el motor afilado para el día de carrera.'
    },

    /* ---------- Planned workout titles (95 unique) ---------- */
    titles: {
      'Indoor endurance ride': 'Rodaje indoor de resistencia',
      'Aerobic swim 2400 m': 'Natación aeróbica 2400 m',
      'Tempo run 3 x 2 km': 'Carrera tempo 3 x 2 km',
      'Technique swim 1800 m': 'Natación técnica 1800 m',
      'Sweet spot ride 27 km': 'Bici sweet spot 27 km',
      'Easy run 6 km': 'Carrera suave 6 km',
      'Full-body strength': 'Fuerza de cuerpo completo',
      'Steady aerobic run 7 km': 'Carrera aeróbica constante 7 km',
      'CSS swim 2200 m': 'Natación CSS 2200 m',
      'Long ride 50 km': 'Bici larga 50 km',
      'Long run 9 km': 'Carrera larga 9 km',
      'Intervals 5 x 800 m': 'Intervalos 5 x 800 m',
      'Sweet spot ride 29 km': 'Bici sweet spot 29 km',
      'Long ride 55 km': 'Bici larga 55 km',
      'Long run 10 km': 'Carrera larga 10 km',
      'Threshold run 2 x 2 km': 'Carrera de umbral 2 x 2 km',
      'Sweet spot ride 32 km': 'Bici sweet spot 32 km',
      'Long ride 60 km': 'Bici larga 60 km',
      'Long run 11 km': 'Carrera larga 11 km',
      'Recovery spin 40 min': 'Pedaleo de recuperación 40 min',
      'Technique swim 2000 m': 'Natación técnica 2000 m',
      'Easy endurance ride 20 km': 'Bici de resistencia suave 20 km',
      'Mobility & core': 'Movilidad y core',
      'Easy long ride 40 km': 'Bici larga suave 40 km',
      'Easy long run 7 km': 'Carrera larga suave 7 km',
      'Aerobic swim 2500 m': 'Natación aeróbica 2500 m',
      'Tempo run 2 x 3 km': 'Carrera tempo 2 x 3 km',
      'Technique swim 1900 m': 'Natación técnica 1900 m',
      'Sweet spot ride 34 km': 'Bici sweet spot 34 km',
      'Easy run 7 km': 'Carrera suave 7 km',
      'Steady aerobic run 8 km': 'Carrera aeróbica constante 8 km',
      'CSS swim 2300 m': 'Natación CSS 2300 m',
      'Long ride 65 km': 'Bici larga 65 km',
      'Long run 12 km': 'Carrera larga 12 km',
      'Intervals 6 x 600 m': 'Intervalos 6 x 600 m',
      'Sweet spot ride 36 km': 'Bici sweet spot 36 km',
      'Long ride 70 km': 'Bici larga 70 km',
      'Long run 13 km': 'Carrera larga 13 km',
      'Threshold run 3 x 1.5 km': 'Carrera de umbral 3 x 1.5 km',
      'Threshold ride 36 km': 'Bici de umbral 36 km',
      'Long ride 75 km': 'Bici larga 75 km',
      'Brick run 4 km off the bike': 'Carrera brick 4 km tras la bici',
      'Long run 14 km': 'Carrera larga 14 km',
      'Easy long ride 45 km': 'Bici larga suave 45 km',
      'Easy long run 8 km': 'Carrera larga suave 8 km',
      'Aerobic swim 2600 m': 'Natación aeróbica 2600 m',
      'Threshold ride 38 km': 'Bici de umbral 38 km',
      'Easy run 8 km': 'Carrera suave 8 km',
      'Steady aerobic run 9 km': 'Carrera aeróbica constante 9 km',
      'CSS swim 2400 m': 'Natación CSS 2400 m',
      'Long ride 80 km': 'Bici larga 80 km',
      'Long run 15 km': 'Carrera larga 15 km',
      'Intervals 5 x 1 km': 'Intervalos 5 x 1 km',
      'Threshold ride 41 km': 'Bici de umbral 41 km',
      'Long ride 85 km': 'Bici larga 85 km',
      'Long run 16 km': 'Carrera larga 16 km',
      'Threshold run 4 x 1.5 km': 'Carrera de umbral 4 x 1.5 km',
      'Long ride 90 km': 'Bici larga 90 km',
      'Brick run 5 km off the bike': 'Carrera brick 5 km tras la bici',
      'Long run 17 km': 'Carrera larga 17 km',
      'Easy long ride 50 km': 'Bici larga suave 50 km',
      'Easy long run 9 km': 'Carrera larga suave 9 km',
      'Aerobic swim 2700 m': 'Natación aeróbica 2700 m',
      'Tempo run 2 x 4 km': 'Carrera tempo 2 x 4 km',
      'Technique swim 2100 m': 'Natación técnica 2100 m',
      'Threshold ride 43 km': 'Bici de umbral 43 km',
      'CSS swim 2500 m': 'Natación CSS 2500 m',
      'Long ride 95 km': 'Bici larga 95 km',
      'Long run 18 km': 'Carrera larga 18 km',
      'Intervals 6 x 1 km': 'Intervalos 6 x 1 km',
      'Long ride 100 km': 'Bici larga 100 km',
      'Long run 19 km': 'Carrera larga 19 km',
      'Threshold run 3 x 2 km': 'Carrera de umbral 3 x 2 km',
      'Threshold ride 45 km': 'Bici de umbral 45 km',
      'Long ride 105 km': 'Bici larga 105 km',
      'Long run 20 km': 'Carrera larga 20 km',
      'Race rehearsal run 10 km': 'Carrera de ensayo de carrera 10 km',
      'Long ride 110 km': 'Bici larga 110 km',
      'Long run 21 km': 'Carrera larga 21 km',
      'Aerobic swim 2800 m': 'Natación aeróbica 2800 m',
      'Tempo run 3 x 10 min': 'Carrera tempo 3 x 10 min',
      'Technique swim 2200 m': 'Natación técnica 2200 m',
      'Steady aerobic run 6 km': 'Carrera aeróbica constante 6 km',
      'CSS swim 2600 m': 'Natación CSS 2600 m',
      'Easy run + 6 x 20 s strides': 'Carrera suave + 6 x 20 s de progresiones',
      'Endurance ride 25 km': 'Bici de resistencia 25 km',
      'Long ride 45 km': 'Bici larga 45 km',
      'Long run 8 km': 'Carrera larga 8 km',
      'Easy run 4 km': 'Carrera suave 4 km',
      'Technique swim 1200 m': 'Natación técnica 1200 m',
      'Openers 4 x 400 m': 'Activación 4 x 400 m',
      'Short spin 35 min': 'Pedaleo corto 35 min',
      'Easy run 3 km': 'Carrera suave 3 km',
      'Pre-race spin 25 min': 'Pedaleo previo a carrera 25 min',
      'Shakeout swim 800 m': 'Natación de activación 800 m'
    },

    /* ---------- Planned workout notes (16 unique) ---------- */
    notes: {
      '3 x 2 km at tempo effort with 2 min easy jog between.':
        '3 x 2 km a esfuerzo de tempo con 2 min de trote suave entre medias.',
      '5 x 800 m at 5K effort with 90 s easy jog recovery.':
        '5 x 800 m a ritmo de 5K con 90 s de trote suave de recuperación.',
      '2 x 2 km at threshold with 2 min float recovery.':
        '2 x 2 km a umbral con 2 min de recuperación flotante.',
      '2 x 3 km at tempo effort with 3 min easy jog between.':
        '2 x 3 km a esfuerzo de tempo con 3 min de trote suave entre medias.',
      '6 x 600 m at 5K effort with 90 s easy jog recovery.':
        '6 x 600 m a ritmo de 5K con 90 s de trote suave de recuperación.',
      '3 x 1.5 km at threshold with 2 min easy jog between.':
        '3 x 1.5 km a umbral con 2 min de trote suave entre medias.',
      'Settle into race pace in the first kilometre and hold relaxed form.':
        'Afianza el ritmo de carrera en el primer kilómetro y mantén una técnica relajada.',
      '5 x 1 km at 10K effort with 2 min easy jog recovery.':
        '5 x 1 km a ritmo de 10K con 2 min de trote suave de recuperación.',
      '4 x 1.5 km at threshold with 90 s easy jog recovery.':
        '4 x 1.5 km a umbral con 90 s de trote suave de recuperación.',
      '2 x 4 km at half-marathon effort with 3 min easy jog between.':
        '2 x 4 km a ritmo de media maratón con 3 min de trote suave entre medias.',
      '6 x 1 km at 10K effort with 2 min easy jog recovery.':
        '6 x 1 km a ritmo de 10K con 2 min de trote suave de recuperación.',
      '3 x 2 km at threshold with 2 min easy jog between.':
        '3 x 2 km a umbral con 2 min de trote suave entre medias.',
      'Run 10 km at goal half-marathon pace, include 2 km warm-up.':
        'Corre 10 km al ritmo objetivo de media maratón, incluye 2 km de calentamiento.',
      '3 x 10 min at tempo effort with 2 min easy jog between.':
        '3 x 10 min a esfuerzo de tempo con 2 min de trote suave entre medias.',
      'Keep the strides relaxed and quick, full recovery.':
        'Mantén las progresiones relajadas y rápidas, con recuperación completa.',
      '4 x 400 m at 5K effort with full recovery.':
        '4 x 400 m a ritmo de 5K con recuperación completa.'
    },

    /* ---------- Workout types (17 unique) ---------- */
    workoutTypes: {
      'Endurance': 'Resistencia',
      'Tempo': 'Tempo',
      'Technique': 'Técnica',
      'Sweet spot': 'Sweet spot',
      'Easy': 'Suave',
      'Strength': 'Fuerza',
      'Steady': 'Constante',
      'CSS': 'CSS',
      'Long ride': 'Bici larga',
      'Long run': 'Carrera larga',
      'Intervals': 'Intervalos',
      'Threshold': 'Umbral',
      'Recovery': 'Recuperación',
      'Brick': 'Brick',
      'Race rehearsal': 'Ensayo de carrera',
      'Strides': 'Progresiones',
      'Openers': 'Activación'
    },

    /* ---------- Goal race target labels ---------- */
    raceTargets: {
      'swim_1900m_time': 'Tiempo de natación 1900 m',
      'bike_90km_time': 'Tiempo de bici 90 km',
      'run_21.1km_time': 'Tiempo de carrera 21,1 km',
      'transitions_time': 'Tiempo de transiciones',
      'overall_finish_time': 'Tiempo final',
      'swim_pace_per_100m': 'Ritmo de natación por 100 m',
      'bike_avg_speed_kmh': 'Velocidad media en bici (km/h)',
      'run_pace_per_km': 'Ritmo de carrera por km'
    },

    /* ---------- Athlete gender ---------- */
    athleteGender: {
      'Female': 'Femenino',
      'Male': 'Masculino'
    }
  };

  if (typeof window !== 'undefined') {
    window.PLAN_I18N_ES = PLAN_I18N_ES;
  } else if (root) {
    root.PLAN_I18N_ES = PLAN_I18N_ES;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PLAN_I18N_ES;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
