"""Los siete experimentos del simulador del capítulo 22, con el modelo promediado.

Uso:
    python3 experimentos.py              # todos
    python3 experimentos.py arranque     # uno solo (también por número: python3 experimentos.py 1)

Nombres: arranque, deriva, ganancia, ruido, excursion, enganche, extincion.
Cada experimento imprime unas líneas de resultado y guarda una figura en figuras/.
Salvo que se diga otra cosa, los parámetros son los del simulador del sitio: señal
«Nyquist» de pico 0,6 Vpi, tonos del 1 %, ganancias 0,05 (hijos) y 0,02 (fase),
ruido de -90 dB/Hz y deriva errática de 0,1 %/sqrt(s).
"""
import os
import sys
import time

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

import abc_modelo as m

CARPETA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "figuras")

plt.rcParams.update({
    "font.size": 9, "axes.titlesize": 10, "axes.labelsize": 9, "legend.fontsize": 8,
    "axes.grid": True, "grid.alpha": 0.3, "axes.spines.top": False, "axes.spines.right": False,
    "figure.dpi": 110,
})

COLOR_I, COLOR_Q, COLOR_FASE = "C0", "C1", "C2"


def lazo_del_sitio(**cambios):
    """Un LazoABC con los valores por defecto del simulador del capítulo 22."""
    base = dict(ruido_db=-90.0, deriva_azar=0.1)
    base.update(cambios)
    return m.LazoABC(**base)


def guardar(fig, nombre):
    os.makedirs(CARPETA, exist_ok=True)
    fig.tight_layout()
    ruta = os.path.join(CARPETA, nombre)
    fig.savefig(ruta)
    plt.close(fig)
    print(f"   figura: figuras/{nombre}")


def entra_en_tolerancia(t, error, tolerancia):
    """Primer instante (s) en que |error| < tolerancia; nan si nunca."""
    dentro = np.abs(error) < tolerancia
    return t[np.argmax(dentro)] if dentro.any() else np.nan


def pasos_para(lazo, segundos):
    return int(round(segundos / lazo.T))


# ---------------------------------------------------------------------------
# 1. Arranque
# ---------------------------------------------------------------------------

def arranque():
    """Errores iniciales grandes: los hijos convergen primero, la fase después."""
    print("1. Arranque: situar(60, -45, 40), ruido -90 dB/Hz, ganancias 0,05 / 0,02")
    lazo = lazo_del_sitio()
    lazo.situar(60, -45, 40)
    lazo.paso()
    f, espectro_inicio = lazo.espectro()
    h = lazo.correr(pasos_para(lazo, 12) - 1)
    _, espectro_final = lazo.espectro()
    t = h["t"]
    cola = t > 8
    for nombre, clave, tol, unidad in (("hijo I", "error_i", 1.0, "%"), ("hijo Q", "error_q", 1.0, "%"),
                                       ("fase", "error_fase", 2.0, "°")):
        print(f"   {nombre:6s}: entra en ±{tol:g} {unidad} a los {entra_en_tolerancia(t, h[clave], tol):4.2f} s; "
              f"residual eficaz (8-12 s) {h[clave][cola].std():.3f} {unidad}")
    print(f"   portadora residual al final: {np.median(h['portadora_db'][cola]):.1f} dB "
          f"(ancho de banda de los lazos: {lazo.ancho_de_banda(0.05):.2f} Hz y {lazo.ancho_de_banda(0.02):.2f} Hz)")

    fig, ejes = plt.subplots(3, 1, figsize=(7, 7.5))
    ax = ejes[0]
    ax.plot(t, h["error_i"], color=COLOR_I, label="hijo I")
    ax.plot(t, h["error_q"], color=COLOR_Q, label="hijo Q")
    ax.axhspan(-1, 1, color="0.85", zorder=0, label="tolerancia ±1 %")
    ax.set_ylabel("error de bias (% de Vπ)")
    ax.set_xlabel("tiempo (s)")
    ax.legend(loc="upper right")
    ax.set_title("Arranque desde 60 %, −45 %, 40°")
    ax = ejes[1]
    ax.plot(t, h["error_fase"], color=COLOR_FASE, label="fase del padre")
    ax.axhspan(-2, 2, color="0.85", zorder=0, label="tolerancia ±2°")
    ax.set_ylabel("error de cuadratura (°)")
    ax.set_xlabel("tiempo (s)")
    ax.legend(loc="upper right")
    ax = ejes[2]
    ax.plot(f / 1e3, espectro_inicio, color="0.6", lw=0.8, label="primera ventana")
    ax.plot(f / 1e3, espectro_final, color="k", lw=0.8, label="última ventana")
    for frecuencia, rotulo in ((2, "f2−f1"), (3, "f1"), (5, "f2"), (6, "2f1"), (8, "f1+f2"), (10, "2f2")):
        ax.annotate(rotulo, (frecuencia, 0), xytext=(0, 2), textcoords="offset points",
                    ha="center", fontsize=7, color="0.3")
    ax.set_xlim(0, 11)
    ax.set_ylim(-140, 5)
    ax.set_xlabel("frecuencia (kHz)")
    ax.set_ylabel("línea respecto de la continua (dB)")
    ax.legend(loc="lower right")
    guardar(fig, "1_arranque.png")


