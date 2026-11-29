// Tablas del Censo 2022 (INDEC) para los proyectos de ejemplo: partidos bonaerenses, San Andrés de Giles y sus radios censales.
// Se arman con tools/prep_censo2022.py a partir de los cuadros publicados por el INDEC.
import partidos from './censo2022/partidos.json';
import giles from './censo2022/giles.json';
import radios from './censo2022/radios.json';
import { buildTable } from './table.js';

export const CITA_INDEC = 'INDEC, Censo Nacional de Población, Hogares y Viviendas 2022. Resultados definitivos.';
const CITA_RADIOS = 'Elaboración propia sobre INDEC, Censo Nacional de Población, Hogares y Viviendas 2022, base REDATAM por radio censal.';
const T = (name, d, citation, file, notes = '') => { const t = buildTable([d.columns, ...d.rows], { name, source: { file, citation } }); t.notes = notes; return t; };
// el código de fracción y radio se rotula como texto, para que no se lea como un número
const radioLabel = (link) => `F${String(link).slice(5, 7)}-R${String(link).slice(7, 9)}`;

export const CENSO = {
  partidos: () => T('Partidos bonaerenses · Censo 2022', partidos, CITA_INDEC, 'cuadros por partido, provincia de Buenos Aires',
    'Un partido por fila (135): son todos los partidos, no una muestra, así que una prueba de hipótesis dice si una diferencia es grande frente a la dispersión entre partidos, no si «existe». Porcentajes calculados sobre los cuadros publicados: hogares, viviendas particulares y población en viviendas particulares. Lezama se creó en 2009 a partir de Chascomús y no tiene dato de 2010. En el cuadro 6.2 publicado (edad mediana) el código 06270, Ezeiza, figura con otro nombre: aquí se asignó por código.'),
  edad: () => T('Giles · población por edad y sexo', giles.edad, CITA_INDEC, 'cuadro 4.2.112, San Andrés de Giles',
    'Tabla ya agregada, como la publica el INDEC: cada fila es un grupo de edad y un sexo, y «Personas» es la cantidad. Total de población: 26.510.'),
  condiciones: () => T('Giles · hogares y viviendas', giles.condiciones, CITA_INDEC, 'cuadros de hogares y viviendas, San Andrés de Giles',
    'Tabla ya agregada: cada fila es una categoría de un tema y «Cantidad» son hogares o viviendas, según «Unidad». Para leer un tema hay que filtrar por «Tema»: los temas no se suman entre sí.'),
  serie: () => T('Giles y la provincia · envejecimiento 1970–2022', giles.serie, CITA_INDEC, 'cuadros 7.2, 8.2 y 9.2',
    'Índice de envejecimiento: personas de 65 años y más por cada 100 menores de 15. Dependencia potencial: menores de 15 y mayores de 64 por cada 100 personas de 15 a 64. Sin dato de 1970 para Giles ni de 1970 a 1991 para el conurbano (24 partidos del Gran Buenos Aires).'),
  radios: () => {
    const d = { columns: radios.columns, rows: radios.rows.map((r) => [radioLabel(r[0]), ...r.slice(1)]) };
    return T('Giles · radios censales 2022', d, CITA_RADIOS, 'radios censales de San Andrés de Giles',
      'Un radio censal por fila (91). Población en viviendas particulares: 26.399. Los radios del campo son chicos (mediana de 19 hogares): sus porcentajes cambian mucho con pocos casos.');
  },
};
