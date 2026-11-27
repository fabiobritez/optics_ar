# Modelo del control automático de bias (ABC) de un modulador IQ

Código para acompañar los capítulos 17 a 22 de los apuntes sobre el Mach-Zehnder
(carpeta `mzm/` del repositorio). El sitio cuenta la teoría; acá está el modelo para
usarlo, romperlo y modificarlo. Es el mismo modelo que mueve el simulador del
capítulo 22 (`mzm/js/abc.js`), escrito en Python para leerlo de corrido, y da los
mismos números: una de las pruebas lo compara con el JavaScript y coinciden en unas once cifras.

Necesitás Python 3 con numpy, scipy (solo para una prueba) y matplotlib. Nada más.

## Qué hay en la carpeta

| Archivo | Qué es | Capítulos |
|---|---|---|
| `abc_modelo.py` | El modelo promediado: estadística de los datos (C1, C2), la planta, las fórmulas del lazo linealizado y el simulador `LazoABC`. | 18 (monitor y planta), 20 (lazo), 21 (modelo), 22 (simulador) |
| `forma_de_onda.py` | El modelo de nivel inferior: genera QAM con filtro de coseno alzado raíz, la pasa por el modulador y mide C1, C2, la potencia, la portadora y el ruido que los datos dejan en la banda del monitor. Alimenta y valida al promediado. | 18, 21 |
| `experimentos.py` | Los siete experimentos del simulador del sitio, con números y figuras. | 17 (el problema), 19 (técnicas: dithers y batido), 20, 22 |
| `pruebas.py` | Dieciséis pruebas que contrastan el modelo con cada fórmula, con la forma de onda y con `abc.js`. | todos |
| `figuras/` | Lo que guardan `experimentos.py` y `forma_de_onda.py`. | |

El capítulo 17 plantea el problema (por qué hay que controlar tres bias y con qué
tolerancias), el 18 escribe la planta, el 19 explica las técnicas (dithers, batido,
detección síncrona), el 20 cierra el lazo, el 21 arma este modelo bloque por bloque y
el 22 es el simulador interactivo.

## Cómo correrlo

Desde esta carpeta:

```
python3 pruebas.py                 # 16 pruebas, unos 7 s
python3 experimentos.py            # los siete experimentos, unos 20 s; figuras en figuras/
python3 experimentos.py arranque   # uno solo (o por número: python3 experimentos.py 1)
python3 forma_de_onda.py           # informe de C1, C2 y ruido de los datos, unos 25 s
python3 abc_modelo.py              # el ejemplo del capítulo 21
```

Los experimentos se llaman `arranque`, `deriva`, `ganancia`, `ruido`, `excursion`,
`enganche` y `extincion`. Cada uno imprime unas líneas con los números importantes y
la fórmula con la que se comparan. Salvo lo que se indica, usan los valores con que
arranca el simulador del capítulo 22: Nyquist de pico 0,6 Vπ, tonos del 1 %, ganancias
0,05 (hijos) y 0,02 (fase), ruido de −90 dB/Hz y deriva errática de 0,1 %/√s.

| N.º | Experimento | Parámetros |
|---|---|---|
| 1 | Arranque | `situar(60, −45, 40)` |
| 2 | Deriva rápida, lazo lento | rampa de 2 %/s; ganancia de los hijos 0,005 contra 0,05 |
| 3 | Demasiada ganancia | escalón de 5 % y −3 %; ganancia de los hijos 0,5, 1, 1,9 y 2,05 |
| 4 | Ruido contra ancho de banda | ruido −80 dB/Hz, sin deriva; tono 1 % con ganancias 0,5/0,5 y 0,05/0,02, y tono 2 % con 0,5/0,5. Además, la curva de la figura 20.2 (−85 dB/Hz, tono 0,5 %, D = 0,2 %/√s) con la fase fija en 90° |
| 5 | Cambió la excursión y nadie avisó | QPSK calibrado con 0,3 Vπ; a los 2 s pasa a 0,7; recalibración a los 12 s; ruido −100 dB/Hz |
| 6 | Enganche falso | `situar(95, 10, −100)`, ruido −110 dB/Hz, sin deriva; mapa de puntos de partida con φ inicial de 20° y 80° |
| 7 | Extinción finita | 25 dB en los dos hijos, sin deriva; Nyquist 0,6 y 16QAM 0,5 |

