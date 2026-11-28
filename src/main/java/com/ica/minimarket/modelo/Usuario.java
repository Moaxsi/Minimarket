package com.ica.minimarket.modelo;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "usuarios")
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_usuario")
    private Integer idUsuario;

    @Column(name = "nombre_completo", nullable = false, length = 120)
    private String nombreCompleto;

    @Column(name = "usuario_login", nullable = false, unique = true, length = 50)
    private String usuarioLogin;

    @Column(name = "pin_hash", nullable = false, length = 60)
    private String pinHash;

    @Column(name = "intentos_fallidos", nullable = false)
    private int intentosFallidos;

    @Column(name = "bloqueado_hasta")
    private LocalDateTime bloqueadoHasta;

    @Column(name = "version_sesion", nullable = false)
    private long versionSesion;

    @Column(nullable = false)
    private boolean puedeVender = true;

    @Column(nullable = false)
    private boolean puedeCambiarPin = true;

    public boolean isPuedeVender() { return puedeVender; }
    public void setPuedeVender(boolean valor) { puedeVender = valor; }
    public boolean isPuedeCambiarPin() { return puedeCambiarPin; }
    public void setPuedeCambiarPin(boolean valor) { puedeCambiarPin = valor; }

    @ManyToOne
    @JoinColumn(name = "id_rol", nullable = false)
    private Rol rol;

    @Column(name = "estado", length = 20)
    private String estado = "Activo";

    @Column(name = "fecha_creacion")
    private LocalDateTime fechaCreacion;

    @PrePersist
    public void prePersist() {
        if (this.fechaCreacion == null) {
            this.fechaCreacion = LocalDateTime.now();
        }
        if (this.estado == null) {
            this.estado = "Activo";
        }
    }

    public Usuario() {}

    public boolean esDueno() { return rol != null && "DUENO".equals(rol.getNombre()); }
    public boolean esAdministrador() { return esDueno() || (rol != null && "ADMIN".equals(rol.getNombre())); }

    public Integer getIdUsuario() {
        return idUsuario;
    }

    public void setIdUsuario(Integer idUsuario) {
        this.idUsuario = idUsuario;
    }

    public String getNombreCompleto() {
        return nombreCompleto;
    }

    public void setNombreCompleto(String nombreCompleto) {
        this.nombreCompleto = nombreCompleto;
    }

    public String getUsuarioLogin() {
        return usuarioLogin;
    }

    public void setUsuarioLogin(String usuarioLogin) {
        this.usuarioLogin = usuarioLogin;
    }

    public String getPinHash() {
        return pinHash;
    }

    public void cambiarPin(String pinHash) {
        this.pinHash = pinHash;
        reiniciarIntentos();
        invalidarSesiones();
    }

    public boolean estaBloqueado(LocalDateTime ahora) {
        return bloqueadoHasta != null && bloqueadoHasta.isAfter(ahora);
    }

    public void registrarFallo(LocalDateTime ahora) {
        intentosFallidos++;
        if (intentosFallidos >= 5) {
            bloqueadoHasta = ahora.plusMinutes(5);
            intentosFallidos = 0;
        }
    }

    public void reiniciarIntentos() {
        intentosFallidos = 0;
        bloqueadoHasta = null;
    }

    public boolean estaActivo() {
        return "Activo".equals(estado);
    }

    public long getVersionSesion() {
        return versionSesion;
    }

    public void invalidarSesiones() {
        versionSesion++;
    }

    public Rol getRol() {
        return rol;
    }

    public void setRol(Rol rol) {
        this.rol = rol;
    }

    public String getEstado() {
        return estado;
    }

    public void setEstado(String estado) {
        this.estado = estado;
    }

    public LocalDateTime getFechaCreacion() {
        return fechaCreacion;
    }

    public void setFechaCreacion(LocalDateTime fechaCreacion) {
        this.fechaCreacion = fechaCreacion;
    }
}