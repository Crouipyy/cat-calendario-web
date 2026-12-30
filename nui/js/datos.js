'use strict';
/* El calendario: leerlo, cambiarlo y juntarlo con el de otra persona. Nada de aquí toca la pantalla.
   Estado.cal es el calendario tal y como se guarda; leer() saca de él lo que se enseña. */

const Estado = {
  cal: null, base: null, config: {}, visor: {}, notasAlumno: null, titulo: '',
  puedeEditar: false, puedePublicar: false, esAdmin: false, usuario: null,
  desfaseSemana: 0, pasos: [],
  rev: 0, // versión del calendario del servidor del juego de la que sale «base»
  vista: 'horario', semana: 1, modo: 'dias', dia: 0, curso: '', miCurso: '', profe: '', editar: false, horaLocal: true,
};

const FRANJAS_POR_DEFECTO = ['16:15 - 17:00', '17:00 - 18:00', '18:00 - 19:00', '19:00 - 20:00', '20:00 - 20:30', '20:30 - 21:00',
  '21:00 - 21:20', '21:30 - 22:00', '22:30 - 23:30', '23:30 - 23:59', '00:00 - 01:00', '01:00 - 01:30'];

const ASIGNATURAS_NOTAS = (() => {
  const base = ['Encantamientos', 'Transformaciones', 'Herbología', 'HDM', 'Pociones', 'DCAO'];
  const mayores = base.concat(['CCM', 'Astronomía', 'Adivinación', 'Runas Antiguas', 'Estudios Muggle']);
  return { 1: base.concat(['Vuelo', 'Teoría Mágica']), 2: base, 3: mayores, 4: mayores, 5: mayores, 6: mayores, 7: mayores };
})();

const NOTAS_POR_DEFECTO = {
  msgNoPublicado: 'Las notas del curso aún no están publicadas. Pregunta al profesorado.',
  msgBoletinPublicadoVacio: 'Las notas están publicadas, pero el boletín todavía no tiene alumnos.',
  tituloListadoDefault: 'LISTADO DE NOTAS DEL COLEGIO HOGWARTS DE MAGIA Y HECHICERÍA',
  anioEscolarLabelDefault: 'Año escolar IC', asignaturasPorCursoDefault: ASIGNATURAS_NOTAS,
  calificacionesNumericasMax: 10,
};

const ajustesNotas = () => Object.assign({}, NOTAS_POR_DEFECTO, Estado.config.notas || {});

/* ---------- Preparar lo que llega ---------- */

const limpiarHora = h => { const p = texto(h).match(/(\d{1,2}):(\d{2})(?::\d{2})?/g) || []; return p.map(x => x.split(':').slice(0, 2)).map(x => x[0].padStart(2, '0') + ':' + x[1]); };

function franjaDesde(f) {
  const p = limpiarHora(f && f.hora);
  if (p.length < 2) return null;
  const decimal = t => { const q = t.split(':'); return +q[0] + q[1] / 60; };
  return { hora: p[0] + ' - ' + p[1], inicio: decimal(p[0]), fin: decimal(p[1]), clima: texto(f.clima) || 'CLEAR' };
}

const conTexto = s => !!(s && typeof s === 'object' && texto(s.texto));

function listaSuelta(v) {
  if (conTexto(v) && !Array.isArray(v)) return [v];
  return lista(v).filter(conTexto);
}

function renombrarFranja(cal, vieja, nueva) {
  if (!vieja || vieja === nueva) return;
  const mover = m => { if (m && m[vieja] !== undefined) { m[nueva] = m[vieja]; delete m[vieja]; } };
  mover(cal.climasHorario); mover(cal.separadores);
  cal.semanas.forEach(s => s.dias.forEach(d => { mover(d.clases); mover(d.eventosHorario); }));
}

