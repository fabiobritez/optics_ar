/* cap18.js — Control automático de bias: lo que ve el monitor de potencia cuando pasan datos.
   Requiere js/graf.js y js/abc.js. Figuras: fig-abc-potencia, fig-abc-fase.
   Potencia media (ABC.potencia):  P = ¼·[1 − ½·C2·(cos 2θ_I + cos 2θ_Q) + 2·cos φ·C1²·sin θ_I·sin θ_Q],
   C1 = E[cos a], C2 = E[cos 2a]. Error de bias en % de Vπ (θ = error·ABC.PCT); fase del padre en grados. */
(function () {
  'use strict';

  var PI = Math.PI;
  function fmt3(v) { return Graf.num(v, 3); }

  /* ——— Figura 18.1: la potencia media que ve el monitor, con datos ——— */
  function figPotencia() {
    var F = Graf.figura('fig-abc-potencia');
    if (!F) return;
    var P = F.paneles(2, ['Potencia media contra el bias del hijo I', 'Los dos promedios que resumen los datos']);
    var PCT = ABC.PCT;

    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-200, 200], y: [0, 0.55],
      ejeX: 'Error de bias del hijo I (% de Vπ)', ejeY: 'Potencia media (normalizada)',
      marcasX: [-200, -100, 0, 100, 200], marcasY: [0, 0.1, 0.2, 0.3, 0.4, 0.5],
      rotuloCursor: 'Bias I', fxCursor: function (v) { return Graf.num(v, 0) + ' % de Vπ'; },
      fy: function (v) { return v === 0 ? '' : Graf.auto(v, 2); },   // sin «0»: se pisaría con «−200»
      cero: false
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 1.2], y: [-1, 1],
      ejeX: 'Excursión (Vπ)', ejeY: 'Promedio',
      marcasX: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2], marcasY: [-1, -0.5, 0, 0.5, 1],
      rotuloCursor: 'Excursión', fxCursor: function (v) { return Graf.num(v, 2) + ' Vπ'; },
      fy: function (v) { return Graf.auto(v, 2); }
    });

    [[-200, 'nulo'], [-100, 'pico'], [0, 'nulo'], [100, 'pico'], [200, 'nulo']].forEach(function (r, i) {
      A.texto('rot' + i, r[0], 0.55, r[1],
        { ancla: i === 0 ? 'start' : i === 4 ? 'end' : 'middle', dx: i === 0 ? 4 : i === 4 ? -4 : 0, dy: 13, suave: true });
    });
    /* línea del cero cortada por debajo del rótulo «nulo» */
    A.segmento('eje0', 0, 0, 0, 0.49, {});
    A.curva('sin', function (e) { return ABC.potencia(e * PCT, 0, PI / 2, 1, 1); },
      { serie: 'ref', punteada: true, nombre: 'Sin datos', fmt: fmt3 });
    B.hlinea('cero', 0, { fina: true });

    var est = { fmt: '16qam', exc: 0.5 };
    var lC1 = Graf.lectura(F.lecturas, 'C₁');
    var lC2 = Graf.lectura(F.lecturas, 'C₂');
    var lNulo = Graf.lectura(F.lecturas, 'En el nulo, la potencia media es un');

    function pintar() {
      var s = ABC.estad(est.fmt, est.exc), f = est.fmt;
      A.curva('con', function (e) { return ABC.potencia(e * PCT, 0, PI / 2, s.c1, s.c2); },
        { serie: 'tinta', nombre: 'Con datos', fmt: fmt3 });

      B.curva('c2', function (x) { return ABC.estad(f, x).c2; }, { serie: 1, nombre: 'C₂ = E[cos 2a]', fmt: fmt3 });
      B.curva('c1', function (x) { return ABC.estad(f, x).c1; }, { serie: 3, nombre: 'C₁ = E[cos a]', fmt: fmt3 });
      B.vlinea('exc', est.exc, { punteada: true });
      B.punto('p2', est.exc, s.c2, { serie: 1, r: 4 });
      B.punto('p1', est.exc, s.c1, { serie: 3, r: 4 });

      lC1(Graf.num(s.c1, 3));
      lC2(Graf.num(s.c2, 3));
      lNulo(s.c2 > 0.02 ? 'mínimo' : s.c2 < -0.02 ? 'máximo' : 'valor casi plano: el monitor no ve el bias');
    }

    Graf.opciones(F.controles, { rotulo: 'Formato', valor: est.fmt,
      opciones: [['qpsk', 'QPSK'], ['16qam', '16QAM'], ['64qam', '64QAM'], ['nyquist', 'Nyquist']],
      alCambiar: function (v) { est.fmt = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Excursión', min: 0.05, max: 1.2, paso: 0.01, valor: est.exc,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; },
      alCambiar: function (v) { est.exc = v; pintar(); } });
    pintar();
  }

  /* ——— Figura 18.2: la fase del padre solo se ve si los hijos están corridos ——— */
  function figFase() {
    var F = Graf.figura('fig-abc-fase');
    if (!F) return;
    var PCT = ABC.PCT, s = ABC.estad('nyquist', 0.6), c1 = s.c1, c2 = s.c2;
    var P0 = ABC.potencia(0, 0, PI / 2, c1, c2);
    var GR = PI / 180;

    var yr = [0.98, 1.1];
    var G = Graf.crear(F.lienzo, {
      x: [0, 180], y: yr, ejeX: 'Fase del padre φ (°)', ejeY: 'Potencia media relativa P / P₀', md: 30,
      marcasX: [0, 30, 60, 90, 120, 150, 180], marcasY: 5,
      fx: function (v) { return Graf.num(v, 0) + '°'; },
      rotuloCursor: 'φ', fxCursor: function (v) { return Graf.num(v, 1) + '°'; },
      fy: function (v) { return Math.abs(v - yr[0]) < 1e-9 ? '' : Graf.auto(v, 3); }   // sin la marca de la esquina
    });
    G.vlinea('q', 90, { punteada: true });

    var est = { eI: 5, eQ: 5 };
    var lDatos = Graf.lectura(F.lecturas, 'Datos');
    lDatos('Nyquist, excursión 0,6 Vπ');
    var lVar = Graf.lectura(F.lecturas, 'Variación entre 0° y 180°');
    var lPen = Graf.lectura(F.lecturas, 'Pendiente en 90°');

    /* Eje y que se acomoda a la curva, en pasos redondos (1, 2 o 5 × 10^n) y siempre con el 1 adentro. */
    function pasoLindo(x) {
      var m = Math.pow(10, Math.floor(Math.log10(x))), r = x / m;
      return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * m;
    }
    function rango(lo, hi) {
      lo = Math.min(lo, 1); hi = Math.max(hi, 1);
      var span = Math.max(hi - lo, 0.02), paso = pasoLindo(span / 4);
      return [Math.floor((lo - 0.12 * span) / paso + 1e-9) * paso, Math.ceil((hi + 0.12 * span) / paso - 1e-9) * paso];
    }

    function pintar() {
      var tI = est.eI * PCT, tQ = est.eQ * PCT;
      function rel(fd) { return ABC.potencia(tI, tQ, fd * GR, c1, c2) / P0; }
      var p0 = rel(0), p180 = rel(180);
      var nr = rango(Math.min(p0, p180), Math.max(p0, p180));
      if (Math.abs(nr[0] - yr[0]) > 1e-9 || Math.abs(nr[1] - yr[1]) > 1e-9) {
        yr = nr; G.escala({ y: yr });
        G.vlinea('q', 90, { punteada: true });
      }
      G.curva('p', rel, { serie: 'tinta', nombre: 'Potencia media relativa', fmt: function (v) { return Graf.num(v, 4); } });

      /* P(0°) − P(180°) = C1²·sin θ_I·sin θ_Q;  dP/dφ en 90° = −½·C1²·sin θ_I·sin θ_Q (por radián) */
      var k = c1 * c1 * Math.sin(tI) * Math.sin(tQ);
      if (k === 0) { lVar('0 %: la fase no se ve'); lPen('0 % de P₀ por grado'); return; }
      /* al menos dos cifras significativas, aunque el efecto sea diminuto */
      function cifras(v, min) { return Math.min(7, Math.max(min, 1 - Math.floor(Math.log10(Math.abs(v))))); }
      var va = Math.abs(p0 - p180) * 100;
      lVar(Graf.num(va, cifras(va, 2)) + ' % de P₀');
      var pen = -0.5 * k * GR / P0 * 100;
      lPen(Graf.num(pen, cifras(pen, 3)) + ' % de P₀ por grado');
    }

    function pct(v) { return Graf.num(v, 1) + ' % de Vπ'; }
    Graf.deslizador(F.controles, { rotulo: 'Error del hijo I', min: -10, max: 10, paso: 0.1, valor: est.eI,
      formato: pct, alCambiar: function (v) { est.eI = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error del hijo Q', min: -10, max: 10, paso: 0.1, valor: est.eQ,
      formato: pct, alCambiar: function (v) { est.eQ = v; pintar(); } });
    pintar();
  }

  figPotencia();
  figFase();
})();
