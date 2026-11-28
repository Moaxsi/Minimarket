// Los filtros permanecen al cambiar de módulo. El servidor pagina el historial.
const paginasControl = { auditoria: 0, movimientos: 0 };
const consultasControl = {};
let productosMovimiento = [];
let guardandoMovimiento = false;
const textoControl = escaparTexto;
const fechaControl = valor => new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima'
}).format(new Date(valor + '-05:00'));
const accionesControl = { CREAR: 'Creación', EDITAR: 'Edición', ELIMINAR: 'Eliminación', ESTADO: 'Estado de cuenta', PIN: 'Cambio de PIN', VENDER: 'Venta registrada', CORREGIR: 'Corrección', MOVIMIENTO: 'Movimiento', PERMISOS: 'Permisos', INGRESAR: 'Inicio de sesión', ROL: 'Cambio de rol' };
const tiposMovimiento = { ENTRADA: 'Entrada', SALIDA: 'Salida', AJUSTE: 'Ajuste', VENTA: 'Venta', DEVOLUCION: 'Devolución' };

async function cargarHistorial(nombre, pagina = paginasControl[nombre]) {
    consultasControl[nombre]?.abort();
    const controlador = new AbortController();
    consultasControl[nombre] = controlador;
    const formulario = elemento('filtros-' + nombre);
    const desde = formulario.elements.desde.value;
    const hasta = formulario.elements.hasta.value;
    const estado = elemento('estado-' + nombre);
    if (desde && hasta && desde > hasta) {
        estado.textContent = 'La fecha inicial debe ser anterior a la final.';
        formulario.elements.desde.focus();
        return;
    }
    const parametros = new URLSearchParams(new FormData(formulario));
    if (!desde) parametros.delete('desde');
    if (!hasta) parametros.delete('hasta');
    parametros.set('pagina', pagina);
    const panel = elemento('vista-' + nombre);
    panel.setAttribute('aria-busy', 'true');
    estado.textContent = 'Consultando historial…';
    elemento('anterior-' + nombre).disabled = true;
    elemento('siguiente-' + nombre).disabled = true;
    try {
        const respuesta = await pedirApi('/api/' + nombre + '?' + parametros, { signal: controlador.signal });
        if (!respuesta.ok) throw new Error('No se pudo consultar el historial. Pulsa Filtrar para volver a intentar.');
        const datos = await respuesta.json();
        if (controlador.signal.aborted) return;
        paginasControl[nombre] = datos.number;
        const filas = datos.content.map(r => nombre === 'auditoria'
            ? `<tr><td data-campo="Fecha">${fechaControl(r.fecha)}</td><td data-campo="Responsable">${textoControl(r.usuario)}</td><td data-campo="Acción"><span class="control-etiqueta">${accionesControl[r.accion] || textoControl(r.accion)}</span></td><td data-campo="Módulo">${textoControl(r.entidad)}${r.idEntidad ? ' #' + r.idEntidad : ''}</td><td data-campo="Detalle">${textoControl(r.detalle)}</td></tr>`
            : `<tr><td data-campo="Fecha">${fechaControl(r.fecha)}</td><td data-campo="Producto"><strong>${textoControl(r.producto)}</strong><small>${textoControl(r.referencia)}</small></td><td data-campo="Tipo"><span class="control-etiqueta">${tiposMovimiento[r.tipo] || textoControl(r.tipo)}</span></td><td data-campo="Unidades" class="control-numero">${r.cantidad > 0 ? '+' : '−'}${Math.abs(r.cantidad)}</td><td data-campo="Stock anterior" class="control-numero">${r.stockAnterior}</td><td data-campo="Stock nuevo" class="control-numero">${r.stockNuevo}</td><td data-campo="Responsable y motivo"><strong>${textoControl(r.usuario)}</strong><small>${textoControl(r.motivo)}</small></td></tr>`);
        elemento('filas-' + nombre).innerHTML = filas.join('');
        estado.textContent = datos.totalElements ? `${datos.totalElements} registros encontrados. Mostrando ${datos.content.length}.` : 'No hay registros para estos filtros. Puedes limpiar la búsqueda o registrar nuevas operaciones.';
        elemento('pagina-' + nombre).textContent = `Página ${datos.number + 1} de ${Math.max(1, datos.totalPages)}`;
        const anterior = elemento('anterior-' + nombre), siguiente = elemento('siguiente-' + nombre);
        anterior.disabled = datos.first; siguiente.disabled = datos.last;
        anterior.onclick = () => cargarHistorial(nombre, datos.number - 1);
        siguiente.onclick = () => cargarHistorial(nombre, datos.number + 1);
    } catch (error) {
        if (error.name !== 'AbortError') estado.textContent = (error instanceof TypeError ? 'No hay conexión. Vuelve a intentar.' : error.message) || 'No hay conexión. Vuelve a intentar.';
    } finally {
        if (consultasControl[nombre] === controlador) panel.removeAttribute('aria-busy');
    }
}

