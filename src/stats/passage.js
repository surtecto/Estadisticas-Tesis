// Del texto al gráfico: lee el fragmento que la figura va a acompañar (un párrafo de la tesis, del informe, de la
// clase) y lo usa para decidir cómo tiene que ser el gráfico de esa tabla.
//  - readPassage: qué variables, categorías y momentos nombra el texto, qué cifras cita y qué quiere decir con ellas
//    (evolución, comparación, relación, composición, distribución, ranking, territorio, tipología, modelo…)
//  - proposeFromText: hasta tres gráficos que responden a esa lectura, cada uno con su razón y su análisis
//  - checkNumbers: busca cada cifra del texto en los datos (promedios, totales, porcentajes, variaciones) y dice
//    cuál encontró y cuál no
// Es una lectura por reglas, sin servicios externos: no «entiende» el párrafo, reconoce en él las palabras de la tabla
// y los giros con que el castellano dice cada operación. Por eso muestra todo lo que leyó y deja corregirlo.
import { colIndex, getCol, levelsOf, isNum, isCat, rowFilter, aggregate } from '../data/table.js';
import { tableRoles } from './generate.js';
import { modeConfig, CHART_LEVEL } from './modes.js';

export const norm = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const STOP = new Set('de la el los las un una unos unas y o u e en del al por para con sin que se su sus lo le les es son fue fueron era eran ser como mas menos muy entre sobre hasta desde este esta estos estas ese esa esos esas a ni no si ya tambien pero cada segun total cantidad numero valor valores tipo clase nombre dato datos'.split(' '));
// raíz aproximada: sin plural ni género (habitantes → habitant, urbanas → urban)
export function stem(w) {
  let s = norm(w);
  if (s.length > 4 && s.endsWith('es')) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith('s') && !s.endsWith('is')) s = s.slice(0, -1);
  if (s.length > 4 && /[oae]$/.test(s)) s = s.slice(0, -1);
  return s;
}
function tokenize(text) {
  const out = []; const re = /[\p{L}\d][\p{L}\d²³/]*/gu; let m;
  while ((m = re.exec(text))) out.push({ w: m[0], s: stem(m[0]), i: m.index, j: m.index + m[0].length });
  return out;
}
// conceptos: si el nombre de la columna contiene la clave, estas palabras del texto la nombran
const SYN = [
  [/poblaci|habitant|personas/, ['poblacion', 'habitante', 'persona', 'poblador', 'vecino', 'demografico', 'residente', 'poblado', 'poblada']],
  [/superfic|area|hectarea|km/, ['superficie', 'area', 'extension', 'hectarea', 'tamano']],
  [/^(ano|anio|censo|fecha|periodo|mes)\b/, ['ano', 'censo', 'periodo', 'decada', 'siglo', 'fecha', 'intercensal']],
  [/sexo|genero/, ['sexo', 'genero', 'varon', 'mujer', 'hombre', 'masculino', 'femenino']],
  [/edad|etari/, ['edad', 'joven', 'adulto', 'nino', 'anciano', 'etario', 'envejecimiento']],
  [/esperanza de vida/, ['esperanza', 'longevidad']],
  [/fecundidad|natalidad/, ['fecundidad', 'hijo', 'natalidad', 'nacimiento']],
  [/temperatura/, ['temperatura', 'calor', 'frio', 'termico']],
  [/precipitaci|lluvia/, ['precipitacion', 'lluvia', 'pluvial', 'llovio']],
  [/masa|peso/, ['masa', 'peso', 'pesado', 'liviano', 'pesan', 'pesa', 'pesaba', 'pesaron']],
  [/partido|municipio|departamento|distrito/, ['partido', 'municipio', 'distrito', 'departamento', 'comuna']],
  [/provincia/, ['provincia', 'jurisdiccion']],
  [/region|continente/, ['region', 'continente']],
  [/ingreso|salario|sueldo/, ['ingreso', 'salario', 'sueldo', 'renta']],
  [/densidad/, ['densidad']],
  [/vivienda|hogar/, ['vivienda', 'casa', 'hogar']],
  [/zona|zonificaci/, ['zona', 'zonificacion']],
  [/\buso\b|destino/, ['uso', 'destino']],
  [/especie/, ['especie']],
  [/isla/, ['isla']],
  [/altura|alto\b/, ['altura', 'nivel', 'piso']],
  [/monto|importe|recaud|presupuesto|gasto/, ['monto', 'importe', 'recaudacion', 'presupuesto', 'gasto', 'inversion', 'pesos']],
  [/nota|calificaci|puntaje/, ['nota', 'calificacion', 'puntaje', 'rendimiento', 'desempeno']],
  [/pib|pbi|producto bruto|producto interno/, ['pib', 'pbi', 'producto']],
  [/pobreza|nbi|indigencia/, ['pobreza', 'pobre', 'nbi', 'indigencia']],
  [/desocupa|desemple|emple|ocupa|activ/, ['desempleo', 'desocupacion', 'empleo', 'ocupacion', 'desocupado', 'ocupado']],
  [/mortalidad|defunci/, ['mortalidad', 'defuncion', 'muerte']],
  [/escolar|educaci|instrucci|alfabet/, ['escolaridad', 'educacion', 'instruccion', 'alfabetizacion', 'analfabetismo']],
  [/precio|valor del suelo|alquiler/, ['precio', 'alquiler']],
].map(([re, ws]) => [re, ws.map(stem), ws[0]]);
// nombres con que el texto cita cada concepto, para avisar cuando la tabla no lo tiene
const CONCEPT_NAME = { poblacion: 'población', pib: 'PIB', ingreso: 'ingresos', pobreza: 'pobreza', desempleo: 'empleo', mortalidad: 'mortalidad', escolaridad: 'educación', densidad: 'densidad', superficie: 'superficie', temperatura: 'temperatura', precipitacion: 'precipitación', fecundidad: 'fecundidad', esperanza: 'esperanza de vida' };
const GENT_REST = /^(n[oa]s?|e[oa]s?|tic[oa]s?|ens(e|es)|in[oa]s?|an[oa]s?)$/;
const NOT_GENT = new Set(['mediana', 'medianas', 'mediano', 'medianos', 'medios', 'medias']);

// ---------- qué quiere decir el texto ----------
const INTENTS = {
  evolucion: { name: 'Evolución en el tiempo', re: [/\baument\w*/g, /\bcrec\w+/g, /\bdisminu\w+/g, /\bdescen\w+/g, /\bdecrec\w+/g, /\bcay(o|eron)\b/g, /\bbaj(o|aron|a)\b/g, /\bsub(io|ieron)\b/g, /\bevoluc\w+/g, /\btendencia\w*/g, /\ba lo largo\b/g, /\bentre (1[5-9]|20)\d\d y (1[5-9]|20)\d\d\b/g, /\bdesde (1[5-9]|20)\d\d\b/g, /\bduplic\w+/g, /\btriplic\w+/g, /\bvariacion\w*/g, /\bintercensal\w*/g, /\bincrement\w+/g, /\breduc(cion|jo|ido|e)\w*/g, /\bcambi(o|aron|a)\b/g, /\bserie\w*/g, /\banual\w*/g, /\bdecada\w*/g, /\bse mant(uv|ien|en)\w+/g, /\bestabl\w+/g, /\bpaso de\b/g, /\bcrecimiento\b/g] },
  comparacion: { name: 'Comparación entre grupos', re: [/\b(mayor|menor|mas|menos) [\w ]{0,24}?\bque\b/g, /\bsuper(a|an|o|aron)\b/g, /\bdifier\w+/g, /\bdiferencia\w*/g, /\bfrente a\b/g, /\ben comparacion\b/g, /\bcompar\w+/g, /\bmientras que\b/g, /\brespecto (de|a)\b/g, /\ben cambio\b/g, /\bmas (alt|baj|grand|pequen|pesad|livian|larg|cort)\w+/g, /\bdobl(e|a|an)\b/g, /\bcontrast\w+/g, /\bbrecha\w*/g, /\bdesigual\w*/g, /\bpor encima\b/g, /\bpor debajo\b/g, /\bcontra\b/g] },
  relacion: { name: 'Relación entre dos medidas', re: [/\brelacion\w*/g, /\basoci\w+/g, /\bcorrelac\w+/g, /\ba mayor\b/g, /\ba menor\b/g, /\ba medida que\b/g, /\bcuanto (mas|mayor|menor|menos)\b/g, /\bdepend\w+/g, /\bvincul\w+/g, /\bse correspond\w+/g, /\binversament\w*/g, /\bproporcional\w*/g, /\bvan junt\w+/g, /\bacompan\w+/g, /\ben funcion de\b/g, /\ba (mayor|menor|mas|menos) [^.;:]{1,60}?, (mayor|menor|mas|menos)\b/g] },
  composicion: { name: 'Partes de un total', re: [/%/g, /\bpor ?ciento\b/g, /\bporcentaje\w*/g, /\bproporcion\w*/g, /\bmayoria\b/g, /\bminoria\b/g, /\bla mitad\b/g, /\bun tercio\b/g, /\bdos tercios\b/g, /\bun cuarto\b/g, /\bse compon\w+/g, /\bse repart\w+/g, /\bparticipacion\w*/g, /\bdel total\b/g, /\bpredomin\w+/g, /\bcomposicion\b/g, /\bde cada (diez|cien|\d+)\b/g, /\bcorrespond\w+ a\b/g, /\bestructura\b/g, /\bconcentra\w*/g, /\bla mayor parte\b/g, /\breune\w*/g, /\bdel conjunto\b/g] },
  distribucion: { name: 'Distribución de una medida', re: [/\bdistribu\w+/g, /\bdispers\w+/g, /\brango\b/g, /\bvari(a|an) entre\b/g, /\boscil\w+/g, /\bpromedio\w*/g, /\bmedia\b/g, /\bmediana\b/g, /\btipic\w+/g, /\batipic\w+/g, /\bheterogen\w+/g, /\bhomogen\w+/g, /\basimetr\w+/g, /\bextrem\w+/g, /\bla mayor parte de l[oa]s (casos|valores)\b/g, /\bse concentra\w* (entre|en torno|alrededor)\b/g] },
  ranking: { name: 'Orden o ranking', re: [/\b(el|la|los|las) (mayor(es)?|menor(es)?|mas \w+|principal(es)?)\b/g, /\bprimer(o|a)? lugar\b/g, /\bencabez\w+/g, /\blider\w+/g, /\branking\b/g, /\bordenad\w+/g, /\bultim(o|a) lugar\b/g, /\blos \w+ mas\b/g, /\bse destac\w+/g, /\bsobresal\w+/g, /\ben primer\b/g, /\bseguid[oa]s? (por|de)\b/g, /\b(el|la) \w+ mas \w+/g] },
  territorio: { name: 'Distribución en el territorio', re: [/\bmapa\w*/g, /\bespacial\w*/g, /\bterritori\w+/g, /\bse localiz\w+/g, /\bgeograf\w+/g, /\bal (norte|sur|este|oeste)\b/g, /\b(nor|sud|sur)(este|oeste)\b/g, /\bcorredor\w*/g, /\bvecin(o|a)s\b/g, /\blimitrof\w+/g, /\blinder\w+/g] },
  antesdespues: { name: 'Antes y después', re: [/\bantes y despues\b/g, /\bpre ?y ?post\b/g, /\bambas mediciones\b/g, /\bprimera y (la )?segunda\b/g, /\bal inicio y al final\b/g] },
  tipologia: { name: 'Tipos de casos', re: [/\btipolog\w+/g, /\btipos de\b/g, /\bgrupos de\b/g, /\bclases de\b/g, /\bperfil(es)?\b/g, /\bse agrup\w+/g, /\bconglomerad\w+/g, /\bcluster\w*/g] },
  modelo: { name: 'Qué explica qué', re: [/\bexplic\w+/g, /\bpredic\w+/g, /\bfactor(es)?\b/g, /\bdeterminant\w+/g, /\bcontrolando\b/g, /\ba igualdad de\b/g, /\bincid\w+/g, /\befecto de\b/g, /\bregresion\b/g, /\bmanteniendo\b/g, /\binflu\w+/g] },
};
const DEPEND = [/\bdepend\w+ del?\b/g, /\bsegun\b/g, /\ben funcion del?\b/g, /\bse explica\w* por\b/g, /\bexplicad\w+ por\b/g, /\baument\w+ con\b/g, /\bcrec\w+ con\b/g, /\bdisminu\w+ con\b/g, /\bpor efecto del?\b/g, /\binfluid\w+ por\b/g];

