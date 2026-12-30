'use strict';
/* La vista principal: siete ventanas. Por días, cada ventana es un día; por cursos, cada una es un curso de un mismo día. */

// En la web las horas se enseñan en la zona de quien mira; en el juego, siempre en la de España.
const horaPropia = () => MODO === 'web' && Leido.ahora.desfase !== 0;
const hora = m => deMin(m + (horaPropia() && Estado.horaLocal ? Leido.ahora.desfase : 0));

const zonaPropia = () => texto(Intl.DateTimeFormat().resolvedOptions().timeZone).split('/').pop().replace(/_/g, ' ');

function cambiarZona(local) {
  Estado.horaLocal = local;
  guardado.poner('hora', local ? null : 'espana');
  pintar();
}

const estrecho = () => document.body.classList.contains('estrecho');

const nombreVista = () => (estrecho() || enTableta()) && !Estado.profe ? Estado.curso ? 'Curso: ' + ordinal(Estado.curso) : 'Curso: todos' : Estado.profe ? Estado.profe : Estado.curso ? 'Curso: ' + ordinal(Estado.curso) : 'Todos los cursos';

function pintar() {
  document.body.dataset.vista = Estado.vista;
  document.body.classList.toggle('editando', Estado.editar);
  pintarBarra();
  if (Estado.vista === 'horario') { vaciar($('rollo')); pintarVentanas(); } else pintarRollo();
  pintarAlfeizar();
}

function irA(cambios) {
  const vista = Estado.vista, semana = Estado.semana, modo = Estado.modo;
  Object.assign(Estado, cambios);
  if ('miCurso' in cambios) guardado.poner('curso', Estado.miCurso);
  pintar();
  if (vista !== Estado.vista) scrollTo(0, 0);
  if (Estado.vista === 'horario' && (semana !== Estado.semana || modo !== Estado.modo)) centrar();
}

// En la tableta, lleva la pared hasta la ventana que interesa.
function centrar() {
  // En la ventana de hoy, lo de ahora tiene que verse aunque caiga abajo.
  const toca = document.querySelector('.hoy .vidrio > .ahora');
  if (toca && toca.offsetTop + toca.offsetHeight > toca.parentNode.clientHeight * 0.8) toca.parentNode.scrollTop = toca.offsetTop - toca.parentNode.clientHeight * 0.3;
  if (!enTableta()) return;
  const m = $('muro'), hoy = Leido.ahora.indice, n = Estado.modo === 'cursos' ? CURSOS.indexOf(Estado.curso) : Math.floor(hoy / 7) + 1 === Estado.semana ? hoy % 7 : 0;
  const v = document.querySelectorAll('.ventana')[Math.max(0, n)];
  if (v) m.scrollLeft = v.offsetLeft + v.offsetWidth / 2 - m.clientWidth / 2;
  if (m.scrollHeight > m.clientHeight + 40) m.scrollTop = v ? v.offsetTop - m.clientHeight * 0.2 : 0;
}

/* ---------- Placas de arriba ---------- */