function limpiarHistorial(nombre) {
    elemento('filtros-' + nombre).reset();
    actualizarSelectores();
    cargarHistorial(nombre, 0);
}

async function abrirMovimiento() {
    const dialogo = elemento('dialogo-movimiento');
    elemento('form-movimiento').reset();
    elemento('error-movimiento').textContent = '';
    productosMovimiento = [];
    const select = elemento('movimiento-producto');
    select.innerHTML = '<option value="">Cargando productos…</option>';
    select.disabled = true;
    dialogo.showModal();
    previsualizarMovimiento();
    try {
        const respuesta = await pedirApi('/api/productos');
        if (!respuesta.ok) throw new Error();
        productosMovimiento = await respuesta.json();
        select.replaceChildren(new Option('Selecciona un producto', ''));
        productosMovimiento.forEach(p => select.add(new Option(`${p.nombreProducto} · ${p.referencia}`, p.idProducto)));
        select.disabled = false;
        select.onchange = previsualizarMovimiento;
        if (!productosMovimiento.length) elemento('error-movimiento').textContent = 'Primero crea un producto desde Productos.';
    } catch {
        elemento('error-movimiento').textContent = 'No se pudo cargar el catálogo. Cierra y vuelve a abrir el formulario.';
    }
}

function previsualizarMovimiento() {
    const form = elemento('form-movimiento');
    const tipo = form.elements.tipo.value;
    elemento('etiqueta-cantidad').textContent = tipo === 'AJUSTE' ? 'Existencias contadas (nuevo stock total)' : tipo === 'SALIDA' ? 'Unidades que salen' : 'Unidades que ingresan';
    form.elements.cantidad.min = tipo === 'AJUSTE' ? 0 : 1;
    const p = productosMovimiento.find(p => String(p.idProducto) === form.elements.idProducto.value);
    elemento('stock-movimiento').textContent = p ? `Stock actual: ${p.stock} unidades.` : 'Selecciona el producto para ver sus existencias.';
    const cantidad = Number(form.elements.cantidad.value);
    const nuevo = p ? (tipo === 'AJUSTE' ? cantidad : p.stock + (tipo === 'SALIDA' ? -cantidad : cantidad)) : 0;
    elemento('resultado-movimiento').textContent = p && form.elements.cantidad.value !== '' ? `Stock resultante: ${nuevo} unidades. Se conservará el historial del cambio.` : '';
}

function cerrarMovimiento() {
    if (guardandoMovimiento) return;
    elemento('dialogo-movimiento').close();
}
elemento('dialogo-movimiento').addEventListener('cancel', e => { if (guardandoMovimiento) e.preventDefault(); });

