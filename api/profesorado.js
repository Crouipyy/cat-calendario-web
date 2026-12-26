// Los profesores del calendario salen de las pestañas «Profesores» y «Practicantes» de la hoja del personal. De esa hoja solo se guardan
// el nombre del personaje y sus asignaturas.
//
// GET  si ya hay hoja puesta
// POST { accion: 'hoja', enlace } | { accion: 'mirar' }   la lee ahora mismo, sin esperar a la próxima vez

const { ruta } = require('../lib/peticion');
const { asegurarTablas } = require('../lib/db');
const almacen = require('../lib/almacen');
const hojas = require('../lib/hojas');
const curso = require('../lib/curso');

module.exports = ruta(['GET', 'POST'], async (req, q, conectar) => {
    if (!q.admin) throw hojas.fallo(q.nombre ? 'Solo las cuentas de administración pueden cambiar la lista de profesores.' : 'Entra con tu cuenta de administración del calendario.', q.nombre ? 403 : 401);
    const conexion = await conectar(), d = req.body || {};
    let id = await hojas.leerAjuste(conexion, 'hoja_personal');
    if (req.method === 'GET') return { hoja: !!id };
    if (d.accion !== 'hoja' && d.accion !== 'mirar') throw hojas.fallo('No se entiende lo que se pide.', 400);
    if (d.accion === 'hoja') id = hojas.idDeHoja(d.enlace);
    if (!id) throw hojas.fallo(d.accion === 'hoja' ? 'Eso no parece el enlace de una hoja de cálculo de Google.' : 'Todavía no se ha dicho cuál es la hoja del personal.', 400);
    const profesorado = await hojas.profesoresDe(id, true), cal = await almacen.leer(conexion);
    if (!cal) throw hojas.fallo('Todavía no hay ningún calendario guardado.', 400);
    if (d.accion === 'hoja') await hojas.ponerAjuste(conexion, 'hoja_personal', id);
    await asegurarTablas(conexion);
    await curso.poner(conexion, cal, { profesorado }, q);
    const practicantes = profesorado.filter(p => p.practicante).length;
    return { profesores: profesorado.length - practicantes, practicantes };
});
