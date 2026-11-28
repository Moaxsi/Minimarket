// Indicadores, períodos y gráficos de ventas
let periodoFiltroVentas = "7dias";
let chartLineasInstancia = null;
let chartCircularInstancia = null;
let datosGraficosVentas = null;

function coloresGraficos() {
    // Devuelve los colores de Chart.js para el tema actual.
    const oscuro = document.documentElement.dataset.theme === "dark";
    return oscuro ? { eje: "#b7cdbc", linea: "#a5dfa9", grilla: "#3c5645", fondo: "#19291f" }
        : { eje: undefined, linea: "#178759", grilla: "#edf2ec", fondo: "#ffffff" };
}

document.addEventListener("tema-cambiado", () => {
    const colores = coloresGraficos();
    if (chartLineasInstancia) {
        chartLineasInstancia.data.datasets[0].borderColor = colores.linea;
        chartLineasInstancia.data.datasets[0].pointBorderColor = colores.fondo;
        chartLineasInstancia.options.scales.x.ticks.color = colores.eje;
        chartLineasInstancia.options.scales.y.ticks.color = colores.eje;
        chartLineasInstancia.options.scales.y.grid.color = colores.grilla;
        chartLineasInstancia.update("none");
    }
    if (chartCircularInstancia) {
        chartCircularInstancia.data.datasets[0].borderColor = colores.fondo;
        chartCircularInstancia.update("none");
    }
});

const COLORES_PALETA_VERDE = [
    "#2e7d32",
    "#178759",
    "#43a047",
    "#66bb6a",
    "#81c784",
    "#a5d6a7",
    "#1b5e20",
    "#8bc34a"
];

let datosDashboardVentas = null;
let rangoPersonalizadoVentas = null;
let consultaVentas = 0;

