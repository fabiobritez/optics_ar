/* cap03.js — Figuras del capítulo 3, «Interferencia».
   Requiere js/graf.js.
   Colores del capítulo: Haz 1 / Puerto 1 → serie 1; Haz 2 / Puerto 2 → serie 2; Potencia → serie 3. */
(function () {
  'use strict';

  /* Lectura cuyo rótulo conserva minúsculas en letras griegas y unidades (el CSS pasa
     .rotulo a mayúsculas, y «φ» → «Φ», «Vπ» → «VΠ», «dB» → «DB» cambiarían el sentido). */
  function lectura(cont, rot) {
    var fn = Graf.lectura(cont, '');
    var sp = cont.lastChild.querySelector('.rotulo');
    rot.split(/([\u0370-\u03ff]+|dB|cos|sin)/).forEach(function (t, i) {
      if (!t) return;
      if (i % 2) Graf.html('span', null, sp, t).style.textTransform = 'none';
      else sp.appendChild(document.createTextNode(t));
    });
    return fn;
  }

  var RAD = Math.PI / 180;
  var MARCAS_FASE = [0, 180, 360, 540, 720];

  function circulo(cx, cy, r) {
    var pts = [];
    for (var i = 0; i <= 120; i++) pts.push([cx + r * Math.cos(i * Math.PI / 60), cy + r * Math.sin(i * Math.PI / 60)]);
    return pts;
  }
  function grados(v) { return Graf.auto(v, 0) + '°'; }
  /* Potencia relativa en dB; por debajo de −60 dB (o cero) se muestra como cota. */
  function dB(p) {
    if (!(p > 0)) return '−∞ dB';
    var d = 10 * Math.log10(p);
    return d < -60 ? '< −60 dB' : Graf.num(d, 1) + ' dB';
  }

  /* ——— Figura: suma de dos fasores ——— */
  function figSuma() {
    var F = Graf.figura('fig-suma');
    if (!F) return;
    var P = F.paneles(2, ['Suma de fasores', 'Potencia a la salida']);

    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-0.7, 1.1], y: [-0.7, 0.7], igual: true, cursor: false,
      ejeX: 'Re', ejeY: 'Im', marcasX: [-0.5, 0, 0.5, 1], marcasY: [-0.5, 0, 0.5]
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 720], y: [0, 1.05], marcasX: MARCAS_FASE, marcasY: [0, 0.25, 0.5, 0.75, 1],
      ejeX: 'Diferencia de fase Δφ', ejeY: 'Potencia (normalizada)', fx: grados, rotuloCursor: 'Δφ',
      fy: function (v) { return Graf.auto(v, 2); }, leyenda: true
    });

    var lC = lectura(F.lecturas, '|Campo|');
    var lP = lectura(F.lecturas, 'Potencia');
    var lD = lectura(F.lecturas, 'Potencia (dB)');
    var lE = lectura(F.lecturas, 'Extinción máx/mín');

    var est = { d: 60, r: 1 };
    function pot(dGrados, r) { return 0.25 * (1 + r * r + 2 * r * Math.cos(dGrados * RAD)); }

    function pintar() {
      var r = est.r, d = est.d;
      var x2 = 0.5 + (r / 2) * Math.cos(d * RAD), y2 = (r / 2) * Math.sin(d * RAD);
      var p = Math.max(0, pot(d, r));

      A.curva('lugar', circulo(0.5, 0, r / 2), { serie: 'ref', punteada: true, fina: true });
      A.flecha('h1', 0, 0, 0.5, 0, { serie: 1, nombre: 'Haz 1' });
      A.flecha('h2', 0.5, 0, x2, y2, { serie: 2, nombre: 'Haz 2' });
      A.flecha('suma', 0, 0, x2, y2, { serie: 'tinta', nombre: 'Suma' });

      B.curva('pot', function (x) { return pot(x, r); }, { serie: 3, nombre: 'Potencia', n: 720 });
      B.vlinea('vd', d);
      B.punto('pd', d, p, { serie: 3 });

      lC(Graf.num(Math.sqrt(p), 2));
      lP(Graf.num(p, 2));
      lD(dB(p));
      lE(r >= 1 ? '∞' : Graf.num(20 * Math.log10((1 + r) / (1 - r)), 1) + ' dB');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Diferencia de fase Δφ', min: 0, max: 720, paso: 1, valor: est.d,
      formato: function (v) { return Graf.num(v, 0) + '°'; },
      alCambiar: function (v) { est.d = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Relación de amplitudes r', min: 0, max: 1, paso: 0.01, valor: est.r,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.r = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: los dos puertos de salida de un acoplador 2×2 ——— */
  function figPuertos() {
    var F = Graf.figura('fig-puertos');
    if (!F) return;

    var G = Graf.crear(F.lienzo, {
      x: [0, 720], y: [0, 1.1], marcasX: MARCAS_FASE, marcasY: [0, 0.25, 0.5, 0.75, 1],
      ejeX: 'Diferencia de fase Δφ', ejeY: 'Potencia (normalizada)', fx: grados, rotuloCursor: 'Δφ',
      fy: function (v) { return Graf.auto(v, 2); }
    });
    function p1(d) { var c = Math.cos(d * RAD / 2); return c * c; }
    function p2(d) { var s = Math.sin(d * RAD / 2); return s * s; }
    G.curva('p1', p1, { serie: 1, nombre: 'Puerto 1', n: 720 });
    G.curva('p2', p2, { serie: 2, nombre: 'Puerto 2', n: 720 });
    G.curva('suma', function () { return 1; }, { serie: 'ref', punteada: true, nombre: 'Suma', n: 2 });

    var l1 = lectura(F.lecturas, 'Puerto 1');
    var l2 = lectura(F.lecturas, 'Puerto 2');
    var lS = lectura(F.lecturas, 'Suma');

    function pintar(d) {
      var a = p1(d), b = p2(d);
      G.vlinea('vd', d);
      G.punto('m1', d, a, { serie: 1 });
      G.punto('m2', d, b, { serie: 2 });
      l1(Graf.num(a, 2));
      l2(Graf.num(b, 2));
      lS(Graf.num(a + b, 2));
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Diferencia de fase Δφ', min: 0, max: 720, paso: 1, valor: 120,
      formato: function (v) { return Graf.num(v, 0) + '°'; },
      alCambiar: pintar
    });
    pintar(120);
  }

  figSuma();
  figPuertos();
})();
