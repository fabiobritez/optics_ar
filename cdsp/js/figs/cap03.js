/* cap03.js — Figuras del capítulo 3: «Constelaciones, ruido y capacidad».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: QPSK = serie 1, 16QAM = serie 2, 64QAM = serie 3;
   puntos recibidos = serie 1; ideal / referencia = 'ref'; símbolos ideales y Shannon = 'tinta'.
   Constelaciones QAM cuadradas normalizadas a potencia media 1; SNR = Es/N0. */
(function () {
  'use strict';

  var PI = Math.PI;
  var RS = 236.4; // GBd

  function log10(v) { return Math.log(v) / Math.LN10; }
  function log2(v) { return Math.log(v) / Math.LN2; }
  function dB(v, dec) { return Graf.num(v, dec == null ? 1 : dec) + ' dB'; }
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* erfc(z) por la aproximación de Chebyshev de Numerical Recipes (erfcc):
     error relativo < 1,2·10⁻⁷ en todo el eje. Para z < 0 se usa erfc(−z) = 2 − erfc(z). */
  function erfc(z) {
    var a = Math.abs(z), t = 1 / (1 + 0.5 * a);
    var r = t * Math.exp(-a * a - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return z >= 0 ? r : 2 - r;
  }
  /* BER con mapeo Gray en AWGN; M = niveles por eje (2, 4, 8), snr lineal (Es/N0). */
  var BER_K = { 2: [0.5, 2], 4: [3 / 8, 10], 8: [7 / 24, 42] };
  function ber(M, snr) { var k = BER_K[M]; return k[0] * erfc(Math.sqrt(snr / k[1])); }
  function berDB(M, s) { return ber(M, Math.pow(10, s / 10)); }

  var NOMBRE = { 2: 'QPSK', 4: '16QAM', 8: '64QAM' };
  var SERIE = { 2: 1, 4: 2, 8: 3 };

  /* Exponente en superíndice: −3 → «⁻³». */
  function sup(n) {
    var m = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    return String(n).replace('-', '⁻').replace(/\d/g, function (d) { return m.charAt(+d); });
  }
  /* Notación «2,3 × 10⁻³». */
  function sci(v) {
    if (!(v >= 1e-15)) return '< 10⁻¹⁵';
    var n = Math.floor(log10(v)), a = Math.round(v / Math.pow(10, n) * 10) / 10;
    if (a >= 10) { a = 1; n += 1; }
    return Graf.num(a, 1) + ' × 10' + sup(n);
  }

  /* Niveles de un eje, normalizados para que la QAM cuadrada M×M tenga potencia media 1. */
  function niveles(M) {
    var esc = 1 / Math.sqrt(2 * (M * M - 1) / 3), l = [];
    for (var k = 0; k < M; k++) l.push((2 * k - (M - 1)) * esc);
    return l;
  }
  function gray(k) { return k ^ (k >> 1); }
  function unos(v) { var c = 0; while (v) { c += v & 1; v >>= 1; } return c; }
  function bitsDe(k, nb) { var s = gray(k).toString(2); while (s.length < nb) s = '0' + s; return s; }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* SNR (dB) a la que la BER del formato vale `obj` (bisección; la BER baja con la SNR). */
  function snrPara(M, obj) {
    var a = -10, b = 40;
    for (var i = 0; i < 80; i++) { var m = (a + b) / 2; if (berDB(M, m) > obj) a = m; else b = m; }
    return (a + b) / 2;
  }

  /* ——— Figura: constelación con ruido ——— */
  function figRuido() {
    var F = Graf.figura('fig-ruido');
    if (!F) return;
    var R = 1.8, N = 1500;
    // en pantallas angostas el lienzo apaisado deja la constelación diminuta: se lo hace casi cuadrado
    var w0 = F.lienzo.getBoundingClientRect().width;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: (w0 && w0 < 560) ? 680 : 460, x: [-R, R], y: [-R, R], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: [-3, -2, -1, 0, 1, 2, 3], marcasY: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5],
      alt: 'Constelación recibida con ruido gaussiano, símbolos ideales y fronteras de decisión'
    });
    var est = { M: 4, snr: 17, semilla: 1 }, muestra = null, Mantes = 0, nFront = 0;

    var lB = Graf.lectura(F.lecturas, 'Bits por símbolo');
    var lT = Graf.lectura(F.lecturas, 'BER teórica');
    var lS = Graf.lectura(F.lecturas, 'BER de esta tirada');
    var lO = Graf.lectura(F.lecturas, 'OSNR equivalente a 236,4 GBd');

    /* Una tirada: por punto, dos uniformes (símbolo I, Q) y dos normales de varianza 1.
       Se guardan aparte para que al mover la SNR los puntos solo se escalen. */
    function tirar() {
      var r = mulberry32(est.semilla * 2654435761), u = [], n = [];
      for (var i = 0; i < N; i++) {
        u.push([r(), r()]);
        var u1 = 1 - r(), u2 = r(), m = Math.sqrt(-2 * Math.log(u1));
        n.push([m * Math.cos(2 * PI * u2), m * Math.sin(2 * PI * u2)]);
      }
      muestra = { u: u, n: n };
    }

    function pintar() {
      var M = est.M, l = niveles(M), nb = log2(M), d = l[1] - l[0];
      var snr = Math.pow(10, est.snr / 10), sig = Math.sqrt(1 / snr / 2);
      // fronteras de decisión: a mitad de camino entre niveles vecinos
      var k, id = 0;
      for (k = 0; k < M - 1; k++) {
        var b = (l[k] + l[k + 1]) / 2;
        G.segmento('fv' + id, b, -10, b, 10); id++;
        G.segmento('fh' + id, -10, b, 10, b); id++;
      }
      for (k = id; k < nFront; k++) { G.quitar('fv' + k); G.quitar('fh' + k); }
      nFront = id;
      // si cambió el formato, los puntos se rehacen para quedar encima de las fronteras
      if (M !== Mantes) { G.quitar('rx'); G.quitar('id'); Mantes = M; }

      var rx = [], err = 0;
      for (var i = 0; i < N; i++) {
        var ki = Math.min(M - 1, Math.floor(muestra.u[i][0] * M));
        var kq = Math.min(M - 1, Math.floor(muestra.u[i][1] * M));
        var x = l[ki] + sig * muestra.n[i][0], y = l[kq] + sig * muestra.n[i][1];
        rx.push([x, y]);
        // decisión por mínima distancia = umbral por eje en QAM cuadrada
        var di = Math.max(0, Math.min(M - 1, Math.round((x - l[0]) / d)));
        var dq = Math.max(0, Math.min(M - 1, Math.round((y - l[0]) / d)));
        err += unos(gray(di) ^ gray(ki)) + unos(gray(dq) ^ gray(kq));
      }
      G.puntos('rx', rx, { serie: 1, r: 1.6, opacidad: 0.45, sinAnillo: true, nombre: 'Recibidos' });
      var ideal = [], et = [];
      for (var a = 0; a < M; a++) for (var c = 0; c < M; c++) { ideal.push([l[a], l[c]]); et.push(bitsDe(a, nb) + bitsDe(c, nb)); }
      G.puntos('id', ideal, {
        serie: 'tinta', r: 3, nombre: 'Símbolos ideales',
        info: function (p, j) { return 'Bits (Gray) <b>' + et[j] + '</b><br>I ' + Graf.num(p[0], 3) + ' · Q ' + Graf.num(p[1], 3); }
      });

      var nbits = N * 2 * nb;
      lB(String(2 * nb));
      lT(sci(ber(M, snr)));
      lS(err === 0 ? '0 errores en ' + nbits + ' bits' : sci(err / nbits) + ' (' + err + ' en ' + nbits + ' bits)');
      lO(dB(est.snr + 10 * log10(RS / 12.5), 1));
    }

    Graf.opciones(F.controles, {
      rotulo: 'Formato', valor: est.M, opciones: [[2, 'QPSK'], [4, '16QAM'], [8, '64QAM']],
      alCambiar: function (v) { est.M = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'SNR', min: 0, max: 32, paso: 0.1, valor: est.snr,
      formato: function (v) { return dB(v, 1); },
      alCambiar: function (v) { est.snr = v; pintar(); }
    });
    var bot = Graf.html('button', 'boton', F.controles, 'Otra tirada');
    bot.type = 'button';
    bot.addEventListener('click', function () { est.semilla += 1; tirar(); pintar(); });
    tirar();
    pintar();
  }

  /* ——— Figura: BER en función de la SNR ——— */
  function figBer() {
    var F = Graf.figura('fig-ber');
    if (!F) return;
    var Y0 = -9;
    var fy = function (v) { return v === 0 ? '1' : '10' + sup(Math.round(v)); };
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 380, x: [0, 30], y: [Y0, 0],
      ejeX: 'SNR por polarización (dB)', ejeY: 'BER antes del FEC',
      marcasX: [0, 5, 10, 15, 20, 25, 30], marcasY: [-8, -6, -4, -2, 0], fy: fy,
      rotuloCursor: 'SNR', fxCursor: function (v) { return dB(v, 1); },
      alt: 'Tasa de error de bit de QPSK, 16QAM y 64QAM en función de la SNR'
    });
    var fmt = function (v) { return sci(Math.pow(10, v)); };
    var UMB = 2e-2, lu = log10(UMB);

    G.hlinea('umb', lu);
    // debajo de la línea, a la derecha: ahí no pasa ninguna curva (en celular, rótulo corto)
    G.texto('tumb', 30, lu, G.escalaTexto > 1.3 ? 'FEC, 2 × 10⁻²' : 'umbral de un FEC blando, 2 × 10⁻²',
      { suave: true, ancla: 'end', dy: 15 * G.escalaTexto });

    var FORM = [2, 4, 8], REQ = {};
    FORM.forEach(function (M) {
      // curva hasta donde cruza 10⁻⁹, con el último punto exacto en el borde
      var s9 = Math.min(30, snrPara(M, Math.pow(10, Y0))), pts = [], n = 300;
      for (var i = 0; i <= n; i++) { var s = s9 * i / n; pts.push([s, Math.max(Y0, log10(berDB(M, s)))]); }
      G.curva('c' + M, pts, { serie: SERIE[M], nombre: NOMBRE[M], fmt: fmt });
      REQ[M] = snrPara(M, UMB);
    });

    var lec = {};
    FORM.forEach(function (M) { lec[M] = Graf.lectura(F.lecturas, 'BER con ' + NOMBRE[M]); });
    var lR = Graf.lectura(F.lecturas, 'SNR necesaria para 2 × 10⁻² (QPSK / 16QAM / 64QAM)');
    lR(FORM.map(function (M) { return Graf.num(REQ[M], 1); }).join(' / ') + ' dB');

    function pintar(s) {
      G.vlinea('vs', s);
      FORM.forEach(function (M) {
        var b = berDB(M, s), y = log10(b);
        if (y >= Y0) G.punto('p' + M, s, y, { serie: SERIE[M] }); else G.quitar('p' + M);
        lec[M](sci(b));
      });
    }
    Graf.deslizador(F.controles, {
      rotulo: 'SNR', min: 0, max: 30, paso: 0.1, valor: 15,
      formato: function (v) { return dB(v, 1); }, alCambiar: pintar
    });
    pintar(15);
  }

  /* ——— Información mutua de una PAM de M niveles (entradas equiprobables) ———
     Niveles x_i de una QAM M×M de potencia 1, ruido real de varianza σ² = N0/2 = 1/(2·SNR).
     MI = log2 M − (1/M)·Σ_i E_n[ log2 Σ_j exp(−((x_i − x_j + n)² − n²)/(2σ²)) ],
     con E_n por la regla trapezoidal sobre ±8σ (integrando gaussiano: converge muy rápido). */
  var NU = 320, UMAX = 8, PESOS = (function () {
    var w = [], s = 0, i;
    for (i = 0; i <= NU; i++) { var u = -UMAX + 2 * UMAX * i / NU; w.push(Math.exp(-u * u / 2)); s += w[i]; }
    for (i = 0; i <= NU; i++) w[i] /= s;
    return w;
  })();
  function miPAM(M, snr) {
    var l = niveles(M), s2 = 1 / (2 * snr), sg = Math.sqrt(s2), tot = 0;
    for (var i = 0; i < M; i++) {
      var E = 0;
      for (var k = 0; k <= NU; k++) {
        var n = sg * (-UMAX + 2 * UMAX * k / NU), ex = [], mx = -Infinity, j;
        for (j = 0; j < M; j++) {
          var dd = l[i] - l[j] + n, e = -(dd * dd - n * n) / (2 * s2);
          ex.push(e); if (e > mx) mx = e;
        }
        var sum = 0;
        for (j = 0; j < M; j++) sum += Math.exp(ex[j] - mx);
        E += PESOS[k] * (mx + Math.log(sum)) / Math.LN2;
      }
      tot += E;
    }
    return log2(M) - tot / M;
  }

  /* ——— Figura: Shannon y lo que alcanza cada formato ——— */
  function figCapacidad() {
    var F = Graf.figura('fig-capacidad');
    if (!F) return;
    var S0 = -2, S1 = 30, PASO = 0.25;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 380, x: [S0, S1], y: [0, 10],
      ejeX: 'SNR por polarización (dB)', ejeY: 'Bits por símbolo (una polarización)',
      marcasX: [0, 5, 10, 15, 20, 25, 30], marcasY: [0, 2, 4, 6, 8, 10],
      rotuloCursor: 'SNR', fxCursor: function (v) { return dB(v, 1); },
      alt: 'Capacidad de Shannon e información mutua de QPSK, 16QAM y 64QAM en función de la SNR'
    });
    var fmt = function (v) { return Graf.num(v, 2) + ' bits'; };
    function shannon(s) { return log2(1 + Math.pow(10, s / 10)); }

    // grilla precalculada de información mutua (QAM M×M = 2 × PAM de M niveles)
    var FORM = [2, 4, 8], TAB = {};
    FORM.forEach(function (M) {
      var pts = [];
      for (var s = S0; s <= S1 + 1e-9; s += PASO) pts.push([s, 2 * miPAM(M, Math.pow(10, s / 10))]);
      TAB[M] = pts;
    });
    function interp(pts, s) {
      var t = (s - S0) / PASO, i = Math.max(0, Math.min(pts.length - 2, Math.floor(t))), f = t - i;
      return pts[i][1] + f * (pts[i + 1][1] - pts[i][1]);
    }

    G.curva('sh', shannon, { serie: 'tinta', nombre: 'Shannon', fmt: fmt });
    FORM.forEach(function (M) { G.curva('mi' + M, TAB[M], { serie: SERIE[M], nombre: NOMBRE[M], fmt: fmt }); });

    var lS = Graf.lectura(F.lecturas, 'Shannon');
    var lM = Graf.lectura(F.lecturas, '16QAM');
    var lD = Graf.lectura(F.lecturas, 'Distancia a Shannon de 16QAM');

    function pintar(s) {
      G.vlinea('vs', s);
      var c = shannon(s);
      G.punto('psh', s, c, { serie: 'tinta' });
      FORM.forEach(function (M) { G.punto('p' + M, s, interp(TAB[M], s), { serie: SERIE[M] }); });
      var m16 = interp(TAB[4], s);
      lS(Graf.num(c, 2) + ' bits/símbolo');
      lM(Graf.num(m16, 2) + ' bits/símbolo');
      lD(dB(s - 10 * log10(Math.pow(2, m16) - 1), 2));
    }
    Graf.deslizador(F.controles, {
      rotulo: 'SNR', min: S0, max: S1, paso: 0.1, valor: 14,
      formato: function (v) { return dB(v, 1); }, alCambiar: pintar
    });
    pintar(14);
  }

  figRuido();
  figBer();
  figCapacidad();
})();
