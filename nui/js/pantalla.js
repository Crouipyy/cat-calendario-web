'use strict';
/* Piezas que comparten todas las vistas: tamaño de la página, hojas de pergamino, avisos, preguntas y desplegables. */

// Tres maneras de verlo: «entera» (las siete ventanas a la vez), «tableta» (la pared se desliza con el dedo) y «movil» (una ventana cada vez).
let formato = 'entera';
const enMovil = () => formato === 'movil', enTableta = () => formato === 'tableta';
const conDedo = matchMedia('(pointer: coarse)').matches;

// La escena está pensada a 1600 x 900; 1rem son 10 puntos de ese dibujo.
function medir() {
  const w = innerWidth, a = innerHeight, alta = w < a * 0.95, clases = document.body.classList;
  const ancho = Math.min(w, a * 16 / 9 * 1.16), alto = Math.min(a, w * 9 / 16 * 1.14), entera = Math.min(ancho / 160, alto / 90);
  formato = w < 600 && alta ? 'movil' : alta || entera < (conDedo ? 8.6 : 6.4) ? 'tableta' : 'entera';
  // En la tableta caben entre tres y seis ventanas, con la letra a buen tamaño.
  const rem = formato === 'movil' ? Math.min(w / 39, 14) : formato === 'tableta' ? Math.max(7.6, Math.min(a / 90, w / 64)) : entera;
  document.documentElement.style.fontSize = rem + 'px';
  $('escena').style.cssText = formato === 'entera' ? 'width:' + ancho + 'px;height:' + alto + 'px;left:' + (w - ancho) / 2 + 'px;top:' + (a - alto) / 2 + 'px' : '';
  $('lienzo').style.height = formato === 'tableta' ? Math.max(a, 90 * rem) + 'px' : '';
  clases.toggle('movil', formato === 'movil');
  clases.toggle('tableta', formato === 'tableta');
  clases.toggle('estrecho', formato !== 'entera' && w < 105 * rem);
  clases.toggle('pliego', formato === 'tableta' && (alta || a < 70 * rem));
}

/* ---------- Hojas ---------- */

const hojas = [];
const pantallaLibre = () => !hojas.length;

function abrirHoja(titulo, contenido, opciones) {
  const o = opciones || {}, antes = document.activeElement;
  const cuerpo = h('div.hoja-cuerpo', null, contenido);
  const hoja = h('section.hoja' + (o.clase ? '.' + o.clase : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo, tabindex: '-1' },
    o.lacre, h('header', null, h('h2', null, titulo), o.debajo && h('p', null, o.debajo)), cuerpo, o.pie && h('footer', null, o.pie),
    h('button.cruz', { 'aria-label': 'Cerrar', onclick: () => cerrarHoja() }, '×'));
  const velo = h('div.velo', { onmousedown: e => { if (e.target === velo && !o.fija) cerrarHoja(); } }, hoja);
  $('capas').appendChild(velo);
  hojas.push({ velo, hoja, cuerpo, alCerrar: o.alCerrar, antes });
  const primero = !o.sinFoco && !conDedo && !enMovil() && hoja.querySelector('input:not([type=checkbox]), textarea');
  (primero || hoja).focus({ preventScroll: true });
  return cuerpo;
}

function cerrarHoja() {
  cerrarLista();
  const x = hojas.pop();
  if (!x) return false;
  x.velo.remove();
  if (x.antes && document.body.contains(x.antes)) x.antes.focus({ preventScroll: true });
  if (x.alCerrar) x.alCerrar();
  return true;
}

const cerrarHojas = () => { while (hojas.length) cerrarHoja(); };

// Pregunta con botones. Devuelve lo que se elige, o undefined si se cierra.
function preguntar(titulo, explicacion, botones) {
  return new Promise(ok => {
    let valor;
    abrirHoja(titulo, h('p.explica', null, explicacion), {
      clase: 'corta', alCerrar: () => ok(valor),
      pie: botones.map(b => boton(b[0], () => { valor = b[1]; cerrarHoja(); }, b[2])),
    });
  });
}

/* ---------- Avisos ---------- */

