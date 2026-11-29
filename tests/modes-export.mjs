// Con el destino «Informe para decidir»: exporta la figura generada y el informe en Word, y revisa que el .docx
// traiga la lectura llana en el cuerpo y las pruebas en el anexo técnico.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || '/tmp/claude-0/sh';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
const p = await ctx.newPage();
const logs = [];
p.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await p.goto('http://localhost:8765/index.html#/nuevo'); await p.waitForSelector('.wizard');
await p.fill('.wf input >> nth=0', 'Informe de prueba');
await p.click('text=Seguir: el modo →'); await p.waitForSelector('.mode-pick');
await p.click('.mode-opt >> text=Salud y psicología'); await p.click('.purp-card >> text=Informe para decidir');
await p.click('text=Seguir: los datos →'); await p.click('.example >> text=Censo 2022: radios'); await p.waitForTimeout(250);
await p.click('text=Seguir'); await p.waitForTimeout(250); await p.click('text=Crear el proyecto');
await p.waitForSelector('.paper svg', { timeout: 25000 }); await p.waitForTimeout(1200);
for (const fmt of ['svg', 'png', 'pdf']) {
  try {
    await p.selectOption('.panel.right select >> nth=-1', fmt);
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('text=Exportar la figura')]);
    await d.saveAs(`${OUT}/informe.${fmt}`); logs.push(`ok export ${fmt}: ${d.suggestedFilename()}`);
  } catch (e) { logs.push(`✗ export ${fmt}: ${e.message.split('\n')[0]}`); }
}
try {
  await p.click('.topbar .menu-wrap > .btn'); await p.click('text=Informe estadístico en Word'); await p.waitForTimeout(400);
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('.dlg-actions .btn.primary')]);
  await d.saveAs(`${OUT}/informe.docx`);
  const xml = execSync(`unzip -p ${OUT}/informe.docx word/document.xml`, { maxBuffer: 1 << 26 }).toString();
  const has = (s) => xml.includes(s);
  logs.push(`ok docx: lectura llana ${has('En palabras simples')}, anexo técnico ${has('Anexo técnico')}, modo ${has('Modo de análisis')}, cautelas ${has('Cautelas de lectura')}`);
  const body = xml.split('Anexo técnico')[0];
  logs.push(`   en el cuerpo, antes del anexo: tabla de supuestos ${/Supuestos/.test(body)}, redacción APA ${/t de Welch|ANOVA de un factor indicó/.test(body)}`);
} catch (e) { logs.push(`✗ docx: ${e.message.split('\n')[0]}`); }
console.log(logs.join('\n')); await b.close();
