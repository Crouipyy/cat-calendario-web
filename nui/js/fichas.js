'use strict';
/* Pergaminos que se abren sobre las ventanas: el día entero, una clase, y los formularios para cambiarlos. */

const enDia = (d, mayus) => (mayus ? d.nombre : d.nombre.toLowerCase()) + ' de la ' + d.semana + '.ª semana';

function tras(que, hacer) {
  const si = cambiar(que, hacer);
  pintar();
  return si;
}

/* ---------- Una clase ---------- */

function quitarUna(c) {
  tras('Quitar ' + c.nombre, () => quitarClase(c));
  decir('Has quitado ' + c.nombre + '. Puedes deshacerlo abajo.');
}

function anularUna(c) {
  const d = Leido.dias[c.dia];
  tras(c.anulada ? 'Volver a poner la clase' : 'Anular la clase de un día', () => {
    const l = lista(c.crudo.sinClase).filter(f => f !== d.fecha);
    c.crudo.sinClase = c.anulada ? l : l.concat([d.fecha]);
    if (!c.crudo.sinClase.length) delete c.crudo.sinClase;
  });
}

const textoAnular = c => c.anulada ? 'Sí hay clase' : (Leido.dias[c.dia].hoy ? 'Hoy' : 'Ese día') + ' no hay clase';
const sePuedeAnular = c => !c.fuera && Leido.dias[c.dia].real >= Leido.ahora.dia;

// Con el dedo no hay botón derecho: mantener pulsado sirve para mover.
const conElDedo = ev => { if (ev.pointerType && ev.pointerType !== 'mouse') { ev.preventDefault(); return true; } return false; };

function menuDivision(ev, franja, n, cambiarla, volver) {
  if (conElDedo(ev)) return;
  abrirMenu(ev, [['Cambiar', cambiarla], ['Quitar', () => { quitarDivision(franja, n); if (volver) volver(); }]]);
}

function menuClase(ev, c, volver) {
  if (conElDedo(ev)) return;
  const y = hacer => () => { hacer(); if (volver) volver(); };
  abrirMenu(ev, [['Ver la clase', () => abrirClase(c)], ['Cambiar', () => abrirFormularioClase(c, c.dia)], ['Otra clase a esta hora', () => abrirFormularioClase(null, c.dia, '', c.franja, null, c.ini)], ['Poner otra igual', () => abrirFormularioClase(c, c.dia, '', '', true)],
    sePuedeAnular(c) && [textoAnular(c), y(() => anularUna(c))], ['Quitar', y(() => quitarUna(c))]]);
}

function menuEvento(ev, e, volver) {
  if (conElDedo(ev)) return;
  abrirMenu(ev, [['Cambiar', () => abrirFormularioEvento(e)], ['Quitar', () => { quitarEvento(e); if (volver) volver(); }]]);
}

function quitarEvento(e) {
  tras('Quitar el evento', () => sacarEvento(e));
  decir('Evento quitado. Puedes deshacerlo abajo.');
}

const sacarEvento = e => cambiarEventos(e.dia, e.franja, l => { const n = l.findIndex(y => firma(y) === firma(e.crudo)); if (n >= 0) l.splice(n, 1); });

function abrirClase(c) {
  const d = Leido.dias[c.dia], E = Estado, falta = d.real - Leido.ahora.dia;
  const cuando = c.fuera ? 'Solo el ' + c.solo.split('-').reverse().slice(0, 2).join('/') : (falta === 0 ? 'Hoy' : falta === 1 ? 'Mañana' : falta < 0 ? 'Este ' + d.nombre.toLowerCase() : 'El ' + d.nombre.toLowerCase() + ' ' + fechaLarga(d.real));
  const fila = (n, v) => v && h('div.dato', null, h('span', null, n), h('b', null, v));
  const local = horaPropia() && E.horaLocal ? 'Son las ' + deMin(c.ini) + ' en España.' : '';
  abrirHoja(c.nombre, [
    c.anulada && h('p.sello-rojo', null, 'Este ' + d.nombre.toLowerCase() + ' no hay clase'),
    fila('Profesor', c.prof), fila('Curso', textoCursos(c.cursos)), fila('Hora', hora(c.ini) + ' a ' + hora(c.fin)),
    fila('Día', c.solo ? 'Solo una vez' : 'Cada dos semanas, el ' + enDia(d)), fila('Aula', c.aula),
    c.nota && h('p.nota', null, c.nota), local && h('p.chica', null, local),
  ], {
    clase: 'ficha-clase', lacre: lacre(c.asig, 'grande'), debajo: cuando + ' a las ' + hora(c.ini), sinFoco: true,
    pie: E.puedeEditar && [
      boton('Quitar', () => { cerrarHoja(); quitarUna(c); }, 'rojo'),
      sePuedeAnular(c) && boton(textoAnular(c), () => { cerrarHoja(); anularUna(c); }),
      !c.fuera && boton('Otra a esta hora', () => { cerrarHoja(); abrirFormularioClase(null, c.dia, '', c.franja, null, c.ini); }),
      boton('Poner otra igual', () => { cerrarHoja(); abrirFormularioClase(c, c.dia, '', '', true); }),
      boton('Cambiar', () => { cerrarHoja(); abrirFormularioClase(c, c.dia); }, 'bien'),
    ],
  });
}

function abrirEvento(e) {
  const d = Leido.dias[e.dia];
  abrirHoja(e.nombre, null, { clase: 'corta', debajo: enDia(d, true) + ', de ' + hora(e.ini) + ' a ' + hora(e.fin), sinFoco: true, pie: Estado.puedeEditar && [boton('Cambiar', () => { cerrarHoja(); abrirFormularioEvento(e); }, 'bien')] });
}

/* ---------- El día entero ---------- */

