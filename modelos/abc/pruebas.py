"""Pruebas automáticas: el modelo promediado contra la teoría y contra la forma de onda.

Uso:  python3 pruebas.py          (también funciona con pytest, si lo tenés)

Cada prueba es una función test_* que usa assert con un mensaje que dice qué se esperaba.
Las tolerancias están justificadas en cada una: o son errores de redondeo, o son el error
estadístico de una simulación con ruido (fijado con semilla), o son una diferencia física
medida y documentada (por ejemplo, la señal QAM filtrada no es exactamente gaussiana).
"""
import itertools
import sys
import time

import numpy as np
from scipy.optimize import fsolve

import abc_modelo as m
import forma_de_onda as w


def lazo_sin_ruido(**cambios):
    """Lazo determinista: sin ruido de monitor y sin deriva."""
    base = dict(ruido_db=-np.inf, deriva_azar=0.0)
    base.update(cambios)
    return m.LazoABC(**base)


# ---------------------------------------------------------------------------
# (a) La planta contra el promedio sobre símbolos
# ---------------------------------------------------------------------------

def test_planta_exacta_para_qam_sin_filtrar():
    """Promediando |E|^2 sobre TODAS las combinaciones de niveles, la fórmula tiene que ser exacta."""
    rng = np.random.default_rng(1)
    for formato in ("qpsk", "16qam", "64qam"):
        for _ in range(5):
            exc = rng.uniform(0.1, 1.0)
            th_i, th_q = rng.uniform(-1.5, 1.5, 2)
            phi = rng.uniform(-np.pi, np.pi)
            gamma = rng.uniform(0, 0.2)
            a = np.pi / 2 * exc * m.niveles(formato)
            a_i, a_q = np.array(list(itertools.product(a, a))).T
            directo = np.mean(np.abs(w.campo_iq(a_i, a_q, th_i, th_q, phi, gamma, 0.7 * gamma)) ** 2)
            c1, c2 = m.estadistica(formato, exc)
            formula = m.potencia(th_i, th_q, phi, c1, c2, gamma, 0.7 * gamma)
            assert abs(directo - formula) < 1e-12, (
                f"{formato}: promedio sobre símbolos {directo:.15f} y planta {formula:.15f} difieren")


def test_planta_contra_montecarlo_gaussiano():
    """Señal «Nyquist»: muestras gaussianas al azar; tolerancia de 5 errores estándar."""
    rng = np.random.default_rng(2)
    n = 400_000
    for exc, th_i, th_q, phi, gamma in ((0.6, 0.3, -0.2, 1.2, 0.05), (0.9, -0.8, 1.1, 2.5, 0.0),
                                        (0.3, 0.05, 0.02, np.pi / 2 + 0.1, 0.1)):
        s = np.pi / 2 * exc / m.PICO_A_RMS
        a_i, a_q = s * rng.standard_normal(n), s * rng.standard_normal(n)
        p = np.abs(w.campo_iq(a_i, a_q, th_i, th_q, phi, gamma, gamma)) ** 2
        c1, c2 = m.estadistica("nyquist", exc)
        formula = m.potencia(th_i, th_q, phi, c1, c2, gamma, gamma)
        error_estandar = p.std() / np.sqrt(n)
        assert abs(p.mean() - formula) < 5 * error_estandar, (
            f"gaussiana exc {exc}: Monte Carlo {p.mean():.6f} ± {error_estandar:.1e}, planta {formula:.6f}")


