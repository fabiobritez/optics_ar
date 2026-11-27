/* cap09.js — Figuras del capítulo 9: «Lo que el DSP hace por el modulador».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página. */
(function () {
  'use strict';

  var PI = Math.PI;

  /* ——— utilidades comunes del capítulo ——— */

  /* Niveles normalizados por eje: l_k = (2k − (M−1)) / (M−1), de −1 a +1. */
  function niveles(M) {
    var l = [];
    for (var k = 0; k < M; k++) l.push((2 * k - (M - 1)) / (M - 1));
    return l;
  }
  /* Excitación del MZM hijo (en Vπ) para el nivel l con excursión pico a pico s.
     Sin predistorsión: u = (s/2)·l. Con predistorsión arcsin: salida pedida y = a·l,
     a = sin(π·s/4), y el DSP manda u = (2/π)·asin(y). */
  function excitacion(l, s, pre) {
    if (!pre) return s / 2 * l;
    var y = Math.sin(PI * s / 4) * l;
    return 2 / PI * Math.asin(Math.max(-1, Math.min(1, y)));
  }
  /* Campo del MZM hijo con bias en el nulo (u en Vπ). */
  function campo(u) { return Math.sin(PI * u / 2); }
  function log10(v) { return Math.log(v) / Math.LN10; }
  function dB(v, dec) {
    if (!isFinite(v)) return v < 0 ? '−∞ dB' : '—';
    return Graf.num(v, dec == null ? 1 : dec) + ' dB';
  }
  function vpi(v) { return Graf.num(v, 2) + ' Vπ'; }
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* ——— Figura: niveles comprimidos por la senoide ——— */
  function figNiveles() {
    var F = Graf.figura('fig-niveles');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 380, x: [-1.1, 1.1], y: [-1.1, 1.1],
      ejeX: 'Excitación u / Vπ', ejeY: 'Campo de salida',
      marcasX: [-1, -0.5, 0, 0.5, 1], marcasY: [-1, -0.5, 0, 0.5, 1],
      rotuloCursor: 'u', fxCursor: vpi
    });
    G.curva('tf', function (x) { return campo(x); },
      { serie: 1, nombre: 'Transferencia (bias en nulo)', fmt: function (v) { return Graf.num(v, 3); } });

    var est = { M: 4, s: 1.6, pre: false }, antes = 0;
    var lPer = Graf.lectura(F.lecturas, 'Pérdida de modulación');
    var lExt = Graf.lectura(F.lecturas, 'Nivel externo');
    var lSep = Graf.lectura(F.lecturas, 'Separación externa / interna');

    function pintar() {
      var M = est.M, l = niveles(M), pts = [], y = [], suma = 0;
      for (var k = 0; k < M; k++) {
        var u = excitacion(l[k], est.s, est.pre), yk = campo(u);
        y.push(yk); pts.push([u, yk]); suma += yk * yk;
        G.segmento('v' + k, u, 0, u, yk);
        G.segmento('h' + k, -1.1, yk, u, yk);
      }
      for (k = M; k < antes; k++) { G.quitar('v' + k); G.quitar('h' + k); }
      // los puntos van siempre encima de los segmentos: si cambió M, se rehacen al final
      if (M !== antes) G.quitar('niv');
      antes = M;
      G.puntos('niv', pts, { serie: 2, nombre: 'Niveles', r: 4.5 });

      lPer(dB(10 * log10(suma / M), 2));
      lExt(Graf.num(y[M - 1], 3));
      if (M === 2) lSep('—');
      else lSep(Graf.num(100 * (y[M - 1] - y[M - 2]) / (y[M / 2] - y[M / 2 - 1]), 1) + ' %');
    }

    Graf.opciones(F.controles, {
      rotulo: 'Niveles por eje', valor: est.M,
      opciones: [[2, '2 · QPSK'], [4, '4 · 16QAM'], [8, '8 · 64QAM']],
      alCambiar: function (v) { est.M = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Excursión pico a pico', min: 0.2, max: 2, paso: 0.01, valor: est.s, formato: vpi,
      alCambiar: function (v) { est.s = v; pintar(); }
    });
    Graf.casilla(F.controles, {
      rotulo: 'Predistorsión arcsin', valor: est.pre,
      alCambiar: function (v) { est.pre = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: pérdida de modulación en función de la excursión ——— */
  function figPerdida() {
    var F = Graf.figura('fig-perdida');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      x: [0.2, 2], y: [-25, 0],
      ejeX: 'Excursión pico a pico / Vπ', ejeY: 'Pérdida de modulación (dB)',
      marcasX: [0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2], marcasY: [-20, -15, -10, -5, 0],
      rotuloCursor: 'Excursión', fxCursor: vpi
    });
    function perdida(M) {
      var l = niveles(M);
      return function (s) {
        var suma = 0;
        for (var k = 0; k < M; k++) { var y = Math.sin(PI * s * l[k] / 4); suma += y * y; }
        return 10 * log10(suma / M);
      };
    }
    var fmt = function (v) { return dB(v, 2); };
    G.curva('q', perdida(2), { serie: 1, nombre: 'QPSK', fmt: fmt });
    G.curva('q16', perdida(4), { serie: 2, nombre: '16QAM', fmt: fmt });
    G.curva('q64', perdida(8), { serie: 3, nombre: '64QAM', fmt: fmt });
  }

  /* ——— Figura: explorador de imperfecciones del modulador IQ ——— */
  function figConstelacion() {
    var F = Graf.figura('fig-constelacion');
    if (!F) return;
    var R0 = 1.3, R = R0;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 480, x: [-R0, R0], y: [-R0, R0], igual: true, ejeX: 'I', ejeY: 'Q'
    });
    var INI = { M: 4, s: 1.0, g: 0, e: 0, b: 0, pre: false };
    var est = {};
    for (var k in INI) est[k] = INI[k];

    var lEvm = Graf.lectura(F.lecturas, 'EVM');
    var lPer = Graf.lectura(F.lecturas, 'Pérdida de modulación');
    var lPor = Graf.lectura(F.lecturas, 'Portadora residual');

    function info(p) { return 'I ' + Graf.num(p[0], 3) + ' · Q ' + Graf.num(p[1], 3); }

    function pintar() {
      var M = est.M, l = niveles(M), N = M * M;
      var Gq = Math.pow(10, est.g / 20), ep = est.e * PI / 180, se = Math.sin(ep), ce = Math.cos(ep);
      var E = [], D = [], nr = 0, ni = 0, den = 0, pot = 0, mr = 0, mi = 0, i, q;
      for (i = 0; i < M; i++) {
        var EI = campo(excitacion(l[i], est.s, est.pre) + est.b);
        for (q = 0; q < M; q++) {
          var EQ = Gq * campo(excitacion(l[q], est.s, est.pre));
          // E = E_I + e^{j(π/2 + ε)}·E_Q
          var er = EI - EQ * se, ei = EQ * ce, dr = l[i], di = l[q];
          E.push([er, ei]); D.push([dr, di]);
          nr += er * dr + ei * di; ni += ei * dr - er * di; den += dr * dr + di * di;
          pot += er * er + ei * ei; mr += er; mi += ei;
        }
      }
      var hr = nr / den, hi = ni / den, H = [], err = 0, ref = 0, lim = 0;
      for (i = 0; i < N; i++) {
        var ir = hr * D[i][0] - hi * D[i][1], ii = hr * D[i][1] + hi * D[i][0];
        H.push([ir, ii]);
        err += Math.pow(E[i][0] - ir, 2) + Math.pow(E[i][1] - ii, 2);
        ref += ir * ir + ii * ii;
        lim = Math.max(lim, Math.abs(E[i][1]), Math.abs(ii),
          Math.max(Math.abs(E[i][0]), Math.abs(ir)) / G.Xinv(G.op.ancho - G.op.md) * R);
      }
      // si alguna marca se saldría del área, se agranda la escala (nunca por debajo de ±1,3)
      var Rn = Math.max(R0, Math.ceil(lim * 1.05 * 10) / 10);
      if (Rn !== R) { R = Rn; G.escala({ x: [-R, R], y: [-R, R] }); }

      G.puntos('ideal', H, { serie: 'ref', r: 2.5, nombre: 'Ideal (mejor ajuste)' });
      G.puntos('tx', E, { serie: 1, r: M === 8 ? 3 : 4, nombre: 'Transmitido', info: info });

      lEvm(ref > 0 ? Graf.num(100 * Math.sqrt(err / ref), 2) + ' %' : '—');
      lPer(dB(10 * log10(pot / N / 2), 2));
      var por = 10 * log10((mr * mr + mi * mi) / (N * N) / (pot / N));
      lPor(!(por >= -60) ? '< −60 dB' : dB(por, 1));
    }

    var c = {};
    c.M = Graf.opciones(F.controles, {
      rotulo: 'Formato', valor: est.M, opciones: [[2, 'QPSK'], [4, '16QAM'], [8, '64QAM']],
      alCambiar: function (v) { est.M = v; pintar(); }
    });
    c.s = Graf.deslizador(F.controles, {
      rotulo: 'Excursión', min: 0.2, max: 2, paso: 0.01, valor: est.s, formato: vpi,
      alCambiar: function (v) { est.s = v; pintar(); }
    });
    c.g = Graf.deslizador(F.controles, {
      rotulo: 'Desbalance de ganancia', min: -3, max: 3, paso: 0.1, valor: est.g,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.g = v; pintar(); }
    });
    c.e = Graf.deslizador(F.controles, {
      rotulo: 'Error de cuadratura', min: -30, max: 30, paso: 0.5, valor: est.e,
      formato: function (v) { return Graf.num(v, 1) + '°'; },
      alCambiar: function (v) { est.e = v; pintar(); }
    });
    c.b = envolver(Graf.deslizador(F.controles, {
      rotulo: 'Bias del hijo I fuera del nulo', min: -0.2, max: 0.2, paso: 0.005, valor: est.b,
      formato: function (v) { return Graf.num(v, 3) + ' Vπ'; },
      alCambiar: function (v) { est.b = v; pintar(); }
    }));
    c.pre = Graf.casilla(F.controles, {
      rotulo: 'Predistorsión arcsin', valor: est.pre,
      alCambiar: function (v) { est.pre = v; pintar(); }
    });
    var bot = Graf.html('button', 'boton', F.controles, 'Restablecer');
    bot.type = 'button';
    bot.addEventListener('click', function () {
      for (var k2 in INI) { est[k2] = INI[k2]; c[k2].valor = INI[k2]; }
      pintar();
    });
    pintar();
  }

  /* ——— Figura: pre-énfasis digital contra el filtrado analógico ——— */
  function figPreenfasis() {
    var F = Graf.figura('fig-preenfasis');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      x: [0, 0.6], y: [-20, 16],
      ejeX: 'Frecuencia / tasa de símbolos', ejeY: 'Respuesta (dB)',
      marcasY: [-20, -15, -10, -5, 0, 5, 10, 15],
      rotuloCursor: 'f / tasa', fxCursor: function (v) { return Graf.num(v, 3); }
    });
    var est = { B: 0.30, Gm: 9 };
    function canal(f) { return -3 * Math.pow(f / est.B, 2); }
    function pre(f) { return Math.min(3 * Math.pow(f / est.B, 2), est.Gm); }
    function total(f) { return canal(f) + pre(f); }
    var fmt = function (v) { return dB(v, 1); };

    G.vlinea('nyq', 0.5);
    // el rótulo va sobre el borde superior del área: así no lo pisa ninguna curva
    G.texto('nyqt', 0.5, 16, 'Nyquist', { suave: true, dy: -6, ancla: 'middle' });

    var lNyq = Graf.lectura(F.lecturas, 'Respuesta total en Nyquist');
    var lRet = Graf.lectura(F.lecturas, 'Retroceso por el pico del DAC');

    function pintar() {
      G.curva('canal', canal, { serie: 2, nombre: 'Canal (DAC + driver + modulador)', fmt: fmt });
      G.curva('pre', pre, { serie: 1, nombre: 'Pre-énfasis digital', fmt: fmt });
      G.curva('tot', total, { serie: 3, nombre: 'Total', fmt: fmt });
      // potencia media relativa con espectro plano hasta Nyquist (Simpson, 400 tramos)
      var n = 400, h = 0.5 / n, s = 0;
      for (var i = 0; i <= n; i++) {
        var w = (i === 0 || i === n) ? 1 : (i % 2 ? 4 : 2);
        s += w * Math.pow(10, pre(i * h) / 10);
      }
      var media = s * h / 3 / 0.5;
      lNyq(dB(total(0.5), 1));
      lRet(dB(-10 * log10(media), 1));
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Ancho de banda analógico (−3 dB)', min: 0.15, max: 0.6, paso: 0.01, valor: est.B,
      formato: function (v) { return Graf.num(v, 2) + ' × tasa'; },
      alCambiar: function (v) { est.B = v; pintar(); }
    }));
    Graf.deslizador(F.controles, {
      rotulo: 'Refuerzo máximo', min: 0, max: 15, paso: 0.5, valor: est.Gm,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.Gm = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: skew entre I y Q ——— */
  function figSkew() {
    var F = Graf.figura('fig-skew');
    if (!F) return;
    var FMAX = 125;
    var G = Graf.crear(F.lienzo, {
      x: [0, FMAX], y: [-60, 0],
      ejeX: 'Frecuencia (GHz)', ejeY: 'Imagen / señal (dB)',
      rotuloCursor: 'f', fxCursor: function (v) { return Graf.num(v, 1) + ' GHz'; }
    });
    var est = { tau: 1, baud: 130 };
    /* imagen / señal en dB, f en GHz, τ en ps */
    function imagen(f) { return 20 * log10(Math.abs(Math.tan(PI * f * est.tau * 1e-3))); }
    function recortada(f) { return Math.max(-60, Math.min(0, imagen(f))); }
    var fmt = function (v) { return v <= -60 ? '< −60 dB' : dB(v, 1); };

    var lBorde = Graf.lectura(F.lecturas, 'Imagen en el borde de banda');
    var lRel = Graf.lectura(F.lecturas, 'Skew / período de símbolo');

    function pintar() {
      var ny = est.baud / 2;
      G.banda('banda', 0, Math.min(ny, FMAX), { serie: 1 });
      G.curva('img', recortada, { serie: 1, nombre: 'Imagen / señal', fmt: fmt, n: 500 });
      if (ny <= FMAX) {
        G.vlinea('nyq', ny);
        // el rótulo va sobre el borde superior del área: así no lo pisa la curva
        G.texto('nyqt', ny, 0, 'Nyquist', { suave: true, dy: -6, ancla: ny > 0.9 * FMAX ? 'end' : 'middle' });
      } else { G.quitar('nyq'); G.quitar('nyqt'); }

      var v = est.tau > 0 ? imagen(ny) : -Infinity;
      lBorde(v > 60 ? '> 60 dB' : dB(v, 1));
      lRel(Graf.num(est.tau * est.baud / 10, 1) + ' %');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Skew IQ', min: 0, max: 5, paso: 0.05, valor: est.tau,
      formato: function (v) { return Graf.num(v, 2) + ' ps'; },
      alCambiar: function (v) { est.tau = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 32, max: 240, paso: 1, valor: est.baud,
      formato: function (v) { return Graf.num(v, 0) + ' GBd'; },
      alCambiar: function (v) { est.baud = v; pintar(); }
    });
    pintar();
  }

  figNiveles();
  figPerdida();
  figConstelacion();
  figPreenfasis();
  figSkew();
})();