function preparar(cal) {
  const c = copia(cal || {});
  c.semanas = lista(c.semanas).slice(0, 2);
  while (c.semanas.length < 2) c.semanas.push({});
  c.semanas.forEach(s => {
    s.dias = lista(s.dias).slice(0, 7);
    for (let i = 0; i < 7; i++) {
      const d = s.dias[i] = s.dias[i] || {};
      if (!d.nombre) d.nombre = DIAS[i];
      ['clases', 'eventosHorario'].forEach(k => { if (!d[k] || Array.isArray(d[k])) d[k] = {}; });
      Object.keys(d.clases).forEach(k => { d.clases[k] = lista(d.clases[k]).filter(Boolean); });
    }
    if (s.barrasEstacion) s.barrasEstacion = lista(s.barrasEstacion);
  });
  c.meses = lista(c.meses).slice(0, 2);
  while (c.meses.length < 2) c.meses.push([]);
  c.meses = c.meses.map(m => { m = lista(m).slice(0, 7); while (m.length < 7) m.push('Enero'); return m; });
  if (!c.climasHorario || Array.isArray(c.climasHorario)) c.climasHorario = {};
  const sep = {};
  Object.keys(Array.isArray(c.separadores) ? {} : c.separadores || {}).forEach(k => { const l = listaSuelta(c.separadores[k]); if (l.length) sep[k] = l; });
  c.separadores = sep;

  let franjas = lista(c.horariosConfig);
  if (!franjas.length) franjas = lista(Estado.config.horarios);
  if (!franjas.length) franjas = FRANJAS_POR_DEFECTO.map(x => ({ hora: x }));
  c.horariosConfig = franjas.map(f => { const n = franjaDesde(f); if (n) renombrarFranja(c, f.hora, n.hora); return n; }).filter(Boolean);
  // Clases guardadas en una franja que ya no está en la lista: se enseñan igual, con su franja al final.
  c.semanas.forEach(s => s.dias.forEach(d => Object.keys(d.clases).forEach(k => {
    if (d.clases[k].length && !c.horariosConfig.some(f => f.hora === k)) { const n = franjaDesde({ hora: k }); if (n) c.horariosConfig.push(Object.assign(n, { hora: k })); }
  })));

  const t = c.tablonSecciones = c.tablonSecciones && !Array.isArray(c.tablonSecciones) ? c.tablonSecciones : {};
  // Los textos largos se dejan como están: quitarles un espacio ya contaría como haberlos cambiado.
  const tal = v => typeof v === 'string' ? v : '';
  ['optativas', 'clubes'].forEach(k => { t[k] = tal(t[k]); });
  t.normasApartados = lista(t.normasApartados).map(n => ({ titulo: tal(n && n.titulo), cuerpo: tal(n && n.cuerpo) }));
  if (!t.normasApartados.length && texto(t.normas)) t.normasApartados = [{ titulo: 'Normativa', cuerpo: texto(t.normas) }];
  prepararNotas(t);
  return c;
}

// El juego manda los siete cursos como una lista, que empieza en 0.
const delCurso = (porCurso, n) => lista(porCurso[Array.isArray(porCurso) ? n - 1 : n]);

function prepararNotas(t) {
  const a = ajustesNotas();
  const n = t.notasBoletin = t.notasBoletin && !Array.isArray(t.notasBoletin) ? t.notasBoletin : {};
  n.publicado = !!n.publicado;
  if (typeof n.tituloListado !== 'string') n.tituloListado = a.tituloListadoDefault;
  if (typeof n.anioEscolarLabel !== 'string') n.anioEscolarLabel = a.anioEscolarLabelDefault;
  n.leyenda = '';
  // Las notas importadas traen sus propias asignaturas.
  const suyas = n.importado && n.asignaturasPorCurso || a.asignaturasPorCursoDefault;
  n.asignaturasPorCurso = {};
  for (let i = 1; i <= 7; i++) n.asignaturasPorCurso[i] = delCurso(suyas, i).slice();
  if (!n.exclusiones || Array.isArray(n.exclusiones)) n.exclusiones = {};
  n.filas = lista(n.filas).filter(Boolean).map(f => {
    f.characterId = Number(f.characterId) || 0;
    f.nombreIc = texto(f.nombreIc);
    f.casa = texto(f.casa) || 'Otra';
    f.factionIndex = Number(f.factionIndex) || 0;
    f.anyo = Math.max(0, Math.min(7, Number(f.anyo) || 0));
    if (!f.notas || Array.isArray(f.notas)) f.notas = {};
    f.promocion = /^(si|s|yes)$/.test(sinTildes(f.promocion)) ? 'Si' : /^(no|n)$/.test(sinTildes(f.promocion)) ? 'No' : '';
    return f;
  });
  if (typeof t.notas !== 'string') t.notas = '';
}

