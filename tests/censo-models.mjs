// Abre los tres proyectos de ejemplo del Censo 2022, recorre sus figuras y sus resultados, y deja capturas.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || 'tests/out/censo';
const ONLY = process.env.ONLY || '';
const b = await chromium.launch();
const logs = []; let bad = 0;
for (const [i, lv] of ['simple', 'media', 'compleja'].entries()) {
  if (ONLY && ONLY !== lv) continue;
  const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: Number(process.env.DSF || 1) });
  p.on('pageerror', (e) => { bad++; logs.push(`[${lv}] PAGEERROR: ${e.message}`); });
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) { bad++; logs.push(`[${lv}] console: ${m.text().slice(0, 300)}`); } });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(600);
  if (i === 0 || ONLY) await p.screenshot({ path: `${OUT}/home.png` });
  await p.click(`.example.lv-${lv}`); await p.waitForSelector('.paper svg', { timeout: 30000 }); await p.waitForTimeout(1600);
  const n = await p.evaluate(() => window.__et.current.figures.length);
  for (let f = 0; f < n; f++) {
    await p.evaluate(async (f) => { const E = window.__et.current; await E.switchFigure(E.figures[f].id); }, f); await p.waitForTimeout(1400);
    const info = await p.evaluate(() => { const E = window.__et.current; const svg = document.querySelector('.paper svg'); return { fig: E.fig.name, panels: E.fig.panels.map((x) => x.type), warn: (E.lastRender.warnings || []).map((w) => (w.text || w).toString().slice(0, 160)), need: [...svg.querySelectorAll('text')].map((t) => t.textContent).filter((t) => /Eleg[ií]|Falta|sin datos|No hay/i.test(t)).slice(0, 4) }; });
    logs.push(`[${lv}] F${f + 1} ${JSON.stringify(info)}`);
    const gaps = await p.evaluate(() => { const E = window.__et.current; return E.fig.panels.filter((x) => x.passage).map((x) => x.passage.text.slice(0, 50)); });
    if (gaps.length) { await p.click('.tabs >> text=Gráfico').catch(() => {}); for (let q = 0; q < (await p.evaluate(() => window.__et.current.fig.panels.length)); q++) { const has = await p.evaluate((q) => !!window.__et.current.fig.panels[q].passage, q); if (!has) continue; await p.evaluate((q) => { const E = window.__et.current; E.activePanel = q; E.leftTab = 'graf'; E.renderLeft(); }, q); await p.waitForTimeout(350); logs.push(`[${lv}] F${f + 1} texto panel ${q + 1}: ` + JSON.stringify(await p.evaluate(() => ({ estado: (document.querySelector('.psg-state') || {}).textContent, avisos: [...document.querySelectorAll('.psg-gaps li')].map((l) => l.textContent.slice(0, 230)) })))); } }
    const el = await p.$('.paper'); await el.screenshot({ path: `${OUT}/${lv}-f${f + 1}.png` });
    if (f === 0) await p.screenshot({ path: `${OUT}/${lv}-editor.png` });
  }
  await p.click('.vtab >> text=Resultados').catch(() => {}); await p.waitForTimeout(2500);
  const res = await p.evaluate(() => [...document.querySelectorAll('.res-card h3, .result h3, .res h3')].map((h) => h.textContent.slice(0, 90)));
  logs.push(`[${lv}] resultados: ${JSON.stringify(res)}`);
  await p.screenshot({ path: `${OUT}/${lv}-resultados.png`, fullPage: false });
  const q = await p.evaluate(() => { const E = window.__et.current; return E.project.analyses.length; });
  logs.push(`[${lv}] análisis guardados: ${q}`);
  await p.close();
}
console.log(logs.join('\n')); console.log(bad ? `\n${bad} errores` : '\nsin errores de página');
await b.close();
