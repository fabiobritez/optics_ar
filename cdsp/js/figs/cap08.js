/* cap08.js — Figuras del capítulo 8: «Recuperar el reloj».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: salida del detector = serie 1, ganancia del detector = serie 2. */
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
  /* Coseno alzado con T = 1: h(t) = sinc(t)·cos(πβt) / (1 − (2βt)²).
     En t = ±1/(2β) el cociente es 0/0 y su límite vale π/4. */
  function coseno(t, b) {
    var pt = PI * t, si = Math.abs(t) < 1e-12 ? 1 : Math.sin(pt) / pt;
    var x = 2 * b * t, d = 1 - x * x;
    if (Math.abs(d) < 1e-6) return si * PI / 4;
    return si * Math.cos(PI * b * t) / d;
  }
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* ——— Figura: curva S y ganancia del detector de Gardner ——— */
  function figGardner() {
    var F = Graf.figura('fig-gardner');
    if (!F) return;

    /* Señal: QPSK con semilla, P símbolos tomados como secuencia periódica; pulso truncado en ±L.
       La media sobre n de Re{[y(n+τ) − y(n−1+τ)]·conj(y(n−½+τ))} se reescribe exactamente como
         e(τ) = Σ_i Σ_j ρ(i−j)·[h(i+τ) − h(i−1+τ)]·h(j−½+τ),
       con ρ(d) = Re{(1/P)·Σ_m a_m·conj(a_{m+d})} la autocorrelación de los símbolos que se usaron.
       Así se promedian muchos símbolos sin recorrerlos en cada movimiento del deslizador. */
    var P = 16384, L = 100, NI = 2 * L + 3, DMAX = NI;
    var rho = new Float64Array(2 * DMAX + 1);
    (function () {
      var rnd = mulberry32(2024), ar = new Int8Array(P), ai = new Int8Array(P), m, d;
      for (m = 0; m < P; m++) { ar[m] = rnd() < 0.5 ? -1 : 1; ai[m] = rnd() < 0.5 ? -1 : 1; }
      for (d = 0; d <= DMAX; d++) {
        var s = 0;
        for (m = 0; m < P; m++) { var q = (m + d) % P; s += ar[m] * ar[q] + ai[m] * ai[q]; }
        rho[DMAX + d] = rho[DMAX - d] = s / (2 * P); // símbolos (±1±j)/√2: potencia media 1
      }
    })();
    var dd = new Float64Array(NI), vv = new Float64Array(NI);
    function detector(tau, b) {
      var i, j;
      for (i = 0; i < NI; i++) {
        var n = i - L - 1;
        dd[i] = coseno(n + tau, b) - coseno(n - 1 + tau, b);
        vv[i] = coseno(n - 0.5 + tau, b);
      }
      var s = 0;
      for (i = 0; i < NI; i++) {
        var a = 0, o = DMAX + i;
        for (j = 0; j < NI; j++) a += vv[j] * rho[o - j];
        s += dd[i] * a;
      }
      return s;
    }
    var NT = 100;
    function curvaS(b) {
      var pts = [];
      for (var k = 0; k <= NT; k++) { var t = -0.5 + k / NT; pts.push([t, detector(t, b)]); }
      return pts;
    }
    /* referencia β = 1 y normalización */
    var ref = curvaS(1), emax = 0;
    ref.forEach(function (p) { emax = Math.max(emax, p[1]); });
    ref = ref.map(function (p) { return [p[0], p[1] / emax]; });

    /* ganancia (pendiente en τ = 0) en una grilla de β, normalizada a β = 1 */
    var dT = 0.005, NB = 100, ganancia = [];
    function pendiente(b) { return (detector(dT, b) - detector(-dT, b)) / (2 * dT); }
    var g1 = pendiente(1);
    ganancia.push([0, 0]); // con β = 0 (pulso sinc) la curva S media es nula
    for (var ib = 1; ib <= NB; ib++) ganancia.push([ib / NB, pendiente(ib / NB) / g1]);

    var Pn = F.paneles(2, ['Curva S del detector de Gardner', 'Ganancia del detector según el exceso de banda']);
    var fmt3 = function (v) { return Graf.num(v, 3); };
    var A = Graf.crear(Pn[0], {
      ancho: 360, alto: 300, x: [-0.5, 0.5], y: [-1.1, 1.1],
      ejeX: 'Error de reloj τ / Ts', ejeY: 'Salida normalizada',
      marcasX: [-0.5, -0.25, 0, 0.25, 0.5], marcasY: [-1, -0.5, 0, 0.5, 1],
      rotuloCursor: 'τ', fxCursor: function (v) { return Graf.num(v, 3) + ' Ts'; },
      alt: 'Salida media del detector de Gardner en función del error de reloj'
    });
    var B = Graf.crear(Pn[1], {
      ancho: 360, alto: 300, x: [0, 1], y: [0, 1.1],
      ejeX: 'Exceso de banda β', ejeY: 'Ganancia relativa',
      marcasX: [0, 0.2, 0.4, 0.6, 0.8, 1], marcasY: [0, 0.25, 0.5, 0.75, 1],
      rotuloCursor: 'β', fxCursor: function (v) { return Graf.num(v, 2); },
      alt: 'Pendiente de la curva S en el origen según el exceso de banda'
    });
    A.curva('ref', ref, { serie: 'ref', punteada: true, nombre: 'β = 1', fmt: fmt3 });
    B.curva('g', ganancia, { serie: 2, nombre: 'Ganancia del detector', fmt: fmt3 });

    var est = { b: 0.2, tau: 0.1 }, cache = {}, actual = null;
    var lSal = Graf.lectura(F.lecturas, 'Salida en ese τ');
    var lGan = Graf.lectura(F.lecturas, 'Ganancia relativa');
    var lSig = Graf.lectura(F.lecturas, 'Signo de la corrección');

    function pintarBeta() {
      var k = Math.round(est.b * 100);
      if (!cache[k]) cache[k] = curvaS(est.b).map(function (p) { return [p[0], p[1] / emax]; });
      actual = cache[k];
      A.curva('e', actual, { serie: 1, nombre: 'Salida media del detector', fmt: fmt3 });
      var g = ganancia[Math.max(1, Math.min(NB, k))][1];
      B.punto('pb', est.b, g, { serie: 2 });
      lGan(Graf.num(100 * g, 1) + ' %');
      pintarTau();
    }
    function pintarTau() {
      var e = detector(est.tau, est.b) / emax;
      A.vlinea('vt', est.tau);
      A.punto('pt', est.tau, e, { serie: 1 });
      lSal(Graf.num(e, 3));
      /* e > 0: se muestrea tarde (τ > 0), hay que adelantar el instante de muestreo */
      if (Math.abs(e) < 0.005) lSig(Math.abs(est.tau) < 0.25 ? 'en el punto' : 'ninguna (equilibrio inestable)');
      else lSig(e > 0 ? 'adelantar' : 'atrasar');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Exceso de banda β', min: 0.01, max: 1, paso: 0.01, valor: est.b,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.b = v; pintarBeta(); }
    });
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Error de reloj τ', min: -0.5, max: 0.5, paso: 0.005, valor: est.tau,
      formato: function (v) { return Graf.num(v, 3) + ' Ts'; },
      alCambiar: function (v) { est.tau = v; pintarTau(); }
    }));
    pintarBeta();
  }

  figGardner();
})();
