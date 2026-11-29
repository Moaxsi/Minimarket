-- Simulación: 70 ventas pequeñas del 22 al 28 de noviembre de 2026.
-- Solo inserta en ventas y detalle_ventas. No modifica stock ni historial.
-- Estado Simulada permite distinguirlas de ventas con movimiento de stock.
BEGIN;
SET LOCAL TIME ZONE 'America/Lima';

LOCK TABLE public.ventas, public.detalle_ventas
IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE sim26_catalogo (
    clave TEXT PRIMARY KEY,
    referencia TEXT NOT NULL,
    nombre TEXT NOT NULL,
    id_producto INTEGER
) ON COMMIT DROP;

INSERT INTO sim26_catalogo (clave, referencia, nombre) VALUES
('arroz', 'ABA-001', 'Arroz Costeño Extra 1kg'),
('aceite', 'ABA-002', 'Aceite Primor Premium 900ml'),
('azucar', 'ABA-003', 'Azúcar Rubia Cartavio 1kg'),
('leche', 'LAC-001', 'Leche Gloria Etiqueta Azul 400g'),
('yogur', 'LAC-002', 'Yogurt Gloria Fresa 1L'),
('inca', 'BEB-001', 'Inca Kola 500ml'),
('agua', 'BEB-003', 'Agua San Luis Sin Gas 625ml'),
('casino', 'SNA-001', 'Galleta Casino Chocolate 6pk'),
('papas', 'SNA-002', 'Papas Lays Clásicas 42g'),
('ayudin', 'LIM-002', 'Lavavajillas Ayudín Limón 400g'),
('fideos', 'BOD-ME-39239122', 'Fideo Spaghetti Nicolini 500g'),
('atun', 'BOD-ME-13339', 'Trozos de Atún en Aceite Vegetal Florida 140g'),
('sal', 'BOD-PV-26639', 'Sal Marina EMSAL Cocina Bolsa 1Kg'),
('avena', 'BOD-ME-39255114', 'Avena Quaker Tradicional 200g'),
('cafe', 'BOD-ME-24792', 'Café Instantáneo Altomayo Clásico 45g'),
('kr', 'BOD-PV-58740', 'Gaseosa KR Piña Botella 400ml'),
('cifrut', 'BOD-ME-39278779', 'Bebida Cifrut Fruit Punch 500ml'),
('oreo', 'BOD-ME-39279711', 'Galletas con Crema Oreo Original 135g'),
('yogur_chico', 'BOD-ME-5443', 'Yogurt Bebible Sabor Fresa Laive 340g'),
('lejia', 'BOD-ME-1036', 'Lejía Clorox Tradicional 1kg'),
('detergente', 'BOD-ME-39322726', 'Detergente en Polvo Marsella Brisas del Norte 730 g');

UPDATE sim26_catalogo AS catalogo
SET id_producto = (
    SELECT producto.id_producto
    FROM public.productos AS producto
    WHERE producto.referencia = catalogo.referencia
       OR lower(btrim(producto.nombre_producto)) = lower(btrim(catalogo.nombre))
    ORDER BY CASE WHEN producto.referencia = catalogo.referencia THEN 0 ELSE 1 END,
             producto.id_producto
    LIMIT 1
);

CREATE TEMP TABLE sim26_plan (
    n INTEGER PRIMARY KEY,
    fecha TIMESTAMP NOT NULL UNIQUE,
    pago TEXT NOT NULL CHECK (pago IN ('Efectivo', 'Yape')),
    items JSONB NOT NULL
) ON COMMIT DROP;

