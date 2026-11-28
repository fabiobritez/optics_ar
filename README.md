# Apuntes de óptica coherente

Dos sitios estáticos, en español, pensados para quien trabaja del lado del DSP en transceptores ópticos coherentes y quiere la película completa, desde los fundamentos.

| Sitio | Carpeta | Contenido |
|---|---|---|
| El DSP coherente | [`cdsp/`](cdsp/index.html) | 20 capítulos: señales, ruido y Shannon, pulsos, el canal de fibra, la cadena de recepción bloque por bloque, transmisión, FEC, implementación en silicio, medición, no linealidad, el salto de 1,6 T a 3,2 T, y el resto del chip (lado del host, mapper y framer). |
| El modulador Mach-Zehnder | [`mzm/`](mzm/index.html) | 23 capítulos: de la interferencia de dos haces al modulador IQ, el driver, lo que el DSP hace por ellos, alternativas, normas e industria, y una parte a fondo sobre el control automático de bias (caps. 17–23) con simulador. |

La portada común es [`index.html`](index.html).

## Cómo verlo

No hace falta servidor: abrir `index.html` con doble clic. Para servirlo en local:

```bash
python3 -m http.server 8000
```

Las ecuaciones usan KaTeX, incluido en `vendor/katex/` de cada sitio. Las tipografías (Gentium Plus e Inter) se cargan de Google Fonts; sin conexión se ven con las de reemplazo.

## Estructura

```
index.html                 portada común
style-other-site.txt       guía de estilo que siguen los dos sitios
mzm/                       sitio del Mach-Zehnder (páginas escritas a mano)
  css/estilo.css           estilos
  js/sitio.js              navegación, índice de capítulos, render de ecuaciones
  js/tema.js               botón de tema claro u oscuro (se carga en el <head>)
  js/graf.js               mini librería de gráficos SVG, sin dependencias
  js/figs/capNN.js         figuras interactivas de cada capítulo
  js/abc.js                modelo del control de bias que usa el simulador (cap. 22)
  _prueba/                 páginas de prueba de figuras y reglas para programarlas
cdsp/                      sitio del DSP coherente
  _src/NOMBRE.html         cuerpo de cada página (esto es lo que se edita)
  _armar.py, _cabeza.txt   arman las páginas finales a partir de _src/
  css/, js/, vendor/       igual que en mzm/
modelos/abc/               modelo en Python del control de bias: para correr, probar y modificar
```

Las páginas cargan `css/estilo.css`, `js/tema.js` y `js/sitio.js` con un sufijo `?v=N`. Si alguno de esos tres archivos cambia, hay que subir el número en todas las páginas (en `cdsp/`, en `_cabeza.txt` y `_armar.py`), para que los navegadores no sigan usando la copia vieja que tienen guardada.

Para regenerar las páginas del sitio `cdsp/` después de editar `cdsp/_src/`:

```bash
python3 cdsp/_armar.py
```

En `mzm/` las páginas se editan directamente.

## Sobre el contenido

- Los valores «típicos» son órdenes de magnitud tomados de normas públicas (OIF 400ZR, 800ZR, 1600ZR, HB-CDM), artículos y hojas de datos hasta noviembre de 2026; las fuentes están en el capítulo de recursos y en el glosario de cada sitio. Algunas tablas son simulaciones propias y lo indican en su leyenda.
- El texto y las figuras se elaboraron con asistencia de IA (Claude) y pasaron por revisiones técnicas y visuales independientes. Puede quedar algún error: si encontrás uno, abrí un *issue*.

## Componentes de terceros

- [KaTeX](https://katex.org/) (licencia MIT), en `vendor/katex/`.
