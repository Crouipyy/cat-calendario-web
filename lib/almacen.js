// Leer y cambiar el calendario guardado (fila 1 de `calendario`) sin pisar a nadie.
// Quien lo cambia recibe lo que hay en ese momento y devuelve lo nuevo, todo en una sola operación.

function leerJSON(texto) {
    try {
        const v = JSON.parse(String(texto == null ? '' : texto).trim() || 'null');
        return v && typeof v === 'object' ? v : null;
    } catch (e) {
        return null;
    }
}

async function asegurarHistorial(conexion) {
    await conexion.execute(
        `CREATE TABLE IF NOT EXISTS calendario_historial (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            calendario_id INT NOT NULL,
            datos LONGTEXT NOT NULL,
            ultima_actualizacion INT UNSIGNED NOT NULL DEFAULT 0,
            actualizado_por VARCHAR(64) DEFAULT NULL,
            snapshot_ts TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            motivo VARCHAR(64) DEFAULT NULL,
            PRIMARY KEY (id),
            KEY idx_calendario_id (calendario_id),
            KEY idx_snapshot_ts (snapshot_ts)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
}

// Lo guardado, o null si no hay nada. Si la base de datos falla, da error: nunca contesta con una plantilla.
async function leer(conexion) {
    const [filas] = await conexion.execute('SELECT datos, ultima_actualizacion FROM calendario WHERE id = 1 LIMIT 1');
    return filas.length ? leerJSON(filas[0].datos) : null;
}

// hacer(actual) devuelve el calendario nuevo, o null para no guardar nada.
async function cambiar(conexion, quien, hacer) {
    await asegurarHistorial(conexion);
    await conexion.beginTransaction();
    try {
        const [filas] = await conexion.execute('SELECT datos, ultima_actualizacion, actualizado_por FROM calendario WHERE id = 1 LIMIT 1 FOR UPDATE');
        const antes = filas[0], nuevo = hacer(antes ? leerJSON(antes.datos) : null);
        if (!nuevo) {
            await conexion.rollback();
            return null;
        }
        // El juego y la web comparan esta fecha para saber si hay algo nuevo: siempre tiene que avanzar.
        nuevo.ultimaActualizacion = Math.max(Math.floor(Date.now() / 1000), (Number(antes && antes.ultima_actualizacion) || 0) + 1);
        if (antes) {
            await conexion.execute(
                'INSERT INTO calendario_historial (calendario_id, datos, ultima_actualizacion, actualizado_por, motivo) VALUES (1, ?, ?, ?, ?)',
                [String(antes.datos || ''), Number(antes.ultima_actualizacion) || 0, antes.actualizado_por || 'desconocido', 'before_overwrite']
            );
        }
        await conexion.execute(
            `INSERT INTO calendario (id, datos, ultima_actualizacion, actualizado_por) VALUES (1, ?, ?, ?)
             ON DUPLICATE KEY UPDATE datos = VALUES(datos), ultima_actualizacion = VALUES(ultima_actualizacion), actualizado_por = VALUES(actualizado_por)`,
            [JSON.stringify(nuevo), nuevo.ultimaActualizacion, String(quien || 'web').slice(0, 64)]
        );
        await conexion.commit();
        return nuevo;
    } catch (e) {
        await conexion.rollback().catch(() => {});
        throw e;
    }
}

module.exports = { leer, cambiar, leerJSON };