function decir(mensaje, malo) {
  const a = h('div.aviso' + (malo ? '.malo' : ''), { role: malo ? 'alert' : 'status' }, mensaje);
  $('avisos').appendChild(a);
  while ($('avisos').children.length > 3) $('avisos').firstChild.remove();
  setTimeout(() => a.classList.add('fuera'), malo ? 7000 : 4200);
  setTimeout(() => a.remove(), malo ? 7500 : 4700);
}

/* ---------- Botones y campos ---------- */

const boton = (t, hacer, clase, attr) => h('button.boton' + (clase ? '.' + clase : ''), Object.assign({ onclick: hacer }, attr), t);
const placa = (t, hacer, puesta, attr) => h('button.placa' + (puesta ? '.puesta' : ''), Object.assign({ onclick: hacer, 'aria-pressed': puesta == null ? null : String(!!puesta) }, attr), h('span', null, t));

const campo = (nombre, control, ayuda) => h('div.campo', null, h('span.rotulo', null, nombre), control, ayuda && h('small', null, ayuda));

function entrada(valor, attr) {
  const e = h('input', Object.assign({ type: 'text', autocomplete: 'off', spellcheck: 'false' }, attr));
  e.value = valor == null ? '' : valor;
  return e;
}

function marca(nombre, puesta, alCambiar) {
  const c = h('input', { type: 'checkbox', checked: !!puesta, onchange: () => alCambiar && alCambiar(c.checked) });
  return h('label.marca', null, c, h('i'), nombre);
}

// Fichas para elegir una o varias. opciones: [valor, texto, atributos]
function fichas(opciones, elegidas, alPulsar, clase) {
  return h('div.fichas' + (clase ? '.' + clase : ''), null, opciones.map(o => {
    const si = Array.isArray(elegidas) ? elegidas.indexOf(o[0]) >= 0 : elegidas === o[0];
    return h('button.ficha' + (si ? '.si' : ''), Object.assign({ 'aria-pressed': String(si), onclick: () => alPulsar(o[0]) }, o[2]), o[1]);
  }));
}

/* ---------- Lista desplegable propia: la del navegador no se dibuja dentro del juego ---------- */

let listaAbierta = null;

// Menú del botón derecho. opciones: [texto, qué hace]
function abrirMenu(ev, opciones) {
  ev.preventDefault();
  quitarGlobo();
  const o = opciones.filter(Boolean), r = { left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY, width: 0 };
  abrirLista({ getBoundingClientRect: () => r, focus() {} }, o.map((x, n) => [n, x[0]]), null, n => o[n][1](), 'menu');
}

// Lo que se lee al dejar el ratón encima de algo que tenga «globo».
let globo = null, esperaGlobo = 0;

function quitarGlobo() {
  clearTimeout(esperaGlobo);
  if (globo) { globo.remove(); globo = null; }
}

document.addEventListener('pointerover', e => {
  quitarGlobo();
  const de = e.pointerType === 'mouse' && !e.buttons && !listaAbierta && e.target.closest && e.target.closest('.con-globo');
  if (!de) return;
  esperaGlobo = setTimeout(() => {
    if (!document.body.contains(de)) return;
    globo = h('div.globo', { role: 'tooltip' }, de.globo());
    document.body.appendChild(globo);
    const r = de.getBoundingClientRect(), a = globo.offsetWidth, l = globo.offsetHeight, cabe = r.right + a + 14 < innerWidth;
    globo.style.left = (cabe ? r.right + 8 : Math.max(6, r.left - a - 8)) + 'px';
    globo.style.top = Math.max(6, Math.min(innerHeight - l - 6, r.top + r.height / 2 - l / 2)) + 'px';
  }, 280);
});
document.addEventListener('pointerdown', quitarGlobo, true);
document.addEventListener('wheel', quitarGlobo, { capture: true, passive: true });

function cerrarLista() {
  if (listaAbierta) { listaAbierta.remove(); listaAbierta = null; }
}

