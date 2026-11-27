/* cap08.js — «El modulador real»: figuras interactivas.
   Requiere js/graf.js. Figuras: fig-ancho-banda, fig-extincion. */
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

  var VPIL = 2.5;          // producto Vπ·L supuesto (V·cm)
  var C0 = 299792458;      // velocidad de la luz (m/s)

  function dB(v, dec) { return Graf.num(v, dec == null ? 1 : dec) + ' dB'; }

  /* ——— Figura: respuesta EO de un electrodo de onda viajera ——— */
  function figAnchoBanda() {
    var F = Graf.figura('fig-ancho-banda');
    if (!F) return;

    var G = Graf.crear(F.lienzo, {
      x: [0, 120], y: [-12, 1],
      ejeX: 'Frecuencia (GHz)', ejeY: 'Respuesta EO (dB eléctricos)',
      marcasX: [0, 20, 40, 60, 80, 100, 120], marcasY: [-12, -9, -6, -3, 0],
      rotuloCursor: 'f', fxCursor: function (v) { return Graf.num(v, 1) + ' GHz'; }
    });

    var est = { L: 10, dn: 0.10, a0: 0.70 };

    /* m(f) para la línea adaptada; f en GHz. */
    function respuesta(fGHz) {
      var Lm = est.L / 1000;
      var alfa = est.a0 * Math.sqrt(Math.max(0, fGHz)) * 100 / 8.686;   // Np/m
      var xi = 2 * Math.PI * fGHz * 1e9 * est.dn / C0;                  // rad/m
      var a = alfa * Lm / 2, b = xi * Lm / 2;
      var den = a * a + b * b;
      var raiz;
      if (den < 1e-10) raiz = 1;                                        // límite a, b → 0
      else {
        var sh = Math.sinh(a), sn = Math.sin(b);
        raiz = Math.sqrt((sh * sh + sn * sn) / den);
      }
      return Math.exp(-a) * raiz;
    }
    function respDB(f) { return 20 * Math.log10(respuesta(f)); }

    /* Primer cruce de −3 dB: barrido fino y bisección. */
    function anchoBanda() {
      var paso = 0.01, fAnt = 0, yAnt = respDB(0) + 3;
      for (var f = paso; f <= 120 + 1e-9; f += paso) {
        var y = respDB(f) + 3;
        if (y <= 0 && yAnt > 0) {
          var lo = fAnt, hi = f;
          for (var i = 0; i < 40; i++) {
            var mid = (lo + hi) / 2;
            if (respDB(mid) + 3 > 0) lo = mid; else hi = mid;
          }
          return (lo + hi) / 2;
        }
        fAnt = f; yAnt = y;
      }
      return null;
    }

    G.hlinea('m3', -3, { punteada: true });
    G.texto('m3t', 119, -3, '−3 dB', { ancla: 'end', dy: -6, suave: true });

    var lBW = Graf.lectura(F.lecturas, 'Ancho de banda (−3 dB)');
    var lVpi = lecturaSimb(F.lecturas, 'Vπ (con VπL = 2,5 V·cm)', /(π|cm)/);
    var lFom = lecturaSimb(F.lecturas, 'BW / Vπ', /(π)/);

    function pintar() {
      G.curva('resp', respDB, { serie: 1, nombre: 'Respuesta EO', n: 480,
        fmt: function (v) { return Graf.num(v, 1) + ' dB'; } });
      var bw = anchoBanda();
      var vpi = 10 * VPIL / est.L;
      if (bw != null) {
        G.punto('bw', bw, -3, { serie: 1, r: 4.5 });
        lBW(Graf.num(bw, 1) + ' GHz');
        lFom(Graf.num(bw / vpi, 1) + ' GHz/V');
      } else {
        G.quitar('bw');
        lBW('> 120 GHz');
        lFom('> ' + Graf.num(120 / vpi, 1) + ' GHz/V');
      }
      lVpi(Graf.num(vpi, 2) + ' V');
    }

    Graf.deslizador(F.controles, { rotulo: 'Longitud L', min: 1, max: 40, paso: 0.5, valor: est.L,
      formato: function (v) { return Graf.num(v, 1) + ' mm'; },
      alCambiar: function (v) { est.L = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Desajuste de índices Δn', min: 0, max: 1.5, paso: 0.01, valor: est.dn,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.dn = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Pérdida de RF α₀', min: 0, max: 1.5, paso: 0.01, valor: est.a0,
      formato: function (v) { return Graf.num(v, 2) + ' dB/(cm·√GHz)'; },
      alCambiar: function (v) { est.a0 = v; pintar(); } });

    pintar();
  }

  /* ——— Figura: relación de extinción finita ——— */
  function figExtincion() {
    var F = Graf.figura('fig-extincion');
    if (!F) return;
    var P = F.paneles(2, ['Potencia de salida (dB)', 'Fasores en el nulo']);

    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-2, 2], y: [-50, 2],
      ejeX: 'v / Vπ', ejeY: 'Relativa al pico (dB)',
      marcasX: [-2, -1, 0, 1, 2], marcasY: [-50, -40, -30, -20, -10, 0],
      rotuloCursor: 'v / Vπ', fxCursor: function (v) { return Graf.num(v, 2); }
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [-0.45, 0.45], y: [-0.15, 1.1], igual: true,
      ejeX: 'Re (eje de la señal)', ejeY: 'Im (en cuadratura)', cursor: false,
      marcasX: [-0.4, -0.2, 0, 0.2, 0.4], marcasY: [0, 0.5, 1]
    });

    var fmtDB = function (v) { return v <= -59.9 ? '< −60 dB' : Graf.num(v, 1) + ' dB'; };
    A.curva('ideal', function (x) {
      var c = Math.cos(Math.PI * x / 2);
      return Math.max(-60, 10 * Math.log10(c * c));
    }, { serie: 'ref', punteada: true, nombre: 'Ideal', n: 800, fmt: fmtDB });

    var lRep = Graf.lectura(F.lecturas, 'Reparto de potencia entre brazos');
    var lRes = Graf.lectura(F.lecturas, 'Campo residual en el nulo');
    var lPiso = Graf.lectura(F.lecturas, 'Piso de potencia');

    function pintar(ER) {
      var k = Math.pow(10, ER / 20);
      var g = (k - 1) / (k + 1);
      var norm = (1 + g) * (1 + g);
      A.curva('real', function (x) {
        return 10 * Math.log10((1 + g * g + 2 * g * Math.cos(Math.PI * x)) / norm);
      }, { serie: 2, nombre: 'MZM real', n: 800, fmt: fmtDB });

      var a1 = 1 / (1 + g), a2 = g / (1 + g), r = a1 - a2;
      // En el nulo (push-pull, fases ±90°): brazo 1 = +j·a1, brazo 2 = −j·a2.
      // El residuo j·(a1 − a2) queda sobre el eje imaginario: en cuadratura con la señal.
      B.segmento('u1', -0.06, a1, 0.06, a1, { punteada: true });
      B.segmento('u2', 0.06, r, 0, r, { punteada: true });
      B.flecha('b1', -0.06, 0, -0.06, a1, { serie: 1, nombre: 'Brazo 1' });
      B.flecha('b2', 0.06, a1, 0.06, r, { serie: 3, nombre: 'Brazo 2' });
      B.flecha('res', 0, 0, 0, r, { serie: 'tinta', nombre: 'Residuo' });

      var p1 = 1 / (1 + g * g);
      lRep(Graf.num(100 * p1, 1) + ' % / ' + Graf.num(100 * (1 - p1), 1) + ' %');
      lRes(Graf.num(100 * (1 - g) / (1 + g), 2) + ' %');
      lPiso(Graf.num(-ER, 1) + ' dB');
    }

    Graf.deslizador(F.controles, { rotulo: 'Relación de extinción', min: 10, max: 45, paso: 0.5, valor: 25,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; }, alCambiar: pintar });
    pintar(25);
  }

  figAnchoBanda();
  figExtincion();
})();
