package com.ica.minimarket.servicio;

import com.ica.minimarket.modelo.*;
import com.ica.minimarket.repositorio.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Objects;

@Service
@Transactional
public class HistorialService {
    private final RegistroAuditoriaRepository auditoria;
    private final MovimientoInventarioRepository movimientos;
    private final HttpServletRequest solicitud;

    public HistorialService(RegistroAuditoriaRepository auditoria, MovimientoInventarioRepository movimientos,
                            HttpServletRequest solicitud) {
        this.auditoria = auditoria;
        this.movimientos = movimientos;
        this.solicitud = solicitud;
    }

    public void registrar(String accion, String entidad, Integer id, String detalle) {
        registrarComo((Usuario) solicitud.getAttribute("usuario"), accion, entidad, id, detalle);
    }

    public void registrarComo(Usuario usuario, String accion, String entidad, Integer id, String detalle) {
        RegistroAuditoria r = new RegistroAuditoria();
        r.setFecha(LocalDateTime.now(ZoneId.of("America/Lima")));
        r.setIdUsuario(usuario == null ? null : usuario.getIdUsuario());
        r.setUsuario(usuario == null ? "Sistema" : usuario.getNombreCompleto());
        r.setAccion(accion); r.setEntidad(entidad); r.setIdEntidad(id); r.setDetalle(detalle);
        auditoria.save(r);
    }

    public void movimiento(Producto producto, int anterior, String tipo, String motivo) {
        int nuevo = Objects.requireNonNullElse(producto.getStock(), 0);
        if (nuevo == anterior) return;
        Usuario usuario = (Usuario) solicitud.getAttribute("usuario");
        MovimientoInventario m = new MovimientoInventario();
        m.setFecha(LocalDateTime.now(ZoneId.of("America/Lima")));
        m.setIdUsuario(usuario == null ? null : usuario.getIdUsuario());
        m.setUsuario(usuario == null ? "Sistema" : usuario.getNombreCompleto());
        m.setIdProducto(producto.getIdProducto()); m.setProducto(producto.getNombreProducto());
        m.setReferencia(producto.getReferencia()); m.setTipo(tipo); m.setCantidad(nuevo - anterior);
        m.setStockAnterior(anterior); m.setStockNuevo(nuevo); m.setMotivo(motivo);
        movimientos.save(m);
    }

    public String resumen(Producto p) {
        return p.getNombreProducto() + " [" + p.getReferencia() + "]; precio S/ " + p.getPrecio()
                + "; stock " + p.getStock() + "; categoría " + p.getIdCategoria();
    }
}
