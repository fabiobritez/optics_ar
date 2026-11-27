/* cap02.js — Figuras del capítulo 2: «Señales complejas y muestreo».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: I = serie 1, Q = serie 2; en el espectro, señal = serie 1,
   réplicas del muestreo = serie 2; resultado (fasor) = 'tinta'. */
(function () {
  'use strict';

  var PI = Math.PI;

  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* Espectro de potencia del coseno alzado, Rs = 1 (f en unidades de Rs). */
  function rcEspectro(f, b) {
    var a = Math.abs(f), f1 = (1 - b) / 2, f2 = (1 + b) / 2;
    if (a <= f1) return 1;
    if (a > f2) return 0;
    return 0.5 * (1 + Math.cos(PI / b * (a - f1)));
  }

  /* ——— Figura: un tono complejo en el plano IQ y sus dos componentes ——— */
  function figIQ() {
    var F = Graf.figura('fig-iq');
    if (!F) return;
    var P = F.paneles(2, ['Plano complejo', 'I y Q en el tiempo']);
    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-1.3, 1.3], y: [-1.3, 1.3], igual: true, cursor: false,
      ejeX: 'I', ejeY: 'Q', marcasX: [-1, 0, 1], marcasY: [-1, 0, 1],
      alt: 'Fasor del tono complejo sobre el círculo unidad'
    });
    var B = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 1], y: [-1.3, 1.3],
      ejeX: 't', ejeY: 'Amplitud', marcasX: [0, 0.25, 0.5, 0.75, 1], marcasY: [-1, -0.5, 0, 0.5, 1],
      rotuloCursor: 't', fxCursor: function (v) { return Graf.num(v, 3); },
      alt: 'Componentes I y Q del tono complejo en función del tiempo'
    });

    var circ = [];
    for (var i = 0; i <= 160; i++) circ.push([Math.cos(2 * PI * i / 160), Math.sin(2 * PI * i / 160)]);
    A.curva('circ', circ, { serie: 'ref', punteada: true, fina: true });

    var est = { f: 1, fi: 0, t: 0.15 };
    var fmt3 = function (v) { return Graf.num(v, 3); };
    function fase(t) { return 2 * PI * est.f * t + est.fi * PI / 180; }

    var lI = Graf.lectura(F.lecturas, 'I');
    var lQ = Graf.lectura(F.lecturas, 'Q');
    var lG = Graf.lectura(F.lecturas, 'Sentido de giro');
    var lD = Graf.lectura(F.lecturas, 'Q respecto de I');

    function pintarTiempo() {
      B.curva('i', function (t) { return Math.cos(fase(t)); }, { serie: 1, nombre: 'I(t) = cos', fmt: fmt3, n: 400 });
      B.curva('q', function (t) { return Math.sin(fase(t)); }, { serie: 2, nombre: 'Q(t) = sin', fmt: fmt3, n: 400 });
    }
    function pintarInstante() {
      var t = est.t, th = fase(t), I = Math.cos(th), Q = Math.sin(th);
      // arco recorrido desde t = 0
      var arco = [], n = 240;
      for (var k = 0; k <= n; k++) { var a = fase(t * k / n); arco.push([Math.cos(a), Math.sin(a)]); }
      A.curva('arco', arco, { serie: 'ref', grosor: 1.6 });
      A.segmento('pi', I, Q, I, 0, { punteada: true });
      A.segmento('pq', I, Q, 0, Q, { punteada: true });
      A.flecha('s', 0, 0, I, Q, { serie: 'tinta', nombre: 's(t)', grosor: 2.5 });
      A.punto('mi', I, 0, { serie: 1, r: 4 });
      A.punto('mq', 0, Q, { serie: 2, r: 4 });

      B.vlinea('vt', t);
      B.punto('bi', t, I, { serie: 1 });
      B.punto('bq', t, Q, { serie: 2 });

      lI(Graf.num(I, 3));
      lQ(Graf.num(Q, 3));
      if (est.f > 0) { lG('antihorario'); lD('atrasa 90°'); }
      else if (est.f < 0) { lG('horario'); lD('adelanta 90°'); }
      else { lG('quieto (f = 0)'); lD('— (no gira)'); }
    }
    function pintar() { pintarTiempo(); pintarInstante(); }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Frecuencia f', min: -3, max: 3, paso: 0.05, valor: est.f,
      formato: function (v) { return Graf.num(v, 2) + ' ciclos/unidad'; },
      alCambiar: function (v) { est.f = v; pintar(); }
    }));
    Graf.deslizador(F.controles, {
      rotulo: 'Fase inicial φ', min: -180, max: 180, paso: 1, valor: est.fi,
      formato: function (v) { return Graf.num(v, 0) + '°'; },
      alCambiar: function (v) { est.fi = v; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Instante t', min: 0, max: 1, paso: 0.005, valor: est.t,
      formato: function (v) { return Graf.num(v, 3); },
      alCambiar: function (v) { est.t = v; pintarInstante(); }
    });
    pintar();
  }

  /* ——— Figura: espectro de coseno alzado y réplicas al muestrear ——— */
  function figMuestreo() {
    var F = Graf.figura('fig-muestreo');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 340, x: [-2, 2], y: [0, 1.15],
      ejeX: 'Frecuencia f / Rs', ejeY: 'Densidad espectral (normalizada)',
      marcasX: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2], marcasY: [0, 0.25, 0.5, 0.75, 1],
      rotuloCursor: 'f / Rs', fxCursor: function (v) { return Graf.num(v, 2); },
      alt: 'Espectro de una señal con coseno alzado y sus réplicas desplazadas en múltiplos de la frecuencia de muestreo'
    });
    var est = { sps: 1.25, b: 0.1 };
    var fmt = function (v) { return Graf.num(v, 3); };

    var lB = Graf.lectura(F.lecturas, 'Ancho de banda ocupado');
    var lF = Graf.lectura(F.lecturas, 'Frecuencia de muestreo');
    var lM = Graf.lectura(F.lecturas, 'Mínimo sin alias');
    var lE = Graf.lectura(F.lecturas, 'Estado');

    function pintar() {
      var b = est.b, fs = est.sps, B = 1 + b;
      // réplicas en ±fs y ±2fs (las de ±2fs asoman por los bordes con fs chica)
      function replicas(f) {
        return rcEspectro(f - fs, b) + rcEspectro(f + fs, b) + rcEspectro(f - 2 * fs, b) + rcEspectro(f + 2 * fs, b);
      }
      var sol = B - fs; // ancho del solapamiento de cada lado
      if (sol > 1e-9) {
        G.banda('sol1', fs - B / 2, B / 2, { serie: 'ref' });
        G.banda('sol2', -B / 2, -(fs - B / 2), { serie: 'ref' });
      } else { G.quitar('sol1'); G.quitar('sol2'); }
      G.curva('sen', function (f) { return rcEspectro(f, b); }, { serie: 1, nombre: 'Señal', relleno: true, fmt: fmt, n: 1200 });
      G.curva('rep', replicas, { serie: 2, nombre: 'Réplicas por muestreo', fina: true, fmt: fmt, n: 1200 });
      G.vlinea('fsp', fs / 2); G.vlinea('fsn', -fs / 2);
      // los rótulos van en la franja de arriba del área (las curvas no pasan de 1), al costado de cada línea
      var dy = 15 * G.escalaTexto;
      G.texto('tfsp', fs / 2, 1.15, 'fs/2', { suave: true, dy: dy, dx: 5, ancla: 'start' });
      G.texto('tfsn', -fs / 2, 1.15, '−fs/2', { suave: true, dy: dy, dx: -5, ancla: 'end' });

      lB(Graf.num(B, 2) + ' Rs');
      lF(Graf.num(fs, 2) + ' Rs');
      lM(Graf.num(B, 2) + ' muestras por símbolo');
      if (sol <= 1e-9) lE('sin alias');
      else lE('con alias (se solapan ' + Graf.num(Math.min(100, 100 * 2 * sol / B), 0) + ' % del ancho)');
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Muestras por símbolo', min: 1, max: 2.5, paso: 0.01, valor: est.sps,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.sps = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Exceso de banda β', min: 0, max: 1, paso: 0.01, valor: est.b,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.b = v; pintar(); }
    }));
    pintar();
  }

  figIQ();
  figMuestreo();
})();
