'use strict';
/* El pergamino grande: el tablón y las cuentas. Las notas y las optativas están en notas.js y optativas.js. */

let apartado = 'inicio';

function pintarRollo() {
  vaciar($('ventanas'));
  const sitio = $('rollo'), antes = sitio.querySelector('.rollo-cuerpo'), misma = antes && antes.dataset.de === Estado.vista + apartado;
  const arriba = misma ? antes.scrollTop : 0;
  vaciar(sitio);
  const partes = Estado.vista === 'tablon' ? verTablon() : Estado.vista === 'notas' ? verNotas() : verCuentas();
  const cuerpo = h('div.rollo-cuerpo', { 'data-de': Estado.vista + apartado, tabindex: '-1' }, partes.cuerpo);
  meter(sitio, h('div.rollo.rollo-' + Estado.vista, null, h('header', null, h(partes.titulo.length > 34 ? 'h1.largo' : 'h1', null, partes.titulo), partes.pestanas), cuerpo));
  cuerpo.scrollTop = arriba;
  if (Estado.vista === 'notas') { ajustarNombres(); document.fonts.ready.then(ajustarNombres); }
  if (Estado.vista === 'notas' && !document.body.classList.contains('movil')) { cuerpo.addEventListener('scroll', () => pegarCabeceras(cuerpo)); pegarCabeceras(cuerpo); }
}

// Mientras se escribe en un mismo sitio, todo cuenta como un solo cambio.
function escribir(donde, que, hacer) {
  const p = Estado.pasos[Estado.pasos.length - 1];
  if (p && p.donde === donde) { hacer(Estado.cal); return; }
  if (cambiar(que, hacer)) { Estado.pasos[Estado.pasos.length - 1].donde = donde; pintarAlfeizar(); }
}

function areaDe(valor, donde, que, poner, attr) {
  const crecer = () => { a.style.height = 'auto'; a.style.height = a.scrollHeight + 4 + 'px'; };
  const a = h('textarea', Object.assign({ rows: 3, oninput: () => { crecer(); escribir(donde, que, cal => poner(cal, a.value)); } }, attr));
  a.value = valor;
  requestAnimationFrame(crecer);
  return a;
}

/* ---------- Tablón ---------- */

function verTablon() {
  const poner = irApartado;
  return {
    titulo: 'Tablón de Hogwarts',
    pestanas: fichas([['inicio', 'Inicio'], ['viene', 'Lo que viene'], ['normas', 'Normas'], ['optativas', 'Optativas'], ['clubes', 'Clubes']], apartado, poner, 'pestanas'),
    cuerpo: apartado === 'inicio' ? tablonInicio() : apartado === 'viene' ? tablonViene() : apartado === 'normas' ? tablonNormas() : tablonTexto(apartado),
  };
}

const irApartado = v => { apartado = v; if (Estado.vista === 'tablon') pintarRollo(); else irA({ vista: 'tablon' }); };