Para usar el modelo desde tu propio programa:

```python
import abc_modelo as m

lazo = m.LazoABC(formato="16qam", excursion=0.5, ruido_db=-95, deriva_azar=0.1)
lazo.situar(30, -20, 15)          # errores iniciales: % de Vpi, % de Vpi, grados
h = lazo.correr(500)              # 500 ventanas de 16 ms = 8 s
print(h["error_i"][-1], h["portadora_db"][-1])

lazo.p.excursion = 0.8            # cambia la señal sin avisarle al controlador...
lazo.correr(300)
lazo.calibrar()                   # ...y ahora sí
lazo.golpe(5, 0, 0, tau=0.5)      # evento: escalón de 5 % en I que se relaja en 0,5 s
f, db = lazo.espectro()           # líneas del monitor en la última ventana
```

`correr()` devuelve un diccionario de arrays con una fila por paso: `t`, `error_i`,
`error_q` (% de Vπ), `error_fase` (grados), `portadora_db`, `potencia`, `c1`, `c2` y
las tres señales de error que ve el firmware (`senal_error_i`, `_q`, `_fase`).

## Convenciones

Son las del sitio, y no conviene cambiarlas:

- Campo de un hijo en el nulo: `sin(a + θ)`, con `a = (π/2)·u/Vπ` (datos) y
  `θ = (π/2)·δV/Vπ` (error de bias). Un error de 1 % de Vπ es θ = π/200 = 0,0157 rad.
  El pico de la curva está en ±100 % y el nulo vecino en ±200 %.
- Modulador IQ: `E = ½·[sin(a_I + θ_I) + e^{jφ}·sin(a_Q + θ_Q)]`, con φ = 90° + ε.
- Los datos entran solo por `C1 = E[cos a]` y `C2 = E[cos 2a]`.
- Planta: `P = ¼·[1 − ½·C2·(cos 2θ_I + cos 2θ_Q) + 2·C1²·cos φ·sin θ_I·sin θ_Q]`.
- Extinción finita: el campo del hijo pasa a ser `sin(a+θ) + jγ·cos(a+θ)`, γ = 10^(−ER/20).
- Excursión: valor de pico de la señal de un hijo en fracciones de Vπ. Para la señal
  «Nyquist» se supone gaussiana con pico = 2,7 σ.
- Ruido del monitor: densidad de amplitud unilateral en dB respecto del nivel medio
  nominal del monitor P0 = ¼(1 − C2), en 1 Hz (dB/Hz).

## Parámetros de `LazoABC`

Valores por defecto iguales a los de `ABC.crear()` en `abc.js` (el simulador del
capítulo 22 arranca con ruido de −90 dB/Hz y deriva de 0,1 %/√s; `experimentos.py` usa esos).

