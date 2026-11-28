const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ctx = vm.createContext({ Date, Intl, Set, document: { addEventListener() {} }, window: { addEventListener() {} } });
vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../main/resources/static/js/selectores.js'), 'utf8'), ctx);

test('el calendario conserva el día al navegar por meses de distinta duración', () => {
    assert.equal(ctx.moverMesCalendario('2026-01-31', 1), '2026-02-28');
    assert.equal(ctx.moverMesCalendario('2024-01-31', 1), '2024-02-29');
    assert.equal(ctx.moverMesCalendario('2024-02-29', 12), '2025-02-28');
    assert.equal(ctx.moverMesCalendario('2026-01-31', -1), '2025-12-31');
});
test('la fecha ISO se mantiene al convertir el día del calendario', () => {
    for (const valor of ['2026-01-01', '2024-02-29', '2026-12-31']) {
        assert.equal(ctx.isoCalendario(ctx.fechaLocalCalendario(valor)), valor);
    }
});
test('Hoy usa Lima incluso cuando UTC ya está en el día siguiente', () => {
    vm.runInContext('Date = class extends Date { constructor(...args) { super(...(args.length ? args : ["2026-11-16T04:59:59Z"])); } }', ctx);
    assert.equal(ctx.hoyCalendario(), '2026-11-15');
});
