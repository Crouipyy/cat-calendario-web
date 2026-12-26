'use strict';
/* Optativas: apuntarse con el formulario de siempre, sin salir de aquí, y ver quién está en cada una. */

const Optativas = { que: 'lista', preguntas: null, lista: null, enviado: null, asignatura: '', curso: 0, pedido: {}, fallo: {} };

// Pide algo una sola vez y repinta cuando llega. Mientras tanto no devuelve nada.
function traerOptativas(que, datos) {
  const cual = que === 'optativas.ver' ? 'preguntas' : 'lista', O = Optativas;
  if (O.pedido[cual]) return;
  O.pedido[cual] = true;
  O.fallo[cual] = '';
  Conexion.preguntar(que, datos).then(d => { O[cual] = d; }, e => { O.fallo[cual] = e.message; }).then(() => {
    O.pedido[cual] = false;
    if (Estado.vista === 'tablon' && apartado === 'optativas' && !Estado.editar) pintarRollo();
  });
}

const falloOptativas = (cual, otraVez) => h('div.vacio', null, h('p', null, Optativas.fallo[cual]), boton('Probar otra vez', otraVez));

function verOptativas() {
  const O = Optativas;
  if (MODO === 'fivem') return null;
  if (!Estado.puedeEditar) return formularioOptativas();
  return [fichas([['lista', 'Quién está apuntado'], ['apuntarse', 'Apuntarse']], O.que, v => { O.que = v; pintarRollo(); }, 'pestanas'), O.que === 'lista' ? listaOptativas() : formularioOptativas()];
}

// «Aritmancia (Asignatura de Entorno…)» se queda en «Aritmancia».
const optativaCorta = o => texto(o).split(' (')[0];

/* ---------- Apuntarse ---------- */

// La hoja y el formulario no llaman igual a todas. Si alguna no se reconoce, no se marca ninguna: enviar solo una parte borraría el resto.
function lasDelFormulario(suyas, opciones) {
  const r = lista(suyas).map(v => {
    const a = asignaturaDe(v).id, n = sinTildes(optativaCorta(v));
    return opciones.find(o => sinTildes(optativaCorta(o)) === n || a !== 'otr' && asignaturaDe(o).id === a);
  });
  return r.indexOf(undefined) < 0 ? r : [];
}

