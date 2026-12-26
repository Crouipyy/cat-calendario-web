// Qué ha cambiado entre dos calendarios, dicho para personas: una frase por cambio.

const DIAS = ['sábado', 'domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
const CLIMAS = { CLEAR: 'despejado', EXTRASUNNY: 'muy soleado', CLOUDS: 'nublado', OVERCAST: 'encapotado', RAIN: 'lluvia', THUNDER: 'tormenta', CLEARING: 'despejando', SMOG: 'bruma', FOGGY: 'niebla', XMAS: 'nevada', SNOW: 'nieve', SNOWLIGHT: 'nieve ligera', BLIZZARD: 'ventisca' };
const MAXIMO = 60;

const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const objeto = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const lista = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []).filter(x => x != null);
// Una franja guarda una sola cosa o una lista de ellas, según quién la escribió.
const varios = v => (v && typeof v === 'object' && !Array.isArray(v) && ('texto' in v || 'titulo' in v) ? [v] : lista(v));
const corto = (v, n) => { v = texto(v); return v.length > n ? v.slice(0, n - 1).trim() + '…' : v; };
const enlazar = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]);
const curso = c => texto(c).replace('º', '.º');
const cursosDe = c => { const l = lista(c.cursos).map(texto).filter(Boolean); return !l.length ? '' : l.indexOf('Todos') >= 0 ? ' de todos los cursos' : ' de ' + enlazar(l.slice().sort().map(curso)); };

const cuando = (s, d) => 'el ' + DIAS[d] + ' de la ' + (s + 1) + '.ª semana';
const inicio = franja => texto(franja).split(' - ')[0];
const horaDe = x => texto(x.c.horaExacta) || inicio(x.franja);
const sitio = x => cuando(x.s, x.d) + ' a las ' + horaDe(x);

function cadaDia(cal, hacer) {
    lista(cal.semanas).slice(0, 2).forEach((s, si) => lista(objeto(s).dias).slice(0, 7).forEach((d, di) => hacer(objeto(d), si, di)));
}

function sacar(cal, campo) {
    const r = [];
    cadaDia(cal, (d, s, di) => Object.keys(objeto(d[campo])).forEach(franja => varios(d[campo][franja]).forEach(c => {
        if (texto(c.titulo) || texto(c.profesor) || texto(c.texto)) r.push({ c, franja, s, d: di });
    })));
    return r;
}

const campos = c => ({
    nombre: texto(c.titulo || c.texto), profesor: texto(c.profesor), cursos: lista(c.cursos).map(texto).sort().join(' '), aula: texto(c.aula), nota: texto(c.descripcion),
    solo: texto(c.soloDia), sin: lista(c.sinClase).map(texto).sort().join(' '), aspecto: [c.colorFondo, c.colorTexto, !!c.cursiva].map(texto).join(' ').toLowerCase(),
});
const lugar = x => x.s + '/' + x.d + '/' + horaDe(x);
const huella = x => lugar(x) + JSON.stringify(campos(x.c));

// Saca de las dos listas las parejas que se parecen según `clave` y se las pasa a `hacer`.
function emparejar(antes, despues, clave, hacer) {
    const porClave = new Map();
    despues.forEach(x => { const k = clave(x); porClave.set(k, (porClave.get(k) || []).concat(x)); });
    const quedan = antes.filter(x => {
        const l = porClave.get(clave(x));
        if (!l || !l.length) return true;
        const y = l.shift();
        despues.splice(despues.indexOf(y), 1);
        if (hacer) hacer(x, y);
        return false;
    });
    antes.splice(0, antes.length, ...quedan);
}

const deQue = (nombre, a, b) => (a && b ? nombre + ' de «' + corto(a, 60) + '» a «' + corto(b, 60) + '»' : b ? nombre + ' «' + corto(b, 80) + '»' : 'sin ' + nombre + ' (antes «' + corto(a, 60) + '»)');
const fecha = f => texto(f).split('-').reverse().join('/');

