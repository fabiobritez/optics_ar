/* graf.js — mini librería de gráficos SVG para las figuras del sitio.
   Sin dependencias. Los colores salen de css/estilo.css (--s1, --s2, --s3, --ref, --tinta).

   USO BÁSICO
     var F = Graf.figura('fig-id');            // <figure class="fig" id="fig-id"> del HTML (null si no existe)
     var G = Graf.crear(F.lienzo, { x:[-2,2], y:[-1.1,1.1], ejeX:'v / Vπ', ejeY:'Salida' });
     G.curva('campo', function (x) { return Math.sin(x); }, { serie:1, nombre:'Campo' });
     G.punto('bias', 0.5, 0.48, { serie:2 });
     Graf.deslizador(F.controles, { rotulo:'Bias', min:-2, max:2, paso:0.01, valor:0.5,
                                    formato:function (v) { return Graf.num(v) + ' Vπ'; },
                                    alCambiar:function (v) { ... volver a llamar G.curva / G.punto con el mismo id ... } });

   Llamar otra vez a un método con el MISMO id actualiza el elemento (no lo duplica).
   Series: 1, 2, 3 (colores de datos, máx. 3 por gráfico), 'ref' (gris, referencia/ideal), 'tinta'.
*/
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  function svg(tag, at, padre) {
    var e = document.createElementNS(NS, tag);
    if (at) for (var k in at) e.setAttribute(k, at[k]);
    if (padre) padre.appendChild(e);
    return e;
  }
  function html(tag, cls, padre, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    if (padre) padre.appendChild(e);
    return e;
  }

  /* Número con coma decimal y signo menos tipográfico. */
  function num(v, dec) {
    if (!isFinite(v)) return '—';
    if (dec == null) dec = 2;
    var s = v.toFixed(dec);
    if (parseFloat(s) === 0) s = (0).toFixed(dec);
    return s.replace('.', ',').replace('-', '−');
  }
  /* Hasta `max` decimales, sin ceros de relleno. */
  function auto(v, max) {
    if (!isFinite(v)) return '—';
    var s = v.toFixed(max == null ? 3 : max);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (parseFloat(s) === 0) s = '0';
    return s.replace('.', ',').replace('-', '−');
  }
  function marcasLindas(a, b, n) {
    var paso0 = (b - a) / Math.max(1, n);
    var mag = Math.pow(10, Math.floor(Math.log10(paso0)));
    var r = paso0 / mag;
    var paso = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
    var out = [];
    for (var v = Math.ceil(a / paso - 1e-9) * paso; v <= b + paso * 1e-9; v += paso) out.push(+v.toFixed(10));
    return out;
  }
  /* Bessel de primera especie J_n(x), n entero, por la integral de Bessel. */
  function besselJ(n, x) {
    var N = 240, s = 0;
    for (var i = 0; i < N; i++) {
      var t = Math.PI * (i + 0.5) / N;
      s += Math.cos(n * t - x * Math.sin(t));
    }
    return s / N;
  }
  function claseSerie(s, pref) { return pref + (s == null ? 1 : s); }

  function crear(cont, o) {
    var op = {
      ancho: 720, alto: 340, x: [0, 1], y: [0, 1], igual: false, cursor: true,
      ejeX: '', ejeY: '', marcasX: 6, marcasY: 5, fx: null, fy: null,
      grilla: true, cero: true, leyenda: null, mi: 50, md: 14, ma: null, mb: null
    };
    for (var k in o) op[k] = o[k];
    if (op.ma == null) op.ma = op.ejeY ? 26 : 12;
    if (op.mb == null) op.mb = op.ejeX ? 42 : 24;

    var raiz = html('div', 'graf', cont);
    /* En celular, los gráficos apaisados de un solo panel quedarían muy bajos: se les da más alto. */
    (function () {
      var w0 = raiz.getBoundingClientRect().width;
      if (w0 && !op.igual && 10.5 / (12 * w0 / op.ancho) > 1.25 && op.alto < op.ancho * 0.6) {
        op.alto = Math.round(op.ancho * 0.64);
      }
    })();
    var ley = html('div', 'graf-leyenda', raiz);
    ley.style.display = 'none';
    var s = svg('svg', { viewBox: '0 0 ' + op.ancho + ' ' + op.alto, role: 'img' }, raiz);
    if (op.alt) s.setAttribute('aria-label', op.alt);
    var globo = html('div', 'graf-globo', raiz);
    var idClip = 'graf-clip-' + (++crear.cuenta);
    var defs = svg('defs', null, s);
    var clipRect = svg('rect', null, svg('clipPath', { id: idClip }, defs));
    var gGrilla = svg('g', { 'class': 'grilla' }, s);
    var gEjes = svg('g', { 'class': 'ejes' }, s);
    var gDatos = svg('g', { 'clip-path': 'url(#' + idClip + ')' }, s);
    var gAnot = svg('g', null, s);
    var gCursor = svg('g', { 'pointer-events': 'none' }, s);

    /* En pantallas angostas el viewBox se achica y el texto quedaría ilegible:
       se agranda la letra (en unidades del viewBox) y los márgenes en proporción.
       Se calcula una sola vez, al crear, para que lo que se dibuje después use la misma escala. */
    var fk = 1;
    (function () {
      var w = s.getBoundingClientRect().width;
      if (!w) return;
      fk = Math.max(1, Math.min(1.9, 10.5 / (12 * w / op.ancho)));
      fk = Math.round(fk * 20) / 20;
      if (fk > 1) {
        s.style.setProperty('--fk', fk);
        op.mi = op.mi * (1 + (fk - 1) * 0.8); op.mb = op.mb * fk; op.ma = op.ma * fk;
      }
    })();
    function ralear(marcas, fmt, pxPorMarca) {
      // si los rótulos no entran, deja una marca de cada dos (conservando el 0 si está)
      if (marcas.length < 3) return marcas;
      var largo = 0;
      marcas.forEach(function (v) { largo = Math.max(largo, String(fmt(v)).length); });
      if (largo * 7.6 * fk + 12 <= pxPorMarca) return marcas;
      var i0 = marcas.indexOf(0), par = i0 >= 0 ? i0 % 2 : 0;
      return marcas.filter(function (_, i) { return i % 2 === par; });
    }

    var px0, px1, py0, py1, xa, xb, ya, yb;
    function calcular() {
      px0 = op.mi; px1 = op.ancho - op.md; py0 = op.ma; py1 = op.alto - op.mb;
      xa = op.x[0]; xb = op.x[1]; ya = op.y[0]; yb = op.y[1];
      if (op.igual) {
        var W = px1 - px0, H = py1 - py0, dx = xb - xa, dy = yb - ya;
        if (W / dx > H / dy) { var dx2 = W * dy / H, cx = (xa + xb) / 2; xa = cx - dx2 / 2; xb = cx + dx2 / 2; }
        else { var dy2 = H * dx / W, cy = (ya + yb) / 2; ya = cy - dy2 / 2; yb = cy + dy2 / 2; }
      }
      clipRect.setAttribute('x', px0); clipRect.setAttribute('y', py0 - 3);
      clipRect.setAttribute('width', px1 - px0); clipRect.setAttribute('height', py1 - py0 + 6);
    }
    function X(v) { return px0 + (v - xa) / (xb - xa) * (px1 - px0); }
    function Y(v) { return py1 - (v - ya) / (yb - ya) * (py1 - py0); }
    function Xinv(p) { return xa + (p - px0) / (px1 - px0) * (xb - xa); }
    function Yinv(p) { return ya + (py1 - p) / (py1 - py0) * (yb - ya); }
    function r1(v) { return Math.round(v * 10) / 10; }

    function dibujarEjes() {
      gGrilla.textContent = ''; gEjes.textContent = '';
      var mx = Array.isArray(op.marcasX) ? op.marcasX : marcasLindas(xa, xb, op.marcasX);
      var my = Array.isArray(op.marcasY) ? op.marcasY : marcasLindas(ya, yb, op.marcasY);
      var fx = op.fx || auto, fy = op.fy || auto;
      if (fk > 1 && mx.length > 1) {
        mx = mx.filter(function (v) { return v >= xa - 1e-9 && v <= xb + 1e-9; });
        if (mx.length > 1) mx = ralear(mx, fx, Math.abs(X(mx[1]) - X(mx[0])));
      }
      if (fk > 1 && my.length > 1) {
        my = my.filter(function (v) { return v >= ya - 1e-9 && v <= yb + 1e-9; });
        if (my.length > 1 && Math.abs(Y(my[1]) - Y(my[0])) < 15 * fk) {
          var j0 = my.indexOf(0), pj = j0 >= 0 ? j0 % 2 : 0;
          my = my.filter(function (_, i) { return i % 2 === pj; });
        }
      }
      mx.forEach(function (v) {
        if (v < xa - 1e-9 || v > xb + 1e-9) return;
        if (op.grilla) svg('line', { x1: r1(X(v)), x2: r1(X(v)), y1: py0, y2: py1 }, gGrilla);
        var t = svg('text', { x: r1(X(v)), y: py1 + 16 * fk, 'text-anchor': 'middle' }, gEjes);
        t.textContent = fx(v);
      });
      my.forEach(function (v) {
        if (v < ya - 1e-9 || v > yb + 1e-9) return;
        if (op.grilla) svg('line', { x1: px0, x2: px1, y1: r1(Y(v)), y2: r1(Y(v)) }, gGrilla);
        var t = svg('text', { x: px0 - 8, y: r1(Y(v)) + 4 * fk, 'text-anchor': 'end' }, gEjes);
        t.textContent = fy(v);
      });
      if (op.cero) {
        if (ya <= 0 && yb >= 0) svg('line', { 'class': 'cero', x1: px0, x2: px1, y1: r1(Y(0)), y2: r1(Y(0)) }, gEjes);
        if (xa <= 0 && xb >= 0) svg('line', { 'class': 'cero', x1: r1(X(0)), x2: r1(X(0)), y1: py0, y2: py1 }, gEjes);
      }
      if (!(op.cero && ya <= 0 && yb >= 0)) svg('line', { x1: px0, x2: px1, y1: py1, y2: py1 }, gEjes);
      if (op.ejeX) {
        var tx = svg('text', { 'class': 'titulo-eje', x: (px0 + px1) / 2, y: op.alto - 6 * fk, 'text-anchor': 'middle' }, gEjes);
        tx.textContent = op.ejeX;
      }
      if (op.ejeY) {
        var ty = svg('text', { 'class': 'titulo-eje', x: 4, y: 12 * fk }, gEjes);
        ty.textContent = op.ejeY;
      }
    }

    var els = {}, orden = [];
    function poner(id, tipo, capa, def) {
      var e = els[id];
      if (!e || e.tipo !== tipo) {
        if (e) e.nodo.remove();
        e = els[id] = { id: id, tipo: tipo, nodo: svg('g', null, capa) };
        if (orden.indexOf(id) < 0) orden.push(id);
      }
      e.def = def;
      DIB[tipo](e);
      leyenda();
      return api;
    }

    function muestrear(def) {
      if (typeof def.f !== 'function') return def.f;
      var a = def.op.desde != null ? def.op.desde : xa, b = def.op.hasta != null ? def.op.hasta : xb;
      var n = def.op.n || 360, pts = [];
      for (var i = 0; i <= n; i++) { var x = a + (b - a) * i / n; pts.push([x, def.f(x)]); }
      return pts;
    }
    function trazo(pts) {
      var d = '', abierto = false;
      for (var i = 0; i < pts.length; i++) {
        var y = pts[i][1];
        if (!isFinite(y) || !isFinite(pts[i][0])) { abierto = false; continue; }
        var py = Math.max(-5000, Math.min(5000, Y(y)));
        d += (abierto ? 'L' : 'M') + r1(X(pts[i][0])) + ' ' + r1(py);
        abierto = true;
      }
      return d;
    }

    var DIB = {
      curva: function (e) {
        var op2 = e.def.op, pts = muestrear(e.def);
        e.pts = pts;
        if (!e.path) e.path = svg('path', null, e.nodo);
        e.path.setAttribute('class', 'curva ' + claseSerie(op2.serie, 's') + (op2.punteada ? ' punteada' : '') + (op2.fina ? ' fina' : ''));
        if (op2.grosor) e.path.style.strokeWidth = op2.grosor;
        e.path.setAttribute('d', trazo(pts));
        if (op2.relleno) {
          if (!e.area) e.area = svg('path', null, e.nodo);
          var base = Math.max(ya, Math.min(yb, 0));
          var fin = pts.filter(function (p) { return isFinite(p[1]); });
          e.area.setAttribute('class', 'lavado ' + claseSerie(op2.serie, 'r'));
          e.area.setAttribute('d', fin.length ? trazo(fin) + 'L' + r1(X(fin[fin.length - 1][0])) + ' ' + r1(Y(base)) + 'L' + r1(X(fin[0][0])) + ' ' + r1(Y(base)) + 'Z' : '');
        }
      },
      puntos: function (e) {
        var op2 = e.def.op, arr = e.def.arr, hijos = e.nodo.childNodes;
        while (hijos.length > arr.length) e.nodo.removeChild(e.nodo.lastChild);
        while (hijos.length < arr.length) svg('circle', null, e.nodo);
        for (var i = 0; i < arr.length; i++) {
          var c = hijos[i];
          c.setAttribute('cx', r1(X(arr[i][0]))); c.setAttribute('cy', r1(Y(arr[i][1])));
          c.setAttribute('r', op2.r || 4);
          c.setAttribute('class', claseSerie(op2.serie, 'r') + (op2.sinAnillo ? '' : ' marca-pt'));
          if (op2.opacidad != null) c.setAttribute('opacity', op2.opacidad);
        }
      },
      punto: function (e) {
        var d = e.def, op2 = d.op;
        if (!e.c) e.c = svg('circle', null, e.nodo);
        e.c.setAttribute('cx', r1(X(d.x))); e.c.setAttribute('cy', r1(Y(d.y)));
        e.c.setAttribute('r', op2.r || 5);
        e.c.setAttribute('class', claseSerie(op2.serie, 'r') + ' marca-pt');
        if (op2.etiqueta != null) {
          if (!e.t) e.t = svg('text', { 'class': 'anot' }, e.nodo);
          e.t.setAttribute('x', r1(X(d.x)) + (op2.dx != null ? op2.dx : 9));
          e.t.setAttribute('y', r1(Y(d.y)) + (op2.dy != null ? op2.dy : -8));
          e.t.setAttribute('text-anchor', op2.ancla || 'start');
          e.t.textContent = op2.etiqueta;
        }
      },
      flecha: function (e) {
        var d = e.def, op2 = d.op;
        if (!e.l) { e.l = svg('line', null, e.nodo); e.p = svg('polygon', null, e.nodo); }
        var x0 = X(d.x0), y0 = Y(d.y0), x1 = X(d.x1), y1 = Y(d.y1);
        var L = Math.hypot(x1 - x0, y1 - y0), ux = L ? (x1 - x0) / L : 1, uy = L ? (y1 - y0) / L : 0;
        var hl = Math.min(10, L), hw = 3.8;
        var bx = x1 - ux * hl, by = y1 - uy * hl;
        e.l.setAttribute('class', 'curva ' + claseSerie(op2.serie, 's') + (op2.punteada ? ' punteada' : ''));
        if (op2.grosor) e.l.style.strokeWidth = op2.grosor;
        e.l.setAttribute('x1', r1(x0)); e.l.setAttribute('y1', r1(y0));
        e.l.setAttribute('x2', r1(L > hl ? bx : x1)); e.l.setAttribute('y2', r1(L > hl ? by : y1));
        e.p.setAttribute('class', claseSerie(op2.serie, 'r'));
        e.p.setAttribute('points', L < 2 ? '' : [r1(x1) + ',' + r1(y1), r1(bx - uy * hw) + ',' + r1(by + ux * hw), r1(bx + uy * hw) + ',' + r1(by - ux * hw)].join(' '));
      },
      segmento: function (e) {
        var d = e.def, op2 = d.op;
        if (!e.l) e.l = svg('line', null, e.nodo);
        e.l.setAttribute('class', 'curva ' + claseSerie(op2.serie == null ? 'ref' : op2.serie, 's') + (op2.punteada ? ' punteada' : '') + (op2.fina === false ? '' : ' fina'));
        if (op2.grosor) e.l.style.strokeWidth = op2.grosor;
        e.l.setAttribute('x1', r1(X(d.x0))); e.l.setAttribute('y1', r1(Y(d.y0)));
        e.l.setAttribute('x2', r1(X(d.x1))); e.l.setAttribute('y2', r1(Y(d.y1)));
      },
      banda: function (e) {
        var d = e.def;
        if (!e.r) e.r = svg('rect', null, e.nodo);
        var a = X(Math.min(d.x0, d.x1)), b = X(Math.max(d.x0, d.x1));
        e.r.setAttribute('class', 'lavado ' + claseSerie(d.op.serie, 'r'));
        e.r.setAttribute('x', r1(a)); e.r.setAttribute('width', Math.max(0, r1(b - a)));
        e.r.setAttribute('y', py0); e.r.setAttribute('height', py1 - py0);
      },
      texto: function (e) {
        var d = e.def, op2 = d.op;
        if (!e.t) e.t = svg('text', null, e.nodo);
        e.t.setAttribute('class', 'anot' + (op2.suave ? ' suave' : ''));
        e.t.setAttribute('x', r1(X(d.x)) + (op2.dx || 0)); e.t.setAttribute('y', r1(Y(d.y)) + (op2.dy || 0));
        e.t.setAttribute('text-anchor', op2.ancla || 'start');
        e.t.textContent = d.s;
      },
      barras: function (e) {
        var d = e.def, op2 = d.op, arr = d.arr;
        e.nodo.textContent = '';
        var sep = arr.length > 1 ? Math.abs(X(arr[1][0]) - X(arr[0][0])) : 60;
        var w = Math.min(24, op2.anchoPx || sep * 0.55);
        var base = op2.base != null ? op2.base : Math.max(ya, Math.min(yb, 0));
        arr.forEach(function (b) {
          var cx = X(b[0]), yv = Y(Math.max(ya, Math.min(yb, b[1]))), y0 = Y(base);
          var h = Math.abs(y0 - yv), r = Math.min(4, w / 2, h), arriba = yv < y0, sg = arriba ? -1 : 1;
          if (h < 0.5) return;
          var x0 = cx - w / 2, x1 = cx + w / 2;
          var p = 'M' + r1(x0) + ' ' + r1(y0) + 'V' + r1(yv - sg * r) + 'Q' + r1(x0) + ' ' + r1(yv) + ' ' + r1(x0 + r) + ' ' + r1(yv) +
            'H' + r1(x1 - r) + 'Q' + r1(x1) + ' ' + r1(yv) + ' ' + r1(x1) + ' ' + r1(yv - sg * r) + 'V' + r1(y0) + 'Z';
          svg('path', { d: p, 'class': claseSerie(op2.serie, 'r') }, e.nodo);
        });
      }
    };

    function leyenda() {
      var vistos = {}, items = [];
      orden.forEach(function (id) {
        var e = els[id];
        if (!e || !e.def.op || !e.def.op.nombre || vistos[e.def.op.nombre]) return;
        vistos[e.def.op.nombre] = 1;
        items.push([e.def.op.nombre, e.def.op.serie == null ? 1 : e.def.op.serie, e.tipo === 'puntos' || e.tipo === 'punto' || e.tipo === 'barras']);
      });
      var firma = JSON.stringify(items);
      if (firma === leyenda.firma) return;
      leyenda.firma = firma;
      ley.textContent = '';
      var mostrar = op.leyenda === true || (op.leyenda !== false && items.length >= 2);
      ley.style.display = mostrar ? '' : 'none';
      if (!mostrar) return;
      items.forEach(function (it) {
        var sp = html('span', null, ley);
        html('i', (it[2] ? 'pt ' : '') + 'k' + it[1], sp);
        sp.appendChild(document.createTextNode(it[0]));
      });
    }

    /* ——— capa de exploración: mira vertical + globo con los valores ——— */
    var mira = svg('line', { 'class': 'mira', y1: 0, y2: 0, visibility: 'hidden' }, gCursor);
    var gPts = svg('g', null, gCursor);
    function valorEn(e, x) {
      var d = e.def;
      if (typeof d.f === 'function') {
        if (d.op.desde != null && x < d.op.desde) return NaN;
        if (d.op.hasta != null && x > d.op.hasta) return NaN;
        return d.f(x);
      }
      var p = e.pts;
      if (!p || p.length < 2) return NaN;
      for (var i = 1; i < p.length; i++) {
        if (p[i][0] < p[i - 1][0]) return NaN; // no es función de x
        if (x >= p[i - 1][0] && x <= p[i][0]) {
          var t = (x - p[i - 1][0]) / ((p[i][0] - p[i - 1][0]) || 1);
          return p[i - 1][1] + t * (p[i][1] - p[i - 1][1]);
        }
      }
      return NaN;
    }
    function ocultarCursor() { mira.setAttribute('visibility', 'hidden'); gPts.textContent = ''; globo.style.display = 'none'; }
    function mover(ev) {
      if (!op.cursor) return;
      var caja = s.getBoundingClientRect(), k = op.ancho / caja.width;
      var mx = (ev.clientX - caja.left) * k, my = (ev.clientY - caja.top) * k;
      if (mx < px0 || mx > px1 || my < py0 - 6 || my > py1 + 6) { ocultarCursor(); return; }
      var x = Xinv(mx), filas = [], cx = mx;
      gPts.textContent = '';
      var curvas = orden.map(function (id) { return els[id]; }).filter(function (e) { return e && e.tipo === 'curva' && e.def.op.nombre && !e.def.op.sinCursor; });
      if (curvas.length) {
        curvas.forEach(function (e) {
          var y = valorEn(e, x);
          if (!isFinite(y)) return;
          var f = e.def.op.fmt || op.fy || auto;
          filas.push('<span class="k k' + (e.def.op.serie == null ? 1 : e.def.op.serie) + '"></span>' + e.def.op.nombre + ' <b>' + f(y) + '</b>');
          if (y >= ya && y <= yb) svg('circle', { cx: r1(mx), cy: r1(Y(y)), r: 4, 'class': claseSerie(e.def.op.serie, 'r') + ' marca-pt' }, gPts);
        });
        if (!filas.length) { ocultarCursor(); return; }
        mira.setAttribute('x1', r1(mx)); mira.setAttribute('x2', r1(mx));
        mira.setAttribute('y1', py0); mira.setAttribute('y2', py1);
        mira.setAttribute('visibility', 'visible');
        filas.unshift('<span class="x">' + (op.rotuloCursor || op.ejeX || 'x') + ' = ' + (op.fxCursor || op.fx || auto)(x) + '</span>');
      } else {
        // sin curvas: buscar el punto más cercano que tenga info()
        var mejor = null, dm = 16;
        orden.forEach(function (id) {
          var e = els[id];
          if (!e || e.tipo !== 'puntos' || !e.def.op.info) return;
          e.def.arr.forEach(function (p, i) {
            var d = Math.hypot(X(p[0]) - mx, Y(p[1]) - my);
            if (d < dm) { dm = d; mejor = { e: e, p: p, i: i }; }
          });
        });
        mira.setAttribute('visibility', 'hidden');
        if (!mejor) { ocultarCursor(); return; }
        cx = X(mejor.p[0]);
        svg('circle', { cx: r1(cx), cy: r1(Y(mejor.p[1])), r: (mejor.e.def.op.r || 4) + 2.5, fill: 'none', 'class': 'stinta', 'stroke-width': 1.5 }, gPts);
        filas.push(mejor.e.def.op.info(mejor.p, mejor.i));
      }
      globo.innerHTML = filas.join('<br>');
      globo.style.display = 'block';
      var gw = globo.offsetWidth, cssx = cx / k, izq = cssx + 14;
      if (izq + gw > caja.width - 4) izq = cssx - gw - 14;
      globo.style.left = Math.max(0, izq) + 'px';
      globo.style.top = Math.max(0, (ev.clientY - caja.top) - 14 + s.offsetTop) + 'px';
    }
    s.addEventListener('pointermove', mover);
    s.addEventListener('pointerdown', mover);
    s.addEventListener('pointerleave', ocultarCursor);

    var api = {
      svg: s, raiz: raiz, op: op, X: X, Y: Y, Xinv: Xinv, Yinv: Yinv, escalaTexto: fk,
      /* Curva: f es una función y = f(x), o un arreglo de pares [x, y] (sirve para curvas paramétricas).
         op: serie, nombre (entra en leyenda y globo), punteada, fina, grosor, relleno, desde, hasta, n, fmt, sinCursor */
      curva: function (id, f, op2) { return poner(id, 'curva', gDatos, { f: f, op: op2 || {} }); },
      /* Nube de puntos: arr = [[x,y],...]. op: serie, nombre, r, opacidad, sinAnillo, info(p,i) → texto del globo */
      puntos: function (id, arr, op2) { return poner(id, 'puntos', gDatos, { arr: arr, op: op2 || {} }); },
      /* Un marcador. op: serie, r, etiqueta, dx, dy, ancla */
      punto: function (id, x, y, op2) { return poner(id, 'punto', gAnot, { x: x, y: y, op: op2 || {} }); },
      /* Flecha (fasor) de (x0,y0) a (x1,y1). op: serie, nombre, punteada, grosor */
      flecha: function (id, x0, y0, x1, y1, op2) { return poner(id, 'flecha', gDatos, { x0: x0, y0: y0, x1: x1, y1: y1, op: op2 || {} }); },
      /* Segmento fino (por defecto gris de referencia). op: serie, punteada, fina:false, grosor */
      segmento: function (id, x0, y0, x1, y1, op2) { return poner(id, 'segmento', gDatos, { x0: x0, y0: y0, x1: x1, y1: y1, op: op2 || {} }); },
      vlinea: function (id, x, op2) { return poner(id, 'segmento', gDatos, { x0: x, y0: ya, x1: x, y1: yb, op: op2 || { punteada: true } }); },
      hlinea: function (id, y, op2) { return poner(id, 'segmento', gDatos, { x0: xa, y0: y, x1: xb, y1: y, op: op2 || { punteada: true } }); },
      /* Franja vertical lavada entre x0 y x1. op: serie */
      banda: function (id, x0, x1, op2) { return poner(id, 'banda', gDatos, { x0: x0, x1: x1, op: op2 || {} }); },
      /* Texto en coordenadas de datos. op: ancla ('start'|'middle'|'end'), dx, dy (px), suave */
      texto: function (id, x, y, str, op2) { return poner(id, 'texto', gAnot, { x: x, y: y, s: str, op: op2 || {} }); },
      /* Barras finas desde 0: arr = [[x,y],...]. op: serie, nombre, anchoPx, base */
      barras: function (id, arr, op2) { return poner(id, 'barras', gDatos, { arr: arr, op: op2 || {} }); },
      quitar: function (id) {
        if (els[id]) { els[id].nodo.remove(); delete els[id]; orden.splice(orden.indexOf(id), 1); leyenda(); }
        return api;
      },
      /* Cambiar dominios (y/o cualquier opción) y redibujar todo. */
      escala: function (nuevo) {
        for (var k2 in nuevo) op[k2] = nuevo[k2];
        calcular(); dibujarEjes();
        orden.forEach(function (id) { if (els[id]) DIB[els[id].tipo](els[id]); });
        return api;
      }
    };
    calcular(); dibujarEjes();
    return api;
  }
  crear.cuenta = 0;

  /* ——— Figura: arma controles / lienzo / lecturas dentro de un <figure class="fig" id="…"> ——— */
  function figura(id) {
    var f = document.getElementById(id);
    if (!f) return null;
    var cuerpo = f.querySelector('.fig-cuerpo');
    if (!cuerpo) { cuerpo = html('div', 'fig-cuerpo'); f.insertBefore(cuerpo, f.firstChild); }
    cuerpo.textContent = '';
    var F = {
      raiz: f,
      controles: html('div', 'fig-controles', cuerpo),
      lienzo: html('div', 'fig-lienzo', cuerpo),
      lecturas: html('div', 'fig-lecturas', cuerpo),
      /* Divide el lienzo en n paneles lado a lado (se apilan en celular). titulos opcional. */
      paneles: function (n, titulos) {
        F.lienzo.classList.add('fig-paneles');
        F.lienzo.style.setProperty('--n', n);
        var out = [];
        for (var i = 0; i < n; i++) {
          var d = html('div', null, F.lienzo);
          if (titulos && titulos[i]) html('div', 'fig-panel-titulo', d, titulos[i]);
          out.push(d);
        }
        return out;
      }
    };
    return F;
  }

  /* ——— Controles ——— */
  function deslizador(cont, o) {
    var lab = html('label', 'ctl', cont);
    html('span', 'ctl-rotulo', lab, o.rotulo);
    var inp = html('input', null, lab);
    inp.type = 'range'; inp.min = o.min; inp.max = o.max; inp.step = o.paso || 'any'; inp.value = o.valor;
    var out = html('output', null, lab);
    var f = o.formato || function (v) { return num(v); };
    function pintar() { out.textContent = f(parseFloat(inp.value)); }
    inp.addEventListener('input', function () { pintar(); if (o.alCambiar) o.alCambiar(parseFloat(inp.value)); });
    pintar();
    return {
      el: lab, input: inp,
      get valor() { return parseFloat(inp.value); },
      set valor(v) { inp.value = v; pintar(); }
    };
  }
  function opciones(cont, o) {
    var lab = html('span', 'ctl', cont);
    if (o.rotulo) html('span', 'ctl-rotulo', lab, o.rotulo);
    var grupo = html('span', 'opciones', lab);
    grupo.setAttribute('role', 'group');
    var estado = { valor: o.valor }, botones = [];
    o.opciones.forEach(function (par) {
      var b = html('button', null, grupo, par[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', par[0] === estado.valor ? 'true' : 'false');
      b.addEventListener('click', function () { fijar(par[0]); if (o.alCambiar) o.alCambiar(par[0]); });
      botones.push([par[0], b]);
    });
    function fijar(v) {
      estado.valor = v;
      botones.forEach(function (p) { p[1].setAttribute('aria-pressed', p[0] === v ? 'true' : 'false'); });
    }
    return { el: lab, get valor() { return estado.valor; }, set valor(v) { fijar(v); } };
  }
  function casilla(cont, o) {
    var lab = html('label', 'ctl casilla', cont);
    var inp = html('input', null, lab);
    inp.type = 'checkbox'; inp.checked = !!o.valor;
    html('span', 'ctl-rotulo', lab, o.rotulo);
    inp.addEventListener('change', function () { if (o.alCambiar) o.alCambiar(inp.checked); });
    return { el: lab, get valor() { return inp.checked; }, set valor(v) { inp.checked = !!v; } };
  }
  /* Lectura numérica: devuelve una función para actualizar el texto. */
  function lectura(cont, rotulo) {
    var d = html('div', 'lectura', cont);
    html('span', 'rotulo', d, rotulo);
    var out = html('output', null, d, '—');
    /* Los superíndices Unicode (10⁻³) no están en la serif de las lecturas: se pasan a <sup>. */
    var SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−', '⁺': '+' };
    return function (txt) {
      txt = String(txt);
      if (!/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/.test(txt)) { out.textContent = txt; return; }
      out.textContent = '';
      txt.split(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+)/).forEach(function (parte, i) {
        if (!parte) return;
        if (i % 2) { var e = document.createElement('sup'); e.textContent = parte.replace(/./g, function (c) { return SUP[c] || c; }); out.appendChild(e); }
        else out.appendChild(document.createTextNode(parte));
      });
    };
  }

  window.Graf = {
    crear: crear, figura: figura, deslizador: deslizador, opciones: opciones, casilla: casilla, lectura: lectura,
    num: num, auto: auto, besselJ: besselJ, svg: svg, html: html
  };
})();
