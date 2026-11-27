/* cap19.js — Control automático de bias (ABC): qué mide el monitor.
   Requiere js/graf.js y js/abc.js. Figuras: fig-abc-espectro, fig-abc-curvas, fig-abc-rf.
   Modelo: E = ½·[sin(a_I + θ_I) + e^{jφ}·sin(a_Q + θ_Q)], θ en % de Vπ (θ[rad] = error·ABC.PCT).
   Colores por entidad: hijo I = serie 1, hijo Q = serie 2, fase del padre = serie 3. */
(function () {
  'use strict';

  var PI = Math.PI;
  var FORMATOS = [['qpsk', 'QPSK'], ['16qam', '16QAM'], ['64qam', '64QAM'], ['nyquist', 'Nyquist']];
  function fmtPct(v) { return Graf.num(v, 1) + ' % de Vπ'; }
  function fmtDb(v) { return isFinite(v) ? Graf.num(v, 1) + ' dB' : '−∞'; }
  function fmt3(v) { return Graf.num(v, 3); }

  /* Marcadores de equilibrio: lleno (estable) o hueco (inestable). Van en una capa propia porque
     graf.js no trae puntos huecos y porque los de los bordes del eje no tienen que recortarse. */
  function capaMarcas(G) {
    var g = Graf.svg('g', { 'pointer-events': 'none' }, G.svg);
    return function (lista, serie) {
      g.textContent = '';
      lista.forEach(function (m) {
        var c = Graf.svg('circle', { cx: G.X(m.x), cy: G.Y(m.y), r: 5 }, g);
        if (m.estable) c.setAttribute('class', 'r' + serie + ' marca-pt');
        else {
          c.setAttribute('class', 's' + serie);
          c.style.fill = 'var(--papel)'; c.style.strokeWidth = 2;
        }
      });
    };
  }

  /* Clave de los marcadores, con el mismo estilo que la leyenda de graf.js (va en cada panel para
     que los dos queden a la misma altura). */
  function claveMarcas(G, serie) {
    var d = Graf.html('div', 'graf-leyenda');
    G.raiz.insertBefore(d, G.svg);
    [[true, 'Punto lleno: equilibrio estable'], [false, 'Punto hueco: inestable']].forEach(function (c) {
      var sp = Graf.html('span', null, d);
      var i = Graf.html('i', 'pt k' + serie, sp);
      if (!c[0]) { i.style.background = 'var(--papel)'; i.style.border = '2px solid var(--s' + serie + ')'; i.style.boxSizing = 'border-box'; i.style.width = i.style.height = '9px'; }
      sp.appendChild(document.createTextNode(c[1]));
    });
  }

  /* ——— Figura 19.1: el espectro del monitor ——— */
  function figEspectro() {
    var F = Graf.figura('fig-abc-espectro');
    if (!F) return;
    var SEMILLA = 2024, VENTANAS = 8, FMAX = 12000, PISO = -140;

    var G = Graf.crear(F.lienzo, {
      x: [0, 12], y: [PISO, -20],
      ejeX: 'Frecuencia (kHz)', ejeY: 'Nivel (dB respecto de la continua)',
      marcasX: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], marcasY: [-140, -120, -100, -80, -60, -40, -20],
      rotuloCursor: 'f', fxCursor: function (v) { return Graf.num(v, 2) + ' kHz'; }
    });

    var est = { eI: 2, eQ: -1, eP: 8, d: 1, ruido: -110 };   // con −100 dB/Hz las líneas de 2 y 8 kHz quedan al ras del piso
    var sim = ABC.crear({ lazoI: false, lazoQ: false, lazoP: false, derivaAzar: 0,
      formato: 'nyquist', exc: 0.6, dI: est.d, dQ: est.d, ruidoDb: est.ruido, semilla: SEMILLA });

    var ROT = [[2, 'fase'], [3, 'hijo I'], [5, 'hijo Q'], [6, '2f'], [8, 'fase'], [10, '2f']];
    var l3 = Graf.lectura(F.lecturas, 'Línea de 3 kHz');
    var l5 = Graf.lectura(F.lecturas, 'Línea de 5 kHz');
    var l2 = Graf.lectura(F.lecturas, 'Línea de 2 kHz');

    function pintar() {
      /* misma semilla en cada repintado: el ruido de fondo no salta al mover un deslizador */
      sim.p.dI = sim.p.dQ = est.d; sim.p.ruidoDb = est.ruido;
      sim.reiniciar(SEMILLA);
      sim.calibrar();
      sim.situar(est.eI, est.eQ, est.eP);
      var acc = null, i, k, esp;
      for (k = 0; k < VENTANAS; k++) {
        sim.paso();
        esp = sim.espectro();
        if (!acc) acc = esp.map(function (b) { return { f: b.f, p: 0 }; });
        for (i = 0; i < esp.length; i++) acc[i].p += Math.pow(10, esp[i].db / 10) / VENTANAS;
      }
      var pts = [], porF = {};
      for (i = 0; i < acc.length && acc[i].f <= FMAX; i++) {
        var db = 10 * Math.log10(Math.max(acc[i].p, 1e-30));
        porF[Math.round(acc[i].f)] = db;
        pts.push([acc[i].f / 1000, Math.max(PISO, db)]);
      }
      pts.unshift([0, pts[0][1]]);
      G.curva('esp', pts, { serie: 'tinta', fina: true, nombre: 'Espectro del monitor',
        fmt: function (v) { return Graf.num(v, 1) + ' dB'; } });

      /* Rótulo sobre lo más alto del entorno (±5 bins): así no pisa ni la línea ni el ruido.
         Si la línea llega arriba del todo, el rótulo pasa al costado. */
      var df = acc[0].f;
      ROT.forEach(function (r, j) {
        var c = Math.round(r[0] * 1000 / df) - 1, y = PISO;
        for (var b = Math.max(0, c - 5); b <= Math.min(pts.length - 2, c + 5); b++) y = Math.max(y, pts[b + 1][1]);
        if (y > -36) G.texto('rot' + j, r[0], -24, r[1], { ancla: 'start', dx: 5, dy: 4 * G.escalaTexto, suave: true });
        else G.texto('rot' + j, r[0], y, r[1], { ancla: 'middle', dx: 0, dy: -6, suave: true });
      });
      l3(fmtDb(porF[3000])); l5(fmtDb(porF[5000])); l2(fmtDb(porF[2000]));
    }

    Graf.deslizador(F.controles, { rotulo: 'Error del hijo I', min: -10, max: 10, paso: 0.1, valor: est.eI,
      formato: fmtPct, alCambiar: function (v) { est.eI = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error del hijo Q', min: -10, max: 10, paso: 0.1, valor: est.eQ,
      formato: fmtPct, alCambiar: function (v) { est.eQ = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error de fase', min: -30, max: 30, paso: 0.5, valor: est.eP,
      formato: function (v) { return Graf.num(v, 1) + '°'; }, alCambiar: function (v) { est.eP = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Amplitud del tono', min: 0.2, max: 3, paso: 0.1, valor: est.d,
      formato: fmtPct, alCambiar: function (v) { est.d = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Ruido del monitor', min: -120, max: -70, paso: 1, valor: est.ruido,
      formato: function (v) { return Graf.num(v, 0) + ' dB/Hz'; }, alCambiar: function (v) { est.ruido = v; pintar(); } });

    pintar();
  }

  /* ——— Figura 19.2: curvas de error y puntos de equilibrio ——— */
  function figCurvas() {
    var F = Graf.figura('fig-abc-curvas');
    if (!F) return;
    var P = F.paneles(2, ['Hijo I: línea de su tono', 'Padre: batido de los dos tonos']);
    var PCT = ABC.PCT;

    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-200, 200], y: [-0.27, 0.27],
      ejeX: 'Error de bias del hijo I (% de Vπ)', ejeY: 'Señal de error (por unidad de tono)',
      marcasX: [-200, -100, 0, 100, 200], marcasY: [-0.2, -0.1, 0, 0.1, 0.2],
      rotuloCursor: 'Error de bias', fxCursor: function (v) { return Graf.num(v, 0) + ' % de Vπ'; },
      fy: function (v) { return Graf.auto(v, 2); }
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [-180, 180], y: [-0.27, 0.27],
      ejeX: 'Fase del padre φ (°)', ejeY: 'Señal de error (por unidad de los dos tonos)',
      marcasX: [-180, -90, 0, 90, 180], marcasY: [-0.2, -0.1, 0, 0.1, 0.2],
      fx: function (v) { return Graf.auto(v, 0) + '°'; },
      rotuloCursor: 'φ', fxCursor: function (v) { return Graf.num(v, 0) + '°'; },
      fy: function (v) { return Graf.auto(v, 2); }
    });

    /* el de 0 % va corrido a la derecha para que no lo atraviese la línea del cero */
    [[-200, 'nulo'], [-100, 'pico'], [0, 'nulo'], [100, 'pico'], [200, 'nulo']].forEach(function (r, i) {
      A.texto('rot' + i, r[0], 0.27, r[1], { ancla: r[0] === 0 ? 'start' : 'middle', dx: r[0] === 0 ? 4 : 0,
        dy: 14 * A.escalaTexto, suave: true });
    });
    claveMarcas(A, 1); claveMarcas(B, 3);
    B.vlinea('v90', 90, { punteada: true });
    B.vlinea('vm90', -90, { punteada: true });

    var marcasA = capaMarcas(A), marcasB = capaMarcas(B);
    var est = { formato: 'qpsk', exc: 0.3, tI: 0 };
    var lC2 = Graf.lectura(F.lecturas, 'C₂ = E[cos 2a]');
    var lHijo = Graf.lectura(F.lecturas, 'El lazo del hijo se engancha en');
    var lFase = Graf.lectura(F.lecturas, 'El lazo de fase se engancha en');

    function pintar() {
      var s = ABC.estad(est.formato, est.exc), c1 = s.c1, c2 = s.c2, tI = est.tI * PCT;

      /* Panel 1: s_I(θ_I) = ∂P/∂θ_I con θ_Q = 0 y φ = 90°. Cruces en múltiplos de 100 % de Vπ.
         El controlador tiene el signo de excursión chica (C2 > 0): estable ⇔ pendiente positiva. */
      A.curva('sI', function (x) { return ABC.componentes(x * PCT, 0, PI / 2, c1, c2, 1, 1).f1; },
        { serie: 1, nombre: 'Error del hijo I', n: 400, fmt: fmt3 });
      var mA = [];
      if (Math.abs(c2) >= 0.02) {
        for (var k = -2; k <= 2; k++) {
          var pend = c2 * Math.cos(k * PI);                 // ∝ d s_I/dθ en θ = k·100 %
          mA.push({ x: k * 100, y: 0, estable: pend > 0 });
        }
      }
      marcasA(mA, 1);

      /* Panel 2: batido(φ) = ¼·cos φ·C1²·cos θ_I. Estable ⇔ pendiente negativa en el cruce
         (comprobado con ABC.crear: θ_I = 0 → φ = +90°; θ_I = 200 % → φ = −90°). */
      B.curva('bat', function (x) { return ABC.componentes(tI, 0, x * PI / 180, c1, c2, 1, 1).batido; },
        { serie: 3, nombre: 'Error de fase', n: 360, fmt: fmt3 });
      var hayFase = c1 * c1 >= 0.02, mB = [];
      if (hayFase) {
        [90, -90].forEach(function (f) {
          var pend = -Math.sin(f * PI / 180) * Math.cos(tI);   // ∝ d(batido)/dφ
          mB.push({ x: f, y: 0, estable: pend < 0 });
        });
      }
      marcasB(mB, 3);

      lC2(Graf.num(c2, 3));
      lHijo(Math.abs(c2) < 0.02 ? 'ningún lado: no hay señal' : c2 > 0 ? 'el nulo' : 'el pico');
      lFase(!hayFase ? 'ningún lado: no hay señal' : Math.cos(tI) > 0 ? '+90°' : '−90°');
    }

    Graf.opciones(F.controles, { rotulo: 'Formato', opciones: FORMATOS, valor: est.formato,
      alCambiar: function (v) { est.formato = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Excursión', min: 0.05, max: 1, paso: 0.01, valor: est.exc,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; }, alCambiar: function (v) { est.exc = v; pintar(); } });
    Graf.opciones(F.controles, { rotulo: 'Hijo I en', opciones: [[0, 'su nulo'], [200, 'el nulo vecino']], valor: est.tI,
      alCambiar: function (v) { est.tI = v; pintar(); } });

    pintar();
  }

  /* ——— Figura 19.3: sin dither, la potencia de RF del monitor contra φ ———
     Var[P] = (1/16)·[2·V + 4·cos²φ·M²],  M = E[sin²a] = (1 − C2)/2,  V = E[sin⁴a] − M²,
     E[sin⁴a] = (3 − 4·C2 + C4)/8,  C4 = E[cos 4a]. Normalizada a su valor en φ = 0°. */
  function c4De(formato, exc) {
    if (formato === 'nyquist') {
      var s = (PI / 2) * exc / ABC.PICO_A_RMS;
      return Math.exp(-8 * s * s);
    }
    var L = formato === 'qpsk' ? 2 : formato === '64qam' ? 8 : 4, c = 0;
    for (var i = 0; i < L; i++) c += Math.cos(4 * (PI / 2) * exc * (2 * i - (L - 1)) / (L - 1));
    return c / L;
  }
  function momentosRF(formato, exc) {
    var c2 = ABC.estad(formato, exc).c2, M = (1 - c2) / 2;
    var V = Math.max(0, (3 - 4 * c2 + c4De(formato, exc)) / 8 - M * M);
    return { M: M, V: V };
  }

  function figRF() {
    var F = Graf.figura('fig-abc-rf');
    if (!F) return;

    var G = Graf.crear(F.lienzo, {
      x: [0, 180], y: [-0.06, 1.05], md: 24, leyenda: false,   // y desde −0,06 y md: que «0» y «180°» no se pisen ni salgan
      ejeX: 'Fase del padre φ (°)', ejeY: 'Potencia de RF (relativa a φ = 0°)',
      marcasX: [0, 30, 60, 90, 120, 150, 180], marcasY: [0, 0.25, 0.5, 0.75, 1],
      fx: function (v) { return Graf.auto(v, 0) + '°'; },
      rotuloCursor: 'φ', fxCursor: function (v) { return Graf.num(v, 0) + '°'; },
      fy: function (v) { return Graf.auto(v, 2); }
    });
    G.vlinea('v90', 90, { punteada: true });

    /* Los formatos no son entidades I/Q/fase: van todos en 'tinta' y con rótulo directo.
       Los mínimos (en 90°) quedan siempre separados: 0 · 0,15–0,24 · 0,36–0,49. */
    var CURVAS = [['qpsk', 'QPSK', true], ['16qam', '16QAM', true], ['nyquist', 'Nyquist', false]];
    var lect = CURVAS.map(function (c) { return Graf.lectura(F.lecturas, 'Contraste (máximo/mínimo), ' + c[1]); });

    function pintar(exc) {
      CURVAS.forEach(function (c, i) {
        var m = momentosRF(c[0], exc), M2 = m.M * m.M, ref = 2 * m.V + 4 * M2;
        G.curva('rf' + c[0], function (x) {
          var cp = Math.cos(x * PI / 180);
          return ref > 0 ? (2 * m.V + 4 * cp * cp * M2) / ref : NaN;
        }, { serie: 'tinta', fina: c[2], nombre: c[1], fmt: fmt3 });
        /* rótulo abajo a la derecha de la curva (la curva sube hacia la derecha y no lo pisa): 16QAM y
           Nyquist bajo su mínimo; QPSK, cuyo mínimo toca el eje, sobre su rama derecha */
        var xr = c[0] === 'qpsk' ? 122 : 90, cr = Math.cos(xr * PI / 180);
        G.texto('rot' + c[0], xr, (2 * m.V + 4 * cr * cr * M2) / ref, c[1],
          { ancla: 'start', dx: 5, dy: 15 * G.escalaTexto });
        /* máximo en 0° y 180°, mínimo en 90° */
        var cociente = ref / (2 * m.V);
        lect[i](m.V <= 1e-12 * ref ? 'total' : Graf.num(10 * Math.log10(cociente), 1) + ' dB');
      });
    }

    Graf.deslizador(F.controles, { rotulo: 'Excursión', min: 0.2, max: 1, paso: 0.05, valor: 0.6,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; }, alCambiar: pintar });
    pintar(0.6);
  }

  figEspectro();
  figCurvas();
  figRF();
})();