function pintarBarra() {
  const E = Estado, b = vaciar($('barra')), horario = E.vista === 'horario', porCursos = horario && E.modo === 'cursos', movil = enMovil(), dos = estrecho();
  const larga = horario && !porCursos && placa(nombreVista(), elegirVista, null, { 'class': 'placa larga' });
  meter(b, (horario || !dos) && h('nav.izquierda', { 'aria-label': 'Qué se ve' }, !horario ? [] : porCursos ? [
    placa('Volver a la semana', () => irA({ modo: 'dias', curso: '', semana: Math.floor(E.dia / 7) + 1 })),
    h('strong.titulo', null, Leido.dias[E.dia].nombre + ', ' + (E.dia < 7 ? '1.ª' : '2.ª') + ' semana'),
  ] : [
    [1, 2].map(n => {
      const actual = Math.floor(Leido.ahora.indice / 7) + 1 === n, p = placa(n + (movil ? '.ª sem.' : '.ª semana'), () => irA({ semana: n, dia: (n - 1) * 7 + E.dia % 7 }), E.semana === n, { title: actual ? 'La semana de hoy' : null });
      if (actual) p.classList.add('actual');
      return p;
    }),
    placa('Por cursos', () => irA({ modo: 'cursos', dia: movil ? E.dia : diaDeInteres(), curso: E.curso || (movil ? CURSOS[0] : '') })),
    dos && larga,
  ]));
  meter(b, h('nav.centro', { 'aria-label': 'Secciones' }, [['horario', 'Horario'], ['tablon', 'Tablón'], ['notas', 'Notas']].map(v =>
    placa(v[1], () => irA({ vista: v[0] }), E.vista === v[0]))));
  const mes = Leido.dias[Leido.ahora.indice].mes;
  // Con el horario filtrado, los huecos de los demás salen libres: tiene que verse que no está entero.
  const filtro = !porCursos && (E.profe || E.curso && ordinal(E.curso));
  if (horario && (filtro || anioDe(mes))) meter(b, h('p.anio', null, anioDe(mes) && h('b', null, conAnio(mes)),
    filtro ? h('button.filtro', { onclick: () => irA({ curso: '', profe: '' }) }, 'Solo ' + filtro + '. ', h('u', null, 'Ver todas las clases')) : h('span', null, 'Curso ' + E.cal.tablonSecciones.cursoIC)));
  const redonda = (ic, nombre, hacer, clase) => h('button.redonda' + (clase || ''), { title: nombre, 'aria-label': nombre, onclick: hacer }, icono(ic));
  meter(b, h('nav.derecha', { 'aria-label': 'Opciones' },
    !dos && larga,
    E.puedeEditar && redonda('pluma', E.editar ? 'Terminar de editar' : 'Editar', () => irA({ editar: !E.editar }), E.editar ? '.puesta' : ''),
    (E.puedeEditar || E.puedePublicar) && redonda('engranaje', 'Organizar el calendario', () => abrirOrganizar()),
    MODO !== 'fivem' && redonda('llave', E.usuario ? 'Tu cuenta' : 'Entrar', abrirCuenta),
    MODO !== 'web' && h('button.redonda.equis', { title: 'Cerrar', 'aria-label': 'Cerrar el calendario', onclick: cerrarCalendario }, '×')));
}

const diaDeInteres = () => Math.floor(Leido.ahora.indice / 7) + 1 === Estado.semana ? Leido.ahora.indice : (Estado.semana - 1) * 7 + Estado.dia % 7;

function elegirVista() {
  const E = Estado, elegir = c => { cerrarHojas(); irA(c); };
  abrirHoja('¿Qué horario quieres ver?', [
    campo('Un curso', fichas(CURSOS.map(c => [c, ordinal(c)]).concat([['', 'Todos']]), E.profe ? null : E.curso, c => elegir({ curso: c, profe: '' }))),
    Leido.profesores.length ? campo('Las clases de', fichas(comoProfes(Leido.profesores), E.profe || null, p => elegir({ profe: E.profe === p ? '' : p, curso: '' }), 'pequenas')) : null,
    horaPropia() && marca('Enseñar las horas en la mía (' + zonaPropia() + '), no en la de España', E.horaLocal, cambiarZona),
  ], { sinFoco: true });
}

/* ---------- Ventanas ---------- */

