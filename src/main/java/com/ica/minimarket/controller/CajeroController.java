package com.ica.minimarket.controller;

import com.ica.minimarket.modelo.Categoria;
import com.ica.minimarket.modelo.Producto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/cajero")
public class CajeroController {

    @Autowired
    private AppController appController;

    @GetMapping("/categorias")
    public List<Categoria> obtenerCategorias() {
        return appController.listarCategorias();
    }

    @GetMapping("/productos")
    public List<Producto> obtenerProductos() {
        return appController.listarProductos();
    }

}
