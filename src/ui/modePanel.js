// Modo de trabajo del proyecto (nivel × disciplina × destino) y generador de estadísticas: el selector de modo,
// el diálogo «Generar estadísticas» con su plan revisable y la aplicación del plan en el editor.
import { el, clear } from '../util.js';
import { LEVELS, DISCIPLINES, PURPOSES, getMode, modeConfig, modeLabel, recommendedCharts, recommendedAnalyses } from '../stats/modes.js';
import { getType, TYPE_ICONS } from '../charts/types.js';
import { getAnalysis } from '../stats/analyses.js';
import { getMedia } from '../figure/media.js';
import { getTheme } from '../charts/themes.js';
import { levelsOf } from '../data/table.js';
import { formDialog } from './dialogs.js';
import { buildPlan } from '../stats/generate.js';
import { materializePlan } from '../stats/apply.js';
import { listFigures } from '../library.js';
import { passageHints } from '../stats/passage.js';

const ico = (id, n = 16) => el('span', { class: 'ty-ico', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="currentColor" stroke="currentColor" stroke-width="1.4">${TYPE_ICONS[id] || ''}</svg>` });
// marca del nivel: una, dos o tres variables enlazadas
const LEVEL_MARK = {
  simple: '<circle cx="12" cy="12" r="5"/>',
  media: '<circle cx="7" cy="12" r="4.2"/><circle cx="17" cy="12" r="4.2"/><path d="M11 12h2" stroke-width="2"/>',
  compleja: '<circle cx="12" cy="6" r="3.6"/><circle cx="5.5" cy="17" r="3.6"/><circle cx="18.5" cy="17" r="3.6"/><path d="M10 9l-3 5M14 9l3 5M9 17h6" stroke-width="1.6" fill="none"/>',
};
const levelMark = (id, n = 22) => el('span', { class: 'lvl-mark', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="currentColor" stroke="currentColor">${LEVEL_MARK[id]}</svg>` });
const CAP_NAME = { apa: 'epígrafe APA (Figura N, título, nota y fuente)', titulo: 'título que afirma arriba y fuente al pie' };
const LANG_NAME = { apa: 'redacción para la tesis (APA)', llano: 'lectura en palabras simples; el detalle técnico queda plegado', ambos: 'lectura llana y redacción APA, las dos' };

// ---------- selector de modo ----------
export function modePicker(mode, onChange = () => {}, { summary = true } = {}) {
  const root = el('div', { class: 'mode-pick' });
  const draw = () => {
    clear(root);
    const C = modeConfig(mode);
    const set = (k, v) => { mode[k] = v; onChange(mode); draw(); };
    root.append(
      el('h3', { class: 'mp-h3' }, el('b', {}, '1'), 'Nivel: cuántas variables se miran a la vez'),
      el('div', { class: 'lvl-row', role: 'radiogroup', 'aria-label': 'Nivel' }, ...LEVELS.map((L) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(mode.level === L.id), class: `lvl-card ${mode.level === L.id ? 'on' : ''}`, onclick: () => set('level', L.id) },
        el('span', { class: 'lvl-top' }, levelMark(L.id), el('strong', {}, L.name), el('em', {}, L.verb)),
        el('span', { class: 'lvl-q' }, L.question), el('span', { class: 'lvl-d' }, L.desc), el('span', { class: 'lvl-l' }, el('i', {}, 'Su límite: '), L.limit)))),
      el('h3', { class: 'mp-h3' }, el('b', {}, '2'), 'Disciplina: desde dónde se pregunta'),
      el('div', { class: 'disc-row', role: 'radiogroup', 'aria-label': 'Disciplina' }, ...DISCIPLINES.map((D) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(mode.discipline === D.id), class: `mode-opt ${mode.discipline === D.id ? 'on' : ''}`, title: D.desc, onclick: () => set('discipline', D.id) }, D.name))),
      el('p', { class: 'note mp-desc' }, C.discipline.desc),
      el('h3', { class: 'mp-h3' }, el('b', {}, '3'), 'Destino: para quién y para qué se quiere entender'),
      el('div', { class: 'purp-row', role: 'radiogroup', 'aria-label': 'Destino' }, ...PURPOSES.map((P) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(mode.purpose === P.id), class: `purp-card ${mode.purpose === P.id ? 'on' : ''}`, onclick: () => set('purpose', P.id) },
        el('strong', {}, P.name), el('em', {}, P.who), el('span', {}, P.desc)))));
    if (summary) root.appendChild(modeSummary(mode));
  };
  draw();
  return root;
}
export function modeSummary(mode) {
  const C = modeConfig(mode);
  const charts = recommendedCharts(mode, 7), an = recommendedAnalyses(mode).slice(0, 6);
  const md = getMedia(C.media), th = getTheme(C.style);
  return el('div', { class: 'mode-sum' },
    el('div', { class: 'ms-head' }, levelMark(mode.level, 18), el('strong', {}, modeLabel(mode))),
    el('p', {}, C.lead),
    el('dl', {},
      el('dt', {}, 'Gráficos de cabecera'), el('dd', { class: 'ms-charts' }, ...charts.map((id) => el('span', { class: 'ms-chart', title: getType(id).desc }, ico(id), getType(id).name))),
      el('dt', {}, 'Análisis'), el('dd', {}, an.map((a) => getAnalysis(a).name).join(' · ') || '—'),
      el('dt', {}, 'Figura'), el('dd', {}, `${md.name} · estilo «${th.name}» · ${CAP_NAME[C.caption]}; ${C.layout === 'separadas' ? 'una figura por idea' : `lámina de hasta ${C.maxPanels} paneles`}.`),
      el('dt', {}, 'Resultados'), el('dd', {}, `${LANG_NAME[C.lang].replace(/^./, (c) => c.toUpperCase())}.`),
      ...(C.cautions.length ? [el('dt', {}, `${C.discipline.short} advierte`), el('dd', {}, el('ul', {}, ...C.cautions.map((c) => el('li', {}, c))))] : [])));
}

