'use strict';
/* Nombres, horas y ayudas pequeñas. Lo usan todos los demás archivos. */

const DIAS = ['Sábado', 'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const INICIALES = ['S', 'D', 'L', 'M', 'X', 'J', 'V'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const CURSOS = ['1º', '2º', '3º', '4º', '5º', '6º', '7º'];
const ESTACIONES = ['Primavera', 'Verano', 'Otoño', 'Invierno'];

const CLIMAS = {
  CLEAR: ['Despejado', 'sol'], CLOUDS: ['Nublado', 'nube'], CLEARING: ['Claros y nubes', 'sol'],
  RAIN: ['Lluvia', 'lluvia'], THUNDER: ['Tormenta', 'tormenta'], FOGGY: ['Niebla', 'niebla'],
};

// Parte del ciclo de cada luna: 0 es nueva, 0,5 es llena.
const LUNAS = {
  'Luna Nueva': 0, 'Luna Creciente': 0.125, 'Cuarto Creciente': 0.25, 'Gibosa Creciente': 0.375, 'Luna Llena': 0.5,
  'Gibosa Menguante': 0.625, 'Cuarto Menguante': 0.75, 'Luna Menguante': 0.875, 'Eclipse Solar': 0, 'Eclipse Lunar': 0.5,
};

const EVENTOS = [
  'Ninguno', 'Inicio de Curso', 'House Day', 'Music Day', 'Ghost Day', 'Año Nuevo', 'Festividad de Invierno', 'San Valentin',
  'Cartas Encantadas', 'Día del Teatro', 'Día de San Patricio', 'Festival de Equinoccio', 'Pascua', 'April Fool\'s',
  'Festival de Primavera', 'Día de Hogwarts', 'Día del Invernadero', 'Dia del Repaso', 'Fin de Examenes', 'Fin de Curso',
  'Halloween', 'Navidad', 'Torneo de los Tres Magos', 'Partido de Quidditch', 'Exámenes Finales', 'Fiesta de Bienvenida',
  'Baile de Navidad', 'Visita a Hogsmeade', 'Celebración de Cumpleaños', 'Concierto del Coro', 'Exposición de Arte Mágico',
  'Feria del Libro', 'Torneo de Duelo',
];

const DIVISIONES = [
  'HORARIO LECTIVO', 'TOQUE DE QUEDA', 'NUEVO DÍA', 'DESCANSO', 'COMEDOR', 'CENA OBLIGATORIA', 'RECREO',
  'ACTIVIDADES EXTRAESCOLARES', 'ACTIVIDADES - CLUBES', 'CLUBES', 'HORARIO NOCTURNO', 'HORA DE ESTUDIO', 'CLASES NOCTURNAS', 'GUARDIA',
];

const COLORES = [
  ['Rojo Gryffindor', '#740001'], ['Dorado Gryffindor', '#d3a625'], ['Azul Ravenclaw', '#0e1a40'], ['Bronce Ravenclaw', '#946b2d'],
  ['Amarillo Hufflepuff', '#ecb939'], ['Negro Hufflepuff', '#372e29'], ['Verde Slytherin', '#1a472a'], ['Plata Slytherin', '#5d5d5d'],
  ['Verde', '#006400'], ['Azul', '#1f3fa8'], ['Morado', '#4b0082'], ['Naranja', '#c96a00'], ['Rosa', '#c23f86'], ['Crema', '#fff3cd'],
  ['Negro', '#000000'], ['Blanco', '#ffffff'],
];

// id, nombre, nombre corto, color del cristal, giro del lacre, palabras que la identifican en los títulos ya escritos
const ASIGNATURAS = [
  ['enc', 'Encantamientos', 'Encantamientos', '98,38,140', 285, ['encantam']],
  ['tra', 'Transfiguraciones', 'Transfiguraciones', '14,98,128', 195, ['transfig', 'transform']],
  ['her', 'Herbología', 'Herbología', '40,104,34', 115, ['herbolog']],
  ['his', 'Historia de la Magia', 'Historia', '128,74,18', 30, ['historia', 'hdm']],
  ['poc', 'Pociones', 'Pociones', '6,104,78', 160, ['pocion']],
  ['dca', 'Defensa Contra las Artes Oscuras', 'Defensa', '146,22,26', 0, ['dcao', 'defensa']],
  ['teo', 'Teoría Mágica', 'Teoría Mágica', '62,66,150', 240, ['teoria']],
  ['ast', 'Astronomía', 'Astronomía', '255,133,216', 318, ['astronom']],
  ['ccm', 'Cuidado de Criaturas Mágicas', 'Criaturas', '150,84,10', 35, ['criatura', 'ccm']],
  ['adi', 'Adivinación', 'Adivinación', '134,34,96', 320, ['adivina']],
  ['run', 'Runas Antiguas', 'Runas', '70,68,60', 45, ['runa']],
  ['vue', 'Vuelo', 'Vuelo', '20,90,170', 210, ['vuelo']],
  ['mug', 'Estudios Muggles', 'Muggles', '140,56,30', 12, ['muggle', 'csmm', 'eemm']],
  ['otr', 'Otra clase', 'Otra clase', '62,72,88', 215, []],
].map(a => ({ id: a[0], nombre: a[1], corto: a[2], rgb: a[3], giro: a[4], claves: a[5] }));
// Sobre un color claro, las letras van oscuras.
ASIGNATURAS.forEach(a => { const c = a.rgb.split(','); a.claro = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140; });

const ICONOS = ['enc', 'tra', 'her', 'his', 'poc', 'dca', 'teo', 'ast', 'ccm', 'adi', 'run', 'vue', 'mug', 'otr',
  'sol', 'nube', 'lluvia', 'tormenta', 'niebla', 'nieve', 'pluma', 'llave', 'engranaje', 'reloj'];

/* ---------- Texto ---------- */

const texto = v => String(v == null ? '' : v).trim();
const sinTildes = s => texto(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mayuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const ordinal = c => texto(c).replace('º', '.º');
const copia = v => JSON.parse(JSON.stringify(v));

// Lua manda las listas unas veces como lista y otras como objeto con números.
function lista(v) {
  if (Array.isArray(v)) return v.length > 1 && v[0] == null && v[1] != null ? v.slice(1) : v;
  if (!v || typeof v !== 'object') return [];
  return Object.keys(v).filter(k => /^\d+$/.test(k)).sort((a, b) => a - b).map(k => v[k]);
}

function enlazar(partes) {
  return partes.length < 2 ? partes.join('') : partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1];
}

const textoCursos = c => c.indexOf('Todos') >= 0 ? 'Todos los cursos' : c.length ? enlazar(c.map(ordinal)) : 'Sin curso';

const asignaturaDe = titulo => {
  const t = sinTildes(titulo);
  return ASIGNATURAS.find(a => a.claves.some(c => t.indexOf(c) >= 0)) || ASIGNATURAS[ASIGNATURAS.length - 1];
};

// «DCAO», «HERBOLOGIA » o «Teoría Mágica 1º» se leen con el nombre de la asignatura; «Pociones avanzadas» se queda como está.
function nombreDeClase(titulo, asig) {
  if (asig.id === 'otr') return texto(titulo) || asig.nombre;
  const propias = sinTildes(asig.nombre).split(/\s+/).map(p => p.slice(0, 5)).concat(asig.claves);
  const sobran = sinTildes(titulo).replace(/\d+\s*[ºoª.]*/g, ' ').split(/[^a-zñ]+/)
    .filter(p => p.length > 3 && !propias.some(q => p.indexOf(q.slice(0, 5)) === 0));
  return sobran.length ? mayuscula(texto(titulo)) : asig.nombre;
}

/* ---------- Horas ---------- */

// El día escolar empieza a las 6:00, así que la 1:00 de la madrugada es la hora 25.
const aMin = t => { const p = texto(t).split(':'); const m = +p[0] * 60 + (+p[1] || 0); return m < 360 ? m + 1440 : m; };
const deMin = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

function horaValida(s) {
  const m = texto(s).match(/^(\d{1,2})[:.h]?(\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) return '';
  return m[1].padStart(2, '0') + ':' + m[2];
}

const formatoMadrid = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: false,
});

