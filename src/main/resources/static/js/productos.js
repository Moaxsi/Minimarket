// Inventario, filtros y mantenimiento de productos
let inventarioProductos = [];
let categoriasCargadas = [];
let idProductoAEliminar = null;
let imagenModalActual = "producto.jpg";

async function cargarCatalogoProductos() {
    // Consulta categorías y productos antes de actualizar el inventario.
    try {
        const respCat = await pedirApi("/api/categorias");
        if (respCat.ok) categoriasCargadas = await respCat.json();
    } catch {}

    await actualizarProductosInventario();
}

async function actualizarProductosInventario(enSegundoPlano = false) {
    try {
        const productos = await consultarCatalogo();
        if (!productos) return;
        elemento("km-inventory-error").hidden = true;
        if (enSegundoPlano && JSON.stringify(productos) === JSON.stringify(inventarioProductos)) return;
        const accionActiva = document.activeElement.closest(".inventory-row-actions button");
        const productoActivo = accionActiva?.closest("tr").dataset.productoId;
        const accion = accionActiva?.classList.contains("inventory-edit-button") ? ".inventory-edit-button" : ".inventory-delete-button";
        inventarioProductos = productos;
        actualizarVistaProductos();
        if (productoActivo) {
            const boton = elemento("cuerpo-tabla-productos").querySelector(`tr[data-producto-id="${productoActivo}"] ${accion}`);
            (boton || elemento("filtro-buscar")).focus({ preventScroll: true });
        }
    } catch {
        elemento("km-inventory-error").hidden = false;
    }
}

function obtenerNombreCategoria(idCat) {
    // Busca el nombre de la categoría a partir de su ID.
    const c = categoriasCargadas.find(cat => (cat.idCategoria || cat.id_categoria) === idCat);
    return c ? c.nombre : "General";
}

function actualizarVistaProductos() {
    // Actualiza los contadores y vuelve a aplicar los filtros.
    mostrarIndicador("metrica-total", inventarioProductos.length);
    mostrarIndicador("metrica-disponibles", inventarioProductos.filter(p => p.estado === "Disponible").length);
    mostrarIndicador("metrica-bajo", inventarioProductos.filter(p => p.estado === "Stock bajo").length);
    mostrarIndicador("metrica-agotados", inventarioProductos.filter(p => p.estado === "Agotado").length);
    window.actualizarResumenInventario?.();
    filtrarProductos();
}

function renderizarTablaProductos(lista) {
    // Dibuja las filas filtradas o el aviso de lista vacía.
    const tabla = elemento("cuerpo-tabla-productos");
    if (!tabla) return;
    tabla.replaceChildren();
    if (!lista.length) {
        tabla.innerHTML = `
            <tr class="inventory-empty-row">
                <td colspan="6">
                    <div class="inventory-empty-state">
                        <strong>No encontramos productos</strong>
                        <span>Prueba con otro nombre, código o filtro.</span>
                    </div>
                </td>
            </tr>`;
        mostrarIndicador("indicador-total-filas", "Mostrando 0 productos");
        return;
    }
    lista.forEach((producto, index) => tabla.append(crearFilaProducto(producto, index)));
    mostrarIndicador("indicador-total-filas", `Mostrando ${lista.length} de ${inventarioProductos.length} productos`);
}

