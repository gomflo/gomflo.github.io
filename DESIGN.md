# Diseño de gomflo.dev: La red

Las herramientas son estaciones y las categorías son líneas, como en un plano del Metro. La portada es
el transbordo: un campo donde se cruzan las cinco. Se pega algo, la red reconoce qué es y contesta ahí
mismo. Todo lo demás (herramienta, app, guía) es un tramo de una línea.

La metáfora vive en la forma, no en el texto. La interfaz nunca dice «estación», «transbordo» ni «andén»:
dice «Más de texto», «Pega algo y listo».

Cubre todo lo que usa `Layout.astro`. `/android/`, `/frijolito/`, `/tinmarin/` y `/partidos-de-hoy/`
tienen identidad propia.

## Color

El color es información: siempre dice de qué línea se trata. No se usa de adorno.

| Línea | Color | Encima |
|---|---|---|
| Texto | `#e5007d` | blanco |
| Código y datos | `#0a5bd6` | blanco |
| Generadores | `#f05a00` | blanco |
| México | `#00874a` | blanco |
| Conversores | `#ffc20e` | tinta |

- `[data-cat]` fija `--pieza` (el color), `--sobre` (lo que se lee encima) y `--acento` (el mismo color,
  ajustado para texto: contraste de 4.5:1 en claro y en oscuro). Texto de color, siempre con `--acento`.
- Blanco sobre naranja da 3.4:1: solo para pictogramas y texto grande o en negritas de 18.66 px o más.
- Fondo blanco de día, `#0f1013` de noche. Las líneas conservan su color de noche.
- Cada página de app fija su color con la propiedad `color` de `AppLayout`.
- Sin degradados, sin sombras, sin brillos.

## Letra

Gabarito variable (400 a 900, un solo archivo de 34 KB). Títulos a 800 u 850, `letter-spacing` de -0.03em
como máximo. El código usa la monoespaciada del sistema. `Gabarito respaldo` es Arial con las medidas de
Gabarito: al cambiar de fuente casi nada se mueve. Escala: `--t-xl`, `--t-l`, `--t-m`, `--t-body`, `--t-s`, `--t-xs`.

## La vía

- `--via` es su ancho, `--paso` la distancia entre dos y `--tile` el lado de una estación. Cambian juntas en
  40rem y 62rem; nada más debe fijar esas medidas a mano.
- Las líneas dan vuelta con curvas concéntricas y no se cortan: entran por una orilla, pasan detrás de un
  objeto o terminan en una estación.
- **Inicio** (`index.astro`): el haz entra por la derecha, da la vuelta y baja a la cápsula. Debajo sale a la
  izquierda y cada línea dobla hacia sus herramientas (`Linea.astro`).
- **Tramo** (`recorrido.css`): la vía entra por la izquierda al pictograma, baja detrás del panel teñido y marca
  un punto por sección. Termina en las demás herramientas de la línea.

## Pictogramas

Uno por herramienta, en `src/components/brand/pictos.json`: retícula de 64, sólidos, `currentColor`, sin
trazos finos. `.h` es un hueco (toma el color de la línea) y `m-*` la parte que se mueve al apuntar
(`base.css`). Tienen que leerse a 44 px.

## Controles

- Botón principal `.boton` / `Button`: cápsula de tinta que toma el color de la línea al apuntar.
  Secundario `.boton--linea`: contorno. Altura mínima de 44 px.
- Campos: contorno de tinta de 3 px, `--radius` grande, 16 px o más.
- El resultado principal va en un renglón lleno del color de la línea; los demás, teñidos.
- `.enlace`: raya del color de la línea que sube a resaltador.
- Foco: anillo de 3 px en `--acento`.

## Movimiento

- El haz se traza una sola vez, al llegar de fuera (`.llegada`).
- Entre la red y una herramienta viaja el pictograma (transición nativa entre documentos,
  `view-transition-name: estacion`). Al volver, regresa a su lugar.
- Al apuntar una estación se mueve su `m-*`. En reposo no se mueve nada.
- Con `prefers-reduced-motion` no hay animaciones.

## Velocidad

Es parte del diseño. Presupuesto en Lighthouse móvil: rendimiento de 95 o más, LCP menor a 2.5 s, CLS menor a 0.1.

- Cada página es un documento completo: CSS en línea, una fuente precargada, sin JavaScript de navegación.
- `speculationrules` prepara la página al apuntar. Safari y Firefox piden el documento (`sitio.ts`).
- Las herramientas hidratan con `client:afterpaint`: React no le compite al título y lo que se escribió antes
  de que despertara se conserva.
- Un resultado que depende del navegador aparta su lugar desde el servidor.

## Texto

Español de México, directo. Sin rayas largas. Sin antetítulos sobre los encabezados.
