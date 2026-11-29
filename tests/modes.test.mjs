// Plan de cada modo sobre las tablas de ejemplo: se arma, se corren todos sus análisis y se informa lo que falla.
// Se compila con esbuild porque las tablas de ejemplo importan JSON:  npm run test:modes
import { SAMPLES } from '../src/data/samples.js';
import { LEVELS, DISCIPLINES, PURPOSES, modeLabel, recommendedCharts } from '../src/stats/modes.js';
import { buildPlan, planFigures, tableRoles } from '../src/stats/generate.js';
import { runAnalysis } from '../src/stats/analyses.js';
import { CHART_TYPES } from '../src/charts/types.js';

const verbose = process.argv.includes('-v');
const only = (process.argv.find((a) => a.startsWith('--tabla=')) || '').slice(8);
let fails = 0, plans = 0, analyses = 0, panels = 0;
const typeIds = new Set(CHART_TYPES.map((t) => t.id));
for (const s of SAMPLES) {
  if (only && s.id !== only) continue;
  const t = s.build(); t.id = 'T1';
  const R = tableRoles(t);
  console.log(`\n== ${t.name}: ${t.rows.length} filas · tiempo=${R.time?.name || '—'} · territorio=${R.geo?.name || '—'}${R.geoLevel ? ` (${R.geoLevel})` : ''} · caso=${(R.label || R.entity)?.name || '—'} · grupos=[${R.cats.map((c) => c.name).join(', ')}] · medidas=[${R.nums.map((c) => c.name).join(', ')}]${R.panelData ? ' · panel' : ''}`);
  for (const L of LEVELS) for (const D of DISCIPLINES) for (const P of PURPOSES) {
    const mode = { level: L.id, discipline: D.id, purpose: P.id };
    let plan;
    try { plan = buildPlan(t, mode); plans++; } catch (e) { fails++; console.log('✗ plan', modeLabel(mode), e.stack); continue; }
    const show = verbose && ((D.id === 'general' && P.id === 'tesis') || (D.id === 'geografia' && P.id === 'tesis') || (D.id === 'economia' && P.id === 'gestion'));
    if (show) console.log(`-- ${modeLabel(mode)} · ${plan.items.length} piezas · notas: ${plan.notes.length}`);
    for (const it of plan.items) {
      if (it.kind === 'analysis') {
        analyses++;
        try {
          const r = runAnalysis(it.aid, t, it.params);
          const w = r.blocks.filter((b) => b.type === 'warn').map((b) => b.text);
          const empty = r.blocks.length === 1 && r.blocks[0].type === 'warn';
          if (empty) { fails++; console.log('✗ análisis vacío', modeLabel(mode), it.aid, w.join(' / ')); }
          if (show) console.log(`   A n${it.level} [${it.tag}] ${it.title}${w.length ? `  (aviso: ${w[0].slice(0, 70)}…)` : ''}`);
        } catch (e) { fails++; console.log('✗ análisis', modeLabel(mode), it.aid, e.message); }
      } else {
        panels++;
        if (!typeIds.has(it.type)) { fails++; console.log('✗ tipo inexistente', it.type); }
        const ty = CHART_TYPES.find((x) => x.id === it.type);
        const req = ty.enc.filter((e) => !e[3]).map((e) => e[0]);
        const miss = req.filter((k) => it.enc[k] == null || (Array.isArray(it.enc[k]) && !it.enc[k].length));
        // la torta, las barras y el kpi cuentan casos si no hay valor
        if (miss.length && !(miss.length === 1 && miss[0] === 'y' && it.agg === 'count')) { fails++; console.log('✗ faltan canales', modeLabel(mode), it.type, miss.join(','), JSON.stringify(it.enc)); }
        if (show) console.log(`   G n${it.level} [${it.tag}] ${it.on ? '●' : '○'} ${it.title}`);
      }
    }
    const figs = planFigures(plan);
    if (plan.items.some((i) => i.kind === 'panel' && i.on) && !figs.length) { fails++; console.log('✗ sin figuras', modeLabel(mode)); }
    if (show) { console.log(`   → ${figs.length} figura(s): ${figs.map((f) => `${f.panels.length} panel(es) en ${f.cols} col.`).join('; ')}`); for (const n of plan.notes) console.log('   nota:', n); }
  }
}
for (const L of LEVELS) console.log(`recomendados ${L.id} · geografía:`, recommendedCharts({ level: L.id, discipline: 'geografia', purpose: 'tesis' }).join(', '), '| gestión:', recommendedCharts({ level: L.id, discipline: 'economia', purpose: 'gestion' }).join(', '));
console.log(`\n${plans} planes, ${analyses} análisis, ${panels} gráficos; ${fails} fallas`);
process.exit(fails ? 1 : 0);
