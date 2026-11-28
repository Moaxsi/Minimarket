package com.ica.minimarket.modelo;

import jakarta.persistence.*;

@Entity
@Table(name = "auditoria")
public class RegistroAuditoria {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private java.time.LocalDateTime fecha;
    private Integer idUsuario;
    private String usuario;
    private String accion;
    private String entidad;
    private Integer idEntidad;
    @Column(columnDefinition = "TEXT")
    private String detalle;

    public Long getId() { return id; }
    public void setId(Long valor) { this.id = valor; }
    public java.time.LocalDateTime getFecha() { return fecha; }
    public void setFecha(java.time.LocalDateTime valor) { this.fecha = valor; }
    public Integer getIdUsuario() { return idUsuario; }
    public void setIdUsuario(Integer valor) { this.idUsuario = valor; }
    public String getUsuario() { return usuario; }
    public void setUsuario(String valor) { this.usuario = valor; }
    public String getAccion() { return accion; }
    public void setAccion(String valor) { this.accion = valor; }
    public String getEntidad() { return entidad; }
    public void setEntidad(String valor) { this.entidad = valor; }
    public Integer getIdEntidad() { return idEntidad; }
    public void setIdEntidad(Integer valor) { this.idEntidad = valor; }
    public String getDetalle() { return detalle; }
    public void setDetalle(String valor) { this.detalle = valor; }
}