/* ---------- Leer para enseñar ---------- */

const largoFranja = f => { const p = f.hora.split(' - '); const a = aMin(p[0]); let b = aMin(p[1]); if (b <= a) b += 1440; return [a, b]; };

// Horas a las que puede empezar una clase dentro de una franja.
function huecos(f) {
  const l = largoFranja(f), total = l[1] - l[0];
  const cada = total === 50 ? 25 : total >= 60 ? 30 : total, r = [];
  for (let m = l[0]; m + cada <= l[1]; m += cada) r.push({ franja: f.hora, ini: m, fin: m + cada });
  return r;
}

const estacionDe = mes => { const m = MESES.indexOf(mes); return m >= 8 && m <= 10 ? 'Otoño' : m === 11 || m <= 1 ? 'Invierno' : m <= 4 ? 'Primavera' : 'Verano'; };

// El año IC de un mes: el curso «1975-1976» va de septiembre de 1975 a agosto de 1976.
function anioDe(mes) {
  const c = texto(Estado.cal.tablonSecciones.cursoIC).match(/^(\d{4})-(\d{4})$/);
  return c ? c[MESES.indexOf(mes) >= 8 ? 1 : 2] : '';
}

const conAnio = mes => mes + (anioDe(mes) ? ' de ' + anioDe(mes) : '');

let Leido = null;

function leer() {
  const cal = Estado.cal, ahora = reloj(new Date());
  const franjas = cal.horariosConfig.map((f, n) => {
    const l = largoFranja(f);
    return { n, hora: f.hora, ini: l[0], fin: l[1], clima: cal.climasHorario[f.hora] || f.clima || 'CLEAR', divisiones: cal.separadores[f.hora] || [] };
  });
  const franjaDe = {};
  franjas.forEach(f => { franjaDe[f.hora] = f; });

  const dias = [];
  cal.semanas.forEach((s, si) => s.dias.forEach((d, di) => {
    const i = si * 7 + di;
    // La semana de hoy enseña sus fechas; la otra, las de la próxima vez que toque.
    let real = ahora.dia - ahora.indice + i;
    if (Math.floor(ahora.indice / 7) !== si && i < ahora.indice) real += 14;
    const fecha = claveFecha(real), clases = [], eventos = [];
    Object.keys(d.clases).forEach(k => {
      const f = franjaDe[k];
      if (!f) return;
      d.clases[k].forEach(c => {
        if (!texto(c.titulo) && !texto(c.profesor)) return;
        const asig = asignaturaDe(c.titulo), ini = c.horaExacta ? aMin(c.horaExacta) : f.ini;
        const hueco = huecos({ hora: k }).find(x => ini >= x.ini && ini < x.fin);
        clases.push({
          crudo: c, dia: i, franja: k, asig, nombre: nombreDeClase(c.titulo, asig), prof: texto(c.profesor), cursos: lista(c.cursos),
          ini, fin: hueco ? hueco.fin : f.fin, nota: texto(c.descripcion), aula: texto(c.aula),
          solo: texto(c.soloDia), fuera: !!texto(c.soloDia) && c.soloDia !== fecha, anulada: lista(c.sinClase).indexOf(fecha) >= 0,
        });
      });
    });
    Object.keys(d.eventosHorario).forEach(k => {
      const f = franjaDe[k];
      if (f) listaSuelta(d.eventosHorario[k]).forEach(e => eventos.push({ crudo: e, dia: i, franja: k, nombre: texto(e.texto), ini: f.ini, fin: f.fin, evento: true }));
    });
    clases.sort((a, b) => a.ini - b.ini || (parseInt(a.cursos[0], 10) || 9) - (parseInt(b.cursos[0], 10) || 9));
    const barra = lista(s.barrasEstacion).find(b => di >= b.diaInicio && di < b.diaInicio + b.diasDuracion), mes = cal.meses[si][di];
    dias.push({
      i, semana: si + 1, nombre: DIAS[di], real, fecha, mes, estacion: barra ? barra.nombre : estacionDe(mes), evento: d.evento && d.evento !== 'Ninguno' ? d.evento : '',
      luna: d.luna || '', temperatura: d.temperatura, clases, eventos, crudo: d, hoy: i === ahora.indice,
    });
  }));
  // «Principios», «mediados» o «finales», según cuántos días reales dura ese mes.
  dias.forEach((d, i) => {
    let a = i, b = i;
    while (a > 0 && dias[a - 1].mes === d.mes) a--;
    while (b < 13 && dias[b + 1].mes === d.mes) b++;
    d.cuando = a === b ? d.mes : (i === a ? 'Principios' : i === b ? 'Finales' : 'Mediados') + ' de ' + d.mes.toLowerCase();
  });
  const practicantes = [], deAsignatura = todosLosProfesores(dias, practicantes);
  Leido = { franjas, dias, ahora, deAsignatura, practicantes, profesores: Object.keys(deAsignatura).sort((a, b) => a.localeCompare(b, 'es')) };
  return Leido;
}

