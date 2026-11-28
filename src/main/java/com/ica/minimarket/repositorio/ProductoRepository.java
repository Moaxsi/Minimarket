package com.ica.minimarket.repositorio;

import com.ica.minimarket.modelo.Producto;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface ProductoRepository extends JpaRepository<Producto, Integer> {
    List<Producto> findByIdCategoriaOrderByIdProductoDesc(Integer idCategoria);
    List<Producto> findAllByOrderByIdProductoDesc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Producto p WHERE p.idProducto IN :ids ORDER BY p.idProducto")
    List<Producto> bloquearProductos(@Param("ids") java.util.Collection<Integer> ids);
}