# ---------------------------------------------------------------------------
# 2. Deriva rápida, lazo lento
# ---------------------------------------------------------------------------

def deriva():
    """Una rampa sostenida: el integrador la sigue con un error fijo r T / g."""
    print("2. Deriva rápida, lazo lento: rampa de 2 %/s (y 2°/s en la fase)")
    rampa = 2.0
    fig, ax = plt.subplots(figsize=(7, 3.8))
    for ganancia in (0.005, 0.05):
        lazo = lazo_del_sitio(deriva_rampa=rampa, ganancia_i=ganancia, ganancia_q=ganancia)
        h = lazo.correr(pasos_para(lazo, 60))
        cola = h["t"] > 20                      # el lazo lento tarda unos 5 T/g = 16 s en asentarse
        teoria = m.error_por_rampa(rampa, lazo.T, ganancia)
        print(f"   g = {ganancia:5.3f}: error medio de I {h['error_i'][cola].mean():+.2f} %, de Q "
              f"{h['error_q'][cola].mean():+.2f} % (teoría ±r T/g = ±{teoria:.2f} %); "
              f"fase {h['error_fase'][cola].mean():+.2f}° (teoría {m.error_por_rampa(rampa, lazo.T, 0.02):.2f}°)")
        linea, = ax.plot(h["t"], h["error_i"], lw=1, label=f"hijo I, g = {ganancia:g}")
        ax.axhline(teoria, color=linea.get_color(), ls="--", lw=0.8)
    print("   los hijos quedan un 3 % por debajo de r T/g: es el acoplamiento (C1²/C2)·cos φ·θ del otro hijo")
    print("   (matriz del cap. 20), con cos φ = -sin(1,6°); el resto de la diferencia es ruido y deriva errática")
    ax.axhspan(-1, 1, color="0.85", zorder=0, label="tolerancia ±1 %")
    ax.set_xlabel("tiempo (s)")
    ax.set_ylabel("error de bias de I (% de Vπ)")
    ax.set_title("Rampa de 2 %/s; en trazos, el error teórico r·T/g")
    ax.legend(loc="center right")
    guardar(fig, "2_deriva.png")


# ---------------------------------------------------------------------------
# 3. Demasiada ganancia
# ---------------------------------------------------------------------------

