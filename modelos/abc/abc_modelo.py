"""Modelo promediado de un modulador IQ con control automático de bias (ABC).

Acompaña a los capítulos 18 a 22 de los apuntes sobre el Mach-Zehnder. Implementa
la misma física y los mismos números que el simulador del sitio (js/abc.js):
mismas convenciones, mismos parámetros por defecto, misma detección síncrona y
misma normalización de las ganancias. Necesita solo numpy.

Convenciones (no cambiarlas: todo el sitio las usa)
  campo de un hijo en el nulo:  sin(a + theta)
      a     = (pi/2) u/Vpi      la fase que ponen los datos (radianes)
      theta = (pi/2) dV/Vpi     el error de bias (radianes); 1 % de Vpi = pi/200 rad
  modulador IQ:  E = 1/2 [ sin(a_I + th_I) + exp(j phi) sin(a_Q + th_Q) ],  phi = 90 grados + eps
  los datos entran solo por dos promedios:  C1 = E[cos a]   y   C2 = E[cos 2a]
  potencia media en el monitor (normalizada a la potencia de entrada):
      P = 1/4 [ 1 - C2/2 (cos 2th_I + cos 2th_Q) + 2 C1^2 cos(phi) sin(th_I) sin(th_Q) ]
  extinción finita: el campo de un hijo pasa a ser sin(a + th) + j gamma cos(a + th),
      gamma = 10^(-ER/20)

Contenido
  1. estadística de los datos ........ niveles, estadistica, estadistica_gaussiana
  2. la planta (cap. 18) .............. potencia, componentes, calidad
  3. el lazo linealizado (cap. 20) .... fórmulas de ruido, rampa y deriva
  4. el lazo promediado (cap. 21) ..... ParametrosABC, LazoABC
  5. un lazo sin muestras ............. asentar_por_componentes (para mapas de enganche)

Unidades que ve el usuario: errores de los hijos en % de Vpi, de la fase en grados,
tiempos en segundos, frecuencias en hertz, ruido en dB respecto del nivel medio
del monitor en 1 Hz (dB/Hz). Por dentro todo va en radianes.
"""
from dataclasses import dataclass
from typing import Optional

import numpy as np

PCT = np.pi / 200          # radianes de theta por cada 1 % de Vpi
GRADO = np.pi / 180        # radianes por grado
PICO_A_RMS = 2.7           # señal «Nyquist»: se la trata como gaussiana con pico = 2,7 sigma

FORMATOS = ("qpsk", "16qam", "64qam", "nyquist")


# ---------------------------------------------------------------------------
# 1. Estadística de los datos
# ---------------------------------------------------------------------------

def niveles(formato):
    """Niveles de un hijo para una QAM cuadrada sin filtrar, normalizados a pico 1.

    qpsk -> [-1, 1];  16qam -> [-1, -1/3, 1/3, 1];  64qam -> 8 niveles.
    """
    cantidad = {"qpsk": 2, "16qam": 4, "64qam": 8}[formato]
    indices = np.arange(cantidad)
    return (2 * indices - (cantidad - 1)) / (cantidad - 1)


def estadistica_gaussiana(sigma_vpi):
    """C1 y C2 de una señal gaussiana de valor eficaz sigma_vpi (en fracciones de Vpi)."""
    s = np.pi / 2 * sigma_vpi                 # desvío de a, en radianes
    return np.exp(-s**2 / 2), np.exp(-2 * s**2)


def estadistica(formato, excursion):
    """C1 = E[cos a] y C2 = E[cos 2a] de los datos de un hijo.

    formato:   'qpsk', '16qam', '64qam' (símbolos sin filtrar, niveles equiprobables)
               o 'nyquist' (gaussiana con pico = PICO_A_RMS veces el valor eficaz)
    excursion: valor de pico de la señal de un hijo, en fracciones de Vpi
               (1 = excursión completa, de pico a pico de la curva de campo)
    """
    if formato == "nyquist":
        return estadistica_gaussiana(excursion / PICO_A_RMS)
    a = np.pi / 2 * excursion * niveles(formato)
    return float(np.mean(np.cos(a))), float(np.mean(np.cos(2 * a)))


