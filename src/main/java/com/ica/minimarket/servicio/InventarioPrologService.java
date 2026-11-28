package com.ica.minimarket.servicio;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import static java.nio.charset.StandardCharsets.UTF_8;

@Service
public class InventarioPrologService {
    private static final Logger LOG = LoggerFactory.getLogger(InventarioPrologService.class);

    private final String ejecutable;
    private Path reglas;

    public InventarioPrologService(@Value("${minimarket.prolog.ejecutable:swipl}") String ejecutable) {
        this.ejecutable = ejecutable;
    }

    @PostConstruct
    void prepararReglas() throws IOException {
        try (var origen = new ClassPathResource("prolog/inventario.pl").getInputStream()) {
            reglas = Files.createTempFile("minimarket-inventario-", ".pl");
            Files.copy(origen, reglas, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException error) {
            limpiarReglas();
            throw error;
        }
    }

    @PreDestroy
    void limpiarReglas() throws IOException {
        if (reglas != null) Files.deleteIfExists(reglas);
    }

    public String estadoPara(int stock) {
        return etiqueta(consultar("estado", List.of(Integer.toString(stock))).getFirst());
    }

    public record LineaVenta(Integer stock, int cantidad) {}

    // Una respuesta por producto en el mismo orden. Un resultado vacío indica stock insuficiente.
    public List<Optional<String>> evaluarVenta(List<LineaVenta> lineas) {
        List<String> entradas = lineas.stream()
                .map(linea -> Objects.requireNonNullElse(linea.stock(), 0) + " " + linea.cantidad())
                .toList();
        return consultar("venta", entradas).stream()
                .map(resultado -> "insuficiente".equals(resultado) ? Optional.<String>empty()
                        : Optional.of(etiqueta(resultado)))
                .toList();
    }

    private String etiqueta(String resultado) {
        return switch (resultado) {
            case "agotado" -> "Agotado";
            case "stock_bajo" -> "Stock bajo";
            case "disponible" -> "Disponible";
            default -> throw noDisponible(new IllegalStateException("Resultado de inventario desconocido"));
        };
    }

    private List<String> consultar(String operacion, List<String> entradas) {
        Process proceso;
        try {
            proceso = new ProcessBuilder(ejecutable, "-q", "-f", "none", "-s", reglas.toString(),
                    "-g", "inventario:main", "-t", "halt", "--", operacion)
                    .redirectErrorStream(true)
                    .start();
        } catch (IOException error) {
            throw noDisponible(error);
        }

        // El límite de tiempo cubre también la lectura y la escritura en el proceso.
        FutureTask<List<String>> consulta = new FutureTask<>(() -> intercambiarDatos(proceso, entradas));
        Thread.startVirtualThread(consulta);
        try {
            List<String> resultados = consulta.get(5, TimeUnit.SECONDS);
            if (resultados.size() != entradas.size()) {
                throw noDisponible(new IllegalStateException("Número inesperado de resultados de Prolog"));
            }
            return resultados;
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw noDisponible(error);
        } catch (ExecutionException error) {
            throw noDisponible(error.getCause());
        } catch (TimeoutException error) {
            throw noDisponible(error);
        } finally {
            if (proceso.isAlive()) proceso.destroyForcibly();
            consulta.cancel(true);
        }
    }

    private List<String> intercambiarDatos(Process proceso, List<String> entradas)
            throws IOException, InterruptedException {
        try (var salida = proceso.outputWriter(UTF_8)) {
            for (String entrada : entradas) {
                salida.write(entrada);
                salida.newLine();
            }
        }
        List<String> resultados;
        try (var entrada = proceso.inputReader(UTF_8)) {
            resultados = entrada.lines().toList();
        }
        int codigoSalida = proceso.waitFor();
        if (codigoSalida != 0) throw new IOException("SWI-Prolog terminó con código " + codigoSalida);
        return resultados;
    }

    private ResponseStatusException noDisponible(Throwable causa) {
        LOG.warn("No se pudo consultar el motor de inventario ({})", ejecutable, causa);
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "No se pudo verificar el inventario. Inténtalo de nuevo.", causa);
    }
}
