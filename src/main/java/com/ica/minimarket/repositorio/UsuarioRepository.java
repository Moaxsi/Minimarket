package com.ica.minimarket.repositorio;

import com.ica.minimarket.modelo.Usuario;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Integer> {

    List<Usuario> findByEstadoOrderByIdUsuario(String estado);

    List<Usuario> findByRolNombreOrderByIdUsuario(String nombreRol);

    Optional<Usuario> findByUsuarioLogin(String usuarioLogin);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM Usuario u WHERE u.idUsuario = :id")
    Optional<Usuario> bloquearPorId(@Param("id") Integer id);
}