function diferencias(x, y) {
    const a = campos(x.c), b = campos(y.c), r = [];
    if (a.nombre !== b.nombre) r.push(deQue('nombre', a.nombre, b.nombre));
    if (a.profesor !== b.profesor) r.push(deQue('profesor', a.profesor, b.profesor));
    if (a.cursos !== b.cursos) r.push('cursos' + (cursosDe(x.c) || ' de ninguno') + ' a' + (cursosDe(y.c).slice(3) || ' ninguno'));
    if (a.aula !== b.aula) r.push(deQue('aula', a.aula, b.aula));
    if (a.nota !== b.nota) r.push(deQue('nota', a.nota, b.nota));
    if (a.solo !== b.solo) r.push(b.solo ? 'solo el ' + fecha(b.solo) : 'todas las veces, ya no un solo día');
    if (a.sin !== b.sin) {
        const da = a.sin.split(' ').filter(Boolean), db = b.sin.split(' ').filter(Boolean), nuevos = db.filter(f => da.indexOf(f) < 0), fuera = da.filter(f => db.indexOf(f) < 0);
        if (nuevos.length) r.push('no hay clase el ' + enlazar(nuevos.map(fecha)));
        if (fuera.length) r.push('vuelve a haber clase el ' + enlazar(fuera.map(fecha)));
    }
    if (a.aspecto !== b.aspecto) r.push('colores');
    return r;
}

function deHorario(antes, despues, campo, r) {
    const evento = campo === 'eventosHorario', nombre = x => (evento ? 'el evento «' + corto(x.c.texto, 60) + '»' : (texto(x.c.titulo) || 'una clase') + cursosDe(x.c));
    const con = x => (texto(x.c.profesor) ? ' con ' + texto(x.c.profesor) : ''), a = sacar(antes, campo), b = sacar(despues, campo), habia = a.length;
    emparejar(a, b, huella);
    const cambia = (x, y) => { const d = diferencias(x, y); if (d.length) r.push('Cambia ' + nombre(x) + ', ' + sitio(x) + ': ' + d.join('; ') + '.'); };
    const mueve = (x, y) => { const d = diferencias(x, y); r.push('Mueve ' + nombre(x) + con(x) + ' ' + sitio(x).replace(/^el /, 'del ') + ' al ' + sitio(y).slice(3) + (d.length ? '. Además: ' + d.join('; ') : '') + '.'); };
    const quien = x => { const c = campos(x.c); return c.nombre.toLowerCase(); };
    emparejar(a, b, x => lugar(x) + quien(x) + campos(x.c).cursos, cambia);
    emparejar(a, b, x => lugar(x) + quien(x), cambia);
    emparejar(a, b, x => quien(x) + '/' + campos(x.c).cursos + '/' + campos(x.c).profesor, mueve);
    emparejar(a, b, x => lugar(x) + campos(x.c).cursos + campos(x.c).profesor, cambia);
    if (habia > 3 && a.length === habia && !sacar(despues, campo).length) r.push('Quita ' + (evento ? 'todos los eventos' : 'todas las clases') + ' del horario: eran ' + habia + '.');
    else a.forEach(x => r.push('Quita ' + nombre(x) + con(x) + ', ' + sitio(x) + '.'));
    b.forEach(y => { const c = campos(y.c), mas = [c.aula && 'en ' + c.aula, c.solo && 'solo el ' + fecha(c.solo), c.nota && 'nota «' + corto(c.nota, 80) + '»'].filter(Boolean); r.push('Pone ' + nombre(y) + con(y) + ', ' + sitio(y) + (mas.length ? ' (' + mas.join('; ') + ')' : '') + '.'); });
}

function deDias(antes, despues, r) {
    const viejos = {}, mes = (cal, s, d) => texto(lista(lista(cal.meses)[s])[d]);
    cadaDia(antes, (d, s, di) => { viejos[s + '/' + di] = d; });
    cadaDia(despues, (d, s, di) => {
        const v = viejos[s + '/' + di], c = [];
        if (!v) return;
        const mira = (nombre, a, b) => { a = texto(a); b = texto(b); if (a !== b && !(/^(ninguno)?$/i.test(a) && /^(ninguno)?$/i.test(b))) c.push(nombre + ': ' + (a || 'nada') + ' → ' + (b || 'nada')); };
        mira('mes', mes(antes, s, di), mes(despues, s, di));
        mira('festividad', v.evento, d.evento);
        mira('luna', v.luna, d.luna);
        mira('temperatura', v.temperatura, d.temperatura);
        if (c.length) r.push('Cambia ' + cuando(s, di) + ': ' + c.join('; ').replace(/ → /g, ' pasa a ') + '.');
    });
    lista(despues.semanas).slice(0, 2).forEach((s, si) => {
        const l = x => JSON.stringify(lista(objeto(x).barrasEstacion).map(b => [texto(b.nombre), Number(b.diaInicio), Number(b.diasDuracion)])), v = lista(antes.semanas)[si];
        if (v && l(v) !== l(s)) r.push('Cambia las estaciones de la ' + (si + 1) + '.ª semana.');
    });
}

