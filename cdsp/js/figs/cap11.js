/* cap11.js — Figuras del capítulo 11: «Decidir, demapear y corregir».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: bit de signo = serie 1, bit de amplitud = serie 2;
   en la figura del FEC, RS(255,239) = serie 1, RS(544,514) = serie 2, sin FEC = 'ref'. */
(function () {
  'use strict';

  var LN10 = Math.LN10;

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / LN10; }
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }
  /* Exponente en superíndice: −15 → «⁻¹⁵». */
  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function sup(n) {
    var s = String(Math.round(n)), out = '';
    for (var i = 0; i < s.length; i++) out += s[i] === '-' ? '⁻' : SUP[+s[i]];
    return out;
  }
  /* Potencia de diez como rótulo de eje: −3 → «10⁻³», 0 → «1». */
  function pot10(v) { return Math.abs(v) < 1e-9 ? '1' : '10' + sup(v); }
  /* Notación «a × 10ⁿ» a partir del logaritmo decimal del valor. */
  function cientifica(lv, dec) {
    if (!isFinite(lv)) return '—';
    var e = Math.floor(lv + 1e-12), a = Math.pow(10, lv - e);
    dec = dec == null ? 1 : dec;
    if (parseFloat(a.toFixed(dec)) >= 10) { a = 1; e += 1; }
    return Graf.num(a, dec) + ' × 10' + sup(e);
  }
  /* Lectura cuyo valor puede llevar exponentes («10⁻¹⁵»): en la letra con serifa de las
     lecturas varios superíndices Unicode caen en otra fuente, así que se pasan a <sup>. */
  var NORMAL = { '⁻': '−' };
  for (var d = 0; d < 10; d++) NORMAL[SUP[d]] = String(d);
  function lecturaSup(cont, rotulo) {
    Graf.lectura(cont, rotulo);
    var out = cont.lastChild.querySelector('output');
    return function (txt) {
      out.innerHTML = String(txt).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, function (m) {
          return '<sup>' + m.split('').map(function (c) { return NORMAL[c]; }).join('') + '</sup>';
        });
    };
  }
  /* ln(Σ e^{v_i}) sin desbordes. */
  function lse(arr) {
    var m = -Infinity, s = 0, i;
    for (i = 0; i < arr.length; i++) if (arr[i] > m) m = arr[i];
    if (!isFinite(m)) return m;
    for (i = 0; i < arr.length; i++) s += Math.exp(arr[i] - m);
    return m + Math.log(s);
  }

  /* ——— Figura: LLR de cada bit de una dimensión de 16QAM ——— */
  function figLLR() {
    var F = Graf.figura('fig-llr');
    if (!F) return;
    var R10 = Math.sqrt(10), LIM = 20;
    /* niveles con su etiqueta Gray (bit1 bit0) */
    var NIV = [[-3 / R10, '00'], [-1 / R10, '01'], [1 / R10, '11'], [3 / R10, '10']];
    var est = { snr: 12, y: 0.45, maxlog: false };

    /* LLR del bit j (1 = signo, 0 = amplitud) para el valor recibido y y varianza s2. */
    function llr(y, s2, j, maxlog) {
      var m0 = [], m1 = [];
      NIV.forEach(function (n) {
        var d = y - n[0], met = -d * d / (2 * s2);
        var b = n[1].charAt(j === 1 ? 0 : 1);
        (b === '0' ? m0 : m1).push(met);
      });
      if (maxlog) return Math.max.apply(null, m0) - Math.max.apply(null, m1);
      return lse(m0) - lse(m1);
    }
    function s2() { return 1 / (2 * Math.pow(10, est.snr / 10)); }
    function recorte(v) { return Math.max(-LIM, Math.min(LIM, v)); }

    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 380, x: [-1.5, 1.5], y: [-LIM, LIM], ma: 34,
      ejeX: 'Valor recibido y', ejeY: 'LLR',
      marcasX: [-1, -0.5, 0, 0.5, 1], marcasY: [-20, -15, -10, -5, 0, 5, 10, 15, 20],
      rotuloCursor: 'y', fxCursor: function (v) { return Graf.num(v, 3); },
      alt: 'Razón de verosimilitud logarítmica de los dos bits de una componente de 16QAM en función del valor recibido'
    });
    NIV.forEach(function (n, i) {
      G.vlinea('n' + i, n[0], { serie: 'ref' });
      G.texto('nt' + i, n[0], LIM, n[1], { suave: true, ancla: 'middle', dy: -7 });
    });
    var fmt = function (v) { return Graf.num(v, 2); };

    var lS = Graf.lectura(F.lecturas, 'LLR del bit de signo');
    var lA = Graf.lectura(F.lecturas, 'LLR del bit de amplitud');
    var lD = Graf.lectura(F.lecturas, 'Decisión dura');
    var lC = Graf.lectura(F.lecturas, 'Confianza');

    function pct(p) { return p > 0.99995 ? '> 99,99 %' : Graf.num(100 * p, 2) + ' %'; }
    /* Probabilidad de que el bit decidido sea el correcto, dada su LLR = ln(P0/P1). */
    function acierto(L, bit) { return 1 / (1 + Math.exp(bit === '0' ? -L : L)); }

    function curvas() {
      var v = s2();
      G.curva('sig', function (y) { return recorte(llr(y, v, 1, false)); }, { serie: 1, nombre: 'Bit de signo (bit 1)', fmt: fmt, n: 600 });
      G.curva('amp', function (y) { return recorte(llr(y, v, 0, false)); }, { serie: 2, nombre: 'Bit de amplitud (bit 0)', fmt: fmt, n: 600 });
      if (est.maxlog) {
        G.curva('sigm', function (y) { return recorte(llr(y, v, 1, true)); }, { serie: 'ref', punteada: true, nombre: 'Max-log', fmt: fmt, n: 600 });
        G.curva('ampm', function (y) { return recorte(llr(y, v, 0, true)); }, { serie: 'ref', punteada: true, nombre: 'Max-log', fmt: fmt, n: 600 });
      } else { G.quitar('sigm'); G.quitar('ampm'); }
    }
    function marca() {
      var v = s2(), y = est.y;
      var Ls = llr(y, v, 1, false), La = llr(y, v, 0, false);
      G.vlinea('y', y, { serie: 'tinta', fina: false, grosor: 1.5 });
      G.punto('ps', y, recorte(Ls), { serie: 1 });
      G.punto('pa', y, recorte(La), { serie: 2 });
      if (est.maxlog) {
        lS(Graf.num(Ls, 2) + ' (max-log ' + Graf.num(llr(y, v, 1, true), 2) + ')');
        lA(Graf.num(La, 2) + ' (max-log ' + Graf.num(llr(y, v, 0, true), 2) + ')');
      } else { lS(Graf.num(Ls, 2)); lA(Graf.num(La, 2)); }
      var k = Math.max(0, Math.min(3, Math.round((y * R10 + 3) / 2))), bits = NIV[k][1];
      lD(bits);
      lC('signo ' + pct(acierto(Ls, bits.charAt(0))) + ' · amplitud ' + pct(acierto(La, bits.charAt(1))));
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'SNR', min: 4, max: 24, paso: 0.1, valor: est.snr,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.snr = v; curvas(); marca(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Valor recibido y', min: -1.5, max: 1.5, paso: 0.005, valor: est.y,
      formato: function (v) { return Graf.num(v, 3); },
      alCambiar: function (v) { est.y = v; marca(); }
    }));
    Graf.casilla(F.controles, {
      rotulo: 'Aproximación max-log', valor: est.maxlog,
      alCambiar: function (v) { est.maxlog = v; curvas(); marca(); }
    });
    curvas(); marca();
  }

  /* ——— Figura: Reed-Solomon con decisión dura ——— */
  function figFecDuro() {
    var F = Graf.figura('fig-fec-duro');
    if (!F) return;
    /* ln(k!) por tabla (exacto en doble precisión; equivale a lgamma(k + 1)) */
    var LF = [0];
    for (var k = 1; k <= 600; k++) LF[k] = LF[k - 1] + Math.log(k);

    var COD = [
      { n: 255, k: 239, m: 8, nombre: 'RS(255,239)', serie: 1 },
      { n: 544, k: 514, m: 10, nombre: 'RS(544,514)', serie: 2 }
    ];
    /* log10 de la BER de salida para log10 de la BER de entrada lp. */
    function berSalida(c, lp) {
      var p = Math.pow(10, lp), n = c.n, t = (c.n - c.k) / 2;
      var lq = c.m * Math.log1p(-p);            // ln(1 − p_s)
      var ps = -Math.expm1(lq), lps = Math.log(ps);
      var a = [];
      for (var i = t + 1; i <= n; i++) a.push(Math.log(i / n) + LF[n] - LF[i] - LF[n - i] + i * lps + (n - i) * lq);
      return (Math.log(p / ps) + lse(a)) / LN10;
    }
    function umbral(c, obj) {
      var a = -8, b = -1;
      for (var j = 0; j < 60; j++) { var mm = (a + b) / 2; if (berSalida(c, mm) > obj) b = mm; else a = mm; }
      return (a + b) / 2;
    }
    function fmtBer(lv) { return lv < -30 ? '< 10⁻³⁰' : cientifica(lv, 1); }

    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 400, x: [-5, -1.5], y: [-18, 0],
      ejeX: 'BER de entrada (antes del FEC)', ejeY: 'BER de salida (después del FEC)',
      marcasX: [-5, -4, -3, -2], marcasY: [-15, -12, -9, -6, -3, 0], fx: pot10, fy: pot10,
      rotuloCursor: 'BER de entrada', fxCursor: function (v) { return cientifica(v, 1); },
      alt: 'BER de salida de dos códigos Reed-Solomon con decisión dura en función de la BER de entrada'
    });
    G.hlinea('obj', -15, { serie: 'ref' });
    G.texto('objt', -1.5, -15, 'objetivo 10⁻¹⁵', { suave: true, ancla: 'end', dx: -6, dy: -6 * G.escalaTexto });
    G.curva('sin', function (x) { return x; }, { serie: 'ref', punteada: true, nombre: 'Sin FEC', fmt: fmtBer });
    COD.forEach(function (c, i) {
      G.curva('c' + i, function (x) { return berSalida(c, x); }, { serie: c.serie, nombre: c.nombre, fmt: fmtBer, n: 400 });
    });

    var lB = lecturaSup(F.lecturas, 'BER de salida: RS(255,239) / RS(544,514)');
    var lU = lecturaSup(F.lecturas, 'Umbral para 10⁻¹⁵');
    var lO = Graf.lectura(F.lecturas, 'Overhead');
    lU(COD.map(function (c) { return cientifica(umbral(c, -15), 1); }).join(' / '));
    lO(COD.map(function (c) { return Graf.num(100 * (c.n / c.k - 1), 2) + ' %'; }).join(' / '));

    function pintar(lp) {
      G.vlinea('p', lp);
      var vals = COD.map(function (c, i) {
        var v = berSalida(c, lp);
        if (v >= -18) G.punto('m' + i, lp, v, { serie: c.serie });
        else G.quitar('m' + i);
        return v;
      });
      lB(vals.map(fmtBer).join(' / '));
    }
    var L0 = log10(2e-4);
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'BER de entrada', min: -5, max: -1.5, paso: 'any', valor: L0,
      formato: function (v) { return cientifica(v, 1); }, alCambiar: pintar
    }));
    pintar(L0);
  }

  figLLR();
  figFecDuro();
})();
