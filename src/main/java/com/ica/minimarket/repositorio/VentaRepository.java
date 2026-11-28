package com.ica.minimarket.repositorio;

import com.ica.minimarket.modelo.Venta;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface VentaRepository extends JpaRepository<Venta, Integer> {
    List<Venta> findAllByOrderByIdVentaDesc();

    @Query(value = "SELECT nextval('ventas_numero_correlativo_seq')", nativeQuery = true)
    int siguienteCorrelativo();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT v FROM Venta v WHERE v.idVenta = :id")
    java.util.Optional<Venta> bloquearPorId(@Param("id") Integer id);
}
