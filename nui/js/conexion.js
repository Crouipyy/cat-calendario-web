'use strict';
/* De dónde viene el calendario y a dónde se guarda: la web, el panel del juego (GMod) o FiveM.
   Avisa a la pantalla con alCargar(), alGuardar() y decir(), que están en pantalla.js e inicio.js. */

const MODO = window.MODO_GMOD ? 'juego' : location.href.indexOf('cfx-nui') >= 0 ? 'fivem' : 'web';

let contador = 0;

const Conexion = {
  llave: MODO === 'web' ? guardado.leer('calendario_token', true) : null,
  guardando: false, preguntado: 0, empezado: false,
  contestar: null, // en el juego, quien espera la respuesta a un guardado
  enEspera: null, // en el juego, lo último que ha llegado mientras había una hoja abierta
  preguntas: {}, // en el juego, lo que se ha preguntado y aún no tiene respuesta

  async pedir(ruta, opciones) {
    const o = Object.assign({ cache: 'no-store', headers: {} }, opciones);
    if (this.llave) o.headers.Authorization = 'Bearer ' + this.llave;
    if (o.datos) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(o.datos); delete o.datos; }
    let r, d;
    try { r = await fetch((window.API_URL || location.origin) + '/api/' + ruta, o); } catch (e) { throw new Error('No hay conexión con la web. Prueba otra vez en un momento.'); }
    try { d = await r.json(); } catch (e) { d = {}; }
    if (!r.ok || !d.success) {
      const error = new Error(d.error || 'La web no ha contestado bien (' + r.status + ').');
      error.estado = r.status;
      throw error;
    }
    return d;
  },

  // Notas y optativas: en la web contesta la API; en el juego, el servidor, que se lo pregunta a la API.
  async preguntar(que, datos) {
    const d = datos || {};
    if (MODO === 'juego') return this.alJuego((n) => window.gmod.CalPregunta(n, que, JSON.stringify(d)));
    const partes = que.split('.'), enviar = { importar: 1, publicar: 1, hoja: 1, mirar: 1, apuntar: 1 }[partes[1]];
    if (enviar) return this.pedir(partes[0], { method: 'POST', datos: Object.assign({ accion: partes[1] }, d) });
    return this.pedir(partes[0] + (partes[1] === 'lista' ? '?lista=' + (d.denuevo ? 2 : 1) : d.curso ? '?curso=' + encodeURIComponent(d.curso) : ''));
  },

  alJuego(mandar) {
    return new Promise((bien, mal) => {
      const n = ++contador, limite = setTimeout(() => this.responder({ id: n, mensaje: 'El servidor no ha contestado. Prueba otra vez en un momento.' }), 25000);
      this.preguntas[n] = r => { clearTimeout(limite); if (r.bien) bien(r.datos || {}); else mal(new Error(r.mensaje || 'No se ha podido hacer.')); };
      mandar(n);
    });
  },

  responder(r) {
    const espera = this.preguntas[r.id];
    delete this.preguntas[r.id];
    if (espera) espera(r);
  },

  ponerUsuario(u) {
    const p = !u ? [] : u.permisos && u.permisos.length ? u.permisos : u.rol === 'admin' ? ['editar', 'publicar'] : ['editar'];
    Estado.usuario = u;
    Estado.esAdmin = !!u && u.rol === 'admin';
    Estado.puedeEditar = p.indexOf('editar') >= 0;
    Estado.puedePublicar = p.indexOf('publicar') >= 0;
    if (!Estado.puedeEditar) Estado.editar = false;
  },

  // En el juego se puede editar por la clase del personaje o por la cuenta de la web; administrar, solo por la cuenta.
  ponerSesion(d) {
    const antes = Estado.puedeEditar;
    Estado.usuario = d.usuario || null;
    Estado.esAdmin = !!d.usuario && d.usuario.rol === 'admin';
    Estado.puedeEditar = !!d.esProfesor;
    Estado.puedePublicar = !!d.puedePublicarTablon;
    if (!Estado.puedeEditar) Estado.editar = false;
    // Quien edita recibe el calendario entero y el resto no: llega otra vez aunque no haya cambiado.
    if (antes !== Estado.puedeEditar) Estado.rev = 0;
  },

  olvidarSesion() {
    this.llave = null;
    guardado.poner('calendario_token', null, true);
    this.ponerUsuario(null);
  },

  recibir(cal) {
    Estado.cal = preparar(cal);
    Estado.base = copia(Estado.cal);
    Estado.pasos = [];
    leer();
  },

  async empezarWeb() {
    if (this.llave) {
      try { this.ponerUsuario((await this.pedir('verificar')).usuario); } catch (e) { if (e.estado === 401) this.olvidarSesion(); }
    }
    this.empezado = true;
    setInterval(() => { if (!document.hidden) this.mirarCambios(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.mirarCambios(); });
    await this.cargarWeb();
  },

  // Si la base de datos falla, la web contesta con un calendario de muestra y sin fecha: guardarlo borraría el bueno.
  async leerWeb() {
    const d = await this.pedir('calendario');
    if (d.ultimaActualizacion === undefined) throw new Error('La web no ha podido leer el calendario. Prueba otra vez en un momento.');
    return d.calendario;
  },

  async cargarWeb() {
    this.recibir(await this.leerWeb());
    alCargar();
  },

  // Si alguien ha guardado mientras tanto, sus cambios entran sin perder los que haya aquí a medias.
  async mirarCambios() {
    if (!Estado.base || this.guardando || Date.now() - this.preguntado < 15000) return;
    this.preguntado = Date.now();
    let cal;
    try { cal = await this.leerWeb(); } catch (e) { return; }
    if (this.guardando || (cal.ultimaActualizacion || 0) <= (Estado.base.ultimaActualizacion || 0) || !pantallaLibre()) return;
    this.juntarCon(cal);
    alCargar();
    decir(hayCambios() ? 'Otra persona ha guardado cambios. Los tuyos siguen aquí, sin guardar.' : 'El calendario se ha actualizado.');
  },

  // Tras un cambio hecho en la propia web (importar o publicar notas). En el juego lo manda el servidor.
  async traer() {
    if (MODO !== 'web') return;
    this.juntarCon(await this.leerWeb());
    alCargar();
  },

  juntarCon(cal) {
    const nuevo = preparar(cal);
    if (hayCambios()) {
      Estado.cal = juntar(Estado.base, Estado.cal, nuevo);
      Estado.pasos = [{ que: 'Cambios sin guardar', antes: JSON.stringify(nuevo) }];
    } else {
      Estado.cal = copia(nuevo);
    }
    Estado.cal.ultimaActualizacion = nuevo.ultimaActualizacion;
    Estado.base = nuevo;
    leer();
  },

  async entrar(usuario, clave) {
    // En el juego, la contraseña va del ordenador de cada uno a la web, sin pasar por el servidor.
    if (MODO === 'juego') { this.ponerSesion(await this.alJuego(n => window.gmod.CalEntrar(n, usuario, clave))); return; }
    const d = await this.pedir('login', { method: 'POST', datos: { username: usuario, password: clave } });
    this.llave = d.token;
    guardado.poner('calendario_token', d.token, true);
    this.ponerUsuario(d.usuario);
    // El boletín completo solo lo recibe quien ha entrado, así que hay que pedir el calendario otra vez.
    await this.cargarWeb();
  },

  salir() {
    if (MODO === 'juego') return this.alJuego(n => window.gmod.CalSalir(n)).then(d => { this.ponerSesion(d); pintar(); });
    this.olvidarSesion();
    return this.cargarWeb();
  },

  async guardar() {
    if (!Estado.puedeEditar || this.guardando) return;
    this.guardando = true;
    quitarPasados(Estado.cal);
    try {
      if (MODO === 'web') await this.guardarWeb();
      else if (MODO === 'juego') await this.guardarJuego();
      else {
        const enviado = copia(Estado.cal);
        await fetch('https://cat_calendario/guardarCambios', { method: 'POST', body: JSON.stringify({ calendario: enviado }) });
        this.darPorGuardado(enviado);
      }
      leer();
      alGuardar();
      decir('Calendario guardado.');
    } catch (e) {
      if (e.estado === 401) { this.olvidarSesion(); Estado.puedeEditar = Estado.editar = true; pedirSesion('Tu sesión ha caducado. Entra otra vez y guarda: tus cambios siguen aquí.', true); } else decir(e.message, true);
    }
    this.guardando = false;
  },

  // Lo que se haya cambiado mientras se guardaba sigue contando como sin guardar.
  darPorGuardado(enviado) {
    const antes = JSON.stringify(enviado);
    Estado.base = enviado;
    Estado.pasos = JSON.stringify(Estado.cal) === antes ? [] : [{ que: 'Cambios sin guardar', antes }];
  },

  async guardarWeb() {
    for (let intento = 0; ; intento++) {
      const enviado = copia(Estado.cal);
      try {
        const d = await this.pedir('calendario', { method: 'POST', datos: { calendario: enviado, ultimaActualizacion: enviado.ultimaActualizacion } });
        enviado.ultimaActualizacion = Estado.cal.ultimaActualizacion = d.ultimaActualizacion || enviado.ultimaActualizacion;
        this.darPorGuardado(enviado);
        return;
      } catch (e) {
        if (e.estado !== 409 || intento > 2) throw e;
        this.juntarCon(await this.leerWeb());
      }
    }
  },

  // El servidor contesta con el calendario ya guardado, que trae también lo que hayan cambiado otros.
  async guardarJuego() {
    const enviado = copia(Estado.cal);
    const d = await new Promise((bien, mal) => {
      const limite = setTimeout(() => { this.contestar = null; mal(new Error('El servidor no ha contestado. Tus cambios siguen aquí: prueba a guardar otra vez.')); }, 15000);
      this.contestar = r => { clearTimeout(limite); this.contestar = null; if (r.bien) bien(r); else mal(new Error(r.mensaje || 'No se ha podido guardar.')); };
      window.gmod.CalGuardar(JSON.stringify({ rev: Estado.rev, calendario: enviado }));
    });
    this.darPorGuardado(enviado);
    this.juntarCon(d.calendario);
    Estado.rev = d.rev;
  },

  // Otra persona ha cambiado el calendario con este abierto en el juego.
  actualizar(d) {
    if (d.rev <= Estado.rev) return;
    if (this.guardando || !pantallaLibre()) { this.enEspera = d; return; }
    this.enEspera = null;
    if (Estado.puedeEditar) this.juntarCon(d.calendario); else this.recibir(d.calendario);
    Estado.rev = d.rev;
    Estado.notasAlumno = d.notasVistaAlumno || null;
    alCargar();
    if (hayCambios()) decir('Otra persona ha guardado cambios. Los tuyos siguen aquí, sin guardar.');
  },

  cerrar() {
    if (MODO === 'juego') window.gmod.CalCerrar();
    else if (MODO === 'fivem') { document.body.style.display = 'none'; fetch('https://cat_calendario/cerrarCalendario', { method: 'POST', body: '{}' }); }
  },
};

