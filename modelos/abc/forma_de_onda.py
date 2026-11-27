"""Modelo de forma de onda: el que alimenta y valida al modelo promediado (capítulo 21).

Simula el campo óptico muestra por muestra durante unos microsegundos de señal:
  símbolos QAM -> filtro de coseno alzado raíz (RRC) -> recorte opcional -> escala a una
  excursión de pico -> modulador IQ con errores de bias (y extinción finita opcional).
Sobre esa forma de onda mide lo que el modelo promediado necesita y supone:
  - C1 = E[cos a] y C2 = E[cos 2a], para compararlos con la aproximación gaussiana de abc_modelo;
  - la potencia media, para compararla con la ecuación de la planta;
  - la portadora residual, para compararla con calidad();
  - la densidad espectral de la fluctuación de potencia a baja frecuencia (el «ruido de los
    datos» en la banda del monitor), para comprobar la fórmula del capítulo 21:
        S_P(0) / <P>^2 = kappa / Rs   (unilateral, por hertz),
        kappa = 2 Var(|a_k|^2) / (E|a_k|^2)^2   (a_k: los símbolos)
    que vale 0 para QPSK, 0,64 para 16QAM, 0,76 para 64QAM y 2 en el límite gaussiano.

Las frecuencias van en unidades de la tasa de símbolos Rs: el resultado no depende de Rs.
Correr `python3 forma_de_onda.py` imprime el informe y guarda figuras/ruido_datos.png.
"""
import numpy as np

import abc_modelo as modelo


# ---------------------------------------------------------------------------
# Generación de la señal
# ---------------------------------------------------------------------------

def simbolos(formato, cantidad, rng):
    """Símbolos complejos I + jQ, con I y Q independientes.

    formato: 'qpsk', '16qam', '64qam' (niveles equiprobables, pico 1 por eje)
             o 'gauss' (gaussiana compleja circular de valor eficaz 1 por eje).
    """
    if formato == "gauss":
        return rng.standard_normal(cantidad) + 1j * rng.standard_normal(cantidad)
    lev = modelo.niveles(formato)
    return rng.choice(lev, cantidad) + 1j * rng.choice(lev, cantidad)


def filtro_rrc(n_muestras, muestras_por_simbolo, rolloff):
    """Respuesta en frecuencia del filtro de coseno alzado raíz, sobre la grilla de la FFT.

    Las frecuencias se miden en unidades de Rs. |H|^2 es el coseno alzado: 1 hasta (1-b)/2,
    una transición en coseno hasta (1+b)/2, y 0 después.
    """
    f = np.abs(np.fft.fftfreq(n_muestras, d=1.0 / muestras_por_simbolo))
    b = rolloff
    rc = np.zeros(n_muestras)
    rc[f <= (1 - b) / 2] = 1.0
    transicion = (f > (1 - b) / 2) & (f <= (1 + b) / 2)
    if b > 0:
        rc[transicion] = 0.5 * (1 + np.cos(np.pi / b * (f[transicion] - (1 - b) / 2)))
    return np.sqrt(rc)


def senal_rrc(formato, n_simbolos, muestras_por_simbolo=4, rolloff=0.1, semilla=1):
    """Señal en banda base x = I + jQ filtrada con RRC, normalizada a valor eficaz 1 por eje.

    El filtrado se hace en frecuencia, sobre la secuencia entera (convolución circular):
    el filtro es exacto y no hay transitorios en los bordes.
    """
    rng = np.random.default_rng(semilla)
    s = simbolos(formato, n_simbolos, rng)
    n = n_simbolos * muestras_por_simbolo
    impulsos = np.zeros(n, dtype=complex)
    impulsos[::muestras_por_simbolo] = s
    x = np.fft.ifft(np.fft.fft(impulsos) * filtro_rrc(n, muestras_por_simbolo, rolloff))
    sigma = np.sqrt(0.5 * np.mean(np.abs(x) ** 2))
    return x / sigma


def recortar(x, recorte_sigma):
    """Recorta cada eje en +-recorte_sigma veces su valor eficaz (recorte duro, como un DAC saturado)."""
    sigma = np.sqrt(0.5 * np.mean(np.abs(x) ** 2))
    limite = recorte_sigma * sigma
    return np.clip(x.real, -limite, limite) + 1j * np.clip(x.imag, -limite, limite)