function pintarVentanas() {
  const E = Estado, sitio = $('ventanas'), movil = enMovil();
  const arriba = Array.prototype.map.call(sitio.querySelectorAll('.vidrio'), v => v.scrollTop);
  vaciar(sitio);
  const columnas = E.modo === 'cursos' ? CURSOS.map((c, n) => {
    const d = Leido.dias[E.dia];
    return { n, nombre: ordinal(c), debajo: clasesVistas(d, c).length === 1 ? '1 clase' : clasesVistas(d, c).length ? clasesVistas(d, c).length + ' clases' : '', d, curso: c, clases: clasesVistas(d, c), eventos: d.eventos, alNombre: () => irA({ modo: 'dias', curso: c, profe: '', semana: d.semana }), pista: 'Ver la semana de ' + ordinal(c), luz: false };
  }) : Leido.dias.slice((E.semana - 1) * 7, E.semana * 7).map((d, n) => ({
    n, nombre: d.nombre, mes: d.mes, debajo: [d.evento, d.temperatura == null || d.temperatura === '' ? '' : d.temperatura + '°'].filter(Boolean).join(', '), d, clases: clasesVistas(d), eventos: E.profe ? [] : d.eventos, alNombre: () => abrirDia(d.i), pista: 'Ver todo el ' + d.nombre.toLowerCase(), luz: d.hoy,
  }));
  const elegida = E.modo === 'cursos' ? Math.max(0, CURSOS.indexOf(E.curso)) : E.dia % 7;
  const puestas = (movil ? [columnas[elegida]] : columnas).map(c => ({ c, v: sitio.appendChild(ventana(c)) }));
  puestas.forEach((p, k) => {
    const v = p.v.querySelector('.vidrio');
    llenar(v, p.c, false);
    // Si no cabe todo, los ratos libres seguidos se juntan en uno; y si aun así no cabe, se desliza.
    if (v.scrollHeight > v.clientHeight + 12) llenar(v, p.c, true);
    if (arriba[k]) v.scrollTop = arriba[k];
    avisarDeMas(v);
  });
  if (movil) pintarDiasMovil(columnas, elegida);
}

function llenar(vidrio, c, juntar) {
  const puesto = c.clases.concat(c.eventos), piezas = divisionesPuestas().concat(puesto, ratosLibres(puesto.filter(x => !x.fuera), juntar)).sort((a, b) => a.ini - b.ini);
  if (Estado.editar && !c.curso) c.clases.concat(c.eventos).filter(x => !x.fuera).forEach(x => {
    // Detrás de lo que hay a cada hora, un sitio para poner otra: varios cursos pueden tener clase a la vez.
    if (piezas.some(p => p.otra && p.ini === x.ini)) return;
    let n = piezas.length;
    while (n && piezas[n - 1].ini > x.ini) n--;
    piezas.splice(n, 0, { otra: true, ini: x.ini, franja: x.franja });
  });
  meter(vaciar(vidrio), [piezas.map(p => p.otra ? otraClase(p, c) : p.division ? banda(p, c) : p.libre ? ratoLibre(p, c) : p.evento ? cristalEvento(p) : cristal(p, c)),
    !piezas.length && !Estado.editar && h('p.vacia', null, 'Sin clases'),
    Estado.editar && !piezas.some(p => p.libre) && h('button.cristal.nuevo', { onclick: () => abrirFormularioClase(null, c.d.i, c.curso) }, 'Poner clase')]);
}

// Toque de queda, cena obligatoria…: una banda de su color que cruza la ventana a su hora.
function banda(p, c) {
  const s = p.division, E = Estado, a = Leido.ahora, cambiarla = () => abrirFormularioDivision(p.franja.hora, p.n, c.d.i);
  // Se enciende si es lo único que hay en ese momento.
  const ahora = c.d.hoy && a.min >= p.ini && a.min < p.fin && !Leido.franjas.some(f => a.min >= f.ini && a.min < f.fin);
  return h((E.editar ? 'button' : 'div') + '.banda' + (ahora ? '.ahora' : ''), {
    style: { backgroundColor: s.colorFondo || '#740001', color: s.colorTexto || '#fff', fontStyle: s.cursiva ? 'italic' : '' }, title: mayuscula(texto(s.texto).toLowerCase()) + ', de ' + textoRango(s, p.franja),
    onclick: E.editar ? cambiarla : null, oncontextmenu: E.puedeEditar ? ev => menuDivision(ev, p.franja.hora, p.n, cambiarla, pintar) : null,
  }, h('b', null, mayuscula(texto(s.texto).toLowerCase())), s.mostrarHora && h('span', null, textoRango(s, p.franja)));
}

const otraClase = (p, c) => h('button.otra', { title: 'Poner otra clase a las ' + hora(p.ini), onclick: () => abrirFormularioClase(null, c.d.i, '', p.franja, null, p.ini) }, 'Otra a las ' + hora(p.ini));

