// Recorre el asistente con el paso «El modo», genera estadísticas en los tres niveles y revisa que todo dibuje.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || '/tmp/claude-0/sh';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1500, height: 980 } });
const logs = [];
p.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) logs.push('console: ' + m.text()); });
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(700);
// asistente
await p.click('text=Proyecto nuevo'); await p.waitForTimeout(300);
await p.fill('.wf input >> nth=0', 'Prueba de modos');
await p.click('text=Seguir: el modo →'); await p.waitForSelector('.mode-pick'); await p.waitForTimeout(200);
await p.click('.mode-opt >> text=Geografía y estudios territoriales');
await p.screenshot({ path: `${OUT}/m1-asistente-modo.png` });
await p.click('text=Seguir: los datos →'); await p.waitForTimeout(200);
await p.click('.example >> text=Gapminder'); await p.waitForTimeout(300);
await p.click('text=Seguir'); await p.waitForTimeout(300);
await p.screenshot({ path: `${OUT}/m2-asistente-figura.png` });
await p.click('text=Crear el proyecto'); await p.waitForSelector('.paper svg', { timeout: 20000 }); await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/m3-media-geografia.png` });
const info = async () => p.evaluate(() => { const E = window.__et.current; return { mode: E.project.mode, figs: E.figures.length, panels: E.fig.panels.map((x) => x.type), results: E.results.length, warn: (E.lastRender.warnings || []).length, need: [...document.querySelectorAll('.paper svg text')].filter((t) => /Elegí|Falta|No se pudo/.test(t.textContent)).map((t) => t.textContent).slice(0, 4) }; });
logs.push('media/geo: ' + JSON.stringify(await info()));
// resultados
await p.click('.vtab >> text=Resultados'); await p.waitForTimeout(500);
await p.screenshot({ path: `${OUT}/m4-resultados-tesis.png` });
// generar en los otros niveles desde la pestaña Estadística
for (const [lv, name] of [['Simple', 'simple'], ['Compleja', 'compleja']]) {
  await p.click('.tabs >> text=Estadística'); await p.waitForTimeout(200);
  if (name === 'simple') await p.screenshot({ path: `${OUT}/m5-panel-estadistica.png`, clip: { x: 0, y: 54, width: 372, height: 900 } });
  await p.click('.gen-box >> text=Generar estadísticas…'); await p.waitForSelector('.gen'); await p.waitForTimeout(200);
  await p.click(`.lvl-tab >> text=${lv}`); await p.waitForTimeout(250);
  await p.screenshot({ path: `${OUT}/m5-generar-${name}.png` });
  await p.click('#app-dialog .dlg-actions .btn.primary'); await p.waitForTimeout(2200);
  await p.click('.vtab >> text=Figura').catch(() => {}); await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/m6-figura-${name}.png` });
  logs.push(`${name}/geo: ` + JSON.stringify(await info()));
}
// cambiar el destino a «Informe para decidir» y mirar los resultados
await p.click('.mode-chip'); await p.waitForSelector('.mode-pick'); await p.waitForTimeout(200);
await p.click('.purp-card >> text=Informe para decidir'); await p.waitForTimeout(150);
await p.screenshot({ path: `${OUT}/m7-dialogo-modo.png` });
await p.click('#app-dialog .dlg-actions .btn.primary'); await p.waitForTimeout(900);
await p.click('.vtab >> text=Resultados'); await p.waitForTimeout(500);
await p.screenshot({ path: `${OUT}/m8-resultados-informe.png` });
await p.click('.tabs >> text=Gráfico'); await p.click('.vtab >> text=Figura'); await p.waitForTimeout(400);
await p.click('.type-det summary').catch(() => {}); await p.waitForTimeout(200);
await p.screenshot({ path: `${OUT}/m9-galeria.png` });
console.log(logs.join('\n')); await b.close();