// Los de la hoja del personal y los que ya dan alguna clase: { nombre: [ids de sus asignaturas] }.
function todosLosProfesores(dias, practicantes) {
  const r = {}, clave = n => sinTildes(n).replace(/[^a-zñ ]/g, '');
  const apuntar = (n, id) => { r[n] = r[n] || []; if (id !== 'otr' && r[n].indexOf(id) < 0) r[n].push(id); };
  dias.forEach(d => d.clases.forEach(c => { if (c.prof) apuntar(c.prof, c.asig.id); }));
  const conClase = Object.keys(r);
  lista(Estado.cal.tablonSecciones.profesorado).forEach(p => {
    const n = texto(p && p.nombre), k = clave(n);
    if (!n) return;
    // En la hoja hay quien solo lleva el nombre de pila: si en el horario está con su apellido, es la misma persona.
    const suyos = conClase.filter(x => clave(x) === k), dePila = suyos.length || k.indexOf(' ') >= 0 ? [] : conClase.filter(x => clave(x).split(' ')[0] === k);
    const nombre = suyos[0] || (dePila.length === 1 ? dePila[0] : n);
    r[nombre] = r[nombre] || [];
    if (p.practicante) practicantes.push(nombre);
    lista(p.asignaturas).forEach(a => apuntar(nombre, asignaturaDe(a).id));
  });
  return r;
}

const comoProfes = l => l.map(n => [n, n + (Leido.practicantes.indexOf(n) >= 0 ? ' (practicante)' : '')]);

const esDelCurso = (c, curso) => !curso || c.cursos.indexOf(curso) >= 0 || c.cursos.indexOf('Todos') >= 0;

function clasesVistas(d, curso) {
  return d.clases.filter(c => (Estado.editar || !c.fuera) && esDelCurso(c, curso === undefined ? Estado.curso : curso) && (!Estado.profe || c.prof === Estado.profe));
}

// Lo que queda sin ocupar de cada franja. «juntar» une los ratos seguidos en uno solo.
// Las divisiones (toque de queda, cena obligatoria…), cada una a la hora a la que empieza.
function divisionesPuestas() {
  const r = [];
  Leido.franjas.forEach(f => f.divisiones.forEach((s, n) => {
    const a = horaValida(s.horaInicio), b = horaValida(s.horaFin);
    let ini = a ? aMin(a) : f.ini, fin = b ? aMin(b) : f.fin;
    if (ini < f.ini - 90 || ini >= f.fin) ini = f.ini;
    if (fin <= ini) fin += 1440;
    r.push({ division: s, franja: f, n, ini, fin });
  }));
  return r;
}