function abrirDia(i) {
  const cuerpo = abrirHoja(Leido.dias[i].nombre, null, {
    clase: 'dia', debajo: Leido.dias[i].semana + '.ª semana. ' + (Leido.dias[i].hoy ? 'Es hoy.' : 'Toca el ' + fechaLarga(Leido.dias[i].real) + '.') + (horaPropia() ? ' Las horas son las de ' + (Estado.horaLocal ? zonaPropia() : 'España') + '.' : ''), sinFoco: true,
    pie: [boton('Verlo por cursos', () => { cerrarHojas(); irA({ modo: 'cursos', dia: i }); }), Estado.puedeEditar && boton(Estado.editar ? 'Dejar de editar' : 'Editar este día', () => { irA({ editar: !Estado.editar }); cerrarHoja(); abrirDia(i); })],
  });
  pintarDia(cuerpo, i);
}

function pintarDia(cuerpo, i) {
  const d = Leido.dias[i], E = Estado, otra = () => { pintar(); pintarDia(cuerpo, i); };
  const luego = hacer => { cerrarHoja(); hacer(); };
  vaciar(cuerpo);
  const dato = (que, t) => h(E.editar ? 'button.dato-dia' : 'div.dato-dia', { onclick: E.editar ? () => luego(() => abrirOrganizar('dias', i)) : null }, que, t);
  meter(cuerpo, h('div.datos-dia', null,
    dato(dibujoLuna(d.luna), d.luna || 'Luna sin poner'),
    dato(icono(d.estacion === 'Invierno' ? 'nieve' : d.estacion === 'Verano' ? 'sol' : d.estacion === 'Otoño' ? 'nube' : 'her'), d.estacion + ', ' + d.cuando.toLowerCase()),
    dato(null, d.temperatura == null || d.temperatura === '' ? '' : d.temperatura + ' °C'), d.evento && dato(icono('otr'), d.evento)));
  Leido.franjas.forEach(f => {
    f.divisiones.forEach((s, n) => meter(cuerpo, h(E.editar ? 'button.division' : 'div.division', {
      style: { background: s.colorFondo || '#740001', color: s.colorTexto || '#fff', fontStyle: s.cursiva ? 'italic' : '' }, onclick: E.editar ? () => luego(() => abrirFormularioDivision(f.hora, n, i)) : null,
      oncontextmenu: E.puedeEditar ? ev => menuDivision(ev, f.hora, n, () => luego(() => abrirFormularioDivision(f.hora, n, i)), otra) : null,
    }, s.mostrarHora && h('b', null, textoRango(s, f)), texto(s.texto))));
    const clases = d.clases.filter(c => c.franja === f.hora && (E.editar || !c.fuera)), eventos = d.eventos.filter(e => e.franja === f.hora);
    const ahora = d.hoy && Leido.ahora.min >= f.ini && Leido.ahora.min < f.fin, cl = CLIMAS[f.clima] || [f.clima, 'sol'];
    const clima = h(E.editar ? 'button.clima' : 'span.clima', { title: cl[0], 'aria-label': 'Clima: ' + cl[0], onclick: E.editar ? ev => abrirLista(ev.currentTarget, Object.keys(CLIMAS).map(k => [k, CLIMAS[k][0]]), f.clima, v => { tras('Cambiar el clima', cal => { cal.climasHorario[f.hora] = v; }); otra(); }) : null }, icono(cl[1]));
    meter(cuerpo, h('div.tramo' + (ahora ? '.ahora' : ''), null,
      h('div.tramo-hora', null, h('b', null, hora(f.ini)), h('span', null, 'a ' + hora(f.fin)), clima),
      h('div.tramo-clases', null,
        clases.map(c => h('button.renglon' + (c.anulada ? '.anulada' : '') + (c.fuera ? '.fuera' : '') + (c.asig.claro ? '.clara' : ''), { style: { '--c': c.asig.rgb }, onclick: () => luego(() => abrirClase(c)), oncontextmenu: E.puedeEditar ? ev => menuClase(ev, c, otra) : null }, icono(c.asig.id),
          h('span', null, h('strong', null, c.nombre), h('em', null, c.anulada ? 'Hoy no hay clase' : [c.prof, c.aula].filter(Boolean).join(', '))), h('span.lado', null, h('b', null, c.cursos.map(ordinal).join(' ')), h('span', null, hora(c.ini))))),
        eventos.map(e => h('button.renglon.evento', { style: { background: e.crudo.colorFondo, color: e.crudo.colorTexto, fontStyle: e.crudo.cursiva ? 'italic' : '' }, onclick: () => luego(() => E.editar ? abrirFormularioEvento(e) : abrirEvento(e)), oncontextmenu: E.puedeEditar ? ev => menuEvento(ev, e, otra) : null }, h('strong', null, e.nombre))),
        !clases.length && !eventos.length && !E.editar && h('span.nada', null, 'Libre'),
        E.editar && h('div.poner', null,
          h('button', { onclick: () => luego(() => abrirFormularioClase(null, i, '', f.hora)) }, 'Poner clase'),
          h('button', { onclick: () => luego(() => abrirFormularioEvento(null, i, f.hora)) }, 'Poner evento'),
          h('button', { onclick: () => luego(() => abrirFormularioDivision(f.hora, -1, i)) }, 'Poner división')))));
  });
  const ahora = cuerpo.querySelector('.tramo.ahora');
  if (ahora && !cuerpo.dataset.visto) cuerpo.scrollTop = (ahora.previousSibling || ahora).offsetTop - 4;
  cuerpo.dataset.visto = '1';
}

// Las divisiones escritas con el calendario viejo guardaban la medianoche como «12:15».
function textoRango(s, f) {
  const a = horaValida(s.horaInicio), b = horaValida(s.horaFin);
  return a || b ? hora(a ? aMin(a) : f.ini) + ' a ' + hora(b ? aMin(b) : f.fin) : hora(f.ini) + ' a ' + hora(f.fin);
}

/* ---------- Formularios ---------- */

