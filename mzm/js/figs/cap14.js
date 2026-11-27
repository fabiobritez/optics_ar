/* cap14.js — figuras del capítulo 14, «Alternativas al Mach-Zehnder».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: campo = serie 1, potencia = serie 2.
   Fasores: brazo 1 = serie 1, brazo 2 = serie 2, salida = 'tinta'. */
(function () {
  'use strict';
  var PI = Math.PI;

  function log10(v) { return Math.log(v) / Math.LN10; }
  function f3(v) { return Graf.num(v, 3); }
  /* Ángulo llevado a (−π, π]. */
  function envolverAng(x) {
    while (x > PI) x -= 2 * PI;
    while (x <= -PI) x += 2 * PI;
    return x;
  }
  function grados(rad) {
    var g = rad * 180 / PI;
    if (g <= -179.95) g = 180;
    return Graf.num(g, 1) + '°';
  }

  /* Amplitud del armónico k de una muestra periódica (DFT directa), como en cap06.js. */
  function armonico(y, k) {
    var N = y.length, re = 0, im = 0;
    for (var n = 0; n < N; n++) {
      var ang = 2 * PI * k * n / N;
      re += y[n] * Math.cos(ang); im -= y[n] * Math.sin(ang);
    }
    return Math.hypot(re, im) / N;
  }

  /* ——— Figura: modulador de electroabsorción (EAM) ———
     Modelo empírico: T(V) = exp(−(V/V0)^a) para V ≥ 0 (voltaje inverso); campo = √T. */
  function figEam() {
    var F = Graf.figura('fig-eam');
    if (!F) return;
    var P = F.paneles(2, ['Curva de transmisión', 'Salida en el tiempo']);
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [0, 2.6], y: [0, 1.05], marcasX: [0, 0.5, 1, 1.5, 2, 2.5],
      marcasY: [0, 0.2, 0.4, 0.6, 0.8, 1], ejeX: 'V / V₀ (voltaje inverso)', ejeY: 'Transmisión',
      leyenda: true, rotuloCursor: 'V', fxCursor: function (v) { return Graf.num(v, 2) + ' V₀'; },
      alt: 'Transmisión de potencia y de campo del modulador de electroabsorción en función del voltaje inverso'
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 2], y: [0, 1.05], marcasX: [0, 0.5, 1, 1.5, 2],
      marcasY: [0, 0.2, 0.4, 0.6, 0.8, 1], ejeX: 'Tiempo (períodos)', ejeY: 'Potencia de salida',
      leyenda: true, alt: 'Potencia de salida del modulador de electroabsorción en el tiempo'
    });

    var est = { bias: 0.9, exc: 1.0, a: 2.5 };
    function T(x) { return Math.exp(-Math.pow(Math.max(0, x), est.a)); }
    function dT(x) {
      var h = 1e-4;
      if (x < h) return (T(x + h) - T(x)) / h;   // en V = 0 la curva tiene un quiebre: derivada por la derecha
      return (T(x + h) - T(x - h)) / (2 * h);
    }

    var lEx = Graf.lectura(F.lecturas, 'Extinción dinámica');
    var lPe = Graf.lectura(F.lecturas, 'Pérdida en el nivel alto');
    var lH2 = Graf.lectura(F.lecturas, '2.º armónico (HD2)');
    var lSg = Graf.lectura(F.lecturas, 'Signo del campo');
    lSg('siempre positivo');

    function pintar() {
      var b = est.bias, m = est.exc / 2;
      function v(t) { return Math.max(0, b + m * Math.sin(2 * PI * t)); }

      A.banda('exc', Math.max(0, b - m), b + m, { serie: 2 });
      A.curva('pot', T, { serie: 2, nombre: 'Potencia', fmt: f3 });
      A.curva('campo', function (x) { return Math.sqrt(T(x)); }, { serie: 1, nombre: 'Campo', fmt: f3 });
      A.vlinea('vb', b);
      A.punto('pc', b, Math.sqrt(T(b)), { serie: 1 });
      A.punto('pp', b, T(b), { serie: 2 });

      var t0 = T(b), d0 = dT(b);
      B.curva('sal', function (t) { return T(v(t)); }, { serie: 2, nombre: 'Potencia de salida', n: 720, fmt: f3 });
      B.curva('lin', function (t) { return t0 + d0 * m * Math.sin(2 * PI * t); },
        { serie: 'ref', punteada: true, nombre: 'Lineal ideal', fmt: f3 });

      var N = 256, y = [], mn = Infinity, mx = -Infinity;
      for (var n = 0; n < N; n++) {
        var p = T(v(n / N));
        y.push(p);
        if (p < mn) mn = p;
        if (p > mx) mx = p;
      }
      var ex = 10 * log10(mx / mn);
      lEx(ex > 60 ? '> 60 dB' : Graf.num(ex, 1) + ' dB');
      lPe(Graf.num(-10 * log10(mx), 2) + ' dB');
      var c1 = armonico(y, 1);
      if (c1 < 1e-9) lH2('—');
      else {
        var db = 20 * log10(armonico(y, 2) / c1);
        lH2(!(db >= -80) ? '< −80 dBc' : Graf.num(db, 1) + ' dBc');
      }
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Bias', min: 0, max: 2.5, paso: 0.01, valor: est.bias,
      formato: function (v) { return Graf.num(v, 2) + ' V₀'; },
      alCambiar: function (v) { est.bias = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Excursión pico a pico', min: 0, max: 2, paso: 0.01, valor: est.exc,
      formato: function (v) { return Graf.num(v, 2) + ' V₀'; },
      alCambiar: function (v) { est.exc = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Forma de la curva a', min: 1, max: 4, paso: 0.1, valor: est.a,
      formato: function (v) { return Graf.num(v, 1); },
      alCambiar: function (v) { est.a = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: modulador de anillo resonante (all-pass) ———
     t(φ) = (r − a·e^{jφ}) / (1 − r·a·e^{jφ}). */
  function figAnillo() {
    var F = Graf.figura('fig-anillo');
    if (!F) return;
    var P = F.paneles(2, ['Espectro de transmisión', 'Campo de salida (plano complejo)']);
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-0.8, 0.8], y: [0, 1.05], marcasX: [-0.8, -0.4, 0, 0.4, 0.8],
      marcasY: [0, 0.2, 0.4, 0.6, 0.8, 1], ejeX: 'Desintonía de fase por vuelta (rad)', ejeY: 'Potencia transmitida',
      rotuloCursor: 'φ', fxCursor: function (v) { return Graf.num(v, 3) + ' rad'; },
      alt: 'Potencia transmitida por el anillo en función de la desintonía de fase por vuelta'
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [-1.15, 1.15], y: [-1.15, 1.15], igual: true, cursor: false,
      marcasX: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], marcasY: [-1, -0.5, 0, 0.5, 1], ejeX: 'Re', ejeY: 'Im',
      leyenda: true, alt: 'Campo de salida del anillo en el plano complejo y su recorrido al barrer la desintonía'
    });

    var est = { phi: 0.12, a: 0.95, aco: 'crit' };
    function rDe() {
      var a = est.a;
      if (est.aco === 'sub') return (1 + a) / 2;
      if (est.aco === 'sobre') return Math.max(0.5, 2 * a - 1);
      return a;
    }
    /* Campo complejo t(φ) = [re, im]. */
    function t(phi, r, a) {
      var nr = r - a * Math.cos(phi), ni = -a * Math.sin(phi);
      var dr = 1 - r * a * Math.cos(phi), di = -r * a * Math.sin(phi);
      var d2 = dr * dr + di * di;
      return [(nr * dr + ni * di) / d2, (ni * dr - nr * di) / d2];
    }
    function pot(phi, r, a) {
      var c = Math.cos(phi);
      return (a * a - 2 * r * a * c + r * r) / (1 - 2 * r * a * c + r * r * a * a);
    }

    var lP = Graf.lectura(F.lecturas, 'Potencia');
    var lF = Graf.lectura(F.lecturas, 'Fase de la salida');
    var lW = Graf.lectura(F.lecturas, 'Ancho de la resonancia');
    var lE = Graf.lectura(F.lecturas, 'Extinción en resonancia');

    function pintar() {
      var a = est.a, r = rDe(), phi = est.phi;
      A.curva('pt', function (x) { return pot(x, r, a); }, { serie: 2, nombre: 'Potencia transmitida', n: 1200, fmt: f3 });
      A.vlinea('vf', phi);
      var p = pot(phi, r, a);
      A.punto('pf', phi, p, { serie: 2 });

      /* t(φ) es una transformación de Möbius del círculo unidad: su recorrido es un círculo
         simétrico respecto del eje real, con diámetro entre t(0) y t(π). Se dibuja exacto
         (muestrear en φ deja la zona de la resonancia con pocos puntos cuando el anillo es angosto). */
      var x0 = (r - a) / (1 - r * a), xp = (r + a) / (1 + r * a);
      var cx = (x0 + xp) / 2, R = Math.abs(xp - x0) / 2, circ = [];
      for (var i = 0; i <= 240; i++) circ.push([cx + R * Math.cos(2 * PI * i / 240), R * Math.sin(2 * PI * i / 240)]);
      B.curva('lugar', circ, { serie: 'ref', punteada: true, fina: true, nombre: 'Recorrido al barrer φ', sinCursor: true });
      var s = t(phi, r, a), amp = Math.hypot(s[0], s[1]);
      B.flecha('sal', 0, 0, s[0], s[1], { serie: 'tinta', nombre: 'Salida', grosor: 2.5 });

      lP(Graf.num(p, 3) + ' (' + (p < 1e-6 ? '< −60 dB' : Graf.num(10 * log10(p), 1) + ' dB') + ')');
      lF(amp < 1e-4 ? '—' : grados(Math.atan2(s[1], s[0])));
      var ra = r * a;
      lW(Graf.num(2 * (1 - ra) / Math.sqrt(ra), 3) + ' rad');
      var ext = -20 * log10(Math.abs(a - r) / (1 - ra));
      lE(!(ext <= 60) ? '> 60 dB' : Graf.num(ext, 1) + ' dB');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Desintonía (∝ voltaje)', min: -0.8, max: 0.8, paso: 0.005, valor: est.phi,
      formato: function (v) { return Graf.num(v, 3) + ' rad'; },
      alCambiar: function (v) { est.phi = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Transmisión por vuelta a', min: 0.85, max: 0.99, paso: 0.005, valor: est.a,
      formato: function (v) { return Graf.num(v, 3); },
      alCambiar: function (v) { est.a = v; pintar(); }
    });
    Graf.opciones(F.controles, {
      rotulo: 'Acoplamiento', valor: est.aco,
      opciones: [['sub', 'Subacoplado'], ['crit', 'Crítico'], ['sobre', 'Sobreacoplado']],
      alCambiar: function (v) { est.aco = v; pintar(); }
    });
    pintar();
  }

  /* ——— Figura: un MZM de doble excitación alcanza cualquier punto del disco ———
     E = ½·(e^{jφ1} + e^{jφ2}), φk = π·vk. */
  function figDoble() {
    var F = Graf.figura('fig-doble');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 440, x: [-1.15, 1.15], y: [-1.15, 1.15], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2], marcasY: [-1, -0.5, 0, 0.5, 1], leyenda: true,
      alt: 'Fasores de los dos brazos de un MZM de doble excitación y su suma, sobre una constelación 16QAM'
    });

    var NIV = [-0.6, -0.2, 0.2, 0.6], QAM = [];
    // orden de lectura: de arriba hacia abajo, de izquierda a derecha
    for (var iq = NIV.length - 1; iq >= 0; iq--) for (var ii = 0; ii < NIV.length; ii++) QAM.push([NIV[ii], NIV[iq]]);

    var circ = [];
    for (var i = 0; i <= 240; i++) circ.push([Math.cos(2 * PI * i / 240), Math.sin(2 * PI * i / 240)]);
    G.curva('borde', circ, { serie: 'ref', punteada: true, fina: true, nombre: 'Borde de la zona alcanzable', sinCursor: true });
    G.puntos('qam', QAM, {
      serie: 'ref', r: 3, nombre: '16QAM de referencia',
      info: function (p) { return 'I ' + Graf.num(p[0], 1) + ' · Q ' + Graf.num(p[1], 1); }
    });

    /* Voltajes (en Vπ de fase) que llevan la salida al punto (I, Q). */
    function solucion(I, Qv) {
      var rho = Math.min(1, Math.hypot(I, Qv)), th = Math.atan2(Qv, I), d = Math.acos(rho);
      return [envolverAng(th + d) / PI, envolverAng(th - d) / PI];
    }

    var idx = 7;                       // (0,6; 0,2)
    var ini = solucion(QAM[idx][0], QAM[idx][1]);
    /* el estado guarda el valor exacto; el deslizador solo lo muestra redondeado a su paso */
    var est = { v1: ini[0], v2: ini[1] };

    var lI = Graf.lectura(F.lecturas, 'I');
    var lQ = Graf.lectura(F.lecturas, 'Q');
    var lA = Graf.lectura(F.lecturas, 'Amplitud');
    var lF = Graf.lectura(F.lecturas, 'Fases de los brazos');

    function pintar() {
      var p1 = PI * est.v1, p2 = PI * est.v2;
      var a1 = [0.5 * Math.cos(p1), 0.5 * Math.sin(p1)];
      var E = [a1[0] + 0.5 * Math.cos(p2), a1[1] + 0.5 * Math.sin(p2)];
      G.flecha('b1', 0, 0, a1[0], a1[1], { serie: 1, nombre: 'Brazo 1' });
      G.flecha('b2', a1[0], a1[1], E[0], E[1], { serie: 2, nombre: 'Brazo 2' });
      G.flecha('sal', 0, 0, E[0], E[1], { serie: 'tinta', nombre: 'Salida', grosor: 2.5 });
      lI(Graf.num(E[0], 3));
      lQ(Graf.num(E[1], 3));
      lA(Graf.num(Math.hypot(E[0], E[1]), 3));
      lF('φ₁ = ' + grados(envolverAng(p1)) + ' · φ₂ = ' + grados(envolverAng(p2)));
    }

    function fmtV(v) { return Graf.num(v, 3) + ' π'; }
    var c1 = Graf.deslizador(F.controles, {
      rotulo: 'Fase del brazo 1, φ₁', min: -1, max: 1, paso: 0.005, valor: est.v1, formato: fmtV,
      alCambiar: function (v) { est.v1 = v; pintar(); }
    });
    var c2 = Graf.deslizador(F.controles, {
      rotulo: 'Fase del brazo 2, φ₂', min: -1, max: 1, paso: 0.005, valor: est.v2, formato: fmtV,
      alCambiar: function (v) { est.v2 = v; pintar(); }
    });
    var bot = Graf.html('button', 'boton', F.controles, 'Siguiente símbolo');
    bot.type = 'button';
    bot.addEventListener('click', function () {
      idx = (idx + 1) % QAM.length;
      var s = solucion(QAM[idx][0], QAM[idx][1]);
      est.v1 = s[0]; est.v2 = s[1];
      c1.valor = s[0]; c2.valor = s[1];
      pintar();
    });
    pintar();
  }

  figEam();
  figAnillo();
  figDoble();
})();