def pico_de(x, pico_sobre_sigma=None):
    """Valor que se toma como «pico» de la señal de un hijo.

    pico_sobre_sigma = None: el máximo de |I| y |Q| en el registro (con recorte, el nivel de recorte).
    pico_sobre_sigma = k:    k veces el valor eficaz por eje (la convención de abc.js usa k = 2,7).
    """
    if pico_sobre_sigma is None:
        return max(np.max(np.abs(x.real)), np.max(np.abs(x.imag)))
    return pico_sobre_sigma * np.sqrt(0.5 * np.mean(np.abs(x) ** 2))


def escalar(x, excursion, pico_sobre_sigma=None):
    """Fases de los datos a_I, a_Q (rad) para una excursión de pico dada (fracción de Vpi).

    a = (pi/2) u/Vpi, con u/Vpi = excursion * x / pico.
    """
    factor = np.pi / 2 * excursion / pico_de(x, pico_sobre_sigma)
    return factor * x.real, factor * x.imag


# ---------------------------------------------------------------------------
# El modulador y lo que se mide
# ---------------------------------------------------------------------------

def campo_iq(a_i, a_q, theta_i=0.0, theta_q=0.0, phi=np.pi / 2, gamma_i=0.0, gamma_q=0.0):
    """Campo de salida del modulador IQ (normalizado a la entrada).

    E = 1/2 [ E_I + exp(j phi) E_Q ],  E_I = sin(a_I + th_I) + j gamma_I cos(a_I + th_I).
    """
    campo_i = np.sin(a_i + theta_i) + 1j * gamma_i * np.cos(a_i + theta_i)
    campo_q = np.sin(a_q + theta_q) + 1j * gamma_q * np.cos(a_q + theta_q)
    return 0.5 * (campo_i + np.exp(1j * phi) * campo_q)


def medir_c1_c2(a_i, a_q):
    """C1 = E[cos a] y C2 = E[cos 2a], promediados sobre las muestras de los dos hijos."""
    a = np.concatenate([a_i, a_q])
    return float(np.mean(np.cos(a))), float(np.mean(np.cos(2 * a)))


def portadora_db(campo):
    """Portadora residual medida: |E medio|^2 sobre la potencia del resto (dB)."""
    media = np.mean(campo)
    portadora = np.abs(media) ** 2
    senal = np.mean(np.abs(campo - media) ** 2)
    return 10 * np.log10(portadora / senal)


def densidad_por_bloques(p, muestras_por_simbolo, simbolos_por_bloque):
    """Densidad de la fluctuación de potencia en f -> 0, en veces 2/Rs (lineal).

    Método: se parte la potencia instantánea p en bloques de Nb símbolos y se mide la varianza
    de las medias de bloque. Para un proceso con densidad unilateral S(0) y bloques mucho más
    largos que su tiempo de correlación, Var(media) = S(0) / (2 Tb), con Tb = Nb/Rs. Entonces
      S(0) / P0^2  dividido por  2/Rs  =  Nb Var(media) / P0^2.
    Devuelve (cociente, error estándar del cociente).
    """
    largo = muestras_por_simbolo * simbolos_por_bloque
    n_bloques = p.size // largo
    medias = p[:n_bloques * largo].reshape(n_bloques, largo).mean(axis=1)
    cociente = simbolos_por_bloque * np.var(medias, ddof=1) / np.mean(p) ** 2
    return cociente, cociente * np.sqrt(2.0 / (n_bloques - 1))


def densidad_por_periodograma(p, muestras_por_simbolo, muestras_por_segmento=8192):
    """Periodograma promediado (ventana de Hann, sin solapamiento) de la fluctuación de potencia.

    Devuelve (f en unidades de Rs, S_unilateral(f) / P0^2 en veces 2/Rs).
    """
    largo = muestras_por_segmento
    n_seg = p.size // largo
    segmentos = p[:n_seg * largo].reshape(n_seg, largo)
    segmentos = segmentos - segmentos.mean(axis=1, keepdims=True)
    ventana = np.hanning(largo)
    espectro = np.mean(np.abs(np.fft.rfft(segmentos * ventana, axis=1)) ** 2, axis=0)
    # densidad unilateral por unidad de frecuencia en unidades de Rs (fs = sps)
    s_unilateral = 2 * espectro / (muestras_por_simbolo * np.sum(ventana ** 2))
    f = np.fft.rfftfreq(largo, d=1.0 / muestras_por_simbolo)
    return f, s_unilateral / np.mean(p) ** 2 / 2.0     # S/P0^2 en unidades de 1/Rs, sobre 2


