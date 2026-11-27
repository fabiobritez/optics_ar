/* cap07.js — figuras del capítulo 7, «El modulador IQ».
   Convención de color: hijo I = serie 1, hijo Q = serie 2, salida = 'tinta'. */
(function () {
  'use strict';
  var PI = Math.PI;

  function fmtV(v) { return Graf.num(v, 2) + ' Vπ'; }

  /* ——— Figura: la salida del IQ como suma de dos MZM en cuadratura ——— */
  function figIqSuma() {
    var F = Graf.figura('fig-iq-suma');
    if (!F) return;
    var M = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 440, x: [-0.75, 0.75], y: [-0.75, 0.75], igual: true,
      ejeX: 'I (en fase)', ejeY: 'Q (en cuadratura)', marcasX: M, marcasY: M,
      alt: 'Suma de los campos de los MZM hijos I y Q en el plano complejo'
    });
    G.curva('zona', [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]], { serie: 'ref', punteada: true, fina: true });
    G.puntos('const', [], { serie: 'ref' });

    var lI = Graf.lectura(F.lecturas, 'I');
    var lQ = Graf.lectura(F.lecturas, 'Q');
    var lA = Graf.lectura(F.lecturas, 'Amplitud');
    var lF = Graf.lectura(F.lecturas, 'Fase');
    var lP = Graf.lectura(F.lecturas, 'Potencia de salida / entrada');

    var est = { uI: 0.6, uQ: -0.3, cons: 16 };

    function constelacion(M) {
      if (!M) { G.puntos('const', [], { serie: 'ref' }); return; }
      var m = Math.round(Math.sqrt(M)), niv = [], pts = [];
      for (var i = 0; i < m; i++) niv.push(-0.45 + 0.9 * i / (m - 1));
      niv.forEach(function (a) { niv.forEach(function (b) { pts.push([a, b]); }); });
      G.puntos('const', pts, {
        serie: 'ref', r: 2.5, sinAnillo: true, nombre: M === 4 ? 'QPSK' : M + 'QAM',
        info: function (p) { return 'I ' + Graf.num(p[0], 3) + ' · Q ' + Graf.num(p[1], 3); }
      });
    }

    function pintar() {
      var eI = Math.sin(PI * est.uI / 2), eQ = Math.sin(PI * est.uQ / 2);
      var I = eI / 2, Q = eQ / 2, amp = Math.hypot(I, Q), p = amp * amp;
      G.flecha('hi', 0, 0, I, 0, { serie: 1, nombre: 'Hijo I' });
      G.flecha('hq', I, 0, I, Q, { serie: 2, nombre: 'Hijo Q (girado 90°)' });
      G.flecha('sal', 0, 0, I, Q, { serie: 'tinta', nombre: 'Salida', grosor: 2.5 });
      lI(Graf.num(I, 3));
      lQ(Graf.num(Q, 3));
      lA(Graf.num(amp, 3));
      lF(amp < 1e-6 ? '—' : Graf.num(Math.atan2(Q, I) * 180 / PI, 1) + '°');
      lP(p < 1e-6 ? '< −60 dB' : Graf.num(10 * Math.log10(p), 2) + ' dB');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'u del hijo I', min: -1, max: 1, paso: 0.01, valor: est.uI, formato: fmtV,
      alCambiar: function (v) { est.uI = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'u del hijo Q', min: -1, max: 1, paso: 0.01, valor: est.uQ, formato: fmtV,
      alCambiar: function (v) { est.uQ = v; pintar(); }
    });
    var cCons = Graf.opciones(F.controles, {
      rotulo: 'Constelación de fondo', opciones: [[0, 'Ninguna'], [4, 'QPSK'], [16, '16QAM'], [64, '64QAM']], valor: est.cons,
      alCambiar: function (c) { est.cons = c; constelacion(c); }
    });
    cCons.el.style.flexWrap = 'wrap'; // en celular, que los botones bajen bajo el rótulo
    constelacion(est.cons);
    pintar();
  }

  figIqSuma();
})();
