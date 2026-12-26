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
  guardado.poner('curso', Estado.curso);
  guardado.poner('profe', Estado.profe);
  pintar();
  if (vista !== Estado.vista) scrollTo(0, 0);
  if (Estado.vista === 'horario' && (semana !== Estado.semana || modo !== Estado.modo)) centrar();
}

// En la tableta, lleva la pared hasta la ventana que interesa.
function centrar() {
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
    placa('Volver a la semana', () => irA({ modo: 'dias', semana: Math.floor(E.dia / 7) + 1 })),
    h('strong.titulo', null, Leido.dias[E.dia].nombre + ', ' + (E.dia < 7 ? '1.ª' : '2.ª') + ' semana'),
  ] : [
    [1, 2].map(n => placa(n + (movil ? '.ª sem.' : '.ª semana'), () => irA({ semana: n, dia: (n - 1) * 7 + E.dia % 7 }), E.semana === n)),
    placa('Por cursos', () => irA({ modo: 'cursos', dia: movil ? E.dia : diaDeInteres(), curso: E.curso || (movil ? CURSOS[0] : '') })),
    dos && larga,
  ]));
  meter(b, h('nav.centro', { 'aria-label': 'Secciones' }, [['horario', 'Horario'], ['tablon', 'Tablón'], ['notas', 'Notas']].map(v =>
    placa(v[1], () => irA({ vista: v[0] }), E.vista === v[0]))));
  const redonda = (ic, nombre, hacer, clase) => h('button.redonda' + (clase || ''), { title: nombre, 'aria-label': nombre, onclick: hacer }, icono(ic));
  meter(b, h('nav.derecha', { 'aria-label': 'Opciones' },
    !dos && larga,
    E.puedeEditar && redonda('pluma', E.editar ? 'Terminar de editar' : 'Editar', () => irA({ editar: !E.editar }), E.editar ? '.puesta' : ''),
    (E.puedeEditar || E.puedePublicar) && redonda('engranaje', 'Organizar el calendario', () => abrirOrganizar()),
    MODO === 'web' && redonda('llave', E.usuario ? 'Tu cuenta' : 'Entrar', abrirCuenta),
    MODO !== 'web' && h('button.redonda.equis', { title: 'Cerrar', 'aria-label': 'Cerrar el calendario', onclick: cerrarCalendario }, '×')));
}

const diaDeInteres = () => Math.floor(Leido.ahora.indice / 7) + 1 === Estado.semana ? Leido.ahora.indice : (Estado.semana - 1) * 7 + Estado.dia % 7;

function elegirVista() {
  const E = Estado, elegir = c => { cerrarHojas(); irA(c); };
  abrirHoja('¿Qué horario quieres ver?', [
    campo('Un curso', fichas(CURSOS.map(c => [c, ordinal(c)]).concat([['', 'Todos']]), E.profe ? null : E.curso, c => elegir({ curso: c, profe: '' }))),
    Leido.profesores.length ? campo('Las clases de', fichas(comoOpciones(Leido.profesores), E.profe || null, p => elegir({ profe: E.profe === p ? '' : p, curso: '' }), 'pequenas')) : null,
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
    return { n, nombre: ordinal(c), debajo: clasesVistas(d, c).length === 1 ? '1 clase' : clasesVistas(d, c).length ? clasesVistas(d, c).length + ' clases' : '', d, curso: c, clases: clasesVistas(d, c), eventos: [], alNombre: () => irA({ modo: 'dias', curso: c, profe: '', semana: d.semana }), pista: 'Ver la semana de ' + ordinal(c), luz: false };
  }) : Leido.dias.slice((E.semana - 1) * 7, E.semana * 7).map((d, n) => ({
    n, nombre: d.nombre, debajo: (d.evento || d.mes) + (d.temperatura == null || d.temperatura === '' ? '' : ', ' + d.temperatura + '°'), d, clases: clasesVistas(d), eventos: E.profe ? [] : d.eventos, alNombre: () => abrirDia(d.i), pista: 'Ver todo el ' + d.nombre.toLowerCase(), luz: d.hoy,
  }));
  const elegida = E.modo === 'cursos' ? Math.max(0, CURSOS.indexOf(E.curso)) : E.dia % 7;
  const masLlena = Math.max.apply(null, columnas.map(c => c.clases.length + c.eventos.length + (E.editar ? 0.6 : 0)));
  const alto = movil ? (masLlena > 5 ? 'medio' : 'alto') : masLlena <= 5 && (E.curso || E.profe || E.modo === 'cursos' || masLlena <= 3) ? 'alto' : masLlena <= (E.curso || E.modo === 'cursos' ? 7 : 6) ? 'medio' : 'bajo';
  (movil ? [columnas[elegida]] : columnas).forEach((c, k) => {
    const v = ventana(c, alto);
    sitio.appendChild(v);
    const vidrio = v.querySelector('.vidrio');
    if (arriba[k]) vidrio.scrollTop = arriba[k];
    avisarDeMas(vidrio);
  });
  if (movil) pintarDiasMovil(columnas, elegida);
}