const fichasDias = (elegidos, alPulsar) => h('div.dos-semanas', null, [0, 1].map(s => h('div', null, h('span', null, (s + 1) + '.ª'),
  fichas(DIAS.map((n, k) => [s * 7 + k, INICIALES[k], { title: n + ', ' + (s + 1) + '.ª semana', 'aria-label': n + ', ' + (s + 1) + '.ª semana' }]), elegidos, alPulsar, 'juntas'))));

const alternar = (l, v) => { const n = l.indexOf(v); if (n >= 0) l.splice(n, 1); else l.push(v); };

function quitarDivision(franja, n) {
  cambiar('Quitar la división', cal => { cal.separadores[franja].splice(n, 1); if (!cal.separadores[franja].length) delete cal.separadores[franja]; });
  pintar();
}

// Con «igual», parte de los datos de «c» para poner otra clase nueva.
function abrirFormularioClase(c, dia, cursoInicial, franjaInicial, igual, minuto) {
  const v = Estado.visor, profesorPropio = Estado.puedeEditar && MODO === 'juego' ? texto(v.nombre) : '';
  const f = c ? {
    titulo: texto(c.crudo.titulo), asig: c.asig.id, prof: c.prof, cursos: c.cursos.slice(), dias: [c.dia], ini: c.ini, franja: c.franja, aula: c.aula, nota: c.nota, solo: !!c.solo,
  } : { titulo: '', asig: '', prof: Estado.profe || profesorPropio, cursos: cursoInicial ? [cursoInicial] : Estado.curso ? [Estado.curso] : [], dias: [dia], ini: null, franja: franjaInicial || '', aula: '', nota: '', solo: false };
  if (igual) { c = null; f.dias = []; }
  if (!c && !igual && (huecos({ hora: f.franja }).some(x => x.ini === minuto) || Leido.dias[dia].clases.some(x => x.ini === minuto && x.franja === f.franja))) {
    f.ini = minuto;
    // Si el curso que se está mirando ya tiene clase a esa hora, que se elija otro.
    if (choques(dia, { clase: { cursos: f.cursos, horaExacta: deMin(minuto) } }).some(x => x.curso)) f.cursos = [];
  }
  const cuerpo = abrirHoja(c ? 'Cambiar la clase' : 'Clase nueva', null, {
    clase: 'formulario', fija: true, sinFoco: true, pie: [boton('Cancelar', () => cerrarHoja()), boton(c ? 'Cambiar' : 'Poner', guardar, 'bien')],
  });
  const titulo = entrada(f.titulo, { maxlength: 50, placeholder: 'Pociones', oninput: () => { f.titulo = titulo.value; const a = asignaturaDe(f.titulo); f.asig = a.id === 'otr' ? '' : a.id; pintarAsig(); } });
  const prof = entrada(f.prof, { maxlength: 30, oninput: () => { f.prof = prof.value; pintarHoras(); pintarProfes(); } });
  const aula = entrada(f.aula, { maxlength: 40, placeholder: 'Mazmorras', oninput: () => { f.aula = aula.value; } });
  const nota = h('textarea', { maxlength: 200, rows: 2, oninput: () => { f.nota = nota.value; } });
  nota.value = f.nota;
  let todos = false;
  const sAsig = h('div'), sProf = h('div'), sCursos = h('div'), sDias = h('div'), sHoras = h('div'), sSolo = h('div'), falta = h('p.falta', { role: 'alert' });

  function pintarAsig() {
    meter(vaciar(sAsig), h('div.asignaturas', null, ASIGNATURAS.filter(a => a.id !== 'otr').map(a => h('button' + (f.asig === a.id ? '.si' : '') + (a.claro ? '.clara' : ''), { style: { '--c': a.rgb }, title: a.nombre, 'aria-pressed': String(f.asig === a.id), onclick: () => {
      f.asig = a.id; f.titulo = a.nombre; titulo.value = a.nombre; pintarAsig();
    } }, icono(a.id), a.corto))));
    pintarProfes();
  }
  // Primero, los de la asignatura; los demás, si se piden.
  function pintarProfes() {
    const suyos = Leido.profesores.filter(p => f.asig && Leido.deAsignatura[p].indexOf(f.asig) >= 0), faltan = Leido.profesores.length > suyos.length;
    vaciar(sProf);
    meter(sProf, fichas(comoProfes(todos ? Leido.profesores : suyos).concat(faltan ? [['', todos ? 'Ver menos' : suyos.length ? 'Otros…' : 'Ver a todos', { 'class': 'ficha otros' }]] : []), f.prof || null, p => {
      if (p) { f.prof = p; prof.value = p; pintarHoras(); } else todos = !todos;
      pintarProfes();
    }, 'pequenas'));
  }
  function pintarCursos() {
    meter(vaciar(sCursos), fichas(CURSOS.map(x => [x, ordinal(x)]).concat([['Todos', 'Todos']]), f.cursos, x => {
      if (x === 'Todos') f.cursos = f.cursos.indexOf('Todos') >= 0 ? [] : ['Todos'];
      else { f.cursos = f.cursos.filter(y => y !== 'Todos'); alternar(f.cursos, x); f.cursos.sort(); }
      pintarCursos(); pintarHoras();
    }));
  }
  function pintarDias() {
    meter(vaciar(sDias), fichasDias(f.dias, d => { alternar(f.dias, d); pintarDias(); pintarHoras(); }));
    vaciar(sSolo);
    if (f.dias.length === 1) meter(sSolo, marca('Solo una vez, el ' + DIAS[f.dias[0] % 7].toLowerCase() + ' ' + fechaLarga(Leido.dias[f.dias[0]].real), f.solo, x => { f.solo = x; }));
    else f.solo = false;
  }
  const clase = () => {
    const x = Object.assign(c ? copia(c.crudo) : {}, { titulo: texto(f.titulo), descripcion: texto(f.nota), profesor: texto(f.prof), cursos: f.cursos.slice(), horaExacta: f.ini == null ? '' : deMin(f.ini) });
    if (texto(f.aula)) x.aula = texto(f.aula); else delete x.aula;
    if (f.solo) x.soloDia = c && c.solo && f.dias[0] === c.dia ? c.solo : Leido.dias[f.dias[0]].fecha; else delete x.soloDia;
    return x;
  };
  const chocan = (franja, ini) => [].concat.apply([], f.dias.map(d => choques(d, { franja, clase: Object.assign(clase(), { horaExacta: deMin(ini) }) }, c && c.crudo)));
  function pintarHoras() {
    vaciar(sHoras);
    const todas = [].concat.apply([], Leido.franjas.map(x => huecos({ hora: x.hora })));
    if (f.ini != null && !todas.some(x => x.ini === f.ini && x.franja === f.franja)) todas.push({ franja: f.franja, ini: f.ini });
    meter(sHoras, h('div.fichas.horas', null, todas.map(x => {
      const ch = chocan(x.franja, x.ini), no = ch.find(y => y.curso), si = f.ini === x.ini && f.franja === x.franja;
      return h('button.ficha' + (si ? '.si' : '') + (no ? '.no' : ch.length ? '.ojo' : '') + (f.ini == null && f.franja === x.franja ? '.aqui' : ''), {
        'aria-pressed': String(si), title: ch.length ? ch[0].texto : null, onclick: () => { if (no) { decir(no.texto, true); return; } f.ini = x.ini; f.franja = x.franja; pintarHoras(); },
      }, hora(x.ini));
    })));
    const ch = f.ini == null ? [] : chocan(f.franja, f.ini);
    if (ch.length) meter(sHoras, h('p.falta', null, ch[0].texto));
  }
  function guardar() {
    const no = !texto(f.titulo) ? 'Elige la asignatura o escribe un título.' : !texto(f.prof) ? 'Falta el profesor.' : !f.cursos.length ? 'Elige al menos un curso.' : !f.dias.length ? 'Elige al menos un día.' : f.ini == null ? 'Elige la hora.' : '';
    const ch = no ? null : chocan(f.franja, f.ini).find(x => x.curso);
    if (no || ch) { vaciar(falta); meter(falta, no || ch.texto); falta.scrollIntoView({ block: 'nearest' }); return; }
    const x = clase(), dias = f.dias.slice();
    cerrarHoja();
    tras((c ? 'Cambiar ' : 'Poner ') + texto(f.titulo), () => { if (c) quitarClase(c); dias.forEach(d => ponerClase(d, { franja: f.franja, clase: copia(x) })); });
    if (!Estado.editar) irA({ editar: true });
  }
  meter(cuerpo, [h('div.campo', null, h('span.rotulo', null, 'Asignatura'), sAsig), campo('Título', titulo), h('div.campo', null, h('span.rotulo', null, 'Profesor'), prof, sProf), h('div.campo', null, h('span.rotulo', null, 'Cursos'), sCursos),
    h('div.campo', null, h('span.rotulo', null, 'Días'), sDias, sSolo), h('div.campo', null, h('span.rotulo', null, horaPropia() && Estado.horaLocal ? 'Hora (la tuya, no la de España)' : 'Hora'), sHoras), campo('Aula, si hace falta', aula), campo('Descripción', nota), falta]);
  pintarAsig(); pintarCursos(); pintarDias(); pintarHoras();
}

