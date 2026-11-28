/* Navegación, tira de ubicación, índice y render de ecuaciones.
   Scripts clásicos (no módulos) para que el sitio abra con doble clic, sin servidor. */
(function () {
  'use strict';

  var PARTES = [
    { id: 'I', titulo: 'Ubicarse' },
    { id: 'II', titulo: 'Fundamentos' },
    { id: 'III', titulo: 'El modulador' },
    { id: 'IV', titulo: 'El mundo real y el DSP' },
    { id: 'V', titulo: 'Profundizar' },
    { id: 'VI', titulo: 'El panorama' },
    { id: 'VII', titulo: 'A fondo: el control de bias' }
  ];

  var CAPS = [
    { n: 1, parte: 'I', archivo: '01-mapa.html', titulo: 'El mapa',
      bajada: 'Dónde vive el modulador en un enlace coherente, qué tiene antes y después, y por qué le importa a tu chip.',
      foco: ['mod'] },
    { n: 2, parte: 'II', archivo: '02-luz.html', titulo: 'La luz como señal',
      bajada: 'Una portadora de 193 THz y una envolvente compleja: el mismo lenguaje I/Q que ya usás en el DSP.',
      foco: ['laser'] },
    { n: 3, parte: 'II', archivo: '03-interferencia.html', titulo: 'Interferencia',
      bajada: 'Qué pasa al sumar dos haces, y el interferómetro de Mach y Zehnder antes de ponerle voltajes.',
      foco: ['mod'] },
    { n: 4, parte: 'II', archivo: '04-fase.html', titulo: 'De voltaje a fase',
      bajada: 'El efecto electro-óptico, el modulador de fase y el número que lo resume todo: Vπ.',
      foco: ['driver', 'mod'] },
    { n: 5, parte: 'III', archivo: '05-mzm.html', titulo: 'El modulador Mach-Zehnder',
      bajada: 'Interferómetro más electrodos: la función de transferencia, el push-pull y los puntos de bias.',
      foco: ['mod'] },
    { n: 6, parte: 'III', archivo: '06-modular.html', titulo: 'Modular: intensidad o campo',
      bajada: 'El mismo dispositivo, dos usos: en cuadratura para detección directa, en nulo para coherente.',
      foco: ['driver', 'mod'] },
    { n: 7, parte: 'III', archivo: '07-iq.html', titulo: 'El modulador IQ',
      bajada: 'Dos Mach-Zehnder en cuadratura para dibujar cualquier punto del plano complejo, y dos polarizaciones.',
      foco: ['dac', 'driver', 'mod'] },
    { n: 8, parte: 'IV', archivo: '08-real.html', titulo: 'El modulador real',
      bajada: 'Ancho de banda, pérdidas, extinción finita y las plataformas con que se fabrica: niobato, InP, silicio.',
      foco: ['driver', 'mod'] },
    { n: 9, parte: 'IV', archivo: '09-dsp.html', titulo: 'Lo que el DSP hace por el modulador',
      bajada: 'Excursión, predistorsión, pre-énfasis, skew y desbalance IQ: las imperfecciones vistas desde el chip.',
      foco: ['dsptx', 'dac', 'driver', 'mod', 'dsprx'] },
    { n: 10, parte: 'IV', archivo: '10-bias.html', titulo: 'Mantener el bias',
      bajada: 'El punto de trabajo se corre solo. Cómo lo vigila un lazo de control con tonos piloto.',
      foco: ['mod'] },
    { n: 11, parte: 'V', archivo: '11-medir.html', titulo: 'Hoja de datos y medición',
      bajada: 'Cómo leer las especificaciones de un modulador, cómo se miden y qué dice su espectro.',
      foco: ['mod'] },
    { n: 12, parte: 'V', archivo: '12-electrico.html', titulo: 'El lado eléctrico',
      bajada: 'DAC, driver y encapsulado: de dónde salen los volts, qué resolución tienen y cuánto se puede pedir.',
      foco: ['dac', 'driver', 'mod'] },
    { n: 13, parte: 'V', archivo: '13-compensar.html', titulo: 'Compensar a fondo',
      bajada: 'Predistorsión con memoria, cómo se aprenden los coeficientes, y qué puede arreglar el receptor.',
      foco: ['dsptx', 'dac', 'driver', 'mod', 'dsprx'] },
    { n: 14, parte: 'VI', archivo: '14-alternativas.html', titulo: 'Alternativas al Mach-Zehnder',
      bajada: 'Otras formas de modular la luz y otras arquitecturas para generar I y Q, y por qué en coherente igual gana el Mach-Zehnder.',
      foco: ['laser', 'mod'] },
    { n: 15, parte: 'VI', archivo: '15-industria.html', titulo: 'Normas e industria',
      bajada: 'Quién define qué, quién fabrica qué, y cómo leer nombres como 400ZR, HB-CDM o IC-TROSA.',
      foco: ['dsptx', 'dac', 'driver', 'laser', 'mod', 'rx', 'adc', 'dsprx'] },
    { n: 16, parte: 'VI', archivo: '16-frontera.html', titulo: 'Frontera',
      bajada: 'Hacia dónde va todo: película delgada de niobato, 1,6 T y más de 200 GBd.',
      foco: ['dsptx', 'dac', 'driver', 'mod'] },
    { n: 17, parte: 'VII', archivo: '17-abc-problema.html', titulo: 'ABC: qué hay que sostener',
      bajada: 'Los seis puntos de trabajo de un modulador coherente, por qué se corren en cada plataforma y cuánto error tolera cada formato.',
      foco: ['mod'] },
    { n: 18, parte: 'VII', archivo: '18-abc-monitor.html', titulo: 'Lo que ve el fotodiodo monitor',
      bajada: 'El modelo de la planta: la potencia media en función de los tres bias, y por qué a veces el monitor queda ciego.',
      foco: ['mod'] },
    { n: 19, parte: 'VII', archivo: '19-abc-tecnicas.html', titulo: 'Técnicas de detección',
      bajada: 'Dither y detección síncrona, armónicos y batidos, y los métodos sin dither: qué mide cada uno y qué cuesta.',
      foco: ['mod'] },
    { n: 20, parte: 'VII', archivo: '20-abc-lazo.html', titulo: 'El lazo de control',
      bajada: 'De la señal de error al actuador: integrador, ancho de banda, ruido, enganches falsos y secuencia de arranque.',
      foco: ['mod'] },
    { n: 21, parte: 'VII', archivo: '21-abc-modelo.html', titulo: 'Un modelo físico del controlador',
      bajada: 'Cómo armar, bloque por bloque, un modelo para diseñar y probar un control de bias antes de tener el hardware.',
      foco: ['dsptx', 'driver', 'mod'] },
    { n: 22, parte: 'VII', archivo: '22-abc-simulador.html', titulo: 'Simulador de ABC',
      bajada: 'Un modulador IQ con deriva, ruido y tres lazos cerrados, para experimentar con todo lo anterior.',
      foco: ['mod'] },
    { n: 23, parte: 'VII', archivo: '23-abc-portadora.html', titulo: 'Caso práctico: bajar la portadora',
      bajada: 'Por qué cuesta tanto eliminar el pico de portadora residual de un transmisor coherente, y cómo se hace.',
      foco: ['dsptx', 'mod', 'dsprx'] }
  ];

  var CADENA = [
    ['dsptx', 'DSP TX'], ['dac', 'DAC'], ['driver', 'Driver'],
    ['laser', 'Láser', '+'], ['mod', 'Modulador'], ['fibra', 'Fibra'],
    ['rx', 'Receptor'], ['adc', 'ADC'], ['dsprx', 'DSP RX']
  ];

  function crear(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function vistos() {
    try { return JSON.parse(localStorage.getItem('mzm-vistos') || '[]'); } catch (e) { return []; }
  }
  function marcarVisto(n) {
    try {
      var v = vistos();
      if (v.indexOf(n) < 0) { v.push(n); localStorage.setItem('mzm-vistos', JSON.stringify(v)); }
    } catch (e) { /* sin almacenamiento: no pasa nada */ }
  }

  var archivo = (location.pathname.split('/').pop() || 'index.html');
  var actual = null;
  CAPS.forEach(function (c) { if (c.archivo === archivo) actual = c; });

  function barra() {
    var b = crear('header', 'barra');
    var inn = crear('div', 'barra-in');
    var m = crear('a', 'marca');
    m.href = 'index.html';
    m.innerHTML = 'Mach-Zehnder <em>· apuntes para un DSP coherente</em>';
    inn.appendChild(m);
    var nav = crear('nav');
    nav.setAttribute('aria-label', 'Principal');
    [['index.html', 'Índice'], ['01-mapa.html', 'Mapa'], ['glosario.html', 'Glosario'], ['../cdsp/index.html', 'DSP coherente ↗']].forEach(function (l) {
      var a = crear('a', null, l[1]);
      a.href = l[0];
      if (l[0] === archivo) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    if (window.Tema) nav.appendChild(window.Tema.boton());
    inn.appendChild(nav);
    b.appendChild(inn);
    document.body.insertBefore(b, document.body.firstChild);
  }

  function cadena(focos) {
    var d = crear('div', 'cadena');
    d.setAttribute('aria-label', 'Ubicación en la cadena del enlace');
    d.appendChild(crear('span', 'rotulo', 'Estás acá'));
    CADENA.forEach(function (c, i) {
      var s = crear('span', 'b' + (focos.indexOf(c[0]) >= 0 ? ' foco' : ''), c[1]);
      d.appendChild(s);
      if (i < CADENA.length - 1) d.appendChild(crear('span', 'f', c[2] || '→'));
    });
    return d;
  }

  function cabecera() {
    if (!actual) return;
    var main = document.querySelector('main');
    var h1 = main.querySelector('h1');
    var parte = PARTES.filter(function (p) { return p.id === actual.parte; })[0];
    var r = crear('p', 'rotulo', 'Capítulo ' + actual.n + ' · ' + parte.titulo);
    r.style.margin = '0';
    main.insertBefore(r, h1);
    if (!main.querySelector('.bajada')) {
      var b = crear('p', 'bajada', actual.bajada);
      h1.insertAdjacentElement('afterend', b);
    }
    main.querySelector('.bajada').insertAdjacentElement('afterend', cadena(actual.foco));
    document.title = actual.titulo + ' — Mach-Zehnder';
  }

  function pie() {
    if (!actual) return;
    var i = CAPS.indexOf(actual);
    var nav = crear('nav', 'pie-nav');
    nav.setAttribute('aria-label', 'Capítulos');
    function enlace(c, cls, rot) {
      var a = crear('a', cls);
      a.href = c.archivo;
      a.appendChild(crear('span', 'rotulo', rot));
      a.appendChild(crear('span', null, c.titulo));
      return a;
    }
    if (i > 0) nav.appendChild(enlace(CAPS[i - 1], 'ant', '← Anterior'));
    if (i < CAPS.length - 1) nav.appendChild(enlace(CAPS[i + 1], 'sig', 'Siguiente →'));
    else nav.appendChild(enlace({ archivo: 'glosario.html', titulo: 'Glosario y referencias' }, 'sig', 'Siguiente →'));
    document.querySelector('main').appendChild(nav);
  }

  function indice() {
    var cont = document.getElementById('indice');
    if (!cont) return;
    var v = vistos();
    PARTES.forEach(function (p) {
      var sec = crear('section', 'parte');
      sec.appendChild(crear('span', 'rotulo', 'Parte ' + p.id + ' · ' + p.titulo));
      CAPS.filter(function (c) { return c.parte === p.id; }).forEach(function (c) {
        var a = crear('a', 'cap');
        a.href = c.archivo;
        a.appendChild(crear('span', 'cap-n', (c.n < 10 ? '0' : '') + c.n));
        a.appendChild(crear('span', 'cap-t', c.titulo));
        var e = crear('span', 'cap-e' + (v.indexOf(c.n) >= 0 ? ' visto' : ''), v.indexOf(c.n) >= 0 ? 'visto' : '');
        a.appendChild(e);
        a.appendChild(crear('span', 'cap-d', c.bajada));
        sec.appendChild(a);
      });
      cont.appendChild(sec);
    });
  }

  function ecuaciones() {
    if (typeof renderMathInElement !== 'function') return;
    renderMathInElement(document.body, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      macros: {
        '\\Vpi': 'V_{\\pi}',
        '\\e': '\\mathrm{e}',
        '\\j': '\\mathrm{j}',
        '\\Ein': 'E_{\\text{in}}',
        '\\Eout': 'E_{\\text{out}}',
        '\\Pin': 'P_{\\text{in}}',
        '\\Pout': 'P_{\\text{out}}'
      },
      throwOnError: false
    });
  }

  function iniciar() {
    barra();
    cabecera();
    indice();
    pie();
    ecuaciones();
    if (actual) marcarVisto(actual.n);
    document.dispatchEvent(new Event('sitio-listo'));
  }

  window.Sitio = { CAPS: CAPS, PARTES: PARTES };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