function ratosLibres(ocupado, juntar) {
  const r = [];
  let hasta = 0;
  Leido.franjas.slice().sort((a, b) => a.ini - b.ini).forEach(f => {
    let a = Math.max(f.ini, hasta);
    const poner = b => { if (b - a >= 10) r.push({ libre: true, franja: f.hora, ini: a, fin: b }); };
    ocupado.filter(x => x.ini < f.fin && x.fin > f.ini).sort((x, y) => x.ini - y.ini).forEach(x => { poner(x.ini); a = Math.max(a, x.fin); });
    poner(f.fin);
    hasta = Math.max(hasta, f.fin);
  });
  if (!juntar) return r;
  const cortes = divisionesPuestas();
  return r.reduce((l, x) => {
    const u = l[l.length - 1];
    if (u && !ocupado.some(o => o.ini >= u.ini && o.ini < x.ini) && !cortes.some(o => o.ini > u.ini && o.ini <= x.ini)) u.fin = x.fin; else l.push(x);
    return l;
  }, []);
}

const enCurso = c => { const a = Leido.ahora; return c.dia === a.indice && a.min >= c.ini && a.min < c.fin && !c.anulada && !c.fuera; };

/* ---------- Cambiarlo ---------- */

// Todo cambio pasa por aquí, para poder deshacerlo y saber que falta guardar.
function cambiar(que, hacer) {
  const antes = JSON.stringify(Estado.cal);
  hacer(Estado.cal);
  if (JSON.stringify(Estado.cal) === antes) return false;
  Estado.pasos.push({ que, antes });
  if (Estado.pasos.length > 40) Estado.pasos.splice(1, 1);
  leer();
  return true;
}

function deshacer() {
  const p = Estado.pasos.pop();
  if (!p) return '';
  Estado.cal = JSON.parse(p.antes);
  leer();
  return p.que;
}

const hayCambios = () => Estado.pasos.length > 0;
const diaCrudo = i => Estado.cal.semanas[Math.floor(i / 7)].dias[i % 7];

function ponerClase(dia, datos) {
  const d = diaCrudo(dia), l = d.clases[datos.franja] = d.clases[datos.franja] || [];
  l.push(datos.clase);
  l.sort((a, b) => aMin(a.horaExacta || datos.franja) - aMin(b.horaExacta || datos.franja));
}

// Busca por contenido: después de deshacer, las clases son otras aunque digan lo mismo.
function quitarClase(c) {
  const l = diaCrudo(c.dia).clases[c.franja] || [], n = l.indexOf(c.crudo) >= 0 ? l.indexOf(c.crudo) : l.findIndex(x => firma(x) === firma(c.crudo));
  if (n >= 0) l.splice(n, 1);
}

function cambiarEventos(dia, franja, hacer) {
  const d = diaCrudo(dia), l = listaSuelta(d.eventosHorario[franja]);
  hacer(l);
  d.eventosHorario[franja] = l;
}

function choques(dia, datos, menos) {
  const r = [], c = datos.clase, hueco = aMin(c.horaExacta);
  Leido.dias[dia].clases.forEach(x => {
    if (x.crudo === menos || x.ini !== hueco || (x.solo && c.soloDia && x.solo !== c.soloDia)) return;
    const comun = x.cursos.indexOf('Todos') >= 0 ? c.cursos : c.cursos.indexOf('Todos') >= 0 ? x.cursos : x.cursos.filter(k => c.cursos.indexOf(k) >= 0);
    if (comun.length) r.push({ curso: true, texto: textoCursos(comun) + ' ya tiene ' + x.nombre + ' el ' + DIAS[dia % 7].toLowerCase() + ' a las ' + deMin(x.ini) + '.' });
    else if (x.prof && sinTildes(x.prof) === sinTildes(c.profesor)) r.push({ texto: x.prof + ' ya da ' + x.nombre + ' a esa hora el ' + DIAS[dia % 7].toLowerCase() + '.' });
  });
  return r;
}

