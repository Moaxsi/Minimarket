package com.ica.minimarket;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.assertEquals;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class MinimarketApplicationTests {

	@Test
	void contextLoads() {
	}

	@Test
	@Transactional
	void cambiosDirectosDeStockActualizanLaDisponibilidad(@Autowired JdbcTemplate db) {
		String referencia = "prueba-" + UUID.randomUUID().toString().substring(0, 16);
		Integer categoria = db.queryForObject(
				"insert into categorias (nombre) values (?) returning id_categoria", Integer.class, referencia);
		Integer id = db.queryForObject("""
				insert into productos (referencia, nombre_producto, precio, stock, id_categoria, estado)
				values (?, 'Producto de prueba', 1, 0, ?, 'Disponible') returning id_producto
				""", Integer.class, referencia, categoria);
		assertEquals("Agotado", db.queryForObject(
				"select estado from productos where id_producto = ?", String.class, id));

		String actualizar = "update productos set stock = ? where id_producto = ? returning estado";
		assertEquals("Disponible", db.queryForObject(actualizar, String.class, 200, id));
		assertEquals("Stock bajo", db.queryForObject(actualizar, String.class, 10, id));
		assertEquals("Disponible", db.queryForObject(actualizar, String.class, 11, id));
		assertEquals("Agotado", db.queryForObject(actualizar, String.class, 0, id));
	}
}