| Parámetro | En abc.js | Unidad | Por defecto | Qué es |
|---|---|---|---|---|
| `fs` | `fs` | Hz | 64 000 | muestreo del monitor |
| `muestras_ventana` | `N` | muestras | 1024 | ventana del lock-in: T = 16 ms |
| `f1`, `f2` | `f1`, `f2` | Hz | 3000, 5000 | tonos de I y de Q (enteros de ciclos por ventana) |
| `formato` | `formato` | — | `'nyquist'` | `'qpsk'`, `'16qam'`, `'64qam'` (sin filtrar) o `'nyquist'` (gaussiana) |
| `excursion` | `exc` | fracción de Vπ | 0,6 | pico de la señal de cada hijo |
| `tono_i`, `tono_q` | `dI`, `dQ` | % de Vπ | 1, 1 | amplitud de los dithers |
| `ruido_db` | `ruidoDb` | dB/Hz | −105 | ruido del monitor respecto de P0 |
| `adc_bits` | `adcBits` | bits | 0 (ideal) | conversor del monitor |
| `adc_escala` | `adcEscala` | veces P0 | 2 | fondo de escala del conversor |
| `ganancia_i`, `ganancia_q`, `ganancia_fase` | `gI`, `gQ`, `gP` | — | 0,05, 0,05, 0,02 | fracción del error que se corrige por paso |
| `lazo_i`, `lazo_q`, `lazo_fase` | `lazoI`… | — | `True` | lazo cerrado o abierto |
| `signo_i`, `signo_q`, `signo_fase` | `signoI`… | — | +1 | −1 invierte la realimentación |
| `deriva_azar` | `derivaAzar` | %/√s (fase: °/√s) | 0,05 | camino aleatorio |
| `deriva_azar_fase` | (no existe) | °/√s | `None` | camino aleatorio propio de la fase; `None` = el mismo número |
| `deriva_rampa` | `derivaRampa` | %/s (fase: °/s) | 0 | rampa, con signos +, −, + en I, Q, fase |
| `extincion_db` | `erDb` | dB | 0 (ideal) | extinción de los dos hijos |
| `tau_actuador` | `tauAct` | s | 0 | constante de tiempo del actuador, que se mueve durante la ventana (0 = instantáneo) |
| `paso_dac` | `dacLsb` | % de Vπ | 0 | paso del conversor del actuador (en la fase, el mismo paso en radianes) |
| `semilla` | `semilla` | — | 1 | semilla del azar |

Métodos: `paso()`, `correr(n)`, `leer()`, `situar(i, q, fase)`, `golpe(i, q, fase, tau)`
(escalón si `tau = 0`, relajación exponencial si no), `calibrar()`, `reiniciar()`,
`espectro()`, `ancho_de_banda(g)`.

El generador de números aleatorios es el de numpy, no el de `abc.js`: con ruido o deriva
los dos programas dan trayectorias distintas con la misma estadística. Sin azar dan las
mismas cifras.

## Qué simplifica el modelo

- Los datos son simétricos e independientes en I y Q, y entran solo por C1 y C2. La
  fluctuación de potencia símbolo a símbolo no está: se representa, si se quiere, como
  parte del ruido del monitor (abajo, cuánto vale).
- El monitor ve la potencia de salida sin pérdidas ni respuesta en frecuencia; el
  ruido es blanco y gaussiano, y su nivel se refiere al P0 de la última calibración
  (igual que en `abc.js`): si recalibrás con otra excursión, cambia también el ruido
  absoluto. Lo mismo el fondo de escala del conversor.
- Los dithers entran sin atenuación ni atraso. El actuador es lineal: va hacia la orden
  (cuantizada por el DAC) como un pasabajos de primer orden y se sigue moviendo durante la
  ventana, muestra a muestra, así que la medición promedia una corrección a medio hacer.
  Con una constante de tiempo igual a la ventana, la ganancia que da 5 % de sobrepico es
  0,34 y el límite de estabilidad sube a 2,4; con 200 ms, 0,04 = T/(2τ) y alrededor de 2
  (capítulo 20, «Retardos»).
- Los dos hijos tienen la misma extinción. El monitor está en la salida (no en la
  complementaria), y hay una sola polarización.
- La detección síncrona usa ventanas sin solapamiento y tonos con un número entero de
  ciclos por ventana; el controlador es un integrador por lazo, normalizado por la
  pendiente calibrada.

## Qué no incluye

Calefactores (ley cuadrática, acoplamiento térmico), la deriva de continua del niobato
que responde a la orden, topes del actuador, máquina de estados del arranque, congelado,
segunda polarización, filtro antes del conversor, distorsión del driver, datos
asimétricos. Casi todo eso está en los ejercicios.

## Lo que da el modelo de forma de onda

`python3 forma_de_onda.py` mide, sobre 16QAM y 64QAM con filtro RRC de roll-off 0,1:

