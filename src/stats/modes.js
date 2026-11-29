// Modos de trabajo: tres niveles de estadística (simple, media, compleja), cada uno configurado por la disciplina
// desde la que se pregunta y por el destino de la lectura (para qué y para quién se quiere entender gráficamente).
// El nivel decide cuántas variables se miran a la vez y si hay inferencia; la disciplina decide qué preguntas van
// primero, qué gráficos son su convención y qué advertencias le son propias; el destino decide el lenguaje, el
// detalle técnico visible, el formato de la figura y cuánto cabe en ella.

// ---------- niveles ----------
export const LEVELS = [
  {
    id: 'simple', n: 1, name: 'Simple', adj: 'simple', verb: 'Describir',
    question: '¿Cuánto hay y cómo se reparte?',
    desc: 'Una variable por vez: cantidades, porcentajes, promedios, rangos y evolución. No hay pruebas de hipótesis: se afirma lo que se contó.',
    produces: 'Frecuencias y resúmenes; barras, rankings, tortas, líneas, cifras destacadas y mapas.',
    limit: 'No dice si una diferencia supera lo esperable por azar ni por qué ocurre.',
  },
  {
    id: 'media', n: 2, name: 'Media', adj: 'medio', verb: 'Comparar y relacionar',
    question: '¿Hay diferencia entre grupos? ¿Dos variables van juntas?',
    desc: 'Dos variables por vez: comparación de grupos, tablas cruzadas, correlación y cambio en el tiempo, con pruebas, intervalos de confianza y tamaño del efecto.',
    produces: 'Pruebas con sus supuestos; cajas, medias con intervalos, dispersión con tendencia, barras al 100 %, pendientes.',
    limit: 'Una asociación entre dos variables puede deberse a una tercera que no entró en el cruce.',
  },
  {
    id: 'compleja', n: 3, name: 'Compleja', adj: 'complejo', verb: 'Modelar y estructurar',
    question: '¿Qué pesa más cuando se mira todo junto? ¿Qué tipos de casos hay?',
    desc: 'Varias variables a la vez: matriz de correlaciones, regresión múltiple y logística, ANOVA factorial, componentes principales y conglomerados.',
    produces: 'Modelos con diagnóstico; coeficientes con intervalos, biplots, matrices, perfiles y tipologías.',
    limit: 'Un modelo es una hipótesis con números: depende de las variables que entraron y de las que nadie midió.',
  },
];
export const getLevel = (id) => LEVELS.find((l) => l.id === id) || LEVELS[1];

// nivel mínimo en que aparece cada análisis y cada tipo de gráfico
export const ANALYSIS_LEVEL = {
  desc: 1, freq: 1, growth: 1,
  crosstab: 2, compare2: 2, paired: 2, onesample: 2, compareK: 2, corr: 2,
  reg: 3, anova2: 3, friedman: 3, logit: 3, pca: 3, kmeans: 3,
};
export const CHART_LEVEL = {
  bar: 1, dot: 1, kpi: 1, progress: 1, radialbar: 1, gauge: 1, table: 1, bullet: 1, pie: 1, waffle: 1, treemap: 1, line: 1, area: 1, hist: 1, pyramid: 1, map: 1,
  range: 1, timeline: 1, gantt: 1, funnel: 1, calendar: 1, rose: 1,
  meanci: 2, box: 2, violin: 2, beeswarm: 2, ecdf: 2, density: 2, qq: 2, scatter: 2, heatmap: 2, slope: 2, bump: 2, waterfall: 2, marimekko: 2, sunburst: 2, sankey: 2, hexbin: 2, radar: 2,
  corr: 3, biplot: 3, coef: 3, parallel: 3,
};

