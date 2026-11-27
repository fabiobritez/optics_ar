/* cap22.js — «El simulador»: control automático de bias (ABC) de un modulador IQ.
   Requiere js/graf.js y js/abc.js (la física está toda en abc.js; acá solo se la anima y se la dibuja).
   Figura: fig-abc-sim.
   Unidades: errores de los hijos en % de Vπ (100 % = del nulo al pico), fase del padre en grados.
   Campo transmitido (para la constelación): E = ½·[E_I + e^{jφ}·E_Q],  E_X = sin(a + θ_X) + j·γ·cos(a + θ_X),
   a = (π/2)·exc·nivel, θ = (π/200)·error %, φ = 90° + ε, γ = 10^(−ER/20) (0 con extinción ideal). */
(function () {
  'use strict';

  var PI = Math.PI;
  var PCT = PI / 200;

  /* Número con n cifras significativas (coma decimal). */
  function sig(v, n) {
    if (!isFinite(v)) return '—';
    if (v === 0) return '0';
    var d = Math.max(0, Math.min(5, n - 1 - Math.floor(Math.log10(Math.abs(v)))));
    return Graf.num(v, d);
  }

  /* Escalones 1-2-5 para los ejes simétricos con autoajuste. */
  var NIVELES = [];
  (function () {
    for (var k = -2; k <= 4; k++) [1, 2, 5].forEach(function (m) { NIVELES.push(+(m * Math.pow(10, k)).toPrecision(3)); });
  })();
  /* Sube enseguida; baja solo si el máximo quedó holgado (< 70 % del escalón siguiente) durante 1 s. */
  function autoEje(est, m, dt, NIV) {
    NIV = NIV || NIVELES;
    var i, nec = NIV[NIV.length - 1];
    for (i = 0; i < NIV.length; i++) if (NIV[i] >= m * 1.08) { nec = NIV[i]; break; }
    if (nec > est.Y) { est.Y = nec; est.bajar = 0; return; }
    /* destino al bajar: el escalón justo si queda holgado, si no el siguiente (así no parpadea en el borde) */
    var dest = (m * 1.08 <= 0.7 * nec || i === 0) ? nec : NIV[Math.min(i + 1, NIV.length - 1)];
    if (dest < est.Y) {
      est.bajar += dt;
      if (est.bajar > 1) { est.Y = dest; est.bajar = 0; }
    } else est.bajar = 0;
  }

  /* Escalones para el eje de la constelación (campo normalizado). */
  var NIVELES_C = [];
  (function () {
    for (var k = -2; k <= -1; k++) [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8].forEach(function (m) { NIVELES_C.push(+(m * Math.pow(10, k)).toPrecision(3)); });
    NIVELES_C.push(1, 1.2);
  })();
  function envolver(g) { g = g - 360 * Math.floor((g + 180) / 360); return g === -180 ? 180 : g; }   // a (−180°, 180°]

  /* Tabla de ganancias (deslizador casi logarítmico, más fino cerca de 2). */
  var GANANCIAS = [];
  (function () {
    for (var k = -3; k <= -1; k++) [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9].forEach(function (m) {
      GANANCIAS.push(+(m * Math.pow(10, k)).toPrecision(3));
    });
    [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.95, 2, 2.05, 2.1, 2.15, 2.2].forEach(function (g) { GANANCIAS.push(g); });
  })();
  function indiceGanancia(g) {
    var mejor = 0, dm = Infinity;
    GANANCIAS.forEach(function (x, i) { var d = Math.abs(Math.log(x / g)); if (d < dm) { dm = d; mejor = i; } });
    return mejor;
  }
  function fmtGanancia(g) { return g < 0.01 ? Graf.num(g, 3) : g < 0.1 ? Graf.auto(g, 3) : Graf.auto(g, 2); }

  /* Niveles de cada eje de la constelación. Nyquist se dibuja como 16QAM con la misma excursión. */
  function niveles(formato) {
    var L = formato === 'qpsk' ? 2 : formato === '64qam' ? 8 : 4, out = [];
    for (var i = 0; i < L; i++) out.push((2 * i - (L - 1)) / (L - 1));
    return out;
  }

  var DEF = {
    formato: 'nyquist', exc: 0.6, dither: 1, gH: 0.05, gP: 0.02,
    lazoI: true, lazoQ: true, lazoP: true, ruido: -90, azar: 0.1, rampa: 0,
    er: 0, adc: 0, tau: 0
  };

  var EXPERIMENTOS = [
    { id: 1, nombre: 'Arranque', cfg: {}, situar: [60, -45, 40],
      texto: 'Los hijos convergen primero; la fase, después y más despacio. Mirá cómo crecen las líneas de 3 y 5 kHz al principio y cómo se hunden al enganchar.' },
    { id: 2, nombre: 'Deriva rápida, lazo lento', cfg: { rampa: 2, gH: 0.005 },
      texto: 'El lazo sigue la rampa con un error constante: rampa × ventana / ganancia. Subí la ganancia y mirá cómo se achica.' },
    { id: 3, nombre: 'Demasiada ganancia', cfg: { gH: 2.05, azar: 0.1 },
      texto: 'Con ganancia mayor que 2 cada corrección se pasa de largo por más de lo que corrige. En un lazo lineal el error crecería sin límite; acá la curva del detector se achata lejos del nulo y lo frena, y queda una oscilación sostenida de unos 20 % de Vπ. Bajá la ganancia a 1,9 y a 1.' },
    { id: 4, nombre: 'Ruido contra ancho de banda', cfg: { ruido: -80, dither: 1, gH: 0.5, gP: 0.5, azar: 0 },
      texto: 'Con ruido alto y ganancia alta, el lazo mete el ruido del monitor en el bias: mirá la fase, que baila unos 18°. Bajá la ganancia de la fase a 0,02 y la de los hijos a 0,05, o subí el tono a 2 %, y compará.' },
    { id: 5, nombre: 'Cambió la excursión y nadie avisó', cfg: { formato: 'qpsk', exc: 0.3, ruido: -100 }, cambio: { t: 2, exc: 0.7 },
      texto: 'Con QPSK a excursión 0,7 el promedio C2 es negativo: el nulo pasó de ser un mínimo de potencia a ser un máximo. El lazo huye del nulo y se engancha en el pico. Apretá Recalibrar.' },
    { id: 6, nombre: 'Enganche falso', cfg: { ruido: -110, azar: 0 }, situar: [95, 10, -100],
      texto: 'Los dos hijos terminan en el pico y el padre cerca del nulo: la potencia también es mínima ahí, y el lazo de fase queda sin señal. Por eso el arranque real se hace en orden y con un barrido previo.' },
    { id: 7, nombre: 'Extinción finita', cfg: { er: 25, azar: 0 },
      texto: 'Cada hijo deja pasar un resto de portadora en cuadratura que su propio bias no puede anular… pero el del otro hijo sí. El lazo, que minimiza la potencia total, corre los dos bias unos pocos % a propósito.' }
  ];

  function figSimulador() {
    var F = Graf.figura('fig-abc-sim');
    if (!F) return;
    var prueba = window.CAP22_PRUEBA || {};

    var s = ABC.crear({ ruidoDb: DEF.ruido, derivaAzar: DEF.azar });
    var T = s.T;

    /* ——— estado de la animación ——— */
    var an = {
      marcha: true, vel: 1, visible: true, divergido: false,
      deuda: 0, tPrev: null, tDibujo: -1e9, forzar: true, pedido: false,
      velEf: 1, cuentaPasos: 0, cuentaReal: 0,
      cambio: null, kFase: 0, exp: 1, nuevaVentana: false
    };

    /* historia completa (anillo): t, error I, error Q, fase mostrada */
    var NH = 1 << 17;
    var hT = new Float64Array(NH), hI = new Float32Array(NH), hQ = new Float32Array(NH), hP = new Float32Array(NH);
    var hN = 0, hFin = 0;   // cantidad guardada, próxima posición

    /* memoria corta (1 s ≈ 62 pasos) para decidir el estado */
    var NC = 64;
    var cI = new Float64Array(NC), cQ = new Float64Array(NC), cP = new Float64Array(NC), cN = 0, cFin = 0;
    var est = { actual: 'Adquiriendo', candidato: 'Adquiriendo', cuenta: 0, enganchado: false };

    /* espectro promediado (en potencia) */
    var NB = 192, espPot = new Float64Array(NB), espHay = false;

    /* ——— contenedores ——— */
    /* Un grupo de controles: rótulo chico a la izquierda (arriba en celular) y los controles al lado. */
    function grupo(cont, titulo) {
      var g = Graf.html('div', null, cont);
      g.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px 18px;align-items:baseline;width:100%';
      if (titulo) {
        var t = Graf.html('span', 'fig-panel-titulo', g, titulo);
        t.style.cssText = 'margin:0;flex:0 0 5.5em';
      }
      var d = Graf.html('div', null, g);
      d.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px 26px;align-items:center;flex:1 1 340px;min-width:0';
      return d;
    }
    function boton(cont, txt, fn) {
      var b = Graf.html('button', 'boton', cont, txt);
      b.type = 'button';
      b.addEventListener('click', fn);
      return b;
    }

    /* ——— fila superior: marcha y experimentos ——— */
    var gMarcha = grupo(F.controles, null);
    var bMarcha = boton(gMarcha, 'Pausa', function () {
      if (an.divergido) return;
      an.marcha = !an.marcha; pintarMarcha(); pedir();
    });
    boton(gMarcha, 'Reiniciar', function () { cargar(an.exp); });   // repite el experimento cargado
    var wVel = Graf.opciones(gMarcha, { rotulo: 'Velocidad', valor: 1,
      opciones: [[1, '×1'], [10, '×10'], [100, '×100']],
      alCambiar: function (v) { an.vel = v; an.velEf = v; an.forzar = true; pedir(); } });
    boton(gMarcha, 'Golpe', function () { s.golpe(15, -10, 12, 0); pedir(); });
    boton(gMarcha, 'Arranque en frío', function () {
      an.cambio = null;
      s.reiniciar(1 + Math.floor(Math.random() * 1e6));
      s.situar((Math.random() * 2 - 1) * 200, (Math.random() * 2 - 1) * 200, (Math.random() * 2 - 1) * 180);
      limpiar(); an.marcha = true; pintarMarcha(); pedir();
    });

    var gExp = grupo(F.controles, null);
    var wExp = Graf.opciones(gExp, { rotulo: 'Experimento', valor: 1,
      opciones: EXPERIMENTOS.map(function (x) { return [x.id, x.nombre]; }),
      alCambiar: function (v) { cargar(v); } });
    var pExp = Graf.html('p', 'glosa', F.controles, '');
    pExp.style.cssText = 'margin:0;width:100%;font-size:.95rem;line-height:1.45';

    /* ——— gráficos ——— */
    var P = F.paneles(2, ['Hijos I y Q', 'Fase del padre']).concat(F.paneles(2, ['Espectro del monitor', 'Constelación transmitida']));
    var ejeH = { Y: 50, bajar: 0 }, ejeF = { Y: 50, bajar: 0 };
    /* El viewBox sigue al ancho real del panel (con «fig ancha» cada panel mide ~490 px): así el texto queda a 12 px. */
    var AN = Math.round(Math.max(360, Math.min(520, P[0].getBoundingClientRect().width || 360))), AL = Math.round(AN * 0.8);
    var fmtPct = function (v) { return sig(v, 3) + ' %'; };
    var fmtGr = function (v) { return sig(v, 3) + '°'; };
    var fmtT = function (v) { return Graf.num(v, 1) + ' s'; };
    var GH = Graf.crear(P[0], {
      ancho: AN, alto: AL, x: [0, 20], y: [-50, 50],
      ejeX: 'Tiempo simulado (s)', ejeY: 'Error de bias (% de Vπ)',
      fy: function (v) { return Graf.auto(v, 4); }, rotuloCursor: 't', fxCursor: fmtT
    });
    var GF = Graf.crear(P[1], {
      ancho: AN, alto: AL, x: [0, 20], y: [-50, 50], leyenda: true,
      ejeX: 'Tiempo simulado (s)', ejeY: 'Error de fase (°)',
      fy: function (v) { return Graf.auto(v, 4); }, rotuloCursor: 't', fxCursor: fmtT
    });
    var GE = Graf.crear(P[2], {
      ancho: AN, alto: AL, x: [0, 12], y: [-120, 0], leyenda: true,
      ejeX: 'Frecuencia (kHz)', ejeY: 'dB respecto de la continua',
      marcasX: [0, 2, 4, 6, 8, 10, 12], marcasY: [-120, -100, -80, -60, -40, -20, 0],
      rotuloCursor: 'f', fxCursor: function (v) { return Graf.num(v, 2) + ' kHz'; }
    });
    var GC = Graf.crear(P[3], {
      ancho: AN, alto: AL, x: [-0.6, 0.6], y: [-0.6, 0.6], igual: true,
      ejeX: 'Componente I', ejeY: 'Componente Q', marcasX: 5, marcasY: 5,
      fx: function (v) { return Graf.auto(v, 2); }, fy: function (v) { return Graf.auto(v, 2); }
    });

    /* rótulos fijos del espectro: dos alturas para que no se pisen */
    [[2, 'fase', 2], [3, 'hijo I', 1], [5, 'hijo Q', 1], [6, '2f', 2], [8, 'fase', 2], [10, '2f', 2]].forEach(function (r, i) {
      GE.texto('rot' + i, r[0], 0, r[1], { ancla: 'middle', dy: (r[2] === 1 ? 11 : 25) * GE.escalaTexto, suave: true });
    });

    /* ——— lecturas ——— */
    var lEstado = Graf.lectura(F.lecturas, 'Estado');
    var lTiempo = Graf.lectura(F.lecturas, 'Tiempo simulado');
    var lPort = Graf.lectura(F.lecturas, 'Portadora residual (límite −26 dB)');
    var lCuad = Graf.lectura(F.lecturas, 'Error de cuadratura');
    var lBW = Graf.lectura(F.lecturas, 'Ancho de banda (hijos / fase)');
    var lC2 = Graf.lectura(F.lecturas, 'C₂ real / calibrado');

    /* ——— controles de parámetros (debajo de las lecturas) ——— */
    var abajo = Graf.html('div', 'fig-controles', F.lecturas.parentNode);
    abajo.style.marginTop = '16px'; abajo.style.marginBottom = '0';

    var gDatos = grupo(abajo, 'Datos');
    var wFormato = Graf.opciones(gDatos, { rotulo: 'Formato', valor: DEF.formato,
      opciones: [['qpsk', 'QPSK'], ['16qam', '16QAM'], ['64qam', '64QAM'], ['nyquist', 'Nyquist']],
      alCambiar: function (v) { an.cambio = null; s.p.formato = v; an.forzar = true; pedir(); } });
    var wExc = Graf.deslizador(gDatos, { rotulo: 'Excursión', min: 0.1, max: 1, paso: 0.05, valor: DEF.exc,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; },
      alCambiar: function (v) { an.cambio = null; s.p.exc = v; an.forzar = true; pedir(); } });
    boton(gDatos, 'Recalibrar el lazo', function () { s.calibrar(); an.forzar = true; pedir(); });

    var gLazo = grupo(abajo, 'Lazo');
    function deslGanancia(rot, g0, fn) {
      return Graf.deslizador(gLazo, { rotulo: rot, min: 0, max: GANANCIAS.length - 1, paso: 1, valor: indiceGanancia(g0),
        formato: function (i) { return fmtGanancia(GANANCIAS[Math.round(i)]); },
        alCambiar: function (i) { fn(GANANCIAS[Math.round(i)]); an.forzar = true; pedir(); } });
    }
    var wGH = deslGanancia('Ganancia hijos', DEF.gH, function (g) { s.p.gI = s.p.gQ = g; });
    var wGP = deslGanancia('Ganancia fase', DEF.gP, function (g) { s.p.gP = g; });
    var wLI = Graf.casilla(gLazo, { rotulo: 'Lazo I', valor: true, alCambiar: function (v) { s.p.lazoI = v; an.forzar = true; pedir(); } });
    var wLQ = Graf.casilla(gLazo, { rotulo: 'Lazo Q', valor: true, alCambiar: function (v) { s.p.lazoQ = v; an.forzar = true; pedir(); } });
    var wLP = Graf.casilla(gLazo, { rotulo: 'Lazo de fase', valor: true, alCambiar: function (v) { s.p.lazoP = v; an.forzar = true; pedir(); } });

    var gDither = grupo(abajo, 'Monitor');
    var wDither = Graf.deslizador(gDither, { rotulo: 'Tono', min: 0.1, max: 3, paso: 0.1, valor: DEF.dither,
      formato: function (v) { return Graf.num(v, 1) + ' % de Vπ'; },
      alCambiar: function (v) { ponerDither(v); an.forzar = true; pedir(); } });
    var wRuido = Graf.deslizador(gDither, { rotulo: 'Ruido', min: -120, max: -60, paso: 1, valor: DEF.ruido,
      formato: function (v) { return Graf.num(v, 0) + ' dB/Hz'; },
      alCambiar: function (v) { s.p.ruidoDb = v; } });

    var gDeriva = grupo(abajo, 'Deriva');
    var wAzar = Graf.deslizador(gDeriva, { rotulo: 'Aleatoria', min: 0, max: 2, paso: 0.05, valor: DEF.azar,
      formato: function (v) { return Graf.num(v, 2) + ' %/√s'; },
      alCambiar: function (v) { s.p.derivaAzar = v; } });
    var wRampa = Graf.deslizador(gDeriva, { rotulo: 'Rampa', min: 0, max: 5, paso: 0.1, valor: DEF.rampa,
      formato: function (v) { return Graf.num(v, 1) + ' %/s'; },
      alCambiar: function (v) { s.p.derivaRampa = v; } });

    var det = Graf.html('details', null, abajo);
    det.style.width = '100%';
    var sum = Graf.html('summary', null, det, 'Más: extinción, conversor y actuador');
    sum.style.cssText = 'font:400 .8rem var(--sans);color:var(--suave)';
    var gMas = grupo(Graf.html('div', null, det), null);
    var wER = Graf.opciones(gMas, { rotulo: 'Extinción de los hijos', valor: 0,
      opciones: [[0, 'Ideal'], [30, '30 dB'], [25, '25 dB'], [20, '20 dB']],
      alCambiar: function (v) { s.p.erDb = v; an.forzar = true; pedir(); } });
    var wADC = Graf.opciones(gMas, { rotulo: 'Conversor del monitor', valor: 0,
      opciones: [[0, 'Ideal'], [16, '16 bits'], [12, '12 bits'], [8, '8 bits']],
      alCambiar: function (v) { s.p.adcBits = v; } });
    var wTau = Graf.opciones(gMas, { rotulo: 'Actuador', valor: 0,
      opciones: [[0, 'Instantáneo'], [0.01, '10 ms'], [0.05, '50 ms'], [0.2, '200 ms']],
      alCambiar: function (v) { s.p.tauAct = v; } });

    /* El firmware conoce su propio dither: al cambiarlo se reescalan las pendientes calibradas,
       pero se conserva lo que el lazo cree de los datos (C1, C2 de la última calibración).
       Mismas fórmulas que ABC.calibrar(). */
    function ponerDither(v) {
      s.p.dI = s.p.dQ = v;
      var c = s.e.cal;
      if (!c) { s.calibrar(); return; }
      c.sI = 0.5 * (v * PCT) * c.c2;
      c.sQ = 0.5 * (v * PCT) * c.c2;
      c.sP = -0.25 * (v * PCT) * (v * PCT) * c.c1 * c.c1;
    }

    function ponerCfg(c) {
      s.p.formato = c.formato; wFormato.valor = c.formato;
      s.p.exc = c.exc; wExc.valor = c.exc;
      s.p.dI = s.p.dQ = c.dither; wDither.valor = c.dither;
      s.p.gI = s.p.gQ = c.gH; wGH.valor = indiceGanancia(c.gH);
      s.p.gP = c.gP; wGP.valor = indiceGanancia(c.gP);
      s.p.lazoI = c.lazoI; wLI.valor = c.lazoI;
      s.p.lazoQ = c.lazoQ; wLQ.valor = c.lazoQ;
      s.p.lazoP = c.lazoP; wLP.valor = c.lazoP;
      s.p.ruidoDb = c.ruido; wRuido.valor = c.ruido;
      s.p.derivaAzar = c.azar; wAzar.valor = c.azar;
      s.p.derivaRampa = c.rampa; wRampa.valor = c.rampa;
      s.p.erDb = c.er; wER.valor = c.er;
      s.p.adcBits = c.adc; wADC.valor = c.adc;
      s.p.tauAct = c.tau; wTau.valor = c.tau;
    }

    function limpiar() {
      hN = 0; hFin = 0; cN = 0; cFin = 0; espHay = false; an.nuevaVentana = false;
      an.divergido = false; an.deuda = 0;
      est.actual = est.candidato = 'Adquiriendo'; est.cuenta = 0; est.enganchado = false; est.quieto = false; est.ruidoso = false;
      ejeH.bajar = ejeF.bajar = 0;
      registrar(s.leer());
      an.forzar = true;
    }

    function cargar(id) {
      var x = null;
      EXPERIMENTOS.forEach(function (e) { if (e.id === id) x = e; });
      if (!x) return;
      var c = {}, k;
      for (k in DEF) c[k] = DEF[k];
      for (k in x.cfg) c[k] = x.cfg[k];
      ponerCfg(c);
      s.reiniciar(1);                       // también calibra con los parámetros nuevos
      if (x.situar) s.situar(x.situar[0], x.situar[1], x.situar[2]);
      an.cambio = x.cambio ? { t: x.cambio.t, exc: x.cambio.exc } : null;
      an.exp = id; wExp.valor = id;
      if (c.er || c.adc || c.tau) det.open = true;     // que se vea el control que cambió
      pExp.textContent = x.texto;
      limpiar();
      an.marcha = true; pintarMarcha();
      pedir();
    }

    function pintarMarcha() {
      bMarcha.textContent = an.marcha && !an.divergido ? 'Pausa' : 'Seguir';
      bMarcha.disabled = an.divergido;
    }

    /* ——— un paso de simulación ——— */
    function registrar(r) {
      var f = envolver(r.errP);                    // fase mostrada: envuelta a (−180°, 180°]
      hT[hFin] = r.t; hI[hFin] = r.errI; hQ[hFin] = r.errQ; hP[hFin] = f;
      hFin = (hFin + 1) % NH; if (hN < NH) hN++;
      cI[cFin] = r.errI; cQ[cFin] = r.errQ; cP[cFin] = f;
      cFin = (cFin + 1) % NC; if (cN < NC) cN++;
      return f;
    }
    function finito() {
      var e = s.e;
      return isFinite(e.uI) && isFinite(e.uQ) && isFinite(e.uP) && isFinite(e.aI) && isFinite(e.aQ) && isFinite(e.aP) &&
        isFinite(e.dI) && isFinite(e.dQ) && isFinite(e.dP) && isFinite(e.eI) && isFinite(e.eQ) && isFinite(e.eP);
    }
    function unPaso() {
      s.paso();
      if (an.cambio && s.e.t >= an.cambio.t - 1e-9) {
        s.p.exc = an.cambio.exc; wExc.valor = an.cambio.exc; an.cambio = null; an.forzar = true;
      }
      var r = s.leer();
      if (!finito() || !isFinite(r.errI) || !isFinite(r.errQ) || !isFinite(r.errP) ||
          Math.abs(r.errI) > 2000 || Math.abs(r.errQ) > 2000) {
        if (isFinite(r.errI) && isFinite(r.errQ) && isFinite(r.errP)) registrar(r);   // que se vea el salto
        an.divergido = true; an.marcha = false; pintarMarcha();
        est.actual = 'El lazo divergió';
        an.forzar = true;
        return;
      }
      registrar(r);
      clasificar();
      an.nuevaVentana = true;
    }

    /* ——— estado en palabras ——— */
    function clasificar() {
      var p = s.p, abiertos = [];
      if (!p.lazoI) abiertos.push('I');
      if (!p.lazoQ) abiertos.push('Q');
      if (!p.lazoP) abiertos.push('de fase');
      var c;
      if (abiertos.length === 3) c = 'Lazos abiertos';
      else {
        c = clase();
        if (abiertos.length) c += abiertos.length === 1 ? ' (lazo ' + abiertos[0] + ' abierto)' : ' (lazos ' + abiertos.join(' y ') + ' abiertos)';
      }
      if (c === est.candidato) est.cuenta++; else { est.candidato = c; est.cuenta = 1; }
      if (c === 'Lazos abiertos' || est.cuenta >= 32) est.actual = c;
    }
    /* Objetivo válido más cercano: cada hijo en un nulo (múltiplo de 200 %); la fase en 0° si los dos
       hijos están en nulos del mismo signo y en 180° si no (un hijo en el nulo vecino invierte su campo:
       −I−jQ es la constelación girada 180°, que también sirve). */
    function objetivo(eI, eQ) {
      var nI = Math.round(eI / 200), nQ = Math.round(eQ / 200);
      return { nI: nI, nQ: nQ, fase: ((nI + nQ) % 2 + 2) % 2 ? 180 : 0 };
    }
    /* Estado a partir de medias y desvíos del último segundo (~64 pasos). */
    function clase() {
      var n = cN;
      if (n < NC) return 'Adquiriendo';
      var i, j, sI = 0, sQ = 0, qI = 0, qQ = 0;
      for (i = 0; i < n; i++) { j = (cFin + i) % NC; sI += cI[j]; sQ += cQ[j]; qI += cI[j] * cI[j]; qQ += cQ[j] * cQ[j]; }
      var mI = sI / n, mQ = sQ / n;
      var dI = Math.sqrt(Math.max(0, qI / n - mI * mI)), dQ = Math.sqrt(Math.max(0, qQ / n - mQ * mQ));
      var ob = objetivo(mI, mQ);
      /* fase respecto del objetivo, envuelta: así la media no se rompe cerca de ±180° */
      var rp = [], sP = 0, qP = 0, aI = 0, aQ = 0, aP = 0, bI = 0, bQ = 0, bP = 0, h = n / 2;
      for (i = 0; i < n; i++) {
        j = (cFin + i) % NC;
        var v = envolver(cP[j] - ob.fase);
        rp.push(v); sP += v; qP += v * v;
        if (i < h) { aI += cI[j]; aQ += cQ[j]; aP += v; } else { bI += cI[j]; bQ += cQ[j]; bP += v; }
      }
      var mP = sP / n, dP = Math.sqrt(Math.max(0, qP / n - mP * mP));
      var rI = mI - 200 * ob.nI, rQ = mQ - 200 * ob.nQ;
      /* Ruido de cada error estimado con las diferencias paso a paso: para un lazo integrador con ganancia g,
         var(Δ) = 2·g·σ². No lo infla una convergencia lenta (que el desvío de 1 s sí confundiría con ruido).
         em: cuánto puede errar la media de 1 s por ese ruido (2 desvíos de la media de un proceso AR(1)). */
      function ruido(f, g) {
        var s2 = 0;
        for (var i2 = 1; i2 < n; i2++) { var d = f(i2) - f(i2 - 1); s2 += d * d; }
        g = Math.max(g, 0.002);
        var sg = Math.sqrt(s2 / (n - 1) / (2 * g));
        return { sg: sg, em: 2 * sg * Math.min(1.5, Math.sqrt((2 - Math.min(g, 1.9)) / (g * n))) };
      }
      var nzI = ruido(function (k) { return cI[(cFin + k) % NC]; }, s.p.lazoI ? s.p.gI : 0);
      var nzQ = ruido(function (k) { return cQ[(cFin + k) % NC]; }, s.p.lazoQ ? s.p.gQ : 0);
      var nzP = ruido(function (k) { return rp[k]; }, s.p.lazoP ? s.p.gP : 0);
      var vecino = ob.nI !== 0 || ob.nQ !== 0;

      /* oscilación: los desvíos cambian de signo paso a paso (autocorrelación de un paso muy negativa) */
      var num = 0, den = 0, numP = 0, denP = 0, k0, k1;
      for (i = 1; i < n; i++) {
        k0 = (cFin + i - 1) % NC; k1 = (cFin + i) % NC;
        num += (cI[k0] - mI) * (cI[k1] - mI) + (cQ[k0] - mQ) * (cQ[k1] - mQ);
        den += (cI[k1] - mI) * (cI[k1] - mI) + (cQ[k1] - mQ) * (cQ[k1] - mQ);
        numP += (rp[i - 1] - mP) * (rp[i] - mP); denP += (rp[i] - mP) * (rp[i] - mP);
      }
      if ((Math.max(dI, dQ) > 0.3 && den > 0 && num / den < -0.5) ||
          (dP > 0.6 && denP > 0 && numP / denP < -0.5)) { est.enganchado = false; return 'Oscilando'; }

      /* enganchado: medias dentro de 1 % / 2° (más el error de estimar la media con ruido); con histéresis */
      var hx = est.enganchado ? 1.5 : 1;
      var dentro = Math.abs(rI) < hx * (1 + nzI.em) && Math.abs(rQ) < hx * (1 + nzQ.em) &&
        Math.abs(mP) < hx * (2 + nzP.em);
      est.enganchado = dentro;
      if (dentro) {
        var sH = Math.max(nzI.sg, nzQ.sg);
        est.ruidoso = est.ruidoso ? (nzP.sg > 4 || sH > 0.8) : (nzP.sg > 5 || sH > 1);
        return (vecino ? 'Enganchado en el nulo vecino' : 'Enganchado') + (est.ruidoso ? ', con mucho ruido' : '');
      }
      est.ruidoso = false;

      /* quieto: las medias de la primera y la segunda mitad del segundo casi no difieren
         (frente al ruido, y frente a lo que bajaría en medio segundo un error que decae con la ganancia del lazo) */
      var fH = Math.min(0.15, 0.3 * (1 - Math.exp(-h * s.p.gI))), fP = Math.min(0.15, 0.3 * (1 - Math.exp(-h * s.p.gP)));
      var kx = est.quieto ? 2 : 1;
      var quieto =
        Math.abs(bI - aI) / h < kx * Math.max(0.3, fH * Math.abs(rI), 1.4 * nzI.em) &&
        Math.abs(bQ - aQ) / h < kx * Math.max(0.3, fH * Math.abs(rQ), 1.4 * nzQ.em) &&
        Math.abs(bP - aP) / h < kx * Math.max(1.0, fP * Math.abs(mP), 1.4 * nzP.em);
      est.quieto = quieto;
      if (!quieto) return 'Adquiriendo';
      function cercaPico(x) { return Math.abs(x - 200 * Math.round((x - 100) / 200) - 100) < 25; }
      if (cercaPico(mI) || cercaPico(mQ)) return 'Enganche falso';
      if (Math.abs(rI) < 25 && Math.abs(rQ) < 25 && Math.abs(mP) < 30) return 'Enganchado con error';
      return 'Enganche falso';
    }

    /* ——— dibujo ——— */
    var ejeC = { Y: 0.5, bajar: 0 }, ejeCDib = null;
    function dibujar(dtReal) {
      var r = s.leer();
      var t = r.t, W = 20 * an.vel;
      var x0 = Math.max(0, t - W), x1 = Math.max(W, t);

      /* series temporales: diezmado por mín./máx. en ~300 tramos */
      var NBIN = 300, ancho = (x1 - x0) / NBIN;
      var pI = [], pQ = [], pP = [], mH = 0, mF = 0, tEje = t - 5 * an.vel;   // el autoajuste mira solo lo reciente
      var i0 = (hFin - hN + NH) % NH, i, j, cnt = hN;
      /* buscar el primer índice dentro de la ventana (búsqueda binaria sobre el anillo) */
      var lo = 0, hi = cnt - 1, mid;
      while (lo < hi) { mid = (lo + hi) >> 1; if (hT[(i0 + mid) % NH] < x0) lo = mid + 1; else hi = mid; }
      var bin = -1, b, mnI, mxI, mnQ, mxQ, mnP, mxP, tnI, txI, tnQ, txQ, tnP, txP;
      function volcar() {
        if (bin < 0) return;
        if (tnI <= txI) { pI.push([tnI, mnI]); if (txI !== tnI) pI.push([txI, mxI]); } else { pI.push([txI, mxI]); pI.push([tnI, mnI]); }
        if (tnQ <= txQ) { pQ.push([tnQ, mnQ]); if (txQ !== tnQ) pQ.push([txQ, mxQ]); } else { pQ.push([txQ, mxQ]); pQ.push([tnQ, mnQ]); }
        if (tnP <= txP) { pP.push([tnP, mnP]); if (txP !== tnP) pP.push([txP, mxP]); } else { pP.push([txP, mxP]); pP.push([tnP, mnP]); }
      }
      for (i = lo; i < cnt; i++) {
        j = (i0 + i) % NH;
        var tt = hT[j], vI = hI[j], vQ = hQ[j], vP = hP[j];
        if (tt >= tEje) { mH = Math.max(mH, Math.abs(vI), Math.abs(vQ)); mF = Math.max(mF, Math.abs(vP)); }
        b = Math.floor((tt - x0) / ancho);
        if (b !== bin) {
          volcar(); bin = b;
          mnI = mxI = vI; tnI = txI = tt; mnQ = mxQ = vQ; tnQ = txQ = tt; mnP = mxP = vP; tnP = txP = tt;
        } else {
          if (vI < mnI) { mnI = vI; tnI = tt; } if (vI > mxI) { mxI = vI; txI = tt; }
          if (vQ < mnQ) { mnQ = vQ; tnQ = tt; } if (vQ > mxQ) { mxQ = vQ; txQ = tt; }
          if (vP < mnP) { mnP = vP; tnP = tt; } if (vP > mxP) { mxP = vP; txP = tt; }
        }
      }
      volcar();
      autoEje(ejeH, mH, dtReal); autoEje(ejeF, mF, dtReal);
      /* fase envuelta: se corta el trazo donde salta de un borde al otro */
      var pP2 = [];
      for (i = 0; i < pP.length; i++) {
        if (i > 0 && Math.abs(pP[i][1] - pP[i - 1][1]) > 180) pP2.push([(pP[i][0] + pP[i - 1][0]) / 2, NaN]);
        pP2.push(pP[i]);
      }
      pP = pP2;
      var YF = Math.min(ejeF.Y, 180);
      var decH = function (v) { return sig(v, 3) + ' %'; };
      GH.escala({ x: [x0, x1], y: [-ejeH.Y, ejeH.Y] });
      GH.curva('i', pI, { serie: 1, nombre: 'Hijo I', fmt: fmtPct, fina: pI.length > 400 });
      GH.curva('q', pQ, { serie: 2, nombre: 'Hijo Q', fmt: decH, fina: pQ.length > 400 });
      GF.escala({ x: [x0, x1], y: [-YF, YF], marcasY: YF === 180 ? [-180, -90, 0, 90, 180] : 5 });
      GF.curva('p', pP, { serie: 3, nombre: 'Fase del padre', fmt: fmtGr, fina: pP.length > 400 });

      /* espectro de la última ventana, promediado en potencia con las anteriores */
      if (an.nuevaVentana) {
        var esp = s.espectro();
        for (i = 0; i < NB; i++) {
          var pw = Math.pow(10, esp[i].db / 10);
          espPot[i] = espHay ? 0.65 * espPot[i] + 0.35 * pw : pw;
        }
        espHay = true; an.nuevaVentana = false;
      }
      var pe = [], dbs = [];
      for (i = 0; i < NB; i++) {
        var db = espHay ? Math.max(-120, 10 * Math.log10(Math.max(espPot[i], 1e-30))) : NaN;   // sin ventana todavía: nada
        dbs.push(db);
        pe.push([(i + 1) * s.p.fs / s.p.N / 1000, db]);
      }
      GE.curva('esp', pe, { serie: 'tinta', nombre: 'Monitor', fina: true, fmt: function (v) { return v <= -120 ? '< −120 dB' : Graf.num(v, 1) + ' dB'; } });
      function marca(id, f, serie) {
        var k = Math.round(f / (s.p.fs / s.p.N)) - 1;
        if (!isFinite(dbs[k])) { GE.quitar(id); return; }
        GE.punto(id, f / 1000, dbs[k], { serie: serie, r: 3.5 });
      }
      marca('m3', 3000, 1); marca('m5', 5000, 2); marca('m2', 2000, 3); marca('m8', 8000, 3);

      /* constelación */
      var exc = s.p.exc;
      var lev = niveles(s.p.formato), ideal = [], real = [];
      var tI = r.errI * PCT, tQ = r.errQ * PCT, phi = PI / 2 + r.errP * PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
      /* extinción finita: campo de cada hijo = sin(a + θ) + j·γ·cos(a + θ), el mismo γ en los dos */
      var gam = s.p.erDb > 0 && isFinite(s.p.erDb) ? Math.pow(10, -s.p.erDb / 20) : 0;
      /* E = ½·[E_I + e^{jφ}·E_Q], con E_I = xI + j·yI y E_Q = xQ + j·yQ */
      function campo(xI, yI, xQ, yQ) { return [0.5 * (xI + cp * xQ - sp * yQ), 0.5 * (yI + sp * xQ + cp * yQ)]; }
      for (i = 0; i < lev.length; i++) {
        var aI = PI / 2 * exc * lev[i];
        for (j = 0; j < lev.length; j++) {
          var aQ = PI / 2 * exc * lev[j];
          ideal.push([0.5 * Math.sin(aI), 0.5 * Math.sin(aQ)]);
          real.push(campo(Math.sin(aI + tI), gam * Math.cos(aI + tI), Math.sin(aQ + tQ), gam * Math.cos(aQ + tQ)));
        }
      }
      /* campo medio (datos simétricos: E[sin(a + θ)] = C1·sin θ, E[cos(a + θ)] = C1·cos θ) */
      var med = campo(r.c1 * Math.sin(tI), r.c1 * gam * Math.cos(tI), r.c1 * Math.sin(tQ), r.c1 * gam * Math.cos(tQ));
      var mRe = med[0], mIm = med[1];
      /* rango: que entren todos los puntos (reales e ideales), en escalones redondos y con histéresis */
      var mC = Math.max(Math.abs(mRe), Math.abs(mIm));
      ideal.concat(real).forEach(function (q) { mC = Math.max(mC, Math.abs(q[0]), Math.abs(q[1])); });
      autoEje(ejeC, mC * 1.06, dtReal, NIVELES_C);
      if (ejeC.Y !== ejeCDib) { GC.escala({ x: [-ejeC.Y, ejeC.Y], y: [-ejeC.Y, ejeC.Y] }); ejeCDib = ejeC.Y; }
      var chico = lev.length > 4;
      GC.puntos('ideal', ideal, { serie: 'ref', nombre: 'Ideal', r: chico ? 4 : 6, opacidad: 0.5, sinAnillo: true });
      GC.puntos('real', real, { serie: 'tinta', nombre: 'Transmitida', r: chico ? 2.2 : 3.2, sinAnillo: true });
      /* portadora residual (campo medio): en tinta, con rótulo directo */
      GC.flecha('port', 0, 0, mRe, mIm, { serie: 'tinta' });
      GC.punto('portp', mRe, mIm, { serie: 'tinta', r: 3.5 });
      var izq = mRe < 0;
      GC.texto('portt', mRe, mIm, 'portadora', { ancla: izq ? 'end' : 'start', dx: izq ? -8 : 8, dy: mIm < 0 ? 16 : -8, suave: true });

      /* lecturas */
      var txtT = Graf.num(t, 1) + ' s';
      if (an.marcha && !an.divergido && an.vel > 1 && an.velEf < 0.85 * an.vel) txtT += ' (×' + Graf.num(an.velEf, 0) + ' real)';
      lTiempo(txtT);
      lEstado(an.divergido ? 'El lazo divergió' : est.actual);
      lPort(r.portadoraDb === -Infinity ? '−∞ dB' : (r.portadoraDb > 0.05 ? '+' : '') + Graf.num(r.portadoraDb, 1) + ' dB');
      /* error de cuadratura respecto del objetivo válido más cercano (0° o 180° según en qué nulos estén los hijos) */
      var eq = envolver(r.errP - objetivo(r.errI, r.errQ).fase);
      lCuad(Graf.num(eq, 2) + '°');
      lBW(sig(s.anchoLazoHz(s.p.gI), 2) + ' / ' + sig(s.anchoLazoHz(s.p.gP), 2) + ' Hz');
      lC2(Graf.num(r.c2, 3) + ' / ' + Graf.num(s.e.cal.c2, 3));
    }

    /* ——— bucle de animación ——— */
    function corriendo() { return an.marcha && !an.divergido && an.visible && !document.hidden; }
    /* requestAnimationFrame, con un temporizador de respaldo por si el navegador no entrega cuadros
       (navegadores sin cabeza, capturas); el que llegue primero cancela al otro. */
    function pedir() {
      if (an.pedido) return;
      an.pedido = true;
      an.raf = requestAnimationFrame(cuadro);
      an.to = setTimeout(cuadro, 90);
    }
    function cuadro() {
      if (!an.pedido) return;
      an.pedido = false;
      cancelAnimationFrame(an.raf); clearTimeout(an.to);
      var ahora = performance.now();
      var dt = an.tPrev == null ? 1000 / 60 : Math.min(100, Math.max(0, ahora - an.tPrev));
      an.tPrev = ahora;
      if (corriendo()) {
        an.deuda = Math.min(an.deuda + an.vel * dt / 1000 / T, an.vel * 0.1 / T + 1);
        var t0 = performance.now(), hechos = 0;
        while (an.deuda >= 1) {
          unPaso(); an.deuda -= 1; hechos++;
          if (an.divergido) break;
          if ((hechos & 3) === 0 && performance.now() - t0 > 8) { an.deuda = 0; break; }
        }
        an.cuentaPasos += hechos; an.cuentaReal += dt;
        if (an.cuentaReal > 500) {
          an.velEf = an.cuentaPasos * T / (an.cuentaReal / 1000);
          an.cuentaPasos = 0; an.cuentaReal = 0;
        }
      } else { an.deuda = 0; an.cuentaPasos = 0; an.cuentaReal = 0; }
      if (an.forzar || (corriendo() && ahora - an.tDibujo >= 50)) {
        dibujar(Math.min(1, Math.max(0, (ahora - an.tDibujo) / 1000)));
        an.tDibujo = ahora; an.forzar = false;
      }
      if (corriendo()) pedir();
      else an.tPrev = null;
    }

    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver(function (ents) {
        ents.forEach(function (e) { an.visible = e.isIntersecting; });
        if (an.visible) pedir();
      }).observe(F.raiz);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pedir(); });

    /* estado inicial: experimento «Arranque» en marcha (la página de prueba puede pedir otro y adelantarlo) */
    cargar(prueba.exp && prueba.exp >= 1 && prueba.exp <= 7 ? prueba.exp : 1);
    if (prueba.vel === 10 || prueba.vel === 100) { an.vel = an.velEf = prueba.vel; wVel.valor = prueba.vel; }
    if (typeof prueba.antes === 'function') { prueba.antes(s); limpiar(); }
    if (prueba.avance > 0) {
      for (var n = Math.round(prueba.avance / T); n > 0 && !an.divergido; n--) unPaso();
      if (typeof prueba.despues === 'function') {       // p. ej. recalibrar a mitad de camino
        prueba.despues(s);
        for (n = Math.round((prueba.avance2 || 0) / T); n > 0 && !an.divergido; n--) unPaso();
      }
      an.forzar = true;
    }
    dibujar(0);
    pedir();
  }

  figSimulador();
})();
