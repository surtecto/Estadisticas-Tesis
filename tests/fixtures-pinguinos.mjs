// Tabla de pingüinos de Palmer: solo para las pruebas. No forma parte de la aplicación publicada.
import penguins from '../node_modules/vega-datasets/data/penguins.json';
import { SAMPLES } from '../src/data/samples.js';
import { buildTable } from '../src/data/table.js';
import { jsonToRows } from '../src/data/parse.js';

const ES = { Adelie: 'Adelia', Chinstrap: 'Barbijo', Gentoo: 'Papúa', MALE: 'Macho', FEMALE: 'Hembra' };
export const PINGUINOS = {
  id: 'pinguinos', name: 'Pingüinos de Palmer (prueba)', desc: 'Tabla de prueba.', source: 'Gorman, Williams y Fraser (2014), paquete palmerpenguins.',
  build() {
    const rows = penguins.map((r) => ({ Especie: ES[r.Species] || r.Species, Isla: r.Island, 'Largo del pico (mm)': r['Beak Length (mm)'], 'Alto del pico (mm)': r['Beak Depth (mm)'], 'Largo de la aleta (mm)': r['Flipper Length (mm)'], 'Masa corporal (g)': r['Body Mass (g)'], Sexo: ES[r.Sex] || null }));
    return buildTable(jsonToRows(rows), { name: 'Pingüinos de Palmer', source: { file: 'palmerpenguins', citation: this.source } });
  },
};
if (!SAMPLES.some((s) => s.id === 'pinguinos')) SAMPLES.unshift(PINGUINOS);