// La portada: cómo está hoy el castillo y una puerta a cada apartado.
function tablonInicio() {
  const a = Leido.ahora, hoy = Leido.dias[a.indice], T = Estado.cal.tablonSecciones, f = Leido.franjas.find(x => a.min >= x.ini && a.min < x.fin);
  const cl = f && (CLIMAS[f.clima] || [f.clima, 'sol']), toca = queToca(), viene = proximos()[0];
  const horas = [];
  Leido.franjas.forEach(x => x.divisiones.forEach(s => horas.push([x, s])));
  const semana = n => {
    const d = Leido.dias.slice((n - 1) * 7, n * 7), meses = d.map(x => x.mes).filter((m, i, l) => l.indexOf(m) === i), cuantas = d.reduce((s, x) => s + clasesVistas(x, '').filter(c => !c.fuera).length, 0);
    return h('button.puerta.semana', { onclick: () => irA({ vista: 'horario', modo: 'dias', curso: '', profe: '', semana: n, dia: Math.floor(a.indice / 7) + 1 === n ? a.indice : (n - 1) * 7 }) }, h('strong', null, 'Horario, ' + n + '.ª semana'),
      h('em', null, 'De ' + meses[0].toLowerCase() + ' a ' + conAnio(meses[meses.length - 1]).toLowerCase() + ', ' + (cuantas === 1 ? '1 clase' : cuantas + ' clases') + (Math.floor(a.indice / 7) + 1 === n ? '. Es la de ahora.' : '')));
  };
  const puerta = (id, dibujo, nombre, debajo, hacer) => h('button.puerta', { onclick: hacer || (() => irApartado(id)) }, lacre({ id: dibujo, giro: 0 }), h('span', null, h('strong', null, nombre), h('em', null, debajo)));
  return h('div.portada', null,
    h('div', null, h('h2', null, 'Hoy, ' + hoy.nombre.toLowerCase() + ' ' + fechaLarga(hoy.real)),
      h('div.hoy-castillo', null, dibujoLuna(hoy.luna), h('p', null, h('strong', null, hoy.cuando + (anioDe(hoy.mes) ? ' de ' + anioDe(hoy.mes) : ' en el castillo')), [hoy.evento, hoy.luna, hoy.temperatura == null || hoy.temperatura === '' ? '' : hoy.temperatura + ' °C', cl && cl[0].toLowerCase()].filter(Boolean).join(', ')), cl && icono(cl[1])),
      h('div.la-tuya', null, h('span', null, Estado.profe ? 'Las clases de ' + Estado.profe : Estado.miCurso ? 'Tu curso' : '¿En qué curso estás?'),
        Estado.profe ? boton('Ver las de un curso', () => irA({ profe: '' }), 'chico') : fichas(CURSOS.map(c => [c, ordinal(c)]), Estado.miCurso, c => irA({ curso: '', miCurso: Estado.miCurso === c ? '' : c }), 'juntas')),
      toca && h('button.toca', { onclick: () => abrirDia(toca.dia) }, h('b', null, toca.dentro || !Estado.profe && !Estado.miCurso ? toca.antes : (Estado.profe ? 'Su' : 'Tu') + ' siguiente clase, ' + toca.antes.charAt(0).toLowerCase() + toca.antes.slice(1)), ' ', toca.texto),
      h('div.semanas', null, semana(1), semana(2))),
    horas.length > 0 && h('div.horas-dia', null, h('h2', null, 'Las horas del castillo'), h('div.lista-horas', null, horas.map(x => h('div', null, h('i', { style: { background: x[1].colorFondo || '#740001' } }), h('b', null, mayuscula(texto(x[1].texto).toLowerCase())), h('span', null, textoRango(x[1], x[0])))))),
    h('div.puertas', null, h('h2', null, 'En el tablón'),
      puerta('viene', 'otr', 'Lo que viene', viene ? viene.nombre + ', ' + viene.cuando.toLowerCase() + '.' : 'Eventos y clases especiales de las próximas dos semanas.'),
      puerta('normas', 'his', 'Normas de Hogwarts', T.normasApartados.length ? T.normasApartados.length === 1 ? 'Las reglas del castillo.' : 'Las reglas del castillo, en ' + T.normasApartados.length + ' apartados.' : 'Las reglas de convivencia y de rol dentro del castillo.'),
      puerta('optativas', 'enc', 'Optativas', 'Apúntate aquí a las que quieras cursar.'),
      puerta('clubes', 'vue', 'Clubes y actividades', 'Clubes, ligas y lo que se hace fuera de clase.'),
      puerta('notas', 'pluma', 'Notas', T.notasBoletin.publicado ? 'Las notas del curso ya están publicadas.' : 'Las notas del curso, cuando se publiquen.', () => irA({ vista: 'notas' }))));
}

function proximos() {
  const a = Leido.ahora, r = [];
  for (let n = 0; n < 14; n++) {
    const d = Leido.dias[(a.indice + n) % 14], nombre = d.evento || (d.eventos[0] && d.eventos[0].nombre);
    if (nombre) r.push({ nombre, cuando: n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : 'El ' + d.nombre + ' ' + new Date((a.dia + n) * 864e5).getUTCDate() });
  }
  return r;
}

function tablonViene() {
  const a = Leido.ahora, r = [];
  for (let n = 0; n < 14; n++) {
    const d = Leido.dias[(a.indice + n) % 14], real = a.dia + n, clases = d.clases.filter(c => c.solo === claveFecha(real));
    if (!d.evento && !d.eventos.length && !clases.length) continue;
    r.push(h('button.viene' + (n === 0 ? '.hoy' : ''), { onclick: () => abrirDia(d.i) },
      h('span.fecha', null, h('b', null, new Date(real * 864e5).getUTCDate()), h('i', null, MESES[new Date(real * 864e5).getUTCMonth()].slice(0, 3).toLowerCase())),
      h('span.que', null, h('strong', null, d.evento || (d.eventos[0] ? d.eventos[0].nombre : clases[0].nombre)),
        h('em', null, (n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : d.nombre) + ', ' + d.cuando.toLowerCase() + ' en el castillo'),
        d.eventos.slice(d.evento ? 0 : 1).map(e => h('span.linea', null, hora(e.ini) + ', ' + e.nombre)),
        clases.slice(d.evento || d.eventos.length ? 0 : 1).map(c => h('span.linea', null, hora(c.ini) + ', ' + c.nombre + ' de ' + textoCursos(c.cursos).toLowerCase()))),
      dibujoLuna(d.luna)));
  }
  return r.length ? h('div.lo-que-viene', null, r) : h('p.vacio', null, 'No hay nada especial en las próximas dos semanas.');
}