const PRIMER_SABADO = Math.floor(Date.UTC(2026, 11, 5) / 864e5);

function reloj(fecha) {
  const p = {};
  formatoMadrid.formatToParts(fecha).forEach(x => { p[x.type] = +x.value; });
  const h = p.hour % 24;
  const pared = Date.UTC(p.year, p.month - 1, p.day, h, p.minute);
  const dia = Math.floor((pared - 6 * 36e5) / 864e5);
  const n = dia - PRIMER_SABADO + 7 * (Estado.desfaseSemana || 0);
  return {
    dia, indice: ((n % 14) + 14) % 14, min: h * 60 + p.minute + (h < 6 ? 1440 : 0),
    desfase: Math.round((-fecha.getTimezoneOffset() * 6e4 - (pared - Math.floor(fecha / 6e4) * 6e4)) / 6e4),
  };
}

const claveFecha = dia => new Date(dia * 864e5).toISOString().slice(0, 10);

function fechaLarga(dia) {
  const f = new Date(dia * 864e5);
  return f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()].toLowerCase();
}

/* ---------- Página ---------- */

// h('button.placa', {onclick}, 'texto', otroElemento)
function h(que, atributos) {
  const partes = que.split('.');
  const e = document.createElement(partes[0] || 'div');
  if (partes.length > 1) e.className = partes.slice(1).join(' ');
  if (e.tagName === 'BUTTON') e.type = 'button';
  const a = atributos || {};
  Object.keys(a).forEach(k => {
    const v = a[k];
    if (v == null || v === false) return;
    if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') Object.keys(v).forEach(p => { if (p.slice(0, 2) === '--') e.style.setProperty(p, v[p]); else e.style[p] = v[p]; });
    else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  });
  for (let i = 2; i < arguments.length; i++) meter(e, arguments[i]);
  return e;
}

