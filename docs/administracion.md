# Administración: auditoría, movimientos, cuentas y permisos

Aplicar `sql/migracion_02_administracion.sql` después de las migraciones 00 y 01 antes de iniciar la versión nueva. La aplicación valida el esquema y no crea tablas automáticamente. La migración es repetible y conserva las cuentas y operaciones existentes. Después, aplicar `sql/migracion_03_dueno.sql`, que convierte la cuenta titular `karina` en Dueño sin modificar su PIN. La migración se detiene si esa cuenta no es una administradora activa y todavía no existe un dueño.

- **Auditoría:** historial de altas, modificaciones y eliminaciones de productos, ventas, cambios de estado de cajeros, cambios de PIN (sin guardar la clave), permisos e inicios de sesión correctos. Filtros por texto, módulo y fechas; páginas de 20 registros. Conserva datos históricos aunque se elimine el registro de origen.
- **Movimientos:** entradas, salidas, ajustes por conteo, ventas y devoluciones por eliminación de ventas. Un ajuste recibe el nuevo stock total; entradas y salidas reciben unidades. Cada registro conserva stock anterior, nuevo stock, cantidad con signo, responsable y motivo. Los cambios de productos también generan movimientos cuando cambia su stock.
- **Permisos y cuentas:** solo el Dueño puede crear cuentas, asignar Administrador o Cajero y modificar los permisos específicos de cajeros. El Dueño conserva todos los módulos y su rol no se puede modificar desde la aplicación. Administrador gestiona el negocio, sin acceso a Permisos ni creación de cuentas. Cajero accede a Caja. Cada cambio de rol invalida las sesiones anteriores y genera un registro en Auditoría. El servidor verifica estas restricciones incluso si se invoca la API directamente. Los permisos individuales de cajero se conservan al cambiar su rol; solo se aplican cuando su rol es Cajero.

Los registros comienzan con la activación del módulo; no se reconstruyen operaciones históricas anteriores. Las fechas del historial se registran y muestran en America/Lima. No hay opciones para editar o borrar el historial desde la aplicación.

Los cambios de negocio y sus registros de historial se guardan en la misma transacción. Los movimientos usan bloqueo de producto para impedir que ventas, ajustes o salidas simultáneas retiren la misma existencia. Si el stock cambia desde otro puesto, el servidor valida el saldo real al guardar; la vista previa del formulario es orientativa.

Las tres vistas usan el tema existente, navegación por fragmentos, estados de carga y error, foco de teclado, filtros que permanecen al cambiar de vista y tablas que se presentan como fichas en móvil. Las animaciones de navegación y diálogos respetan la preferencia de movimiento reducido.

Validación automatizada: `mvn test` (requiere PostgreSQL configurado y migraciones aplicadas). `AdministracionTests` comprueba acceso de cajero, permisos fijos de ADMIN, stock insuficiente, ajuste a cero y desbordamiento de existencias.

## Ventas por fecha

Los botones Hoy, Últimos 7 días, Últimos 30 días, Últimos 3 meses y Todos siguen disponibles. El panel Consultar por fecha permite elegir un día exacto o un intervalo con fechas inicial y final incluidas. Aplicar fechas actualiza totales, boletas, efectivo, Yape, tendencias y categorías. Un intervalo invertido muestra un aviso y conserva las últimas estadísticas válidas.

Los períodos rápidos usan días calendario de Lima. Por ejemplo, Últimos 7 días incluye hoy y los seis anteriores. El gráfico ordena los días cronológicamente y distingue años. Las fechas elegidas se mantienen al navegar entre módulos.

Pruebas de fechas: `node --test src/test/js/ventas-fechas.test.cjs`. Las pruebas Java de `CuentasTests` verifican la exclusividad del Dueño, la protección de su cuenta y la invalidación de sesiones al cambiar roles.