def ganancia():
    """El integrador a pasos multiplica el error por (1 - g) en cada ventana."""
    print("3. Demasiada ganancia: escalón de 5 % en I y -3 % en Q; ganancias de los hijos 0,5; 1; 1,9; 2,05")
    fig, ejes = plt.subplots(2, 2, figsize=(7, 5), sharex=True)
    for ax, g in zip(ejes.flat, (0.5, 1.0, 1.9, 2.05)):
        lazo = lazo_del_sitio(ganancia_i=g, ganancia_q=g)
        lazo.situar(5, -3, 0)
        h = lazo.correr(150)
        e = h["error_i"]
        cociente = np.median(e[1:8] / e[0:7])
        if g < 2:
            estado = f"error eficaz final (pasos 100-150) {e[100:].std():.3f} %"
        else:
            # ciclo de período 2 de amplitud A: el paso -g sin(2A)/2 tiene que llevar A a -A,
            # o sea sin(2A)/(2A) = 2/g: la curvatura de la planta baja la ganancia efectiva a 2
            x = np.linspace(1e-3, 1.5, 20000)
            amplitud = x[np.argmin(np.abs(np.sin(x) / x - 2 / g))] / 2 / m.PCT
            estado = (f"no diverge: oscila con picos de {np.abs(e[60:]).max():.0f} % (ciclo límite; con "
                      f"sin(2A)/(2A) = 2/g sale A = {amplitud:.0f} %)")
        print(f"   g = {g:4.2f}: factor por paso 1-g = {1 - g:+.2f}, medido {cociente:+.3f}; {estado}")
        paso = np.arange(1, e.size + 1)
        ax.plot(paso, e, color=COLOR_I, marker=".", ms=2.5, lw=0.7)
        ax.axhline(0, color="k", lw=0.5)
        ax.set_title(f"g = {g:g}   (1 − g = {1 - g:+.2f})")
        ax.set_ylabel("error de I (% de Vπ)")
    for ax in ejes[1]:
        ax.set_xlabel("paso (ventanas de 16 ms)")
    guardar(fig, "3_ganancia.png")


# ---------------------------------------------------------------------------
# 4. Ruido contra ancho de banda
# ---------------------------------------------------------------------------

def ruido():
    """El lazo deja pasar al bias el ruido del detector: sigma_m sqrt(g/(2-g))."""
    ruido_db = -80.0
    print(f"4. Ruido contra ancho de banda: ruido {ruido_db:g} dB/Hz, sin deriva")
    c1, c2 = m.estadistica("nyquist", 0.6)
    casos = (  # (tono %, ganancia de los hijos, ganancia de fase, color)
        (1.0, 0.5, 0.5, "C3"),
        (1.0, 0.05, 0.02, "C0"),
        (2.0, 0.5, 0.5, "C2"),
    )
    encima = {"C3": 1, "C2": 2, "C0": 3}         # la curva más chica, arriba de todo
    fig, ejes = plt.subplots(2, 1, figsize=(7, 5.5), sharex=True)
    for tono, g_hijos, g_fase, color in casos:
        lazo = lazo_del_sitio(ruido_db=ruido_db, tono_i=tono, tono_q=tono, deriva_azar=0.0,
                              ganancia_i=g_hijos, ganancia_q=g_hijos, ganancia_fase=g_fase)
        h = lazo.correr(pasos_para(lazo, 30))
        cola = h["t"] > 10
        sigma_hijo = m.residual_por_ruido(m.error_medicion_hijo(ruido_db, lazo.T, tono, c2), g_hijos) / m.PCT
        sigma_fase = np.degrees(m.residual_por_ruido(
            m.error_medicion_fase(ruido_db, lazo.T, tono, tono, c1, c2), g_fase))
        hijos = np.sqrt(0.5 * (h["error_i"][cola].var() + h["error_q"][cola].var()))
        print(f"   tono {tono:g} %, g = {g_hijos:g}/{g_fase:g}: hijos {hijos:.3f} % (fórmula {sigma_hijo:.3f} %), "
              f"fase {h['error_fase'][cola].std():.1f}° (fórmula {sigma_fase:.1f}°), "
              f"portadora mediana {np.median(h['portadora_db'][cola]):.1f} dB")
        rotulo = f"tono {tono:g} %, g = {g_hijos:g} / {g_fase:g}"
        ejes[0].plot(h["t"], h["error_i"], color=color, lw=0.7, label=rotulo, zorder=encima[color])
        ejes[1].plot(h["t"], h["error_fase"], color=color, lw=0.7, label=rotulo, zorder=encima[color])
    print("   bajar la ganancia filtra el ruido (ancho de banda 0,5 Hz en lugar de 5 Hz); duplicar el tono")
    print("   lo divide por 2 en los hijos y por 4 en la fase, cuya señal es de segundo orden")
    ejes[0].set_ylabel("error de I (% de Vπ)")
    ejes[0].set_title("Ruido −80 dB/Hz: ganancias de hijos / fase y amplitud del tono")
    ejes[0].set_ylim(-1.0, 1.35)                 # lugar para la leyenda
    ejes[0].legend(loc="upper center", ncol=3)
    ejes[1].set_ylabel("error de fase (°)")
    ejes[1].set_xlabel("tiempo (s)")
    guardar(fig, "4_ruido.png")
    curva_de_residual()


