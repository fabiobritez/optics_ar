/* cap04.js — Figuras del capítulo 4, «De voltaje a fase».
   Requiere js/graf.js. */
(function () {
  'use strict';

  /* Lectura cuyo rótulo conserva minúsculas en letras griegas y unidades (el CSS pasa
     .rotulo a mayúsculas, y «φ» → «Φ», «Vπ» → «VΠ», «dB» → «DB» cambiarían el sentido). */
  function lectura(cont, rot) {
    var fn = Graf.lectura(cont, '');
    var sp = cont.lastChild.querySelector('.rotulo');
    rot.split(/([\u0370-\u03ff]+|dB|cos|sin)/).forEach(function (t, i) {
      if (!t) return;
      if (i % 2) Graf.html('span', null, sp, t).style.textTransform = 'none';
      else sp.appendChild(document.createTextNode(t));
    });
    return fn;
  }

  /* Producto VπL de cada plataforma, en V·cm: [id, nombre, VπL].
     Valores representativos (ver cap. 8 y referencias); se ajustan acá. */
  var PLATAFORMAS = [
    ['ln', 'LiNbO₃ clásico', 10],
    ['tfln', 'LiNbO₃ película delgada', 2.3],
    ['si', 'Silicio', 2.5],
    ['inp', 'InP', 0.8]
  ];
  var PLATAFORMA_INICIAL = 'tfln'; // con L = 10 mm da Vπ = 2,3 V, dentro de la escala

  function circulo(cx, cy, r) {
    var pts = [];
    for (var i = 0; i <= 120; i++) pts.push([cx + r * Math.cos(i * Math.PI / 60), cy + r * Math.sin(i * Math.PI / 60)]);
    return pts;
  }

  /* ——— Figura: modulador de fase ——— */
  function figFase() {
    var F = Graf.figura('fig-fase');
    if (!F) return;
    var P = F.paneles(2, ['Fasor a la salida', 'Campo en el tiempo']);

    var A = Graf.crear(P[0], {
      ancho: 360, alto: 300, x: [-1.2, 1.2], y: [-1.2, 1.2], igual: true, cursor: false,
      ejeX: 'I', ejeY: 'Q', marcasX: [-1, -0.5, 0, 0.5, 1], marcasY: [-1, -0.5, 0, 0.5, 1]
    });
    A.curva('unidad', circulo(0, 0, 1), { serie: 'ref', punteada: true, fina: true });
    A.flecha('sin', 0, 0, 1, 0, { serie: 'ref', punteada: true, nombre: 'Sin voltaje' });

    var T = Graf.crear(P[1], {
      ancho: 360, alto: 300, x: [0, 3], y: [-1.2, 1.2], marcasX: [0, 1, 2, 3], marcasY: [-1, -0.5, 0, 0.5, 1],
      ejeX: 'Tiempo (períodos ópticos)', ejeY: 'Campo', rotuloCursor: 't',
      fxCursor: function (v) { return Graf.num(v, 2) + ' períodos'; },
      fy: function (v) { return Graf.auto(v, 2); }
    });
    T.curva('sin', function (t) { return Math.cos(2 * Math.PI * t); }, { serie: 'ref', punteada: true, nombre: 'Sin voltaje', n: 600 });

    var lF = lectura(F.lecturas, 'Desfase Δφ');
    var lP = lectura(F.lecturas, 'Potencia de salida');

    function pintar(v) {
      var ph = Math.PI * v; // φ = π·V/Vπ, con v = V/Vπ
      A.flecha('con', 0, 0, Math.cos(ph), Math.sin(ph), { serie: 1, nombre: 'Con voltaje' });
      T.curva('con', function (t) { return Math.cos(2 * Math.PI * t + ph); }, { serie: 1, nombre: 'Con voltaje', n: 600 });
      lF(Graf.num(180 * v, 0) + '° · ' + Graf.num(v, 2) + 'π rad');
      lP('1,00 (no cambia)');
    }

    Graf.deslizador(F.controles, {
      rotulo: 'Voltaje V', min: -2, max: 2, paso: 0.01, valor: 0.5,
      formato: function (v) { return Graf.num(v, 2) + ' Vπ'; },
      alCambiar: pintar
    });
    pintar(0.5);
  }

  /* ——— Figura: compromiso Vπ–longitud ——— */
  function figVpiL() {
    var F = Graf.figura('fig-vpil');
    if (!F) return;
    var VMAX = 10;

    var G = Graf.crear(F.lienzo, {
      x: [0, 40], y: [0, VMAX], marcasX: [0, 5, 10, 15, 20, 25, 30, 35, 40], marcasY: [0, 2, 4, 6, 8, 10],
      ejeX: 'Longitud del electrodo (mm)', ejeY: 'Vπ (V)', rotuloCursor: 'L',
      fxCursor: function (v) { return Graf.num(v, 1) + ' mm'; }
    });

    var lV = lectura(F.lecturas, 'Vπ');
    var l2 = lectura(F.lecturas, 'Excursión para campo completo (2Vπ)');

    var inicial = PLATAFORMAS.filter(function (p) { return p[0] === PLATAFORMA_INICIAL; })[0] || PLATAFORMAS[0];
    var est = { vpil: inicial[2], L: 10 };

    function vpi(L) { return 10 * est.vpil / L; } // Vπ[V] = 10·VπL[V·cm] / L[mm]

    function pintar() {
      var v = vpi(est.L);
      G.curva('vpi', vpi, { serie: 1, nombre: 'Vπ = VπL / L', desde: 0.5, n: 800, fmt: function (y) { return Graf.num(y, 2) + ' V'; } });
      G.vlinea('vL', est.L);
      if (v <= VMAX) { G.punto('pL', est.L, v, { serie: 1 }); G.quitar('fuera'); }
      else {
        G.quitar('pL');
        // La curva corta el borde superior a la derecha de L: el aviso va a la izquierda
        // de la línea, o abajo a la derecha si no hay lugar.
        var izq = est.L >= 12;
        G.texto('fuera', est.L, izq ? VMAX : 0, 'Vπ fuera de escala', { suave: true, dy: izq ? 14 : -8, dx: izq ? -6 : 6, ancla: izq ? 'end' : 'start' });
      }
      lV(Graf.num(v, 2) + ' V');
      l2(Graf.num(2 * v, 2) + ' V');
    }

    /* Si el VπL elegido a mano coincide con una plataforma, se marca esa opción; si no, ninguna. */
    function plataformaDe(x) {
      var p = PLATAFORMAS.filter(function (q) { return Math.abs(q[2] - x) < 1e-6; })[0];
      return p ? p[0] : null;
    }

    var opc = Graf.opciones(F.controles, {
      rotulo: 'Plataforma', valor: inicial[0],
      opciones: PLATAFORMAS.map(function (p) { return [p[0], p[1]]; }),
      alCambiar: function (id) {
        var p = PLATAFORMAS.filter(function (q) { return q[0] === id; })[0];
        est.vpil = p[2];
        desVpiL.valor = p[2];
        pintar();
      }
    });
    var desVpiL = Graf.deslizador(F.controles, {
      rotulo: 'VπL', min: 0.3, max: 15, paso: 0.1, valor: est.vpil,
      formato: function (v) { return Graf.num(v, 1) + ' V·cm'; },
      alCambiar: function (v) { est.vpil = v; opc.valor = plataformaDe(v); pintar(); }
    });
    Graf.deslizador(F.controles, {
      rotulo: 'Longitud L', min: 1, max: 40, paso: 0.5, valor: est.L,
      formato: function (v) { return Graf.num(v, 1) + ' mm'; },
      alCambiar: function (v) { est.L = v; pintar(); }
    });
    pintar();
  }

  figFase();
  figVpiL();
})();