function abrirFormularioEvento(e, dia, franja) {
  const x = e ? e.crudo : {}, f = { dias: [e ? e.dia : dia], franja: e ? e.franja : franja, fondo: x.colorFondo || '#fff3cd', letra: x.colorTexto || '#000000', cursiva: !!x.cursiva };
  const t = entrada(x.texto, { maxlength: 50, placeholder: 'Torneo de Duelo', oninput: ver }), muestra = h('div.division.muestra-division'), sDias = h('div');
  function ver() { vaciar(muestra); meter(muestra, texto(t.value) || 'Así se verá'); Object.assign(muestra.style, { background: f.fondo, color: f.letra, fontStyle: f.cursiva ? 'italic' : '' }); }
  const verDias = () => meter(vaciar(sDias), fichasDias(f.dias, d => { alternar(f.dias, d); verDias(); }));
  const falta = h('p.falta', { role: 'alert' });
  abrirHoja(e ? 'Cambiar el evento' : 'Evento nuevo', [
    campo('Texto', t), h('div.campo', null, h('span.rotulo', null, 'Días'), sDias),
    campo('Franja', desplegable(Leido.franjas.map(y => [y.hora, hora(y.ini) + ' a ' + hora(y.fin)]), f.franja, v => { f.franja = v; })),
    campo('Color de fondo', elegirColor(f.fondo, v => { f.fondo = v; ver(); })), campo('Color del texto', elegirColor(f.letra, v => { f.letra = v; ver(); })),
    marca('Texto en cursiva', f.cursiva, v => { f.cursiva = v; ver(); }), muestra, falta,
  ], {
    clase: 'formulario', fija: true, pie: [e && boton('Quitar', () => { cerrarHoja(); quitarEvento(e); }, 'rojo'), boton('Cancelar', () => cerrarHoja()), boton(e ? 'Cambiar' : 'Poner', () => {
      const no = !texto(t.value) ? 'Escribe el texto del evento.' : !f.dias.length ? 'Elige al menos un día.' : '';
      if (no) { vaciar(falta); meter(falta, no); return; }
      cerrarHoja();
      const nuevo = { texto: texto(t.value), colorFondo: f.fondo, colorTexto: f.letra, cursiva: f.cursiva };
      tras((e ? 'Cambiar' : 'Poner') + ' un evento', () => { if (e) sacarEvento(e); f.dias.forEach(d => cambiarEventos(d, f.franja, l => l.push(copia(nuevo)))); });
      if (!Estado.editar) irA({ editar: true });
    }, 'bien')],
  });
  verDias(); ver();
}

