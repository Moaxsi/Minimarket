// Registro de cajeros, estado de cuentas y cambio de PIN
let listaCajeros = [];

async function cargarModuloCajeros() {
    // Pide la lista de cajeros y refresca la tabla y los contadores.
    try {
        const resp = await pedirApi(`/api/cajeros`);
        if (resp.ok) {
            listaCajeros = await resp.json();
            renderizarTablaCajeros();
            actualizarMetricasCajeros();
        } else {
            avisarCajeros("No se pudo cargar el equipo. Recarga la página.");
        }
    } catch {
        avisarCajeros("No se pudo cargar el equipo. Recarga la página.");
    }
}

function actualizarMetricasCajeros() {
    // Cuenta las cuentas activas e inactivas.
    const total = listaCajeros.length;
    const activos = listaCajeros.filter(c => (c.estado || "").toLowerCase() === "activo").length;
    mostrarIndicador("metrica-total-cajeros", total);
    mostrarIndicador("metrica-activos-cajeros", activos);
    mostrarIndicador("metrica-inactivos-cajeros", total - activos);
}

function renderizarTablaCajeros() {
    // Crea las filas y conecta los botones de cada cajero.
    const tbody = elemento("cuerpo-tabla-cajeros");
    tbody.replaceChildren();
    if (!listaCajeros.length) {
        tbody.innerHTML = '<tr class="fila-vacia"><td colspan="3">Aún no hay cajeros registrados.</td></tr>';
        return;
    }

    for (const cajero of listaCajeros) {
        const activo = cajero.estado === "Activo";
        const fila = document.createElement("tr");
        fila.innerHTML = `
            <td class="cuenta-cajero">
                <span class="inicial-equipo" aria-hidden="true">${escaparTexto(cajero.nombreCompleto[0].toUpperCase())}</span>
                <span><strong>${escaparTexto(cajero.nombreCompleto)}</strong><small>@${escaparTexto(cajero.usuarioLogin)}</small></span>
            </td>
            <td data-etiqueta="Estado"><span class="insignia-estado ${activo ? "activo" : "inactivo"}">${activo ? "Activo" : "Inactivo"}</span></td>
            <td>
                <div class="grupo-botones-fila">
                    <button type="button" class="btn-accion-tabla btn-editar-fila">Cambiar PIN</button>
                    <button type="button" class="btn-accion-tabla ${activo ? "btn-eliminar-fila" : "btn-editar-fila"}">${activo ? "Desactivar" : "Activar"}</button>
                </div>
            </td>`;
        const [botonPin, botonEstado] = fila.querySelectorAll("button");
        botonPin.onclick = () => abrirModalCambioPin(cajero.idUsuario, cajero.nombreCompleto);
        botonEstado.onclick = () => alternarEstadoCajero(cajero.idUsuario, !activo, cajero.nombreCompleto, botonEstado);
        tbody.appendChild(fila);
    }
}

function avisarCajeros(texto) {
    // Escribe el resultado de una operación en la vista.
    elemento("aviso-cajeros").textContent = texto;
}

async function procesarCrearCajero(e) {
    // Valida el PIN y registra la cuenta de caja en el servidor.
    e.preventDefault();
    const boton = e.currentTarget.querySelector('[type="submit"]');
    const nombre = elemento("cajero-nombre").value.trim();
    const usuarioLogin = elemento("cajero-usuario").value.trim();
    const pin = elemento("cajero-pin").value.trim();

    if (!/^[0-9]{4}$/.test(pin)) {
        avisarCajeros("El PIN debe tener exactamente 4 dígitos.");
        return;
    }

    boton.disabled = true;
    try {
        const resp = await enviarJson(`/api/cajeros`, "POST", { nombreCompleto: nombre, usuarioLogin: usuarioLogin, codigoPin: pin });

        if (resp.ok) {
            elemento("formulario-crear-cajero").reset();
            await cargarModuloCajeros();
            avisarCajeros("Cuenta de caja creada.");
        } else {
            const err = await resp.json();
            avisarCajeros(err.error || "No se pudo crear la cuenta.");
        }
    } catch {
        avisarCajeros("No hay conexión. Vuelve a intentar.");
    } finally {
        boton.disabled = false;
    }
}

async function alternarEstadoCajero(id, activar, nombre, boton) {
    // Confirma la desactivación y solicita el cambio de estado.
    if (!activar && !confirm(`¿Desactivar la cuenta de ${nombre} y cerrar su sesión?`)) return;
    boton.disabled = true;
    try {
        const resp = await pedirApi(`/api/cajeros/${id}/estado`, { method: "PUT" });
        if (!resp.ok) throw new Error();
        await cargarModuloCajeros();
        avisarCajeros(activar ? "Cuenta activada." : "Cuenta desactivada.");
    } catch {
        avisarCajeros("No se pudo cambiar el estado de la cuenta.");
        boton.disabled = false;
    }
}

function abrirModalCambioPin(id, nombre) {
    // Prepara el formulario para el cajero elegido.
    elemento("form-cambiar-pin").reset();
    elemento("pin-cajero-id").value = id;
    elemento("texto-cajero-cambio-pin").textContent = `Nueva clave para ${nombre}`;
    elemento("aviso-pin-cajero").textContent = "";
    elemento("modal-pin-cajero").showModal();
}

function cerrarModalPin() {
    // Limpia y cierra el formulario de cambio de PIN.
    elemento("form-cambiar-pin").reset();
    elemento("modal-pin-cajero").close();
}

async function procesarCambioPin(e) {
    // Valida los cuatro dígitos y envía el nuevo PIN.
    e.preventDefault();
    const boton = e.currentTarget.querySelector('[type="submit"]');
    const id = elemento("pin-cajero-id").value;
    const pin = elemento("nuevo-pin-input").value.trim();

    if (!/^[0-9]{4}$/.test(pin)) {
        elemento("aviso-pin-cajero").textContent = "El PIN debe tener exactamente 4 dígitos.";
        return;
    }

    boton.disabled = true;
    try {
        const resp = await enviarJson(`/api/cajeros/${id}/pin`, "PUT", { codigoPin: pin });
        if (resp.ok) {
            cerrarModalPin();
            avisarCajeros("PIN actualizado. El cajero debe iniciar sesión de nuevo.");
        } else {
            const datos = await resp.json();
            elemento("aviso-pin-cajero").textContent = datos.error || "No se pudo cambiar el PIN.";
        }
    } catch {
        elemento("aviso-pin-cajero").textContent = "No hay conexión. Vuelve a intentar.";
    } finally {
        boton.disabled = false;
    }
}
