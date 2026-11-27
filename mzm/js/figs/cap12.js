/* cap12.js — Figuras del capítulo 12: «El lado eléctrico: DAC, driver y encapsulado».
   Requiere js/graf.js. Cada figura se arma solo si su <figure> existe en la página.
   Convención de color: transferencia de campo = serie 1, picos de la señal = serie 2;
   en la figura del recorte, 4 / 5 / 6 bits = series 1 / 2 / 3. */
(function () {
  'use strict';

  var PI = Math.PI;

  /* ——— utilidades comunes del capítulo ——— */
  function log10(v) { return Math.log(v) / Math.LN10; }
  function dB(v, dec) {
    if (!isFinite(v)) return v < 0 ? '−∞ dB' : '—';
    return Graf.num(v, dec == null ? 1 : dec) + ' dB';
  }
  function vpi(v) { return Graf.num(v, 2) + ' Vπ'; }
  /* Deslizador de rótulo largo: en pantallas angostas deja que la barra y el valor
     pasen a la línea siguiente en vez de desbordar. */
  function envolver(ctl) { ctl.el.style.flexWrap = 'wrap'; ctl.el.style.rowGap = '4px'; return ctl; }

  /* erfc(z) para z ≥ 0 por la aproximación de Chebyshev de Numerical Recipes (erfcc):
     error relativo < 1,2·10⁻⁷ en todo el eje. Para z < 0 se usa erfc(−z) = 2 − erfc(z). */
  function erfc(z) {
    var a = Math.abs(z), t = 1 / (1 + 0.5 * a);
    var r = t * Math.exp(-a * a - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return z >= 0 ? r : 2 - r;
  }
  function Q(k) { return 0.5 * erfc(k / Math.SQRT2); }
  function phi(k) { return Math.exp(-k * k / 2) / Math.sqrt(2 * PI); }

  /* ——— Figura: presupuesto de excursión, del DAC al electrodo ——— */
  function figPresupuesto() {
    var F = Graf.figura('fig-presupuesto');
    if (!F) return;
    var XM = 1.25, YM = 1.15;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 340, x: [-XM, XM], y: [-YM, YM],
      ejeX: 'u / Vπ (a la frecuencia de interés)', ejeY: 'Campo de salida',
      marcasX: [-1, -0.5, 0, 0.5, 1], marcasY: [-1, -0.5, 0, 0.5, 1],
      rotuloCursor: 'u', fxCursor: vpi,
      alt: 'Transferencia de campo del MZM con bias en el nulo y la excursión que llega al electrodo'
    });
    var est = { dac: 500, g: 16, vpi: 3.0, r: -3 };

    /* referencias de excursión completa (u = ±Vπ) */
    G.vlinea('m1', -1); G.vlinea('p1', 1);
    G.curva('tf', function (x) { return Math.sin(PI * x / 2); },
      { serie: 1, nombre: 'Transferencia de campo (bias en nulo)', fmt: function (v) { return Graf.num(v, 3); } });

    var lV = Graf.lectura(F.lecturas, 'Voltaje en el electrodo');
    var lVpi = Graf.lectura(F.lecturas, 'Vπ a esa frecuencia');
    var lS = Graf.lectura(F.lecturas, 'Excursión pico a pico');
    var lE = Graf.lectura(F.lecturas, 'Campo pico');
    var lG = Graf.lectura(F.lecturas, 'Ganancia para excursión completa (2Vπ)');

    function pintar() {
      var vdac = est.dac / 1000;
      var vel = vdac * Math.pow(10, est.g / 20);           // Vppd en el electrodo
      var vpiEf = est.vpi / Math.pow(10, est.r / 20);     // R < 0 ⇒ Vπ efectivo mayor
      var s = vel / vpiEf, up = s / 2;

      G.banda('exc', -Math.min(up, XM), Math.min(up, XM), { serie: 1 });
      // fuera del área no se marcan los picos (arreglo vacío: así la leyenda no salta)
      var yp = Math.sin(PI * up / 2);
      G.puntos('picos', up <= XM ? [[-up, -yp], [up, yp]] : [], { serie: 2, nombre: 'Picos de la señal', r: 5 });
      if (up > 1) G.texto('sobre', 0, YM, 'sobreexcitado: pasa el pico de la curva', { suave: true, ancla: 'middle', dy: 16 * G.escalaTexto });
      else G.quitar('sobre');

      lV(Graf.num(vel, 2) + ' Vppd');
      lVpi(Graf.num(vpiEf, 2) + ' V');
      lS(vpi(s));
      lE(Graf.num(Math.sin(PI * Math.min(up, 1) / 2), 2));
      lG(dB(20 * log10(2 * vpiEf / vdac), 1));
    }

    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Salida del DAC', min: 200, max: 800, paso: 10, valor: est.dac,
      formato: function (v) { return Graf.num(v, 0) + ' mVppd'; },
      alCambiar: function (v) { est.dac = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Ganancia del driver', min: 6, max: 26, paso: 0.5, valor: est.g,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.g = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Vπ del modulador (baja frecuencia)', min: 1, max: 7, paso: 0.1, valor: est.vpi,
      formato: function (v) { return Graf.num(v, 1) + ' V'; },
      alCambiar: function (v) { est.vpi = v; pintar(); }
    }));
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Respuesta EO a la frecuencia de interés', min: -10, max: 0, paso: 0.5, valor: est.r,
      formato: function (v) { return Graf.num(v, 1) + ' dB'; },
      alCambiar: function (v) { est.r = v; pintar(); }
    }));
    pintar();
  }

  /* ——— Figura: dónde recortar — cuantización contra recorte ——— */
  function figRecorte() {
    var F = Graf.figura('fig-recorte');
    if (!F) return;
    var G = Graf.crear(F.lienzo, {
      ancho: 720, alto: 360, x: [4, 16], y: [10, 45],
      ejeX: 'Nivel de recorte, pico / valor eficaz (dB)', ejeY: 'Señal / (cuantización + recorte) (dB)',
      marcasX: [4, 6, 8, 10, 12, 14, 16], marcasY: [10, 15, 20, 25, 30, 35, 40, 45],
      rotuloCursor: 'Recorte', fxCursor: function (v) { return dB(v, 1); },
      alt: 'Relación señal a ruido de un DAC en función del nivel de recorte, para 4, 5 y 6 bits efectivos'
    });

    /* SNR (dB) de una gaussiana de σ = 1 recortada en ±k y cuantizada con 2^b niveles en [−k, k];
       el argumento es el nivel de recorte en dB, 20·log10(k). */
    function snr(b, kdB) {
      var k = Math.pow(10, kdB / 20), d = 2 * k / Math.pow(2, b);
      var nq = d * d / 12;
      var nc = 2 * ((1 + k * k) * Q(k) - k * phi(k));
      return 10 * log10(1 / (nq + Math.max(0, nc)));
    }
    function optimo(b) {
      var mx = 4, my = -Infinity;
      for (var x = 4; x <= 16 + 1e-9; x += 0.005) { var y = snr(b, x); if (y > my) { my = y; mx = x; } }
      return [mx, my];
    }

    var fmt = function (v) { return dB(v, 1); };
    var BITS = [4, 5, 6], OPT = {};
    BITS.forEach(function (b, i) {
      G.curva('c' + b, function (x) { return snr(b, x); }, { serie: i + 1, nombre: b + ' bits efectivos', fmt: fmt });
      OPT[b] = optimo(b);
    });
    BITS.forEach(function (b, i) { G.punto('o' + b, OPT[b][0], OPT[b][1], { serie: i + 1 }); });

    var lS = Graf.lectura(F.lecturas, 'SNR con 4 / 5 / 6 bits');
    var lR = Graf.lectura(F.lecturas, 'Muestras recortadas');
    var lO = Graf.lectura(F.lecturas, 'Óptimo para 5 bits');
    lO(dB(OPT[5][0], 1) + ' · SNR ' + dB(OPT[5][1], 1));

    /* entero con separador de miles (espacio fino) */
    function miles(n) {
      return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }
    function fmtRecortadas(p) {
      if (p >= 1e-3) return Graf.num(100 * p, p >= 0.1 ? 1 : 2) + ' %';
      var N = 1 / p, m = Math.pow(10, Math.max(0, Math.floor(log10(N)) - 2));
      return '1 en ' + miles(Math.round(N / m) * m);
    }

    function pintar(kdB) {
      G.vlinea('k', kdB);
      lS(BITS.map(function (b) { return Graf.num(snr(b, kdB), 1); }).join(' / ') + ' dB');
      lR(fmtRecortadas(2 * Q(Math.pow(10, kdB / 20))));
    }
    envolver(Graf.deslizador(F.controles, {
      rotulo: 'Nivel de recorte', min: 4, max: 16, paso: 0.1, valor: 9,
      formato: function (v) { return dB(v, 1); }, alCambiar: pintar
    }));
    pintar(9);
  }

  figPresupuesto();
  figRecorte();
})();