function abrirFormularioDivision(franja, n, dia) {
  const x = n >= 0 ? Estado.cal.separadores[franja][n] : {}, f = { fondo: x.colorFondo || '#740001', letra: x.colorTexto || '#ffffff', cursiva: !!x.cursiva, conHora: n >= 0 ? !!x.mostrarHora : true };
  const p = franja.split(' - '), t = entrada(x.texto, { maxlength: 50, placeholder: 'TOQUE DE QUEDA', oninput: ver });
  const a = entrada(horaValida(x.horaInicio) || p[0], { maxlength: 5, 'class': 'corta', 'aria-label': 'Desde' }), b = entrada(horaValida(x.horaFin) || p[1], { maxlength: 5, 'class': 'corta', 'aria-label': 'Hasta' });
  const muestra = h('div.division.muestra-division'), falta = h('p.falta', { role: 'alert' });
  function ver() { vaciar(muestra); meter(muestra, texto(t.value) || 'Así se verá'); Object.assign(muestra.style, { background: f.fondo, color: f.letra, fontStyle: f.cursiva ? 'italic' : '' }); }
  const volver = () => { cerrarHoja(); pintar(); abrirDia(dia); };
  const nombres = lista(Estado.config.separadores).length ? lista(Estado.config.separadores) : DIVISIONES;
  abrirHoja(n >= 0 ? 'Cambiar la división' : 'División nueva', [
    h('p.explica', null, 'Es la banda que separa partes del día. Sale en todos los días, justo encima de la franja de ' + franja.replace(' - ', ' a ') + '.'),
    campo('Texto', t), fichas(comoOpciones(nombres), null, v => { t.value = v; ver(); }, 'pequenas'),
    h('div.campo', null, h('span.rotulo', null, 'Horas, en hora de España'), h('div.en-fila', null, a, 'a', b, marca('Enseñar las horas', f.conHora, v => { f.conHora = v; }))),
    campo('Color de fondo', elegirColor(f.fondo, v => { f.fondo = v; ver(); })), campo('Color del texto', elegirColor(f.letra, v => { f.letra = v; ver(); })),
    marca('Texto en cursiva', f.cursiva, v => { f.cursiva = v; ver(); }), muestra, falta,
  ], {
    clase: 'formulario', fija: true, pie: [n >= 0 && boton('Quitar', () => { quitarDivision(franja, n); volver(); }, 'rojo'), boton('Cancelar', volver), boton(n >= 0 ? 'Cambiar' : 'Poner', () => {
      const no = !texto(t.value) ? 'Escribe el texto de la división.' : !horaValida(a.value) || !horaValida(b.value) ? 'Escribe las horas así: 21:30.' : '';
      if (no) { vaciar(falta); meter(falta, no); return; }
      const nueva = Object.assign({}, x, { texto: texto(t.value), colorFondo: f.fondo, colorTexto: f.letra, cursiva: f.cursiva, mostrarHora: f.conHora, horaInicio: horaValida(a.value), horaFin: horaValida(b.value) });
      cambiar(n >= 0 ? 'Cambiar una división' : 'Poner una división', cal => { const l = cal.separadores[franja] = cal.separadores[franja] || []; if (n >= 0) l[n] = nueva; else l.push(nueva); });
      volver();
    }, 'bien')],
  });
  ver();
}

/* ---------- Organizar: días, franjas y estaciones ---------- */

function abrirOrganizar(parte, dia) {
  if (!Estado.puedeEditar) { abrirAdministracion(); return; }
  const cuerpo = abrirHoja('Organizar el calendario', null, { clase: 'ancha', sinFoco: true, pie: [boton('Listo', () => { cerrarHoja(); }, 'bien')], alCerrar: pintar });
  pintarOrganizar(cuerpo, parte || 'dias', dia);
}

function pintarOrganizar(cuerpo, parte, dia) {
  const otra = p => pintarOrganizar(cuerpo, p || parte, dia), arriba = cuerpo.dataset.parte === parte ? cuerpo.scrollTop : 0;
  const partes = [['dias', 'Días'], ['franjas', 'Franjas de clase'], ['estaciones', 'Estaciones'], ['climas', 'Probar climas']];
  if (Estado.esAdmin && MODO === 'web') partes.push(['profesores', 'Profesores']);
  if (Estado.puedePublicar) partes.push(['vaciar', 'Vaciar el horario']);
  vaciar(cuerpo);
  cuerpo.dataset.parte = parte;
  meter(cuerpo, fichas(partes, parte, otra, 'pestanas'));
  meter(cuerpo, { dias: organizarDias, franjas: organizarFranjas, estaciones: organizarEstaciones, climas: organizarClimas, profesores: organizarProfesores, vaciar: organizarVaciar }[parte](otra, dia));
  cuerpo.scrollTop = arriba;
  const fila = cuerpo.querySelector('.fila-dia.elegida');
  if (fila && !arriba && dia > 6) fila.scrollIntoView({ block: 'center' });
}

