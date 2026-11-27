/* abc.js — modelo promediado de un modulador IQ con control automático de bias (ABC).
   Es el modelo que describe el capítulo 21 y el que mueve el simulador del capítulo 22.
   Sin dependencias. Script clásico: expone window.ABC (y module.exports para probarlo con Node).

   Convenciones (las del sitio):
   - Campo de un hijo polarizado en el nulo:  sin(a + θ),  a = (π/2)·u/Vπ  (datos),  θ = (π/2)·δV/Vπ  (error de bias).
     Un error de bias del 1 % de Vπ es θ = 0,0157 rad.
   - Modulador IQ:  E = ½·[ sin(a_I + θ_I) + e^{jφ}·sin(a_Q + θ_Q) ],  φ = 90° + ε.
   - Datos de media cero, simétricos e independientes en I y Q. Solo entran por dos promedios:
       C1 = E[cos a]   y   C2 = E[cos 2a].
   - Potencia media que ve un fotodiodo lento (normalizada a la potencia de entrada, sin pérdidas):
       P = ¼·[ 1 − ½·C2·(cos 2θ_I + cos 2θ_Q) + 2·cos φ·C1²·sin θ_I·sin θ_Q ].
   - Extinción finita de un hijo (brazos desiguales): su campo pasa a ser  sin(a + θ) + j·γ·cos(a + θ),
     con γ = 10^(−ER/20). La parte nueva está en cuadratura y el bias del propio hijo no la puede anular.
     Con γ_I, γ_Q la potencia media es
       P = ¼·[ A_I + A_Q + 2·C1²·( (s_I·s_Q + γ_I·γ_Q·c_I·c_Q)·cos φ + (γ_I·c_I·s_Q − γ_Q·s_I·c_Q)·sin φ ) ],
       A = ½·(1 − C2·cos 2θ) + ½·γ²·(1 + C2·cos 2θ),   s = sin θ,  c = cos θ.
*/
(function (raiz) {
  'use strict';

  var PI = Math.PI;
  var PCT = PI / 200;            // radianes de θ por cada 1 % de Vπ
  var PICO_A_RMS = 2.7;          // señal con pulso Nyquist: se la trata como gaussiana con pico = 2,7·σ

  /* ——— Estadística de los datos ——— */
  /* formato: 'qpsk' | '16qam' | '64qam' (símbolos rectangulares, sin filtro) | 'nyquist' (gaussiana).
     exc: excursión de pico de cada hijo, en fracciones de Vπ (1 = de pico a pico de la curva de campo). */
  function estad(formato, exc) {
    var c1 = 0, c2 = 0, i, a;
    if (formato === 'nyquist') {
      var s = (PI / 2) * exc / PICO_A_RMS;          // desvío de a, en radianes
      return { c1: Math.exp(-s * s / 2), c2: Math.exp(-2 * s * s) };
    }
    var L = formato === 'qpsk' ? 2 : formato === '64qam' ? 8 : 4;
    for (i = 0; i < L; i++) {
      a = (PI / 2) * exc * (2 * i - (L - 1)) / (L - 1);
      c1 += Math.cos(a); c2 += Math.cos(2 * a);
    }
    return { c1: c1 / L, c2: c2 / L };
  }

  /* ——— La planta: potencia media en el monitor ——— */
  function potencia(tI, tQ, phi, c1, c2, gI, gQ) {
    gI = gI || 0; gQ = gQ || 0;
    var sI = Math.sin(tI), cI = Math.cos(tI), sQ = Math.sin(tQ), cQ = Math.cos(tQ);
    var kI = c2 * (cI * cI - sI * sI), kQ = c2 * (cQ * cQ - sQ * sQ);       // C2·cos 2θ
    var A = 0.5 * (1 - kI) + 0.5 * gI * gI * (1 + kI) + 0.5 * (1 - kQ) + 0.5 * gQ * gQ * (1 + kQ);
    return 0.25 * (A + 2 * c1 * c1 * ((sI * sQ + gI * gQ * cI * cQ) * Math.cos(phi) +
      (gI * cI * sQ - gQ * sI * cQ) * Math.sin(phi)));
  }

  /* Amplitudes de las componentes del monitor para dithers chicos d_I·sin ω1t y d_Q·sin ω2t
     (primer orden en cada dither), con hijos de extinción ideal. f1, f2: componentes en sin;
     batido: coeficiente de cos(ω1−ω2)t, igual y de signo opuesto al de cos(ω1+ω2)t. */
  function componentes(tI, tQ, phi, c1, c2, dI, dQ) {
    var k = 2 * Math.cos(phi) * c1 * c1;
    return {
      f1: 0.25 * dI * (c2 * Math.sin(2 * tI) + k * Math.cos(tI) * Math.sin(tQ)),
      f2: 0.25 * dQ * (c2 * Math.sin(2 * tQ) + k * Math.sin(tI) * Math.cos(tQ)),
      dosf1: -0.125 * dI * dI * (c2 * Math.cos(2 * tI) - 0.5 * k * Math.sin(tI) * Math.sin(tQ)),
      dosf2: -0.125 * dQ * dQ * (c2 * Math.cos(2 * tQ) - 0.5 * k * Math.sin(tI) * Math.sin(tQ)),
      batido: 0.125 * dI * dQ * k * Math.cos(tI) * Math.cos(tQ)
    };
  }

  /* ——— Calidad de la señal transmitida ——— */
  /* Portadora residual: potencia del campo medio sobre la potencia de la señal, en dB.
     Error de cuadratura ε en grados. */
  function calidad(tI, tQ, phi, c1, c2, gI, gQ) {
    gI = gI || 0; gQ = gQ || 0;
    /* campo medio: ½·C1·[ (s_I + j·γ_I·c_I) + e^{jφ}·(s_Q + j·γ_Q·c_Q) ] */
    var sI = Math.sin(tI), sQ = Math.sin(tQ), cI = Math.cos(tI), cQ = Math.cos(tQ);
    var cp = Math.cos(phi), sp = Math.sin(phi);
    var re = sI + cp * sQ - sp * gQ * cQ, im = gI * cI + sp * sQ + cp * gQ * cQ;
    var port = 0.25 * c1 * c1 * (re * re + im * im);
    var tot = potencia(tI, tQ, phi, c1, c2, gI, gQ);
    var sen = Math.max(tot - port, 1e-30);
    return {
      portadoraDb: port > 0 ? 10 * Math.log10(port / sen) : -Infinity,
      cuadraturaGrados: (phi - PI / 2) * 180 / PI,
      potencia: tot
    };
  }

  /* ——— Generador pseudoaleatorio con semilla (para que los experimentos se repitan) ——— */
  function azar(semilla) {
    var s = (semilla >>> 0) || 1, resto = null;
    function u() {                                   // mulberry32
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      uniforme: u,
      normal: function () {                          // Box-Muller
        if (resto !== null) { var r = resto; resto = null; return r; }
        var a = Math.sqrt(-2 * Math.log(u() + 1e-300)), b = 2 * PI * u();
        resto = a * Math.sin(b);
        return a * Math.cos(b);
      }
    };
  }

  /* ——— Transformada rápida de Fourier (base 2), para mostrar el espectro del monitor ——— */
  function fft(re, im) {
    var n = re.length, i, j = 0, k, m, paso, ang, wr, wi, tr, ti, ur, ui;
    for (i = 1; i < n; i++) {
      m = n >> 1;
      while (j & m) { j ^= m; m >>= 1; }
      j ^= m;
      if (i < j) { tr = re[i]; re[i] = re[j]; re[j] = tr; ti = im[i]; im[i] = im[j]; im[j] = ti; }
    }
    for (paso = 2; paso <= n; paso <<= 1) {
      ang = -2 * PI / paso;
      for (i = 0; i < n; i += paso) {
        for (k = 0; k < paso / 2; k++) {
          wr = Math.cos(ang * k); wi = Math.sin(ang * k);
          ur = re[i + k]; ui = im[i + k];
          tr = re[i + k + paso / 2] * wr - im[i + k + paso / 2] * wi;
          ti = re[i + k + paso / 2] * wi + im[i + k + paso / 2] * wr;
          re[i + k] = ur + tr; im[i + k] = ui + ti;
          re[i + k + paso / 2] = ur - tr; im[i + k + paso / 2] = ui - ti;
        }
      }
    }
  }

  /* ——— El simulador ———
     Un «paso» es una ventana de integración del lock-in: N muestras del monitor a fs.
     En cada paso: (1) la deriva avanza; (2) se generan las N muestras con los dithers puestos y el ruido;
     (3) el conversor las cuantiza; (4) tres correlaciones dan las tres señales de error;
     (5) tres integradores corrigen los actuadores.

     Parámetros (todos se pueden cambiar en caliente, salvo fs, N, f1 y f2):
       formato, exc           datos reales que pasan por el modulador
       dI, dQ                 amplitud de los dithers, en % de Vπ
       ruidoDb                densidad de ruido del monitor, en dB respecto de la potencia media nominal, en 1 Hz
       adcBits                resolución del conversor del monitor (0 = ideal); fondo de escala = adcEscala × potencia nominal
       gI, gQ, gP             ganancia de cada lazo: fracción del error medido que se corrige en cada paso
       lazoI, lazoQ, lazoP    lazos cerrados (true) o abiertos (false)
       signoI, signoQ, signoP +1 normal, −1 realimentación invertida
       derivaAzar             camino aleatorio, en % de Vπ por raíz de segundo (el de fase, en grados por raíz de segundo)
       derivaRampa            rampa, en % de Vπ por segundo (fase: grados por segundo); se aplica con signos +,−,+
       erDb                   extinción de los dos hijos en dB (0 o Infinity = ideal)
       tauAct                 constante de tiempo del actuador en segundos (0 = instantáneo)
       dacLsb                 paso del conversor del actuador, en % de Vπ (0 = ideal)
     La calibración (qué pendiente cree el controlador que tiene cada detector) se fija con calibrar():
     si después cambia la excursión y no se vuelve a calibrar, la ganancia real del lazo cambia. */
  function crear(cfg) {
    cfg = cfg || {};
    var p = {
      fs: 64000, N: 1024, f1: 3000, f2: 5000,
      formato: 'nyquist', exc: 0.6,
      dI: 1, dQ: 1,
      ruidoDb: -105, adcBits: 0, adcEscala: 2,
      gI: 0.05, gQ: 0.05, gP: 0.02,
      lazoI: true, lazoQ: true, lazoP: true,
      signoI: 1, signoQ: 1, signoP: 1,
      derivaAzar: 0.05, derivaRampa: 0,
      erDb: 0, tauAct: 0, dacLsb: 0,
      semilla: 1
    };
    var k;
    for (k in cfg) if (Object.prototype.hasOwnProperty.call(cfg, k)) p[k] = cfg[k];

    var N = p.N, T = N / p.fs;
    var s1 = new Float64Array(N), s2 = new Float64Array(N), sb = new Float64Array(N);
    var w1 = 2 * PI * p.f1 / p.fs, w2 = 2 * PI * p.f2 / p.fs, n;
    for (n = 0; n < N; n++) {
      s1[n] = Math.sin(w1 * n);
      s2[n] = Math.sin(w2 * n);
      sb[n] = 0.5 * (Math.cos((w1 - w2) * n) - Math.cos((w1 + w2) * n));   // = sin ω1t · sin ω2t
    }
    var muestras = new Float64Array(N);
    var rng = azar(p.semilla);

    var e = {
      t: 0,
      /* órdenes del controlador (lo que pide), posición real de los actuadores y deriva; θ en rad, fase en rad */
      uI: 0, uQ: 0, uP: 0,
      aI: 0, aQ: 0, aP: 0,
      dI: 0, dQ: 0, dP: 0,
      golpes: [],                 // transitorios: {amp:[I,Q,P] en rad, tau, t0}
      eI: 0, eQ: 0, eP: 0,        // últimas señales de error (salida de los lock-in)
      cal: null
    };

    function est() { return estad(p.formato, p.exc); }
    function gamma() { return p.erDb > 0 && isFinite(p.erDb) ? Math.pow(10, -p.erDb / 20) : 0; }

    /* Pendientes nominales de los tres detectores en el punto de trabajo, con la estadística actual. */
    function calibrar() {
      var s = est();
      e.cal = { c1: s.c1, c2: s.c2, formato: p.formato, exc: p.exc,
        sI: 0.5 * (p.dI * PCT) * s.c2, sQ: 0.5 * (p.dQ * PCT) * s.c2,
        sP: -0.25 * (p.dI * PCT) * (p.dQ * PCT) * s.c1 * s.c1,
        p0: 0.25 * (1 - s.c2) };
      return e.cal;
    }
    calibrar();

    function golpeActual() {
      var g = [0, 0, 0], i, x, f;
      for (i = e.golpes.length - 1; i >= 0; i--) {
        x = e.golpes[i];
        f = x.tau > 0 ? Math.exp(-(e.t - x.t0) / x.tau) : 1;
        if (x.tau > 0 && f < 1e-4) { e.golpes.splice(i, 1); continue; }
        g[0] += x.amp[0] * f; g[1] += x.amp[1] * f; g[2] += x.amp[2] * f;
      }
      return g;
    }

    /* Errores verdaderos en este instante: θ_I, θ_Q (rad) y φ (rad). */
    function verdad() {
      var g = golpeActual();
      return { tI: e.aI + e.dI + g[0], tQ: e.aQ + e.dQ + g[1], phi: PI / 2 + e.aP + e.dP + g[2] };
    }

    function paso() {
      var s = est(), c1 = s.c1, c2 = s.c2, raizT = Math.sqrt(T);
      /* 1. deriva */
      e.dI += p.derivaRampa * PCT * T + p.derivaAzar * PCT * raizT * rng.normal();
      e.dQ += -p.derivaRampa * PCT * T + p.derivaAzar * PCT * raizT * rng.normal();
      e.dP += (p.derivaRampa * T + p.derivaAzar * raizT * rng.normal()) * PI / 180;
      /* actuadores: cada uno va hacia la orden (cuantizada) del controlador como un pasabajos de primer
         orden, y se sigue moviendo DURANTE la ventana: la medición promedia una corrección a medio hacer. */
      var q = p.dacLsb * PCT;
      var oI = q > 0 ? Math.round(e.uI / q) * q : e.uI;
      var oQ = q > 0 ? Math.round(e.uQ / q) * q : e.uQ;
      var oP = q > 0 ? Math.round(e.uP / q) * q : e.uP;
      var lento = p.tauAct > 0, k = lento ? Math.exp(-1 / (p.fs * p.tauAct)) : 0;
      var rI = lento ? e.aI - oI : 0, rQ = lento ? e.aQ - oQ : 0, rP = lento ? e.aP - oP : 0;   // lo que falta recorrer

      /* 2. muestras del monitor */
      var gl = golpeActual(), g = gamma();
      var bI = e.dI + gl[0] + oI, bQ = e.dQ + gl[1] + oQ, bP = PI / 2 + e.dP + gl[2] + oP;
      var v = { tI: bI + rI, tQ: bQ + rQ, phi: bP + rP };       // estado al empezar la ventana
      var dI = p.dI * PCT, dQ = p.dQ * PCT;
      var ref = e.cal.p0 > 1e-6 ? e.cal.p0 : 0.05;
      var sigma = ref * Math.pow(10, p.ruidoDb / 20) * Math.sqrt(p.fs / 2);
      var lsb = p.adcBits > 0 ? p.adcEscala * ref / Math.pow(2, p.adcBits) : 0;
      var aI = 0, aQ = 0, aP = 0, m, tI, tQ;
      for (n = 0; n < N; n++) {
        if (lento) { rI *= k; rQ *= k; rP *= k; }
        tI = bI + rI + dI * s1[n]; tQ = bQ + rQ + dQ * s2[n];
        m = potencia(tI, tQ, bP + rP, c1, c2, g, g);
        m += sigma * rng.normal();
        /* 3. conversor */
        if (lsb > 0) m = Math.round(m / lsb) * lsb;
        muestras[n] = m;
        /* 4. detección síncrona */
        aI += m * s1[n]; aQ += m * s2[n]; aP += m * sb[n];
      }
      e.aI = oI + rI; e.aQ = oQ + rQ; e.aP = oP + rP;           // posición de los actuadores al terminar la ventana
      e.eI = 2 * aI / N;          // amplitud de la componente en sin ω1t
      e.eQ = 2 * aQ / N;
      e.eP = 4 * aP / N;          // coeficiente de sin ω1t·sin ω2t  (= d_I·d_Q·∂²P/∂θ_I∂θ_Q)

      /* 5. controladores: integradores normalizados por la pendiente calibrada */
      var cal = e.cal;
      if (p.lazoI && Math.abs(cal.sI) > 1e-12) e.uI -= p.signoI * p.gI * e.eI / cal.sI;
      if (p.lazoQ && Math.abs(cal.sQ) > 1e-12) e.uQ -= p.signoQ * p.gQ * e.eQ / cal.sQ;
      if (p.lazoP && Math.abs(cal.sP) > 1e-12) e.uP -= p.signoP * p.gP * e.eP / (2 * cal.sP);

      e.t += T;
      return v;
    }

    /* Espectro de la última ventana: amplitud de cada componente, en dB respecto de la continua. */
    function espectro() {
      var re = new Float64Array(N), im = new Float64Array(N), i, out = [], dc;
      for (i = 0; i < N; i++) re[i] = muestras[i];
      fft(re, im);
      dc = Math.abs(re[0]) / N;
      for (i = 1; i < N / 2; i++) {
        var amp = 2 * Math.sqrt(re[i] * re[i] + im[i] * im[i]) / N;
        out.push({ f: i * p.fs / N, db: 20 * Math.log10(Math.max(amp, 1e-15) / Math.max(dc, 1e-15)) });
      }
      return out;
    }

    function golpe(ampI, ampQ, ampP, tau) {      // % de Vπ, % de Vπ, grados, segundos (0 = escalón permanente)
      e.golpes.push({ amp: [ampI * PCT, ampQ * PCT, ampP * PI / 180], tau: tau || 0, t0: e.t });
    }

    function leer() {                            // estado en unidades cómodas
      var v = verdad(), s = est(), g = gamma(), c = calidad(v.tI, v.tQ, v.phi, s.c1, s.c2, g, g);
      return {
        t: e.t,
        errI: v.tI / PCT, errQ: v.tQ / PCT,             // % de Vπ
        errP: (v.phi - PI / 2) * 180 / PI,              // grados
        portadoraDb: c.portadoraDb, potencia: c.potencia,
        c1: s.c1, c2: s.c2,
        eI: e.eI, eQ: e.eQ, eP: e.eP
      };
    }

    function reiniciar(semilla) {
      e.t = 0; e.uI = e.uQ = e.uP = 0; e.aI = e.aQ = e.aP = 0; e.dI = e.dQ = e.dP = 0;
      e.golpes.length = 0; e.eI = e.eQ = e.eP = 0;
      if (semilla != null) p.semilla = semilla;
      rng = azar(p.semilla);
      calibrar();
    }

    /* Poner el modulador en un punto de partida arbitrario (por ejemplo, para estudiar la adquisición). */
    function situar(errI, errQ, errP) {          // % de Vπ, % de Vπ, grados
      e.dI = errI * PCT - e.aI; e.dQ = errQ * PCT - e.aQ; e.dP = errP * PI / 180 - e.aP;
    }

    return {
      p: p, e: e, T: T,
      paso: paso, leer: leer, espectro: espectro, calibrar: calibrar,
      golpe: golpe, reiniciar: reiniciar, situar: situar, muestras: muestras,
      anchoLazoHz: function (g) { return g / (2 * PI * T); }
    };
  }

  var ABC = {
    PCT: PCT, PICO_A_RMS: PICO_A_RMS,
    estad: estad, potencia: potencia, componentes: componentes, calidad: calidad,
    azar: azar, fft: fft, crear: crear
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ABC;
  else raiz.ABC = ABC;
})(typeof window !== 'undefined' ? window : this);
