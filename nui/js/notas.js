'use strict';
/* Las notas del curso. No se escriben a mano: quien administra las importa, ya definitivas, de la hoja de notas. */

const COLOR_CASA = { Gryffindor: '#740001', Ravenclaw: '#0e1a40', Hufflepuff: '#b98a13', Slytherin: '#1a472a', Otra: '#5c4a3a' };

// 5.º y 7.º (TIMO y ÉXTASIS) van sobre 100; el resto, sobre 10. En 6.º hay «APTO» y «NO APTO».
const notaMaxima = anyo => Number(anyo) === 5 || Number(anyo) === 7 ? 100 : 10;
const suspensa = (valor, anyo) => /^no apt[oa]$/i.test(texto(valor)) || parseFloat(texto(valor).replace(',', '.')) < notaMaxima(anyo) / 2;

const notaEscrita = v => { v = texto(v); return /^\d+\.\d+$/.test(v) ? v.replace('.', ',') : /^(no )?apt[oa]$/i.test(v) ? mayuscula(v.toLowerCase()) : v; };

// El título del boletín suele estar escrito en mayúsculas: en letra de título ya lo parece, y así ocupa menos.
const PROPIOS = /^(hogwarts|magia|hechiceria|hechicería)$/;
const tituloNormal = t => t !== t.toUpperCase() ? t : mayuscula(t.toLowerCase().split(' ').map(p => PROPIOS.test(p) ? mayuscula(p) : p).join(' '));

const TITULO_CURSO = ['Sin curso', 'Primer curso', 'Segundo curso', 'Tercer curso', 'Cuarto curso', 'Quinto curso', 'Sexto curso', 'Séptimo curso'];

function verNotas() {
  const a = ajustesNotas(), nb = Estado.cal.tablonSecciones.notasBoletin, v = Estado.notasAlumno;
  if (Estado.puedeEditar) return notasProfesor(nb);
  const listado = texto(v && v.tituloListado || nb.tituloListado), titulo = listado ? tituloNormal(listado) : 'Notas del curso';
  if (MODO === 'web' && !nb.filas.length) return { titulo, cuerpo: h('p.vacio', null, nb.publicado ? 'Las notas ya están publicadas. Cada alumno puede ver las suyas desde el calendario del juego.' : a.msgNoPublicado) };
  if (v && !v.publicado || !v && !nb.publicado) return { titulo, cuerpo: h('p.vacio', null, v && texto(v.mensaje) || a.msgNoPublicado) };
  const debajo = texto(v ? v.anioEscolarLabel : nb.anioEscolarLabel), filas = lista(v ? v.filas : nb.filas), nombre = sinTildes(Estado.visor.nombre);
  if (!filas.length) return { titulo, cuerpo: h('p.vacio', null, a.msgBoletinPublicadoVacio) };
  const mia = filas.find(f => Estado.visor.characterId && Number(f.characterId) === Number(Estado.visor.characterId)) || nombre && filas.find(f => sinTildes(f.nombreIc) === nombre);
  return { titulo, cuerpo: [
    debajo && h('p.debajo', null, debajo), mia && misNotas(mia), notasPorCursos(filas, v && v.asignaturasPorCurso || nb.asignaturasPorCurso, mia)] };
}

function misNotas(f) {
  const con = Object.keys(f.notas || {}).filter(a => texto(f.notas[a]));
  return con.length > 0 && h('section.las-mias', null, h('h2', null, 'Tus notas, ' + f.nombreIc),
    h('div.mis-notas', null, con.map(a => h('div.nota-grande', null, lacre(asignaturaDe(a)), h('span', null, a), h('b.nota' + (suspensa(f.notas[a], f.anyo) ? '.mal' : ''), null, notaEscrita(f.notas[a]))))),
    f.promocion && h('p.promocion', null, f.promocion === 'Si' ? 'Pasas de curso' : 'No pasas de curso'));
}

// Un curso detrás de otro, cada uno con su título, sus asignaturas y sus alumnos por orden alfabético.
const notasPorCursos = (filas, porCurso, mia, conVacios) => [1, 2, 3, 4, 5, 6, 7, 0].map(n => {
  const l = filas.filter(f => Number(f.anyo) === n).sort((x, y) => x.nombreIc.localeCompare(y.nombreIc, 'es'));
  return (l.length > 0 || conVacios && n > 0) && h('section.curso-notas', null,
    h('h2', null, TITULO_CURSO[n], h('small', null, l.length ? (l.length === 1 ? '1 alumno' : l.length + ' alumnos') + (n && n !== 6 ? ', notas sobre ' + notaMaxima(n) : '') : 'La hoja de notas no tiene alumnos en este curso')),
    l.length > 0 && tablaNotas(l, delCurso(porCurso, n), mia, TITULO_CURSO[n]));
});

