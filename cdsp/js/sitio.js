/* Navegación, tira de ubicación, índice y render de ecuaciones.
   Scripts clásicos (no módulos) para que el sitio abra con doble clic, sin servidor. */
(function () {
  'use strict';

  var PARTES = [
    { id: 'I', titulo: 'Ubicarse' },
    { id: 'II', titulo: 'Fundamentos que no cambian' },
    { id: 'III', titulo: 'La cadena de recepción' },
    { id: 'IV', titulo: 'La cadena de transmisión' },
    { id: 'V', titulo: 'Del algoritmo al chip' },
    { id: 'VI', titulo: 'Avanzado' },
    { id: 'VII', titulo: 'El resto del chip' }
  ];

  var CAPS = [
    { n: 1, parte: 'I', archivo: '01-mapa.html', titulo: 'El mapa',
      bajada: 'Qué hace un DSP coherente, bloque por bloque, y qué números tiene a 1,6 terabits por segundo.',
      foco: ['host', 'trama', 'fectx', 'map', 'pulso', 'pre', 'dac', 'adc', 'cd', 'reloj', 'eq', 'fase', 'dec', 'fecrx', 'trama2', 'host2'] },
    { n: 2, parte: 'II', archivo: '02-senales.html', titulo: 'Señales complejas y muestreo',
      bajada: 'Banda base, I y Q, espectro y muestras: el idioma en que está escrito todo el chip.',
      foco: ['dac', 'adc'] },
    { n: 3, parte: 'II', archivo: '03-constelaciones.html', titulo: 'Constelaciones, ruido y capacidad',
      bajada: 'Cuántos bits entran en un símbolo, cuánto ruido aguantan y dónde está el límite de Shannon.',
      foco: ['map', 'dec'] },
    { n: 4, parte: 'II', archivo: '04-pulsos.html', titulo: 'Pulsos, Nyquist y filtro adaptado',
      bajada: 'Cómo se meten 236 mil millones de símbolos por segundo en el menor ancho de banda posible sin que se pisen.',
      foco: ['pulso', 'eq'] },
    { n: 5, parte: 'II', archivo: '05-canal.html', titulo: 'La fibra vista desde el DSP',
      bajada: 'Ruido, dispersión, polarización y fase: los cuatro problemas que el receptor tiene que deshacer.',
      foco: ['canal'] },
    { n: 6, parte: 'II', archivo: '06-frontend.html', titulo: 'El receptor coherente y los conversores',
      bajada: 'De la luz a las muestras: híbrido, fotodiodos, ADC, y las imperfecciones que entran por ahí.',
      foco: ['adc'] },
    { n: 7, parte: 'III', archivo: '07-dispersion.html', titulo: 'Compensar la dispersión cromática',
      bajada: 'Un filtro pasa-todo enorme, fijo y en frecuencia: el bloque más grande del receptor.',
      foco: ['cd'] },
    { n: 8, parte: 'III', archivo: '08-reloj.html', titulo: 'Recuperar el reloj',
      bajada: 'El receptor no sabe cuándo empieza cada símbolo. Cómo lo averigua con apenas más de una muestra por símbolo.',
      foco: ['reloj'] },
    { n: 9, parte: 'III', archivo: '09-ecualizador.html', titulo: 'El ecualizador adaptativo 2×2',
      bajada: 'Separar las dos polarizaciones que la fibra mezcló, y seguirlas mientras se mueven.',
      foco: ['eq'] },
    { n: 10, parte: 'III', archivo: '10-fase.html', titulo: 'Frecuencia y fase de la portadora',
      bajada: 'Dos láseres que nunca coinciden: cómo se detiene una constelación que gira.',
      foco: ['fase'] },
    { n: 11, parte: 'III', archivo: '11-fec.html', titulo: 'Decidir, demapear y corregir',
      bajada: 'De símbolos ruidosos a bits sin errores: decisiones blandas y códigos correctores.',
      foco: ['dec', 'fecrx'] },
    { n: 12, parte: 'IV', archivo: '12-tx.html', titulo: 'El DSP de transmisión',
      bajada: 'Mapeo, conformado probabilístico, filtro de pulso y precompensación.',
      foco: ['fectx', 'map', 'pulso', 'pre', 'dac'] },
    { n: 13, parte: 'IV', archivo: '13-trama.html', titulo: 'Tramas, pilotos y arranque',
      bajada: 'Lo que el transmisor agrega para ayudar al receptor, y en qué orden se engancha todo.',
      foco: ['map', 'reloj', 'eq', 'fase'] },
    { n: 14, parte: 'V', archivo: '14-silicio.html', titulo: 'Del algoritmo al silicio',
      bajada: 'Paralelismo, punto fijo, lazos con latencia y watts: por qué el chip no se parece al paper.',
      foco: ['dac', 'adc', 'cd', 'reloj', 'eq', 'fase', 'dec', 'fecrx'] },
    { n: 15, parte: 'V', archivo: '15-medir.html', titulo: 'Medir un DSP',
      bajada: 'OSNR requerida, BER antes del FEC, penalidades: cómo se sabe si el chip es bueno.',
      foco: ['dec', 'fecrx'] },
    { n: 16, parte: 'VI', archivo: '16-nolineal.html', titulo: 'La fibra no es lineal',
      bajada: 'Por qué no se puede subir la potencia sin límite, y qué puede hacer el DSP al respecto.',
      foco: ['canal', 'cd'] },
    { n: 17, parte: 'VI', archivo: '17-escalar.html', titulo: 'De 1,6 T a 3,2 T',
      bajada: 'Qué se agranda, qué se rompe y qué queda igual cuando se duplica la tasa.',
      foco: ['dac', 'adc', 'cd', 'reloj', 'eq', 'fase'] },
    { n: 18, parte: 'VI', archivo: '18-recursos.html', titulo: 'Dónde recurrir',
      bajada: 'Libros, artículos, normas, conferencias y herramientas para seguir.',
      foco: [] },
    { n: 19, parte: 'VII', archivo: '19-host.html', titulo: 'El lado del host',
      bajada: 'La otra cara del chip: carriles eléctricos, un receptor por carril, el corrector de errores de Ethernet y el cifrado.',
      foco: ['host', 'host2'] },
    { n: 20, parte: 'VII', archivo: '20-cliente.html', titulo: 'Del cliente a la línea: mapper y framer',
      bajada: 'Cómo se pasa del reloj del cliente al de la línea, qué lleva la trama, y la cuenta completa de 1600 a 1891 Gb/s.',
      foco: ['trama', 'trama2'] }
  ];

  var CADENA = [
    ['host', 'Host'], ['trama', 'Framer'], ['fectx', 'FEC'], ['map', 'Mapeo'], ['pulso', 'Pulso'], ['pre', 'Precomp.'], ['dac', 'DAC'],
    ['canal', 'Fibra'], ['adc', 'ADC'], ['cd', 'Dispersión'], ['reloj', 'Reloj'],
    ['eq', 'Ecualizador'], ['fase', 'Fase'], ['dec', 'Decisión'], ['fecrx', 'FEC'], ['trama2', 'Framer'], ['host2', 'Host']
  ];

  function crear(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function vistos() {
    try { return JSON.parse(localStorage.getItem('cdsp-vistos') || '[]'); } catch (e) { return []; }
  }
  function marcarVisto(n) {
    try {
      var v = vistos();
      if (v.indexOf(n) < 0) { v.push(n); localStorage.setItem('cdsp-vistos', JSON.stringify(v)); }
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
    m.innerHTML = 'DSP coherente <em>· apuntes desde los fundamentos</em>';
    inn.appendChild(m);
    var nav = crear('nav');
    nav.setAttribute('aria-label', 'Principal');
    [['index.html', 'Índice'], ['01-mapa.html', 'Mapa'], ['glosario.html', 'Glosario'], ['../mzm/index.html', 'Mach-Zehnder ↗']].forEach(function (l) {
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
    if (actual.foco.length) main.querySelector('.bajada').insertAdjacentElement('afterend', cadena(actual.foco));
    document.title = actual.titulo + ' — DSP coherente';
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
        '\\Rs': 'R_{\\mathrm{s}}',
        '\\Ts': 'T_{\\mathrm{s}}',
        '\\dB': '\\,\\mathrm{dB}',
        '\\E': '\\mathbb{E}',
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