// Un hueco del horario: cristal fino y sin color. Al editar, pulsarlo pone una clase a esa hora.
function ratoLibre(r, c) {
  const a = Leido.ahora, ahora = c.d.hoy && a.min >= r.ini && a.min < r.fin;
  return h((Estado.editar ? 'button' : 'div') + '.libre' + (ahora ? '.ahora' : ''), Estado.editar ? { title: 'Poner una clase a las ' + hora(r.ini), onclick: () => abrirFormularioClase(null, c.d.i, c.curso, r.franja, null, r.ini) } : null,
    h('b', null, hora(r.ini)), h('span', null, 'a ' + hora(r.fin)), h('em', null, 'Libre'));
}

function ventana(c) {
  const vidrio = h('div.vidrio', { onscroll: () => avisarDeMas(vidrio), ontransitionend: () => avisarDeMas(vidrio), onpointerleave: e => { if (e.pointerType === 'mouse') abrirCristal(vidrio); } });
  return h('section.ventana.v' + c.n + (c.luz ? '.hoy' : '') + '.' + ({ Otoño: 'otono' }[c.d.estacion] || c.d.estacion.toLowerCase()), { 'data-dia': c.d.i, 'data-curso': c.curso, 'aria-label': c.nombre },
    c.luz && [h('i.luz'), h('span.cartel', null, 'Hoy')], !c.curso && h('span.astro', { title: c.d.luna || null }, dibujoLuna(c.d.luna)),
    h('button.nombre', { onclick: c.alNombre, title: c.pista }, c.mes && h('span.mes', null, c.luz && h('i', null, 'Hoy, '), c.mes), h('b', null, c.nombre), c.debajo && h('em', null, c.debajo)),
    vidrio, h('i.mas'));
}

// Los cristales están plegados: hora, dibujo y curso. Al pasar por encima se abre uno, y el que había abierto se pliega.
function abrirCristal(vidrio, pieza) {
  const antes = vidrio.querySelector('.abierto');
  if (!pieza) pieza = vidrio.querySelector('.cristal.ahora');
  if (antes === pieza) return;
  if (antes) antes.classList.remove('abierto');
  if (pieza) pieza.classList.add('abierto');
}

let conElUltimo = 'mouse'; // con qué se ha tocado la pantalla por última vez
document.addEventListener('pointerdown', e => { conElUltimo = e.pointerType; }, true);

// Con el dedo no se puede pasar por encima: el primer toque abre el cristal y el segundo, su ficha.
function plegable(pieza, alPulsar) {
  const abrir = () => abrirCristal(pieza.parentNode, pieza);
  pieza.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !e.buttons) abrir(); });
  pieza.addEventListener('focus', () => { if (conElUltimo === 'mouse') abrir(); });
  pieza.addEventListener('click', () => {
    if (Arrastre.acaba) return;
    if (conElUltimo !== 'mouse' && !pieza.classList.contains('abierto')) { abrir(); setTimeout(() => pieza.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 200); return; }
    alPulsar();
  });
  return pieza;
}

function avisarDeMas(v) {
  v.parentNode.classList.toggle('baja', v.scrollTop > 6);
  v.parentNode.classList.toggle('sigue', v.scrollHeight - v.scrollTop - v.clientHeight > 12);
}

function cristal(c, columna) {
  const ahora = enCurso(c);
  const pieza = h('button.cristal' + (ahora ? '.ahora.abierto' : '') + (c.anulada ? '.anulada' : '') + (c.fuera ? '.fuera' : '') + (c.asig.claro ? '.clara' : '') + (c.asig.id === 'otr' ? '.nombrada' : ''), {
    style: { '--c': c.asig.rgb }, oncontextmenu: Estado.puedeEditar ? e => menuClase(e, c) : null,
    onpointerdown: Estado.editar ? e => Arrastre.empezar(e, c, columna, pieza) : null,
  }, icono(c.asig.id), h('b', { 'data-corto': c.nombre === c.asig.nombre ? c.asig.corto : c.nombre }, hora(c.ini)), h('u', null, c.cursos.indexOf('Todos') >= 0 ? 'Todos' : c.cursos.map(ordinal).join(' ')),
  h('strong', null, c.nombre), h('em', null, c.anulada ? 'Hoy no hay clase' : [c.prof, c.aula].filter(Boolean).join(', ') + (c.solo && Estado.editar ? ' (un solo día)' : '')));
  return plegable(pieza, () => abrirClase(c));
}