// ---------- disciplinas ----------
// focus: orden de prioridad de las piezas del plan en cada nivel (las etiquetas las resuelve generate.js)
// choice: convenciones gráficas de la disciplina; cautions: preguntas que la disciplina le hace a cualquier cifra
export const DISCIPLINES = [
  {
    id: 'general', name: 'General', short: 'General',
    desc: 'Sin convenciones de una disciplina: el orden lo dan los tipos de variable.',
    unit: 'caso',
    focus: {
      simple: ['resumen', 'frecuencias', 'distribucion', 'ranking', 'promedios', 'evolucion', 'mapa', 'cifras'],
      media: ['grupos', 'relacion', 'cruce', 'cambio', 'antesdespues', 'mapa'],
      compleja: ['matriz', 'regresion', 'factorial', 'componentes', 'tipologia', 'logistica', 'perfiles'],
    },
    choice: { corr: 'pearson', center: 'media', cat: 'bar', dist: 'hist', group: 'box', twoCat: 'percent', time: 'line' },
    style: 'tesis',
    cautions: [],
  },
  {
    id: 'geografia', name: 'Geografía y estudios territoriales', short: 'Geografía',
    desc: 'Partidos, localidades, radios, parcelas rurales: dónde pasa, cuánto por habitante o por hectárea y cómo cambió entre censos.',
    unit: 'unidad territorial',
    focus: {
      simple: ['mapa', 'ranking', 'evolucion', 'resumen', 'distribucion', 'frecuencias', 'cifras'],
      media: ['mapa', 'cambio', 'relacion', 'grupos', 'cruce', 'antesdespues'],
      compleja: ['tipologia', 'componentes', 'matriz', 'regresion', 'perfiles', 'factorial', 'logistica'],
    },
    choice: { corr: 'spearman', center: 'mediana', cat: 'dot', dist: 'hist', group: 'box', twoCat: 'percent', time: 'line', rate: true, breaks: 'jenks' },
    style: 'pampa',
    lead: {
      simple: 'Primero el mapa y el ranking: la geografía describe antes de comparar. Los totales se pasan a tasas (por habitante, por km²) cuando hay un denominador.',
      media: 'Tasas y variación intercensal, y la relación entre dos indicadores con Spearman, que no exige linealidad ni se deja arrastrar por un partido enorme.',
      compleja: 'Tipologías de unidades territoriales (conglomerados) e índices compuestos (componentes principales) antes que la regresión: la pregunta es qué clases de lugares hay.',
    },
    cautions: [
      'El resultado depende de la unidad elegida: con radios censales, localidades o partidos la misma variable puede contar otra historia (problema de la unidad espacial modificable).',
      'Lo que vale para el partido no vale para cada persona que vive en él (falacia ecológica).',
      'Las unidades vecinas se parecen: las pruebas suponen casos independientes y el territorio no lo es.',
    ],
  },
  {
    id: 'urbanismo', name: 'Arquitectura, urbanismo y planeamiento', short: 'Urbanismo',
    desc: 'Parcelas, zonas, expedientes y obras: cuánto se ocupa y se construye, cómo se compone el tejido y qué tan cerca está de la norma.',
    unit: 'parcela u obra',
    focus: {
      simple: ['frecuencias', 'composicion', 'ranking', 'distribucion', 'resumen', 'mapa', 'evolucion', 'cifras'],
      media: ['grupos', 'cruce', 'relacion', 'cambio', 'antesdespues', 'mapa'],
      compleja: ['tipologia', 'regresion', 'factorial', 'matriz', 'perfiles', 'componentes', 'logistica'],
    },
    choice: { corr: 'spearman', center: 'mediana', cat: 'bar', dist: 'hist', group: 'box', twoCat: 'percent', time: 'line', composition: 'treemap' },
    style: 'tesis',
    lead: {
      simple: 'Cuántas parcelas u obras hay de cada tipo o zona y cómo se reparte la superficie. Las superficies son asimétricas: se informa la mediana antes que el promedio.',
      media: 'Indicadores por zona (cajas con cada caso a la vista) y cruce de uso por zona al 100 %: es la forma de ver si la norma y el tejido coinciden.',
      compleja: 'Tipologías de tejido por conglomerados y modelos del indicador (superficie, altura, valor) según zona y otras medidas.',
    },
    cautions: [
      'Un promedio de FOS o de superficie mezcla lotes que la norma trata distinto: ¿se compara dentro de cada zona?',
      'Lo declarado en el expediente y lo construido no siempre coinciden: ¿la cifra sale del plano o del relevamiento?',
      'Un indicador dentro de norma en promedio puede esconder parcelas muy excedidas: mirar la distribución, no solo el centro.',
    ],
  },
  {
    id: 'sociales', name: 'Ciencias sociales (encuestas y censos de personas)', short: 'Sociales',
    desc: 'Personas, hogares, respuestas: qué proporción dice o tiene qué, y cómo varía según grupo social.',
    unit: 'persona u hogar',
    focus: {
      simple: ['frecuencias', 'composicion', 'resumen', 'distribucion', 'evolucion', 'cifras', 'ranking', 'mapa'],
      media: ['cruce', 'grupos', 'relacion', 'cambio', 'antesdespues', 'mapa'],
      compleja: ['logistica', 'regresion', 'factorial', 'matriz', 'componentes', 'tipologia', 'perfiles'],
    },
    choice: { corr: 'spearman', center: 'mediana', cat: 'bar', dist: 'hist', group: 'box', twoCat: 'percent', time: 'line', ci: true },
    style: 'tesis',
    lead: {
      simple: 'Porcentajes con su intervalo de confianza: una encuesta estima, no cuenta.',
      media: 'Tablas cruzadas con χ² y V de Cramér, leídas por fila o por columna según quién es el grupo que se compara.',
      compleja: 'Regresión logística para un resultado sí/no y lineal para escalas: cada predictor se lee «a igualdad de los demás».',
    },
    cautions: [
      '¿La muestra representa a la población o a quienes aceptaron responder? Sin ponderación, el porcentaje describe a la muestra.',
      'Las categorías (sexo, clase, ocupación) son construcciones del cuestionario: ¿quién quedó en «Otros»?',
    ],
  },
  {
    id: 'historia', name: 'Historia y humanidades', short: 'Historia',
    desc: 'Series largas, padrones, registros y corpus: qué muestran las fuentes en cada período y con qué huecos.',
    unit: 'registro',
    focus: {
      simple: ['evolucion', 'frecuencias', 'resumen', 'ranking', 'composicion', 'distribucion', 'mapa', 'cifras'],
      media: ['cambio', 'cruce', 'grupos', 'relacion', 'antesdespues', 'mapa'],
      compleja: ['matriz', 'tipologia', 'regresion', 'componentes', 'factorial', 'logistica', 'perfiles'],
    },
    choice: { corr: 'spearman', center: 'mediana', cat: 'bar', dist: 'hist', group: 'box', twoCat: 'percent', time: 'line' },
    style: 'humanidades',
    lead: {
      simple: 'La serie en el tiempo primero, y los conteos por categoría de la fuente. Pocas cifras, bien situadas en su período.',
      media: 'Variación entre períodos y cruces de categorías; con pocos casos las pruebas dicen poco y conviene informar el conteo.',
      compleja: 'Con cautela: los modelos exigen series homogéneas, y las fuentes históricas rara vez lo son.',
    },
    cautions: [
      'La cifra mide lo que la fuente registró, no lo que ocurrió: ¿quién anotaba, para qué y qué dejaba afuera?',
      '¿Las categorías y los límites territoriales fueron los mismos en todo el período?',
      'Un hueco en la serie puede ser un silencio del archivo y no una ausencia del fenómeno.',
    ],
  },
  {
    id: 'salud', name: 'Salud y psicología', short: 'Salud',
    desc: 'Pacientes, participantes, mediciones: si los grupos difieren, cuánto y con qué precisión; antes y después.',
    unit: 'participante',
    focus: {
      simple: ['resumen', 'frecuencias', 'distribucion', 'promedios', 'evolucion', 'cifras', 'ranking', 'mapa'],
      media: ['grupos', 'antesdespues', 'relacion', 'cruce', 'cambio', 'mapa'],
      compleja: ['logistica', 'regresion', 'factorial', 'matriz', 'componentes', 'tipologia', 'perfiles'],
    },
    choice: { corr: 'pearson', center: 'media', cat: 'bar', dist: 'hist', group: 'violin', twoCat: 'percent', time: 'line', effect: true },
    style: 'revista',
    lead: {
      simple: 'Tabla de características de la muestra: media y desvío, o mediana y rango intercuartil si la variable es asimétrica; frecuencias con porcentaje.',
      media: 'Comparación de grupos con tamaño del efecto e intervalo de confianza, no solo el valor p; mediciones pareadas si hay antes y después.',
      compleja: 'Logística con razones de odds y regresión con diagnóstico; ANOVA factorial para la interacción entre dos factores.',
    },
    cautions: [
      'Estadísticamente significativo no es clínicamente relevante: ¿la diferencia importa en las unidades reales?',
      '¿Los grupos se asignaron al azar? Sin eso, la diferencia describe y no prueba un efecto.',
      '¿Cuántas comparaciones se hicieron en total? Con muchas pruebas, alguna da significativa por azar.',
    ],
  },
  {
    id: 'economia', name: 'Economía y gestión pública', short: 'Gestión',
    desc: 'Presupuestos, recaudación, trámites, indicadores de gestión: totales, participación, variación y distancia a la meta.',
    unit: 'partida o período',
    focus: {
      simple: ['cifras', 'evolucion', 'ranking', 'composicion', 'frecuencias', 'resumen', 'mapa', 'distribucion'],
      media: ['cambio', 'grupos', 'relacion', 'cruce', 'antesdespues', 'mapa'],
      compleja: ['regresion', 'matriz', 'tipologia', 'factorial', 'componentes', 'logistica', 'perfiles'],
    },
    choice: { corr: 'pearson', center: 'media', cat: 'bar', dist: 'hist', group: 'meanci', twoCat: 'percent', time: 'line', composition: 'treemap', values: true },
    style: 'periodistico',
    lead: {
      simple: 'La cifra, su variación y su parte del total: lo que un informe de gestión necesita en la primera hoja.',
      media: 'Variación entre períodos con tasa media anual y comparación entre áreas con sus intervalos.',
      compleja: 'Regresión para estimar cuánto se asocia cada factor con el resultado, a igualdad de los demás.',
    },
    cautions: [
      '¿Los montos están en moneda corriente o constante? Sin deflactar, la inflación parece crecimiento.',
      'Un indicador que se usa para premiar o castigar deja de medir lo que medía.',
      '¿El total compara períodos de la misma duración y con la misma cobertura?',
    ],
  },
  {
    id: 'ambiente', name: 'Ciencias naturales y ambiente', short: 'Ambiente',
    desc: 'Muestras, sitios, mediciones de campo o laboratorio: distribuciones, gradientes y relaciones entre variables medidas.',
    unit: 'muestra o sitio',
    focus: {
      simple: ['resumen', 'distribucion', 'frecuencias', 'evolucion', 'promedios', 'mapa', 'ranking', 'cifras'],
      media: ['grupos', 'relacion', 'cambio', 'cruce', 'antesdespues', 'mapa'],
      compleja: ['componentes', 'matriz', 'regresion', 'factorial', 'tipologia', 'perfiles', 'logistica'],
    },
    choice: { corr: 'spearman', center: 'mediana', cat: 'bar', dist: 'hist', group: 'box', twoCat: 'heatmap', time: 'line' },
    style: 'revista',
    lead: {
      simple: 'Distribución de cada variable medida, con sus atípicos a la vista: en campo, el caso raro suele ser el interesante.',
      media: 'Cajas por sitio o tratamiento con cada medición encima, y dispersión con tendencia entre dos variables.',
      compleja: 'Ordenación por componentes principales (biplot) y matriz de correlaciones antes de modelar.',
    },
    cautions: [
      '¿Las muestras son independientes o se repiten en el mismo sitio y la misma campaña (pseudorréplica)?',
      '¿El límite de detección o el instrumento explican los ceros y los valores repetidos?',
    ],
  },
  {
    id: 'educacion', name: 'Educación', short: 'Educación',
    desc: 'Estudiantes, cursos, cohortes y evaluaciones: cómo se reparten los resultados y si cambian entre grupos o momentos.',
    unit: 'estudiante',
    focus: {
      simple: ['frecuencias', 'resumen', 'promedios', 'distribucion', 'evolucion', 'cifras', 'ranking', 'composicion', 'mapa'],
      media: ['grupos', 'antesdespues', 'cruce', 'relacion', 'cambio', 'mapa'],
      compleja: ['factorial', 'regresion', 'logistica', 'matriz', 'componentes', 'tipologia', 'perfiles'],
    },
    choice: { corr: 'spearman', center: 'mediana', cat: 'bar', dist: 'hist', group: 'box', twoCat: 'percent', time: 'line' },
    style: 'tesis',
    lead: {
      simple: 'Cuántos en cada nivel de logro y cuál es la nota típica: mediana y rango antes que promedio.',
      media: 'Comparación entre cursos o cohortes y, si hay dos tomas, antes y después por estudiante.',
      compleja: 'Dos factores a la vez (curso y turno, por ejemplo) para ver si el efecto de uno depende del otro.',
    },
    cautions: [
      'Los estudiantes de un mismo curso se parecen entre sí: no son casos independientes.',
      'Una nota es una escala ordinal con techo: ¿la diferencia de un punto vale lo mismo en todo el rango?',
    ],
  },
];
export const getDiscipline = (id) => DISCIPLINES.find((d) => d.id === id) || DISCIPLINES[0];