function tablonNormas() {
  const l = Estado.cal.tablonSecciones.normasApartados;
  const mover = (n, k) => { cambiar('Mover un apartado', cal => { const x = cal.tablonSecciones.normasApartados; x.splice(n + k, 0, x.splice(n, 1)[0]); }); pintar(); };
  if (!Estado.editar) {
    if (!l.length) return h('p.vacio', null, 'Todavía no hay normas escritas.');
    const cuerpos = l.map((n, i) => h('article', { id: 'norma-' + i }, h('h2', null, n.titulo || 'Normas'), h('p.texto', null, n.cuerpo)));
    return h('div.con-indice', null, h('nav.indice', { 'aria-label': 'Apartados' }, l.map((n, i) => h('button', { onclick: () => { const c = cuerpos[i].closest('.rollo-cuerpo'); c.scrollTop = cuerpos[i].offsetTop - c.offsetTop; } }, n.titulo || 'Normas'))), h('div.articulos', null, cuerpos));
  }
  return h('div.articulos', null, l.map((n, i) => {
    const t = entrada(n.titulo, { maxlength: 80, placeholder: 'Título del apartado', oninput: () => escribir('norma-t' + i, 'Escribir en las normas', cal => { cal.tablonSecciones.normasApartados[i].titulo = t.value; }) });
    return h('article.edita', null, h('div.en-fila', null, t, h('button.mini', { 'aria-label': 'Subir', disabled: !i, onclick: () => mover(i, -1) }, '▲'), h('button.mini', { 'aria-label': 'Bajar', disabled: i === l.length - 1, onclick: () => mover(i, 1) }, '▼'),
      h('button.mini.rojo', { 'aria-label': 'Quitar el apartado', onclick: () => { cambiar('Quitar un apartado', cal => { cal.tablonSecciones.normasApartados.splice(i, 1); }); pintar(); decir('Apartado quitado. Puedes deshacerlo abajo.'); } }, '×')),
    areaDe(n.cuerpo, 'norma-c' + i, 'Escribir en las normas', (cal, v) => { cal.tablonSecciones.normasApartados[i].cuerpo = v; }, { placeholder: 'Texto del apartado' }));
  }), boton('Añadir un apartado', () => { cambiar('Añadir un apartado', cal => { cal.tablonSecciones.normasApartados.push({ titulo: 'Apartado nuevo', cuerpo: '' }); }); pintar(); const c = document.querySelector('.rollo-cuerpo'); c.scrollTop = c.scrollHeight; }));
}

function tablonTexto(cual) {
  const v = Estado.cal.tablonSecciones[cual], nombre = cual === 'clubes' ? 'los clubes' : 'las optativas';
  if (Estado.editar) return h('div.articulos', null, areaDe(v, cual, 'Escribir sobre ' + nombre, (cal, x) => { cal.tablonSecciones[cual] = x; }, { rows: 12, placeholder: 'Escribe aquí la información sobre ' + nombre + '.' }));
  if (cual === 'optativas') return h('div.articulos', null, texto(v) && h('p.texto', null, v), verOptativas());
  return v ? h('div.articulos', null, h('p.texto', null, v)) : h('p.vacio', null, 'Todavía no hay nada escrito sobre ' + nombre + '.' + (Estado.puedeEditar ? ' Pulsa la pluma de arriba para escribirlo.' : ''));
}

/* ---------- Cuentas e historial (solo web) ---------- */

let cuentas = { que: 'usuarios', datos: null, busca: '', total: 0 };