function crearFilaProducto(producto, index) {
    // Arma una fila con stock, foto y botones de edición y borrado.
    const id = producto.idProducto || producto.id_producto;
    const nombre = producto.nombreProducto || producto.nombre_producto;
    const categoria = obtenerNombreCategoria(producto.idCategoria || producto.id_categoria);
    const estado = producto.estado || "Agotado";
    const clases = { Disponible: "disponible", "Stock bajo": "stock-bajo" };
    const clase = Object.hasOwn(clases, estado) ? clases[estado] : "agotado";
    const stock = Math.max(0, Number(producto.stock) || 0);
    const progreso = Math.min(100, Math.round(stock / 50 * 100));
    const fila = document.createElement("tr");
    fila.dataset.productoId = id;
    fila.className = `inventory-row estado-${clase}`;
    fila.style.setProperty("--row-order", Math.min(index, 12));
    fila.innerHTML = `
        <td class="inventory-product-cell">
            <div class="inventory-product-identity">
                <span class="inventory-product-image"><img alt="" loading="lazy"><span class="inventory-image-fallback" aria-hidden="true">Sin foto</span></span>
                <span class="inventory-product-copy">
                    <strong class="inventory-product-name">${escaparTexto(nombre || "Producto sin nombre")}</strong>
                    <small class="inventory-product-reference">${escaparTexto(producto.referencia || "Sin referencia")} · #${escaparTexto(String(id))}</small>
                </span>
            </div>
        </td>
        <td data-etiqueta="Categoría"><span class="inventory-category">${escaparTexto(categoria)}</span></td>
        <td class="inventory-price-cell" data-etiqueta="Precio">S/ ${parseFloat(producto.precio || 0).toFixed(2)}</td>
        <td class="inventory-stock-cell" data-etiqueta="Stock">
            <div class="inventory-stock-info"><strong>${stock}</strong><span>${stock === 1 ? "unidad" : "unidades"}</span></div>
            <span class="inventory-stock-meter" aria-hidden="true"><span style="width: ${progreso}%"></span></span>
        </td>
        <td data-etiqueta="Estado"><span class="inventory-status ${clase}">${escaparTexto(estado)}</span></td>
        <td class="inventory-actions-cell">
            <div class="inventory-row-actions">
                <button type="button" class="inventory-edit-button" aria-label="Editar ${escaparTexto(String(nombre))}">Editar</button>
                <button type="button" class="inventory-delete-button" aria-label="Eliminar ${escaparTexto(String(nombre))}">Eliminar</button>
            </div>
        </td>`;
    const imagen = fila.querySelector("img");
    imagen.onerror = () => {
        imagen.parentElement.classList.add("sin-imagen");
        imagen.remove();
    };
    imagen.src = producto.urlImagen || producto.url_imagen || "producto.jpg";
    const [editar, eliminar] = fila.querySelectorAll("button");
    editar.onclick = () => abrirModalEditar(id);
    eliminar.onclick = () => abrirModalEliminar(id, nombre);
    return fila;
}

function filtrarProductos() {
    // Combina la búsqueda de texto con la categoría y el estado.
    const texto = (elemento("filtro-buscar")?.value || "").toLowerCase().trim();
    const categoria = elemento("filtro-categoria")?.value || "";
    const estado = elemento("filtro-estado")?.value || "";

    const filtrados = inventarioProductos.filter(p => {
        const nombre = (p.nombreProducto || p.nombre_producto || "").toLowerCase();
        const ref = (p.referencia || "").toLowerCase();
        const cat = (p.idCategoria || p.id_categoria || "").toString();
        const est = p.estado || "";

        const coincideTexto = texto === "" || nombre.includes(texto) || ref.includes(texto);
        const coincideCat = categoria === "" || cat === categoria;
        const coincideEstado = estado === "" || est === estado;

        return coincideTexto && coincideCat && coincideEstado;
    });

    renderizarTablaProductos(filtrados);
}

function abrirModalCrear() {
    // Limpia el formulario para añadir un producto.
    elemento("titulo-modal").innerText = "Añadir Producto";
    elemento("formulario-producto").reset();
    elemento("producto-id").value = "";
    imagenModalActual = "producto.jpg";
    mostrarPrevisualizacionEnModal(imagenModalActual, "Sin imagen asignada");
    actualizarSelectores();
    elemento("modal-producto").classList.add("activa");
}

function abrirModalEditar(id) {
    // Carga en el formulario los datos del producto seleccionado.
    const prod = inventarioProductos.find(p => (p.idProducto || p.id_producto) === id);
    if (!prod) return;

    elemento("titulo-modal").innerText = "Editar Producto";
    elemento("producto-id").value = prod.idProducto || prod.id_producto;
    elemento("producto-referencia").value = prod.referencia;
    elemento("producto-nombre").value = prod.nombreProducto || prod.nombre_producto;
    elemento("producto-precio").value = prod.precio;
    elemento("producto-stock").value = prod.stock;
    elemento("producto-categoria").value = prod.idCategoria || prod.id_categoria;

    imagenModalActual = prod.urlImagen || prod.url_imagen || "producto.jpg";
    const urlInput = elemento("producto-url-imagen");
    if (urlInput) urlInput.value = (imagenModalActual.startsWith("http")) ? imagenModalActual : "";
    mostrarPrevisualizacionEnModal(imagenModalActual, "Imagen cargada");

    actualizarSelectores();
    elemento("modal-producto").classList.add("activa");
}