const xwide = (on) => { const d = document.getElementById('app-dialog'); if (d) d.classList.toggle('xwide', on); };

// ---------- diálogo: cambiar el modo del proyecto ----------
export async function modeDialog(E) {
  const m = { ...getMode(E.project) };
  const before = { ...m };
  const fmt = el('input', { type: 'checkbox' });
  const fmtRow = el('label', { class: 'check mode-fmt' }, fmt, el('span', {}, 'Pasar la figura abierta al formato del destino (tamaño, estilo y epígrafe)'));
  const body = el('div', {}, modePicker(m, () => { fmt.checked = m.purpose !== before.purpose; }), fmtRow);
  const p = formDialog({ title: 'Modo de trabajo', body, ok: 'Usar este modo', wide: true });
  xwide(true);
  const ok = await p;
  xwide(false);
  if (!ok) return false;
  E.project.mode = { ...m };
  await E.saveProject();
  if (fmt.checked && E.fig) {
    const C = modeConfig(m);
    // una lámina alta conserva su proporción al cambiar de destino impreso; en pantalla manda la proporción del destino
    const nm = getMedia(C.media);
    const page = E.fig.page && nm.kind === 'print' ? { w: nm.page.w, h: Math.round((E.fig.page.h * nm.page.w) / E.fig.page.w) } : null;
    Object.assign(E.fig, { media: { profileId: C.media, quality: 'estandar' }, page, style: C.style, palette: '', ramp: '', font: '', fontTitle: '' });
    E.fig.caption = { ...(E.fig.caption || {}), mode: C.caption };
    E.changed('modo', { left: true, right: true });
  } else { E.renderLeft(); E.renderBoard(); }
  if (E.renderMode) E.renderMode();
  E.toast(`Modo: ${modeLabel(m)}.`);
  return true;
}