const HECHOS = {
  'importar_notas': 'Importa las notas', 'publicar_notas': 'Publica las notas', 'ocultar_notas': 'Oculta las notas', 'hoja_de_notas': 'Cambia la hoja de notas',
  'Crear usuario': 'Crea una cuenta', 'Actualizar usuario': 'Cambia una cuenta', 'Eliminar usuario': 'Borra una cuenta', 'Bootstrap admin': 'Crea la primera cuenta',
};
const POR_PAGINA = 60;

// mas: añade los siguientes a los que ya se ven, en vez de empezar de nuevo.
async function traerCuentas(mas) {
  const pedido = cuentas;
  try {
    if (cuentas.que === 'usuarios') pedido.datos = (await Conexion.pedir('usuarios')).usuarios || [];
    else {
      const r = await Conexion.pedir('logs?limit=' + POR_PAGINA + '&offset=' + (mas ? pedido.datos.length : 0) + '&q=' + encodeURIComponent(pedido.busca));
      pedido.datos = (mas ? pedido.datos : []).concat(r.logs || []);
      pedido.total = Number(r.total) || pedido.datos.length;
      // La web completa los guardados antiguos poco a poco: mientras queden, se vuelve a pedir.
      const quedan = Number(r.pendientes) || 0;
      if (quedan && !mas && quedan !== pedido.quedaban) {
        pedido.quedaban = quedan;
        setTimeout(() => { if (cuentas === pedido && Estado.vista === 'cuentas' && pedido.datos.length <= POR_PAGINA) traerCuentas(); }, 300);
      }
    }
  } catch (e) { pedido.datos = pedido.datos || []; decir(e.message, true); }
  if (Estado.vista === 'cuentas' && cuentas === pedido) pintarRollo();
}

// Los guardados seguidos de una misma persona van juntos, separados por días.
function verHistorial(lista) {
  const dias = [];
  lista.forEach(l => {
    const f = new Date(l.fecha), dia = f.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    let d = dias[dias.length - 1];
    if (!d || d.dia !== dia) dias.push(d = { dia, hechos: [] });
    const guardado = l.accion === 'calendario' || l.accion === 'guardar_calendario', ultimo = d.hechos[d.hechos.length - 1];
    const lineas = guardado ? (l.accion === 'calendario' && l.detalles ? l.detalles.split('\n') : []) : [(HECHOS[l.accion] || texto(l.accion)) + (l.detalles ? ': ' + l.detalles : '.')];
    if (ultimo && ultimo.quien === l.username && ultimo.rol === l.rol && ultimo.desde - f < 900000 && !!lineas.length === !!ultimo.lineas.length) {
      ultimo.lineas = ultimo.lineas.concat(lineas);
      ultimo.desde = f;
    } else d.hechos.push({ quien: l.username, rol: l.rol, hasta: f, desde: f, lineas, espera: l.accion === 'guardar_calendario' });
  });
  const hora = f => f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const linea = t => { const p = /^(Pone|Quita|Cambia|Mueve|Borra) /.exec(t); return h('li.' + (p ? p[1].toLowerCase() : 'otro'), null, p ? h('b', null, p[1]) : null, p ? ' ' + t.slice(p[0].length) : t); };
  return dias.map(d => h('section.dia-historial', null, h('h2', null, d.dia), d.hechos.map(x => {
    const quien = x.quien === 'gmod' ? 'Desde el juego' : x.quien === 'web' ? 'La web' : x.quien, resto = x.lineas.slice(8);
    const ul = h('ul', null, x.lineas.slice(0, 8).map(linea));
    const todos = resto.length ? boton('Ver los ' + resto.length + ' cambios restantes', () => { meter(ul, resto.map(linea)); todos.remove(); }, 'chico') : null;
    return h('article.guardado', null, h('header', null, h('b', null, quien), x.rol === 'gmod' && x.quien !== 'gmod' ? h('span', null, 'desde el juego') : null, h('em', null, hora(x.desde) === hora(x.hasta) ? hora(x.hasta) : 'de ' + hora(x.desde) + ' a ' + hora(x.hasta))),
      x.lineas.length ? ul : h('p', null, x.espera ? 'Buscando qué cambió…' : 'Guardó el calendario. De entonces no hay copia para saber qué cambió.'), todos);
  })));
}