function deFranjas(antes, despues, r) {
    const horas = c => lista(c.horariosConfig).map(f => texto(f.hora)), a = horas(antes), b = horas(despues);
    if (a.length && b.length) {
        a.filter(x => b.indexOf(x) < 0).forEach(x => r.push('Quita la franja de ' + x + '.'));
        b.filter(x => a.indexOf(x) < 0).forEach(x => r.push('Pone una franja de ' + x + '.'));
    }
    const ca = objeto(antes.climasHorario), cb = objeto(despues.climasHorario), clima = k => CLIMAS[k] || texto(k).toLowerCase();
    Object.keys(cb).forEach(k => { if (ca[k] && cb[k] && ca[k] !== cb[k]) r.push('Cambia el clima de ' + k + ': de ' + clima(ca[k]) + ' a ' + clima(cb[k]) + '.'); });
    const divisiones = c => { const m = objeto(c.separadores), l = []; Object.keys(m).forEach(k => varios(m[k]).forEach(s => { if (texto(s.texto)) l.push({ s, k }); })); return l; };
    const da = divisiones(antes), db = divisiones(despues), rango = x => (texto(x.s.horaInicio) || inicio(x.k)) + ' a ' + (texto(x.s.horaFin) || texto(x.k).split(' - ')[1]);
    const aspecto = x => [x.s.colorFondo, x.s.colorTexto, !!x.s.cursiva, !!x.s.mostrarHora].join(' ').toLowerCase(), nombre = x => 'la división «' + corto(x.s.texto, 50) + '»';
    emparejar(da, db, x => x.k + texto(x.s.texto) + rango(x) + aspecto(x));
    emparejar(da, db, x => x.k + texto(x.s.texto), (x, y) => r.push('Cambia ' + nombre(x) + (rango(x) !== rango(y) ? ': de ' + rango(x) + ' pasa a ' + rango(y) : ': los colores') + '.'));
    da.forEach(x => r.push('Quita ' + nombre(x) + ', de ' + rango(x) + '.'));
    db.forEach(x => r.push('Pone ' + nombre(x) + ', de ' + rango(x) + '.'));
}

function deTablon(antes, despues, r) {
    const a = objeto(antes.tablonSecciones), b = objeto(despues.tablonSecciones);
    [['optativas', 'el texto de las optativas'], ['clubes', 'el texto de los clubes']].forEach(x => { if (texto(a[x[0]]) !== texto(b[x[0]])) r.push((texto(b[x[0]]) ? 'Cambia ' : 'Borra ') + x[1] + ' del tablón.'); });
    const na = lista(a.normasApartados), nb = lista(b.normasApartados), titulo = n => texto(n.titulo) || 'Sin título', va = na.slice(), vb = nb.slice();
    emparejar(va, vb, n => titulo(n) + texto(n.cuerpo));
    emparejar(va, vb, titulo, n => r.push('Cambia las normas, apartado «' + corto(titulo(n), 60) + '».'));
    emparejar(va, vb, n => texto(n.cuerpo), (x, y) => r.push('Cambia el título de unas normas: de «' + corto(titulo(x), 50) + '» a «' + corto(titulo(y), 50) + '».'));
    va.forEach(n => r.push('Quita de las normas el apartado «' + corto(titulo(n), 60) + '».'));
    vb.forEach(n => r.push('Pone en las normas el apartado «' + corto(titulo(n), 60) + '».'));
    const ba = objeto(a.notasBoletin), bb = objeto(b.notasBoletin);
    if (a.notasBoletin && b.notasBoletin && !!ba.publicado !== !!bb.publicado) r.push(bb.publicado ? 'Publica las notas.' : 'Oculta las notas.');
    if (a.notasBoletin && b.notasBoletin && JSON.stringify(lista(ba.filas)) !== JSON.stringify(lista(bb.filas))) r.push('Cambia las notas del boletín.');
    if (texto(a.cursoIC) !== texto(b.cursoIC) && b.cursoIC) r.push('Cambia el curso: ahora es el ' + texto(b.cursoIC) + '.');
}

function comparar(antes, despues) {
    const r = [];
    if (!antes || !despues) return r;
    deHorario(antes, despues, 'clases', r);
    deHorario(antes, despues, 'eventosHorario', r);
    deDias(antes, despues, r);
    deFranjas(antes, despues, r);
    deTablon(antes, despues, r);
    return r.length > MAXIMO ? r.slice(0, MAXIMO).concat('Y ' + (r.length - MAXIMO) + ' cambios más.') : r;
}

module.exports = { comparar };