function organizarDias(otra, dia) {
  const C = Estado.config, meses = lista(C.meses).length ? lista(C.meses) : MESES, lunas = lista(C.lunas).length ? lista(C.lunas) : Object.keys(LUNAS);
  const eventos = lista(C.eventos).length ? lista(C.eventos).map(e => e.nombre || e) : EVENTOS;
  return h('div.tabla-dias', null, Leido.dias.map(d => {
    const grados = entrada(d.temperatura, { maxlength: 3, 'class': 'corta', 'aria-label': 'Temperatura', onchange: () => {
      const v = parseInt(grados.value, 10);
      if (isNaN(v) || v < -50 || v > 50) { grados.value = d.temperatura; decir('La temperatura va de -50 a 50 grados.', true); return; }
      cambiar('Cambiar la temperatura', () => { diaCrudo(d.i).temperatura = v; }); otra();
    } });
    return [d.i % 7 === 0 && h('h3', null, d.semana + '.ª semana'), h('div.fila-dia' + (d.i === dia ? '.elegida' : ''), null, h('b', null, d.nombre),
      desplegable(comoOpciones(meses), d.mes, v => { cambiar('Cambiar el mes', cal => { cal.meses[d.semana - 1][d.i % 7] = v; }); otra(); }, { 'aria-label': 'Mes' }),
      desplegable(comoOpciones(lunas), d.luna, v => { cambiar('Cambiar la luna', () => { diaCrudo(d.i).luna = v; }); otra(); }, { 'aria-label': 'Luna' }), h('label.grados', null, grados, '°C'),
      desplegable(comoOpciones(eventos), d.evento || 'Ninguno', v => { cambiar('Cambiar el evento del día', () => { diaCrudo(d.i).evento = v; }); otra(); }, { 'aria-label': 'Evento del día' }))];
  }));
}

function organizarFranjas(otra) {
  const fr = Estado.cal.horariosConfig, climas = Object.keys(CLIMAS).map(k => [k, CLIMAS[k][0]]);
  const a = entrada('', { maxlength: 5, 'class': 'corta', placeholder: '17:00', 'aria-label': 'Desde' }), b = entrada('', { maxlength: 5, 'class': 'corta', placeholder: '18:00', 'aria-label': 'Hasta' });
  let clima = 'CLEAR';
  // Dos franjas que se pisan no rompen nada, pero casi siempre son un despiste.
  const pisa = (rango, menos) => { const p = largoFranja({ hora: rango }), z = fr.find(k => k.hora !== menos && k.hora !== rango && largoFranja(k)[0] < p[1] && largoFranja(k)[1] > p[0]); return z ? 'Se pisa con la de ' + z.hora.replace(' - ', ' a ') : ''; };
  const leerRango = (x, y) => { const p = horaValida(x.value), q = horaValida(y.value); if (!p || !q || p === q) { decir('Escribe las horas así: 17:00 y 18:00.', true); return ''; } return p + ' - ' + q; };
  const orden = f => aMin(f.hora.split(' - ')[0]);
  return h('div.franjas', null, h('p.explica', null, 'Son los tramos en los que puede haber clase, en hora de España. El clima es el que pondrá el servidor durante cada uno.'),
    fr.map((f, n) => {
      const p = f.hora.split(' - '), x = entrada(p[0], { maxlength: 5, 'class': 'corta', 'aria-label': 'Desde', onchange: poner }), y = entrada(p[1], { maxlength: 5, 'class': 'corta', 'aria-label': 'Hasta', onchange: poner });
      function poner() {
        const nueva = leerRango(x, y);
        if (nueva && nueva !== f.hora && fr.some(z => z.hora === nueva)) decir('Ya hay una franja de ' + nueva.replace(' - ', ' a ') + '.', true);
        else if (nueva) cambiar('Cambiar una franja', cal => { renombrarFranja(cal, f.hora, nueva); cal.horariosConfig[n] = Object.assign(franjaDesde({ hora: nueva }), { clima: f.clima }); });
        otra();
      }
      const mover = k => { cambiar('Mover una franja', cal => { const l = cal.horariosConfig; l.splice(n + k, 0, l.splice(n, 1)[0]); }); otra(); };
      const n2 = Leido.dias.reduce((s, d) => s + d.clases.filter(c => c.franja === f.hora).length, 0);
      const aviso = pisa(f.hora);
      const fila = h('div.fila-franja', { 'data-n': n }, h('button.asa', { 'aria-label': 'Arrastrar para ordenar', onpointerdown: e => arrastrarFila(e, fila, a => { cambiar('Mover una franja', cal => { const l = cal.horariosConfig; l.splice(a, 0, l.splice(n, 1)[0]); }); otra(); }) }, h('i')), h('button.mini', { 'aria-label': 'Subir', disabled: !n, onclick: () => mover(-1) }, '▲'), h('button.mini', { 'aria-label': 'Bajar', disabled: n === fr.length - 1, onclick: () => mover(1) }, '▼'),
        x, 'a', y, desplegable(climas, Estado.cal.climasHorario[f.hora] || f.clima, v => { cambiar('Cambiar el clima', cal => { cal.climasHorario[f.hora] = v; cal.horariosConfig[n].clima = v; }); otra(); }, { 'aria-label': 'Clima' }),
        h('span.cuantas', null, n2 === 1 ? '1 clase' : n2 + ' clases'), h('button.mini.rojo', { 'aria-label': 'Quitar la franja', onclick: async () => {
          if (n2 && !await preguntar('¿Quitar la franja de ' + f.hora.replace(' - ', ' a ') + '?', n2 === 1 ? 'También se quita la clase que tiene.' : 'También se quitan sus ' + n2 + ' clases.', [['Cancelar', false], ['Quitar', true, 'rojo']])) return;
          cambiar('Quitar una franja', cal => { cal.horariosConfig.splice(n, 1); delete cal.climasHorario[f.hora]; delete cal.separadores[f.hora]; cal.semanas.forEach(s => s.dias.forEach(d => { delete d.clases[f.hora]; delete d.eventosHorario[f.hora]; })); });
          otra();
        } }, '×'), aviso && h('b.falta', null, aviso));
      return fila;
    }),
    h('div.fila-franja.nueva', null, 'Añadir de', a, 'a', b, desplegable(climas, clima, v => { clima = v; }, { 'aria-label': 'Clima' }), boton('Añadir', () => {
      const nueva = leerRango(a, b);
      if (!nueva) return;
      if (fr.some(z => z.hora === nueva)) { decir('Esa franja ya está.', true); return; }
      cambiar('Añadir una franja', cal => { cal.horariosConfig.push(franjaDesde({ hora: nueva, clima })); cal.climasHorario[nueva] = clima; cal.horariosConfig.sort((p, q) => orden(p) - orden(q)); });
      otra();
    }, 'bien'), boton('Ordenar por hora', () => { cambiar('Ordenar las franjas', cal => { cal.horariosConfig.sort((p, q) => orden(p) - orden(q)); }); otra(); })));
}

