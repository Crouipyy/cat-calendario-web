// Apuntarse a las optativas con el formulario de Google de siempre, y ver quién está en cada una.
//
// GET          las preguntas del formulario
// GET ?lista=1 quién está apuntado (profesorado y el juego)
// POST         { discord, alumno, casa, curso, optativas: [], motivo }

const { ruta } = require('../lib/peticion');
const hojas = require('../lib/hojas');

const FORMULARIO = process.env.FORMULARIO_OPTATIVAS || '1FAIpQLScXokdz3x_YKuo3R8-gHUnWAhRz8kZakr8ByNvHHVwaGLUwAQ';
const direccion = 'https://docs.google.com/forms/d/e/' + FORMULARIO;

// Las preguntas se reconocen por su enunciado, así que se pueden cambiar de sitio o añadir alumnos sin tocar esto.
const PREGUNTAS = { discord: /discord/, alumno: /nombre del alumno|personaje/, casa: /^casa/, curso: /^curso/, optativas: /optativas/, motivo: /desapuntar|razon|motivo/ };
const DESPLEGABLE = 3, CASILLAS = 4, SECCION = 8;

function leerFormulario(html) {
    const m = html.match(/FB_PUBLIC_LOAD_DATA_ = ([\s\S]*?);<\/script>/);
    if (!m) throw hojas.fallo('Ahora mismo no se admiten respuestas: el formulario de optativas está cerrado.', 409);
    const d = JSON.parse(m[1])[1], campos = {};
    let paginas = 1;
    d[1].forEach(p => {
        if (p[3] === SECCION) paginas++;
        const q = p[4] && p[4][0];
        if (!q) return;
        const titulo = hojas.plano(p[1]), cual = Object.keys(PREGUNTAS).find(k => !campos[k] && PREGUNTAS[k].test(titulo));
        if (cual) campos[cual] = { entrada: 'entry.' + q[0], obligatoria: !!q[2], ayuda: hojas.texto(p[2]), opciones: (q[1] || []).map(o => o[0]).filter(Boolean), tipo: p[3] };
        else if (q[2]) campos.otra = hojas.texto(p[1]);
    });
    if (campos.otra || !campos.alumno || campos.alumno.tipo !== DESPLEGABLE || !campos.optativas || campos.optativas.tipo !== CASILLAS) {
        throw hojas.fallo('El formulario de optativas ha cambiado y desde aquí ya no se puede rellenar. Usa el enlace de Google.', 409);
    }
    const oculto = n => { const x = html.match(new RegExp('name="' + n + '" value="([^"]*)"')); return x ? x[1].replace(/&quot;/g, '"') : ''; };
    return { descripcion: String(d[0] || '').trim(), campos, paginas, fbzx: oculto('fbzx'), fvv: oculto('fvv') || '1' };
}

const formulario = denuevo => hojas.recordar('formulario', 120, async () => leerFormulario(await (await hojas.bajar(direccion + '/viewform')).text()), denuevo);

function comprobar(f, d) {
    const r = {}, C = f.campos;
    Object.keys(C).forEach(k => {
        const c = C[k], v = k === 'optativas' ? (Array.isArray(d.optativas) ? d.optativas : []).map(hojas.texto) : [hojas.texto(d[k]).slice(0, k === 'motivo' ? 1000 : 100)].filter(Boolean);
        if (c.obligatoria && !v.length) throw hojas.fallo({ discord: 'Falta tu nombre en Discord.', alumno: 'Elige tu personaje.', casa: 'Elige la casa.', curso: 'Elige el curso.', optativas: 'Marca al menos una optativa.' }[k] || 'Falta algo por rellenar.', 400);
        if (c.opciones.length && v.some(x => c.opciones.indexOf(x) < 0)) throw hojas.fallo(k === 'alumno' ? 'Ese personaje no está en la lista. Avisa al profesorado antes de enviarlo.' : 'Hay una respuesta que el formulario no admite. Vuelve a abrir este apartado.', 400);
        r[c.entrada] = v;
    });
    return r;
}

async function enviar(f, respuestas) {
    const p = new URLSearchParams();
    Object.keys(respuestas).forEach(k => respuestas[k].forEach(v => p.append(k, v)));
    p.append('fvv', f.fvv);
    p.append('fbzx', f.fbzx);
    p.append('pageHistory', Array.from({ length: f.paginas }, (_, i) => i).join(','));
    const r = await hojas.bajar(direccion + '/formResponse', { method: 'POST', body: p }), html = await r.text();
    // Si algo no le gusta, Google devuelve otra vez el formulario con sus preguntas.
    if (!r.ok || /<form[^>]+formResponse/.test(html)) throw hojas.fallo('El formulario de Google no ha aceptado la respuesta. Revísala y prueba otra vez.');
}

// Freno por si alguien pulsa sin parar.
const envios = new Map();
function frenar(clave) {
    const ahora = Date.now(), l = (envios.get(clave) || []).filter(t => ahora - t < 60000);
    if (l.length >= 6) throw hojas.fallo('Has enviado varias respuestas seguidas. Espera un minuto.', 429);
    envios.set(clave, l.concat(ahora));
    if (envios.size > 2000) envios.clear();
}

module.exports = ruta(['GET', 'POST'], async (req, q, conectar) => {
    if (req.method === 'POST') {
        const d = req.body || {}, f = await formulario();
        const respuestas = comprobar(f, d);
        if (!q.juego) frenar(String(req.headers['x-forwarded-for'] || '').split(',')[0]);
        await enviar(f, respuestas);
        return { alumno: hojas.texto(d.alumno), optativas: respuestas[f.campos.optativas.entrada] };
    }
    if (req.query.lista) {
        if (!q.edita && !q.juego) throw hojas.fallo('Solo el profesorado puede ver quién está apuntado.', q.nombre ? 403 : 401);
        const id = await hojas.hojaConfigurada(await conectar());
        if (!id) return { hoja: false, asignaturas: [], alumnos: [] };
        const p = (await hojas.pestanas(id)).find(x => /^optativas$/i.test(x.nombre));
        if (!p) throw hojas.fallo('La hoja de notas no tiene la pestaña OPTATIVAS.');
        return Object.assign({ hoja: true }, hojas.leerOptativas(await hojas.filasDe(id, p.gid, req.query.lista === '2')));
    }
    const f = await formulario(), r = {};
    Object.keys(f.campos).forEach(k => { const c = f.campos[k]; r[k] = { obligatoria: c.obligatoria, ayuda: c.ayuda, opciones: c.opciones }; });
    return { descripcion: f.descripcion, campos: r, enlace: direccion + '/viewform' };
});
Object.assign(module.exports, { leerFormulario, comprobar, enviar });