# ---------------------------------------------------------------------------
# 2. La planta: potencia media en el monitor (capítulo 18)
# ---------------------------------------------------------------------------

def gamma_de_extincion(extincion_db):
    """Amplitud de la fuga en cuadratura de un hijo: gamma = 10^(-ER/20). 0 o inf -> 0 (ideal)."""
    if extincion_db > 0 and np.isfinite(extincion_db):
        return 10 ** (-extincion_db / 20)
    return 0.0


def potencia(theta_i, theta_q, phi, c1, c2, gamma_i=0.0, gamma_q=0.0):
    """Potencia media en el monitor, normalizada a la potencia de entrada (adimensional).

    theta_i, theta_q: errores de bias de los hijos (rad);  phi: fase del padre (rad, 90° = ideal);
    gamma_i, gamma_q: fuga en cuadratura por extinción finita (0 = ideal).
    Acepta arrays de numpy (se evalúa elemento a elemento).
    """
    s_i, c_i = np.sin(theta_i), np.cos(theta_i)
    s_q, c_q = np.sin(theta_q), np.cos(theta_q)
    k_i = c2 * np.cos(2 * theta_i)                       # C2 cos 2th
    k_q = c2 * np.cos(2 * theta_q)
    hijos = (0.5 * (1 - k_i) + 0.5 * gamma_i**2 * (1 + k_i)
             + 0.5 * (1 - k_q) + 0.5 * gamma_q**2 * (1 + k_q))
    cruzado = 2 * c1**2 * ((s_i * s_q + gamma_i * gamma_q * c_i * c_q) * np.cos(phi)
                           + (gamma_i * c_i * s_q - gamma_q * s_i * c_q) * np.sin(phi))
    return 0.25 * (hijos + cruzado)


def componentes(theta_i, theta_q, phi, c1, c2, d_i, d_q):
    """Amplitudes de las líneas del monitor con dithers d_i sin(w1 t) y d_q sin(w2 t) (d en rad).

    Primer orden en cada dither, extinción ideal. Devuelve un diccionario:
      f1, f2   amplitud de las componentes en sin(w1 t) y sin(w2 t)
      dosf1/2  coeficiente de cos(2 w1 t) y cos(2 w2 t)
      batido   coeficiente de cos((w1-w2) t); el de cos((w1+w2) t) es igual y de signo opuesto
    """
    k = 2 * np.cos(phi) * c1**2
    s_i, c_i = np.sin(theta_i), np.cos(theta_i)
    s_q, c_q = np.sin(theta_q), np.cos(theta_q)
    return {
        "f1": 0.25 * d_i * (c2 * np.sin(2 * theta_i) + k * c_i * s_q),
        "f2": 0.25 * d_q * (c2 * np.sin(2 * theta_q) + k * s_i * c_q),
        "dosf1": -0.125 * d_i**2 * (c2 * np.cos(2 * theta_i) - 0.5 * k * s_i * s_q),
        "dosf2": -0.125 * d_q**2 * (c2 * np.cos(2 * theta_q) - 0.5 * k * s_i * s_q),
        "batido": 0.125 * d_i * d_q * k * c_i * c_q,
    }


def calidad(theta_i, theta_q, phi, c1, c2, gamma_i=0.0, gamma_q=0.0):
    """Calidad de la señal transmitida.

    Devuelve un diccionario:
      portadora_db      potencia del campo medio sobre la potencia de la señal (dB)
      cuadratura_grados error de cuadratura eps = phi - 90° (grados)
      potencia          potencia media total (la de la planta)
    El campo medio es 1/2 C1 [ (s_I + j g_I c_I) + exp(j phi) (s_Q + j g_Q c_Q) ].
    """
    s_i, c_i = np.sin(theta_i), np.cos(theta_i)
    s_q, c_q = np.sin(theta_q), np.cos(theta_q)
    cp, sp = np.cos(phi), np.sin(phi)
    real = s_i + cp * s_q - sp * gamma_q * c_q
    imag = gamma_i * c_i + sp * s_q + cp * gamma_q * c_q
    portadora = 0.25 * c1**2 * (real**2 + imag**2)
    total = potencia(theta_i, theta_q, phi, c1, c2, gamma_i, gamma_q)
    senal = np.maximum(total - portadora, 1e-30)
    with np.errstate(divide="ignore"):
        portadora_db = 10 * np.log10(portadora / senal)
    return {
        "portadora_db": portadora_db,
        "cuadratura_grados": (phi - np.pi / 2) / GRADO,
        "potencia": total,
    }