function cristalEvento(e) {
  const f = /^#[0-9a-f]{6}$/i.test(e.crudo.colorFondo) ? e.crudo.colorFondo : '#5a4a7a';
  const rgb = [1, 3, 5].map((i, n) => parseInt(f.substr(i, 2), 16) * 0.72 + [46, 46, 58][n] * 0.28);
  // Un cristal claro se comería el texto: se oscurece hasta que se lea bien.
  const k = Math.min(1, 105 / (rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 + 1)), a = Leido.ahora;
  const ahora = Leido.dias[e.dia].hoy && a.min >= e.ini && a.min < e.fin;
  return plegable(h('button.cristal.evento.nombrada' + (ahora ? '.ahora.abierto' : '') + (e.crudo.cursiva ? '.cursiva' : ''), { style: { '--c': rgb.map(x => Math.round(x * k)).join(',') }, oncontextmenu: Estado.puedeEditar ? x => menuEvento(x, e) : null },
    icono(asignaturaDe(e.nombre).id), h('b', { 'data-corto': e.nombre }, hora(e.ini)), h('strong', null, e.nombre)), () => Estado.editar ? abrirFormularioEvento(e) : abrirEvento(e));
}

/* ---------- Mover una clase a otra ventana ---------- */

const Arrastre = {
  acaba: false,
  // Con ratón se arrastra sin más; con el dedo hay que dejarlo un momento quieto, para no confundirlo con deslizar.
  empezar(ev, c, columna, pieza) {
    if (ev.button) return;
    const x = ev.clientX, y = ev.clientY, dedo = ev.pointerType !== 'mouse', muro = $('muro');
    let sombra = null, destino = null, donde = ev, orilla = 0;
    const coger = () => {
      sombra = pieza.cloneNode(true);
      sombra.classList.add('volando');
      sombra.style.width = pieza.offsetWidth + 'px';
      document.body.appendChild(sombra);
      pieza.classList.add('hueco');
      // Al llegar al borde, la pared sigue corriendo.
      if (enTableta()) orilla = setInterval(() => { const k = donde.clientX < 50 ? -14 : donde.clientX > innerWidth - 50 ? 14 : 0; if (k) { muro.scrollLeft += k; llevar(); } }, 20);
      llevar();
    };
    const llevar = () => {
      sombra.style.left = donde.clientX - pieza.offsetWidth / 2 + 'px';
      sombra.style.top = donde.clientY - pieza.offsetHeight / 2 + 'px';
      const bajo = document.elementFromPoint(donde.clientX, donde.clientY), v = bajo && bajo.closest('.ventana, .dias .bola');
      if (v !== destino) {
        if (destino) destino.classList.remove('recibe');
        destino = v;
        if (destino) destino.classList.add('recibe');
      }
    };
    const quieto = dedo && setTimeout(coger, 380);
    const mover = e => {
      donde = e;
      if (sombra) llevar();
      else if (dedo) { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) soltar(); } else if (Math.hypot(e.clientX - x, e.clientY - y) > 12) coger();
    };
    const parar = e => { if (sombra) e.preventDefault(); };
    const soltar = e => {
      clearTimeout(quieto); clearInterval(orilla);
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
      document.removeEventListener('touchmove', parar);
      if (!sombra) return;
      sombra.remove();
      pieza.classList.remove('hueco');
      this.acaba = true;
      setTimeout(() => { this.acaba = false; }, 80);
      if (!destino) return;
      destino.classList.remove('recibe');
      if (e.type === 'pointercancel') return;
      if (columna.curso) this.aCurso(c, columna.curso, destino.dataset.curso);
      else this.aDia(c, +destino.dataset.dia);
    };
    document.addEventListener('touchmove', parar, { passive: false });
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  },
  aDia(c, dia) {
    if (dia === c.dia) return;
    this.hacer(c, dia, copia(c.crudo), c.nombre + ' pasa al ' + DIAS[dia % 7].toLowerCase());
  },
  aCurso(c, de, a) {
    if (de === a || c.cursos.indexOf('Todos') >= 0) return;
    const n = copia(c.crudo);
    n.cursos = c.cursos.filter(x => x !== de && x !== a).concat([a]).sort();
    this.hacer(c, c.dia, n, c.nombre + ' pasa a ' + ordinal(a));
  },
  hacer(c, dia, clase, que) {
    const datos = { franja: c.franja, clase }, ch = choques(dia, datos, c.crudo);
    if (ch.some(x => x.curso)) { decir('No se puede mover: ' + ch.find(x => x.curso).texto, true); return; }
    cambiar(que, () => { quitarClase(c); ponerClase(dia, datos); });
    pintar();
    decir(ch.length ? que + '. Ojo: ' + ch[0].texto : que + '.');
  },
};