INSERT INTO sim26_plan (n, fecha, pago, items) VALUES
(1, '2026-11-22 07:24:18', 'Efectivo', '{"leche":1,"avena":1}'),
(2, '2026-11-22 08:46:35', 'Yape', '{"azucar":1}'),
(3, '2026-11-22 10:12:07', 'Efectivo', '{"arroz":1,"atun":1}'),
(4, '2026-11-22 11:58:43', 'Efectivo', '{"kr":2}'),
(5, '2026-11-22 13:35:26', 'Yape', '{"inca":1,"papas":1}'),
(6, '2026-11-22 16:22:11', 'Efectivo', '{"oreo":1}'),
(7, '2026-11-22 18:47:54', 'Yape', '{"fideos":1,"aceite":1}'),
(8, '2026-11-22 20:16:32', 'Efectivo', '{"leche":1}'),
(9, '2026-11-23 06:48:12', 'Efectivo', '{"leche":1}'),
(10, '2026-11-23 07:32:46', 'Yape', '{"avena":1,"azucar":1}'),
(11, '2026-11-23 08:19:23', 'Efectivo', '{"yogur_chico":1}'),
(12, '2026-11-23 09:54:38', 'Efectivo', '{"sal":1}'),
(13, '2026-11-23 11:21:05', 'Yape', '{"arroz":1,"fideos":1,"atun":1}'),
(14, '2026-11-23 12:43:51', 'Efectivo', '{"agua":1}'),
(15, '2026-11-23 14:17:29', 'Yape', '{"cifrut":1,"papas":1}'),
(16, '2026-11-23 16:08:44', 'Efectivo', '{"casino":1}'),
(17, '2026-11-23 17:36:13', 'Efectivo', '{"ayudin":1}'),
(18, '2026-11-23 19:12:58', 'Yape', '{"leche":2}'),
(19, '2026-11-23 20:42:21', 'Efectivo', '{"kr":1,"oreo":1}'),
(20, '2026-11-24 07:06:34', 'Efectivo', '{"azucar":1,"leche":1}'),
(21, '2026-11-24 08:41:17', 'Yape', '{"cafe":1}'),
(22, '2026-11-24 10:27:52', 'Efectivo', '{"agua":1}'),
(23, '2026-11-24 11:49:06', 'Yape', '{"arroz":1,"aceite":1}'),
(24, '2026-11-24 13:14:40', 'Efectivo', '{"inca":1}'),
(25, '2026-11-24 15:32:28', 'Efectivo', '{"papas":1,"cifrut":1}'),
(26, '2026-11-24 17:18:53', 'Yape', '{"lejia":1,"ayudin":1}'),
(27, '2026-11-24 18:56:19', 'Efectivo', '{"fideos":1,"atun":1}'),
(28, '2026-11-24 20:31:45', 'Yape', '{"yogur":1}'),
(29, '2026-11-25 06:56:21', 'Efectivo', '{"leche":1,"avena":1}'),
(30, '2026-11-25 07:48:39', 'Yape', '{"yogur_chico":2}'),
(31, '2026-11-25 09:16:04', 'Efectivo', '{"agua":1}'),
(32, '2026-11-25 10:52:47', 'Efectivo', '{"azucar":1}'),
(33, '2026-11-25 12:09:32', 'Yape', '{"arroz":2,"sal":1}'),
(34, '2026-11-25 13:41:16', 'Efectivo', '{"kr":1,"papas":1}'),
(35, '2026-11-25 15:23:58', 'Yape', '{"oreo":1,"cifrut":1}'),
(36, '2026-11-25 17:07:25', 'Efectivo', '{"detergente":1}'),
(37, '2026-11-25 19:04:43', 'Yape', '{"fideos":1,"atun":1}'),
(38, '2026-11-25 20:53:10', 'Efectivo', '{"leche":1,"casino":1}'),
(39, '2026-11-26 06:39:48', 'Efectivo', '{"leche":1}'),
(40, '2026-11-26 07:21:14', 'Yape', '{"avena":1}'),
(41, '2026-11-26 08:13:36', 'Efectivo', '{"yogur_chico":1}'),
(42, '2026-11-26 09:42:05', 'Efectivo', '{"azucar":1}'),
(43, '2026-11-26 10:58:27', 'Yape', '{"arroz":1,"aceite":1,"sal":1}'),
(44, '2026-11-26 12:24:51', 'Efectivo', '{"agua":2}'),
(45, '2026-11-26 13:52:18', 'Yape', '{"inca":1,"papas":1}'),
(46, '2026-11-26 15:11:42', 'Efectivo', '{"kr":1}'),
(47, '2026-11-26 16:37:09', 'Efectivo', '{"casino":1}'),
(48, '2026-11-26 17:54:33', 'Yape', '{"lejia":1}'),
(49, '2026-11-26 19:26:57', 'Efectivo', '{"fideos":2,"atun":1}'),
(50, '2026-11-26 21:03:24', 'Yape', '{"leche":1,"oreo":1}'),
(51, '2026-11-27 07:12:39', 'Efectivo', '{"leche":1,"azucar":1}'),
(52, '2026-11-27 08:35:11', 'Yape', '{"cafe":1}'),
(53, '2026-11-27 10:06:48', 'Efectivo', '{"yogur_chico":1}'),
(54, '2026-11-27 11:37:22', 'Yape', '{"arroz":1,"atun":1}'),
(55, '2026-11-27 13:08:56', 'Efectivo', '{"agua":1,"cifrut":1}'),
(56, '2026-11-27 15:46:14', 'Efectivo', '{"papas":1,"kr":1}'),
(57, '2026-11-27 17:29:41', 'Yape', '{"ayudin":1,"detergente":1}'),
(58, '2026-11-27 19:18:07', 'Efectivo', '{"fideos":1}'),
(59, '2026-11-27 20:47:35', 'Yape', '{"yogur":1,"casino":1}'),
(60, '2026-11-28 07:18:26', 'Efectivo', '{"leche":2,"avena":1}'),
(61, '2026-11-28 08:29:53', 'Yape', '{"azucar":1}'),
(62, '2026-11-28 09:47:15', 'Efectivo', '{"lejia":1,"ayudin":1}'),
(63, '2026-11-28 10:35:38', 'Yape', '{"arroz":1,"aceite":1}'),
(64, '2026-11-28 11:42:04', 'Efectivo', '{"inca":2}'),
(65, '2026-11-28 12:26:47', 'Yape', '{"agua":1,"papas":1}'),
(66, '2026-11-28 13:14:29', 'Efectivo', '{"oreo":1,"cifrut":2}'),
(67, '2026-11-28 14:08:51', 'Efectivo', '{"yogur_chico":1}'),
(68, '2026-11-28 14:49:17', 'Yape', '{"fideos":1,"atun":1}'),
(69, '2026-11-28 15:27:42', 'Efectivo', '{"leche":1,"casino":1}'),
(70, '2026-11-28 15:56:08', 'Yape', '{"kr":2}');

