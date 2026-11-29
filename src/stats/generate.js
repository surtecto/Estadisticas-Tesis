// Generador de estadísticas: a partir de una tabla y del modo de trabajo (nivel × disciplina × destino) propone un
// plan de análisis y de gráficos, cada uno con su razón, y lo ejecuta. No reemplaza la decisión: la ordena.
//  - tableRoles: qué papel puede cumplir cada columna (tiempo, territorio, rótulo del caso, grupos, medidas…)
//  - buildPlan: las piezas del plan según el nivel, priorizadas por la disciplina y recortadas por el destino
//  - planFigures: las figuras (lámina o una por idea) que resultan de las piezas elegidas
import { colIndex, getCol, levelsOf, isNum, isCat } from '../data/table.js';
import { modeConfig, getLevel } from './modes.js';
import { geoFeatures, geoKey } from '../charts/geo.js';

const TIME_RE = /^(año|anio|ano|year|fecha|periodo|período|censo|mes|trimestre|semestre|campaña|ciclo)\b/i;
const DENOM_RE = /(poblaci|habitantes|personas|superficie|km2|km²|hect[aá]reas|\bha\b|viviendas|hogares|parcelas|padr[oó]n)/i;
const RATE_RE = /(tasa|promedio|media|índice|indice|esperanza|densidad|porcentaje|%|ratio|fecundidad|temperatura|edad|por )/i;
const ID_RE = /^(id|cod|c[oó]digo|clave|n[°ºo]\.?|nro\.?|orden|fid|objectid)\b/i;
const COUNT_RE = /^(personas|poblaci[oó]n|habitantes|casos|cantidad|frecuencia|total|n|hogares|viviendas|recuento|conteo|matr[ií]cula)\b/i;
const PRE_POST = [[/\b(pre|antes|inicial|inicio|base|t1|1\.?[ªa]? toma)\b/i, /\b(post|pos|despu[eé]s|final|fin|seguimiento|t2|2\.?[ªa]? toma)\b/i]];

const vals = (t, key) => { const j = colIndex(t, key); return t.rows.map((r) => r[j]).filter((v) => v != null); };
const distinct = (a) => new Set(a.map(String)).size;

// ---------- papeles de las columnas ----------
export function tableRoles(t, project = null) {
  const n = t.rows.length;
  const R = { n, time: null, geo: null, geoLevel: null, label: null, entity: null, cats: [], manyCats: [], nums: [], denoms: [], binaries: [], pairs: [], panelData: false, lastTime: null, weight: null, timeCount: 0, notes: [] };
  const info = t.columns.map((c) => { const v = vals(t, c.key); return { c, v, d: distinct(v) }; });
  // tiempo
  for (const o of info) {
    if (o.c.type === 'date') { R.time = o.c; break; }
  }
  if (!R.time) {
    for (const o of info) {
      if (o.c.type === 'text' || o.c.type === 'id' || o.d < 2) continue;
      const yearish = isNum(o.c) && o.v.length && o.v.every((x) => Number.isInteger(x) && x >= 1500 && x <= 2100);
      const sortedAsc = yearish && o.v.every((x, i) => !i || x >= o.v[i - 1]);
      if (TIME_RE.test(o.c.name) && (yearish || !isNum(o.c) || o.d <= 400)) { R.time = o.c; break; }
      if (yearish && (o.d < n * 0.5 || (sortedAsc && o.d === n && n >= 4))) { R.time = o.c; break; }
    }
  }
  // territorio: nombres que coinciden con la cartografía incluida (o la propia del proyecto)
  let bestGeo = 0;
  const levelsToTry = [...(project && project.geo ? ['custom'] : []), 'prov', 'dep-ba', 'dep'];
  for (const o of info) {
    if (isNum(o.c) || o.c.type === 'date' || o.c === R.time || o.d < 3) continue;
    const sample = [...new Set(o.v.map(String))].slice(0, 120);
    for (const lv of levelsToTry) {
      let G = null;
      try { G = geoFeatures(lv, project); } catch (e) { G = null; }
      if (!G) continue;
      const hit = sample.filter((s) => G.index.has(geoKey(s))).length;
      const rate = hit / sample.length;
      const bonus = /(partido|departamento|depto|provincia|municipio|distrito|jurisdicci|comuna)/i.test(o.c.name) ? 0.15 : 0;
      if (hit >= 3 && rate >= 0.6 && rate + bonus > bestGeo + (lv === 'dep' ? 0.05 : 0)) { bestGeo = rate + bonus; R.geo = o.c; R.geoLevel = lv; }
    }
  }
  // rótulo del caso (una fila por nombre) o entidad que se repite en el tiempo
  for (const o of info) {
    if (isNum(o.c) || o.c.type === 'date' || o.c === R.time) continue;
    if (o.d === n && n >= 3 && !R.label) R.label = o.c;
  }
  if (!R.label && R.geo && distinct(vals(t, R.geo.key)) === n) R.label = R.geo;
  if (R.time) {
    const td = distinct(vals(t, R.time.key));
    for (const o of info) {
      if (isNum(o.c) || o.c === R.time || o.c.type === 'date') continue;
      if (o.d >= 3 && o.d < n && Math.abs(o.d * td - n) <= n * 0.25) { if (!R.entity || o.d > distinct(vals(t, R.entity.key))) R.entity = o.c; }
    }
    R.timeCount = td;
    const tv = vals(t, R.time.key);
    R.lastTime = tv.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))[tv.length - 1];
    if (R.entity) R.panelData = true;
  }
  // tabla ya agregada: una columna de cantidades y el resto son claves cuya combinación no se repite
  // (la forma en que publican INDEC y los censos: una fila por edad × sexo × año con su cantidad de personas)
  const yearLike = (o) => isNum(o.c) && o.v.length && o.d <= 60 && o.v.every((x) => Number.isInteger(x) && x >= 1500 && x <= 2100);
  const cntO = info.find((o) => isNum(o.c) && o.c !== R.time && COUNT_RE.test(o.c.name) && o.v.every((x) => Number.isInteger(x) && x >= 0));
  if (cntO) {
    const rest = info.filter((o) => o !== cntO && o.c.type !== 'text');
    const keyLike = rest.length && rest.every((o) => !isNum(o.c) || o.d <= Math.min(40, Math.max(2, n * 0.5)) || o.c === R.time);
    const js = rest.map((o) => colIndex(t, o.c.key));
    const combos = new Set(t.rows.map((r) => js.map((j) => r[j]).join('|'))).size;
    if (keyLike && combos === n && n >= 4 && rest.some((o) => o.d < n)) R.weight = cntO.c;
  }
  // grupos y categorías (en una tabla agregada, las claves numéricas —edad, año— también son categorías con orden)
  for (const o of info) {
    if (o.c === R.time || o.c === R.weight) continue;
    if (!isCat(o.c) && !(R.weight && isNum(o.c))) continue;
    const lv = levelsOf(t, o.c.key).length;
    if (lv >= 2 && lv <= 12 && lv < n) { R.cats.push(o.c); if (lv === 2) R.binaries.push(o.c); }
    else if (lv > 12 && lv <= 80 && lv < n) R.manyCats.push(o.c);
  }
  // medidas
  for (const o of info) {
    if (!isNum(o.c) || o.c === R.time || ID_RE.test(o.c.name) || o.d < 2) continue;
    if (R.weight && o.c !== R.weight) continue;
    if (yearLike(o) && (TIME_RE.test(o.c.name) || o.d <= 12)) continue; // un año suelto no es una medida
    R.nums.push(o.c);
    if (DENOM_RE.test(o.c.name) && !RATE_RE.test(o.c.name)) R.denoms.push(o.c);
  }
  // pares antes–después
  for (let i = 0; i < R.nums.length; i++) for (let j = i + 1; j < R.nums.length; j++) {
    const a = R.nums[i].name, b = R.nums[j].name;
    for (const [pre, post] of PRE_POST) {
      if (pre.test(a) && post.test(b) && a.replace(pre, '').trim() === b.replace(post, '').trim()) R.pairs.push([R.nums[i], R.nums[j]]);
      else if (post.test(a) && pre.test(b) && a.replace(post, '').trim() === b.replace(pre, '').trim()) R.pairs.push([R.nums[j], R.nums[i]]);
    }
    // mismo nombre con dos años: «Población 2010» y «Población 2022»
    const ya = a.match(/(1[5-9]\d\d|20\d\d)/), yb = b.match(/(1[5-9]\d\d|20\d\d)/);
    if (ya && yb && ya[0] !== yb[0] && a.replace(ya[0], '').trim() === b.replace(yb[0], '').trim() && !R.pairs.some((p) => p.includes(R.nums[i]) && p.includes(R.nums[j]))) R.pairs.push(+ya[0] < +yb[0] ? [R.nums[i], R.nums[j]] : [R.nums[j], R.nums[i]]);
  }
  // una tabla ancha con años en columnas: no es una serie hasta que se pasa a formato largo
  const yearCols = t.columns.filter((c) => isNum(c) && /^(1[5-9]\d\d|20\d\d)$/.test(c.name.trim()));
  if (yearCols.length >= 3 && !R.time) R.notes.push(`La tabla tiene ${yearCols.length} columnas que son años (${yearCols[0].name}…${yearCols[yearCols.length - 1].name}): para ver la evolución, pasala a formato largo en Datos → Transformar → «Columnas a filas».`);
  return R;
}