# ---------------------------------------------------------------------------
# 3. El lazo linealizado (capítulo 20): las fórmulas, sin simular nada
# ---------------------------------------------------------------------------

def nivel_monitor(c2):
    """Potencia media del monitor en el punto de trabajo: P0 = (1 - C2)/4."""
    return 0.25 * (1 - c2)


def ancho_de_banda_lazo(ganancia, t_ventana):
    """Ancho de banda de un integrador a pasos (Hz): g / (2 pi T)."""
    return ganancia / (2 * np.pi * t_ventana)


def error_medicion_hijo(ruido_db, t_ventana, tono_pct, c2):
    """Error de UNA medición del detector de un hijo (rad): sigma_m = n0/sqrt(T) / (C2 d / 2).

    n0 = P0 10^(ruido/20) es la densidad de amplitud del ruido del monitor (unilateral, 1/sqrt(Hz)).
    """
    n0 = nivel_monitor(c2) * 10 ** (ruido_db / 20)
    return n0 / np.sqrt(t_ventana) / (0.5 * c2 * tono_pct * PCT)


def error_medicion_fase(ruido_db, t_ventana, tono_i_pct, tono_q_pct, c1, c2):
    """Error de UNA medición del detector de fase (rad).

    sigma_m = sqrt(2) n0/sqrt(T) / (C1^2 d_I d_Q / 2). El sqrt(2) aparece porque la referencia
    del batido, sin(w1 t) sin(w2 t), tiene la mitad de potencia que la de un tono.
    """
    n0 = nivel_monitor(c2) * 10 ** (ruido_db / 20)
    pendiente = 0.5 * c1**2 * (tono_i_pct * PCT) * (tono_q_pct * PCT)
    return np.sqrt(2) * n0 / np.sqrt(t_ventana) / pendiente


def residual_por_ruido(sigma_medicion, ganancia):
    """Ruido que el integrador deja pasar al bias: sigma_m sqrt(g/(2-g)) (mismas unidades que sigma_m)."""
    return sigma_medicion * np.sqrt(ganancia / (2 - ganancia))


def error_por_rampa(rampa, t_ventana, ganancia):
    """Error de seguimiento ante una rampa de pendiente r (unidades/s): r T / g."""
    return rampa * t_ventana / ganancia


def error_por_camino_aleatorio(intensidad, t_ventana, ganancia):
    """Error eficaz ante un camino aleatorio de intensidad D (unidades/sqrt(s)): D sqrt(T/(g(2-g)))."""
    return intensidad * np.sqrt(t_ventana / (ganancia * (2 - ganancia)))


# ---------------------------------------------------------------------------
# 4. El lazo promediado (capítulo 21): el simulador
# ---------------------------------------------------------------------------