def test_planta_y_portadora_contra_forma_de_onda():
    """16QAM con RRC 0,1: con los C1, C2 medidos, la planta y calidad() reproducen la forma de onda."""
    x = w.senal_rrc("16qam", 2**17, 4, 0.1, semilla=11)
    a_i, a_q = w.escalar(x, 0.6, pico_sobre_sigma=2.7)
    c1, c2 = w.medir_c1_c2(a_i, a_q)
    for th_i, th_q, eps, gamma in ((0.02, -0.03, 0.05, 0.0), (0.3, 0.2, 0.4, 0.056), (0.0, 0.0, 0.0, 0.056)):
        phi = np.pi / 2 + eps
        campo = w.campo_iq(a_i, a_q, th_i, th_q, phi, gamma, gamma)
        p = np.mean(np.abs(campo) ** 2)
        formula = m.potencia(th_i, th_q, phi, c1, c2, gamma, gamma)
        # Lo único que la fórmula supone y la forma de onda no cumple exactamente es que el promedio
        # de sin(2a) y la correlación entre I y Q sean cero; en 2^17 símbolos quedan ~1e-3 relativos.
        assert abs(p / formula - 1) < 3e-3, f"potencia: forma de onda {p:.6f}, planta {formula:.6f}"
        medida = w.portadora_db(campo)
        predicha = m.calidad(th_i, th_q, phi, c1, c2, gamma, gamma)["portadora_db"]
        if predicha > -40:      # por debajo, la portadora medida es ruido de estimación
            assert abs(medida - predicha) < 0.3, f"portadora: forma de onda {medida:.2f} dB, calidad() {predicha:.2f} dB"


# ---------------------------------------------------------------------------
# (b) Las líneas del monitor contra las fórmulas analíticas
# ---------------------------------------------------------------------------

def test_componentes_del_monitor():
    """Lock-in del modelo (muestras + correlación) contra componentes() y las derivadas del cap. 18."""
    lazo = lazo_sin_ruido(lazo_i=False, lazo_q=False, lazo_fase=False, formato="16qam", excursion=0.5)
    c1, c2 = lazo.estadistica_actual()
    d = m.PCT                                    # tonos de 1 %
    n = np.arange(lazo.p.muestras_ventana)
    ref_2f1 = np.cos(2 * 2 * np.pi * lazo.p.f1 / lazo.p.fs * n)
    ref_2f2 = np.cos(2 * 2 * np.pi * lazo.p.f2 / lazo.p.fs * n)
    for err_i, err_q, err_f in ((10, -5, 20), (-30, 40, -60), (2, 1, 5), (80, -20, 150)):
        lazo.reiniciar()
        lazo.situar(err_i, err_q, err_f)
        th_i, th_q, phi = lazo.paso()
        comp = m.componentes(th_i, th_q, phi, c1, c2, d, d)
        medido = {"f1": lazo.senal_error[0], "f2": lazo.senal_error[1], "batido": lazo.senal_error[2] / 2,
                  "dosf1": 2 * np.mean(lazo.muestras * ref_2f1), "dosf2": 2 * np.mean(lazo.muestras * ref_2f2)}
        escala = 0.25 * d                         # tamaño típico de una línea de primer orden
        for clave in medido:
            # las fórmulas son de primer orden en cada dither: el resto es O(d^2) relativo (~2e-4)
            tolerancia = 1e-3 * (escala if clave in ("f1", "f2") else escala * d)
            assert abs(medido[clave] - comp[clave]) < tolerancia, (
                f"línea {clave} en ({err_i}, {err_q}, {err_f}): lock-in {medido[clave]:.4e}, fórmula {comp[clave]:.4e}")
        # las mismas líneas como derivadas de la planta (diferencias centradas)
        h = 1e-5
        dp_di = (m.potencia(th_i + h, th_q, phi, c1, c2) - m.potencia(th_i - h, th_q, phi, c1, c2)) / (2 * h)
        cruzada = (m.potencia(th_i + h, th_q + h, phi, c1, c2) - m.potencia(th_i + h, th_q - h, phi, c1, c2)
                   - m.potencia(th_i - h, th_q + h, phi, c1, c2) + m.potencia(th_i - h, th_q - h, phi, c1, c2)) / (4 * h * h)
        assert abs(comp["f1"] - d * dp_di) < 1e-9, "f1 tiene que ser d_I · dP/dth_I"
        assert abs(2 * comp["batido"] - d * d * cruzada) < 1e-8, "el lock-in de fase tiene que dar d_I d_Q d2P/dth_I dth_Q"


# ---------------------------------------------------------------------------
# (c) Adquisición sin ruido
# ---------------------------------------------------------------------------