function arrastrarFila(ev, fila, alSoltar) {
  ev.preventDefault();
  const filas = Array.prototype.slice.call(fila.parentNode.querySelectorAll('.fila-franja[data-n]')), n = filas.indexOf(fila);
  let a = n;
  fila.classList.add('cogida');
  const mover = e => {
    // La fila va al hueco de la que tenga el puntero encima.
    const k = filas.findIndex(f => { const r = f.getBoundingClientRect(); return e.clientY < r.bottom; });
    a = k < 0 ? filas.length - 1 : k;
    filas.forEach((f, i) => { f.classList.toggle('encima', i === a && a < n); f.classList.toggle('debajo-de', i === a && a > n); });
  };
  const soltar = e => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', soltar);
    filas.forEach(f => f.classList.remove('encima', 'debajo-de', 'cogida'));
    if (a !== n && e.type === 'pointerup') alSoltar(a);
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
}

// Qué clima toca a cada hora, para comprobarlo sin esperar a que llegue.
function organizarClimas() {
  const sale = h('div.clima-prueba', { role: 'status' }), de = k => CLIMAS[k] || [k, 'sol'];
  const t = entrada(deMin(Leido.ahora.min), { maxlength: 5, 'class': 'corta', 'aria-label': 'Hora', oninput: ver });
  function ver() {
    const v = horaValida(t.value), f = v && Leido.franjas.find(x => aMin(v) >= x.ini && aMin(v) < x.fin);
    vaciar(sale);
    if (!v) meter(sale, h('span', null, 'Escribe la hora así: 21:30.'));
    else if (!f) meter(sale, h('span', null, 'A las ' + v + ' no hay ninguna franja.'));
    else meter(sale, [icono(de(f.clima)[1]), h('strong', null, de(f.clima)[0]), h('span', null, 'Franja de ' + f.hora.replace(' - ', ' a ')), MODO === 'juego' && Estado.puedePublicar && boton('Ponerlo un minuto en el castillo', () => { window.gmod.CalClimaPrueba(f.clima); }, 'bien')]);
  }
  ver();
  return h('div', null, h('p.explica', null, 'Escribe una hora de España y verás el clima que le toca. Se cambia en «Franjas de clase».'),
    h('div.en-fila', null, 'A las', t, sale),
    h('div.climas', null, Leido.franjas.map(f => h('button' + (f.clima === 'CLEAR' ? '' : '.con'), { onclick: () => { t.value = f.hora.split(' - ')[0]; ver(); } }, icono(de(f.clima)[1]), h('b', null, f.hora.replace(' - ', ' a ')), h('span', null, de(f.clima)[0])))));
}

// La lista sale de la hoja del personal; se vuelve a leer sola cada pocas horas.
function organizarProfesores(otra) {
  const dela = lista(Estado.cal.tablonSecciones.profesorado), enlace = entrada('', { placeholder: 'https://docs.google.com/spreadsheets/…', 'aria-label': 'Enlace de la hoja del personal' }), falta = h('p.falta', { role: 'alert' });
  const pedir = (que, datos) => async ev => {
    const b = ev.currentTarget;
    b.disabled = true;
    vaciar(falta);
    try {
      const r = await Conexion.preguntar('profesorado.' + que, datos && datos());
      Conexion.juntarCon(await Conexion.leerWeb());
      otra();
      decir('Lista al día: ' + r.profesores + ' de profesorado y ' + r.practicantes + ' de prácticas.');
    } catch (e) { meter(falta, e.message); b.disabled = false; }
  };
  const explica = h('p.explica', null, dela.length ? 'Salen de las pestañas «Profesores» y «Practicantes» de la hoja del personal y se ponen al día solos cada tres horas.' : 'Pega el enlace de la hoja del personal y saldrán todos los de sus pestañas «Profesores» y «Practicantes», aunque todavía no tengan clases. Solo hace falta una vez.');
  const todos = h('div.profesorado', null, Leido.profesores.map(p => h('p', null, h('b', null, comoProfes([p])[0][1]), h('span', null, ASIGNATURAS.filter(a => Leido.deAsignatura[p].indexOf(a.id) >= 0).map(a => a.corto).join(', ')))));
  const hoja = [campo(dela.length ? 'Cambiar de hoja' : 'Hoja del personal', enlace), falta,
    h('div.en-fila', null, dela.length > 0 && boton('Leerla ahora', pedir('mirar')), boton('Usar esta hoja', pedir('hoja', () => ({ enlace: enlace.value })), 'bien'))];
  return h('div', null, explica, dela.length ? [todos, hoja] : [hoja, todos]);
}

// Quien administra el servidor sin ser del profesorado: no edita, pero puede enviar el horario a la web o vaciarlo.
function abrirAdministracion() {
  abrirHoja('Administrar el calendario', [h('p.explica', null, 'Las clases las pone el profesorado. Desde aquí puedes enviar a la web el horario que hay en el juego, o vaciarlo para empezar un curso nuevo.')], {
    clase: 'corta', sinFoco: true, pie: [boton('Vaciar el horario', async () => {
      if (!await preguntar('¿Vaciar el horario?', 'Se quitan todas las clases y los eventos de las dos semanas, en el juego y en la web. No se puede deshacer desde aquí.', [['Cancelar', false], ['Vaciar', true, 'rojo']])) return;
      cerrarHojas();
      window.gmod.CalBorrarHorario();
    }, 'rojo'), boton('Enviar a la web', () => { cerrarHojas(); window.gmod.CalPublicar(); }, 'bien')],
  });
}