@dataclass
class ParametrosABC:
    """Parámetros del lazo. Los valores por defecto son los de ABC.crear() en js/abc.js.

    Todos se pueden cambiar entre pasos, salvo fs, muestras_ventana, f1 y f2.
    Los índices [I, Q, fase] se usan en todo el modelo en ese orden.
    """
    fs: float = 64000.0            # muestreo del monitor (Hz)
    muestras_ventana: int = 1024   # muestras por ventana del lock-in (T = 16 ms)
    f1: float = 3000.0             # tono del hijo I (Hz)
    f2: float = 5000.0             # tono del hijo Q (Hz)
    formato: str = "nyquist"       # datos: 'qpsk', '16qam', '64qam', 'nyquist'
    excursion: float = 0.6         # pico de la señal de cada hijo (fracción de Vpi)
    tono_i: float = 1.0            # amplitud del dither de I (% de Vpi)
    tono_q: float = 1.0            # amplitud del dither de Q (% de Vpi)
    ruido_db: float = -105.0       # ruido del monitor (dB respecto de P0, en 1 Hz)
    adc_bits: int = 0              # bits del conversor del monitor (0 = ideal)
    adc_escala: float = 2.0        # fondo de escala del conversor, en veces P0
    ganancia_i: float = 0.05       # fracción del error medido que se corrige por paso
    ganancia_q: float = 0.05
    ganancia_fase: float = 0.02
    lazo_i: bool = True            # lazo cerrado (True) o abierto (False)
    lazo_q: bool = True
    lazo_fase: bool = True
    signo_i: int = 1               # +1 normal, -1 realimentación invertida
    signo_q: int = 1
    signo_fase: int = 1
    deriva_azar: float = 0.05      # camino aleatorio: % de Vpi/sqrt(s) (fase: grados/sqrt(s))
    deriva_azar_fase: Optional[float] = None  # camino aleatorio propio de la fase (grados/sqrt(s));
                                   # None = el mismo número que deriva_azar, como en abc.js
    deriva_rampa: float = 0.0      # rampa: % de Vpi/s (fase: grados/s), con signos +, -, +
    extincion_db: float = 0.0      # extinción de los dos hijos (dB); 0 o inf = ideal
    tau_actuador: float = 0.0      # constante de tiempo del actuador (s); 0 = instantáneo
    paso_dac: float = 0.0          # paso del conversor del actuador (% de Vpi; en la fase, el
                                   # mismo paso en radianes: 1 % = 0,9 grados); 0 = ideal
    semilla: int = 1               # semilla del generador de números aleatorios


