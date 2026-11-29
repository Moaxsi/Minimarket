// Catálogo y selección de productos en caja
let catalogoProductosPOS = [];
let categoriasPOS = [];
let categoriaSeleccionadaId = 0;

async function inicializarPuntoVenta() {
    // Prepara el panel, los filtros y el comprobante inicial.
    adaptarPanelPedido();
    await cargarCategoriasPOS();
    await cargarProductosPOS();
    seleccionarComprobante("Boleta simple");
}

async function cargarCategoriasPOS() {
    // Pide al servidor las categorías del catálogo.
    try {
        const resp = await pedirApi("/api/categorias");
        if (resp.ok) {
            categoriasPOS = await resp.json();
            renderizarMenuCategorias();
        }
    } catch {
        categoriasPOS = [];
    }
}

async function cargarProductosPOS(enSegundoPlano = false) {
    try {
        const productos = await consultarCatalogo();
        if (!productos) return;
        if (enSegundoPlano && JSON.stringify(productos) === JSON.stringify(catalogoProductosPOS)) return;
        const productoActivo = document.activeElement.closest(".card-producto-pos")?.dataset.productoId;
        catalogoProductosPOS = productos;
        filtrarProductosPOS(!enSegundoPlano);
        if (productoActivo) {
            const tarjeta = elemento("grilla-productos-cajero").querySelector(`[data-producto-id="${productoActivo}"]:enabled`);
            (tarjeta || elemento("buscador-pos")).focus({ preventScroll: true });
        }
    } catch {
        if (!enSegundoPlano && !catalogoProductosPOS.length) renderizarGrillaProductos([]);
    }
}