/* ---------- Abajo: qué toca ahora, o los cambios sin guardar ---------- */

function pintarAlfeizar() {
  const s = vaciar($('alfeizar')), E = Estado;
  if (hayCambios() || E.editar) {
    const n = E.pasos.length;
    meter(s, h('div.guardar' + (n ? '.pendiente' : ''), { role: 'status' },
      h('span', null, !n ? E.vista === 'horario' ? enMovil() ? 'Pulsa una clase para cambiarla o un hueco para poner otra.' : conDedo ? 'Editando. Pulsa una clase o un hueco. Para mover una clase, mantenla pulsada.' : 'Editando. Pulsa una clase para cambiarla, arrástrala a otra ventana o pulsa un hueco para poner otra.' : 'Editando. Nada se guarda hasta que pulses Guardar.' : n === 1 ? '1 cambio sin guardar' : n + ' cambios sin guardar'),
      n ? [boton('Deshacer', () => { const q = deshacer(); pintar(); decir('Deshecho: ' + q + '.'); }), boton('Guardar', guardarTodo, 'bien')]
        : boton('Terminar', () => irA({ editar: false }))));
    return;
  }
  if (E.vista !== 'horario') return;
  if (horaPropia() && !estrecho()) meter(s, h('button.zona', { title: 'Cambiar entre tu hora y la de España', onclick: () => cambiarZona(!E.horaLocal) }, 'Hora de ' + (E.horaLocal ? zonaPropia() : 'España')));
  if (E.modo === 'cursos' && estrecho()) {
    const elegir = () => { const c = abrirHoja('¿Qué día quieres ver?', null, { clase: 'corta', sinFoco: true }); meter(c, fichasDias([E.dia], d => { cerrarHojas(); irA({ dia: d }); })); };
    meter(s, h('button.ahora-placa', { onclick: elegir }, 'Ver otro día'));
    return;
  }
  if (E.modo === 'cursos') {
    const bola = d => h('button.bola' + (d.i === E.dia ? '.si' : '') + (d.hoy ? '.hoy' : ''), { title: d.nombre + ', ' + d.semana + '.ª semana', 'aria-label': d.nombre + ', ' + d.semana + '.ª semana', onclick: () => irA({ dia: d.i }) }, INICIALES[d.i % 7]);
    meter(s, h('div.bolas', null, h('span', null, '1.ª semana'), Leido.dias.slice(0, 7).map(bola), h('span', null, '2.ª semana'), Leido.dias.slice(7).map(bola)));
    return;
  }
  const a = queToca();
  if (a) meter(s, h('button.ahora-placa' + (a.dentro ? '.dentro' : ''), { onclick: () => abrirDia(a.dia) }, h('b', null, a.antes), ' ', a.texto));
}

// Lo que le toca a quien mira: si no está mirando un curso o a alguien en concreto, lo de su curso.
const vistasDe = d => d.clases.filter(c => !c.fuera && !c.anulada && esDelCurso(c, Estado.curso || !Estado.profe && Estado.miCurso) && (!Estado.profe || c.prof === Estado.profe));

function describir(c) {
  return c.nombre + (Estado.curso ? '' : ' de ' + textoCursos(c.cursos).toLowerCase()) + (c.prof && !Estado.profe ? ' con ' + c.prof : '') + (c.aula ? ', en ' + c.aula : '');
}

