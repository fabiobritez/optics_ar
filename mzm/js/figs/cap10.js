/* cap10.js — «Mantener el bias»: figuras interactivas.
   Requiere js/graf.js. Figuras: fig-dither, fig-error.
   P(v) = cos²(πv/2) = ½ + ½·cos(πv), v en unidades de Vπ.
   Dither v(t) = v_b + d·sin θ  →  componente en sin θ: −sin(π·v_b)·J1(π·d);
   componente en cos 2θ: cos(π·v_b)·J2(π·d). */
(function () {
  'use strict';

  /* Lectura cuyo rótulo conserva minúsculas en los símbolos que casan con `re`
     (el CSS pasa los rótulos a mayúsculas: «Vπ» se volvería «VΠ»). `re` con un grupo. */
  function lecturaSimb(cont, rotulo, re) {
    var f = Graf.lectura(cont, rotulo);
    var r = cont.lastChild.querySelector('.rotulo');
    r.textContent = '';
    rotulo.split(re).forEach(function (s, i) {
      if (!s) return;
      if (i % 2) Graf.html('span', null, r, s).style.textTransform = 'none';
      else r.appendChild(document.createTextNode(s));
    });
    return f;
  }

  var PI = Math.PI;
  function pot(v) { var c = Math.cos(PI * v / 2); return c * c; }
  function fmtV(v) { return Graf.num(v, 2) + ' Vπ'; }
  var IR_A = [[0, 'Pico'], [-0.5, 'Cuadratura'], [-1, 'Nulo']];

  /* ——— Figura: el dither y lo que ve el monitor ——— */
  function figDither() {
    var F = Graf.figura('fig-dither');
    if (!F) return;
    var P = F.paneles(2, ['Punto de trabajo', 'Lo que ve el fotodiodo monitor']);

    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-2, 2], y: [0, 1.05],
      ejeX: 'v / Vπ', ejeY: 'Potencia (normalizada)', leyenda: true,   // alinea con el panel 2
      marcasX: [-2, -1, 0, 1, 2], marcasY: [0, 0.25, 0.5, 0.75, 1],
      rotuloCursor: 'v / Vπ', fxCursor: function (v) { return Graf.num(v, 2); },
      fy: function (v) { return Graf.auto(v, 2); }
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 2], y: [0, 1.05],
      ejeX: 'Tiempo (períodos del dither)', ejeY: 'Potencia (normalizada)',
      marcasX: [0, 0.5, 1, 1.5, 2], marcasY: [0, 0.25, 0.5, 0.75, 1],
      rotuloCursor: 't', fxCursor: function (v) { return Graf.num(v, 2) + ' períodos'; },
      fy: function (v) { return Graf.auto(v, 2); }
    });

    var fmt3 = function (v) { return Graf.num(v, 3); };
    A.curva('pot', pot, { serie: 2, nombre: 'Potencia', fmt: fmt3 });

    var est = { vb: -0.8, d: 0.15 };
    var lc1 = lecturaSimb(F.lecturas, 'Componente a f', /\b(2?f)\b/);
    var lc2 = lecturaSimb(F.lecturas, 'Componente a 2f', /\b(2?f)\b/);
    var lmed = Graf.lectura(F.lecturas, 'Potencia media');

    function pintar() {
      var vb = est.vb, d = est.d, m = PI * d, p0 = pot(vb);
      A.banda('exc', vb - d, vb + d, { serie: 'ref' });
      A.punto('pb', vb, p0, { serie: 2 });

      B.curva('det', function (t) { return pot(vb + d * Math.sin(2 * PI * t)); },
        { serie: 2, nombre: 'Potencia detectada', fmt: fmt3 });
      B.curva('ref', function (t) { return p0 + 0.08 * Math.sin(2 * PI * t); },
        { serie: 'ref', punteada: true, fina: true, nombre: 'Dither (referencia de fase)', fmt: fmt3 });

      var c1 = -Math.sin(PI * vb) * Graf.besselJ(1, m);
      var c2 = Math.cos(PI * vb) * Graf.besselJ(2, m);
      var med = 0.5 + 0.5 * Math.cos(PI * vb) * Graf.besselJ(0, m);
      lc1(Graf.num(c1, 3)); lc2(Graf.num(c2, 3)); lmed(Graf.num(med, 3));
    }

    var dBias = Graf.deslizador(F.controles, { rotulo: 'Bias', min: -2, max: 2, paso: 0.01, valor: est.vb,
      formato: fmtV, alCambiar: function (v) { est.vb = v; opc.valor = marcada(v); pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Amplitud del dither', min: 0.02, max: 0.4, paso: 0.01, valor: est.d,
      formato: fmtV, alCambiar: function (v) { est.d = v; pintar(); } });
    var opc = Graf.opciones(F.controles, { rotulo: 'Ir a', opciones: IR_A, valor: null,
      alCambiar: function (v) { est.vb = v; dBias.valor = v; pintar(); } });
    function marcada(v) {
      for (var i = 0; i < IR_A.length; i++) if (Math.abs(IR_A[i][0] - v) < 1e-9) return IR_A[i][0];
      return null;
    }

    pintar();
  }

  /* ——— Figura: las señales de error del lazo ——— */
  function figError() {
    var F = Graf.figura('fig-error');
    if (!F) return;

    var G = Graf.crear(F.lienzo, {
      x: [-2, 2], y: [-0.65, 0.65],
      ejeX: 'Bias / Vπ', ejeY: 'Amplitud detectada',
      marcasX: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2], marcasY: [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6],
      rotuloCursor: 'Bias', fxCursor: fmtV
    });

    [[-1, 'nulo'], [1, 'nulo'], [0, 'pico'], [-0.5, 'cuad.'], [0.5, 'cuad.']].forEach(function (r, i) {
      G.texto('rot' + i, r[0], 0.65, r[1], { ancla: 'middle', dy: -7, suave: true });
    });

    var fmt3 = function (v) { return Graf.num(v, 3); };
    function pintar(d) {
      var j1 = Graf.besselJ(1, PI * d), j2 = Graf.besselJ(2, PI * d);
      G.curva('f1', function (x) { return -Math.sin(PI * x) * j1; }, { serie: 1, nombre: 'Componente a f', fmt: fmt3 });
      G.curva('f2', function (x) { return Math.cos(PI * x) * j2; }, { serie: 3, nombre: 'Componente a 2f', fmt: fmt3 });
    }

    Graf.deslizador(F.controles, { rotulo: 'Amplitud del dither', min: 0.02, max: 0.4, paso: 0.01, valor: 0.15,
      formato: fmtV, alCambiar: pintar });
    pintar(0.15);
  }

  figDither();
  figError();
})();
