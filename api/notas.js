// Las notas del boletín. No se escriben a mano: las importa un administrador de la hoja de notas, ya definitivas.
//
// GET  ?curso=1974-1975   lo que se importaría (sin curso: el que está activo)
// POST { accion: 'importar', curso, publicar } | { accion: 'publicar', publicado } | { accion: 'hoja', enlace }

const { ruta } = require('../lib/peticion');
const { asegurarTablas, registrarLog } = require('../lib/db');
const almacen = require('../lib/almacen');
const hojas = require('../lib/hojas');
const curso = require('../lib/curso');

const SIN_HOJA = 'Todavía no se ha dicho cuál es la hoja de notas.';

async function mirar(id, pedido, denuevo) {
    const { activo, finales } = hojas.cursosDe(await hojas.pestanas(id, denuevo));
    const curso = pedido || activo, de = finales.find(p => p.curso === curso);
    const r = { hoja: true, activo, curso, disponibles: finales.slice(0, 4).map(p => p.curso), encontrado: !!de };
    return Object.assign(r, de ? hojas.leerFinales(await hojas.filasDe(id, de.gid, denuevo)) : { alumnos: [], raras: [], porCurso: {}, asignaturas: {} });
}

function boletinNuevo(antes, m, publicar) {
    // De quién es cada fila (casa y personaje) no viene en la hoja: se conserva lo que ya se supiera.
    const conocidos = {};
    Object.values((antes && antes.filas) || {}).forEach(f => { if (f && f.nombreIc) conocidos[hojas.plano(f.nombreIc)] = f; });
    return Object.assign({}, antes, {
        publicado: publicar === true, anioEscolarLabel: 'Curso ' + m.curso, curso: m.curso, importado: Math.floor(Date.now() / 1000),
        asignaturasPorCurso: m.asignaturas, exclusiones: {},
        filas: m.alumnos.map(a => {
            const c = conocidos[hojas.plano(a.nombreIc)] || {};
            return { characterId: Number(c.characterId) || 0, nombreIc: a.nombreIc, casa: c.casa || 'Otra', factionIndex: Number(c.factionIndex) || 0, anyo: a.anyo, promocion: '', notas: a.notas };
        }),
    });
}

module.exports = ruta(['GET', 'POST'], async (req, q, conectar) => {
    if (!q.admin) throw hojas.fallo(q.nombre ? 'Solo las cuentas de administración pueden tocar las notas.' : 'Entra con tu cuenta de administración del calendario.', q.nombre ? 403 : 401);
    const conexion = await conectar(), d = req.body || {};
    const apuntar = async (accion, detalles) => { await asegurarTablas(conexion); await registrarLog(conexion, { username: q.nombre, rol: q.rol, accion, detalles }); };

    if (req.method === 'POST' && d.accion === 'hoja') {
        const id = hojas.idDeHoja(d.enlace);
        if (!id) throw hojas.fallo('Eso no parece el enlace de una hoja de cálculo de Google.', 400);
        const { activo } = hojas.cursosDe(await hojas.pestanas(id, true));
        if (!activo) throw hojas.fallo('Esa hoja no tiene ninguna pestaña que se llame «Notas Curso» con sus años.', 400);
        await hojas.ponerHoja(conexion, id);
        await curso.olvidar(conexion);
        await apuntar('hoja_de_notas', 'Cambia la hoja de la que se importan las notas.');
        return { activo };
    }

    if (req.method === 'POST' && d.accion === 'publicar') {
        const nuevo = await almacen.cambiar(conexion, q.nombre, cal => {
            const nb = cal && cal.tablonSecciones && cal.tablonSecciones.notasBoletin;
            if (!nb) return null;
            nb.publicado = d.publicado === true;
            return cal;
        });
        if (!nuevo) throw hojas.fallo('Todavía no hay notas que publicar.', 400);
        await apuntar(d.publicado === true ? 'publicar_notas' : 'ocultar_notas', nuevo.tablonSecciones.notasBoletin.anioEscolarLabel || '');
        return { publicado: d.publicado === true, ultimaActualizacion: nuevo.ultimaActualizacion };
    }

    const id = await hojas.hojaConfigurada(conexion);
    if (req.method === 'GET') {
        if (!id) return { hoja: false };
        const m = await mirar(id, /^\d{4}-\d{4}$/.test(req.query.curso || '') ? req.query.curso : '', true);
        return Object.assign(m, { alumnos: m.alumnos.length, raras: m.raras.slice(0, 8) });
    }

    if (d.accion !== 'importar') throw hojas.fallo('No se entiende lo que se pide.', 400);
    if (!id) throw hojas.fallo(SIN_HOJA, 400);
    const m = await mirar(id, /^\d{4}-\d{4}$/.test(d.curso || '') ? d.curso : '', false);
    if (!m.encontrado) throw hojas.fallo('La hoja no tiene las notas finales del curso ' + m.curso + '.', 400);
    if (!m.alumnos.length) throw hojas.fallo('La pestaña de las notas finales del curso ' + m.curso + ' está vacía.', 400);
    const nuevo = await almacen.cambiar(conexion, q.nombre, cal => {
        if (!cal) return null;
        const t = cal.tablonSecciones = cal.tablonSecciones && !Array.isArray(cal.tablonSecciones) ? cal.tablonSecciones : {};
        t.notasBoletin = boletinNuevo(t.notasBoletin, m, d.publicar);
        return cal;
    });
    if (!nuevo) throw hojas.fallo('Todavía no hay ningún calendario guardado.', 400);
    await apuntar('importar_notas', 'Curso ' + m.curso + ': ' + m.alumnos.length + ' alumnos' + (d.publicar === true ? ', publicadas.' : ', sin publicar.'));
    return { curso: m.curso, alumnos: m.alumnos.length, publicado: d.publicar === true, ultimaActualizacion: nuevo.ultimaActualizacion };
});
module.exports.boletinNuevo = boletinNuevo;