**Ruido de los datos en la banda del monitor.** El capítulo 21 da su densidad como
`S_P(0)/⟨P⟩² = κ/Rs` (unilateral, por hertz), con `κ = 2·Var(|a_k|²)/(E|a_k|²)²`: 0 para
QPSK, 0,64 para 16QAM, 0,76 para 64QAM y 2 en el límite gaussiano, es decir entre −116 y
−111 dB/Hz a 236 GBd. `forma_de_onda.py` comprueba esa fórmula sobre la forma de onda.
El método: se calcula la potencia instantánea |E|², se la parte en bloques de 1024
símbolos y se mide la varianza de las medias de bloque; para bloques largos,
`Var(media) = S(0)/(2·T_bloque)`, así que `κ = 2·N_bloque·Var(media)/⟨P⟩²`. Un
periodograma promediado en 0 < f < 0,01 Rs da lo mismo dentro de un 4 %. Resultado
(2^21 símbolos, error estándar de un 3 %; «pico» = máximo del registro):

| Formato | κ teórico | κ medido, pico 0,2 Vπ | 0,6 Vπ | 1,0 Vπ |
|---|---|---|---|---|
| gaussiana compleja | 2 | 1,99 | 1,90 | 1,73 |
| 16QAM | 0,64 | 0,66 | 0,61 | 0,54 |
| 64QAM | 0,76 | 0,80 | 0,75 | 0,66 |
| QPSK | 0 | 0,0003 | 0,0015 | 0,008 |

Con excursión chica la fórmula se cumple dentro del error estadístico. Se entiende así:
con un pulso de Nyquist raíz, la energía de cada símbolo es ortogonal a la de los demás,
y la potencia promediada en un tiempo largo es exactamente la suma de las |a_k|². Solo
fluctúa lo que fluctúa la potencia de los símbolos, y no importa el roll-off. Al crecer la
excursión, la curva seno del modulador comprime las crestas y κ baja: un 5 % con pico
0,6 Vπ y un 15 % con 1,0 Vπ (más con roll-off grande). Recortar a 2,7 σ lo baja otro poco.
Con QPSK, κ deja de ser cero solo por esa compresión. La figura `ruido_datos.png` muestra
el espectro completo, plano hasta cerca de Rs/2 para las QAM.

**C1 y C2.** Con pico = 2,7 σ, la gaussiana de `abc.js` da C1 dentro de 0,003 y C2 un
poco más alto que la forma de onda: +0,001, +0,008 y +0,034 con picos de 0,3, 0,6 y
0,9 Vπ. La señal filtrada es levemente subgaussiana: su máximo en 2^18 símbolos es 2,95 σ
(16QAM) o 3,1 σ (64QAM), y el cuantil 10⁻⁴ es 2,6 a 2,7 σ. Tomar pico = 2,7 σ es
razonable si «pico» quiere decir lo que la señal toca de vez en cuando; si quiere decir
el máximo absoluto, conviene 2,9 a 3,1 σ.

## Notas de la validación

- **Ganancia mayor que 2 (experimento 3).** El lazo no diverge: queda en un ciclo límite,
  como dicen el capítulo 20 y el simulador. Lo que corrige cada paso es proporcional a
  sin 2θ, no a 2θ: con error grande la pendiente efectiva baja en sin 2θ/(2θ). La
  oscilación crece hasta la amplitud A en la que g·sin(2A)/(2A) = 2; con g = 2,05 eso es
  A ≈ 12 % de Vπ. Con el ruido y el acoplamiento entre los hijos, los picos medidos van
  de ±12 a ±20 % (en `abc.js` también).
- **Figura 20.2 a ganancia alta.** La curva del experimento 4 se calcula con la fase fija en
  90°, el caso de un lazo solo, y coincide con la fórmula dentro de ±4 % en todo el rango.
  Con los tres lazos cerrados y esos parámetros (−85 dB/Hz, tono 0,5 %), el lazo de fase
  queda a ±8°. Si los hijos tienen g > 1, el acoplamiento cos φ entre ellos sube la
  ganancia efectiva de un modo por encima de 2: con g = 1,5 el error es 1,4 veces el de
  la fórmula, y con g = 1,8, nueve veces.
