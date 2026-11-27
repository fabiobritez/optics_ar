/* Capítulo 1 — mapa interactivo: al tocar un bloque se muestra qué hace. */
(function () {
  'use strict';
  var fig = document.getElementById('fig-mapa');
  if (!fig) return;
  var det = document.getElementById('detalle-mapa');

  var B = {
    dsptx: ['DSP de transmisión',
      'Entra: bits del equipo anfitrión. Sale: cuatro secuencias de muestras (XI, XQ, YI, YQ).',
      'Agrega la redundancia del FEC, agrupa bits en símbolos (por ejemplo 16QAM), les da forma con un filtro de pulso y pre-compensa lo que ya sabe que el DAC, el driver y el modulador van a hacer mal: su filtrado, sus retardos y su curva no lineal.'],
    dac: ['Conversores digital-analógico',
      'Entra: muestras digitales, unos 8 bits. Sale: voltaje diferencial de 300 a 600 mVppd.',
      'Cuatro DAC que muestrean un poco por encima de la tasa de símbolos (del orden de 1,1 a 1,2 veces en los diseños recientes). Su resolución efectiva y su ancho de banda limitan cuánta corrección puede aplicar el DSP.'],
    driver: ['Driver del modulador',
      'Entra: cientos de milivolts. Sale: unos pocos volts sobre los electrodos del modulador.',
      'Amplificador lineal de banda ancha, normalmente en SiGe, con 12 a 20 dB de ganancia. Tiene que ser lineal porque la señal es multinivel. Va en el mismo encapsulado que el modulador (el conjunto se llama CDM).'],
    laser: ['Láser de transmisión',
      'Sale: luz de onda continua, hasta unos +17 dBm, con un ancho de línea de cientos de kHz o menos.',
      'Es la portadora. No lleva datos: su único trabajo es ser estable y espectralmente limpia. Es sintonizable para elegir el canal dentro de la banda C.'],
    mod: ['Modulador IQ de doble polarización',
      'Entra: la portadora del láser y cuatro voltajes. Sale: luz modulada en amplitud y fase, en dos polarizaciones.',
      'Cuatro moduladores Mach-Zehnder (I y Q de cada polarización), combinados con un desfase de 90° entre I y Q y con un combinador de polarización. Es el tema de este sitio.'],
    fibra: ['Fibra óptica',
      'Entra: la salida del transmisor, de −10 a 0 dBm. Sale: la misma señal, atenuada y distorsionada.',
      'Entre 80 y 120 km en los enlaces ZR, miles en larga distancia. Atenúa unos 0,2 dB por kilómetro, dispersa (las frecuencias viajan a distinta velocidad), mezcla las dos polarizaciones, y los amplificadores ópticos del camino agregan ruido.'],
    rx: ['Receptor coherente',
      'Entra: la señal y el oscilador local. Sale: cuatro señales eléctricas analógicas.',
      'Separa las polarizaciones, mezcla cada una con el oscilador local en un híbrido de 90° y detecta con cuatro pares de fotodiodos balanceados seguidos de amplificadores de transimpedancia. Entrega I y Q de cada polarización: es el proceso inverso al del modulador.'],
    ol: ['Oscilador local',
      'Sale: luz de onda continua, a casi la misma frecuencia que el láser del transmisor remoto.',
      'Es la referencia de fase que le falta al fotodiodo. Nunca coincide exactamente con el láser transmisor: la diferencia de frecuencia y el ruido de fase los corrige el DSP de recepción.'],
    adc: ['Conversores analógico-digital',
      'Entra: cuatro señales analógicas. Sale: muestras digitales.',
      'Cuatro ADC, espejo de los DAC. A partir de acá todo vuelve a ser digital.'],
    dsprx: ['DSP de recepción',
      'Entra: cuatro secuencias de muestras. Sale: bits.',
      'Compensa la dispersión cromática, separa las polarizaciones con un ecualizador adaptativo, recupera el reloj y la fase de la portadora, y corrige errores con el FEC. También absorbe parte de las imperfecciones del modulador remoto, aunque con más dificultad que si se corrigen en origen.']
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
    g.addEventListener('click', function () { mostrar(id); });
    g.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); mostrar(id); }
    });
  });
  mostrar('mod');
})();