CREATE TEMP TABLE sim26_cajero ON COMMIT DROP AS
SELECT usuario.id_usuario
FROM public.usuarios AS usuario
JOIN public.roles AS rol ON rol.id_rol = usuario.id_rol
WHERE usuario.estado = 'Activo'
ORDER BY CASE WHEN rol.nombre = 'CAJERO' THEN 0 ELSE 1 END,
         usuario.id_usuario
LIMIT 1;

DO $validar$
BEGIN
    IF EXISTS (SELECT 1 FROM sim26_catalogo WHERE id_producto IS NULL) THEN
        RAISE EXCEPTION 'Faltan productos del catálogo. No se insertó ninguna venta.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM sim26_cajero) THEN
        RAISE EXCEPTION 'No existe un usuario activo para asignar las ventas.';
    END IF;
    IF (SELECT COUNT(*) FROM sim26_plan) <> 70 THEN
        RAISE EXCEPTION 'El plan debe contener exactamente 70 ventas.';
    END IF;
END;
$validar$;

CREATE TEMP TABLE sim26_lineas ON COMMIT DROP AS
SELECT
    plan.n,
    producto.id_producto,
    producto.nombre_producto,
    item.value::INTEGER AS cantidad,
    producto.precio AS precio_unitario,
    (producto.precio * item.value::INTEGER)::NUMERIC(10,2) AS subtotal
FROM sim26_plan AS plan
CROSS JOIN LATERAL jsonb_each_text(plan.items) AS item
JOIN sim26_catalogo AS catalogo ON catalogo.clave = item.key
JOIN public.productos AS producto ON producto.id_producto = catalogo.id_producto;

DO $validar_importes$
BEGIN
    IF EXISTS (
        SELECT 1 FROM sim26_lineas
        WHERE cantidad <= 0 OR precio_unitario <= 0
    ) THEN
        RAISE EXCEPTION 'Revisa los precios y las cantidades. No se insertó ninguna venta.';
    END IF;
    IF EXISTS (
        SELECT n FROM sim26_lineas
        GROUP BY n
        HAVING SUM(subtotal) > 25 OR SUM(subtotal) <= 0
    ) THEN
        RAISE EXCEPTION 'Una compra supera S/25 o tiene total inválido con los precios actuales.';
    END IF;
END;
$validar_importes$;

WITH totales AS (
    SELECT n, SUM(subtotal)::NUMERIC(10,2) AS total
    FROM sim26_lineas
    GROUP BY n
),
ventas_insertadas AS (
    INSERT INTO public.ventas (
        numero_serie, id_usuario, cliente_nombre, cliente_documento,
        tipo_comprobante, metodo_pago, monto_efectivo, monto_digital,
        total, estado, fecha_venta
    )
    SELECT
        'B001', cajero.id_usuario, 'CLIENTE GENERAL', '',
        'Boleta simple', plan.pago,
        CASE WHEN plan.pago = 'Efectivo' THEN totales.total ELSE 0 END,
        CASE WHEN plan.pago = 'Yape' THEN totales.total ELSE 0 END,
        totales.total, 'Simulada', plan.fecha
    FROM sim26_plan AS plan
    JOIN totales ON totales.n = plan.n
    CROSS JOIN sim26_cajero AS cajero
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.ventas AS existente
        WHERE existente.estado = 'Simulada'
          AND existente.fecha_venta = plan.fecha
    )
    ORDER BY plan.fecha
    RETURNING id_venta, fecha_venta
)
INSERT INTO public.detalle_ventas (
    id_venta, id_producto, nombre_producto,
    cantidad, precio_unitario, subtotal
)
SELECT
    nueva.id_venta, linea.id_producto, linea.nombre_producto,
    linea.cantidad, linea.precio_unitario, linea.subtotal
FROM ventas_insertadas AS nueva
JOIN sim26_plan AS plan ON plan.fecha = nueva.fecha_venta
JOIN sim26_lineas AS linea ON linea.n = plan.n
ORDER BY plan.n, linea.id_producto;

COMMIT;

SELECT
    fecha_venta::DATE AS fecha,
    COUNT(*) AS ventas,
    COUNT(*) FILTER (WHERE metodo_pago = 'Efectivo') AS efectivo,
    COUNT(*) FILTER (WHERE metodo_pago = 'Yape') AS yape,
    SUM(total) AS total_soles
FROM public.ventas
WHERE estado = 'Simulada'
  AND fecha_venta >= TIMESTAMP '2026-11-22 00:00:00'
  AND fecha_venta < TIMESTAMP '2026-11-29 00:00:00'
GROUP BY fecha_venta::DATE
ORDER BY fecha;

