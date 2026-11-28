// Carrito, cantidades y total del pedido
let carritoPedido = [];

function precioCaja(valor) {
    // Formatea un importe con dos decimales y el símbolo de soles.
    return `S/\u00a0${valor.toFixed(2)}`;
}

function alternarProductoCarrito(prod) {
    // Agrega un producto con stock o lo quita si ya estaba elegido.
    if (cobrandoVenta) return;
    const id = prod.idProducto || prod.id_producto;
    const stock = parseInt(prod.stock || 0);

    const index = carritoPedido.findIndex(item => item.idProducto === id);

    if (index !== -1) {
        carritoPedido.splice(index, 1);
    } else {
        if (stock <= 0) {
            alert("Este producto se encuentra agotado en stock.");
            return;
        }

        carritoPedido.push({
            idProducto: id,
            nombreProducto: prod.nombreProducto || prod.nombre_producto,
            precioUnitario: parseFloat(prod.precio || 0),
            cantidad: 1
        });
    }

    mostrarCambiosPedido();
}

function modificarCantidad(idProducto, cambio) {
    // Calcula la cantidad al usar los botones de más y menos.
    const item = carritoPedido.find(i => i.idProducto === idProducto);
    if (item) cambiarCantidad(idProducto, item.cantidad + cambio);
}

function cambiarCantidadManual(idProducto, nuevoValor) {
    // Convierte a número la cantidad escrita.
    cambiarCantidad(idProducto, parseInt(nuevoValor));
}

function cambiarCantidad(idProducto, cantidad) {
    // Limita la cantidad al stock y quita las cantidades vacías o en cero.
    if (cobrandoVenta) return;
    const item = carritoPedido.find(i => i.idProducto === idProducto);
    if (!item) return;

    const producto = catalogoProductosPOS.find(p => (p.idProducto || p.id_producto) === idProducto);
    const disponibles = Number(producto?.stock) || 0;
    if (cantidad > disponibles) alert(`Stock máximo alcanzado (${disponibles} disponibles).`);
    if (isNaN(cantidad) || cantidad <= 0 || disponibles <= 0) {
        carritoPedido = carritoPedido.filter(i => i.idProducto !== idProducto);
    } else {
        item.cantidad = Math.min(cantidad, disponibles);
    }
    mostrarCambiosPedido();
}

function mostrarCambiosPedido() {
    // Refresca el pedido y las tarjetas seleccionadas.
    actualizarVistaPedido();
    sincronizarTarjetas();
}

function limpiarPedido() {
    // Vacía el carrito y devuelve el foco al título.
    if (cobrandoVenta) return;
    elemento("titulo-pedido").focus({ preventScroll: true });
    carritoPedido = [];
    mostrarCambiosPedido();
}

function actualizarVistaPedido() {
    // Actualiza las filas y los totales conservando los controles existentes.
    const contenedor = elemento("lista-items-pedido");
    const unidades = carritoPedido.reduce((suma, item) => suma + item.cantidad, 0);
    const cuentaPedido = elemento("cantidad-items-pedido");
    if (cuentaPedido.textContent !== String(unidades)) {
        cuentaPedido.textContent = unidades;
        const resumen = `${unidades} ${unidades === 1 ? "unidad" : "unidades"}`;
        elemento("resumen-atajo-pedido").textContent = resumen;
        elemento("estado-pedido").textContent = `${resumen} en el pedido.`;
    }
    const sinPedido = cobrandoVenta || !carritoPedido.length;
    elemento("btn-procesar-venta").disabled = sinPedido;
    document.querySelector(".btn-limpiar-pedido").disabled = sinPedido;

    contenedor.querySelectorAll(".fila-item-pedido").forEach(fila => {
        if (carritoPedido.some(item => item.idProducto === Number(fila.dataset.productoId))) return;
        if (fila.contains(document.activeElement)) {
            elemento("titulo-pedido").focus({ preventScroll: true });
        }
        fila.remove();
    });
    contenedor.querySelector(".pedido-vacio").hidden = carritoPedido.length > 0;

    let totalAcumulado = 0;
    carritoPedido.forEach(item => {
        const subtotal = item.precioUnitario * item.cantidad;
        totalAcumulado += subtotal;

        let fila = contenedor.querySelector(`[data-producto-id="${item.idProducto}"]`);
        if (!fila) {
            fila = document.createElement("div");
            fila.className = "fila-item-pedido";
            fila.dataset.productoId = item.idProducto;
            fila.innerHTML = `
                <div class="item-cabecera-fila">
                    <strong>${escaparTexto(item.nombreProducto)}</strong>
                    <span class="item-subtotal-fila"></span>
                </div>
                <div class="item-controles-fila">
                    <span class="item-precio-unitario-tag">${precioCaja(item.precioUnitario)} por unidad</span>
                    <div class="caja-selector-cantidad">
                        <button type="button" class="btn-step-qty" aria-label="Quitar una unidad">&minus;</button>
                        <input type="text" class="input-caja-numero" aria-label="Cantidad" inputmode="numeric">
                        <button type="button" class="btn-step-qty" aria-label="Agregar una unidad">+</button>
                    </div>
                </div>`;
            const [quitar, agregar] = fila.querySelectorAll("button");
            quitar.onclick = () => modificarCantidad(item.idProducto, -1);
            agregar.onclick = () => modificarCantidad(item.idProducto, 1);
            const cantidad = fila.querySelector("input");
            cantidad.oninput = () => cantidad.value = cantidad.value.replace(/\D/g, "");
            cantidad.onchange = () => cambiarCantidadManual(item.idProducto, cantidad.value);
            contenedor.appendChild(fila);
        }
        fila.querySelector("input").value = item.cantidad;
        fila.querySelector(".item-subtotal-fila").textContent = precioCaja(subtotal);
    });

    const total = precioCaja(totalAcumulado);
    for (const id of ["pos-total", "total-atajo-pedido"]) {
        elemento(id).textContent = total;
    }
}