async function guardarMovimiento(evento) {
    evento.preventDefault();
    if (guardandoMovimiento) return;
    const form = evento.currentTarget;
    const boton = form.querySelector('[type="submit"]');
    guardandoMovimiento = true; boton.disabled = true; boton.textContent = 'Guardando…';
    elemento('error-movimiento').textContent = '';
    try {
        const respuesta = await enviarJson('/api/movimientos', 'POST', {
            idProducto: Number(form.elements.idProducto.value), tipo: form.elements.tipo.value,
            cantidad: Number(form.elements.cantidad.value), motivo: form.elements.motivo.value.trim()
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) { elemento('error-movimiento').textContent = datos.error || 'No se pudo guardar el movimiento.'; return; }
        elemento('dialogo-movimiento').close();
        await cargarHistorial('movimientos', 0);
        elemento('estado-movimientos').textContent += ` Movimiento guardado. Stock actual: ${datos.stock} unidades.`;
    } catch {
        elemento('error-movimiento').textContent = 'No se pudo confirmar el resultado. Revisa el historial antes de intentar nuevamente.';
    } finally {
        guardandoMovimiento = false; boton.disabled = false; boton.textContent = 'Guardar movimiento';
    }
}

let cuentasPermisos = [];
async function cargarPermisos() {
    const estado = elemento('estado-permisos');
    estado.textContent = 'Consultando cuentas…';
    try {
        const respuesta = await pedirApi('/api/permisos');
        if (!respuesta.ok) throw new Error();
        cuentasPermisos = await respuesta.json();
        elemento('lista-permisos').innerHTML = cuentasPermisos.map(u => {
            const identidad = `<div class="permiso-identidad"><span class="permiso-avatar" aria-hidden="true">${textoControl(u.nombre.slice(0, 1))}</span><div><h2>${textoControl(u.nombre)}</h2><p>${nombreRol(u.rol)} · ${textoControl(u.estado)} · #${u.idUsuario}</p></div></div>`;
            if (u.rol === 'DUENO') return `<article class="permiso-persona">${identidad}<p class="control-nota">Tu cuenta de dueño conserva el control completo. Su rol está protegido.</p></article>`;
            return `<article class="permiso-persona">${identidad}
                <form class="form-rol-cuenta" onsubmit="guardarRolCuenta(event, ${u.idUsuario})">
                <label>Rol de ${textoControl(u.nombre)}<select name="rol"><option value="CAJERO" ${u.rol === 'CAJERO' ? 'selected' : ''}>Cajero</option><option value="ADMIN" ${u.rol === 'ADMIN' ? 'selected' : ''}>Administrador</option></select></label>
                <p class="control-nota">${u.rol === 'ADMIN' ? 'Gestiona el negocio. No puede crear cuentas ni asignar roles.' : 'Accede a Caja. Ajusta sus permisos a continuación.'}</p>
                <div class="permiso-pie"><p role="status" aria-live="polite"></p><button class="control-boton-suave" type="submit">Guardar rol</button></div></form>
                ${u.rol === 'CAJERO' ? `<form class="form-permisos-cajero" onsubmit="guardarPermisos(event, ${u.idUsuario})">
                <label class="permiso-opcion"><input name="puedeVender" type="checkbox" ${u.puedeVender ? 'checked' : ''}><span><strong>Registrar ventas</strong><small>Permite cobrar pedidos desde Caja.</small></span></label>
                <label class="permiso-opcion"><input name="puedeCambiarPin" type="checkbox" ${u.puedeCambiarPin ? 'checked' : ''}><span><strong>Cambiar su PIN</strong><small>Permite actualizar su clave personal.</small></span></label>
                <div class="permiso-pie"><p role="status" aria-live="polite"></p><button type="submit" class="control-boton-suave">Guardar permisos</button></div></form>` : ''}
                </article>`;
        }).join('');
        estado.textContent = `${cuentasPermisos.length} cuentas. Solo tú puedes asignar Administrador o Cajero.`;
    } catch {
        estado.textContent = 'No se pudieron cargar las cuentas. Pulsa Actualizar para volver a intentar.';
    }
}

async function guardarRolCuenta(evento, id) {
    evento.preventDefault();
    const form = evento.currentTarget, estado = form.querySelector('[role="status"]');
    const cuenta = cuentasPermisos.find(u => u.idUsuario === id);
    const rol = form.elements.rol.value;
    if (!cuenta || cuenta.rol === rol) { estado.textContent = 'La cuenta ya tiene ese rol.'; return; }
    if (!confirm(`¿Asignar el rol ${nombreRol(rol)} a ${cuenta.nombre}? ${rol === 'ADMIN' ? 'Tendrá acceso a la gestión del negocio.' : 'Su acceso quedará limitado a Caja.'} Tendrá que iniciar sesión nuevamente.`)) return;
    const boton = form.querySelector('button'); boton.disabled = true; form.elements.rol.disabled = true;
    estado.textContent = 'Guardando rol…';
    try {
        const respuesta = await enviarJson('/api/cuentas/' + id + '/rol', 'PUT', { rol });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudo cambiar el rol.');
        await cargarPermisos();
        elemento('estado-permisos').textContent = `Rol de ${cuenta.nombre} actualizado a ${nombreRol(rol)}. Sus sesiones anteriores se cerraron.`;
    } catch (error) { estado.textContent = error instanceof TypeError ? 'No hay conexión. Vuelve a intentar.' : error.message; }
    finally { boton.disabled = false; form.elements.rol.disabled = false; }
}

async function guardarPermisos(evento, id) {
    evento.preventDefault();
    const form = evento.currentTarget, boton = form.querySelector('button'), estado = form.querySelector('[role="status"]');
    boton.disabled = true;
    const permiso = { puedeVender: form.elements.puedeVender.checked, puedeCambiarPin: form.elements.puedeCambiarPin.checked };
    form.querySelectorAll('input').forEach(input => input.disabled = true);
    estado.textContent = 'Guardando…';
    try {
        const respuesta = await enviarJson('/api/permisos/' + id, 'PUT', permiso);
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudieron guardar los permisos.');
        estado.textContent = 'Permisos guardados. El cambio ya está activo.';
    } catch (error) { estado.textContent = (error instanceof TypeError ? 'No hay conexión. Vuelve a intentar.' : error.message) || 'No hay conexión. Vuelve a intentar.'; }
    finally { boton.disabled = false; form.querySelectorAll('input').forEach(input => input.disabled = false); }
}
