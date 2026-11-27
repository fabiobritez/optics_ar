/* cap02.js — Figuras del capítulo 2, «La luz como señal».
   Requiere js/graf.js. */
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

  /* Círculo de radio r centrado en (cx, cy), como arreglo de pares para G.curva. */
  function circulo(cx, cy, r) {
    var pts = [];
    for (var i = 0; i <= 120; i++) pts.push([cx + r * Math.cos(i * Math.PI / 60), cy + r * Math.sin(i * Math.PI / 60)]);
    return pts;
  }

  /* ——— Figura: portadora y fasor ——— */
  function figPortadora() {
    var F = Graf.figura('fig-portadora');
    if (!F) return;
    var P = F.paneles(2, ['Fasor (envolvente compleja)', 'Campo en el tiempo']);

    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-1.2, 1.2], y: [-1.2, 1.2], igual: true, cursor: false, leyenda: true,
      ejeX: 'I', ejeY: 'Q', marcasX: [-1, -0.5, 0, 0.5, 1], marcasY: [-1, -0.5, 0, 0.5, 1]
    });
    A.curva('unidad', circulo(0, 0, 1), { serie: 'ref', punteada: true, fina: true });

    var T = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 3], y: [-1.2, 1.2], marcasX: [0, 1, 2, 3], marcasY: [-1, -0.5, 0, 0.5, 1],
      ejeX: 'Tiempo (períodos ópticos)', ejeY: 'Campo', rotuloCursor: 't',
      fxCursor: function (v) { return Graf.num(v, 2) + ' períodos'; },
      fy: function (v) { return Graf.auto(v, 2); }
    });

    var lI = lectura(F.lecturas, 'I = A cos φ');
    var lQ = lectura(F.lecturas, 'Q = A sin φ');
    var lP = lectura(F.lecturas, 'Potencia ∝ A²');
    var lD = lectura(F.lecturas, 'Potencia en dB');

    var est = { A: 0.8, fase: 45 };

    function pintar() {
      var a = est.A, ph = est.fase * Math.PI / 180;
      var i = a * Math.cos(ph), q = a * Math.sin(ph);

      A.segmento('proyI', i, q, i, 0, { punteada: true });
      A.segmento('proyQ', i, q, 0, q, { punteada: true });
      A.flecha('fasor', 0, 0, i, q, { serie: 1, nombre: 'Fasor' });

      T.curva('ref', function (t) { return Math.cos(2 * Math.PI * t); }, { serie: 'ref', punteada: true, nombre: 'Referencia (A = 1, φ = 0)', n: 600 });
      T.hlinea('envSup', a, {});
      T.hlinea('envInf', -a, {});
      T.curva('campo', function (t) { return a * Math.cos(2 * Math.PI * t + ph); }, { serie: 1, nombre: 'Campo E(t)', n: 600 });

      lI(Graf.num(i, 2));
      lQ(Graf.num(q, 2));
      lP(Graf.num(a * a, 2));
      lD(a > 0 ? Graf.num(10 * Math.log10(a * a), 1) + ' dB' : '−∞ dB');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Amplitud A', min: 0, max: 1, paso: 0.01, valor: est.A,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.A = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Fase φ', min: -180, max: 180, paso: 1, valor: est.fase,
      formato: function (v) { return Graf.num(v, 0) + '°'; },
      alCambiar: function (v) { est.fase = v; pintar(); }
    });
    pintar();
  }

  figPortadora();
})();
