/* cap23.js — Control automático de bias: eliminar la portadora residual.
   Requiere js/graf.js y js/abc.js. Figuras: fig-port-espectro, fig-port-diana, fig-port-tono.
   Convenciones: bias de un hijo en % de Vπ (θ = %·ABC.PCT); fase del padre φ = 90° + ε;
   extinción finita de los hijos: γ = 10^(−ER/20); datos Nyquist (ABC.estad('nyquist', exc)). */
(function () {
  'use strict';

  var PI = Math.PI;
  function dB(v, dec) { return Graf.num(v, dec == null ? 1 : dec) + ' dB'; }
  function dBport(v) { return !isFinite(v) || v < -80 ? '< −80 dB' : dB(v); }

  /* ——— Figura 23.1: por qué la portadora se ve como un pico ——— */
  function figEspectro() {
    var F = Graf.figura('fig-port-espectro');
    if (!F) return;
    var BETA = 0.1;
    var G = Graf.crear(F.lienzo, {
      x: [-200, 200], y: [-70, 0], ejeX: 'Frecuencia respecto de la portadora (GHz)', ejeY: 'Potencia en la resolución (dB respecto de la señal)',
      marcasX: [-200, -150, -100, -50, 0, 50, 100, 150, 200], marcasY: [-70, -60, -50, -40, -30, -20, -10, 0],
      cero: false,                                   // la línea del cero taparía la de la portadora
      md: 24, fy: function (v) { return v === -70 ? '' : Graf.auto(v); },   // sin «−70»: se pisaría con «−200»
      rotuloCursor: 'f', fxCursor: function (v) { return Graf.num(v, 1) + ' GHz'; }
    });

    var est = { rs: 236, c: -26, rbw: 0.1 };
    var lSen = Graf.lectura(F.lecturas, 'Señal en esa resolución');
    var lPico = Graf.lectura(F.lecturas, 'Pico');
    var lSob = Graf.lectura(F.lecturas, 'El pico sobresale');

    /* Coseno alzado de potencia total 1: densidad 1/Rs en la meseta. G0(x) = ∫₀ˣ S, impar. */
    function acum(x, rs) {
      var a = Math.abs(x), f1 = (1 - BETA) * rs / 2, f2 = (1 + BETA) * rs / 2, v;
      if (a <= f1) v = a / rs;
      else if (a <= f2) v = f1 / rs + (a - f1 + BETA * rs / PI * Math.sin(PI * (a - f1) / (BETA * rs))) / (2 * rs);
      else v = 0.5;
      return x < 0 ? -v : v;
    }
    /* lo que mide un filtro rectangular de ancho RBW centrado en f */
    function medida(f, rs, rbw) { return acum(f + rbw / 2, rs) - acum(f - rbw / 2, rs); }

    function pintar() {
      var rs = est.rs, rbw = est.rbw;
      G.curva('s', function (f) { var m = medida(f, rs, rbw); return m > 1e-12 ? 10 * Math.log10(m) : -120; },
        { serie: 'tinta', nombre: 'Señal', n: 1600, fmt: function (v) { return v < -70 ? '< −70 dB' : dB(v); } });

      var sen = 10 * Math.log10(rbw / rs);
      var pico = 10 * Math.log10(Math.pow(10, est.c / 10) + rbw / rs);
      var sob = pico - sen;
      if (sob >= 0.5) {
        G.segmento('ps', 0, sen, 0, pico, { serie: 'tinta' });
        G.punto('pp', 0, pico, { serie: 'tinta', r: 4 });
        G.texto('pt', 0, pico, 'portadora', { ancla: 'middle', dy: -11 * G.escalaTexto });   // siempre por encima del punto
      } else {
        G.quitar('ps'); G.quitar('pp');
        G.texto('pt', 0, sen, 'la portadora no se distingue', { ancla: 'middle', dy: -10 * G.escalaTexto });
      }
      lSen(dB(sen)); lPico(dB(pico));
      lSob(sob >= 0.5 ? dB(sob) : 'no se distingue');
    }

    Graf.opciones(F.controles, { rotulo: 'Tasa de símbolos', valor: est.rs,
      opciones: [[64, '64 GBd'], [130, '130 GBd'], [236, '236 GBd']],
      alCambiar: function (v) { est.rs = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Portadora residual', min: -50, max: -10, paso: 1, valor: est.c,
      formato: function (v) { return dB(v, 0); }, alCambiar: function (v) { est.c = v; pintar(); } });
    Graf.opciones(F.controles, { rotulo: 'Resolución', valor: est.rbw,
      opciones: [[12.5, '12,5 GHz'], [1, '1 GHz'], [0.1, '100 MHz'], [0.01, '10 MHz'], [0.001, '1 MHz']],
      alCambiar: function (v) { est.rbw = v; pintar(); } });
    pintar();
  }

  /* ——— Figura 23.2: dos perillas para un vector ——— */
  function figDiana() {
    var F = Graf.figura('fig-port-diana');
    if (!F) return;
    var PCT = ABC.PCT, R = 0.15;
    var angosto = F.lienzo.getBoundingClientRect().width < 560;
    var G = Graf.crear(F.lienzo, {
      ancho: angosto ? 420 : 720, alto: angosto ? 400 : 440, x: [-R, R], y: [-R, R], igual: true, cursor: false,
      ejeX: angosto ? 'Sobre el eje I (relativo a la señal)' : 'Sobre el eje I (amplitud relativa a la señal)',
      ejeY: angosto ? 'Sobre el eje Q (relativo a la señal)' : 'Sobre el eje Q (amplitud relativa a la señal)', marcasX: angosto ? 4 : 8, marcasY: angosto ? 4 : 6,
      fx: function (v) { return Graf.auto(v, 2); }, fy: function (v) { return Graf.auto(v, 2); }
    });

    var est = { bI: 0, bQ: 0, er: 25, eps: 0, exc: 0.6 };
    var lPort = Graf.lectura(F.lecturas, 'Portadora residual');
    var lNulo = Graf.lectura(F.lecturas, 'En el nulo de cada hijo');
    var lLazo = Graf.lectura(F.lecturas, 'Donde lo deja el lazo');
    var lAnula = Graf.lectura(F.lecturas, 'Corrimientos que anulan la portadora');
    var lCoin = Graf.lectura(F.lecturas, 'Marcas que coinciden');

    function circ(r) {
      var p = [];
      for (var i = 0; i <= 160; i++) p.push([r * Math.cos(i * PI / 80), r * Math.sin(i * PI / 80)]);
      return p;
    }

    /* Modelo para la combinación elegida (θ en % de Vπ). */
    function modelo() {
      var s = ABC.estad('nyquist', est.exc), g = est.er > 0 ? Math.pow(10, -est.er / 20) : 0;
      var phi = PI / 2 + est.eps * PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
      function media(xI, xQ) {                 // campo medio sin normalizar
        var tI = xI * PCT, tQ = xQ * PCT;
        return [0.5 * s.c1 * (Math.sin(tI) + cp * Math.sin(tQ) - sp * g * Math.cos(tQ)),
          0.5 * s.c1 * (g * Math.cos(tI) + sp * Math.sin(tQ) + cp * g * Math.cos(tQ))];
      }
      function portDb(xI, xQ) { return ABC.calidad(xI * PCT, xQ * PCT, phi, s.c1, s.c2, g, g).portadoraDb; }
      /* vector normalizado: módulo² = portadora / señal */
      function vector(xI, xQ) {
        var m = media(xI, xQ), a = Math.hypot(m[0], m[1]), d = portDb(xI, xQ);
        if (!(a > 0) || !isFinite(d)) return [0, 0];
        var k = Math.pow(10, d / 20) / a;
        return [m[0] * k, m[1] * k];
      }
      function pot(xI, xQ) { return ABC.potencia(xI * PCT, xQ * PCT, phi, s.c1, s.c2, g, g); }
      return { media: media, portDb: portDb, vector: vector, pot: pot };
    }

    /* Newton numérico en 2D: anula f(x) = [f0, f1] partiendo de x0. */
    function newton(f, x0) {
      var x = [x0[0], x0[1]], h = 1e-4, i;
      for (i = 0; i < 40; i++) {
        var v = f(x[0], x[1]);
        var a = f(x[0] + h, x[1]), b = f(x[0], x[1] + h);
        var j00 = (a[0] - v[0]) / h, j10 = (a[1] - v[1]) / h, j01 = (b[0] - v[0]) / h, j11 = (b[1] - v[1]) / h;
        var det = j00 * j11 - j01 * j10;
        if (!det || !isFinite(det)) return null;
        var dx = (v[0] * j11 - v[1] * j01) / det, dy = (j00 * v[1] - j10 * v[0]) / det;
        x[0] -= dx; x[1] -= dy;
        if (!isFinite(x[0]) || Math.abs(x[0]) > 100 || Math.abs(x[1]) > 100) return null;
        if (Math.abs(dx) + Math.abs(dy) < 1e-10) return x;
      }
      return x;
    }
    /* donde lo deja el lazo: gradiente de la potencia media igual a cero (mínimo) */
    function lazo(M) {
      var h = 1e-3;
      return newton(function (a, b) {
        return [(M.pot(a + h, b) - M.pot(a - h, b)) / (2 * h), (M.pot(a, b + h) - M.pot(a, b - h)) / (2 * h)];
      }, [0, 0]) || [0, 0];
    }

    var M, pL, pA;
    function marcas() {
      M = modelo();
      pL = lazo(M);
      pA = newton(M.media, pL);
      if (pA && (Math.abs(pA[0]) > 10 || Math.abs(pA[1]) > 10)) pA = null;
    }

    var ROT = ['lab0', 'lab1', 'lab2', 'lab3'];
    function pintar() {
      var vC = M.vector(est.bI, est.bQ), vN = M.vector(0, 0), vL = M.vector(pL[0], pL[1]);
      /* escala en escalones, con tope: lo que no entra se dibuja en el borde */
      var lim = Math.max(0.1, Math.hypot(vC[0], vC[1]), Math.hypot(vN[0], vN[1]), Math.hypot(vL[0], vL[1])) * 1.15;
      var ESC = [0.12, 0.15, 0.2, 0.25], Rn = ESC[ESC.length - 1];
      for (var i = 0; i < ESC.length; i++) if (ESC[i] >= lim) { Rn = ESC[i]; break; }
      if (Rn !== R) { R = Rn; G.escala({ x: [-R, R], y: [-R, R] }); }

      var fk = G.escalaTexto, op = G.op;
      var xmax = G.Xinv(op.ancho - op.md), ymax = G.Yinv(op.ma);
      function recorte(p) {
        var k = Math.min(1, Math.abs(p[0]) > 0 ? 0.94 * xmax / Math.abs(p[0]) : 1, Math.abs(p[1]) > 0 ? 0.94 * ymax / Math.abs(p[1]) : 1);
        return { p: [p[0] * k, p[1] * k], fuera: k < 1 };
      }
      var rC = recorte(vC), rN = recorte(vN), rL = recorte(vL);
      G.segmento('vec', 0, 0, rC.p[0], rC.p[1], { serie: 'tinta', fina: false });
      G.punto('mO', 0, 0, { serie: 'ref', r: 3 });
      G.punto('mN', rN.p[0], rN.p[1], { serie: 'ref', r: 4.5 });
      G.punto('mL', rL.p[0], rL.p[1], { serie: 'ref', r: 4.5 });
      G.punto('cur', rC.p[0], rC.p[1], { serie: 'tinta', r: 5 });

      /* ——— rótulos directos sin encimarse: se prueban varias direcciones alrededor de cada marca
         y se elige la que menos pisa lo ya dibujado (cajas aproximadas, en píxeles del viewBox) ——— */
      var cajas = [];
      function obstaculo(p, m) { var x = G.X(p[0]), y = G.Y(p[1]); cajas.push([x - m, y - m, x + m, y + m]); }
      [rC.p, rN.p, rL.p, [0, 0]].forEach(function (p) { obstaculo(p, 7); });
      for (var q = 1; q < 12; q++) obstaculo([rC.p[0] * q / 12, rC.p[1] * q / 12], 3);
      function solape(b) {
        var s = 0;
        cajas.forEach(function (c) {
          var w = Math.min(b[2], c[2]) - Math.max(b[0], c[0]), h = Math.min(b[3], c[3]) - Math.max(b[1], c[1]);
          if (w > 0 && h > 0) s += w * h;
        });
        var fuera = Math.max(0, op.mi - b[0]) + Math.max(0, b[2] - (op.ancho - op.md)) +
          Math.max(0, op.ma - b[1]) + Math.max(0, b[3] - (op.alto - op.mb));
        return s + fuera * 400;
      }
      /* angs en grados; pos(a) da el punto de apoyo */
      function colocar(id, pos, txt, angs, suave) {
        var mejor = null, ancho = txt.length * 6.6 * fk;
        angs.forEach(function (g, i) {
          var a = g * PI / 180, p = pos(a), c = Math.cos(a), sn = Math.sin(a);
          var ancla = c > 0.35 ? 'start' : c < -0.35 ? 'end' : 'middle';
          var dx = 9 * c, dy = (-12 * sn + 4) * fk;
          var x = G.X(p[0]) + dx, y = G.Y(p[1]) + dy;
          var x0 = ancla === 'start' ? x : ancla === 'end' ? x - ancho : x - ancho / 2;
          var caja = [x0, y - 10 * fk, x0 + ancho, y + 3 * fk];
          var pena = solape(caja) + i * 2;
          if (!mejor || pena < mejor.pena) mejor = { pena: pena, p: p, caja: caja, op: { ancla: ancla, dx: dx, dy: dy, suave: suave } };
        });
        cajas.push(mejor.caja);
        G.texto(id, mejor.p[0], mejor.p[1], txt, mejor.op);
      }
      function alrededor(a0) {           // direcciones ordenadas por cercanía a a0 (grados)
        var out = [], k;
        for (k = 0; k < 8; k++) { out.push(a0 + 45 * Math.ceil(k / 2) * (k % 2 ? 1 : -1)); }
        return out;
      }
      function ang(p) { return Math.atan2(p[1], p[0]) * 180 / PI; }

      /* marcas fijas + el punto actual. Las que caen encima se rotulan con un solo nombre
         (el primero: portadora, nulo, lazo, objetivo) y la lectura «Marcas que coinciden» las nombra. */
      var items = [
        { p: rC.p, txt: 'portadora', corto: 'portadora', fuera: rC.fuera, act: true },
        { p: rN.p, txt: 'nulo de cada hijo', corto: 'nulo', fuera: rN.fuera },
        { p: rL.p, txt: 'donde lo deja el lazo', corto: 'lazo', fuera: rL.fuera },
        { p: [0, 0], txt: 'objetivo', corto: 'objetivo' }
      ];
      var grupos = [];
      items.forEach(function (it) {
        var px = [G.X(it.p[0]), G.Y(it.p[1])];
        for (var j = 0; j < grupos.length; j++) {
          if (Math.hypot(grupos[j].px[0] - px[0], grupos[j].px[1] - px[1]) < 7) { grupos[j].miembros.push(it); return; }
        }
        grupos.push({ px: px, p: it.p, miembros: [it] });
      });
      var coinciden = [];
      ROT.forEach(function (id, j) {
        var g = grupos[j];
        if (!g) { G.quitar(id); return; }
        var m0 = g.miembros[0];
        if (g.miembros.length > 1) coinciden.push(g.miembros.map(function (m) { return m.corto; }));
        var txt = m0.txt + (m0.fuera ? ' (fuera de escala)' : '');
        var lejos = Math.hypot(g.px[0] - G.X(0), g.px[1] - G.Y(0)) > 7;
        colocar(id, function () { return g.p; }, txt, alrededor(lejos ? Math.round(ang(g.p) / 45) * 45 : -45), !m0.act);
      });
      [[0.05, '−26 dB'], [0.1, '−20 dB']].forEach(function (c, k) {
        G.curva('c' + k, circ(c[0]), { serie: 'ref', punteada: true, fina: true });
        colocar('ct' + k, function (a) { return [c[0] * Math.cos(a), c[0] * Math.sin(a)]; }, c[1],
          [-35, -145, 35, 145, -60, -120, 60, 120], true);
      });

      function lista(a) { return a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
      lCoin(coinciden.length ? coinciden.map(lista).join('; ') : 'ninguna');
      lPort(dBport(M.portDb(est.bI, est.bQ)));
      lNulo(dBport(M.portDb(0, 0)));
      lLazo(dBport(M.portDb(pL[0], pL[1])));
      lAnula(pA ? 'I ' + Graf.num(pA[0], 2) + ' · Q ' + Graf.num(pA[1], 2) + ' % de Vπ' : 'fuera de ±10 % de Vπ');
    }

    function pct(v) { return Graf.num(v, 2) + ' % de Vπ'; }
    function redondo(v) { return Math.max(-10, Math.min(10, Math.round(v / 0.05) * 0.05)); }
    /* «Ir a»: mueve los dos deslizadores; si cambia la extinción, la fase o la excursión, se vuelve a aplicar */
    function saltar(v) {
      var p = v === 'nulo' ? [0, 0] : v === 'lazo' ? pL : v === 'min' ? pA : null;
      if (!p) { ir.valor = null; return; }
      est.bI = redondo(p[0]); est.bQ = redondo(p[1]);
      dI.valor = est.bI; dQ.valor = est.bQ;
    }
    function cambioModelo() { marcas(); if (ir.valor != null) saltar(ir.valor); pintar(); }
    var dI = Graf.deslizador(F.controles, { rotulo: 'Corrimiento del hijo I', min: -10, max: 10, paso: 0.05, valor: est.bI,
      formato: pct, alCambiar: function (v) { est.bI = v; ir.valor = null; pintar(); } });
    var dQ = Graf.deslizador(F.controles, { rotulo: 'Corrimiento del hijo Q', min: -10, max: 10, paso: 0.05, valor: est.bQ,
      formato: pct, alCambiar: function (v) { est.bQ = v; ir.valor = null; pintar(); } });
    Graf.opciones(F.controles, { rotulo: 'Extinción de los hijos', valor: est.er,
      opciones: [[0, 'ideal'], [30, '30 dB'], [25, '25 dB'], [20, '20 dB']],
      alCambiar: function (v) { est.er = v; cambioModelo(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error de fase del padre', min: -15, max: 15, paso: 0.5, valor: est.eps,
      formato: function (v) { return Graf.num(v, 1) + '°'; },
      alCambiar: function (v) { est.eps = v; cambioModelo(); } });
    Graf.deslizador(F.controles, { rotulo: 'Excursión', min: 0.3, max: 1, paso: 0.05, valor: est.exc,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; },
      alCambiar: function (v) { est.exc = v; cambioModelo(); } });
    var ir = Graf.opciones(F.controles, { rotulo: 'Ir a', valor: null,
      opciones: [['nulo', 'Nulo de cada hijo'], ['lazo', 'Donde lo deja el lazo'], ['min', 'Mínimo de portadora']],
      alCambiar: function (v) { saltar(v); pintar(); } });
    marcas();
    pintar();
  }

  /* ——— Figura 23.3: el tono hace respirar a la portadora ——— */
  function figTono() {
    var F = Graf.figura('fig-port-tono');
    if (!F) return;
    var PCT = ABC.PCT, N = 1000, F1 = 3000, F2 = 5000;
    var G = Graf.crear(F.lienzo, {
      x: [0, 1], y: [-60, 0], ejeX: 'Tiempo (ms)', ejeY: 'Portadora residual instantánea (dB)',
      marcasX: [0, 0.2, 0.4, 0.6, 0.8, 1], marcasY: [-60, -50, -40, -30, -20, -10, 0],
      fx: function (v) { return Graf.auto(v, 1); },
      fy: function (v) { return v === -60 ? '' : Graf.auto(v); },     // sin «−60»: se pisaría con el «0» del tiempo
      rotuloCursor: 't', fxCursor: function (v) { return Graf.num(v, 3) + ' ms'; }
    });
    /* rótulos de las líneas horizontales: en pantalla ancha, a la derecha y fuera del área de datos;
       en celular, dentro del área y encima de cada línea (los límites a la derecha, la media a la izquierda) */
    var fk = G.escalaTexto, angosto = fk > 1;
    if (!angosto) G.escala({ md: 146 });

    var est = { eI: 0.5, eQ: -0.3, d: 1, exc: 0.6 };
    var lFija = Graf.lectura(F.lecturas, 'Parte fija');
    var lMed = Graf.lectura(F.lecturas, 'Media de la potencia');
    var lPico = Graf.lectura(F.lecturas, 'Pico');
    var lLimM = Graf.lectura(F.lecturas, 'Límite medio (−26 dB), con la parte fija');
    var lLimP = Graf.lectura(F.lecturas, 'Límite instantáneo (−20 dB), con el pico');

    G.hlinea('l20', -20, { punteada: true });
    G.hlinea('l26', -26, { punteada: true });

    function pintar() {
      var s = ABC.estad('nyquist', est.exc), pts = [], suma = 0, pico = -Infinity, i;
      for (i = 0; i <= N; i++) {
        var t = i / N * 1e-3;
        var tI = (est.eI + est.d * Math.sin(2 * PI * F1 * t)) * PCT, tQ = (est.eQ + est.d * Math.sin(2 * PI * F2 * t)) * PCT;
        var d = ABC.calidad(tI, tQ, PI / 2, s.c1, s.c2).portadoraDb;
        if (i < N) suma += isFinite(d) ? Math.pow(10, d / 10) : 0;   // un período entero: no se cuenta dos veces el borde
        if (d > pico) pico = d;
        pts.push([i / N, Math.max(-60, isFinite(d) ? d : -60)]);
      }
      var media = suma > 0 ? 10 * Math.log10(suma / N) : -Infinity;
      G.curva('p', pts, { serie: 'tinta', nombre: 'Portadora instantánea',
        fmt: function (v) { return v <= -60 ? '< −60 dB' : dB(v); } });

      /* línea de la media y rótulos, separados si caen muy juntos */
      var rot = [{ id: 'r20', y: -20, txt: 'límite instantáneo' }, { id: 'r26', y: -26, txt: 'límite medio' }];
      if (media >= -60) {
        G.hlinea('med', media, { serie: 'tinta', fina: true });
        if (angosto) G.texto('rmed', 0, media, 'media de la potencia', { dx: 6, dy: (media > -4 ? 14 : -5) * fk });
        else rot.push({ id: 'rmed', y: media, txt: 'media de la potencia' });
      } else { G.quitar('med'); G.quitar('rmed'); }
      if (angosto) {
        rot.forEach(function (r) { G.texto(r.id, 1, r.y, r.txt, { ancla: 'end', dx: -6, dy: -5 * fk, suave: true }); });
        rot = [];
      }
      rot.forEach(function (r) { r.px = G.Y(r.y) + 4 * fk; });
      rot.sort(function (a, b) { return a.px - b.px; });
      var sep = 15 * fk;
      for (i = 1; i < rot.length; i++) if (rot[i].px - rot[i - 1].px < sep) rot[i].px = rot[i - 1].px + sep;
      rot.forEach(function (r) {
        G.texto(r.id, 1, r.y, r.txt, { dx: 6, dy: r.px - G.Y(r.y), suave: r.id !== 'rmed' });
      });

      /* parte fija: la portadora del error estático solo (el tono, de media cero, no la desplaza) */
      var fija = ABC.calidad(est.eI * PCT, est.eQ * PCT, PI / 2, s.c1, s.c2).portadoraDb;
      lFija(!isFinite(fija) || fija < -70 ? '< −70 dB' : dB(fija));
      lMed(dBport(media));
      lPico(dBport(pico));
      lLimM(fija <= -26 ? 'cumple' : 'no cumple');
      lLimP(pico <= -20 ? 'cumple' : 'no cumple');
    }

    function pct(v) { return Graf.num(v, 2) + ' % de Vπ'; }
    Graf.deslizador(F.controles, { rotulo: 'Error estático del hijo I', min: -3, max: 3, paso: 0.05, valor: est.eI,
      formato: pct, alCambiar: function (v) { est.eI = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error estático del hijo Q', min: -3, max: 3, paso: 0.05, valor: est.eQ,
      formato: pct, alCambiar: function (v) { est.eQ = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Amplitud del tono', min: 0, max: 3, paso: 0.05, valor: est.d,
      formato: pct, alCambiar: function (v) { est.d = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Excursión', min: 0.3, max: 1, paso: 0.05, valor: est.exc,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; },
      alCambiar: function (v) { est.exc = v; pintar(); } });
    pintar();
  }

  figEspectro();
  figDiana();
  figTono();
})();