function tablaNotas(l, asignaturas, mia, curso) {
  const pasa = l.some(f => f.promocion);
  return h('div.tabla', null, h('table', { style: { '--columnas': asignaturas.length } },
    h('thead', null, h('tr', null, h('th', null, h('span.al-principio', null, 'Alumno'), h('span.al-bajar', null, curso)), asignaturas.map(a => h('th', { title: a }, lacre(asignaturaDe(a)), h('span.asignatura', { 'data-entero': asignaturaDe(a).id === 'otr' ? a : asignaturaDe(a).corto }))), pasa && h('th', null, h('span', null, 'Pasa')))),
    h('tbody', null, l.map(f => h('tr' + (f === mia ? '.mia' : ''), null,
      h('td.alumno', f.casa !== 'Otra' && { style: { '--casa': COLOR_CASA[f.casa] || COLOR_CASA.Otra } }, h('strong', null, f.nombreIc), f.casa !== 'Otra' && h('em', null, f.casa)),
      asignaturas.map(a => { const v = (f.notas || {})[a]; return h('td', null, h('b.nota' + (!texto(v) ? '.sin' : suspensa(v, f.anyo) ? '.mal' : ''), { title: a }, notaEscrita(v) || '–')); }),
      pasa && h('td', null, f.promocion === 'Si' ? 'Sí' : f.promocion || '·'))))));
}

// Los nombres que no caben en su columna se escriben abreviados («Encant.»); el entero sale al pasar el cursor.
// Si ni así caben, se ponen todos de pie.
const abreviado = nombre => nombre.split(' ').map(p => p.length > 7 ? p.slice(0, 6).replace(/[aeiouáéíóú]+$/, '') + '.' : p).join(' ');
function ajustarNombres() {
  const cuerpo = document.querySelector('.rollo-notas .rollo-cuerpo');
  if (!cuerpo) return;
  const todos = Array.from(cuerpo.querySelectorAll('.asignatura')), sobra = s => s.scrollWidth > s.clientWidth, noCabe = s => s.scrollHeight > s.clientHeight + 1;
  const escribirlos = pasa => { todos.forEach(s => { s.textContent = s.dataset.entero; }); todos.filter(pasa).forEach(s => { s.textContent = abreviado(s.dataset.entero); }); };
  cuerpo.classList.remove('de-pie');
  escribirlos(sobra);
  if (todos.some(sobra)) { cuerpo.classList.add('de-pie'); escribirlos(noCabe); }
}

// Al bajar, las asignaturas se quedan arriba. Llevan detrás el mismo trozo de pergamino que tapan, para que no se vea una banda.
function pegarCabeceras(cuerpo) {
  const rollo = cuerpo.closest('.rollo').getBoundingClientRect(), tope = cuerpo.getBoundingClientRect().top;
  cuerpo.querySelectorAll('.curso-notas thead').forEach(t => {
    const caja = t.parentNode.getBoundingClientRect(), pegada = caja.top < tope - 1 && caja.bottom > tope;
    if (pegada && !t.classList.contains('pegada')) Array.from(t.querySelectorAll('th')).forEach(c => {
      c.style.backgroundSize = rollo.width + 'px ' + rollo.height + 'px';
      c.style.backgroundPosition = (rollo.left - c.getBoundingClientRect().left) + 'px ' + (rollo.top - tope) + 'px';
    });
    t.classList.toggle('pegada', pegada);
  });
}

/* ---------- Profesorado y administración ---------- */

function notasProfesor(nb) {
  const hay = nb.filas.length > 0;
  return {
    titulo: texto(nb.tituloListado) ? tituloNormal(texto(nb.tituloListado)) : 'Notas del curso',
    cuerpo: [
      hay && texto(nb.anioEscolarLabel) && h('p.debajo', null, nb.anioEscolarLabel + (nb.importado ? '. Importadas el ' + fechaLarga(Math.floor(nb.importado / 86400)) + '.' : '')),
      h('div.barra-notas', null,
        hay && h('span', null, nb.publicado ? 'Publicadas: los alumnos ya las ven.' : 'Sin publicar: los alumnos todavía no las ven.'),
        hay && Estado.esAdmin && boton(nb.publicado ? 'Ocultar las notas' : 'Publicar las notas', () => publicarNotas(!nb.publicado), nb.publicado ? '' : 'bien'),
        Estado.esAdmin && boton('Importar notas', () => abrirImportar(), hay ? '' : 'bien')),
      hay ? notasPorCursos(nb.filas, nb.asignaturasPorCurso, null, true) : h('p.vacio', null, 'Todavía no hay notas.' + (Estado.esAdmin ? ' Pulsa «Importar notas» para traer las definitivas de la hoja de notas.' : ' Aparecerán cuando administración las importe de la hoja de notas.')),
    ],
  };
}

