package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.Categoria;
import com.ica.minimarket.modelo.DetalleVenta;
import com.ica.minimarket.modelo.Producto;
import com.ica.minimarket.modelo.Rol;
import com.ica.minimarket.modelo.Usuario;
import com.ica.minimarket.modelo.Venta;
import com.ica.minimarket.repositorio.CategoriaRepository;
import com.ica.minimarket.repositorio.DetalleVentaRepository;
import com.ica.minimarket.repositorio.ProductoRepository;
import com.ica.minimarket.repositorio.RolRepository;
import com.ica.minimarket.repositorio.UsuarioRepository;
import com.ica.minimarket.repositorio.VentaRepository;
import com.ica.minimarket.servicio.InventarioPrologService;
import com.ica.minimarket.servicio.InventarioPrologService.LineaVenta;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api")
public class AppController {

    private static final BigDecimal IMPORTE_MAXIMO = new BigDecimal("99999999.99");

    @Autowired
    private UsuarioRepository usuarioRepo;

    @Autowired
    private RolRepository rolRepo;

    @Autowired
    private ProductoRepository productoRepo;

    @Autowired
    private CategoriaRepository categoriaRepo;

    @Autowired
    private VentaRepository ventaRepo;

    @Autowired
    private DetalleVentaRepository detalleVentaRepo;

    @Autowired
    private com.ica.minimarket.servicio.HistorialService historial;

    @Autowired
    private InventarioPrologService inventario;

    @GetMapping("/productos")
    public List<Producto> listarProductos() {
        return productoRepo.findAllByOrderByIdProductoDesc();
    }