def curva_de_residual():
    """La figura 20.2: error residual de un hijo contra la ganancia, fórmula y simulación.

    La fase se deja fija en 90° (lazo de fase abierto y sin deriva de fase): así los hijos son
    dos lazos aislados, que es el caso de la fórmula. Con los tres lazos cerrados y estos
    parámetros, la fase queda a ±8° y, con g > 1, el acoplamiento cos(phi) entre los hijos
    empeora mucho el resultado (ver LEEME, «Notas de la validación»).
    """
    ruido_db, tono, intensidad = -85.0, 0.5, 0.2
    print(f"   curva del cap. 20 (fig. 20.2), un lazo solo (fase fija en 90°): ruido {ruido_db:g} dB/Hz, "
          f"tono {tono:g} %, deriva {intensidad:g} %/sqrt(s)")
    c1, c2 = m.estadistica("nyquist", 0.6)
    t_ventana = 1024 / 64000
    sigma_m = m.error_medicion_hijo(ruido_db, t_ventana, tono, c2) / m.PCT
    ganancias = np.array([0.002, 0.004, 0.008, 0.016, 0.03, 0.06, 0.12, 0.25, 0.5, 1.0, 1.5, 1.8])
    simulado = []
    for g in ganancias:
        pasos = int(np.clip(25 / g, 2000, 12000))
        descarte = int(min(3 / g, pasos / 3))
        lazo = lazo_del_sitio(ruido_db=ruido_db, tono_i=tono, tono_q=tono, deriva_azar=intensidad,
                              deriva_azar_fase=0.0, lazo_fase=False, ganancia_i=g, ganancia_q=g, semilla=7)
        h = lazo.correr(pasos)
        # error eficaz respecto de cero, promediando I y Q
        simulado.append(np.sqrt(0.5 * (np.mean(h["error_i"][descarte:] ** 2)
                                       + np.mean(h["error_q"][descarte:] ** 2))))
    g_fino = np.logspace(np.log10(0.0015), np.log10(1.9), 200)
    por_ruido = m.residual_por_ruido(sigma_m, g_fino)
    por_deriva = m.error_por_camino_aleatorio(intensidad, t_ventana, g_fino)
    total = np.hypot(por_ruido, por_deriva)
    teoria_puntos = np.hypot(m.residual_por_ruido(sigma_m, ganancias),
                             m.error_por_camino_aleatorio(intensidad, t_ventana, ganancias))
    optimo = g_fino[np.argmin(total)]
    desvio = np.array(simulado) / teoria_puntos - 1
    print(f"   óptimo teórico g = {optimo:.3f} ({m.ancho_de_banda_lazo(optimo, t_ventana):.2f} Hz), "
          f"error mínimo {total.min():.3f} %")
    print("   simulación/fórmula - 1: " + " ".join(f"{d:+.0%}" for d in desvio))
    fig, ax = plt.subplots(figsize=(7, 4.2))
    ax.loglog(g_fino, por_ruido, color="C3", ls="--", lw=1, label="ruido: σm·√(g/(2−g))")
    ax.loglog(g_fino, por_deriva, color="C0", ls="--", lw=1, label="deriva: D·√(T/(g(2−g)))")
    ax.loglog(g_fino, total, color="k", lw=1.2, label="total (fórmula)")
    ax.loglog(ganancias, simulado, "o", color="k", mfc="white", ms=5, label="simulación (LazoABC)")
    ax.set_ylim(0.02, 5)
    ax.set_xlabel("ganancia del lazo del hijo g")
    ax.set_ylabel("error residual eficaz (% de Vπ)")
    ax.set_title("Un lazo solo, fase fija en 90° (ruido −85 dB/Hz, tono 0,5 %, D = 0,2 %/√s)")
    ax.legend(loc="upper center", ncol=2)
    guardar(fig, "4_curva_residual.png")