// Las fechas sin zona que entrega PostgreSQL representan el horario del negocio.
function diaLima(valor = new Date()) {
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(valor));
    const parte = tipo => partes.find(p => p.type === tipo).value;
    return `${parte('year')}-${parte('month')}-${parte('day')}`;
}
function diaVenta(venta) {
    const valor = venta.fechaVenta || venta.fecha_venta;
    if (typeof valor !== 'string') return '';
    if (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(valor) && !/(Z|[+-]\d{2}:?\d{2})$/.test(valor)) return valor.slice(0, 10);
    return isNaN(new Date(valor)) ? '' : diaLima(valor);
}
function limitesPeriodoVentas() {
    if (periodoFiltroVentas === 'personalizado') return rangoPersonalizadoVentas;
    if (periodoFiltroVentas === 'todos') return null;
    const hasta = diaLima();
    const dias = { hoy: 1, '7dias': 7, '30dias': 30, '3meses': 90 }[periodoFiltroVentas] || 7;
    const fecha = new Date(hasta + 'T12:00:00Z');
    fecha.setUTCDate(fecha.getUTCDate() - dias + 1);
    return { desde: fecha.toISOString().slice(0, 10), hasta };
}
function fechaVentasLegible(fecha) {
    return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Lima' }).format(new Date(fecha + 'T12:00:00-05:00'));
}
function renderizarDatosVentas() {
    if (!datosDashboardVentas) return;
    const datos = datosDashboardVentas;
    procesarYRenderizarDashboard(datos.ventas || [], datos.detalles || [], datos.productos || [], datos.categorias || []);
}
async function cargarModuloVentas() {
    const consulta = ++consultaVentas;
    const estado = elemento('estado-filtro-ventas');
    try {
        const respuesta = await pedirApi('/api/ventas/dashboard');
        if (!respuesta.ok) throw new Error();
        const datos = await respuesta.json();
        if (consulta !== consultaVentas) return;
        datosDashboardVentas = datos;
        renderizarDatosVentas();
        actualizarEtiquetaPeriodoVentas();
    } catch {
        if (consulta === consultaVentas) estado.textContent = 'No se pudieron actualizar las estadísticas. Vuelve a elegir un período para intentar nuevamente.';
    }
}
function actualizarEtiquetaPeriodoVentas() {
    const etiquetas = { hoy: 'Hoy', '7dias': 'Últimos 7 días', '30dias': 'Últimos 30 días', '3meses': 'Últimos 3 meses', todos: 'Histórico total' };
    const rango = rangoPersonalizadoVentas;
    const etiqueta = periodoFiltroVentas === 'personalizado' && rango
        ? (rango.desde === rango.hasta ? fechaVentasLegible(rango.desde) : `${fechaVentasLegible(rango.desde)} al ${fechaVentasLegible(rango.hasta)}`)
        : etiquetas[periodoFiltroVentas];
    mostrarIndicador('rango-fecha-etiqueta', etiqueta);
    elemento('estado-filtro-ventas').textContent = `Mostrando: ${etiqueta}.`;
    document.querySelectorAll('.btn-tiempo-pill').forEach(b => {
        const activo = b.dataset.periodo === periodoFiltroVentas;
        b.classList.toggle('activa', activo); b.setAttribute('aria-pressed', String(activo));
    });
}
function cambiarPeriodoFiltro(periodo) {
    periodoFiltroVentas = periodo;
    actualizarEtiquetaPeriodoVentas();
    renderizarDatosVentas();
    cargarModuloVentas();
}
function cambiarModoFechasVentas() {
    const dia = elemento('modo-fechas-ventas').value === 'dia';
    elemento('campo-dia-ventas').hidden = !dia;
    elemento('campo-desde-ventas').hidden = dia;
    elemento('campo-hasta-ventas').hidden = dia;
    elemento('dia-ventas').required = dia;
    elemento('desde-ventas').required = !dia;
    elemento('hasta-ventas').required = !dia;
}
function aplicarFechasVentas(evento) {
    evento.preventDefault();
    const dia = elemento('modo-fechas-ventas').value === 'dia';
    const desde = elemento(dia ? 'dia-ventas' : 'desde-ventas').value;
    const hasta = elemento(dia ? 'dia-ventas' : 'hasta-ventas').value;
    if (!desde || !hasta || desde > hasta) {
        elemento('estado-filtro-ventas').textContent = 'Selecciona fechas válidas. La fecha inicial debe ser anterior o igual a la final.';
        const campo = elemento(dia ? 'dia-ventas' : 'desde-ventas');
        const control = campo.closest('.fecha-propia')?.querySelector('button') || campo;
        control.setAttribute('aria-invalid', 'true');
        control.focus();
        return;
    }
    rangoPersonalizadoVentas = { desde, hasta };
    periodoFiltroVentas = 'personalizado';
    actualizarEtiquetaPeriodoVentas();
    renderizarDatosVentas();
    cargarModuloVentas();
}
function filtrarPorFecha(ventas) {
    const rango = limitesPeriodoVentas();
    return ventas.filter(v => {
        const dia = diaVenta(v);
        return dia && (!rango || (dia >= rango.desde && dia <= rango.hasta));
    });
}

function procesarYRenderizarDashboard(todasVentas, todosDetalles, todosProductos, listaCategorias) {
    // Relaciona ventas con detalles y calcula los indicadores.
    const ventasFiltradas = filtrarPorFecha(todasVentas);
    const idsVentasValidas = new Set(ventasFiltradas.map(v => v.idVenta || v.id_venta));
    const detallesFiltrados = todosDetalles.filter(d => idsVentasValidas.has(d.idVenta || d.id_venta));

    const totalVentas = ventasFiltradas.reduce((sum, v) => sum + parseFloat(v.total || 0), 0);
let totalEfectivo = 0;
    let totalYape = 0;
    for (const venta of ventasFiltradas) {
        const metodo = (venta.metodoPago || venta.metodo_pago || "").trim().toLowerCase();
        const monto = parseFloat(venta.total || 0);
        if (metodo === "yape") totalYape += monto;
        else totalEfectivo += monto;
    }
    mostrarIndicador("kpi-total-ventas", `S/ ${totalVentas.toFixed(2)}`);
    mostrarIndicador("kpi-total-boletas", ventasFiltradas.length);
    mostrarIndicador("kpi-total-efectivo", `S/ ${totalEfectivo.toFixed(2)}`);
    mostrarIndicador("kpi-total-yape", `S/ ${totalYape.toFixed(2)}`);

    const resumen = resumirCategorias(detallesFiltrados, todosProductos, listaCategorias);
    datosGraficosVentas = { ventasFiltradas, resumen };
    dibujarGraficosVentas();
    renderizarDashboardsCategorias(resumen);
}

