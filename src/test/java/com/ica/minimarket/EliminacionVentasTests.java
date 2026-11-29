package com.ica.minimarket;

import com.ica.minimarket.controller.AppController;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class EliminacionVentasTests {
    @Autowired JdbcTemplate db;
    @Autowired AppController controller;
    @PersistenceContext EntityManager entidades;

    @Test
    void ventaNormalDevuelveStockUnaSolaVez() {
        comprobarEliminacion("Emitida", 9, 1);
    }

    @Test
    void ventaSimuladaNoDevuelveStockQueNuncaDesconto() {
        comprobarEliminacion("Simulada", 7, 0);
    }

    private void comprobarEliminacion(String estado, int stockFinal, int movimientos) {
        String referencia = "prueba-" + UUID.randomUUID().toString().substring(0, 16);
        Integer categoria = db.queryForObject(
                "INSERT INTO categorias (nombre) VALUES (?) RETURNING id_categoria", Integer.class, referencia);
        Integer producto = db.queryForObject("""
                INSERT INTO productos (referencia, nombre_producto, precio, stock, id_categoria)
                VALUES (?, 'Prueba eliminación', 1, 7, ?) RETURNING id_producto
                """, Integer.class, referencia, categoria);
        Integer usuario = db.queryForObject("SELECT MIN(id_usuario) FROM usuarios", Integer.class);
        Integer venta = db.queryForObject("""
                INSERT INTO ventas (id_usuario, tipo_comprobante, metodo_pago, total, estado)
                VALUES (?, 'Boleta simple', 'Efectivo', 2, ?) RETURNING id_venta
                """, Integer.class, usuario, estado);
        db.update("""
                INSERT INTO detalle_ventas
                (id_venta, id_producto, nombre_producto, cantidad, precio_unitario, subtotal)
                VALUES (?, ?, 'Prueba eliminación', 2, 1, 2)
                """, venta, producto);

        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(new MockHttpServletRequest()));
        try {
            assertEquals(200, controller.eliminarVenta(venta).getStatusCode().value());
            entidades.flush();
            assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM ventas WHERE id_venta = ?", Integer.class, venta));
            assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM detalle_ventas WHERE id_venta = ?", Integer.class, venta));
            assertEquals(stockFinal, db.queryForObject("SELECT stock FROM productos WHERE id_producto = ?", Integer.class, producto));
            assertEquals(movimientos, db.queryForObject(
                    "SELECT COUNT(*) FROM movimientos_inventario WHERE id_producto = ?", Integer.class, producto));
            assertEquals(404, controller.eliminarVenta(venta).getStatusCode().value());
            assertEquals(stockFinal, db.queryForObject("SELECT stock FROM productos WHERE id_producto = ?", Integer.class, producto));
        } finally {
            RequestContextHolder.resetRequestAttributes();
        }
    }
}
