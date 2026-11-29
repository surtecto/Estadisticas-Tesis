"""Arma las tablas de ejemplo del Censo 2022 (INDEC) a partir de los cuadros publicados.

Uso: python3 tools/prep_censo2022.py "<carpeta CENSO 2022>"
Lee los cuadros por partido de la provincia de Buenos Aires (resultados definitivos, noviembre de 2023 y
julio de 2024) y el procesamiento por radio censal de San Andrés de Giles (REDATAM), y escribe tres JSON
en src/data/censo2022/. Los cuadros originales no se guardan en el repositorio.
"""
import sys, os, json, csv, re, unicodedata
import openpyxl

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'censo2022')
A = os.path.join(SRC, 'Resultados 21-11-2023')
B = os.path.join(SRC, 'Resultados 10-07-2024')

def norm(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def num(x):
    if x is None: return None
    if isinstance(x, (int, float)): return x
    s = str(x).strip()
    if s in ('-', ''): return 0 if s == '-' else None
    if s.startswith('///') or s in ('.', '...'): return None
    try: return float(s.replace(',', '.'))
    except ValueError: return None

def sheet(path, pred):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    for ws in wb.worksheets:
        if pred(ws.title): return [list(r) for r in ws.iter_rows(values_only=True)]
    raise SystemExit(f'No encontré la hoja en {path}')

def main_sheet(path):
    # la hoja del cuadro por partido (no la carátula, el índice ni la versión «bis» de 31 partidos)
    return sheet(path, lambda t: re.search(r'\d', t) and 'bis' not in t.lower() and not t.lower().rstrip().endswith('bi') and re.search(r'\.2\s*$|N°1\.2$|1\. 2$', t.strip()))

def giles_sheet(path):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    for ws in wb.worksheets[2:]:
        head = list(ws.iter_rows(min_row=2, max_row=2, values_only=True))[0]
        if any(x and 'Giles' in str(x).replace('\xa0', ' ') for x in head):
            return [list(r) for r in ws.iter_rows(values_only=True)]
    raise SystemExit(f'No encontré San Andrés de Giles en {path}')

def by_partido(rows):
    """{nombre normalizado: [valores numéricos de la fila]} y el nombre tal como figura."""
    out = {}
    for r in rows:
        cells = [c for c in r if c is not None and str(c).strip() != '']
        if len(cells) < 3: continue
        # código + nombre + números, o nombre + números
        txt = [c for c in cells if isinstance(c, str) and not re.fullmatch(r'[\d\s./-]+', c.strip())]
        if not txt: continue
        name = txt[0].replace('\xa0', ' ').strip()
        vals = [num(c) for c in cells[cells.index(txt[0]) + 1:]]
        if not any(v is not None for v in vals): continue
        out[norm(name)] = (name, vals)
    return out

GBA24 = ['Almirante Brown', 'Avellaneda', 'Berazategui', 'Esteban Echeverría', 'Ezeiza', 'Florencio Varela', 'General San Martín', 'Hurlingham', 'Ituzaingó', 'José C. Paz', 'La Matanza', 'Lanús', 'Lomas de Zamora', 'Malvinas Argentinas', 'Merlo', 'Moreno', 'Morón', 'Quilmes', 'San Fernando', 'San Isidro', 'San Miguel', 'Tigre', 'Tres de Febrero', 'Vicente López']

T = {
    'pob': by_partido(main_sheet(f'{A}/c2022_bsas_est_c1_2.xlsx')),
    'dens': by_partido(main_sheet(f'{A}/c2022_bsas_est_c2_2.xlsx')),
    'mediana': by_partido(main_sheet(f'{A}/c2022_bsas_est_c6_2.xlsx')),
    'p65': by_partido(main_sheet(f'{A}/c2022_bsas_est_c7_2.xlsx')),
    'env': by_partido(main_sheet(f'{A}/c2022_bsas_est_c8_2.xlsx')),
    'dep': by_partido(main_sheet(f'{A}/c2022_bsas_est_c9_2.xlsx')),
    'comb': by_partido(main_sheet(f'{A}/c2022_bsas_hogares_c4_2.xlsx')),
    'ten': by_partido(main_sheet(f'{A}/c2022_bsas_hogares_c6_2.xlsx')),
    'viv': by_partido(main_sheet(f'{A}/c2022_bsas_vivienda_c1_2.xlsx')),
    'tipo': by_partido(main_sheet(f'{A}/c2022_bsas_vivienda_c3_2.xlsx')),
    'salud': by_partido(main_sheet(f'{A}/c2022_bsas_salud_c1_2.xlsx')),
    'act': by_partido(main_sheet(f'{B}/c2022_bsas_actividad_economica_c1_2.xlsx')),
    'mig': by_partido(main_sheet(f'{B}/c2022_bsas_migraciones_c1_2.xlsx')),
}
# errata del cuadro 6.2 publicado: la fila del código 06270 (Ezeiza) figura con el nombre «General San Martín»
for r in main_sheet(f'{A}/c2022_bsas_est_c6_2.xlsx'):
    c = [x for x in r if x is not None and str(x).strip() != '']
    if c and str(c[0]).strip() == '06270': T['mediana'][norm('Ezeiza')] = ('Ezeiza', [num(x) for x in c[2:]])
skip = ('total', 'buenos aires', '24 partidos', '31 partidos', 'interior', 'resto', 'fuente', 'nota', 'codigo', 'partido')
names = [k for k in T['pob'] if not any(k.startswith(s) or s in k[:14] for s in skip) and not k.startswith('1 ') and len(k) < 40]
r1 = lambda x, d=1: None if x is None else round(x, d)
pct = lambda a, b, d=1: None if a is None or not b else round(100 * a / b, d)
gba = {norm(n) for n in GBA24}
rows, miss = [], {}
for k in names:
    def g(t, i, k=k):
        if k not in T[t]: miss.setdefault(t, []).append(k); return None
        v = T[t][k][1]
        return v[i] if i < len(v) else None
    name = T['pob'][k][0].strip()
    p10, p22 = g('pob', 0), g('pob', 1)
    if p22 is None: continue
    hog, viv = g('comb', 0), g('viv', 1)
    prop = g('ten', 1)
    pea = g('act', 1)
    pv = g('mig', 0)
    rows.append([
        name, 'Conurbano (24 partidos)' if k in gba else 'Interior', int(p10) if p10 else None, int(p22), r1(g('pob', 3)), r1(g('dens', 0)), r1(g('dens', 2)),
        g('mediana', 0), r1(g('p65', 5)), g('env', 5), g('dep', 5),
        int(hog) if hog else None, r1((g('ten', 0) and pv and pv / g('ten', 0)) or None, 2),
        pct(g('comb', 2), hog), pct(prop, g('ten', 0)), pct(g('ten', 2), prop), pct(g('ten', 6), g('ten', 0)),
        int(viv) if viv else None, pct((viv - g('viv', 2)) if viv is not None and g('viv', 2) is not None else None, viv), pct(g('viv', 3), viv), pct(g('tipo', 4), g('tipo', 0)),
        pct(g('salud', 3), g('salud', 0)), pct(pea, g('act', 0)), pct(g('act', 3), pea), pct(g('mig', 3), pv), pct(g('mig', 2), pv),
    ])
cols = ['Partido', 'Ámbito', 'Población 2010', 'Población 2022', 'Variación 2010–2022 (%)', 'Superficie (km²)', 'Densidad (hab/km²)',
        'Edad mediana (años)', 'Población de 65 años y más (%)', 'Índice de envejecimiento', 'Dependencia potencial',
        'Hogares', 'Personas por hogar', 'Hogares con gas de red (%)', 'Hogares propietarios (%)', 'Propietarios con escritura (%)', 'Hogares inquilinos (%)',
        'Viviendas particulares', 'Viviendas sin personas presentes (%)', 'Viviendas de vacaciones o fin de semana (%)', 'Departamentos (%)',
        'Población sin obra social ni prepaga (%)', 'Tasa de actividad (%)', 'Tasa de desocupación (%)', 'Nacidos en otro país (%)', 'Nacidos en otra provincia (%)']
rows.sort(key=lambda r: norm(r[0]))
print('partidos:', len(rows), 'GBA:', sum(r[1].startswith('Conurbano') for r in rows), 'faltan:', {k: v[:4] for k, v in miss.items()})
for i, c in enumerate(cols):
    n = sum(r[i] is None for r in rows)
    if n: print('  sin dato', c, n, [r[0] for r in rows if r[i] is None][:5])
json.dump({'columns': cols, 'rows': rows}, open(f'{OUT}/partidos.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---- San Andrés de Giles
G = norm('San Andrés de Giles')
edad = []
for r in giles_sheet(f'{A}/c2022_bsas_est_c4_2.xlsx'):
    c = [x for x in r if x is not None and str(x).strip() != '']
    if len(c) >= 4 and isinstance(c[0], str) and re.fullmatch(r'\d+-\d+|\d+ y más', c[0].strip()):
        e = c[0].strip().replace('-', '–')
        edad.append([e, 'Mujeres', int(num(c[2]) or 0)]); edad.append([e, 'Varones', int(num(c[3]) or 0)])
# se cierra en 85 y más para que la pirámide sea legible
def lo(e): return int(re.match(r'\d+', e).group())
top = {}
for e, s, n in edad:
    if lo(e) >= 85: top[s] = top.get(s, 0) + n
edad = [x for x in edad if lo(x[0]) < 85] + [['85 y más', s, n] for s, n in top.items()]
print('edad:', len(edad), sum(x[2] for x in edad))

cond = []
def add(tema, unidad, pairs):
    for cat, n in pairs:
        if n is not None: cond.append([tema, cat, int(n), unidad])
ten = T['ten'][G][1]
add('Tenencia de la vivienda', 'hogares', [('Propia con escritura', ten[2]), ('Propia con boleto de compraventa', ten[3]), ('Propia con otra documentación', ten[4]), ('Propia sin documentación', ten[5]), ('Alquilada', ten[6]), ('Cedida por trabajo', ten[7]), ('Prestada', ten[8]), ('Otra situación', ten[9])])
cb = T['comb'][G][1]
add('Combustible para cocinar', 'hogares', [('Gas de red', cb[2]), ('Garrafa', cb[4]), ('Tubo o granel', cb[3]), ('Electricidad', cb[1]), ('Leña o carbón', cb[5]), ('Otro', cb[6])])
des = {}
for r in giles_sheet(f'{A}/c2022_bsas_hogares_c3_2.xlsx'):
    c = [x for x in r if x is not None and str(x).strip() != '']
    if len(c) >= 3 and c[1] == 'Total' and isinstance(c[0], str): des[c[0].strip()] = num(c[2])
    if len(c) >= 2 and c[0] == 'No tiene' and c[1] == 'Total': des['No tiene baño'] = num(c[2])
add('Desagüe del inodoro', 'hogares', [('Cloaca', des.get('A red pública (cloaca)')), ('Cámara séptica y pozo', des.get('A cámara séptica y pozo ciego')), ('Solo pozo ciego', des.get('Solo a pozo ciego')), ('Hoyo o excavación', next((v for k, v in des.items() if k.startswith('A hoyo')), None)), ('Sin baño', des.get('No tiene baño'))])
agua = []
for r in giles_sheet(f'{A}/c2022_bsas_hogares_c2_2.xlsx'):
    c = [x for x in r if x is not None and str(x).strip() != '']
    if len(c) >= 4 and isinstance(c[0], str) and c[0] != 'Total' and num(c[1]) is not None and not c[0].startswith(('(', 'Fuente', 'Provisión')):
        agua.append((re.sub(r'\s*\(.*', '', c[0]).strip().replace('Transporte por cisterna, agua de lluvia, río, canal, arroyo o acequia', 'Cisterna, lluvia o curso de agua'), num(c[1])))
add('Procedencia del agua', 'hogares', [(a.replace('Red pública', 'Red pública (agua corriente)'), n) for a, n in agua])
vv = T['viv'][G][1]
add('Ocupación de las viviendas', 'viviendas', [('Con personas presentes', vv[2]), ('Vacaciones o fin de semana', vv[3]), ('Oficina, consultorio o comercio', vv[4]), ('En alquiler o venta', vv[5]), ('En construcción', vv[6]), ('Moradores ausentes', vv[7]), ('Otra situación', vv[8])])
print('condiciones:', len(cond)); [print('  ', x) for x in cond]

serie = []
years = [1970, 1980, 1991, 2001, 2010, 2022]
def find(t, pref):
    for k, v in T[t].items():
        if k.startswith(pref): return v[1]
    return None
for etiqueta, pref in [('San Andrés de Giles', G), ('Provincia', 'total'), ('Conurbano', '24 partidos')]:
    a, b, c = find('p65', pref), find('env', pref), find('dep', pref)
    for i, y in enumerate(years):
        if a and a[i] is not None: serie.append([y, etiqueta, a[i], b[i] if b else None, c[i] if c else None])
print('serie:', serie)
pg = T['pob'][G][1]
json.dump({'edad': {'columns': ['Edad', 'Sexo', 'Personas'], 'rows': edad},
           'condiciones': {'columns': ['Tema', 'Categoría', 'Cantidad', 'Unidad'], 'rows': cond},
           'serie': {'columns': ['Año', 'Jurisdicción', 'Población de 65 años y más (%)', 'Índice de envejecimiento', 'Dependencia potencial'], 'rows': serie},
           'resumen': {'pob2010': pg[0], 'pob2022': pg[1], 'var': pg[3]}},
          open(f'{OUT}/giles.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---- radios censales de Giles (procesamiento propio sobre REDATAM)
rad = list(csv.DictReader(open(os.path.join(SRC, 'Radios 2022', 'radios2022_giles_censo2022.csv'), encoding='utf-8-sig')))
f = lambda r, k, d=1: None if r[k] in ('', None) else round(float(r[k]), d)
rc = ['Radio', 'Localidad', 'Ámbito', 'Tipo', 'Superficie (km²)', 'Población', 'Hogares', 'Viviendas', 'Densidad (hab/km²)', 'Personas por hogar',
      'Viviendas sin personas presentes (%)', 'Viviendas de uso temporal (%)', 'Población de 65 años y más (%)', 'Población de 0 a 14 años (%)',
      'Hogares con NBI (%)', 'Hogares con cloaca (%)', 'Hogares con agua de red (%)', 'Hogares con gas de red (%)',
      'Hogares propietarios (%)', 'Hogares inquilinos (%)', 'Hogares en vivienda cedida (%)', 'Hogares con internet (%)', 'Hogares con computadora (%)',
      'Hogares unipersonales (%)', 'Hogares con clima educativo alto (%)', 'Población sin obra social ni prepaga (%)', 'Ocupados sin aportes (%)', 'Ocupados en el agro (%)', 'Llegados en los últimos 5 años (%)']
rr = []
for r in rad:
    oc = float(r['ocupados'] or 0)
    rr.append([r['link'], 'Zona rural' if r['localidad'] == 'ZONA RURAL' else r['localidad'], r['ambito'], 'Urbano' if r['tipo'] == 'U' else 'Rural', f(r, 'km2', 2), int(r['pob']), int(r['hogares']), int(r['viv']), f(r, 'dens_hab_km2'), f(r, 'pers_hogar', 2),
               f(r, 'pct_sinpers'), f(r, 'pct_temporal'), f(r, 'pct_65'), f(r, 'pct_0_14'), f(r, 'pct_nbi'), f(r, 'pct_cloaca'), f(r, 'pct_aguared'), f(r, 'pct_gasred'),
               f(r, 'pct_propia'), f(r, 'pct_alquila'), f(r, 'pct_cedida'), f(r, 'pct_internet'), f(r, 'pct_compu'), f(r, 'pct_unip'), f(r, 'pct_edu_alto'), f(r, 'pct_sin_cobertura'), f(r, 'pct_informal'),
               round(100 * float(r['ocup_agro'] or 0) / oc, 1) if oc else None, f(r, 'pct_migr5')])
import collections
print('radios:', len(rr), collections.Counter(x[2] for x in rr), 'pob', sum(x[5] for x in rr))
json.dump({'columns': rc, 'rows': rr}, open(f'{OUT}/radios.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print({f: os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
