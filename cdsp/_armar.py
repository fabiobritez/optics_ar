#!/usr/bin/env python3
"""Arma una página del sitio a partir de un cuerpo en _src/NOMBRE.html.
Primera línea del cuerpo: <!-- titulo: ... | figs: capNN (opcional) -->
Uso: python3 _armar.py [nombre ...]   (sin argumentos: todas)

Los ?v=N de estilo.css, tema.js y sitio.js (acá y en _cabeza.txt) obligan al navegador a
pedir la versión nueva: subir N cuando cambie alguno de esos tres archivos."""
import sys, re, glob, os
aqui = os.path.dirname(os.path.abspath(__file__))
cab = open(os.path.join(aqui, '_cabeza.txt')).read()
nombres = sys.argv[1:] or [os.path.basename(f)[:-5] for f in sorted(glob.glob(os.path.join(aqui, '_src', '*.html')))]
for n in nombres:
    src = open(os.path.join(aqui, '_src', n + '.html')).read()
    m = re.match(r'<!-- titulo: (.*?)(?: \| figs: (\S+))? -->\n', src)
    assert m, n
    cuerpo = src[m.end():]
    pie = '</main>\n<script src="vendor/katex/katex.min.js"></script>\n<script src="vendor/katex/auto-render.min.js"></script>\n<script src="js/sitio.js?v=3"></script>\n'
    if m.group(2):
        pie += '<script src="js/graf.js"></script>\n<script src="js/figs/%s.js"></script>\n' % m.group(2)
    pie += '</body>\n</html>\n'
    open(os.path.join(aqui, n + '.html'), 'w').write(cab.replace('@@TITULO@@', m.group(1)) + cuerpo + pie)
    print('armada', n)
