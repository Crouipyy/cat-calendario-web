// Leer las hojas de Google: la de notas y la del personal. Basta con que la vea cualquiera con el enlace: no hacen falta claves.

const NOMBRES = {
    transfiguraciones: 'Transformaciones', transfiguracion: 'Transformaciones', csmm: 'Estudios Muggle', eemm: 'Estudios Muggle',
    'estudios muggles': 'Estudios Muggle', runas: 'Runas Antiguas', 'teoria magica': 'Teoría Mágica', herbologia: 'Herbología',
    adivinacion: 'Adivinación', astronomia: 'Astronomía', 'cuidado de criaturas del mundo magico': 'CCM',
};
const CONOCIDAS = /^(vuelo|teoria magica|pociones|herbologia|dcao|encantamientos|transf|hdm|ccm|csmm|runas|adivinacion|astronomia|aritmancia)/;

const texto = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const plano = s => texto(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Un error que se puede enseñar tal cual a quien ha pulsado el botón.
function fallo(mensaje, estado) {
    return Object.assign(new Error(mensaje), { estado: estado || 502, claro: true });
}

async function bajar(url, opciones) {
    let r;
    try {
        r = await fetch(url, Object.assign({ redirect: 'follow', signal: AbortSignal.timeout(20000) }, opciones));
    } catch (e) {
        throw fallo('Google no ha contestado. Prueba otra vez en un momento.');
    }
    return r;
}

const guardado = new Map();

// Guarda lo último un rato, para no pedirle a Google lo mismo por cada persona que mira.
function recordar(clave, segundos, traer, denuevo) {
    const g = guardado.get(clave);
    if (g && !denuevo && Date.now() - g.cuando < segundos * 1000) return g.valor;
    const valor = traer();
    guardado.set(clave, { cuando: Date.now(), valor });
    valor.catch(() => guardado.delete(clave));
    return valor;
}

function leerCSV(t) {
    const filas = [];
    let fila = [], celda = '', dentro = false;
    for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (dentro) {
            if (c !== '"') celda += c;
            else if (t[i + 1] === '"') { celda += '"'; i++; } else dentro = false;
        } else if (c === '"') dentro = true;
        else if (c === ',') { fila.push(celda); celda = ''; }
        else if (c === '\n') { fila.push(celda); filas.push(fila); fila = []; celda = ''; }
        else if (c !== '\r') celda += c;
    }
    if (celda || fila.length) { fila.push(celda); filas.push(fila); }
    return filas;
}

const idDeHoja = enlace => {
    const m = texto(enlace).match(/\/spreadsheets\/d\/([\w-]{20,100})/) || texto(enlace).match(/^([\w-]{20,100})$/);
    return m ? m[1] : null;
};

const direccion = id => 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(id);
const SIN_PERMISO = 'La hoja no se puede leer. Tiene que estar compartida con cualquiera que tenga el enlace, aunque sea solo para ver.';