def test_adquisicion_sin_ruido_converge_a_cero():
    for inicio in ((20, -15, 25), (60, -45, 40), (-70, 30, -60)):
        lazo = lazo_sin_ruido()
        lazo.situar(*inicio)
        lazo.correr(2500)
        r = lazo.leer()
        assert abs(r["error_i"]) < 1e-3 and abs(r["error_q"]) < 1e-3 and abs(r["error_fase"]) < 1e-2, (
            f"desde {inicio} quedó en {r['error_i']:.2e} %, {r['error_q']:.2e} %, {r['error_fase']:.2e}°")


# ---------------------------------------------------------------------------
# (d) Error residual por ruido: sigma_m sqrt(g/(2-g))
# ---------------------------------------------------------------------------

def test_residual_por_ruido_hijo():
    """Fase fija en 90° (lazo de fase abierto, sin deriva): dos lazos aislados, el caso de la fórmula."""
    ruido_db, g = -80.0, 0.2
    lazo = m.LazoABC(ruido_db=ruido_db, deriva_azar=0.0, lazo_fase=False, ganancia_i=g, ganancia_q=g, semilla=5)
    h = lazo.correr(6000)
    simulado = np.sqrt(0.5 * (np.var(h["error_i"][200:]) + np.var(h["error_q"][200:])))
    c1, c2 = lazo.estadistica_actual()
    formula = m.residual_por_ruido(m.error_medicion_hijo(ruido_db, lazo.T, 1.0, c2), g) / m.PCT
    # error estadístico del desvío estimado: ~1,5 % (unas 2500 muestras independientes)
    assert abs(simulado / formula - 1) < 0.08, f"hijo: simulación {simulado:.4f} %, fórmula {formula:.4f} %"


def test_residual_por_ruido_fase():
    ruido_db, g = -95.0, 0.1
    lazo = m.LazoABC(ruido_db=ruido_db, deriva_azar=0.0, ganancia_fase=g, semilla=6)
    h = lazo.correr(8000)
    simulado = h["error_fase"][200:].std()
    c1, c2 = lazo.estadistica_actual()
    formula = np.degrees(m.residual_por_ruido(m.error_medicion_fase(ruido_db, lazo.T, 1.0, 1.0, c1, c2), g))
    # error estadístico ~2,5 % (unas 800 muestras independientes)
    assert abs(simulado / formula - 1) < 0.10, f"fase: simulación {simulado:.3f}°, fórmula {formula:.3f}°"


def test_tabla_del_capitulo_20():
    """Los números de la tabla del cap. 20 (-90 dB/Hz, 16 ms, tonos 1 %, Nyquist 0,6)."""
    c1, c2 = m.estadistica("nyquist", 0.6)
    T = 1024 / 64000
    sm_hijo = m.error_medicion_hijo(-90, T, 1.0, c2) / m.PCT
    sm_fase = np.degrees(m.error_medicion_fase(-90, T, 1.0, 1.0, c1, c2))
    assert round(sm_hijo, 2) == 0.14, f"error de una medición del hijo: {sm_hijo:.3f} % (tabla: 0,14 %)"
    assert round(sm_fase) == 10, f"error de una medición de fase: {sm_fase:.2f}° (tabla: 10°)"
    assert round(m.residual_por_ruido(sm_hijo, 0.05), 2) == 0.02, "residual del hijo (tabla: 0,02 %)"
    assert round(m.residual_por_ruido(sm_fase, 0.02)) == 1, "residual de la fase (tabla: 1°)"
    assert round(m.ancho_de_banda_lazo(0.05, T), 1) == 0.5 and round(m.ancho_de_banda_lazo(0.02, T), 1) == 0.2


# ---------------------------------------------------------------------------
# (e) Rampa: error = r T / g
# ---------------------------------------------------------------------------

