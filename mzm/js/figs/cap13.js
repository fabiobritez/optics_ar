/* cap13.js — Figuras del capítulo 13: «Compensar a fondo».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: ideal = 'ref', recibido tras la corrección = serie 1. */
(function () {
  'use strict';

  var PI = Math.PI;

  /* ——— utilidades comunes del capítulo ——— */
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }
  function pct(v) { return isFinite(v) ? Graf.num(v, 2) + ' %' : '—'; }

  /* ——— Figura: el orden importa — desbalance I-Q del TX antes o después de la fase ——— */
  function figOrdenRx() {
    var F = Graf.figura('fig-orden-rx');
    if (!F) return;
    var R0 = 1.5, R = R0;
    var P = F.paneles(2, ['Corregir antes de recuperar la fase', 'Corregir después de recuperar la fase']);
    function panel(cont, alt) {
      return Graf.crear(cont, {
        ancho: 360, alto: 340, x: [-R0, R0], y: [-R0, R0], igual: true, ejeX: 'I', ejeY: 'Q', alt: alt
      });
    }
    var A = panel(P[0], 'Constelación 16QAM corregida antes de quitar la rotación de fase del canal');
    var B = panel(P[1], 'Constelación 16QAM corregida después de quitar la rotación de fase del canal');

    /* 16QAM: niveles −1, −1/3, 1/3, 1 por eje */
    var L = [-1, -1 / 3, 1 / 3, 1], D = [];
    L.forEach(function (li) { L.forEach(function (lq) { D.push([li, lq]); }); });

    var est = { e: 15, g: 1, th: 40 };
    var lA = Graf.lectura(F.lecturas, 'EVM corrigiendo antes');
    var lB = Graf.lectura(F.lecturas, 'EVM corrigiendo después');
    var l0 = Graf.lectura(F.lecturas, 'EVM sin corregir');

    function info(p) { return 'I ' + Graf.num(p[0], 3) + ' · Q ' + Graf.num(p[1], 3); }
    function rot(p, a) {
      var c = Math.cos(a), s = Math.sin(a);
      return [c * p[0] - s * p[1], s * p[0] + c * p[1]];
    }
    function evm(Y) {
      var e = 0, ref = 0;
      for (var i = 0; i < D.length; i++) {
        e += Math.pow(Y[i][0] - D[i][0], 2) + Math.pow(Y[i][1] - D[i][1], 2);
        ref += D[i][0] * D[i][0] + D[i][1] * D[i][1];
      }
      return 100 * Math.sqrt(e / ref);
    }

    function pintar() {
      var Gq = Math.pow(10, est.g / 20), ep = est.e * PI / 180, th = est.th * PI / 180;
      var se = Math.sin(ep), ce = Math.cos(ep);
      /* W = [[1, −G·sin ε], [0, G·cos ε]] sobre (Re, Im); W⁻¹ = [[1, tan ε], [0, 1/(G·cos ε)]] */
      function W(p) { return [p[0] - Gq * se * p[1], Gq * ce * p[1]]; }
      function Winv(p) { return [p[0] + se / ce * p[1], p[1] / (Gq * ce)]; }
      var YA = [], YB = [], Y0 = [], lim = 0;
      D.forEach(function (d) {
        var x = W(d), r = rot(x, th);
        var ya = rot(Winv(r), -th), yb = Winv(rot(r, -th));
        YA.push(ya); YB.push(yb); Y0.push(rot(r, -th));
        lim = Math.max(lim, Math.abs(ya[0]), Math.abs(ya[1]), Math.abs(yb[0]), Math.abs(yb[1]));
      });
      // si alguna marca se saldría del área, se agrandan las dos escalas por igual (nunca menos de ±1,5)
      var Rn = Math.max(R0, Math.ceil(lim * 1.08 * 10) / 10);
      if (Rn !== R) { R = Rn; A.escala({ x: [-R, R], y: [-R, R] }); B.escala({ x: [-R, R], y: [-R, R] }); }

      [[A, YA], [B, YB]].forEach(function (par) {
        par[0].puntos('ideal', D, { serie: 'ref', r: 2.5, nombre: 'Ideal' });
        par[0].puntos('rx', par[1], { serie: 1, r: 4, nombre: 'Recibido tras la corrección', info: info });
      });

      lA(pct(evm(YA)));
      lB(pct(evm(YB)));
      l0(pct(evm(Y0)));
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Error de cuadratura del TX', min: -30, max: 30, paso: 0.5, valor: est.e,
      formato: function (v) { return Graf.num(v, 1) + '°'; },
      alCambiar: function (v) { est.e = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Desbalance de ganancia del TX', min: -3, max: 3, paso: 0.1, valor: est.g,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.g = v; pintar(); }
    }));
    Graf.deslizador(F.controles, {
      rotulo: 'Fase del canal', min: 0, max: 360, paso: 1, valor: est.th,
      formato: function (v) { return Graf.num(v, 0) + '°'; },
      alCambiar: function (v) { est.th = v; pintar(); }
    });
    pintar();
  }

  figOrdenRx();
})();