async function publicarNotas(si) {
  if (si && !await preguntar('¿Publicar las notas?', 'Todos los alumnos podrán verlas al momento.', [['Cancelar', false], ['Publicar', true, 'bien']])) return;
  try {
    await Conexion.preguntar('notas.publicar', { publicado: si });
    await Conexion.traer();
    decir(si ? 'Notas publicadas.' : 'Notas ocultas: los alumnos ya no las ven.');
  } catch (e) { decir(e.message, true); }
}

// Primero se enseña lo que hay en la hoja; no se cambia nada hasta pulsar «Importar».
function abrirImportar(curso) {
  const caja = h('div'), pie = h('div.en-fila'), titulo = 'Importar notas';
  let publicar = false;
  const cancelar = boton('Cancelar', () => cerrarHoja());
  const poner = (cosas, botones) => { meter(vaciar(caja), cosas); meter(vaciar(pie), [cancelar].concat(botones || [])); };
  const otraHoja = () => boton('Cambiar de hoja', () => pedirHoja(), 'chico');

  // Mientras se espera a Google, el botón no se puede volver a pulsar.
  const conPausa = async (mensaje, hacer) => {
    poner(h('p.explica', null, mensaje));
    try { await hacer(); } catch (e) { poner(h('p.falta', { role: 'alert' }, e.message), [otraHoja(), boton('Probar otra vez', () => mirar(curso))]); }
  };

  function pedirHoja() {
    const enlace = entrada('', { placeholder: 'https://docs.google.com/spreadsheets/…', 'aria-label': 'Enlace de la hoja de notas' });
    poner([h('p.explica', null, 'Pega el enlace de la hoja de cálculo donde lleváis las notas. Solo hace falta una vez. Tiene que poder verla cualquiera que tenga el enlace.'), campo('Hoja de notas', enlace)],
      boton('Usar esta hoja', () => { const v = enlace.value; conPausa('Comprobando la hoja…', async () => { await Conexion.preguntar('notas.hoja', { enlace: v }); await mirar(); }); }, 'bien'));
    if (!conDedo) enlace.focus();
  }

  const mirar = c => conPausa('Leyendo la hoja de notas…', async () => {
    const m = await Conexion.preguntar('notas.ver', { curso: c || '' });
    curso = c;
    if (!m.hoja) { pedirHoja(); return; }
    const otros = m.disponibles.filter(x => x !== m.curso);
    const deOtros = otros.length > 0 && campo(m.encontrado ? 'Otros cursos' : 'Sí están las finales de', fichas(comoOpciones(otros), null, x => mirar(x), 'pequenas'));
    if (!m.encontrado) {
      poner([h('p.explica', null, 'El curso activo es ' + m.curso + ' y la hoja todavía no tiene su pestaña de notas finales. En cuanto esté creada, vuelve a pulsar «Importar notas».'), deOtros], otraHoja());
      return;
    }
    const cuantos = Object.keys(m.porCurso).map(n => h('span', null, n + '.º: ', h('b', null, m.porCurso[n])));
    poner([
      m.curso !== m.activo && h('p.falta', null, 'Ojo: el curso activo es ' + m.activo + '. Estas son las del ' + m.curso + '.'),
      h('p.explica', null, 'Notas finales del curso ' + m.curso + ': ' + (m.alumnos === 1 ? '1 alumno.' : m.alumnos + ' alumnos.') + ' Sustituirán a las que haya ahora.'),
      h('div.cuantos', null, cuantos),
      m.raras.length > 0 && campo('Repasa estas en la hoja, porque se salen de lo normal', h('ul.raras', null, m.raras.map(x => h('li', null, x)))),
      marca('Publicarlas al importar, para que los alumnos las vean ya', publicar, v => { publicar = v; }), deOtros,
    ], [otraHoja(), m.alumnos > 0 && boton('Importar', () => conPausa('Importando las notas…', async () => {
      const r = await Conexion.preguntar('notas.importar', { curso: m.curso, publicar });
      await Conexion.traer();
      cerrarHojas();
      irA({ vista: 'notas' });
      decir('Notas del curso ' + r.curso + ' importadas: ' + r.alumnos + ' alumnos. ' + (r.publicado ? 'Ya están publicadas.' : 'Están sin publicar.'));
    }), 'bien')]);
  });

  abrirHoja(titulo, caja, { clase: 'corta', pie, sinFoco: true });
  mirar(curso);
}
