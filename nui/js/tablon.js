'use strict';
/* El tablón, las notas y las cuentas: todo lo que se lee en el pergamino grande. */

let apartado = 'inicio', cursoNotas = 0;

function pintarRollo() {
  vaciar($('ventanas'));
  const sitio = $('rollo'), antes = sitio.querySelector('.rollo-cuerpo'), misma = antes && antes.dataset.de === Estado.vista + apartado + cursoNotas;
  const arriba = misma ? antes.scrollTop : 0;
  vaciar(sitio);
  const partes = Estado.vista === 'tablon' ? verTablon() : Estado.vista === 'notas' ? verNotas() : verCuentas();
  const cuerpo = h('div.rollo-cuerpo', { 'data-de': Estado.vista + apartado + cursoNotas, tabindex: '-1' }, partes.cuerpo);
  meter(sitio, h('div.rollo.rollo-' + Estado.vista, null, h('header', null, h(partes.titulo.length > 34 ? 'h1.largo' : 'h1', null, partes.titulo), partes.pestanas), cuerpo));
  cuerpo.scrollTop = arriba;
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
    return h('button.puerta.semana', { onclick: () => irA({ vista: 'horario', modo: 'dias', semana: n, dia: Math.floor(a.indice / 7) + 1 === n ? a.indice : (n - 1) * 7 }) }, h('strong', null, 'Horario, ' + n + '.ª semana'),
      h('em', null, 'De ' + meses[0].toLowerCase() + ' a ' + meses[meses.length - 1].toLowerCase() + ', ' + (cuantas === 1 ? '1 clase' : cuantas + ' clases') + (Math.floor(a.indice / 7) + 1 === n ? '. Es la de ahora.' : '')));
  };
  const puerta = (id, dibujo, nombre, debajo, hacer) => h('button.puerta', { onclick: hacer || (() => irApartado(id)) }, lacre({ id: dibujo, giro: 0 }), h('span', null, h('strong', null, nombre), h('em', null, debajo)));
  return h('div.portada', null,
    h('div', null, h('h2', null, 'Hoy, ' + hoy.nombre.toLowerCase() + ' ' + fechaLarga(hoy.real)),
      h('div.hoy-castillo', null, dibujoLuna(hoy.luna), h('p', null, h('strong', null, hoy.cuando + ' en el castillo'), [hoy.evento, hoy.luna, hoy.temperatura == null || hoy.temperatura === '' ? '' : hoy.temperatura + ' °C', cl && cl[0].toLowerCase()].filter(Boolean).join(', ')), cl && icono(cl[1])),
      toca && h('button.toca', { onclick: () => abrirDia(toca.dia) }, h('b', null, toca.antes), ' ', toca.texto),
      h('div.semanas', null, semana(1), semana(2))),
    horas.length > 0 && h('div.horas-dia', null, h('h2', null, 'Las horas del castillo'), h('div.lista-horas', null, horas.map(x => h('div', null, h('i', { style: { background: x[1].colorFondo || '#740001' } }), h('b', null, mayuscula(texto(x[1].texto).toLowerCase())), h('span', null, textoRango(x[1], x[0])))))),
    h('div.puertas', null, h('h2', null, 'En el tablón'),
      puerta('viene', 'otr', 'Lo que viene', viene ? viene.nombre + ', ' + viene.cuando.toLowerCase() + '.' : 'Eventos y clases especiales de las próximas dos semanas.'),
      puerta('normas', 'his', 'Normas de Hogwarts', T.normasApartados.length ? T.normasApartados.length === 1 ? 'Las reglas del castillo.' : 'Las reglas del castillo, en ' + T.normasApartados.length + ' apartados.' : 'Las reglas de convivencia y de rol dentro del castillo.'),
      puerta('optativas', 'enc', 'Optativas', 'Materias optativas y sus avisos.'),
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
  return v ? h('div.articulos', null, h('p.texto', null, v)) : h('p.vacio', null, 'Todavía no hay nada escrito sobre ' + nombre + '.' + (Estado.puedeEditar ? ' Pulsa la pluma de arriba para escribirlo.' : ''));
}

/* ---------- Notas ---------- */

const COLOR_CASA = { Gryffindor: '#740001', Ravenclaw: '#0e1a40', Hufflepuff: '#b98a13', Slytherin: '#1a472a', Otra: '#5c4a3a' };

const conLetras = anyo => lista(ajustesNotas().cursosCalificacionLetras).map(Number).indexOf(Number(anyo)) >= 0;

function rangoNota(valor, anyo) {
  const v = texto(valor).toUpperCase();
  if (!v) return '';
  if (/^[ESAIDT]$/.test(v)) return v;
  const n = parseFloat(v.replace(',', '.')) / (Number(ajustesNotas().calificacionesNumericasMax) || 10) * 100;
  return isNaN(n) ? '' : n >= 100 ? 'E' : n >= 75 ? 'S' : n >= 50 ? 'A' : n >= 35 ? 'I' : n >= 25 ? 'D' : 'T';
}

// El título del boletín suele estar escrito en mayúsculas: en letra de título ya lo parece, y así ocupa menos.
const PROPIOS = /^(hogwarts|magia|hechiceria|hechicería)$/;
const tituloNormal = t => t !== t.toUpperCase() ? t : mayuscula(t.toLowerCase().split(' ').map(p => PROPIOS.test(p) ? mayuscula(p) : p).join(' '));

const LEYENDA = [['E', 'Extraordinario', 'Un 10'], ['S', 'Supera las expectativas', 'De 7,5 a 9,9'], ['A', 'Aceptable', 'De 5 a 7,4'], ['I', 'Insatisfactorio', 'De 3,5 a 4,9'], ['D', 'Desastroso', 'De 2,5 a 3,4'], ['T', 'Troll', 'Menos de 2,5']];
const leyenda = () => h('div.leyenda', null, LEYENDA.map(l => h('span', { title: l[2] }, h('b.nota.n' + l[0], null, l[0]), l[1])));

function verNotas() {
  const a = ajustesNotas(), nb = Estado.cal.tablonSecciones.notasBoletin, v = Estado.notasAlumno;
  if (Estado.puedeEditar) return notasProfesor(nb);
  const listado = texto(v && v.tituloListado || nb.tituloListado), titulo = listado ? tituloNormal(listado) : 'Notas del curso';
  if (MODO === 'web' && !nb.filas.length) return { titulo, cuerpo: h('p.vacio', null, nb.publicado ? 'Las notas ya están publicadas. Cada alumno puede ver las suyas desde el calendario del juego.' : a.msgNoPublicado) };
  if (v && !v.publicado || !v && !nb.publicado) return { titulo, cuerpo: h('p.vacio', null, v && texto(v.mensaje) || a.msgNoPublicado) };
  const debajo = texto(v ? v.anioEscolarLabel : nb.anioEscolarLabel);
  if (v && v.fila) {
    const f = v.fila, cols = lista(v.columnas);
    return { titulo, cuerpo: [h('h2', null, texto(f.nombreIc)), h('p.debajo', null, [ordinal(f.anyo + 'º') + ' curso', f.casa, debajo].filter(Boolean).join(', ')), h('div.mis-notas', null, cols.map(c => notaGrande(c, (f.notas || {})[c], f.anyo))), promocionDe(f), leyenda()] };
  }
  const filas = lista(v ? v.filas : nb.filas), porCurso = v ? v.asignaturasPorCurso || nb.asignaturasPorCurso : nb.asignaturasPorCurso;
  if (!filas.length) return { titulo, cuerpo: h('p.vacio', null, a.msgBoletinPublicadoVacio) };
  const mia = filas.find(f => Estado.visor.characterId && Number(f.characterId) === Number(Estado.visor.characterId));
  if (!cursoNotas) cursoNotas = mia ? mia.anyo : cursosConNotas(filas)[0];
  return { titulo, pestanas: pestanasNotas(cursosConNotas(filas)), cuerpo: [debajo && h('p.debajo', null, debajo), tablaNotas(filas, lista(porCurso[cursoNotas]), mia, false), leyenda()] };
}

const notaGrande = (asig, valor, anyo) => h('div.nota-grande', null, lacre(asignaturaDe(asig)), h('span', null, asig), h('b.nota.n' + rangoNota(valor, anyo), null, texto(valor) || 'Sin nota'));
const promocionDe = f => f.promocion && h('p.promocion', null, f.promocion === 'Si' ? 'Pasa de curso' : 'No pasa de curso');
const cursosConNotas = filas => [7, 6, 5, 4, 3, 2, 1, 0].filter(n => filas.some(f => Number(f.anyo) === n));
const pestanasNotas = cursos => fichas(cursos.slice().reverse().map(n => [n, n ? n + '.º' : 'Sin curso']), cursoNotas, n => { cursoNotas = n; pintarRollo(); }, 'pestanas');

function tablaNotas(filas, asignaturas, mia, edita) {
  const orden = filas.filter(f => Number(f.anyo) === cursoNotas).sort((x, y) => x.casa.localeCompare(y.casa) || x.nombreIc.localeCompare(y.nombreIc));
  if (!orden.length) return h('p.vacio', null, 'No hay alumnos en este curso.');
  return h('div.tabla', null, h('table', null,
    h('thead', null, h('tr', null, h('th', null, 'Alumno'), asignaturas.map(a => h('th', { title: a }, icono(asignaturaDe(a).id), h('span', { lang: 'es' }, asignaturaDe(a).id === 'otr' ? a : asignaturaDe(a).corto))), h('th', null, h('span', null, 'Pasa')))),
    h('tbody', null, orden.map(f => h('tr' + (f === mia ? '.mia' : ''), null,
      h(edita ? 'td.alumno.toca' : 'td.alumno', { style: { '--casa': COLOR_CASA[f.casa] || COLOR_CASA.Otra } }, edita ? h('button', { onclick: () => abrirAlumno(f) }, h('strong', null, f.nombreIc || 'Sin nombre'), h('em', null, f.casa)) : [h('strong', null, f.nombreIc), h('em', null, f.casa)]),
      asignaturas.map(a => h('td', null, edita ? celdaNota(f, a) : h('b.nota.n' + rangoNota(f.notas[a], f.anyo), null, texto(f.notas[a]) || '·'))),
      h('td', null, edita ? h('button.nota', { 'aria-label': 'Pasa de curso', onclick: e => abrirLista(e.currentTarget, [['', 'Sin decidir'], ['Si', 'Sí'], ['No', 'No']], f.promocion, v => cambiarFila(f, 'Cambiar si pasa de curso', x => { x.promocion = v; })) }, f.promocion === 'Si' ? 'Sí' : f.promocion || '·') : f.promocion === 'Si' ? 'Sí' : f.promocion || '·'))))));
}

const indiceFila = f => Estado.cal.tablonSecciones.notasBoletin.filas.indexOf(f);

function cambiarFila(f, que, hacer) {
  const n = indiceFila(f);
  cambiar(que, cal => hacer(cal.tablonSecciones.notasBoletin.filas[n]));
  pintar();
}

function celdaNota(f, asig) {
  if (conLetras(f.anyo)) {
    const letras = lista(ajustesNotas().calificacionesBoletin);
    return h('button.nota.n' + rangoNota(f.notas[asig], f.anyo), { 'aria-label': asig, onclick: e => abrirLista(e.currentTarget, [['', 'Sin nota']].concat(letras.map(l => [l, l])), texto(f.notas[asig]), v => cambiarFila(f, 'Poner una nota', x => { if (v) x.notas[asig] = v; else delete x.notas[asig]; }), 'estrecha') }, texto(f.notas[asig]) || '·');
  }
  const max = Number(ajustesNotas().calificacionesNumericasMax) || 10, n = indiceFila(f);
  const e = entrada(f.notas[asig], { maxlength: 4, 'class': 'nota n' + rangoNota(f.notas[asig], f.anyo), 'aria-label': asig + ', ' + f.nombreIc, onchange: () => {
    const t = e.value.trim().replace(',', '.'), x = parseFloat(t);
    if (t && (isNaN(x) || x < 0 || x > max || !/^\d+(\.\d+)?$/.test(t))) { decir('La nota va de 0 a ' + max + '.', true); e.value = texto(Estado.cal.tablonSecciones.notasBoletin.filas[n].notas[asig]); return; }
    e.value = t;
    e.className = 'nota n' + rangoNota(t, f.anyo);
    cambiar('Poner una nota', cal => { const y = cal.tablonSecciones.notasBoletin.filas[n].notas; if (t) y[asig] = t; else delete y[asig]; });
    pintarAlfeizar();
  } });
  return e;
}

function notasProfesor(nb) {
  const cursos = Estado.editar ? [7, 6, 5, 4, 3, 2, 1, 0].filter(n => n || nb.filas.some(f => !f.anyo)) : cursosConNotas(nb.filas);
  if (cursos.indexOf(cursoNotas) < 0) cursoNotas = cursosConNotas(nb.filas)[0] || cursos[cursos.length - 1] || 1;
  const anio = entrada(nb.anioEscolarLabel, { maxlength: 120, oninput: () => escribir('anio', 'Cambiar el año escolar', cal => { cal.tablonSecciones.notasBoletin.anioEscolarLabel = anio.value; }) });
  const titulo = entrada(nb.tituloListado, { maxlength: 200, oninput: () => escribir('titulo', 'Cambiar el título de las notas', cal => { cal.tablonSecciones.notasBoletin.tituloListado = titulo.value; }) });
  return {
    titulo: texto(nb.tituloListado) ? tituloNormal(texto(nb.tituloListado)) : 'Notas del curso', pestanas: pestanasNotas(cursos),
    cuerpo: [
      h('div.barra-notas', null,
        h('span', null, nb.publicado ? 'Publicadas: cada alumno ya ve las suyas.' : 'Sin publicar: los alumnos todavía no las ven.'),
        Estado.puedePublicar && boton(nb.publicado ? 'Ocultar las notas' : 'Publicar las notas', () => { cambiar(nb.publicado ? 'Ocultar las notas' : 'Publicar las notas', cal => { const x = cal.tablonSecciones.notasBoletin; x.publicado = !x.publicado; }); pintar(); decir('Falta guardar para que se aplique.'); }, nb.publicado ? '' : 'bien'),
        Estado.editar && boton('Añadir alumno', () => abrirAlumno(null))),
      Estado.editar && h('div.dos', null, campo('Título', titulo), campo('Año escolar', anio)),
      nb.filas.length ? tablaNotas(nb.filas, nb.asignaturasPorCurso[cursoNotas] || [], null, Estado.editar) : h('p.vacio', null, 'El boletín está vacío.' + (Estado.editar ? ' Añade alumnos con el botón de arriba.' : ' Pulsa la pluma de arriba para añadir alumnos.')),
      leyenda(),
    ],
  };
}

function abrirAlumno(f) {
  const x = f ? { nombre: f.nombreIc, casa: f.casa, anyo: f.anyo } : { nombre: '', casa: CASAS[0], anyo: cursoNotas || 1 };
  const nombre = entrada(x.nombre, { maxlength: 80 }), casa = h('div'), curso = h('div'), falta = h('p.falta', { role: 'alert' });
  const ver = () => {
    meter(vaciar(casa), fichas(comoOpciones(CASAS.concat(['Otra'])), x.casa, v => { x.casa = v; ver(); }));
    meter(vaciar(curso), fichas([1, 2, 3, 4, 5, 6, 7].map(n => [n, n + '.º']), x.anyo, v => { x.anyo = v; ver(); }));
  };
  ver();
  const n = f && indiceFila(f);
  abrirHoja(f ? 'Cambiar el alumno' : 'Añadir alumno', [campo('Nombre en el rol', nombre), h('div.campo', null, h('span.rotulo', null, 'Casa'), casa), h('div.campo', null, h('span.rotulo', null, 'Curso'), curso), falta], {
    clase: 'corta', pie: [f && boton('Quitar', () => {
      cerrarHoja();
      cambiar('Quitar a ' + f.nombreIc, cal => { const b = cal.tablonSecciones.notasBoletin; b.filas.splice(n, 1); if (f.characterId > 0) b.exclusiones[f.characterId] = true; });
      pintar();
      decir(f.nombreIc + ' ya no está en el boletín. Puedes deshacerlo abajo.');
    }, 'rojo'), boton('Cancelar', () => cerrarHoja()), boton(f ? 'Cambiar' : 'Añadir', () => {
      if (!texto(nombre.value)) { vaciar(falta); meter(falta, 'Escribe el nombre del alumno.'); return; }
      cerrarHoja();
      cambiar(f ? 'Cambiar un alumno' : 'Añadir un alumno', cal => {
        const l = cal.tablonSecciones.notasBoletin.filas;
        const y = f ? l[n] : { characterId: 0, factionIndex: 0, notas: {}, promocion: '' };
        Object.assign(y, { nombreIc: texto(nombre.value), casa: x.casa, anyo: x.anyo });
        if (!f) l.push(y);
      });
      cursoNotas = x.anyo;
      pintar();
    }, 'bien')],
  });
}

/* ---------- Cuentas e historial (solo web) ---------- */

let cuentas = { que: 'usuarios', datos: null, busca: '' };

async function traerCuentas() {
  const que = cuentas.que;
  try {
    const d = que === 'usuarios' ? (await Conexion.pedir('usuarios')).usuarios : (await Conexion.pedir('logs?limit=80&q=' + encodeURIComponent(cuentas.busca))).logs;
    if (cuentas.que !== que) return;
    cuentas.datos = d || [];
  } catch (e) { cuentas.datos = []; decir(e.message, true); }
  if (Estado.vista === 'cuentas') pintarRollo();
}

function verCuentas() {
  if (!Estado.esAdmin) { Estado.vista = 'horario'; setTimeout(pintar); return { titulo: '', cuerpo: null }; }
  if (!cuentas.datos) traerCuentas();
  const d = cuentas.datos;
  const busca = entrada(cuentas.busca, { placeholder: 'Buscar por usuario o cambio', onchange: () => { cuentas.busca = busca.value; cuentas.datos = null; pintarRollo(); } });
  return {
    titulo: 'Cuentas de la web',
    pestanas: fichas([['usuarios', 'Cuentas'], ['logs', 'Historial']], cuentas.que, q => { cuentas = { que: q, datos: null, busca: '' }; pintarRollo(); }, 'pestanas'),
    cuerpo: cuentas.que === 'logs' ? [h('div.en-fila', null, busca, boton('Actualizar', () => { cuentas.busca = busca.value; cuentas.datos = null; pintarRollo(); })), !d ? h('p.vacio', null, 'Buscando…') : !d.length ? h('p.vacio', null, 'No hay nada en el historial con esa búsqueda.') : h('div.historial', null, d.map(l => h('div.hecho', null,
      h('b', null, l.username), h('span', null, texto(l.accion).replace(/_/g, ' ')), h('em', null, new Date(l.fecha).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })), l.detalles && h('small', null, typeof l.detalles === 'string' ? l.detalles : JSON.stringify(l.detalles)))))]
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
