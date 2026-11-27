/* cap12.js — Figuras del capítulo 12: «El DSP de transmisión».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: distribución con conformado = serie 1, uniforme = 'ref'. */
(function () {
  'use strict';

  function log10(v) { return Math.log(v) / Math.LN10; }
  function log2(v) { return Math.log(v) / Math.LN2; }
  function dB(v, dec) {
    if (!isFinite(v)) return v < 0 ? '−∞ dB' : '—';
    return Graf.num(v, dec == null ? 2 : dec) + ' dB';
  }
  function conSigno(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); }

  /* ——— Figura: conformado probabilístico (Maxwell-Boltzmann) sobre 64QAM ——— */
  function figPCS() {
    var F = Graf.figura('fig-pcs');
    if (!F) return;
    var NIV = [-7, -5, -3, -1, 1, 3, 5, 7], AMP = [1, 3, 5, 7];
    var R0 = 4.5;   // radio (px del viewBox) de un punto de la 64QAM uniforme
    var est = { nu: 0.03 };

    /* P(a) ∝ exp(−ν·a²), normalizada sobre los 8 niveles de una dimensión */
    function distribucion(nu) {
      var w = NIV.map(function (a) { return Math.exp(-nu * a * a); });
      var s = w.reduce(function (x, y) { return x + y; }, 0);
      return w.map(function (x) { return x / s; });
    }
    function prob(P, a) { return P[NIV.indexOf(a)]; }

    var P = F.paneles(2, ['Probabilidad de cada nivel', 'Constelación resultante']);
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-8, 8], y: [0, 0.5],
      ejeX: 'Nivel', ejeY: 'Probabilidad', marcasX: NIV, marcasY: [0, 0.1, 0.2, 0.3, 0.4, 0.5],
      alt: 'Probabilidad de cada uno de los ocho niveles de una dimensión, con conformado y uniforme'
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [-8.5, 8.5], y: [-8.5, 8.5], igual: true,
      ejeX: 'I', ejeY: 'Q', marcasX: NIV, marcasY: NIV,
      alt: 'Constelación 64QAM con el radio de cada punto proporcional a la raíz de su probabilidad'
    });

    /* Los 64 puntos se agrupan por el par de amplitudes {|I|, |Q|}: 10 clases,
       todas con la misma probabilidad dentro de la clase (una llamada a puntos por clase). */
    var CLASES = [];
    AMP.forEach(function (ai, i) {
      AMP.forEach(function (aq, j) {
        if (j < i) return;
        var pts = [];
        [-1, 1].forEach(function (si) {
          [-1, 1].forEach(function (sq) {
            pts.push([si * ai, sq * aq]);
            if (ai !== aq) pts.push([si * aq, sq * ai]);
          });
        });
        CLASES.push({ a: ai, b: aq, pts: pts });
      });
    });

    var lH = Graf.lectura(F.lecturas, 'Entropía');
    var lE = Graf.lectura(F.lecturas, 'Potencia media (respecto de la uniforme)');
    var lC = Graf.lectura(F.lecturas, 'Factor de cresta');
    var lT = Graf.lectura(F.lecturas, 'Equivale en tasa a');

    function pintar() {
      var Pd = distribucion(est.nu);
      A.barras('p', NIV.map(function (a, i) { return [a, Pd[i]]; }), { serie: 1, nombre: 'Con conformado' });
      A.puntos('u', NIV.map(function (a) { return [a, 1 / 8]; }), {
        serie: 'ref', nombre: 'Uniforme', r: 4,
        info: function (p, i) {
          return 'Nivel ' + conSigno(p[0]) + ' · con conformado <b>' + Graf.num(100 * Pd[i], 2) +
            ' %</b> · uniforme <b>12,50 %</b>';
        }
      });

      CLASES.forEach(function (c, k) {
        var p2 = prob(Pd, c.a) * prob(Pd, c.b);
        var r = Math.max(0.6, R0 * Math.sqrt(64 * p2));
        var op = {
          serie: 1, r: Math.round(r * 100) / 100, sinAnillo: true,
          info: function (p) {
            return 'I ' + conSigno(p[0]) + ' · Q ' + conSigno(p[1]) + ' · probabilidad <b>' +
              (p2 < 1e-4 ? Graf.num(100 * p2, 4) : Graf.num(100 * p2, 2)) + ' %</b>';
          }
        };
        if (k === 0) op.nombre = 'Con conformado';
        B.puntos('c' + k, c.pts, op);
      });

      var H = 0, E = 0;
      Pd.forEach(function (p, i) { if (p > 0) H -= 2 * p * log2(p); E += 2 * p * NIV[i] * NIV[i]; });
      lH(Graf.num(H, 2) + ' bits/símbolo');
      lE(dB(10 * log10(E / 42), 2));
      lC(dB(10 * log10(98 / E), 2));
      lT(H > 5.95 ? '64QAM' : H > 4.05 ? 'entre 16QAM y 64QAM' : H >= 3.95 ? '16QAM' : 'menos que 16QAM');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Conformado ν', min: 0, max: 0.12, paso: 0.001, valor: est.nu,
      formato: function (v) { return Graf.num(v, 3); },
      alCambiar: function (v) { est.nu = v; pintar(); }
    });
    pintar();
  }

  figPCS();
})();