function queToca() {
  const a = Leido.ahora, hoy = Leido.dias[a.indice], clases = vistasDe(hoy);
  const dentro = clases.filter(c => a.min >= c.ini && a.min < c.fin);
  if (dentro.length) return { dentro: true, dia: hoy.i, antes: 'Ahora:', texto: dentro.length > 1 ? enlazar(dentro.slice(0, 2).map(c => c.nombre + ' de ' + textoCursos(c.cursos).toLowerCase()).concat(dentro.length > 2 ? [dentro.length - 2 + ' más'] : [])) : describir(dentro[0]) + ', hasta las ' + hora(dentro[0].fin) };
  const luego = clases.find(c => c.ini > a.min);
  if (luego) return { dia: hoy.i, antes: luego.ini - a.min <= 60 ? 'En ' + (luego.ini - a.min) + ' min:' : 'Hoy a las ' + hora(luego.ini) + ':', texto: describir(luego) };
  for (let n = 1; n < 14; n++) {
    const d = Leido.dias[(a.indice + n) % 14], c = vistasDe(d)[0];
    if (c) return { dia: d.i, antes: (n === 1 ? 'Mañana' : 'El ' + d.nombre.toLowerCase() + (n > 6 ? ' ' + new Date((a.dia + n) * 864e5).getUTCDate() : '')) + ' a las ' + hora(c.ini) + ':', texto: describir(c) };
  }
  return null;
}

/* ---------- El tiempo pasa ---------- */

let avisada = '';

function pasarTiempo() {
  if (!Estado.cal || document.hidden) return;
  const antes = Leido.ahora, ahora = reloj(new Date());
  if (antes.min === ahora.min && antes.indice === ahora.indice) return;
  const estaban = Leido.dias[antes.indice].clases.filter(enCurso).length + '/' + antes.indice;
  leer();
  if (Estado.vista === 'horario') {
    if (Leido.dias[ahora.indice].clases.filter(enCurso).length + '/' + ahora.indice !== estaban || antes.indice !== ahora.indice || Leido.dias[ahora.indice].clases.concat(Leido.franjas).concat(divisionesPuestas()).some(c => c.ini === ahora.min || c.fin === ahora.min)) pintarVentanas();
    if (!hayCambios() && !Estado.editar) pintarAlfeizar();
  }
  if (!Estado.curso && !Estado.miCurso && !Estado.profe) return;
  const c = vistasDe(Leido.dias[ahora.indice]).find(x => x.ini - ahora.min > 0 && x.ini - ahora.min <= 10);
  const cual = c && c.dia + '/' + c.ini;
  if (c && cual !== avisada) { avisada = cual; decir('En ' + (c.ini - ahora.min) + ' minutos empieza ' + describir(c) + '.'); }
}

/* ---------- Móvil: una ventana cada vez ---------- */

function pintarDiasMovil(columnas, elegida) {
  const E = Estado, cual = n => E.modo === 'cursos' ? { curso: CURSOS[n] } : { dia: (E.semana - 1) * 7 + n };
  $('ventanas').appendChild(h('nav.dias', { 'aria-label': 'Elegir ventana' }, columnas.map((c, n) =>
    h('button.bola' + (n === elegida ? '.si' : '') + (c.luz ? '.hoy' : ''), { 'aria-label': c.nombre, 'data-dia': c.d.i, 'data-curso': c.curso, onclick: () => irA(cual(n)) }, E.modo === 'cursos' ? ordinal(CURSOS[n]) : INICIALES[n]))));
}

(() => {
  let x = 0, y = 0;
  document.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
    if (!enMovil() || hojas.length || Estado.vista !== 'horario' || Math.abs(dx) < 60 || Math.abs(dy) > 50) return;
    const paso = dx < 0 ? 1 : -1;
    if (Estado.modo === 'cursos') { const n = CURSOS.indexOf(Estado.curso) + paso; if (CURSOS[n]) irA({ curso: CURSOS[n] }); return; }
    const d = (Estado.dia + paso + 14) % 14;
    irA({ dia: d, semana: Math.floor(d / 7) + 1 });
  }, { passive: true });
})();

// Con ratón, la rueda desliza la pared de lado cuando lo de debajo no tiene más que bajar.
$('muro').addEventListener('wheel', e => {
  const v = e.target.closest && e.target.closest('.vidrio');
  if (!enTableta() || e.deltaX || v && v.scrollHeight > v.clientHeight + 12) return;
  $('muro').scrollLeft += e.deltaY;
}, { passive: true });