# ---------------------------------------------------------------------------
# 5. Cambió la excursión y nadie avisó
# ---------------------------------------------------------------------------

def excursion():
    """QPSK: al subir la excursión C2 cambia de signo y el lazo huye del nulo al pico."""
    exc_inicial, exc_final, ruido_db = 0.3, 0.7, -100.0
    print(f"5. Cambió la excursión y nadie avisó: QPSK calibrado con {exc_inicial:g}; a los 2 s pasa a "
          f"{exc_final:g}; ruido {ruido_db:g} dB/Hz")
    lazo = lazo_del_sitio(formato="qpsk", excursion=exc_inicial, ruido_db=ruido_db)
    c1a, c2a = m.estadistica("qpsk", exc_inicial)
    c1b, c2b = m.estadistica("qpsk", exc_final)
    h1 = lazo.correr(pasos_para(lazo, 2))
    lazo.p.excursion = exc_final                # cambia la señal; la calibración queda vieja
    h2 = lazo.correr(pasos_para(lazo, 10))
    t_recal = lazo.t
    lazo.calibrar()                             # alguien avisó
    h3 = lazo.correr(pasos_para(lazo, 40))      # largo: la fase tiene constante de tiempo T/g = 0,8 s
    h = m.concatenar_historias(h1, h2, h3)
    print(f"   C2 pasa de {c2a:+.3f} a {c2b:+.3f}: ganancia real de los hijos {c2b / c2a:+.2f} veces la configurada")

    def resumen(desde, hasta):
        sel = (h["t"] > desde) & (h["t"] <= hasta)
        return (h["error_i"][sel].mean(), h["error_q"][sel].mean(), h["error_fase"][sel].mean(),
                h["error_fase"][sel].std(), np.median(h["portadora_db"][sel]))
    for rotulo, (a, b) in (("antes del cambio (1-2 s)", (1, 2)), ("sin recalibrar (10-12 s)", (10, t_recal)),
                           ("después de recalibrar (22-52 s)", (t_recal + 10, t_recal + 40))):
        ei, eq, ef, sf, port = resumen(a, b)
        print(f"   {rotulo:31s}: I {ei:+7.1f} %, Q {eq:+7.1f} %, fase {ef:+7.1f}° (eficaz {sf:.1f}°), "
              f"portadora {port:+6.1f} dB")
    sigma_fase = np.degrees(m.residual_por_ruido(
        m.error_medicion_fase(ruido_db, lazo.T, 1.0, 1.0, c1b, c2b), lazo.p.ganancia_fase))
    print(f"   recalibrado: C1² = {c1b**2:.3f}, P0 = {m.nivel_monitor(c2b):.3f}; la fórmula del cap. 20 da "
          f"{sigma_fase:.1f}° de error de fase residual.")
    print("   Un hijo en el nulo vecino (±200 %) con la fase a ±180° de error es la constelación girada 180°: válida")
    fig, ejes = plt.subplots(3, 1, figsize=(7, 7.5), sharex=True)
    ax = ejes[0]
    ax.plot(h["t"], h["error_i"], color=COLOR_I, label="hijo I")
    ax.plot(h["t"], h["error_q"], color=COLOR_Q, label="hijo Q")
    for valor in (-200, -100, 0, 100, 200):
        ax.axhline(valor, color="0.7", lw=0.5)
    ax.set_yticks([-200, -100, 0, 100, 200])
    ax.set_ylabel("error de bias (% de Vπ)")
    ax.legend(loc="lower left")
    ax.set_title(f"QPSK: excursión {exc_inicial:g} → {exc_final:g} Vπ a los 2 s; recalibración a los "
                 f"{t_recal:.0f} s".replace(".", ","))
    ax = ejes[1]
    ax.plot(h["t"], h["error_fase"], color=COLOR_FASE, lw=0.8)
    ax.set_ylabel("error de fase (°)")
    ax = ejes[2]
    ax.plot(h["t"], h["portadora_db"], color="k", lw=0.8)
    ax.set_ylabel("portadora residual (dB)")
    ax.set_xlabel("tiempo (s)")
    for ax in ejes:
        ax.axvline(2, color="C3", lw=0.8, ls="--")
        ax.axvline(t_recal, color="C2", lw=0.8, ls="--")
    ejes[0].text(2.4, 0.88, "cambia la excursión", transform=ejes[0].get_xaxis_transform(), color="C3", fontsize=8)
    ejes[2].text(t_recal + 0.2, 0.92, "recalibrar", transform=ejes[2].get_xaxis_transform(), color="C2", fontsize=8)
    guardar(fig, "5_excursion.png")


