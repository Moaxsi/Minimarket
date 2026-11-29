# Preparar Minimarket en pgAdmin

## Si ya tienes la base con datos

Detén la aplicación y ejecuta solo `migracion_01_seguridad.sql` en la base `minimarket`. La migración transforma los PIN de cuatro dígitos en hashes bcrypt, elimina la columna `codigo_pin` y conserva los usuarios, los productos y las ventas. Si pgAdmin informa que alguna cuenta requiere un nuevo PIN, un administrador puede asignarlo desde **Cajeros**. Si esa cuenta es la del administrador y no tienes otra cuenta administrativa, restablécela desde PostgreSQL con el procedimiento al final.

## Si partes de una base vacía

Crea la base `minimarket`. Ejecuta `migracion_00_inicio.sql` y luego `migracion_01_seguridad.sql`. El primer archivo es el SQL original que prepara los datos de demostración. El segundo reemplaza la columna original por `pin_hash`. Cambia los PIN de la demostración desde **Configuración** o **Cajeros** al empezar.

## Catálogo de bodega: 175 productos con imágenes

Con las migraciones 00 a 03 ya aplicadas, abre `migracion_04_catalogo_bodega.sql`, copia todo su contenido y ejecútalo en **Query Tool** de pgAdmin 4, dentro de la base `minimarket`. No hace falta ejecutar otra vez la migración 00 sobre una base existente.

El archivo contiene el `INSERT INTO productos` completo, con categorías resueltas por nombre. Incluye 46 bebidas, 34 snacks y golosinas, 53 abarrotes, 12 lácteos y 30 productos de limpieza y hogar. Hay KR, Nik, Oreo, Tentación, Ayudín, Costeño, Gloria y otras marcas vendidas en Perú.

Los precios en soles son referencias de las fichas consultadas el 16 de noviembre de 2026. Ajusta el precio de venta a tu bodega. En los paquetes de seis o tres unidades, el precio corresponde al paquete completo, no a cada unidad interior.

Los productos nuevos empiezan con **stock 0 y estado Agotado**. Registra las cantidades reales desde **Movimientos** para habilitar su venta. La migración conserva los productos existentes, no reemplaza sus imágenes ni modifica ventas, precios o stock. Puede ejecutarse nuevamente sin duplicar referencias; también omite nombres de presentaciones que ya existan.

`catalogo_bodega_fuentes.csv` relaciona cada referencia con su SKU, presentación, precio de referencia, URL de imagen y ficha de origen en Metro o plazaVea. Las 175 imágenes respondieron HTTP 200 y se revisaron visualmente al preparar el catálogo. Se excluyeron dos fichas con fotos que no coincidían con la presentación. Las URLs son externas y sus proveedores pueden cambiarlas.

## Disponibilidad según el stock

Ejecuta `migracion_05_estado_stock.sql` después de crear el catálogo. Corrige las etiquetas existentes y mantiene la disponibilidad cuando se modifica el stock directamente en PostgreSQL.

La aplicación consulta las reglas de `src/main/resources/prolog/inventario.pl` al actualizar existencias y al cobrar. Con cero unidades aparece **Agotado**, de 1 a 10 aparece **Stock bajo** y desde 11 aparece **Disponible**. Una venta requiere stock suficiente para cada producto.

El equipo que ejecuta Spring Boot debe tener SWI-Prolog instalado y `swipl` disponible en el `PATH`. Si lo ejecutas fuera del `PATH`, define `MINIMARKET_PROLOG_EJECUTABLE` con la ruta al ejecutable. Si el motor no responde, la aplicación devuelve un error temporal y la transacción se revierte.

## Reparar la devolución de stock en Supabase

Si eliminar una boleta devuelve `permission denied for function estado_por_stock`, ejecuta `migracion_07_trigger_stock_sin_permisos_adicionales.sql` en el SQL Editor de Supabase. El trigger calcula la disponibilidad directamente, sin conceder permisos adicionales ni cambiar datos. La migración 05 también incluye esta corrección para instalaciones nuevas.

## Simular 70 ventas del 22 al 28 de noviembre de 2026

Después de publicar el código que reconoce el estado `Simulada`, ejecuta `simulacion_ventas_2026_11_22_a_28.sql`. Inserta 70 boletas simples y 108 detalles, con 41 pagos en efectivo y 29 por Yape. Requiere los productos del catálogo y un usuario activo. Usa los precios actuales y rechaza compras que superen S/25.

Solo escribe en `ventas` y `detalle_ventas`; no modifica productos, stock, usuarios, movimientos ni auditoría. Marca las ventas con el estado `Simulada` para que eliminarlas desde el panel tampoco devuelva stock. Repetir el archivo omite las ventas simuladas que ya existen en sus mismas fechas y horas.

## Conexión de Spring Boot

La configuración predeterminada apunta a `jdbc:postgresql://localhost:5432/minimarket` y al usuario `postgres`. Si PostgreSQL requiere contraseña, crea `application-local.properties` en la raíz del proyecto y coloca allí tu contraseña. Git ignora ese archivo.

```properties
spring.datasource.password=TU_CONTRASEÑA_DE_POSTGRESQL
```

También puedes definir `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD` en el entorno. Arranca la aplicación con `./mvnw spring-boot:run` y abre `http://localhost:8080/login.html`. Si sirves la aplicación por HTTPS, usa `MINIMARKET_COOKIE_SECURE=true`.

## Restablecer el PIN del administrador desde PostgreSQL

Sustituye `PIN_NUEVO` por cuatro dígitos elegidos por ti y `USUARIO_ADMIN` por el valor de `usuario_login`. El cambio cierra las sesiones anteriores de esa cuenta.

```sql
UPDATE usuarios
SET pin_hash = crypt('PIN_NUEVO', gen_salt('bf', 12)),
    intentos_fallidos = 0,
    bloqueado_hasta = NULL,
    version_sesion = version_sesion + 1
WHERE usuario_login = 'USUARIO_ADMIN'
  AND id_rol = (SELECT id_rol FROM roles WHERE nombre = 'ADMIN');
```
