// El curso IC («1975-1976») no se escribe a mano: es el de la pestaña de notas más nueva de la hoja.
// Se guarda dentro del calendario, en tablonSecciones.cursoIC, para que llegue también al juego.

const almacen = require('./almacen');
const hojas = require('./hojas');
const { registrarLog } = require('./db');

const CADA = 3 * 3600;
let mirado = 0;

const segundos = () => Math.floor(Date.now() / 1000);
const tablonDe = cal => (cal.tablonSecciones && typeof cal.tablonSecciones === 'object' && !Array.isArray(cal.tablonSecciones) ? cal.tablonSecciones : {});

const apuntar = (conexion, cuando) => conexion.execute(
    'INSERT INTO calendario_ajustes (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)', ['curso_mirado', String(cuando)]);

// Devuelve el calendario con el curso puesto. De vez en cuando mira la hoja; si algo falla, lo deja como estaba.
async function alDia(conexion, cal) {
    if (Date.now() - mirado < 600000) return cal;
    mirado = Date.now();
    try {
        const id = await hojas.hojaConfigurada(conexion);
        if (!id) return cal;
        const [filas] = await conexion.execute('SELECT valor FROM calendario_ajustes WHERE clave = ? LIMIT 1', ['curso_mirado']);
        if (filas.length && segundos() - Number(filas[0].valor) < CADA) return cal;
        await apuntar(conexion, segundos());
        let reloj;
        const lista = await Promise.race([hojas.pestanas(id), new Promise((_, no) => { reloj = setTimeout(() => no(new Error('Google tarda demasiado')), 6000); })]).finally(() => clearTimeout(reloj));
        const activo = hojas.cursosDe(lista).activo;
        if (!activo || tablonDe(cal).cursoIC === activo) return cal;
        const nuevo = await almacen.cambiar(conexion, 'curso', c => (c ? Object.assign(c, { tablonSecciones: Object.assign({}, tablonDe(c), { cursoIC: activo }) }) : null));
        if (nuevo) await registrarLog(conexion, { username: 'web', rol: 'web', accion: 'calendario', detalles: 'Cambia el curso: ahora es el ' + activo + '.' });
        return nuevo || cal;
    } catch (e) {
        console.warn('[API] No se ha podido mirar el curso IC:', e.message);
        return cal;
    }
}

// Al cambiar de hoja, el curso se vuelve a mirar la próxima vez que se abra el calendario.
async function olvidar(conexion) {
    mirado = 0;
    await apuntar(conexion, 0);
}

module.exports = { alDia, olvidar };
