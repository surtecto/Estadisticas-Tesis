// Ejecuta un plan del generador: guarda los análisis en el proyecto y crea las figuras (una lámina o una por idea)
// con el formato del destino. No depende de la interfaz: lo usan el editor y el asistente de proyecto nuevo.
import { uid } from '../util.js';
import { runAnalysis } from './analyses.js';
import { planFigures, pageFor } from './generate.js';
import { getMedia } from '../figure/media.js';
import { createFigure, defaultFigure, listFigures, saveFigure, getFigure } from '../library.js';

const LEVEL_PHRASE = { simple: 'descripción general', media: 'comparaciones y relaciones', compleja: 'modelos y estructura' };
const firstSentences = (s, max = 190) => { const parts = String(s || '').split(/(?<=\.)\s+/); let out = ''; for (const p of parts) { if ((out + ' ' + p).trim().length > max) break; out = `${out} ${p}`.trim(); } return out || String(s || '').slice(0, max); };

// analyses: registros { id, aid, tableId, params, created, tag, gen } listos para project.analyses
export function planAnalyses(plan, table) {
  const gen = uid('G');
  const now = new Date().toISOString();
  return plan.items.filter((it) => it.kind === 'analysis' && it.on).map((it) => ({ id: uid('A'), aid: it.aid, tableId: table.id, params: JSON.parse(JSON.stringify(it.params)), created: now, tag: it.tag, gen }));
}

// opts: { layout: 'lamina'|'separadas'|'actual', format: 'modo'|'figura', fig: figura actual (para 'actual' o para heredar formato),
//         media, style, caption: formato elegido a mano (asistente de proyecto nuevo), startNumber }
export async function materializePlan(projectId, table, plan, opts = {}) {
  const C = plan.config;
  const recs = planAnalyses(plan, table);
  // lectura llana de cada análisis, por etiqueta: sirve de bajada en las figuras con título
  const plain = {};
  for (const r of recs) {
    try { const res = runAnalysis(r.aid, table, r.params); const b = (res.blocks || []).find((x) => x.type === 'plain'); if (b && !plain[r.tag]) plain[r.tag] = b.text; } catch (e) { /* el resultado se verá en la mesa */ }
  }
  const useMode = opts.format !== 'figura' || !opts.fig;
  const base = opts.fig || null;
  const mediaId = opts.media || (useMode ? C.media : base.media.profileId);
  const media = getMedia(mediaId);
  const style = opts.style || (useMode ? C.style : base.style);
  const capMode = opts.caption || (useMode ? C.caption : (base.caption && base.caption.mode) || 'apa');
  const source = table.source && table.source.citation ? table.source.citation : '';
  const created = [];
  if (opts.layout === 'actual' && base) {
    const specs = planFigures(plan, { layout: 'lamina', media: getMedia(base.media.profileId) });
    const fig = await getFigure(base.id);
    const add = specs.flatMap((sp) => sp.panels.map((p) => ({ ...p, tableId: table.id, span: 1 })));
    fig.panels = [...(fig.panels || []), ...add];
    if (fig.panels.length > 1 && (fig.layout.cols || 1) === 1) fig.layout.cols = 2;
    fig.layout.letters = fig.panels.length > 1;
    await saveFigure(fig);
    return { analyses: recs, figures: [fig], added: add.length, reused: true };
  }
  const specs = planFigures(plan, { layout: opts.layout === 'separadas' ? 'separadas' : opts.layout === 'lamina' ? 'lamina' : null, media });
  let n = opts.startNumber || ((await listFigures(projectId)).length + 1);
  // si la figura actual está vacía, se usa para la primera en lugar de dejarla huérfana
  let reuse = base && !(base.panels || []).length ? base : null;
  for (const sp of specs) {
    const single = sp.panels.length === 1;
    const tag = sp.item ? sp.item.tag : null;
    // el título dice de qué trata la lámina: con uno o dos gráficos, sus nombres; con más, el nivel
    const names = sp.panels.map((p) => p.title).filter(Boolean);
    const title = single ? (sp.title || names[0] || sp.name)
      : names.length === 2 ? `${table.name}: ${names.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x.charAt(0).toLowerCase() + x.slice(1))).join(' y ')}`
        : `${table.name}: ${LEVEL_PHRASE[C.level.id]}${sp.part ? ` (${sp.part[0]} de ${sp.part[1]})` : ''}`;
    const subtitle = capMode === 'titulo' && single && tag && plain[tag] ? firstSentences(plain[tag]) : '';
    const page = pageFor(sp, media);
    const data = {
      name: single ? (sp.name || sp.title) : `${C.level.name}: ${LEVEL_PHRASE[C.level.id]}${sp.part ? ` (${sp.part[0]} de ${sp.part[1]})` : ''}`, style, media: { profileId: mediaId, quality: 'estandar' }, page, title, subtitle,
      caption: { mode: capMode, number: String(reuse ? (reuse.caption && reuse.caption.number) || n : n), note: '', source, autoNotes: true, inside: true },
      layout: { cols: sp.cols, gap: 5, letters: sp.panels.length > 1 },
      panels: sp.panels.map((p) => ({ ...p, tableId: table.id, ...(single ? { title: '' } : {}) })),
    };
    if (reuse) {
      const fig = await getFigure(reuse.id);
      Object.assign(fig, data, { palette: '', ramp: '', font: '', fontTitle: '' });
      await saveFigure(fig);
      created.push(fig); reuse = null;
    } else {
      created.push(await createFigure(projectId, defaultFigure(data)));
      n++;
    }
  }
  return { analyses: recs, figures: created, added: specs.reduce((a, s) => a + s.panels.length, 0), reused: false, plain };
}
