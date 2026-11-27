/* Capítulo 1 — mapa interactivo del DSP: al tocar un bloque se muestra qué hace. */
(function () {
  'use strict';
  var fig = document.getElementById('fig-mapa');
  if (!fig) return;
  var det = document.getElementById('detalle-mapa');

  var B = {
    fectx: ['FEC de transmisión · capítulo 11',
      'Entra: bits de datos. Sale: los mismos bits más un 15 % de bits de paridad.',
      'Agrega redundancia calculada con un código corrector. Es lo que después le permite al receptor recuperar los datos aunque uno de cada cincuenta bits llegue mal. Codificar es barato; lo caro es decodificar.'],
    alea: ['Aleatorizado · capítulo 12',
      'Entra: bits de datos ya entramados. Sale: los mismos bits, sumados a una secuencia pseudoaleatoria.',
      'El aleatorizado (scrambling) asegura que la señal no tenga secuencias largas iguales ni líneas en el espectro, cosa que los lazos del receptor necesitan. En 800ZR y 1600ZR va antes del FEC.'],
    entre: ['Entrelazado · capítulo 11',
      'Entra y sale: bits, en otro orden.',
      'Desparrama los bits de cada palabra de código, para que una ráfaga de errores en la línea no caiga toda sobre la misma palabra, y para que cada palabra reciba la misma mezcla de bits más y menos confiables.'],
    map: ['Mapeo · capítulos 3 y 12',
      'Entra: bits. Sale: símbolos complejos, uno por polarización.',
      'Agrupa los bits de a cuatro (en 16QAM) y elige el punto de la constelación que les corresponde, con código Gray. Con conformado probabilístico, además, hace que los puntos de menor energía se usen más seguido.'],
    pil: ['Pilotos y trama · capítulo 13',
      'Entra: símbolos de datos. Sale: los mismos, con símbolos conocidos intercalados.',
      'Inserta una secuencia de entrenamiento al comienzo de cada subtrama y un símbolo piloto cada cierta cantidad de símbolos de datos. Como el receptor sabe de antemano cuánto valen, los usa para encontrar el comienzo de la trama, adaptar el ecualizador y seguir la fase sin ambigüedad.'],
    pulso: ['Filtro de pulso · capítulo 4',
      'Entra: un símbolo por período. Sale: muestras de una señal de espectro acotado.',
      'Un filtro de raíz de coseno alzado que confina el espectro en (1+β)·Rs. También convierte de símbolos a la tasa de muestreo del DAC, algo más de una muestra por símbolo.'],
    pre: ['Precompensación · capítulo 12',
      'Entra: la señal ideal. Sale: una versión deformada a propósito.',
      'Corrige por adelantado lo que el DAC, el driver y el modulador van a hacer mal: refuerza las frecuencias altas que van a atenuar (pre-énfasis), alinea los retardos entre los cuatro carriles (skew), y compensa su no linealidad. Está tratada a fondo en los apuntes sobre el Mach-Zehnder.'],
    dac: ['Conversores digital-analógico',
      'Entra: muestras, unos 8 bits. Sale: cuatro voltajes (XI, XQ, YI, YQ).',
      'Cuatro DAC a más de 240 gigamuestras por segundo. Su resolución efectiva y su ancho de banda son uno de los límites principales del transmisor.'],
    otx: ['Driver y modulador',
      'Entra: cuatro voltajes y la luz de un láser. Sale: luz modulada en amplitud y fase, en dos polarizaciones.',
      'No son parte del DSP, pero son su carga: un amplificador lineal de cuatro canales y un modulador IQ de doble polarización hecho con cuatro interferómetros Mach-Zehnder. Tienen su propio sitio de apuntes.'],
    fibra: ['Fibra óptica y amplificadores · capítulo 5',
      'Entra: la señal del transmisor. Sale: la misma, atenuada, dispersada, con las polarizaciones mezcladas y con ruido.',
      'El canal. De 80 a 120 km en los enlaces ZR, miles en larga distancia. Todo el receptor existe para deshacer lo que pasa acá adentro.'],
    orx: ['Receptor coherente · capítulo 6',
      'Entra: la señal óptica y un láser local. Sale: cuatro voltajes.',
      'Mezcla la señal con un oscilador local en dos híbridos de 90° (uno por polarización), detecta con fotodiodos balanceados y amplifica. Entrega I y Q de dos polarizaciones, que no son las del transmisor sino una mezcla de ellas.'],
    adc: ['Conversores analógico-digital · capítulo 6',
      'Entra: cuatro voltajes. Sale: muestras.',
      'Cuatro ADC a más de 240 gigamuestras por segundo, con unos pocos bits efectivos. A partir de acá todo es aritmética.'],
    aj: ['Ajuste del front-end · capítulo 6',
      'Entra: las cuatro señales crudas. Sale: las mismas, alineadas y balanceadas.',
      'Corrige los defectos propios del receptor: retardos distintos entre los cuatro carriles (skew), ganancias distintas, error de cuadratura del híbrido, y componente de continua. Son correcciones casi estáticas, calibradas.'],
    cd: ['Compensación de dispersión cromática · capítulo 7',
      'Entra: una señal con cientos de símbolos de memoria. Sale: una con pocos.',
      'Un filtro pasa-todo con la fase opuesta a la de la fibra, aplicado en frecuencia con transformadas rápidas. Es fijo: la cantidad de dispersión se estima al arrancar. Su tamaño es proporcional a la dispersión que el chip promete compensar; en enlaces largos es el bloque más grande.'],
    reloj: ['Recuperación de reloj · capítulo 8',
      'Entra: muestras tomadas en instantes arbitrarios. Sale: muestras alineadas con los símbolos.',
      'Estima el error entre el reloj de muestreo y el de los símbolos y lo corrige, interpolando digitalmente o ajustando el reloj del ADC. Con pulsos de banda tan angosta y tan pocas muestras por símbolo, es de los bloques más delicados.'],
    eq: ['Ecualizador adaptativo 2×2 · capítulo 9',
      'Entra: dos señales complejas mezcladas. Sale: las dos polarizaciones transmitidas, separadas.',
      'Cuatro filtros complejos cortos en configuración «mariposa», cuyos coeficientes se adaptan continuamente. Deshace la mezcla de polarizaciones y su dependencia con la frecuencia (PMD), compensa lo que quede de filtrado, y hace de filtro adaptado. Es el corazón del receptor y, en enlaces cortos, el bloque que más consume.'],
    fase: ['Recuperación de portadora · capítulo 10',
      'Entra: constelaciones limpias pero girando. Sale: constelaciones quietas.',
      'Primero estima y quita la diferencia de frecuencia entre los dos láseres, que puede ser de gigahertz. Después sigue, casi símbolo a símbolo, el ruido de fase que queda.'],
    dec: ['Demapeo blando · capítulo 11',
      'Entra: símbolos ruidosos. Sale: por cada bit, un número que dice qué valor es más probable y con cuánta confianza.',
      'En lugar de decidir cada bit de forma tajante, calcula su relación de verosimilitud (LLR). Esa información «blanda» es lo que hace tan potentes a los FEC modernos.'],
    fecrx: ['FEC de recepción · capítulo 11',
      'Entra: valores blandos, con uno de cada cincuenta bits mal. Sale: bits con menos de un error en 10¹⁵.',
      'Decodifica de forma iterativa el código corrector. Es uno de los tres grandes consumidores del chip, junto con el ecualizador y la compensación de dispersión.']
  };

  function mostrar(id) {
    var d = B[id];
    if (!d) return;
    fig.querySelectorAll('[data-bloque]').forEach(function (g) {
      g.classList.toggle('sel', g.getAttribute('data-bloque') === id);
    });
    det.textContent = '';
    var r = document.createElement('span'); r.className = 'rotulo'; r.textContent = d[0]; det.appendChild(r);
    var p1 = document.createElement('p'); p1.className = 'glosa'; p1.textContent = d[1]; det.appendChild(p1);
    var p2 = document.createElement('p'); p2.textContent = d[2]; det.appendChild(p2);
  }

  fig.querySelectorAll('[data-bloque]').forEach(function (g) {
    var id = g.getAttribute('data-bloque');
    g.setAttribute('aria-label', (B[id] || [''])[0]);
    g.addEventListener('click', function () { mostrar(id); });
    g.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); mostrar(id); }
    });
  });
  mostrar('eq');
})();
