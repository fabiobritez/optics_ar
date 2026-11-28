/* cap20.js — Figuras del capítulo 20: el mapper GMP.
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: Cm = serie 1; relación exacta de tasas = 'ref'; casilleros de relleno = 'tinta'. */
(function () {
  'use strict';

  /* Separador de miles (espacio fino que no corta) solo desde 5 cifras: «10 216», pero «2555». */
  function miles(s) {
    var m = /^([−+]?)(\d+)(.*)$/.exec(s);
    if (!m || m[2].length < 5) return s;
    return m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + m[3];
  }
  function conSigno(v, dec) {
    var s = Graf.num(v, dec);
    return (parseFloat(v.toFixed(dec)) > 0 ? '+' : '') + s;
  }

  /* ——— Figura: GMP, cuántos casilleros llevan datos y dónde va el relleno ——— */
  function figGmp() {
    var F = Graf.figura('fig-gmp');
    if (!F) return;

    var PM = 10220, NK = 60;
    var NORMAS = {
      '1600ZR': { cnom: 10216.2845, cli: 50, lin: 20, casillero: '4112 bits = 2,56 ns' },
      '400ZR': { cnom: 10215.910, cli: 100, lin: 20, casillero: '1028 bits = 2,56 ns' }
    };
    var est = { norma: '1600ZR', cli: 37, lin: -12 };

    /* Casilleros de relleno con la regla del acumulador: j lleva dato si (j·Cm) mod Pm < Cm. */
    function relleno(cm) {
      var out = [];
      for (var j = 1; j <= PM; j++) if ((j * cm) % PM >= cm) out.push(j);
      return out;
    }

    var Pn = F.paneles(2, ['Cm, multitrama por multitrama', 'Dónde va el relleno en una multitrama']);
    var fCm = function (v) { return miles(String(Math.round(v))); };
    var A = Graf.crear(Pn[0], {
      ancho: 360, alto: 300, x: [-0.5, NK - 0.5], y: [10215.5, 10217.5], mi: 62,
      ejeX: 'Multitrama', ejeY: 'Cm (casilleros con datos)',
      marcasX: [0, 10, 20, 30, 40, 50], marcasY: [10216, 10217], fy: fCm, cero: false,
      rotuloCursor: 'Multitrama', fxCursor: function (v) { return String(Math.round(v)); },
      alt: 'Número de casilleros con datos en cada multitrama y su promedio'
    });
    var B = Graf.crear(Pn[1], {
      ancho: 360, alto: 300, x: [-60, PM + 60], y: [0, 2], mi: 18, md: 22, cursor: false, cero: false,
      ejeX: 'Casillero', marcasX: [1, 2555, 5110, 7665, PM], marcasY: [],
      fx: function (v) { return miles(String(Math.round(v))); },
      alt: 'Posición de los casilleros de relleno dentro de una multitrama, para los dos valores de Cm'
    });

    /* Las dos tiras (renglón de arriba: Cm menor; de abajo: Cm mayor). Sin tapas en los extremos,
       para que la marca del casillero 1 no se confunda con el borde de la tira. */
    var FILAS = [{ y0: 1.18, y1: 1.42, yt: 1.66 }, { y0: 0.38, y1: 0.62, yt: 0.86 }];
    FILAS.forEach(function (f, i) {
      B.segmento('t' + i + 'a', 0.5, f.y0, PM + 0.5, f.y0);
      B.segmento('t' + i + 'b', 0.5, f.y1, PM + 0.5, f.y1);
    });

    var lC = Graf.lectura(F.lecturas, 'Relación de tasas');
    var lAlt = Graf.lectura(F.lecturas, 'Valores de Cm en 60 multitramas');
    var lRel = Graf.lectura(F.lecturas, 'Relleno por multitrama');
    var lDif = Graf.lectura(F.lecturas, 'Diferencia de relojes');
    var lRx = Graf.lectura(F.lecturas, 'Lo que deduce el receptor promediando 60');
    var lCas = Graf.lectura(F.lecturas, 'Un casillero');

    function pintar() {
      var N = NORMAS[est.norma];
      var c = N.cnom * (1 + est.cli * 1e-6) / (1 + est.lin * 1e-6);
      var cm = [], suma = 0, vistos = {};
      for (var k = 0; k < NK; k++) {
        var v = Math.floor((k + 1) * c) - Math.floor(k * c);
        cm.push(v); suma += v; vistos[v] = 1;
      }
      /* Los dos enteros vecinos de c, aunque c caiga justo en un entero o solo aparezca uno. */
      var lo = Math.floor(c), hi = lo + 1;

      A.escala({ y: [lo - 0.5, hi + 0.5], marcasY: [lo, hi] });
      var esc = [];
      cm.forEach(function (v, i) { esc.push([i - 0.5, v], [i + 0.5, v]); });
      A.curva('cm', esc, { serie: 1, nombre: 'Cm', fmt: fCm });
      A.curva('c', [[-0.5, c], [NK - 0.5, c]], {
        serie: 'ref', punteada: true, nombre: 'Relación exacta de tasas',
        fmt: function (v) { return miles(Graf.num(v, 3)); }
      });

      [lo, hi].forEach(function (v, i) {
        var f = FILAS[i], r = relleno(v), pts = [];
        r.forEach(function (j) { pts.push([j, f.y0 - 0.07], [j, f.y1 + 0.07], [j, NaN]); });
        B.curva('m' + i, pts, { serie: 'tinta', nombre: 'Casillero de relleno', sinCursor: true });
        B.texto('r' + i, 1, f.yt, 'Cm = ' + miles(String(v)) + ': ' + r.length + ' de relleno' +
          (vistos[v] ? '' : ' (no aparece)'), { suave: !vistos[v] });
      });

      /* Con 3 decimales, c = 10 216,9997 se leería «10 217,000» y contradiría a Cm: ahí se usan 4. */
      lC(miles(Graf.num(c, Math.floor(+c.toFixed(3)) === lo ? 3 : 4)));
      var usados = [lo, hi].filter(function (v) { return vistos[v]; });
      lAlt(usados.map(function (v) { return miles(String(v)); }).join(' y '));
      lRel(usados.map(function (v) { return PM - v; }).reverse().join(' o ') + ' casilleros de ' + miles(String(PM)));
      lDif(conSigno(est.cli - est.lin, 0) + ' ppm');
      lRx(conSigno((suma / NK / N.cnom - 1) * 1e6, 1) + ' ppm');
      lCas(N.casillero);
    }

    Graf.opciones(F.controles, {
      rotulo: 'Norma', opciones: [['1600ZR', '1600ZR'], ['400ZR', '400ZR']], valor: est.norma,
      alCambiar: function (v) {
        est.norma = v;
        var m = NORMAS[v].cli;
        dCli.input.min = -m; dCli.input.max = m;
        est.cli = Math.max(-m, Math.min(m, est.cli));
        dCli.valor = est.cli;
        pintar();
      }
    });
    var fPpm = function (v) { return conSigno(v, 0) + ' ppm'; };
    var dCli = Graf.deslizador(F.controles, {
      rotulo: 'Reloj del cliente', min: -50, max: 50, paso: 1, valor: est.cli, formato: fPpm,
      alCambiar: function (v) { est.cli = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Reloj de línea', min: -20, max: 20, paso: 1, valor: est.lin, formato: fPpm,
      alCambiar: function (v) { est.lin = v; pintar(); }
    });
    pintar();
  }

  figGmp();
})();