// ---------- destinos de la lectura ----------
// lang: 'apa' (redacción para tesis), 'llano' (lectura en palabras simples), 'ambos'
// detail: 'completo' (supuestos y pruebas a la vista) o 'resumido' (detalle técnico plegado)
// layout: 'lamina' (una figura con varios paneles) o 'separadas' (una figura por idea)
export const PURPOSES = [
  {
    id: 'explorar', name: 'Explorar para entender', short: 'Explorar', who: 'Para mí, antes de escribir',
    desc: 'Ver los datos desde varios lados sin pulir nada: muchos paneles chicos, todos los avisos a la vista.',
    lang: 'ambos', detail: 'completo', layout: 'lamina', maxPanels: 6, caption: 'apa', media: 'tesis-a4-media', style: 'minimo', values: false,
  },
  {
    id: 'tesis', name: 'Tesis o artículo', short: 'Tesis', who: 'Jurado, dirección y pares',
    desc: 'Redacción con formato APA, supuestos declarados, epígrafe con número y fuente; una lámina sobria por pregunta.',
    lang: 'apa', detail: 'completo', layout: 'lamina', maxPanels: 4, caption: 'apa', media: 'tesis-a4', style: null, values: false,
  },
  {
    id: 'gestion', name: 'Informe para decidir', short: 'Informe', who: 'Gestión, concejo, comitente',
    desc: 'La conclusión en palabras simples arriba y el detalle técnico plegado; cifras destacadas, barras ordenadas y valores escritos.',
    lang: 'llano', detail: 'resumido', layout: 'lamina', maxPanels: 4, caption: 'titulo', media: 'tesis-a4', style: 'periodistico', values: true, kpi: true,
  },
  {
    id: 'clase', name: 'Clase o exposición', short: 'Clase', who: 'Estudiantes, auditorio',
    desc: 'Una idea por diapositiva, texto grande para el proyector y lectura llana; cada gráfico va en su propia figura.',
    lang: 'ambos', detail: 'resumido', layout: 'separadas', maxPanels: 4, caption: 'titulo', media: 'proyector-169', style: 'proyector', values: true,
  },
  {
    id: 'divulgacion', name: 'Divulgación y redes', short: 'Divulgación', who: 'Público general',
    desc: 'Pocas cifras grandes, pictogramas y títulos que afirman; formato vertical para el celular y sin jerga.',
    lang: 'llano', detail: 'resumido', layout: 'separadas', maxPanels: 3, caption: 'titulo', media: 'web-redes', style: 'info-azul', values: true, kpi: true,
  },
];
export const getPurpose = (id) => PURPOSES.find((p) => p.id === id) || PURPOSES[1];

