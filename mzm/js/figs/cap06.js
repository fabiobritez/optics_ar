/* cap06.js — figuras del capítulo 6, «Modular: intensidad o campo».
   Convención de color: campo = serie 1, potencia = serie 2. */
(function () {
  'use strict';
  var PI = Math.PI;

  function fmtV(v) { return Graf.num(v, 2) + ' Vπ'; }

  /* Magnitudes del MZM ideal: función y derivada respecto de x = v/Vπ. */
  var MAG = {
    campo: {
      serie: 1, nombre: 'Campo', eje: 'Campo (normalizado)', y: [-1.35, 1.35],
      f: function (x) { return Math.cos(PI * x / 2); },
      d: function (x) { return -(PI / 2) * Math.sin(PI * x / 2); }
    },
    pot: {
      serie: 2, nombre: 'Potencia', eje: 'Potencia (normalizada)', y: [-0.1, 1.15],
      f: function (x) { var c = Math.cos(PI * x / 2); return c * c; },
      d: function (x) { return -(PI / 2) * Math.sin(PI * x); }
    }
  };

  /* Amplitud del armónico k de una muestra periódica (DFT directa). */
  function armonico(y, k) {
    var N = y.length, re = 0, im = 0;
    for (var n = 0; n < N; n++) {
      var a = 2 * PI * k * n / N;
      re += y[n] * Math.cos(a); im -= y[n] * Math.sin(a);
    }
    return Math.hypot(re, im) / N;
  }

  /* ——— Figura: excursión alrededor del bias y distorsión ——— */
  function figExcursion() {
    var F = Graf.figura('fig-excursion');
    if (!F) return;
    var P = F.paneles(2, ['Curva de transferencia', 'Salida en el tiempo']);
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-2.5, 2.5], y: MAG.campo.y, marcasX: [-2, -1, 0, 1, 2],
      ejeX: 'v / Vπ', ejeY: MAG.campo.eje, leyenda: true, alt: 'Curva de transferencia con la excursión de la señal'
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 2], y: MAG.campo.y, marcasX: [0, 0.5, 1, 1.5, 2],
      ejeX: 'Tiempo (períodos)', ejeY: MAG.campo.eje, alt: 'Salida del modulador en el tiempo'
    });

    var lMin = Graf.lectura(F.lecturas, 'Salida mín.');
    var lMax = Graf.lectura(F.lecturas, 'Salida máx.');
    var lH2 = Graf.lectura(F.lecturas, '2.º armónico (HD2)');
    var lH3 = Graf.lectura(F.lecturas, '3.er armónico (HD3)');

    var PRE = {
      imdd: { bias: -0.5, exc: 0.8, ver: 'pot' },
      coh: { bias: -1, exc: 1.6, ver: 'campo' }
    };
    var est = { bias: -1, exc: 1.6, ver: 'campo' };
    var verActual = null, cUso, cBias, cExc, cVer;

    function hd(cn, c1) {
      if (c1 < 1e-9) return '—';
      var db = 20 * Math.log10(cn / c1);
      return !(db >= -80) ? '< −80 dBc' : Graf.num(db, 1) + ' dBc';
    }

    function pintar() {
      var M = MAG[est.ver], b = est.bias, a = est.exc / 2;
      if (verActual !== est.ver) {
        A.escala({ y: M.y, ejeY: M.eje });
        B.escala({ y: M.y, ejeY: M.eje });
        verActual = est.ver;
      }
      A.banda('exc', b - a, b + a, { serie: M.serie });
      A.curva('f', M.f, { serie: M.serie, nombre: M.nombre });
      A.vlinea('vb', b);
      A.punto('pb', b, M.f(b), { serie: M.serie });

      var f0 = M.f(b), d0 = M.d(b);
      B.curva('sal', function (t) { return M.f(b + a * Math.sin(2 * PI * t)); }, { serie: M.serie, nombre: 'Salida', n: 720 });
      B.curva('lin', function (t) { return f0 + d0 * a * Math.sin(2 * PI * t); }, { serie: 'ref', punteada: true, nombre: 'Lineal ideal' });

      var N = 256, y = [], mn = Infinity, mx = -Infinity;
      for (var n = 0; n < N; n++) {
        var v = M.f(b + a * Math.sin(2 * PI * n / N));
        y.push(v);
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      lMin(Graf.num(mn, 3));
      lMax(Graf.num(mx, 3));
      var c1 = armonico(y, 1);
      lH2(hd(armonico(y, 2), c1));
      lH3(hd(armonico(y, 3), c1));

      var uso = null;
      for (var k in PRE) {
        var p = PRE[k];
        if (Math.abs(p.bias - est.bias) < 1e-9 && Math.abs(p.exc - est.exc) < 1e-9 && p.ver === est.ver) uso = k;
      }
      if (cUso) cUso.valor = uso;
    }

    cUso = Graf.opciones(F.controles, {
      rotulo: 'Uso', opciones: [['imdd', 'Cuadratura → potencia'], ['coh', 'Nulo → campo']], valor: 'coh',
      alCambiar: function (u) {
        var p = PRE[u];
        est.bias = p.bias; est.exc = p.exc; est.ver = p.ver;
        cBias.valor = p.bias; cExc.valor = p.exc; cVer.valor = p.ver;
        pintar();
      }
    });
    cBias = Graf.deslizador(F.controles, {
      rotulo: 'Bias', min: -2, max: 2, paso: 0.01, valor: est.bias, formato: fmtV,
      alCambiar: function (v) { est.bias = v; pintar(); }
    });
    cExc = Graf.deslizador(F.controles, {
      rotulo: 'Excursión pico a pico', min: 0, max: 3, paso: 0.01, valor: est.exc, formato: fmtV,
      alCambiar: function (v) { est.exc = v; pintar(); }
    });
    cVer = Graf.opciones(F.controles, {
      rotulo: 'Ver', opciones: [['campo', 'Campo'], ['pot', 'Potencia']], valor: est.ver,
      alCambiar: function (v) { est.ver = v; pintar(); }
    });
    pintar();
  }

  figExcursion();
})();
