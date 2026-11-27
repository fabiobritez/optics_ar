/* cap15.js — Figuras del capítulo 15: «Medir un DSP».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: curva teórica = 'ref' (punteada); curva con el ruido del transceptor = serie 1. */
(function () {
  'use strict';

  var LN10 = Math.LN10;

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / LN10; }
  function dB(v, dec) {
    if (!isFinite(v)) return v < 0 ? '−∞ dB' : '—';
    return Graf.num(v, dec == null ? 1 : dec) + ' dB';
  }
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* ln(erfc(z)) para z ≥ 0, con la aproximación de Chebyshev de Numerical Recipes (erfcc):
     error relativo de erfc < 1,2·10⁻⁷ en todo el eje. Se trabaja en logaritmo para que
     las BER muy chicas (SNR altas) no se vuelvan 0 por desborde inferior. */
  function lnErfc(z) {
    var a = Math.max(0, z), t = 1 / (1 + 0.5 * a);
    return Math.log(t) - a * a - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277))))))));
  }
  /* BER con codificación Gray en AWGN: c·erfc(√(SNR/d)), SNR = Es/N0 lineal por polarización. */
  var FORMATOS = {
    qpsk: { c: 0.5, d: 2, nombre: 'QPSK' },
    q16: { c: 3 / 8, d: 10, nombre: '16QAM' },
    q64: { c: 7 / 24, d: 42, nombre: '64QAM' }
  };
  /* log10(BER) para una SNR lineal. */
  function log10Ber(fm, snr) {
    if (!(snr > 0)) return log10(fm.c);
    return (Math.log(fm.c) + lnErfc(Math.sqrt(snr / fm.d))) / LN10;
  }
  /* SNR (dB) para la que la BER vale u (bisección; la BER baja monótonamente con la SNR). */
  function snrRequerida(fm, u) {
    var a = -10, b = 40, lu = log10(u);
    for (var i = 0; i < 80; i++) {
      var m = (a + b) / 2;
      if (log10Ber(fm, Math.pow(10, m / 10)) > lu) a = m; else b = m;
    }
    return (a + b) / 2;
  }

  /* Exponente con superíndices: −2 → «⁻²». */
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sup(n) { return String(n).split('').map(function (ch) { return SUP[ch] || ch; }).join(''); }
  /* «a × 10ⁿ» a partir de log10 del valor. */
  function cientifico(l, dec) {
    if (!isFinite(l)) return '—';
    if (dec == null) dec = 1;
    var e = Math.floor(l), m = Math.pow(10, l - e);
    if (parseFloat(m.toFixed(dec)) >= 10) { m = 1; e += 1; }
    return Graf.num(m, dec) + ' × 10' + sup(e);
  }

  /* ——— Figura: BER contra OSNR, con el piso del transceptor ——— */
  function figCascada() {
    var F = Graf.figura('fig-cascada');
    if (!F) return;
    var XA = 10, XB = 50, YA = -6, YB = 0, PISO_MIN = -15;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 400, x: [XA, XB], y: [YA, YB],
      ejeX: 'OSNR (dB, en 0,1 nm)', ejeY: 'BER',
      marcasX: [10, 15, 20, 25, 30, 35, 40, 45, 50], marcasY: [-6, -5, -4, -3, -2, -1, 0],
      fy: function (v) { return '10' + sup(Math.round(v)); },
      rotuloCursor: 'OSNR', fxCursor: function (v) { return dB(v, 1); },
      alt: 'Tasa de error de bits en función de la OSNR, teórica y con el ruido propio del transceptor'
    });
    var est = { fm: 'q16', rs: 236.4, snrT: 19, u: 2e-2 };

    var fmtBer = function (l) { return l < PISO_MIN ? '< 10' + sup(PISO_MIN) : cientifico(l, 1); };
    var lTeo = Graf.lectura(F.lecturas, 'OSNR requerida teórica');
    var lReal = Graf.lectura(F.lecturas, 'OSNR requerida real');
    var lPen = Graf.lectura(F.lecturas, 'Penalidad de implementación');
    var lPiso = Graf.lectura(F.lecturas, 'Piso de BER');

    function pintar() {
      var fm = FORMATOS[est.fm];
      var ofs = 10 * log10(est.rs / 12.5);          // OSNR − SNR (dB)
      var st = Math.pow(10, est.snrT / 10);
      function snrO(osnr) { return Math.pow(10, (osnr - ofs) / 10); }
      function teo(osnr) { return log10Ber(fm, snrO(osnr)); }
      function real(osnr) { return log10Ber(fm, 1 / (1 / snrO(osnr) + 1 / st)); }

      var lu = log10(est.u);
      G.hlinea('umb', lu, { serie: 'ref' });
      G.curva('teo', teo, { serie: 'ref', punteada: true, nombre: 'Teórica (sin ruido propio)', fmt: fmtBer, n: 400 });
      G.curva('real', real, { serie: 1, nombre: 'Con el ruido del transceptor', fmt: fmtBer, n: 400 });

      // OSNR requerida: teórica e incluyendo el ruido del transceptor
      var sReq = snrRequerida(fm, est.u), sl = Math.pow(10, sReq / 10);
      var oTeo = sReq + ofs;
      // el rótulo del umbral va a la izquierda, salvo que ahí estén los cruces
      if (oTeo < XA + 0.3 * (XB - XA)) G.texto('umbt', XB, lu, 'umbral del FEC', { suave: true, ancla: 'end', dx: -6, dy: -6 });
      else G.texto('umbt', XA, lu, 'umbral del FEC', { suave: true, dx: 6, dy: -6 });
      if (oTeo >= XA && oTeo <= XB) G.punto('pteo', oTeo, lu, { serie: 'ref', r: 4.5 }); else G.quitar('pteo');
      lTeo(dB(oTeo, 1));
      var alcanza = st > sl * (1 + 1e-9);
      if (alcanza) {
        var so = 1 / (1 / sl - 1 / st), oReal = 10 * log10(so) + ofs;
        if (oReal >= XA && oReal <= XB) G.punto('preal', oReal, lu, { serie: 1, r: 4.5 }); else G.quitar('preal');
        lReal(dB(oReal, 1));
        lPen(dB(oReal - oTeo, 2));
      } else {
        G.quitar('preal');
        lReal('no alcanza el umbral');
        lPen('—');
      }
      var lp = log10Ber(fm, st);
      lPiso(lp < PISO_MIN ? '< 10' + sup(PISO_MIN) : cientifico(lp, 1));
    }

    Graf.opciones(F.controles, {
      rotulo: 'Formato', valor: est.fm,
      opciones: [['qpsk', 'QPSK'], ['q16', '16QAM'], ['q64', '64QAM']],
      alCambiar: function (v) { est.fm = v; pintar(); }
    });
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs,
      formato: function (v) { return Graf.num(v, 1) + ' GBd'; },
      alCambiar: function (v) { est.rs = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'SNR propia del transceptor', min: 12, max: 35, paso: 0.1, valor: est.snrT,
      formato: function (v) { return dB(v, 1); },
      alCambiar: function (v) { est.snrT = v; pintar(); }
    }));
    Graf.opciones(F.controles, {
      rotulo: 'Umbral del FEC', valor: est.u,
      opciones: [[1.25e-2, '1,25 × 10⁻²'], [2e-2, '2 × 10⁻²']],
      alCambiar: function (v) { est.u = v; pintar(); }
    });
    pintar();
  }

  figCascada();
})();