function dibujarGraficosVentas() {
    // Dibuja los gráficos cuando la vista y Chart.js están listos.
    if (!datosGraficosVentas || typeof Chart === "undefined" || elemento("vista-ventas").hidden) return;
    renderizarGraficoLineas(datosGraficosVentas.ventasFiltradas);
    renderizarGraficoCircularCategorias(datosGraficosVentas.resumen);
    datosGraficosVentas = null;
}

function renderizarGraficoLineas(ventas) {
    // Suma las ventas por día y dibuja el gráfico de líneas.
    const canvas = elemento("graficoLineasVentas");
    if (!canvas || typeof Chart === "undefined") return;

    const agrupadoPorDia = {};
    ventas.forEach(v => {
        const diaClave = diaVenta(v);
        agrupadoPorDia[diaClave] = (agrupadoPorDia[diaClave] || 0) + parseFloat(v.total || 0);
    });

    const dias = Object.keys(agrupadoPorDia).sort();
    const labels = dias.map(fechaVentasLegible);
    const data = dias.map(dia => agrupadoPorDia[dia]);

    if (chartLineasInstancia) chartLineasInstancia.destroy();

    const ctx = canvas.getContext("2d");
    const colores = coloresGraficos();
    chartLineasInstancia = new Chart(ctx, {
        type: "line",
        data: {
            labels: labels.length > 0 ? labels : ["Sin ventas"],
            datasets: [{
                label: "Ventas en Soles (S/)",
                data: data.length > 0 ? data : [0],
                borderColor: colores.linea,
                backgroundColor: "rgba(45, 164, 111, 0.14)",
                borderWidth: 3,
                tension: 0.12,
                fill: true,
                pointBackgroundColor: "#1b5e20",
                pointBorderColor: colores.fondo,
                pointBorderWidth: 2,
                pointRadius: data.length < 2 ? 4 : 1,
                pointHoverRadius: 7
            }]
        },
        options: {
            animation: movimientoReducido.matches ? false : undefined,
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "#1b5e20",
                    padding: 10,
                    callbacks: {
                        label: (ctx) => ` S/ ${parseFloat(ctx.raw).toFixed(2)}`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: colores.grilla },
                    ticks: {
                        color: colores.eje,
                        font: { family: "Urbanist" },
                        callback: (val) => `S/ ${val}`
                    }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: colores.eje, font: { family: "Urbanist" } }
                }
            }
        }
    });
}

function resumirCategorias(detalles, productos, categorias) {
    // Calcula el importe y las unidades vendidas por categoría.
    const categoriaPorProducto = {};
    const resumen = Object.create(null);
    for (const producto of productos) {
        categoriaPorProducto[producto.idProducto || producto.id_producto] = producto.idCategoria || producto.id_categoria;
    }
    for (const categoria of categorias) resumen[categoria.nombre] = { monto: 0, cantidad: 0 };
    for (const detalle of detalles) {
        const id = categoriaPorProducto[detalle.idProducto || detalle.id_producto];
        const categoria = categorias.find(c => (c.idCategoria || c.id_categoria) === id);
        const nombre = categoria ? categoria.nombre : "Otros";
        if (!resumen[nombre]) resumen[nombre] = { monto: 0, cantidad: 0 };
        resumen[nombre].monto = (resumen[nombre].monto || 0) + parseFloat(detalle.subtotal || 0);
        resumen[nombre].cantidad = (resumen[nombre].cantidad || 0) + parseInt(detalle.cantidad || 0);
    }
    return resumen;
}

