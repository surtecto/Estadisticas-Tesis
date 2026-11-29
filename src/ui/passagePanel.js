// «Del texto al gráfico»: se pega el fragmento que la figura va a acompañar y la app muestra qué leyó en él
// (variables, categorías, años, cifras, intención), propone los gráficos que le responden —con una vista previa de
// cada uno hecha con los datos— y verifica las cifras del texto contra la tabla.
import { el, clear, uid } from '../util.js';
import { formDialog } from './dialogs.js';
import { readPassage, proposeFromText, checkNumbers } from '../stats/passage.js';
import { getMode, modeConfig } from '../stats/modes.js';
import { getType, TYPE_ICONS } from '../charts/types.js';
import { getAnalysis } from '../stats/analyses.js';
import { renderFigure } from '../charts/figure.js';
import { defaultFigure, createFigure, listFigures } from '../library.js';

const ico = (id, n = 16) => el('span', { class: 'ty-ico', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="currentColor" stroke="currentColor" stroke-width="1.4">${TYPE_ICONS[id] || ''}</svg>` });
const KIND = { num: 'Medida', cat: 'Categoría', level: 'Valor de una categoría', time: 'Momento', number: 'Cifra', cue: 'Giro que indica la operación' };

// el texto con lo reconocido marcado
function markedText(rd, check) {
  const box = el('div', { class: 'psg-text' });
  let k = 0;
  const byPos = new Map((check ? check.numbers : []).map((q, i) => [rd.numbers[i].i, q]));
  for (const m of rd.marks) {
    if (m.i > k) box.appendChild(document.createTextNode(rd.text.slice(k, m.i)));
    const q = m.kind === 'number' ? byPos.get(m.i) : null;
    const cls = `mk mk-${m.kind}${q ? (q.ok ? ' mk-ok' : q.near ? ' mk-near' : ' mk-miss') : ''}`;
    box.appendChild(el('mark', { class: cls, title: m.kind === 'number' && q ? (q.ok ? `Coincide con: ${q.hits[0]}` : q.near ? `No coincide; lo más cercano: ${q.near}` : 'No está entre los resúmenes de estas variables') : `${KIND[m.kind]}: ${m.label}` }, rd.text.slice(m.i, m.j)));
    k = m.j;
  }
  if (k < rd.text.length) box.appendChild(document.createTextNode(rd.text.slice(k)));
  return box;
}
// la tabla del proyecto que mejor responde al texto
function bestTable(E, text, preferId) {
  let best = preferId && E.tables[preferId] ? preferId : E.tableOrder[0], bs = -1;
  for (const id of E.tableOrder) {
    const rd = readPassage(text, E.tables[id], E.project);
    const s = rd.cols.filter((o) => o.via === 'nombre').length * 2 + rd.cols.length + rd.levels.length + rd.times.filter((x) => x.inData).length * 0.5 + (id === preferId ? 0.5 : 0);
    if (s > bs) { bs = s; best = id; }
  }
  return best;
}
function panelFrom(p, tableId, text) {
  return { id: uid('P'), tableId, type: p.type, enc: JSON.parse(JSON.stringify(p.enc)), agg: p.agg, filters: JSON.parse(JSON.stringify(p.filters || [])), options: { legend: 'auto', ...JSON.parse(JSON.stringify(p.options || {})) }, title: '', span: 1, passage: { text } };
}
function thumb(E, p, tableId) {
  const box = el('div', { class: 'psg-thumb' });
  try {
    const fig = defaultFigure({ style: E.fig.style, palette: E.fig.palette || '', media: { profileId: 'tesis-a4', quality: 'estandar' }, page: { w: 92, h: p.type === 'map' || p.type === 'pyramid' ? 78 : 62 }, caption: { mode: 'ninguno', number: '', note: '', source: '', autoNotes: false, inside: true }, layout: { cols: 1, gap: 4, letters: false }, panels: [panelFrom(p, tableId, '')] });
    const r = renderFigure(fig, { tables: E.tables, project: E.project, comma: E.project.meta.decimal !== 'dot', screen: true });
    r.svg.removeAttribute('width'); r.svg.removeAttribute('height');
    box.appendChild(r.svg);
  } catch (e) { console.error(e); box.appendChild(el('p', { class: 'note' }, 'Sin vista previa.')); }
  return box;
}

export async function passageDialog(E, { text = null, tableId = null } = {}) {
  if (!E.tableOrder.length) { E.toast('Primero agregá una tabla de datos.', 'warn'); E.setLeftTab('datos'); return; }
  const cur = E.fig.panels[E.activePanel] || null;
  const S = { text: text != null ? text : (cur && cur.passage ? cur.passage.text : ''), tableId: tableId || (cur && cur.tableId) || E.activeTable || E.tableOrder[0], pick: 0, props: [], rd: null, where: cur && cur.enc && Object.keys(cur.enc).length && !(cur.passage && cur.passage.text) ? 'nuevo' : 'panel', withAnalysis: true, tableTouched: false };
  if (!cur) S.where = 'nuevo';
  const mode = getMode(E.project), MC = modeConfig(mode);
  const ta = el('textarea', { class: 'psg-ta', rows: 6, placeholder: 'Pegá acá el párrafo que este gráfico va a acompañar. Por ejemplo: «Entre 1991 y 2010 la población del partido creció un 23 %, con un ritmo mayor en las localidades del corredor de la ruta 7».' });
  ta.value = S.text;
  const left = el('div', { class: 'psg-l' }), right = el('div', { class: 'psg-r' });
  const body = el('div', { class: 'psg' }, left, right);
  let timer = null;
  const draw = () => {
    S.text = ta.value;
    if (!S.tableTouched && S.text.trim()) S.tableId = bestTable(E, S.text, S.tableId);
    const t = E.tables[S.tableId];
    const rd = readPassage(S.text, t, E.project);
    S.rd = rd;
    S.props = rd.empty ? [] : proposeFromText(t, mode, rd, E.project);
    if (S.pick >= S.props.length) S.pick = 0;
    const ck = rd.empty ? null : checkNumbers(t, rd, S.props[S.pick] || null);
    // ----- izquierda: lo leído
    const keep = [...left.children].filter((n) => n.dataset && n.dataset.keep);
    clear(left); left.append(...keep);
    if (rd.empty) { left.append(el('p', { class: 'note' }, 'La app busca en el texto los nombres de las columnas y de sus categorías, los años, las cifras y los giros que dicen qué se hace con ellos («aumentó», «mayor que», «se relaciona», «el 40 %», «depende de»…). Con eso propone el gráfico; no envía el texto a ningún lado.')); }
    else {
      const tsel = el('select', {}, ...E.tableOrder.map((id) => el('option', { value: id, selected: id === S.tableId }, E.tables[id].name)));
      tsel.addEventListener('change', () => { S.tableId = tsel.value; S.tableTouched = true; S.pick = 0; draw(); });
      const chips = (label, items, cls) => (items.length ? el('div', { class: 'psg-row' }, el('span', { class: 'psg-k' }, label), el('span', { class: 'psg-chips' }, ...items.map((x) => el('span', { class: `psg-chip ${cls}` }, x)))) : null);
      const numsC = rd.cols.filter((o) => rd.roles.nums.includes(o.col)).map((o) => o.col.name + (o.via === 'sinónimo' ? ' (por sinónimo)' : ''));
      const catsC = rd.cols.filter((o) => !rd.roles.nums.includes(o.col) && o.col !== rd.roles.time).map((o) => o.col.name + (o.via === 'sinónimo' ? ' (por sinónimo)' : ''));
      const none = !rd.cols.length && !rd.levels.length && !rd.times.some((x) => x.inData);
      left.append(
        el('h3', { class: 'psg-h' }, 'Lo que la app leyó'), markedText(rd, ck),
        el('div', { class: 'psg-legend' }, ...[['num', 'medida'], ['cat', 'categoría'], ['level', 'valor'], ['time', 'momento'], ['number', 'cifra'], ['cue', 'operación']].map(([k, l]) => el('span', {}, el('mark', { class: `mk mk-${k}` }, l)))),
        ...(E.tableOrder.length > 1 ? [el('div', { class: 'field psg-table' }, el('label', {}, 'Tabla a la que se refiere'), tsel)] : []),
        ...(none ? [el('p', { class: 'warn-note' }, `No encontré en el texto ninguna columna ni categoría de «${t.name}». Probá nombrar la variable como figura en la tabla (${t.columns.slice(0, 4).map((c) => c.name).join(', ')}…) o elegí otra tabla.`)] : [
          chips('Medidas', numsC, 'c-num'), chips('Categorías', catsC, 'c-cat'), chips('Valores nombrados', [...new Set(rd.levels.map((l) => `${l.level}${l.partial ? ` (por «${l.word}»)` : ''}`))], 'c-level'),
          chips('Momentos', [...new Set(rd.times.map((x) => `${x.v}${x.inData || !rd.roles.time ? '' : ' (no está en la tabla)'}`))], 'c-time'),
          chips('Qué quiere decir', rd.intents.slice(0, 3).map((i) => i.name), 'c-cue'),
        ].filter(Boolean)));
      if (!none && (rd.absent || []).length) left.append(el('p', { class: 'warn-note' }, `El texto habla de ${rd.absent.map((a) => `${a.name} («${a.word}»)`).join(', ')} y «${t.name}» no tiene una columna que lo mida: ningún gráfico de esta tabla va a mostrar eso.`));
      if (ck && (ck.numbers.length || ck.claims.length)) {
        left.append(el('h3', { class: 'psg-h' }, 'Las cifras del texto, contra los datos'),
          el('ul', { class: 'psg-nums' },
            ...ck.claims.map((c) => el('li', { class: c.ok ? 'ok' : 'miss' }, el('b', {}, c.ok ? '✓' : '✗'), el('span', {}, c.text))),
            ...ck.numbers.map((q) => el('li', { class: q.ok ? 'ok' : q.near ? 'near' : 'miss' }, el('b', {}, q.ok ? '✓' : q.near ? '≈' : '?'), el('span', {}, el('strong', {}, q.raw), q.ok ? ` coincide con ${q.hits[0]}${q.hits.length > 1 ? ` (y ${q.hits.length - 1} más)` : ''}.` : q.near ? ` no coincide: lo más cercano es ${q.near}.` : ' no está entre los promedios, totales, porcentajes y variaciones de estas variables.')))),
          el('p', { class: 'note' }, 'Una cifra que no aparece no es necesariamente un error: puede venir de otra fuente, de otro recorte o de un cálculo que la app no hace.'));
      }
    }
    // ----- derecha: propuestas
    clear(right);
    if (rd.empty) { right.append(el('div', { class: 'psg-empty' }, el('p', {}, 'Las propuestas de gráfico aparecen acá, cada una con su vista previa hecha con tus datos.'))); return; }
    if (!S.props.length) { right.append(el('div', { class: 'psg-empty' }, el('p', {}, 'Con lo que el texto nombra no alcanza para proponer un gráfico de esta tabla.'))); return; }
    right.append(el('h3', { class: 'psg-h' }, `Gráficos que responden al texto · nivel ${MC.level.adj}`));
    S.props.forEach((p, i) => {
      const ty = getType(p.type);
      const an = p.analysis ? getAnalysis(p.analysis.aid) : null;
      const rb = el('input', { type: 'radio', name: 'psg-pick', checked: i === S.pick });
      rb.addEventListener('change', () => { S.pick = i; draw(); });
      right.append(el('label', { class: `psg-card ${i === S.pick ? 'on' : ''}` }, rb,
        thumb(E, p, S.tableId),
        el('span', { class: 'psg-ct' }, el('span', { class: 'psg-cn' }, ico(p.type, 17), el('strong', {}, ty.name), i === 0 ? el('em', {}, 'la que mejor responde') : null, p.upper ? el('em', { class: 'up' }, 'de un nivel superior') : null),
          el('span', { class: 'psg-cw' }, p.why), p.assumed ? el('span', { class: 'psg-cs' }, p.assumed) : null, an ? el('span', { class: 'psg-ca' }, `Análisis que la acompaña: ${an.name}.`) : null)));
    });
    const wsel = el('select', {}, ...[...(cur ? [['panel', `Reemplazar el panel activo de «${E.fig.name}»`]] : []), ['nuevo', `Agregar como panel nuevo a «${E.fig.name}»`], ['figura', 'Crear una figura nueva']].map(([v, l]) => el('option', { value: v, selected: S.where === v }, l)));
    wsel.addEventListener('change', () => { S.where = wsel.value; });
    const ac = el('input', { type: 'checkbox', checked: S.withAnalysis });
    ac.addEventListener('change', () => { S.withAnalysis = ac.checked; });
    right.append(el('div', { class: 'psg-out' }, el('div', { class: 'field' }, el('label', {}, 'Dónde va'), wsel), el('label', { class: 'check' }, ac, el('span', {}, 'Calcular también el análisis y dejarlo en «Resultados»'))));
  };
  const taWrap = el('div', { class: 'field', 'data-keep': '1' }, el('label', {}, 'El texto que va a acompañar al gráfico'), ta);
  left.append(taWrap);
  ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 350); });
  draw();
  const p = formDialog({ title: 'Del texto al gráfico', body, ok: 'Usar este gráfico', wide: true, validate: () => { clearTimeout(timer); if (S.text !== ta.value) draw(); return S.props.length ? true : 'Todavía no hay un gráfico propuesto: escribí o pegá el texto.'; } });
  document.getElementById('app-dialog').classList.add('xwide');
  setTimeout(() => { if (!ta.value) ta.focus(); }, 60);
  const ok = await p;
  document.getElementById('app-dialog').classList.remove('xwide');
  if (!ok) return;
  await applyProposal(E, S.props[S.pick], { tableId: S.tableId, text: S.text, where: S.where, withAnalysis: S.withAnalysis });
}

export async function applyProposal(E, prop, { tableId, text, where = 'panel', withAnalysis = true } = {}) {
  try {
    const np = panelFrom(prop, tableId, text);
    let figId = E.fig.id;
    if (where === 'figura') {
      await E.flush();
      const n = E.figures.length + 1;
      const f = await createFigure(E.projectId, defaultFigure({ name: prop.title || `Figura ${n}`, style: E.fig.style, palette: E.fig.palette || '', media: { ...E.fig.media }, title: prop.title || '', caption: { ...(E.fig.caption || {}), number: String(n), note: '', source: (E.tables[tableId].source && E.tables[tableId].source.citation) || '' }, layout: { cols: 1, gap: 5, letters: false }, panels: [np] }));
      E.figures = await listFigures(E.projectId);
      figId = f.id;
    } else if (where === 'nuevo' || !E.fig.panels.length) {
      np.title = E.fig.panels.length ? prop.title : '';
      E.fig.panels.push(np);
      if (E.fig.panels.length > 1 && (E.fig.layout.cols || 1) === 1 && E.fig.panels.length % 2 === 0) E.fig.layout.cols = 2;
      E.fig.layout.letters = E.fig.panels.length > 1;
      E.activePanel = E.fig.panels.length - 1;
      if (E.fig.panels.length === 1 && !E.fig.title) E.fig.title = prop.title || '';
    } else {
      const old = E.fig.panels[E.activePanel];
      Object.assign(old, { tableId: np.tableId, type: np.type, enc: np.enc, agg: np.agg, filters: np.filters, options: np.options, passage: np.passage });
      if (E.fig.panels.length === 1 && !E.fig.title) E.fig.title = prop.title || '';
      else if (E.fig.panels.length > 1) old.title = prop.title || old.title || '';
    }
    if (withAnalysis && prop.analysis) {
      const rec = { id: uid('A'), aid: prop.analysis.aid, tableId, params: JSON.parse(JSON.stringify(prop.analysis.params)), created: new Date().toISOString(), tag: prop.intent, fromText: true };
      E.project.analyses = [rec, ...(E.project.analyses || [])].slice(0, 80);
      await E.saveProject();
      const { rerunSaved } = await import('./statsPanel.js');
      rerunSaved(E);
    }
    E.activeTable = tableId;
    if (where === 'figura') { E.view = 'figure'; E.leftTab = 'graf'; await E.switchFigure(figId); }
    else { E.leftTab = 'graf'; E.view = 'figure'; E.changed('texto', { left: true, right: true }); if (E.setView) E.setView('figure'); }
    E.toast(`Gráfico armado desde el texto${withAnalysis && prop.analysis ? ', con su análisis en «Resultados»' : ''}. El texto quedó guardado con el panel.`, 'ok', 5000);
  } catch (e) { console.error(e); E.toast(`No se pudo armar el gráfico: ${e.message}`, 'error'); }
}
