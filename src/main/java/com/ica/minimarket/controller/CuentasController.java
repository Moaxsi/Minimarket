package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.Usuario;
import com.ica.minimarket.repositorio.RolRepository;
import com.ica.minimarket.repositorio.UsuarioRepository;
import com.ica.minimarket.servicio.HistorialService;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

@RestController
@RequestMapping("/api/cuentas")
public class CuentasController {
    private final UsuarioRepository usuarios;
    private final RolRepository roles;
    private final HistorialService historial;

    public CuentasController(UsuarioRepository usuarios, RolRepository roles, HistorialService historial) {
        this.usuarios = usuarios; this.roles = roles; this.historial = historial;
    }

    public record NuevaCuenta(String nombreCompleto, String usuarioLogin, String codigoPin, String rol) {}
    public record CambioRol(String rol) {}

    private void exigirDueno(Usuario actual) {
        if (actual == null || !actual.esDueno()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo el dueño puede gestionar las cuentas y los roles.");
    }
    private void validarRol(String rol) {
        if (rol == null || !Set.of("ADMIN", "CAJERO").contains(rol)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona Administrador o Cajero.");
    }

    @PostMapping
    @Transactional
    public ResponseEntity<AdministracionController.Permisos> crear(@RequestBody NuevaCuenta datos,
            @RequestAttribute("usuario") Usuario actual) {
        exigirDueno(actual); validarRol(datos.rol());
        String nombre = Objects.toString(datos.nombreCompleto(), "").trim();
        String login = Objects.toString(datos.usuarioLogin(), "").trim();
        if (nombre.isEmpty() || nombre.length() > 120 || !login.matches("[A-Za-z0-9._-]{1,50}") || !AccesoController.pinValido(datos.codigoPin())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ingresa un nombre, un usuario válido y un PIN de 4 dígitos.");
        }
        if (usuarios.findByUsuarioLogin(login).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT, "El nombre de usuario ya está en uso.");
        Usuario nuevo = new Usuario(); nuevo.setNombreCompleto(nombre); nuevo.setUsuarioLogin(login);
        nuevo.cambiarPin(AccesoController.PIN.encode(datos.codigoPin()));
        nuevo.setRol(roles.findByNombre(datos.rol()).orElseThrow());
        usuarios.save(nuevo);
        historial.registrar("CREAR", "Usuario", nuevo.getIdUsuario(), "Cuenta creada: " + nombre + "; rol: " + datos.rol());
        return ResponseEntity.status(HttpStatus.CREATED).body(new AdministracionController.Permisos(nuevo));
    }

    @PutMapping("/{id}/rol")
    @Transactional
    public AdministracionController.Permisos cambiarRol(@PathVariable Integer id, @RequestBody CambioRol datos,
            @RequestAttribute("usuario") Usuario actual) {
        exigirDueno(actual); validarRol(datos.rol());
        Usuario u = usuarios.bloquearPorId(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La cuenta ya no existe."));
        if (u.esDueno() || Objects.equals(id, actual.getIdUsuario())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "La cuenta del dueño está protegida y su rol no se puede cambiar.");
        }
        String anterior = u.getRol().getNombre();
        if (!anterior.equals(datos.rol())) {
            u.setRol(roles.findByNombre(datos.rol()).orElseThrow());
            u.invalidarSesiones();
            historial.registrar("ROL", "Usuario", id, u.getNombreCompleto() + ": " + anterior + " → " + datos.rol() + ". Sesiones anteriores cerradas.");
        }
        return new AdministracionController.Permisos(u);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<?> error(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("error", Objects.toString(e.getReason(), "Solicitud no válida.")));
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<?> duplicado() {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "El nombre de usuario ya está en uso."));
    }
}