// ---------- modo del proyecto ----------
export const DEFAULT_MODE = { level: 'media', discipline: 'general', purpose: 'tesis' };
const KIND_PURPOSE = { 'tesis-doctoral': 'tesis', 'tesis-maestria': 'tesis', tesina: 'tesis', articulo: 'tesis', ponencia: 'clase', informe: 'gestion', plan: 'gestion', docencia: 'clase', divulgacion: 'divulgacion' };
export function purposeForKind(kind) { return KIND_PURPOSE[kind] || 'tesis'; }
export function getMode(project) {
  const m = (project && project.mode) || {};
  return { level: getLevel(m.level || DEFAULT_MODE.level).id, discipline: getDiscipline(m.discipline || DEFAULT_MODE.discipline).id, purpose: getPurpose(m.purpose || (project && project.meta ? purposeForKind(project.meta.kind) : DEFAULT_MODE.purpose)).id };
}
export const hasMode = (project) => !!(project && project.mode && project.mode.level);

// Configuración que resulta de combinar nivel, disciplina y destino
export function modeConfig(mode) {
  const L = getLevel(mode.level), D = getDiscipline(mode.discipline), P = getPurpose(mode.purpose);
  return {
    level: L, discipline: D, purpose: P,
    focus: D.focus[L.id],
    choice: { ...D.choice, values: !!(D.choice.values || P.values) },
    style: P.style || D.style || 'tesis',
    media: P.media, caption: P.caption, lang: P.lang, detail: P.detail, layout: P.layout, maxPanels: P.maxPanels, kpi: !!P.kpi,
    lead: (D.lead && D.lead[L.id]) || L.desc,
    cautions: D.cautions || [],
  };
}
export function modeLabel(mode) {
  const c = modeConfig(mode);
  return `${c.level.name} · ${c.discipline.short} · ${c.purpose.short}`;
}
// análisis y gráficos que corresponden al nivel (los de niveles anteriores siguen disponibles)
export const analysisInLevel = (aid, mode) => (ANALYSIS_LEVEL[aid] || 2) <= getLevel(mode.level).n;
export const chartInLevel = (tid, mode) => (CHART_LEVEL[tid] || 2) <= getLevel(mode.level).n;