// ---------- diálogo: generar estadísticas ----------
export async function generateDialog(E, { tableId = null } = {}) {
  if (!E.tableOrder.length) { E.toast('Primero agregá una tabla de datos.', 'warn'); E.setLeftTab('datos'); return; }
  const m = { ...getMode(E.project) };
  const S = { tableId: tableId && E.tables[tableId] ? tableId : (E.activeTable && E.tables[E.activeTable] ? E.activeTable : E.tableOrder[0]), picks: {}, plan: null, layout: null, format: 'modo', off: new Set(), on: new Set(), text: '', textOpen: false };
  const body = el('div', { class: 'gen' });
  const draw = () => {
    clear(body);
    const t = E.tables[S.tableId];
    const C = modeConfig(m);
    let plan;
    // el texto que va a acompañar, si lo hay, elige la variable de interés y el grupo y pone primero lo que pide
    const hint = S.text.trim() ? passageHints(S.text, t, E.project) : null;
    const picks = hint ? { ...hint.picks, ...S.picks } : S.picks;
    try { plan = buildPlan(t, m, picks, E.project, { boost: hint ? hint.boost : [] }); } catch (e) { console.error(e); body.append(el('p', { class: 'warn-note' }, `No se pudo armar el plan: ${e.message}`)); return; }
    // lo que la persona marcó o desmarcó se respeta mientras la pieza siga en el plan
    const keyOf = (it) => `${it.kind}|${it.aid || it.type}|${it.tag}|${it.title}`;
    for (const it of plan.items) { const k = keyOf(it); if (S.off.has(k)) it.on = false; else if (S.on.has(k)) it.on = true; }
    S.plan = plan;
    if (!S.layout) S.layout = C.layout;
    // nivel
    const lv = el('div', { class: 'lvl-tabs', role: 'tablist' }, ...LEVELS.map((L) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(m.level === L.id), class: `lvl-tab ${m.level === L.id ? 'on' : ''}`, onclick: () => { m.level = L.id; S.off.clear(); S.on.clear(); draw(); } },
      levelMark(L.id, 18), el('strong', {}, L.name), el('span', {}, L.verb))));
    const head = el('div', { class: 'gen-head' }, lv,
      el('p', { class: 'gen-lead' }, el('strong', {}, `${C.level.question} `), C.lead),
      el('p', { class: 'note' }, `Disciplina: ${C.discipline.name} · Destino: ${C.purpose.name}. `, el('button', { type: 'button', class: 'linklike', onclick: () => { finishNow(); setTimeout(async () => { await modeDialog(E); setTimeout(() => generateDialog(E, { tableId: S.tableId }), 60); }, 60); } }, 'Cambiar el modo…')));
    // variables
    const tsel = el('select', {}, ...E.tableOrder.map((id) => el('option', { value: id, selected: id === S.tableId }, E.tables[id].name)));
    tsel.addEventListener('change', () => { S.tableId = tsel.value; S.picks = {}; S.off.clear(); S.on.clear(); draw(); });
    const R = plan.roles;
    const auto = (key) => { const c = key ? t.columns.find((x) => x.key === key) : null; return c ? c.name : 'ninguna'; };
    const ysel = el('select', {}, el('option', { value: '' }, `Automática (${auto(plan.picks.y)})`),
      el('optgroup', { label: 'Medidas' }, ...R.nums.map((c) => el('option', { value: c.key, selected: S.picks.y === c.key }, c.name))),
      ...(R.weight ? [] : [el('optgroup', { label: 'Categorías' }, ...R.cats.map((c) => el('option', { value: c.key, selected: S.picks.y === c.key }, c.name)))]));
    ysel.addEventListener('change', () => { if (ysel.value) S.picks.y = ysel.value; else delete S.picks.y; S.off.clear(); S.on.clear(); draw(); });
    const gsel = el('select', {}, el('option', { value: '' }, `Automático (${auto(plan.picks.g)})`), ...[...R.cats, ...(R.weight ? R.manyCats : [])].map((c) => el('option', { value: c.key, selected: S.picks.g === c.key }, `${c.name} (${levelsOf(t, c.key).length})`)));
    gsel.addEventListener('change', () => { if (gsel.value) S.picks.g = gsel.value; else delete S.picks.g; S.off.clear(); S.on.clear(); draw(); });
    const vars = el('div', { class: 'gen-vars' },
      el('div', { class: 'field' }, el('label', {}, 'Tabla'), tsel),
      el('div', { class: 'field' }, el('label', {}, 'Variable de interés'), ysel),
      el('div', { class: 'field' }, el('label', {}, m.level === 'simple' ? 'Desglosar por' : 'Comparar por'), gsel));
    let xsBox = null;
    if (m.level === 'compleja' && !R.weight) {
      const cur = new Set(S.picks.xs || []);
      const cand = [...R.nums, ...R.cats].filter((c) => c.key !== plan.picks.y);
      xsBox = el('div', { class: 'field' }, el('label', {}, 'Variables del modelo (vacío = las que más se asocian con la variable de interés)'),
        el('div', { class: 'chips multi' }, ...cand.map((c) => { const i = el('input', { type: 'checkbox', checked: cur.has(c.key) }); i.addEventListener('change', () => { const s = new Set(S.picks.xs || []); if (i.checked) s.add(c.key); else s.delete(c.key); S.picks.xs = cand.map((x) => x.key).filter((k) => s.has(k)); if (!S.picks.xs.length) delete S.picks.xs; S.off.clear(); S.on.clear(); draw(); }); return el('label', { class: 'chip' }, i, el('span', { class: `tdot t-${c.type}` }), c.name); })));
    }
    // roles detectados
    const roleBits = [R.weight ? `tabla agregada (cantidades en «${R.weight.name}»)` : `${R.n} casos`, R.time ? `tiempo: ${R.time.name}` : null, R.geo ? `territorio: ${R.geo.name}` : null, (R.label || R.entity) ? `caso: ${(R.label || R.entity).name}` : null, R.cats.length ? `${R.cats.length} categoría${R.cats.length > 1 ? 's' : ''} para agrupar` : null, !R.weight && R.nums.length ? `${R.nums.length} medida${R.nums.length > 1 ? 's' : ''}` : null].filter(Boolean);
    // plan
    const nA = () => plan.items.filter((i) => i.kind === 'analysis' && i.on).length, nP = () => plan.items.filter((i) => i.kind === 'panel' && i.on).length;
    const count = el('span', { class: 'gen-count' });
    const upd = () => { count.textContent = `${nA()} análisis · ${nP()} gráfico${nP() === 1 ? '' : 's'}`; };
    const list = el('ul', { class: 'plan' });
    const lvName = { 1: 'simple', 2: 'medio', 3: 'complejo' };
    for (const it of plan.items) {
      const cb = el('input', { type: 'checkbox', checked: it.on });
      cb.addEventListener('change', () => { it.on = cb.checked; const k = keyOf(it); if (cb.checked) { S.on.add(k); S.off.delete(k); } else { S.off.add(k); S.on.delete(k); } upd(); });
      list.appendChild(el('li', { class: `plan-it plan-${it.kind === 'panel' ? 'chart' : 'analysis'}` }, el('label', {}, cb,
        it.kind === 'panel' ? ico(it.type, 18) : el('span', { class: 'plan-sigma', 'aria-hidden': 'true' }, 'Σ'),
        el('span', { class: 'plan-txt' }, el('span', { class: 'plan-t' }, el('small', {}, it.kind === 'panel' ? 'Gráfico' : 'Análisis'), it.title, it.level < C.level.n ? el('span', { class: 'plan-lv' }, `nivel ${lvName[it.level]}`) : null, it.fromText ? el('span', { class: 'plan-lv plan-tx' }, 'lo pide el texto') : null), el('span', { class: 'plan-w' }, it.why)))));
    }
    upd();
    const maxNote = plan.items.filter((i) => i.kind === 'panel').length > C.maxPanels ? el('p', { class: 'note' }, `El destino «${C.purpose.name}» admite ${C.maxPanels} gráficos por ${C.layout === 'separadas' ? 'tanda' : 'lámina'}: van marcados los que la disciplina pone primero; el resto se puede sumar.`) : null;
    // dónde y con qué formato
    const lay = el('select', {}, ...[['lamina', 'Una lámina nueva con todos los gráficos'], ['separadas', 'Una figura por gráfico'], ['actual', `Agregar a la figura abierta («${E.fig.name}»)`]].map(([v, l]) => el('option', { value: v, selected: S.layout === v }, l)));
    lay.addEventListener('change', () => { S.layout = lay.value; fsel.disabled = S.layout === 'actual'; });
    const md = getMedia(C.media), th = getTheme(C.style);
    const fsel = el('select', { disabled: S.layout === 'actual' }, ...[['modo', `El del destino: ${md.name} · «${th.name}»`], ['figura', `El de la figura abierta: ${getMedia(E.fig.media.profileId).name} · «${getTheme(E.fig.style).name}»`]].map(([v, l]) => el('option', { value: v, selected: S.format === v }, l)));
    fsel.addEventListener('change', () => { S.format = fsel.value; });
    const tta = el('textarea', { rows: 3, placeholder: 'Opcional: pegá el párrafo que estas estadísticas van a acompañar. La app toma de ahí la variable de interés y el grupo, y pone primero lo que el texto pide.' });
    tta.value = S.text;
    let tt = null;
    tta.addEventListener('input', () => { clearTimeout(tt); tt = setTimeout(() => { S.text = tta.value; S.textOpen = true; const pos = tta.selectionStart; S.off.clear(); S.on.clear(); draw(); const n = body.querySelector('.gen-text textarea'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 600); });
    const understood = hint && !hint.rd.empty ? [hint.rd.cols.length ? `variables: ${hint.rd.cols.map((o) => o.col.name).join(', ')}` : '', hint.rd.levels.length ? `valores: ${hint.rd.levels.map((l) => l.level).slice(0, 5).join(', ')}` : '', hint.rd.intents.length ? `intención: ${hint.rd.intents.slice(0, 2).map((i) => i.name.toLowerCase()).join(' y ')}` : ''].filter(Boolean).join(' · ') : '';
    const textBox = el('details', { class: 'sec gen-text', open: S.textOpen || !!S.text }, el('summary', {}, 'El texto que van a acompañar (opcional)'), tta,
      hint && !hint.rd.empty ? el('p', { class: 'note' }, understood ? `Leído en el texto: ${understood}.` : 'No reconocí en el texto variables de esta tabla.') : null,
      hint && (hint.rd.absent || []).length ? el('p', { class: 'warn-note' }, `El texto habla de ${hint.rd.absent.map((a) => a.name).join(', ')} y esta tabla no tiene una columna que lo mida.`) : null);
    textBox.addEventListener('toggle', () => { S.textOpen = textBox.open; });
    body.append(head, vars, textBox, ...(xsBox ? [xsBox] : []), el('p', { class: 'note gen-roles' }, `Lo que la app leyó de la tabla: ${roleBits.join(' · ')}.`),
      ...(plan.notes.length ? [el('ul', { class: 'gen-notes' }, ...plan.notes.map((n) => el('li', {}, n)))] : []),
      el('div', { class: 'plan-head' }, el('h3', {}, plan.downgraded ? 'Plan (descriptivo)' : `Plan del nivel ${lvName[C.level.n]}`), count), list, ...(maxNote ? [maxNote] : []),
      el('div', { class: 'field-row gen-out' }, el('div', { class: 'field' }, el('label', {}, 'Dónde van los gráficos'), lay), el('div', { class: 'field' }, el('label', {}, 'Formato de las figuras'), fsel)),
      ...(C.cautions.length ? [el('details', { class: 'sec' }, el('summary', {}, `Lo que ${C.discipline.short.toLowerCase()} le pregunta a estas cifras`), el('ul', { class: 'note' }, ...C.cautions.map((c) => el('li', {}, c))))] : []));
  };
  let finishNow = () => {};
  draw();
  const p = formDialog({ title: 'Generar estadísticas', body, ok: 'Generar', wide: true, validate: () => (S.plan && S.plan.items.some((i) => i.on) ? true : 'Marcá al menos una pieza del plan.') });
  xwide(true);
  finishNow = () => { const d = document.getElementById('app-dialog'); if (d && d.open) d.close(); };
  const ok = await p;
  xwide(false);
  if (!ok) return;
  await runPlan(E, S.plan, { tableId: S.tableId, layout: S.layout, format: S.format, mode: m });
}

