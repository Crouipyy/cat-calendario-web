// Lo que el calendario saca solo de las hojas de Google: el curso IC («1975-1976», el de la pestaña de notas más nueva)
// y los profesores con sus asignaturas (de la hoja del personal). Se guardan dentro del calendario, en
// tablonSecciones.cursoIC y tablonSecciones.profesorado, para que lleguen también al juego.

const almacen = require('./almacen');
const hojas = require('./hojas');
const { registrarLog } = require('./db');

const CADA = 3 * 3600;
let mirado = 0;

const segundos = () => Math.floor(Date.now() / 1000);
const tablonDe = cal => (cal.tablonSecciones && typeof cal.tablonSecciones === 'object' && !Array.isArray(cal.tablonSecciones) ? cal.tablonSecciones : {});

// Si una hoja falla o tarda, lo suyo se queda como estaba.
function sinEsperar(promesa) {
    let reloj;
    return Promise.race([promesa, new Promise((_, no) => { reloj = setTimeout(() => no(new Error('Google tarda demasiado')), 6000); })])
        .catch(e => { console.warn('[API] No se ha podido mirar una hoja:', e.message); return null; }).finally(() => clearTimeout(reloj));
}

// Guarda en el calendario lo que haya cambiado. Devuelve el calendario nuevo, o null si no había nada que cambiar.
async function poner(conexion, cal, nuevo, quien) {
    const antes = tablonDe(cal), cambia = {}, frases = [];
    if (nuevo.cursoIC && antes.cursoIC !== nuevo.cursoIC) { cambia.cursoIC = nuevo.cursoIC; frases.push('Cambia el curso: ahora es el ' + nuevo.cursoIC + '.'); }
    if (nuevo.profesorado && JSON.stringify(antes.profesorado) !== JSON.stringify(nuevo.profesorado)) {
        const nombres = l => (Array.isArray(l) ? l : []).map(p => p.nombre), a = nombres(antes.profesorado), b = nombres(nuevo.profesorado);
        const entran = b.filter(n => a.indexOf(n) < 0), salen = a.filter(n => b.indexOf(n) < 0);
        cambia.profesorado = nuevo.profesorado;
        frases.push('Cambia la lista de profesores' + (entran.length ? '. Entran: ' + entran.join(', ') : '') + (salen.length ? '. Salen: ' + salen.join(', ') : '') + '.');
    }
    if (!frases.length) return null;
    const guardado = await almacen.cambiar(conexion, quien ? quien.nombre : 'curso', c => (c ? Object.assign(c, { tablonSecciones: Object.assign({}, tablonDe(c), cambia) }) : null));
    if (guardado) await registrarLog(conexion, { username: quien ? quien.nombre : 'web', rol: quien ? quien.rol : 'web', accion: 'calendario', detalles: frases.join('\n') });
    return guardado;
}

// Devuelve el calendario al día. Solo mira las hojas de vez en cuando.
async function alDia(conexion, cal) {
    if (Date.now() - mirado < 600000) return cal;
    mirado = Date.now();
    try {
        const notas = await hojas.hojaConfigurada(conexion), personal = await hojas.leerAjuste(conexion, 'hoja_personal');
        if (!notas && !personal) return cal;
        if (segundos() - Number(await hojas.leerAjuste(conexion, 'hojas_miradas')) < CADA) return cal;
        await hojas.ponerAjuste(conexion, 'hojas_miradas', segundos());
        const [cursoIC, profesorado] = await Promise.all([
            notas ? sinEsperar(hojas.pestanas(notas).then(l => hojas.cursosDe(l).activo)) : null,
            personal ? sinEsperar(hojas.profesoresDe(personal)) : null,
        ]);
        return await poner(conexion, cal, { cursoIC, profesorado }) || cal;
    } catch (e) {
        console.warn('[API] No se han podido mirar las hojas:', e.message);
        return cal;
    }
}

// Al cambiar de hoja, se vuelve a mirar la próxima vez que se abra el calendario.
async function olvidar(conexion) {
    mirado = 0;
    await hojas.ponerAjuste(conexion, 'hojas_miradas', 0);
}

module.exports = { alDia, olvidar, poner };
