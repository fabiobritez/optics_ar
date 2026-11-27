/* cap07.js — Figuras del capítulo 7: «Compensar la dispersión cromática».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: símbolos recibidos = serie 1, tolerancia = serie 2, ideal = 'ref',
   valor actual = 'tinta'. */
(function () {
  'use strict';

  var PI = Math.PI;
  var C = 299792458;          // m/s
  var LAM = 1550e-9;          // m
  var D = 17;                 // ps/(nm·km), solo para pasar de ps/nm a km

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / Math.LN10; }
  function gbd(v) { return Graf.num(v, 1) + ' GBd'; }
  /* Cantidad con decimales según su tamaño (2 cifras significativas como mínimo). */
  function cifras(v) {
    var a = Math.abs(v);
    if (!a) return '0';
    return Graf.num(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3);
  }
  function psnm(v) { return cifras(v) + ' ps/nm'; }
  function km(v) { return cifras(v) + ' km'; }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* FFT radix-2 compleja, en el lugar (re, im: Float64Array de largo potencia de 2).
     inv = true calcula la inversa, ya dividida por N. */
  function fft(re, im, inv) {
    var n = re.length, i, j, k, t;
    for (i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var ang = 2 * PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0;
        for (k = 0; k < h; k++) {
          var a = i + k, b = a + h;
          var xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
    if (inv) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  /* ——— Simulador: 16QAM, 256 símbolos, 4 muestras por símbolo, coseno alzado β = 0,1 ———
     La señal es periódica (1024 muestras), así que todo se hace en frecuencia con una sola FFT:
     tren de impulsos → × espectro de coseno alzado → × H(f) de la dispersión → IFFT → muestras 4k.
     Con residual 0 el coseno alzado cumple Nyquist y las muestras reproducen los símbolos exactos. */
  function Simulador() {
    var NS = 256, SPS = 4, N = NS * SPS, BETA = 0.1;
    var rnd = mulberry32(70707), L = [-3, -1, 1, 3], K = 1 / Math.sqrt(10);
    var ar = new Float64Array(NS), ai = new Float64Array(NS);
    for (var k = 0; k < NS; k++) { ar[k] = L[Math.floor(rnd() * 4)] * K; ai[k] = L[Math.floor(rnd() * 4)] * K; }
    // espectro del tren de impulsos (una sola vez)
    var Xr = new Float64Array(N), Xi = new Float64Array(N);
    for (k = 0; k < NS; k++) { Xr[k * SPS] = ar[k]; Xi[k * SPS] = ai[k]; }
    fft(Xr, Xi, false);
    // u = f / Rs de cada casillero y espectro de coseno alzado (× SPS: ganancia 1 en las muestras)
    var U = new Float64Array(N), Hrc = new Float64Array(N);
    var u0 = (1 - BETA) / 2, u1 = (1 + BETA) / 2;
    for (var n = 0; n < N; n++) {
      var u = (n < N / 2 ? n : n - N) * SPS / N, au = Math.abs(u);
      U[n] = u;
      Hrc[n] = SPS * (au <= u0 ? 1 : au >= u1 ? 0 : 0.5 * (1 + Math.cos(PI / BETA * (au - u0))));
    }
    var yr = new Float64Array(N), yi = new Float64Array(N);
    var pa = 0;
    for (k = 0; k < NS; k++) pa += ar[k] * ar[k] + ai[k] * ai[k];

    /* dl: dispersión residual D·L en ps/nm; rs en GBd.
       H(f) = exp(−j·β2·L·(2πf)²/2) con β2·L = −(D·L)·λ²/(2πc)  ⇒  fase = π·(D·L)·λ²·f²/c. */
    function correr(dl, rs) {
      var kf = PI * dl * 1e-3 * LAM * LAM / C;   // D·L de ps/nm a s/m
      for (var n2 = 0; n2 < N; n2++) {
        var f = U[n2] * rs * 1e9, ph = kf * f * f, h = Hrc[n2];
        var hr = h * Math.cos(ph), hi = h * Math.sin(ph);
        yr[n2] = Xr[n2] * hr - Xi[n2] * hi;
        yi[n2] = Xr[n2] * hi + Xi[n2] * hr;
      }
      fft(yr, yi, true);
      /* Ganancia compleja de mejor ajuste ĥ = Σ y·a* / Σ|a|² (lo que harían el control de
         ganancia y la recuperación de fase). EVM = ‖y/ĥ − a‖ / ‖a‖. */
      var sr = 0, si = 0, k2;
      for (k2 = 0; k2 < NS; k2++) {
        var y0 = yr[k2 * SPS], y1 = yi[k2 * SPS];
        sr += y0 * ar[k2] + y1 * ai[k2]; si += y1 * ar[k2] - y0 * ai[k2];
      }
      var gr = sr / pa, gi = si / pa, g2 = gr * gr + gi * gi;
      var e = 0, pts = [], lim = 0;
      for (k2 = 0; k2 < NS; k2++) {
        var v0 = yr[k2 * SPS], v1 = yi[k2 * SPS];
        var zr = (v0 * gr + v1 * gi) / g2, zi = (v1 * gr - v0 * gi) / g2;   // y / ĥ
        e += Math.pow(zr - ar[k2], 2) + Math.pow(zi - ai[k2], 2);
        // para dibujar: solo se quita la rotación (la potencia se mantiene en ≈ 1)
        var m = Math.sqrt(g2), dr = (v0 * gr + v1 * gi) / m, di = (v1 * gr - v0 * gi) / m;
        pts.push([dr, di]);
        lim = Math.max(lim, Math.abs(dr), Math.abs(di));
      }
      return { evm: g2 > 0 ? Math.sqrt(e / pa) : Infinity, pts: pts, lim: lim };
    }
    var ideal = [];
    for (var i = 0; i < 4; i++) for (var q = 0; q < 4; q++) ideal.push([L[i] * K, L[q] * K]);
    return { correr: correr, ideal: ideal };
  }

  /* ——— Figura: dispersión residual sin compensar ——— */
  function figCdResidual() {
    var F = Graf.figura('fig-cd-residual');
    if (!F) return;
    var SIM = Simulador();
    var RS0 = 236.4, OBJ = 5;   // GBd, % de EVM

    /* Tolerancia para 5 % de EVM. El EVM depende solo de (D·L)·Rs², porque la fase de H en
       el borde de banda es π·(D·L)·λ²·(Rs/2)²/c. Se calcula una vez, numéricamente, con el
       mismo simulador a RS0 (bisección sobre D·L) y se escala a cualquier tasa con 1/Rs²:
       tol(Rs) = tol(RS0)·(RS0/Rs)². Da ≈ 0,46 ps/nm a 236,4 GBd. */
    var lo = 0, hi = 5;
    for (var it = 0; it < 40; it++) {
      var mid = (lo + hi) / 2;
      if (SIM.correr(mid, RS0).evm < OBJ / 100) lo = mid; else hi = mid;
    }
    var TOL0 = (lo + hi) / 2;
    function tol(rs) { return TOL0 * Math.pow(RS0 / rs, 2); }

    var P = F.paneles(2, ['Constelación con dispersión sin compensar', 'Tolerancia según la tasa']);
    var R0 = 1.6, R = R0;
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 320, x: [-R0, R0], y: [-R0, R0], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: [-1, 0, 1], marcasY: [-1, 0, 1],
      alt: 'Constelación 16QAM muestreada con dispersión cromática residual'
    });
    var Y0 = -1, Y1 = 2;   // log10 de ps/nm: de 0,1 a 100 ps/nm
    function deLog(v) { return Math.pow(10, v); }
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 320, x: [30, 480], y: [Y0, Y1],
      ejeX: 'Tasa de símbolos (GBd)', ejeY: 'Residual tolerable (ps/nm)',
      marcasX: [100, 200, 300, 400], marcasY: [-1, 0, 1, 2], cero: false,
      fy: function (v) { return Graf.auto(deLog(v), 1); },
      rotuloCursor: 'Tasa', fxCursor: gbd,
      alt: 'Dispersión residual tolerable para 5 % de EVM en función de la tasa de símbolos, en escala logarítmica'
    });
    B.curva('tol', function (rs) { return log10(tol(rs)); },
      { serie: 2, nombre: 'Residual para 5 % de EVM', fmt: function (v) { return psnm(deLog(v)); } });

    /* El deslizador recorre −600…600 ps/nm con una escala cúbica (D·L = 600·p³): así se
       pueden elegir con precisión las residuales de fracciones de ps/nm, que son las que
       importan a 236 GBd, sin perder el extremo de ±600 ps/nm. */
    var DLMAX = 600;
    function aDL(p) {
      var v = DLMAX * p * p * p, a = Math.abs(v);
      var q = a < 1 ? 0.01 : a < 10 ? 0.1 : a < 100 ? 1 : 2;
      return Math.round(v / q) * q;
    }
    function fmtDL(v) {
      var a = Math.abs(v);
      return Graf.num(v, a < 1 ? 2 : a < 10 ? 1 : 0) + ' ps/nm';
    }
    var est = { dl: 1, rs: 236.4 };

    var lE = Graf.lectura(F.lecturas, 'EVM');
    var lK = Graf.lectura(F.lecturas, 'Equivale a');
    var lT = Graf.lectura(F.lecturas, 'Tolerancia a esta tasa (5 % de EVM)');

    function info(p) { return 'I ' + Graf.num(p[0], 2) + ' · Q ' + Graf.num(p[1], 2); }

    function pintar() {
      var r = SIM.correr(est.dl, est.rs);
      // si alguna marca se saldría del área, se agranda la escala (entre ±1,6 y ±3)
      var Rn = Math.max(R0, Math.min(3, Math.ceil(r.lim * 1.05 * 5) / 5));
      if (Rn !== R) { R = Rn; A.escala({ x: [-R, R], y: [-R, R] }); }
      A.puntos('rx', r.pts, { serie: 1, r: 2.8, nombre: 'Recibido', info: info });
      A.puntos('ideal', SIM.ideal, { serie: 'ref', r: 2, sinAnillo: true, nombre: 'Ideal' });

      var t = tol(est.rs);
      B.punto('pt', est.rs, log10(t), { serie: 2 });
      var a = Math.abs(est.dl), ly = a > 0 ? log10(a) : -Infinity;
      // la marca va como `punto` (capa sin recorte, entera aunque esté en el borde del área);
      // la entrada de la leyenda la da un `puntos` vacío, así no aparece y desaparece
      B.puntos('actLey', [], { serie: 'tinta', nombre: 'Residual elegida' });
      if (ly >= Y0 && ly <= Y1) B.punto('act', est.rs, ly, { serie: 'tinta' }); else B.quitar('act');

      var evm = 100 * r.evm;
      lE(evm > 100 ? '> 100 %' : Graf.num(evm, evm < 10 ? 2 : 1) + ' %');
      lK(km(a / D) + ' de fibra estándar');
      lT(psnm(t) + ' · ' + km(t / D));
    }
    var ctl = Graf.deslizador(F.controles, {
      rotulo: 'Dispersión residual', min: -1, max: 1, paso: 0.001, valor: Math.pow(est.dl / DLMAX, 1 / 3),
      formato: function (p) { return fmtDL(aDL(p)); },
      alCambiar: function (p) { est.dl = aDL(p); pintar(); }
    });
    est.dl = aDL(ctl.valor);
    Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs, formato: gbd,
      alCambiar: function (v) { est.rs = v; pintar(); }
    });
    pintar();
  }

  figCdResidual();
})();