function ventana(c, alto) {
  const piezas = c.clases.concat(c.eventos).sort((a, b) => a.ini - b.ini);
  const vidrio = h('div.vidrio', { onscroll: () => avisarDeMas(vidrio) },
    piezas.map(p => p.evento ? cristalEvento(p, alto) : cristal(p, alto, c)),
    !piezas.length && !Estado.editar && h('p.vacia', null, 'Sin clases'),
    Estado.editar && h('button.cristal.nuevo', { onclick: () => abrirFormularioClase(null, c.d.i, c.curso) }, 'Poner clase'));
  return h('section.ventana.v' + c.n + (c.luz ? '.hoy' : '') + '.' + ({ Otoño: 'otono' }[c.d.estacion] || c.d.estacion.toLowerCase()), { 'data-dia': c.d.i, 'data-curso': c.curso, 'aria-label': c.nombre },
    c.luz && h('i.luz'), !c.curso && h('span.astro', { title: c.d.luna || null }, dibujoLuna(c.d.luna)),
    h('button.nombre', { onclick: c.alNombre, title: c.pista }, h('b', null, c.nombre), c.debajo && h('em', null, c.debajo)),
    vidrio, h('i.mas'));
}

function avisarDeMas(v) {
  v.parentNode.classList.toggle('sigue', v.scrollHeight - v.scrollTop - v.clientHeight > 12);
}

function cristal(c, alto, columna) {
  const ahora = enCurso(c), conCurso = !Estado.curso && Estado.modo !== 'cursos';
  const nombre = alto === 'bajo' ? c.nombre === c.asig.nombre ? c.asig.corto : c.nombre : c.nombre;
  const pieza = h('button.cristal.con-globo.' + alto + (ahora ? '.ahora' : '') + (c.anulada ? '.anulada' : '') + (c.fuera ? '.fuera' : ''), {
    style: { '--c': c.asig.rgb }, oncontextmenu: Estado.puedeEditar ? e => menuClase(e, c) : null,
    onclick: () => { if (!Arrastre.acaba) abrirClase(c); },
    onpointerdown: Estado.editar ? e => Arrastre.empezar(e, c, columna, pieza) : null,
  }, icono(c.asig.id), h('b', null, hora(c.ini)), conCurso && h('u', null, c.cursos.indexOf('Todos') >= 0 ? 'Todos' : c.cursos.map(ordinal).join(' ')),
  h('strong', null, nombre), c.anulada ? h('em', null, 'Hoy no hay clase') : h('em', null, c.prof, c.solo && Estado.editar ? ' (un solo día)' : ''));
  pieza.globo = () => [h('strong', null, c.nombre), h('p', null, hora(c.ini) + ' a ' + hora(c.fin) + ', ' + textoCursos(c.cursos).toLowerCase()), c.prof && h('p', null, 'Con ' + c.prof), c.aula && h('p', null, 'En ' + c.aula), c.solo && h('p', null, 'Solo el ' + c.solo.split('-').reverse().slice(0, 2).join('/')), c.nota && h('em', null, c.nota)];
  return pieza;
}

function cristalEvento(e, alto) {
  const f = /^#[0-9a-f]{6}$/i.test(e.crudo.colorFondo) ? e.crudo.colorFondo : '#5a4a7a';
  const rgb = [1, 3, 5].map((i, n) => parseInt(f.substr(i, 2), 16) * 0.72 + [46, 46, 58][n] * 0.28);
  // Un cristal claro se comería el texto: se oscurece hasta que se lea bien.
  const k = Math.min(1, 105 / (rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 + 1));
  const pieza = h('button.cristal.con-globo.evento.' + alto + (e.crudo.cursiva ? '.cursiva' : ''), { style: { '--c': rgb.map(x => Math.round(x * k)).join(',') }, oncontextmenu: Estado.puedeEditar ? x => menuEvento(x, e) : null, onclick: () => Estado.editar ? abrirFormularioEvento(e) : abrirEvento(e) },
    icono(asignaturaDe(e.nombre).id), h('b', null, hora(e.ini)), h('strong', null, e.nombre));
  pieza.globo = () => [h('strong', null, e.nombre), h('p', null, 'Evento, de ' + hora(e.ini) + ' a ' + hora(e.fin))];
  return pieza;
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
      quitarGlobo();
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
      h('span', null, !n ? E.vista === 'horario' ? enMovil() ? 'Pulsa una clase para cambiarla, o mantenla pulsada para llevarla a otro día.' : conDedo ? 'Editando. Pulsa una clase, o mantenla pulsada para llevarla a otra ventana.' : 'Editando. Pulsa una clase para cambiarla o arrástrala a otra ventana.' : 'Editando. Nada se guarda hasta que pulses Guardar.' : n === 1 ? '1 cambio sin guardar' : n + ' cambios sin guardar'),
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

const vistasDe = d => d.clases.filter(c => !c.fuera && !c.anulada && esDelCurso(c, Estado.curso) && (!Estado.profe || c.prof === Estado.profe));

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
    if (Leido.dias[ahora.indice].clases.filter(enCurso).length + '/' + ahora.indice !== estaban || antes.indice !== ahora.indice || Leido.dias[ahora.indice].clases.some(c => c.ini === ahora.min || c.fin === ahora.min)) pintarVentanas();
    if (!hayCambios() && !Estado.editar) pintarAlfeizar();
  }
  if (!Estado.curso && !Estado.profe) return;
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