function renderizarGraficoCircularCategorias(resumen) {
    // Dibuja las unidades por categoría y su leyenda.
    const catLabels = Object.keys(resumen);
    const catCantidades = Object.values(resumen).map(c => c.cantidad);
    const totalUnidades = catCantidades.reduce((a, b) => a + b, 0);

    const canvasCirc = elemento("graficoCircularCategorias");
    const leyendaContenedor = elemento("leyenda-categorias");

    if (canvasCirc && typeof Chart !== "undefined") {
        if (chartCircularInstancia) chartCircularInstancia.destroy();

        const ctx = canvasCirc.getContext("2d");
        chartCircularInstancia = new Chart(ctx, {
            type: "doughnut",
            data: {
                labels: catLabels.length > 0 ? catLabels : ["Sin ventas"],
                datasets: [{
                    data: totalUnidades > 0 ? catCantidades : [1],
                    backgroundColor: totalUnidades > 0 ? COLORES_PALETA_VERDE.slice(0, catLabels.length) : ["#e2e8f0"],
                    borderWidth: 2,
                    borderColor: coloresGraficos().fondo
                }]
            },
            options: {
                animation: movimientoReducido.matches ? false : undefined,
                responsive: true,
                maintainAspectRatio: false,
                cutout: "70%",
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => totalUnidades > 0 ? ` ${ctx.label}: ${ctx.raw} uds` : " Sin datos registrados"
                        }
                    }
                }
            }
        });
    }

    if (leyendaContenedor) {
        leyendaContenedor.innerHTML = "";
        catLabels.forEach((label, idx) => {
            const cant = resumen[label].cantidad || 0;
            const color = COLORES_PALETA_VERDE[idx % COLORES_PALETA_VERDE.length];
            const pct = totalUnidades > 0 ? ((cant / totalUnidades) * 100).toFixed(1) : "0.0";

            const item = document.createElement("div");
            item.className = "item-leyenda-cat";
            item.innerHTML = `
                <div>
                    <span class="marca-color-leyenda" style="background-color: ${color};"></span>
                    <span>${escaparTexto(label)}</span>
                </div>
                <strong>${cant} uds (${pct}%)</strong>
            `;
            leyendaContenedor.appendChild(item);
        });
    }
}

function renderizarDashboardsCategorias(resumen) {
    // Muestra una tarjeta con los totales de cada categoría.
    const contenedor = elemento("contenedor-dashboards-categorias");
    if (!contenedor) return;
    const totalCalculado = Object.values(resumen).reduce((suma, categoria) => suma + categoria.monto, 0);
    mostrarIndicador("suma-total-categorias", `Total: S/ ${totalCalculado.toFixed(2)}`);
    contenedor.replaceChildren();
    const nombresCategorias = Object.keys(resumen);

    if (nombresCategorias.length === 0) {
        contenedor.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; color: var(--texto-secundario); padding: 24px;">No hay categorías registradas en la base de datos.</div>`;
        return;
    }

    nombresCategorias.forEach((nombreCat, idx) => {
        const monto = resumen[nombreCat].monto || 0;
        const cant = resumen[nombreCat].cantidad || 0;
        const porcentaje = totalCalculado > 0 ? ((monto / totalCalculado) * 100).toFixed(1) : "0.0";
        const color = COLORES_PALETA_VERDE[idx % COLORES_PALETA_VERDE.length];

        const card = document.createElement("div");
        card.className = "card-categoria-dashboard";
        card.innerHTML = `
            <div class="cabecera-card-cat">
                <span class="nombre-cat-dash">${escaparTexto(nombreCat)}</span>
                <span class="badge-porcentaje-cat" style="color: ${color}; background-color: ${color}15;">${porcentaje}%</span>
            </div>
            <div class="cuerpo-card-cat">
                <strong class="monto-cat-dash">S/ ${monto.toFixed(2)}</strong>
                <span class="unidades-cat-dash">${cant} unidades vendidas</span>
            </div>
            <div class="barra-progreso-cat-fondo">
                <div class="barra-progreso-cat-fill" style="width: ${porcentaje}%; background-color: ${color};"></div>
            </div>
        `;
        contenedor.appendChild(card);
    });
}