// ---------- cifras ----------
const NUMW = { uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, cien: 100 };
const WORD_NUM = [[/\bla mitad\b/g, 50, true], [/\bun tercio\b/g, 33.33, true], [/\bdos tercios\b/g, 66.67, true], [/\bun cuarto\b/g, 25, true], [/\btres cuartos\b/g, 75, true]];
function parseNumbers(text, skip = []) {
  const out = [];
  const re = /(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)(\s*(?:%|por ?ciento))?(\s+(?:mil|millones|millon|millón)\b)?/giu;
  let m;
  while ((m = re.exec(text))) {
    const raw = m[1]; const i = m.index, j = m.index + m[0].length;
    if (skip.some(([a, b]) => i >= a && i < b)) continue;
    const before = norm(text.slice(Math.max(0, i - 14), i));
    if (/(figura|tabla|cuadro|grafico|capitulo|pagina|pag\.|p\.|anexo|nota|seccion|n[°ºo]\.?|art\.?|ley|ordenanza|decreto)\s*$/.test(before)) continue;
    if (/[\p{L}]$/u.test(text.slice(Math.max(0, i - 1), i))) continue; // parte de un nombre («E5», «km2»)
    if (/(menores|mayores|mas|menos|hasta|desde los?) (de )?$/.test(before) && /^\s*anos\b/.test(norm(text.slice(j, j + 8)))) continue; // un umbral de edad («menores de 15 años»)
    const dec = raw.includes(',') ? raw.split(',')[1].length : 0;
    let v = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(v)) continue;
    let step = dec ? 10 ** -dec : (() => { const z = String(Math.round(v)).match(/0+$/); return z && Math.round(v) >= 100 ? 10 ** z[0].length : 1; })();
    const mult = m[3] ? (/mil\b/i.test(m[3]) && !/mill/i.test(m[3]) ? 1e3 : 1e6) : 1;
    v *= mult; step *= mult;
    const approx = /(cerca de|alrededor de|en torno a|casi|unos|unas|aproximadamente|mas de|menos de|ronda\w*|roza\w*|supera\w* (a )?)l?( el| la| los| las| un| una)?\s*$/.test(norm(text.slice(Math.max(0, i - 26), i)));
    out.push({ raw: m[0].trim(), v, pct: !!m[2], dec, step, i, j, ...(approx ? { approx: true } : {}) });
  }
  const n = norm(text);
  for (const [rx, v, pct] of WORD_NUM) { let w; rx.lastIndex = 0; while ((w = rx.exec(n))) out.push({ raw: text.slice(w.index, w.index + w[0].length), v, pct, dec: 0, step: 6, i: w.index, j: w.index + w[0].length, approx: true }); }
  // «seis de cada diez», «uno de cada cinco»: una proporción redondeada
  { const rx = /\b(un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|\d+) de cada (dos|tres|cuatro|cinco|diez|cien|\d+)\b/g; let w; while ((w = rx.exec(n))) { const a = NUMW[w[1]] ?? +w[1], b = NUMW[w[2]] ?? +w[2]; if (a > 0 && b > 0 && a <= b) { for (let q = out.length - 1; q >= 0; q--) if (out[q].i >= w.index && out[q].i < w.index + w[0].length) out.splice(q, 1); out.push({ raw: text.slice(w.index, w.index + w[0].length), v: (a / b) * 100, pct: true, dec: 0, step: 100 / b, i: w.index, j: w.index + w[0].length, approx: true }); } } }
  return out.sort((a, b) => a.i - b.i);
}