function formularioOptativas() {
  const O = Optativas, P = O.preguntas;
  if (O.fallo.preguntas) return falloOptativas('preguntas', () => { traerOptativas('optativas.ver'); pintarRollo(); });
  if (!P) { traerOptativas('optativas.ver'); return h('p.vacio', null, 'Abriendo el formulario…'); }
  if (O.enviado) {
    return h('div.vacio', null, h('h2', null, 'Apuntado'), h('p', null, O.enviado.alumno + ' queda en ' + enlazar(O.enviado.optativas.map(optativaCorta)) + '. Si cambias de idea, envíalo otra vez: vale lo último.'), boton('Cambiar la elección', () => { O.enviado = null; pintarRollo(); }));
  }
  const C = P.campos, yo = P.yo || {}, deAntes = JSON.parse(guardado.leer('optativas') || '{}');
  // Solo se da por bueno lo que el formulario admite.
  const valido = (k, v) => C[k] && (!C[k].opciones.length || C[k].opciones.indexOf(v) >= 0) ? v : '';
  const x = O.a_medias = O.a_medias || {
    discord: deAntes.discord || '', alumno: valido('alumno', yo.alumno) || valido('alumno', deAntes.alumno), casa: valido('casa', yo.casa) || valido('casa', deAntes.casa),
    curso: valido('curso', yo.curso) || valido('curso', deAntes.curso), optativas: lasDelFormulario(yo.optativas, C.optativas.opciones), motivo: '',
  };
  const falta = h('p.falta', { role: 'alert' }), corto = (k, attr) => { const e = entrada(x[k], Object.assign({ maxlength: 100, oninput: () => { x[k] = e.value; } }, attr)); return e; };
  const elegir = k => { const caja = h('div'), ver = () => meter(vaciar(caja), fichas(C[k].opciones.map(o => [o, k === 'curso' && /^[1-7]/.test(o) ? o[0] + '.º' : o]), x[k], v => { x[k] = v; ver(); })); ver(); return caja; };
  const motivo = h('textarea', { rows: 3, maxlength: 1000, oninput: () => { x.motivo = motivo.value; } });
  motivo.value = x.motivo;

  const enviar = async ev => {
    ev.preventDefault();
    vaciar(falta);
    const queFalta = C.discord && C.discord.obligatoria && !texto(x.discord) ? 'Escribe tu nombre en Discord.' : !x.alumno ? 'Elige tu personaje.' : C.casa && C.casa.obligatoria && !x.casa ? 'Elige la casa.'
      : C.curso && C.curso.obligatoria && !x.curso ? 'Elige el curso.' : !x.optativas.length && C.optativas.obligatoria ? 'Marca al menos una optativa.' : '';
    if (queFalta) { meter(falta, queFalta); return; }
    mandar.disabled = true;
    meter(vaciar(mandar), 'Enviando…');
    try {
      const r = await Conexion.preguntar('optativas.apuntar', copia(x));
      guardado.poner('optativas', JSON.stringify({ discord: x.discord, alumno: x.alumno, casa: x.casa, curso: x.curso }));
      if (P.yo && P.yo.alumno === x.alumno) P.yo.optativas = x.optativas.slice();
      O.enviado = r;
      O.a_medias = O.lista = null;
      pintarRollo();
      decir('Ya estás apuntado.');
    } catch (e) {
      mandar.disabled = false;
      meter(vaciar(mandar), 'Enviar');
      meter(falta, e.message);
    }
  };
  const mandar = h('button.boton.bien', { type: 'submit' }, 'Enviar');
  return h('form.apuntarse', { onsubmit: enviar, novalidate: true },
    h('h2', null, 'Apuntarse a las optativas'),
    yo.alumno && lista(yo.optativas).length > 0 && h('p.ahora-en', null, 'Ahora mismo ' + yo.alumno + ' está en ' + enlazar(lista(yo.optativas)) + '.'),
    h('p.explica', null, 'Marca todas las que quieras cursar, también las que ya tenías: lo que envíes sustituye a lo anterior.'),
    yo.aviso && h('p.falta', null, yo.aviso),
    h('div.dos', null, campo('Tu personaje', yo.fijo ? h('p.fijo', null, yo.alumno) : desplegable(comoOpciones(C.alumno.opciones), x.alumno, v => { x.alumno = v; }, { 'aria-label': 'Tu personaje' })),
      C.discord && campo('Tu nombre en Discord', corto('discord'))),
    h('div.dos', null, C.casa && campo('Casa', elegir('casa')), C.curso && campo('Curso', elegir('curso'))),
    campo('Optativas', h('div.casillas', null, C.optativas.opciones.map(o => marca(o === optativaCorta(o) ? o : h('span', null, optativaCorta(o), h('small', null, o.slice(optativaCorta(o).length + 2).replace(/\)$/, ''))), x.optativas.indexOf(o) >= 0, si => { x.optativas = x.optativas.filter(y => y !== o).concat(si ? [o] : []); })))),
    C.motivo && campo('Si te quitas de alguna, cuenta por qué', motivo),
    falta, h('div.en-fila.enviar', null, mandar, MODO === 'web' && h('a', { href: P.enlace, target: '_blank', rel: 'noopener' }, 'Abrirlo en Google')));
}

/* ---------- Quién está apuntado (profesorado) ---------- */

