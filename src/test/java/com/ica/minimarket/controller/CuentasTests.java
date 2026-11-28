package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.*;
import com.ica.minimarket.repositorio.*;
import com.ica.minimarket.servicio.HistorialService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.ServletRequestPathUtils;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CuentasTests {
    UsuarioRepository usuarios = mock(UsuarioRepository.class);
    RolRepository roles = mock(RolRepository.class);
    HistorialService historial = mock(HistorialService.class);
    CuentasController controller = new CuentasController(usuarios, roles, historial);
    Usuario usuario(int id, String rol) { Usuario u = new Usuario(); u.setIdUsuario(id); u.setRol(new Rol(id, rol)); return u; }

    @Test void administradorNoPuedeCrearCuentas() {
        assertThrows(ResponseStatusException.class, () -> controller.crear(
                new CuentasController.NuevaCuenta("Ana", "ana", "1234", "ADMIN"), usuario(2,"ADMIN")));
        verifyNoInteractions(usuarios, historial);
    }
    @Test void noSePuedeCrearOtroDueno() {
        assertThrows(ResponseStatusException.class, () -> controller.crear(
                new CuentasController.NuevaCuenta("Ana", "ana", "1234", "DUENO"), usuario(1,"DUENO")));
        verifyNoInteractions(usuarios, historial);
    }
    @Test void elDuenoNoPuedePerderSuRol() {
        Usuario dueno = usuario(1,"DUENO"); when(usuarios.bloquearPorId(1)).thenReturn(Optional.of(dueno));
        assertThrows(ResponseStatusException.class, () -> controller.cambiarRol(1, new CuentasController.CambioRol("CAJERO"), dueno));
        assertTrue(dueno.esDueno()); verifyNoInteractions(historial);
    }
    @Test void cambioDeRolCierraSesionesYRegistraAuditoria() {
        Usuario cajero = usuario(2,"CAJERO"); cajero.setNombreCompleto("Ana");
        when(usuarios.bloquearPorId(2)).thenReturn(Optional.of(cajero));
        when(roles.findByNombre("ADMIN")).thenReturn(Optional.of(new Rol(3,"ADMIN")));
        long version = cajero.getVersionSesion();
        controller.cambiarRol(2, new CuentasController.CambioRol("ADMIN"), usuario(1,"DUENO"));
        assertEquals("ADMIN", cajero.getRol().getNombre()); assertEquals(version+1, cajero.getVersionSesion());
        verify(historial).registrar(eq("ROL"),eq("Usuario"),eq(2),contains("CAJERO → ADMIN"));
    }
    @Test void soloDuenoAccedeAPermisosYCuentasPeroAdminSigueViendoVentas() throws Exception {
        for (String rol : List.of("ADMIN", "CAJERO", "DUENO")) {
            Usuario u = usuario(1,rol); when(usuarios.findById(1)).thenReturn(Optional.of(u));
            for (String ruta : List.of("/api/permisos", "/api/cuentas", "/api/cuentas/2/rol", "/api/ventas/dashboard")) {
                String metodo = ruta.endsWith("/rol") ? "PUT" : ruta.equals("/api/cuentas") ? "POST" : "GET";
                MockHttpServletRequest request = new MockHttpServletRequest(metodo,ruta);
                request.addHeader("X-Minimarket","1"); request.getSession().setAttribute(AccesoController.SESION,new AccesoController.Sesion(u));
                ServletRequestPathUtils.parseAndCache(request);
                boolean permitido = new SeguridadWeb(usuarios).preHandle(request,new MockHttpServletResponse(),new Object());
                assertEquals(rol.equals("DUENO") || (rol.equals("ADMIN") && ruta.endsWith("dashboard")), permitido,rol+" "+ruta);
            }
        }
    }
}