// ---------- lectura ----------
export function readPassage(text, t, project = null) {
  const raw = String(text || '');
  const n = norm(raw);
  const toks = tokenize(raw);
  const stems = toks.map((x) => x.s);
  const R = tableRoles(t, project);
  const marks = []; // { i, j, kind, label } para resaltar en el texto
  // columnas
  const cols = [];
  for (const c of t.columns) {
    const base = c.name.replace(/\([^)]*\)/g, ' ');
    const ct = tokenize(base).map((x) => x.s).filter((s) => s.length > 1 && !STOP.has(s));
    if (!ct.length) continue;
    let pos = -1, score = 0, end = -1, at = [];
    // el nombre mismo: todas sus palabras (o dos tercios si es largo), cerca unas de otras, empiece por la que empiece
    const need = ct.length <= 2 ? 1 : 0.66;
    stems.forEach((s0, k) => {
      if (!ct.includes(s0)) return;
      const idx = [];
      for (const w of ct) { const q = stems.indexOf(w, k); if (q >= 0 && q < k + ct.length + 6) idx.push(q); }
      const hit = new Set(idx).size, ratio = hit / ct.length;
      if (ratio >= need && (ratio > score || (ratio === score && hit > at.length))) { score = ratio; at = [...new Set(idx)].sort((a, b) => a - b); pos = toks[at[0]].i; end = toks[at[at.length - 1]].j; }
    });
    // un concepto que la nombra de otro modo
    if (pos < 0) {
      const cn = norm(c.name);
      for (const [rx, ws] of SYN) {
        if (!rx.test(cn)) continue;
        const k = stems.findIndex((s, q) => ws.includes(s) && !(q > 0 && /^(por|per)$/.test(norm(toks[q - 1].w))));
        if (k >= 0) { pos = toks[k].i; end = toks[k].j; score = 0.6; at = [k]; break; }
      }
    }
    if (pos >= 0) cols.push({ col: c, pos, end, score, at, via: score === 0.6 ? 'sinónimo' : 'nombre' });
  }
  {
    const bySyn = new Map();
    for (const o of cols.filter((x) => x.via === 'sinónimo')) { const key = o.at[0]; if (!bySyn.has(key)) bySyn.set(key, []); bySyn.get(key).push(o); }
    const nTok = (c) => tokenize(c.name.replace(/\([^)]*\)/g, ' ')).filter((x) => !STOP.has(x.s)).length;
    const yr = (c) => +((c.name.match(/(1[5-9]|20)\d\d/g) || ['0']).pop());
    for (const g of bySyn.values()) {
      if (g.length < 2) continue;
      // primero las columnas que son el concepto y nada más («Población», «Población 2022»); de varias fechas, la más reciente
      const pure = (c) => tokenize(c.name.replace(/\([^)]*\)/g, ' ')).filter((x) => !STOP.has(x.s) && !/^\d+$/.test(x.s) && !/^total/.test(x.s)).length <= 1;
      const pures = g.filter((o) => pure(o.col));
      if (pures.length) { for (const o of g) if (!pure(o.col)) o.dropped = true; const last = Math.max(...pures.map((o) => yr(o.col))); for (const o of pures) if (yr(o.col) && yr(o.col) < last) o.dropped = true; }
      else { const min = Math.min(...g.map((o) => nTok(o.col))); for (const o of g) if (nTok(o.col) > min) o.dropped = true; }
    }
  }
  // dos nombres que se apoyan en las mismas palabras del texto: queda el que coincide con más palabras
  // («Variación 2010–2022» y no «Población 2010»; «Hogares con gas de red» y no «Hogares con agua de red»)
  for (const o of cols.filter((x) => x.via === 'nombre').sort((a, b) => a.at.length - b.at.length)) {
    const beaten = cols.some((w) => w !== o && w.via === 'nombre' && !w.dropped && w.at.length > o.at.length && o.at.filter((q) => w.at.includes(q)).length * 2 >= o.at.length);
    if (beaten) o.dropped = true;
  }
  for (let k = cols.length - 1; k >= 0; k--) if (cols[k].dropped) cols.splice(k, 1);
  for (const o of cols) marks.push({ i: o.pos, j: o.end, kind: isNum(o.col) ? 'num' : 'cat', label: o.col.name });
  // una palabra que ya es parte del nombre de otra columna no cuenta como sinónimo de esta («temperatura» en «temperatura máxima»)
  const nameSpans = marks.slice();
  for (let k = cols.length - 1; k >= 0; k--) {
    const o = cols[k];
    if (o.via !== 'sinónimo') continue;
    const other = cols.find((x, q) => q !== k && x.via === 'nombre' && nameSpans.some((mk) => mk.label === x.col.name && o.pos >= mk.i && o.pos < mk.j));
    if (other) { cols.splice(k, 1); const mi = marks.findIndex((mk) => mk.label === o.col.name && mk.i === o.pos); if (mi >= 0) marks.splice(mi, 1); }
  }
  // categorías nombradas (valores de las columnas categóricas)
  const levels = [];
  const mentions = []; // cada vez que se nombra un valor, para saber de cuál habla cada cifra
  for (const c of t.columns) {
    if (isNum(c) || c.type === 'date') continue;
    const lv = levelsOf(t, c.key);
    if (lv.length > 400) continue;
    for (const l of lv) {
      const ln = norm(l).trim();
      if (ln.length < 3 || STOP.has(ln) || /^\d+$/.test(ln)) continue;
      const rx = new RegExp(`(^|[^\\p{L}\\d])${ln.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(s|es)?(?=$|[^\\p{L}\\d])`, 'gu');
      let m, firstHit = true;
      while ((m = rx.exec(n))) {
        const i = m.index + m[1].length;
        mentions.push({ col: c, level: l, pos: i });
        marks.push({ i, j: i + m[0].length - m[1].length, kind: 'level', label: `${c.name}: ${l}` });
        if (firstHit) { levels.push({ col: c, level: l, pos: i }); firstHit = false; }
      }
    }
  }
  // un valor nombrado a medias («África» por «África subsahariana») o por su gentilicio («africano», «europeos»)
  const taken = (i) => marks.some((mk) => i >= mk.i && i < mk.j);
  for (const c of t.columns) {
    if (isNum(c) || c.type === 'date') continue;
    const lv = levelsOf(t, c.key);
    if (lv.length > 60 || lv.length < 2) continue;
    const heads = lv.map((l) => ({ l, ws: norm(l).split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 4 && !STOP.has(w)) })).filter((h) => h.ws.length);
    for (const tk of toks) {
      const w = norm(tk.w);
      if (w.length < 4 || STOP.has(w) || NOT_GENT.has(w) || taken(tk.i)) continue;
      let hit = [];
      if (/^\p{Lu}/u.test(tk.w)) { hit = heads.filter((h) => h.ws[0] === w && norm(h.l) !== w); if (!hit.length) hit = heads.filter((h) => h.ws.includes(w) && norm(h.l) !== w); }
      // en minúscula, solo una palabra larga que abre un único valor («conurbano» por «Conurbano (24 partidos)»)
      else if (w.length >= 5 && !/^\d/.test(w) && lv.length <= 12) { const h1 = heads.filter((h) => h.ws[0] === w && norm(h.l) !== w); if (h1.length === 1 && !t.columns.some((cc) => norm(cc.name).split(/[^a-z0-9ñ]+/).includes(w))) hit = h1; }
      if (!hit.length && w.length >= 6) hit = heads.filter((h) => { const a = h.ws[0]; let k = 0; while (k < a.length && k < w.length && a[k] === w[k]) k++; return k >= Math.max(4, a.length - 1) && k < w.length && GENT_REST.test(w.slice(k)); });
      if (!hit.length || hit.length > 3) continue;
      for (const h of hit) { mentions.push({ col: c, level: h.l, pos: tk.i }); if (!levels.some((x) => x.col === c && x.level === h.l)) levels.push({ col: c, level: h.l, pos: tk.i, partial: true, word: tk.w }); }
      marks.push({ i: tk.i, j: tk.j, kind: 'level', label: `${c.name}: ${hit.map((h) => h.l).join(' / ')} (por «${tk.w}»)` });
    }
  }
  // conceptos que el texto nombra y ninguna columna de la tabla mide
  const absent = [];
  for (const [rx, ws, key] of SYN) {
    if (!CONCEPT_NAME[key] || t.columns.some((c) => rx.test(norm(c.name)) || (!isNum(c) && c.type !== 'date' && levelsOf(t, c.key).length <= 60 && levelsOf(t, c.key).some((l) => rx.test(norm(l)))))) continue;
    const k = stems.findIndex((x, q) => ws.includes(x) && !taken(toks[q].i));
    if (k >= 0) absent.push({ name: CONCEPT_NAME[key], word: toks[k].w, pos: toks[k].i });
  }
  // años y momentos
  const times = [];
  const skip = marks.filter((mk) => mk.kind === 'num' || mk.kind === 'cat' || mk.kind === 'level').map((mk) => [mk.i, mk.j]);
  {
    const tj = R.time ? colIndex(t, R.time.key) : -1;
    const have = tj >= 0 ? new Set(t.rows.map((r) => String(r[tj] instanceof Date ? r[tj].getFullYear() : r[tj]).slice(0, 4))) : new Set();
    const haveFull = tj >= 0 ? new Set(t.rows.map((r) => String(r[tj]))) : new Set();
    // un año es un año aunque la tabla no tenga columna de tiempo («entre 2010 y 2022»), salvo que le siga una unidad
    const rx = /\b(1[5-9]\d\d|20\d\d)\b(?!\s*(%|por ?ciento|habitantes|personas|hogares|viviendas|casos|km|ha\b|m\b|g\b|kg|pesos|mm))/g; let m;
    while ((m = rx.exec(raw))) {
      const inData = have.has(m[1]) || haveFull.has(m[1]);
      const inName = !inData && t.columns.find((c) => c.name.includes(m[1]));
      times.push({ v: +m[1], pos: m.index, inData });
      if (!skip.some(([a, b]) => m.index >= a && m.index < b)) marks.push({ i: m.index, j: m.index + 4, kind: 'time', label: inData ? `${R.time.name}: ${m[1]}` : inName ? `año (está en el nombre de «${inName.name}»)` : R.time ? `${m[1]} no está en la tabla` : `año ${m[1]}` });
      skip.push([m.index, m.index + 4]);
    }
  }
  const numbers = parseNumbers(raw, skip);
  for (const q of numbers) marks.push({ i: q.i, j: q.j, kind: 'number', label: 'cifra' });
  // intención (un giro que es parte del nombre de una columna o de un valor nombrado no cuenta: «Variación 2010–2022» no afirma un cambio)
  const nameMarks = marks.filter((mk) => mk.kind === 'num' || mk.kind === 'cat' || mk.kind === 'level');
  const inName = (a, b) => b - a > 1 && nameMarks.some((mk) => a >= mk.i && b <= mk.j);
  const intents = [];
  for (const [id, I] of Object.entries(INTENTS)) {
    const cues = [];
    for (const rx of I.re) { rx.lastIndex = 0; let m; while ((m = rx.exec(n))) { const a = m.index, b = m.index + m[0].length; if (!inName(a, b) && !cues.some((q) => a < q.pos + q.w.length && b > q.pos)) cues.push({ w: raw.slice(a, b), pos: a }); if (m[0].length === 0) rx.lastIndex++; } }
    if (cues.length) { intents.push({ id, name: I.name, score: cues.length, cues }); if (id !== 'composicion' || cues.some((q) => q.w !== '%')) for (const q of cues) if (q.w !== '%') marks.push({ i: q.pos, j: q.pos + q.w.length, kind: 'cue', label: I.name }); }
  }
  intents.sort((a, b) => b.score - a.score);
  // sentido de la relación: lo que está antes de «depende de», «según»… es lo que se explica
  let dependAt = -1;
  for (const rx of DEPEND) { rx.lastIndex = 0; const m = rx.exec(n); if (m && (dependAt < 0 || m.index < dependAt)) dependAt = m.index; }
  // sentido del cambio que el texto afirma
  const up = /\b(aument|crec|sub(io|ieron)|increment|duplic|triplic|ascend)\w*/.test(n), down = /\b(disminu|descen|decrec|cay(o|eron)|baj(o|aron)|reduj|reduc|retroced)\w*/.test(n);
  cols.sort((a, b) => a.pos - b.pos); levels.sort((a, b) => a.pos - b.pos);
  // sin superposiciones al resaltar: gana la marca más larga
  marks.sort((a, b) => a.i - b.i || (b.j - b.i) - (a.j - a.i));
  const clean = []; let lastJ = -1;
  for (const mk of marks) { if (mk.i >= lastJ) { clean.push(mk); lastJ = mk.j; } }
  return { text: raw, cols, levels, mentions, times, numbers, absent, intents, dependAt, direction: up && !down ? 'up' : down && !up ? 'down' : null, marks: clean, roles: R, empty: !raw.trim() };
}
// qué piezas del plan del generador responden a cada intención del texto
export const INTENT_TAGS = {
  evolucion: ['evolucion', 'cambio'], comparacion: ['grupos', 'promedios'], relacion: ['relacion', 'regresion'], composicion: ['frecuencias', 'composicion', 'cruce'],
  distribucion: ['distribucion', 'resumen'], ranking: ['ranking'], territorio: ['mapa'], antesdespues: ['antesdespues'], tipologia: ['tipologia', 'perfiles', 'componentes'], modelo: ['regresion', 'logistica', 'factorial'],
};
// lo que el texto le pide al generador: variable de interés, grupo y piezas que van primero
export function passageHints(text, t, project = null) {
  const rd = readPassage(text, t, project);
  if (rd.empty) return { rd, picks: {}, boost: [] };
  const R = rd.roles;
  const y = rd.cols.find((o) => R.nums.includes(o.col));
  const g = [...rd.cols.filter((o) => R.cats.includes(o.col)).map((o) => o.col), ...rd.levels.map((l) => l.col).filter((c) => R.cats.includes(c))][0];
  const boost = [];
  for (const i of rd.intents) for (const tg of INTENT_TAGS[i.id] || []) if (!boost.includes(tg)) boost.push(tg);
  return { rd, picks: { ...(y ? { y: y.col.key } : {}), ...(g ? { g: g.key } : {}) }, boost };
}
const intentScore = (rd, id) => { const i = rd.intents.find((x) => x.id === id); return i ? i.score : 0; };
const cuesOf = (rd, id, n = 3) => { const i = rd.intents.find((x) => x.id === id); return i ? [...new Set(i.cues.map((c) => c.w.toLowerCase()).filter((w) => w !== '%'))].slice(0, n).map((w) => `«${w}»`).join(', ') : ''; };