def test_error_de_rampa():
    r, g, g_fase = 1.0, 0.05, 0.02
    lazo = lazo_sin_ruido(deriva_rampa=r, ganancia_i=g, ganancia_q=g, ganancia_fase=g_fase)
    h = lazo.correr(1500)
    esperado = m.error_por_rampa(r, lazo.T, g)
    esperado_fase = m.error_por_rampa(r, lazo.T, g_fase)
    # Los hijos quedan ~1,5 % por debajo: el error de fase (0,8°) acopla a cada hijo con el otro
    # (matriz del cap. 20), y la pendiente efectiva sube en (C1²/C2)·sin(eps).
    assert abs(h["error_i"][-1] / esperado - 1) < 0.025, f"I: {h['error_i'][-1]:.4f} %, r T/g = {esperado:.4f} %"
    assert abs(h["error_q"][-1] / -esperado - 1) < 0.025, f"Q: {h['error_q'][-1]:.4f} %, -r T/g = {-esperado:.4f} %"
    assert abs(h["error_fase"][-1] / esperado_fase - 1) < 0.005, (
        f"fase: {h['error_fase'][-1]:.4f}°, r T/g = {esperado_fase:.4f}°")


# ---------------------------------------------------------------------------
# (f) Inversión de signo con QPSK
# ---------------------------------------------------------------------------

def test_inversion_de_signo_qpsk():
    lazo = m.LazoABC(formato="qpsk", excursion=0.3, ruido_db=-90.0, deriva_azar=0.1)
    lazo.correr(125)
    assert m.estadistica("qpsk", 0.8)[1] < 0, "con QPSK a 0,8 Vpi C2 tiene que ser negativo"
    lazo.p.excursion = 0.8                       # sin recalibrar
    lazo.correr(625)
    r = lazo.leer()
    assert abs(abs(r["error_i"]) - 100) < 2 and abs(abs(r["error_q"]) - 100) < 2, (
        f"sin recalibrar los hijos tienen que huir al pico (±100 %): quedaron en {r['error_i']:.1f}, {r['error_q']:.1f}")
    lazo.calibrar()
    lazo.correr(625)
    r = lazo.leer()
    for nombre in ("error_i", "error_q"):
        distancia = abs(r[nombre] - 200 * np.round(r[nombre] / 200))
        assert distancia < 1, f"recalibrado, {nombre} tiene que volver a un nulo (k·200 %): quedó en {r[nombre]:.1f}"


# ---------------------------------------------------------------------------
# (g) Enganche en el nulo vecino
# ---------------------------------------------------------------------------

def test_nulo_vecino_con_fase_en_menos_90():
    lazo = lazo_sin_ruido()
    lazo.situar(150, 10, 0)
    lazo.correr(3000)
    r = lazo.leer()
    fase_envuelta = (r["error_fase"] + 180) % 360 - 180
    assert abs(r["error_i"] - 200) < 0.01, f"I tiene que ir al nulo vecino (200 %): {r['error_i']:.3f}"
    assert abs(r["error_q"]) < 0.01, f"Q tiene que quedar en su nulo: {r['error_q']:.3f}"
    assert abs(abs(fase_envuelta) - 180) < 0.1, f"la fase tiene que ir a -90° (error ±180°): {r['error_fase']:.2f}°"
    assert r["portadora_db"] < -60, f"es un punto válido: portadora {r['portadora_db']:.1f} dB"
    # y la constelación es la correcta girada 180°: E = -E_ideal
    a = np.pi / 2 * 0.6 * np.array([0.7, -0.3])
    th_i, th_q, phi = lazo.verdad()
    ideal = w.campo_iq(a[0], a[1])
    real = w.campo_iq(a[0], a[1], th_i, th_q, phi)
    assert abs(real + ideal) < 1e-6, "la constelación tiene que ser la ideal girada 180°"


# ---------------------------------------------------------------------------
# (h) Extinción finita: theta ≈ gamma C1²/C2
# ---------------------------------------------------------------------------

