package com.ica.minimarket.modelo;

import jakarta.persistence.*;

@Entity
@Table(name = "movimientos_inventario")
public class MovimientoInventario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private java.time.LocalDateTime fecha;
    private Integer idUsuario;
    private String usuario;
    private Integer idProducto;
    private String producto;
    private String referencia;
    private String tipo;
    private Integer cantidad;
    private Integer stockAnterior;
    private Integer stockNuevo;
    @Column(columnDefinition = "TEXT")
    private String motivo;

    public Long getId() { return id; }
    public void setId(Long valor) { this.id = valor; }
    public java.time.LocalDateTime getFecha() { return fecha; }
    public void setFecha(java.time.LocalDateTime valor) { this.fecha = valor; }
    public Integer getIdUsuario() { return idUsuario; }
    public void setIdUsuario(Integer valor) { this.idUsuario = valor; }
    public String getUsuario() { return usuario; }
    public void setUsuario(String valor) { this.usuario = valor; }
    public Integer getIdProducto() { return idProducto; }
    public void setIdProducto(Integer valor) { this.idProducto = valor; }
    public String getProducto() { return producto; }
    public void setProducto(String valor) { this.producto = valor; }
    public String getReferencia() { return referencia; }
    public void setReferencia(String valor) { this.referencia = valor; }
    public String getTipo() { return tipo; }
    public void setTipo(String valor) { this.tipo = valor; }
    public Integer getCantidad() { return cantidad; }
    public void setCantidad(Integer valor) { this.cantidad = valor; }
    public Integer getStockAnterior() { return stockAnterior; }
    public void setStockAnterior(Integer valor) { this.stockAnterior = valor; }
    public Integer getStockNuevo() { return stockNuevo; }
    public void setStockNuevo(Integer valor) { this.stockNuevo = valor; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String valor) { this.motivo = valor; }
}
