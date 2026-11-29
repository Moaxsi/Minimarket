// Historial, búsqueda y mantenimiento de boletas
let historialBoletas = [];
let idBoletaAEliminar = null;

async function cargarModuloBoletas() {
    // Pide el historial y aplica los filtros actuales.
    try {
        const resp = await pedirApi(`/api/boletas`);
        if (resp.ok) {
            historialBoletas = await resp.json();
            filtrarBoletas();
        }
    } catch {
        historialBoletas = [];
        filtrarBoletas();
    }
}

function renderizarTablaBoletas(lista) {
    // Muestra las boletas con sus botones de detalle, corrección y eliminación.
    const tbody = elemento("cuerpo-tabla-boletas");
    if (!tbody) return;

    tbody.innerHTML = "";
    if (lista.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 24px; color: var(--texto-secundario);">No se encontraron boletas emitidas.</td></tr>`;
        mostrarIndicador("indicador-total-boletas", "Mostrando 0 comprobantes");
        return;
    }

    lista.forEach(b => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${escaparTexto(b.numeroComprobante)}</strong><small>${escaparTexto(b.tipoComprobante)}</small></td>
            <td data-etiqueta="Emisión">${escaparTexto(b.fechaVenta)}<small>Cajero: ${escaparTexto(b.nombreCajero)}</small></td>
            <td data-etiqueta="Cliente"><strong>${escaparTexto(b.clienteNombre)}</strong><small>${escaparTexto(b.clienteDocumento || '')}</small></td>
            <td data-etiqueta="Pago"><span class="insignia-estado ${b.metodoPago === 'Efectivo' ? 'disponible' : 'stock-bajo'}">${escaparTexto(b.metodoPago)}</span></td>
            <td data-etiqueta="Total"><strong class="precio-texto">S/ ${parseFloat(b.total).toFixed(2)}</strong></td>
            <td>
                <div class="grupo-botones-fila">
                    <button type="button" class="btn-accion-tabla btn-editar-fila" onclick="abrirModalDetalle(${b.idVenta})">Detalle</button>
                    <button type="button" class="btn-accion-tabla btn-editar-fila" onclick="abrirModalEditarBoleta(${b.idVenta})">Corregir</button>
                    <button type="button" class="btn-accion-tabla btn-eliminar-fila" onclick="abrirModalEliminarBoleta(${b.idVenta}, '${b.numeroComprobante}')">Eliminar</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    mostrarIndicador("indicador-total-boletas", `Mostrando ${lista.length} de ${historialBoletas.length} comprobantes`);
}

function filtrarBoletas() {
    // Busca por texto y aplica los filtros de comprobante y pago.
    const texto = (elemento("filtro-buscar-boleta")?.value || "").toLowerCase().trim();
    const tipo = elemento("filtro-tipo-comprobante")?.value || "";
    const metodo = elemento("filtro-metodo-boleta")?.value || "";

    const filtradas = historialBoletas.filter(b => {
        const campos = [b.numeroComprobante, b.clienteNombre, b.nombreCajero, b.clienteDocumento];
        const matchTexto = campos.some(campo => (campo || "").toLowerCase().includes(texto));
        const matchTipo = tipo === "" || b.tipoComprobante === tipo;
        const matchMetodo = metodo === "" || b.metodoPago === metodo;

        return matchTexto && matchTipo && matchMetodo;
    });

    renderizarTablaBoletas(filtradas);
}

function abrirModalDetalle(idVenta) {
    // Muestra el cliente, el pago y los productos de la boleta.
    const b = historialBoletas.find(item => item.idVenta === idVenta);
    if (!b) return;

    elemento("titulo-modal-detalle").innerText = `Detalle de ${b.numeroComprobante}`;
    elemento("datos-resumen-boleta-modal").innerHTML = `
        <strong>Fecha:</strong> ${escaparTexto(b.fechaVenta)} | <strong>Cajero:</strong> ${escaparTexto(b.nombreCajero)}<br>
        <strong>Cliente:</strong> ${escaparTexto(b.clienteNombre)} (${escaparTexto(b.clienteDocumento || 'Sin documento')}) | <strong>Pago:</strong> ${escaparTexto(b.metodoPago)}
    `;

    const tbody = elemento("cuerpo-items-boleta");
    tbody.innerHTML = "";

    (b.detalles || []).forEach(d => {
        const fila = document.createElement("tr");
        fila.innerHTML = `
            <td><strong>${escaparTexto(d.nombreProducto || d.nombre_producto)}</strong></td>
            <td data-etiqueta="Cantidad" style="text-align: center;">${d.cantidad}</td>
            <td data-etiqueta="P. unitario" style="text-align: right;">S/ ${parseFloat(d.precioUnitario || d.precio_unitario).toFixed(2)}</td>
            <td data-etiqueta="Subtotal" style="text-align: right;"><strong>S/ ${parseFloat(d.subtotal).toFixed(2)}</strong></td>
        `;
        tbody.appendChild(fila);
    });

    elemento("monto-total-detalle-modal").innerText = `S/ ${parseFloat(b.total).toFixed(2)}`;
    elemento("modal-detalle-boleta").classList.add("activa");
}

function cerrarModalDetalle() {
    // Oculta el detalle de la boleta.
    elemento("modal-detalle-boleta").classList.remove("activa");
}

function abrirModalEditarBoleta(idVenta) {
    // Carga los campos editables del comprobante.
    const b = historialBoletas.find(item => item.idVenta === idVenta);
    if (!b) return;

    elemento("edit-boleta-id").value = b.idVenta;
    elemento("edit-cliente-nombre").value = b.clienteNombre;
    elemento("edit-cliente-doc").value = b.clienteDocumento || "";
    elemento("edit-tipo-comprobante").value = b.tipoComprobante;
    elemento("edit-metodo-pago").value = b.metodoPago;

    actualizarSelectores();
    elemento("modal-editar-boleta").classList.add("activa");
}

function cerrarModalEditarBoleta() {
    // Oculta el formulario de corrección.
    elemento("modal-editar-boleta").classList.remove("activa");
}

async function procesarGuardadoEdicionBoleta(e) {
    // Envía los datos corregidos y vuelve a consultar el historial.
    e.preventDefault();
    const id = elemento("edit-boleta-id").value;
    const payload = {
        clienteNombre: elemento("edit-cliente-nombre").value.trim(),
        clienteDocumento: elemento("edit-cliente-doc").value.trim(),
        tipoComprobante: elemento("edit-tipo-comprobante").value,
        metodoPago: elemento("edit-metodo-pago").value
    };

    try {
        const resp = await enviarJson(`/api/ventas/${id}`, "PUT", payload);
        if (resp.ok) {
            cerrarModalEditarBoleta();
            await cargarModuloBoletas();
        } else {
            const datos = await resp.json().catch(() => ({}));
            alert(datos.error || "No se pudo corregir la boleta.");
        }
    } catch {
        alert("No hay conexión. Vuelve a intentar.");
    }
}

function abrirModalEliminarBoleta(idVenta, nro) {
    // Pide confirmación antes de eliminar la boleta.
    idBoletaAEliminar = idVenta;
    const boleta = historialBoletas.find(item => item.idVenta === idVenta);
    const efecto = boleta?.estado === "Simulada"
        ? "Se actualizarán los totales de ventas sin modificar el inventario."
        : "Se repondrán las unidades en el inventario y se actualizarán los totales de ventas.";
    elemento("mensaje-eliminar-boleta").innerHTML = `¿Eliminar la boleta <strong>${escaparTexto(nro)}</strong>? ${efecto}`;
    elemento("aviso-eliminar-boleta").textContent = "";
    elemento("btn-confirmar-eliminar-boleta").onclick = ejecutarEliminacionBoleta;
    elemento("modal-eliminar-boleta").classList.add("activa");
}

function cerrarModalEliminarBoleta() {
    // Oculta el aviso y limpia la selección.
    idBoletaAEliminar = null;
    elemento("modal-eliminar-boleta").classList.remove("activa");
}

async function ejecutarEliminacionBoleta() {
    // Elimina la boleta y permite reintentar si se pierde la conexión.
    const confirmar = elemento("btn-confirmar-eliminar-boleta");
    if (!idBoletaAEliminar || confirmar.disabled) return;
    const cancelar = elemento("btn-cancelar-eliminar-boleta");
    const aviso = elemento("aviso-eliminar-boleta");
    confirmar.disabled = true;
    cancelar.disabled = true;
    aviso.textContent = "Eliminando boleta…";

    try {
        const resp = await pedirApi(`/api/ventas/${idBoletaAEliminar}`, { method: "DELETE" });
        if (resp.ok || resp.status === 404) {
            await cargarModuloBoletas();
            cerrarModalEliminarBoleta();
        } else {
            const datos = await resp.json().catch(() => ({}));
            aviso.textContent = resp.status >= 500
                ? "No se pudo eliminar la boleta. Vuelve a intentar; si continúa, revisa el registro del servidor."
                : (datos.error || "No se pudo eliminar la boleta. Vuelve a intentar.");
        }
    } catch {
        aviso.textContent = "Se perdió la conexión. Vuelve a intentar para comprobar si se eliminó la boleta.";
    } finally {
        confirmar.disabled = false;
        cancelar.disabled = false;
    }
}