def test_extincion_finita():
    gamma = m.gamma_de_extincion(25.0)
    for formato, exc, portadora_sitio in (("nyquist", 0.6, -34), ("16qam", 0.5, -25)):
        lazo = lazo_sin_ruido(formato=formato, excursion=exc, extincion_db=25.0)
        lazo.correr(2500)
        th_i, th_q, phi = lazo.verdad()
        c1, c2 = lazo.estadistica_actual()

        # equilibrio exacto: dP/dth_I = dP/dth_Q = 0 y d2P/dth_I dth_Q = 0 (lo que anulan los tres lock-in)
        def ecuaciones(x, h=1e-4):          # h más chico ensucia la derivada segunda
            def P(a, b, c):
                return m.potencia(a, b, c, c1, c2, gamma, gamma)
            ti, tq, ph = x
            return [(P(ti + h, tq, ph) - P(ti - h, tq, ph)) / (2 * h),
                    (P(ti, tq + h, ph) - P(ti, tq - h, ph)) / (2 * h),
                    (P(ti + h, tq + h, ph) - P(ti + h, tq - h, ph) - P(ti - h, tq + h, ph)
                     + P(ti - h, tq - h, ph)) / (4 * h * h)]
        exacto = fsolve(ecuaciones, [th_i, th_q, phi], xtol=1e-10)
        assert np.max(np.abs(np.array([th_i, th_q]) - exacto[:2])) / m.PCT < 0.01, (
            f"{formato}: el lazo quedó en {th_i / m.PCT:.3f} %, {th_q / m.PCT:.3f} %; "
            f"el equilibrio exacto es {exacto[0] / m.PCT:.3f} %, {exacto[1] / m.PCT:.3f} %")
        aprox = gamma * c1**2 / c2
        # la fórmula gamma C1²/C2 es de primer orden en gamma: medido, difiere 0,6 % (Nyquist) y 0,9 % (16QAM)
        assert abs(th_i / aprox - 1) < 0.02 and abs(-th_q / aprox - 1) < 0.02, (
            f"{formato}: el lazo quedó en ±{th_i / m.PCT:.3f} %, gamma C1²/C2 = {aprox / m.PCT:.3f} %")
        portadora = lazo.leer()["portadora_db"]
        assert abs(portadora - portadora_sitio) < 1, (
            f"{formato}: portadora {portadora:.1f} dB; el cap. 18 dice {portadora_sitio} dB")


# ---------------------------------------------------------------------------
# (i) C1 y C2: aproximación gaussiana contra la forma de onda
# ---------------------------------------------------------------------------

def test_c1_c2_gaussiana_contra_forma_de_onda():
    """16QAM y 64QAM con RRC 0,1 y pico = 2,7 sigma (la convención de abc.js).

    Diferencias medidas (2^18 símbolos): 16QAM |dC1| <= 0,003 y dC2 = -0,0006 / -0,008 / -0,034 con
    excursión 0,3 / 0,6 / 0,9; 64QAM casi igual. La señal filtrada es algo «subgaussiana» (colas más
    cortas: su máximo en 2^18 símbolos es 2,95 sigma), así que la gaussiana sobrestima C2, y más
    cuanto mayor la excursión. Las tolerancias son esas diferencias con un margen de ~30 %.
    """
    tolerancia_c2 = {0.3: 0.002, 0.6: 0.012, 0.9: 0.045}
    for formato in ("16qam", "64qam"):
        x = w.senal_rrc(formato, 2**17, 4, 0.1, semilla=5)
        for exc, tol in tolerancia_c2.items():
            c1g, c2g = m.estadistica("nyquist", exc)
            c1w, c2w = w.medir_c1_c2(*w.escalar(x, exc, pico_sobre_sigma=m.PICO_A_RMS))
            assert abs(c1w - c1g) < 0.004, f"{formato} exc {exc}: C1 forma de onda {c1w:.4f}, gaussiana {c1g:.4f}"
            assert abs(c2w - c2g) < tol, f"{formato} exc {exc}: C2 forma de onda {c2w:.4f}, gaussiana {c2g:.4f}"


def test_ruido_de_datos_limite_lineal():
    """Con excursión chica, S_P(0)/<P>^2 = kappa/Rs con kappa = 2 Var(|a|²)/(E|a|²)² (cap. 21).

    Gaussiana compleja: kappa = 2 (0 dB respecto de 2/Rs); 16QAM: 0,64 (-4,9 dB). Error estándar ~0,2 dB.
    """
    for formato in ("gauss", "16qam"):
        r = w.fluctuacion_en_reposo(formato, 0.05, n_simbolos=2**20, muestras_por_simbolo=2, semilla=1)
        esperado = 10 * np.log10(w.kurtosis_simbolos(formato))
        assert abs(r["db"] - esperado) < 0.6, f"{formato}: {r['db']:+.2f} dB respecto de 2/Rs, esperado {esperado:+.2f} dB"