// Ejecuta el plan dentro del editor abierto y deja a la vista la primera figura generada
export async function runPlan(E, plan, { tableId, layout, format = 'modo', mode = null } = {}) {
  const t = E.tables[tableId];
  try {
    await E.flush();
    if (mode && mode.level !== getMode(E.project).level) { E.project.mode = { ...getMode(E.project), level: mode.level }; }
    const res = await materializePlan(E.projectId, t, plan, { layout, format, fig: E.fig });
    E.project.analyses = [...res.analyses, ...(E.project.analyses || [])].slice(0, 80);
    await E.saveProject();
    const { rerunSaved } = await import('./statsPanel.js');
    rerunSaved(E);
    E.figures = await listFigures(E.projectId);
    const first = res.figures[0];
    E.activeTable = tableId;
    if (first) { E.view = 'figure'; E.leftTab = 'graf'; await E.switchFigure(first.id); }
    else { E.setView('results'); E.renderLeft(); }
    if (E.renderMode) E.renderMode();
    const nA = res.analyses.length, nF = res.figures.length;
    E.toast(`Listo: ${nA} análisis en «Resultados»${res.reused && layout === 'actual' ? ` y ${res.added} panel${res.added === 1 ? '' : 'es'} en esta figura` : nF ? ` y ${nF} figura${nF === 1 ? '' : 's'} con ${res.added} gráfico${res.added === 1 ? '' : 's'}` : ''}. Revisá y ajustá: es un punto de partida.`, 'ok', 6000);
  } catch (e) { console.error(e); E.toast(`No se pudo generar: ${e.message}`, 'error'); }
}
