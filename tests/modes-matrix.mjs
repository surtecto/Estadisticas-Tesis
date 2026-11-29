// Asistente completo para cada tabla de ejemplo × nivel, variando disciplina y destino: revisa que todas las figuras
// generadas dibujen sin pedir variables ni dar errores, y guarda una captura de cada una.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || '/tmp/claude-0/sh';
const TABLES = [['Censo 2022: radios', 'Ciencias naturales y ambiente', 'Explorar para entender'], ['Gapminder', 'Economía y gestión pública', 'Informe para decidir'], ['Población por edad', 'Geografía y estudios territoriales', 'Tesis o artículo'], ['Clima', 'General', 'Clase o exposición'], ['Partidos bonaerenses', 'Geografía y estudios territoriales', 'Divulgación y redes'], ['Censo 2022: los 135', 'Salud y psicología', 'Informe para decidir'], ['Gapminder', 'Ciencias sociales', 'Divulgación y redes']];
const LEVELS = ['Simple', 'Media', 'Compleja'];
const only = process.argv[2] ? +process.argv[2] : null;
const b = await chromium.launch();
let bad = 0, n = 0;
for (const [ti, [tab, disc, purp]] of TABLES.entries()) {
  if (only != null && ti !== only) continue;
  for (const lv of LEVELS) {
    const p = await b.newPage({ viewport: { width: 1500, height: 980 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console ' + m.text().slice(0, 200)); });
    await p.goto('http://localhost:8765/index.html#/nuevo'); await p.waitForSelector('.wizard');
    await p.fill('.wf input >> nth=0', `${tab} ${lv}`);
    await p.click('text=Seguir: el modo →'); await p.waitForSelector('.mode-pick');
    await p.click(`.lvl-card >> text=${lv}`);
    await p.click(`.mode-opt >> text=${disc}`);
    await p.click(`.purp-card >> text=${purp}`);
    await p.click('text=Seguir: los datos →');
    await p.click(`.example >> text=${tab}`); await p.waitForTimeout(250);
    await p.click('text=Seguir'); await p.waitForTimeout(250);
    await p.click('text=Crear el proyecto');
    await p.waitForSelector('.paper svg', { timeout: 25000 }); await p.waitForTimeout(900);
    const figs = await p.evaluate(() => window.__et.current.figures.map((f) => f.id));
    const out = [];
    for (const [fi, fid] of figs.entries()) {
      await p.evaluate(async (id) => { await window.__et.current.switchFigure(id); }, fid); await p.waitForTimeout(700);
      const r = await p.evaluate(() => { const E = window.__et.current; const svg = document.querySelector('.paper svg'); const vb = svg.viewBox.baseVal; const texts = [...svg.querySelectorAll('text')]; const over = texts.filter((t) => { if (/rotate/.test(t.getAttribute('transform') || '')) return false; const bb = t.getBBox(); return bb.width > 2 && (bb.x < -1.5 || bb.x + bb.width > vb.width + 1.5); }).map((t) => t.textContent.slice(0, 30)); return { name: E.fig.name, panels: E.fig.panels.map((x) => x.type).join('+'), page: `${Math.round(vb.width / 2.835)}×${Math.round(vb.height / 2.835)}`, warn: E.lastRender.warnings, need: texts.filter((t) => /^(Elegí|Falta|Ningún|No se pudo|Cargando)/.test(t.textContent)).map((t) => t.textContent.slice(0, 60)), over }; });
      n++;
      if (r.need.length || r.over.length) bad++;
      out.push(`   fig ${fi + 1} [${r.panels}] ${r.page} mm${r.need.length ? '  ✗ PIDE: ' + r.need.join(' | ') : ''}${r.over.length ? '  ✗ FUERA: ' + r.over.join(' | ') : ''}${r.warn.length ? '  avisos: ' + r.warn.join(' / ').slice(0, 160) : ''}`);
      const el = await p.$('.paper'); if (el) await el.screenshot({ path: `${OUT}/mx-${ti}-${lv}-${fi + 1}.png` });
    }
    const res = await p.evaluate(() => window.__et.current.results.map((r) => (r.res.blocks.length === 1 && r.res.blocks[0].type === 'warn' ? '✗' + r.res.blocks[0].text.slice(0, 80) : '')).filter(Boolean));
    if (res.length || errs.length) bad++;
    console.log(`${tab} · ${lv} · ${disc.split(' ')[0]} · ${purp.split(' ')[0]}: ${figs.length} figura(s)${res.length ? '  ✗ ANÁLISIS: ' + res.join(' | ') : ''}${errs.length ? '  ✗ ' + errs.join(' | ') : ''}`);
    console.log(out.join('\n'));
    await p.close();
  }
}
console.log(`${n} figuras revisadas; ${bad} con problemas`);
await b.close();
