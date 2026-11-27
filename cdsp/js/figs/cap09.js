/* cap09.js — Figuras del capítulo 9: «El ecualizador adaptativo 2×2».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: salida X = serie 1, error del módulo = serie 2, módulo objetivo = 'ref'. */
(function () {
  'use strict';

  var PI = Math.PI;

  /* ——— utilidades comunes del capítulo ——— */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  /* Normal estándar por Box-Muller a partir de un generador uniforme. */
  function gauss(rnd) {
    var u = rnd() || 1e-12, v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * PI * v);
  }
  function dB(v, dec) {
    if (!(v > 1e-6)) return '< −60 dB';
    return Graf.num(10 * Math.log10(v), dec == null ? 1 : dec) + ' dB';
  }
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }
  function quieto() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ——— Figura: CMA de un tap separando dos polarizaciones ——— */
  function figCma() {
    var F = Graf.figura('fig-cma');
    if (!F) return;

    var K = 4000, VISTOS = 300, MEDIA = 50, POR_CUADRO = 40, DELTA = 50 * PI / 180;
    /* símbolos DP-QPSK y ruido (normal estándar) con semilla: se generan una sola vez */
    var rnd = mulberry32(909), c = Math.SQRT1_2, i;
    var s = [new Float64Array(K), new Float64Array(K), new Float64Array(K), new Float64Array(K)]; // XR, XI, YR, YI
    var z = [new Float64Array(K), new Float64Array(K), new Float64Array(K), new Float64Array(K)];
    for (i = 0; i < K; i++) {
      for (var q = 0; q < 4; q++) { s[q][i] = rnd() < 0.5 ? -c : c; z[q][i] = gauss(rnd); }
    }
    var r = [new Float64Array(K), new Float64Array(K), new Float64Array(K), new Float64Array(K)];
    var oXr = new Float64Array(K), oXi = new Float64Array(K), e2 = new Float64Array(K);

    var est = { th: 35, mu: 0.004, snr: 18 };
    var J = new Float64Array(8);   // [j00r, j00i, j01r, j01i, j10r, j10i, j11r, j11i]
    var W = new Float64Array(8);
    var k = 0, curva = [], N0 = 0, piso = 0, animando = false, idCuadro = 0;

    /* Canal J = R(θ)·diag(e^{jδ/2}, e^{−jδ/2}); r = J·s + n */
    function armarCanal() {
      var t = est.th * PI / 180, ct = Math.cos(t), st = Math.sin(t);
      var ar = Math.cos(DELTA / 2), ai = Math.sin(DELTA / 2);
      J[0] = ct * ar; J[1] = ct * ai; J[2] = -st * ar; J[3] = st * ai;
      J[4] = st * ar; J[5] = st * ai; J[6] = ct * ar; J[7] = -ct * ai;
      N0 = Math.pow(10, -est.snr / 10);
      /* Piso del error con el canal invertido y la mejor ganancia g: con u = |s + n|²,
         mín E[(1 − g·u)²] = 1 − E[u]²/E[u²], E[u] = 1 + N0, E[u²] = 1 + 4·N0 + 2·N0²; dos polarizaciones. */
      piso = 2 * (1 - Math.pow(1 + N0, 2) / (1 + 4 * N0 + 2 * N0 * N0));
      var sg = Math.sqrt(N0 / 2);
      for (var n = 0; n < K; n++) {
        var xr = s[0][n], xi = s[1][n], yr = s[2][n], yi = s[3][n];
        r[0][n] = J[0] * xr - J[1] * xi + J[2] * yr - J[3] * yi + sg * z[0][n];
        r[1][n] = J[0] * xi + J[1] * xr + J[2] * yi + J[3] * yr + sg * z[1][n];
        r[2][n] = J[4] * xr - J[5] * xi + J[6] * yr - J[7] * yi + sg * z[2][n];
        r[3][n] = J[4] * xi + J[5] * xr + J[6] * yi + J[7] * yr + sg * z[3][n];
      }
    }
    /* Procesa los símbolos k … hasta−1: o = W·r; e = 1 − |o|²; w_kj ← w_kj + µ·e_k·o_k·conj(r_j) */
    function procesar(hasta) {
      var mu = est.mu;
      for (; k < hasta; k++) {
        var ar = r[0][k], ai = r[1][k], br = r[2][k], bi = r[3][k];
        var xr = W[0] * ar - W[1] * ai + W[2] * br - W[3] * bi, xi = W[0] * ai + W[1] * ar + W[2] * bi + W[3] * br;
        var yr = W[4] * ar - W[5] * ai + W[6] * br - W[7] * bi, yi = W[4] * ai + W[5] * ar + W[6] * bi + W[7] * br;
        var ex = 1 - xr * xr - xi * xi, ey = 1 - yr * yr - yi * yi;
        oXr[k] = xr; oXi[k] = xi; e2[k] = ex * ex + ey * ey;
        var gxr = mu * ex * xr, gxi = mu * ex * xi, gyr = mu * ey * yr, gyi = mu * ey * yi;
        // (g)·conj(r_j): (gr + j·gi)(rr − j·ri)
        W[0] += gxr * ar + gxi * ai; W[1] += gxi * ar - gxr * ai;
        W[2] += gxr * br + gxi * bi; W[3] += gxi * br - gxr * bi;
        W[4] += gyr * ar + gyi * ai; W[5] += gyi * ar - gyr * ai;
        W[6] += gyr * br + gyi * bi; W[7] += gyi * br - gyr * bi;
        if (!isFinite(W[0] + W[2] + W[4] + W[6])) { k = hasta; break; }
        if ((k + 1) % 10 === 0 || k + 1 === hasta) {
          var a0 = Math.max(0, k + 1 - MEDIA), m = 0;
          for (var n = a0; n <= k; n++) m += e2[n];
          m /= (k + 1 - a0);
          curva.push([k + 1, m > 1e-6 ? 10 * Math.log10(m) : -60]);
        }
      }
    }

    var Pn = F.paneles(2, ['Salida X del ecualizador', 'Error del módulo']);
    var R = 1.8;
    var A = Graf.crear(Pn[0], {
      ancho: 360, alto: 300, x: [-R, R], y: [-R, R], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], marcasY: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5],
      alt: 'Últimos 300 símbolos a la salida X del ecualizador'
    });
    var B = Graf.crear(Pn[1], {
      ancho: 360, alto: 300, x: [0, K], y: [-30, 5],
      ejeX: 'Símbolos procesados', ejeY: 'Error del módulo (dB)',
      marcasX: [0, 1000, 2000, 3000, 4000], marcasY: [-30, -20, -10, 0],
      rotuloCursor: 'Símbolo', fxCursor: function (v) { return Graf.num(v, 0); },
      alt: 'Media móvil del error del módulo durante la adaptación'
    });
    var circ = [];
    for (i = 0; i <= 160; i++) circ.push([Math.cos(2 * PI * i / 160), Math.sin(2 * PI * i / 160)]);
    A.curva('obj', circ, { serie: 'ref', punteada: true, fina: true, nombre: 'Módulo objetivo', sinCursor: true });
    var fmtE = function (v) { return Graf.num(v, 1) + ' dB'; };

    var lSim = Graf.lectura(F.lecturas, 'Símbolos procesados');
    var lErr = Graf.lectura(F.lecturas, 'Error actual');
    var lDia = Graf.lectura(F.lecturas, 'Diafonía residual X←Y');
    var lEst = Graf.lectura(F.lecturas, 'Estado');

    function info(p) { return 'I ' + Graf.num(p[0], 3) + ' · Q ' + Graf.num(p[1], 3); }
    function pintar() {
      var pts = [], a, n, m;
      if (k === 0) {
        // antes de adaptar: la mezcla tal como sale del canal (W = identidad)
        for (n = 0; n < VISTOS; n++) pts.push([r[0][n], r[1][n]]);
      } else {
        for (n = Math.max(0, k - VISTOS); n < k; n++) pts.push([oXr[n], oXi[n]]);
      }
      A.puntos('ox', pts, { serie: 1, r: 2, opacidad: 0.6, sinAnillo: true, nombre: 'Salida X', info: info });
      B.curva('err', curva, { serie: 2, nombre: 'Error del módulo', fmt: fmtE });

      // error actual: media de los últimos 50 (antes de adaptar, el de la mezcla sin ecualizar)
      if (k === 0) {
        for (m = 0, n = 0; n < MEDIA; n++) {
          var ex = 1 - r[0][n] * r[0][n] - r[1][n] * r[1][n], ey = 1 - r[2][n] * r[2][n] - r[3][n] * r[3][n];
          m += ex * ex + ey * ey;
        }
        m /= MEDIA;
      } else {
        a = Math.max(0, k - MEDIA);
        for (m = 0, n = a; n < k; n++) m += e2[n];
        m /= (k - a);
      }
      lSim(Graf.num(k, 0));
      lErr(isFinite(m) ? dB(m, 1) : '—');

      // M = W·J: diafonía y detección de la singularidad
      var M = new Float64Array(8);
      for (var f = 0; f < 2; f++) for (var cc = 0; cc < 2; cc++) {
        var re = 0, im = 0;
        for (var t = 0; t < 2; t++) {
          var wr = W[4 * f + 2 * t], wi = W[4 * f + 2 * t + 1], jr = J[4 * t + 2 * cc], ji = J[4 * t + 2 * cc + 1];
          re += wr * jr - wi * ji; im += wr * ji + wi * jr;
        }
        M[4 * f + 2 * cc] = re; M[4 * f + 2 * cc + 1] = im;
      }
      var p00 = M[0] * M[0] + M[1] * M[1], p01 = M[2] * M[2] + M[3] * M[3];
      var p10 = M[4] * M[4] + M[5] * M[5], p11 = M[6] * M[6] + M[7] * M[7];
      /* Si el CMA entregó la polarización Y por la salida X (válido: el CMA no distingue cuál es cuál),
         la diafonía se mide contra la componente dominante. */
      var cruzado = p01 > p00;
      lDia(Math.max(p00, p01) > 0 ? dB(Math.min(p00, p01) / Math.max(p00, p01), 1) : '—');
      var dr = M[0] * M[6] - M[1] * M[7] - (M[2] * M[4] - M[3] * M[5]);
      var di = M[0] * M[7] + M[1] * M[6] - (M[2] * M[5] + M[3] * M[4]);
      var singular = Math.hypot(dr, di) < 0.3 * Math.sqrt((p00 + p01) * (p10 + p11));

      var estado;
      if (!isFinite(m)) estado = 'el ecualizador divergió';
      else if (k === 0) estado = 'sin adaptar';
      else if (singular) estado = 'las dos salidas tomaron la misma polarización';
      else {
        /* «convergido»: la media de los últimos 300 símbolos queda bajo −15 dB o, si el ruido
           no deja llegar tan abajo, a menos de 1,5 dB del piso que impone la SNR */
        var umbral = Math.max(Math.pow(10, -1.5), piso * Math.pow(10, 0.15)), mm = 0;
        if (k >= VISTOS) { for (n = k - VISTOS; n < k; n++) mm += e2[n]; mm /= VISTOS; }
        estado = k >= VISTOS && mm < umbral ? 'convergido' : 'convergiendo';
        if (cruzado && estado === 'convergido') estado = 'convergido (X e Y intercambiadas)';
      }
      lEst(estado);
    }

    function reiniciar() {
      parar();
      W.fill(0); W[0] = 1; W[6] = 1;
      k = 0; curva = [];
      armarCanal();
      pintar();
    }
    function parar() {
      animando = false;
      if (idCuadro) cancelAnimationFrame(idCuadro);
      idCuadro = 0;
      bAdap.textContent = 'Adaptar';
    }
    function cuadro() {
      idCuadro = 0;
      if (!animando) return;
      procesar(Math.min(K, k + POR_CUADRO));
      pintar();
      if (k >= K) { parar(); return; }
      idCuadro = requestAnimationFrame(cuadro);
    }
    function adaptar() {
      if (animando) { parar(); return; }
      if (k >= K) reiniciar();
      if (quieto()) { procesar(K); pintar(); return; }
      animando = true;
      bAdap.textContent = 'Pausar';
      idCuadro = requestAnimationFrame(cuadro);
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Rotación del canal θ', min: 0, max: 85, paso: 1, valor: est.th,
      formato: function (v) { return Graf.num(v, 0) + '°'; },
      alCambiar: function (v) { est.th = v; reiniciar(); }
    });
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Paso de adaptación µ', min: Math.log10(0.0005), max: Math.log10(0.05), paso: 0.01,
      valor: Math.log10(est.mu),
      formato: function (v) { return Graf.num(Math.pow(10, v), Math.pow(10, v) < 0.00995 ? 4 : 3); },
      alCambiar: function (v) { est.mu = Math.pow(10, v); reiniciar(); }
    }));
    Graf.deslizador(F.controles, {
      rotulo: 'SNR', min: 8, max: 30, paso: 0.5, valor: est.snr,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.snr = v; reiniciar(); }
    });
    var botones = Graf.html('span', 'ctl', F.controles); // los dos botones envuelven juntos
    var bAdap = Graf.html('button', 'boton primario', botones, 'Adaptar');
    bAdap.type = 'button';
    bAdap.addEventListener('click', adaptar);
    var bRein = Graf.html('button', 'boton', botones, 'Reiniciar');
    bRein.type = 'button';
    bRein.addEventListener('click', reiniciar);

    reiniciar();
  }

  figCma();
})();
