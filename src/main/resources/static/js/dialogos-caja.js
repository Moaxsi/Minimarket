// Pedido móvil, foco y apertura y cierre de diálogos
const cajaEnMovil = window.matchMedia("(max-width: 900px)");
const dialogoPedido = elemento("dialogo-pedido");
const atajoPedido = document.querySelector(".atajo-pedido");

function adaptarPanelPedido() {
    // Mueve el mismo panel de pedido entre escritorio y móvil.
    const panel = elemento("panel-pedido");
    if (cajaEnMovil.matches) {
        const focoEnPedido = panel.contains(document.activeElement);
        dialogoPedido.append(panel);
        if (focoEnPedido) atajoPedido.focus({ preventScroll: true });
    } else {
        const focoEnPedido = dialogoPedido.contains(document.activeElement) || document.activeElement === atajoPedido;
        if (dialogoPedido.open) dialogoPedido.close();
        document.querySelector(".pos-layout").prepend(panel);
        if (focoEnPedido) elemento("titulo-pedido").focus({ preventScroll: true });
    }
}

function abrirDialogoCaja(id) {
    // Abre el diálogo y prepara el foco y el desplazamiento.
    const dialogo = elemento(id);
    if (dialogo.open) return;
    if (dialogo === dialogoPedido) atajoPedido.focus({ preventScroll: true });
    dialogo.showModal();
    if (dialogo === dialogoPedido) {
        elemento("contenido-pedido").scrollTop = 0;
        atajoPedido.setAttribute("aria-expanded", "true");
    }
}

async function cerrarDialogoCaja(id) {
    // Espera la animación de salida y luego cierra el diálogo.
    const dialogo = elemento(id);
    if (!dialogo.open || dialogo.classList.contains("cerrando")) return;
    if (dialogo === dialogoPedido && cobrandoVenta) return;
    if (!movimientoReducido.matches) {
        dialogo.style.setProperty("--inicio-salida-caja", getComputedStyle(dialogo).transform);
        dialogo.classList.add("cerrando");
        const salida = dialogo.getAnimations().find(animacion => animacion.animationName === "salir-caja");
        await salida?.finished.catch(() => {});
        if (!dialogo.classList.contains("cerrando")) return;
    }
    dialogo.close();
    dialogo.classList.remove("cerrando");
    dialogo.style.removeProperty("--inicio-salida-caja");
}

cajaEnMovil.addEventListener("change", () => {
    if (document.body.classList.contains("page-caja")) adaptarPanelPedido();
});

document.querySelectorAll(".dialogo-caja").forEach(dialogo => {
    dialogo.addEventListener("cancel", evento => {
        evento.preventDefault();
        cerrarDialogoCaja(dialogo.id);
    });
    let inicioEnFondo = false;
    dialogo.addEventListener("pointerdown", evento => {
        inicioEnFondo = evento.target === dialogo;
    });
    dialogo.addEventListener("click", evento => {
        if (inicioEnFondo && evento.target === dialogo) cerrarDialogoCaja(dialogo.id);
    });
    dialogo.addEventListener("close", () => {
        if (dialogo.open) return;
        dialogo.classList.remove("cerrando");
        dialogo.style.removeProperty("--inicio-salida-caja");
        if (dialogo === dialogoPedido) atajoPedido.setAttribute("aria-expanded", "false");
        if (dialogo.id === "modal-ticket-exito") elemento("buscador-pos").focus({ preventScroll: true });
    });
});