function renderizarMenuCategorias() {
    // Dibuja los botones de las categorías.
    const contenedor = elemento("contenedor-categorias-cajero");
    if (!contenedor) return;

    contenedor.innerHTML = `
        <button type="button" class="btn-cat-flotante ${categoriaSeleccionadaId === 0 ? 'activa' : ''}" aria-pressed="${categoriaSeleccionadaId === 0}" onclick="filtrarCategoriaPOS(0, this)">
            <span>Todas</span>
        </button>
    `;

    categoriasPOS.forEach(c => {
        const idCat = c.idCategoria || c.id_categoria;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn-cat-flotante ${categoriaSeleccionadaId === idCat ? 'activa' : ''}`;
        btn.setAttribute("aria-pressed", String(categoriaSeleccionadaId === idCat));
        btn.textContent = c.nombre;
        btn.onclick = () => filtrarCategoriaPOS(idCat, btn);
        contenedor.appendChild(btn);
    });
}

function filtrarCategoriaPOS(idCat, btn) {
    // Marca la categoría y filtra los productos.
    categoriaSeleccionadaId = idCat;
    document.querySelectorAll(".btn-cat-flotante").forEach(b => {
        b.classList.toggle("activa", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
    });
    filtrarProductosPOS();
}

function filtrarProductosPOS(animar = true) {
    // Busca por nombre o referencia dentro de la categoría.
    const texto = (elemento("buscador-pos")?.value || "").toLowerCase().trim();

    const filtrados = catalogoProductosPOS.filter(p => {
        const nombre = (p.nombreProducto || p.nombre_producto || "").toLowerCase();
        const ref = (p.referencia || "").toLowerCase();
        const idCat = p.idCategoria || p.id_categoria;

        const coincideTexto = texto === "" || nombre.includes(texto) || ref.includes(texto);
        const coincideCat = categoriaSeleccionadaId === 0 || idCat === categoriaSeleccionadaId;

        return coincideTexto && coincideCat;
    });

    renderizarGrillaProductos(filtrados, animar);
}

function renderizarGrillaProductos(lista, animar = false) {
    // Muestra el resultado de la búsqueda o el aviso de lista vacía.
    const grilla = elemento("grilla-productos-cajero");
    const contadorEl = elemento("contador-productos-pos");
    if (!grilla) return;

    if (contadorEl) contadorEl.innerText = `${lista.length} productos`;
    if (lista.length === 0) {
        grilla.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; color: var(--texto-secundario); padding: 40px;">No se encontraron productos disponibles.</div>`;
        return;
    }

    const animarEntrada = animar && !movimientoReducido.matches;
    const tarjetas = lista.map((producto, indice) => {
        const tarjeta = crearTarjetaCaja(producto);
        if (animarEntrada && indice < 8) {
            tarjeta.classList.add("entrada-producto");
            tarjeta.style.setProperty("--orden-entrada", indice);
        }
        return tarjeta;
    });
    grilla.replaceChildren(...tarjetas);
}

function crearTarjetaCaja(producto) {
    // Prepara la foto, el precio, el estado y el clic de cada producto.
    const id = producto.idProducto || producto.id_producto;
    const nombre = producto.nombreProducto || producto.nombre_producto;
    const precio = precioCaja(parseFloat(producto.precio || 0));
    const agotado = parseInt(producto.stock || 0) <= 0;
    const seleccionado = carritoPedido.some(item => item.idProducto === id);
    const tarjeta = document.createElement("button");
    tarjeta.type = "button";
    tarjeta.className = `card-producto-pos ${seleccionado ? "seleccionado" : ""} ${agotado ? "agotado" : ""}`;
    tarjeta.dataset.productoId = id;
    tarjeta.disabled = agotado;
    tarjeta.setAttribute("aria-pressed", String(seleccionado));
    tarjeta.setAttribute("aria-label", `${nombre}, ${precio}${agotado ? ", agotado" : ""}`);
    tarjeta.innerHTML = `
        <span class="pos-product-image-wrap">
            <img class="img-producto-pos" alt="" loading="lazy" decoding="async">
            <span class="pos-image-placeholder" aria-hidden="true"><span>▧</span><small>Sin foto</small></span>
            <span class="pos-marca-seleccion" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m5 12 4 4L19 6"/></svg></span>
        </span>
        <span class="pos-product-info">
            <span class="pos-product-code">${escaparTexto(producto.referencia || "")}</span>
            <strong class="nombre-prod-pos">${escaparTexto(nombre)}</strong>
            <span class="pos-product-footer">
                <span class="precio-prod-pos">${precio}</span>
                <span class="pos-accion-producto" aria-hidden="true"></span>
            </span>
        </span>`;
    tarjeta.querySelector(".pos-product-code").hidden = !producto.referencia;
    const accion = tarjeta.querySelector(".pos-accion-producto");
    accion.textContent = agotado ? "Agotado" : textoAccionProducto(seleccionado);
    const imagen = tarjeta.querySelector("img");
    imagen.onerror = () => {
        imagen.parentElement.classList.add("sin-imagen");
        imagen.remove();
    };
    imagen.src = producto.urlImagen || producto.url_imagen || "producto.jpg";
    tarjeta.onclick = () => alternarProductoCarrito(producto);
    return tarjeta;
}

function textoAccionProducto(seleccionado) {
    // Devuelve la acción que corresponde al estado de la tarjeta.
    return seleccionado ? "− Quitar del pedido" : "+ Agregar al pedido";
}


function sincronizarTarjetas() {
    // Actualiza las tarjetas cuando cambia el pedido.
    document.querySelectorAll(".card-producto-pos").forEach(tarjeta => {
        const seleccionado = carritoPedido.some(item => item.idProducto === Number(tarjeta.dataset.productoId));
        if (tarjeta.classList.contains("seleccionado") === seleccionado) return;
        tarjeta.classList.toggle("seleccionado", seleccionado);
        tarjeta.setAttribute("aria-pressed", String(seleccionado));
        tarjeta.querySelector(".pos-accion-producto").textContent = textoAccionProducto(seleccionado);
        if (!movimientoReducido.matches) {
            tarjeta.getAnimations().filter(animacion => animacion.id === "seleccion-producto").forEach(animacion => animacion.cancel());
            const animacion = tarjeta.animate([
                { transform: "scale(.98)" },
                { transform: seleccionado ? "scale(1.015)" : "scale(1)", offset: .65 },
                { transform: "none" }
            ], { duration: 250, easing: "cubic-bezier(.22, 1, .36, 1)" });
            animacion.id = "seleccion-producto";
        }
    });
}