# ---------------------------------------------------------------------------
# 6. Enganche falso
# ---------------------------------------------------------------------------

def clasificar(theta_i, theta_q, phi, tolerancia=0.05):
    """Dónde terminó el lazo (radianes de entrada). Devuelve un código:

    0 correcto (los nulos de partida y 90°), 1 nulo vecino, constelación válida (girada 180°),
    2 nulos pero constelación espejada (-90° efectivos), 3 falso (algún hijo fuera del nulo).
    Un hijo en el nulo k-ésimo (theta = k pi) invierte su campo; la fase efectiva del padre es
    phi + pi (k_Q - k_I).
    """
    k_i, k_q = np.round(theta_i / np.pi), np.round(theta_q / np.pi)
    en_nulo = (np.abs(theta_i - k_i * np.pi) < tolerancia) & (np.abs(theta_q - k_q * np.pi) < tolerancia)
    fase_efectiva = np.angle(np.exp(1j * (phi + np.pi * (k_q - k_i))))
    cuadratura = np.abs(fase_efectiva - np.pi / 2) < tolerancia
    espejo = np.abs(fase_efectiva + np.pi / 2) < tolerancia
    fase_propia = np.abs(np.angle(np.exp(1j * (phi - np.pi / 2)))) < tolerancia
    codigo = np.full(np.shape(theta_i), 3)
    codigo[en_nulo & espejo] = 2
    codigo[en_nulo & cuadratura] = 1
    codigo[en_nulo & cuadratura & (k_i == 0) & (k_q == 0) & fase_propia] = 0
    return codigo