def fluctuacion_en_reposo(formato, excursion, n_simbolos=2**20, muestras_por_simbolo=4,
                          rolloff=0.1, recorte_sigma=None, pico_sobre_sigma=None,
                          simbolos_por_bloque=1024, semilla=1, x=None):
    """Ruido de los datos en el punto de trabajo (hijos en el nulo, padre a 90 grados).

    Devuelve un diccionario con el cociente S(0)/P0^2 respecto de 2/Rs (lineal y en dB),
    su error estándar en dB, y C1, C2 medidos. Se puede pasar una señal x ya generada.
    """
    if x is None:
        x = senal_rrc(formato, n_simbolos, muestras_por_simbolo, rolloff, semilla)
        if recorte_sigma is not None:
            x = recortar(x, recorte_sigma)
    a_i, a_q = escalar(x, excursion, pico_sobre_sigma)
    p = np.abs(campo_iq(a_i, a_q)) ** 2
    cociente, error = densidad_por_bloques(p, muestras_por_simbolo, simbolos_por_bloque)
    c1, c2 = medir_c1_c2(a_i, a_q)
    return {"cociente": cociente, "kappa": 2 * cociente, "db": 10 * np.log10(cociente),
            "error_db": 10 * np.log10(1 + error / cociente), "c1": c1, "c2": c2,
            "p0": float(np.mean(p))}


def kurtosis_simbolos(formato):
    """Var(|s|^2)/E[|s|^2]^2: el límite del cociente anterior con excursión chica (campo lineal).

    Con un filtro RRC la energía de cada pulso es ortogonal a la de los demás, así que la potencia
    promediada en un tiempo largo es exactamente la suma de |s_k|^2: solo fluctúa lo que fluctúa
    la potencia de los símbolos. Gaussiana compleja: 1 (0 dB, la estimación del sitio);
    16QAM: 0,32; 64QAM: 0,381; QPSK: 0.
    """
    if formato == "gauss":
        return 1.0
    lev = modelo.niveles(formato)
    m2_eje = np.mean(lev ** 2)
    m4_eje = np.mean(lev ** 4)
    # |s|^2 = I^2 + Q^2 con I, Q independientes: Var = 2 Var(I^2), media = 2 m2
    return 2 * (m4_eje - m2_eje ** 2) / (2 * m2_eje) ** 2


def kappa_teorico(formato):
    """kappa = 2 Var(|a_k|^2)/(E|a_k|^2)^2 del capítulo 21: S_P(0)/<P>^2 = kappa/Rs (campo lineal)."""
    return 2 * kurtosis_simbolos(formato)


# ---------------------------------------------------------------------------
# Informe
# ---------------------------------------------------------------------------

