// Cada módulo conserva su HTML: cambiar de pestaña no recarga el documento.
const modulos = {
    productos: { clase: 'page-inventario', titulo: 'Productos', cargar: cargarCatalogoProductos },
    ventas: { clase: 'pagina-ventas', titulo: 'Ventas', cargar: cargarModuloVentas },
    boletas: { clase: 'pagina-boletas', titulo: 'Boletas', cargar: cargarModuloBoletas },
    cajeros: { clase: 'pagina-equipo', titulo: 'Cajeros', cargar: cargarModuloCajeros },
    movimientos: { clase: 'pagina-control', titulo: 'Movimientos', cargar: () => cargarHistorial('movimientos') },
    auditoria: { clase: 'pagina-control', titulo: 'Auditoría', cargar: () => cargarHistorial('auditoria') },
    permisos: { clase: 'pagina-control', titulo: 'Permisos', cargar: cargarPermisos }
};
const ultimaCargaModulo = new Map();
let moduloVisible = '';
let entradaModulo;
const ordenModulos = Object.keys(modulos);
const navegacionLateral = window.matchMedia('(min-width: 801px)');
const enlacesModulos = [...document.querySelectorAll('.pastilla-nav')];
const indicadorModulo = document.createElement('span');
indicadorModulo.className = 'indicador-modulo';
indicadorModulo.setAttribute('aria-hidden', 'true');
let movimientoIndicador;