// Tipos de gráfico recomendados para el modo, en orden: convención de la disciplina + nivel
const BY_TAG = {
  resumen: ['table', 'hist'], frecuencias: ['bar', 'pie', 'waffle'], distribucion: ['hist', 'box'], ranking: ['dot', 'bar'], promedios: ['bar', 'dot'],
  evolucion: ['line', 'area'], mapa: ['map'], cifras: ['kpi', 'progress'], composicion: ['treemap', 'pie', 'waffle'],
  grupos: ['box', 'violin', 'meanci'], relacion: ['scatter'], cruce: ['bar', 'heatmap', 'marimekko'], cambio: ['line', 'slope', 'bump'], antesdespues: ['slope'],
  matriz: ['corr'], regresion: ['coef', 'scatter'], factorial: ['meanci'], componentes: ['biplot'], tipologia: ['scatter', 'parallel', 'radar'], logistica: ['coef'], perfiles: ['parallel', 'radar'],
};
export function recommendedCharts(mode, max = 8) {
  const c = modeConfig(mode);
  const out = [];
  const push = (id) => { if (id && !out.includes(id) && chartInLevel(id, mode)) out.push(id); };
  for (const tag of c.focus) {
    const ids = BY_TAG[tag] || [];
    if (tag === 'grupos') push(c.choice.group);
    if (tag === 'frecuencias' || tag === 'ranking') push(c.choice.cat);
    if (tag === 'composicion') push(c.choice.composition);
    push(ids[0]);
  }
  for (const tag of c.focus) for (const id of (BY_TAG[tag] || []).slice(1)) push(id);
  if (c.kpi) { const i = out.indexOf('kpi'); if (i > 0) { out.splice(i, 1); out.unshift('kpi'); } else if (i < 0) out.unshift('kpi'); }
  return out.slice(0, max);
}
export function recommendedAnalyses(mode) {
  const TAG_A = { resumen: ['desc'], frecuencias: ['freq'], evolucion: ['growth'], cambio: ['growth'], grupos: ['compare2', 'compareK'], relacion: ['corr'], cruce: ['crosstab'], antesdespues: ['paired'], matriz: ['corr'], regresion: ['reg'], factorial: ['anova2'], componentes: ['pca'], tipologia: ['kmeans'], logistica: ['logit'] };
  const out = [];
  for (const tag of modeConfig(mode).focus) for (const a of TAG_A[tag] || []) if (!out.includes(a) && analysisInLevel(a, mode)) out.push(a);
  return out;
}
