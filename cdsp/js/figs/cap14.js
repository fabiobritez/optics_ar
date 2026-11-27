/* cap14.js — Figuras del capítulo 14: «Del algoritmo al silicio».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: en el paralelismo, relojes de 500 MHz / 1 GHz / 2 GHz = series 1 / 2 / 3
   y el reloj elegido = 'tinta'; en el lazo de fase, fase real = serie 1, estimada = serie 2,
   error RMS = serie 3. */
(function () {
  'use strict';

  var PI = Math.PI;

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / Math.LN10; }
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }
  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function sup(n) {
    var s = String(Math.round(n)), out = '';
    for (var i = 0; i < s.length; i++) out += s[i] === '-' ? '⁻' : SUP[+s[i]];
    return out;
  }
  function pot10(v) { return Math.abs(v) < 1e-9 ? '1' : '10' + sup(v); }
  /* «a × 10ⁿ» a partir del logaritmo decimal del valor */
  function cientifica(lv, dec) {
    var e = Math.floor(lv + 1e-12), a = Math.pow(10, lv - e);
    dec = dec == null ? 1 : dec;
    if (parseFloat(a.toFixed(dec)) >= 10) { a = 1; e += 1; }
    return Graf.num(a, dec) + ' × 10' + sup(e);
  }
  /* tres cifras significativas */
  function sig3(v) {
    if (!isFinite(v) || v <= 0) return Graf.num(v, 2);
    return Graf.num(v, Math.max(0, 2 - Math.floor(log10(v) + 1e-12)));
  }
  /* generador con semilla (mulberry32) y gaussiana por Box-Muller */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gaussianas(n, semilla) {
    var r = mulberry32(semilla), out = new Float64Array(n);
    for (var i = 0; i < n; i++) out[i] = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * PI * r());
    return out;
  }

  /* ——— Figura: muestras por ciclo de reloj ——— */
  function figParalelo() {
    var F = Graf.figura('fig-paralelo');
    if (!F) return;
    var YM = 1200;
    var est = { rs: 236.4, sps: 1.25, clk: 1000 };
    var RELOJES = [[500, 1, 'Reloj de 500 MHz'], [1000, 2, '1 GHz'], [2000, 3, '2 GHz']];

    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 340, x: [30, 480], y: [0, YM],
      ejeX: 'Tasa de símbolos (GBd)', ejeY: 'Muestras por ciclo de reloj',
      marcasX: [50, 100, 150, 200, 250, 300, 350, 400, 450], marcasY: [0, 200, 400, 600, 800, 1000, 1200],
      rotuloCursor: 'Tasa', fxCursor: function (v) { return Graf.num(v, 1) + ' GBd'; },
      alt: 'Paralelismo necesario en función de la tasa de símbolos para tres frecuencias de reloj'
    });
    var fmt = function (v) { return Graf.num(v, 0); };

    var lM = Graf.lectura(F.lecturas, 'Muestras por ciclo');
    var lF = Graf.lectura(F.lecturas, 'Frecuencia de muestreo');
    var lC = Graf.lectura(F.lecturas, 'Duración de un ciclo');
    var lL = Graf.lectura(F.lecturas, 'Latencia de un lazo de 10 ciclos');

    function pintar() {
      var sps = est.sps, f = est.clk / 1000, serie = 'tinta';
      RELOJES.forEach(function (r, i) {
        var fr = r[0] / 1000;
        G.curva('r' + i, function (rs) { return rs * sps / fr; }, { serie: r[1], nombre: r[2], fmt: fmt });
        if (r[0] === est.clk) serie = r[1];
      });
      if (serie === 'tinta') {
        G.curva('elegido', function (rs) { return rs * sps / f; },
          { serie: 'tinta', fina: true, nombre: 'Reloj elegido (' + Graf.num(est.clk, 0) + ' MHz)', fmt: fmt });
      } else G.quitar('elegido');

      var par = est.rs * sps / f;
      G.vlinea('rs', est.rs);
      if (par <= YM) {
        G.punto('act', est.rs, par, { serie: serie });
        G.quitar('fuera');
      } else {
        G.quitar('act');
        // abajo a la derecha del punto no pasa ninguna curva cuando el punto se sale por arriba
        var der = est.rs > 255;
        G.texto('fuera', est.rs, 0, 'punto actual fuera de escala (' + Math.ceil(par - 1e-9) + ') ↑',
          { suave: true, ancla: der ? 'end' : 'start', dx: der ? -6 : 6, dy: -8 * G.escalaTexto });
      }
      lM(String(Math.ceil(par - 1e-9)));
      lF(Graf.num(est.rs * sps, 1) + ' GS/s');
      lC(Graf.num(est.rs / f, 1) + ' símbolos');
      lL(Graf.num(10 * est.rs / f, 0) + ' símbolos');
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Tasa de símbolos', min: 30, max: 480, paso: 0.1, valor: est.rs,
      formato: function (v) { return Graf.num(v, 1) + ' GBd'; },
      alCambiar: function (v) { est.rs = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Muestras por símbolo', min: 1, max: 2, paso: 0.01, valor: est.sps,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.sps = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Reloj de la lógica', min: 300, max: 3000, paso: 50, valor: est.clk,
      formato: function (v) { return Graf.num(v, 0) + ' MHz'; },
      alCambiar: function (v) { est.clk = v; pintar(); }
    }));
    pintar();
  }

  /* ——— Figura: lazo de fase realimentado con latencia ——— */
  function figLatencia() {
    var F = Graf.figura('fig-latencia');
    if (!F) return;
    var N = 6000, SNR = Math.pow(10, 14 / 10), SV = Math.sqrt(1 / (2 * SNR)), GRAD = 180 / PI;
    var W = gaussianas(N, 20240611), V = gaussianas(N, 77031);
    var est = { D: 60, lmu: -2, ldn: log10(2e-5) };
    var LMU0 = log10(0.0005), LMU1 = log10(0.5), PASO = 0.025;

    /* fase real (caminata) y medición ruidosa: dependen solo de Δν·Ts */
    var th = new Float64Array(N), m = new Float64Array(N), ph = new Float64Array(N + 1);
    function realizar() {
      var sp = Math.sqrt(2 * PI * Math.pow(10, est.ldn));
      for (var k = 0; k < N; k++) {
        th[k] = k ? th[k - 1] + sp * W[k] : 0;
        m[k] = th[k] + SV * V[k];
      }
    }
    /* φ̂_{k+1} = φ̂_k + µ·(m_{k−D} − φ̂_{k−D}); devuelve el error RMS en grados (Infinity si diverge) */
    function simular(D, mu) {
      var acc = 0;
      ph[0] = 0;
      for (var k = 0; k < N; k++) {
        var e = th[k] - ph[k];
        acc += e * e;
        if (!(Math.abs(ph[k]) < 1e4)) { for (var j = k + 1; j <= N; j++) ph[j] = NaN; return Infinity; }
        ph[k + 1] = ph[k] + (k >= D ? mu * (m[k - D] - ph[k - D]) : 0);
      }
      return Math.sqrt(acc / N) * GRAD;
    }
    function barrido(D) {
      var pts = [], mejor = [NaN, Infinity];
      for (var l = -3.3; l <= -0.3 + 1e-9; l += PASO) {
        var e = simular(D, Math.pow(10, l));
        pts.push([l, Math.min(e, 1000)]);
        if (e < mejor[1]) mejor = [l, e];
      }
      return { pts: pts, mejor: mejor };
    }
    function muMax(D) { return 2 * Math.sin(PI / (2 * (2 * D + 1))); }
    function fmtErr(v) { return v > 90 ? 'diverge' : Graf.num(v, 1) + '°'; }

    var P = F.paneles(2, ['Seguimiento de fase con lazo realimentado', 'Error según la ganancia']);
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [0, N], y: [-60, 60],
      ejeX: 'Símbolo', ejeY: 'Fase (°)', marcasX: [0, 2000, 4000, 6000],
      rotuloCursor: 'Símbolo', fxCursor: function (v) { return Graf.num(v, 0); },
      alt: 'Fase real del láser y fase estimada por el lazo a lo largo de 6000 símbolos'
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [-3.3, -0.3], y: [0, 30],
      ejeX: 'Ganancia µ', ejeY: 'Error RMS (°)', marcasX: [-3, -2, -1], marcasY: [0, 5, 10, 15, 20, 25, 30],
      fx: pot10, rotuloCursor: 'µ', fxCursor: function (v) { return sig3(Math.pow(10, v)); },
      alt: 'Error RMS de fase en función de la ganancia del lazo, con y sin latencia'
    });

    var lE = Graf.lectura(F.lecturas, 'Error RMS');
    var lM = Graf.lectura(F.lecturas, 'Ganancia máxima estable');
    var lB = Graf.lectura(F.lecturas, 'Mejor ganancia con esta latencia');
    var lP = Graf.lectura(F.lecturas, 'Penalidad por la latencia');

    var cache = { D: null, d0: null, dD: null }, ya = [-60, 60];

    function pintar(cambio) {
      if (cambio === 'dn' || cache.d0 === null) { realizar(); cache.d0 = barrido(0); cache.D = null; }
      if (cache.D !== est.D) { cache.dD = barrido(est.D); cache.D = est.D; }

      /* panel 2: curvas de error */
      B.curva('eD', cache.dD.pts, { serie: 3, nombre: 'Error RMS con esta latencia', fmt: fmtErr });
      B.curva('e0', cache.d0.pts, { serie: 'ref', punteada: true, nombre: 'Sin latencia (D = 0)', fmt: fmtErr });
      var mm = muMax(est.D), lm = log10(mm), et = B.escalaTexto;
      if (lm <= -0.3) {
        B.vlinea('lim', lm, { serie: 'ref' });
        var izq = lm > -0.75;
        B.texto('limt', lm, 30, 'inestable →', { suave: true, ancla: izq ? 'end' : 'start', dx: izq ? -5 : 5, dy: 15 * et });
      } else { B.quitar('lim'); B.quitar('limt'); }

      /* panel 1: simulación con la µ elegida */
      var mu = Math.pow(10, est.lmu), err = simular(est.D, mu);
      var real = [], estim = [], lo = Infinity, hi = -Infinity;
      for (var k = 0; k < N; k += 2) {
        var a = th[k] * GRAD, b = ph[k] * GRAD;
        real.push([k, a]); estim.push([k, b]);
        lo = Math.min(lo, a); hi = Math.max(hi, a);
        if (isFinite(b)) { lo = Math.min(lo, b); hi = Math.max(hi, b); }
      }
      var pad = Math.max(8, (hi - lo) * 0.08);
      var y0 = Math.max(-400, Math.floor((lo - pad) / 10) * 10), y1 = Math.min(400, Math.ceil((hi + pad) / 10) * 10);
      if (y0 !== ya[0] || y1 !== ya[1]) { ya = [y0, y1]; A.escala({ y: ya }); }
      var fmtF = function (v) { return Graf.num(v, 1) + '°'; };
      A.curva('real', real, { serie: 1, nombre: 'Fase real', fmt: fmtF });
      A.curva('est', estim, { serie: 2, nombre: 'Fase estimada', fmt: fmtF });

      B.punto('mu', est.lmu, Math.min(err, 30), { serie: 3 });

      lE(fmtErr(err));
      lM(sig3(mm));
      var bD = cache.dD.mejor, b0 = cache.d0.mejor;
      lB(bD[1] > 90 || !isFinite(bD[1]) ? 'ninguna estable' : sig3(Math.pow(10, bD[0])) + ' · ' + fmtErr(bD[1]));
      lP(isFinite(bD[1]) && isFinite(b0[1]) ? Graf.num(bD[1] / b0[1], 2) + ' veces' : '—');
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Latencia del lazo D', min: 0, max: 300, paso: 1, valor: est.D,
      formato: function (v) { return Graf.num(v, 0) + ' símbolos'; },
      alCambiar: function (v) { est.D = v; pintar('D'); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Ganancia µ', min: LMU0, max: LMU1, paso: 'any', valor: est.lmu,
      formato: function (v) { return sig3(Math.pow(10, v)); },
      alCambiar: function (v) { est.lmu = v; pintar('mu'); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Δν·Ts', min: -6, max: -3, paso: 'any', valor: est.ldn,
      formato: function (v) { return cientifica(v, 1); },
      alCambiar: function (v) { est.ldn = v; pintar('dn'); }
    }));
    pintar('dn');
  }

  figParalelo();
  figLatencia();
})();
