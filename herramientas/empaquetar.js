#!/usr/bin/env node
'use strict';
/* Junta la página de nui/ en un solo HTML, con el estilo, el código, las letras y las imágenes dentro.
   Es lo que el servidor de GMod manda a cada jugador (una vez por versión).

     node herramientas/empaquetar.js pagina.html          para el juego: va en garrysmod/html/cat_calendario
     node herramientas/empaquetar.js suelta.html --movil  una página suelta, con las imágenes del móvil */

const fs = require('fs'), path = require('path');

const nui = path.join(__dirname, '../nui'), salida = process.argv[2], conMovil = process.argv.includes('--movil');
if (!salida) { console.error('Falta el archivo de salida.'); process.exit(1); }

const leer = f => fs.readFileSync(path.join(nui, f), 'utf8').replace(/\r\n/g, '\n');
const TIPOS = { '.webp': 'image/webp', '.woff2': 'font/woff2' };

const incrustar = css => css.replace(/url\(([^)"']+)\)/g, (todo, f) => {
  if (/^data:/.test(f)) return todo;
  if (!conMovil && /\/movil-/.test(f)) return 'none';
  return 'url(data:' + TIPOS[path.extname(f)] + ';base64,' + fs.readFileSync(path.join(nui, f)).toString('base64') + ')';
});

// Cada imagen se usa en varios sitios: se guarda una vez, en una variable, y se nombra donde haga falta.
function sinRepetir(css) {
  const veces = {}, variables = {};
  css.replace(/url\((img\/[^)]+)\)/g, (_, f) => { veces[f] = (veces[f] || 0) + 1; });
  const nuevo = css.replace(/url\((img\/[^)]+)\)/g, (todo, f) => {
    if (veces[f] < 2) return todo;
    variables[f] = '--' + path.basename(f, path.extname(f));
    return 'var(' + variables[f] + ')';
  });
  return ':root{' + Object.keys(variables).map(f => variables[f] + ':url(' + f + ')').join(';') + '}\n' + nuevo;
}

// Dentro de un <script>, un «</script» del código cerraría la etiqueta.
const enScript = js => js.replace(/<\/script/gi, '<\\/script');

let html = leer('index.html')
  .replace(/<!--[\s\S]*?-->\n?/g, '')
  .replace(/<base [^>]*>\n?/, '')
  .replace(/<link rel="icon"[^>]*>\n?/, '')
  .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, f) => '<style>\n' + incrustar(sinRepetir(leer(f))) + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>\n' + enScript(leer(f)) + '</script>');

// El juego pone los datos del calendario en el sitio de <!--DATOS--> (cl_panel.lua).
if (!conMovil) {
  html = html.replace('<head>', '<head>\n<script>window.MODO_GMOD = true;</script>')
    .replace(/<\/body>(?![\s\S]*<\/body>)/, '<!--DATOS-->\n</body>');
  if (html.split('<!--DATOS-->').length !== 2 || html.indexOf('MODO_GMOD = true') < 0) { console.error('La página no tiene la forma que espera el juego.'); process.exit(1); }
}

const fuera = html.match(/(?:src|href)="(?!data:)[^"]+"|url\((?!data:)[^)]*\)/g);
if (fuera) { console.error('Quedan archivos sueltos: ' + fuera.slice(0, 5).join(', ')); process.exit(1); }

fs.writeFileSync(salida, html);
console.log(path.basename(salida) + ': ' + Math.round(html.length / 1024) + ' KB');
