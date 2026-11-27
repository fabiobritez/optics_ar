/* cap05.js — figuras del capítulo 5, «El modulador Mach-Zehnder».
   Convención de color: campo = serie 1, potencia = serie 2.
   Fasores: brazo 1 = serie 1, brazo 2 = serie 2, salida = 'tinta'. */
(function () {
  'use strict';
  var PI = Math.PI;

  function fmtV(v) { return Graf.num(v, 2) + ' Vπ'; }
  function fmtDB(p) { return p < 1e-6 ? '< −60 dB' : Graf.num(10 * Math.log10(p), 1) + ' dB'; }

  /* ——— Figura: curva de transferencia y puntos de bias ——— */
  function figTransferencia() {
    var F = Graf.figura('fig-transferencia');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 360, x: [-2.5, 2.5], y: [-1.15, 1.15], ma: 32,
      ejeX: 'v / Vπ', ejeY: 'Salida normalizada', marcasX: [-2, -1, 0, 1, 2],
      alt: 'Campo y potencia de salida del MZM en función del voltaje normalizado'
    });
    function campo(x) { return Math.cos(PI * x / 2); }
    function pot(x) { var c = Math.cos(PI * x / 2); return c * c; }
    G.curva('campo', campo, { serie: 1, nombre: 'Campo' });
    G.curva('pot', pot, { serie: 2, nombre: 'Potencia' });

    /* Rótulos chicos sobre el área (Graf.texto no permite elegir el tamaño: se arman acá). */
    var yr = G.Y(1.15) - 8;
    [[-1, 'nulo'], [-0.5, 'cuad.'], [0, 'pico'], [0.5, 'cuad.'], [1, 'nulo']].forEach(function (r) {
      if ((G.escalaTexto || 1) > 1.3 && r[1] === 'cuad.') return; // en celular no entran los cinco
      var t = Graf.svg('text', { 'class': 'anot suave', x: Math.round(G.X(r[0]) * 10) / 10, y: yr, 'text-anchor': 'middle' }, G.svg);
      t.style.fontSize = (10.5 * (G.escalaTexto || 1)) + 'px';
      t.textContent = r[1];
    });

    var lC = Graf.lectura(F.lecturas, 'Campo');
    var lP = Graf.lectura(F.lecturas, 'Potencia');
    var lD = Graf.lectura(F.lecturas, 'Potencia (dB)');
    var lSC = Graf.lectura(F.lecturas, 'Pendiente del campo');
    var lSP = Graf.lectura(F.lecturas, 'Pendiente de la potencia');

    var IRA = [[0, 'Pico'], [-0.5, 'Cuadratura'], [-1, 'Nulo']];
    var desl, ira;
    function pintar(x) {
      var c = campo(x), p = pot(x);
      G.vlinea('vb', x);
      G.punto('pc', x, c, { serie: 1 });
      G.punto('pp', x, p, { serie: 2 });
      lC(Graf.num(c, 3));
      lP(Graf.num(p, 3));
      lD(fmtDB(p));
      lSC(Graf.num(-(PI / 2) * Math.sin(PI * x / 2), 3) + ' 1/Vπ');
      lSP(Graf.num(-(PI / 2) * Math.sin(PI * x), 3) + ' 1/Vπ');
      var sel = null;
      IRA.forEach(function (o) { if (Math.abs(o[0] - x) < 1e-9) sel = o[0]; });
      if (ira) ira.valor = sel;
    }
    desl = Graf.deslizador(F.controles, {
      rotulo: 'Bias', min: -2.5, max: 2.5, paso: 0.01, valor: -0.5, formato: fmtV, alCambiar: pintar
    });
    ira = Graf.opciones(F.controles, {
      rotulo: 'Ir a', opciones: IRA, valor: -0.5,
      alCambiar: function (v) { desl.valor = v; pintar(v); }
    });
    pintar(-0.5);
  }

  /* ——— Figura: push-pull contra un solo brazo (origen del chirp) ——— */
  function figBrazos() {
    var F = Graf.figura('fig-brazos');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      x: [-1.2, 1.2], y: [-0.8, 0.8], igual: true, ejeX: 'Re', ejeY: 'Im',
      marcasX: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], marcasY: [-0.5, 0, 0.5],
      alt: 'Fasores de los dos brazos y de la salida del MZM'
    });
    var segmento = [[-1, 0], [1, 0]];
    var circulo = [];
    for (var i = 0; i <= 160; i++) circulo.push([0.5 + 0.5 * Math.cos(2 * PI * i / 160), 0.5 * Math.sin(2 * PI * i / 160)]);

    var lA = Graf.lectura(F.lecturas, 'Amplitud |E|');
    var lF = Graf.lectura(F.lecturas, 'Fase de la salida');
    var lP = Graf.lectura(F.lecturas, 'Potencia');

    var estado = { modo: 'pp', v: 0.6 };
    function pintar() {
      var dphi = PI * estado.v, a1, a2;
      if (estado.modo === 'pp') {
        a1 = [0.5 * Math.cos(dphi / 2), 0.5 * Math.sin(dphi / 2)];
        a2 = [0.5 * Math.cos(-dphi / 2), 0.5 * Math.sin(-dphi / 2)];
      } else {
        a1 = [0.5 * Math.cos(dphi), 0.5 * Math.sin(dphi)];
        a2 = [0.5, 0];
      }
      var s = [a1[0] + a2[0], a1[1] + a2[1]];
      var amp = Math.hypot(s[0], s[1]);
      G.curva('lugar', estado.modo === 'pp' ? segmento : circulo, { serie: 'ref', punteada: true, fina: true });
      G.flecha('b1', 0, 0, a1[0], a1[1], { serie: 1, nombre: 'Brazo 1' });
      G.flecha('b2', a1[0], a1[1], s[0], s[1], { serie: 2, nombre: 'Brazo 2' });
      G.flecha('sal', 0, 0, s[0], s[1], { serie: 'tinta', nombre: 'Salida', grosor: 2.5 });
      lA(Graf.num(amp, 3));
      if (amp < 1e-6) lF('— (salida nula)');
      else {
        var f = Math.atan2(s[1], s[0]) * 180 / PI;
        if (f <= -179.95) f = 180;
        lF(Graf.num(f, 1) + '°');
      }
      lP(Graf.num(amp * amp, 3));
    }
    Graf.opciones(F.controles, {
      rotulo: 'Excitación', opciones: [['pp', 'Push-pull'], ['uno', 'Un solo brazo']], valor: 'pp',
      alCambiar: function (m) { estado.modo = m; pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'v', min: -2, max: 2, paso: 0.01, valor: 0.6, formato: fmtV,
      alCambiar: function (v) { estado.v = v; pintar(); }
    });
    pintar();
  }

  figTransferencia();
  figBrazos();
})();