class LazoABC:
    """Tres lazos de bias (hijo I, hijo Q, fase del padre) sobre un monitor de potencia media.

    Equivale a ABC.crear() de js/abc.js. Un paso es una ventana del lock-in: N muestras a fs.
    En cada paso: (1) avanza la deriva; (2) se generan las N muestras del monitor con los
    dithers y el ruido, mientras los actuadores siguen moviéndose hacia la orden; (3) el conversor las cuantiza;
    (4) tres correlaciones dan las tres señales de error; (5) tres integradores corrigen.

    La calibración (qué pendiente cree el controlador que tiene cada detector) se fija con
    calibrar(): si después cambia la excursión y no se recalibra, cambia la ganancia real.
    """

    def __init__(self, parametros=None, **cambios):
        self.p = parametros if parametros is not None else ParametrosABC()
        for nombre, valor in cambios.items():
            if not hasattr(self.p, nombre):
                raise AttributeError(f"ParametrosABC no tiene el parámetro {nombre!r}")
            setattr(self.p, nombre, valor)
        n = self.p.muestras_ventana
        self.T = n / self.p.fs                                   # duración de una ventana (s)
        indice = np.arange(n)
        w1 = 2 * np.pi * self.p.f1 / self.p.fs
        w2 = 2 * np.pi * self.p.f2 / self.p.fs
        self.ref_i = np.sin(w1 * indice)                         # referencias del lock-in
        self.ref_q = np.sin(w2 * indice)
        self.ref_fase = 0.5 * (np.cos((w1 - w2) * indice) - np.cos((w1 + w2) * indice))  # = ref_i ref_q
        self.reiniciar()

    # --- estado ---------------------------------------------------------------
    def reiniciar(self, semilla=None):
        """Vuelve a t = 0, con todo en cero, y recalibra."""
        if semilla is not None:
            self.p.semilla = semilla
        self.rng = np.random.default_rng(self.p.semilla)
        self.t = 0.0
        self.orden = np.zeros(3)       # lo que pide el controlador [I, Q, fase] (rad)
        self.actuador = np.zeros(3)    # posición real de los actuadores (rad)
        self.deriva = np.zeros(3)      # lo que se corrió solo (rad)
        self.golpes = []               # eventos: {'amp': array(3) rad, 'tau': s, 't0': s}
        self.senal_error = np.zeros(3) # última salida de los tres lock-in
        self.muestras = np.zeros(self.p.muestras_ventana)
        self.calibrar()

    def estadistica_actual(self):
        """C1 y C2 de los datos que pasan ahora por el modulador."""
        return estadistica(self.p.formato, self.p.excursion)

    def gamma(self):
        return gamma_de_extincion(self.p.extincion_db)

    def calibrar(self):
        """Pendientes que el controlador supone para sus tres detectores, con los datos actuales.

        pendiente_i = C2 d_I / 2, pendiente_q = C2 d_Q / 2, pendiente_fase = -C1^2 d_I d_Q / 4,
        p0 = (1 - C2)/4 (nivel medio del monitor, que sirve de referencia al ruido y al conversor).
        """
        c1, c2 = self.estadistica_actual()
        d_i, d_q = self.p.tono_i * PCT, self.p.tono_q * PCT
        self.cal = {
            "c1": c1, "c2": c2, "formato": self.p.formato, "excursion": self.p.excursion,
            "pendiente_i": 0.5 * d_i * c2,
            "pendiente_q": 0.5 * d_q * c2,
            "pendiente_fase": -0.25 * d_i * d_q * c1**2,
            "p0": 0.25 * (1 - c2),
        }
        return self.cal

    def golpe_actual(self):
        """Suma de los eventos vigentes [I, Q, fase] (rad). Los que ya decayeron se borran."""
        total = np.zeros(3)
        vigentes = []
        for golpe in self.golpes:
            if golpe["tau"] > 0:
                factor = np.exp(-(self.t - golpe["t0"]) / golpe["tau"])
                if factor < 1e-4:
                    continue
            else:
                factor = 1.0
            total += golpe["amp"] * factor
            vigentes.append(golpe)
        self.golpes = vigentes
        return total

    def verdad(self):
        """Errores verdaderos ahora: theta_I, theta_Q (rad) y phi (rad)."""
        error = self.actuador + self.deriva + self.golpe_actual()
        return error[0], error[1], np.pi / 2 + error[2]

    # --- un paso ----------------------------------------------------------------
    def paso(self):
        """Avanza una ventana T. Devuelve (theta_I, theta_Q, phi) al empezar la ventana (rad)."""
        p, T = self.p, self.T
        c1, c2 = self.estadistica_actual()

        # 1. deriva: rampa (signos +, -, +) y camino aleatorio
        rampa = p.deriva_rampa * T * np.array([PCT, -PCT, GRADO])
        azar_fase = p.deriva_azar if p.deriva_azar_fase is None else p.deriva_azar_fase
        intensidad = np.array([p.deriva_azar * PCT, p.deriva_azar * PCT, azar_fase * GRADO])
        azar = intensidad * np.sqrt(T) * self.rng.standard_normal(3)
        self.deriva += rampa + azar

        # actuadores: cada uno va hacia la orden (cuantizada por el DAC) como un pasabajos de
        # primer orden, y se sigue moviendo DURANTE la ventana: la medición promedia una
        # corrección a medio hacer. Lo que falta recorrer (resto) se multiplica por
        # k = exp(-1/(fs tau)) en cada muestra, antes de usarla.
        q = p.paso_dac * PCT
        orden_dac = np.floor(self.orden / q + 0.5) * q if q > 0 else self.orden   # redondeo como JS
        n = self.p.muestras_ventana
        if p.tau_actuador > 0:
            k = np.exp(-1.0 / (p.fs * p.tau_actuador))
            resto_inicial = self.actuador - orden_dac                 # [I, Q, fase] (rad)
            decaimiento = k ** np.arange(1, n + 1)                    # k, k^2, ..., k^N
        else:
            resto_inicial = np.zeros(3)                               # actuador instantáneo
            decaimiento = np.zeros(n)
        resto = np.outer(resto_inicial, decaimiento)                  # 3 x N: resto en cada muestra

        # 2. muestras del monitor durante la ventana, con los dithers puestos
        base = orden_dac + self.deriva + self.golpe_actual()          # todo menos el resto
        theta_i, theta_q, phi = base + resto_inicial + np.array([0, 0, np.pi / 2])   # al empezar
        d_i, d_q, g = p.tono_i * PCT, p.tono_q * PCT, self.gamma()
        referencia = self.cal["p0"] if self.cal["p0"] > 1e-6 else 0.05
        sigma = referencia * 10 ** (p.ruido_db / 20) * np.sqrt(p.fs / 2)    # ruido por muestra
        m = potencia(base[0] + resto[0] + d_i * self.ref_i, base[1] + resto[1] + d_q * self.ref_q,
                     np.pi / 2 + base[2] + resto[2], c1, c2, g, g)
        self.actuador = orden_dac + resto[:, -1]                     # posición al terminar la ventana
        if sigma > 0:
            m = m + sigma * self.rng.standard_normal(m.size)
        else:
            self.rng.standard_normal(m.size)      # consume igual los números: misma secuencia

        # 3. conversor A/D
        if p.adc_bits > 0:
            lsb = p.adc_escala * referencia / 2**p.adc_bits
            m = np.floor(m / lsb + 0.5) * lsb
        self.muestras = m

        # 4. detección síncrona: tres correlaciones
        n = m.size
        e_i = 2 * np.dot(m, self.ref_i) / n        # amplitud de la línea en sin(w1 t)
        e_q = 2 * np.dot(m, self.ref_q) / n
        e_fase = 4 * np.dot(m, self.ref_fase) / n  # coeficiente de sin(w1 t) sin(w2 t) = d_I d_Q d2P/dth_I dth_Q
        self.senal_error = np.array([e_i, e_q, e_fase])

        # 5. integradores, normalizados por la pendiente calibrada
        cal = self.cal
        if p.lazo_i and abs(cal["pendiente_i"]) > 1e-12:
            self.orden[0] -= p.signo_i * p.ganancia_i * e_i / cal["pendiente_i"]
        if p.lazo_q and abs(cal["pendiente_q"]) > 1e-12:
            self.orden[1] -= p.signo_q * p.ganancia_q * e_q / cal["pendiente_q"]
        if p.lazo_fase and abs(cal["pendiente_fase"]) > 1e-12:
            self.orden[2] -= p.signo_fase * p.ganancia_fase * e_fase / (2 * cal["pendiente_fase"])

        self.t += T
        return theta_i, theta_q, phi

    # --- lectura y eventos --------------------------------------------------------
    def leer(self):
        """Estado actual en unidades cómodas (igual que leer() de abc.js)."""
        theta_i, theta_q, phi = self.verdad()
        c1, c2 = self.estadistica_actual()
        g = self.gamma()
        q = calidad(theta_i, theta_q, phi, c1, c2, g, g)
        return {
            "t": self.t,
            "error_i": theta_i / PCT,                 # % de Vpi
            "error_q": theta_q / PCT,                 # % de Vpi
            "error_fase": (phi - np.pi / 2) / GRADO,  # grados
            "portadora_db": float(q["portadora_db"]),
            "potencia": float(q["potencia"]),
            "c1": c1, "c2": c2,
            "senal_error_i": self.senal_error[0],
            "senal_error_q": self.senal_error[1],
            "senal_error_fase": self.senal_error[2],
        }

    def correr(self, pasos):
        """Da `pasos` pasos y devuelve la historia: un diccionario de arrays (una fila por paso).

        Cada fila es leer() al final del paso, como registra el simulador del sitio.
        """
        filas = []
        for _ in range(int(pasos)):
            self.paso()
            filas.append(self.leer())
        return {clave: np.array([fila[clave] for fila in filas]) for clave in filas[0]} if filas else {}

    def situar(self, error_i, error_q, error_fase):
        """Pone el modulador en un punto de partida: % de Vpi, % de Vpi, grados."""
        objetivo = np.array([error_i * PCT, error_q * PCT, error_fase * GRADO])
        self.deriva = objetivo - self.actuador

    def golpe(self, amp_i, amp_q, amp_fase, tau=0.0):
        """Evento: escalón (tau = 0) o escalón que se relaja con constante tau (s).

        Amplitudes en % de Vpi, % de Vpi y grados.
        """
        amp = np.array([amp_i * PCT, amp_q * PCT, amp_fase * GRADO])
        self.golpes.append({"amp": amp, "tau": tau, "t0": self.t})

    def espectro(self):
        """Espectro de la última ventana: (f en Hz, amplitud de cada línea en dB respecto de la continua)."""
        n = self.muestras.size
        x = np.fft.fft(self.muestras)
        continua = max(abs(x[0].real) / n, 1e-15)
        amplitud = 2 * np.abs(x[1:n // 2]) / n
        f = np.arange(1, n // 2) * self.p.fs / n
        return f, 20 * np.log10(np.maximum(amplitud, 1e-15) / continua)

    def ancho_de_banda(self, ganancia):
        """Ancho de banda (Hz) de un lazo con esa ganancia."""
        return ancho_de_banda_lazo(ganancia, self.T)


def concatenar_historias(*historias):
    """Une varias historias devueltas por correr() en una sola."""
    historias = [h for h in historias if h]
    return {clave: np.concatenate([h[clave] for h in historias]) for clave in historias[0]}


# ---------------------------------------------------------------------------
# 5. Un lazo sin muestras: para barrer miles de puntos de partida
# ---------------------------------------------------------------------------

def asentar_por_componentes(theta_i, theta_q, phi, c1, c2, tono_pct=1.0,
                            ganancia_hijos=0.05, ganancia_fase=0.02, pasos=3000):
    """Los mismos tres integradores que LazoABC, sin ruido ni deriva, con el lock-in ideal.

    En lugar de generar N muestras y correlacionar, usa las amplitudes analíticas de
    componentes() (primer orden en los dithers). Es exacto hasta O(d^2) y acepta arrays:
    sirve para hacer mapas de dónde termina el lazo según el punto de partida.
    Entradas y salidas en radianes; devuelve (theta_i, theta_q, phi) finales.
    """
    d = tono_pct * PCT
    pendiente_hijo = 0.5 * d * c2
    pendiente_fase = -0.25 * d * d * c1**2
    theta_i = np.array(theta_i, dtype=float)
    theta_q = np.array(theta_q, dtype=float)
    phi = np.array(phi, dtype=float) + np.zeros_like(theta_i)
    for _ in range(pasos):
        comp = componentes(theta_i, theta_q, phi, c1, c2, d, d)
        e_fase = 2 * comp["batido"]          # lo que entrega el lock-in del batido
        theta_i = theta_i - ganancia_hijos * comp["f1"] / pendiente_hijo
        theta_q = theta_q - ganancia_hijos * comp["f2"] / pendiente_hijo
        phi = phi - ganancia_fase * e_fase / (2 * pendiente_fase)
    return theta_i, theta_q, phi


if __name__ == "__main__":
    # El ejemplo del capítulo 21: errores iniciales 20 %, -15 %, 25 grados; ruido -90 dB/Hz;
    # tonos del 1 %; deriva errática de 0,1 %/sqrt(s).
    lazo = LazoABC(ruido_db=-90.0, deriva_azar=0.1)
    lazo.situar(20.0, -15.0, 25.0)
    h = lazo.correr(2000)
    for nombre, clave, tolerancia, unidad in (("hijo I", "error_i", 1.0, "% de Vpi"),
                                              ("hijo Q", "error_q", 1.0, "% de Vpi"),
                                              ("fase", "error_fase", 2.0, "grados")):
        entra = h["t"][np.argmax(np.abs(h[clave]) < tolerancia)]     # primera vez dentro
        cola = h[clave][1000:]
        print(f"{nombre:7s} entra en tolerancia a los {entra:4.2f} s   "
              f"residual {cola.std():.3f} {unidad} (media {cola.mean():+.3f})")
