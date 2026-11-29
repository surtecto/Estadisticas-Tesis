// Tres proyectos de ejemplo con el Censo 2022 (INDEC), uno por nivel de trabajo: describir, comparar y modelar.
import { createProject, addTable, createFigure, defaultFigure, saveProject, getProject } from '../library.js';
import { CENSO } from '../data/censo2022.js';
import { uid } from '../util.js';
import { k, P, finish } from './models.js';

const FUENTE = 'INDEC, Censo Nacional de Población, Hogares y Viviendas 2022.';
const FUENTE_RADIOS = 'Elaboración propia sobre INDEC, Censo 2022 (REDATAM, radios censales).';
const GILES = 'San Andrés de Giles';
const VECINOS = [GILES, 'Mercedes', 'Luján', 'Exaltación de la Cruz', 'San Antonio de Areco', 'Carmen de Areco', 'Suipacha'];
const A = (aid, t, params, tag = '') => ({ id: uid('A'), aid, tableId: t.id, params, created: new Date().toISOString(), ...(tag ? { tag } : {}) });
const eq = (t, col, val) => ({ col: k(t, col), op: 'eq', val });
const txt = (text) => ({ passage: { text } });

export const CENSO_MODELS = [
  {
    level: 'simple', name: 'Nivel simple · Giles en cifras', tag: 'Describir',
    desc: 'Urbanismo y planeamiento, informe para decidir. Cuánta gente, de qué edades, cómo se habita y cómo queda Giles entre sus vecinos: cifras, pirámide, porcentajes y evolución, sin pruebas de hipótesis.',
    async create() {
      const p = await createProject({ kind: 'informe', name: 'Censo 2022 · Simple: Giles en cifras', title: 'San Andrés de Giles en el Censo 2022: población, hogares y viviendas', institution: 'Municipio de San Andrés de Giles', year: '2022',
        summary: 'Ejemplo del nivel simple: describir una variable por vez (cantidades, porcentajes, estructura y evolución) con los cuadros que publica el INDEC para el partido.' },
        { mode: { level: 'simple', discipline: 'urbanismo', purpose: 'gestion' } });
      const tp = await addTable(p.id, CENSO.partidos());
      const te = await addTable(p.id, CENSO.edad());
      const tc = await addTable(p.id, CENSO.condiciones());
      const ts = await addTable(p.id, CENSO.serie());
      const tema = (name) => [eq(tc, 'Tema', name)];
      const share = (name, title, extra = {}, more = {}) => P(tc, 'bar', { x: k(tc, 'Categoría'), y: k(tc, 'Cantidad') }, { orientation: 'h', sort: 'desc', showValues: true, legend: 'none', yTitle: '% de los hogares', xTitle: ' ', ...extra }, { agg: 'pct', title, filters: tema(name), ...more });
      await createFigure(p.id, defaultFigure({
        name: 'Giles en cifras', style: 'periodistico', media: { profileId: 'tesis-a4-media', quality: 'estandar' }, page: { w: 160, h: 160 },
        title: 'Giles tiene 26.510 habitantes: 15 % más que en 2010', subtitle: 'Población, hogares y viviendas; estructura por edad y sexo; peso de la población mayor desde 1980',
        caption: { mode: 'titulo', number: '1', note: 'La pirámide muestra el porcentaje de cada grupo sobre el total de población.', source: FUENTE, autoNotes: false, inside: true }, layout: { cols: 2, gap: 6, letters: false, rows: [0.3, 1] },
        panels: [
          P(tp, 'kpi', { vars: [k(tp, 'Población 2022'), k(tp, 'Hogares'), k(tp, 'Viviendas particulares')] }, { kpiShape: 'plain', legend: 'none' }, { span: 2, filters: [eq(tp, 'Partido', GILES)], title: '' }),
          P(te, 'pyramid', { y: k(te, 'Edad'), color: k(te, 'Sexo'), x: k(te, 'Personas') }, { pyrPct: true, legend: 'bottom' }, { title: 'Estructura por edad y sexo, 2022' }),
          P(ts, 'line', { x: k(ts, 'Año'), y: k(ts, 'Población de 65'), color: k(ts, 'Jurisdicción') }, { highlight: GILES, legend: 'none', points: true, yTitle: ' ' }, { agg: 'mean', title: 'Población de 65 años y más (%)',
            ...txt('En Giles la población de 65 años y más se mantiene cerca del 12 % desde 1980, mientras que en la provincia aumentó del 8,2 % al 12,1 %.') }),
        ],
      }));
      await createFigure(p.id, defaultFigure({
        name: 'Cómo se habita', style: 'periodistico', media: { profileId: 'tesis-a4-media', quality: 'estandar' }, page: { w: 160, h: 190 },
        title: 'Seis de cada diez hogares son dueños de su vivienda, pero menos de la mitad tiene escritura', subtitle: 'Hogares de San Andrés de Giles según tenencia, combustible para cocinar y desagüe; viviendas según ocupación (porcentaje del total)',
        caption: { mode: 'titulo', number: '2', note: 'Total de hogares: 9.387. Total de viviendas particulares: 10.988.', source: FUENTE, autoNotes: false, inside: true }, layout: { cols: 2, gap: 6, letters: false },
        panels: [
          share('Tenencia de la vivienda', 'Tenencia de la vivienda', {}, { span: 2, ...txt('En San Andrés de Giles, seis de cada diez hogares son propietarios de la vivienda que habitan, pero solo el 44 % tiene escritura; uno de cada cinco alquila y el 6,6 % ocupa una vivienda cedida por trabajo.') }),
          share('Combustible para cocinar', 'Combustible para cocinar'),
          share('Desagüe del inodoro', 'Desagüe del inodoro'),
          share('Ocupación de las viviendas', 'Viviendas según ocupación', { yTitle: '% de las viviendas particulares' }, { span: 2 }),
        ],
      }));
      const vec = [{ col: k(tp, 'Partido'), op: 'in', vals: VECINOS }];
      const rank = (col, title) => P(tp, 'dot', { x: k(tp, 'Partido'), y: k(tp, col) }, { sort: 'desc', lollipop: true, showValues: true, highlight: GILES, legend: 'none', yTitle: '%' }, { agg: 'mean', title, filters: vec });
      await createFigure(p.id, defaultFigure({
        name: 'Giles entre sus vecinos', style: 'periodistico', media: { profileId: 'tesis-a4', quality: 'estandar' }, page: { w: 160, h: 112 },
        title: 'Giles creció 15 %, como Mercedes: menos de la mitad que Exaltación de la Cruz', subtitle: 'San Andrés de Giles y sus seis partidos linderos, Censo 2022',
        caption: { mode: 'titulo', number: '3', note: '', source: FUENTE, autoNotes: false, inside: true }, layout: { cols: 2, gap: 7, letters: false },
        panels: [rank('Variación 2010', 'Variación de la población 2010–2022 (%)'), rank('Viviendas sin personas', 'Viviendas sin personas presentes (%)')],
      }));
      const pr = await getProject(p.id);
      pr.analyses = [
        A('freq', tc, { v: k(tc, 'Categoría'), weight: k(tc, 'Cantidad'), filters: tema('Tenencia de la vivienda') }),
        A('growth', ts, { time: k(ts, 'Año'), v: k(ts, 'Población de 65'), g: k(ts, 'Jurisdicción'), agg: 'mean' }),
        A('desc', tp, { vars: [k(tp, 'Variación 2010'), k(tp, 'Densidad'), k(tp, 'Viviendas sin personas')], brief: true }),
      ];
      await saveProject(pr);
      return finish(p.id);
    },
  },
  {
    level: 'media', name: 'Nivel medio · Conurbano e interior', tag: 'Comparar y relacionar',
    desc: 'Geografía, tesis o artículo. Los 135 partidos bonaerenses: mapa de la variación intercensal, conurbano contra interior con su prueba, y la relación entre envejecimiento y crecimiento con correlación e intervalo.',
    async create() {
      const p = await createProject({ kind: 'tesis-doctoral', name: 'Censo 2022 · Medio: conurbano e interior', title: 'Crecimiento y envejecimiento en los partidos bonaerenses, 2010–2022', year: '2022',
        summary: 'Ejemplo del nivel medio: dos variables por vez, con pruebas, intervalos de confianza y tamaño del efecto, sobre los cuadros por partido del Censo 2022.' },
        { mode: { level: 'media', discipline: 'geografia', purpose: 'tesis' } });
      const t = await addTable(p.id, CENSO.partidos());
      const V = k(t, 'Variación 2010'), AMB = k(t, 'Ámbito'), PA = k(t, 'Partido');
      await createFigure(p.id, defaultFigure({
        name: 'Variación intercensal', style: 'pampa', media: { profileId: 'tesis-a4-media', quality: 'estandar' }, page: { w: 160, h: 140 }, title: 'Variación de la población entre 2010 y 2022 en los partidos de la provincia de Buenos Aires',
        caption: { mode: 'apa', number: '1', note: 'Lezama, creado en 2009, no tiene dato de 2010.', source: FUENTE, autoNotes: true, inside: true }, layout: { cols: 3, gap: 5, letters: true },
        panels: [
          P(t, 'map', { geo: PA, y: V }, { geoLevel: 'dep-ba', classes: 5, mapLabels: 5, legend: 'bottom' }, { span: 2, agg: 'mean' }),
          P(t, 'box', { x: AMB, y: V, color: AMB }, { points: true, annotate: 'brackets', legend: 'none' }, { title: 'Conurbano e interior',
            ...txt('Entre 2010 y 2022 los partidos del interior crecieron más que los del conurbano: la mediana de la variación fue de 14,8 % en el interior contra 8,8 % en el conurbano.') }),
        ],
      }));
      await createFigure(p.id, defaultFigure({
        name: 'Envejecimiento y crecimiento', style: 'pampa', media: { profileId: 'tesis-a4', quality: 'estandar' }, page: { w: 160, h: 112 }, title: 'Índice de envejecimiento y variación de la población 2010–2022, por partido',
        caption: { mode: 'apa', number: '2', note: 'Índice de envejecimiento: personas de 65 años y más por cada 100 menores de 15.', source: FUENTE, autoNotes: true, inside: true },
        panels: [P(t, 'scatter', { x: k(t, 'Índice de envejecimiento'), y: V, color: AMB, label: PA }, { trend: 'linear', band: true, annotate: 'stats', trendBy: 'all', legend: 'bottom' }, {
          ...txt('Los partidos más envejecidos son los que menos crecieron: a mayor índice de envejecimiento, menor variación de la población entre 2010 y 2022.') })],
      }));
      await createFigure(p.id, defaultFigure({
        name: 'Viviendas sin personas', style: 'pampa', media: { profileId: 'tesis-a4-media', quality: 'estandar' }, page: { w: 160, h: 132 }, title: 'Viviendas particulares sin personas presentes el día del censo y viviendas de vacaciones o fin de semana',
        caption: { mode: 'apa', number: '3', note: 'Porcentaje sobre el total de viviendas particulares de cada partido.', source: FUENTE, autoNotes: true, inside: true }, layout: { cols: 3, gap: 5, letters: true },
        panels: [
          P(t, 'map', { geo: PA, y: k(t, 'Viviendas sin personas') }, { geoLevel: 'dep-ba', classes: 5, mapLabels: 5, legend: 'bottom', ramp: 'tierra' }, { span: 2, agg: 'mean' }),
          P(t, 'scatter', { x: k(t, 'Viviendas de vacaciones'), y: k(t, 'Viviendas sin personas'), label: PA }, { trend: 'linear', annotate: 'stats', legend: 'none', xTitle: 'De vacaciones o fin de semana (%)', yTitle: 'Sin personas presentes (%)' }, { title: 'Sin personas y de vacaciones' }),
        ],
      }));
      const pr = await getProject(p.id);
      pr.analyses = [
        A('compare2', t, { y: V, g: AMB }),
        A('corr', t, { vars: [V, k(t, 'Índice de envejecimiento'), k(t, 'Hogares con gas de red'), k(t, 'Personas por hogar'), k(t, 'Viviendas sin personas'), k(t, 'Propietarios con escritura')], method: 'spearman', adjust: 'holm' }),
        A('compare2', t, { y: k(t, 'Propietarios con escritura'), g: AMB }),
      ];
      await saveProject(pr);
      return finish(p.id);
    },
  },
  {
    level: 'compleja', name: 'Nivel complejo · Los radios de Giles', tag: 'Modelar y estructurar',
    desc: 'Geografía, tesis o artículo. Los 91 radios censales de Giles: componentes principales, conglomerados, perfiles de la cabecera, los pueblos y el campo, y una regresión sobre las viviendas sin personas.',
    async create() {
      const p = await createProject({ kind: 'tesis-doctoral', name: 'Censo 2022 · Complejo: los radios de Giles', title: 'Cabecera, pueblos y campo: modos de habitar en los radios censales de San Andrés de Giles', year: '2022',
        summary: 'Ejemplo del nivel complejo: varias variables a la vez (componentes principales, conglomerados y regresión múltiple) sobre los radios censales del partido.' },
        { mode: { level: 'compleja', discipline: 'geografia', purpose: 'tesis' } });
      const t = await addTable(p.id, CENSO.radios());
      const AMB = k(t, 'Ámbito'), Y = k(t, 'Viviendas sin personas');
      const VARS = ['Viviendas sin personas', 'Hogares en vivienda cedida', 'Hogares inquilinos', 'Hogares con agua de red', 'Hogares con internet', 'Hogares con clima educativo', 'Ocupados en el agro', 'Población de 65', 'Población de 0 a 14', 'Población sin obra social', 'Llegados en los últimos'].map((c) => k(t, c));
      const XS = [AMB, k(t, 'Ocupados en el agro'), k(t, 'Hogares en vivienda cedida'), k(t, 'Población de 65'), k(t, 'Llegados en los últimos')];
      await createFigure(p.id, defaultFigure({
        name: 'Componentes principales', style: 'pampa', media: { profileId: 'tesis-a4', quality: 'estandar' }, page: { w: 160, h: 128 }, title: 'Los radios censales de Giles en el plano de los dos primeros componentes principales',
        caption: { mode: 'apa', number: '1', note: 'Once indicadores de vivienda, hogar y población, estandarizados. Cada punto es un radio censal.', source: FUENTE_RADIOS, autoNotes: true, inside: true },
        panels: [P(t, 'biplot', { vars: VARS, color: AMB }, { legend: 'bottom' })],
      }));
      await createFigure(p.id, defaultFigure({
        name: 'Viviendas sin personas: el modelo', style: 'pampa', media: { profileId: 'tesis-a4-media', quality: 'estandar' }, page: { w: 160, h: 190 }, title: 'Viviendas sin personas presentes en los radios de Giles: coeficientes de la regresión y relación con el empleo agropecuario',
        caption: { mode: 'apa', number: '2', note: 'Coeficientes estandarizados con intervalo de confianza del 95 %. Categoría de referencia del ámbito: cabecera.', source: FUENTE_RADIOS, autoNotes: true, inside: true }, layout: { cols: 1, gap: 6, letters: true },
        panels: [
          P(t, 'coef', { y: Y, xs: XS }, { coefStd: true }, { title: 'Qué acompaña a las viviendas sin personas',
            ...txt('El porcentaje de viviendas sin personas presentes de cada radio depende del ámbito, de los ocupados en el agro, de los hogares en vivienda cedida, de la población de 65 años y más y de los llegados en los últimos 5 años.') }),
          P(t, 'scatter', { x: k(t, 'Ocupados en el agro'), y: Y, color: AMB }, { trend: 'linear', band: true, trendBy: 'all', annotate: 'stats', legend: 'bottom' }, { title: 'Empleo agropecuario y viviendas sin personas' }),
        ],
      }));
      await createFigure(p.id, defaultFigure({
        name: 'Perfiles por ámbito', style: 'pampa', media: { profileId: 'tesis-a4-media', quality: 'estandar' }, page: { w: 160, h: 188 }, title: 'Perfil de la cabecera, los pueblos y el campo, y correlaciones entre los indicadores',
        caption: { mode: 'apa', number: '3', note: 'Los radios del campo son chicos (mediana de 19 hogares): sus porcentajes cambian mucho con pocos casos.', source: FUENTE_RADIOS, autoNotes: true, inside: true }, layout: { cols: 1, gap: 6, letters: true, rows: [0.5, 1] },
        panels: [
          P(t, 'table', { x: AMB, vars: VARS }, { legend: 'none' }, { agg: 'median', title: 'Mediana de cada indicador por ámbito' }),
          P(t, 'corr', { vars: VARS }, { corrMethod: 'spearman', triangle: true, cellValues: true }, { title: 'Correlaciones' }),
        ],
      }));
      const pr = await getProject(p.id);
      pr.analyses = [
        A('pca', t, { vars: VARS, label: k(t, 'Radio') }),
        A('kmeans', t, { vars: VARS, k: 3 }),
        A('reg', t, { y: Y, xs: XS }),
        A('compareK', t, { y: k(t, 'Hogares en vivienda cedida'), g: AMB, adjust: 'holm' }),
      ];
      await saveProject(pr);
      return finish(p.id);
    },
  },
];
