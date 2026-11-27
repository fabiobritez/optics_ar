/* cap11.js — «Hoja de datos y medición»: figuras interactivas.
   Requiere js/graf.js. Figuras: fig-bessel.
   E(t) = cos(θb + m·sin ωt), θb = π·v_b/2, m = π·A/2 (v_b y A en Vπ).
   Banda n: |J_n(m)|·|cos θb| (n par, incluye la portadora) o |J_n(m)|·|sin θb| (n impar). */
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

  var PI = Math.PI, PISO = -60, NMAX = 5;
  function fmtV(v) { return Graf.num(v, 2) + ' Vπ'; }
  function fmtN(n) { return n > 0 ? '+' + n : Graf.auto(n); }
  function fmtDB(v) { return v < PISO ? '< −60 dB' : Graf.num(v, 1) + ' dB'; }

  function figBessel() {
    var F = Graf.figura('fig-bessel');
    if (!F) return;

    var marcas = [];
    for (var n = -NMAX; n <= NMAX; n++) marcas.push(n);
    var G = Graf.crear(F.lienzo, {
      x: [-NMAX - 0.6, NMAX + 0.6], y: [PISO, 0],
      ejeX: 'Banda lateral (múltiplos de la frecuencia del tono)',
      ejeY: 'Potencia relativa a la portadora sin modular (dB)',
      marcasX: marcas, marcasY: [-60, -50, -40, -30, -20, -10, 0], fx: fmtN,
      cero: false
    });

    var est = { A: 0.5, vb: -0.5 };
    var lm = lecturaSimb(F.lecturas, 'Índice m = πA/(2Vπ)', /(π|\bm\b)/);
    var lp = Graf.lectura(F.lecturas, 'Portadora');
    var l1 = Graf.lectura(F.lecturas, '1.ª banda lateral');
    var l2 = Graf.lectura(F.lecturas, '2.ª banda lateral');

    /* Nivel de la banda n en dB (puede ser −∞). */
    function nivel(n, m, tb) {
      var amp = Math.abs(Graf.besselJ(n, m)) * Math.abs(n % 2 === 0 ? Math.cos(tb) : Math.sin(tb));
      return 20 * Math.log10(amp);
    }

    function pintar() {
      var m = PI * est.A / 2, tb = PI * est.vb / 2;
      var barras = [], puntos = [], niv = {};
      for (var n = -NMAX; n <= NMAX; n++) {
        var y = nivel(n, m, tb);
        niv[n] = y;
        if (y >= PISO) { barras.push([n, y]); puntos.push([n, y]); }
      }
      G.barras('b', barras, { serie: 1, base: PISO, nombre: 'Bandas' });
      G.puntos('p', puntos, { serie: 1, r: 3.5,
        info: function (p) { return 'n = ' + fmtN(p[0]) + ' · ' + fmtDB(p[1]); } });
      lm(Graf.num(m, 3) + ' rad');
      lp(fmtDB(niv[0]));
      l1(fmtDB(niv[1]));
      l2(fmtDB(niv[2]));
    }

    var IR_A = [[0, 'Pico'], [-0.5, 'Cuadratura'], [-1, 'Nulo']];
    function marcada(v) {
      for (var i = 0; i < IR_A.length; i++) if (Math.abs(IR_A[i][0] - v) < 1e-9) return IR_A[i][0];
      return null;
    }
    Graf.deslizador(F.controles, { rotulo: 'Amplitud del tono (pico)', min: 0, max: 2, paso: 0.01, valor: est.A,
      formato: fmtV, alCambiar: function (v) { est.A = v; pintar(); } });
    var dBias = Graf.deslizador(F.controles, { rotulo: 'Bias', min: -2, max: 2, paso: 0.01, valor: est.vb,
      formato: fmtV, alCambiar: function (v) { est.vb = v; opc.valor = marcada(v); pintar(); } });
    var opc = Graf.opciones(F.controles, { rotulo: 'Ir a', opciones: IR_A, valor: marcada(est.vb),
      alCambiar: function (v) { est.vb = v; dBias.valor = v; pintar(); } });

    pintar();
  }

  figBessel();
})();
