/* cap16.js — Figuras del capítulo 16: «La fibra no es lineal».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: ruido de amplificadores (ASE) = serie 1, ruido no lineal = serie 2,
   SNR total = 'tinta'. */
(function () {
  'use strict';

  /* ——— constantes del modelo (editables) ——— */
  var H_NU = 1.283e-19;      // energía del fotón a 1550 nm (J)
  var PERDIDA_DB = 16;       // pérdida por tramo: 80 km × 0,2 dB/km (dB), como en la tabla del capítulo
  var LARGO_KM = 80;         // largo de cada tramo (km)
  var RS_GBD = 236.4;        // tasa de símbolos (GBd)
  var BER_UMBRAL = 2e-2;     // BER de umbral del FEC para las líneas de 16QAM y 64QAM

  var LN10 = Math.LN10;

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / LN10; }
  function dB(v, dec) {
    if (!isFinite(v)) return v < 0 ? '−∞ dB' : '—';
    return Graf.num(v, dec == null ? 1 : dec) + ' dB';
  }
  function dBm(v) { return Graf.num(v, 1) + ' dBm'; }
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* ln(erfc(z)) para z ≥ 0 (Chebyshev de Numerical Recipes, error relativo < 1,2·10⁻⁷). */
  function lnErfc(z) {
    var a = Math.max(0, z), t = 1 / (1 + 0.5 * a);
    return Math.log(t) - a * a - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277))))))));
  }
  /* SNR (dB) para la que c·erfc(√(SNR/d)) = u (bisección). */
  function snrRequerida(c, d, u) {
    var a = -10, b = 40, lu = Math.log(u);
    for (var i = 0; i < 80; i++) {
      var m = (a + b) / 2, s = Math.pow(10, m / 10);
      if (Math.log(c) + lnErfc(Math.sqrt(s / d)) > lu) a = m; else b = m;
    }
    return (a + b) / 2;
  }
  var UMB16 = snrRequerida(3 / 8, 10, BER_UMBRAL);   // ≈ 12,7 dB
  var UMB64 = snrRequerida(7 / 24, 42, BER_UMBRAL);  // ≈ 18,4 dB

  /* ——— Figura: SNR contra potencia lanzada (modelo de ruido gaussiano) ——— */
  function figGn() {
    var F = Graf.figura('fig-gn');
    if (!F) return;
    var XA = -10, XB = 12, YA = 0, YB = 35;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 400, x: [XA, XB], y: [YA, YB],
      ejeX: 'Potencia lanzada por canal (dBm)', ejeY: 'SNR (dB)',
      marcasX: [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12], marcasY: [0, 5, 10, 15, 20, 25, 30, 35],
      cero: false, rotuloCursor: 'Potencia', fxCursor: dBm,
      alt: 'Relación señal a ruido en función de la potencia lanzada: ruido de amplificadores, ruido no lineal y total'
    });
    var est = { N: 10, nf: 5, eta: -45 };   // −44,8 dB(mW⁻²) ≈ 33 W⁻²: fibra estándar, banda C llena, 236 GBd
    var fmt = function (v) { return dB(v, 1); };

    // el rótulo del óptimo va debajo del marcador: arriba pasa siempre la recta del ASE
    // umbrales de SNR (rótulo a la izquierda, sobre la línea)
    G.hlinea('u16', UMB16, { serie: 'ref', punteada: true });
    G.hlinea('u64', UMB64, { serie: 'ref', punteada: true });

    var lP = Graf.lectura(F.lecturas, 'Potencia óptima');
    var lS = Graf.lectura(F.lecturas, 'SNR máxima');
    var lR = Graf.lectura(F.lecturas, 'En el óptimo, el ruido no lineal es');
    var lA = Graf.lectura(F.lecturas, 'Alcance con 16QAM');

    function pintar() {
      var N = est.N;
      var G_lin = Math.pow(10, PERDIDA_DB / 10), Fl = Math.pow(10, est.nf / 10);
      var pase = Fl * H_NU * (G_lin - 1) * RS_GBD * 1e9 * 1e3;  // ASE por tramo (mW)
      var eta = Math.pow(10, est.eta / 10);                    // mW⁻²
      function mw(x) { return Math.pow(10, x / 10); }
      function sAse(x) { return 10 * log10(mw(x) / (N * pase)); }
      function sNli(x) { var p = mw(x); return 10 * log10(1 / (N * eta * p * p)); }
      function sTot(x) { var p = mw(x); return 10 * log10(p / (N * pase + N * eta * p * p * p)); }

      G.curva('ase', sAse, { serie: 1, nombre: 'Solo ruido de amplificadores', fmt: fmt });
      G.curva('nli', sNli, { serie: 2, nombre: 'Solo no linealidad', fmt: fmt });
      G.curva('tot', sTot, { serie: 'tinta', nombre: 'Total', fmt: fmt });

      // rótulos de los umbrales: en el extremo (izquierdo o derecho) donde ninguna curva los pisa
      [['u16t', UMB16, '16QAM'], ['u64t', UMB64, '64QAM']].forEach(function (u) {
        function holgura(x) {
          var c = u[1] + 1.3;
          return Math.min(Math.abs(sAse(x) - c), Math.abs(sNli(x) - c), Math.abs(sTot(x) - c));
        }
        if (holgura(XA + 1) >= holgura(XB - 1)) G.texto(u[0], XA, u[1], u[2], { suave: true, dx: 6, dy: -5 });
        else G.texto(u[0], XB, u[1], u[2], { suave: true, ancla: 'end', dx: -6, dy: -5 });
      });

      var pOpt = Math.pow(pase / (2 * eta), 1 / 3), xOpt = 10 * log10(pOpt), sMax = sTot(xOpt);
      G.punto('opt', xOpt, sMax, { serie: 'tinta', etiqueta: 'óptimo', ancla: 'middle', dx: 0, dy: 22 * G.escalaTexto });
      lP(dBm(xOpt));
      lS(dB(sMax, 1));

      // relación ruido no lineal / ASE en el óptimo (en teoría, exactamente 1/2)
      var rel = 10 * log10(eta * pOpt * pOpt * pOpt / pase);
      lR(Math.abs(rel + 10 * log10(2)) < 0.01 ? 'la mitad del de los amplificadores (−3 dB)' : dB(rel, 2) + ' respecto del de los amplificadores');

      // la SNR máxima baja como 1/N: N máximo = ⌊SNR_max(1 tramo) / umbral⌋
      var s1 = pOpt / (1.5 * pase), nMax = Math.floor(s1 / Math.pow(10, UMB16 / 10) + 1e-9);
      lA(nMax < 1 ? 'ni un tramo' : nMax + (nMax === 1 ? ' tramo' : ' tramos') + ' (' + Graf.num(nMax * LARGO_KM, 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' km)');
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Tramos de 80 km', min: 1, max: 40, paso: 1, valor: est.N,
      formato: function (v) { return Graf.num(v, 0); },
      alCambiar: function (v) { est.N = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Figura de ruido', min: 4, max: 7, paso: 0.1, valor: est.nf,
      formato: function (v) { return dB(v, 1); },
      alCambiar: function (v) { est.nf = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Coeficiente no lineal η', min: -55, max: -35, paso: 0.5, valor: est.eta,
      formato: function (v) { return Graf.num(v, 1) + ' dB(mW⁻²)'; },
      alCambiar: function (v) { est.eta = v; pintar(); }
    }));
    pintar();
  }

  figGn();
})();