// Lo que mandan los paneles de los juegos.
window.addEventListener('message', ev => {
  let d = ev.data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
  if (!d || !d.action || MODO === 'web') return;
  if (d.action === 'cerrarCalendario') { document.body.style.display = 'none'; return; }
  if (d.action === 'avisoCalendario') { decir(d.mensaje, d.mal); return; }
  if (d.action === 'respuesta') { Conexion.responder(d); return; }
  if (d.action === 'sesionCalendario') { Conexion.ponerSesion(d); if (Leido) pintar(); return; }
  if (d.action === 'calendarioGuardado') {
    if (Conexion.contestar) Conexion.contestar(d); else if (d.bien) Conexion.actualizar(d);
    return;
  }
  if (d.action === 'actualizarCalendario') { Conexion.actualizar(d); return; }
  if (d.action !== 'abrirCalendario') return;
  document.body.style.display = '';
  Conexion.ponerSesion(d);
  Estado.config = d.config || {};
  Estado.visor = d.contextoVisor || {};
  Estado.notasAlumno = d.notasVistaAlumno || null;
  Estado.titulo = d.tituloVentana || '';
  Estado.desfaseSemana = Number(d.desfaseSemana) || 0;
  Estado.rev = Number(d.rev) || 0;
  Conexion.recibir(d.calendario || {});
  alCargar(true);
  if (MODO === 'juego') window.gmod.CalListo();
});

if (MODO === 'juego') setInterval(() => { if (Conexion.enEspera) Conexion.actualizar(Conexion.enEspera); }, 1000);
