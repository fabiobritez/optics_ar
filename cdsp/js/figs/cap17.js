/* cap17.js — Figuras del capítulo 17: «De 1,6 T a 3,2 T».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: lo que se complica al subir la tasa = serie 2, lo que mejora = serie 3. */
(function () {
  'use strict';

  var RS_REF = 236.4;   // tasa de referencia (GBd): 1600ZR
  var SKEW_PS = 0.38;   // skew de ejemplo para la última lectura (ps)

  /* ——— utilidades comunes del capítulo ——— */
  function log2(v) { return Math.log(v) / Math.LN2; }
  function veces(v) { return '×' + Graf.num(v, 2); }
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* ——— Figura: qué crece y qué se achica al cambiar la tasa de símbolos ——— */
  function figEscala() {
    var F = Graf.figura('fig-escala');
    if (!F) return;
    /* nombre, rótulo corto del eje, exponente de r (factor = r^k), ¿empeora al subir la tasa? */
    var MAG = [
      ['Memoria de dispersión', 'Disp.', 2, true],
      ['Ancho de banda analógico', 'BW', 1, true],
      ['Muestras por ciclo de reloj', 'Paral.', 1, true],
      ['Ruido de fase por ecualización', 'EEPN', 1, true],
      ['Margen de jitter', 'Jitter', -1, true],
      ['Margen de skew', 'Skew', -1, true],
      ['Ruido de fase por símbolo', 'Fase', -1, false]
    ];
    var YM = 2.2;
    var ROT_Y = { '-2': '×¼', '-1': '×½', '0': '×1', '1': '×2', '2': '×4' };
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 400, x: [0.4, 7.6], y: [-YM, YM],
      ejeY: 'Factor respecto de 236,4 GBd (escala log₂)',
      marcasX: [1, 2, 3, 4, 5, 6, 7], marcasY: [-2, -1, 0, 1, 2],
      fx: function (v) { var m = MAG[Math.round(v) - 1]; return m ? m[1] : ''; },
      fy: function (v) { return ROT_Y[String(Math.round(v))] || ''; },
      alt: 'Factor de cambio de siete magnitudes del DSP al cambiar la tasa de símbolos respecto de 236,4 GBd'
    });
    var est = { rs: 472.8 };
    var RP = 4 * G.escalaTexto;   // radio de los puntos: crece con la letra en pantallas angostas
    var DP = (RP + 4) / (G.Y(0) - G.Y(1));   // separación del punto respecto del extremo de la barra (en log₂)

    var lT = Graf.lectura(F.lecturas, 'Tasa');
    var lM = Graf.lectura(F.lecturas, 'Memoria de dispersión');
    var lB = Graf.lectura(F.lecturas, 'Borde de banda');
    var lP = Graf.lectura(F.lecturas, 'Período de símbolo');
    var lS = Graf.lectura(F.lecturas, 'Skew de ' + Graf.num(SKEW_PS, 2) + ' ps equivale a');

    function info(p, i, grupo) { var m = grupo[i]; return m[0] + ': ' + veces(m[4]); }

    function pintar() {
      var r = est.rs / RS_REF, mal = [], bien = [], bMal = [], bBien = [], pMal = [], pBien = [];
      MAG.forEach(function (m, i) {
        var f = Math.pow(r, m[2]), y = log2(f), x = i + 1;
        var yp = y + (y >= 0 ? DP : -DP);
        var fila = [m[0], m[1], m[2], m[3], f];
        if (m[3]) { mal.push(fila); bMal.push([x, y]); pMal.push([x, yp]); }
        else { bien.push(fila); bBien.push([x, y]); pBien.push([x, yp]); }
      });
      G.barras('bmal', bMal, { serie: 2, nombre: 'Se complica', anchoPx: 24 });
      G.barras('bbien', bBien, { serie: 3, nombre: 'Mejora', anchoPx: 24 });
      G.puntos('pmal', pMal, { serie: 2, r: RP, info: function (p, i) { return info(p, i, mal); } });
      G.puntos('pbien', pBien, { serie: 3, r: RP, info: function (p, i) { return info(p, i, bien); } });

      lT(Graf.num(est.rs, 1) + ' GBd · ' + veces(r));
      lM(veces(r * r));
      lB(Graf.num(est.rs / 2, 1) + ' GHz');
      lP(Graf.num(1000 / est.rs, 2) + ' ps');
      lS(Graf.num(100 * SKEW_PS * est.rs / 1000, 1) + ' % del símbolo');
    }

    var IR = [[118.2, '800ZR · 118,2'], [236.4, '1600ZR · 236,4'], [472.8, 'el doble · 472,8']];
    function marcarIr() {
      var v = null;
      IR.forEach(function (o) { if (Math.abs(o[0] - est.rs) < 0.05) v = o[0]; });
      ir.valor = v;
    }
    var desl = envolver(Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 118, max: 480, paso: 0.1, valor: est.rs,
      formato: function (v) { return Graf.num(v, 1) + ' GBd'; },
      alCambiar: function (v) { est.rs = v; marcarIr(); pintar(); }
    }));
    var ir = Graf.opciones(F.controles, {
      rotulo: 'Ir a', valor: est.rs, opciones: IR,
      alCambiar: function (v) { est.rs = v; desl.valor = v; pintar(); }
    });
    pintar();
  }

  figEscala();
})();