// correlación de Pearson rápida entre dos columnas (para elegir la pareja más asociada)
function quickR(t, a, b, filter) {
  const ja = colIndex(t, a.key), jb = colIndex(t, b.key);
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  for (const r of t.rows) { if (filter && !filter(r)) continue; const x = r[ja], y = r[jb]; if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) continue; n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
  if (n < 4) return 0;
  const d = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
  return d ? (n * sxy - sx * sy) / d : 0;
}
function minGroup(t, g, y, filter) {
  const jg = colIndex(t, g.key), jy = y ? colIndex(t, y.key) : -1;
  const m = new Map();
  for (const r of t.rows) { if (filter && !filter(r)) continue; if (r[jg] == null || (jy >= 0 && r[jy] == null)) continue; m.set(String(r[jg]), (m.get(String(r[jg])) || 0) + 1); }
  return { k: m.size, min: m.size ? Math.min(...m.values()) : 0 };
}

// ---------- el plan ----------
// picks: { y: clave de la variable de interés, g: clave del grupo, xs: [claves explicativas] }
export function buildPlan(t, mode, picks = {}, project = null, opts = {}) {
  const boost = opts.boost || [];
  const C = modeConfig(mode);
  const R = tableRoles(t, project);
  const lvl = C.level.n;
  const ch = C.choice;
  const items = [];
  const notes = [...R.notes];
  const nm = (c) => (c ? c.name : '');
  const sn = (c) => (c ? c.name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim() : ''); // sin la unidad entre paréntesis: para títulos de panel
  // corte transversal en datos de panel: el último momento
  const useCross = !!(R.time && (R.panelData || R.weight) && R.timeCount > 1);
  const cross = useCross ? [{ col: R.time.key, op: 'eq', val: String(R.lastTime) }] : [];
  const crossFn = useCross ? ((j) => (r) => String(r[j]) === String(R.lastTime))(colIndex(t, R.time.key)) : null;
  const crossTxt = useCross ? ` (en ${R.lastTime})` : '';
  if (R.panelData) notes.push(`Cada ${nm(R.entity).toLowerCase()} aparece en varios momentos: los resúmenes, comparaciones y modelos usan el último (${R.lastTime}); la evolución usa toda la serie.`);

  const pickY = picks.y ? getCol(t, picks.y) : null;
  const pickG = picks.g ? getCol(t, picks.g) : null;
  const yNum = pickY && isNum(pickY) ? pickY : null;
  const yCat = pickY && !isNum(pickY) ? pickY : null;
  const measures = R.nums.filter((c) => !R.denoms.includes(c));
  const Y = yNum || measures[0] || R.nums[0] || null;
  const usableCats = R.cats.filter((c) => c !== yCat);
  const G = pickG || (yCat && lvl === 1 ? null : usableCats.find((c) => !Y || minGroup(t, c, Y, crossFn).min >= 3)) || usableCats[0] || null;
  const G2 = usableCats.find((c) => c !== G) || null;
  const others = R.nums.filter((c) => c !== Y);
  const X = Y && others.length ? others.map((c) => ({ c, r: Math.abs(quickR(t, Y, c, crossFn)) })).sort((a, b) => b.r - a.r)[0].c : null;
  const xs = (picks.xs && picks.xs.length ? picks.xs.map((k) => getCol(t, k)).filter(Boolean) : null);
  const caseName = R.label || R.entity || R.geo || null;
  const few = (R.panelData ? distinct(vals(t, R.entity.key)) : R.n) <= 40;
  const centerAgg = ch.center === 'mediana' ? 'median' : 'mean';
  const totalLike = (c) => c && !RATE_RE.test(c.name) && (getCol(t, c.key).unit !== '%');
  const sumOrCenter = (c) => (totalLike(c) && (R.denoms.includes(c) || /(total|cantidad|monto|importe|recaud|gasto|presupuesto|poblaci|superficie|casos|permisos|expedientes)/i.test(c.name)) ? 'sum' : centerAgg);
  const base = { legend: 'auto', ...(ch.values ? { showValues: true } : {}) };

  // con nombres largos las barras van acostadas: el rótulo se lee sin torcer la cabeza
  const longNames = (c) => { const lv = levelsOf(t, c.key); return lv.length > 3 && lv.reduce((a, l) => a + String(l).length, 0) / lv.length > 9; };
  let seq = 0;
  const add = (tag, o) => { items.push({ id: `i${++seq}`, tag, level: o.level || lvl, on: true, ...o }); };
  const A = (tag, aid, params, title, why, extra = {}) => add(tag, { kind: 'analysis', aid, params: { ...params, ...(extra.cross === false || !cross.length ? {} : { filters: cross }) }, title, why, level: extra.level });
  const F = (tag, type, enc, title, why, extra = {}) => {
    const e = {}; for (const k of Object.keys(enc)) if (enc[k] != null) e[k] = enc[k];
    add(tag, { kind: 'panel', type, enc: e, agg: extra.agg || 'sum', options: { ...base, ...(extra.options || {}) }, filters: extra.cross === false ? [] : cross.slice(), title, why, panelTitle: extra.panelTitle || '', level: extra.level, claim: extra.claim || '' });
  };

  // ======== tabla agregada: totales, composición y variación ========
  if (R.weight) {
    const Wc = R.weight;
    notes.push(`La tabla ya viene agregada: cada fila es una combinación de categorías con su cantidad («${nm(Wc)}»). Se describen totales, composiciones y variaciones; las pruebas sobre casos individuales (t, ANOVA, regresión) necesitan una fila por caso.`);
    if (useCross) notes.push(`Los totales y las composiciones usan el último momento (${R.lastTime}); la variación usa toda la serie.`);
    const keys = [...R.cats, ...R.manyCats].filter((c) => c !== Wc);
    const sex = keys.find((c) => /(sexo|g[eé]nero)/i.test(c.name) && levelsOf(t, c.key).length === 2);
    const age = keys.find((c) => /(edad|quinquenio|grupo etario)/i.test(c.name));
    const g0 = pickG || (yCat && yCat !== Wc ? yCat : null) || R.cats.find((c) => c !== age) || keys[0];
    for (const c of keys.slice(0, 3)) A('frecuencias', 'freq', { v: c.key, weight: Wc.key }, `${nm(Wc)} por ${nm(c)}${crossTxt}`, 'Totales y porcentajes de cada categoría, sumando la cantidad de cada fila.');
    if (sex && age) F('distribucion', 'pyramid', { y: age.key, color: sex.key, x: Wc.key }, `Pirámide: ${nm(Wc)} por ${nm(age)} y ${nm(sex)}${crossTxt}`, 'La estructura por edad y sexo: la forma de la pirámide resume la historia demográfica.', { options: { pyrPct: true }, panelTitle: `Estructura por edad y sexo${crossTxt}` });
    if (g0) {
      const k = levelsOf(t, g0.key).length;
      F('frecuencias', 'bar', { x: g0.key, y: Wc.key }, `Barras: ${nm(Wc)} por ${nm(g0)}${crossTxt}`, 'El total de cada categoría, ordenado.', { agg: 'sum', options: { sort: isNum(g0) ? '' : 'desc', showValues: k <= 12, ...(k > 6 && !isNum(g0) ? { orientation: 'h' } : {}) }, panelTitle: `${sn(Wc)} por ${sn(g0).toLowerCase()}` });
      if (k <= 5) F('composicion', C.purpose.id === 'divulgacion' ? 'waffle' : 'pie', { x: g0.key, y: Wc.key }, `Partes del total por ${nm(g0)}${crossTxt}`, 'Con pocas categorías, la parte del todo se lee de un vistazo.', { agg: 'sum', options: { showValues: true }, panelTitle: `Composición por ${sn(g0).toLowerCase()}` });
    }
    if (C.kpi) F('cifras', 'kpi', g0 && levelsOf(t, g0.key).length <= 4 ? { x: g0.key, y: Wc.key } : { vars: [Wc.key] }, `Cifras destacadas: ${nm(Wc)}${crossTxt}`, 'El total en cifras grandes.', { agg: 'sum', options: { showValues: true } });
    if (R.time && R.timeCount > 1) {
      const ser = g0 && levelsOf(t, g0.key).length <= 8 ? g0 : null;
      if (R.timeCount <= 40) A(lvl === 1 ? 'evolucion' : 'cambio', 'growth', { time: R.time.key, v: Wc.key, ...(ser ? { g: ser.key } : {}), agg: 'sum' }, `Variación de ${nm(Wc)}${ser ? ` por ${nm(ser)}` : ''}`, 'Variación absoluta y relativa y tasa media anual entre momentos (la exponencial es la de INDEC entre censos).', { cross: false });
      if (R.timeCount >= 3) F(lvl === 1 ? 'evolucion' : 'cambio', 'line', { x: R.time.key, y: Wc.key, color: ser ? ser.key : null }, `Líneas: ${nm(Wc)} en el tiempo${ser ? ` por ${nm(ser)}` : ''}`, 'El total en cada momento.', { agg: 'sum', cross: false, options: { points: true, endLabels: true }, panelTitle: `${sn(Wc)} en el tiempo` });
      else if (ser) F(lvl === 1 ? 'evolucion' : 'cambio', 'bar', { x: R.time.key, y: Wc.key, color: ser.key }, `Barras: ${nm(Wc)} en cada ${nm(R.time).toLowerCase()} por ${nm(ser)}`, 'Dos momentos lado a lado: con dos puntos una línea sugiere una continuidad que no se observó.', { agg: 'sum', cross: false, options: { stack: 'group', showValues: true }, panelTitle: `${sn(Wc)} por ${sn(R.time).toLowerCase()}` });
    }
    if (lvl >= 2) {
      const a = g0, b = keys.find((c) => c !== g0 && levelsOf(t, c.key).length <= 25);
      if (a && b) {
        A('cruce', 'crosstab', { row: b.key, col: a.key, pctBy: 'row', weight: Wc.key }, `${nm(a)} según ${nm(b)}${crossTxt}: tabla cruzada con las cantidades`, 'Si la composición cambia de una categoría a otra; con poblaciones grandes importa la V de Cramér, no el valor p.', { level: 2 });
        F('cruce', 'bar', { x: b.key, color: a.key, y: Wc.key }, `Barras al 100 %: ${nm(a)} dentro de cada ${nm(b)}`, 'Cada barra suma 100 %: se comparan composiciones, no tamaños.', { agg: 'sum', options: { stack: 'percent', ...(isNum(b) ? {} : { orientation: 'h' }) }, panelTitle: `${sn(a)} según ${sn(b).toLowerCase()}`, level: 2 });
      }
      if (R.time && R.timeCount > 1 && g0) F('cambio', 'bar', { x: R.time.key, color: g0.key, y: Wc.key }, `Composición por ${nm(g0)} en cada ${nm(R.time).toLowerCase()}`, 'Cómo cambia el reparto entre momentos, más allá del total.', { agg: 'sum', cross: false, options: { stack: 'percent' }, panelTitle: `Composición por ${sn(g0).toLowerCase()}`, level: 2 });
    }
  }

  // ======== nivel simple: describir ========
  if (!R.weight && (lvl === 1 || lvl >= 2)) {
    const L1 = lvl === 1;
    const numsShown = (yNum ? [yNum, ...R.nums.filter((c) => c !== yNum)] : R.nums).slice(0, L1 ? 8 : 6);
    if (numsShown.length) A('resumen', 'desc', { vars: numsShown.map((c) => c.key), ...(L1 ? { brief: true } : {}), ...(!L1 && G ? { by: G.key } : {}) }, L1 ? `Resumen de ${numsShown.length} variable${numsShown.length > 1 ? 's' : ''} numérica${numsShown.length > 1 ? 's' : ''}${crossTxt}` : `Descriptivos${G ? ` por ${nm(G)}` : ''}${crossTxt}`, L1 ? 'Centro, mínimo y máximo de cada medida: la primera tabla de cualquier trabajo.' : 'Centro, dispersión, forma y normalidad: lo que hay que mirar antes de elegir una prueba.');
    if (L1) {
      const catsShown = (yCat ? [yCat, ...usableCats] : [...(G ? [G] : []), ...usableCats.filter((c) => c !== G)]).slice(0, 3);
      for (const c of catsShown) A('frecuencias', 'freq', { v: c.key }, `Frecuencias de ${nm(c)}${crossTxt}`, ch.ci ? 'Cantidades y porcentajes con su intervalo de confianza: una muestra estima.' : 'Cuántos casos hay en cada categoría y qué parte del total representan.');
      const c0 = catsShown[0];
      if (c0) {
        const k = levelsOf(t, c0.key).length;
        const comp = ch.composition && k > 4 ? ch.composition : null;
        F('frecuencias', 'bar', { x: c0.key }, `Barras: casos por ${nm(c0)}`, 'Barras ordenadas de mayor a menor: comparar largos es lo que el ojo hace mejor.', { agg: 'count', options: { sort: 'desc', ...(k > 6 || longNames(c0) ? { orientation: 'h' } : {}), showValues: true }, panelTitle: `Casos por ${sn(c0).toLowerCase()}` });
        if (comp || k <= 5) F('composicion', comp || (C.purpose.id === 'divulgacion' ? 'waffle' : 'pie'), { x: c0.key }, `${comp === 'treemap' ? 'Mosaico' : C.purpose.id === 'divulgacion' ? 'Pictograma' : 'Torta'}: partes de ${nm(c0)}`, comp ? 'Partes de un total con muchas categorías: el área muestra el peso de cada una.' : 'Con pocas categorías, la parte del todo se lee de un vistazo.', { agg: 'count', options: { showValues: true }, panelTitle: `Composición por ${sn(c0).toLowerCase()}` });
      }
      if (Y && caseName && few) {
        F('ranking', ch.cat === 'dot' ? 'dot' : 'bar', { x: caseName.key, y: Y.key }, `Ranking de ${nm(Y)} por ${nm(caseName)}${crossTxt}`, 'Un caso por fila, ordenados: quién está arriba, quién abajo y cuánto los separa.', { agg: 'first', options: { sort: 'desc', orientation: 'h', ...(ch.cat === 'dot' ? { lollipop: true } : {}) }, panelTitle: `${sn(Y)} por ${sn(caseName).toLowerCase()}` });
      } else if (Y && R.manyCats[0] && !R.panelData) {
        F('ranking', 'bar', { x: R.manyCats[0].key, y: Y.key }, `Ranking de ${nm(Y)} por ${nm(R.manyCats[0])}`, 'Muchas categorías: barras horizontales ordenadas para poder leer los nombres.', { agg: sumOrCenter(Y), options: { sort: 'desc', orientation: 'h' } });
      }
      if (Y && (!caseName || !few || R.n > 15)) F('distribucion', 'hist', { y: Y.key }, `Histograma de ${nm(Y)}${crossTxt}`, 'La forma de la distribución: dónde se amontonan los casos y si hay valores sueltos.', { panelTitle: `Distribución de ${sn(Y).toLowerCase()}` });
      if (Y && G) F('promedios', ch.cat === 'dot' ? 'dot' : 'bar', { x: G.key, y: Y.key }, `${centerAgg === 'median' ? 'Mediana' : 'Promedio'} de ${nm(Y)} por ${nm(G)}${crossTxt}`, `El valor típico de cada grupo, sin prueba: describe, no afirma que la diferencia supere el azar.`, { agg: centerAgg, options: { sort: 'desc', showValues: true, ...(longNames(G) ? { orientation: 'h' } : {}) }, panelTitle: `${sn(Y)} por ${sn(G).toLowerCase()}` });
      const iCif = C.focus.indexOf('cifras');
      if (C.kpi || (iCif >= 0 && iCif <= 1)) {
        // las cifras de una misma tarjeta se resumen igual: todas totales o todas valores típicos
        const first = yNum || R.nums[0];
        const kv = first ? [first, ...R.nums.filter((c) => c !== first && sumOrCenter(c) === sumOrCenter(first))].slice(0, 3) : [];
        // una sola cifra dice poco: si hay un grupo de pocas categorías, una tarjeta por categoría con su parte del total
        if (kv.length === 1 && sumOrCenter(first) === 'sum' && G && levelsOf(t, G.key).length <= 6) F('cifras', 'kpi', { x: G.key, y: first.key }, `Cifras destacadas: ${nm(first)} por ${nm(G)}${crossTxt}`, 'El total de cada categoría en cifras grandes, con su parte del conjunto en el anillo.', { agg: 'sum', options: { kpiShape: 'ring', showValues: true } });
        else if (kv.length) F('cifras', 'kpi', { vars: kv.map((c) => c.key) }, `Cifras destacadas: ${kv.map(nm).join(', ')}${crossTxt}`, `${sumOrCenter(first) === 'sum' ? 'Totales' : centerAgg === 'median' ? 'Medianas' : 'Promedios'} en cifras grandes para la primera hoja; necesitan una comparación al lado para decir si es mucho o poco.`, { agg: sumOrCenter(first), options: { kpiShape: 'bar', showValues: true } });
        else if (usableCats.length) F('cifras', 'kpi', { x: usableCats[0].key }, `Cifras destacadas: casos por ${nm(usableCats[0])}`, 'La cantidad de cada categoría como cifra grande con su parte del total.', { agg: 'count', options: { showValues: true } });
      }
    }
    // evolución (todos los niveles: en el simple, descriptiva)
    if (R.time && Y && R.timeCount > 1) {
      // con una serie larga (días, meses) no se parte por categorías que cambian de un momento a otro
      const series = R.timeCount > 60 ? null : (R.cats.find((c) => c !== yCat && levelsOf(t, c.key).length <= 8) || (R.entity && distinct(vals(t, R.entity.key)) <= 8 ? R.entity : null));
      const agg = sumOrCenter(Y);
      if (R.timeCount > 40) notes.push(`La serie tiene ${R.timeCount} momentos: no se arma la tabla de variación período a período (sería ilegible); agrupá por año o por mes en Datos si la necesitás.`);
      else A(L1 ? 'evolucion' : 'cambio', 'growth', { time: R.time.key, v: Y.key, ...(series ? { g: series.key } : {}), agg: agg === 'sum' ? 'sum' : 'mean' }, `Variación de ${nm(Y)} en el tiempo${series ? ` por ${nm(series)}` : ''}`, 'Variación absoluta y relativa y tasa media anual entre períodos (la tasa exponencial es la que usa INDEC entre censos).', { cross: false });
      F(L1 ? 'evolucion' : 'cambio', ch.time || 'line', { x: R.time.key, y: Y.key, color: series ? series.key : null }, `Líneas: ${nm(Y)} en el tiempo${series ? ` por ${nm(series)}` : ''}`, 'El cambio a lo largo del tiempo, con el nombre al final de cada línea.', { agg: agg === 'sum' ? 'sum' : 'mean', cross: false, options: { points: R.timeCount <= 60, endLabels: true }, panelTitle: `${sn(Y)} en el tiempo` });
    }
    // mapa
    if (R.geo && Y) {
      const den = ch.rate && totalLike(Y) ? R.denoms.find((c) => c !== Y) : null;
      const isArea = den && /(superficie|km|hect|\bha\b)/i.test(den.name);
      F('mapa', 'map', { geo: R.geo.key, y: Y.key, size: den && lvl >= 1 ? den.key : null }, `Mapa: ${nm(Y)}${den ? ` por ${isArea ? 'unidad de superficie' : nm(den).toLowerCase()}` : ''}${crossTxt}`, den ? 'Coroplético de una tasa: los totales solo dibujan el tamaño de cada unidad.' : (totalLike(Y) ? 'Coroplético por clases. Es un total: sin un denominador (población, superficie) las unidades grandes dominan la lectura.' : 'Coroplético por clases con cortes naturales: dónde están los valores altos y los bajos.'), { options: { geoLevel: R.geoLevel, mapMode: 'classes', classes: 5, breakMethod: ch.breaks || 'jenks', ...(den ? { rate: isArea ? 1 : 1000 } : {}), mapLabels: 5 }, panelTitle: `${sn(Y)}${den ? ' (tasa)' : ''}` });
    }
  }

  // ======== nivel medio: comparar y relacionar ========
  if (!R.weight && lvl >= 2) {
    if (Y && G) {
      const mg = minGroup(t, G, Y, crossFn);
      if (mg.k >= 2 && mg.min >= 2) {
        A('grupos', mg.k === 2 ? 'compare2' : 'compareK', { y: Y.key, g: G.key }, `${nm(Y)} según ${nm(G)}${crossTxt}: ${mg.k === 2 ? 't de Welch o Mann–Whitney' : 'ANOVA o Kruskal–Wallis'}`, mg.k === 2 ? 'Dos grupos: se revisan los supuestos y se informa la prueba que corresponde, con tamaño del efecto.' : `${mg.k} grupos: prueba global y comparaciones de a pares con corrección.`, { level: 2 });
        F('grupos', ch.group || 'box', { x: G.key, y: Y.key, color: G.key }, `${ch.group === 'violin' ? 'Violines' : ch.group === 'meanci' ? 'Medias con intervalos' : 'Cajas'}: ${nm(Y)} por ${nm(G)}`, ch.group === 'meanci' ? 'Medias con su intervalo de confianza del 95 %.' : 'La distribución completa de cada grupo con los casos encima: no esconde el tamaño de la muestra.', { options: { ...(ch.group === 'meanci' ? {} : { points: mg.min < 200, annotate: mg.k <= 5 ? 'brackets' : '' }), legend: 'none' }, panelTitle: `${sn(Y)} por ${sn(G).toLowerCase()}`, level: 2 });
        if (mg.min < 10) notes.push(`En «${nm(G)}» hay grupos con menos de 10 casos: las pruebas tienen poca potencia y las cajas aparentan una precisión que no hay.`);
      }
    }
    const cA = yCat || G, cB = yCat ? G : G2;
    if (cA && cB && cA !== cB) {
      A('cruce', 'crosstab', { row: cB.key, col: cA.key, pctBy: 'row' }, `${nm(cA)} según ${nm(cB)}${crossTxt}: tabla cruzada y χ²`, 'Si el reparto de una categoría cambia según la otra, con V de Cramér como tamaño de la asociación.', { level: 2 });
      F('cruce', ch.twoCat === 'heatmap' ? 'heatmap' : 'bar', ch.twoCat === 'heatmap' ? { x: cA.key, y: cB.key } : { x: cB.key, color: cA.key }, `${ch.twoCat === 'heatmap' ? 'Mapa de calor' : 'Barras al 100 %'}: ${nm(cA)} dentro de cada ${nm(cB)}`, ch.twoCat === 'heatmap' ? 'La matriz de cantidades con color: dónde se concentran los casos.' : 'Cada barra suma 100 %: se comparan composiciones, no tamaños.', { agg: 'count', options: ch.twoCat === 'heatmap' ? { cellValues: true, heatPct: 'row' } : { stack: 'percent', orientation: 'h' }, panelTitle: `${sn(cA)} según ${sn(cB).toLowerCase()}`, level: 2 });
    }
    if (Y && X) {
      A('relacion', 'corr', { vars: [X.key, Y.key], method: ch.corr || 'pearson' }, `Relación entre ${nm(X)} y ${nm(Y)}${crossTxt} (${ch.corr === 'spearman' ? 'Spearman' : 'Pearson'})`, `Es la medida más asociada con ${nm(Y)} entre las de la tabla. ${ch.corr === 'spearman' ? 'Spearman no exige linealidad ni se deja arrastrar por un caso extremo.' : 'Pearson mide la relación lineal: mirá la nube antes de leer el coeficiente.'}`, { level: 2 });
      F('relacion', 'scatter', { x: X.key, y: Y.key, color: G ? G.key : null, label: caseName && few ? caseName.key : null }, `Dispersión: ${nm(Y)} según ${nm(X)}`, 'Cada caso es un punto; la recta con su banda muestra la tendencia y su incertidumbre.', { options: { trend: 'linear', band: true, annotate: 'stats', trendBy: 'all' }, panelTitle: `${sn(Y)} y ${sn(X).toLowerCase()}`, level: 2 });
    }
    for (const [a, b] of R.pairs.slice(0, 1)) {
      A('antesdespues', 'paired', { a: a.key, b: b.key }, `Antes y después: ${nm(a)} y ${nm(b)}`, 'Dos mediciones del mismo caso: se analiza la diferencia de cada uno, no los dos promedios.', { level: 2 });
      F('antesdespues', 'slope', { label: caseName ? caseName.key : null, y: a.key, y2: b.key, color: G ? G.key : null }, `Pendientes: de ${nm(a)} a ${nm(b)}`, 'Una línea por caso: quién sube, quién baja y cuánto.', { panelTitle: 'Antes y después', level: 2 });
    }
  }

  // ======== nivel complejo: modelar y estructurar ========
  if (!R.weight && lvl >= 3) {
    const mv = (xs ? xs.filter(isNum) : (Y ? [Y, ...others] : R.nums)).slice(0, 8);
    if (mv.length >= 3) {
      A('matriz', 'corr', { vars: mv.map((c) => c.key), method: ch.corr || 'pearson', adjust: 'holm' }, `Matriz de correlaciones de ${mv.length} variables${crossTxt}`, 'Todas las parejas a la vez, con los valores p corregidos (Holm) porque son muchas pruebas.', { level: 3 });
      F('matriz', 'corr', { vars: mv.map((c) => c.key) }, 'Matriz de correlaciones', 'Rojo y azul para el signo, intensidad para la fuerza: se ven los bloques de variables que van juntas.', { options: { corrMethod: ch.corr || 'pearson', triangle: true, cellValues: true }, panelTitle: 'Correlaciones', level: 3 });
    }
    if (Y) {
      const preds = (xs || [...others.map((c) => ({ c, r: Math.abs(quickR(t, Y, c, crossFn)) })).sort((a, b) => b.r - a.r).slice(0, 4).map((o) => o.c), ...(G ? [G] : [])]).filter((c) => c !== Y);
      // dos predictores casi idénticos entre sí vuelven inestables los coeficientes: se deja el más asociado
      const kept = [];
      for (const c of preds) { if (isNum(c) && kept.some((k) => isNum(k) && Math.abs(quickR(t, k, c, crossFn)) > 0.9)) { notes.push(`«${c.name}» quedó fuera de la regresión: se mueve casi igual que otro predictor (colinealidad).`); continue; } kept.push(c); }
      if (kept.length) {
        A('regresion', 'reg', { y: Y.key, xs: kept.map((c) => c.key) }, `Regresión de ${nm(Y)} sobre ${kept.map(nm).join(', ')}${crossTxt}`, 'Cuánto se asocia cada variable con el resultado a igualdad de las demás, con diagnóstico de residuos y colinealidad.', { level: 3 });
        F('regresion', 'coef', { y: Y.key, xs: kept.map((c) => c.key) }, `Coeficientes del modelo de ${nm(Y)}`, 'Cada coeficiente con su intervalo: los que cruzan el cero no se distinguen del azar.', { options: { coefStd: true }, panelTitle: `Modelo de ${sn(Y).toLowerCase()}`, level: 3 });
      }
    }
    // el ANOVA factorial necesita casos en todas las combinaciones de los dos factores
    const fullCross = (a, b) => { const ja = colIndex(t, a.key), jb = colIndex(t, b.key), jy = colIndex(t, Y.key); const m = new Map(); for (const r of t.rows) { if (crossFn && !crossFn(r)) continue; if (r[ja] == null || r[jb] == null || r[jy] == null) continue; const k = `${r[ja]}|${r[jb]}`; m.set(k, (m.get(k) || 0) + 1); } const la = new Set(), lb = new Set(); for (const k of m.keys()) { const [x, z] = k.split('|'); la.add(x); lb.add(z); } return la.size >= 2 && lb.size >= 2 && m.size === la.size * lb.size && Math.min(...m.values()) >= 2; };
    let FA = null, FB = null;
    if (Y && G) for (const b of usableCats) { if (b !== G && fullCross(G, b)) { FA = G; FB = b; break; } }
    if (Y && G && G2 && !FA) notes.push(`No se propone el ANOVA factorial: no hay casos en todas las combinaciones de «${nm(G)}» con otro factor.`);
    if (FA) {
      const G2 = FB;
      A('factorial', 'anova2', { y: Y.key, a: G.key, b: G2.key }, `ANOVA factorial: ${nm(Y)} según ${nm(G)} y ${nm(G2)}${crossTxt}`, 'Dos factores a la vez: lo que importa es si el efecto de uno depende del otro (interacción).', { level: 3 });
      F('factorial', 'meanci', { x: G.key, y: Y.key, color: G2.key }, `Medias de ${nm(Y)} por ${nm(G)} y ${nm(G2)}`, 'Si las líneas no son paralelas, hay interacción.', { options: { connect: true }, panelTitle: `${sn(G)} × ${sn(G2)}`, level: 3 });
    }
    const pv = (xs ? xs.filter(isNum) : R.nums).slice(0, 10);
    const nCases = R.panelData ? distinct(vals(t, R.entity.key)) : R.n;
    if (pv.length >= 3 && nCases > pv.length + 2) {
      A('componentes', 'pca', { vars: pv.map((c) => c.key), ...(caseName ? { label: caseName.key } : {}) }, `Componentes principales de ${pv.length} variables${crossTxt}`, 'Resume varias medidas en pocos ejes: sirve para armar un índice o para ver qué variables dicen lo mismo.', { level: 3 });
      F('componentes', 'biplot', { vars: pv.map((c) => c.key), color: G ? G.key : null, label: caseName && few ? caseName.key : null }, 'Biplot de componentes principales', 'Casos y variables en el mismo plano: las flechas que apuntan juntas miden cosas parecidas.', { panelTitle: 'Componentes principales', level: 3 });
    }
    if (pv.length >= 2 && nCases >= 12) {
      const k = nCases >= 60 ? 4 : 3;
      A('tipologia', 'kmeans', { vars: pv.slice(0, 6).map((c) => c.key), k }, `Tipología: ${k} conglomerados con ${Math.min(6, pv.length)} variables${crossTxt}`, 'Agrupa los casos que se parecen en varias medidas a la vez: una tipología para discutir, no una clasificación natural.', { level: 3 });
      F('perfiles', 'parallel', { vars: pv.slice(0, 6).map((c) => c.key), color: G ? G.key : null }, 'Coordenadas paralelas: el perfil de cada caso', 'Cada línea es un caso que atraviesa todas las variables: se ven los perfiles típicos y los raros.', { panelTitle: 'Perfiles', level: 3 });
    }
    const bin = (yCat && levelsOf(t, yCat.key).length === 2 ? yCat : null) || (['sociales', 'salud', 'educacion'].includes(C.discipline.id) ? (R.binaries.find((c) => c !== G) || R.binaries[0] || null) : null);
    if (bin) {
      const px = (xs || [...R.nums.slice(0, 3), ...usableCats.filter((c) => c !== bin).slice(0, 1)]).filter((c) => c !== bin);
      const ev = levelsOf(t, bin.key)[1];
      if (px.length) {
        A('logistica', 'logit', { y: bin.key, event: ev, xs: px.map((c) => c.key) }, `Regresión logística: «${ev}» de ${nm(bin)}${crossTxt}`, 'Para un resultado de dos valores: cuánto cambia la chance con cada predictor, a igualdad de los demás.', { level: 3 });
        F('logistica', 'coef', { y: bin.key, xs: px.map((c) => c.key) }, `Razones de odds para «${ev}»`, 'Cada razón de odds con su intervalo: las que cruzan el 1 no se distinguen del azar.', { options: { logistic: true, event: ev }, panelTitle: `Chance de «${ev}»`, level: 3 });
      }
    }
  }

  // ---- prioridad de la disciplina y recorte del destino
  const order = (tag) => { const i = C.focus.indexOf(tag); return i < 0 ? 99 : i; };
  // en los niveles medio y complejo, lo propio del nivel va antes que lo descriptivo que se arrastra
  const rank = (it) => (boost.includes(it.tag) ? -200 + boost.indexOf(it.tag) : 0) + (lvl > 1 && it.level < lvl && !['mapa', 'cambio'].includes(it.tag) ? 50 : 0) + order(it.tag) + (it.level > lvl ? 100 : 0);
  for (const it of items) if (boost.includes(it.tag)) it.fromText = true;
  items.forEach((it, i) => { it._i = i; if (it.level == null) it.level = lvl; });
  // el nivel de cada pieza: las descriptivas son de nivel 1 aunque el modo sea más alto
  for (const it of items) if (['resumen', 'frecuencias', 'composicion', 'ranking', 'distribucion', 'promedios', 'cifras', 'evolucion'].includes(it.tag)) it.level = 1;
  for (const it of items) if (it.tag === 'cambio' || (it.tag === 'mapa' && lvl > 1)) it.level = Math.min(lvl, 2);
  items.sort((a, b) => rank(a) - rank(b) || a._i - b._i);
  let panels = 0;
  for (const it of items) { if (it.kind !== 'panel') continue; panels++; if (panels > C.maxPanels) it.on = false; }
  // las cifras destacadas abren la figura cuando el destino las pide
  if (C.kpi) { const k = items.findIndex((it) => it.kind === 'panel' && it.type === 'kpi'); if (k > 0) { const [it] = items.splice(k, 1); it.on = true; items.unshift(it); let n = 0; for (const x of items) if (x.kind === 'panel') { n++; x.on = n <= C.maxPanels; } } }
  for (const it of items) delete it._i;
  if (!items.length) notes.push('No se encontraron variables para este nivel: revisá en Datos que las columnas numéricas y las categóricas tengan el tipo correcto.');
  const has = (n) => items.some((it) => it.kind === 'analysis' && it.level >= n);
  if (lvl >= 2 && !has(2) && !R.weight) {
    // no hay con qué comparar: se ofrece el plan descriptivo y se dice por qué
    const p1 = buildPlan(t, { ...mode, level: 'simple' }, picks, project, opts);
    p1.notes.unshift(`Con estas columnas no hay con qué armar el nivel ${C.level.adj}: para comparar hace falta una medida y un grupo, dos categorías o dos medidas. Se propone el plan descriptivo.`);
    p1.downgraded = true;
    return p1;
  }
  if (lvl >= 3 && !has(3)) notes.push(R.weight ? 'El nivel complejo no agrega nada sobre una tabla agregada: los modelos necesitan una fila por caso.' : 'Para el nivel complejo hacen falta al menos tres medidas, o una medida con dos factores: se propone lo que alcanza del nivel medio.');
  return { items, notes, roles: R, config: C, picks: { y: pickY ? pickY.key : Y ? Y.key : null, g: G ? G.key : null } };
}