// ---------- del texto a los gráficos ----------
const RATE_RE = /(tasa|promedio|media|índice|indice|esperanza|densidad|porcentaje|%|ratio|fecundidad|temperatura|edad|por )/i;
export function proposeFromText(t, mode, rd, project = null) {
  const C = modeConfig(mode), R = rd.roles, ch = C.choice, lvl = C.level.n;
  // el papel de cada columna lo da la tabla: en una tabla agregada, la edad o el año son claves (categorías), no medidas
  const isKey = (c) => c !== R.time && (R.cats.includes(c) || R.manyCats.includes(c) || (!isNum(c) && c.type !== 'date'));
  const numsM = rd.cols.filter((o) => R.nums.includes(o.col)).map((o) => o.col);
  const lvCols = [...new Set(rd.levels.map((l) => l.col))].filter((c) => c !== R.time);
  const catsM = [...new Set([...rd.cols.filter((o) => isKey(o.col)).map((o) => o.col), ...lvCols])];
  const lista = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`);
  const levelsOfCol = (c) => rd.levels.filter((l) => l.col === c).map((l) => l.level);
  const nLv = (c) => levelsOf(t, c.key).length;
  const measures = R.nums.filter((c) => !R.denoms.includes(c));
  const Y = (R.weight && !numsM.length ? R.weight : null) || numsM[0] || R.weight || measures[0] || R.nums[0] || null;
  // la medida no salió del texto: se avisa en cada propuesta que la usa
  const guessedY = !!Y && !numsM.includes(Y) && Y !== R.weight;
  const absentTxt = (rd.absent || []).length ? ` El texto habla de ${lista(rd.absent.map((a) => a.name))} y esta tabla no tiene una columna que lo mida.` : '';
  const total = (c) => c && (c === R.weight || (!RATE_RE.test(c.name) && (R.denoms.includes(c) || /(total|cantidad|monto|importe|recaud|gasto|presupuesto|poblaci|superficie|casos|permisos|expedientes|personas)/i.test(c.name))));
  const center = ch.center === 'mediana' ? 'median' : 'mean';
  const aggY = (c) => (total(c) ? 'sum' : center);
  const timeAsked = !!R.time && (rd.times.some((x) => x.inData) || rd.cols.some((o) => o.col === R.time) || intentScore(rd, 'evolucion') > 0);
  const yrs = rd.times.filter((x) => x.inData).map((x) => x.v);
  const lastCross = R.time && (R.panelData || R.weight) && R.timeCount > 1 ? [{ col: R.time.key, op: 'eq', val: String(yrs.length === 1 ? yrs[0] : R.lastTime) }] : [];
  const crossTxt = lastCross.length ? ` (en ${lastCross[0].val})` : '';
  const sn = (c) => (c ? c.name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim() : '');
  const base = { legend: 'auto', ...(ch.values ? { showValues: true } : {}) };
  const out = [];
  // sin ninguna palabra de la tabla no hay de dónde proponer: un giro suelto («relación», «aumentó») no alcanza
  if (!rd.cols.length && !rd.levels.length && !rd.times.some((x) => x.inData)) return [];
  const add = (score, type, enc, why, extra = {}) => {
    const e = {}; for (const k of Object.keys(enc)) if (enc[k] != null && !(Array.isArray(enc[k]) && !enc[k].length)) e[k] = enc[k];
    const usesY = guessedY && Object.values(e).some((v) => v === Y.key || (Array.isArray(v) && v.includes(Y.key)));
    const assumed = extra.assumed || (usesY ? `El texto no nombra ninguna medida de esta tabla: se usó «${sn(Y)}». Cambiala si el párrafo habla de otra.${absentTxt}` : '');
    out.push({ score: score - (CHART_LEVEL[type] > lvl ? 0.4 : 0) - (assumed ? 0.3 : 0), type, enc: e, agg: extra.agg || 'sum', options: { ...base, ...(extra.options || {}) }, filters: extra.filters || [], title: extra.title || '', why, assumed, analysis: extra.analysis || null, upper: (CHART_LEVEL[type] || 1) > lvl, intent: extra.intent || '' });
  };
  // categoría para comparar o componer: la nombrada; si se nombraron solo algunos de sus valores, se resaltan
  const G = catsM.find((c) => nLv(c) <= 12) || null;
  const bigG = catsM.find((c) => nLv(c) > 12) || null; // muchos valores (países, partidos): sirve como caso o serie filtrada
  const G2 = catsM.find((c) => c !== G && nLv(c) <= 12) || null;
  const hi = (c) => { const l = c ? levelsOfCol(c) : []; return l.length && l.length < nLv(c) ? { highlight: l[0] } : {}; };
  const inLevels = (c) => { const l = levelsOfCol(c); return l.length >= 1 ? [{ col: c.key, op: 'in', vals: l }] : []; };

  // --- evolución
  const sEvo = intentScore(rd, 'evolucion') + (yrs.length >= 2 ? 2 : yrs.length === 1 && intentScore(rd, 'evolucion') > 0 ? 0.6 : 0) + (rd.cols.some((o) => o.col === R.time) ? 1 : 0);
  if (R.time && Y && sEvo > 0 && R.timeCount > 1) {
    const filters = [];
    if (yrs.length >= 2) filters.push({ col: R.time.key, op: 'between', val: String(Math.min(...yrs)), val2: String(Math.max(...yrs)) });
    let series = G;
    if (!series && bigG && levelsOfCol(bigG).length) { series = bigG; filters.push(...inLevels(bigG)); }
    if (!series && R.entity && !R.weight && nLv(R.entity) <= 8) series = R.entity;
    const tj = colIndex(t, R.time.key);
    const pts = new Set(t.rows.filter(rowFilter(t, filters)).map((r) => String(r[tj]))).size;
    const agg = aggY(Y) === 'sum' ? 'sum' : 'mean';
    const why = `El texto habla de un cambio en el tiempo (${[cuesOf(rd, 'evolucion'), yrs.length ? `años ${[...new Set(yrs)].join(', ')}` : ''].filter(Boolean).join('; ')}): ${sn(Y)} sobre ${sn(R.time)}${series ? `, una línea por ${sn(series).toLowerCase()}` : ''}.`;
    const an = R.timeCount <= 40 || pts <= 40 ? { aid: 'growth', params: { time: R.time.key, v: Y.key, ...(series ? { g: series.key } : {}), agg, filters } } : null;
    if (pts <= 2 && series) add(sEvo + 1, 'bar', { x: R.time.key, y: Y.key, color: series.key }, `${why} Con solo dos momentos van barras lado a lado: una línea sugeriría una continuidad que no se observó.`, { agg, filters, options: { stack: 'group', showValues: true }, title: `${sn(Y)} por ${sn(R.time).toLowerCase()}`, analysis: an, intent: 'evolucion' });
    else add(sEvo + 1, ch.time || 'line', { x: R.time.key, y: Y.key, color: series ? series.key : null }, why, { agg, filters, options: { points: pts <= 60, endLabels: true, ...hi(series) }, title: `${sn(Y)} en el tiempo`, analysis: an, intent: 'evolucion' });
    // composición que cambia en el tiempo
    if (intentScore(rd, 'composicion') > 0 && series && (total(Y) || R.weight)) add(sEvo + intentScore(rd, 'composicion') * 0.6, 'bar', { x: R.time.key, y: Y.key, color: series.key }, `Además habla de partes de un total (${cuesOf(rd, 'composicion')}): barras al 100 % por ${sn(R.time).toLowerCase()} para ver cómo cambia el reparto.`, { agg: 'sum', filters, options: { stack: 'percent' }, title: `Composición por ${sn(series).toLowerCase()}`, intent: 'composicion' });
  }
  // --- relación entre dos medidas
  const sRel = intentScore(rd, 'relacion') + (numsM.length >= 2 ? (intentScore(rd, 'relacion') > 0 ? 1.5 : 0.6) : 0) + (/\ba (mayor|menor|mas|menos) [^.;:]{1,60}?, (mayor|menor|mas|menos)\b/.test(norm(rd.text)) ? 1.5 : 0);
  if (sRel > 0 && R.nums.length >= 2 && !R.weight && (numsM.length >= 2 || intentScore(rd, 'relacion') > 0)) {
    let x = numsM[0] || null, y = numsM[1] || null;
    if (numsM.length >= 2 && rd.dependAt >= 0) {
      const before = rd.cols.filter((o) => isNum(o.col) && o.pos < rd.dependAt).pop(), after = rd.cols.find((o) => isNum(o.col) && o.pos > rd.dependAt);
      if (before && after && before.col !== after.col) { y = before.col; x = after.col; }
    }
    if (!y) { y = x; x = null; }
    const guessedX = !x && !!y;
    if (!x) x = measures.find((c) => c !== y && !total(c)) || R.nums.find((c) => c !== y) || null;
    if (!y) { y = measures[0]; x = R.nums.find((c) => c !== y); }
    if (x && y && x !== y) {
      const col = G && nLv(G) <= 6 ? G : null;
      const label = (R.label || R.entity) && (R.panelData ? nLv(R.entity) : R.n) <= 40 ? (R.label || R.entity).key : null;
      add(sRel + 1 - (guessedX ? 0.8 : 0), 'scatter', { x: x.key, y: y.key, color: col ? col.key : null, label }, `El texto relaciona dos medidas (${cuesOf(rd, 'relacion') || 'las nombra juntas'}): ${sn(y)} en vertical según ${sn(x)} en horizontal${rd.dependAt >= 0 ? ', porque el texto dice cuál depende de cuál' : ''}${col ? `, con color por ${sn(col).toLowerCase()}` : ''}.`, { filters: lastCross, options: { trend: 'linear', band: true, annotate: lvl >= 2 ? 'stats' : '', trendBy: 'all' }, title: `${sn(y)} y ${sn(x).toLowerCase()}${crossTxt}`, analysis: { aid: 'corr', params: { vars: [x.key, y.key], method: ch.corr || 'pearson', filters: lastCross } }, intent: 'relacion', assumed: guessedX || (guessedY && !numsM.length) ? `El texto nombra ${numsM.length ? 'una sola medida' : 'ninguna medida'} de esta tabla: ${numsM.length ? `la otra («${sn(x)}») la puso la app` : 'las dos las puso la app'}. Elegí la que corresponde.${absentTxt}` : '' });
    }
  }
  // --- composición: partes de un total
  // si la medida nombrada ya es un porcentaje («Variación (%)», «Hogares con cloaca (%)»), los «%» del texto son su unidad y no hablan de partes de un total
  const isPctCol = (c) => c.unit === '%' || /%/.test(c.name);
  const pctMeasure = numsM.some(isPctCol);
  const compCues = ((rd.intents.find((x) => x.id === 'composicion') || {}).cues || []).filter((q) => !pctMeasure || !/^(%|por ?ciento|porcentajes?|la mitad|un tercio|dos tercios|un cuarto|proporci[oó]n\w*)$/i.test(q.w.trim()));
  const sComp = compCues.length + (!pctMeasure && rd.numbers.some((q) => q.pct) ? 1 : 0);
  // la parte es la categoría que viene después de un porcentaje («el 44 % son propietarios») o de «composición por…»
  const votes = new Map();
  const catMentions = [...rd.cols.filter((o) => isKey(o.col)).map((o) => ({ col: o.col, pos: o.pos })), ...rd.levels.filter((l) => l.col !== R.time).map((l) => ({ col: l.col, pos: l.pos }))].sort((a, b) => a.pos - b.pos);
  const vote = (from, win, w) => { const m = catMentions.find((q) => q.pos >= from && q.pos - from <= win); if (m && nLv(m.col) <= 12) votes.set(m.col, (votes.get(m.col) || 0) + w); };
  for (const q of rd.numbers.filter((x) => x.pct)) vote(q.j, 60, 1);
  const compI = rd.intents.find((x) => x.id === 'composicion');
  for (const q of (compI ? compI.cues : [])) if (q.w !== '%') vote(q.pos + q.w.length, 28, /compos|estructura|distribu|mayor|minor|predomin/i.test(norm(q.w)) ? 2 : 1);
  // tabla larga con categorías anidadas (cada «Categoría» pertenece a un «Tema»): el texto nombra valores de un solo tema → ese tema, y sus categorías como partes
  const nested = (() => {
    for (const l of rd.levels) {
      const A = l.col; if (A === R.time || nLv(A) <= 6) continue;
      const aj = colIndex(t, A.key);
      for (const B of t.columns) {
        if (B === A || isNum(B) || B === R.time || nLv(B) < 2 || nLv(B) > 12) continue;
        const bj = colIndex(t, B.key); const m = new Map();
        for (const r of t.rows) { if (r[aj] == null || r[bj] == null) continue; const a = String(r[aj]), b = String(r[bj]); if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); }
        // cada valor nombrado tiene que caer en un solo grupo, y todos en el mismo; la mayoría de las categorías, anidadas
        const homes = rd.levels.filter((x) => x.col === A).map((x) => m.get(String(x.level))).filter(Boolean);
        if (!homes.length || homes.some((h) => h.size !== 1) || new Set(homes.map((h) => [...h][0])).size !== 1) continue;
        if ([...m.values()].filter((h) => h.size === 1).length < m.size * 0.8) continue;
        const val = [...homes[0]][0];
        const inside = [...m.entries()].filter(([, h]) => h.has(val)).length;
        if (inside >= 2 && inside <= 12 && inside < m.size) return { A, B, val, k: inside };
      }
    }
    return null;
  })();
  if (nested && (sComp > 0 || rd.numbers.some((q) => q.pct)) && (R.weight || !Y)) {
    const f = [{ col: nested.B.key, op: 'eq', val: nested.val }];
    add(Math.max(sComp, 1) + 1.8, 'bar', { x: nested.A.key, y: R.weight ? R.weight.key : null }, `El texto habla de las partes de «${nested.val}»: cada ${sn(nested.A).toLowerCase()} como porcentaje del total, de mayor a menor. La tabla reúne varios temas, así que el gráfico se queda con ese.`, { agg: 'pct', filters: f, options: { orientation: 'h', sort: 'desc', showValues: true, legend: 'none', ...hi(nested.A) }, title: String(nested.val), analysis: { aid: 'freq', params: { v: nested.A.key, ...(R.weight ? { weight: R.weight.key } : {}), filters: f } }, intent: 'composicion' });
    if (nested.k <= 5) add(Math.max(sComp, 1) + 1.2, 'pie', { x: nested.A.key, y: R.weight ? R.weight.key : null }, `Las partes de «${nested.val}» son pocas: una torta alcanza para leer cuál pesa más.`, { agg: 'sum', filters: f, options: { donut: 'thick', showValues: true }, title: String(nested.val), intent: 'composicion' });
  }
  const voted = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
  const part = (voted && voted[0]) || lvCols.find((c) => nLv(c) <= 12) || G;
  if (sComp > 0 && part && !nested) {
    const whole = catsM.find((c) => c !== part && nLv(c) <= 25) || null;
    const val = R.weight || (numsM[0] && total(numsM[0]) ? numsM[0] : null);
    const k = nLv(part);
    if (whole) add(sComp + 1.2, 'bar', { x: whole.key, color: part.key, y: val ? val.key : null }, `El texto habla de proporciones (${cuesOf(rd, 'composicion') || 'cita porcentajes'}) de ${sn(part).toLowerCase()} dentro de cada ${sn(whole).toLowerCase()}: barras al 100 %, que comparan composiciones y no tamaños.`, { agg: val ? 'sum' : 'count', filters: lastCross, options: { stack: 'percent', orientation: nLv(whole) > 4 ? 'h' : 'v', showValues: true }, title: `${sn(part)} según ${sn(whole).toLowerCase()}${crossTxt}`, analysis: lvl >= 2 ? { aid: 'crosstab', params: { row: whole.key, col: part.key, pctBy: 'row', ...(val ? { weight: val.key } : {}), filters: lastCross } } : { aid: 'freq', params: { v: part.key, ...(val ? { weight: val.key } : {}), filters: lastCross } }, intent: 'composicion' });
    else {
      const few = k <= 5;
      add(sComp + 1, few ? (C.purpose.id === 'divulgacion' ? 'waffle' : 'pie') : 'bar', { x: part.key, y: val ? val.key : null }, `El texto habla de partes de un total (${cuesOf(rd, 'composicion') || 'cita porcentajes'}) por ${sn(part).toLowerCase()}: ${few ? 'con pocas categorías, la parte del todo se lee de un vistazo' : `con ${k} categorías, barras ordenadas con el porcentaje escrito`}.`, { agg: few ? (val ? 'sum' : 'count') : 'pct', filters: lastCross, options: { showValues: true, sort: 'desc', ...(few ? {} : { orientation: 'h' }), ...hi(part) }, title: `Composición por ${sn(part).toLowerCase()}${crossTxt}`, analysis: { aid: 'freq', params: { v: part.key, ...(val ? { weight: val.key } : {}), filters: lastCross } }, intent: 'composicion' });
      if (few) add(sComp + 0.5, 'bar', { x: part.key, y: val ? val.key : null }, 'La misma composición en barras con el porcentaje escrito: se comparan mejor dos partes parecidas que en una torta.', { agg: 'pct', filters: lastCross, options: { showValues: true, sort: 'desc', ...hi(part) }, title: `Composición por ${sn(part).toLowerCase()}${crossTxt}`, intent: 'composicion' });
    }
  }
  // --- estructura por edad y sexo (tablas agregadas): la pirámide
  if (R.weight) {
    const keys = [...R.cats, ...R.manyCats];
    const sex = keys.find((c) => /(sexo|g[eé]nero)/i.test(c.name) && nLv(c) === 2), age = keys.find((c) => /(edad|quinquenio|etari)/i.test(c.name));
    const asked = (sex && catsM.includes(sex) ? 1 : 0) + (age && catsM.includes(age) ? 1 : 0) + (/\bpiramide/.test(norm(rd.text)) ? 2 : /\b(estructura|envejec)/.test(norm(rd.text)) ? 1 : 0);
    if (sex && age && asked >= 2) add(3 + asked, 'pyramid', { y: age.key, color: sex.key, x: R.weight.key }, `El texto habla de la estructura por ${sn(age).toLowerCase()} y ${sn(sex).toLowerCase()}: la pirámide, cuya forma resume la historia demográfica${lastCross.length ? ` (${lastCross[0].val})` : ''}.`, { filters: lastCross, options: { pyrPct: true }, title: `Estructura por edad y sexo${crossTxt}`, analysis: { aid: 'crosstab', params: { row: age.key, col: sex.key, pctBy: 'row', weight: R.weight.key, filters: lastCross } }, intent: 'composicion' });
  }
  // --- comparación de una medida entre grupos
  const otherCue = Math.max(0, ...rd.intents.filter((x) => x.id !== 'comparacion').map((x) => x.score));
  const sCmp = intentScore(rd, 'comparacion') + (numsM.length && catsM.length ? (intentScore(rd, 'comparacion') > 0 ? 1.5 : otherCue > 0 ? 0.3 : 1.2) : 0) + (rd.levels.length >= 2 ? 0.5 : 0);
  const cmpG = G || (bigG && levelsOfCol(bigG).length >= 2 ? bigG : null) || (sCmp > 1 ? R.cats[0] : null);
  // el texto compara pero no dice entre qué grupos: la propuesta vale menos y lo avisa
  const guessedG = !!cmpG && !catsM.includes(cmpG);
  const gNote = guessedG && cmpG ? `El texto no nombra los grupos: se usó «${sn(cmpG)}». Cambialo si la comparación es entre otros.` : '';
  if (sCmp > 0 && Y && cmpG && !R.weight) {
    const filters = [...lastCross];
    const named = levelsOfCol(cmpG);
    if ((cmpG === bigG || nLv(cmpG) > 6) && named.length >= 2) filters.push({ col: cmpG.key, op: 'in', vals: named });
    const k = filters.some((f) => f.op === 'in') ? named.length : nLv(cmpG);
    const long = levelsOf(t, cmpG.key).reduce((a, l) => a + String(l).length, 0) / nLv(cmpG) > 9;
    const an = lvl >= 2 && k >= 2 ? { aid: k === 2 ? 'compare2' : 'compareK', params: { y: Y.key, g: cmpG.key, filters } } : { aid: 'desc', params: { vars: [Y.key], by: cmpG.key, brief: true, filters } };
    const why = `El texto compara ${sn(Y).toLowerCase()} entre ${named.length >= 2 ? lista(named.map((l) => `«${l}»`)) : `los grupos de ${sn(cmpG).toLowerCase()}`} (${cuesOf(rd, 'comparacion') || 'nombra la medida y el grupo'})`;
    // de un total (población, superficie, montos) se comparan las sumas; la caja compara los casos de cada grupo
    const tot = aggY(Y) === 'sum' && intentScore(rd, 'comparacion') === 0;
    if (lvl >= 2) add(sCmp + (tot ? 0.1 : 1) - (guessedG ? 1.2 : 0), ch.group || 'box', { x: cmpG.key, y: Y.key, color: G2 ? G2.key : cmpG.key }, `${why}: ${ch.group === 'meanci' ? 'medias con su intervalo de confianza' : 'la distribución completa de cada grupo, con los casos a la vista'} y la prueba que corresponde.`, { filters, options: { ...(ch.group === 'meanci' ? {} : { points: true, annotate: k <= 5 ? 'brackets' : '' }), legend: G2 ? 'auto' : 'none' }, title: `${sn(Y)} por ${sn(cmpG).toLowerCase()}${crossTxt}`, analysis: an, intent: 'comparacion', ...(gNote ? { assumed: gNote } : {}) });
    add(sCmp + (lvl >= 2 && !tot ? 0.4 : 1) - (guessedG ? 1.2 : 0), ch.cat === 'dot' && !G2 ? 'dot' : 'bar', { x: cmpG.key, y: Y.key, color: G2 ? G2.key : null }, `${why}: ${aggY(Y) === 'sum' ? 'el total' : center === 'median' ? 'la mediana' : 'el promedio'} de cada grupo en barras ordenadas${lvl >= 2 ? ' (más simple que las cajas, pero esconde la dispersión)' : ''}.`, { agg: aggY(Y), filters, options: { sort: 'desc', showValues: true, ...(long || k > 6 ? { orientation: 'h' } : {}), ...(G2 ? { stack: 'group' } : hi(cmpG)) }, title: `${sn(Y)} por ${sn(cmpG).toLowerCase()}${crossTxt}`, analysis: an, intent: 'comparacion', ...(gNote ? { assumed: gNote } : {}) });
  }
  // --- ranking de casos
  const sRank = intentScore(rd, 'ranking');
  const caseCol = R.label || R.entity || bigG || R.manyCats[0] || null;
  if (sRank > 0 && Y && caseCol) {
    const many = nLv(caseCol) > 30;
    // con muchos casos, un ranking entero no se lee: los primeros (o los últimos) y los que el texto nombra
    const TOP = 12;
    const rkFilters = [...lastCross];
    const worst = /\b(menor(es)?|ultim\w+|peor(es)?|mas baj\w+)\b/.test(norm(rd.text)) && !/\b(mayor(es)?|primer\w+|mas alt\w+)\b/.test(norm(rd.text));
    if (many) {
      const cj = colIndex(t, caseCol.key), yj = colIndex(t, Y.key);
      const g = new Map();
      for (const r of t.rows.filter(rowFilter(t, lastCross))) { if (r[cj] == null || r[yj] == null) continue; const k = String(r[cj]); if (!g.has(k)) g.set(k, []); g.get(k).push(r[yj]); }
      const how = R.label === caseCol ? 'mean' : aggY(Y);
      const ord = [...g.entries()].map(([k, v]) => [k, aggregate(v, how)]).filter((x) => Number.isFinite(x[1])).sort((x, y) => (worst ? x[1] - y[1] : y[1] - x[1]));
      const keep = [...new Set([...ord.slice(0, TOP).map((x) => x[0]), ...levelsOfCol(caseCol).map(String)])];
      if (keep.length) rkFilters.push({ col: caseCol.key, op: 'in', vals: keep });
    }
    add(sRank + (catsM.includes(caseCol) || rd.levels.some((l) => l.col === caseCol) ? 1.5 : 0.8), 'bar', { x: caseCol.key, y: Y.key }, `El texto ordena los casos (${cuesOf(rd, 'ranking')}): ${sn(Y).toLowerCase()} por ${sn(caseCol).toLowerCase()}, de ${worst ? 'menor a mayor' : 'mayor a menor'}${many ? `. Son ${nLv(caseCol)} casos: quedan los ${TOP} ${worst ? 'últimos' : 'primeros'}${levelsOfCol(caseCol).length ? ' y los que el texto nombra' : ''} (el filtro se puede cambiar)` : ''}.`, { agg: R.label === caseCol ? 'first' : aggY(Y), filters: rkFilters, options: { sort: worst ? 'asc' : 'desc', orientation: 'h', showValues: true, ...hi(caseCol) }, title: `${sn(Y)} por ${sn(caseCol).toLowerCase()}${crossTxt}`, intent: 'ranking' });
  }
  // --- territorio
  const sTer = intentScore(rd, 'territorio') + (R.geo && rd.cols.some((o) => o.col === R.geo) ? 1 : 0) + (R.geo && rd.levels.some((l) => l.col === R.geo) ? 0.5 : 0);
  if (R.geo && Y && sTer > 0) {
    const den = total(Y) ? R.denoms.find((c) => c !== Y) : null;
    add(sTer + 1, 'map', { geo: R.geo.key, y: Y.key, size: den ? den.key : null }, `El texto sitúa el dato en el territorio (${cuesOf(rd, 'territorio') || `nombra ${sn(R.geo).toLowerCase()}`}): mapa de ${sn(Y).toLowerCase()}${den ? ' como tasa, para que no dibuje solo el tamaño de cada unidad' : ''}.`, { filters: lastCross, options: { geoLevel: R.geoLevel, mapMode: 'classes', classes: 5, breakMethod: ch.breaks || 'jenks', mapLabels: 5, ...(den ? { rate: /(superficie|km|hect)/i.test(den.name) ? 1 : 1000 } : {}) }, title: `${sn(Y)}${crossTxt}`, intent: 'territorio' });
  }
  // --- distribución
  const sDis = intentScore(rd, 'distribucion');
  if (sDis > 0 && Y && !R.weight) {
    if (G) add(sDis + 0.8, 'box', { x: G.key, y: Y.key, color: G.key }, `El texto describe cómo se reparten los valores de ${sn(Y).toLowerCase()} (${cuesOf(rd, 'distribucion')}) y nombra ${sn(G).toLowerCase()}: una caja por grupo.`, { filters: lastCross, options: { points: true, legend: 'none' }, title: `${sn(Y)} por ${sn(G).toLowerCase()}${crossTxt}`, analysis: { aid: 'desc', params: { vars: [Y.key], by: G.key, filters: lastCross } }, intent: 'distribucion' });
    add(sDis + (G ? 0.5 : 1), 'hist', { y: Y.key, color: null }, `El texto describe cómo se reparten los valores de ${sn(Y).toLowerCase()} (${cuesOf(rd, 'distribucion')}): histograma, que muestra dónde se amontonan y dónde hay valores sueltos.`, { filters: lastCross, title: `Distribución de ${sn(Y).toLowerCase()}${crossTxt}`, analysis: { aid: 'desc', params: { vars: [Y.key], filters: lastCross, ...(lvl === 1 ? { brief: true } : {}) } }, intent: 'distribucion' });
  }
  // --- antes y después
  if (intentScore(rd, 'antesdespues') > 0 && R.pairs.length) {
    const [a, b] = R.pairs[0];
    add(intentScore(rd, 'antesdespues') + 2, 'slope', { label: (R.label || R.entity || {}).key || null, y: a.key, y2: b.key, color: G ? G.key : null }, `El texto habla de dos mediciones del mismo caso: una línea por caso entre ${sn(a)} y ${sn(b)}.`, { title: 'Antes y después', analysis: { aid: 'paired', params: { a: a.key, b: b.key } }, intent: 'antesdespues' });
  }
  // --- qué explica qué (modelo) y tipos de casos
  // «Y depende de A, de B y de C»: lo que está antes es lo que se explica y lo que sigue, los factores
  const depY = rd.dependAt >= 0 ? rd.cols.filter((o) => R.nums.includes(o.col) && o.pos < rd.dependAt).pop() : null;
  const depXs = depY ? [...new Set(rd.cols.filter((o) => o.pos > rd.dependAt && o.col !== depY.col && o.col !== R.label && o.col !== R.entity && o.col !== R.time && (isNum(o.col) || nLv(o.col) <= 8)).map((o) => o.col))] : [];
  const sMod = intentScore(rd, 'modelo') + (depXs.length >= 2 ? 2 : 0);
  if (sMod > 0 && Y && !R.weight && R.nums.length + R.cats.length >= 3) {
    const Ym = depXs.length >= 2 ? depY.col : Y;
    const xs = depXs.length >= 2 ? depXs : [...numsM.filter((c) => c !== Ym), ...catsM.filter((c) => nLv(c) <= 8)];
    const preds = (xs.length ? xs : [...R.nums.filter((c) => c !== Ym).slice(0, 3), ...R.cats.slice(0, 1)]).map((c) => c.key);
    const how = cuesOf(rd, 'modelo') || '«depende de»';
    if (preds.length) add(sMod + (lvl >= 3 ? 1.2 : 0.2) + (lvl >= 3 ? Math.min(2, Math.max(0, xs.length - 1) * 0.6) : Math.min(1, Math.max(0, xs.length - 1) * 0.3)), 'coef', { y: Ym.key, xs: preds }, `El texto atribuye ${sn(Ym).toLowerCase()} a varios factores (${how}): los coeficientes de una regresión, cada uno con su intervalo, dicen cuánto pesa cada factor a igualdad de los demás.`, { options: { coefStd: true }, title: `Modelo de ${sn(Ym).toLowerCase()}`, analysis: { aid: 'reg', params: { y: Ym.key, xs: preds, filters: lastCross } }, intent: 'modelo' });
  }
  const sTip = intentScore(rd, 'tipologia');
  if (sTip > 0 && !R.weight && R.nums.length >= 2) {
    const vs = (numsM.length >= 2 ? numsM : R.nums).slice(0, 6).map((c) => c.key);
    add(sTip + (lvl >= 3 ? 1 : 0.2), 'parallel', { vars: vs, color: G ? G.key : null }, `El texto habla de tipos de casos (${cuesOf(rd, 'tipologia')}): el perfil de cada caso en ${vs.length} medidas y un análisis de conglomerados para proponer los tipos.`, { title: 'Perfiles', analysis: { aid: 'kmeans', params: { vars: vs, k: 3, filters: lastCross } }, intent: 'tipologia' });
  }
  // --- el texto da cifras de un caso («Giles tiene 26.510 habitantes y una densidad de 23,5»): tarjetas con esas cifras
  {
    const one = rd.levels.find((l) => (l.col === R.label || l.col === R.entity) && !R.panelData);
    if (one && numsM.length && !R.weight) {
      const top = Math.max(0, ...rd.intents.map((x) => x.score));
      add(top > 1 ? 1.2 : 2.6, 'kpi', { vars: numsM.slice(0, 4).map((c) => c.key) }, `El texto da cifras de un caso, «${one.level}»: una tarjeta por cada cifra, tal como está en la tabla.`, { filters: [{ col: one.col.key, op: 'eq', val: String(one.level) }], options: { kpiShape: 'plain', legend: 'none' }, title: String(one.level), intent: 'cifras' });
    }
  }
  // --- sin giros reconocibles: lo que alcanzan a decir las variables nombradas
  if (!out.length) {
    if (numsM.length >= 2 && !R.weight) add(1, 'scatter', { x: numsM[0].key, y: numsM[1].key, color: G ? G.key : null }, `El texto nombra dos medidas (${sn(numsM[0])} y ${sn(numsM[1])}) sin decir qué hace con ellas: una dispersión muestra si van juntas.`, { filters: lastCross, options: { trend: 'linear', band: true, trendBy: 'all' }, title: `${sn(numsM[1])} y ${sn(numsM[0]).toLowerCase()}`, intent: 'relacion' });
    if (Y && G) add(0.9, 'bar', { x: G.key, y: Y.key }, `El texto nombra ${sn(Y).toLowerCase()} y ${sn(G).toLowerCase()}: ${aggY(Y) === 'sum' ? 'el total' : 'el valor típico'} de cada grupo.`, { agg: aggY(Y), filters: lastCross, options: { sort: 'desc', showValues: true }, title: `${sn(Y)} por ${sn(G).toLowerCase()}`, intent: 'comparacion' });
    else if (G) add(0.8, 'bar', { x: G.key, y: R.weight ? R.weight.key : null }, `El texto nombra ${sn(G).toLowerCase()}: cuántos casos hay en cada categoría.`, { agg: R.weight ? 'sum' : 'count', filters: lastCross, options: { sort: 'desc', showValues: true }, title: `Casos por ${sn(G).toLowerCase()}`, intent: 'composicion' });
    else if (numsM.length && !R.weight) add(0.7, 'hist', { y: numsM[0].key }, `El texto nombra ${sn(numsM[0]).toLowerCase()}: su distribución.`, { filters: lastCross, title: `Distribución de ${sn(numsM[0]).toLowerCase()}`, intent: 'distribucion' });
  }
  // sin repetir tipo + variables
  const seen = new Set(); const uniq = [];
  for (const p of out.sort((a, b) => b.score - a.score)) { const k = `${p.type}|${JSON.stringify(p.enc)}|${p.options.stack || ''}|${p.agg}`; if (!seen.has(k)) { seen.add(k); uniq.push(p); } }
  return uniq.slice(0, 4);
}

// ---------- verificación de las cifras del texto ----------
// Arma un repertorio de hechos calculables con las variables nombradas (y las del gráfico propuesto) y busca cada cifra.
export function checkNumbers(t0, rd, proposal = null) {
  const R = rd.roles;
  // si el gráfico filtra por una categoría (un tema, un grupo), las cifras se buscan en lo que el gráfico muestra
  const catFilters = ((proposal && proposal.filters) || []).filter((f) => !R.time || f.col !== R.time.key);
  const t = catFilters.length ? { ...t0, rows: t0.rows.filter(rowFilter(t0, catFilters)) } : t0;
  const isPct = (c) => c.unit === '%' || /%/.test(c.name);
  const kindOf = (c) => (isPct(c) ? 'pctval' : 'val');
  const facts = [];
  const F = (v, label, kind = 'val') => { if (v != null && Number.isFinite(v)) facts.push({ v, label, kind }); };
  const encCols = proposal ? Object.values(proposal.enc).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v) => typeof v === 'string').map((k) => getCol(t, k)).filter(Boolean) : [];
  const nums = [...new Set([...rd.cols.filter((o) => isNum(o.col) && o.col !== R.time).map((o) => o.col), ...encCols.filter((c) => isNum(c) && c !== R.time), ...(R.weight ? [R.weight] : [])])].slice(0, 4);
  const cats = [...new Set([...rd.levels.map((l) => l.col), ...rd.cols.filter((o) => !isNum(o.col) && o.col !== R.time).map((o) => o.col), ...encCols.filter((c) => !isNum(c) && c !== R.time)])].filter((c) => levelsOf(t, c.key).length <= 60).slice(0, 4);
  const yrs = rd.times.filter((x) => x.inData).map((x) => x.v);
  const tj = R.time ? colIndex(t, R.time.key) : -1;
  const tOf = (r) => (r[tj] instanceof Date ? r[tj].getFullYear() : r[tj]);
  // cortes: toda la tabla, cada año nombrado y, en datos de panel o agregados, el último momento
  const cuts = [{ name: '', keep: () => true }];
  if (tj >= 0) {
    for (const y of [...new Set(yrs)]) cuts.push({ name: ` en ${y}`, keep: (r) => String(tOf(r)).slice(0, 4) === String(y) });
    if ((R.panelData || R.weight) && R.lastTime != null && !yrs.includes(+String(R.lastTime).slice(0, 4))) cuts.push({ name: ` en ${R.lastTime}`, keep: (r) => String(r[tj]) === String(R.lastTime) });
  }
  const W = R.weight ? colIndex(t, R.weight.key) : -1;
  for (const cut of cuts) {
    const rows = t.rows.filter(cut.keep);
    if (!rows.length) continue;
    if (!R.weight) F(rows.length, `cantidad de casos${cut.name}`);
    for (const y of nums) {
      const j = colIndex(t, y.key); const v = rows.map((r) => r[j]).filter((x) => x != null);
      if (!v.length) continue;
      for (const [how, nm] of [['mean', 'promedio'], ['median', 'mediana'], ['sum', 'total'], ['min', 'mínimo'], ['max', 'máximo']]) if (how !== 'sum' || !isPct(y)) F(aggregate(v.slice(), how), `${nm} de ${y.name}${cut.name}`, kindOf(y));
    }
    for (const c of cats) {
      const cj = colIndex(t, c.key);
      const groups = new Map();
      for (const r of rows) { if (r[cj] == null) continue; const k = String(r[cj]); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
      const totalN = [...groups.values()].reduce((a, g) => a + (W >= 0 ? g.reduce((s, r) => s + (+r[W] || 0), 0) : g.length), 0);
      for (const [k, g] of groups) {
        const n = W >= 0 ? g.reduce((s, r) => s + (+r[W] || 0), 0) : g.length;
        F(n, `${W >= 0 ? R.weight.name : 'casos'} de «${k}» (${c.name})${cut.name}`);
        if (totalN) F((n / totalN) * 100, `porcentaje de «${k}» en ${c.name}${cut.name}`, 'pct');
        for (const y of nums) {
          if (y === R.weight) continue;
          const j = colIndex(t, y.key); const v = g.map((r) => r[j]).filter((x) => x != null);
          if (!v.length) continue;
          for (const [how, nm] of [['mean', 'promedio'], ['median', 'mediana'], ['sum', 'total'], ['max', 'máximo'], ['min', 'mínimo']]) if (how !== 'sum' || !isPct(y)) F(aggregate(v.slice(), how), `${nm} de ${y.name} en «${k}»${cut.name}`, kindOf(y));
        }
      }
      // varias categorías que empiezan con la misma palabra («Propia con escritura», «Propia sin documentación»): juntas
      if (groups.size <= 30 && totalN) {
        const fam = new Map();
        for (const [k, g] of groups) { const h = String(k).split(/\s+/)[0]; if (h.length < 4) continue; if (!fam.has(h)) fam.set(h, { n: 0, c: 0 }); const o = fam.get(h); o.c++; o.n += W >= 0 ? g.reduce((q, r) => q + (+r[W] || 0), 0) : g.length; }
        for (const [h, o] of fam) if (o.c >= 2 && o.c < groups.size) { F(o.n, `${W >= 0 ? R.weight.name : 'casos'} de las ${o.c} categorías «${h}…» (${c.name})${cut.name}`); F((o.n / totalN) * 100, `porcentaje de las ${o.c} categorías «${h}…» en ${c.name}${cut.name}`, 'pct'); }
      }
      // cruce con otra categoría nombrada: porcentaje dentro de cada grupo
      for (const c2 of cats) {
        if (c2 === c) continue; const j2 = colIndex(t, c2.key);
        for (const [k, g] of groups) {
          const sub = new Map(); let tot = 0;
          for (const r of g) { if (r[j2] == null) continue; const w = W >= 0 ? +r[W] || 0 : 1; sub.set(String(r[j2]), (sub.get(String(r[j2])) || 0) + w); tot += w; }
          if (tot) for (const [k2, n2] of sub) F((n2 / tot) * 100, `porcentaje de «${k2}» dentro de «${k}»${cut.name}`, 'pct');
        }
      }
    }
  }
  // un caso nombrado («San Andrés de Giles tiene 26.510 habitantes»): los valores de su fila
  for (const l of rd.levels.filter((x, i, a) => a.findIndex((y) => y.col === x.col && y.level === x.level) === i).slice(0, 4)) {
    const lj = colIndex(t, l.col.key);
    const own = t.rows.filter((r) => String(r[lj]) === String(l.level));
    if (own.length !== 1) continue;
    t.columns.forEach((c, j) => { if (isNum(c) && c !== R.time && own[0][j] != null) F(+own[0][j], `${c.name} de «${l.level}»`, kindOf(c)); });
  }
  // dos valores nombrados de columnas distintas («en el campo, los hogares con internet…»): el grupo que forman juntos
  const lvU = rd.levels.filter((l, i, a) => a.findIndex((x) => x.col === l.col && x.level === l.level) === i).slice(0, 8);
  for (let a = 0; a < lvU.length; a++) for (let b = a + 1; b < lvU.length; b++) {
    const A = lvU[a], B = lvU[b];
    if (A.col === B.col) continue;
    const ja = colIndex(t, A.col.key), jb = colIndex(t, B.col.key);
    for (const cut of cuts) {
      const g = t.rows.filter((r) => cut.keep(r) && String(r[ja]) === String(A.level) && String(r[jb]) === String(B.level));
      if (!g.length) continue;
      const nm = `«${A.level}» y «${B.level}»${cut.name}`;
      if (W < 0) F(g.length, `casos de ${nm}`); else F(g.reduce((q, r) => q + (+r[W] || 0), 0), `${R.weight.name} de ${nm}`);
      for (const y of nums) { if (y === R.weight) continue; const j = colIndex(t, y.key); const v = g.map((r) => r[j]).filter((x) => x != null); if (!v.length) continue; for (const [how, sn] of [['mean', 'promedio'], ['median', 'mediana'], ['sum', 'total'], ['max', 'máximo'], ['min', 'mínimo']]) if (how !== 'sum' || !isPct(y)) F(aggregate(v.slice(), how), `${sn} de ${y.name} en ${nm}`, kindOf(y)); }
    }
  }
  // variación en el tiempo de cada medida (total o promedio por momento), entre los años nombrados o entre los extremos
  if (tj >= 0 && R.timeCount > 1) {
    const series = [{ name: '', keep: () => true }, ...rd.levels.slice(0, 6).map((l) => { const j = colIndex(t, l.col.key); return { name: ` de «${l.level}»`, keep: (r) => String(r[j]) === String(l.level) }; })];
    for (const y of nums) {
      const j = colIndex(t, y.key);
      const isTot = y === R.weight || (!RATE_RE.test(y.name) && R.denoms.includes(y));
      for (const s of series) {
        const m = new Map();
        for (const r of t.rows) { if (!s.keep(r) || r[j] == null || r[tj] == null) continue; const k = +String(tOf(r)).slice(0, 4); if (!Number.isFinite(k)) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(r[j]); }
        const ks = [...m.keys()].sort((a, b) => a - b);
        if (ks.length < 2) continue;
        const val = (k) => aggregate(m.get(k).slice(), isTot ? 'sum' : 'mean');
        for (const k of yrs.filter((q) => m.has(q))) F(val(k), `${y.name}${s.name} en ${k}`, kindOf(y));
        const a = yrs.length >= 2 && m.has(Math.min(...yrs)) ? Math.min(...yrs) : ks[0], b = yrs.length >= 2 && m.has(Math.max(...yrs)) ? Math.max(...yrs) : ks[ks.length - 1];
        const va = val(a), vb = val(b);
        if (va != null && vb != null) {
          F(va, `${y.name}${s.name} en ${a}`, kindOf(y)); F(vb, `${y.name}${s.name} en ${b}`, kindOf(y));
          F(vb - va, `variación de ${y.name}${s.name} entre ${a} y ${b}`);
          if (va) { F(((vb / va) - 1) * 100, `variación porcentual de ${y.name}${s.name} entre ${a} y ${b}`, 'pct'); F(vb / va, `veces que se multiplicó ${y.name}${s.name} entre ${a} y ${b}`, 'ratio'); if (va > 0 && vb > 0 && b > a) F(((vb / va) ** (1 / (b - a)) - 1) * 100, `tasa media anual de ${y.name}${s.name} entre ${a} y ${b}`, 'pct'); }
          facts.push({ v: vb - va, label: `__dir|${y.name}${s.name}|${a}|${b}`, kind: 'dir' });
        }
      }
    }
  }
  // cada cifra contra los hechos
  const fmt = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('es-AR') : Math.abs(v) >= 10 ? v.toFixed(1).replace('.', ',') : v.toFixed(2).replace('.', ','));
  const named = [...new Set(rd.levels.map((l) => String(l.level)))];
  const nt = norm(rd.text);
  const STAT = [[/\b(promedio|promedia\w*|media|en promedio)\b/, 'promedio'], [/\bmediana\b/, 'mediana'], [/\b(total|suma\w*|en conjunto)\b/, 'total'], [/\b(maxim\w+|hasta|pico)\b/, 'máximo'], [/\b(minim\w+|apenas)\b/, 'mínimo']];
  const res = rd.numbers.map((q) => {
    const pool = facts.filter((f) => f.kind !== 'dir' && (q.pct ? f.kind === 'pct' || f.kind === 'pctval' : true));
    const tol = Math.max(q.step / 2, Math.abs(q.v) * 0.004) + 1e-9;
    // la oración de la cifra dice de qué habla: el valor nombrado más cerca, el año y el resumen («promedio», «total»…)
    const a0 = Math.max(nt.lastIndexOf('.', q.i - 1), nt.lastIndexOf(';', q.i - 1)) + 1;
    let b0 = nt.slice(q.j).search(/[.;](\s|$)/); b0 = b0 < 0 ? nt.length : q.j + b0;
    const inS = (pos) => pos >= a0 && pos < b0;
    const lvS = (rd.mentions || rd.levels).filter((l) => inS(l.pos)).map((l) => ({ l, d: (l.pos < q.i ? q.i - l.pos : (l.pos - q.j) * 1.5 + 4) + 100 * rd.numbers.filter((o) => o !== q && o.i > Math.min(l.pos, q.i) && o.i < Math.max(l.pos, q.i)).length + 40 * (nt.slice(Math.min(l.pos, q.i), Math.max(l.pos, q.j)).match(/,|:| pero | contra | frente a | mientras | y en | y el | y la /g) || []).length })).sort((x, y) => x.d - y.d);
    const nearLv = lvS.length ? lvS.filter((x) => x.l.pos === lvS[0].l.pos).map((x) => String(x.l.level)) : [];
    // «entre 1955 y 2005 pasó de A a B»: cada cifra con su año, en orden; si no, el año más cercano
    const yrAll = rd.times.filter((x) => x.inData && inS(x.pos)).sort((x, y) => x.pos - y.pos);
    const numAll = rd.numbers.filter((o) => !!o.pct === !!q.pct && inS(o.i) && (!yrAll.length || o.i > yrAll[yrAll.length - 1].pos));
    let paired = yrAll.length >= 2 && numAll.length === yrAll.length && numAll.includes(q) ? { v: yrAll[numAll.indexOf(q)].v } : null;
    // «desde 1980 aumentó del 8,2 % al 12,1 %»: la primera cifra es la del año nombrado y la segunda, la del último dato
    if (!paired && yrAll.length === 1 && numAll.length === 2 && numAll.includes(q) && R.lastTime != null && /^\s*(a|al|hasta|hasta el)\s+(el\s+|la\s+)?$/.test(nt.slice(numAll[0].j, numAll[1].i))) paired = { v: q === numAll[0] ? yrAll[0].v : +String(R.lastTime).slice(0, 4) };
    const yrS = paired || yrAll.map((x) => ({ v: x.v, d: Math.abs(x.pos - q.i) })).sort((x, y) => x.d - y.d)[0];
    const stat = (STAT.find(([rx]) => rx.test(nt.slice(a0, b0))) || [])[1] || null;
    // a igual distancia, primero los hechos sobre lo que la oración nombra
    const rel = (f) => (nearLv.some((l) => f.label.includes(`«${l}»`)) ? -1 : named.some((l) => f.label.includes(`«${l}»`)) ? 0 : f.label.includes('«') && named.length ? 2 : 1);
    const cutR = (f) => (yrS ? (f.label.includes(` en ${yrS.v}`) ? 0 : 1) : 0);
    const statR = (f) => (stat ? (f.label.startsWith(stat) ? 0 : 1) : 0);
    const cand = pool.map((f) => ({ f, d: Math.min(Math.abs(f.v - q.v), q.pct ? Math.abs(Math.abs(f.v) - q.v) : Infinity) }));
    const order = (x, y) => rel(x.f) - rel(y.f) || cutR(x.f) - cutR(y.f) || statR(x.f) - statR(y.f) || x.d - y.d;
    const hits = cand.filter((c) => c.d <= tol).sort(order).slice(0, 3);
    // «cerca de» solo vale si habla de lo mismo que el texto: primero el hecho exacto que la oración describe
    const same = cand.filter((c) => rel(c.f) < 2);
    const exact = same.filter((c) => rel(c.f) === -1 && cutR(c.f) === 0 && statR(c.f) === 0).sort((x, y) => x.d - y.d)[0];
    const nearC = exact && exact.d <= Math.abs(q.v) * 0.25 ? exact : same.sort((x, y) => x.d - y.d)[0];
    const show = (c) => `${c.f.label} (${fmt(c.f.v)}${c.f.kind === 'pct' || c.f.kind === 'pctval' ? ' %' : ''})`;
    // la oración dice valor, año y resumen, ese dato existe y no es la cifra: que coincida con otro dato es casualidad, no confirmación
    if (exact && exact.d > tol && (yrS || stat) && nearLv.length) {
      return { raw: q.raw, v: q.v, pct: q.pct, approx: !!q.approx, ok: false, hits: [], near: `${exact.f.label}: ${fmt(exact.f.v)}${exact.f.kind === 'pct' || exact.f.kind === 'pctval' ? ' %' : ''}${hits.length ? ` (la cifra sí coincide con ${show(hits[0])}, que es otro dato)` : ''}` };
    }
    const near = !hits.length && nearC && (nearC === exact || nearC.d <= Math.max(Math.abs(q.v) * 0.08, q.pct ? 4 : 0)) ? nearC : null;
    return { raw: q.raw, v: q.v, pct: q.pct, approx: !!q.approx, ok: hits.length > 0, hits: hits.map(show), near: near ? `${near.f.label}: ${fmt(near.f.v)}${near.f.kind === 'pct' || near.f.kind === 'pctval' ? ' %' : ''}` : null };
  });
  // el sentido del cambio que afirma el texto
  const claims = [];
  if (rd.direction) {
    const dirs = facts.filter((f) => f.kind === 'dir');
    const named = rd.cols.filter((o) => isNum(o.col)).map((o) => o.col.name);
    const d = dirs.find((f) => named.some((nm) => f.label.split('|')[1].startsWith(nm))) || (R.weight ? dirs[0] : null);
    if (d) { const [, what, a, b] = d.label.split('|'); const up = d.v > 0; claims.push({ ok: (rd.direction === 'up') === up, text: `El texto dice que ${rd.direction === 'up' ? 'aumenta' : 'disminuye'}; en los datos, ${what} ${up ? 'sube' : d.v < 0 ? 'baja' : 'no cambia'} entre ${a} y ${b}.` }); }
  }
  return { numbers: res, claims, nFacts: facts.length };
}

// lo que el texto pide y el gráfico actual no muestra (para las «preguntas a la figura»)
export function passageGaps(t, panel, project = null) {
  if (!panel || !panel.passage || !String(panel.passage.text || '').trim() || !t) return [];
  const rd = readPassage(panel.passage.text, t, project);
  const used = new Set(Object.values(panel.enc || {}).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v) => typeof v === 'string'));
  for (const f of panel.filters || []) used.add(f.col);
  const out = [];
  // el rótulo de los casos («partido», «radio») no es una variable que falte: cada punto o barra ya es un caso
  const R = rd.roles, isCase = (c) => c === R.label || c === R.entity;
  const missing = rd.cols.filter((o) => !used.has(o.col.key) && o.via === 'nombre' && !isCase(o.col)).map((o) => o.col.name);
  // un valor nombrado solo cuenta si el texto lo nombra entero y su columna tiene más de un valor entre lo que el gráfico muestra
  const lvMissing = [...new Set(rd.levels.filter((l) => !l.partial && !used.has(l.col.key) && !isCase(l.col) && levelsOf(t, l.col.key).length > 1 && !(panel.filters || []).length).map((l) => l.col.name))].filter((n) => !missing.includes(n));
  if (missing.length || lvMissing.length) out.push({ kind: 'warn', text: `El texto que acompaña nombra ${[...missing, ...lvMissing].map((n) => `«${n}»`).join(', ')} y el gráfico no ${missing.length + lvMissing.length > 1 ? 'las' : 'la'} muestra: ¿el lector va a encontrar en la figura lo que el párrafo afirma?` });
  if ((rd.absent || []).length) out.push({ kind: 'warn', text: `El texto que acompaña habla de ${rd.absent.map((a) => a.name).join(', ')} y la tabla del gráfico no tiene una columna que lo mida: la figura no puede sostener esa parte del párrafo.` });
  const ck = checkNumbers(t, rd, panel);
  const bad = ck.numbers.filter((q) => !q.ok && !q.approx);
  const off = bad.filter((q) => q.near), lost = bad.filter((q) => !q.near);
  for (const q of off.slice(0, 3)) out.push({ kind: 'warn', text: `El texto dice ${q.raw} y en los datos lo más cercano es ${q.near}. Si la cifra viene de otra fuente o de otro recorte, conviene decirlo en el párrafo.` });
  if (lost.length) out.push({ kind: 'info', text: `${lost.length === 1 ? 'Una cifra' : `${lost.length} cifras`} del texto (${lost.slice(0, 4).map((q) => q.raw).join('; ')}) no ${lost.length === 1 ? 'aparece' : 'aparecen'} en los resúmenes de estas variables: puede venir de otra fuente o de otro cálculo; conviene revisarla.` });
  for (const c of ck.claims) if (!c.ok) out.push({ kind: 'warn', text: `${c.text} El texto y los datos no dicen lo mismo.` });
  return out;
}
