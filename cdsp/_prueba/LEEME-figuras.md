# Reglas comunes para programar las figuras (leer antes de empezar)

Sitio didáctico en español sobre el DSP coherente (CDSP) de comunicaciones ópticas, para un ingeniero electrónico junior que trabaja en un chip de 1,6 Tb/s (≈236 GBd, DP-16QAM). Vos programás figuras interactivas; el texto lo escribe otra persona.

## Archivos que tenés que leer primero
- `cdsp/js/graf.js` — la librería de gráficos (API documentada en la cabecera y en los comentarios del objeto `api`). **No la modifiques.**
- `cdsp/css/estilo.css` — estilos (sección «Figuras», «controles», «Gráficos»). **No lo modifiques.**
- `cdsp/_prueba/base.html` — ejemplo que funciona, con todos los tipos de marca y controles.

Si te falta algo en la librería, resolvelo localmente en tu archivo (podés usar `Graf.svg`, `G.svg`, `G.X`, `G.Y`) y avisame en el informe; no toques los archivos comunes porque hay otros tres agentes trabajando en paralelo.

## Qué entregar
- Un archivo por capítulo: `cdsp/js/figs/capNN.js`. Script clásico (IIFE con `'use strict'`), sin módulos ni dependencias externas, estilo ES5 como `graf.js`.
- Cada figura va protegida: `var F = Graf.figura('fig-id'); if (F) { ... }` (cada una en su propia función para no mezclar variables).
- Una página de prueba por capítulo: `cdsp/_prueba/capNN.html`, copiando el `<head>` y los `<script>` de `base.html`, con un `<figure class="fig" id="fig-id"><figcaption><span class="rotulo">Figura N.M</span> …</figcaption></figure>` por figura.

## Reglas de diseño (obligatorias)
- Máximo **3 series de datos** por gráfico (`serie: 1, 2, 3`), más `'ref'` (gris punteado: referencia / ideal) y `'tinta'` (resultado / suma). El color sigue a la **entidad**, no al orden: si «campo» es serie 1 y «potencia» serie 2 en una figura, se mantiene en todas las del capítulo.
- Toda serie que se dibuja lleva `nombre` (así entra en la leyenda y en el globo del cursor). Las líneas auxiliares sin significado propio no llevan nombre.
- El texto nunca lleva el color de una serie. Nada de emojis. Nada de sombras ni cajas nuevas.
- Idioma: español neutro/rioplatense. Números con coma decimal: usar `Graf.num(v, decimales)` o `Graf.auto(v)`. Signo menos tipográfico (ya lo pone `Graf.num`). Unidades siempre visibles (`Vπ`, `dB`, `°`, `GHz`, `ps`).
- Para −∞ dB mostrar `−∞` o `< −60 dB`, nunca `NaN` ni `-Infinity`.
- Tamaños: un panel solo → `ancho: 720, alto: 340` (por defecto). Dos paneles (`F.paneles(2, [...])`) → cada gráfico `ancho: 360, alto: 300` aprox. Diagramas de fasores / constelaciones → `igual: true`.
- Rótulos de controles cortos. Los controles envuelven solos en pantallas angostas.
- El estado inicial tiene que ser ilustrativo (que ya se vea algo interesante sin tocar nada).
- Rendimiento: al mover un deslizador, volver a llamar a los métodos con el mismo `id` (actualiza, no duplica). Nada de recrear el gráfico entero.

## Convenciones matemáticas del sitio (no cambiarlas)
- Tasa de símbolos `Rs` (en GBd), período de símbolo `Ts = 1/Rs`. Frecuencias normalizadas como `f / Rs` cuando el gráfico es genérico.
- Señal en banda base compleja `s = I + jQ`. Constelaciones QAM cuadradas normalizadas a **potencia media 1** (Es = 1), salvo que la figura diga otra cosa.
- Ruido: gaussiano complejo circular de varianza total `N0` (N0/2 por dimensión). **SNR = Es/N0**, por polarización, en dB.
- OSNR referida a 0,1 nm (12,5 GHz), señal de doble polarización: `OSNR[dB] = SNR[dB] + 10·log10(Rs / 12,5 GHz)`.
- Dispersión cromática: `H(f) = exp(−j·β2·L·(2πf)²/2)`, con `β2 = −D·λ²/(2πc)`; fibra estándar `D = 17 ps/(nm·km)` a `λ = 1550 nm`. Ensanchamiento `Δτ ≈ |D|·L·Δλ`, con `Δλ = λ²·Rs/c`.
- Ruido de fase del láser: caminata aleatoria (Wiener) con varianza por símbolo `σ² = 2π·Δν·Ts` (Δν = suma de los anchos de línea de transmisor y oscilador local).
- Polarizaciones: X = serie 1, Y = serie 2. Cuando se comparan I y Q: I = serie 1, Q = serie 2. Ideal / referencia = 'ref'; resultado = 'tinta'.
- Generador aleatorio: usar uno con semilla fija (p. ej. mulberry32) para que la figura sea reproducible; nada de `Math.random()` sin semilla.

## Verificación (obligatoria antes de informar)
1. `node --check cdsp/js/figs/capNN.js`.
2. Captura con Chrome sin cabeza y mirá la imagen con la herramienta Read:
   `google-chrome --headless=new --disable-gpu --hide-scrollbars --window-size=1100,2400 --virtual-time-budget=4000 --screenshot=<scratch>/capNN.png "file://$PWD/cdsp/_prueba/capNN.html"`
   (usá un directorio temporal propio dentro de `<directorio temporal>/`). Repetí con `--window-size=420,3200` para ver que nada se desborde en celular.
3. Probá al menos otro estado por figura (cambiando temporalmente los valores iniciales, o con una página de prueba que acepte parámetros) y revisá casos límite (0, extremos de los deslizadores): sin `NaN`, sin textos encimados, sin marcas fuera del área.
4. Comprobá a mano 2–3 valores numéricos de cada lectura contra la fórmula.

## Informe final (≤ 200 palabras)
Archivos escritos, desvíos respecto de la especificación (y por qué), dudas sobre alguna fórmula, y carencias de `graf.js` que hayas tenido que rodear.

## Novedades de la librería (después de la primera tanda)
- En pantallas angostas `graf.js` agranda solo el texto y los márgenes (`G.escalaTexto` > 1). Si dibujás texto propio con `Graf.svg`, multiplicá tu tamaño de letra por `G.escalaTexto`.
- `.lectura .rotulo` ya no pasa a mayúsculas: no hace falta ningún ayudante para «Vπ», «dB», etc. Usá `Graf.lectura` directo.
- `.opciones` y `.ctl` ya envuelven solos en celular.