function cerrarModalProducto() {
    // Oculta el formulario de productos.
    elemento("modal-producto").classList.remove("activa");
}

function actualizarPrevisualizacionUrl(url) {
    // Carga la vista previa al escribir una URL.
    if (url.trim() !== "") {
        imagenModalActual = url.trim();
        mostrarPrevisualizacionEnModal(imagenModalActual, "URL asignada");
    }
}

function procesarArchivoImagen(archivo) {
    // Lee una imagen local con FileReader para mostrarla en el formulario.
    if (archivo && archivo.type.startsWith("image/")) {
        const lector = new FileReader();
        lector.onload = function(e) {
            imagenModalActual = e.target.result;
            const urlInput = elemento("producto-url-imagen");
            if (urlInput) urlInput.value = "";
            mostrarPrevisualizacionEnModal(imagenModalActual, archivo.name);
        };
        lector.readAsDataURL(archivo);
    }
}

function mostrarPrevisualizacionEnModal(src, texto) {
    // Actualiza la imagen y su descripción en el formulario.
    const imgEl = elemento("img-modal-preview");
    const txtEl = elemento("texto-modal-preview");
    if (imgEl) imgEl.src = src;
    if (txtEl) txtEl.innerText = texto;
}

async function procesarGuardadoProducto(e) {
    // Arma los datos y elige POST para crear o PUT para editar.
    e.preventDefault();

    const id = elemento("producto-id").value;
    const payload = {
        referencia: elemento("producto-referencia").value.trim(),
        nombreProducto: elemento("producto-nombre").value.trim(),
        precio: parseFloat(elemento("producto-precio").value),
        stock: parseInt(elemento("producto-stock").value),
        idCategoria: parseInt(elemento("producto-categoria").value),
        urlImagen: imagenModalActual
    };

    const boton = e.currentTarget.querySelector('[type="submit"]');
    boton.disabled = true;
    try {
        const url = id ? `/api/productos/${id}` : "/api/productos";
        const respuesta = await enviarJson(url, id ? "PUT" : "POST", payload);
        if (!respuesta.ok) {
            const datos = await respuesta.json().catch(() => ({}));
            alert(datos.error || "No se pudo guardar el producto.");
            return;
        }
        cerrarModalProducto();
        await cargarCatalogoProductos();
    } catch {
        alert("No hay conexión. Vuelve a intentar.");
    } finally {
        boton.disabled = false;
    }
}

function abrirModalEliminar(id, nombre) {
    // Muestra la confirmación con el producto seleccionado.
    idProductoAEliminar = id;
    elemento("mensaje-eliminar").innerHTML = `¿Está seguro de eliminar <strong>${escaparTexto(nombre)}</strong> del catálogo?`;
    elemento("btn-confirmar-eliminar").onclick = ejecutarEliminacionProducto;
    elemento("modal-eliminar").classList.add("activa");
}

function cerrarModalEliminar() {
    // Oculta la confirmación y limpia la selección.
    idProductoAEliminar = null;
    elemento("modal-eliminar").classList.remove("activa");
}

async function ejecutarEliminacionProducto() {
    // Solicita la eliminación y vuelve a cargar el inventario.
    if (!idProductoAEliminar) return;

    try {
        const respuesta = await pedirApi(`/api/productos/${idProductoAEliminar}`, { method: "DELETE" });
        if (!respuesta.ok) {
            const datos = await respuesta.json().catch(() => ({}));
            alert(datos.error || "No se pudo eliminar el producto.");
            return;
        }
        cerrarModalEliminar();
        await cargarCatalogoProductos();
    } catch {
        alert("No hay conexión. Vuelve a intentar.");
    }
}