# ---------------------------------------------------------------------------
# (k) Actuador lento: se mueve durante la ventana (cap. 20, «Retardos»)
# ---------------------------------------------------------------------------

def sobrepico_de_un_escalon(ganancia, tau, pasos):
    """Lazo I solo, sin ruido: escalón de 1 % y sobrepico (fracción del escalón)."""
    lazo = lazo_sin_ruido(lazo_q=False, lazo_fase=False, ganancia_i=ganancia, tau_actuador=tau)
    lazo.situar(1, 0, 0)
    error = lazo.correr(pasos)["error_i"]
    return max(0.0, -error.min()), error


def test_actuador_lento():
    """Ganancia que da 5 % de sobrepico, medida con abc.js: 0,339 con tau = T y 0,040 con tau = 200 ms.

    La segunda es la regla del capítulo 20, T/(2 tau) = 0,04. Tolerancia: medio punto de sobrepico.
    """
    T = 1024 / 64000
    for tau, ganancia, pasos in ((T, 0.339, 200), (0.2, 0.040, 600)):
        sobrepico, _ = sobrepico_de_un_escalon(ganancia, tau, pasos)
        assert abs(sobrepico - 0.05) < 0.005, (
            f"tau = {tau * 1000:.0f} ms, g = {ganancia}: sobrepico {sobrepico:.1%}, esperado 5 %")
    assert abs(0.040 - T / (2 * 0.2)) < 1e-3, "T/(2 tau) con tau = 200 ms"
    # límite de estabilidad con tau = T: cerca de 2,4 (y no de 2, como con el actuador instantáneo)
    _, estable = sobrepico_de_un_escalon(2.30, T, 1500)
    _, inestable = sobrepico_de_un_escalon(2.46, T, 1500)
    assert np.abs(estable[-200:]).max() < 0.01, "con tau = T y g = 2,30 el lazo tiene que ser estable"
    assert np.abs(inestable[-200:]).max() > 1, "con tau = T y g = 2,46 el lazo tiene que oscilar sin amortiguarse"


# ---------------------------------------------------------------------------
# (j) Coincidencia numérica con js/abc.js
# ---------------------------------------------------------------------------

# Valores de referencia obtenidos con Node (v20) corriendo js/abc.js, con este programa (regenerados
# cuando el actuador lento pasó a moverse durante la ventana; el caso incluye tauAct = 0,02 s):
#
#   var ABC = require('<repositorio>/mzm/js/abc.js');
#   var s = ABC.crear({ formato: '16qam', exc: 0.5, ruidoDb: -Infinity, derivaAzar: 0,
#     derivaRampa: 0.5, erDb: 25, tauAct: 0.02, gI: 0.1, gQ: 0.08, gP: 0.03 });
#   s.situar(30, -20, 15);
#   for (var k = 1; k <= 400; k++) {
#     if (k === 120) s.golpe(5, -3, 4, 0.2);
#     s.paso();
#     if ([1, 10, 50, 100, 200, 400].indexOf(k) >= 0) { var r = s.leer();
#       console.log(JSON.stringify([k, r.t, r.errI, r.errQ, r.errP, r.portadoraDb, r.potencia, r.eI, r.eQ, r.eP])); }
#   }
#
# Columnas: paso, t, errI, errQ, errP, portadoraDb, potencia, eI, eQ, eP.
REFERENCIA_JS = [
    [1, 0.016, 30.008, -20.008, 15.008000000000001, -3.629764567674952, 0.1744791963668704,
     0.0015542914982618907, -0.0014013415320702526, -0.000022247069428582735],
    [10, 0.16000000000000003, 12.092076757281594, -8.185951187608417, 11.731963277228198, -13.8800559690514,
     0.14397106711557867, 0.0005279018896064356, -0.0003818224460679865, -0.0000181909609594364],
    [50, 0.8000000000000006, 5.211404514340845, -5.125819436383444, 3.184739003323684, -26.844247244806265,
     0.14119020590284118, -0.0000034447573776514966, 0.000007676739596977736, -0.0000056183113428514425],
    [100, 1.6000000000000012, 5.701529811112231, -5.703721770868596, 0.42616601557255945, -25.417279697405597,
     0.14111355205320017, 0.00000173328449793429, -0.0000018249739071444257, -0.0000015197869727475311],
    [200, 3.2000000000000024, 5.888810907511337, -5.907296072940162, -0.5028939524084824, -24.947331748246633,
     0.141085545026676, 0.0000037816047144771653, -0.000004749204315535266, -1.4391230533273452e-7],
    [400, 6.400000000000005, 5.869309656555945, -5.889608237944781, -0.33013134967388513, -24.963880030101397,
     0.1410909984319009, 0.000004275105427799746, -0.000005344081782133835, -4.012091575686502e-7],
]
# ABC.estad('64qam', 0.7), ABC.estad('nyquist', 0.6), ABC.calidad(...) y ABC.potencia(...) con los
# argumentos de la prueba de abajo:
REFERENCIA_JS_FUNCIONES = {
    "estad_64qam_0.7": (0.7599480364274, 0.23776412907378847),
    "estad_nyquist_0.6": (0.9408952306013497, 0.783727468456299),
    "calidad_portadora_db": -26.319863906055332,
    "calidad_potencia": 0.07518036564097294,
    "potencia": 0.08171570503090457,
}