- **Experimento 5.** Sin recalibrar, con QPSK a 0,7 Vπ C2 pasa de +0,59 a −0,59 y los dos
  hijos huyen al pico (±100 %, portadora de +56 dB). Después de recalibrar vuelven a un
  nulo, a veces el vecino (±200 %) con la fase en ±180° de error, que es la constelación
  girada 180°. La portadora queda en −65 dB. Con C1² = 0,21 y el monitor en P0 = 0,40, la
  fórmula del capítulo 20 da 10,1° de error de fase residual con −100 dB/Hz y g = 0,02;
  la simulación da 9,5°. Es mucho más que con Nyquist, porque la señal de fase cae con C1².
- **El ruido se refiere al P0 calibrado.** Como en `abc.js`, el nivel de ruido y el fondo
  de escala del conversor se calculan con el P0 de la última calibración. Al recalibrar
  con otra excursión cambia también el ruido absoluto: en el experimento 5, de
  P0 = 0,10 a 0,40.

El resto de los números del sitio que se pudieron contrastar coinciden: la tabla del
capítulo 20, el ejemplo del capítulo 21 (0,85 s, 0,54 s y 1,7 s; residuales 0,04 %,
0,04 % y 0,8°), los residuales del experimento 4 (fase de 18°, 3,2° y 4,5°), la extinción
del capítulo 18 (±4,07 % y −33,6 dB con Nyquist 0,6; −25,2 dB con 16QAM 0,5), el límite
de 28° del enganche falso y la fórmula de κ del capítulo 21.

## Ejercicios

De menor a mayor dificultad. Para cada uno, qué se aprende y una pista.

1. **La ganancia que no elegís.** Calibrá con Nyquist 0,4 y después subí la excursión a
   0,9 sin recalibrar; medí cuánto se multiplica el error por paso después de un `golpe`.
   *Se aprende:* la dinámica la fija g·s/ŝ, no g. *Pista:* compará el cociente
   `C2(0,9)/C2(0,4)` con el factor medido; repetilo con QPSK cruzando C2 = 0.

2. **Ganancias de adquisición y de seguimiento.** Escribí un bucle que use g = 0,5 hasta
   que el error parezca chico y después baje a 0,02. *Se aprende:* el compromiso
   ruido–velocidad del capítulo 20, resuelto en el tiempo. *Pista:* decidí con lo que ve
   el firmware (`lazo.senal_error` dividido por la pendiente de `lazo.cal`), no con
   `leer()`, y exigí varias ventanas seguidas antes de cambiar.

3. **Congelado cuando no hay señal.** Agregá un parámetro `potencia_optica` que
   multiplique las muestras del monitor y simulá un láser que se apaga 2 s. Sin
   congelado, el integrador camina; con congelado, retiene la orden. Después agregá una
   fuga eléctrica del tono hacia el monitor: un pequeño offset constante sumado a la
   línea de f1 (por ejemplo `muestras += k·sin ω1t`), y mirá qué pasa con el láser
   apagado y con el láser prendido. *Se aprende:* por qué el firmware vigila la continua
   y la línea de 2f, y por qué no alcanza con mirar la potencia de salida: sin datos, un
   modulador bien polarizado está a oscuras, así que «poca potencia» no distingue un
   láser apagado de un bias perfecto. Lo peligroso es la fuga: el detector la toma por un
   error real, y el lazo corre el bias, o, con el láser apagado, integra sin parar. *Pista:*
   la media de `lazo.muestras` es la continua; la línea de 2f1 sale correlacionando con
   cos 2ω1t; la fuga corre el bias en `k/s` radianes, con `s` la pendiente del detector.

4. **Segundo integrador para la rampa.** Con rampa de 2 %/s, agregá a cada hijo un
   segundo acumulador que sume el error y empuje la orden. *Se aprende:* el error de
   rampa se anula, a cambio de sobrepico y de un margen de estabilidad menor. *Pista:*
   `acumulado += e/ŝ; orden -= g1·e/ŝ + g2·acumulado`, con g2 del orden de g1²/4.