function organizarEstaciones(otra) {
  return h('div.estaciones', null, h('p.explica', null, 'La estación cambia la luz que entra por cada ventana. Los días sin estación usan la de su mes.'), Estado.cal.semanas.map((s, si) => {
    const barras = lista(s.barrasEstacion), hacer = (que, f) => { cambiar(que, cal => { const w = cal.semanas[si]; w.barrasEstacion = lista(w.barrasEstacion); f(w.barrasEstacion); }); otra(); };
    return [h('h3', null, (si + 1) + '.ª semana'), barras.map((b, n) => {
      const dias = DIAS.map((x, k) => [k, x]), fin = Math.min(6, b.diaInicio + b.diasDuracion - 1);
      const poner = (nombre, a, z) => hacer('Cambiar una estación', l => { l[n] = { nombre, diaInicio: Math.min(a, z), diasDuracion: Math.abs(z - a) + 1 }; });
      return h('div.fila-franja', null, desplegable(comoOpciones(ESTACIONES), b.nombre, v => poner(v, b.diaInicio, fin)), 'de', desplegable(dias, b.diaInicio, v => poner(b.nombre, v, Math.max(v, fin))), 'a', desplegable(dias, fin, v => poner(b.nombre, Math.min(b.diaInicio, v), v)),
        h('button.mini.rojo', { 'aria-label': 'Quitar la estación', onclick: () => hacer('Quitar una estación', l => l.splice(n, 1)) }, '×'));
    }), boton('Añadir estación', () => hacer('Añadir una estación', l => { const a = Math.min(6, l.reduce((m, x) => Math.max(m, x.diaInicio + x.diasDuracion), 0)); l.push({ nombre: 'Primavera', diaInicio: a, diasDuracion: 7 - a }); }))];
  }));
}

const organizarVaciar = () => h('div', null, h('p.explica', null, 'Quita las clases de las dos semanas y los eventos puestos en cada hora, como los clubes, para empezar un curso nuevo. Lo demás no se toca: meses, lunas, temperaturas, festividades, franjas, divisiones y tablón.'),
  h('p.explica', null, 'No se guarda hasta que pulses Guardar, y puedes deshacerlo antes.'), boton('Vaciar el horario', () => { cerrarHojas(); tras('Vaciar el horario', vaciarHorario); decir('Horario vacío. Falta guardarlo.'); }, 'rojo'));

/* ---------- Guardar y cuenta ---------- */

async function guardarTodo() {
  // Quitar de golpe muchas clases suele ser un despiste.
  const contar = c => c.semanas.reduce((s, w) => s + w.dias.reduce((t, d) => t + Object.keys(d.clases).reduce((u, k) => u + d.clases[k].length, 0), 0), 0);
  const antes = contar(Estado.base), ahora = contar(Estado.cal);
  if (antes >= 5 && ahora < antes / 2 && !await preguntar('Quedan ' + ahora + ' clases de ' + antes, 'Vas a guardar un horario con menos de la mitad de las clases, y se quitarán también en el juego.', [['Seguir editando', false], ['Guardar así', true, 'rojo']])) return;
  await Conexion.guardar();
}

function pedirSesion(aviso, luegoGuardar) {
  const usuario = entrada(Estado.usuario && Estado.usuario.username, { autocomplete: 'username', maxlength: 64 }), clave = entrada('', { type: 'password', autocomplete: 'current-password' });
  const falta = h('p.falta', { role: 'alert' });
  const entrar = async () => {
    vaciar(falta);
    try {
      if (luegoGuardar) {
        const mio = Estado.cal, base = Estado.base, pasos = Estado.pasos;
        await Conexion.entrar(usuario.value, clave.value);
        const nuevo = Estado.cal;
        Estado.cal = mio; Estado.base = base; Estado.pasos = pasos.length ? pasos : [{ que: 'Cambios sin guardar', antes: JSON.stringify(nuevo) }];
        Conexion.juntarCon(nuevo);
        cerrarHojas();
        await Conexion.guardar();
      } else {
        await Conexion.entrar(usuario.value, clave.value);
        cerrarHojas();
        decir('Hola, ' + Estado.usuario.username + '. Pulsa la pluma para editar.');
      }
      pintar();
    } catch (e) { meter(falta, e.message); }
  };
  abrirHoja('Entrar', h('form', { onsubmit: e => { e.preventDefault(); entrar(); } }, h('p.explica', null, aviso || 'Con la cuenta de la web del calendario. Es para profesorado y administración: los alumnos no la necesitan.'), campo('Usuario', usuario), campo('Contraseña', clave), falta, h('button.oculto', { type: 'submit', tabindex: '-1' }, 'Entrar')),
    { clase: 'corta', pie: [boton('Cancelar', () => cerrarHoja()), boton('Entrar', entrar, 'bien')] });
}

function abrirCuenta() {
  if (!Estado.usuario) { pedirSesion(); return; }
  abrirHoja(Estado.usuario.username, h('p.explica', null, Estado.esAdmin ? 'Administras el calendario: puedes editarlo e importar y publicar las notas' + (MODO === 'web' ? ', y llevar las cuentas.' : '. Las cuentas se llevan desde la web.') : 'Puedes editar el calendario. Pulsa la pluma de arriba.'), {
    clase: 'corta', pie: [boton('Salir', async () => {
      if (hayCambios() && !await preguntar('Tienes cambios sin guardar', 'Si sales ahora, se pierden.', [['Seguir aquí', false], ['Salir', true, 'rojo']])) return;
      cerrarHojas();
      try { await Conexion.salir(); } catch (e) { decir(e.message, true); }
    }, 'rojo'), MODO === 'web' && Estado.esAdmin && boton('Cuentas e historial', () => { cerrarHojas(); irA({ vista: 'cuentas' }); }, 'bien')],
  });
}