function marcarModulo(nombre, rectAnterior) {
    // Marca el enlace activo y mueve el indicador del menú.
    movimientoIndicador?.cancel();
    for (const enlace of enlacesModulos) {
        const activo = enlace.hash === '#' + nombre;
        enlace.classList.toggle('activa', activo);
        if (activo) {
            enlace.setAttribute('aria-current', 'page');
            enlace.append(indicadorModulo);
        } else {
            enlace.removeAttribute('aria-current');
        }
    }
    if (!rectAnterior || !indicadorModulo.animate) return;
    const destino = indicadorModulo.getBoundingClientRect();
    if (!rectAnterior.width || !rectAnterior.height || !destino.width || !destino.height) return;
    movimientoIndicador = indicadorModulo.animate([
        { transform: `translate(${rectAnterior.left - destino.left}px, ${rectAnterior.top - destino.top}px) scale(${rectAnterior.width / destino.width}, ${rectAnterior.height / destino.height})` },
        { transform: 'none' }
    ], { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' });
}

async function prepararModulo(nombre) {
    // Carga los datos según el módulo y su última consulta.
    if (['ventas', 'boletas', 'auditoria', 'movimientos', 'permisos'].includes(nombre)) return modulos[nombre].cargar();
    const ahora = Date.now();
    if (ahora - (ultimaCargaModulo.get(nombre) || 0) < 15000) return;
    ultimaCargaModulo.set(nombre, ahora);
    await (nombre === 'caja' ? inicializarPuntoVenta() : modulos[nombre].cargar());
}

async function mostrarModulo() {
    // Usa el rol y el fragmento de la URL para mostrar la vista.
    if (!perfilActual) return;
    const solicitado = location.hash.slice(1);
    const administrador = esAdministrativo(perfilActual.rol);
    const moduloValido = Object.hasOwn(modulos, solicitado) && (solicitado !== 'permisos' || perfilActual.rol === 'DUENO');
    const nombre = administrador ? (moduloValido ? solicitado : 'productos') : 'caja';
    // Los enlaces internos de formularios y pedido no son rutas de módulos.
    if (solicitado && !moduloValido && solicitado !== 'caja' && moduloVisible) return;
    if (nombre === moduloVisible) return;
    cerrarSelectores();
    cerrarMenuUsuario();
    const vista = document.getElementById('vista-' + nombre);
    const primeraVista = !moduloVisible;
    if (!primeraVista) window.scrollTo({ top: 0, behavior: 'instant' });
    const animar = administrador && !movimientoReducido.matches;
    const rectAnterior = animar && navegacionLateral.matches && indicadorModulo.isConnected
        ? indicadorModulo.getBoundingClientRect() : null;
    const regreso = ordenModulos.indexOf(nombre) < ordenModulos.indexOf(moduloVisible);
    entradaModulo?.cancel();
    document.querySelectorAll('.vista-modulo').forEach(panel => panel.hidden = panel !== vista);
    document.body.className = administrador ? 'cuerpo-admin ' + modulos[nombre].clase : 'cuerpo-pos page-caja';
    document.getElementById('espacio-admin').hidden = !administrador;
    if (administrador) marcarModulo(nombre, rectAnterior);
    if (animar && vista.animate) {
        const distancia = navegacionLateral.matches ? 46 : 28;
        const origen = primeraVista ? 'translateY(18px)' : `translateX(${regreso ? -distancia : distancia}px)`;
        entradaModulo = vista.animate([
            { transform: origen, opacity: primeraVista ? .55 : .3 },
            { transform: 'none', opacity: 1 }
        ], { duration: primeraVista ? 350 : 420, easing: 'cubic-bezier(.2, .78, .2, 1)' });
    }
    const titulo = vista.querySelector('h1');
    titulo.tabIndex = -1;
    titulo.classList.add('titulo-enfoque-modulo');
    if (moduloVisible) titulo.focus({ preventScroll: true });
    document.title = (administrador ? modulos[nombre].titulo : 'Punto de venta') + ' · Minimarket Karina';
    history.replaceState(null, '', '#' + nombre);
    moduloVisible = nombre;
    const carga = prepararModulo(nombre);
    if (nombre === 'ventas') {
        dibujarGraficosVentas();
        chartLineasInstancia?.resize();
        chartCircularInstancia?.resize();
    }
    await carga;
}

let refrescandoCatalogo = false;
async function refrescarCatalogoVisible() {
    if (document.hidden || refrescandoCatalogo || !['productos', 'caja'].includes(moduloVisible)) return;
    refrescandoCatalogo = true;
    try {
        if (moduloVisible === 'productos') await actualizarProductosInventario(true);
        else await cargarProductosPOS(true);
    } finally {
        refrescandoCatalogo = false;
    }
}

window.setInterval(refrescarCatalogoVisible, 15000);
document.addEventListener('visibilitychange', refrescarCatalogoVisible);
window.addEventListener('focus', refrescarCatalogoVisible);

// Tras guardar o eliminar, recargamos los datos al volver a cada módulo.
document.addEventListener('datos-actualizados', () => ultimaCargaModulo.clear());
window.addEventListener('hashchange', mostrarModulo);
async function iniciarNavegacion() {
    // Carga el perfil y prepara la primera vista del usuario.
    try {
        perfilActual = await leerPerfil();
        if (!perfilActual) return;
        const caja = !esAdministrativo(perfilActual.rol);
        document.getElementById('estilo-admin').media = caja ? 'not all' : 'all';
        document.getElementById('estilo-caja').media = caja ? 'all' : 'not all';
        document.getElementById('estilo-caja-detalle').media = caja ? 'all' : 'not all';
        document.querySelector('.avatar-perfil').textContent = perfilActual.nombre[0].toUpperCase();
        document.querySelectorAll('.nombre-perfil').forEach(el => el.textContent = perfilActual.nombre);
        document.getElementById('avatar-cajero-header').textContent = perfilActual.nombre[0].toUpperCase();
        document.getElementById('nombre-cajero-header').textContent = perfilActual.nombre;
        document.querySelector('.rol-cajero-header').textContent = nombreRol(perfilActual.rol);
        document.querySelectorAll('[data-solo-dueno]').forEach(el => el.hidden = perfilActual.rol !== 'DUENO');
        document.querySelectorAll('.rol-usuario-sesion, .cabecera-dropdown small').forEach(el => el.textContent = nombreRol(perfilActual.rol));
        if (caja) actualizarVistaPedido();
        mejorarSelectores();
        document.getElementById('estado-inicio').hidden = true;
        const primeraCarga = mostrarModulo();
        if (!caja) {
            // Dejamos que la primera vista se pinte antes de preparar las demás.
            requestAnimationFrame(() => requestAnimationFrame(() => {
                Object.keys(modulos)
                    .filter(nombre => nombre === 'productos' || nombre === 'cajeros')
                    .forEach(nombre => prepararModulo(nombre));
            }));
        }
        await primeraCarga;
    } catch {
        document.getElementById('estado-inicio').hidden = false;
        document.getElementById('estado-inicio').textContent = 'No se pudo abrir tu espacio. Recarga para volver a intentar.';
    }
}

iniciarNavegacion();
document.addEventListener('DOMContentLoaded', dibujarGraficosVentas);
