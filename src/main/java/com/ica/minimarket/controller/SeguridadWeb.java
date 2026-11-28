package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.Usuario;
import com.ica.minimarket.repositorio.UsuarioRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.PathContainer;
import org.springframework.web.util.ServletRequestPathUtils;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.io.IOException;
import java.util.Set;

@Configuration
public class SeguridadWeb implements WebMvcConfigurer, HandlerInterceptor {

    private static final Set<String> PAGINAS_ADMIN = Set.of(
            "/productos.html", "/ventas.html", "/boletas.html", "/cajeros.html", "/auditoria.html", "/movimientos.html", "/permisos.html");
    private final UsuarioRepository usuarios;

    public SeguridadWeb(UsuarioRepository usuarios) {
        this.usuarios = usuarios;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registro) {
        registro.addInterceptor(this).addPathPatterns(
                "/", "/index.html", "/api/**", "/productos.html", "/ventas.html", "/boletas.html", "/cajeros.html", "/auditoria.html", "/movimientos.html", "/permisos.html", "/register.html", "/caja.html");
    }

    @Override
    public boolean preHandle(HttpServletRequest solicitud, HttpServletResponse respuesta, Object handler) throws IOException {
        StringBuilder rutaNormalizada = new StringBuilder();
        for (PathContainer.Element elemento : ServletRequestPathUtils.getParsedRequestPath(solicitud)
                .pathWithinApplication().elements()) {
            rutaNormalizada.append(elemento instanceof PathContainer.PathSegment segmento
                    ? segmento.valueToMatch() : elemento.value());
        }
        String ruta = rutaNormalizada.toString();
        String metodo = solicitud.getMethod();
        boolean api = ruta.startsWith("/api/");
        respuesta.setHeader("Cache-Control", "no-store");
        respuesta.setHeader("X-Content-Type-Options", "nosniff");
        respuesta.setHeader("X-Frame-Options", "DENY");

        // Las peticiones de otro sitio no pueden enviar esta cabecera sin permiso CORS.
        if (api && !Set.of("GET", "HEAD", "OPTIONS").contains(metodo)
                && !"1".equals(solicitud.getHeader("X-Minimarket"))) {
            return denegar(respuesta, 403, "Solicitud no permitida.");
        }
        if (("GET".equals(metodo) && "/api/usuarios-acceso".equals(ruta))
                || ("POST".equals(metodo) && Set.of("/api/login", "/api/logout").contains(ruta))) {
            return true;
        }

        HttpSession sesion = solicitud.getSession(false);
        Usuario usuario = null;
        if (sesion != null && sesion.getAttribute(AccesoController.SESION) instanceof AccesoController.Sesion acceso) {
            usuario = usuarios.findById(acceso.idUsuario()).orElse(null);
            if (usuario == null || !usuario.estaActivo() || usuario.getVersionSesion() != acceso.version()) {
                sesion.invalidate();
                usuario = null;
            }
        }

        if (usuario == null) {
            if (api) return denegar(respuesta, 401, "Inicia sesión para continuar.");
            respuesta.sendRedirect("login.html");
            return false;
        }

        boolean administrador = usuario.esAdministrador();
        boolean soloDueno = ruta.equals("/api/permisos") || ruta.startsWith("/api/permisos/")
                || ruta.equals("/api/cuentas") || ruta.startsWith("/api/cuentas/")
                || ("POST".equals(metodo) && "/api/cajeros".equals(ruta));
        if (api && soloDueno && !usuario.esDueno()) {
            return denegar(respuesta, 403, "Solo el dueño puede gestionar cuentas, roles y permisos.");
        }
        if (!api && Set.of("/permisos.html", "/register.html").contains(ruta) && !usuario.esDueno()) {
            respuesta.sendRedirect("index.html");
            return false;
        }
        if (!api && PAGINAS_ADMIN.contains(ruta) && !administrador) {
            respuesta.sendRedirect("caja.html");
            return false;
        }
        if (api && !administrador && !permiteCaja(metodo, ruta)) {
            return denegar(respuesta, 403, "Esta operación requiere permisos de administrador.");
        }

        if (!administrador && "POST".equals(metodo) && Set.of("/api/ventas", "/api/cajero/venta").contains(ruta) && !usuario.isPuedeVender()) {
            return denegar(respuesta, 403, "El administrador ha deshabilitado tu permiso para registrar ventas.");
        }
        if (!administrador && "PUT".equals(metodo) && "/api/perfil/pin".equals(ruta) && !usuario.isPuedeCambiarPin()) {
            return denegar(respuesta, 403, "Solicita al administrador el cambio de tu PIN.");
        }
        solicitud.setAttribute("usuario", usuario);
        return true;
    }

    private boolean permiteCaja(String metodo, String ruta) {
        return switch (metodo) {
            case "GET", "HEAD" -> Set.of("/api/sesion", "/api/productos", "/api/categorias",
                    "/api/cajero/productos", "/api/cajero/categorias").contains(ruta);
            case "POST" -> Set.of("/api/ventas", "/api/cajero/venta").contains(ruta);
            case "PUT" -> "/api/perfil/pin".equals(ruta);
            default -> false;
        };
    }

    private boolean denegar(HttpServletResponse respuesta, int estado, String mensaje) throws IOException {
        respuesta.setStatus(estado);
        respuesta.setContentType("application/json;charset=UTF-8");
        respuesta.getWriter().write("{\"error\":\"" + mensaje + "\"}");
        return false;
    }
}
