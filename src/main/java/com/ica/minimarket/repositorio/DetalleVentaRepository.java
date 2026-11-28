package com.ica.minimarket.repositorio;

import com.ica.minimarket.modelo.DetalleVenta;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DetalleVentaRepository extends JpaRepository<DetalleVenta, Integer> {
    List<DetalleVenta> findByIdVenta(Integer idVenta);
    boolean existsByIdProducto(Integer idProducto);
}