# Estadísticas-Tesis

Generador web de **gráficos y mapas estadísticos para tesis e investigación** a partir de tablas de Excel, OpenDocument, CSV o JSON. Comparte el modo de trabajo de [Mapas-Tesis](https://github.com/surtecto/Mapas-Tesis): proyectos por computadora, asistente de proyecto nuevo, varias figuras por proyecto, destinos de la figura con control de legibilidad, preguntas a la figura y carpeta de proyectos sincronizada entre computadoras.

**Usar en la computadora:** abrir `index.html` con Chrome o Edge (Firefox también, sin la carpeta sincronizada). Los proyectos se guardan en el navegador de cada computadora; para llevarlos a otra, exportar el proyecto (`.estadisticas.json`) o elegir una carpeta dentro de OneDrive o Google Drive.

## Inicio y proyectos
- **Planoteca:** cada proyecto es una lámina con la vista previa de su primera figura y su rótulo (tipo de trabajo, figuras y tablas, autoría, últimos cambios). Abrir, duplicar, exportar o eliminar.
- **Proyecto nuevo en cuatro pasos:** el trabajo (título, autoría, institución, licencia, separador decimal), el modo (nivel, disciplina y destino), los datos (archivo, celdas pegadas o tabla de ejemplo) y la primera figura (destino y estilo).
- **Modelos de ejemplo con datos reales:** lámina de tesis (pingüinos de Palmer), infografía (Gapminder) con versión neón para proyectar, pirámides de población, mapa de partidos bonaerenses y series de clima.
- **Carpeta de proyectos** (Chrome y Edge): la misma lógica de Mapas-Tesis; cada proyecto se guarda como `nombre__id.json`, con conflictos resueltos conservando las dos versiones.

## Modos de trabajo: tres niveles, según la disciplina y el destino
Cada proyecto tiene un modo (se elige en el asistente y se cambia desde la barra superior) que ordena toda la herramienta:

- **Tres niveles de estadística.** *Simple* (describir: una variable por vez, cantidades, porcentajes, promedios, evolución; sin pruebas de hipótesis), *media* (comparar y relacionar: dos variables por vez, con pruebas, intervalos de confianza y tamaño del efecto) y *compleja* (modelar y estructurar: regresión múltiple y logística, ANOVA factorial, componentes principales, conglomerados). Cada nivel declara su límite: qué no alcanza a decir.
- **Disciplina.** Geografía y estudios territoriales; arquitectura, urbanismo y planeamiento; ciencias sociales; historia y humanidades; salud y psicología; economía y gestión pública; ciencias naturales y ambiente; educación; o general. Define qué va primero en cada nivel (en geografía, el mapa, las tasas y la variación intercensal; en urbanismo, la composición por zona y la mediana de superficies; en salud, el tamaño del efecto y las mediciones pareadas), las convenciones gráficas (Spearman o Pearson, cajas o violines, mediana o media) y las cautelas propias (unidad espacial modificable y falacia ecológica, moneda constante, pseudorréplica, silencios del archivo).
- **Destino de la lectura.** Explorar para entender, tesis o artículo, informe para decidir, clase o exposición, divulgación y redes. Define el lenguaje de los resultados (redacción APA, lectura en palabras simples o las dos), si las pruebas y los supuestos quedan a la vista o plegados (en el informe en Word pasan a un anexo técnico), el formato de la figura (tamaño, estilo, epígrafe APA o título que afirma) y si los gráficos van en una lámina o de a uno.
- **Generar estadísticas.** Con una tabla y el modo, la app lee el papel de cada columna (tiempo, territorio, rótulo del caso, grupos, medidas, denominadores, pares antes–después, datos de panel, tablas ya agregadas con su columna de cantidades) y propone un plan de análisis y gráficos, cada pieza con su razón. Se revisa, se marca lo que entra y se ejecuta: los análisis van a «Resultados» y los gráficos a una lámina nueva (o a varias si no entran en la página), a figuras separadas o a la figura abierta. Con datos de panel usa el último momento para los cortes; con tablas agregadas arma pirámides, composiciones y tablas cruzadas ponderadas; descarta predictores colineales y el ANOVA factorial sin casos en todas las celdas, y lo dice.
- **El modo ordena, no esconde.** La galería de gráficos y la lista de análisis muestran primero lo que la disciplina usa en ese nivel; lo de niveles superiores queda plegado, a un clic.

## Del texto al gráfico
El gráfico de una tesis acompaña a un párrafo, y ese párrafo ya dice qué tiene que mostrar. En la pestaña **Gráfico** (o en *Proyecto → Del texto al gráfico…*) se pega el fragmento y la app:

- **Muestra lo que leyó**, marcado sobre el mismo texto: las medidas y categorías que nombra (por su nombre, por un sinónimo, por un valor dicho a medias —«África» por «África subsahariana»— o por su gentilicio), los años, las cifras y los giros con que el castellano dice cada operación («aumentó», «mayor que», «se relaciona», «el 40 %», «concentra», «depende de», «el más…»).
- **Propone hasta cuatro gráficos** que responden a esa lectura, cada uno con su razón, su vista previa hecha con los datos y el análisis que lo acompaña: evolución → líneas (con el período y la serie que el texto nombra); comparación → cajas o barras según el nivel; relación → dispersión, con el eje que corresponde si el texto dice qué depende de qué; partes de un total → barras al 100 %, torta o barras de porcentaje; ranking → barras ordenadas con los primeros casos; territorio → mapa; «se explica por» → coeficientes de una regresión. El nivel, la disciplina y el destino del modo de trabajo deciden entre alternativas.
- **Contrasta las cifras del párrafo con la tabla.** Cada número se busca entre promedios, medianas, totales, porcentajes y variaciones de las variables nombradas, primero en el dato que la oración describe (ese valor, ese año, ese resumen). Si la oración dice «en 2005 el promedio africano fue de 54» y el dato es 55,9, lo dice, aunque 54 coincida por casualidad con otro resumen. También revisa el sentido del cambio que el texto afirma.
- **Avisa lo que la tabla no puede sostener**: un concepto que el párrafo nombra y ninguna columna mide (PIB, pobreza, población…), o una medida que tuvo que suponer.

El texto queda guardado con el panel: las «preguntas a la figura» señalan después si el gráfico dejó de mostrar algo que el párrafo nombra o si una cifra ya no coincide. En **Generar estadísticas** el mismo texto es opcional: elige la variable de interés y el grupo, y pone primero las piezas que pide.

Es una lectura por reglas, hecha en el navegador y sin servicios externos: reconoce en el párrafo las palabras de la tabla, no lo «entiende». Por eso muestra todo lo que leyó, deja elegir otra propuesta y nada de lo que arma queda fuera de la edición normal.

## Censo 2022: un proyecto de ejemplo por nivel
En el inicio hay tres proyectos armados con el Censo Nacional de Población, Hogares y Viviendas 2022 (INDEC), uno por nivel de trabajo. Se copian a la planoteca y se pueden modificar; cada uno trae sus tablas, sus figuras, los análisis guardados y el párrafo que acompaña a los gráficos principales.

- **Nivel simple · Giles en cifras** (urbanismo y planeamiento, informe para decidir). San Andrés de Giles: población, hogares y viviendas en cifras, pirámide de edad y sexo, peso de la población mayor desde 1980, tenencia, combustible, desagüe y ocupación de las viviendas como porcentajes, y Giles entre sus seis partidos linderos. Sin pruebas de hipótesis.
- **Nivel medio · Conurbano e interior** (geografía, tesis). Los 135 partidos bonaerenses: mapa de la variación 2010–2022, conurbano contra interior con su prueba, envejecimiento y crecimiento con recta, intervalo y correlación, y viviendas sin personas presentes frente a viviendas de vacaciones.
- **Nivel complejo · Los radios de Giles** (geografía, tesis). Los 91 radios censales del partido: componentes principales, conglomerados, perfil de la cabecera, los pueblos y el campo, matriz de correlaciones y una regresión múltiple sobre las viviendas sin personas.

Las tablas quedan también como datos de ejemplo del asistente (partidos, Giles por edad y sexo, radios de Giles). Se preparan con `python3 tools/prep_censo2022.py "<carpeta de cuadros>"` a partir de los cuadros por partido que publica el INDEC y de un procesamiento REDATAM por radio censal; los cuadros originales no están en el repositorio. Dos notas de método quedan escritas en las tablas: los 135 partidos son todos los que hay, no una muestra, así que una prueba de hipótesis sobre ellos dice si la diferencia es grande frente a la dispersión, no si «existe»; y los radios del campo tienen una mediana de 19 hogares, de modo que sus porcentajes se mueven mucho con pocos casos.

## Datos
- **Importación:** Excel (`.xlsx`, `.xls`, `.xlsm`), `.ods`, CSV y TSV (detecta separador, coma decimal y codificación de Windows), JSON y celdas pegadas desde una planilla. Elección de la hoja, la fila del encabezado (las tablas del INDEC traen títulos arriba), encabezados de dos filas y notas finales a descartar. Las celdas combinadas se repiten.
- **Tipos de variable:** numérica, categórica, ordinal (detecta escalas Likert, meses, días y rangos de edad), fecha, texto e identificador; unidad, orden de las categorías y códigos de «sin dato».
- **Transformaciones:** columnas por fórmula (`[Población] / [Superficie (km²)]`, `si(…)`, `log`, `redondear`…), clases (intervalos iguales, cuantiles, Jenks o cortes propios), recodificación, de ancho a largo (columnas de años a filas), de largo a ancho, trasponer. Descarga en `.xlsx` o CSV.

## Motor estadístico
Programado en la aplicación y verificado contra SciPy y statsmodels (`npm test`: 71 comprobaciones).
- **Describir:** n, media, DE, EE, IC 95 %, mediana, RIC, asimetría y curtosis (ajuste de SPSS), atípicos de Tukey, Shapiro–Wilk; frecuencias con IC de Wilson y bondad de ajuste.
- **Comparar:** t de Student y de Welch, U de Mann–Whitney (exacta o aproximada), muestras pareadas y Wilcoxon, una muestra, ANOVA de un factor y de Welch, Kruskal–Wallis, comparaciones de Tukey, Games–Howell, Dunn (Holm, Bonferroni, Benjamini–Hochberg), ANOVA factorial tipo III, Friedman. Revisa normalidad y homogeneidad (Levene) y **recomienda la prueba con su razón**.
- **Relacionar:** tablas de contingencia (χ², G², Fisher, V de Cramér, residuos ajustados, aviso de frecuencias esperadas bajas), correlaciones de Pearson, Spearman y Kendall con IC.
- **Modelar:** regresión lineal múltiple con predictores categóricos (β, VIF, Durbin–Watson, Cook, normalidad de residuos), regresión logística (OR con IC, razón de verosimilitudes, McFadden, Nagelkerke, clasificación), componentes principales (KMO, Bartlett, cargas), conglomerados k medias.
- **Series:** variación absoluta y relativa, tasa media anual geométrica y tasa de crecimiento exponencial por mil (convención intercensal de INDEC).
- **Salida:** tablas en formato APA, texto de resultados listo para la tesis (coma decimal y sin cero inicial en p y r), preguntas críticas, copia con formato a Word, informe completo en `.docx` y paso directo al gráfico que corresponde.

## Gráficos
44 tipos: barras (agrupadas, apiladas, 100 %, con barras de error), puntos de Cleveland y pesas, medias con IC (gráfico de interacción), cifras destacadas con anillos, histograma (Sturges, Freedman–Diaconis, Scott; curva de densidad o normal), densidades y crestas, cajas y violines con los casos y corchetes de significación, Q-Q normal, dispersión y burbujas con recta, polinomio, logaritmo, exponencial o LOESS e IC, mapa de calor, matriz de correlaciones, biplot, coeficientes de un modelo (bosque), líneas (rótulos finales, índice base 100, banda de IC, serie destacada), áreas apiladas, pendientes, torta y dona, pictograma, mosaico, pirámide de población, radar y **mapa estadístico** (provincias, departamentos o partidos del IGN, o un GeoJSON propio; coroplético por clases o continuo, tasas por habitante o por km², círculos proporcionales).

También: **rangos flotantes** (inicio–fin con extensión, escala logarítmica con unidades, franjas de referencia y notas por barra), línea de tiempo, Gantt, cascada, embudo, Sankey, viñeta (bullet), progreso, barras radiales, velocímetro, tabla, enjambre (beeswarm), distribución acumulada, hexágonos, coordenadas paralelas, ranking (bump), calendario, sol (sunburst), Marimekko, rosa de Nightingale, área en flujo y líneas escalonadas.
- **Edición sobre el gráfico:** se toca un título, una barra, un eje o la leyenda y se edita ahí mismo (color, destacar, ocultar, mínimos y máximos, unidades, escala logarítmica, posición de la leyenda); doble clic agrega una nota con flecha que se arrastra.
- **Láminas:** varios paneles con letras A, B, C, distribución en columnas y paneles que ocupan varias celdas; **paneles múltiples** por una variable con escalas compartidas.
- **Filtros** por panel, colores por categoría (el color sigue a la categoría), categoría destacada.

## Figura
- **Destinos** de Mapas-Tesis: tesis A4, artículo de una o dos columnas, lámina A3, póster, proyector, videollamada, monitor, web y redes, con tamaño, resolución y mínimos de legibilidad.
- **Estilos:** tesis (APA), humanidades (serif), revista científica, mínimo (Tufte), blanco y negro con tramas, pampa, ensayo (papel y serif), periodístico, infografía azul, neón sobre oscuro y proyector.
- **Rehacer un gráfico existente** (desde el inicio, la pestaña Datos o el panel Figura): se sube un JPG, PNG o captura de pantalla —o un JSON— y la app reconstruye el gráfico, no solo su apariencia. Lee los textos con OCR (Tesseract, en el navegador; la imagen no sale de la computadora) y mide la geometría: reconoce rangos flotantes con tramo de extensión, flechas abiertas y finales punteados; barras verticales u horizontales, simples, agrupadas o apiladas; y líneas. Ajusta la escala del eje (lineal o logarítmica, con unidades como cm, m y km), lee el eje de arriba (franjas como E0…cielo o marcas con valores), los rótulos de cada fila, las notas (encima, al costado o dentro de la barra, incluso en blanco sobre color) y la leyenda. Muestra lo leído superpuesto a la imagen, deja corregir la tabla y los ejes, y crea la tabla, la figura y el estilo. La interpretación se puede guardar como JSON.
- **JSON con varios arreglos:** un JSON que trae los datos en un arreglo y las franjas o marcas del eje de arriba en otro (o ejes con escala, unidades y título) ya no pierde nada: se ofrecen todas sus tablas y, si describe un gráfico, se rehace entero.
- **Solo el estilo de una imagen:** se sube un JPG, PNG o captura de pantalla de un gráfico y la app lee fondo, tinta, rótulos, grilla (horizontal o vertical), paleta por orden de importancia, degradés y brillo; se ajusta con vista previa y queda guardado como estilo del proyecto.
- **Epígrafe:** APA 7, clásico, título afirmativo con bajada o ninguno; notas automáticas sobre lo que muestra cada gráfico.
- **Control:** legibilidad para el destino, distinguibilidad de la paleta con daltonismo y en grises, simulación de fotocopia, proyector y tres tipos de daltonismo, preguntas a la figura y ficha metodológica.
- **Exportación:** SVG vectorial con tipografías incrustadas, PNG, TIFF y PDF sin pérdida a la resolución del destino, JPEG; en color o grises. Paletas tomadas de una imagen.

## Datos incluidos y atribuciones
| Fuente | Uso |
|---|---|
| Instituto Geográfico Nacional, SIG 250, vía [mgaitan/departamentos_argentina](https://github.com/mgaitan/departamentos_argentina) | Departamentos y partidos (geometría simplificada; 134 partidos bonaerenses, sin Lezama) |
| Gorman, Williams y Fraser (2014), paquete palmerpenguins | Tabla de ejemplo |
| Fundación Gapminder; Oficina del Censo de los EE. UU. (IPUMS); NOAA — vía [vega-datasets](https://github.com/vega/vega-datasets) | Tablas de ejemplo |

## Desarrollo
`npm install`, `npm run build` (esbuild: `assets/app.js`), `npm test` (motor estadístico contra `tests/ref.json`, generado con `python3 tests/ref.py`). `npm run test:passage` lee párrafos de prueba sobre las tablas de ejemplo y revisa el gráfico propuesto, los valores reconocidos y las cifras verificadas. `npm run test:modes` arma el plan de los 135 modos (3 niveles × 9 disciplinas × 5 destinos) sobre las cinco tablas de ejemplo y corre todos sus análisis. La geometría se prepara con `node tools/prep_geo.mjs`.
