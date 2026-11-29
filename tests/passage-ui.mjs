// «Del texto al gráfico» en el navegador: pega un párrafo, mira lo leído y las propuestas, y las aplica de las tres maneras.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || 'tests/out/psg';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1500, height: 980 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const logs = []; let bad = 0;
p.on('pageerror', (e) => { bad++; logs.push('PAGEERROR: ' + e.message); });
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) { bad++; logs.push('console: ' + m.text()); } });
await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(700);
await p.click('text=Proyecto nuevo'); await p.waitForTimeout(300);
await p.fill('.wf input >> nth=0', 'Prueba del texto');
await p.click('text=Seguir: el modo →'); await p.waitForSelector('.mode-pick'); await p.waitForTimeout(200);
await p.click('text=Seguir: los datos →'); await p.waitForTimeout(200);
await p.click('.example >> text=Gapminder'); await p.waitForTimeout(300);
await p.click('text=Seguir'); await p.waitForTimeout(300);
await p.click('text=Crear el proyecto'); await p.waitForSelector('.paper svg', { timeout: 20000 }); await p.waitForTimeout(1500);
const info = async () => p.evaluate(() => { const E = window.__et.current; return { figs: E.figures.length, fig: E.fig.name, panels: E.fig.panels.map((x) => `${x.type}${x.passage ? '+txt' : ''}${(x.filters || []).length ? '+f' : ''}`), analyses: (E.project.analyses || []).filter((a) => a.fromText).map((a) => a.aid), warn: (E.lastRender.warnings || []).length }; });
logs.push('inicio: ' + JSON.stringify(await info()));
// 1. caja en la pestaña Gráfico
await p.click('.tabs >> text=Gráfico'); await p.waitForTimeout(300);
await p.screenshot({ path: `${OUT}/t1-caja.png`, clip: { x: 0, y: 54, width: 372, height: 420 } });
const T1 = 'Entre 1955 y 2005 la esperanza de vida aumentó en todas las regiones, aunque África se mantuvo por debajo de Europa: en 2005 el promedio africano fue de 54 años contra 77 en Europa.';
await p.fill('.psg-box textarea', T1);
await p.click('.psg-box .btn'); await p.waitForSelector('.psg-card svg'); await p.waitForTimeout(500);
await p.screenshot({ path: `${OUT}/t2-dialogo.png` });
logs.push('propuestas 1: ' + JSON.stringify(await p.evaluate(() => ({ cards: [...document.querySelectorAll('.psg-card')].map((c) => c.querySelector('strong').textContent + (c.querySelector('.psg-thumb svg') ? '' : ' SIN VISTA')), nums: [...document.querySelectorAll('.psg-nums li')].map((l) => l.className + ' ' + l.textContent.slice(0, 70)), where: document.querySelector('.psg-out select').value }))));
// reemplazar el panel activo
await p.selectOption('.psg-out select', 'panel');
await p.click('#app-dialog .dlg-actions .btn.primary'); await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/t3-aplicado.png` });
logs.push('tras panel: ' + JSON.stringify(await info()));
// 2. desde el menú, otro texto, como panel nuevo, segunda propuesta
await p.waitForTimeout(100);
await p.click('.psg-box .btn'); await p.waitForSelector('.psg-ta'); await p.waitForTimeout(300);
await p.fill('.psg-ta', 'El PIB per cápita se relaciona con la esperanza de vida: los países más ricos viven más.');
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/t4b-ausente.png` });
logs.push('ausente: ' + JSON.stringify(await p.evaluate(() => ({ aviso: (document.querySelector('.psg-l .warn-note') || {}).textContent, supuesto: (document.querySelector('.psg-cs') || {}).textContent }))));
await p.fill('.psg-ta', 'A mayor fecundidad, menor esperanza de vida: la relación es inversa en todas las regiones.');
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/t4-relacion.png` });
logs.push('propuestas 2: ' + JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.psg-card')].map((c) => c.querySelector('strong').textContent + (c.querySelector('.psg-thumb svg') ? '' : ' SIN VISTA')))));
await p.selectOption('.psg-out select', 'nuevo');
await p.click('#app-dialog .dlg-actions .btn.primary'); await p.waitForTimeout(1500);
logs.push('tras nuevo: ' + JSON.stringify(await info()));
await p.screenshot({ path: `${OUT}/t5-dos-paneles.png` });
// 3. figura nueva con un texto de composición
await p.click('.psg-box .btn'); await p.waitForSelector('.psg-ta'); await p.waitForTimeout(300);
await p.fill('.psg-ta', 'Asia concentra la mayor parte de la población mundial en 2005, seguida por África y América.');
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/t6-ranking.png` });
logs.push('propuestas 3: ' + JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.psg-card')].map((c) => c.querySelector('strong').textContent))));
await p.selectOption('.psg-out select', 'figura');
await p.click('#app-dialog .dlg-actions .btn.primary'); await p.waitForTimeout(2000);
logs.push('tras figura: ' + JSON.stringify(await info()));
await p.screenshot({ path: `${OUT}/t7-figura-nueva.png` });
// 4. texto ajeno a la tabla
await p.click('.psg-box .btn'); await p.waitForSelector('.psg-ta'); await p.waitForTimeout(300);
await p.fill('.psg-ta', 'El habitar pampeano es una práctica situada que se construye en el tiempo.');
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/t8-ajeno.png` });
await p.click('#app-dialog .dlg-actions .btn.primary'); await p.waitForTimeout(400);
logs.push('ajeno: ' + JSON.stringify(await p.evaluate(() => ({ abierto: !!document.querySelector('#app-dialog[open]'), err: (document.querySelector('#app-dialog .dlg-error, #app-dialog .error') || {}).textContent || '' }))));
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
// 5. preguntas a la figura y generador con texto
await p.click('.vtab >> text=Resultados').catch(() => {}); await p.waitForTimeout(500);
await p.screenshot({ path: `${OUT}/t9-resultados.png` });
await p.click('.vtab >> text=Figura').catch(() => {}); await p.waitForTimeout(300);
await p.click('.tabs >> text=Estadística'); await p.waitForTimeout(200);
await p.click('.gen-box >> text=Generar estadísticas…'); await p.waitForSelector('.gen'); await p.waitForTimeout(200);
await p.click('.gen-text summary'); await p.fill('.gen-text textarea', 'La esperanza de vida aumentó en todas las regiones y se relaciona con el PIB per cápita.');
await p.waitForTimeout(1300);
await p.screenshot({ path: `${OUT}/t10-generar-texto.png` });
logs.push('generador: ' + JSON.stringify(await p.evaluate(() => ({ nota: (document.querySelector('.gen-text .note') || {}).textContent, pedidas: [...document.querySelectorAll('.plan-tx')].length, primeras: [...document.querySelectorAll('.plan-it, .plan-chart, .plan-analysis')].slice(0, 5).map((n) => n.textContent.slice(0, 50)) }))));
console.log(logs.join('\n')); console.log(bad ? `\n${bad} errores` : '\nsin errores de página');
await b.close();