function verCuentas() {
  if (!Estado.esAdmin) { Estado.vista = 'horario'; setTimeout(pintar); return { titulo: '', cuerpo: null }; }
  if (!cuentas.datos) traerCuentas();
  const d = cuentas.datos;
  const buscar = () => { cuentas = { que: 'logs', datos: null, busca: busca.value.trim(), total: 0 }; pintarRollo(); };
  const busca = entrada(cuentas.busca, { placeholder: 'Busca una clase, un profesor o una cuenta', onkeydown: e => { if (e.key === 'Enter') buscar(); } });
  return {
    titulo: 'Cuentas de la web',
    pestanas: fichas([['usuarios', 'Cuentas'], ['logs', 'Historial']], cuentas.que, q => { cuentas = { que: q, datos: null, busca: '', total: 0 }; pintarRollo(); }, 'pestanas'),
    cuerpo: cuentas.que === 'logs' ? [h('div.en-fila', null, busca, boton('Buscar', buscar)), !d ? h('p.vacio', null, 'Buscando…') : !d.length ? h('p.vacio', null, 'No hay nada en el historial con esa búsqueda.') : h('div.historial', null, verHistorial(d)),
      d && d.length < cuentas.total ? h('div.en-fila.centrada', null, boton('Ver más antiguos', () => traerCuentas(true))) : null]
      : !d ? h('p.vacio', null, 'Buscando…') : [h('div.barra-notas', null, h('span', null, d.length === 1 ? '1 cuenta' : d.length + ' cuentas'), boton('Crear cuenta', abrirCuentaNueva, 'bien')),
        h('div.historial', null, d.map(u => h('div.hecho', null, h('b', null, u.username), h('span', null, u.rol === 'admin' ? 'Administración' : 'Profesorado'), h('div.en-fila', null,
          u.username !== Estado.usuario.username && boton(u.rol === 'admin' ? 'Pasar a profesorado' : 'Pasar a administración', () => hacerCuenta(u.username, 'PUT', { rol: u.rol === 'admin' ? 'profesor' : 'admin' }, 'Permisos de ' + u.username + ' cambiados.'), 'chico'),
          boton('Contraseña', () => abrirClave(u.username), 'chico'),
          u.username !== Estado.usuario.username && boton('Borrar', async () => { if (await preguntar('¿Borrar la cuenta de ' + u.username + '?', 'Ya no podrá entrar. Los cambios que hizo en el calendario se quedan.', [['Cancelar', false], ['Borrar', true, 'rojo']])) hacerCuenta(u.username, 'DELETE', null, 'Cuenta de ' + u.username + ' borrada.'); }, 'chico rojo')))))],
  };
}

async function hacerCuenta(quien, metodo, datos, hecho) {
  try {
    await Conexion.pedir('usuarios' + (metodo === 'POST' ? '' : '?username=' + encodeURIComponent(quien)), datos ? { method: metodo, datos } : { method: metodo });
    decir(hecho);
    cuentas.datos = null;
    pintarRollo();
    return true;
  } catch (e) { decir(e.message, true); return false; }
}

function abrirClave(quien) {
  const c = entrada('', { type: 'password', autocomplete: 'new-password' });
  abrirHoja('Contraseña de ' + quien, campo('Contraseña nueva', c, 'Seis letras o números como mínimo.'), { clase: 'corta', pie: [boton('Cancelar', () => cerrarHoja()), boton('Cambiar', async () => {
    if (c.value.length < 6) { decir('La contraseña necesita seis caracteres como mínimo.', true); return; }
    if (await hacerCuenta(quien, 'PUT', { password: c.value }, 'Contraseña de ' + quien + ' cambiada.')) cerrarHoja();
  }, 'bien')] });
}

function abrirCuentaNueva() {
  let rol = 'profesor';
  const u = entrada('', { maxlength: 64 }), c = entrada('', { type: 'password', autocomplete: 'new-password' }), r = h('div');
  const ver = () => meter(vaciar(r), fichas([['profesor', 'Profesorado'], ['admin', 'Administración']], rol, v => { rol = v; ver(); }));
  ver();
  abrirHoja('Crear cuenta', [campo('Usuario', u), campo('Contraseña', c, 'Seis letras o números como mínimo.'), campo('Permisos', r, 'El profesorado edita el calendario. La administración, además, publica las notas y lleva las cuentas.')], { clase: 'corta', pie: [boton('Cancelar', () => cerrarHoja()), boton('Crear', async () => {
    if (!texto(u.value) || c.value.length < 6) { decir('Escribe un usuario y una contraseña de seis caracteres como mínimo.', true); return; }
    if (await hacerCuenta(texto(u.value), 'POST', { username: texto(u.value), password: c.value, rol }, 'Cuenta de ' + texto(u.value) + ' creada.')) cerrarHoja();
  }, 'bien')] });
}
