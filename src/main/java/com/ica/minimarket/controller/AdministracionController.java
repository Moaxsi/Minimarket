package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.*;
import com.ica.minimarket.repositorio.*;
import com.ica.minimarket.servicio.HistorialService;
import com.ica.minimarket.servicio.InventarioPrologService;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class AdministracionController {
    private final RegistroAuditoriaRepository auditoria;
    private final MovimientoInventarioRepository movimientos;
    private final ProductoRepository productos;
    private final UsuarioRepository usuarios;
    private final HistorialService historial;
    private final InventarioPrologService inventario;

    public AdministracionController(RegistroAuditoriaRepository auditoria, MovimientoInventarioRepository movimientos,
                                    ProductoRepository productos, UsuarioRepository usuarios, HistorialService historial,
                                    InventarioPrologService inventario) {
        this.auditoria = auditoria; this.movimientos = movimientos; this.productos = productos;
        this.usuarios = usuarios; this.historial = historial;
        this.inventario = inventario;
    }

    private <T> Specification<T> filtro(String q, String tipo, String campoTipo, LocalDate desde, LocalDate hasta,
                                        String... campos) {
        if (desde != null && hasta != null && desde.isAfter(hasta)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fecha inicial debe ser anterior a la final.");
        }
        return (root, query, cb) -> {
            var condiciones = new ArrayList<jakarta.persistence.criteria.Predicate>();
            if (q != null && !q.isBlank()) {
                String texto = "%" + q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                condiciones.add(cb.or(Arrays.stream(campos).map(c -> cb.like(cb.lower(root.get(c)), texto, '\\'))
                        .toArray(jakarta.persistence.criteria.Predicate[]::new)));
            }
            if (tipo != null && !tipo.isBlank()) condiciones.add(cb.equal(root.get(campoTipo), tipo));
            if (desde != null) condiciones.add(cb.greaterThanOrEqualTo(root.get("fecha"), desde.atStartOfDay()));
            if (hasta != null) condiciones.add(cb.lessThan(root.get("fecha"), hasta.plusDays(1).atStartOfDay()));
            return cb.and(condiciones.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }

    private Pageable pagina(int pagina) {
        return PageRequest.of(Math.max(0, pagina), 20, Sort.by(Sort.Direction.DESC, "id"));
    }

    @GetMapping("/auditoria")
    public Page<RegistroAuditoria> auditoria(@RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="") String tipo, @RequestParam(required=false) LocalDate desde,
            @RequestParam(required=false) LocalDate hasta, @RequestParam(defaultValue="0") int pagina) {
        return auditoria.findAll(filtro(q, tipo, "entidad", desde, hasta, "usuario", "detalle", "accion"), pagina(pagina));
    }

    @GetMapping("/movimientos")
    public Page<MovimientoInventario> movimientos(@RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="") String tipo, @RequestParam(required=false) LocalDate desde,
            @RequestParam(required=false) LocalDate hasta, @RequestParam(defaultValue="0") int pagina) {
        return movimientos.findAll(filtro(q, tipo, "tipo", desde, hasta, "producto", "referencia", "usuario", "motivo"), pagina(pagina));
    }

    public record NuevoMovimiento(Integer idProducto, String tipo, Integer cantidad, String motivo) {}

    @PostMapping("/movimientos")
    @Transactional
    public Map<String, Object> registrarMovimiento(@RequestBody NuevoMovimiento datos) {
        if (datos.idProducto() == null || datos.tipo() == null || !Set.of("ENTRADA", "SALIDA", "AJUSTE").contains(datos.tipo())
                || datos.cantidad() == null || datos.cantidad() < 0 || (!"AJUSTE".equals(datos.tipo()) && datos.cantidad() == 0)
                || datos.motivo() == null || datos.motivo().trim().length() < 5 || datos.motivo().trim().length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Elige un producto, una cantidad válida y un motivo de 5 a 500 caracteres.");
        }
        Producto p = productos.bloquearProductos(List.of(datos.idProducto())).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El producto ya no existe."));
        int anterior = Objects.requireNonNullElse(p.getStock(), 0);
        long nuevo = switch (datos.tipo()) {
            case "ENTRADA" -> (long) anterior + datos.cantidad();
            case "SALIDA" -> (long) anterior - datos.cantidad();
            default -> datos.cantidad();
        };
        if (nuevo < 0 || nuevo > Integer.MAX_VALUE) throw new ResponseStatusException(HttpStatus.CONFLICT, "La cantidad supera el stock disponible o el máximo permitido.");
        if (nuevo == anterior) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El ajuste debe cambiar las existencias actuales.");
        String estado = inventario.estadoPara((int) nuevo);
        p.setStock((int) nuevo);
        p.setEstado(estado);
        historial.movimiento(p, anterior, datos.tipo(), datos.motivo().trim());
        historial.registrar("MOVIMIENTO", "Inventario", p.getIdProducto(), p.getNombreProducto() + ": " + anterior + " → " + nuevo + ". " + datos.motivo().trim());
        return Map.of("success", true, "stock", nuevo);
    }

    public record Permisos(Integer idUsuario, String nombre, String rol, String estado, boolean puedeVender, boolean puedeCambiarPin) {
        Permisos(Usuario u) { this(u.getIdUsuario(), u.getNombreCompleto(), u.getRol().getNombre(), u.getEstado(),
                u.esAdministrador() || u.isPuedeVender(),
                u.esAdministrador() || u.isPuedeCambiarPin()); }
    }
    public record CambioPermisos(Boolean puedeVender, Boolean puedeCambiarPin) {}

    @GetMapping("/permisos")
    public List<Permisos> permisos() { return usuarios.findAll().stream().map(Permisos::new).toList(); }

    @PutMapping("/permisos/{id}")
    @Transactional
    public Permisos guardarPermisos(@PathVariable Integer id, @RequestBody CambioPermisos datos) {
        if (datos.puedeVender() == null || datos.puedeCambiarPin() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica ambos permisos.");
        Usuario u = usuarios.bloquearPorId(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La cuenta ya no existe."));
        if (!"CAJERO".equals(u.getRol().getNombre())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Los permisos del administrador son fijos.");
        String anterior = "Ventas: " + u.isPuedeVender() + "; cambio de PIN: " + u.isPuedeCambiarPin();
        if (u.isPuedeVender() != datos.puedeVender() || u.isPuedeCambiarPin() != datos.puedeCambiarPin()) {
            u.setPuedeVender(datos.puedeVender()); u.setPuedeCambiarPin(datos.puedeCambiarPin());
            historial.registrar("PERMISOS", "Usuario", id, u.getNombreCompleto() + ". Antes: " + anterior + ". Ahora: ventas: " + u.isPuedeVender() + "; cambio de PIN: " + u.isPuedeCambiarPin());
        }
        return new Permisos(u);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public org.springframework.http.ResponseEntity<?> error(ResponseStatusException e) {
        return org.springframework.http.ResponseEntity.status(e.getStatusCode()).body(Map.of("error", Objects.toString(e.getReason(), "Solicitud no válida.")));
    }
}
