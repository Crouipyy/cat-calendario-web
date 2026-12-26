// Lo que se repite en cada ruta: permisos, conexión y errores que se entienden.

const crypto = require('crypto');
const { verificarBearer, normalizarPermisos } = require('./auth');
const { obtenerConexion } = require('./db');

function claveDelJuego(req) {
    const secreto = (process.env.CAT_CAL_SYNC_SECRET || process.env.CAT_CAL_SYNC || '').trim(), llega = req.headers['x-catcal-sync-token'];
    if (!secreto || typeof llega !== 'string') return false;
    const a = Buffer.from(llega.trim()), b = Buffer.from(secreto);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Quién pregunta: su cuenta de la web, si la tiene, y si viene del servidor del juego.
function quien(req) {
    const cuenta = verificarBearer(req), permisos = cuenta ? normalizarPermisos(cuenta) : [];
    return {
        nombre: cuenta ? cuenta.username : '', rol: cuenta ? cuenta.rol || 'profesor' : '', admin: !!cuenta && cuenta.rol === 'admin',
        edita: permisos.indexOf('editar') >= 0, juego: claveDelJuego(req),
    };
}

// hacer(req, q, conectar) devuelve lo que se contesta. La conexión solo se abre si se pide, y se cierra sola.
function ruta(metodos, hacer) {
    return async function (req, res) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', metodos.concat('OPTIONS').join(', '));
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CatCal-Sync-Token');
        res.setHeader('Cache-Control', 'no-store');
        if (req.method === 'OPTIONS') return res.status(200).end();
        if (metodos.indexOf(req.method) < 0) return res.status(405).json({ error: 'Method not allowed' });
        let conexion = null;
        const conectar = async () => {
            conexion = conexion || await obtenerConexion();
            if (!conexion) throw Object.assign(new Error('La base de datos no contesta. Prueba otra vez en un momento.'), { estado: 503, claro: true });
            return conexion;
        };
        try {
            return res.status(200).json(Object.assign({ success: true }, await hacer(req, quien(req), conectar)));
        } catch (e) {
            if (!e.claro) console.error('[API]', req.url, e);
            return res.status(e.estado || 500).json({ error: e.claro ? e.message : 'Algo ha fallado en la web. Prueba otra vez en un momento.' });
        } finally {
            if (conexion) await conexion.end().catch(() => {});
        }
    };
}

module.exports = { ruta };
