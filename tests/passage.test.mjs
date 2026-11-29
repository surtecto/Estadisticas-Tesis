// Del texto al gráfico: párrafos de prueba sobre las tablas de ejemplo. Cada caso dice qué gráfico tiene que salir primero.
import { SAMPLES } from '../src/data/samples.js';
import './fixtures-pinguinos.mjs';
import { readPassage, proposeFromText, checkNumbers } from '../src/stats/passage.js';
import { runAnalysis } from '../src/stats/analyses.js';
import { CHART_TYPES } from '../src/charts/types.js';

const T = {}; for (const s of SAMPLES) { T[s.id] = s.build(); T[s.id].id = s.id; }
// cuadros del Censo 2022 (INDEC): párrafos reales sobre tablas reales
import { CENSO } from '../src/data/censo2022.js';
T['c-serie'] = CENSO.serie(); T['c-cond'] = CENSO.condiciones(); T['c-part'] = CENSO.partidos(); T['c-radios'] = CENSO.radios(); T['c-edad'] = CENSO.edad();
const M = (level, discipline = 'general', purpose = 'tesis') => ({ level, discipline, purpose });
const CASES = [
  ['gapminder', M('media', 'geografia'), 'Entre 1955 y 2005 la esperanza de vida aumentó en todas las regiones, aunque África subsahariana quedó rezagada.', 'line', { color: 'Región' }],
  ['gapminder', M('media'), 'A mayor fecundidad, menor esperanza de vida: la relación es inversa y muy marcada.', 'scatter', { x: 'Fecundidad', y: 'Esperanza' }],
  ['gapminder', M('media'), 'La esperanza de vida depende de la fecundidad de cada país.', 'scatter', { x: 'Fecundidad', y: 'Esperanza' }],
  ['gapminder', M('simple'), 'La población de China e India creció de manera sostenida desde 1955.', 'line', { color: 'País' }],
  ['gapminder', M('simple'), 'Europa y Asia central encabeza el ranking de esperanza de vida por país.', 'bar', {}],
  ['pinguinos', M('media', 'ambiente'), 'Los pingüinos Papúa son más pesados que los Adelia y los Barbijo: la masa corporal difiere entre especies.', 'box', { x: 'Especie', y: 'Masa' }],
  ['pinguinos', M('simple'), 'Los pingüinos Papúa son más pesados que los Adelia: su masa corporal es mayor.', 'bar', { x: 'Especie', y: 'Masa' }],
  ['pinguinos', M('simple'), 'El 44 % de los individuos relevados son de la especie Adelia y el 36 % Papúa.', 'pie', { x: 'Especie' }],
  ['pinguinos', M('media'), 'La composición por especie cambia de una isla a otra: en Torgersen el 100 % son Adelia.', 'bar', { stack: 'percent', x: 'Isla', color: 'Especie' }],
  ['pinguinos', M('media'), 'El largo de la aleta se relaciona con la masa corporal.', 'scatter', {}],
  ['pinguinos', M('simple'), 'La masa corporal varía entre 2.700 y 6.300 g, con un promedio de 4.202 g.', 'hist', { y: 'Masa' }],
  ['pinguinos', M('compleja'), 'La masa corporal se explica por el largo de la aleta, el sexo y la especie.', 'coef', { y: 'Masa' }],
  ['poblacion', M('simple', 'geografia'), 'En 2000 la estructura por edad y sexo muestra una mayoría de mujeres en las edades avanzadas.', 'pyramid', {}],
  ['poblacion', M('simple', 'geografia'), 'La población creció entre 1900 y 2000.', null, {}],
  ['partidos', M('simple', 'geografia'), 'La superficie de los partidos del interior es mayor que la del conurbano; el mapa muestra esa distribución territorial.', 'map', {}],
  ['clima', M('media'), 'La temperatura máxima aumenta en verano y la precipitación se concentra en invierno.', 'line', { y: 'Temperatura máxima' }],
  ['gapminder', M('media', 'economia', 'gestion'), 'La población de América se duplicó entre 1955 y 2005: pasó de 366 millones a 867 millones.', 'line', {}],
  ['gapminder', M('media'), 'Asia concentra la mayor parte de la población mundial en 2005, seguida por África y América.', 'bar', { x: 'Región', y: 'Población' }],
  ['gapminder', M('media'), 'En 2005 el promedio africano de esperanza de vida fue menor que el europeo.', 'box', { x: 'Región', y: 'Esperanza' }],
  ['gapminder', M('media'), 'La esperanza de vida aumentó en todas las regiones.', 'line', { color: 'Región' }],
  ['pinguinos', M('media'), 'En la isla Biscoe los machos pesan en promedio 5.100 g.', 'box', { y: 'Masa' }],
  ['partidos', M('simple', 'geografia'), 'La Matanza es el partido más poblado, seguido por La Plata y Lomas de Zamora.', 'bar', { x: 'Partido' }],
  ['c-serie', M('simple', 'urbanismo', 'gestion'), 'En Giles la población de 65 años y más se mantiene cerca del 12 % desde 1980, mientras que en la provincia aumentó del 8,2 % al 12,1 %.', 'line', { color: 'Jurisdicción', y: 'Población de 65' }],
  ['c-cond', M('simple', 'urbanismo', 'gestion'), 'En San Andrés de Giles, seis de cada diez hogares son propietarios de la vivienda que habitan, pero solo el 44 % tiene escritura; uno de cada cinco alquila y el 6,6 % ocupa una vivienda cedida por trabajo.', 'bar', { x: 'Categoría' }],
  ['c-part', M('media', 'geografia'), 'Entre 2010 y 2022 los partidos del interior crecieron más que los del conurbano: la mediana de la variación fue de 14,8 % en el interior contra 8,8 % en el conurbano.', 'box', { x: 'Ámbito', y: 'Variación' }],
  ['c-part', M('media', 'geografia'), 'Los partidos más envejecidos son los que menos crecieron: a mayor índice de envejecimiento, menor variación de la población entre 2010 y 2022.', 'scatter', { x: 'Índice de envejecimiento', y: 'Variación' }],
  ['c-radios', M('compleja', 'geografia'), 'El porcentaje de viviendas sin personas presentes de cada radio depende del ámbito, de los ocupados en el agro, de los hogares en vivienda cedida, de la población de 65 años y más y de los llegados en los últimos 5 años.', 'coef', { y: 'Viviendas sin personas' }],
  ['c-radios', M('media', 'geografia'), 'El porcentaje de viviendas sin personas presentes de cada radio depende del ámbito, de los ocupados en el agro, de los hogares en vivienda cedida, de la población de 65 años y más y de los llegados en los últimos 5 años.', 'scatter', { y: 'Viviendas sin personas', x: 'Ocupados en el agro' }],
  ['c-radios', M('media', 'geografia'), 'En el campo, más de la mitad de los hogares ocupa una vivienda cedida, contra el 6,6 % en la cabecera.', 'box', { x: 'Ámbito', y: 'Hogares en vivienda cedida' }],
  ['c-edad', M('simple', 'geografia'), 'La pirámide de Giles muestra una base todavía ancha: los menores de 15 años son el 23 % de la población.', 'pyramid', {}],
  ['c-part', M('simple', 'geografia'), 'San Andrés de Giles tiene 26.510 habitantes y una densidad de 23,5 habitantes por km².', 'kpi', {}],
  ['pinguinos', M('media'), 'Texto sin ninguna relación con la tabla: el habitar pampeano es una práctica situada.', null, {}],
];
const verbose = process.argv.includes('-v');
// lecturas puntuales: valores nombrados a medias, conceptos que la tabla no tiene y cifras contra el dato que la oración describe
let fails = 0;
const READS = [
  ['gapminder', 'África quedó por debajo de Europa.', (rd) => rd.levels.some((l) => l.level === 'África subsahariana' && l.partial) && rd.levels.some((l) => l.level === 'Europa y Asia central')],
  ['gapminder', 'Los países asiáticos crecieron más que los europeos.', (rd) => rd.levels.filter((l) => /^Asia/.test(l.level)).length === 2 && rd.levels.some((l) => /^Europa/.test(l.level))],
  ['gapminder', 'La mediana de la esperanza de vida es alta.', (rd) => !rd.levels.length],
  ['gapminder', 'El ingreso por habitante se relaciona con la esperanza de vida.', (rd) => rd.absent.some((a) => a.name === 'ingresos') && !rd.cols.some((o) => o.col.name === 'Población')],
  ['partidos', 'La Matanza es el partido más poblado.', (rd) => rd.absent.some((a) => a.name === 'población')],
  ['pinguinos', 'En la isla Biscoe los machos pesan en promedio 5.100 g.', (rd, t) => { const ck = checkNumbers(t, rd, null); return ck.numbers[0].ok && /Biscoe.*Macho/.test(ck.numbers[0].hits[0]); }],
  ['gapminder', 'En 2005 el promedio africano de esperanza de vida fue de 54 años contra 77 en Europa.', (rd, t) => { const ck = checkNumbers(t, rd, null); return !ck.numbers[0].ok && /África subsahariana» en 2005/.test(ck.numbers[0].near) && /Europa y Asia central» en 2005/.test(ck.numbers[1].near || ''); }],
  ['gapminder', 'El ingreso por habitante creció en todos los países.', (rd, t) => !checkNumbers(t, rd, null).claims.length],
  ['c-serie', 'En Giles la población de 65 años y más se mantiene cerca del 12 % desde 1980, mientras que en la provincia aumentó del 8,2 % al 12,1 %.', (rd, t) => { const ck = checkNumbers(t, rd, null); return ck.numbers.length >= 3 && ck.numbers.every((q) => q.ok); }],
  ['c-cond', 'En San Andrés de Giles, seis de cada diez hogares son propietarios de la vivienda que habitan, pero solo el 44 % tiene escritura; uno de cada cinco alquila y el 6,6 % ocupa una vivienda cedida por trabajo.', (rd, t) => { const tema = t.columns.find((c) => c.name === 'Tema'); const ck = checkNumbers(t, rd, { enc: {}, filters: [{ col: tema.key, op: 'eq', val: 'Tenencia de la vivienda' }] }); return ck.numbers.length === 4 && ck.numbers.every((q) => q.ok) && /Propia…/.test(ck.numbers[0].hits[0]); }],
  ['c-part', 'Entre 2010 y 2022 los partidos del interior crecieron más que los del conurbano: la mediana de la variación fue de 14,8 % en el interior contra 8,8 % en el conurbano.', (rd, t) => { const ck = checkNumbers(t, rd, null); return ck.numbers.length === 2 && ck.numbers.every((q) => q.ok && /mediana/.test(q.hits[0])) && rd.times.length === 2; }],
  ['c-part', 'Los partidos más envejecidos son los que menos crecieron: a mayor índice de envejecimiento, menor variación de la población entre 2010 y 2022.', (rd) => !rd.numbers.length && !rd.cols.some((o) => /^Población 20/.test(o.col.name))],
  ['c-radios', 'En el campo, más de la mitad de los hogares ocupa una vivienda cedida, contra el 6,6 % en la cabecera.', (rd, t) => { const ck = checkNumbers(t, rd, null); return ck.numbers.length >= 2 && ck.numbers.every((q) => q.ok); }],
  ['c-part', 'San Andrés de Giles tiene 26.510 habitantes y una densidad de 23,5 habitantes por km².', (rd, t) => { const ck = checkNumbers(t, rd, null); return ck.numbers.length === 2 && ck.numbers.every((q) => q.ok && /San Andrés de Giles/.test(q.hits[0])) && rd.cols.some((o) => o.col.name === 'Población 2022') && !rd.cols.some((o) => o.col.name === 'Población 2010'); }],
  ['c-part', 'San Andrés de Giles tiene 28.000 habitantes.', (rd, t) => !checkNumbers(t, rd, null).numbers[0].ok],
];
for (const [tid, text, test] of READS) {
  const rd = readPassage(text, T[tid]);
  let ok = false; try { ok = !!test(rd, T[tid]); } catch (e) { console.log('   ✗', e.message); }
  if (!ok) fails++;
  console.log(`${ok ? 'ok ' : 'MAL'} [lectura · ${tid}] «${text.slice(0, 70)}»`);
}
for (const [tid, mode, text, want, enc] of CASES) {
  const t = T[tid];
  const rd = readPassage(text, t);
  const props = proposeFromText(t, mode, rd);
  const p0 = props[0];
  const nameOf = (k) => (t.columns.find((c) => c.key === k) || {}).name || k;
  // want === null con canales vacíos: el texto no nombra nada de la tabla y no tiene que proponer nada
  const none = want === null && !Object.keys(enc).length && /sin ninguna relación/.test(text);
  let ok = none ? !p0 : !!p0 && (!want || p0.type === want);
  for (const [k, v] of Object.entries(enc)) { if (!p0) break; if (k === 'stack') ok = ok && p0.options.stack === v; else ok = ok && String(nameOf(p0.enc[k]) || '').startsWith(v); }
  // todas las propuestas tienen tipo y canales válidos, y su análisis corre
  for (const p of props) {
    const ty = CHART_TYPES.find((x) => x.id === p.type);
    if (!ty) { ok = false; console.log('   ✗ tipo inexistente', p.type); continue; }
    const miss = ty.enc.filter((e) => !e[3]).map((e) => e[0]).filter((k) => p.enc[k] == null);
    if (miss.length && !(miss.length === 1 && miss[0] === 'y' && ['count', 'pct'].includes(p.agg))) { ok = false; console.log('   ✗ faltan canales', p.type, miss); }
    if (p.analysis) { try { const r = runAnalysis(p.analysis.aid, t, p.analysis.params); if (r.blocks.length === 1 && r.blocks[0].type === 'warn') { ok = false; console.log('   ✗ análisis vacío', p.analysis.aid, r.blocks[0].text); } } catch (e) { ok = false; console.log('   ✗ análisis', p.analysis.aid, e.message); } }
  }
  if (!ok) fails++;
  console.log(`${ok ? 'ok ' : '✗  '} [${tid} · ${mode.level}] «${text.slice(0, 70)}…» → ${props.map((p) => `${p.type}(${Object.entries(p.enc).map(([k, v]) => `${k}=${Array.isArray(v) ? v.map(nameOf).join('+') : nameOf(v)}`).join(', ')}${p.options.stack ? `, ${p.options.stack}` : ''}${p.filters.length ? `, filtro ${p.filters.map((f) => f.op).join('/')}` : ''})`).join(' | ') || 'nada'}${want && p0 && p0.type !== want ? `   (se esperaba ${want})` : ''}`);
  if (verbose) {
    console.log(`      variables: ${rd.cols.map((o) => `${o.col.name} [${o.via}]`).join(', ') || '—'} · categorías: ${rd.levels.map((l) => l.level).join(', ') || '—'} · años: ${rd.times.map((x) => x.v + (x.inData ? '' : '?')).join(', ') || '—'} · intención: ${rd.intents.map((i) => `${i.id}(${i.score})`).join(', ') || '—'}`);
    const ck = checkNumbers(t, rd, p0);
    for (const q of ck.numbers) console.log(`      cifra ${q.raw}: ${q.ok ? '✓ ' + q.hits[0] : q.near ? '≈ cerca de ' + q.near : 'no encontrada'}`);
    for (const c of ck.claims) console.log(`      afirmación: ${c.ok ? '✓' : '✗'} ${c.text}`);
    if (p0) console.log(`      por qué: ${p0.why}`);
  }
}
console.log(`\n${CASES.length} textos; ${fails} con problemas`);
process.exit(fails ? 1 : 0);
