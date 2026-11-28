// Comprobante, pago y confirmación de la venta
let tipoComprobanteActual = "Boleta simple";
let metodoPagoActual = "Efectivo";
let cobrandoVenta = false;

function cerrarSesionCajero() {
    // Cierra la sesión desde el botón de caja.
    salir();
}

function seleccionarComprobante(tipo) {
    // Marca el tipo de boleta y muestra el DNI cuando corresponde.
    tipoComprobanteActual = tipo;

    const btnSimple = elemento("btn-comp-simple");
    const btnDni = elemento("btn-comp-dni");
    const bloqueClienteDni = elemento("bloque-datos-cliente-dni");

    const conDni = tipo === "Boleta con DNI";
    marcarOpcionCaja(btnDni, conDni);
    marcarOpcionCaja(btnSimple, !conDni);
    bloqueClienteDni.hidden = !conDni;
}

function seleccionarMetodo(metodo) {
    // Guarda si el cliente paga por efectivo o Yape.
    metodoPagoActual = metodo;

    const btnEf = elemento("btn-pago-efectivo");
    const btnYape = elemento("btn-pago-yape");

    const efectivo = metodo === "Efectivo";
    marcarOpcionCaja(btnEf, efectivo);
    marcarOpcionCaja(btnYape, !efectivo);
}

function marcarOpcionCaja(boton, activa) {
    // Actualiza el aspecto y el estado accesible de una opción.
    boton.classList.toggle("activa", activa);
    boton.setAttribute("aria-pressed", String(activa));
}

elemento("form-cobro-caja").addEventListener("submit", confirmarVenta);

async function confirmarVenta(evento) {
    // Valida el cliente, envía el pedido y espera el comprobante guardado.
    evento.preventDefault();
    if (cobrandoVenta || !carritoPedido.length || dialogoPedido.classList.contains("cerrando")) return;

    const aviso = elemento("aviso-caja");
    let clienteNombre = "CLIENTE GENERAL";
    let clienteDni = "";

    if (tipoComprobanteActual === "Boleta con DNI") {
        const inputNombre = elemento("cliente-nombre-pos")?.value.trim();
        const inputDni = elemento("cliente-dni-pos")?.value.trim();

        if (!inputNombre) {
            aviso.textContent = "Ingresa el nombre del cliente para emitir la boleta con DNI.";
            elemento("cliente-nombre-pos").focus();
            return;
        }

        if (!/^[0-9]{8}$/.test(inputDni || "")) {
            aviso.textContent = "Ingresa los 8 dígitos del DNI.";
            elemento("cliente-dni-pos").focus();
            return;
        }

        clienteNombre = inputNombre;
        clienteDni = inputDni;
    }

    const campos = elemento("campos-cobro");
    const cerrarPedido = document.querySelector(".cerrar-pedido");
    const boton = document.querySelector("#btn-procesar-venta span");
    const payload = {
        clienteNombre,
        clienteDocumento: clienteDni,
        tipoComprobante: tipoComprobanteActual,
        metodoPago: metodoPagoActual,
        items: carritoPedido.map(item => ({ idProducto: item.idProducto, cantidad: item.cantidad }))
    };

    cobrandoVenta = true;
    campos.disabled = true;
    cerrarPedido.disabled = true;
    boton.textContent = "Registrando venta…";
    actualizarVistaPedido();
    aviso.textContent = "Registrando venta…";
    try {
        const resp = await enviarJson("/api/ventas", "POST", payload);
        const datos = await resp.json();
        if (!resp.ok) {
            aviso.textContent = datos.error || "No se pudo registrar la venta.";
            return;
        }

        carritoPedido = [];
        mostrarCambiosPedido();
        mostrarModalExito(datos.numeroComprobante, clienteNombre, clienteDni, Number(datos.total), datos.items);
        elemento("cliente-nombre-pos").value = "";
        elemento("cliente-dni-pos").value = "";
        seleccionarComprobante("Boleta simple");
        await cargarProductosPOS();
        aviso.textContent = "";
    } catch {
        aviso.textContent = "Se perdió la conexión. Confirma el estado de la venta antes de volver a cobrar.";
    } finally {
        cobrandoVenta = false;
        campos.disabled = false;
        cerrarPedido.disabled = false;
        boton.textContent = "Confirmar venta";
        actualizarVistaPedido();
    }
}

function mostrarModalExito(nroComprobante, cliente, dni, total, items) {
    // Muestra el resumen del comprobante que devolvió el servidor.
    const resumen = elemento("ticket-resumen-modal");

    if (resumen) {
        const itemsHtml = items.map(it => {
            const sub = it.precioUnitario * it.cantidad;
            return `
                <div class="fila-prod-recibo">
                    <span>${it.cantidad} &times; ${escaparTexto(it.nombreProducto)}</span>
                    <strong>${precioCaja(sub)}</strong>
                </div>
            `;
        }).join("");

        resumen.innerHTML = `
            <div class="linea-dato-recibo">
                <span>N° Comprobante:</span>
                <strong>${escaparTexto(nroComprobante)}</strong>
            </div>
            <div class="linea-dato-recibo">
                <span>Cajero:</span>
                <strong>${escaparTexto(perfilActual.nombre)}</strong>
            </div>
            <div class="linea-dato-recibo">
                <span>Cliente:</span>
                <strong>${escaparTexto(cliente)} ${dni ? '(' + escaparTexto(dni) + ')' : ''}</strong>
            </div>
            <div class="linea-dato-recibo">
                <span>Tipo / Pago:</span>
                <strong>${tipoComprobanteActual} • ${metodoPagoActual}</strong>
            </div>
            <div class="divisor-recibo"></div>
            <div class="lista-items-recibo">
                ${itemsHtml}
            </div>
            <div class="linea-total-recibo">
                <span>Total Pagado:</span>
                <strong>${precioCaja(total)}</strong>
            </div>
        `;
    }

    if (dialogoPedido.open) dialogoPedido.close();
    abrirDialogoCaja("modal-ticket-exito");
}

function cerrarModalExito() {
    // Cierra el comprobante para volver al catálogo.
    cerrarDialogoCaja("modal-ticket-exito");
}
