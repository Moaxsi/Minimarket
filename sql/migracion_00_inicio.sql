CREATE DATABASE minimarket;

CREATE TABLE roles (
    id_rol SERIAL PRIMARY KEY,
    nombre VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nombre_completo VARCHAR(120) NOT NULL,
    usuario_login VARCHAR(50) NOT NULL UNIQUE,
    codigo_pin VARCHAR(10) NOT NULL,
    id_rol INT NOT NULL,
    estado VARCHAR(20) DEFAULT 'Activo' CHECK (estado IN ('Activo', 'Inactivo')),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol) REFERENCES roles(id_rol)
);

CREATE TABLE categorias (
    id_categoria SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion TEXT
);

CREATE TABLE productos (
    id_producto SERIAL PRIMARY KEY,
    referencia VARCHAR(30) NOT NULL UNIQUE,
    nombre_producto VARCHAR(150) NOT NULL,
    descripcion TEXT,
    precio NUMERIC(10, 2) NOT NULL CHECK (precio >= 0),
    stock INT DEFAULT 0 CHECK (stock >= 0),
    id_categoria INT NOT NULL,
    estado VARCHAR(20) DEFAULT 'Disponible' CHECK (estado IN ('Disponible', 'Stock bajo', 'Agotado')),
    url_imagen TEXT DEFAULT 'producto.jpg',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_producto_categoria FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
);

CREATE TABLE ventas (
    id_venta SERIAL PRIMARY KEY,
    numero_serie VARCHAR(10) DEFAULT 'B001',
    numero_correlativo SERIAL,
    id_usuario INT NOT NULL,
    cliente_nombre VARCHAR(150) NOT NULL DEFAULT 'CLIENTE GENERAL',
    cliente_documento VARCHAR(20) DEFAULT '',
    tipo_comprobante VARCHAR(50) NOT NULL,
    metodo_pago VARCHAR(50) NOT NULL,
    monto_efectivo NUMERIC(10, 2) DEFAULT 0.00,
    monto_digital NUMERIC(10, 2) DEFAULT 0.00,
    total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
    estado VARCHAR(20) DEFAULT 'Emitida',
    fecha_venta TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_venta_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE detalle_ventas (
    id_detalle SERIAL PRIMARY KEY,
    id_venta INT NOT NULL,
    id_producto INT NOT NULL,
    nombre_producto VARCHAR(150) NOT NULL,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10, 2) NOT NULL CHECK (precio_unitario >= 0),
    subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    CONSTRAINT fk_detalle_venta FOREIGN KEY (id_venta) REFERENCES ventas(id_venta) ON DELETE CASCADE,
    CONSTRAINT fk_detalle_producto FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
);

INSERT INTO roles (id_rol, nombre) VALUES 
(1, 'ADMIN'), 
(2, 'CAJERO')
ON CONFLICT (id_rol) DO UPDATE SET nombre = EXCLUDED.nombre;

INSERT INTO usuarios (nombre_completo, usuario_login, codigo_pin, id_rol, estado) VALUES
('Administrador Karina', 'admin', '1234', 1, 'Activo'),
('Cajero Principal', 'cajero', '0001', 2, 'Activo')
ON CONFLICT (usuario_login) DO NOTHING;

INSERT INTO categorias (nombre, descripcion) VALUES
('Abarrotes', 'Productos básicos de despensa'),
('Lácteos y Huevos', 'Leche, quesos, yogures y derivados'),
('Bebidas y Aguas', 'Gaseosas, jugos y aguas'),
('Snacks y Golosinas', 'Galletas, papas fritas y chocolates'),
('Limpieza y Hogar', 'Artículos de aseo y cuidado personal')
ON CONFLICT (nombre) DO NOTHING;

SELECT setval('usuarios_id_usuario_seq', (SELECT COALESCE(MAX(id_usuario), 1) FROM usuarios));
SELECT setval('categorias_id_categoria_seq', (SELECT COALESCE(MAX(id_categoria), 1) FROM categorias));
SELECT setval('productos_id_producto_seq', (SELECT COALESCE(MAX(id_producto), 1) FROM productos));
SELECT setval('ventas_id_venta_seq', (SELECT COALESCE(MAX(id_venta), 1) FROM ventas));
SELECT setval('detalle_ventas_id_detalle_seq', (SELECT COALESCE(MAX(id_detalle), 1) FROM detalle_ventas));

UPDATE usuarios 
SET nombre_completo = 'KARINA', usuario_login = 'karina', codigo_pin = '1234' 
WHERE id_usuario = 1;

UPDATE usuarios 
SET nombre_completo = 'Pedro', usuario_login = 'pedro', codigo_pin = '0001' 
WHERE id_usuario = 2;


INSERT INTO productos (referencia, nombre_producto, descripcion, precio, stock, id_categoria, estado, url_imagen) VALUES
('ABA-001', 'Arroz Costeño Extra 1kg', 'Arroz blanco seleccionado extra', 4.80, 50, 1, 'Disponible', 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=150&auto=format&fit=crop&q=80'),
('ABA-002', 'Aceite Primor Premium 900ml', 'Aceite vegetal comestible', 8.50, 24, 1, 'Disponible', 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=150&auto=format&fit=crop&q=80'),
('ABA-003', 'Azúcar Rubia Cartavio 1kg', 'Azúcar rubia doméstica', 4.20, 40, 1, 'Disponible', 'https://images.unsplash.com/photo-1622484212850-cab596d66e74?w=150&auto=format&fit=crop&q=80'),
('LAC-001', 'Leche Gloria Etiqueta Azul 400g', 'Leche evaporada entera', 3.90, 8, 2, 'Stock bajo', 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=150&auto=format&fit=crop&q=80'),
('LAC-002', 'Yogurt Gloria Fresa 1L', 'Yogurt batido sabor fresa', 6.50, 18, 2, 'Disponible', 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=150&auto=format&fit=crop&q=80'),
('BEB-001', 'Inca Kola 500ml', 'Gaseosa sabor original personal', 3.00, 35, 3, 'Disponible', 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=150&auto=format&fit=crop&q=80'),
('BEB-002', 'Coca Cola 500ml', 'Bebida gasificada personal', 3.00, 0, 3, 'Agotado', 'https://images.unsplash.com/photo-1554866585-cd94860890b7?w=150&auto=format&fit=crop&q=80'),
('BEB-003', 'Agua San Luis Sin Gas 625ml', 'Agua de mesa purificada', 2.00, 45, 3, 'Disponible', 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=150&auto=format&fit=crop&q=80'),
('SNA-001', 'Galleta Casino Chocolate 6pk', 'Galletas rellenas sabor chocolate', 3.20, 30, 4, 'Disponible', 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=150&auto=format&fit=crop&q=80'),
('SNA-002', 'Papas Lays Clásicas 42g', 'Hojuelas de papa fritas con sal', 2.50, 7, 4, 'Stock bajo', 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=150&auto=format&fit=crop&q=80'),
('LIM-001', 'Detergente Ace Blancura 1kg', 'Detergente en polvo multiusos', 9.50, 20, 5, 'Disponible', 'https://images.unsplash.com/photo-1584556812952-905ffd0c611a?w=150&auto=format&fit=crop&q=80'),
('LIM-002', 'Lavavajillas Ayudín Limón 400g', 'Pasta lavavajillas desengrasante', 4.50, 15, 5, 'Disponible', 'https://images.unsplash.com/photo-1585421514738-01798e348b17?w=150&auto=format&fit=crop&q=80')
ON CONFLICT (referencia) DO NOTHING;