// Clases de un solo día y avisos de «hoy no hay clase» que ya pasaron.
function quitarPasados(cal) {
  const hoy = claveFecha(reloj(new Date()).dia);
  cal.semanas.forEach(s => s.dias.forEach(d => Object.keys(d.clases).forEach(k => {
    d.clases[k] = d.clases[k].filter(c => !c.soloDia || c.soloDia >= hoy);
    d.clases[k].forEach(c => {
      if (c.sinClase) { c.sinClase = lista(c.sinClase).filter(f => f >= hoy); if (!c.sinClase.length) delete c.sinClase; }
    });
  })));
}

// Las clases y lo que haya puesto en cada hora. Meses, lunas, temperaturas y festividades se quedan.
function vaciarHorario(cal) {
  cal.semanas.forEach(s => s.dias.forEach(d => {
    d.clases = {}; d.eventosHorario = {};
    cal.horariosConfig.forEach(f => { d.clases[f.hora] = []; d.eventosHorario[f.hora] = []; });
  }));
}

/* ---------- Juntarlo con lo que guardó otra persona ---------- */

// Texto que identifica una entrada por su contenido, sin importar el orden de los campos ni los vacíos.
function firma(v) {
  if (v == null || typeof v !== 'object') return String(v);
  return '{' + Object.keys(v).filter(k => v[k] != null && v[k] !== '' && v[k] !== false).sort()
    .map(k => (Array.isArray(v) ? '' : k + '=') + firma(v[k])).join('|') + '}';
}

function juntarLista(antes, mio, suyo, clave) {
  const a = {}, m = {}, r = [], hechas = {};
  antes.forEach(x => { a[clave(x)] = x; });
  mio.forEach(x => { m[clave(x)] = x; });
  suyo.forEach(x => {
    const k = clave(x);
    hechas[k] = true;
    if (m[k]) r.push(juntar(a[k] || {}, m[k], x));
    else if (!a[k]) r.push(x);
  });
  mio.forEach(x => { const k = clave(x); if (!hechas[k] && !a[k]) { hechas[k] = true; r.push(x); } });
  return r;
}

const POR_FRANJA = { clases: 1, eventosHorario: 1, separadores: 1 };
const claveFila = f => f.characterId > 0 ? '#' + f.characterId : sinTildes(f.nombreIc) + '|' + f.anyo + '|' + f.casa;

// Pone en «suyo» los cambios que van de «antes» a «mio». Si los dos tocaron lo mismo, gana «mio».
function juntar(antes, mio, suyo, nombre) {
  if (mio === undefined) return antes === undefined ? suyo : undefined;
  if (suyo === undefined) return firma(antes) === firma(mio) && antes !== undefined ? undefined : mio;
  if (firma(antes) === firma(mio)) return suyo;
  if (firma(antes) === firma(suyo)) return mio;
  if (nombre === 'filas') return juntarLista(lista(antes), mio, suyo, claveFila);
  if (typeof mio !== 'object' || typeof suyo !== 'object' || !mio || !suyo) return mio;
  if (POR_FRANJA[nombre]) {
    const r = {};
    Object.keys(Object.assign({}, suyo, mio)).forEach(k => { r[k] = juntarLista(lista((antes || {})[k]), lista(mio[k]), lista(suyo[k]), firma); });
    return r;
  }
  if (Array.isArray(mio)) return nombre === 'semanas' || nombre === 'dias' ? mio.map((x, i) => juntar((antes || [])[i], x, suyo[i])) : mio;
  const r = {};
  Object.keys(Object.assign({}, suyo, mio)).forEach(k => { const v = juntar((antes || {})[k], mio[k], suyo[k], k); if (v !== undefined) r[k] = v; });
  return r;
}
