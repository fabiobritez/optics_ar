/* cap17.js — Control automático de bias: por qué hace falta y qué le hace cada error a la señal.
   Requiere js/graf.js y js/abc.js. Figuras: fig-abc-deriva, fig-abc-const.
   Convenciones: error de bias de un hijo en % de Vπ (θ = error·ABC.PCT); error de fase del padre
   en grados (φ = 90° + ε); excursión = pico de la señal de cada hijo, en fracciones de Vπ. */
(function () {
  'use strict';

  var PI = Math.PI;
  var MIN = 60, HORA = 3600, DIA = 86400, ANIO = 365.25 * DIA, MES = ANIO / 12;

  /* Duración en la unidad más cómoda: s, min, h, días o años. */
  function fmtT(s) {
    function n(v) { return Graf.num(v, v < 9.95 ? 1 : 0); }
    if (s < MIN) return n(s) + ' s';
    if (s < HORA) return n(s / MIN) + ' min';
    if (s < 2 * DIA) return n(s / HORA) + ' h';
    if (s < ANIO) return n(s / DIA) + ' días';
    return n(s / ANIO) + ' años';
  }

  /* ——— Figura 17.1: deriva de continua en niobato de litio ——— */
  function figDeriva() {
    var F = Graf.figura('fig-abc-deriva');
    if (!F) return;
    var P = F.paneles(2, ['Con el voltaje fijo', 'Lo que tiene que hacer el lazo']);

    var TAU25 = 3e5, EA = 1, KB = 8.617e-5, T25 = 298.15, V0 = 3.5, VPI = 3.5;
    function tau(tc) { return TAU25 * Math.exp((EA / KB) * (1 / (tc + 273.15) - 1 / T25)); }

    /* Eje de tiempo logarítmico: se grafica contra log10(t / 1 s). */
    var LT = Math.log10(25 * ANIO);
    var MARCAS = [[0, '1 s'], [Math.log10(MIN), '1 min'], [Math.log10(HORA), '1 h'], [Math.log10(DIA), '1 día'],
      [Math.log10(MES), '1 mes'], [Math.log10(ANIO), '1 año'], [LT, '25 años']];
    function rotT(v) {
      for (var i = 0; i < MARCAS.length; i++) if (Math.abs(MARCAS[i][0] - v) < 1e-6) return MARCAS[i][1];
      return '';
    }
    function base(o) {
      var b = {
        ancho: 360, alto: 300, x: [0, LT], mi: 40, md: 22,
        marcasX: MARCAS.map(function (m) { return m[0]; }), fx: rotT,
        ejeX: 'Tiempo (escala logarítmica)',
        rotuloCursor: 't', fxCursor: function (v) { return fmtT(Math.pow(10, v)); }
      };
      for (var k in o) b[k] = o[k];
      return b;
    }
    var A = Graf.crear(P[0], base({
      y: [0, 1.05], marcasY: [0, 0.25, 0.5, 0.75, 1], ejeY: 'Fracción que actúa sobre la guía',
      fy: function (v) { return Graf.auto(v, 2); }
    }));
    var B = Graf.crear(P[1], base({
      y: [0, 8], marcasY: 5, ejeY: 'Voltaje de bias (V)',
      fy: function (v) { return Graf.auto(v, 1); }
    }));

    /* «1 mes» y «1 año» quedan a un décimo de década: se separan unos píxeles sus rótulos
       (graf.js no tiene eje logarítmico; hay que repetirlo cada vez que se redibujan los ejes). */
    function separarRotulos(G) {
      var t = G.svg.querySelectorAll('.ejes text'), i, x;
      for (i = 0; i < t.length; i++) {
        x = parseFloat(t[i].getAttribute('x'));
        if (t[i].textContent === '1 mes') t[i].setAttribute('x', x - 5);
        if (t[i].textContent === '1 año') t[i].setAttribute('x', x + 3);
      }
    }
    separarRotulos(A); separarRotulos(B);

    var est = { tc: 40, r: 0.5 }, yB = 8;
    var lTau = Graf.lectura(F.lecturas, 'Constante de tiempo τ');
    var lV = Graf.lectura(F.lecturas, 'Voltaje a 25 años');
    var lC = Graf.lectura(F.lecturas, 'Corrimiento sin lazo al cabo de 1 h');

    function pintar() {
      var tt = tau(est.tc), r = est.r;
      function g(t) { return r + (1 - r) * Math.exp(-t / tt); }
      /* eje de volts: de 0 a un poco más que el voltaje final, en pasos de 2 V */
      var yN = Math.max(4, Math.ceil(V0 / r * 1.1 / 2) * 2);
      if (yN !== yB) { yB = yN; B.escala({ y: [0, yB] }); separarRotulos(B); }

      var lt = Math.log10(tt);
      A.hlinea('fin', r, { punteada: true });
      A.vlinea('tau', lt, { punteada: true });
      A.texto('taut', lt, 1.05, 'τ', { dx: 5, dy: 22, suave: true });
      A.curva('g', function (x) { return g(Math.pow(10, x)); },
        { serie: 'tinta', nombre: 'Fracción efectiva', fmt: function (v) { return Graf.num(v, 3); } });
      A.punto('h1', Math.log10(HORA), g(HORA), { serie: 'tinta', r: 4 });

      B.hlinea('fin', V0 / r, { punteada: true });
      B.vlinea('tau', lt, { punteada: true });
      B.texto('taut', lt, yB, 'τ', { dx: 5, dy: 22, suave: true });
      B.curva('v', function (x) { return V0 / g(Math.pow(10, x)); },
        { serie: 'tinta', nombre: 'Voltaje necesario', fmt: function (v) { return Graf.num(v, 2) + ' V'; } });
      B.punto('a25', LT, V0 / g(25 * ANIO), { serie: 'tinta', r: 4 });

      lTau(fmtT(tt));
      lV(Graf.num(V0 / g(25 * ANIO), 2) + ' V');
      lC(Graf.num((1 - g(HORA)) * V0 / VPI * 100, 1) + ' % de Vπ');
    }

    Graf.deslizador(F.controles, { rotulo: 'Temperatura', min: 25, max: 85, paso: 5, valor: est.tc,
      formato: function (v) { return Graf.num(v, 0) + ' °C'; },
      alCambiar: function (v) { est.tc = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Fracción final r', min: 0.3, max: 1, paso: 0.05, valor: est.r,
      formato: function (v) { return Graf.num(v, 2); },
      alCambiar: function (v) { est.r = v; pintar(); } });
    pintar();
  }

  /* ——— Figura 17.2: qué le hace cada error a la constelación ——— */
  function figConst() {
    var F = Graf.figura('fig-abc-const');
    if (!F) return;
    var PCT = ABC.PCT, R = 0.5;
    /* En celular, un lienzo apaisado deja la constelación diminuta: se usa uno casi cuadrado. */
    var angosto = F.lienzo.getBoundingClientRect().width < 560;
    var G = Graf.crear(F.lienzo, {
      ancho: angosto ? 420 : 720, alto: angosto ? 400 : 440, x: [-R, R], y: [-R, R], igual: true, ejeX: 'I', ejeY: 'Q',
      marcasX: angosto ? 4 : 8, marcasY: angosto ? 4 : 6, fx: function (v) { return Graf.auto(v, 2); }, fy: function (v) { return Graf.auto(v, 2); }
    });

    var est = { fmt: '16qam', exc: 0.6, eI: 3, eQ: -2, ep: 5 };
    var lPort = Graf.lectura(F.lecturas, 'Portadora residual (límite: −26 dB)');
    var lSnrP = Graf.lectura(F.lecturas, 'Techo de SNR por la portadora');
    var lSnrC = Graf.lectura(F.lecturas, 'Techo de SNR por la cuadratura');
    var lAdm = Graf.lectura(F.lecturas, 'Error admisible por hijo para −26 dB');

    function niveles(fmt) {
      var L = fmt === 'qpsk' ? 2 : fmt === '64qam' ? 8 : 4, out = [];
      for (var i = 0; i < L; i++) out.push((2 * i - (L - 1)) / (L - 1));
      return out;
    }
    function info(p) { return 'I ' + Graf.num(p[0], 3) + ' · Q ' + Graf.num(p[1], 3); }

    /* Error (en un solo hijo, el otro en cero, sin error de fase) que da −26 dB de portadora. */
    function admisible(c1, c2) {
      function db(e) { return ABC.calidad(e * PCT, 0, PI / 2, c1, c2).portadoraDb; }
      if (!(db(100) > -26)) return null;          // con C1 ≈ 0 no hay portadora que limitar
      var a = 0, b = 100;
      for (var i = 0; i < 60; i++) { var m = (a + b) / 2; if (db(m) > -26) b = m; else a = m; }
      return (a + b) / 2;
    }

    function pintar() {
      var nv = niveles(est.fmt), s = ABC.estad(est.fmt, est.exc);
      var tI = est.eI * PCT, tQ = est.eQ * PCT, phi = PI / 2 + est.ep * PI / 180;
      var cp = Math.cos(phi), sp = Math.sin(phi), k = (PI / 2) * est.exc;
      var ideal = [], real = [], lim = 0.5 * Math.sin(k), mr = 0, mi = 0, i, j;
      for (i = 0; i < nv.length; i++) {
        for (j = 0; j < nv.length; j++) {
          var aI = k * nv[i], aQ = k * nv[j];
          ideal.push([0.5 * Math.sin(aI), 0.5 * Math.sin(aQ)]);
          var u = Math.sin(aI + tI), w = Math.sin(aQ + tQ);
          var x = 0.5 * (u + cp * w), y = 0.5 * sp * w;
          real.push([x, y]);
          mr += x; mi += y;
          lim = Math.max(lim, Math.abs(x), Math.abs(y));
        }
      }
      mr /= real.length; mi /= real.length;      // = ½·C1·[sin θ_I + e^{jφ}·sin θ_Q]

      /* mismo rango en los dos ejes, con margen, en pasos de 0,05 */
      var Rn = Math.ceil(lim * 1.18 / 0.05) * 0.05;
      if (Math.abs(Rn - R) > 1e-9) { R = Rn; G.escala({ x: [-R, R], y: [-R, R] }); }

      var M = nv.length;
      G.puntos('ideal', ideal, { serie: 'ref', r: M === 8 ? 2 : 2.5, sinAnillo: true, nombre: 'Ideal' });
      G.puntos('real', real, { serie: 'tinta', r: M === 8 ? 3 : M === 4 ? 4 : 5, nombre: 'Con los errores', info: info });
      /* portadora residual: segmento desde el origen hasta el campo medio, un punto y un rótulo directo
         (en 'tinta': la serie 3 es la fase del padre en esta sección) */
      if (Math.hypot(mr, mi) > 1e-9) {
        G.segmento('port', 0, 0, mr, mi, { serie: 'tinta', fina: false });
        G.punto('portp', mr, mi, { serie: 'tinta', r: 3.5 });
        G.texto('portt', mr, mi, 'portadora', { ancla: mr >= 0 ? 'start' : 'end', dx: mr >= 0 ? 8 : -8,
          dy: (mi >= 0 ? -8 : 16) * G.escalaTexto });
      } else { G.quitar('port'); G.quitar('portp'); G.quitar('portt'); }

      var c = ABC.calidad(tI, tQ, phi, s.c1, s.c2);
      var baja = !isFinite(c.portadoraDb) || c.portadoraDb < -80;
      lPort(baja ? '< −80 dB' : Graf.num(c.portadoraDb, 1) + ' dB');
      lSnrP(baja ? '> 80 dB' : Graf.num(-c.portadoraDb, 1) + ' dB');
      var eps = Math.abs(est.ep) * PI / 180;
      lSnrC(eps === 0 ? 'sin límite' : Graf.num(20 * Math.log10(1 / Math.tan(eps / 2)), 1) + ' dB');
      var adm = admisible(s.c1, s.c2);
      lAdm(adm == null ? 'sin límite (C₁ ≈ 0)' : Graf.num(adm, 2) + ' % de Vπ');
    }

    function pct(v) { return Graf.num(v, 1) + ' % de Vπ'; }
    Graf.opciones(F.controles, { rotulo: 'Formato', valor: est.fmt,
      opciones: [['qpsk', 'QPSK'], ['16qam', '16QAM'], ['64qam', '64QAM']],
      alCambiar: function (v) { est.fmt = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Excursión', min: 0.2, max: 1, paso: 0.05, valor: est.exc,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; },
      alCambiar: function (v) { est.exc = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error del hijo I', min: -10, max: 10, paso: 0.1, valor: est.eI,
      formato: pct, alCambiar: function (v) { est.eI = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error del hijo Q', min: -10, max: 10, paso: 0.1, valor: est.eQ,
      formato: pct, alCambiar: function (v) { est.eQ = v; pintar(); } });
    Graf.deslizador(F.controles, { rotulo: 'Error de fase del padre', min: -15, max: 15, paso: 0.5, valor: est.ep,
      formato: function (v) { return Graf.num(v, 1) + '°'; },
      alCambiar: function (v) { est.ep = v; pintar(); } });
    pintar();
  }

  figDeriva();
  figConst();
})();
