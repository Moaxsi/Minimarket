package com.ica.minimarket;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class PermisosEstadoStockTests {
    @Autowired JdbcTemplate db;

    @Test
    @Transactional
    void triggerFuncionaSinPermisoParaLlamarAlAuxiliar() {
        String rol = "prueba_stock_" + UUID.randomUUID().toString().replace("-", "");
        Integer categoria = db.queryForObject(
                "INSERT INTO categorias (nombre) VALUES (?) RETURNING id_categoria", Integer.class, rol);
        Integer producto = db.queryForObject("""
                INSERT INTO productos (referencia, nombre_producto, precio, stock, id_categoria)
                VALUES (?, 'Prueba permisos', 1, 7, ?) RETURNING id_producto
                """, Integer.class, rol.substring(0, 25), categoria);

        // Reproduce los permisos restringidos observados en Supabase.
        // PostgreSQL revierte también el rol y sus permisos al terminar la prueba.
        db.execute("CREATE ROLE " + rol + " NOLOGIN");
        db.execute("GRANT USAGE ON SCHEMA public TO " + rol);
        db.execute("GRANT SELECT, UPDATE ON public.productos TO " + rol);
        db.execute("REVOKE EXECUTE ON FUNCTION public.estado_por_stock(integer) FROM PUBLIC");
        db.execute("REVOKE EXECUTE ON FUNCTION public.sincronizar_estado_producto() FROM PUBLIC");
        db.execute("SET LOCAL ROLE " + rol);

        assertFalse(db.queryForObject(
                "SELECT has_function_privilege(current_user, 'public.estado_por_stock(integer)', 'EXECUTE')",
                Boolean.class));
        String actualizar = "UPDATE public.productos SET stock = ? WHERE id_producto = ? RETURNING estado";
        assertEquals("Disponible", db.queryForObject(actualizar, String.class, 11, producto));
        assertEquals("Stock bajo", db.queryForObject(actualizar, String.class, 10, producto));
        assertEquals("Agotado", db.queryForObject(actualizar, String.class, 0, producto));
    }
}