def test_coincide_con_abc_js():
    lazo = lazo_sin_ruido(formato="16qam", excursion=0.5, deriva_rampa=0.5, extincion_db=25.0,
                          tau_actuador=0.02, ganancia_i=0.1, ganancia_q=0.08, ganancia_fase=0.03)
    lazo.situar(30, -20, 15)
    referencia = {fila[0]: fila for fila in REFERENCIA_JS}
    for k in range(1, 401):
        if k == 120:
            lazo.golpe(5, -3, 4, 0.2)
        lazo.paso()
        if k in referencia:
            r = lazo.leer()
            python = [k, r["t"], r["error_i"], r["error_q"], r["error_fase"], r["portadora_db"], r["potencia"],
                      *lazo.senal_error]
            # mismas operaciones en otro orden de redondeo: coinciden en ~1e-12 relativo
            assert np.allclose(python, referencia[k], rtol=1e-9, atol=1e-13), (
                f"paso {k}: Python {np.array(python)} y abc.js {np.array(referencia[k])} difieren")
    f = REFERENCIA_JS_FUNCIONES
    assert np.allclose(m.estadistica("64qam", 0.7), f["estad_64qam_0.7"], rtol=1e-13)
    assert np.allclose(m.estadistica("nyquist", 0.6), f["estad_nyquist_0.6"], rtol=1e-13)
    q = m.calidad(0.03, -0.02, np.pi / 2 + 0.05, 0.9, 0.7, 0.05, 0.04)
    assert np.isclose(q["portadora_db"], f["calidad_portadora_db"], rtol=1e-12)
    assert np.isclose(q["potencia"], f["calidad_potencia"], rtol=1e-12)
    assert np.isclose(m.potencia(0.3, -0.2, 1.2, 0.9, 0.7, 0.05, 0.04), f["potencia"], rtol=1e-12)


# ---------------------------------------------------------------------------

def correr_todas():
    pruebas = [(nombre, funcion) for nombre, funcion in globals().items()
               if nombre.startswith("test_") and callable(funcion)]
    fallas = 0
    inicio_total = time.time()
    for nombre, funcion in pruebas:
        inicio = time.time()
        try:
            funcion()
            estado = "bien "
        except AssertionError as error:
            estado = "FALLA"
            fallas += 1
            print(f"  {estado} {nombre}: {error}")
            continue
        print(f"  {estado} {nombre}  ({time.time() - inicio:.1f} s)")
    print(f"\n{len(pruebas) - fallas} de {len(pruebas)} pruebas bien, en {time.time() - inicio_total:.1f} s")
    return fallas


if __name__ == "__main__":
    sys.exit(1 if correr_todas() else 0)