// ---------- figuras que resultan del plan ----------
// Los gráficos que necesitan ancho (coeficientes con nombres largos, biplots, coordenadas paralelas, cifras) ocupan la
// fila entera; los demás van de a dos. Cuando las filas no entran en la página del destino, el plan se reparte en
// varias láminas en lugar de apretar los paneles.
const WIDE = new Set(['coef', 'biplot', 'parallel', 'sankey', 'timeline', 'gantt', 'range', 'table', 'kpi', 'pyramid']);
const TALL = new Set(['map', 'biplot', 'corr', 'pyramid']);
const PAGE_MAX = 247; // alto de la caja de texto de una A4 con márgenes de tesis
export function planFigures(plan, { layout = null, media = null } = {}) {
  const C = plan.config;
  const panels = plan.items.filter((it) => it.kind === 'panel' && it.on);
  const lay = layout || C.layout;
  const mk = (it) => ({ id: `P${Math.random().toString(36).slice(2, 8)}`, tableId: null, type: it.type, enc: { ...it.enc }, agg: it.agg, filters: (it.filters || []).map((f) => ({ ...f })), options: { ...it.options }, title: it.panelTitle || '', span: 1 });
  if (!panels.length) return [];
  if (lay === 'separadas') return panels.map((it) => ({ name: it.panelTitle || it.title.replace(/^[^:]+:\s*/, '').slice(0, 60), panels: [{ ...mk(it), title: '' }], cols: 1, title: it.panelTitle || '', item: it, h: null }));
  const w = media ? media.page.w : 160;
  const print = !media || media.kind === 'print';
  const cols = w < 120 ? 1 : 2;
  const k = Math.max(0.75, Math.min(1.6, w / 160));
  // filas
  const rows = []; let pending = null;
  for (const it of panels) {
    if (cols === 1 || WIDE.has(it.type)) rows.push([it]);
    else if (pending) { pending.push(it); pending = null; }
    else { pending = [it]; rows.push(pending); }
  }
  const hOf = (row) => k * (row.length === 1 && row[0].type === 'kpi' ? 44 : row.some((i) => TALL.has(i.type)) ? (row.length === 1 ? (WIDE.has(row[0].type) || cols === 1 ? (row[0].type === 'pyramid' ? 88 : 96) : 74) : 84) : row.length === 1 ? (cols === 1 ? 62 : WIDE.has(row[0].type) ? 74 : 60) : 68);
  const head = 24 * k;
  const maxH = print ? Math.max(media ? media.page.h : 110, Math.min(PAGE_MAX, w * 1.55)) - head : null;
  const maxRows = print ? 99 : 2;
  const figs = []; let cur = { rows: [], h: 0 };
  for (const row of rows) {
    const h = hOf(row);
    if (cur.rows.length && ((maxH && cur.h + h > maxH) || cur.rows.length >= maxRows)) { figs.push(cur); cur = { rows: [], h: 0 }; }
    cur.rows.push(row); cur.h += h;
  }
  if (cur.rows.length) figs.push(cur);
  return figs.map((f, i) => {
    const ps = f.rows.flatMap((row) => row.map((it) => ({ ...mk(it), span: row.length === 1 ? cols : 1 })));
    const items = f.rows.flat();
    return { name: `${C.level.name}: ${C.level.verb.toLowerCase()}${figs.length > 1 ? ` (${i + 1} de ${figs.length})` : ''}`, panels: ps, cols, title: '', h: print ? Math.round(f.h + head) : null, items, part: figs.length > 1 ? [i + 1, figs.length] : null, item: ps.length === 1 ? items[0] : null };
  });
}
// tamaño de página (mm) para una figura del plan en el destino elegido
export function pageFor(fig, media) {
  if (media.kind === 'screen') return null; // las pantallas tienen proporción fija
  if (fig.h) return { w: media.page.w, h: Math.max(Math.round(media.page.h * 0.55), fig.h) };
  const tall = fig.panels.some((p) => TALL.has(p.type));
  return { w: media.page.w, h: Math.round(Math.min(media.page.h * (tall ? 1.25 : 1), media.page.w * (tall ? 0.95 : 0.7))) };
}
export { getLevel };