function meter(e, hijo) {
  if (hijo == null || hijo === false) return;
  if (Array.isArray(hijo)) hijo.forEach(x => meter(e, x));
  else e.appendChild(typeof hijo === 'object' ? hijo : document.createTextNode(String(hijo)));
}

const $ = id => document.getElementById(id);
const vaciar = e => { while (e.firstChild) e.removeChild(e.firstChild); return e; };

function icono(id, clase) {
  const i = Math.max(0, ICONOS.indexOf(id));
  return h('span.icono' + (clase ? '.' + clase : ''), { 'aria-hidden': 'true', style: { backgroundPosition: (i % 8) / 7 * 100 + '% ' + Math.floor(i / 8) / 2 * 100 + '%' } });
}

const lacre = (asig, clase) => h('span.lacre' + (clase ? '.' + clase : ''), { style: { '--giro': asig.giro + 'deg', '--sat': asig.giro && (asig.id === 'run' || asig.id === 'otr') ? 0.35 : asig.claro ? 0.8 : 1, '--luz': asig.claro ? 1.6 : 1 } }, icono(asig.id));

function dibujoLuna(nombre) {
  const f = LUNAS[nombre] == null ? 0.5 : LUNAS[nombre], ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'), disco = document.createElementNS(ns, 'circle'), luz = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '-11 -11 22 22');
  svg.setAttribute('class', 'luna' + (/Eclipse/.test(nombre) ? ' luna-' + (/Solar/.test(nombre) ? 'solar' : 'lunar') : ''));
  disco.setAttribute('r', '10');
  // La luz entra por la derecha al crecer y se va por la izquierda al menguar.
  const crece = f < 0.5, k = Math.cos(f * 2 * Math.PI) * 10, lado = crece ? 1 : 0;
  luz.setAttribute('d', 'M0 -10A10 10 0 0 ' + lado + ' 0 10A' + Math.abs(k).toFixed(2) + ' 10 0 0 ' + ((k > 0) === crece ? 0 : 1) + ' 0 -10Z');
  svg.appendChild(disco); svg.appendChild(luz);
  return svg;
}

// Con «suelto», la clave va tal cual, sin el prefijo del calendario.
const guardado = {
  leer(k, suelto) { try { return localStorage.getItem(suelto ? k : 'catcal_' + k); } catch (e) { return null; } },
  poner(k, v, suelto) { try { if (v == null) localStorage.removeItem(suelto ? k : 'catcal_' + k); else localStorage.setItem(suelto ? k : 'catcal_' + k, v); } catch (e) { /* sin almacenamiento */ } },
};
