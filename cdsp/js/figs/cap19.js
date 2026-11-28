/* cap19.js — Figuras del capítulo 19: el corrector de errores del host, RS(544,514) «KP4».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: curva del corrector = 'tinta'; marcas de referencia = 'ref'. */
(function () {
  'use strict';

  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  /* 10 elevado a un entero, con superíndices Unicode: pot(−13) → «10⁻¹³», pot(0) → «1». */
  function pot(n) {
    if (n === 0) return '1';
    return '10' + String(n).replace(/./g, function (c) { return SUP[c] || c; });
  }
  /* Número dado por su log10, en notación científica: «8,2 × 10⁻¹³». */
  function cientifico(l10, dec) {
    var e = Math.floor(l10 + 1e-9), m = Math.pow(10, l10 - e);
    if (+m.toFixed(dec) >= 10) { e += 1; m /= 10; }
    if (e === 0) return Graf.num(m, dec);
    return Graf.num(m, dec) + ' × ' + pot(e);
  }
  function lgamma(x) {
    var c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    x -= 1;
    var a = c[0], t = x + 7.5;
    for (var i = 1; i < 9; i++) a += c[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }

  /* ——— Figura: probabilidad de palabra sin corregir de RS(544,514) ——— */
  function figKp4() {
    var F = Graf.figura('fig-kp4');
    if (!F) return;

    var N = 544, T = 15, M = 10, PMIN = -30;
    /* ln C(544, i), una sola vez */
    var lnC = new Float64Array(N + 1);
    for (var i = 0; i <= N; i++) lnC[i] = lgamma(N + 1) - lgamma(i + 1) - lgamma(N - i + 1);

    function simbolo(ber) { return -Math.expm1(M * Math.log1p(-ber)); } // p = 1 − (1 − BER)^10
    /* log10 de P = Σ_{i=16}^{544} C(544,i)·p^i·(1−p)^(544−i), sumado en logaritmos (log-sum-exp). */
    function log10P(ber) {
      var p = simbolo(ber), lp = Math.log(p), lq = Math.log1p(-p), mx = -Infinity, k, l = [];
      for (k = T + 1; k <= N; k++) { var v = lnC[k] + k * lp + (N - k) * lq; l.push(v); if (v > mx) mx = v; }
      var s = 0;
      for (k = 0; k < l.length; k++) s += Math.exp(l[k] - mx);
      return Math.min(0, (mx + Math.log(s)) / Math.LN10);
    }

    var curva = [];
    for (var j = 0; j <= 400; j++) { var x = -6 + 4 * j / 400; curva.push([x, log10P(Math.pow(10, x))]); }

    var fx = function (v) { return pot(Math.round(v)); };
    var G = Graf.crear(F.lienzo, {
      x: [-6.25, -2], y: [PMIN, 0], cero: false,
      ejeX: 'Tasa de error de bits antes del corrector', ejeY: 'Probabilidad de palabra sin corregir',
      marcasX: [-6, -5, -4, -3, -2], marcasY: [-30, -25, -20, -15, -10, -5, 0], fx: fx, fy: fx,
      rotuloCursor: 'BER', fxCursor: function (v) { return cientifico(v, 1); },
      alt: 'Probabilidad de palabra no corregible de RS(544,514) en función de la tasa de error de entrada'
    });

    var lUmb = Math.log10(2.4e-4);
    G.vlinea('v6', -6, { punteada: true });
    G.vlinea('vu', lUmb, { punteada: true });
    G.texto('t6a', -6, -26.2, 'diseño del', { dx: 6 });
    G.texto('t6b', -6, -26.2, 'enlace eléctrico', { dx: 6, dy: 15 * G.escalaTexto });
    G.texto('tua', lUmb, -2.2, 'umbral habitual', { dx: -6, ancla: 'end' });
    G.texto('tub', lUmb, -2.2, 'en Ethernet óptico', { dx: -6, dy: 15 * G.escalaTexto, ancla: 'end' });
    G.curva('rs', curva, {
      serie: 'tinta', nombre: 'RS(544,514)',
      fmt: function (v) { return v < PMIN ? '< ' + pot(PMIN) : cientifico(v, 1); }
    });

    var est = { ber: 2.4e-4, tasa: 1700 };
    var lP = Graf.lectura(F.lecturas, 'Palabras sin corregir');
    var lT = Graf.lectura(F.lecturas, 'Una cada');
    var lS = Graf.lectura(F.lecturas, 'Símbolos errados por palabra, en promedio');
    var lC = Graf.lectura(F.lecturas, 'Corrige hasta');
    lC(T + ' símbolos de ' + M + ' bits por palabra');

    function tiempo(lt) { // lt = log10 del tiempo en segundos
      var t = Math.pow(10, lt), anio = 365.25 * 86400;
      if (lt - Math.log10(anio) > 10) return 'más que la edad del universo';
      var U = [[1e-6, 1e-9, 'ns'], [1e-3, 1e-6, 'µs'], [1, 1e-3, 'ms'], [60, 1, 's'],
        [3600, 60, 'min'], [86400, 3600, 'h'], [anio, 86400, 'días'], [Infinity, anio, 'años']];
      for (var k = 0; k < U.length; k++) {
        if (t < U[k][0]) {
          var v = t / U[k][1];
          if (v >= 1e4) return cientifico(Math.log10(v), 1) + ' ' + U[k][2];
          return Graf.num(+v.toPrecision(3), v < 10 ? 2 : v < 100 ? 1 : 0) + ' ' + U[k][2];
        }
      }
    }
    function pintar() {
      var lp = log10P(est.ber), x = Math.log10(est.ber);
      if (lp >= PMIN) G.punto('pt', x, lp, { serie: 'tinta' }); else G.quitar('pt');
      lP(lp < PMIN ? '< ' + pot(PMIN) : cientifico(lp, 1));
      lT(tiempo(-(lp + Math.log10(est.tasa * 1e9 / (N * M)))));
      var s = N * simbolo(est.ber);
      lS(Graf.auto(+s.toPrecision(2), 6));
    }

    /* La BER del deslizador (en log10) se redondea a dos cifras (2,4 × 10⁻⁴),
       para que lo que se lee sea lo que se calcula. */
    function redondear(v) {
      var e = Math.floor(v + 1e-9), m = Math.round(Math.pow(10, v - e) * 10) / 10;
      return m * Math.pow(10, e);
    }
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de error antes del corrector', min: -6, max: -2, valor: Math.log10(est.ber),
      formato: function (v) { return cientifico(Math.log10(redondear(v)), 1); },
      alCambiar: function (v) { est.ber = redondear(v); pintar(); }
    });
    Graf.opciones(F.controles, {
      rotulo: 'Enlace', opciones: [[425, '400G'], [850, '800G'], [1700, '1,6 T']], valor: est.tasa,
      alCambiar: function (v) { est.tasa = v; pintar(); }
    });
    pintar();
  }

  figKp4();
})();
