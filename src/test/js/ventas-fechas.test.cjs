const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function entorno() {
    const RealDate = Date;
    class FechaFija extends RealDate { constructor(...args) { super(...(args.length ? args : ['2026-11-16T04:30:00Z'])); } }
    const indicadores = {};
    const ctx = vm.createContext({ Date: FechaFija, Intl, console, document: { addEventListener() {} },
        mostrarIndicador: (id, valor) => indicadores[id] = valor });
    vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../main/resources/static/js/ventas.js'), 'utf8'), ctx);
    return { ctx, indicadores, ejecutar: code => vm.runInContext(code, ctx) };
}
const venta = fechaVenta => ({fechaVenta});
test('día exacto incluye medianoche y último segundo, excluye días vecinos', () => {
    const {ctx, ejecutar} = entorno();
    ejecutar('periodoFiltroVentas="personalizado"; rangoPersonalizadoVentas={desde:"2026-11-14",hasta:"2026-11-14"}');
    assert.equal(ctx.filtrarPorFecha(['2026-11-13T23:59:59','2026-11-14T00:00:00','2026-11-14T23:59:59.999','2026-11-15T00:00:00'].map(venta)).length, 2);
});
test('intervalo incluye ambas fechas y el fin de año', () => {
    const {ctx, ejecutar} = entorno();
    ejecutar('periodoFiltroVentas="personalizado"; rangoPersonalizadoVentas={desde:"2025-12-31",hasta:"2026-01-02"}');
    assert.equal(ctx.filtrarPorFecha(['2025-12-30T23:59:59','2025-12-31T00:00:00','2026-01-02T23:59:59','2026-01-03T00:00:00'].map(venta)).length,2);
});
test('Hoy se refiere al día calendario de Lima y no a las últimas 24 horas', () => {
    const {ctx, ejecutar} = entorno(); ejecutar('periodoFiltroVentas="hoy"');
    assert.equal(ctx.diaLima(), '2026-11-15');
    assert.equal(ctx.filtrarPorFecha(['2026-11-14T23:59:59','2026-11-15T00:00:00','2026-11-15T23:59:59','2026-11-16T00:00:00'].map(venta)).length,2);
});
test('7 días comprende hoy y los seis días anteriores, excluye fechas futuras', () => {
    const {ctx} = entorno();
    assert.equal(ctx.limitesPeriodoVentas().desde, '2026-11-09');
    assert.equal(ctx.filtrarPorFecha(['2026-11-08T23:59:59','2026-11-09T00:00:00','2026-11-15T23:59:59','2026-11-16T00:00:00'].map(venta)).length,2);
});
test('fechas con zona horaria se convierten al día del negocio', () => {
    const {ctx} = entorno();
    assert.equal(ctx.diaVenta(venta('2026-11-16T04:59:59Z')), '2026-11-15');
    assert.equal(ctx.diaVenta(venta('2026-11-16T05:00:00Z')), '2026-11-16');
});
test('los indicadores y categorías solo incluyen ventas del día elegido', () => {
    const {ctx, ejecutar, indicadores} = entorno();
    ejecutar('periodoFiltroVentas="personalizado"; rangoPersonalizadoVentas={desde:"2026-11-14",hasta:"2026-11-14"}; dibujarGraficosVentas=()=>{}; renderizarDashboardsCategorias=r=>globalThis.resumenPrueba=r');
    ctx.procesarYRenderizarDashboard([
        {idVenta:1,fechaVenta:'2026-11-14T23:59:59',total:12,metodoPago:'Yape'},
        {idVenta:2,fechaVenta:'2026-11-15T00:00:00',total:80,metodoPago:'Efectivo'}
    ], [{idVenta:1,idProducto:1,subtotal:12,cantidad:2},{idVenta:2,idProducto:1,subtotal:80,cantidad:10}],
        [{idProducto:1,idCategoria:1}], [{idCategoria:1,nombre:'Abarrotes'}]);
    assert.equal(indicadores['kpi-total-ventas'],'S/ 12.00');
    assert.equal(indicadores['kpi-total-boletas'],1);
    assert.equal(indicadores['kpi-total-yape'],'S/ 12.00');
    assert.equal(indicadores['kpi-total-efectivo'],'S/ 0.00');
    assert.equal(ctx.resumenPrueba.Abarrotes.cantidad,2);
});
