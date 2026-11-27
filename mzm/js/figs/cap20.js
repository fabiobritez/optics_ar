/* cap20.js — Control automático de bias (ABC): la dinámica del lazo.
   Requiere js/graf.js y js/abc.js. Figuras: fig-abc-escalon, fig-abc-compromiso.
   Una ventana del lock-in (un paso del lazo) dura T = N/fs = 1024/64 000 = 16 ms.
   Colores por entidad: hijo I = serie 1; un total = 'tinta'; referencias = 'ref'. */
(function () {
  'use strict';

  var PI = Math.PI, T = 0.016;

  /* Número con `cif` cifras significativas (coma decimal, menos tipográfico). */
  function sig(v, cif) {
    if (!isFinite(v)) return '—';
    if (v === 0) return '0';
    var dec = Math.max(0, cif - 1 - Math.floor(Math.log10(Math.abs(v)) + 1e-9));
    return Graf.num(v, Math.min(dec, 8));
  }
  function fmtG(g) { return Graf.num(g, g < 0.1 ? 3 : 2); }

  /* ——— Figura 20.1: un lazo integrador frente a un escalón ——— */
  function figEscalon() {
    var F = Graf.figura('fig-abc-escalon');
    if (!F) return;
    var PUNTOS = 125, PASOS_SIM = 375, ESCALON = 5;
    var GMIN = 0.02, GMAX = 2.2;
    function gDe(u) { return GMIN * Math.pow(GMAX / GMIN, u); }
    function uDe(g) { return Math.log(g / GMIN) / Math.log(GMAX / GMIN); }

    var G = Graf.crear(F.lienzo, {
      x: [0, 2], y: [-6, 6],
      ejeX: 'Tiempo (s)', ejeY: 'Error del hijo I (% de Vπ)',
      marcasX: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], marcasY: [-6, -4, -2, 0, 2, 4, 6],
      rotuloCursor: 't', fxCursor: function (v) { return Graf.num(v * 1000, 0) + ' ms'; },
      fy: function (v) { return Graf.auto(v, 1); }
    });

    var est = { g: 0.2, tau: 0 };
    var lTau = Graf.lectura(F.lecturas, 'Constante de tiempo del lazo');
    var lBw = Graf.lectura(F.lecturas, 'Ancho de banda');
    var lComp = Graf.lectura(F.lecturas, 'Comportamiento');
    var fmtPct = function (v) { return Graf.num(v, 2) + ' % de Vπ'; };

    function pintar() {
      var g = est.g;
      var sim = ABC.crear({ ruidoDb: -300, derivaAzar: 0, lazoQ: false, lazoP: false, gI: g, tauAct: est.tau });
      sim.situar(ESCALON, 0, 0);
      /* La lectura después del primer paso todavía no incluye ninguna corrección: es t = 0 (vale 5 %). */
      var e = [], i;
      for (i = 0; i < PASOS_SIM; i++) { sim.paso(); e.push(sim.leer().errI); }
      var sim1 = [], ideal = [];
      for (i = 0; i < PUNTOS; i++) {
        sim1.push([i * T, e[i]]);
        ideal.push([i * T, ESCALON * Math.pow(1 - g, i)]);
      }
      G.curva('ideal', ideal, { serie: 'ref', punteada: true, nombre: 'Integrador ideal', fmt: fmtPct });
      G.curva('sim', sim1, { serie: 1, nombre: 'Lazo simulado', fmt: fmtPct });

      var tl = g < 1 ? -T / Math.log(Math.abs(1 - g)) : NaN;
      lTau(isFinite(tl) ? sig(tl * 1000, 3) + ' ms' : '—');
      lBw(sig(g / (2 * PI * T), 3) + ' Hz');

      var comp;
      if (est.tau === 0) comp = g < 1 ? 'exponencial' : g < 2 ? 'oscila y se amortigua' : 'inestable';
      else {
        /* con actuador lento, se decide mirando la simulación (6 s) */
        var A1 = 0, A2 = 0, min = 0, n = e.length;
        for (i = 0; i < n; i++) {
          if (!isFinite(e[i])) { A2 = Infinity; break; }
          min = Math.min(min, e[i]);
          if (i >= n - 200 && i < n - 100) A1 = Math.max(A1, Math.abs(e[i]));
          if (i >= n - 100) A2 = Math.max(A2, Math.abs(e[i]));
        }
        if (A2 > 0.5 && A2 >= 0.9 * A1) comp = 'inestable';
        else if (min < -0.01 * ESCALON) comp = 'oscila y se amortigua';
        else comp = 'exponencial';
      }
      lComp(comp);
    }

    Graf.deslizador(F.controles, { rotulo: 'Ganancia g', min: 0, max: 1, paso: 0.001, valor: uDe(est.g),
      formato: function (u) { return fmtG(gDe(u)); },
      alCambiar: function (u) { est.g = gDe(u); pintar(); } });
    Graf.opciones(F.controles, { rotulo: 'Actuador (τ)',
      opciones: [[0, 'Instantáneo'], [0.01, '10 ms'], [0.05, '50 ms'], [0.2, '200 ms']], valor: est.tau,
      alCambiar: function (v) { est.tau = v; pintar(); } });

    pintar();
  }

  /* ——— Figura 20.2: ruido contra seguimiento ———
     σ_n = σ_m·√(g/(2 − g)),  σ_d = √(D²·T/(g·(2 − g)) + (r·T/g)²),  total = √(σ_n² + σ_d²).
     σ_m = P0·10^(ruido/20)·√(fs/2)·√(2/N) / (s_I·PCT), con P0 = (1 − C2)/4 y s_I = ½·(dither·PCT)·C2
     (Nyquist, excursión 0,6 Vπ). Validado contra ABC.crear con solo el lazo I. */
  function figCompromiso() {
    var F = Graf.figura('fig-abc-compromiso');
    if (!F) return;
    var PCT = ABC.PCT, C2 = ABC.estad('nyquist', 0.6).c2, P0 = (1 - C2) / 4;
    var FS = 64000, N = 1024, LGMIN = -3, LGMAX = Math.log10(1.9);
    var YMIN = -4.3;   // un poco debajo de 0,0001 %: así «0,0001» no se pisa con el «0,001» del eje x

    function pot10(v) { return Math.pow(10, v); }
    var G = Graf.crear(F.lienzo, {
      x: [LGMIN, LGMAX], y: [YMIN, 2], cero: false, leyenda: true,   // log: el «cero» no significa nada
      ejeX: 'Ganancia del lazo g', ejeY: 'Error RMS del hijo I (% de Vπ)',
      marcasX: [-3, -2, -1, 0], marcasY: [-4, -3, -2, -1, 0, 1, 2],
      fx: function (v) { return Graf.auto(pot10(v), 3); },
      fy: function (v) { return Graf.auto(pot10(v), 4); },
      rotuloCursor: 'g', fxCursor: function (v) { return sig(pot10(v), 3); }
    });
    var fmtCur = function (v) { return sig(pot10(v), 3) + ' %'; };

    var est = { ruido: -85, d: 0.5, D: 0.2, r: 0 };
    var lG = Graf.lectura(F.lecturas, 'Ganancia óptima');
    var lBw = Graf.lectura(F.lecturas, 'Ancho de banda');
    var lE = Graf.lectura(F.lecturas, 'Error mínimo');

    function terminos() {
      var sI = 0.5 * (est.d * PCT) * C2;
      var sm = P0 * Math.pow(10, est.ruido / 20) * Math.sqrt(FS / 2) * Math.sqrt(2 / N) / (sI * PCT);
      return {
        n: function (g) { return sm * Math.sqrt(g / (2 - g)); },
        d: function (g) { var a = est.r * T / g; return Math.sqrt(est.D * est.D * T / (g * (2 - g)) + a * a); }
      };
    }
    /* Lugar para el rótulo de un término (va debajo de su curva): dentro del gráfico, donde el término
       quede bien por debajo del total (lejos de la curva llena), sin la otra curva justo debajo,
       y lo más cerca posible de x0. */
    function lugar(f, otra, fT, x0) {
      var mejor = null, pm = -Infinity;
      for (var x = LGMIN + 0.2; x <= LGMAX - 0.3; x += 0.05) {
        var y = f(x), yo = otra(x), yt = fT(x);
        if (!isFinite(y) || y < YMIN + 0.85 || y > 1.7) continue;
        var choca = isFinite(yo) && y - yo > -0.15 && y - yo < 0.65;
        var pts = Math.min(yt - y, 0.8) - (choca ? 2 : 0) - 0.08 * Math.abs(x - x0);
        if (pts > pm) { pm = pts; mejor = [x, y]; }
      }
      return mejor;
    }

    function pintar() {
      var t = terminos();
      function lg(fn) { return function (x) { var v = fn(pot10(x)); return v > 0 ? Math.log10(v) : NaN; }; }
      var fN = lg(t.n), fD = lg(t.d);
      var fT = lg(function (g) { var a = t.n(g), b = t.d(g); return Math.sqrt(a * a + b * b); });
      /* sin nombre: no entran en la leyenda (serían dos trazos iguales); los identifican sus rótulos */
      G.curva('n', fN, { serie: 'ref', punteada: true, fina: true, n: 300 });
      G.curva('d', fD, { serie: 'ref', punteada: true, fina: true, n: 300 });
      G.curva('tot', fT, { serie: 'tinta', nombre: 'Error total', fmt: fmtCur, n: 300 });

      var pN = lugar(fN, fD, fT, -2.5), pD = lugar(fD, fN, fT, -0.3);
      /* los rótulos van debajo de su curva: el total siempre queda por encima de cada término */
      var abajo = 15 * G.escalaTexto;
      if (pN) G.texto('tn', pN[0], pN[1], 'ruido', { ancla: 'middle', dy: abajo, suave: true }); else G.quitar('tn');
      if (pD) G.texto('td', pD[0], pD[1], 'deriva', { ancla: 'middle', dy: abajo, suave: true }); else G.quitar('td');

      /* mínimo del total, en una grilla fina de log g */
      var M = 1200, mejor = 0, vmin = Infinity, i, x, v;
      for (i = 0; i <= M; i++) {
        x = LGMIN + (LGMAX - LGMIN) * i / M; v = fT(x);
        if (v < vmin) { vmin = v; mejor = i; }
      }
      var xo = LGMIN + (LGMAX - LGMIN) * mejor / M, go = pot10(xo), eo = pot10(vmin);
      if (vmin >= YMIN && vmin <= 2) G.punto('min', xo, vmin, { serie: 'tinta' }); else G.quitar('min');
      var borde = mejor === 0;
      lG(borde ? '≤ 0,001' : sig(go, 2));
      lBw((borde ? '≤ ' : '') + sig(go / (2 * PI * T), 2) + ' Hz');
      lE(sig(eo, 2) + ' % de Vπ');
    }

    Graf.deslizador(F.controles, { rotulo: 'Ruido del monitor', min: -120, max: -60, paso: 1, valor: est.ruido,
      formato: function (v) { return Graf.num(v, 0) + ' dB/Hz'; }, alCambiar: function (v) { est.ruido = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Amplitud del tono', min: 0.1, max: 3, paso: 0.1, valor: est.d,
      formato: function (v) { return Graf.num(v, 1) + ' % de Vπ'; }, alCambiar: function (v) { est.d = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Deriva aleatoria', min: 0, max: 2, paso: 0.05, valor: est.D,
      formato: function (v) { return Graf.num(v, 2) + ' % de Vπ/√s'; }, alCambiar: function (v) { est.D = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Rampa', min: 0, max: 5, paso: 0.1, valor: est.r,
      formato: function (v) { return Graf.num(v, 1) + ' % de Vπ/s'; }, alCambiar: function (v) { est.r = v; pintar(); } });

    pintar();
  }

  figEscalon();
  figCompromiso();
})();