// Todas las pestañas, también las ocultas: [{ gid, nombre }]
function sacarPestanas(html) {
    const r = [], forma = /\[21350203,"\[\d+,\d+,\\"(\d+)\\",\[\{\\"1\\":\[\[0,0,\\"((?:[^"\\]|\\\\.)*)\\"/g;
    let m;
    while ((m = forma.exec(html))) {
        let nombre = m[2];
        try { nombre = JSON.parse('"' + JSON.parse('"' + nombre + '"') + '"'); } catch (e) { /* se queda como está */ }
        r.push({ gid: m[1], nombre: texto(nombre) });
    }
    return r;
}

function pestanas(id, denuevo) {
    return recordar('pestanas ' + id, 120, async () => {
        const r = await bajar(direccion(id) + '/edit');
        if (r.status === 401 || r.status === 403 || r.status === 404 || /accounts\.google\.com/.test(r.url)) throw fallo(SIN_PERMISO);
        const l = sacarPestanas(await r.text());
        if (!l.length) throw fallo('No se han encontrado las pestañas de la hoja. Puede que Google haya cambiado algo: avisa a quien lleva la web.');
        return l;
    }, denuevo);
}

function filasDe(id, gid, denuevo) {
    return recordar('filas ' + id + ' ' + gid, 45, async () => {
        const r = await bajar(direccion(id) + '/export?format=csv&gid=' + encodeURIComponent(gid));
        if (!r.ok || !/csv/.test(r.headers.get('content-type') || '')) throw fallo(SIN_PERMISO);
        return leerCSV(await r.text());
    }, denuevo);
}

// Qué curso está activo y qué pestañas de notas finales hay, de la más nueva a la más vieja.
function cursosDe(lista) {
    const deNotas = lista.map(p => {
        const m = p.nombre.match(/(\d{4})\s*[-–/]\s*(\d{4})/);
        return m && /notas/i.test(p.nombre) && !/^(copy of|copia de)/i.test(p.nombre) ? { gid: p.gid, curso: m[1] + '-' + m[2], final: /final/i.test(p.nombre) } : null;
    }).filter(Boolean).sort((a, b) => b.curso.localeCompare(a.curso));
    const finales = deNotas.filter(p => p.final);
    return { activo: deNotas.length ? deNotas[0].curso : '', finales: finales.map(p => ({ gid: p.gid, curso: p.curso })) };
}

const nombreAsignatura = s => NOMBRES[plano(s)] || texto(s);

// 1.º a 4.º van de 0 a 10, 5.º y 7.º de 0 a 100 y 6.º lleva «APTO». Un guion es que no la cursa.
function notaDe(celda, curso) {
    let v = texto(celda);
    if (!v || /^[-–—]+$/.test(v)) return { valor: '' };
    if (/^\d+([.,]\d+)?$/.test(v)) {
        v = String(parseFloat(v.replace(',', '.')));
        return { valor: v, rara: Number(v) > (curso === 5 || curso === 7 ? 100 : 10) };
    }
    return { valor: v.slice(0, 16), rara: !/^(no )?apt[oa]$|^[esaidt]$|^n\.?p\.?$/.test(plano(v)) };
}

function leerFinales(filas) {
    const alumnos = [], raras = [], porCurso = {}, cursadas = {};
    let columnas = [], curso = 0;
    filas.forEach(f => {
        const primera = texto(f[0]), m = plano(primera).match(/^(\d)\s*[a-zº.]*\s*curso\b/);
        if (f.slice(1).filter(c => CONOCIDAS.test(plano(c))).length >= 4) { columnas = f.map(nombreAsignatura); if (!m) return; }
        if (m) { curso = Number(m[1]); return; }
        if (!primera || !curso || curso > 7 || !columnas.length || /^alumno/.test(plano(primera))) return;
        const notas = {};
        for (let i = 1; i < columnas.length; i++) {
            const n = columnas[i] ? notaDe(f[i], curso) : { valor: '' };
            if (!n.valor) continue;
            notas[columnas[i]] = n.valor;
            (cursadas[curso] = cursadas[curso] || {})[i] = columnas[i];
            if (n.rara) raras.push(primera + ', ' + columnas[i] + ': ' + n.valor);
        }
        if (!Object.keys(notas).length) return;
        alumnos.push({ nombreIc: primera.slice(0, 80), anyo: curso, notas });
        porCurso[curso] = (porCurso[curso] || 0) + 1;
    });
    const asignaturas = {};
    for (let i = 1; i <= 7; i++) asignaturas[i] = Object.keys(cursadas[i] || {}).map(k => cursadas[i][k]);
    return { alumnos, raras, porCurso, asignaturas };
}

// La pestaña OPTATIVAS: un alumno por fila, con una casilla por asignatura.
function leerOptativas(filas) {
    const n = filas.findIndex(f => plano(f[0]) === 'alumno');
    if (n < 0) throw fallo('La pestaña OPTATIVAS no tiene la forma de siempre: falta la fila con «Alumno».');
    const cab = filas[n].map(texto), en = f => cab.findIndex(c => f.test(plano(c)));
    const iCurso = en(/^curso/), iFecha = en(/^ultima/), iTexto = en(/^comentario/);
    const deAsignatura = cab.map((c, i) => i > iCurso && (iFecha < 0 || i < iFecha) && c ? i : -1).filter(i => i > 0);
    const porNombre = new Map();
    filas.slice(n + 1).forEach(f => {
        const nombre = texto(f[0]), curso = parseInt(f[iCurso], 10);
        if (!nombre || !(curso >= 1 && curso <= 7)) return;
        const a = { nombre, curso, optativas: deAsignatura.filter(i => /^(true|verdadero)$/i.test(texto(f[i]))).map(i => cab[i]), fecha: texto(f[iFecha]), comentario: texto(f[iTexto]).slice(0, 600) };
        const otra = porNombre.get(plano(nombre));
        // Si sale dos veces, vale la fila que tiene respuesta.
        if (!otra || (!otra.fecha && (a.fecha || a.optativas.length))) porNombre.set(plano(nombre), a);
    });
    return { asignaturas: deAsignatura.map(i => cab[i]), alumnos: Array.from(porNombre.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) };
}

// En esa hoja los rótulos van con las letras separadas: «T E O R Í A   M Á G I C A».
const junto = c => { const t = String(c == null ? '' : c).trim(); return /^\S(\s+\S)+$/.test(t) ? t.split(/\s{2,}/).map(p => p.replace(/\s/g, '')).join(' ') : texto(t); };

// Las pestañas «Profesores» y «Practicantes» de la hoja del personal: cada asignatura se escribe solo en la primera fila de los suyos.
function leerProfesores(filas, pestana) {
    const clave = c => plano(junto(c)).replace(/ /g, ''), esCabecera = f => f.some(c => clave(c) === 'nombreic');
    const n = filas.findIndex(f => esCabecera(f) && f.some(c => clave(c) === 'asignatura'));
    if (n < 0) throw fallo('La pestaña «' + pestana + '» no tiene la forma de siempre: faltan las columnas «Nombre IC» y «Asignatura».');
    const iNombre = filas[n].findIndex(c => clave(c) === 'nombreic'), iAsignatura = filas[n].findIndex(c => clave(c) === 'asignatura');
    const r = [];
    let asignatura = '';
    // Debajo hay otra tabla, con el resto del personal o con quien se ha postulado: empieza en su propia cabecera.
    for (let i = n + 1; i < filas.length && !esCabecera(filas[i]); i++) {
        asignatura = junto(filas[i][iAsignatura]) || asignatura;
        const nombre = texto(filas[i][iNombre]).slice(0, 60);
        if (!nombre) continue;
        let p = r.find(x => plano(x.nombre) === plano(nombre));
        if (!p) r.push(p = { nombre, asignaturas: [] });
        if (asignatura && p.asignaturas.indexOf(asignatura) < 0) p.asignaturas.push(asignatura.slice(0, 40));
    }
    return r;
}

async function profesoresDe(id, denuevo) {
    const todas = await pestanas(id, denuevo), leer = async nombre => {
        const p = todas.find(x => plano(x.nombre) === plano(nombre));
        return p ? leerProfesores(await filasDe(id, p.gid, denuevo), nombre) : null;
    };
    const [r, practicantes] = await Promise.all([leer('Profesores'), leer('Practicantes')]);
    if (!r) throw fallo('Esa hoja no tiene ninguna pestaña que se llame «Profesores».', 400);
    if (!r.length) throw fallo('En la pestaña «Profesores» no hay ningún nombre.');
    // Quien está en las dos es profesor, con las asignaturas de ambas.
    (practicantes || []).forEach(p => {
        const ya = r.find(x => plano(x.nombre) === plano(p.nombre));
        if (ya) ya.asignaturas = Array.from(new Set(ya.asignaturas.concat(p.asignaturas)));
        else r.push(Object.assign(p, { practicante: true }));
    });
    return r;
}

/* ---------- Qué hojas son ---------- */

async function leerAjuste(conexion, clave) {
    await conexion.execute('CREATE TABLE IF NOT EXISTS calendario_ajustes (clave VARCHAR(64) NOT NULL PRIMARY KEY, valor TEXT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    const [filas] = await conexion.execute('SELECT valor FROM calendario_ajustes WHERE clave = ? LIMIT 1', [clave]);
    return filas.length ? filas[0].valor : null;
}

async function ponerAjuste(conexion, clave, valor) {
    await leerAjuste(conexion, clave);
    await conexion.execute('INSERT INTO calendario_ajustes (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)', [clave, String(valor)]);
}

const hojaConfigurada = async conexion => idDeHoja(process.env.HOJA_NOTAS || '') || leerAjuste(conexion, 'hoja_notas');
const ponerHoja = (conexion, id) => ponerAjuste(conexion, 'hoja_notas', id);

module.exports = {
    texto, plano, fallo, bajar, recordar, leerCSV, idDeHoja, sacarPestanas, pestanas, filasDe, cursosDe, leerFinales, leerOptativas,
    leerProfesores, profesoresDe, leerAjuste, ponerAjuste, hojaConfigurada, ponerHoja,
};
