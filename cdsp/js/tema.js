/* Tema claro u oscuro, a elección. Va en el <head>, antes de dibujar, para que la página
   no parpadee con el tema equivocado. Sin elección guardada, sigue al sistema.
   La elección se guarda en el navegador y vale para los dos sitios. */
(function () {
  'use strict';
  var CLAVE = 'tema', raiz = document.documentElement;

  function guardado() {
    try { var t = localStorage.getItem(CLAVE); return t === 'claro' || t === 'oscuro' ? t : null; }
    catch (e) { return null; }
  }
  function delSistema() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
  }
  function actual() { return raiz.getAttribute('data-tema') || delSistema(); }
  function aplicar(t) {
    if (t) raiz.setAttribute('data-tema', t); else raiz.removeAttribute('data-tema');
    botones.forEach(pintar);
  }
  function alternar() {
    var t = actual() === 'oscuro' ? 'claro' : 'oscuro';
    try { localStorage.setItem(CLAVE, t); } catch (e) { /* sin almacenamiento: vale hasta salir de la página */ }
    aplicar(t);
  }

  var botones = [];
  var ICONO = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' +
    '<circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
    '<path d="M8 1.75a6.25 6.25 0 0 0 0 12.5z" fill="currentColor"/></svg>';
  function pintar(b) {
    var otro = actual() === 'oscuro' ? 'claro' : 'oscuro';
    b.querySelector('span').textContent = otro === 'oscuro' ? 'Oscuro' : 'Claro';
    b.setAttribute('aria-label', 'Pasar a modo ' + otro);
    b.title = 'Pasar a modo ' + otro;
  }
  function boton() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tema-btn';
    b.innerHTML = ICONO + '<span></span>';
    b.addEventListener('click', alternar);
    botones.push(b); pintar(b);
    return b;
  }

  aplicar(guardado());

  /* Si se cambia en otra pestaña, o cambia el sistema, seguirlo. */
  window.addEventListener('storage', function (ev) { if (ev.key === CLAVE) aplicar(guardado()); });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var alCambiar = function () { botones.forEach(pintar); };
    if (mq.addEventListener) mq.addEventListener('change', alCambiar); else if (mq.addListener) mq.addListener(alCambiar);
  }

  /* Las páginas con barra superior (sitio.js) ponen el botón ahí. Las que no, arriba a la derecha. */
  document.addEventListener('DOMContentLoaded', function () {
    if (window.Sitio || document.querySelector('.tema-btn')) return;
    var c = document.createElement('div');
    c.className = 'tema-suelto';
    c.appendChild(boton());
    document.body.insertBefore(c, document.body.firstChild);
  });

  window.Tema = { actual: actual, alternar: alternar, boton: boton };
})();
