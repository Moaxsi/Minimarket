package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.*;
import com.ica.minimarket.repositorio.*;
import com.ica.minimarket.servicio.HistorialService;
import com.ica.minimarket.servicio.InventarioPrologService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.util.ServletRequestPathUtils;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdministracionTests {
    private final ProductoRepository productos = mock(ProductoRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final HistorialService historial = mock(HistorialService.class);
    private final InventarioPrologService inventario = mock(InventarioPrologService.class);
    private final AdministracionController controller = new AdministracionController(
            mock(RegistroAuditoriaRepository.class), mock(MovimientoInventarioRepository.class), productos, usuarios, historial,
            inventario);

    @Test void salidaSinStockNoModificaNiRegistra() {
        Producto p = new Producto(); p.setIdProducto(1); p.setStock(3);
        when(productos.bloquearProductos(List.of(1))).thenReturn(List.of(p));
        assertThrows(ResponseStatusException.class, () -> controller.registrarMovimiento(
                new AdministracionController.NuevoMovimiento(1, "SALIDA", 4, "Producto dañado")));
        assertEquals(3, p.getStock()); verifyNoInteractions(historial);
    }

    @Test void ajusteACeroConservaStockAnterior() {
        Producto p = new Producto(); p.setIdProducto(1); p.setStock(3); p.setNombreProducto("Leche");
        when(productos.bloquearProductos(List.of(1))).thenReturn(List.of(p));
        when(inventario.estadoPara(0)).thenReturn("Agotado");
        controller.registrarMovimiento(new AdministracionController.NuevoMovimiento(1, "AJUSTE", 0, "Conteo físico"));
        assertEquals(0, p.getStock()); assertEquals("Agotado", p.getEstado());
        verify(historial).movimiento(p, 3, "AJUSTE", "Conteo físico");
    }

    @Test void entradaNoDesbordaEntero() {
        Producto p = new Producto(); p.setIdProducto(1); p.setStock(Integer.MAX_VALUE);
        when(productos.bloquearProductos(List.of(1))).thenReturn(List.of(p));
        assertThrows(ResponseStatusException.class, () -> controller.registrarMovimiento(
                new AdministracionController.NuevoMovimiento(1, "ENTRADA", 1, "Reposición")));
        assertEquals(Integer.MAX_VALUE, p.getStock()); verifyNoInteractions(historial);
    }

    @Test void permisosAdminSonFijos() {
        Usuario u = new Usuario(); u.setRol(new Rol(1, "ADMIN"));
        when(usuarios.bloquearPorId(1)).thenReturn(Optional.of(u));
        assertThrows(ResponseStatusException.class, () -> controller.guardarPermisos(1,
                new AdministracionController.CambioPermisos(false, false)));
        verifyNoInteractions(historial);
    }

    @Test void cajeroNoAccedeAModulosAdminNiVendeSinPermiso() throws Exception {
        Usuario u = new Usuario(); u.setIdUsuario(2); u.setRol(new Rol(2, "CAJERO")); u.setPuedeVender(false);
        when(usuarios.findById(2)).thenReturn(Optional.of(u));
        SeguridadWeb seguridad = new SeguridadWeb(usuarios);
        for (String ruta : List.of("/api/auditoria", "/api/movimientos", "/api/permisos", "/api/ventas", "/api/cajero/venta")) {
            MockHttpServletRequest request = new MockHttpServletRequest(ruta.contains("venta") ? "POST" : "GET", ruta);
            request.addHeader("X-Minimarket", "1");
            request.getSession().setAttribute(AccesoController.SESION, new AccesoController.Sesion(u));
            ServletRequestPathUtils.parseAndCache(request);
            MockHttpServletResponse response = new MockHttpServletResponse();
            assertFalse(seguridad.preHandle(request, response, new Object()));
            assertEquals(403, response.getStatus(), ruta);
        }
    }
}