    @PostMapping("/productos")
    @Transactional
    public ResponseEntity<?> registrarProducto(@RequestBody Producto producto) {
        producto.setIdProducto(null);
        validarProducto(producto);
        actualizarEstadoPorStock(producto);
        Producto guardado = productoRepo.save(producto);
        historial.registrar("CREAR", "Producto", guardado.getIdProducto(), historial.resumen(guardado));
        historial.movimiento(guardado, 0, "ENTRADA", "Stock inicial al crear el producto");
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("success", true, "producto", guardado));
    }

    @PutMapping("/productos/{id}")
    @Transactional
    public ResponseEntity<?> actualizarProducto(@PathVariable Integer id, @RequestBody Producto datos) {
        Optional<Producto> opt = productoRepo.bloquearProductos(List.of(id)).stream().findFirst();
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        validarProducto(datos);
        Producto p = opt.get();
        String antes = historial.resumen(p);
        int stockAnterior = p.getStock();
        p.setReferencia(datos.getReferencia());
        p.setNombreProducto(datos.getNombreProducto());
        p.setPrecio(datos.getPrecio());
        p.setStock(datos.getStock());
        p.setIdCategoria(datos.getIdCategoria());
        if (datos.getUrlImagen() != null && !datos.getUrlImagen().isBlank()) {
            p.setUrlImagen(datos.getUrlImagen());
        }
        actualizarEstadoPorStock(p);

        historial.registrar("EDITAR", "Producto", id, "Antes: " + antes + ". Ahora: " + historial.resumen(p));
        historial.movimiento(p, stockAnterior, "AJUSTE", "Stock modificado desde Productos");
        return ResponseEntity.ok(Map.of("success", true, "producto", productoRepo.save(p)));
    }

    @DeleteMapping("/productos/{id}")
    @Transactional
    public ResponseEntity<?> eliminarProducto(@PathVariable Integer id) {
        Producto eliminado = productoRepo.bloquearProductos(List.of(id)).stream().findFirst().orElse(null);
        if (eliminado == null) return ResponseEntity.notFound().build();
        if (detalleVentaRepo.existsByIdProducto(id)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "El producto figura en una venta y debe conservarse en el historial."));
        }
        historial.registrar("ELIMINAR", "Producto", id, historial.resumen(eliminado));
        int anterior = eliminado.getStock();
        eliminado.setStock(0);
        historial.movimiento(eliminado, anterior, "SALIDA", "Retiro del catálogo por eliminación del producto");
        productoRepo.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true, "id", id));
    }

    @GetMapping("/categorias")
    public List<Categoria> listarCategorias() {
        return categoriaRepo.findAll();
    }

    @GetMapping("/cajeros")
    public List<Map<String, Object>> listarCajeros() {
        List<Usuario> usuarios = usuarioRepo.findByRolNombreOrderByIdUsuario("CAJERO");
        List<Map<String, Object>> lista = new ArrayList<>();

        for (Usuario u : usuarios) {
            lista.add(Map.of(
                    "idUsuario", u.getIdUsuario(),
                    "nombreCompleto", u.getNombreCompleto(),
                    "usuarioLogin", u.getUsuarioLogin(),
                    "estado", u.estaActivo() ? "Activo" : "Inactivo"));
        }
        return lista;
    }

    @PostMapping("/cajeros")
    @Transactional
    public ResponseEntity<?> crearCajero(@RequestBody Map<String, String> payload) {
        String nombre = payload.get("nombreCompleto");
        String usuarioLogin = payload.get("usuarioLogin");
        String pin = payload.get("codigoPin");

        if (nombre == null || nombre.isBlank() || nombre.trim().length() > 120
                || usuarioLogin == null || !usuarioLogin.trim().matches("[A-Za-z0-9._-]{1,50}")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Ingresa un nombre y un usuario válido (letras, números, punto, guion o guion bajo)."));
        }
        if (!AccesoController.pinValido(pin)) {
            return ResponseEntity.badRequest().body(Map.of("error", "El PIN debe tener exactamente 4 dígitos."));
        }
        if (usuarioRepo.findByUsuarioLogin(usuarioLogin.trim()).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "El nombre de usuario ya está en uso."));
        }

        Rol rolCajero = rolRepo.findByNombre("CAJERO").orElseThrow();

        Usuario nuevo = new Usuario();
        nuevo.setNombreCompleto(nombre.trim());
        nuevo.setUsuarioLogin(usuarioLogin.trim());
        nuevo.cambiarPin(AccesoController.PIN.encode(pin));
        nuevo.setRol(rolCajero);
        nuevo.setEstado("Activo");
        nuevo.setFechaCreacion(LocalDateTime.now());

        Usuario guardado = usuarioRepo.save(nuevo);
        historial.registrar("CREAR", "Usuario", guardado.getIdUsuario(), "Alta de cajero: " + guardado.getNombreCompleto());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("success", true, "idUsuario", guardado.getIdUsuario()));
    }

    @PutMapping("/cajeros/{id}/estado")
    @Transactional
    public ResponseEntity<?> alternarEstadoCajero(@PathVariable Integer id) {
        Usuario cajero = buscarCajero(id);
        cajero.setEstado(cajero.estaActivo() ? "Inactivo" : "Activo");
        cajero.invalidarSesiones();
        historial.registrar("ESTADO", "Usuario", id, cajero.getNombreCompleto() + ": " + cajero.getEstado());
        return ResponseEntity.ok(Map.of("success", true, "estado", cajero.getEstado()));
    }

    @PutMapping("/cajeros/{id}/pin")
    @Transactional
    public ResponseEntity<?> cambiarPinCajero(@PathVariable Integer id, @RequestBody Map<String, String> body) {
        String nuevoPin = body.get("codigoPin");
        if (!AccesoController.pinValido(nuevoPin)) {
            return ResponseEntity.badRequest().body(Map.of("error", "El PIN debe tener exactamente 4 dígitos."));
        }
        buscarCajero(id).cambiarPin(AccesoController.PIN.encode(nuevoPin));
        historial.registrar("PIN", "Usuario", id, "El administrador restableció el PIN del cajero.");
        return ResponseEntity.ok(Map.of("success", true));
    }

    private Usuario buscarCajero(Integer id) {
        return usuarioRepo.bloquearPorId(id)
                .filter(u -> "CAJERO".equals(u.getRol().getNombre()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    record ItemVenta(Integer idProducto, Integer cantidad) {}
    record Pedido(String clienteNombre, String clienteDocumento, String tipoComprobante,
                  String metodoPago, List<ItemVenta> items) {}

    @PostMapping({"/ventas", "/cajero/venta"})
    @Transactional
    public ResponseEntity<?> registrarVenta(@RequestBody Pedido pedido, @RequestAttribute("usuario") Usuario usuario) {
        if (pedido.items() == null || pedido.items().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Agrega al menos un producto."));
        }

        String tipo = pedido.tipoComprobante();
        String metodo = pedido.metodoPago();
        String nombre = Objects.toString(pedido.clienteNombre(), "").trim();
        String documento = Objects.toString(pedido.clienteDocumento(), "").trim();
        if ((!"Boleta simple".equals(tipo) && !"Boleta con DNI".equals(tipo))
                || (!"Efectivo".equals(metodo) && !"Yape".equals(metodo))
                || nombre.length() > 150
                || ("Boleta con DNI".equals(tipo) && (nombre.isEmpty() || !documento.matches("[0-9]{8}")))) {
            return ResponseEntity.badRequest().body(Map.of("error", "Revisa los datos del comprobante y el pago."));
        }

        // El orden por ID evita que dos cobros bloqueen productos en distinto orden.
        Map<Integer, Integer> cantidades = new TreeMap<>();
        for (ItemVenta item : pedido.items()) {
            if (item == null || item.idProducto() == null || item.cantidad() == null || item.cantidad() <= 0
                    || cantidades.putIfAbsent(item.idProducto(), item.cantidad()) != null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Revisa las cantidades de los productos."));
            }
        }

        List<Producto> productos = productoRepo.bloquearProductos(cantidades.keySet());
        if (productos.size() != cantidades.size()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Un producto ya no está disponible."));
        }
        List<Optional<String>> estadosRestantes = inventario.evaluarVenta(productos.stream()
                .map(producto -> new LineaVenta(producto.getStock(), cantidades.get(producto.getIdProducto())))
                .toList());
        BigDecimal total = BigDecimal.ZERO;
        for (int i = 0; i < productos.size(); i++) {
            Producto producto = productos.get(i);
            int cantidad = cantidades.get(producto.getIdProducto());
            if (estadosRestantes.get(i).isEmpty()) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(Map.of("error", "Stock insuficiente para " + producto.getNombreProducto() + "."));
            }
            total = total.add(producto.getPrecio().multiply(BigDecimal.valueOf(cantidad)));
        }
        if (total.compareTo(IMPORTE_MAXIMO) > 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "El importe supera el máximo permitido."));
        }

        Venta venta = new Venta();
        venta.setNumeroCorrelativo(ventaRepo.siguienteCorrelativo());
        venta.setIdUsuario(usuario.getIdUsuario());
        venta.setClienteNombre(nombre.isEmpty() ? "CLIENTE GENERAL" : nombre);
        venta.setClienteDocumento("Boleta con DNI".equals(tipo) ? documento : "");
        venta.setTipoComprobante(tipo);
        venta.setMetodoPago(metodo);
        venta.setMontoEfectivo("Efectivo".equals(metodo) ? total : BigDecimal.ZERO);
        venta.setMontoDigital("Yape".equals(metodo) ? total : BigDecimal.ZERO);
        venta.setTotal(total);
        ventaRepo.save(venta);

        List<Map<String, Object>> items = new ArrayList<>();
        for (int i = 0; i < productos.size(); i++) {
            Producto producto = productos.get(i);
            int cantidad = cantidades.get(producto.getIdProducto());
            DetalleVenta detalle = new DetalleVenta();
            detalle.setIdVenta(venta.getIdVenta());
            detalle.setIdProducto(producto.getIdProducto());
            detalle.setNombreProducto(producto.getNombreProducto());
            detalle.setCantidad(cantidad);
            detalle.setPrecioUnitario(producto.getPrecio());
            detalle.setSubtotal(producto.getPrecio().multiply(BigDecimal.valueOf(cantidad)));
            detalleVentaRepo.save(detalle);
            int stockAnterior = producto.getStock();
            producto.setStock(stockAnterior - cantidad);
            historial.movimiento(producto, stockAnterior, "VENTA", "Venta B001-" + String.format("%06d", venta.getNumeroCorrelativo()));
            producto.setEstado(estadosRestantes.get(i).orElseThrow());
            items.add(Map.of("cantidad", cantidad, "nombreProducto", detalle.getNombreProducto(),
                    "precioUnitario", detalle.getPrecioUnitario()));
        }

        historial.registrar("VENDER", "Venta", venta.getIdVenta(), "Comprobante B001-" + String.format("%06d", venta.getNumeroCorrelativo()) + "; total S/ " + total + "; pago " + metodo);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true, "idVenta", venta.getIdVenta(), "total", total, "items", items,
                "numeroComprobante", String.format("B001-%06d", venta.getNumeroCorrelativo())));
    }

    @GetMapping("/boletas")
    public List<Map<String, Object>> listarBoletas() {
        List<Venta> ventas = ventaRepo.findAllByOrderByIdVentaDesc();
        List<Map<String, Object>> lista = new ArrayList<>();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss");

        for (Venta v : ventas) {
            Map<String, Object> map = new HashMap<>();
            map.put("idVenta", v.getIdVenta());
            int correlativo = v.getNumeroCorrelativo() != null ? v.getNumeroCorrelativo() : v.getIdVenta();
            map.put("numeroComprobante", String.format("B001-%06d", correlativo));
            map.put("idUsuario", v.getIdUsuario());

            String nombreCajero = "Cajero #" + v.getIdUsuario();
            Optional<Usuario> userOpt = usuarioRepo.findById(v.getIdUsuario());
            if (userOpt.isPresent()) nombreCajero = userOpt.get().getNombreCompleto();

            map.put("nombreCajero", nombreCajero);
            map.put("clienteNombre", v.getClienteNombre());
            map.put("clienteDocumento", v.getClienteDocumento() != null ? v.getClienteDocumento() : "");
            map.put("tipoComprobante", v.getTipoComprobante());
            map.put("metodoPago", v.getMetodoPago());
            map.put("estado", v.getEstado());
            map.put("total", v.getTotal());
            map.put("fechaVenta", v.getFechaVenta() != null ? v.getFechaVenta().format(formatter) : "");
            map.put("detalles", detalleVentaRepo.findByIdVenta(v.getIdVenta()));
            lista.add(map);
        }
        return lista;
    }

    @PutMapping("/ventas/{id}")
    @Transactional
    public ResponseEntity<?> corregirVenta(@PathVariable Integer id, @RequestBody Map<String, String> body) {
        Optional<Venta> opt = ventaRepo.bloquearPorId(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        Venta v = opt.get();
        String nombre = Objects.toString(body.getOrDefault("clienteNombre", v.getClienteNombre()), "").trim();
        String documento = Objects.toString(body.getOrDefault("clienteDocumento", v.getClienteDocumento()), "").trim();
        String tipo = body.getOrDefault("tipoComprobante", v.getTipoComprobante());
        String pago = body.getOrDefault("metodoPago", v.getMetodoPago());
        if (nombre.length() > 150
                || (!"Boleta simple".equals(tipo) && !"Boleta con DNI".equals(tipo))
                || ("Boleta con DNI".equals(tipo) && (nombre.isEmpty() || !documento.matches("[0-9]{8}")))
                || (!"Efectivo".equals(pago) && !"Yape".equals(pago))) {
            return ResponseEntity.badRequest().body(Map.of("error", "Revisa los datos del comprobante y el pago."));
        }
        String antes = "Cliente: " + v.getClienteNombre() + "; documento: " + v.getClienteDocumento()
                + "; comprobante: " + v.getTipoComprobante() + "; pago: " + v.getMetodoPago();
        v.setClienteNombre(nombre.isEmpty() ? "CLIENTE GENERAL" : nombre);
        v.setClienteDocumento("Boleta con DNI".equals(tipo) ? documento : "");
        v.setTipoComprobante(tipo);
        v.setMetodoPago(pago);
        v.setMontoEfectivo("Efectivo".equals(pago) ? v.getTotal() : BigDecimal.ZERO);
        v.setMontoDigital("Yape".equals(pago) ? v.getTotal() : BigDecimal.ZERO);

        historial.registrar("CORREGIR", "Venta", id, "Corrección de datos del comprobante. Antes: " + antes + ". Ahora: cliente: " + v.getClienteNombre() + "; documento: " + v.getClienteDocumento() + "; comprobante: " + tipo + "; pago: " + pago);
        return ResponseEntity.ok(Map.of("success", true, "venta", ventaRepo.save(v)));
    }

    @DeleteMapping("/ventas/{id}")
    @Transactional
    public ResponseEntity<?> eliminarVenta(@PathVariable Integer id) {
        Optional<Venta> venta = ventaRepo.bloquearPorId(id);
        if (venta.isEmpty()) return ResponseEntity.notFound().build();
        boolean afectaInventario = !"Simulada".equals(venta.get().getEstado());

        List<DetalleVenta> detalles = detalleVentaRepo.findByIdVenta(id);
        Map<Integer, Integer> cantidades = new TreeMap<>();
        for (DetalleVenta detalle : detalles) {
            cantidades.merge(detalle.getIdProducto(), detalle.getCantidad(), Integer::sum);
        }
        if (afectaInventario && !cantidades.isEmpty()) {
            for (Producto producto : productoRepo.bloquearProductos(cantidades.keySet())) {
                int anterior = Objects.requireNonNullElse(producto.getStock(), 0);
                long nuevo = (long) anterior + cantidades.get(producto.getIdProducto());
                if (nuevo > Integer.MAX_VALUE) throw new ResponseStatusException(HttpStatus.CONFLICT, "La devolución supera el stock máximo permitido.");
                producto.setStock((int) nuevo);
                historial.movimiento(producto, anterior, "DEVOLUCION", "Devolución por eliminación de venta #" + id);
                actualizarEstadoPorStock(producto);
            }
        }
        detalleVentaRepo.deleteAll(detalles);
        ventaRepo.deleteById(id);
        historial.registrar("ELIMINAR", "Venta", id, afectaInventario
                ? "Venta eliminada. Las existencias se devolvieron al inventario."
                : "Venta simulada eliminada. No se modificó el inventario.");
        return ResponseEntity.ok(Map.of("success", true));
    }

    @GetMapping("/ventas/dashboard")
    public Map<String, Object> obtenerDashboardVentas() {
        Map<String, Object> respuesta = new HashMap<>();
        respuesta.put("ventas", ventaRepo.findAllByOrderByIdVentaDesc());
        respuesta.put("detalles", detalleVentaRepo.findAll());
        respuesta.put("productos", productoRepo.findAll());
        respuesta.put("categorias", categoriaRepo.findAll());
        return respuesta;
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> conflictoDatos() {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", "La referencia ya existe o el registro está vinculado a otros datos."));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> errorSolicitud(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode())
                .body(Map.of("error", Objects.toString(error.getReason(), "No se encontró el registro.")));
    }

    private void validarProducto(Producto producto) {
        String referencia = Objects.toString(producto.getReferencia(), "").trim();
        String nombre = Objects.toString(producto.getNombreProducto(), "").trim();
        BigDecimal precio = producto.getPrecio();
        Integer stock = producto.getStock();
        if (referencia.isEmpty() || referencia.length() > 30 || nombre.isEmpty() || nombre.length() > 150
                || precio == null || precio.signum() < 0 || precio.compareTo(IMPORTE_MAXIMO) > 0
                || precio.stripTrailingZeros().scale() > 2 || (stock != null && stock < 0)
                || producto.getIdCategoria() == null || !categoriaRepo.existsById(producto.getIdCategoria())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa el nombre, la referencia, la categoría, el precio y el stock.");
        }
        producto.setReferencia(referencia);
        producto.setNombreProducto(nombre);
        if (stock == null) producto.setStock(0);
    }

    private void actualizarEstadoPorStock(Producto p) {
        p.setEstado(inventario.estadoPara(p.getStock()));
    }
}
