/* cap05.js — Figuras del capítulo 5: «La fibra vista desde el DSP».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convenciones: polarización X = serie 1, Y = serie 2; ideal / referencia = 'ref'.
   Unidades internas en SI salvo que el nombre diga otra cosa (Rs en GBd en los controles). */
(function () {
  'use strict';

  var PI = Math.PI;
  var C = 299792458;          // m/s
  var LAM = 1550e-9;          // m
  var D = 17e-6;              // 17 ps/(nm·km) en s/m²
  var BREF = 12.5;            // GHz (0,1 nm a 1550 nm)
  var B2 = -D * LAM * LAM / (2 * PI * C);   // β2 en s²/m (≈ −21,7 ps²/km)

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / Math.LN10; }
  function dB(v, dec) {
    if (!isFinite(v)) return v < 0 ? '−∞ dB' : '+∞ dB';
    return Graf.num(v, dec == null ? 1 : dec) + ' dB';
  }
  /* Entero con separador de miles (espacio duro). */
  function miles(n) {
    var s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (n < 0 ? '−' : '') + s;
  }
  /* Redondeo a `k` cifras significativas. */
  function sig(v, k) {
    if (!v) return 0;
    var m = Math.pow(10, Math.floor(log10(Math.abs(v))) - (k - 1));
    return Math.round(v / m) * m;
  }
  /* Menor valor «lindo» (1, 1,5, 2, 2,5, 3, 4, 5, 6, 8 × 10ⁿ) mayor o igual que v. */
  function lindoArriba(v) {
    var mag = Math.pow(10, Math.floor(log10(v))), r = v / mag;
    var L = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < L.length; i++) if (r <= L[i] + 1e-9) return L[i] * mag;
    return 10 * mag;
  }
  /* Rótulos de eje compactos: 2500 → «2,5 mil». */
  function compacto(v) {
    if (Math.abs(v) >= 1000) return Graf.auto(v / 1000, 1) + ' mil';
    return Graf.auto(v, 2);
  }
  /* Notación científica con superíndices: 1,3 × 10⁻⁶. */
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function cientifico(v, dec) {
    var e = Math.floor(log10(v)), m = v / Math.pow(10, e);
    if (+m.toFixed(dec) >= 10) { m /= 10; e += 1; }
    return Graf.num(m, dec) + ' × 10' + String(e).replace(/./g, function (ch) { return SUP[ch]; });
  }
  function gbd(v) { return Graf.num(v, 1) + ' GBd'; }
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra pase a la línea siguiente. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* Generador con semilla (mulberry32) y normal estándar por Box-Muller. */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function normal(rnd) {
    var u = 1 - rnd(), v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * PI * v);
  }

  /* erfc(z) por la aproximación de Chebyshev de Numerical Recipes (error relativo < 1,2·10⁻⁷). */
  function erfc(z) {
    var a = Math.abs(z), t = 1 / (1 + 0.5 * a);
    var r = t * Math.exp(-a * a - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return z >= 0 ? r : 2 - r;
  }
  /* SNR (dB) que da una BER dada, por bisección sobre la fórmula aproximada de cada formato. */
  function snrPara(ber, f) {
    var a = -5, b = 40;
    for (var i = 0; i < 60; i++) {
      var m = (a + b) / 2;
      if (f(Math.pow(10, m / 10)) > ber) a = m; else b = m;
    }
    return (a + b) / 2;
  }
  var BER_UMBRAL = 2e-2;
  var UMBRALES = [
    ['QPSK', snrPara(BER_UMBRAL, function (s) { return 0.5 * erfc(Math.sqrt(s / 2)); })],        // ≈ 6,25 dB
    ['16QAM', snrPara(BER_UMBRAL, function (s) { return 3 / 8 * erfc(Math.sqrt(s / 10)); })],    // ≈ 12,71 dB
    ['64QAM', snrPara(BER_UMBRAL, function (s) { return 7 / 24 * erfc(Math.sqrt(s / 42)); })]    // ≈ 18,43 dB
  ];

  /* ——— Figura: de OSNR a SNR ——— */
  function figOsnr() {
    var F = Graf.figura('fig-osnr');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 340, x: [30, 480], y: [-10, 35],
      ejeX: 'Tasa de símbolos (GBd)', ejeY: 'SNR por polarización (dB)',
      marcasX: [50, 100, 150, 200, 250, 300, 350, 400, 450], marcasY: [-10, -5, 0, 5, 10, 15, 20, 25, 30, 35],
      rotuloCursor: 'Tasa', fxCursor: gbd,
      alt: 'SNR por polarización en función de la tasa de símbolos para una OSNR dada, con los umbrales de QPSK, 16QAM y 64QAM'
    });
    var est = { osnr: 26, rs: 236.4 };
    function snr(rs) { return est.osnr - 10 * log10(rs / BREF); }

    UMBRALES.forEach(function (u, i) {
      G.hlinea('u' + i, u[1]);
      G.texto('ut' + i, 480, u[1], u[0] + ' ' + Graf.num(u[1], 1) + ' dB', { suave: true, ancla: 'end', dx: -4, dy: -5 });
    });

    var lS = Graf.lectura(F.lecturas, 'SNR por polarización');
    var lM = Graf.lectura(F.lecturas, 'Margen para 16QAM');
    var lF = Graf.lectura(F.lecturas, 'Factor de conversión');

    function pintar() {
      G.curva('snr', snr, { serie: 1, nombre: 'SNR a esa OSNR', fmt: function (v) { return dB(v, 1); } });
      var s = snr(est.rs), m = s - UMBRALES[1][1];
      G.vlinea('vr', est.rs);
      // fuera del área (OSNR muy alta o muy baja) no se dibuja el marcador; la lectura sigue
      if (s >= -5 && s <= 35) G.punto('pt', est.rs, s, { serie: 1 }); else G.quitar('pt');
      lS(dB(s, 1));
      lM((m >= 0 ? '+' : '') + dB(m, 1) + (m >= 0 ? ' sobre el umbral' : ' bajo el umbral'));
      lF(dB(10 * log10(est.rs / BREF), 2));
    }
    Graf.deslizador(F.controles, {
      rotulo: 'OSNR', min: 10, max: 45, paso: 0.1, valor: est.osnr,
      formato: function (v) { return dB(v, 1); },
      alCambiar: function (v) { est.osnr = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs, formato: gbd,
      alCambiar: function (v) { est.rs = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: fase de la dispersión y memoria del filtro ——— */
  function figCd() {
    var F = Graf.figura('fig-cd');
    if (!F) return;
    var BETA = 0.1;
    var TASAS = [118.2, 236.4, 472.8], NOMBRES = ['118 GBd', '236 GBd', '472 GBd'];
    var est = { L: 120, rs: 236.4 };

    /* fase φ(f) = −β2·L·(2πf)²/2, en vueltas (φ / 2π); f en GHz, L en km */
    function vueltas(fGHz) { var w = 2 * PI * fGHz * 1e9; return -B2 * est.L * 1e3 * w * w / 2 / (2 * PI); }
    /* ensanchamiento Δτ = |D|·L·(λ²/c)·Rs, en s */
    // Sin el factor (1 + β): misma definición que el texto del capítulo (Δλ = λ²·Rs/c).
    function ensanchamiento(Lkm, rs) { return D * Lkm * 1e3 * LAM * LAM / C * rs * 1e9; }
    function simbolos(Lkm, rs) { return ensanchamiento(Lkm, rs) * rs * 1e9; }

    var P = F.paneles(2, ['Fase que agrega la fibra', 'Memoria que necesita el filtro']);
    var fe0 = (1 + BETA) * est.rs / 2;
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-fe0, fe0], y: [0, 1], mi: 56,
      ejeX: 'Frecuencia (GHz)', ejeY: 'Fase (vueltas)', fy: compacto,
      rotuloCursor: 'f', fxCursor: function (v) { return Graf.num(v, 1) + ' GHz'; },
      alt: 'Fase cuadrática que agrega la dispersión cromática dentro de la banda de la señal'
    });
    var ymaxB = 3000;
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 3000], y: [0, ymaxB], mi: 56,
      ejeX: 'Distancia (km)', ejeY: 'Ensanchamiento (símbolos)', fy: compacto,
      marcasX: [0, 500, 1000, 1500, 2000, 2500, 3000],
      rotuloCursor: 'L', fxCursor: function (v) { return miles(v) + ' km'; },
      alt: 'Ensanchamiento del pulso, en símbolos, en función de la distancia para tres tasas de símbolos'
    });
    var fmtSimb = function (v) { return miles(v) + ' símb.'; };
    TASAS.forEach(function (rs, i) {
      B.curva('t' + i, function (L) { return simbolos(L, rs); }, { serie: i + 1, nombre: NOMBRES[i], fmt: fmtSimb, n: 60 });
    });

    var lDL = Graf.lectura(F.lecturas, 'Dispersión acumulada');
    var lEn = Graf.lectura(F.lecturas, 'Ensanchamiento');
    var lTaps = Graf.lectura(F.lecturas, 'Muestras de memoria a 1,25 por símbolo');
    var lV = Graf.lectura(F.lecturas, 'Vueltas de fase en el borde de banda');

    var feA = fe0, ymaxA = 1;
    function pintar() {
      var fe = (1 + BETA) * est.rs / 2, vb = vueltas(fe);
      var ya = Math.max(1, lindoArriba(Math.max(vb, 1e-9) * 1.08));
      if (fe !== feA || ya !== ymaxA) { feA = fe; ymaxA = ya; A.escala({ x: [-fe, fe], y: [0, ya] }); }
      A.curva('fase', vueltas, { serie: 1, nombre: 'Fase de la dispersión', fmt: function (v) { return Graf.num(v, 1) + ' vueltas'; } });

      var ns = simbolos(est.L, est.rs);
      var yb = Math.max(3000, lindoArriba(ns * 1.15));
      if (yb !== ymaxB) { ymaxB = yb; B.escala({ y: [0, yb] }); }
      var k = -1;
      TASAS.forEach(function (rs, i) { if (Math.abs(rs - est.rs) < 0.05) k = i; });
      if (k < 0) {
        var rsA = est.rs;
        B.curva('tx', function (L) { return simbolos(L, rsA); }, { serie: 'tinta', fina: true, nombre: 'Tasa elegida (' + gbd(rsA) + ')', fmt: fmtSimb, n: 60 });
      } else B.quitar('tx');
      B.punto('pt', est.L, ns, { serie: k < 0 ? 'tinta' : k + 1 });

      var dt = ensanchamiento(est.L, est.rs);
      lDL(miles(17 * est.L) + ' ps/nm');
      lEn(miles(dt * 1e12) + ' ps · ' + miles(ns) + ' símbolos');
      lTaps('≈ ' + miles(Math.max(1, Math.ceil(1.25 * ns))));
      lV(vb < 10 ? Graf.num(vb, 1) : miles(vb));
    }
    Graf.deslizador(F.controles, {
      rotulo: 'Distancia', min: 0, max: 3000, paso: 10, valor: est.L,
      formato: function (v) { return miles(v) + ' km'; },
      alCambiar: function (v) { est.L = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs, formato: gbd,
      alCambiar: function (v) { est.rs = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: matriz de Jones (rotación + retardo de fase entre ejes) ——— */
  function figJones() {
    var F = Graf.figura('fig-jones');
    if (!F) return;
    var R2 = Math.SQRT1_2;
    var QPSK = [[R2, R2], [-R2, R2], [-R2, -R2], [R2, -R2]];
    var est = { th: 25, de: 40 };
    var P = F.paneles(2, ['Lo que llega por X', 'Lo que llega por Y']);
    var opc = {
      ancho: 360, alto: 320, x: [-2, 2], y: [-2, 2], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: [-2, -1, 0, 1, 2], marcasY: [-2, -1, 0, 1, 2]
    };
    opc.alt = 'Constelación recibida en la polarización X';
    var GX = Graf.crear(P[0], opc);
    opc.alt = 'Constelación recibida en la polarización Y';
    var GY = Graf.crear(P[1], opc);
    // los recibidos se crean primero (vacíos) para que los ideales queden encima y se vean
    GX.puntos('rx', [], { serie: 1, r: 4, nombre: 'Recibido por X' });
    GY.puntos('rx', [], { serie: 2, r: 4, nombre: 'Recibido por Y' });
    GX.puntos('ideal', QPSK, { serie: 'ref', r: 2, sinAnillo: true, nombre: 'QPSK ideal' });
    GY.puntos('ideal', QPSK, { serie: 'ref', r: 2, sinAnillo: true, nombre: 'QPSK ideal' });

    function signos(s) { return '(' + (s[0] > 0 ? '+' : '−') + (s[1] > 0 ? '+' : '−') + ')'; }
    var etiquetas = [];
    QPSK.forEach(function (sx) { QPSK.forEach(function (sy) { etiquetas.push('X ' + signos(sx) + ' · Y ' + signos(sy)); }); });
    function info(p, i) { return 'Enviado: ' + etiquetas[i] + '<br>I ' + Graf.num(p[0], 2) + ' · Q ' + Graf.num(p[1], 2); }

    var lP = Graf.lectura(F.lecturas, 'Potencia de X que quedó en X');
    var lD = Graf.lectura(F.lecturas, 'Diafonía');
    var lE = Graf.lectura(F.lecturas, 'Estado');

    function pintar() {
      var th = est.th * PI / 180, de = est.de * PI / 180;
      var c = Math.cos(th), s = Math.sin(th);
      if (est.th >= 90) { c = 0; s = 1; }
      var ca = Math.cos(de / 2), sa = Math.sin(de / 2);   // e^{±jδ/2} = ca ± j·sa
      var X = [], Y = [];
      QPSK.forEach(function (sx) {
        // a = e^{jδ/2}·sx
        var ar = ca * sx[0] - sa * sx[1], ai = ca * sx[1] + sa * sx[0];
        QPSK.forEach(function (sy) {
          // b = e^{−jδ/2}·sy
          var br = ca * sy[0] + sa * sy[1], bi = ca * sy[1] - sa * sy[0];
          X.push([c * ar - s * br, c * ai - s * bi]);
          Y.push([s * ar + c * br, s * ai + c * bi]);
        });
      });
      GX.puntos('rx', X, { serie: 1, r: 4, nombre: 'Recibido por X', info: info });
      GY.puntos('rx', Y, { serie: 2, r: 4, nombre: 'Recibido por Y', info: info });

      lP(Graf.num(100 * c * c, 1) + ' %');
      if (est.th <= 0) lD('−∞ dB');
      else if (est.th >= 90) lD('+∞ dB');
      else lD(dB(10 * log10((s * s) / (c * c)), 1));
      lE(est.th <= 0 ? 'sin mezcla' : est.th >= 90 ? 'sin mezcla, pero X e Y intercambiadas' : 'mezcla parcial');
    }
    Graf.deslizador(F.controles, {
      rotulo: 'Rotación θ', min: 0, max: 90, paso: 0.5, valor: est.th,
      formato: function (v) { return Graf.num(v, 1) + '°'; },
      alCambiar: function (v) { est.th = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Retardo de fase δ', min: 0, max: 360, paso: 1, valor: est.de,
      formato: function (v) { return Graf.num(v, 0) + '°'; },
      alCambiar: function (v) { est.de = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: ruido de fase del láser (caminata de Wiener) ——— */
  function figRuidoFase() {
    var F = Graf.figura('fig-ruido-fase');
    if (!F) return;
    var N = 4000, NC = 600;
    var rnd = mulberry32(20240605);
    /* Incrementos normales estándar fijos: al mover los deslizadores solo cambia σ,
       así la forma de la caminata se mantiene y se ve el efecto de escala. */
    var z = new Float64Array(N);
    for (var i = 1; i < N; i++) z[i] = normal(rnd);
    var R2 = Math.SQRT1_2;
    var QPSK = [[R2, R2], [-R2, R2], [-R2, -R2], [R2, -R2]];
    var sim = [], idx = [];
    for (i = 0; i < NC; i++) { sim.push(QPSK[Math.floor(rnd() * 4)]); idx.push(Math.floor((i + 0.5) * N / NC)); }

    var est = { lg: log10(300), rs: 236.4 };
    function dnu() { return sig(Math.pow(10, est.lg), 3); }   // kHz, redondeado a 3 cifras

    var P = F.paneles(2, ['Fase del láser a lo largo del tiempo', 'Constelación sin corregir']);
    var ymax = 20;
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [0, N], y: [-ymax, ymax],
      ejeX: 'Símbolo', ejeY: 'Fase (°)', marcasX: [0, 1000, 2000, 3000, 4000],
      rotuloCursor: 'Símbolo', fxCursor: function (v) { return miles(v); },
      alt: 'Fase del láser en función del número de símbolo'
    });
    var Bc = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [-1.6, 1.6], y: [-1.6, 1.6], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: [-1, 0, 1], marcasY: [-1, 0, 1],
      alt: 'Constelación QPSK girada por el ruido de fase, sin corrección'
    });

    var lX = Graf.lectura(F.lecturas, 'Δν·Ts');
    var lS = Graf.lectura(F.lecturas, 'Desvío de fase por símbolo');
    var lD = Graf.lectura(F.lecturas, 'Deriva en 1000 símbolos');
    var lN = Graf.lectura(F.lecturas, 'Símbolos hasta acumular 10°');

    function pintar() {
      var x = dnu() * 1e3 / (est.rs * 1e9);       // Δν·Ts
      var sg = Math.sqrt(2 * PI * x);             // desvío por símbolo (rad)
      var th = new Float64Array(N), pts = [], mx = 0;
      for (var k = 1; k < N; k++) th[k] = th[k - 1] + sg * z[k];
      for (k = 0; k < N; k++) { var g = th[k] * 180 / PI; pts.push([k, g]); mx = Math.max(mx, Math.abs(g)); }
      var ym = Math.max(20, lindoArriba(mx * 1.08));
      if (ym !== ymax) { ymax = ym; A.escala({ y: [-ym, ym] }); }
      A.curva('fase', pts, { serie: 1, nombre: 'Fase', fmt: function (v) { return Graf.num(v, 1) + '°'; } });

      var nube = [];
      for (k = 0; k < NC; k++) {
        var t = th[idx[k]], c = Math.cos(t), s = Math.sin(t), q = sim[k];
        nube.push([q[0] * c - q[1] * s, q[0] * s + q[1] * c]);
      }
      Bc.puntos('rx', nube, { serie: 1, r: 1.8, opacidad: 0.5, sinAnillo: true, nombre: 'Símbolos recibidos' });
      Bc.puntos('ideal', QPSK, { serie: 'tinta', r: 3.5, nombre: 'QPSK ideal' });

      var sgd = sg * 180 / PI;
      lX(cientifico(x, 1));
      lS(Graf.num(sgd, 3) + '°');
      lD(Graf.num(Math.sqrt(1000) * sgd, 2) + '°');
      lN('≈ ' + miles(sig(Math.pow(10 / sgd, 2), 3)));
    }
    envolver(Graf.deslizador(F.controles, {
      // el control mueve log10(Δν / kHz); paso libre para que los extremos sean 10 y 5000 kHz exactos
      rotulo: 'Ancho de línea total Δν', min: 1, max: log10(5000), paso: 'any', valor: est.lg,
      formato: function (v) { var k = sig(Math.pow(10, v), 3); return (k < 100 ? Graf.auto(k, 1) : miles(k)) + ' kHz'; },
      alCambiar: function (v) { est.lg = v; pintar(); }
    }));
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs, formato: gbd,
      alCambiar: function (v) { est.rs = v; pintar(); }
    });
    pintar();
  }

  figOsnr();
  figCd();
  figJones();
  figRuidoFase();
})();