def enganche():
    """Los dos hijos en el pico y el padre cerca de 0°: un mínimo de potencia más hondo que el bueno."""
    print("6. Enganche falso: situar(95, 10, -100), ruido -110 dB/Hz, sin deriva")
    lazo = lazo_del_sitio(ruido_db=-110.0, deriva_azar=0.0)
    lazo.situar(95, 10, -100)
    h = lazo.correr(pasos_para(lazo, 30))
    c1, c2 = lazo.estadistica_actual()
    final = lazo.leer()
    theta_i, theta_q, phi = lazo.verdad()
    pendiente_fase = m.componentes(theta_i, theta_q, phi, c1, c2, m.PCT, m.PCT)["batido"]
    pendiente_buena = m.componentes(0, 0, np.pi / 2 + 0.01, c1, c2, m.PCT, m.PCT)["batido"] / 0.01
    print(f"   final: I {final['error_i']:+.1f} %, Q {final['error_q']:+.1f} %, fase {final['error_fase']:+.1f}° "
          f"(phi = {np.degrees(phi):+.1f}°); señales de error {final['senal_error_i']:.1e}, "
          f"{final['senal_error_q']:.1e}, {final['senal_error_fase']:.1e}")
    print(f"   potencia media {final['potencia']:.4f} contra {m.nivel_monitor(c2):.4f} en el punto bueno: "
          f"es un mínimo más hondo; portadora {final['portadora_db']:+.1f} dB")
    print(f"   sensibilidad del detector de fase ahí: {abs(np.cos(theta_i) * np.cos(theta_q)):.1e} de la normal "
          f"(cos th_I cos th_Q); el falso existe si C1^2 |cos phi| > C2: {c1**2 * abs(np.cos(phi)):.3f} > {c2:.3f}")

    # mapa de puntos de partida (lazo por componentes: mismo integrador, lock-in ideal).
    # No se usa phi = 90° exacto: sin ruido, cos phi = 0 es un equilibrio (inestable) del que
    # el lazo de fase nunca saldría, y el mapa mostraría puntos que en la práctica no existen.
    valores = np.arange(-197.5, 200, 5.0)                   # % de Vpi; evita los puntos de equilibrio exactos
    grilla_i, grilla_q = np.meshgrid(valores, valores)
    nombres = ["correcto", "nulo vecino (válido)", "nulos, espejada", "falso"]
    colores = ["#4c9a2a", "#7fb3d5", "#f0b27a", "#c0392b"]
    mapas = {}
    for phi0 in (20.0, 80.0):
        fin = m.asentar_por_componentes(grilla_i * m.PCT, grilla_q * m.PCT, np.radians(phi0), c1, c2, pasos=3000)
        mapas[phi0] = clasificar(*fin)
        fracciones = [np.mean(mapas[phi0] == k) for k in range(4)]
        print(f"   mapa con phi inicial {phi0:3.0f}°: " + ", ".join(f"{n} {f:.0%}" for n, f in zip(nombres, fracciones)))
    # comprobación: algunos puntos con el modelo completo (muestras + lock-in)
    rng = np.random.default_rng(3)
    coinciden, total = 0, 0
    for _ in range(12):
        fila, columna = rng.integers(0, valores.size, 2)
        completo = m.LazoABC(ruido_db=-np.inf, deriva_azar=0.0)
        completo.situar(grilla_i[fila, columna], grilla_q[fila, columna], 20.0 - 90.0)
        completo.correr(3000)
        coinciden += int(clasificar(*completo.verdad()) == mapas[20.0][fila, columna])
        total += 1
    print(f"   control: {coinciden} de {total} puntos al azar terminan igual con LazoABC completo")

    fig = plt.figure(figsize=(7.5, 7.2))
    ax = fig.add_subplot(2, 1, 1)
    ax.plot(h["t"], h["error_i"], color=COLOR_I, label="hijo I (%)")
    ax.plot(h["t"], h["error_q"], color=COLOR_Q, label="hijo Q (%)")
    ax.plot(h["t"], h["error_fase"], color=COLOR_FASE, label="fase (°)")
    for valor in (-100, 0, 100):
        ax.axhline(valor, color="0.7", lw=0.5)
    ax.set_xlabel("tiempo (s)")
    ax.set_ylabel("error (% de Vπ o grados)")
    ax.set_title("Enganche falso desde 95 %, 10 %, −100°: hijos en ±100 %, fase sin señal")
    ax.legend(loc="center right")
    from matplotlib.colors import ListedColormap
    from matplotlib.patches import Patch
    for posicion, phi0 in ((3, 20.0), (4, 80.0)):
        ax = fig.add_subplot(2, 2, posicion)
        ax.imshow(mapas[phi0], origin="lower", extent=(-200, 200, -200, 200), cmap=ListedColormap(colores),
                  vmin=-0.5, vmax=3.5, interpolation="nearest")
        ax.set_xticks([-200, -100, 0, 100, 200])
        ax.set_yticks([-200, -100, 0, 100, 200])
        ax.grid(False)
        ax.set_xlabel("θ_I inicial (% de Vπ)")
        ax.set_ylabel("θ_Q inicial (% de Vπ)")
        ax.set_title(f"φ inicial = {phi0:g}°")
    fig.legend([Patch(color=c) for c in colores], nombres, loc="lower center", ncol=4, frameon=False)
    fig.tight_layout(rect=(0, 0.05, 1, 1))
    os.makedirs(CARPETA, exist_ok=True)
    fig.savefig(os.path.join(CARPETA, "6_enganche.png"))
    plt.close(fig)
    print("   figura: figuras/6_enganche.png")