def _informe(guardar_figura=True):
    """Imprime los números que usa el sitio y guarda figuras/ruido_datos.png."""
    import time
    inicio = time.time()
    excursiones = (0.2, 0.4, 0.6, 0.8, 1.0)
    sps, n_sim = 2, 2**21          # 2 muestras por símbolo alcanzan (se comprobó igual con 4 y 8)
    print("1. Ruido de los datos: kappa medido, con S_P(0)/<P>^2 = kappa/Rs (unilateral, por hertz).")
    print("   RRC roll-off 0,1; 2^21 símbolos; bloques de 1024 símbolos (error estándar ~3 %).")
    print("   Hijos en el nulo, padre a 90 grados; «pico» = máximo del registro (sin recorte).\n")
    print("   formato  kappa teórico | " + " | ".join(f"exc {e:.1f}" for e in excursiones))
    for formato in ("16qam", "64qam", "qpsk", "gauss"):
        x = senal_rrc(formato, n_sim, sps, 0.1, semilla=3)
        fila = [fluctuacion_en_reposo(formato, e, muestras_por_simbolo=sps, x=x)["kappa"]
                for e in excursiones]
        print(f"   {formato:7s}  {kappa_teorico(formato):13.3f} | " + " | ".join(f"{v:7.4f}" for v in fila))
    print("\n   Con recorte a 2,7 sigma (y pico = nivel de recorte):")
    for formato in ("16qam", "64qam"):
        x = recortar(senal_rrc(formato, n_sim, sps, 0.1, semilla=3), 2.7)
        fila = [fluctuacion_en_reposo(formato, e, muestras_por_simbolo=sps, x=x)["kappa"]
                for e in excursiones]
        print(f"   {formato:7s}  {'':13s} | " + " | ".join(f"{v:7.4f}" for v in fila))
    print("\n   Dependencia con el roll-off (16QAM, kappa):")
    for rolloff in (0.01, 0.1, 0.5, 1.0):
        x = senal_rrc("16qam", 2**20, sps, rolloff, semilla=1)
        fila = [fluctuacion_en_reposo("16qam", e, muestras_por_simbolo=sps, x=x)["kappa"]
                for e in (0.05, 0.6, 1.0)]
        print(f"   roll-off {rolloff:4.2f}: exc 0,05 {fila[0]:.3f}, exc 0,6 {fila[1]:.3f}, exc 1,0 {fila[2]:.3f}")
    print("\n   A 236 GBd, kappa/Rs es -111 dB/Hz con kappa = 2 y -116 dB/Hz con kappa = 0,64.")
    x = senal_rrc("16qam", 2**20, 4, 0.1, semilla=1)
    p = np.abs(campo_iq(*escalar(x, 0.6))) ** 2
    f, s = densidad_por_periodograma(p, 4, 8192)
    bajos = (f > 0) & (f < 0.01)
    bloques = densidad_por_bloques(p, 4, 1024)[0]
    print(f"\n   Control del método, 16QAM exc 0,6: kappa por bloques {2 * bloques:.3f}; "
          f"por periodograma promediado en 0 < f < 0,01 Rs {2 * s[bajos].mean():.3f}")

    print("\n2. C1 y C2: forma de onda (16QAM y 64QAM, RRC 0,1) contra la gaussiana de abc.js")
    for formato in ("16qam", "64qam"):
        x = senal_rrc(formato, 2**18, 4, 0.1, semilla=5)
        sigma = np.sqrt(0.5 * np.mean(np.abs(x) ** 2))
        ejes = np.abs(np.concatenate([x.real, x.imag])) / sigma
        print(f"   {formato}: máximo del registro (2^18 símbolos) = {ejes.max():.2f} sigma; "
              "cuantiles 1e-3, 1e-4, 1e-5: "
              + ", ".join(f"{np.quantile(ejes, 1 - q):.2f}" for q in (1e-3, 1e-4, 1e-5)) + " sigma")
        for exc in (0.3, 0.6, 0.9):
            c1g, c2g = modelo.estadistica("nyquist", exc)
            c1s, c2s = medir_c1_c2(*escalar(x, exc, pico_sobre_sigma=modelo.PICO_A_RMS))
            c1m, c2m = medir_c1_c2(*escalar(x, exc))
            equivalente = np.pi / 2 * exc / np.sqrt(-np.log(c2m) / 2)
            print(f"     exc {exc:.1f}: gaussiana C1 {c1g:.4f} C2 {c2g:.4f} | forma de onda con "
                  f"pico = 2,7 sigma: {c1s:.4f} {c2s:.4f} | con pico = máximo: {c1m:.4f} {c2m:.4f} "
                  f"(la gaussiana daría ese C2 con pico = {equivalente:.2f} sigma)")

    if guardar_figura:
        import os
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        carpeta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "figuras")
        os.makedirs(carpeta, exist_ok=True)
        fig, ax = plt.subplots(figsize=(7, 4.2))
        for formato, color, nombre in (("gauss", "0.3", "gaussiana compleja"), ("64qam", "C0", "64QAM"),
                                       ("16qam", "C1", "16QAM"), ("qpsk", "C2", "QPSK")):
            x = senal_rrc(formato, 2**20, 4, 0.1, semilla=3)
            p = np.abs(campo_iq(*escalar(x, 0.6))) ** 2
            f, s = densidad_por_periodograma(p, 4, 4096)
            ax.semilogx(f[1:], 10 * np.log10(s[1:]), color=color, lw=1, label=nombre)
        ax.axhline(0, color="k", lw=0.6, ls="--")
        ax.text(1.1e-3, 0.6, "límite gaussiano: κ = 2", fontsize=8)
        ax.set_xlim(1e-3, 2)
        ax.set_ylim(-40, 5)
        ax.set_xlabel("frecuencia / Rs")
        ax.set_ylabel("S(f)·Rs / (2·P0²)   (dB; en f→0 vale κ/2)")
        ax.set_title("Fluctuación de potencia de los datos (RRC 0,1, pico 0,6 Vπ)", fontsize=10)
        ax.legend(loc="lower left", fontsize=8)
        ax.grid(True, which="both", alpha=0.3)
        fig.tight_layout()
        fig.savefig(os.path.join(carpeta, "ruido_datos.png"), dpi=120)
        plt.close(fig)
        print("\n   figura: figuras/ruido_datos.png")
    print(f"   ({time.time() - inicio:.0f} s)")


if __name__ == "__main__":
    _informe()
