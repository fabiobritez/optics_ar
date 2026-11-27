/* cap04.js — Figuras del capítulo 4: «Pulsos, Nyquist y filtro adaptado».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: pulso / espectro / señal I = serie 1; vecinos = 'ref';
   instantes de símbolo y error de muestreo = 'tinta'. Tiempo en Ts, frecuencia en Rs. */
(function () {
  'use strict';

  var PI = Math.PI;
  var RS = 236.4; // GBd

  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  function sinc(t) { if (Math.abs(t) < 1e-12) return 1; var x = PI * t; return Math.sin(x) / x; }
  /* Pulso de coseno alzado, T = 1. En t = ±1/(2β) se usa el límite (π/4)·sinc(1/(2β)). */
  function hrc(t, b) {
    var d = 1 - 4 * b * b * t * t;
    if (Math.abs(d) < 1e-8) return PI / 4 * sinc(1 / (2 * b));
    return sinc(t) * Math.cos(PI * b * t) / d;
  }
  /* Espectro de potencia del coseno alzado, Rs = 1. */
  function rcEspectro(f, b) {
    var a = Math.abs(f), f1 = (1 - b) / 2, f2 = (1 + b) / 2;
    if (a <= f1) return 1;
    if (a > f2) return 0;
    return 0.5 * (1 + Math.cos(PI / b * (a - f1)));
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ——— Figura: pulso de coseno alzado en el tiempo y en frecuencia ——— */
  function figPulso() {
    var F = Graf.figura('fig-pulso');
    if (!F) return;
    var P = F.paneles(2, ['Pulsos en el tiempo', 'Espectro']);
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-5, 5], y: [-0.5, 1.2],
      ejeX: 't / Ts', ejeY: 'Amplitud', marcasX: [-4, -2, 0, 2, 4], marcasY: [-0.5, 0, 0.5, 1],
      rotuloCursor: 't / Ts', fxCursor: function (v) { return Graf.num(v, 2); },
      alt: 'Pulso de coseno alzado y los pulsos de los símbolos vecinos'
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [-1.1, 1.1], y: [0, 1.15],
      ejeX: 'f / Rs', ejeY: 'Espectro (normalizado)', marcasX: [-1, -0.5, 0, 0.5, 1], marcasY: [0, 0.5, 1],
      rotuloCursor: 'f / Rs', fxCursor: function (v) { return Graf.num(v, 2); },
      alt: 'Espectro del pulso de coseno alzado'
    });
    var est = { b: 0.1, vec: true };
    var fmt = function (v) { return Graf.num(v, 3); };

    var lB = Graf.lectura(F.lecturas, 'Ancho de banda');
    var lA = Graf.lectura(F.lecturas, 'Amplitud del pulso a 5 símbolos');
    var lI = Graf.lectura(F.lecturas, 'Interferencia en los instantes de símbolo');
    lI('cero');

    function pintar() {
      var b = est.b;
      A.curva('h', function (t) { return hrc(t, b); }, { serie: 1, nombre: 'Pulso de un símbolo', fmt: fmt, n: 600 });
      if (est.vec) {
        A.curva('hm', function (t) { return hrc(t + 1, b); }, { serie: 'ref', fina: true, punteada: true, nombre: 'Vecinos', fmt: fmt, n: 600 });
        A.curva('hp', function (t) { return hrc(t - 1, b); }, { serie: 'ref', fina: true, punteada: true, nombre: 'Vecinos', fmt: fmt, n: 600 });
      } else { A.quitar('hm'); A.quitar('hp'); }
      // los instantes de símbolo van siempre encima de las curvas
      var pts = [];
      for (var k = -5; k <= 5; k++) pts.push([k, hrc(k, b)]);
      A.quitar('ks');
      A.puntos('ks', pts, { serie: 'tinta', r: 3, nombre: 'Instantes de símbolo' });

      B.curva('P', function (f) { return rcEspectro(f, b); }, { serie: 1, nombre: 'Espectro', relleno: true, fmt: fmt, n: 800 });

      lB(Graf.num(1 + b, 2) + ' Rs = ' + Graf.num((1 + b) * RS, 1) + ' GHz a 236,4 GBd');
      // pico de |h| en el lóbulo de 5 símbolos (t de 4,5 a 5,5 Ts): con β = 1 justo h(4,5) = 0
      var pk = 0;
      for (var i = 0; i <= 200; i++) pk = Math.max(pk, Math.abs(hrc(4.5 + i / 200, b)));
      lA(Graf.num(100 * pk, pk < 1e-3 ? 3 : 2) + ' %');
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Exceso de banda β', min: 0, max: 1, paso: 0.01, valor: est.b,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.b = v; pintar(); }
    }));
    Graf.casilla(F.controles, {
      rotulo: 'Mostrar símbolos vecinos', valor: est.vec,
      alCambiar: function (v) { est.vec = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: diagrama de ojo de la componente I de 16QAM ——— */
  function figOjo() {
    var F = Graf.figura('fig-ojo');
    if (!F) return;
    var NIV = [-1, -1 / 3, 1 / 3, 1], SEP = 2 / 3;
    var fy = function (v) {
      if (Math.abs(Math.abs(v) - 1 / 3) < 1e-6) return (v < 0 ? '−' : '') + '1/3';
      return Graf.auto(v);
    };
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 380, x: [-1, 1], y: [-2, 2], cursor: false,
      ejeX: 't / Ts', ejeY: 'Componente I', fy: fy,
      marcasX: [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], marcasY: [-2, -1, -1 / 3, 1 / 3, 1, 2],
      alt: 'Diagrama de ojo de la componente I de una señal 16QAM con pulsos de coseno alzado'
    });

    // secuencia fija de 400 símbolos; se dibujan los 200 del medio (cada uno ve ±100 vecinos)
    var NS = 400, L = 100, M0 = 100, NT = 200, SUB = 48;
    var r = mulberry32(20240), a = [];
    for (var i = 0; i < NS; i++) a.push(NIV[Math.min(3, Math.floor(r() * 4))]);
    var grupo = []; // índice del nivel de cada símbolo
    for (i = 0; i < NS; i++) grupo.push(NIV.indexOf(a[i]));

    var est = { b: 0.1, tau: 0 }, X = null, pico = 0, ancho = 0;

    /* Apertura del ojo con muestras vals[m] (m = 0…NT−1, símbolo M0+m): la menor separación
       entre el mínimo de un grupo y el máximo del grupo de abajo, en % de 2/3. */
    function apertura(vals) {
      var mn = [Infinity, Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity, -Infinity];
      for (var m = 0; m < NT; m++) {
        var g = grupo[M0 + m], v = vals[m];
        if (v < mn[g]) mn[g] = v;
        if (v > mx[g]) mx[g] = v;
      }
      var ap = Infinity;
      for (var g2 = 0; g2 < 3; g2++) ap = Math.min(ap, mn[g2 + 1] - mx[g2]);
      return 100 * ap / SEP;
    }

    /* Al cambiar β: tabla del pulso en la grilla de SUB puntos por símbolo y la señal
       x(M0 + m + q/SUB) para q = −SUB…SUB (dos períodos de símbolo). */
    function calcular() {
      var b = est.b, H = [], d, j, q, m, k;
      for (d = -L - 1; d <= L + 1; d++) for (j = 0; j < SUB; j++) H.push(hrc(d + j / SUB, b));
      function h(D, J) { return H[(D + L + 1) * SUB + J]; }
      X = [];
      pico = 0;
      for (q = -SUB; q <= SUB; q++) {
        var d0 = Math.floor(q / SUB), jj = q - d0 * SUB, fila = [];
        for (m = 0; m < NT; m++) {
          var n = M0 + m, s = 0;
          // x(n + d0 + jj/SUB) = Σ_k a_k·h(n + d0 − k + jj/SUB), con |n + d0 − k| ≤ L
          for (k = n + d0 - L; k <= n + d0 + L; k++) if (k >= 0 && k < NS) s += a[k] * h(n + d0 - k, jj);
          fila.push(s);
          if (Math.abs(s) > pico) pico = Math.abs(s);
        }
        X.push(fila);
      }
      // ancho del ojo: tramo alrededor del máximo de apertura (en |τ| ≤ Ts/2) donde la apertura es > 0
      var ap = [], jm = SUB / 2;
      for (q = -SUB / 2; q <= SUB / 2; q++) ap.push(apertura(X[q + SUB]));
      for (q = 0; q < ap.length; q++) if (ap[q] > ap[jm]) jm = q;
      if (ap[jm] <= 0) { ancho = 0; return; }
      var iz = jm, de = jm;
      while (iz > 0 && ap[iz - 1] > 0) iz--;
      while (de < ap.length - 1 && ap[de + 1] > 0) de++;
      // bordes por interpolación lineal del cruce por cero
      var ti = iz > 0 ? (iz - ap[iz] / (ap[iz] - ap[iz - 1])) : iz;
      var td = de < ap.length - 1 ? (de + ap[de] / (ap[de] - ap[de + 1])) : de;
      ancho = 100 * (td - ti) / SUB;
    }

    function trazos() {
      var pts = [];
      for (var m = 0; m < NT; m++) {
        for (var q = -SUB; q <= SUB; q += 2) pts.push([q / SUB, X[q + SUB][m]]);
        pts.push([NaN, NaN]);
      }
      return pts;
    }

    var lA = Graf.lectura(F.lecturas, 'Apertura vertical del ojo en ese instante');
    var lW = Graf.lectura(F.lecturas, 'Ancho del ojo');
    var lP = Graf.lectura(F.lecturas, 'Pico de la señal');

    function pintarInstante() {
      var t = est.tau, vals = [];
      G.vlinea('vt', t, { serie: 'tinta', fina: true });
      for (var m = 0; m < NT; m++) {
        var n = M0 + m, s = 0;
        for (var k = n - L; k <= n + L; k++) if (k >= 0 && k < NS) s += a[k] * hrc(n - k + t, est.b);
        vals.push(s);
      }
      lA(Graf.num(Math.max(0, apertura(vals)), 0) + ' %');
    }
    function pintar() {
      calcular();
      G.curva('ojo', trazos(), { serie: 1, fina: true, nombre: 'Componente I', sinCursor: true });
      lW('≈ ' + Graf.num(ancho, 0) + ' % de Ts');
      lP(Graf.num(pico, 2) + ' × nivel externo');
      pintarInstante();
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Exceso de banda β', min: 0.01, max: 1, paso: 0.01, valor: est.b,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.b = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Error de muestreo', min: -0.5, max: 0.5, paso: 0.005, valor: est.tau,
      formato: function (v) { return Graf.num(v, 3) + ' Ts'; },
      alCambiar: function (v) { est.tau = v; pintarInstante(); }
    }));
    pintar();
  }

  figPulso();
  figOjo();
})();