5. **Calefactor con ley cuadrática.** Reemplazá el actuador lineal por uno térmico:
   fase = k·V², con un DAC de 16 bits en voltaje. Primero sin linealizar y después con
   V = √(u/k). *Se aprende:* la ganancia del lazo cambia con el punto de trabajo, y el
   paso de fase del DAC no es uniforme. *Pista:* todo pasa en el bloque «actuadores» de
   `paso()`; la ganancia efectiva es proporcional a dθ/dV = 2kV.

6. **Acoplamiento térmico y desacople.** Hacé que cada actuador mueva a los otros con
   una matriz `M` (diagonal 1, fuera de la diagonal 0,1 a 0,3). Mirá el arranque. Después
   aplicá `M⁻¹` a las órdenes, y probá qué pasa si `M` está mal estimada un 20 %.
   *Se aprende:* el tercer mecanismo de acoplamiento del capítulo 20 y la defensa de
   la matriz fija. *Pista:* en `paso()`, aplicá `M` a `orden_dac` antes de calcular el
   resto del actuador; la deriva térmica de cada calefactor también pasa por `M`.

7. **Tabla de C1 y C2 «del DSP».** Con `forma_de_onda.py`, calculá C1 y C2 para varios
   formatos, excursiones, roll-offs y recortes, y pasáselos al lazo en lugar de la
   gaussiana. Agregá una compresión del driver (por ejemplo tanh) antes del seno.
   *Se aprende:* el capítulo 18, «en el chip»: el DSP es el único que conoce la ganancia
   de la planta. *Pista:* una subclase de `LazoABC` que reescriba `estadistica_actual()`.

8. **Deriva de continua y tope del actuador.** Modelá la relajación del niobato: cada
   cambio de la orden pierde, con constante τ de minutos, una fracción de lo que puso.
   Agregá un rango limitado al actuador y, cuando llega al tope, un salto. Probá las dos
   variantes: (a) un salto de 2Vπ (200 %) lleva al nulo vecino, que invierte el signo de
   ese eje, así que hay que saltar a la vez el padre 180° para que la constelación no
   cambie; (b) un salto de 4Vπ (400 %) vuelve al mismo nulo y no toca la fase, pero pide
   el doble de rango. *Se aprende:* por qué un lazo que anda bien termina, después de
   horas, en el borde, y cuánto tráfico se pierde en cada salto. *Pista:* una variable que
   siga a la posición del actuador con un pasabajos y se reste; corré con deriva acelerada
   para no esperar horas; para ver el signo del eje, mirá `forma_de_onda.campo_iq` antes
   y después del salto.

9. **Dithers a la misma frecuencia, en cuadratura.** Usá sin ω1t para I y cos ω1t para
   Q, y separá los dos errores con dos referencias en cuadratura. *Se aprende:* la
   ortogonalidad que hace falta y lo que pasa con el batido, que ahora cae en continua y
   en 2ω1. *Pista:* rehacé `componentes()` a mano para ver dónde cae el término cruzado
   y elegí una nueva referencia para la fase.

10. **Control de fase por potencia de RF.** En lugar del batido, usá la varianza del
    monitor rápido: con `forma_de_onda.py`, calculá var(|E|²) en función de φ y de los
    errores de los hijos; después armá un lazo que la minimice con un dither de fase.
    *Se aprende:* la técnica del capítulo 19 que no necesita portadora residual, y por
    qué el modelo promediado no alcanza para ella. *Pista:* |E|² tiene un término
    2·cos φ·E_I·E_Q cuya varianza no se anula con los hijos en el nulo.

11. **Doble polarización con un solo monitor.** Dos `LazoABC` cuyas potencias se suman
    en un monitor común, con seis tonos y batidos. Buscá un plan de frecuencias con un
    número entero de ciclos por ventana en el que ninguna línea importante (tonos,
    armónicos, sumas, diferencias, productos de tercer orden) caiga sobre otra.
    *Se aprende:* el problema del capítulo 21 que «ya no se resuelve a ojo». *Pista:*
    primero un programa que, dado un conjunto de frecuencias, liste las colisiones; después
    un barrido de candidatos múltiplos de fs/N.
