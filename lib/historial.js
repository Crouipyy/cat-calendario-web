// El historial de la web: qué cambió en cada guardado, con una frase por cambio.
// En calendario_logs, `detalles` lleva una línea por cambio. Los guardados de antes de existir esto solo decían la fecha
// del calendario («ts=…»): se completan comparando las copias de calendario_historial.

const { registrarLog } = require('./db');
const { leerJSON } = require('./almacen');
const { comparar } = require('./cambios');

const ACCION = 'calendario';
const ANTIGUA = 'guardar_calendario';
const POR_VEZ = 8;

async function apuntarCambios(conexion, quien, antes, despues) {
    const cambios = comparar(antes, despues);
    if (cambios.length) await registrarLog(conexion, { username: quien.nombre, rol: quien.rol, accion: ACCION, detalles: cambios.join('\n') });
    return cambios;
}

async function copias(conexion, tabla, ids) {
    if (!ids.length) return new Map();
    const [filas] = await conexion.query('SELECT id, datos FROM ' + tabla + ' WHERE id IN (?)', [ids]);
    return new Map(filas.map(f => [Number(f.id), leerJSON(f.datos)]));
}

// Completa unos pocos guardados antiguos, los más recientes primero. Devuelve cuántos quedan.
async function completarAntiguos(conexion) {
    const [viejos] = await conexion.execute('SELECT id, detalles FROM calendario_logs WHERE accion = ? ORDER BY id DESC LIMIT ' + POR_VEZ, [ANTIGUA]);
    if (!viejos.length) return 0;
    const pedidos = viejos.map(v => ({ id: v.id, ts: Number((/ts=(\d+)/.exec(v.detalles || '') || [])[1]) || 0 }));
    const fechas = pedidos.map(p => p.ts).filter(Boolean), desde = Math.min(...fechas) - 86400, hasta = Math.max(...fechas) + 86400;
    const [lista] = fechas.length
        ? await conexion.query('SELECT id, ultima_actualizacion AS ts FROM calendario_historial WHERE ultima_actualizacion <= ? AND snapshot_ts BETWEEN FROM_UNIXTIME(?) AND FROM_UNIXTIME(?)', [Math.max(...fechas), desde, hasta])
        : [[]];
    const [ahora] = await conexion.query('SELECT datos, ultima_actualizacion AS ts FROM calendario WHERE id = 1');
    pedidos.forEach(p => {
        lista.forEach(c => {
            const ts = Number(c.ts), id = Number(c.id);
            if (p.ts && ts === p.ts) p.despues = id;
            else if (ts < p.ts && (!p.antes || ts > p.antes.ts || (ts === p.antes.ts && id > p.antes.id))) p.antes = { id, ts };
        });
    });
    const datos = await copias(conexion, 'calendario_historial', [...new Set(pedidos.reduce((l, p) => l.concat(p.antes ? p.antes.id : [], p.despues || []), []))]);
    const actual = ahora.length ? { ts: Number(ahora[0].ts), datos: leerJSON(ahora[0].datos) } : { ts: 0 };
    for (const p of pedidos) {
        const antes = p.antes && datos.get(p.antes.id), despues = p.despues ? datos.get(p.despues) : p.ts && p.ts === actual.ts ? actual.datos : null;
        // Sin copias no se puede saber qué cambió: se deja vacío (NULL). Si no cambió nada, texto en blanco.
        let detalles = null;
        try { if (antes && despues) detalles = comparar(antes, despues).join('\n'); } catch (e) { console.warn('[historial] Copia ilegible:', e.message); }
        await conexion.execute('UPDATE calendario_logs SET accion = ?, detalles = ? WHERE id = ? AND accion = ?', [ACCION, detalles, p.id, ANTIGUA]);
    }
    const [resto] = await conexion.execute('SELECT COUNT(*) AS n FROM calendario_logs WHERE accion = ?', [ANTIGUA]);
    return Number(resto[0].n) || 0;
}

module.exports = { apuntarCambios, completarAntiguos };
