/*
 * Athlete Knowledge Center: referencia de métricas en español (solo datos, sin lógica).
 * Superposición en español de window.METRICS_REFERENCE. Las claves e ids no se traducen.
 * Contiene únicamente texto para mostrar; la lógica permanece en script.js.
 * Términos dejados intencionadamente en inglés: VO2max, CSS, FTP, CTL, ATL, TSB, ACWR, TSS,
 * Garmin, Half Ironman 70.3, brick, tempo, sweet spot, core, indoor, 5K/10K y unidades (km, ppm).
 */
(function (root) {
  root.METRICS_REFERENCE_ES = {
  "version": "1.0",
  "categories": [
    "Frecuencia cardiaca",
    "Carrera",
    "Ciclismo",
    "Natación",
    "Rendimiento",
    "Carga y recuperación",
    "Puntuaciones del panel",
    "Triatlón y entrenamiento",
    "Entrenamientos",
    "Objetivos de carrera"
  ],
  "metrics": {
    "hr": {
      "full_name": "Frecuencia cardiaca",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "frecuencia cardiaca",
        "pulso",
        "ritmo cardiaco",
        "FC",
        "HR"
      ],
      "definition": "Número de veces que late tu corazón por minuto (ppm). Es la forma más sencilla de ver cuánto esfuerzo está haciendo tu cuerpo en cada momento.",
      "advanced": "La FC refleja la demanda de gasto cardiaco; va 30–90 s por detrás del esfuerzo, tiende a subir con el calor, la deshidratación y la fatiga, y baja con la fatiga profunda o la aclimatación a la altitud. Los sensores de muñeca son menos fiables en el agua y en series que las bandas de pecho.",
      "example": "Trote suave: 135 ppm. Esfuerzo de carrera de 5 km: 180 ppm.",
      "why_it_matters": "La frecuencia cardiaca te permite controlar la intensidad sin potenciómetro, sobre todo en carrera y natación.",
      "triathlon_relevance": "En un 70.3, la mayor parte de la carrera debe hacerse por debajo del umbral de lactato; los topes de FC evitan que te fundas en la bici y revientes en la carrera a pie.",
      "coach_use": "Los entrenadores fijan las zonas de entrenamiento a partir de la FC y la usan para comprobar que las sesiones suaves fueron realmente suaves.",
      "how_it_is_calculated": "Se mide con el sensor óptico de muñeca o una banda de pecho (ECG) y se promedia cada segundo.",
      "recommended_range": "Depende de la zona a la que apunte cada sesión (consulta Zonas de frecuencia cardiaca).",
      "interpretation": {
        "poor": "FC muy por encima de la zona prevista para la sesión, o lecturas erráticas (problema del sensor).",
        "average": "FC mayoritariamente dentro de la zona objetivo, con picos puntuales.",
        "good": "La FC se mantiene en la zona objetivo durante toda la sesión.",
        "excellent": "FC en zona y descendiendo con las semanas al mismo ritmo/potencia (ganancias de forma)."
      },
      "tips_to_improve": [
        "Usa banda de pecho para series y natación.",
        "Empieza las sesiones despacio para evitar picos iniciales.",
        "Hidrátate y controla el calor: ambos elevan la FC."
      ],
      "acronym": "FC"
    },
    "avg_hr": {
      "full_name": "Frecuencia cardiaca media",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "frecuencia cardiaca media",
        "FC media",
        "pulso medio",
        "FC promedio",
        "average heart rate"
      ],
      "definition": "Media de la frecuencia cardiaca durante toda la actividad. Resume lo exigente que fue la sesión en conjunto.",
      "advanced": "La FC media oculta variabilidad: una sesión de series y un tempo constante pueden compartir la misma media. Combínala con el tiempo en zona y la FC máxima para ver el cuadro completo.",
      "example": "Carrera de 50 minutos a 5:34 /km con una media de 158 ppm.",
      "why_it_matters": "Es la principal entrada que usa este panel para estimar la intensidad (IF) y la carga de entrenamiento cuando no hay datos de potencia.",
      "triathlon_relevance": "Comparar la FC media al mismo ritmo de carrera entre semanas muestra si el ritmo del 70.3 se vuelve más fácil.",
      "coach_use": "Los entrenadores comparan la FC media con la zona planificada para comprobar la disciplina de ejecución.",
      "how_it_is_calculated": "Suma de todas las muestras de FC ÷ número de muestras (Garmin la exporta como «Avg HR»).",
      "recommended_range": "Sesiones suaves: dentro de la zona 2. Tempo: zona 3. Umbral: zona 4.",
      "interpretation": {
        "poor": "Sesiones suaves con media en zona 3 o superior («zona gris»).",
        "average": "La media queda en el borde superior de la zona planificada.",
        "good": "Media dentro de la zona planificada.",
        "excellent": "Media dentro de zona y con tendencia a la baja a ritmo constante."
      },
      "tips_to_improve": [
        "Baja el ritmo en días suaves hasta que la FC se quede en zona 2.",
        "Usa alertas de FC en el reloj.",
        "Sigue la FC media a un ritmo fijo a lo largo del tiempo."
      ],
      "acronym": "FC media"
    },
    "max_hr": {
      "full_name": "Frecuencia cardiaca máxima",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "frecuencia cardiaca máxima",
        "FC máxima",
        "FCmáx",
        "pulso máximo",
        "HRmax"
      ],
      "definition": "La frecuencia cardiaca más alta que puedes alcanzar. Es en gran parte genética y no indica forma física.",
      "advanced": "Las fórmulas (220 − edad, Tanaka 208 − 0,7·edad) tienen un error de ±10 ppm. El mejor valor es la lectura fiable más alta en un esfuerzo a tope. Este panel usa el valor del plan; si no existe, el mayor entre el máximo registrado y Tanaka.",
      "example": "Una persona de 22 años: estimación de Tanaka 193 ppm; pico registrado 208 ppm.",
      "why_it_matters": "Todas las zonas de FC basadas en porcentajes dependen de ella; una FC máxima incorrecta desplaza todas las zonas.",
      "triathlon_relevance": "En un 70.3 rara vez te acercarás a tu FC máxima: competir a más del 90 % de la FC máxima en la bici es un error de ritmo.",
      "coach_use": "Se usa para anclar las zonas cuando no hay un test de umbral de lactato.",
      "how_it_is_calculated": "FC más alta registrada (sin artefactos) o una fórmula basada en la edad.",
      "recommended_range": "Individual: no es algo que se entrene para subir o bajar.",
      "interpretation": {
        "poor": "Valor claramente incorrecto (p. ej., fórmula muy por debajo de picos observados): las zonas quedarán mal ajustadas.",
        "average": "Solo estimación por fórmula.",
        "good": "Registrada en una carrera o test duro.",
        "excellent": "Confirmada con un test máximo supervisado."
      },
      "tips_to_improve": [
        "Registra la FC máxima en un esfuerzo duro de 3–5 min cuesta arriba tras un buen calentamiento.",
        "Actualiza athlete.max_hr en el plan de entrenamiento cuando la conozcas."
      ],
      "acronym": "FC máx."
    },
    "resting_hr": {
      "full_name": "Frecuencia cardiaca en reposo",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "frecuencia cardiaca en reposo",
        "FC en reposo",
        "FC basal",
        "pulso en reposo",
        "resting HR"
      ],
      "definition": "Tu frecuencia cardiaca cuando estás totalmente en reposo, idealmente medida al despertar. Cuanto más baja, normalmente mejor forma cardiorrespiratoria.",
      "advanced": "Una subida de 5 ppm o más sobre tu base de 7 días suele indicar fatiga, enfermedad, mal sueño o deshidratación. Junto con la HRV es una comprobación diaria de preparación barata.",
      "example": "Base 52 ppm; tras una semana dura marca 59 ppm → tómatelo con calma.",
      "why_it_matters": "Es la base de tu reserva de frecuencia cardiaca, usada para estimar la intensidad (IF) y el VO2max.",
      "triathlon_relevance": "Una FC en reposo decreciente durante la fase base confirma que el motor aeróbico está mejorando.",
      "coach_use": "Los entrenadores vigilan la tendencia de la FC en reposo matinal para detectar sobrecarga antes de que caiga el rendimiento.",
      "how_it_is_calculated": "FC más baja y estable en reposo (medición diaria de Garmin) o athlete.resting_hr del plan.",
      "recommended_range": "Deportistas de resistencia: 40–60 ppm.",
      "interpretation": {
        "poor": "> 70 ppm",
        "average": "60–70 ppm",
        "good": "50–60 ppm",
        "excellent": "< 50 ppm"
      },
      "tips_to_improve": [
        "Acumula volumen aeróbico en zona 2.",
        "Duerme 8 horas o más.",
        "Limita el alcohol y la cafeína tardía."
      ],
      "acronym": "FC reposo"
    },
    "lthr": {
      "full_name": "Frecuencia cardiaca del umbral de lactato",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "frecuencia cardiaca de umbral",
        "umbral de lactato",
        "FC del umbral",
        "LTHR"
      ],
      "definition": "La frecuencia cardiaca del esfuerzo más duro que puedes sostener aproximadamente una hora antes de que la fatiga se dispare.",
      "advanced": "La LTHR se aproxima al segundo umbral ventilatorio. Es específica de cada deporte: la LTHR en bici suele estar 5–10 ppm por debajo de la de carrera; en natación, aún más baja. Este panel usa la LTHR por deporte para calcular el factor de intensidad y el hrTSS.",
      "example": "LTHR carrera 184 ppm, bici 176 ppm, natación 172 ppm.",
      "why_it_matters": "Ancla la intensidad: una sesión de una hora a LTHR equivale a 100 puntos de estrés de entrenamiento.",
      "triathlon_relevance": "En un 70.3 se pedalea en torno al 80–85 % de la LTHR de bici y se corre en torno al 88–92 % de la LTHR de carrera.",
      "coach_use": "Los entrenadores derivan las zonas de la LTHR en lugar de la FC máxima porque refleja la forma física, no la genética.",
      "how_it_is_calculated": "FC media de los últimos 20 min de una contrarreloj individual de 30 min, o el valor del plan. Por defecto: reposo + 0,85 × (máx − reposo).",
      "recommended_range": "Normalmente 85–92 % de la FC máxima en deportistas entrenados.",
      "interpretation": {
        "poor": "< 80 % de la FC máxima: desarrollo aeróbico bajo.",
        "average": "80–85 % de la FC máxima.",
        "good": "85–90 % de la FC máxima.",
        "excellent": "> 90 % de la FC máxima: umbral bien desarrollado."
      },
      "tips_to_improve": [
        "Series de umbral (p. ej., 3 × 10 min a LTHR).",
        "Salidas en sweet spot.",
        "Repite el test cada 6–8 semanas y actualiza el plan."
      ]
    },
    "hrv": {
      "full_name": "Variabilidad de la frecuencia cardiaca",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "variabilidad de la frecuencia cardiaca",
        "VFC",
        "HRV",
        "estado HRV"
      ],
      "definition": "La pequeña variación en el tiempo entre latidos. Más variación en reposo suele significar que estás bien recuperado.",
      "advanced": "Normalmente se mide como RMSSD (ms) durante el sueño. Las tendencias frente a tu propia base de 7 días importan más que las cifras absolutas. El «HRV Status» de Garmin clasifica en Equilibrado / Desequilibrado / Bajo. El CSV de actividades no contiene HRV, así que este panel todavía no puede calcularla.",
      "example": "Base 75 ms; tras una mala noche baja a 52 ms → menor preparación.",
      "why_it_matters": "Detecta el estrés del entrenamiento, los viajes, la enfermedad y la vida antes de que lo sientas.",
      "triathlon_relevance": "En el afinamiento, una HRV al alza indica que estás asimilando el entrenamiento y llegando fresco al día de carrera.",
      "coach_use": "Muchos entrenadores ajustan la sesión del día (hacer / modificar / descansar) según la tendencia de la HRV.",
      "how_it_is_calculated": "Raíz cuadrada de la media de las diferencias sucesivas entre intervalos R-R durante el sueño (RMSSD).",
      "recommended_range": "Dentro de tu banda base personal.",
      "interpretation": {
        "poor": "Muy por debajo de la base durante varios días.",
        "average": "Ligeramente por debajo de la base.",
        "good": "Dentro de la base.",
        "excellent": "Base estable o al alza durante semanas."
      },
      "tips_to_improve": [
        "Prioriza el sueño y horarios regulares para acostarte.",
        "Reduce la intensidad cuando la HRV esté suprimida.",
        "Gestiona el estrés y la hidratación."
      ],
      "acronym": "VFC"
    },
    "hr_zones": {
      "full_name": "Zonas de frecuencia cardiaca",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "zonas de frecuencia cardiaca",
        "zonas de FC",
        "zonas cardiacas",
        "Z1",
        "Z2",
        "Z3",
        "Z4",
        "Z5",
        "Z1–Z2",
        "Z4–Z5"
      ],
      "definition": "Cinco bandas de intensidad basadas en la frecuencia cardiaca, desde Z1 (muy suave) hasta Z5 (máxima).",
      "advanced": "Z1 recuperación, Z2 resistencia aeróbica, Z3 tempo, Z4 umbral, Z5 VO2max. Este panel usa athlete.hr_zones del plan o, si no existe, los valores por defecto de Garmin (50/60/70/80/90 % de la FC máxima).",
      "example": "Z2 = 125–145 ppm, Z4 = 166–185 ppm.",
      "why_it_matters": "Zonas distintas entrenan sistemas distintos; mezclarlas al azar reduce las ganancias.",
      "triathlon_relevance": "El 70.3 es sobre todo una carrera de Z2–Z3; la mayor parte del entrenamiento debe ser Z1–Z2 con trabajo específico en Z4.",
      "coach_use": "Las zonas convierten un plan en instrucciones precisas («45 min Z2»).",
      "how_it_is_calculated": "Rangos fijos de ppm a partir de un test (LTHR) o del % de la FC máxima.",
      "recommended_range": "~80 % del tiempo semanal en Z1–Z2, ~20 % en Z3–Z5.",
      "interpretation": {
        "poor": "< 60 % del tiempo en Z1–Z2.",
        "average": "60–75 % en Z1–Z2.",
        "good": "75–85 % en Z1–Z2.",
        "excellent": "Reparto ~80/20 ajustado a la fase del plan."
      },
      "tips_to_improve": [
        "Fija las zonas con un test reciente.",
        "Usa alertas de zona en el reloj.",
        "Revisa cada semana los gráficos de zonas de FC."
      ]
    },
    "time_in_zone": {
      "full_name": "Tiempo en zona",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "tiempo en zona",
        "tiempo en zonas",
        "minutos por zona",
        "TiZ",
        "time in zone"
      ],
      "definition": "Cuántos minutos pasaste en cada zona de frecuencia cardiaca durante una sesión o una semana.",
      "advanced": "El CSV de Garmin no incluye tiempo por zona, así que el panel lo estima suponiendo que la FC se distribuye normalmente alrededor de la media de la sesión, con una dispersión derivada de (máx − media). Aporta las columnas «Time in Zone 1..5» para obtener valores exactos.",
      "example": "Salida de 60 min: 10 min Z1, 40 min Z2, 10 min Z3.",
      "why_it_matters": "Muestra si entrenaste el sistema energético que pretendías.",
      "triathlon_relevance": "El gran volumen en Z2 construye la resistencia necesaria para más de 5 horas; el tiempo en Z4 eleva el techo.",
      "coach_use": "Los entrenadores comparan el reparto semanal por zonas con el objetivo de la fase (p. ej., Base 85 % Z1–Z2).",
      "how_it_is_calculated": "Suma de los segundos con FC dentro de cada zona (o la estimación estadística descrita arriba).",
      "recommended_range": "Sigue el objetivo de tu fase (Base 85/10/5, Construcción 75/15/10).",
      "interpretation": {
        "poor": "La mayor parte del tiempo en Z3 sin importar el plan.",
        "average": "Reparto dentro de ±15 % del plan.",
        "good": "Dentro de ±10 % del plan.",
        "excellent": "Dentro de ±5 % del plan durante varias semanas."
      },
      "tips_to_improve": [
        "Mantén los días suaves realmente suaves.",
        "Estructura bien los días duros.",
        "Usa topes de FC en las sesiones largas."
      ],
      "acronym": "TZ"
    },
    "hr_drift": {
      "full_name": "Deriva de la frecuencia cardiaca (desacoplamiento aeróbico)",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "deriva de la frecuencia cardiaca",
        "deriva de FC",
        "deriva cardiaca",
        "desacoplamiento aeróbico",
        "desacoplamiento",
        "HR drift"
      ],
      "definition": "La subida gradual de la frecuencia cardiaca durante un esfuerzo constante aunque el ritmo o la potencia no cambien.",
      "advanced": "Desacoplamiento % = (EF primera mitad − EF segunda mitad) / EF primera mitad. < 5 % indica una buena resistencia aeróbica a esa intensidad. Requiere datos segundo a segundo; este panel sigue la tendencia relacionada de la FC de carrera a lo largo de las semanas.",
      "example": "Primera hora 140 ppm, segunda hora 150 ppm al mismo ritmo → ~7 % de deriva.",
      "why_it_matters": "Una deriva baja significa que tu sistema aeróbico puede sostener el esfuerzo, clave para pruebas largas.",
      "triathlon_relevance": "Un 70.3 dura 4,5–6 h. Una deriva baja en salidas largas predice un buen medio maratón tras la bici.",
      "coach_use": "Los entrenadores usan un desacoplamiento < 5 % en sesiones largas como señal para progresar en volumen o intensidad.",
      "how_it_is_calculated": "Compara el cociente ritmo/FC (o potencia/FC) entre la primera y la segunda mitad de una sesión constante.",
      "recommended_range": "< 5 % en sesiones largas de Z2.",
      "interpretation": {
        "poor": "> 10 %",
        "average": "5–10 %",
        "good": "3–5 %",
        "excellent": "< 3 %"
      },
      "tips_to_improve": [
        "Alarga progresivamente las salidas largas y tiradas largas en Z2.",
        "Aporta 60–90 g de hidratos por hora en sesiones largas.",
        "Entrena la hidratación y la tolerancia al calor."
      ]
    },
    "efficiency_factor": {
      "full_name": "Factor de eficiencia",
      "category": "Frecuencia cardiaca",
      "aliases": [
        "factor de eficiencia",
        "eficiencia aeróbica",
        "EF",
        "efficiency factor"
      ],
      "definition": "Cuánta velocidad obtienes por cada latido. Una EF más alta = motor aeróbico más eficiente.",
      "advanced": "EF en carrera = velocidad (m/min) ÷ FC media. EF en ciclismo = potencia normalizada ÷ FC media. Compara solo sesiones similares (terreno, calor, duración).",
      "example": "180 m/min a 150 ppm → EF 1,20. Seis semanas después, 185 m/min a 148 ppm → EF 1,25.",
      "why_it_matters": "Una EF al alza es una de las señales más claras de que el entrenamiento aeróbico funciona.",
      "triathlon_relevance": "Una EF de carrera más alta significa mantener 5:00 /km tras la bici con menor FC.",
      "coach_use": "La tendencia de la EF separa el entrenamiento productivo de la fatiga acumulada (EF bajando mientras sube la carga).",
      "how_it_is_calculated": "Velocidad en m/min ÷ FC media, para carreras de ≥ 8 min.",
      "recommended_range": "Personal: vigila la tendencia (+1–3 % al mes en fase base).",
      "interpretation": {
        "poor": "Bajando durante 2 semanas o más.",
        "average": "Plana.",
        "good": "Subiendo despacio.",
        "excellent": "Subiendo de forma sostenida mientras también sube la carga."
      },
      "tips_to_improve": [
        "Volumen constante en zona 2.",
        "Aceleraciones y fuerza para mejorar la economía.",
        "Evita la fatiga crónica."
      ]
    },
    "pace": {
      "full_name": "Ritmo",
      "category": "Carrera",
      "aliases": [
        "ritmo",
        "min/km",
        "/km",
        "ritmo de carrera",
        "pace"
      ],
      "definition": "Tiempo necesario para recorrer un kilómetro (carrera) o 100 metros (natación). Menos es más rápido.",
      "advanced": "El ritmo se ve afectado por el terreno, el viento, el calor y la altitud; el ritmo ajustado por pendiente (GAP) normaliza las cuestas. En natación, el ritmo por 100 m es el estándar.",
      "example": "5:00 /km = 12 km/h. 1:40 /100 m = 31:40 para 1900 m.",
      "why_it_matters": "Es la medida de velocidad más intuitiva y la base de los objetivos de carrera.",
      "triathlon_relevance": "Tu objetivo de carrera del 70.3 (1:45:30) exige una media de 5:00 /km tras la bici.",
      "coach_use": "Los entrenadores prescriben rangos de ritmo y comprueban la consistencia dentro de cada sesión y entre sesiones.",
      "how_it_is_calculated": "Tiempo en movimiento ÷ distancia.",
      "recommended_range": "Según el plan de cada sesión (p. ej., suave 5:40–6:10 /km, ritmo de carrera 4:55–5:05 /km).",
      "interpretation": {
        "poor": "Muy fuera del rango planificado.",
        "average": "Ligeramente fuera del rango.",
        "good": "Dentro del rango.",
        "excellent": "Dentro del rango con parciales estables y FC controlada."
      },
      "tips_to_improve": [
        "Usa alertas de vuelta.",
        "Practica parciales regulares.",
        "Combínalo con la FC para no perseguir el ritmo en días de calor."
      ]
    },
    "avg_pace": {
      "full_name": "Ritmo medio",
      "category": "Carrera",
      "aliases": [
        "ritmo medio",
        "ritmo promedio",
        "ritmo medio de carrera",
        "avg pace"
      ],
      "definition": "El ritmo global de toda la actividad.",
      "advanced": "En sesiones con calentamiento y series, el ritmo medio subestima la velocidad de las repeticiones; por eso el panel compara los entrenamientos usando rangos de ritmo medio de sesión y anota los objetivos de cada repetición en las notas.",
      "example": "10 km en 55 min → 5:30 /km de media.",
      "why_it_matters": "Sigue la progresión de velocidad global entre sesiones similares.",
      "triathlon_relevance": "El ritmo medio semanal de carrera solo debería acercarse a 5:00 /km en sesiones específicas de carrera; las carreras suaves siguen siendo más lentas.",
      "coach_use": "La comparación del ritmo medio semanal con el rango planificado muestra si el deportista corre demasiado rápido los días suaves.",
      "how_it_is_calculated": "Tiempo total en movimiento ÷ distancia total (ponderado por distancia entre carreras para valores semanales).",
      "recommended_range": "Dentro del rango de ritmo semanal de carrera del plan.",
      "interpretation": {
        "poor": "Carreras suaves sistemáticamente más rápidas que el plan (demasiado intensas) o mucho más lentas (fatiga).",
        "average": "Ocasionalmente fuera de rango.",
        "good": "Dentro de rango.",
        "excellent": "Dentro de rango con FC descendente a lo largo de las semanas."
      },
      "tips_to_improve": [
        "Respeta los techos de ritmo suave.",
        "Haz el trabajo de calidad solo a los ritmos prescritos."
      ],
      "acronym": "Ritmo"
    },
    "best_pace": {
      "full_name": "Mejor ritmo",
      "category": "Carrera",
      "aliases": [
        "mejor ritmo",
        "ritmo máximo",
        "velocidad máxima",
        "best pace"
      ],
      "definition": "El ritmo más rápido registrado en una actividad, normalmente durante un sprint o una bajada.",
      "advanced": "La diferencia entre ritmo medio y mejor ritmo («variabilidad de ritmo») revela aceleraciones y contenido de series.",
      "example": "Media 5:34 /km, mejor 4:43 /km → 15 % de variabilidad.",
      "why_it_matters": "Muestra si una carrera «constante» contenía realmente aceleraciones.",
      "triathlon_relevance": "Las aceleraciones el día de carrera desperdician energía; un esfuerzo fluido es más rápido a lo largo de 21,1 km.",
      "coach_use": "Se usa para comprobar que las series alcanzaron la velocidad objetivo.",
      "how_it_is_calculated": "Muestra de ritmo suavizada más rápida de la actividad.",
      "recommended_range": "Carreras constantes: dentro del 15–20 % del ritmo medio.",
      "interpretation": {
        "poor": "> 30 % más rápido que la media en una carrera suave",
        "average": "20–30 %",
        "good": "10–20 %",
        "excellent": "< 10 % en carreras constantes"
      },
      "tips_to_improve": [
        "Corre las sesiones constantes en recorridos llanos.",
        "Evita competir con semáforos y amigos en días suaves."
      ]
    },
    "cadence": {
      "full_name": "Cadencia de carrera",
      "category": "Carrera",
      "aliases": [
        "cadencia",
        "cadencia de carrera",
        "pasos por minuto",
        "spm",
        "run cadence"
      ],
      "definition": "Cuántos pasos das por minuto al correr.",
      "advanced": "Una cadencia más alta a la misma velocidad acorta el contacto con el suelo y reduce las fuerzas de frenado y el rebote vertical. Auméntala poco a poco (+3–5 %) para evitar lesiones. Bandas de Garmin: < 153 rojo, 153–163 naranja, 164–173 verde, 174–183 azul, > 183 morado.",
      "example": "170 spm ahora; objetivo 178 spm.",
      "why_it_matters": "La cadencia influye mucho en la economía de carrera y el riesgo de lesión.",
      "triathlon_relevance": "Con las piernas cansadas tras la bici la cadencia suele acortarse; una cadencia alta entrenada mantiene la técnica en la segunda mitad de la carrera del 70.3.",
      "coach_use": "Los entrenadores usan objetivos de cadencia con carreras a metrónomo y aceleraciones.",
      "how_it_is_calculated": "Pasos contados por el acelerómetro del reloj o del HRM-Pro/Running Dynamics Pod ÷ minutos.",
      "recommended_range": "170–185 spm para la mayoría de corredores entrenados (más alta a ritmos más rápidos).",
      "interpretation": {
        "poor": "< 164 spm",
        "average": "164–174 spm",
        "good": "174–183 spm",
        "excellent": "> 183 spm"
      },
      "tips_to_improve": [
        "Carreras a metrónomo a +5 spm.",
        "6–8 × 20 s de aceleraciones dos veces por semana.",
        "Series cortas en cuesta.",
        "Piensa: «pies rápidos y ligeros»."
      ]
    },
    "stride_length": {
      "full_name": "Longitud de zancada",
      "category": "Carrera",
      "aliases": [
        "longitud de zancada",
        "zancada",
        "stride length"
      ],
      "definition": "Distancia recorrida en cada paso. Velocidad = cadencia × longitud de zancada.",
      "advanced": "La longitud de zancada debe crecer por la potencia (extensión de cadera), no por llevar la pierna hacia delante (una zancada excesiva aumenta el frenado). Aumenta de forma natural con la velocidad y depende de la estatura.",
      "example": "1,06 m a 5:30 /km; objetivo 1,25 m a ritmo de carrera.",
      "why_it_matters": "Zancadas más largas y potentes a la misma cadencia significan correr más rápido.",
      "triathlon_relevance": "La fatiga tras la bici acorta la zancada; el trabajo de fuerza la protege al final de la carrera.",
      "coach_use": "Se interpreta junto con la cadencia: cadencia baja + zancada larga suele indicar zancada excesiva.",
      "how_it_is_calculated": "Velocidad (m/min) ÷ cadencia (pasos/min).",
      "recommended_range": "Personal: aumenta con la velocidad; ~1,0–1,3 m entre ritmo suave y ritmo de carrera para la mayoría de triatletas populares femeninas.",
      "interpretation": {
        "poor": "Corta y decreciente a ritmo constante (fatiga).",
        "average": "Estable.",
        "good": "Aumentando con cadencia estable.",
        "excellent": "En el objetivo o por encima, con cadencia alta."
      },
      "tips_to_improve": [
        "Sprints en cuesta y multisaltos.",
        "Fuerza de glúteos y extensores de cadera.",
        "Movilidad de flexores de cadera."
      ],
      "acronym": "Zancada"
    },
    "vertical_oscillation": {
      "full_name": "Oscilación vertical",
      "category": "Carrera",
      "aliases": [
        "oscilación vertical",
        "rebote vertical",
        "rebote",
        "vertical oscillation"
      ],
      "definition": "Cuánto rebota tu cuerpo hacia arriba y hacia abajo en cada paso, en centímetros.",
      "advanced": "La energía gastada en subir no te impulsa hacia delante. Bandas de Garmin: < 6,4 cm morado, 6,4–8,1 azul, 8,2–9,7 verde, 9,8–11,5 naranja, > 11,5 rojo. Nota: aquí «VO» NO es VO2max.",
      "example": "9,7 cm ahora; objetivo 7,5 cm.",
      "why_it_matters": "Menos rebote suele significar menos energía desperdiciada.",
      "triathlon_relevance": "A lo largo de 21,1 km, pequeños ahorros por paso suman minutos.",
      "coach_use": "Se combina con el ratio vertical para valorar la eficiencia independientemente de la estatura.",
      "how_it_is_calculated": "Medida por banda de pecho (HRM-Pro) o acelerómetro de running pod.",
      "recommended_range": "6–8 cm.",
      "interpretation": {
        "poor": "> 9,7 cm",
        "average": "8,1–9,7 cm",
        "good": "6,4–8,1 cm",
        "excellent": "< 6,4 cm"
      },
      "tips_to_improve": [
        "Aumenta ligeramente la cadencia.",
        "Ejercicios A-skips / B-skips.",
        "Estabilidad del core.",
        "Consigna: «corre hacia delante, no hacia arriba»."
      ],
      "acronym": "OV"
    },
    "vertical_ratio": {
      "full_name": "Ratio vertical",
      "category": "Carrera",
      "aliases": [
        "ratio vertical",
        "proporción vertical",
        "vertical ratio"
      ],
      "definition": "Rebote dividido por la longitud de zancada (%). Menos significa que más esfuerzo va hacia delante.",
      "advanced": "RV = VO ÷ longitud de zancada × 100. Mejor que la VO sola porque los corredores altos rebotan más de forma natural. Bandas de Garmin: < 6,1 % morado, 6,1–7,4 azul, 7,5–8,6 verde, 8,7–10,1 naranja, > 10,1 rojo.",
      "example": "9,7 cm ÷ 1,04 m = 9,3 %.",
      "why_it_matters": "Es uno de los mejores indicadores individuales de eficiencia de carrera de la dinámica de carrera de Garmin.",
      "triathlon_relevance": "Un ratio vertical más bajo ayuda a mantener el ritmo de carrera con menos energía tras 90 km de bici.",
      "coach_use": "Se sigue a lo largo de un bloque de entrenamiento para medir las ganancias de economía con ejercicios y fuerza.",
      "how_it_is_calculated": "Oscilación vertical ÷ longitud de zancada × 100.",
      "recommended_range": "6–8 %.",
      "interpretation": {
        "poor": "> 8,6 %",
        "average": "7,4–8,6 %",
        "good": "6,1–7,4 %",
        "excellent": "< 6,1 %"
      },
      "tips_to_improve": [
        "Trabajo de cadencia.",
        "Aceleraciones a ritmo de carrera con caderas fluidas.",
        "Pliometría."
      ],
      "acronym": "RV"
    },
    "gct": {
      "full_name": "Tiempo de contacto con el suelo",
      "category": "Carrera",
      "aliases": [
        "tiempo de contacto con el suelo",
        "tiempo de contacto",
        "GCT",
        "ground contact time"
      ],
      "definition": "Cuánto tiempo permanece cada pie en el suelo por paso, en milisegundos.",
      "advanced": "Un contacto más corto = carrera más elástica y reactiva. El GCT baja al aumentar la velocidad. Bandas de Garmin: < 208 ms morado, 208–240 azul, 241–272 verde, 273–305 naranja, > 305 rojo.",
      "example": "248 ms ahora; objetivo 235 ms.",
      "why_it_matters": "Un contacto largo suele indicar frenado y una devolución elástica débil.",
      "triathlon_relevance": "El GCT sube con la fatiga: mantenerlo bajo al final de la carrera del 70.3 demuestra durabilidad.",
      "coach_use": "Se usa para evaluar programas de pliometría y fuerza.",
      "how_it_is_calculated": "Medido por banda de pecho o acelerómetro del pod en cada paso.",
      "recommended_range": "200–240 ms.",
      "interpretation": {
        "poor": "> 272 ms",
        "average": "240–272 ms",
        "good": "208–240 ms",
        "excellent": "< 208 ms"
      },
      "tips_to_improve": [
        "Saltos pogo, skipping y saltos a la línea 2 veces por semana.",
        "Fuerza de gemelos y pies.",
        "Mayor cadencia."
      ]
    },
    "gct_balance": {
      "full_name": "Equilibrio del tiempo de contacto con el suelo",
      "category": "Carrera",
      "aliases": [
        "equilibrio del tiempo de contacto",
        "equilibrio GCT",
        "simetría de contacto",
        "asimetría",
        "GCT balance"
      ],
      "definition": "Cómo se reparte el tiempo de contacto con el suelo entre pierna izquierda y derecha. 50 / 50 es simetría perfecta.",
      "advanced": "Desequilibrios > 2 % suelen reflejar debilidad, rigidez o una lesión incipiente en un lado. Bandas de Garmin: 49,9–50,1 % morado, ±0,6 azul, ±1,3 verde, ±2,2 naranja, más allá rojo.",
      "example": "52,1 % izquierda / 47,9 % derecha → la pierna izquierda está más tiempo en el suelo.",
      "why_it_matters": "La asimetría puede ser una señal temprana de lesión.",
      "triathlon_relevance": "La asimetría tiende a crecer con la fatiga; una zancada equilibrada es más económica al final de la carrera.",
      "coach_use": "Un cambio brusco del equilibrio activa la revisión de molestias.",
      "how_it_is_calculated": "Tiempo de contacto izquierdo ÷ (izquierdo + derecho) × 100.",
      "recommended_range": "49–51 % izquierda.",
      "interpretation": {
        "poor": "Desviación > 2,2 %",
        "average": "1,3–2,2 %",
        "good": "0,6–1,3 %",
        "excellent": "< 0,6 %"
      },
      "tips_to_improve": [
        "Fuerza a una pierna (sentadillas búlgaras, step-ups, peso muerto rumano a una pierna).",
        "Trabajo de movilidad en el lado más rígido.",
        "Acude a un fisio si cambia de repente."
      ],
      "acronym": "Equilibrio GCT"
    },
    "running_power": {
      "full_name": "Potencia de carrera",
      "category": "Carrera",
      "aliases": [
        "potencia de carrera",
        "potencia corriendo",
        "vatios",
        "running power"
      ],
      "definition": "Una estimación de la potencia mecánica (vatios) que produces al correr.",
      "advanced": "La potencia de carrera de Garmin tiene en cuenta la pendiente y el viento (con HRM-Pro). Responde al instante, a diferencia de la FC. No aparece en esta exportación; añade la columna «Avg Power» para activarla.",
      "example": "Carrera suave 190 W; umbral 240 W.",
      "why_it_matters": "Permite un ritmo preciso en cuestas donde el ritmo engaña.",
      "triathlon_relevance": "Un ritmo limitado por potencia evita pasarte en las cuestas de un circuito de carrera 70.3 con desniveles.",
      "coach_use": "Se usa como la potencia en ciclismo: zonas a partir de la potencia crítica, series por vatios.",
      "how_it_is_calculated": "Modelo que usa velocidad, pendiente, masa corporal, viento y datos del acelerómetro.",
      "recommended_range": "Personal: fija las zonas con un test de potencia crítica.",
      "interpretation": {
        "poor": "Sin datos / grandes oscilaciones en carreras constantes",
        "average": "Consistencia básica",
        "good": "Potencia estable en cuestas",
        "excellent": "Potencia crítica al alza durante la temporada"
      },
      "tips_to_improve": [
        "Series en cuesta a potencia fija.",
        "Entrenamiento de fuerza.",
        "Haz un test de potencia crítica cada 6 semanas."
      ]
    },
    "running_economy": {
      "full_name": "Economía de carrera",
      "category": "Carrera",
      "aliases": [
        "economía de carrera",
        "puntuación de economía",
        "dinámica de carrera",
        "running economy"
      ],
      "definition": "Cuánta energía necesitas para correr a una velocidad dada. Mejor economía = mismo ritmo con menos esfuerzo.",
      "advanced": "La economía real se mide en laboratorio (ml O₂/kg/km). Este panel la aproxima con una puntuación (0–100) que combina cadencia, longitud de zancada, tiempo de contacto con el suelo, oscilación vertical, ratio vertical y equilibrio GCT frente a tus objetivos, ponderada por duración en 28 días.",
      "example": "Puntuación de economía 50 → varias métricas de dinámica están por debajo del objetivo.",
      "why_it_matters": "Dos deportistas con el mismo VO2max pueden competir muy distinto por la economía.",
      "triathlon_relevance": "La economía determina lo rápido que puedes correr con las piernas cansadas tras la bici.",
      "coach_use": "Los entrenadores combinan la dinámica de carrera con fuerza/pliometría para mejorar la economía a lo largo de la temporada.",
      "how_it_is_calculated": "Media de las puntuaciones por métrica (100 cuando está en objetivo, decreciente con la distancia al objetivo).",
      "recommended_range": "≥ 75.",
      "interpretation": {
        "poor": "< 60",
        "average": "60–75",
        "good": "75–90",
        "excellent": "> 90"
      },
      "tips_to_improve": [
        "Pliometría 2 veces por semana.",
        "Aceleraciones y ejercicios de cadencia.",
        "Fuerza pesada (sentadillas, peso muerto) en fase base."
      ],
      "acronym": "EC"
    },
    "elevation_gain": {
      "full_name": "Desnivel positivo",
      "category": "Carrera",
      "aliases": [
        "desnivel positivo",
        "desnivel",
        "ascenso",
        "desnivel acumulado",
        "elevación",
        "elevation gain"
      ],
      "definition": "Metros totales ascendidos durante una actividad.",
      "advanced": "Los altímetros barométricos derivan con el tiempo atmosférico; la altitud solo por GPS es ruidosa. Subir aumenta la carga de entrenamiento al mismo ritmo.",
      "example": "Salida larga de 82 km con 527 m de desnivel positivo.",
      "why_it_matters": "Las cuestas construyen fuerza y deben tenerse en cuenta al juzgar el ritmo.",
      "triathlon_relevance": "Ajusta el desnivel del entrenamiento al perfil del circuito de tu carrera.",
      "coach_use": "El desnivel semanal frente al plan asegura una preparación específica para el circuito.",
      "how_it_is_calculated": "Suma de todos los cambios positivos de altitud.",
      "recommended_range": "Según el plan (p. ej., 600–1400 m/semana).",
      "interpretation": {
        "poor": "< 50 % del plan",
        "average": "50–80 %",
        "good": "80–120 %",
        "excellent": "Según plan con buen ritmo en las subidas"
      },
      "tips_to_improve": [
        "Elige recorridos con cuestas para las sesiones largas.",
        "Añade series en cuesta."
      ],
      "acronym": "Desnivel"
    },
    "ftp": {
      "full_name": "Potencia umbral funcional",
      "category": "Ciclismo",
      "aliases": [
        "potencia umbral funcional",
        "umbral funcional de potencia",
        "FTP"
      ],
      "definition": "La mayor potencia media (vatios) que puedes sostener aproximadamente una hora sobre la bici.",
      "advanced": "Suele estimarse como el 95 % de un test a tope de 20 min, o mediante tests de rampa. Se expresa en W/kg para comparar. Requiere potenciómetro o rodillo inteligente: no está disponible en esta exportación.",
      "example": "FTP 200 W a 55 kg = 3,6 W/kg.",
      "why_it_matters": "Todas las zonas de ciclismo, el IF y el TSS se basan en la FTP.",
      "triathlon_relevance": "En un 70.3 se pedalea normalmente al 75–82 % de la FTP para guardar piernas para la carrera.",
      "coach_use": "Se testa cada 6–8 semanas; los objetivos de entrenamiento se actualizan tras cada test.",
      "how_it_is_calculated": "0,95 × mejor potencia media de 20 minutos (o modelo de test de rampa).",
      "recommended_range": "Triatletas populares femeninas en 70.3: ~2,8–4,0 W/kg.",
      "interpretation": {
        "poor": "< 2,5 W/kg",
        "average": "2,5–3,0 W/kg",
        "good": "3,0–3,6 W/kg",
        "excellent": "> 3,6 W/kg"
      },
      "tips_to_improve": [
        "Series en sweet spot (88–94 % FTP).",
        "Umbral 2 × 20 min.",
        "Volumen semanal constante."
      ]
    },
    "power": {
      "full_name": "Potencia",
      "category": "Ciclismo",
      "aliases": [
        "potencia",
        "potencia media",
        "vatios",
        "avg power"
      ],
      "definition": "Cuánto trabajo produces por segundo sobre la bici, medido en vatios.",
      "advanced": "La potencia es objetiva e instantánea: no le afectan la fatiga, el calor o el viento como a la FC y la velocidad.",
      "example": "Salida constante en Z2: 140 W de media.",
      "why_it_matters": "Es el estándar de oro para regular el ritmo y medir la forma en ciclismo.",
      "triathlon_relevance": "Regular la bici del 70.3 por potencia evita aceleraciones iniciales que arruinan la carrera.",
      "coach_use": "Los objetivos de series y los planes de carrera se escriben en vatios.",
      "how_it_is_calculated": "Par de torsión × cadencia de un potenciómetro de bielas/pedales/buje o rodillo inteligente.",
      "recommended_range": "Según los objetivos de cada sesión (% FTP).",
      "interpretation": {
        "poor": "Sin datos de potencia",
        "average": "Datos de potencia pero sin estructura",
        "good": "Sesiones ejecutadas a los vatios objetivo",
        "excellent": "Ejecución estable de la potencia de carrera con VI bajo"
      },
      "tips_to_improve": [
        "Consigue un potenciómetro o rodillo inteligente.",
        "Entrena con sesiones estructuradas de potencia."
      ]
    },
    "normalized_power": {
      "full_name": "Potencia normalizada",
      "category": "Ciclismo",
      "aliases": [
        "potencia normalizada",
        "NP",
        "normalized power"
      ],
      "definition": "Una potencia media ajustada que refleja lo dura que fue realmente una salida variable.",
      "advanced": "NP = raíz cuarta de la media de (potencia media móvil de 30 s)⁴. Pesa mucho las aceleraciones porque cuestan más fisiológicamente.",
      "example": "Media 160 W pero NP 185 W en una salida con cuestas.",
      "why_it_matters": "Es el coste fisiológico real de una salida.",
      "triathlon_relevance": "Tu NP en un 70.3 debería estar cerca de la potencia media (pedaleo constante).",
      "coach_use": "Se usa para calcular IF y TSS.",
      "how_it_is_calculated": "(media(rolling30s(potencia)⁴))^¼.",
      "recommended_range": "Carrera 70.3: 75–82 % de la FTP.",
      "interpretation": {
        "poor": "NP > 85 % FTP en un 70.3",
        "average": "82–85 %",
        "good": "75–82 %",
        "excellent": "Dentro del plan con VI ≤ 1,03"
      },
      "tips_to_improve": [
        "Pedalea constante: suelta un poco en los altos y empuja suave en las subidas.",
        "Practica la potencia de carrera en salidas largas."
      ]
    },
    "intensity_factor": {
      "full_name": "Factor de intensidad",
      "category": "Ciclismo",
      "aliases": [
        "factor de intensidad",
        "IF",
        "intensity factor"
      ],
      "definition": "Lo dura que fue una sesión en relación con tu umbral (1,0 = esfuerzo de umbral).",
      "advanced": "IF en ciclismo = NP ÷ FTP. Sin potencia, este panel usa el IF basado en FC = (FC media − reposo) ÷ (LTHR del deporte − reposo). Se usan valores por defecto por deporte cuando falta la FC.",
      "example": "IF 0,65 = salida suave; IF 0,95 = contrarreloj dura de 40 min.",
      "why_it_matters": "El IF clasifica la intensidad del entrenamiento e impulsa los cálculos de carga.",
      "triathlon_relevance": "Objetivo 70.3: IF bici ≈ 0,75–0,82; IF carrera ≈ 0,85–0,90.",
      "coach_use": "Se usa para comprobar que los días suaves siguen < 0,75 y que las sesiones clave alcanzan su objetivo.",
      "how_it_is_calculated": "NP ÷ FTP, o cociente de reserva de FC frente a la LTHR.",
      "recommended_range": "Suave < 0,75 · Tempo 0,80–0,90 · Umbral 0,90–1,0.",
      "interpretation": {
        "poor": "Sesiones suaves con IF > 0,85",
        "average": "Cierta deriva de intensidad",
        "good": "El IF coincide con el propósito de la sesión",
        "excellent": "IF preciso en cada sesión planificada"
      },
      "tips_to_improve": [
        "Respeta los topes de zona.",
        "Planifica la intensidad de cada sesión y cúmplela."
      ]
    },
    "tss": {
      "full_name": "Puntuación de estrés de entrenamiento",
      "category": "Ciclismo",
      "aliases": [
        "puntuación de estrés de entrenamiento",
        "estrés de entrenamiento",
        "TSS",
        "training stress score"
      ],
      "definition": "Un único número que indica cuánto estrés generó un entrenamiento en tu cuerpo, combinando duración e intensidad.",
      "advanced": "TSS = horas × IF² × 100. Una hora en umbral = 100 TSS. El TSS diario alimenta CTL (forma), ATL (fatiga) y TSB (forma del día).",
      "example": "Salida de 2 horas en Z2 con IF 0,70 → ~98 TSS.",
      "why_it_matters": "Permite sumar entrenamientos muy distintos en una misma escala.",
      "triathlon_relevance": "Una carrera 70.3 produce ~250–320 TSS; los totales semanales en fase de pico llegan a 800–1200.",
      "coach_use": "Los objetivos semanales de TSS marcan la progresión y las semanas de recuperación.",
      "how_it_is_calculated": "Horas × IF² × 100 (basado en potencia). Este panel usa la carga de entrenamiento de Garmin o el TSS cuando existen; si no, hrTSS.",
      "recommended_range": "Según la carga semanal esperada en el plan.",
      "interpretation": {
        "poor": "TSS semanal < 70 % o > 130 % del plan",
        "average": "±20 %",
        "good": "±10 %",
        "excellent": "Según plan con progresión constante"
      },
      "tips_to_improve": [
        "Aumenta la carga semanal ≤ 10 %.",
        "Programa una semana de recuperación cada 3–4 semanas."
      ]
    },
    "hrtss": {
      "full_name": "Puntuación de estrés de entrenamiento por frecuencia cardiaca",
      "category": "Ciclismo",
      "aliases": [
        "TSS por frecuencia cardiaca",
        "TSS de FC",
        "hrTSS",
        "heart rate TSS"
      ],
      "definition": "Estrés de entrenamiento estimado a partir de la frecuencia cardiaca cuando no hay datos de potencia.",
      "advanced": "hrTSS = horas × IF_FC² × 100, con IF_FC de la reserva de frecuencia cardiaca frente a la LTHR. Es menos preciso en series cortas (retraso de la FC) y con calor.",
      "example": "Carrera de 50 min a 158 ppm (LTHR 184, reposo 52) → IF 0,80 → ~54 hrTSS.",
      "why_it_matters": "Es la métrica de carga por defecto en este panel para todos los deportes.",
      "triathlon_relevance": "Permite combinar la carga de natación, ciclismo y carrera en una sola escala.",
      "coach_use": "Se usa cuando los deportistas no tienen potenciómetro.",
      "how_it_is_calculated": "Duración (h) × IF² × 100.",
      "recommended_range": "Según la carga esperada en el plan.",
      "interpretation": {
        "poor": "Falta FC → carga estimada",
        "average": "Solo FC de muñeca",
        "good": "FC con banda de pecho",
        "excellent": "Combinado con TSS basado en potencia"
      },
      "tips_to_improve": [
        "Lleva FC en todas las sesiones (incluida natación).",
        "Mantén la LTHR actualizada."
      ]
    },
    "variability_index": {
      "full_name": "Índice de variabilidad",
      "category": "Ciclismo",
      "aliases": [
        "índice de variabilidad",
        "variabilidad de potencia",
        "VI",
        "variability index"
      ],
      "definition": "Lo constante o acelerada que fue tu salida. 1,00 = perfectamente constante.",
      "advanced": "VI = NP ÷ potencia media. Los triatletas buscan ≤ 1,05 el día de carrera para ahorrar piernas.",
      "example": "NP 185 W ÷ media 170 W = 1,09 (con aceleraciones).",
      "why_it_matters": "Las aceleraciones gastan «fósforos» que necesitas para la carrera.",
      "triathlon_relevance": "Un VI ≤ 1,05 en la bici del 70.3 es uno de los mejores predictores de una buena carrera a pie.",
      "coach_use": "Se revisa tras las salidas largas para entrenar un ritmo más constante.",
      "how_it_is_calculated": "Potencia normalizada ÷ potencia media.",
      "recommended_range": "≤ 1,05 (llano), ≤ 1,08 (con cuestas).",
      "interpretation": {
        "poor": "> 1,10",
        "average": "1,06–1,10",
        "good": "1,03–1,05",
        "excellent": "≤ 1,02"
      },
      "tips_to_improve": [
        "Pedalea por potencia, no siguiendo a otros.",
        "Suaviza los esfuerzos en las subidas."
      ]
    },
    "power_zones": {
      "full_name": "Zonas de potencia",
      "category": "Ciclismo",
      "aliases": [
        "zonas de potencia",
        "zona de potencia",
        "sweet spot",
        "zona dulce",
        "power zones"
      ],
      "definition": "Bandas de intensidad de ciclismo definidas como % de la FTP.",
      "advanced": "Coggan: Z1 < 55 %, Z2 56–75 %, Z3 76–90 %, sweet spot 88–94 %, Z4 91–105 %, Z5 106–120 %, Z6+ anaeróbico.",
      "example": "FTP 200 W → Z2 112–150 W, sweet spot 176–188 W.",
      "why_it_matters": "Las zonas de potencia hacen que las sesiones de bici sean precisas y repetibles.",
      "triathlon_relevance": "La potencia de carrera del 70.3 es Z2 alta–Z3 baja (75–82 % FTP).",
      "coach_use": "Prescripción de series («3 × 15 min sweet spot»).",
      "how_it_is_calculated": "% de FTP.",
      "recommended_range": "Sigue el objetivo de la sesión.",
      "interpretation": {
        "poor": "Sin estructura",
        "average": "Aproximadas",
        "good": "Dentro de zona",
        "excellent": "Precisas y repetibles"
      },
      "tips_to_improve": [
        "Usa modo ERG en interior.",
        "Repite el test de FTP con regularidad."
      ],
      "acronym": "ZP"
    },
    "css": {
      "full_name": "Velocidad crítica de natación",
      "category": "Natación",
      "aliases": [
        "velocidad crítica de natación",
        "ritmo CSS",
        "CSS",
        "critical swim speed"
      ],
      "definition": "El ritmo más rápido por 100 m que puedes mantener de forma continua sin agotarte: tu «umbral» de natación.",
      "advanced": "CSS = (tiempo 400 m − tiempo 200 m) ÷ 2 por 100 m. Equivale aproximadamente al ritmo que puedes mantener ~30 min.",
      "example": "400 m en 6:30 y 200 m en 3:05 → CSS 1:42,5 /100 m.",
      "why_it_matters": "Todos los ritmos de entrenamiento de natación se fijan a partir de la CSS.",
      "triathlon_relevance": "En un 70.3 se nada ~3–6 s/100 m más lento que la CSS; un objetivo de 1:40 /100 m exige una CSS ≈ 1:35.",
      "coach_use": "La CSS fija los ritmos de series (p. ej., 10 × 200 m a CSS) y se retesta cada 6 semanas.",
      "how_it_is_calculated": "(T400 − T200) ÷ 2, en segundos por 100 m.",
      "recommended_range": "Según el plan (1:42 → 1:35 /100 m esta temporada).",
      "interpretation": {
        "poor": "> 2:00 /100 m",
        "average": "1:45–2:00",
        "good": "1:35–1:45",
        "excellent": "< 1:35 /100 m"
      },
      "tips_to_improve": [
        "Series de CSS 2 veces por semana.",
        "Ejercicios de técnica de agarre y posición del cuerpo.",
        "Series con pull buoy para fuerza."
      ]
    },
    "swolf": {
      "full_name": "Puntuación de golf de natación",
      "category": "Natación",
      "aliases": [
        "SWOLF",
        "golf de natación",
        "puntuación SWOLF",
        "swim golf"
      ],
      "definition": "Segundos + brazadas necesarios para un largo de piscina. Como en el golf, menos es mejor.",
      "advanced": "El SWOLF depende de la longitud de la piscina y de la estatura; compáralo solo contigo mismo en la misma piscina. Un SWOLF más bajo al mismo ritmo indica mejor eficiencia.",
      "example": "25 m en 20 s con 16 brazadas → SWOLF 36.",
      "why_it_matters": "Combina velocidad y eficiencia de brazada en un solo número.",
      "triathlon_relevance": "Nadar eficiente ahorra energía para la bici y la carrera.",
      "coach_use": "Se sigue durante los bloques de técnica para confirmar las ganancias.",
      "how_it_is_calculated": "Tiempo del largo (s) + brazadas por largo.",
      "recommended_range": "Piscina de 25 m: 30–40 para triatletas entrenados.",
      "interpretation": {
        "poor": "> 45",
        "average": "38–45",
        "good": "32–38",
        "excellent": "< 32"
      },
      "tips_to_improve": [
        "Ejercicios de catch-up y fingertip-drag.",
        "Cuenta las brazadas por largo.",
        "Mejora el deslizamiento tras el giro en la pared."
      ]
    },
    "stroke_rate": {
      "full_name": "Frecuencia de brazada",
      "category": "Natación",
      "aliases": [
        "frecuencia de brazada",
        "brazadas por minuto",
        "cadencia de natación",
        "stroke rate"
      ],
      "definition": "Cuántas brazadas das por minuto.",
      "advanced": "Velocidad = frecuencia de brazada × longitud de brazada. Los triatletas suelen beneficiarse de frecuencias algo más altas (p. ej., 30–40 spm) para aguas abiertas y con neopreno.",
      "example": "29 brazadas/min a 1:40 /100 m.",
      "why_it_matters": "Equilibrada con la longitud de brazada, determina la velocidad de natación.",
      "triathlon_relevance": "Una mayor frecuencia ayuda en aguas abiertas movidas y al nadar a rebufo.",
      "coach_use": "Series con tempo trainer para subir la frecuencia sin perder longitud.",
      "how_it_is_calculated": "Brazadas contadas por el reloj ÷ minutos.",
      "recommended_range": "28–40 brazadas/min para triatletas populares.",
      "interpretation": {
        "poor": "< 22 (planeo) o caótica",
        "average": "22–28",
        "good": "28–36",
        "excellent": "Frecuencia alta estable con buena longitud"
      },
      "tips_to_improve": [
        "Series con tempo trainer.",
        "Fase de planeo más corta.",
        "Fuerza en la tracción."
      ],
      "acronym": "FB"
    },
    "stroke_length": {
      "full_name": "Longitud de brazada (distancia por brazada)",
      "category": "Natación",
      "aliases": [
        "longitud de brazada",
        "distancia por brazada",
        "DPS",
        "stroke length"
      ],
      "definition": "Cuánto avanzas con cada brazada.",
      "advanced": "DPS = longitud de piscina ÷ brazadas por largo (sin contar el impulso en la pared). Mejora con un mejor agarre y posición del cuerpo.",
      "example": "Piscina de 25 m, 16 brazadas → ~1,4 m por brazada (tras 5 m de impulso).",
      "why_it_matters": "Brazadas más largas a la misma frecuencia = nadar más rápido.",
      "triathlon_relevance": "Un buen DPS reduce el esfuerzo en los 1,9 km de natación del 70.3.",
      "coach_use": "Series por número de brazadas («nada 100 m manteniendo ≤ 16 brazadas por largo»).",
      "how_it_is_calculated": "Distancia ÷ brazadas totales.",
      "recommended_range": "1,1–1,6 m para triatletas populares.",
      "interpretation": {
        "poor": "< 1,0 m",
        "average": "1,0–1,2 m",
        "good": "1,2–1,5 m",
        "excellent": "> 1,5 m"
      },
      "tips_to_improve": [
        "Ejercicios de agarre (sculling).",
        "Patada y core para la posición del cuerpo.",
        "Palas para fuerza."
      ]
    },
    "swim_efficiency": {
      "full_name": "Métricas de eficiencia en natación",
      "category": "Natación",
      "aliases": [
        "eficiencia en natación",
        "ritmo de natación",
        "ritmo por 100 m",
        "/100m",
        "swim efficiency"
      ],
      "definition": "La combinación de ritmo, SWOLF, frecuencia de brazada y longitud de brazada que describe cómo de económica es tu natación.",
      "advanced": "Mira el ritmo por 100 m junto con el SWOLF y la FC: más ritmo con igual o menor SWOLF y FC = ganancia de eficiencia.",
      "example": "Ritmo 1:44 → 1:39 /100 m con SWOLF 38 → 36.",
      "why_it_matters": "La natación está limitada por la técnica: las ganancias de eficiencia suelen ser más rápidas que las de forma física.",
      "triathlon_relevance": "Salir del agua fresco vale minutos en la bici y la carrera.",
      "coach_use": "Se combina con tests de CSS y análisis de vídeo.",
      "how_it_is_calculated": "Métricas de piscina de Garmin por largo/intervalo.",
      "recommended_range": "Tendencia: mejorar el ritmo con SWOLF estable.",
      "interpretation": {
        "poor": "Ritmo y SWOLF empeorando",
        "average": "Sin cambios",
        "good": "Uno mejorando",
        "excellent": "Ambos mejorando"
      },
      "tips_to_improve": [
        "Nadar técnica cada semana.",
        "Practicar aguas abiertas con avistamiento.",
        "Llevar banda de FC en la piscina."
      ],
      "acronym": "Efic. natación"
    },
    "vo2max": {
      "full_name": "Consumo máximo de oxígeno",
      "category": "Rendimiento",
      "aliases": [
        "consumo máximo de oxígeno",
        "VO2max",
        "VO2 máx",
        "VO₂max",
        "VO2máx",
        "maximal oxygen uptake"
      ],
      "definition": "La cantidad máxima de oxígeno que tu cuerpo puede usar por minuto y kilogramo. Es el tamaño de tu motor aeróbico.",
      "advanced": "Se mide en ml/kg/min. Garmin lo estima a partir de ritmo/potencia frente a FC. Este panel lo estima a partir de carreras con la ecuación de carrera ACSM (más subidas) y la relación de Swain %HRR ≈ %VO2R, suavizado con una mediana móvil de 5 carreras. La altitud, el calor y las cuestas bajan la estimación; las carreras llanas y frescas dan los mejores valores.",
      "example": "Estimado 56,9 ml/kg/min frente a objetivo del plan 46,5.",
      "why_it_matters": "Marca tu techo de rendimiento en pruebas de resistencia.",
      "triathlon_relevance": "El 70.3 se compite al ~70–80 % del VO2max; un techo más alto hace que el ritmo de carrera se sienta más fácil.",
      "coach_use": "Se sigue mensualmente; las mesetas sugieren añadir series de VO2max.",
      "how_it_is_calculated": "VO2 = 3,5 + 0,2·velocidad + 0,9·tasa de subida; VO2max = 3,5 + (VO2 − 3,5) ÷ %HRR.",
      "recommended_range": "Mujeres 20–29 años: > 42 bueno, > 47 excelente.",
      "interpretation": {
        "poor": "< 37",
        "average": "37–42",
        "good": "42–47",
        "excellent": "> 47 ml/kg/min"
      },
      "tips_to_improve": [
        "Series de VO2max (5 × 4 min en Z5).",
        "Gran volumen aeróbico.",
        "Reduce la grasa corporal de forma sensata."
      ]
    },
    "training_effect": {
      "full_name": "Efecto del entrenamiento",
      "category": "Rendimiento",
      "aliases": [
        "efecto del entrenamiento",
        "TE",
        "training effect"
      ],
      "definition": "La puntuación de 0 a 5 de Garmin sobre cuánto mejoró tu forma física un entrenamiento.",
      "advanced": "Modelo Firstbeat basado en el EPOC (consumo de oxígeno en exceso tras el ejercicio). 0–0,9 ninguno, 1–1,9 menor, 2–2,9 mantenimiento, 3–3,9 mejora, 4–4,9 mejora alta, 5 sobrecarga. Se divide en TE aeróbico y anaeróbico.",
      "example": "Carrera tempo con TE 3,6 «Mejora».",
      "why_it_matters": "Muestra rápidamente si una sesión cumplió su propósito.",
      "triathlon_relevance": "Las sesiones largas específicas de 70.3 deberían alcanzar TE aeróbico 3–4; los días suaves, 2–2,5.",
      "coach_use": "Una semana equilibrada mezcla días de TE 2 con 2–3 días de TE 3–4.",
      "how_it_is_calculated": "Modelo EPOC de Firstbeat a partir de FC y HRV durante el ejercicio.",
      "recommended_range": "Suave 2,0–2,9, clave 3,0–4,0.",
      "interpretation": {
        "poor": "Todas las sesiones < 2 o muchas ≥ 4,5",
        "average": "Mayoritariamente 2–3",
        "good": "Mezcla de 2–3 y 3–4",
        "excellent": "El TE coincide con el propósito de la sesión siempre"
      },
      "tips_to_improve": [
        "Haz que las sesiones clave tengan un propósito claro.",
        "Mantén los días de recuperación por debajo de TE 2,5."
      ]
    },
    "aerobic_te": {
      "full_name": "Efecto aeróbico del entrenamiento",
      "category": "Rendimiento",
      "aliases": [
        "efecto aeróbico",
        "TE aeróbico",
        "TE aer",
        "estímulo aeróbico",
        "aerobic TE"
      ],
      "definition": "Cuánto mejoró una sesión tu forma física aeróbica (resistencia), en una escala de 0 a 5.",
      "advanced": "Depende del EPOC acumulado; las sesiones largas o sostenidas puntúan más. Etiquetas: < 2 Recuperación, 2–2,9 Mantenimiento, 3–3,9 Mejora, 4–4,9 Mejora alta, 5 Sobrecarga.",
      "example": "Salida de 82 km: TE aeróbico 3,9.",
      "why_it_matters": "Las pruebas de resistencia son más del 95 % aeróbicas.",
      "triathlon_relevance": "El desarrollo aeróbico es la base de un 70.3.",
      "coach_use": "Comprueba que las sesiones largas producen un estímulo «Mejora» sin sobrecarga.",
      "how_it_is_calculated": "Modelo basado en EPOC de Firstbeat (exportado por Garmin).",
      "recommended_range": "Mezcla semanal: varias de 2,0–2,9 y dos o tres de 3,0–4,0.",
      "interpretation": {
        "poor": "Media < 2",
        "average": "2,0–2,5",
        "good": "2,5–3,2",
        "excellent": "3–4 sesiones clave con propósito y días suaves entre medias"
      },
      "tips_to_improve": [
        "Alarga las sesiones largas de forma gradual.",
        "Bloques de tempo constante."
      ],
      "acronym": "TE aeróbico"
    },
    "anaerobic_te": {
      "full_name": "Efecto anaeróbico del entrenamiento",
      "category": "Rendimiento",
      "aliases": [
        "efecto anaeróbico",
        "TE anaeróbico",
        "TE an",
        "anaerobic TE"
      ],
      "definition": "Cuánto mejoró una sesión tu capacidad de producir esfuerzos cortos y muy intensos (0–5).",
      "advanced": "Depende de arranques de alta intensidad por encima del umbral. No está en el CSV por defecto: activa la columna «Anaerobic TE». Sin ella, el panel usa el tiempo en Z4–Z5 como aproximación.",
      "example": "Sesión de 6 × 800 m: TE anaeróbico 2,8.",
      "why_it_matters": "La velocidad y la tolerancia al lactato ayudan en subidas, aceleraciones y cambios de ritmo finales.",
      "triathlon_relevance": "El 70.3 necesita poco trabajo anaeróbico; demasiado resta recuperación aeróbica.",
      "coach_use": "Se mantiene bajo en base y se sube brevemente en construcción.",
      "how_it_is_calculated": "Modelo de Firstbeat de arranques de alta intensidad.",
      "recommended_range": "1–2 sesiones/semana con 2–3 en fase de construcción.",
      "interpretation": {
        "poor": "Nunca > 1 en fase de construcción, o > 3 con frecuencia",
        "average": "Ocasional",
        "good": "1–2 sesiones específicas",
        "excellent": "Ajustado con precisión a la fase"
      },
      "tips_to_improve": [
        "Sprints cortos en cuesta.",
        "Series de VO2max en fase de construcción."
      ],
      "acronym": "TE anaeróbico"
    },
    "performance_condition": {
      "full_name": "Condición de rendimiento",
      "category": "Rendimiento",
      "aliases": [
        "condición de rendimiento",
        "rendimiento del día",
        "PC",
        "performance condition"
      ],
      "definition": "Una puntuación en tiempo real de −20 a +20 de cómo te estás desempeñando hoy frente a tu forma física habitual.",
      "advanced": "Garmin la calcula en los primeros 6–20 min de una carrera o salida. Este panel la estima como (factor de eficiencia de hoy ÷ tu EF mediana − 1) × 100, limitada a ±20. Los valores negativos tras semanas duras sugieren fatiga.",
      "example": "+3 = te sientes fino; −6 = cansado o día de calor.",
      "why_it_matters": "Avisa de fatiga o enfermedad antes de que caigan tus resultados.",
      "triathlon_relevance": "Una PC positiva mantenida en el afinamiento significa que estás listo para la carrera.",
      "coach_use": "Una PC repetidamente negativa activa un día de recuperación.",
      "how_it_is_calculated": "(EF_hoy ÷ EF_mediana − 1) × 100.",
      "recommended_range": "−2 a +10.",
      "interpretation": {
        "poor": "≤ −5",
        "average": "−5 a 0",
        "good": "0 a +5",
        "excellent": "> +5"
      },
      "tips_to_improve": [
        "Duerme y aliméntate bien.",
        "Evita encadenar días duros.",
        "Haz un afinamiento adecuado antes de los tests clave."
      ],
      "acronym": "CR"
    },
    "training_status": {
      "full_name": "Estado de entrenamiento",
      "category": "Rendimiento",
      "aliases": [
        "estado de entrenamiento",
        "estado de forma",
        "Productivo",
        "Sobreentrenamiento",
        "Desentrenamiento",
        "Improductivo",
        "Mantenimiento",
        "Pico",
        "training status"
      ],
      "definition": "Un resumen en una palabra de si tu entrenamiento te está poniendo más en forma, te mantiene o te está agotando.",
      "advanced": "Aquí: Desentrenamiento (sin carga o ACWR < 0,8 con CTL bajando), Sobrecarga (ACWR > 1,5), Recuperación (ACWR < 0,8), Productivo (CTL subiendo, EF estable/al alza), Improductivo (CTL subiendo, EF bajando), Pico (TSB > 5 y EF subiendo); si no, Mantenimiento.",
      "example": "«Productivo»: la forma física aumenta con la carga actual.",
      "why_it_matters": "Combina las tendencias de carga y eficiencia en un veredicto fácil de leer.",
      "triathlon_relevance": "Busca Productivo en base/construcción y Pico en la semana de carrera.",
      "coach_use": "«Improductivo» durante 7 días o más = reducir carga o revisar sueño/alimentación.",
      "how_it_is_calculated": "Reglas sobre el cambio de CTL (7 d), ACWR, TSB y tendencia de EF.",
      "recommended_range": "Productivo / Mantenimiento entrenando; Pico en carrera.",
      "interpretation": {
        "poor": "Sobrecarga, Desentrenamiento, Improductivo",
        "average": "Mantenimiento / Recuperación",
        "good": "Productivo",
        "excellent": "Pico en el momento adecuado"
      },
      "tips_to_improve": [
        "Progresa la carga de forma constante.",
        "Recupera tras picos de carga.",
        "Mantén la EF subiendo con trabajo en Z2."
      ],
      "acronym": "Estado"
    },
    "workout_intensity": {
      "full_name": "Intensidad del entrenamiento",
      "category": "Rendimiento",
      "aliases": [
        "intensidad del entrenamiento",
        "intensidad de la sesión",
        "workout intensity"
      ],
      "definition": "Una etiqueta que describe lo dura que fue la sesión: Recuperación, Resistencia, Tempo, Umbral o VO2max.",
      "advanced": "Derivada del IF: < 0,65 Recuperación, 0,65–0,80 Resistencia, 0,80–0,90 Tempo, 0,90–1,00 Umbral, ≥ 1,00 VO2max.",
      "example": "Salida de 60 min con IF 0,66 → Resistencia.",
      "why_it_matters": "Ayuda a equilibrar la semana entre suave e intenso.",
      "triathlon_relevance": "La mayor parte del entrenamiento para 70.3 es Resistencia con Tempo/Umbral específicos.",
      "coach_use": "Comprobación semanal de la mezcla de intensidades.",
      "how_it_is_calculated": "Clasificación del factor de intensidad.",
      "recommended_range": "~70–80 % de las horas en Recuperación/Resistencia.",
      "interpretation": {
        "poor": "Mayoritariamente Tempo",
        "average": "Mezcla sin plan",
        "good": "Mayoritariamente Resistencia + sesiones clave",
        "excellent": "Coincide con el plan de la fase"
      },
      "tips_to_improve": [
        "Polariza: suave de verdad, duro de verdad."
      ],
      "acronym": "Intensidad"
    },
    "training_load": {
      "full_name": "Carga de entrenamiento",
      "category": "Carga y recuperación",
      "aliases": [
        "carga de entrenamiento",
        "carga diaria",
        "carga",
        "training load"
      ],
      "definition": "Un número que indica cuánto estrés generó un entrenamiento (o una semana) en tu cuerpo.",
      "advanced": "La carga de Garmin se basa en el EPOC. Este panel usa la carga de Garmin si se exporta; si no, TSS; si no, hrTSS (horas × IF² × 100). Alimenta la carga aguda/crónica y la preparación.",
      "example": "Semana 1: 474 de carga frente a 650 planificados.",
      "why_it_matters": "Poca carga = sin progreso; demasiada y demasiado rápido = lesión/enfermedad.",
      "triathlon_relevance": "Las semanas de pico del 70.3 alcanzan ~1000–1250 de carga en este plan.",
      "coach_use": "Los objetivos de carga semanal definen la progresión y las semanas de recuperación.",
      "how_it_is_calculated": "Suma de la carga de cada actividad.",
      "recommended_range": "Dentro de ±15 % del plan.",
      "interpretation": {
        "poor": "< 70 % o > 130 % del plan",
        "average": "70–85 % o 115–130 %",
        "good": "85–115 %",
        "excellent": "Según plan con progresión constante"
      },
      "tips_to_improve": [
        "Aumenta ≤ 10 % por semana.",
        "Planifica semanas de recuperación."
      ],
      "acronym": "Carga"
    },
    "acute_load": {
      "full_name": "Carga aguda de entrenamiento (fatiga)",
      "category": "Carga y recuperación",
      "aliases": [
        "carga aguda",
        "carga aguda de entrenamiento",
        "fatiga (ATL)",
        "ATL",
        "acute load"
      ],
      "definition": "Tu estrés de entrenamiento reciente: aproximadamente los últimos 7 días. Representa la fatiga a corto plazo.",
      "advanced": "ATL = media móvil ponderada exponencialmente de la carga diaria con una constante de tiempo de 7 días. La «Acute Load» de Garmin es una suma ponderada similar de 7 días.",
      "example": "ATL 42 frente a CTL 35 → acumulas más fatiga de lo habitual.",
      "why_it_matters": "Un ATL alto en relación con el CTL significa que estás cansado.",
      "triathlon_relevance": "El ATL debe bajar en el afinamiento para competir fresco.",
      "coach_use": "Un ATL más de un 30 % por encima del CTL durante periodos largos indica sobrecarga.",
      "how_it_is_calculated": "ATL_hoy = ATL_ayer + (carga − ATL_ayer) ÷ 7.",
      "recommended_range": "Normalmente 0,8–1,3 × CTL.",
      "interpretation": {
        "poor": "> 1,5 × CTL",
        "average": "1,3–1,5 × CTL",
        "good": "0,9–1,3 × CTL",
        "excellent": "Subida controlada en construcción, bajada en afinamiento"
      },
      "tips_to_improve": [
        "Reparte la carga a lo largo de la semana.",
        "Evita días duros consecutivos."
      ]
    },
    "chronic_load": {
      "full_name": "Carga crónica de entrenamiento (forma física)",
      "category": "Carga y recuperación",
      "aliases": [
        "carga crónica",
        "carga crónica de entrenamiento",
        "forma física (CTL)",
        "CTL",
        "chronic load"
      ],
      "definition": "Tu estrés de entrenamiento a largo plazo: aproximadamente las últimas 6 semanas. Representa la forma física.",
      "advanced": "CTL = EWMA de la carga diaria con una constante de tiempo de 42 días, inicializada con la carga media diaria de los primeros 14 días de datos.",
      "example": "CTL 35 ahora; este plan apunta a ~150+ en el pico.",
      "why_it_matters": "Un CTL más alto = más entrenamiento al que tu cuerpo se ha adaptado.",
      "triathlon_relevance": "Las triatletas populares femeninas suelen competir un 70.3 con CTL 60–90 (basado en TSS).",
      "coach_use": "Una rampa de CTL de 3–7 puntos/semana es sostenible.",
      "how_it_is_calculated": "CTL_hoy = CTL_ayer + (carga − CTL_ayer) ÷ 42.",
      "recommended_range": "Rampa +3–7 por semana.",
      "interpretation": {
        "poor": "Bajando durante semanas",
        "average": "Plana",
        "good": "+3–5/semana",
        "excellent": "+5–7/semana sostenido sin lesiones"
      },
      "tips_to_improve": [
        "La constancia supera a las sesiones grandes aisladas.",
        "Evita semanas perdidas."
      ]
    },
    "tsb": {
      "full_name": "Balance de estrés de entrenamiento (forma)",
      "category": "Carga y recuperación",
      "aliases": [
        "balance de estrés de entrenamiento",
        "forma (TSB)",
        "TSB",
        "training stress balance"
      ],
      "definition": "Forma física menos fatiga. Negativo = cansado por el entrenamiento; positivo = fresco.",
      "advanced": "TSB = CTL − ATL. El entrenamiento productivo suele situarse entre −10 y −30; el día de carrera, entre +5 y +20.",
      "example": "TSB −6,5 → ligeramente fatigado, entrenamiento normal.",
      "why_it_matters": "Te dice cuándo apretar y cuándo descansar.",
      "triathlon_relevance": "El afinamiento busca subir el TSB a +10–20 el día del 70.3 manteniendo el CTL alto.",
      "coach_use": "Programa las sesiones clave cuando el TSB esté entre −10 y +5.",
      "how_it_is_calculated": "CTL − ATL.",
      "recommended_range": "Entrenando −25 a +5; carrera +5 a +20.",
      "interpretation": {
        "poor": "< −30 (fatiga profunda) o > +25 durante semanas (desentrenamiento)",
        "average": "−30 a −25 o +10 a +25",
        "good": "−25 a −15 o +5 a +10",
        "excellent": "−15 a +5 entrenando"
      },
      "tips_to_improve": [
        "Introduce días de recuperación cuando sea < −25.",
        "Haz un afinamiento de 2 semanas antes de la carrera."
      ]
    },
    "acwr": {
      "full_name": "Ratio de carga aguda:crónica",
      "category": "Carga y recuperación",
      "aliases": [
        "ratio carga aguda:crónica",
        "ratio aguda crónica",
        "ACWR",
        "workload ratio"
      ],
      "definition": "La carga de esta semana comparada con tu carga semanal habitual del último mes.",
      "advanced": "ACWR = carga de 7 días ÷ (carga de 28 días ÷ 4). Zona óptima 0,8–1,3; > 1,5 se asocia con mayor riesgo de lesión en estudios de deportes de equipo.",
      "example": "ACWR 0,73 → esta semana más ligera de lo habitual (sesiones perdidas).",
      "why_it_matters": "Los picos repentinos de carga causan la mayoría de las lesiones por sobreuso.",
      "triathlon_relevance": "Mantiene la construcción de 19 semanas progresiva en lugar de con picos.",
      "coach_use": "Limita los aumentos semanales; avisa de semanas perdidas (< 0,8).",
      "how_it_is_calculated": "Suma de los últimos 7 días ÷ (suma de los últimos 28 días ÷ 4).",
      "recommended_range": "0,8–1,3.",
      "interpretation": {
        "poor": "< 0,6 o > 1,5",
        "average": "0,6–0,8 o 1,3–1,5",
        "good": "0,8–0,9 o 1,2–1,3",
        "excellent": "0,9–1,2"
      },
      "tips_to_improve": [
        "Aumenta la carga de forma gradual.",
        "Recupera las sesiones perdidas poco a poco, no todas de golpe."
      ]
    },
    "monotony": {
      "full_name": "Monotonía del entrenamiento",
      "category": "Carga y recuperación",
      "aliases": [
        "monotonía del entrenamiento",
        "monotonía",
        "monotony"
      ],
      "definition": "Cómo de parecidas son tus cargas diarias de entrenamiento. Monotonía alta = todos los días se sienten igual.",
      "advanced": "Foster: monotonía = carga diaria media ÷ desviación estándar (7 días). Valores > 2 combinados con carga alta se relacionan con enfermedad y sobreentrenamiento.",
      "example": "Monotonía 2,3 → ningún día suave esta semana.",
      "why_it_matters": "La alternancia duro/suave permite que el cuerpo se adapte.",
      "triathlon_relevance": "Los triatletas suelen entrenar dos veces al día: los días de descanso protegen de la monotonía.",
      "coach_use": "Introduce días de recuperación cuando la monotonía > 2.",
      "how_it_is_calculated": "Media ÷ DE de las cargas diarias de los últimos 7 días.",
      "recommended_range": "< 1,5.",
      "interpretation": {
        "poor": "> 2,0",
        "average": "1,5–2,0",
        "good": "1,2–1,5",
        "excellent": "< 1,2"
      },
      "tips_to_improve": [
        "Un día completo de descanso por semana.",
        "Alterna días duros y suaves."
      ],
      "acronym": "Monotonía"
    },
    "strain": {
      "full_name": "Tensión de entrenamiento",
      "category": "Carga y recuperación",
      "aliases": [
        "tensión de entrenamiento",
        "tensión",
        "estrés semanal",
        "training strain"
      ],
      "definition": "Carga semanal multiplicada por la monotonía: una medida del estrés total sobre el cuerpo.",
      "advanced": "Tensión de Foster = carga semanal × monotonía. Los picos predicen enfermedad mejor que la carga por sí sola.",
      "example": "Carga 700 × monotonía 2,0 = tensión 1400.",
      "why_it_matters": "Una carga alta sin variación es especialmente arriesgada.",
      "triathlon_relevance": "Vigila la tensión en las semanas de pico (16–18 h).",
      "coach_use": "Se compara entre semanas para evitar saltos bruscos.",
      "how_it_is_calculated": "Carga de 7 días × monotonía.",
      "recommended_range": "Personal; evita saltos > 30 % de una semana a otra.",
      "interpretation": {
        "poor": "Pico repentino",
        "average": "Subiendo rápido",
        "good": "Estable",
        "excellent": "Progresiva con bajadas de recuperación"
      },
      "tips_to_improve": [
        "Varía la carga diaria.",
        "Mantén las semanas de recuperación."
      ],
      "acronym": "Tensión"
    },
    "recovery_time": {
      "full_name": "Tiempo de recuperación",
      "category": "Carga y recuperación",
      "aliases": [
        "tiempo de recuperación",
        "recuperación restante",
        "horas de recuperación",
        "Rec h",
        "recovery time"
      ],
      "definition": "Cuántas horas necesita tu cuerpo antes de otra sesión dura.",
      "advanced": "El valor de Garmin usa EPOC y HRV. Sin él, el panel estima max(6 × TE aeróbico^1,5, 0,4 × carga) horas (2–96 h). «Restante» = la mayor recuperación pendiente de las sesiones recientes.",
      "example": "Carrera tempo con TE 3,8 → ~44 h de recuperación.",
      "why_it_matters": "Empezar sesiones duras sin recuperar baja la calidad y aumenta el riesgo de lesión.",
      "triathlon_relevance": "Las sesiones clave del 70.3 (salida larga, tirada larga) necesitan 36–48 h antes de la siguiente sesión clave.",
      "coach_use": "Programa días suaves o natación mientras el tiempo de recuperación es alto.",
      "how_it_is_calculated": "Exportación de Garmin o la estimación anterior.",
      "recommended_range": "< 24 h antes de una sesión clave.",
      "interpretation": {
        "poor": "> 48 h antes de una sesión clave planificada",
        "average": "24–48 h",
        "good": "12–24 h",
        "excellent": "< 12 h"
      },
      "tips_to_improve": [
        "Duerme, toma proteína y recarga hidratos.",
        "Natación o pedaleo aeróbico suave en días de recuperación."
      ]
    },
    "training_volume": {
      "full_name": "Volumen de entrenamiento",
      "category": "Carga y recuperación",
      "aliases": [
        "volumen de entrenamiento",
        "tiempo de entrenamiento",
        "volumen",
        "distancia de carrera",
        "horas semanales",
        "training volume"
      ],
      "definition": "Cuánto entrenas: horas y kilómetros por semana.",
      "advanced": "Volumen e intensidad juntos forman la carga. En deportes de resistencia, el volumen aeróbico es el principal motor de mejora a largo plazo.",
      "example": "Semana 1: 11,4 h entrenadas frente a 12 h planificadas.",
      "why_it_matters": "La resistencia necesita tiempo sobre las piernas, sobre la bici y en el agua.",
      "triathlon_relevance": "La preparación para un 70.3 suele alcanzar un pico de 14–18 h/semana en triatletas populares.",
      "coach_use": "Las horas semanales frente al plan son la primera comprobación de cumplimiento.",
      "how_it_is_calculated": "Suma de duraciones/distancias de las actividades.",
      "recommended_range": "Dentro de ±10 % del plan.",
      "interpretation": {
        "poor": "< 70 % del plan",
        "average": "70–85 %",
        "good": "85–110 %",
        "excellent": "Según plan durante muchas semanas"
      },
      "tips_to_improve": [
        "Programa las sesiones como citas.",
        "En días con poco tiempo, acorta en lugar de saltarte la sesión."
      ],
      "acronym": "Volumen"
    },
    "rest_day": {
      "full_name": "Día de descanso",
      "category": "Carga y recuperación",
      "aliases": [
        "día de descanso",
        "días de descanso",
        "día de recuperación",
        "rest day"
      ],
      "definition": "Un día sin entrenamiento estructurado para que el cuerpo asimile el trabajo anterior.",
      "advanced": "La forma física mejora durante la recuperación, no durante el entrenamiento (supercompensación).",
      "example": "Lunes de descanso en este plan.",
      "why_it_matters": "Evita la monotonía y la fatiga acumulada.",
      "triathlon_relevance": "Con 12 o más sesiones por semana, un día de descanso mantiene alta la calidad.",
      "coach_use": "Al menos 1 por semana; 2 en semanas de recuperación.",
      "how_it_is_calculated": "Días sin ninguna actividad.",
      "recommended_range": "≥ 1 por semana.",
      "interpretation": {
        "poor": "0 durante 2 semanas o más",
        "average": "Ocasional",
        "good": "1 por semana",
        "excellent": "Planificado y respetado"
      },
      "tips_to_improve": [
        "Planifícalo antes de empezar la semana.",
        "Usa solo movilidad suave."
      ],
      "acronym": "Descanso"
    },
    "readiness_score": {
      "full_name": "Puntuación de preparación",
      "category": "Puntuaciones del panel",
      "aliases": [
        "puntuación de preparación",
        "preparación para entrenar",
        "nivel de preparación",
        "readiness"
      ],
      "definition": "Una puntuación de 0 a 100 que indica cómo de preparado estás para una sesión dura hoy.",
      "advanced": "Preparación = 0,35 × Recuperación + 0,25 × Forma + 0,20 × (100 − Fatiga) + 0,20 × (100 − Riesgo de sobreentrenamiento). Forma = 100 − 2,5 × |TSB − 10|.",
      "example": "73 → Moderada: entrenamiento normal, intensidad controlada.",
      "why_it_matters": "Convierte muchos números en una decisión diaria.",
      "triathlon_relevance": "Las sesiones clave del 70.3 deberían caer en días ≥ 65.",
      "coach_use": "Apoyo a la decisión de hacer / modificar / descansar.",
      "how_it_is_calculated": "Combinación ponderada anterior, calculada para cada día.",
      "recommended_range": "≥ 55 para entrenamiento normal, ≥ 75 para sesiones clave.",
      "interpretation": {
        "poor": "< 35: descanso",
        "average": "35–55: solo suave",
        "good": "55–75: entrenamiento normal",
        "excellent": "≥ 75: sesión clave"
      },
      "tips_to_improve": [
        "Duerme y aliméntate bien.",
        "Respeta los días suaves.",
        "Evita picos de carga."
      ],
      "acronym": "Preparación"
    },
    "fitness_score": {
      "full_name": "Puntuación de forma física",
      "category": "Puntuaciones del panel",
      "aliases": [
        "puntuación de forma física",
        "nivel de forma",
        "fitness score"
      ],
      "definition": "Una puntuación de 0 a 100 de tu forma física actual comparada con lo que el plan espera ahora.",
      "advanced": "Forma física = CTL ÷ (carga semanal planificada ÷ 7) × 100, usando la semana del plan actual (o la más cercana). Sin plan usa tu CTL máximo.",
      "example": "33 → el CTL es un tercio de lo que asume el plan de esta semana.",
      "why_it_matters": "Muestra si estás construyendo forma física lo bastante rápido para el día de carrera.",
      "triathlon_relevance": "Debería acercarse a 80–100 en la fase de pico.",
      "coach_use": "Valora si el plan es realista o necesita ajustes.",
      "how_it_is_calculated": "Como arriba, limitada a 0–100.",
      "recommended_range": "Subiendo en cada bloque.",
      "interpretation": {
        "poor": "< 40",
        "average": "40–60",
        "good": "60–80",
        "excellent": "> 80"
      },
      "tips_to_improve": [
        "Completa el volumen planificado con constancia."
      ],
      "acronym": "Forma"
    },
    "fatigue_score": {
      "full_name": "Puntuación de fatiga",
      "category": "Puntuaciones del panel",
      "aliases": [
        "puntuación de fatiga",
        "nivel de fatiga",
        "fatigue score"
      ],
      "definition": "Una puntuación de 0 a 100 de cuánta fatiga reciente llevas. Menos es más fresco.",
      "advanced": "Fatiga = ATL ÷ CTL × 50 (ATL = CTL → 50; ATL = 2 × CTL → 100).",
      "example": "59 → algo más de carga reciente de lo habitual.",
      "why_it_matters": "La fatiga alta baja la calidad de las sesiones y aumenta el riesgo de lesión.",
      "triathlon_relevance": "Debería bajar de ~40 en los últimos días de afinamiento.",
      "coach_use": "Equilibra bloques duros con recuperación.",
      "how_it_is_calculated": "Como arriba, limitada a 0–100.",
      "recommended_range": "40–65 entrenando.",
      "interpretation": {
        "poor": "> 80",
        "average": "60–80",
        "good": "40–60",
        "excellent": "< 40 (fresco)"
      },
      "tips_to_improve": [
        "Días de recuperación tras las sesiones clave.",
        "Semanas de recuperación cada 3–4 semanas."
      ],
      "acronym": "Fatiga"
    },
    "recovery_score": {
      "full_name": "Puntuación de recuperación",
      "category": "Puntuaciones del panel",
      "aliases": [
        "puntuación de recuperación",
        "estado de recuperación",
        "recovery score"
      ],
      "definition": "Una puntuación de 0 a 100 de cómo de recuperado estás de las sesiones recientes.",
      "advanced": "Recuperación = 0,7 × (100 − horas de recuperación restantes ÷ 72 × 100) + 0,3 × eficiencia (50 + 2,5 × condición de rendimiento reciente).",
      "example": "92 → recuperado.",
      "why_it_matters": "Las sesiones duras solo son efectivas cuando estás recuperado.",
      "triathlon_relevance": "Programa la salida larga y la tirada larga en días de recuperación alta.",
      "coach_use": "Desplaza sesiones dentro de la semana.",
      "how_it_is_calculated": "Como arriba.",
      "recommended_range": "≥ 70 antes de sesiones clave.",
      "interpretation": {
        "poor": "< 35",
        "average": "35–55",
        "good": "55–75",
        "excellent": "> 75"
      },
      "tips_to_improve": [
        "Duerme 8 h.",
        "Recarga dentro de los 30 min posteriores.",
        "Días suaves de verdad suaves."
      ],
      "acronym": "Recuperación"
    },
    "overtraining_risk": {
      "full_name": "Riesgo de sobreentrenamiento",
      "category": "Puntuaciones del panel",
      "aliases": [
        "riesgo de sobreentrenamiento",
        "riesgo de sobrecarga",
        "OT risk",
        "overtraining"
      ],
      "definition": "Una estimación de 0 a 100 del riesgo de que estés haciendo demasiado demasiado pronto. Menos es más seguro.",
      "advanced": "Riesgo = 0,40 × riesgo ACWR + 0,20 × riesgo monotonía + 0,25 × riesgo TSB + 0,15 × riesgo condición de rendimiento.",
      "example": "8 → riesgo bajo.",
      "why_it_matters": "Aviso temprano antes de lesión, enfermedad o burnout.",
      "triathlon_relevance": "Perder semanas por lesión cuesta más que cualquier ganancia de un solo entrenamiento.",
      "coach_use": "> 60 = reducir volumen un 30–40 % durante varios días.",
      "how_it_is_calculated": "Combinación ponderada anterior.",
      "recommended_range": "< 35.",
      "interpretation": {
        "poor": "> 60",
        "average": "35–60",
        "good": "20–35",
        "excellent": "< 20"
      },
      "tips_to_improve": [
        "Aumenta la carga de forma gradual.",
        "Días de descanso.",
        "Controla el sueño y el estado de ánimo."
      ],
      "acronym": "Riesgo SO"
    },
    "race_readiness": {
      "full_name": "Preparación para la carrera",
      "category": "Puntuaciones del panel",
      "aliases": [
        "preparación para la carrera",
        "listo para competir",
        "race readiness"
      ],
      "definition": "Cómo de preparado estás para competir: forma física suficiente, poca fatiga y habilidades específicas de carrera practicadas.",
      "advanced": "No hay un único número: combina la puntuación de forma física (CTL frente al plan), la forma (TSB +5 a +20), la preparación, el cumplimiento de sesiones clave y la ejecución a ritmo de carrera. El gráfico radar las muestra juntas.",
      "example": "Buena preparación: forma física 85, TSB +12, todas las sesiones largas completadas.",
      "why_it_matters": "Rendimiento en carrera = forma física − fatiga + ejecución.",
      "triathlon_relevance": "El afinamiento del 70.3 (semanas 17–19) está diseñado para maximizar la preparación para la carrera.",
      "coach_use": "Comprobación final antes de la semana de carrera.",
      "how_it_is_calculated": "Interpretación de forma física, TSB, preparación y cumplimiento.",
      "recommended_range": "Forma física > 80, TSB +5–20, preparación > 75 el día de carrera.",
      "interpretation": {
        "poor": "Forma baja o fatiga profunda",
        "average": "En forma pero cansado, o fresco pero sin forma",
        "good": "En forma y fresco",
        "excellent": "En forma, fresco y con ritmo de carrera ensayado"
      },
      "tips_to_improve": [
        "Completa las sesiones clave.",
        "Ensaya la nutrición y el ritmo de carrera.",
        "Respeta el afinamiento."
      ]
    },
    "compliance_score": {
      "full_name": "Puntuación de cumplimiento del plan",
      "category": "Puntuaciones del panel",
      "aliases": [
        "cumplimiento del plan",
        "puntuación de cumplimiento",
        "cumplimiento",
        "compliance"
      ],
      "definition": "Cómo de cerca estuvo tu entrenamiento real del plan, de 0 a 100 %.",
      "advanced": "Ponderado: volumen 20 %, distancia 15 %, carga 20 %, distribución de intensidad 15 %, ejecución de entrenamientos 15 %, objetivos de recuperación 10 %, dinámica de carrera 5 %. Cada métrica puntúa 100 dentro de ±10 % del plan.",
      "example": "61 % → varias sesiones clave perdidas y carreras demasiado intensas.",
      "why_it_matters": "Un plan solo funciona si se ejecuta.",
      "triathlon_relevance": "Las sesiones clave del 70.3 (salida larga, tirada larga, bricks) importan más.",
      "coach_use": "Se revisa semanalmente para adaptar el plan a la vida real.",
      "how_it_is_calculated": "Media ponderada de las puntuaciones de los componentes.",
      "recommended_range": "≥ 80 %.",
      "interpretation": {
        "poor": "< 60 %",
        "average": "60–75 %",
        "good": "75–90 %",
        "excellent": "> 90 %"
      },
      "tips_to_improve": [
        "Prioriza las sesiones clave.",
        "Mueve las sesiones perdidas en lugar de saltarlas.",
        "Cumple los objetivos de FC en días suaves."
      ],
      "acronym": "Cumplimiento"
    },
    "consistency": {
      "full_name": "Consistencia del entrenamiento",
      "category": "Puntuaciones del panel",
      "aliases": [
        "consistencia",
        "regularidad",
        "constancia",
        "consistency"
      ],
      "definition": "Cómo de regular entrenas: días activos en los últimos 28 días.",
      "advanced": "Consistencia = días activos en 28 ÷ 24 × 100 (6 días/semana = 100).",
      "example": "20 días activos → 83.",
      "why_it_matters": "La constancia es el mayor predictor de mejora en resistencia.",
      "triathlon_relevance": "Tres deportes exigen práctica frecuente para mantener las habilidades afiladas.",
      "coach_use": "Prefiere muchas sesiones moderadas a unas pocas grandes.",
      "how_it_is_calculated": "Como arriba.",
      "recommended_range": "≥ 80.",
      "interpretation": {
        "poor": "< 50",
        "average": "50–70",
        "good": "70–90",
        "excellent": "> 90"
      },
      "tips_to_improve": [
        "Sesiones cortas en días con poco tiempo.",
        "Rutina semanal fija."
      ],
      "acronym": "Constancia"
    },
    "brick": {
      "full_name": "Sesión brick",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "brick",
        "sesión brick",
        "entrenamiento brick",
        "carrera tras bici",
        "transición bici-carrera",
        "brick workout"
      ],
      "definition": "Dos disciplinas seguidas sin descanso, normalmente una carrera inmediatamente después de una salida en bici.",
      "advanced": "Entrena la transición neuromuscular (las piernas «de gelatina»), la nutrición y el ritmo bajo fatiga. Los bricks cortos (15–30 min) tras salidas largas valen más que los largos.",
      "example": "Salida de 100 km + 6 km a ritmo de carrera 5:00 /km.",
      "why_it_matters": "Los primeros kilómetros tras la bici se sienten muy distintos a una carrera fresca.",
      "triathlon_relevance": "Simula directamente la transición bici-carrera del 70.3 (T2).",
      "coach_use": "Semanal en fase de construcción; comprueba la disciplina de ritmo y la cadencia tras la bici.",
      "how_it_is_calculated": "Se planifica como una carrera independiente el mismo día de la salida larga.",
      "recommended_range": "1 por semana en construcción/pico; 15–40 min.",
      "interpretation": {
        "poor": "Ninguno antes de la carrera",
        "average": "Ocasional",
        "good": "Semanal en construcción",
        "excellent": "Semanal con ejecución a ritmo de carrera"
      },
      "tips_to_improve": [
        "Monta la transición en casa.",
        "Empieza la carrera con cadencia rápida.",
        "Practica la nutrición de carrera."
      ]
    },
    "race_pace": {
      "full_name": "Ritmo de carrera",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "ritmo de carrera",
        "ritmo objetivo",
        "ritmo 70.3",
        "race pace"
      ],
      "definition": "La velocidad que planeas mantener el día de carrera en cada disciplina.",
      "advanced": "Ritmos objetivo del 70.3: natación 1:40 /100 m (31:40), bici 30,9 km/h (2:55), carrera 5:00 /km (1:45:30). El trabajo a ritmo de carrera enseña ritmo y nutrición a ese esfuerzo.",
      "example": "3 × 2 km a 4:55–5:05 /km.",
      "why_it_matters": "El ritmo de carrera practicado se siente sostenible y familiar el día de carrera.",
      "triathlon_relevance": "Define todo el plan de carrera del 70.3.",
      "coach_use": "Se introduce en construcción y se ensaya en pico.",
      "how_it_is_calculated": "Tiempo objetivo ÷ distancia.",
      "recommended_range": "Sesiones a ritmo de carrera 1–2 veces/semana en construcción/pico.",
      "interpretation": {
        "poor": "No sostiene el ritmo de carrera durante 2 km",
        "average": "Aguanta 3–5 km",
        "good": "Aguanta 8 km entrenando",
        "excellent": "Mantiene el ritmo de carrera tras la bici en bricks"
      },
      "tips_to_improve": [
        "Bloques progresivos a ritmo de carrera.",
        "Bricks a ritmo de carrera.",
        "Aliméntate como el día de carrera."
      ]
    },
    "zone2": {
      "full_name": "Entrenamiento en zona 2",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "entrenamiento en zona 2",
        "zona 2",
        "Z2",
        "base aeróbica",
        "carrera suave",
        "zone 2 training"
      ],
      "definition": "Entrenamiento suave y conversacional que construye tu motor aeróbico.",
      "advanced": "Por debajo del primer umbral ventilatorio; maximiza las adaptaciones mitocondriales y capilares y la oxidación de grasas con bajo coste de recuperación.",
      "example": "Carrera de 60 min a 125–145 ppm, capaz de hablar con frases completas.",
      "why_it_matters": "Es donde se construye la mayor parte de la forma física de resistencia.",
      "triathlon_relevance": "Un 70.3 es mayoritariamente aeróbico; un gran volumen de Z2 es la base.",
      "coach_use": "~75–85 % del tiempo semanal en Z1–Z2.",
      "how_it_is_calculated": "FC dentro de los límites de la zona 2.",
      "recommended_range": "La mayoría de las sesiones de la semana.",
      "interpretation": {
        "poor": "Carreras suaves que derivan hacia Z3",
        "average": "Mayoritariamente Z2 con picos",
        "good": "Z2 disciplinada",
        "excellent": "Ritmo de Z2 mejorando con las semanas"
      },
      "tips_to_improve": [
        "Ve más despacio; camina en cuestas si hace falta.",
        "Usa topes de FC."
      ]
    },
    "threshold_training": {
      "full_name": "Entrenamiento de umbral",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "entrenamiento de umbral",
        "umbral",
        "tempo",
        "threshold training"
      ],
      "definition": "Esfuerzos duros pero controlados alrededor de la intensidad que podrías sostener aproximadamente una hora.",
      "advanced": "Sube el umbral de lactato para que el ritmo de carrera represente un % menor del máximo. Típico: 3–4 × 8–15 min a LTHR / FTP / CSS con descansos cortos.",
      "example": "4 × 1,5 km a 4:45–4:55 /km.",
      "why_it_matters": "Aumenta la velocidad que puedes sostener.",
      "triathlon_relevance": "Un umbral más alto hace que el ritmo de carrera del 70.3 se sienta más cómodo.",
      "coach_use": "1–2 sesiones/semana en fase de construcción.",
      "how_it_is_calculated": "Series en Z4 / ~95–105 % FTP / CSS.",
      "recommended_range": "1–2 por semana.",
      "interpretation": {
        "poor": "Ninguna o todos los días",
        "average": "Irregular",
        "good": "Semanal",
        "excellent": "Progresando en duración a umbral"
      },
      "tips_to_improve": [
        "Progresa la duración de las repeticiones antes que el ritmo.",
        "Recupera entre sesiones."
      ],
      "acronym": "Umbral"
    },
    "intensity_distribution": {
      "full_name": "Distribución de intensidad",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "distribución de intensidad",
        "zona gris",
        "zonas de intensidad",
        "polarizado",
        "intensity distribution"
      ],
      "definition": "Cómo se reparte tu tiempo de entrenamiento entre intensidades suaves, moderadas e intensas.",
      "advanced": "Los deportistas de élite entrenan ~80 % suave / 20 % duro. Demasiado trabajo moderado («zona gris», Z3) causa fatiga sin las mejores adaptaciones.",
      "example": "Plan 85/10/5 (Z1–2/Z3/Z4–5); real 71/22/7.",
      "why_it_matters": "La distribución correcta = más adaptación con menos fatiga.",
      "triathlon_relevance": "Fase base 85/10/5 → pico 70/20/10 en este plan.",
      "coach_use": "Comprobación semanal de zonas de FC frente a los objetivos de la fase.",
      "how_it_is_calculated": "Tiempo en zonas agrupado como Z1–Z2 / Z3 / Z4–Z5.",
      "recommended_range": "Según la fase.",
      "interpretation": {
        "poor": "< 60 % suave",
        "average": "60–75 %",
        "good": "75–85 %",
        "excellent": "Coincide con el objetivo de la fase"
      },
      "tips_to_improve": [
        "Baja el ritmo de los días suaves.",
        "Haz los días duros más duros y más cortos."
      ]
    },
    "base_phase": {
      "full_name": "Fase base",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "fase base",
        "base",
        "Base 1",
        "Base 2",
        "base phase"
      ],
      "definition": "El primer bloque de entrenamiento centrado en resistencia aeróbica, técnica y constancia.",
      "advanced": "Gran volumen en Z1–Z2 (~85 %), entrenamiento de fuerza, técnica de natación y algo de trabajo de umbral.",
      "example": "Semanas 1–6 de este plan.",
      "why_it_matters": "Una gran base aeróbica te permite asimilar entrenamientos más duros después.",
      "triathlon_relevance": "Construye la durabilidad para las más de 5 horas de un 70.3.",
      "coach_use": "Prioriza la constancia sobre la intensidad.",
      "how_it_is_calculated": "Definida en season_plan.phases.",
      "recommended_range": "6–12 semanas.",
      "interpretation": {
        "poor": "Demasiada intensidad",
        "average": "Volumen inconstante",
        "good": "Volumen constante en Z2",
        "excellent": "EF y CTL subiendo con poca fatiga"
      },
      "tips_to_improve": [
        "Prioriza la frecuencia.",
        "Fuerza 2 veces por semana."
      ]
    },
    "build_phase": {
      "full_name": "Fase de construcción",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "fase de construcción",
        "construcción",
        "Build 1",
        "Build 2",
        "build phase"
      ],
      "definition": "Bloque de entrenamiento que añade umbral e intensidad específica de carrera sobre la base.",
      "advanced": "El volumen sigue subiendo; aumentan el umbral, el sweet spot, los bricks y el trabajo a ritmo de carrera. Semana de recuperación cada 3–4 semanas.",
      "example": "Semanas 7–12.",
      "why_it_matters": "Convierte la forma aeróbica en velocidad de carrera.",
      "triathlon_relevance": "Es donde se aprende el ritmo de carrera del 70.3.",
      "coach_use": "Vigila de cerca la fatiga (ACWR, TSB).",
      "how_it_is_calculated": "Definida en season_plan.phases.",
      "recommended_range": "6–8 semanas.",
      "interpretation": {
        "poor": "Sesiones clave perdidas",
        "average": "Intensidad inconstante",
        "good": "Sesiones clave hechas",
        "excellent": "Sesiones clave hechas con buena recuperación"
      },
      "tips_to_improve": [
        "Protege las sesiones clave.",
        "Aliméntate bien para entrenar."
      ],
      "acronym": "Construcción"
    },
    "peak_phase": {
      "full_name": "Fase de pico",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "fase de pico",
        "pico",
        "peak phase"
      ],
      "definition": "El bloque más duro y específico de carrera antes del afinamiento.",
      "advanced": "Volumen más alto y simulaciones de carrera (bricks largos, series a ritmo de carrera); distribución 70/20/10.",
      "example": "Semanas 13–16 con 17–18 h.",
      "why_it_matters": "Aporta la máxima forma física específica de carrera.",
      "triathlon_relevance": "Ensayos de carrera para ritmo, nutrición y material.",
      "coach_use": "Vigila atentamente el riesgo de sobreentrenamiento.",
      "how_it_is_calculated": "Definida en season_plan.phases.",
      "recommended_range": "3–4 semanas.",
      "interpretation": {
        "poor": "Lesionado/enfermo",
        "average": "Cumplimiento parcial",
        "good": "Completada",
        "excellent": "Completada con confianza en el ritmo de carrera"
      },
      "tips_to_improve": [
        "Duerme más.",
        "Ensaya el día de carrera."
      ],
      "acronym": "Pico"
    },
    "taper_phase": {
      "full_name": "Fase de afinamiento",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "fase de afinamiento",
        "afinamiento",
        "taper",
        "descarga",
        "taper phase"
      ],
      "definition": "Las últimas semanas en las que baja el volumen de entrenamiento para llegar fresco al día de carrera.",
      "advanced": "Reduce el volumen un 40–60 % manteniendo algo de intensidad; el TSB sube a +5–20 y el CTL baja solo ligeramente.",
      "example": "Semanas 17–19: 14 → 10 → 6 h.",
      "why_it_matters": "La forma física solo se muestra cuando se elimina la fatiga.",
      "triathlon_relevance": "Un buen afinamiento puede mejorar el tiempo del 70.3 un 2–3 %.",
      "coach_use": "Mantiene esfuerzos cortos a ritmo de carrera para seguir afilado.",
      "how_it_is_calculated": "Definida en season_plan.phases.",
      "recommended_range": "1–3 semanas.",
      "interpretation": {
        "poor": "Sin afinamiento o añadiendo entrenamiento",
        "average": "Demasiado largo/corto",
        "good": "Volumen reducido, intensidad mantenida",
        "excellent": "TSB +10–20 el día de carrera con preparación alta"
      },
      "tips_to_improve": [
        "No añadas sesiones perdidas.",
        "Prioriza el sueño y los hidratos."
      ],
      "acronym": "Afinamiento"
    },
    "recovery_week": {
      "full_name": "Semana de recuperación",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "semana de recuperación",
        "semanas de recuperación",
        "descarga",
        "recovery week"
      ],
      "definition": "Una semana más ligera (aproximadamente un 30–40 % menos) cada 3–4 semanas para asimilar el entrenamiento.",
      "advanced": "Mantiene algo de intensidad; a menudo se usa para tests (CSS, FTP).",
      "example": "Semanas 4, 8 y 12 de este plan.",
      "why_it_matters": "Evita la fatiga acumulada y permite que suba la forma física.",
      "triathlon_relevance": "Mantiene sostenible la construcción de 19 semanas.",
      "coach_use": "Programa los tests al final de las semanas de recuperación.",
      "how_it_is_calculated": "recovery_week: true en weekly_progression.",
      "recommended_range": "Cada 3–4 semanas.",
      "interpretation": {
        "poor": "Saltada",
        "average": "Parcialmente más ligera",
        "good": "Respetada",
        "excellent": "Respetada con un test de forma física después"
      },
      "tips_to_improve": [
        "Resiste la tentación de añadir sesiones extra."
      ],
      "acronym": "Sem. rec."
    },
    "long_session": {
      "full_name": "Salida larga / tirada larga",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "salida larga",
        "tirada larga",
        "sesiones largas",
        "salida más larga",
        "long ride",
        "long run"
      ],
      "definition": "La salida y la carrera más largas de la semana: la columna vertebral de la resistencia.",
      "advanced": "Se alargan progresivamente (salida larga 60 → 130 km, tirada larga 10 → 21 km en este plan); mayoritariamente Z2 con bloques a ritmo de carrera en construcción.",
      "example": "Salida larga de 100 km + 6 km de brick.",
      "why_it_matters": "Construye resistencia, habilidades de nutrición y fortaleza mental.",
      "triathlon_relevance": "Prepara directamente los 90 km de bici y los 21,1 km de carrera.",
      "coach_use": "Las sesiones largas perdidas son lo primero que hay que reprogramar.",
      "how_it_is_calculated": "Mayor distancia de salida/carrera de la semana frente al plan.",
      "recommended_range": "≥ 90 % de la distancia planificada.",
      "interpretation": {
        "poor": "Perdida",
        "average": "< 90 % del plan",
        "good": "Según plan",
        "excellent": "Según plan con buena nutrición y ritmo constante"
      },
      "tips_to_improve": [
        "Programa en fin de semana.",
        "Practica 60–90 g de hidratos/h."
      ],
      "acronym": "Larga"
    },
    "key_session": {
      "full_name": "Sesión clave",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "sesión clave",
        "sesiones clave",
        "clave",
        "★",
        "key session"
      ],
      "definition": "Los entrenamientos más importantes de la semana (marcados con ★): protégelos.",
      "advanced": "Normalmente la salida larga, la tirada larga, una sesión de umbral/series y una natación de CSS.",
      "example": "Sáb salida larga, dom tirada larga, mar series de carrera.",
      "why_it_matters": "Impulsan la mayor parte de la adaptación.",
      "triathlon_relevance": "Perder sesiones clave perjudica mucho más la preparación del 70.3 que perder las suaves.",
      "coach_use": "Si falta tiempo, conserva las sesiones clave y elimina volumen suave.",
      "how_it_is_calculated": "key_session: true en planned_workouts.",
      "recommended_range": "100 % de cumplimiento.",
      "interpretation": {
        "poor": "Varias perdidas",
        "average": "Una perdida",
        "good": "Todas hechas",
        "excellent": "Todas hechas a la intensidad objetivo"
      },
      "tips_to_improve": [
        "Prográmalas primero y protégelas de la vida.",
        "Llega descansado."
      ],
      "acronym": "Clave"
    },
    "transitions": {
      "full_name": "Transiciones",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "transiciones",
        "transición",
        "T1",
        "T2",
        "transitions"
      ],
      "definition": "El cambio de natación a bici (T1) y de bici a carrera (T2).",
      "advanced": "Tiempo gratis: las transiciones practicadas ahorran 1–3 minutos en un 70.3.",
      "example": "Objetivo: 6 min de transiciones en total.",
      "why_it_matters": "Segundos ahorrados sin necesidad de forma física.",
      "triathlon_relevance": "Forma parte del objetivo de 05:18:10.",
      "coach_use": "Se ensaya en bricks y simulaciones de carrera.",
      "how_it_is_calculated": "Cronometraje de los segmentos de carrera.",
      "recommended_range": "T1 2–4 min, T2 1–2 min.",
      "interpretation": {
        "poor": "> 8 min en total",
        "average": "6–8 min",
        "good": "4–6 min",
        "excellent": "< 4 min"
      },
      "tips_to_improve": [
        "Practica quitarte el neopreno.",
        "Cordones elásticos.",
        "Visualiza la zona de transición."
      ]
    },
    "half_ironman": {
      "full_name": "Medio Ironman (IRONMAN 70.3)",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "IRONMAN 70.3",
        "medio ironman",
        "half ironman",
        "70.3"
      ],
      "definition": "Un triatlón de 1,9 km de natación, 90 km de bici y 21,1 km de carrera: 70,3 millas en total.",
      "advanced": "Ritmo: natación controlada, bici ~75–82 % FTP / Z2–Z3, carrera ~88–92 % LTHR. Nutrición: 60–90 g de hidratos/h en la bici.",
      "example": "Objetivo: 31:40 + 2:55:00 + 1:45:30 + 6 min de transiciones ≈ 5:18:10.",
      "why_it_matters": "La prueba objetivo para la que prepara cada métrica de este panel.",
      "triathlon_relevance": "—",
      "coach_use": "Plan construido hacia atrás desde la fecha de carrera (2027-02-28).",
      "how_it_is_calculated": "Suma de los tiempos parciales.",
      "recommended_range": "—",
      "interpretation": {
        "poor": "DNF / caminando en la carrera",
        "average": "Termina pero se apaga",
        "good": "Ritmo regular",
        "excellent": "Segunda mitad de carrera más rápida al ritmo objetivo"
      },
      "tips_to_improve": [
        "Sigue el plan.",
        "Ensaya la nutrición.",
        "Regula la bici de forma conservadora."
      ]
    },
    "pyramidal_training": {
      "full_name": "Entrenamiento piramidal",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "entrenamiento piramidal",
        "piramidal",
        "distribución piramidal",
        "pyramidal training"
      ],
      "definition": "Una forma de distribuir la intensidad del entrenamiento en la que la mayor parte del tiempo es suave (zona 1–2), una parte menor es moderada (zona 3) y solo un poco es intensa (zona 4–5), como una pirámide de base ancha.",
      "advanced": "Reparto típico: ~70–80 % Z1–Z2, ~15–20 % Z3, ~5–10 % Z4–Z5. Estudios de deportistas de élite de resistencia (Seiler, Stöggl y Sperlich) muestran que la mayoría entrena de forma piramidal a lo largo de la temporada, desplazándose hacia patrones más polarizados cerca de la competición.",
      "example": "Una semana de 14 horas: ~11 h suaves, ~2 h tempo/sweet spot, ~1 h de series.",
      "why_it_matters": "Permite entrenar mucho sin quemarte: el volumen suave construye el motor, el trabajo moderado hace eficiente el ritmo de carrera y pequeñas dosis de trabajo duro elevan el techo.",
      "triathlon_relevance": "Un 70.3 se compite mayoritariamente en Z2 alta / Z3. El entrenamiento piramidal entrena exactamente esa intensidad más que un modelo polarizado estricto, manteniendo la fatiga lo bastante baja para entrenar tres deportes.",
      "coach_use": "Los entrenadores fijan una distribución de zonas por fase (p. ej., Base 85/10/5 → Pico 70/20/10) y comprueban el tiempo en zona semanal frente a ella.",
      "how_it_is_calculated": "Tiempo en zonas de FC (o potencia/ritmo) agrupado como Z1–Z2 / Z3 / Z4–Z5 como porcentaje del tiempo total de entrenamiento.",
      "recommended_range": "Z1–Z2 70–80 %, Z3 15–20 %, Z4–Z5 5–10 %.",
      "interpretation": {
        "poor": "La mayor parte del tiempo en Z3 (zona gris)",
        "average": "< 70 % suave",
        "good": "Forma piramidal la mayoría de las semanas",
        "excellent": "La distribución coincide con el objetivo de cada fase"
      },
      "tips_to_improve": [
        "Mantén las sesiones suaves realmente suaves (tope de FC).",
        "Haz trabajo moderado solo en las sesiones planificadas de tempo/sweet spot.",
        "Limita las series intensas a 1–2 por semana."
      ],
      "benefits": [
        "Construye un gran motor aeróbico con bajo riesgo de lesión.",
        "Entrena exactamente la intensidad moderada del ritmo de carrera del 70.3.",
        "Permite suficiente recuperación para entrenar natación, bici y carrera en la misma semana.",
        "Sostenible durante meses sin burnout."
      ],
      "principles": [
        "La mayor parte del entrenamiento se realiza a baja intensidad.",
        "La intensidad moderada se introduce de forma estratégica.",
        "La alta intensidad se usa con moderación para maximizar la adaptación minimizando la fatiga y el riesgo de lesión."
      ],
      "acronym": "Piramidal"
    },
    "polarized_training": {
      "full_name": "Entrenamiento polarizado",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "entrenamiento polarizado",
        "polarizado",
        "distribución polarizada",
        "polarized training"
      ],
      "definition": "Entrenamiento dividido en sesiones mayoritariamente suaves y algunas muy intensas, casi nada en el medio (zona 3).",
      "advanced": "~80 % Z1–Z2, ~0–10 % Z3, ~15–20 % Z4–Z5. Eficaz para pruebas de corta a media distancia y para subir el VO2max; menos específico de carrera para triatlón de larga distancia.",
      "why_it_matters": "Muy eficaz para subir el VO2max, pero entrena poco la intensidad moderada que se usa en carreras largas.",
      "triathlon_relevance": "Útil en bloques cortos (p. ej., para impulsar el VO2max), pero los triatletas de 70.3 suelen necesitar más trabajo de Z3 a ritmo de carrera del que ofrece el entrenamiento polarizado.",
      "recommended_range": "Z1–Z2 ~80 %, Z3 < 10 %, Z4–Z5 15–20 %.",
      "acronym": "Polarizado"
    },
    "threshold_heavy_training": {
      "full_name": "Entrenamiento centrado en el umbral",
      "category": "Triatlón y entrenamiento",
      "aliases": [
        "entrenamiento centrado en umbral",
        "entrenamiento de umbral intensivo",
        "umbral excesivo",
        "threshold heavy"
      ],
      "definition": "Entrenamiento en el que una gran parte de las sesiones son «cómodamente duras» (zona 3–4).",
      "advanced": "~50 % Z1–Z2, 30–40 % Z3, 10–20 % Z4–Z5. Da ganancias rápidas al principio, pero acumula fatiga y a menudo se estanca a las 6–8 semanas.",
      "why_it_matters": "Parece productivo, pero suele llevar a mesetas, fatiga crónica y lesión: la clásica trampa de la «zona gris».",
      "triathlon_relevance": "No es sostenible junto al volumen que exige un 70.3; los días suaves dejan de ser suaves y las sesiones clave pierden calidad.",
      "recommended_range": "Evítalo como patrón por defecto.",
      "acronym": "Umbral alto"
    },
    "obj_half_marathon": {
      "full_name": "Rendimiento en medio maratón",
      "category": "Objetivos de carrera",
      "aliases": [
        "rendimiento en medio maratón",
        "medio maratón",
        "21 km",
        "half marathon performance"
      ],
      "definition": "Tu capacidad de correr 21,1 km al ritmo objetivo tras nadar y pedalear.",
      "why_it_matters": "La carrera es donde se ganan o se pierden la mayoría de los 70.3: apagarte en la segunda mitad puede costar 10–20 minutos.",
      "triathlon_relevance": "Objetivo: 1:45:30 = 5:00 /km tras la bici.",
      "tips_to_improve": [
        "Tirada larga semanal.",
        "Carreras tempo a ritmo de carrera.",
        "Carreras brick.",
        "Fuerza para durabilidad."
      ]
    },
    "obj_bike_endurance": {
      "full_name": "Resistencia en el sector de ciclismo",
      "category": "Objetivos de carrera",
      "aliases": [
        "resistencia en bici",
        "resistencia ciclismo",
        "sector de bici",
        "bike leg endurance"
      ],
      "definition": "Tu capacidad de pedalear 90 km a un esfuerzo de carrera constante y correr bien después.",
      "why_it_matters": "La bici es la parte más larga de la carrera (~55 % del tiempo total).",
      "triathlon_relevance": "Objetivo: 2:55:00 = 30,9 km/h, pedaleando al ~75–82 % de la FTP.",
      "tips_to_improve": [
        "Salidas largas progresivas.",
        "Bloques a esfuerzo de carrera.",
        "Practica la nutrición en cada salida larga."
      ]
    },
    "obj_aerobic_capacity": {
      "full_name": "Capacidad aeróbica",
      "category": "Objetivos de carrera",
      "aliases": [
        "capacidad aeróbica",
        "motor aeróbico",
        "aerobic capacity"
      ],
      "definition": "El tamaño y la eficiencia de tu motor aeróbico: cuánta energía puedes producir con oxígeno.",
      "why_it_matters": "Un 70.3 es más del 95 % aeróbico. Un motor más grande hace que cualquier ritmo de carrera se sienta más fácil.",
      "triathlon_relevance": "Se construye principalmente con volumen en zona 2 y se pule con series de VO2max.",
      "tips_to_improve": [
        "Volumen constante en zona 2.",
        "Series de VO2max ocasionales."
      ],
      "acronym": "Aeróbico"
    },
    "obj_muscular_endurance": {
      "full_name": "Resistencia muscular",
      "category": "Objetivos de carrera",
      "aliases": [
        "resistencia muscular",
        "muscular endurance"
      ],
      "definition": "La capacidad de tus músculos de seguir produciendo fuerza durante horas sin romperse.",
      "why_it_matters": "Las piernas, no los pulmones, suelen ser el limitante al final de un 70.3.",
      "triathlon_relevance": "Te permite mantener la potencia de carrera en la bici y la longitud de zancada en la última hora.",
      "tips_to_improve": [
        "Series en sweet spot y umbral.",
        "Trabajo en cuestas.",
        "Entrenamiento de fuerza 2 veces por semana."
      ],
      "acronym": "RM"
    },
    "obj_fatigue_resistance": {
      "full_name": "Resistencia a la fatiga",
      "category": "Objetivos de carrera",
      "aliases": [
        "resistencia a la fatiga",
        "durabilidad",
        "fatigue resistance"
      ],
      "definition": "Cómo de bien mantienes el ritmo, la potencia y la técnica cuando ya estás cansado.",
      "why_it_matters": "Los deportistas mejor preparados no son los más rápidos en fresco, sino los que menos se ralentizan.",
      "triathlon_relevance": "Decide cómo se siente tu carrera tras 90 km de bici.",
      "tips_to_improve": [
        "Sesiones largas.",
        "Bricks.",
        "Esfuerzos a ritmo de carrera al final de sesiones largas.",
        "Buena nutrición."
      ],
      "acronym": "Durabilidad"
    },
    "wo_easy": {
      "full_name": "Carrera aeróbica suave",
      "category": "Entrenamientos",
      "aliases": [
        "carrera suave",
        "rodaje suave",
        "carrera aeróbica",
        "easy run",
        "easy aerobic run"
      ],
      "definition": "Una carrera relajada y conversacional en zona 2, a veces terminada con aceleraciones cortas.",
      "why_it_matters": "Este entrenamiento desarrolla la resistencia aeróbica y aumenta tu capacidad de sostener esfuerzos largos con fatiga mínima.",
      "triathlon_relevance": "Construye la base aeróbica que te permite mantener 5:00 /km durante 21,1 km tras la bici.",
      "tips_to_improve": [
        "Usa un tope de FC.",
        "Corre sobre superficies blandas cuando sea posible."
      ],
      "execution": "Mantén la FC en zona 2 (puedes hablar con frases completas). Baja el ritmo en cuestas. Aceleraciones: 6 × 20 s rápidas pero relajadas con recuperación completa.",
      "acronym": "Carrera suave"
    },
    "wo_long_run": {
      "full_name": "Sesión de tirada larga",
      "category": "Entrenamientos",
      "aliases": [
        "tirada larga",
        "carrera larga",
        "long run",
        "long run session"
      ],
      "definition": "La carrera más larga de la semana, mayoritariamente en zona 2, a veces con un final a ritmo de carrera.",
      "why_it_matters": "Este entrenamiento construye la durabilidad para correr el medio maratón completo: tendones y músculos más fuertes, mejor oxidación de grasas y la confianza mental de pasar tiempo sobre las piernas.",
      "triathlon_relevance": "Te prepara para los últimos 21,1 km, el sector donde se deciden la mayoría de los 70.3.",
      "tips_to_improve": [
        "Aumenta ≤ 1–2 km por semana.",
        "Practica los geles y bebidas de carrera."
      ],
      "execution": "Empieza más despacio de lo que crees. Aliméntate cada 30–40 min en carreras de más de 75 min. Si hay final rápido planificado, mantén el ritmo objetivo (5:00 /km) solo en los últimos kilómetros.",
      "acronym": "Tirada larga"
    },
    "wo_tempo": {
      "full_name": "Carrera tempo / a ritmo de carrera",
      "category": "Entrenamientos",
      "aliases": [
        "carrera tempo",
        "ritmo de carrera",
        "tempo run",
        "race pace run"
      ],
      "definition": "Esfuerzos sostenidos a ritmo de medio maratón o cerca de él, con carrera suave antes y después.",
      "why_it_matters": "Este entrenamiento enseña a tu cuerpo y a tu mente el ritmo de carrera para que 5:00 /km se sienta controlado y familiar el día de la prueba.",
      "triathlon_relevance": "Entrena directamente el ritmo necesario para tu medio maratón de 1:45:30.",
      "tips_to_improve": [
        "Parciales regulares.",
        "Hombros relajados y cadencia rápida."
      ],
      "execution": "Calienta 15–20 min suave. Corre las repeticiones al ritmo objetivo que figura en las notas, no más rápido. Vuelve a la calma suave."
    },
    "wo_steady": {
      "full_name": "Carrera constante",
      "category": "Entrenamientos",
      "aliases": [
        "carrera constante",
        "rodaje constante",
        "steady run"
      ],
      "definition": "Una carrera continua en zona 2 alta / zona 3 baja.",
      "why_it_matters": "Este entrenamiento eleva el ritmo que puedes sostener aeróbicamente y sirve de puente entre la carrera suave y el ritmo de carrera.",
      "triathlon_relevance": "La zona 2 alta se parece a cómo debería sentirse la primera mitad de tu carrera del 70.3.",
      "execution": "Cómoda pero concentrada; la FC debe mantenerse por debajo del límite superior de la zona 3.",
      "acronym": "Constante"
    },
    "wo_threshold": {
      "full_name": "Carrera de umbral",
      "category": "Entrenamientos",
      "aliases": [
        "carrera de umbral",
        "umbral",
        "series de umbral",
        "threshold run"
      ],
      "definition": "Esfuerzos repetidos de 1,5–3 km alrededor de tu ritmo de umbral de lactato con recuperaciones cortas.",
      "why_it_matters": "Este entrenamiento sube tu umbral de lactato, de modo que el ritmo de carrera supone un porcentaje menor de tu máximo y se siente más fácil.",
      "triathlon_relevance": "Un umbral más alto es el principal motor de una carrera del 70.3 más rápida.",
      "execution": "Duro pero controlado: podrías mantenerlo ~1 hora. Mantén repeticiones regulares; para si la técnica se rompe."
    },
    "wo_intervals": {
      "full_name": "Series de VO2max",
      "category": "Entrenamientos",
      "aliases": [
        "series de VO2max",
        "series",
        "intervalos",
        "vo2max intervals",
        "interval run"
      ],
      "definition": "Repeticiones cortas y rápidas (800 m–1,2 km) a ritmo de 5K–10K con recuperaciones al trote.",
      "why_it_matters": "Este entrenamiento eleva tu VO2max, el techo de tu motor aeróbico, y mejora la economía de carrera a velocidad.",
      "triathlon_relevance": "Un techo más alto hace que el ritmo de carrera del 70.3 se sienta más fácil; se usa con moderación en un plan piramidal.",
      "execution": "Calentamiento completo. Repeticiones rápidas pero fluidas; recuperación completa al trote. Calidad antes que cantidad.",
      "acronym": "Intervalos"
    },
    "wo_brick": {
      "full_name": "Sesión brick",
      "category": "Entrenamientos",
      "aliases": [
        "sesión brick",
        "brick",
        "transición bici-carrera",
        "brick session"
      ],
      "definition": "Una carrera que empieza inmediatamente después de una salida en bici.",
      "why_it_matters": "Este entrenamiento enseña a tu cuerpo a pasar del ciclismo a la carrera de forma eficiente, una habilidad clave en triatlón.",
      "triathlon_relevance": "Simula la T2 y los primeros kilómetros de la carrera del 70.3 con las piernas pesadas.",
      "execution": "Cambia rápido. Empieza con una cadencia rápida y ligera; encuentra el ritmo objetivo tras 1–2 km. No salgas más rápido que el ritmo objetivo."
    },
    "wo_long_ride": {
      "full_name": "Salida larga de resistencia",
      "category": "Entrenamientos",
      "aliases": [
        "salida larga",
        "salida de fondo",
        "long ride",
        "long endurance ride"
      ],
      "definition": "La salida más larga de la semana, mayoritariamente en zona 2, a veces con bloques a esfuerzo de carrera.",
      "why_it_matters": "Este entrenamiento construye la resistencia para pedalear 90 km a esfuerzo de carrera y conservar piernas para correr, y es tu principal ensayo de nutrición de carrera.",
      "triathlon_relevance": "Prepara directamente el sector de bici de 2:55:00 (30,9 km/h).",
      "tips_to_improve": [
        "Monta tu bici de carrera en posición de carrera.",
        "Practica beber en posición aerodinámica."
      ],
      "execution": "Potencia/FC constantes; come 60–90 g de hidratos por hora; mantén los bloques a esfuerzo de carrera a la velocidad indicada en las notas.",
      "acronym": "Bici larga"
    },
    "wo_bike_endurance": {
      "full_name": "Salida de resistencia",
      "category": "Entrenamientos",
      "aliases": [
        "salida de resistencia",
        "salida constante",
        "bici de resistencia",
        "endurance ride"
      ],
      "definition": "Una salida constante en zona 2, a menudo en rodillo.",
      "why_it_matters": "Este entrenamiento añade volumen aeróbico de ciclismo con poca fatiga, reforzando tu resistencia específica en bici.",
      "triathlon_relevance": "El volumen en bici es la base de un buen sector de 90 km.",
      "execution": "Pedaleo fluido a 85–95 rpm; FC en zona 2. Aceleraciones de cadencia si se indican."
    },
    "wo_bike_recovery": {
      "full_name": "Pedaleo de recuperación",
      "category": "Entrenamientos",
      "aliases": [
        "pedaleo de recuperación",
        "recuperación en bici",
        "salida suave",
        "recovery spin"
      ],
      "definition": "Una salida muy suave en zona 1.",
      "why_it_matters": "Este entrenamiento aumenta el flujo sanguíneo a los músculos cansados y acelera la recuperación sin añadir fatiga.",
      "triathlon_relevance": "Te ayuda a asimilar las sesiones clave que de verdad te hacen más rápido.",
      "execution": "Realmente suave: si dudas, ve aún más suave. Desarrollo ligero, cadencia alta."
    },
    "wo_sweet_spot": {
      "full_name": "Salida sweet spot / tempo",
      "category": "Entrenamientos",
      "aliases": [
        "sweet spot",
        "zona dulce",
        "salida tempo",
        "sweet spot ride"
      ],
      "definition": "Series largas al 88–94 % de la FTP (zona 3 alta).",
      "why_it_matters": "Este entrenamiento sube tu FTP y tu resistencia muscular de forma eficiente, para que la potencia de carrera se sienta más fácil.",
      "triathlon_relevance": "La potencia de carrera del 70.3 está justo por debajo del sweet spot: estas series la hacen sostenible.",
      "execution": "Mantén un esfuerzo constante en cada bloque; recupera 3–5 min suave entre bloques."
    },
    "wo_bike_threshold": {
      "full_name": "Sesión de bici FTP / umbral",
      "category": "Entrenamientos",
      "aliases": [
        "sesión de umbral en bici",
        "series de FTP",
        "umbral en bici",
        "FTP bike session"
      ],
      "definition": "Series al 95–105 % de la FTP (zona 4).",
      "why_it_matters": "Este entrenamiento mejora tu potencia umbral funcional y te permite sostener potencias más altas durante el sector de ciclismo de tu carrera.",
      "triathlon_relevance": "Más FTP = sector de bici más rápido al mismo esfuerzo relativo, con más margen para la carrera.",
      "execution": "Calienta bien; mantén cada serie constante; recuperación completa entre series.",
      "acronym": "Sesión FTP"
    },
    "wo_swim_endurance": {
      "full_name": "Natación aeróbica de resistencia",
      "category": "Entrenamientos",
      "aliases": [
        "natación aeróbica",
        "natación de resistencia",
        "swim endurance",
        "aerobic endurance swim"
      ],
      "definition": "Natación continua o en series largas a un ritmo aeróbico cómodo.",
      "why_it_matters": "Este entrenamiento construye la resistencia específica de natación y te permite practicar una técnica eficiente a lo largo de la distancia.",
      "triathlon_relevance": "Hace que los 1,9 km de natación se sientan controlados para que salgas del agua fresco.",
      "execution": "Respiración relajada, brazadas largas, ritmo constante por 100 m.",
      "acronym": "Natación aeróbica"
    },
    "wo_css": {
      "full_name": "Series de CSS",
      "category": "Entrenamientos",
      "aliases": [
        "series CSS",
        "series de natación",
        "CSS intervals",
        "CSS interval swim"
      ],
      "definition": "Repeticiones de 100–500 m a tu velocidad crítica de natación con descansos cortos.",
      "why_it_matters": "Este entrenamiento sube tu umbral de natación para que tu ritmo de carrera de 1:40 /100 m sea más cómodo.",
      "triathlon_relevance": "La sesión más eficaz para un sector de natación del 70.3 más rápido (objetivo 31:40).",
      "execution": "Mantén el ritmo CSS en cada repetición; 10–20 s de descanso. La constancia supera a la velocidad.",
      "acronym": "Series CSS"
    },
    "wo_technique": {
      "full_name": "Natación de técnica y ejercicios",
      "category": "Entrenamientos",
      "aliases": [
        "natación de técnica",
        "ejercicios de técnica",
        "técnica de natación",
        "technique swim",
        "drill swim"
      ],
      "definition": "Una sesión de natación centrada en ejercicios, pull buoy y mecánica de brazada.",
      "why_it_matters": "Este entrenamiento mejora tu eficiencia de brazada: nadar más rápido con el mismo esfuerzo es la velocidad más barata del triatlón.",
      "triathlon_relevance": "Mejor técnica ahorra energía para la bici y la carrera.",
      "execution": "Calidad antes que velocidad: catch-up, fingertip drag, un solo brazo, sculling. Cuenta las brazadas por largo.",
      "acronym": "Técnica"
    },
    "wo_swim_race_pace": {
      "full_name": "Natación a ritmo de carrera / simulación de carrera",
      "category": "Entrenamientos",
      "aliases": [
        "natación a ritmo de carrera",
        "simulación de natación",
        "swim race pace",
        "race simulation swim"
      ],
      "definition": "Series largas o natación continua al ritmo objetivo de carrera (1:40 /100 m).",
      "why_it_matters": "Este entrenamiento te enseña a mantener el ritmo de carrera durante los 1,9 km completos y construye confianza para la salida.",
      "triathlon_relevance": "Ensaya el esfuerzo exacto de la natación del 70.3.",
      "execution": "Ritmo regular; practica el avistamiento cada 6–8 brazadas si es posible.",
      "acronym": "Natación a ritmo"
    },
    "wo_swim_recovery": {
      "full_name": "Natación de recuperación",
      "category": "Entrenamientos",
      "aliases": [
        "natación de recuperación",
        "baño suave",
        "recovery swim"
      ],
      "definition": "Natación corta y muy suave después de un día duro.",
      "why_it_matters": "Este entrenamiento suelta el cuerpo y acelera la recuperación manteniendo el tacto con el agua.",
      "triathlon_relevance": "Mantiene alta la frecuencia de natación sin añadir fatiga.",
      "execution": "Brazadas suaves y fluidas; combina con espalda."
    },
    "wo_strength": {
      "full_name": "Sesión de fuerza y movilidad",
      "category": "Entrenamientos",
      "aliases": [
        "fuerza y movilidad",
        "entrenamiento de fuerza",
        "gimnasio",
        "strength and mobility",
        "strength session"
      ],
      "definition": "Trabajo de gimnasio para caderas, glúteos, piernas, core y movilidad, incluida pliometría.",
      "why_it_matters": "Este entrenamiento hace tu cuerpo más resistente a la carga de entrenamiento y mejora la economía de carrera y la potencia en bici.",
      "triathlon_relevance": "Unas caderas y un core fuertes mantienen la técnica al final de la carrera.",
      "execution": "Técnica controlada; 2–4 series de 6–12 repeticiones; evita piernas pesadas antes de sesiones clave.",
      "acronym": "Fuerza"
    },
    "wo_test": {
      "full_name": "Test de forma física",
      "category": "Entrenamientos",
      "aliases": [
        "test de forma física",
        "test",
        "prueba de esfuerzo",
        "fitness test"
      ],
      "definition": "Un esfuerzo estandarizado a tope (p. ej., test CSS de 400 m + 200 m, test FTP de 20 min).",
      "why_it_matters": "Este entrenamiento mide tu forma física actual para que las zonas de entrenamiento y los objetivos de carrera sigan siendo precisos.",
      "triathlon_relevance": "Zonas correctas = ritmo correcto el día de carrera.",
      "execution": "Hazlo descansado (al final de una semana de recuperación); calienta a fondo; regula el esfuerzo de forma uniforme."
    },
    "wo_race_sim": {
      "full_name": "Sesión a ritmo de carrera",
      "category": "Entrenamientos",
      "aliases": [
        "sesión a ritmo de carrera",
        "simulación de carrera",
        "ensayo de carrera",
        "race pace session"
      ],
      "definition": "Una sesión que ensaya el ritmo de carrera, la estrategia de ritmo y la nutrición.",
      "why_it_matters": "Este entrenamiento construye confianza y te dice exactamente cómo se siente el ritmo de carrera tras horas de esfuerzo.",
      "triathlon_relevance": "Lo más parecido al día de carrera antes del día de carrera.",
      "execution": "Usa el material y la nutrición de carrera; mantén el ritmo planificado, no más rápido.",
      "acronym": "Sim. carrera"
    }
  },
  "charts": {
    "ch-sport": {
      "title": "Distribución por deporte",
      "represents": "Horas dedicadas a cada deporte en el periodo seleccionado.",
      "interpret": "Compara los sectores con el enfoque del plan: en un Half Ironman 70.3, la bici suele representar ~45 %, la carrera ~25–30 %, la natación ~20 %, más la fuerza.",
      "warning_signs": [
        "Un deporte ausente o con muy poca presencia.",
        "Fuerza > 25 % del tiempo a costa de la resistencia."
      ],
      "positive_indicators": [
        "Un equilibrio similar a las distancias semanales del plan."
      ],
      "actions": [
        "Reprograma primero las sesiones de natación o carrera perdidas: suelen ser el factor limitante."
      ]
    },
    "ch-weekHoursOv": {
      "title": "Horas semanales: planificado vs real",
      "represents": "Barras grises = horas planificadas; barras de color = horas reales (verde si se cumple el objetivo, amarillo/rojo si no). * = semana en curso (plan prorrateado).",
      "interpret": "Las barras reales deberían acercarse a las grises (±10 %).",
      "warning_signs": [
        "Real > 115 % del plan (sobrecarga).",
        "Real < 85 % durante 2 o más semanas (poco entrenamiento)."
      ],
      "positive_indicators": [
        "Progresión constante y semanas de recuperación más suaves."
      ],
      "actions": [
        "Adapta el plan de la próxima semana a tus circunstancias vitales en lugar de acumular sesiones."
      ]
    },
    "ch-radar": {
      "title": "Radar del perfil del atleta",
      "represents": "Siete puntuaciones de 0 a 100: Forma física, Frescura, Recuperación, Eficiencia, Constancia, Cumplimiento y Bajo riesgo de sobreentrenamiento; ahora (azul) frente a hace 7 días (discontinuo).",
      "interpret": "Una forma más amplia y redondeada indica un atleta bien equilibrado. Las hendiduras muestran el punto limitante.",
      "warning_signs": [
        "Frescura y Bajo riesgo reduciéndose a la vez.",
        "Eficiencia bajando mientras sube la Forma física."
      ],
      "positive_indicators": [
        "La forma crece semana a semana.",
        "Ningún eje por debajo de 50."
      ],
      "actions": [
        "Trabaja primero el eje más bajo."
      ]
    },
    "ch-readinessTrend": {
      "title": "Evolución de la preparación",
      "represents": "Puntuaciones diarias de Preparación, Forma física, Fatiga y Riesgo de sobreentrenamiento durante 56 días.",
      "interpret": "La Preparación baja después de los días duros y se recupera con el descanso; la Forma física debería tender a subir.",
      "warning_signs": [
        "Preparación por debajo de 35 durante varios días.",
        "Línea de riesgo por encima de 60.",
        "Fatiga subiendo durante 2 o más semanas sin un descenso de recuperación."
      ],
      "positive_indicators": [
        "Patrón en dientes de sierra de la Preparación (duro/suave).",
        "Forma física subiendo de forma constante."
      ],
      "actions": [
        "Programa las sesiones clave en los días de preparación alta; descansa cuando esté baja."
      ]
    },
    "ch-hours": {
      "title": "Duración: planificado vs real",
      "represents": "Horas semanales de entrenamiento planificadas frente a completadas.",
      "interpret": "Las barras de color muestran el cumplimiento; apunta a ±10 %.",
      "warning_signs": [
        "Incumplimiento repetido.",
        "Exceso considerable en semanas de recuperación."
      ],
      "positive_indicators": [
        "Cumplimiento constante."
      ],
      "actions": [
        "Reserva tiempo en tu calendario para las sesiones clave."
      ]
    },
    "ch-distance": {
      "title": "Distancia por deporte: planificado vs real",
      "represents": "Kilómetros apilados de natación, bici y carrera: barras claras = plan, barras sólidas = real.",
      "interpret": "El segmento sólido de cada deporte debería coincidir con el claro.",
      "warning_signs": [
        "Segmento de natación o carrera muy inferior al plan.",
        "Bici muy por encima del plan compensando carreras perdidas."
      ],
      "positive_indicators": [
        "Los tres deportes cerca del plan."
      ],
      "actions": [
        "Reequilibra la próxima semana hacia el deporte con menor cumplimiento."
      ]
    },
    "ch-loadCmp": {
      "title": "Carga de entrenamiento: planificado vs real",
      "represents": "Carga semanal de entrenamiento planificada frente a real, con el % de cumplimiento de carga como línea.",
      "interpret": "La carga combina duración e intensidad, así que puede desviarse del plan aunque las horas coincidan.",
      "warning_signs": [
        "Carga > plan con horas según plan → sesiones demasiado intensas.",
        "Línea de cumplimiento por debajo de 70."
      ],
      "positive_indicators": [
        "Carga dentro de ±15 % cada semana."
      ],
      "actions": [
        "Si la carga es demasiado alta, baja el ritmo de las sesiones suaves; si es demasiado baja, revisa las sesiones clave perdidas."
      ]
    },
    "ch-elevCmp": {
      "title": "Desnivel: planificado vs real",
      "represents": "Metros de ascenso semanales (carrera + bici + senderismo) frente al plan.",
      "interpret": "Igualar el desnivel te prepara para el perfil del recorrido.",
      "warning_signs": [
        "Entrenamiento muy llano antes de una carrera con desnivel."
      ],
      "positive_indicators": [
        "Desnivel alineado con el plan."
      ],
      "actions": [
        "Diseña las salidas largas en bici por terrenos con subidas."
      ]
    },
    "ch-paceCmp": {
      "title": "Ritmo de carrera: rango planificado vs real",
      "represents": "Barras flotantes verdes = rango de ritmo medio semanal planificado de carrera; puntos rojos = ritmo medio real ponderado por distancia. El eje está invertido (más rápido = más arriba).",
      "interpret": "Puntos dentro de las barras = intensidad correcta. Puntos por encima = se corre demasiado rápido de media.",
      "warning_signs": [
        "Puntos por encima del rango con FC alta (sesiones suaves demasiado duras).",
        "Puntos por debajo con FC alta (fatiga)."
      ],
      "positive_indicators": [
        "Puntos dentro del rango con FC bajando a lo largo de las semanas."
      ],
      "actions": [
        "Baja el ritmo de las carreras suaves; reserva la velocidad para las sesiones planificadas."
      ]
    },
    "ch-zoneCmp": {
      "title": "Zonas de FC: planificado vs real",
      "represents": "Porcentaje del tiempo de entrenamiento en Z1–Z2, Z3 y Z4–Z5: claro = plan, sólido = real.",
      "interpret": "Los colores sólidos deberían reflejar los claros (p. ej., 85/10/5 en Base).",
      "warning_signs": [
        "Segmento amarillo Z3 mucho mayor que el plan (zona gris)."
      ],
      "positive_indicators": [
        "Segmento verde Z1–Z2 alineado con el plan."
      ],
      "actions": [
        "Usa límites de FC en las sesiones suaves."
      ]
    },
    "ch-cadenceCmp": {
      "title": "Cadencia: rango planificado vs real",
      "represents": "Cadencia media de cada carrera (rojo) frente al rango planificado (banda verde).",
      "interpret": "Puntos dentro de la banda = en el objetivo.",
      "warning_signs": [
        "Sistemáticamente por debajo de la banda.",
        "Cadencia que baja en las tiradas largas (fatiga)."
      ],
      "positive_indicators": [
        "Subida gradual hasta la banda."
      ],
      "actions": [
        "Progresiones y carreras con metrónomo."
      ]
    },
    "ch-recoveryCmp": {
      "title": "Métricas de recuperación: planificado vs real",
      "represents": "Barras: horas máximas planificadas frente a media real de recuperación por sesión. Líneas: ACWR real frente al máximo del plan, y TSB.",
      "interpret": "Las barras de recuperación reales deberían mantenerse por debajo de las planificadas; el ACWR, por debajo de su línea roja discontinua.",
      "warning_signs": [
        "ACWR por encima del máximo del plan.",
        "Media de horas de recuperación por encima del plan (sesiones demasiado duras)."
      ],
      "positive_indicators": [
        "ACWR dentro del rango, TSB entre −25 y +5."
      ],
      "actions": [
        "Añade un día de descanso o reduce la intensidad la próxima semana."
      ]
    },
    "ch-workoutCmp": {
      "title": "Sesiones planificadas vs ejecución",
      "represents": "Cada sesión planificada con la métrica seleccionada: planificado (gris o rango verde) frente a real (barra de color o punto rojo).",
      "interpret": "Barras reales ausentes = sesiones perdidas. Puntos fuera de los rangos verdes = ejecución fuera de objetivo.",
      "warning_signs": [
        "Sesiones clave perdidas.",
        "FC repetidamente por encima del rango planificado."
      ],
      "positive_indicators": [
        "Real coincidente con lo planificado en las sesiones clave."
      ],
      "actions": [
        "Reprograma las sesiones clave perdidas; ajusta el ritmo la próxima vez."
      ]
    },
    "ch-load": {
      "title": "Progresión de la carga de entrenamiento",
      "represents": "Carga diaria (barras), forma física CTL (azul), fatiga ATL (naranja) y estado de forma TSB (verde discontinuo, eje derecho).",
      "interpret": "La CTL debería subir despacio; la ATL se dispara tras los días duros; el TSB es negativo entrenando y positivo antes de las carreras.",
      "warning_signs": [
        "TSB por debajo de −30.",
        "CTL bajando durante semanas.",
        "ATL muy por encima de la CTL durante mucho tiempo."
      ],
      "positive_indicators": [
        "CTL subiendo de 3 a 7 por semana.",
        "Rebotes regulares del TSB tras días de recuperación."
      ],
      "actions": [
        "Usa las semanas de recuperación para que rebote el TSB; evita parones largos que hagan caer la CTL."
      ]
    },
    "ch-acwr": {
      "title": "Ratio de carga aguda:crónica",
      "represents": "ACWR diario con líneas de referencia en 0,8, 1,3 y 1,5.",
      "interpret": "Mantente en la banda verde (0,8–1,3).",
      "warning_signs": [
        "Por encima de 1,5 (zona de riesgo de lesión).",
        "Por debajo de 0,8 durante periodos largos (pérdida de forma)."
      ],
      "positive_indicators": [
        "Línea suave dentro de la banda."
      ],
      "actions": [
        "Limita los incrementos a ~10 % por semana; vuelve de forma gradual después de días perdidos."
      ]
    },
    "ch-monotony": {
      "title": "Monotonía y tensión",
      "represents": "Tensión semanal de Foster (barras) y monotonía (línea) con una línea de aviso en 2,0.",
      "interpret": "La monotonía debería mantenerse por debajo de 2; la tensión debería subir de forma gradual.",
      "warning_signs": [
        "Monotonía por encima de 2 junto con una tensión creciente."
      ],
      "positive_indicators": [
        "Monotonía baja con tensión progresiva."
      ],
      "actions": [
        "Añade un día de descanso y haz que los días suaves sean más suaves."
      ]
    },
    "ch-te": {
      "title": "Distribución del efecto aeróbico del entrenamiento",
      "represents": "Número de sesiones en cada categoría de TE aeróbico, divididas por deporte.",
      "interpret": "Espera muchas sesiones de «Mantenimiento» y de 2 a 4 de «Mejora» por semana.",
      "warning_signs": [
        "Muchas sesiones de «Gran mejora» o «Sobreentrenamiento».",
        "Ninguna sesión de «Mejora»."
      ],
      "positive_indicators": [
        "Mayoría de Mantenimiento con sesiones semanales de Mejora."
      ],
      "actions": [
        "Haz que las sesiones clave tengan un propósito claro; mantén las demás suaves."
      ]
    },
    "ch-intensity": {
      "title": "Intensidad de las sesiones",
      "represents": "Horas por clase de intensidad (Recuperación, Resistencia, Tempo, Umbral, VO2max) derivadas del IF.",
      "interpret": "La resistencia debería dominar.",
      "warning_signs": [
        "Tempo es el sector más grande."
      ],
      "positive_indicators": [
        "Resistencia + Recuperación ≥ 70 %."
      ],
      "actions": [
        "Polariza: baja el ritmo en lo suave y estructura lo intenso."
      ]
    },
    "ch-zones": {
      "title": "Tiempo en zonas de FC",
      "represents": "Horas totales en cada zona de FC durante el periodo (estimadas cuando la exportación no incluye datos de zonas).",
      "interpret": "Z1–Z2 debería ser la mayor parte.",
      "warning_signs": [
        "Z3 mayor que Z2."
      ],
      "positive_indicators": [
        "~80 % en Z1–Z2."
      ],
      "actions": [
        "Sal a correr y a rodar en bici los días suaves con límites de FC."
      ]
    },
    "ch-zonesWeekly": {
      "title": "Distribución semanal de zonas de FC",
      "represents": "Horas por zona en cada semana (apiladas).",
      "interpret": "Muestra cómo cambia la intensidad de una semana a otra.",
      "warning_signs": [
        "Mayor proporción de Z3/Z4 durante la fase Base."
      ],
      "positive_indicators": [
        "Base estable en Z2 con sesiones de Z4 planificadas."
      ],
      "actions": [
        "Compáralo con la distribución planificada en Plan vs Real."
      ]
    },
    "ch-ef": {
      "title": "Factor de eficiencia en carrera",
      "represents": "EF (velocidad por latido) de cada carrera más una línea de tendencia.",
      "interpret": "Una tendencia al alza = mejora aeróbica.",
      "warning_signs": [
        "Tendencia a la baja mientras sube la carga de entrenamiento (fatiga)."
      ],
      "positive_indicators": [
        "Tendencia ascendente gradual."
      ],
      "actions": [
        "Si baja, añade recuperación y revisa sueño, calor y nutrición."
      ]
    },
    "ch-hrPace": {
      "title": "FC vs ritmo",
      "represents": "Cada carrera como un punto: x = ritmo (más rápido a la derecha), y = FC media. Los puntos más oscuros son más recientes.",
      "interpret": "Con el tiempo, los puntos deberían desplazarse a la derecha (más rápido) y/o hacia abajo (menos FC).",
      "warning_signs": [
        "Puntos recientes más altos (más FC) al mismo ritmo."
      ],
      "positive_indicators": [
        "Puntos recientes abajo a la derecha respecto a los antiguos."
      ],
      "actions": [
        "Sigue acumulando volumen en Zona 2."
      ]
    },
    "ch-pace": {
      "title": "Evolución del ritmo",
      "represents": "Ritmo medio (sólido), mejor ritmo (discontinuo) y FC media (azul, eje derecho) por carrera. Eje de ritmo invertido.",
      "interpret": "Ritmo más rápido con la misma FC = ganancia de forma física. Gran diferencia entre medio y mejor = cambios de ritmo o series.",
      "warning_signs": [
        "Ritmo más lento con FC más alta.",
        "Todas las carreras al mismo ritmo moderado."
      ],
      "positive_indicators": [
        "Variedad: carreras suaves lentas y sesiones clave más rápidas."
      ],
      "actions": [
        "Diferencia los días suaves de los de calidad."
      ]
    },
    "ch-pc": {
      "title": "Condición de rendimiento",
      "represents": "Condición de rendimiento por carrera (−20 a +20): verde positivo, rojo negativo.",
      "interpret": "Muestra la frescura día a día en relación con tu referencia.",
      "warning_signs": [
        "Varias barras negativas consecutivas."
      ],
      "positive_indicators": [
        "Barras mayoritariamente positivas, sobre todo después de días de recuperación."
      ],
      "actions": [
        "Después de 3 carreras negativas, tómate un día suave."
      ]
    },
    "ch-vo2": {
      "title": "Evolución del VO2max",
      "represents": "Estimaciones de VO2max por carrera (puntos), mediana móvil de 5 carreras (verde) y objetivo del plan (amarillo discontinuo).",
      "interpret": "Fíjate en la tendencia de la línea verde, no en puntos sueltos (el calor, las cuestas y la altitud generan ruido).",
      "warning_signs": [
        "Línea móvil en descenso durante 3 o más semanas."
      ],
      "positive_indicators": [
        "Línea móvil por encima del objetivo y al alza."
      ],
      "actions": [
        "Añade series de VO2max si se estanca."
      ]
    },
    "ch-dyn-avgCadence": {
      "title": "Tendencia de la cadencia",
      "represents": "Cadencia media por carrera con la línea del objetivo.",
      "interpret": "Los puntos deberían acercarse a la línea objetivo discontinua con las semanas.",
      "warning_signs": [
        "Cadencia en descenso."
      ],
      "positive_indicators": [
        "Aumento gradual hacia el objetivo."
      ],
      "actions": [
        "Metrónomo y progresiones."
      ]
    },
    "ch-dyn-strideLength": {
      "title": "Tendencia de la longitud de zancada",
      "represents": "Longitud media de zancada por carrera con el objetivo.",
      "interpret": "Debería aumentar con la forma física y la velocidad, no por sobreextender la zancada.",
      "warning_signs": [
        "Descenso al mismo ritmo."
      ],
      "positive_indicators": [
        "Aumento con cadencia estable."
      ],
      "actions": [
        "Series en cuesta y fuerza."
      ]
    },
    "ch-dyn-gct": {
      "title": "Tendencia del tiempo de contacto con el suelo",
      "represents": "GCT medio por carrera con el objetivo.",
      "interpret": "Más bajo es mejor; también baja de forma natural a ritmos más rápidos.",
      "warning_signs": [
        "GCT al alza al mismo ritmo (fatiga)."
      ],
      "positive_indicators": [
        "Descenso hacia el objetivo."
      ],
      "actions": [
        "Pliometría."
      ]
    },
    "ch-dyn-verticalOscillation": {
      "title": "Tendencia de la oscilación vertical",
      "represents": "Rebote medio por carrera con el objetivo.",
      "interpret": "Más bajo es mejor.",
      "warning_signs": [
        "Valores al alza."
      ],
      "positive_indicators": [
        "Descenso hacia el objetivo."
      ],
      "actions": [
        "Ejercicios técnicos y trabajo de cadencia."
      ]
    },
    "ch-dyn-verticalRatio": {
      "title": "Tendencia de la ratio vertical",
      "represents": "Rebote ÷ longitud de zancada por carrera con el objetivo.",
      "interpret": "Más bajo es mejor; el mejor indicador global de eficiencia de la dinámica de carrera.",
      "warning_signs": [
        "Valores al alza."
      ],
      "positive_indicators": [
        "Descenso hacia el objetivo."
      ],
      "actions": [
        "Cadencia + progresiones + pliometría."
      ]
    },
    "ch-dyn-gctBalance": {
      "title": "Tendencia del equilibrio de GCT",
      "represents": "Porcentaje de contacto con el suelo de la pierna izquierda por carrera; objetivo 50 %.",
      "interpret": "Cerca del 50 % es lo ideal.",
      "warning_signs": [
        "Cambio súbito > 1,5 %."
      ],
      "positive_indicators": [
        "Estable en 49–51 %."
      ],
      "actions": [
        "Fuerza unilateral; vigila molestias."
      ]
    },
    "ch-recTimeline": {
      "title": "Cronología de recuperación",
      "represents": "Horas de recuperación restantes al final de cada día (área azul) y carga diaria (barras).",
      "interpret": "Los picos tras sesiones duras deberían bajar antes de la siguiente sesión clave.",
      "warning_signs": [
        "El área nunca vuelve cerca de cero durante una semana."
      ],
      "positive_indicators": [
        "Retornos regulares a valores bajos."
      ],
      "actions": [
        "Coloca días suaves después de los picos."
      ]
    },
    "ch-recActivity": {
      "title": "Tiempo de recuperación por actividad",
      "represents": "Horas de recuperación estimadas (o de Garmin) generadas por cada actividad, coloreadas por deporte.",
      "interpret": "Barras altas = sesiones exigentes.",
      "warning_signs": [
        "Barras altas en días consecutivos."
      ],
      "positive_indicators": [
        "Barras altas separadas por otras cortas."
      ],
      "actions": [
        "Evita acumular sesiones de alta recuperación."
      ]
    },
    "ch-plan-weeks": {
      "title": "Vista general de la temporada",
      "represents": "Horas semanales planificadas (barras, coloreadas por fase) y carga de entrenamiento planificada (línea) para cada semana. La barra resaltada es la semana que estás explorando; haz clic en cualquier barra para abrirla.",
      "interpret": "La carga sube en bloques de 3 semanas seguidos de una semana de recuperación más ligera, alcanza su pico antes del afinamiento y luego cae bruscamente en la semana de carrera.",
      "warning_signs": [
        "Varias semanas duras seguidas sin un descenso.",
        "Saltos de carga semanal superiores a ~10–15 %."
      ],
      "positive_indicators": [
        "Progresión en dientes de sierra con semanas de recuperación regulares.",
        "Carga máxima 3–4 semanas antes de la carrera."
      ],
      "actions": [
        "Haz clic en una semana para ver por qué importa y qué sesiones incluye."
      ]
    },
    "ch-pyramid": {
      "title": "Distribución de intensidad piramidal",
      "represents": "Porcentaje del tiempo de entrenamiento en cada banda de intensidad para un modelo piramidal: una base amplia suave, una capa moderada más pequeña y un tope intenso estrecho.",
      "interpret": "Cuanto más ancha sea la barra, más tiempo de tu entrenamiento se dedica a esa intensidad.",
      "warning_signs": [
        "En tus propios datos, una capa Z3 tan ancha como Z1–Z2 significa demasiado entrenamiento en zona gris."
      ],
      "positive_indicators": [
        "Tu gráfico semanal de zonas tiene la misma forma piramidal."
      ],
      "actions": [
        "Compáralo con los gráficos de zonas de FC en las pestañas Frecuencia cardíaca y Plan vs Real."
      ]
    },
    "ch-models": {
      "title": "Modelos de entrenamiento y tu plan",
      "represents": "Distribución por zonas de los modelos piramidal, polarizado y con predominio de umbral, seguida de la distribución planificada de cada fase de tu plan.",
      "interpret": "Tus fases deberían tener forma piramidal: verde dominante, amarillo moderado, rojo pequeño. Observa cómo Z3/Z4–Z5 crecen de Base a Pico y se reducen en el afinamiento.",
      "warning_signs": [
        "Una fase con predominio de umbral."
      ],
      "positive_indicators": [
        "Cambio gradual hacia la intensidad específica de carrera y vuelta a lo suave en el afinamiento."
      ],
      "actions": [
        "Comprueba que tu distribución real sigue el plan en Plan vs Real."
      ]
    },
    "ch-week-dist": {
      "title": "Volumen semanal por deporte",
      "represents": "Horas planificadas por deporte para la semana seleccionada (según las sesiones programadas, o estimadas a partir de los km planificados cuando las sesiones aún no tienen detalle).",
      "interpret": "En un Half Ironman 70.3, la bici suele ocupar la mayor parte, luego la carrera y después la natación, más 1–2 h de gimnasio.",
      "warning_signs": [
        "Un deporte ausente durante toda la semana."
      ],
      "positive_indicators": [
        "Distribución equilibrada y acorde al objetivo de la fase."
      ],
      "actions": [
        "Si un deporte es tu punto limitante, protege primero esas sesiones."
      ]
    },
    "ch-goal-map": {
      "title": "Esta semana construye…",
      "represents": "Cuántos minutos planificados de esta semana contribuyen a cada objetivo de carrera (una sesión puede contribuir a varios).",
      "interpret": "Barras más largas = mayor énfasis esta semana. El énfasis cambia según la fase: capacidad aeróbica en Base, umbral y objetivos específicos de carrera en Construcción/Pico.",
      "warning_signs": [
        "Un objetivo que no aparece durante muchas semanas."
      ],
      "positive_indicators": [
        "Énfasis acorde al propósito de la fase."
      ],
      "actions": [
        "Haz clic en la etiqueta de un objetivo dentro de una sesión para saber cómo ayuda el día de la carrera."
      ]
    },
    "ch-journey": {
      "title": "Trayectoria de preparación",
      "represents": "Progresión planificada de la distancia de la salida larga en bici y de la tirada larga a pie (eje izquierdo) y CTL de forma física proyectada (eje derecho) semana a semana. Los puntos muestran lo que conseguiste realmente (cuando hay datos de Garmin cargados). La barra sombreada marca la semana actual.",
      "interpret": "Tu capacidad debería crecer hacia las distancias de carrera antes del afinamiento. La CTL se proyecta suponiendo que completas todas las semanas planificadas.",
      "warning_signs": [
        "Puntos reales muy por debajo de las líneas planificadas."
      ],
      "positive_indicators": [
        "Puntos reales sobre o cerca de las líneas planificadas."
      ],
      "actions": [
        "Si te quedas atrás, prioriza las sesiones largas y las sesiones clave en lugar de añadir volumen extra."
      ]
    }
  },
  "phases": {
    "base": {
      "label": "Base",
      "purpose": "Construir el motor aeróbico y la durabilidad que tu cuerpo necesita para asimilar más adelante un entrenamiento más duro.",
      "athlete_points": [
        "Construir una base aeróbica.",
        "Mejorar la resistencia.",
        "Desarrollar la constancia.",
        "Mejorar la técnica.",
        "Preparar el cuerpo para la carga futura."
      ],
      "adaptations": [
        "Más mitocondrias y capilares en los músculos que trabajan.",
        "Mejor oxidación de grasas a ritmos suaves.",
        "Corazón más fuerte: menor FC al mismo ritmo.",
        "Tendones, huesos y ligamentos se adaptan al volumen de carrera.",
        "Técnica de natación más fluida y eficiente."
      ],
      "focus": [
        "Volumen en Zona 2 en los tres deportes.",
        "Técnica de natación y series de CSS.",
        "Entrenamiento de fuerza 2 veces por semana.",
        "Progresión gradual de la salida larga en bici y la tirada larga a pie."
      ],
      "workouts": "Sesiones mayoritariamente suaves y conversacionales; una o dos sesiones controladas de tempo/umbral por semana; ejercicios técnicos y progresiones.",
      "fatigue": "Baja – moderada",
      "kpis": [
        "Horas semanales frente al plan",
        "Factor de eficiencia al alza",
        "FC en reposo estable o a la baja",
        "Z1–Z2 ≥ 80 % del tiempo",
        "Constancia ≥ 80"
      ],
      "race_connection": "Cada hora de entrenamiento suave ahora hace que las más de 5 horas del día de carrera resulten más llevaderas."
    },
    "build": {
      "label": "Construcción",
      "purpose": "Convertir la base aeróbica en forma específica de carrera: un umbral más alto, un ritmo de carrera sostenible más rápido y músculos más fuertes.",
      "athlete_points": [
        "Aumentar la forma específica de carrera.",
        "Mejorar el rendimiento en el umbral.",
        "Aumentar el ritmo de carrera sostenible.",
        "Introducir sesiones de mayor intensidad."
      ],
      "adaptations": [
        "Umbral de lactato más alto (LTHR, FTP, CSS).",
        "Mejor aclaramiento de lactato.",
        "Resistencia muscular para esfuerzos largos a potencia de carrera.",
        "Mejor tolerancia a correr después de la bici."
      ],
      "focus": [
        "Series de umbral y sweet spot.",
        "Sesiones brick semanales.",
        "Bloques a ritmo de carrera dentro de las sesiones largas.",
        "Practicar la nutrición de carrera."
      ],
      "workouts": "De dos a tres sesiones clave estructuradas por semana, salidas y carreras más largas con tramos a ritmo de carrera y un brick semanal.",
      "fatigue": "Moderada – alta",
      "kpis": [
        "FTP / CSS / ritmo de umbral mejorando",
        "Finalización de sesiones clave",
        "ACWR 0,8–1,3",
        "Forma (TSB) entre −30 y −10"
      ],
      "race_connection": "Aumenta la velocidad que puedes mantener durante 90 km de ciclismo y 21,1 km de carrera a pie."
    },
    "peak": {
      "label": "Pico",
      "purpose": "Afilar el rendimiento específico de carrera con las sesiones más grandes y parecidas a la competición de la temporada.",
      "athlete_points": [
        "Maximizar el rendimiento específico del evento.",
        "Simular las exigencias de la carrera.",
        "Refinar la estrategia de ritmo.",
        "Aumentar la confianza."
      ],
      "adaptations": [
        "Eficiencia y economía a ritmo de carrera.",
        "Tolerancia al combustible y gastrointestinal a intensidad de carrera.",
        "Confianza mental y criterio de ritmo.",
        "Forma física en su punto máximo de la temporada (CTL)."
      ],
      "focus": [
        "Simulaciones de carrera (bricks largos a ritmo objetivo).",
        "Natación en aguas abiertas.",
        "Ensayos de estrategia de ritmo.",
        "Pruebas de material y nutrición."
      ],
      "workouts": "Sesiones largas específicas de carrera, el mayor volumen semanal y pocos esfuerzos intensos pero muy específicos.",
      "fatigue": "Alta",
      "kpis": [
        "CTL en su máximo de la temporada",
        "Ritmo de carrera mantenido en los bricks",
        "Riesgo de sobreentrenamiento bajo",
        "Condición de rendimiento positiva"
      ],
      "race_connection": "Enseña a cuerpo y mente exactamente cómo se sentirá el día de la carrera."
    },
    "taper": {
      "label": "Afinamiento",
      "purpose": "Eliminar la fatiga acumulada mientras mantienes la forma física para llegar fresco y afilado el día de la carrera.",
      "athlete_points": [
        "Reducir la fatiga.",
        "Mantener la forma física.",
        "Maximizar la frescura.",
        "Llegar al día de la carrera en condiciones de rendir."
      ],
      "adaptations": [
        "Glucógeno muscular completamente restaurado.",
        "Tejido muscular dañado reparado.",
        "Mayor preparación y HRV.",
        "Forma física (CTL) mantenida mientras sube la forma (TSB)."
      ],
      "focus": [
        "Volumen reducido un 40–60 %.",
        "Esfuerzos cortos a ritmo de carrera para mantenerse afilado.",
        "Sueño, nutrición y logística de la carrera."
      ],
      "workouts": "Sesiones más cortas con breves esfuerzos a ritmo de carrera; mucho descanso.",
      "fatigue": "Baja",
      "kpis": [
        "TSB +5 a +20 el día de la carrera",
        "Preparación ≥ 75",
        "FC en reposo normal"
      ],
      "race_connection": "Un buen afinamiento puede mejorar tu tiempo de carrera entre un 2 y un 3 %."
    },
    "other": {
      "label": "Entrenamiento",
      "purpose": "Un bloque de entrenamiento de tu plan.",
      "athlete_points": [],
      "adaptations": [],
      "focus": [],
      "workouts": "",
      "fatigue": "—",
      "kpis": [],
      "race_connection": "Cada bloque contribuye a la forma física del día de la carrera."
    }
  },
  "recovery_week_info": {
    "label": "Semana de recuperación",
    "text": "El volumen baja para que tu cuerpo asimile las semanas anteriores. La forma física se construye durante la recuperación, no durante las propias sesiones: resiste la tentación de añadir sesiones extra."
  },
  "race_info": {
    "label": "Día de carrera",
    "text": "1,9 km de natación, 90 km de bici y 21,1 km de carrera a pie. Ejecuta tu plan de ritmo, come y bebe pronto y a menudo, y corre tu propia carrera."
  },
  "training_models": {
    "pyramidal": {
      "label": "Piramidal",
      "summary": "Mayoritariamente suave, algo moderado, poco intenso. El mejor ajuste para triatlón de larga distancia."
    },
    "polarized": {
      "label": "Polarizado",
      "summary": "Suave o muy intenso, casi nada intermedio. Estupendo para el VO2max, menos específico de carrera para un Half Ironman 70.3."
    },
    "threshold": {
      "label": "Centrado en umbral",
      "summary": "Mucho «cómodamente duro». Ganancias rápidas al principio y después fatiga y estancamientos."
    }
  },
  "objectives": {
    "half_marathon": {
      "label": "Rendimiento en medio maratón"
    },
    "bike_endurance": {
      "label": "Resistencia en el sector de ciclismo"
    },
    "swim_efficiency": {
      "label": "Eficiencia en natación"
    },
    "ftp": {
      "label": "Desarrollo de FTP"
    },
    "aerobic_capacity": {
      "label": "Capacidad aeróbica"
    },
    "muscular_endurance": {
      "label": "Resistencia muscular"
    },
    "fatigue_resistance": {
      "label": "Resistencia a la fatiga"
    },
    "running_economy": {
      "label": "Economía de carrera"
    },
    "race_readiness": {
      "label": "Preparación para la carrera"
    }
  }
};
  if (typeof module !== 'undefined' && module.exports) module.exports = root.METRICS_REFERENCE_ES;
})(typeof window !== 'undefined' ? window : globalThis);
