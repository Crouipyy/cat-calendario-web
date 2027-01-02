'use strict';
/* Arranque: se carga el último. */

// Se llama cada vez que llega un calendario; la primera, o al abrirlo en el juego, coloca la vista en hoy.
let colocado = false;

function alCargar(abrir) {
  const primera = !colocado;
  if (abrir || primera) {
    colocado = true;
    const v = Estado.visor, a = Leido.ahora;
    cerrarHojas();
    // El curso de cada cual solo sirve para decirle su siguiente clase: al abrir, el horario se enseña siempre entero.
    let miCurso = guardado.leer('curso');
    if (miCurso === null) miCurso = v.anyo >= 1 && v.anyo <= 7 ? v.anyo + 'º' : '';
    const t = sinTildes(Estado.titulo);
    Object.assign(Estado, {
      dia: a.indice, semana: Math.floor(a.indice / 7) + 1, modo: 'dias', editar: false, curso: '', miCurso, profe: '',
      vista: /tablon/.test(t) ? 'tablon' : 'horario', horaLocal: guardado.leer('hora') !== 'espana',
    });
  }
  document.body.classList.remove('cargando');
  medir();
  pintar();
  if (abrir || primera) centrar();
}

function alGuardar() { pintar(); }

window.addEventListener('resize', () => {
  // El teclado del móvil encoge la página: mientras se escribe, nada se recoloca.
  if (conDedo && document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
  const antes = document.body.className;
  medir();
  if (!Leido) return;
  if (antes !== document.body.className) { pintar(); centrar(); } else { document.querySelectorAll('.vidrio').forEach(avisarDeMas); ajustarNombres(); }
});
window.addEventListener('beforeunload', e => { if (MODO === 'web' && hayCambios()) { e.preventDefault(); e.returnValue = ''; } });
setInterval(pasarTiempo, 5000);

medir();
if (MODO === 'web') {
  const empezar = () => (Conexion.empezado ? Conexion.cargarWeb() : Conexion.empezarWeb()).catch(e => {
    vaciar($('espera'));
    meter($('espera'), [h('p', null, e.message), boton('Probar otra vez', () => { vaciar($('espera')); meter($('espera'), 'Abriendo el calendario…'); empezar(); })]);
  });
  empezar();
}