# ---------------------------------------------------------------------------
# 7. Extinción finita
# ---------------------------------------------------------------------------

def extincion():
    """Con extinción finita el mínimo de potencia (donde se asienta el lazo) no es el de portadora."""
    print("7. Extinción finita: 25 dB en los dos hijos, sin deriva")
    gamma = m.gamma_de_extincion(25.0)
    fig, ejes = plt.subplots(1, 2, figsize=(7.5, 3.8), sharey=True)
    for ax, (formato, exc) in zip(ejes, (("nyquist", 0.6), ("16qam", 0.5))):
        lazo = lazo_del_sitio(formato=formato, excursion=exc, extincion_db=25.0, deriva_azar=0.0)
        h = lazo.correr(pasos_para(lazo, 25))
        c1, c2 = lazo.estadistica_actual()
        cola = h["t"] > 20
        ti, tq, port = h["error_i"][cola].mean(), h["error_q"][cola].mean(), np.median(h["portadora_db"][cola])
        aprox = gamma * c1**2 / c2 / m.PCT
        # portadora en función de un corrimiento simétrico theta_I = x, theta_Q = -x
        x = np.linspace(0, 8, 400) * m.PCT
        q = m.calidad(x, -x, np.pi / 2, c1, c2, gamma, gamma)
        mejor = x[np.argmin(q["portadora_db"])] / m.PCT
        print(f"   {formato} {exc:g}: se asienta en I {ti:+.2f} %, Q {tq:+.2f} % (gamma C1²/C2 = {aprox:.2f} %), "
              f"portadora {port:.1f} dB; la portadora es mínima en ±{mejor:.2f} % (gamma = {gamma / m.PCT:.2f} %)")
        ax.plot(x / m.PCT, q["portadora_db"], color="k", lw=1)
        ax.axvline(abs(ti), color="C3", ls="--", lw=0.8, label=f"donde se asienta: {abs(ti):.2f} %")
        ax.axvline(gamma / m.PCT, color="C2", ls="--", lw=0.8, label=f"θ = γ: {gamma / m.PCT:.2f} %")
        ax.set_xlabel("corrimiento simétrico θ_I = −θ_Q (% de Vπ)")
        ax.set_title(f"{'Nyquist' if formato == 'nyquist' else '16QAM'}, pico {exc:g} Vπ, ER 25 dB")
        ax.legend(loc="lower left")
        ax.set_ylim(-60, 0)
    ejes[0].set_ylabel("portadora residual (dB)")
    guardar(fig, "7_extincion.png")


EXPERIMENTOS = {
    "arranque": arranque, "deriva": deriva, "ganancia": ganancia, "ruido": ruido,
    "excursion": excursion, "enganche": enganche, "extincion": extincion,
}


if __name__ == "__main__":
    pedidos = sys.argv[1:] or list(EXPERIMENTOS)
    nombres = list(EXPERIMENTOS)
    for pedido in pedidos:
        nombre = nombres[int(pedido) - 1] if pedido.isdigit() else pedido
        if nombre not in EXPERIMENTOS:
            sys.exit(f"experimento desconocido: {pedido!r}. Opciones: {', '.join(nombres)}")
        inicio = time.time()
        EXPERIMENTOS[nombre]()
        print(f"   ({time.time() - inicio:.1f} s)\n")
