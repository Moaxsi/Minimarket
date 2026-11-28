package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.Usuario;
import com.ica.minimarket.repositorio.UsuarioRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AccesoController {

    static final String SESION = "usuarioAutenticado";
    static final BCryptPasswordEncoder PIN = new BCryptPasswordEncoder(12);
    private final UsuarioRepository usuarios;
    private final com.ica.minimarket.servicio.HistorialService historial;

    public AccesoController(UsuarioRepository usuarios, com.ica.minimarket.servicio.HistorialService historial) {
        this.usuarios = usuarios;
        this.historial = historial;
    }

    record Perfil(Integer idUsuario, String nombre, String rol, boolean puedeVender, boolean puedeCambiarPin) {
        Perfil(Usuario usuario) {
            this(usuario.getIdUsuario(), usuario.getNombreCompleto(), usuario.getRol().getNombre(),
                    usuario.esAdministrador() || usuario.isPuedeVender(),
                    usuario.esAdministrador() || usuario.isPuedeCambiarPin());
        }
    }

    record Sesion(Integer idUsuario, long version) implements Serializable {
        Sesion(Usuario usuario) {
            this(usuario.getIdUsuario(), usuario.getVersionSesion());
        }
    }

    record Credenciales(Integer idUsuario, String pin) {}
    record CambioPin(String pinActual, String nuevoPin) {}

    @GetMapping("/usuarios-acceso")
    public List<Perfil> listarUsuariosActivos() {
        return usuarios.findByEstadoOrderByIdUsuario("Activo").stream().map(Perfil::new).toList();
    }

    @PostMapping("/login")
    @Transactional
    public ResponseEntity<?> iniciarSesion(@RequestBody Credenciales datos, HttpServletRequest solicitud) {
        if (datos.idUsuario() == null || !pinValido(datos.pin())) {
            return error(HttpStatus.BAD_REQUEST, "Selecciona tu cuenta e ingresa los 4 dígitos del PIN.");
        }

        Usuario usuario = usuarios.bloquearPorId(datos.idUsuario()).orElse(null);
        if (usuario == null || !usuario.estaActivo()) {
            return error(HttpStatus.UNAUTHORIZED, "Cuenta o PIN incorrectos.");
        }

        LocalDateTime ahora = LocalDateTime.now();
        if (usuario.estaBloqueado(ahora)) {
            return error(HttpStatus.TOO_MANY_REQUESTS, "Cuenta bloqueada temporalmente. Vuelve a intentar en 5 minutos.");
        }
        if (!PIN.matches(datos.pin(), usuario.getPinHash())) {
            usuario.registrarFallo(ahora);
            return error(HttpStatus.UNAUTHORIZED, "Cuenta o PIN incorrectos.");
        }

        usuario.reiniciarIntentos();
        historial.registrarComo(usuario, "INGRESAR", "Acceso", usuario.getIdUsuario(), "Inicio de sesión correcto.");
        HttpSession anterior = solicitud.getSession(false);
        if (anterior != null) anterior.invalidate();
        solicitud.getSession().setAttribute(SESION, new Sesion(usuario));
        return ResponseEntity.ok(Map.of("user", new Perfil(usuario)));
    }

    @GetMapping("/sesion")
    public Perfil obtenerPerfil(@RequestAttribute("usuario") Usuario usuario) {
        return new Perfil(usuario);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> cerrarSesion(HttpServletRequest solicitud) {
        HttpSession sesion = solicitud.getSession(false);
        if (sesion != null) sesion.invalidate();
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/perfil/pin")
    @Transactional
    public ResponseEntity<?> cambiarPin(@RequestBody CambioPin datos, @RequestAttribute("usuario") Usuario actual,
                                         HttpServletRequest solicitud) {
        if (!pinValido(datos.pinActual()) || !pinValido(datos.nuevoPin())) {
            return error(HttpStatus.BAD_REQUEST, "Ambos PIN deben tener exactamente 4 dígitos.");
        }

        Usuario usuario = usuarios.bloquearPorId(actual.getIdUsuario()).orElseThrow();
        if (!usuario.estaActivo() || usuario.getVersionSesion() != actual.getVersionSesion()) {
            return error(HttpStatus.UNAUTHORIZED, "Vuelve a iniciar sesión.");
        }
        LocalDateTime ahora = LocalDateTime.now();
        if (usuario.estaBloqueado(ahora)) {
            return error(HttpStatus.TOO_MANY_REQUESTS, "Vuelve a intentar en 5 minutos.");
        }
        if (!PIN.matches(datos.pinActual(), usuario.getPinHash())) {
            usuario.registrarFallo(ahora);
            return error(HttpStatus.BAD_REQUEST, "El PIN actual es incorrecto.");
        }

        usuario.cambiarPin(PIN.encode(datos.nuevoPin()));
        historial.registrarComo(usuario, "PIN", "Usuario", usuario.getIdUsuario(), "El usuario cambió su propio PIN.");
        solicitud.getSession().setAttribute(SESION, new Sesion(usuario));
        return ResponseEntity.noContent().build();
    }

    static boolean pinValido(String pin) {
        return pin != null && pin.matches("[0-9]{4}");
    }

    private ResponseEntity<Map<String, String>> error(HttpStatus estado, String mensaje) {
        return ResponseEntity.status(estado).body(Map.of("error", mensaje));
    }
}
