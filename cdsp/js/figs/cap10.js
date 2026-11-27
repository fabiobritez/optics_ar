/* cap10.js — Figuras del capítulo 10: «Frecuencia y fase de la portadora».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: recibido / fase real = serie 1, espectro / fase estimada = serie 2,
   error = serie 3, ideal y valor verdadero = 'ref' o 'tinta'. */
(function () {
  'use strict';

  var PI = Math.PI, RAD = 180 / PI;

  /* ——— utilidades comunes del capítulo ——— */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gauss(rnd) {
    var u = rnd() || 1e-12, v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * PI * v);
  }
  /* QPSK (±1±j)/√2 y ruido normal estándar (parte real e imaginaria), con semilla. */
  function datos(n, semilla) {
    var rnd = mulberry32(semilla), c = Math.SQRT1_2;
    var d = { sr: new Float64Array(n), si: new Float64Array(n), zr: new Float64Array(n), zi: new Float64Array(n), g: new Float64Array(n) };
    for (var k = 0; k < n; k++) {
      d.sr[k] = rnd() < 0.5 ? -c : c; d.si[k] = rnd() < 0.5 ? -c : c;
      d.zr[k] = gauss(rnd); d.zi[k] = gauss(rnd); d.g[k] = gauss(rnd);
    }
    return d;
  }
  /* FFT radix-2 en el lugar (re, im: Float64Array de largo potencia de 2). */
  function fft(re, im) {
    var n = re.length, i, j, k, t;
    for (i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var ang = -2 * PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0;
        for (k = 0; k < len / 2; k++) {
          var a = i + k, b = a + len / 2;
          var xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }
  function info(p) { return 'I ' + Graf.num(p[0], 3) + ' · Q ' + Graf.num(p[1], 3); }
  /* Paso «lindo» para un eje de ángulos y extremos redondeados hacia afuera. */
  function ejeGrados(lo, hi, nmax, desdeCero) {
    var pasos = [1, 2, 5, 10, 15, 30, 45, 90, 180, 360, 720];
    var paso = pasos[pasos.length - 1];
    for (var i = 0; i < pasos.length; i++) if ((hi - lo) / pasos[i] <= nmax) { paso = pasos[i]; break; }
    var a = desdeCero ? 0 : Math.floor(lo / paso) * paso, b = Math.ceil(hi / paso) * paso;
    if (b - a < paso) b = a + paso;
    var m = [];
    for (var v = a; v <= b + 1e-9; v += paso) m.push(v);
    return { y: [a, b], marcas: m };
  }
  /* 5,0 × 10⁻⁵ */
  function cientifico(v) {
    var e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e);
    if (Math.round(m * 10) / 10 >= 10) { m /= 10; e += 1; }
    var sup = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    var ex = String(e).split('').map(function (ch) { return sup[ch]; }).join('');
    return Graf.num(m, 1) + ' × 10' + ex;
  }

  /* ——— Figura: offset de frecuencia y espectro de r⁴ ——— */
  function figOffset() {
    var F = Graf.figura('fig-offset');
    if (!F) return;
    var N = 1024, VISTOS = 400, SNR = 18;
    var d = datos(N, 1010), sg = Math.sqrt(Math.pow(10, -SNR / 10) / 2);
    var est = { df: 400, rs: 236.4 };
    var re = new Float64Array(N), im = new Float64Array(N);

    var Pn = F.paneles(2, ['Constelación con offset de frecuencia', 'Espectro de la señal elevada a la cuarta']);
    var R = 1.6;
    var A = Graf.crear(Pn[0], {
      ancho: 360, alto: 300, x: [-R, R], y: [-R, R], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], marcasY: [-1, -0.5, 0, 0.5, 1],
      alt: 'Primeros 400 símbolos recibidos con un offset de frecuencia'
    });
    var fMHz = function (v) { return Graf.num(v, 0) + ' MHz'; };
    var B = Graf.crear(Pn[1], {
      ancho: 360, alto: 300, x: [-est.rs * 125, est.rs * 125], y: [0, 1.1],
      ejeX: 'Frecuencia / 4 (MHz)', ejeY: '|FFT(r⁴)| normalizada', marcasX: 4, marcasY: [0, 0.25, 0.5, 0.75, 1],
      rotuloCursor: 'Δf estimado', fxCursor: fMHz,
      alt: 'Magnitud de la transformada de r elevada a la cuarta, con el eje de frecuencia dividido por 4'
    });
    var ideal = [];
    [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { ideal.push([a * Math.SQRT1_2, b * Math.SQRT1_2]); }); });

    var lRot = Graf.lectura(F.lecturas, 'Δf·Ts');
    var lEst = Graf.lectura(F.lecturas, 'Estimación por el pico');
    var lRes = Graf.lectura(F.lecturas, 'Resolución del estimador');
    var lRan = Graf.lectura(F.lecturas, 'Rango sin ambigüedad');

    var rsAntes = null;
    function pintar() {
      var dfts = est.df / (est.rs * 1000);         // Δf·Ts (ciclos por símbolo)
      var lim = est.rs * 1000 / 8;                  // ±Rs/8 en MHz: rango sin ambigüedad
      // El eje muestra hasta ±4000 MHz (lo que admiten las normas, ±3600), o el rango completo si es menor.
      var vis = Math.min(lim, 4000);
      if (est.rs !== rsAntes) { rsAntes = est.rs; B.escala({ x: [-vis, vis] }); }
      var pts = [], k;
      for (k = 0; k < N; k++) {
        var f = 2 * PI * dfts * k, c = Math.cos(f), s = Math.sin(f);
        var xr = d.sr[k] * c - d.si[k] * s + sg * d.zr[k], xi = d.sr[k] * s + d.si[k] * c + sg * d.zi[k];
        if (k < VISTOS) pts.push([xr, xi]);
        var r2 = xr * xr - xi * xi, i2 = 2 * xr * xi;      // r²
        re[k] = r2 * r2 - i2 * i2; im[k] = 2 * r2 * i2;    // r⁴
      }
      A.puntos('rx', pts, { serie: 1, r: 1.8, opacidad: 0.5, sinAnillo: true, nombre: 'Recibido', info: info });
      A.puntos('ideal', ideal, { serie: 'tinta', r: 4, nombre: 'Ideal' });

      fft(re, im);
      var mag = new Float64Array(N), mx = 0, imx = 0;
      for (k = 0; k < N; k++) { mag[k] = Math.hypot(re[k], im[k]); if (mag[k] > mx) { mx = mag[k]; imx = k; } }
      var df1 = est.rs * 1000 / (4 * N), esp = [];  // un bin de la FFT, ya dividido por 4, en MHz
      for (var m = -N / 2; m < N / 2; m++) esp.push([m * df1, mag[(m + N) % N] / mx]);
      B.curva('esp', esp, { serie: 2, nombre: '|FFT(r⁴)|', fmt: function (v) { return Graf.num(v, 3); } });
      var fuera = Math.abs(est.df) > lim;
      if (!fuera) B.vlinea('vf', est.df, { serie: 'ref', punteada: true, nombre: 'Δf verdadero' });
      else B.quitar('vf');

      var mp = imx < N / 2 ? imx : imx - N;
      lRot(Graf.num(360 * dfts, 2) + '° por símbolo');
      lEst(fMHz(mp * df1));
      lRes(Graf.num(df1, 1) + ' MHz');
      lRan('±' + Graf.num(lim, 0) + ' MHz' + (fuera ? ' · fuera de rango' : ''));
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Offset de frecuencia Δf', min: -3000, max: 3000, paso: 10, valor: est.df, formato: fMHz,
      alCambiar: function (v) { est.df = v; pintar(); }
    }));
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs,
      formato: function (v) { return Graf.num(v, 1) + ' GBd'; },
      alCambiar: function (v) { est.rs = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: estimación de fase de Viterbi-Viterbi según la ventana ——— */
  function figCpe() {
    var F = Graf.figura('fig-cpe');
    if (!F) return;
    var K = 3000, d = datos(K, 1011);
    var est = { dnu: 5e-5, snr: 11, N: 31 };
    var fase = new Float64Array(K), qr = new Float64Array(K), qi = new Float64Array(K);
    var Sr = new Float64Array(K + 1), Si = new Float64Array(K + 1);
    var GRILLA = [];
    for (var n0 = 3; n0 <= 201; n0 += 2) GRILLA.push(n0);

    /* Fase de Wiener (σ² = 2π·Δν·Ts por símbolo), ruido aditivo y r⁴ con sus sumas acumuladas. */
    function generar() {
      var sf = Math.sqrt(2 * PI * est.dnu), sg = Math.sqrt(Math.pow(10, -est.snr / 10) / 2), k;
      fase[0] = 0;
      for (k = 1; k < K; k++) fase[k] = fase[k - 1] + sf * d.g[k];
      Sr[0] = 0; Si[0] = 0;
      for (k = 0; k < K; k++) {
        var c = Math.cos(fase[k]), s = Math.sin(fase[k]);
        var xr = d.sr[k] * c - d.si[k] * s + sg * d.zr[k], xi = d.sr[k] * s + d.si[k] * c + sg * d.zi[k];
        var r2 = xr * xr - xi * xi, i2 = 2 * xr * xi;
        qr[k] = r2 * r2 - i2 * i2; qi[k] = 2 * r2 * i2;
        Sr[k + 1] = Sr[k] + qr[k]; Si[k + 1] = Si[k] + qi[k];
      }
    }
    /* φ̂_k = ¼·arg(−Σ r⁴) en la ventana centrada de N símbolos (recortada en los bordes),
       desenrollada en saltos de π/2. Devuelve la fase estimada, el error RMS (sin bordes ni
       tramos alrededor de un salto de ciclo) y la cantidad de saltos. */
    function viterbi(N, guardar) {
      var h = (N - 1) / 2, Q = PI / 2, sal = guardar ? new Float64Array(K) : null;
      var prev = 0, nivel = 0, saltos = 0, marcas = [], err = new Float64Array(K);
      for (var k = 0; k < K; k++) {
        var a = Math.max(0, k - h), b = Math.min(K, k + h + 1);
        var p = Math.atan2(-(Si[b] - Si[a]), -(Sr[b] - Sr[a])) / 4;
        if (k > 0) p += Q * Math.round((prev - p) / Q);
        prev = p;
        if (sal) sal[k] = p;
        var e = p - fase[k];
        if (k === 0) nivel = Math.round(e / Q);
        else if (Math.abs(e - nivel * Q) > 0.75 * Q) { nivel = Math.round(e / Q); saltos++; marcas.push(k); }
        err[k] = e - nivel * Q;
      }
      // excluir los bordes y ±(N + 10) símbolos alrededor de cada salto detectado
      var malo = new Uint8Array(K), j;
      marcas.forEach(function (t) {
        for (j = Math.max(0, t - N - 10); j < Math.min(K, t + N + 10); j++) malo[j] = 1;
      });
      var suma = 0, cuenta = 0;
      for (j = h; j < K - h; j++) if (!malo[j]) { suma += err[j] * err[j]; cuenta++; }
      return { fase: sal, rms: cuenta >= 200 ? Math.sqrt(suma / cuenta) * RAD : NaN, saltos: saltos };
    }

    var Pn = F.paneles(2, ['Fase real y fase estimada', 'Error de estimación según la ventana']);
    var fG = function (v) { return Graf.num(v, 1) + '°'; };
    var A = Graf.crear(Pn[0], {
      ancho: 360, alto: 300, x: [0, K], y: [-90, 90],
      ejeX: 'Símbolo', ejeY: 'Fase (°)', marcasX: [0, 1000, 2000, 3000],
      rotuloCursor: 'Símbolo', fxCursor: function (v) { return Graf.num(v, 0); },
      alt: 'Fase de la portadora real y la estimada por Viterbi-Viterbi a lo largo de 3000 símbolos'
    });
    var B = Graf.crear(Pn[1], {
      ancho: 360, alto: 300, x: [0, 210], y: [0, 10],
      ejeX: 'Ventana N (símbolos)', ejeY: 'Error RMS de fase (°)', marcasX: [3, 50, 100, 150, 200],
      rotuloCursor: 'N', fxCursor: function (v) { return Graf.num(v, 0); },
      alt: 'Error RMS de la fase estimada en función del largo de la ventana'
    });

    var lRms = Graf.lectura(F.lecturas, 'Error RMS');
    var lSal = Graf.lectura(F.lecturas, 'Saltos de ciclo');
    var lOpt = Graf.lectura(F.lecturas, 'Ventana óptima');

    var curvaRms = [], yA = null, yB = null;
    function pintarTodo() {
      generar();
      curvaRms = [];
      var mejor = null;
      GRILLA.forEach(function (N) {
        var v = viterbi(N, false);
        curvaRms.push([N, v.rms]);
        if (isFinite(v.rms) && (!mejor || v.rms < mejor[1])) mejor = [N, v.rms];
      });
      var mx = 0;
      curvaRms.forEach(function (p) { if (isFinite(p[1])) mx = Math.max(mx, p[1]); });
      var eb = ejeGrados(0, Math.max(1, mx * 1.08), 5, true), clave = eb.y.join();
      if (clave !== yB) { yB = clave; B.escala({ y: eb.y, marcasY: eb.marcas }); }
      B.curva('rms', curvaRms, { serie: 3, nombre: 'Error RMS', fmt: fG });
      lOpt(mejor ? mejor[0] + ' símbolos' : '—');
      pintarN();
    }
    function pintarN() {
      var v = viterbi(est.N, true), real = [], esti = [], lo = Infinity, hi = -Infinity;
      for (var k = 0; k < K; k++) {
        var a = fase[k] * RAD, b = v.fase[k] * RAD;
        real.push([k, a]); esti.push([k, b]);
        lo = Math.min(lo, a, b); hi = Math.max(hi, a, b);
      }
      var pad = Math.max(5, 0.06 * (hi - lo)), ea = ejeGrados(lo - pad, hi + pad, 6, false), clave = ea.y.join();
      if (clave !== yA) { yA = clave; A.escala({ y: ea.y, marcasY: ea.marcas }); }
      A.curva('real', real, { serie: 1, nombre: 'Fase real', fmt: fG });
      A.curva('est', esti, { serie: 2, nombre: 'Fase estimada', fmt: fG, grosor: 1.25 });
      var rms = null;
      curvaRms.forEach(function (p) { if (p[0] === est.N) rms = p[1]; });
      if (rms != null && isFinite(rms)) B.punto('pn', est.N, rms, { serie: 3 });
      else B.quitar('pn');
      lRms(rms != null && isFinite(rms) ? Graf.num(rms, 1) + '°' : '—');
      lSal(Graf.num(v.saltos, 0));
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Δν·Ts', min: -6, max: -3, paso: 0.01, valor: Math.log10(est.dnu),
      formato: function (v) { return cientifico(Math.pow(10, v)); },
      alCambiar: function (v) { est.dnu = Math.pow(10, v); pintarTodo(); }
    }));
    Graf.deslizador(F.controles, {
      rotulo: 'SNR', min: 6, max: 25, paso: 0.5, valor: est.snr,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.snr = v; pintarTodo(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Ventana N', min: 3, max: 201, paso: 2, valor: est.N,
      formato: function (v) { return Graf.num(v, 0) + ' símbolos'; },
      alCambiar: function (v) { est.N = Math.round(v); pintarN(); }
    });
    pintarTodo();
  }

  figOffset();
  figCpe();
})();