function abrirLista(ancla, opciones, actual, alElegir, clase) {
  cerrarLista();
  const l = listaAbierta = h('div.lista' + (clase ? '.' + clase : ''), { role: 'listbox' }, opciones.map(o =>
    h('button' + (o[0] === actual ? '.si' : ''), { role: 'option', 'aria-selected': String(o[0] === actual), onclick: () => { cerrarLista(); ancla.focus({ preventScroll: true }); alElegir(o[0]); } }, o[1])));
  document.body.appendChild(l);
  const r = ancla.getBoundingClientRect(), alto = l.offsetHeight, ancho = Math.max(l.offsetWidth, clase ? 0 : r.width);
  l.style.minWidth = clase ? '' : r.width + 'px';
  l.style.left = Math.max(6, Math.min(innerWidth - ancho - 6, r.left)) + 'px';
  l.style.top = (r.bottom + alto + 6 > innerHeight && r.top > innerHeight / 2 ? Math.max(6, r.top - alto - 3) : Math.min(r.bottom + 3, innerHeight - alto - 6)) + 'px';
  const si = l.querySelector('.si') || l.firstChild;
  if (si) { si.focus({ preventScroll: true }); l.scrollTop = si.offsetTop - alto / 2; }
}

document.addEventListener('mousedown', e => { if (listaAbierta && !listaAbierta.contains(e.target)) cerrarLista(); }, true);

function desplegable(opciones, valor, alCambiar, attr) {
  const texto = v => { const o = opciones.find(x => x[0] === v); return o ? o[1] : v || 'Elegir'; };
  const b = h('button.desplegable', Object.assign({ onclick: () => abrirLista(b, opciones, valor, v => { valor = v; vaciar(b); meter(b, texto(v)); alCambiar(v); }) }, attr), texto(valor));
  return b;
}

const comoOpciones = l => l.map(x => [x, x]);

function elegirColor(valor, alCambiar) {
  const colores = lista(Estado.config.colores).map(c => [c.nombre, c.valor]);
  const caja = h('div.colores'), otro = entrada(valor, { maxlength: 7, 'aria-label': 'Color en hexadecimal', oninput: () => { if (/^#[0-9a-f]{6}$/i.test(otro.value)) poner(otro.value, true); } });
  function poner(v, escrito) {
    valor = v;
    if (!escrito) otro.value = v;
    caja.querySelectorAll('button').forEach(b => b.classList.toggle('si', b.title.length > 0 && b.dataset.v === v));
    muestra.style.background = v;
    alCambiar(v);
  }
  const muestra = h('i.muestra', { style: { background: valor } });
  meter(caja, (colores.length ? colores : COLORES).map(c => h('button' + (c[1] === valor ? '.si' : ''), { title: c[0], 'aria-label': c[0], 'data-v': c[1], style: { background: c[1] }, onclick: () => poner(c[1]) })));
  meter(caja, [muestra, otro]);
  return caja;
}

/* ---------- Teclado ---------- */

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); escape_(); }
  if (e.key === 'Tab' && hojas.length) {
    const f = hojas[hojas.length - 1].hoja.querySelectorAll('button:not(:disabled), input, textarea');
    if (!f.length) return;
    const ultimo = f[f.length - 1];
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); ultimo.focus(); }
    if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); f[0].focus(); }
  }
  if (listaAbierta && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const o = document.activeElement, s = e.key === 'ArrowDown' ? o.nextElementSibling : o.previousElementSibling;
    if (s && listaAbierta.contains(o)) { e.preventDefault(); s.focus(); }
  }
});

// Escape cierra lo último que se abrió; si no queda nada, el calendario. El juego también la llama.
function escape_() {
  if (listaAbierta) return cerrarLista();
  if (hojas.length) return cerrarHoja();
  return cerrarCalendario();
}
window.CatCalEscape = escape_;

async function cerrarCalendario() {
  if (MODO === 'web') return;
  if (hayCambios()) {
    const r = await preguntar('Tienes cambios sin guardar', 'Si cierras ahora, se pierden.', [['Seguir aquí', 'no'], ['Cerrar sin guardar', 'si', 'rojo'], ['Guardar y cerrar', 'guardar', 'bien']]);
    if (r !== 'si' && r !== 'guardar') return;
    if (r === 'guardar') await Conexion.guardar();
  }
  Conexion.cerrar();
}