function listaOptativas() {
  const O = Optativas, L = O.lista, otraVez = () => { O.lista = null; traerOptativas('optativas.lista', { denuevo: true }); pintarRollo(); };
  if (O.fallo.lista) return falloOptativas('lista', otraVez);
  if (!L) { traerOptativas('optativas.lista', {}); return h('p.vacio', null, 'Leyendo la hoja…'); }
  if (!L.hoja) return h('div.vacio', null, h('p', null, Estado.esAdmin ? 'Falta decir cuál es la hoja de notas, que es donde se apuntan las respuestas.' : 'Todavía no se sabe cuál es la hoja de notas. Alguien de administración tiene que ponerla en el apartado de notas.'),
    Estado.esAdmin && boton('Poner la hoja', () => abrirImportar(), 'bien'));
  // Una fila por alumno y una columna por asignatura, agrupados por curso. Pulsar una asignatura deja solo a los suyos.
  const alumnos = lista(L.alumnos).slice().sort((x, y) => x.curso - y.curso || x.nombre.localeCompare(y.nombre, 'es')), asignaturas = lista(L.asignaturas);
  const esta = (x, a) => lista(x.optativas).indexOf(a) >= 0, cursos = alumnos.map(x => x.curso).filter((c, n, l) => l.indexOf(c) === n);
  if (asignaturas.indexOf(O.asignatura) < 0) O.asignatura = '';
  if (cursos.indexOf(O.curso) < 0) O.curso = 0;
  const delCursoElegido = alumnos.filter(x => !O.curso || x.curso === O.curso), vistos = delCursoElegido.filter(x => !O.asignatura || esta(x, O.asignatura));
  const elegir = cambio => { Object.assign(O, cambio); pintarRollo(); };
  const comentario = x => abrirHoja('Comentario de ' + x.nombre, h('p.texto', null, '«' + x.comentario + '»'), { clase: 'corta' });
  return [
    h('div.barra-notas', null, fichas([[0, 'Todos']].concat(cursos.map(c => [c, c + '.º'])), O.curso, c => elegir({ curso: c }), 'juntas'), boton('Actualizar', otraVez, 'chico')),
    h('p.debajo', null, (vistos.length === 1 ? '1 alumno' : vistos.length + ' alumnos') + (O.asignatura ? ' en ' + O.asignatura + '. Pulsa otra vez la asignatura para verlos a todos.' : '. Pulsa una asignatura para ver solo a los suyos.')),
    h('div.tabla.tabla-optativas', null, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Alumno'), asignaturas.map(a => h('th' + (a === O.asignatura ? '.elegida' : ''), null,
        h('button', { title: a, 'aria-pressed': String(a === O.asignatura), onclick: () => elegir({ asignatura: a === O.asignatura ? '' : a }) }, icono(asignaturaDe(a).id), h('span', null, asignaturaDe(a).id === 'otr' ? a : asignaturaDe(a).corto), h('b', null, String(delCursoElegido.filter(x => esta(x, a)).length))))),
      h('th.cuando', null, 'Respondió'))),
      cursos.filter(c => vistos.some(x => x.curso === c)).map(c => h('tbody', null,
        h('tr.grupo', null, h('td', { colspan: String(asignaturas.length + 2) }, c + '.º curso', h('small', null, String(vistos.filter(x => x.curso === c).length)))),
        vistos.filter(x => x.curso === c).map(x => h('tr' + (lista(x.optativas).length ? '' : '.ninguna'), null,
          h('td.alumno', null, h('strong', null, x.nombre), x.comentario ? h('button.comentario', { onclick: () => comentario(x) }, 'Ver comentario') : !lista(x.optativas).length && h('em', null, 'Ninguna optativa')),
          asignaturas.map(a => h('td' + (a === O.asignatura ? '.elegida' : ''), null, esta(x, a) ? h('i.si', { role: 'img', 'aria-label': 'Sí' }) : null)),
          h('td.cuando', null, texto(x.fecha).split(' ')[0]))))))),
    !vistos.length && h('p.vacio', null, 'No hay nadie apuntado a ' + O.asignatura + '.'),
  ];
}
