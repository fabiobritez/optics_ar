/* cap06.js — Figuras del capítulo 6: «El receptor coherente y los conversores».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: límite por jitter = serie 1, límite por resolución = serie 2, combinado = 'tinta'. */
(function () {
  'use strict';

  var PI = Math.PI;

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / Math.LN10; }
  function dB(v, dec) {
    if (!isFinite(v)) return v < 0 ? '−∞ dB' : '+∞ dB';
    return Graf.num(v, dec == null ? 1 : dec) + ' dB';
  }
  function gbd(v) { return Graf.num(v, 1) + ' GBd'; }

  /* ——— Figura: lo que limita a un conversor rápido (jitter y bits efectivos) ——— */
  function figAdc() {
    var F = Graf.figura('fig-adc');
    if (!F) return;
    var FMIN = 1, FMAX = 240, YMIN = 0, YMAX = 60;
    // margen alto mayor: el título del eje y el rótulo «borde de banda» van en renglones distintos
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 380, x: [FMIN, FMAX], y: [YMIN, YMAX], ma: 44,
      ejeX: 'Frecuencia de la señal (GHz)', ejeY: 'SNR del conversor (dB)',
      marcasX: [1, 40, 80, 120, 160, 200, 240], marcasY: [10, 20, 30, 40, 50, 60],
      rotuloCursor: 'f', fxCursor: function (v) { return Graf.num(v, 1) + ' GHz'; },
      alt: 'SNR de un conversor analógico-digital en función de la frecuencia: límite por jitter, por resolución y combinado'
    });
    var est = { sj: 100, enob: 5.5, rs: 236.4 };

    /* SNR por jitter: −20·log10(2π·f·σj); f en GHz, σj en fs. */
    function snrJ(f) { return -20 * log10(2 * PI * f * 1e9 * est.sj * 1e-15); }
    /* SNR por resolución: 6,02·ENOB + 1,76 dB (independiente de f). */
    function snrQ() { return 6.02 * est.enob + 1.76; }
    /* Combinada: los dos ruidos se suman en potencia. */
    function snrC(f) { return -10 * log10(Math.pow(10, -snrJ(f) / 10) + Math.pow(10, -snrQ() / 10)); }
    var fmt = function (v) { return dB(v, 1); };

    var lS = Graf.lectura(F.lecturas, 'SNR combinada en el borde de banda');
    var lE = Graf.lectura(F.lecturas, 'ENOB equivalente ahí');
    var lJ = Graf.lectura(F.lecturas, 'Jitter para que no domine');

    function pintar() {
      G.curva('jit', snrJ, { serie: 1, nombre: 'Límite por jitter', fmt: fmt, n: 480 });
      G.curva('res', snrQ, { serie: 2, nombre: 'Límite por resolución', fmt: fmt, n: 2 });
      G.curva('comb', snrC, { serie: 'tinta', nombre: 'Combinado', fmt: fmt, n: 480 });

      var fb = est.rs / 2, sb = snrC(fb);
      if (fb >= FMIN && fb <= FMAX) {
        G.vlinea('borde', fb);
        // el rótulo va sobre el borde superior del área: así no lo pisa ninguna curva
        G.texto('bordet', fb, YMAX, 'borde de banda', { suave: true, dy: -6, ancla: fb > 0.85 * FMAX ? 'end' : fb < 0.15 * FMAX ? 'start' : 'middle', dx: fb < 0.15 * FMAX ? 4 : 0 });
        if (sb >= YMIN && sb <= YMAX) G.punto('pb', fb, sb, { serie: 'tinta' }); else G.quitar('pb');
      } else { G.quitar('borde'); G.quitar('bordet'); G.quitar('pb'); }

      lS(dB(sb, 1));
      lE(Graf.num((sb - 1.76) / 6.02, 2) + ' bits');
      // σj que iguala el límite por jitter con el de resolución en el borde de banda
      var sj = Math.pow(10, -snrQ() / 20) / (2 * PI * fb * 1e9) * 1e15;
      lJ((sj >= 100 ? Graf.num(sj, 0).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') : Graf.num(sj, 1)) + ' fs');
    }
    Graf.deslizador(F.controles, {
      rotulo: 'Jitter RMS del reloj σj', min: 10, max: 500, paso: 5, valor: est.sj,
      formato: function (v) { return Graf.num(v, 0) + ' fs'; },
      alCambiar: function (v) { est.sj = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Bits efectivos (ENOB)', min: 3, max: 9, paso: 0.1, valor: est.enob,
      formato: function (v) { return Graf.num(v, 1); },
      alCambiar: function (v) { est.enob = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs, formato: gbd,
      alCambiar: function (v) { est.rs = v; pintar(); }
    });
    pintar();
  }

  figAdc();
})();
